// PC test of game night safety (brief project-files/briefs/game-night-safety.md). Run from the clone's top folder, Foundry
// and the bridge running, no player in the game:
//   node dm-kit/build-test/game-night-safety/test-safety.mjs
// It reads the live world and never writes to it: the put-back is tried on a throwaway copy under J:\Malus\Temp.
// dm-kit is a link on the PC, so tools/ is found from the folder this is run in, never by a path relative to itself.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const tool = (p) => import(pathToFileURL(path.resolve("tools", p)).href);
const { COPY, playCopy, prove, proved, signature } = await tool("world-copy/copy.mjs");
const { openDb } = await tool("world-copy/leveldb.mjs");
const { putBack } = await tool("world-copy/put-back.mjs");
const { findGamePage, evaluate } = await tool("claude-login.mjs");
const c = JSON.parse(readFileSync(path.resolve("dm-kit/panel/check-config.json"), "utf8"));
const world = path.join(c.foundry_data, "worlds", c.world), BRIDGE = c.bridge_url, GAME = c.foundry_url;
let fails = 0;
const say = (ok, what, more = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${more ? `: ${more}` : ""}`); };
const holds = (r) => `${r.docs} documents in ${Object.keys(r.collections).length} databases`;

// ---- 1. the copies ----
const start = existsSync(c.backups) ? readdirSync(c.backups).filter((n) => COPY.test(n)).sort().at(-1) : null;
if (start) {
  const r = prove(path.join(c.backups, start));
  say(r.ok, `Start Malus's newest backup (${start}) opens`, r.ok ? holds(r) : r.problems.join("; "));
} else say(false, "Start Malus's newest backup", `none in ${c.backups}`);

const before = signature(world).bytes, t0 = Date.now();
const made = playCopy({ world, backups: c.play_backups, force: true });
say(made.state === "copied", "a copy of the running world is made and opens", `${made.words} (${(before / 1e6).toFixed(1)} MB read, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
const copy = made.name ? path.join(c.play_backups, made.name) : null;
if (copy) {
  say(!/^c:/i.test(copy) && path.parse(copy).root.toLowerCase() !== path.parse(world).root.toLowerCase(), "it is not on the world's disk and not on C:", copy);
  const again = prove(copy), live = JSON.parse(readFileSync(path.join(copy, "copy.json"), "utf8"));
  say(again.ok && again.docs === live.docs, "opened a second time it holds the same", holds(again));
  for (const k of ["actors", "scenes", "users", "journal", "settings"]) say((again.collections[k] ?? 0) > 0, `it holds ${k}`, String(again.collections[k] ?? 0));
  // against Foundry itself: the same number of actors, scenes and journals as the running world has
  const { page, why } = await findGamePage();
  if (!page) say(false, "the copy against the running world", why);
  else {
    const n = await evaluate(page, `({ actors: game.actors.size, scenes: game.scenes.size, journal: game.journal.size, items: game.items.size })`);
    const top = {};       // a database also holds what is inside its documents ("!actors.items!..."): count the documents themselves
    for (const k of Object.keys(n)) top[k] = [...openDb(path.join(copy, "data", k)).keys.keys()].filter((x) => x.startsWith(`!${k}!`)).length;
    say(Object.keys(n).every((k) => top[k] === n[k]), "the copy holds what Foundry holds", `copy ${JSON.stringify(top)}, Foundry ${JSON.stringify(n)}`);
  }
  const idle = playCopy({ world, backups: c.play_backups });
  say(idle.state === "idle", "a second run just after makes no second copy", idle.words);
}
say(proved(c.play_backups).length >= 1, "the copies are listed", proved(c.play_backups).join(", "));

// ---- 2. putting one back, on a throwaway world ----
if (copy) {
  const root = path.join(path.dirname(c.play_status), "..", "Temp", `put-back-test-${process.pid}`), fake = path.join(root, "worlds", c.world), aside = path.join(root, "set-aside");
  mkdirSync(fake, { recursive: true });
  cpSync(path.join(c.backups, start, "data"), path.join(fake, "data"), { recursive: true });       // "live": the older state
  cpSync(path.join(c.backups, start, "world.json"), path.join(fake, "world.json"));
  const dry = putBack({ world: fake, copy, aside });
  say(dry.state === "ready" && !existsSync(aside), "put-back without --go changes nothing", dry.lines.at(-1));
  const r = putBack({ world: fake, copy, aside, go: true });
  say(r.state === "done", "put-back on a throwaway world", r.lines.join(" | "));
  const kept = existsSync(aside) ? readdirSync(aside) : [];
  say(kept.length === 1 && prove(path.join(aside, kept[0])).ok, "what was live is set aside whole and opens", kept.join(", "));
  say(prove(fake).docs === prove(copy).docs, "the throwaway world now holds the copy");
  const stop = putBack({ world: fake, copy, aside, running: true, go: true });
  say(stop.state === "refused", "with Foundry running it refuses", stop.lines.at(-1));
  rmSync(root, { recursive: true, force: true });                                   // this test's own folder under Temp
}

// ---- 3. the bridge answers only the game ----
const ask = async (headers, pathname = "/health", method = "GET") => {
  try { const r = await fetch(BRIDGE + pathname, { method, headers, body: method === "POST" ? "{}" : undefined, signal: AbortSignal.timeout(8000) }); return { code: r.status, allow: r.headers.get("access-control-allow-origin") }; }
  catch (e) { return { code: 0, allow: null, err: e.message }; }
};
let a = await ask({});
say(a.code === 200 && a.allow === null, "a program on the PC is answered, with no CORS header", JSON.stringify(a));
a = await ask({ Origin: GAME });
say(a.code === 200 && a.allow === GAME, "the game's page is answered and named", JSON.stringify(a));
for (const origin of ["https://example.com", "http://localhost:8080", "null"]) {
  for (const [p, m] of [["/health", "GET"], ["/state", "GET"], ["/observe", "POST"]]) {
    a = await ask({ Origin: origin }, p, m);
    say(a.code === 403 && a.allow === null, `a page from ${origin} gets nothing from ${m} ${p}`, JSON.stringify(a));
  }
}
a = await ask({ "Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "no-cors" });
say(a.code === 403, "a picture or script tag on another site gets nothing", JSON.stringify(a));
const { page, why } = await findGamePage();
if (!page) say(false, "the game's own window still reaches the bridge", why);
else {
  const got = await evaluate(page, `fetch("${BRIDGE}/health", { cache: "no-store" }).then((r) => r.json().then((j) => ({ code: r.status, keys: Object.keys(j).length })), (e) => ({ err: String(e) }))`);
  say(got?.code === 200 && got.keys > 0, "a real Foundry window still reads the bridge", JSON.stringify(got));
  const feed = await evaluate(page, `new Promise((res) => { const es = new EventSource("${BRIDGE}/events"); const t = setTimeout(() => { es.close(); res("no answer in 6 s"); }, 6000); es.onopen = () => { clearTimeout(t); es.close(); res("open"); }; es.onerror = () => { clearTimeout(t); es.close(); res("refused"); }; })`, 15000);
  say(feed === "open", "and its live feed opens", String(feed));
}
const refused = path.resolve("dm-kit/panel/logs/refused-origins.log");
const lines = existsSync(refused) ? readFileSync(refused, "utf8").trim().split(/\r?\n/).filter((l) => !/example\.com|localhost:8080|'null'|cross-site page/.test(l)) : [];
say(lines.length === 0, "nothing of the game's own was refused (logs\\refused-origins.log, this test's own tries aside)", lines.slice(-5).join(" | ") || `${existsSync(refused) ? statSync(refused).size : 0} bytes`);

console.log(fails ? `FAIL ${fails} check(s) failed` : "PASS game night safety");
process.exitCode = fails ? 1 : 0;
