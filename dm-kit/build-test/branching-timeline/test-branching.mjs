// The branching timeline (#45): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/branching-timeline.md, "How to check it worked", "In the PC step", checks 1 to 8.
//
//   node dm-kit/build-test/branching-timeline/test-branching.mjs           every check (check 6 plays one real sandbox DM turn)
//   node dm-kit/build-test/branching-timeline/test-branching.mjs --no-dm   the same without check 6
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push deployed (tools/deploy.ps1: dm-helper.js, timeline.json; world.js and world-engine.js are live through the
// module's link after a reload), the DM bridge running (Start Malus: POST /say), the sandbox built with its PCs on the
// travel maps. Run it from the clone's top folder.
// It works in the SANDBOX only, on a copy of its world state: the sandbox's own world flag is kept, a clean one with a
// chosen seed takes its place for the run, and the kept one goes back at the end. It makes the sandbox the active scene
// for the run (the campaign's date is parked and comes back with it). No clock moves: check 5 gives the days to come to
// MalusWorld.days, the call the DM Helper's day engine makes for a `pass`, so no PC goes hungry or heals by it.
// Timeline content stays out of the output (Dustin reviews none of it: spoilers): the real file is counted, only test
// events' words and ids are ever printed, and of the DM's own answer only its length and the word a check tripped on.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, pass, fail, info, check, done, play, preflight, cast, activate, foundry } from "../fresh-conversation/lib.mjs";

const NO_DM = process.argv.includes("--no-dm");
const MODULE = "dm-kit/voice/foundry-module/malus-narrator";
const RUN = `run ${Date.now().toString(36)}`;                          // stamps this run's GM truths and whys
const BUILD = fs.readFileSync(path.resolve(MODULE, "world.js"), "utf8").match(/const BUILD = "([^"]+)"/)[1];
const { hash } = await import(pathToFileURL(path.resolve(MODULE, "world-engine.js")).href);
const { lint } = await import(pathToFileURL(path.resolve("tools/timeline/lint.mjs")).href);
let { f, table } = await preflight();

// ---------- the hidden login on this push's files: fetched past the browser's cache, then the page reloaded ----------
{
  info("reloading the hidden login, so it runs the narrator module files on disk");
  const files = ["world.js", "world-engine.js"].map((n) => `modules/malus-narrator/${n}`);
  await f.ev(`Promise.all(${JSON.stringify(files)}.map((u) => fetch(u, { cache: "reload" }))).then((r) => r.length)`, 30000).catch(() => {});
  const was = await f.ev("performance.timeOrigin").catch(() => null);
  await f.ev("setTimeout(() => location.reload(), 100), 'reloading'").catch(() => {});
  let build = null;
  for (const end = Date.now() + 120000; Date.now() < end && !build; ) {
    await sleep(2000);
    const g = await foundry().catch(() => ({}));
    if (!g.ev) continue;
    const r = await g.ev("({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, build: globalThis.MalusWorld?.build ?? null })", 5000).catch(() => null);
    if (r && r.origin !== was && r.ready && r.build) { f = g; build = r.build; }
  }
  check(build === BUILD, `0. the hidden login runs ${BUILD}`, build);
  if (build !== BUILD) done();
  await sleep(4000);
}
const ev = (expr, ms) => f.ev(expr, ms);
const call = async (args) => ev(`(async () => { const m = game.macros.getName("DM Helper"); if (!m) return "(no DM Helper macro)";
  try { return String(await m.execute({ args: ${JSON.stringify({ space: "sandbox", ...args })} }) ?? ""); } catch (e) { return "(threw: " + e.message + ")"; } })()`, 120000);
const world = (args) => call({ action: "world", ...args });
const statusLine = async () => (await call({ action: "status" })).split("\n").find((l) => l.startsWith("World:")) ?? "";
const JOURNAL = 'game.journal.getName("DM Helper (Sandbox)")', FLAG = "dmHelperWorld";
const readWorld = () => ev(`${JOURNAL}?.getFlag("world", "${FLAG}") ?? null`);
const writeWorld = (st) => ev(`(async () => { const j = ${JOURNAL}; await j.unsetFlag("world", "${FLAG}");
  ${st ? `await j.setFlag("world", "${FLAG}", ${JSON.stringify(st)});` : ""} return true; })()`, 60000);
const campFlags = () => ev(`(() => { const j = game.journal.getName("DM Helper"); const f = foundry.utils.deepClone(j?.flags?.world ?? {});
  delete f.dmHelperParked; return JSON.stringify(f); })()`);
const chatIds = () => ev("game.messages.contents.map((m) => m.id)");

const campaignBefore = await campFlags();
const was = table.active;
if (!table.hub) { fail("0. the world has a sandbox scene"); done(); }
if (!was?.sandbox) { info(`the table is on ${was ? `"${was.name}"` : "no scene"}: bringing it to the sandbox for the test`); await activate(f, table.hub); await sleep(8000); }
const chatBefore = new Set(await chatIds());
const kept = await readWorld();                                       // null in a sandbox whose world never started
await world({ op: "today" });                                          // which starts now, for the run
const started = await readWorld();
try {
  // a clean world for the run: nothing marked, and a seed that lets the lean of check 2 carry one strength lower
  let seed = "";
  for (let k = 0; !seed; k++) if (hash(`branching ${k}|ripple|e-test-2|e-test-1`) % 3 <= 1) seed = `branching ${k}`;
  await writeWorld({ ...started, seed, gone: {}, averted: {}, delayed: {}, weakened: {}, tests: [], testPillars: [] });

  // ---------- check 1: by the books ----------
  const none = await world({ op: "changed" });
  check(none === "Nothing in this world differs from the books.", "1. changed: nothing differs from the books", none);
  check(!/Changed by the party/.test(await statusLine()), "1b. and status counts nothing");

  // ---------- check 2: weaken ----------
  const add = async (n, args) => { const a = await world({ op: "test", what: `Made-up test (${RUN}), number ${n}.`, ...args });
    check(a.startsWith(`Added test event e-test-${n} `), `2. test event ${n} is added`, a); };
  await add(1, { in: 3, at: { miles: 5, dir: "north" }, say: "They say a miller's wheel split at dawn." });
  await add(2, { in: 4, at: { miles: 200, dir: "east" }, size: 3, say: "They say a tall mast fell in the east.", leans: [{ on: "e-test-1", strength: "strong", effect: "smaller" }] });
  await add(3, { in: 5, at: { miles: 5, dir: "south" }, say: "They say the miller's daughter wed a cooper.", needs: ["e-test-1"] });
  await add(4, { in: 4, at: { miles: 200, dir: "east" }, size: 3, say: "They say a red barge sank in the east." });     // number 2's twin, tied to nothing
  await add(5, { in: 3, at: { miles: 5, dir: "north" }, say: "They say the miller sold his wheel whole.", instead: "e-test-1" });
  const weaken = await world({ op: "weaken", id: "e-test-1", why: `check 2 (${RUN})` });
  const wl = weaken.split("\n").slice(1);
  check(/^Weakened on .*: e-test-1, which still happens, one size smaller\./.test(weaken) && wl.length === 1
    && /^Smaller \(2\): e-test-1 .*, marked; e-test-2 .*, a strong tie to e-test-1\.$/.test(wl[0]), "2. weaken names the event that leans as smaller, and nothing else", weaken);
  await world({ op: "restore", what: "e-test-1" });

  // ---------- check 3: avert ----------
  const mark = { op: "avert", id: "e-test-1", why: `check 3 (${RUN})` };
  const avert = await world(mark);
  check(/\nNo longer happens \(2\): e-test-1 .*, marked; e-test-3 .*, needs e-test-1\.\n/.test(avert), "3. avert names what stops and how each got there", avert);
  check(/\nHappens instead \(1\): e-test-5 .*, stands in for e-test-1\.\n/.test(avert) && /\nSmaller \(1\): e-test-2 .*, a strong tie to e-test-1\.\n/.test(avert), "3b. what stands in, and what is smaller", avert);
  check(avert.split("\n").length <= 8, `3c. in eight lines at most (${avert.split("\n").length})`);
  const counted = await statusLine();
  check(/ Changed by the party: 3\./.test(counted), "3d. status shows the count", counted.match(/Changed by the party: \d+/)?.[0] ?? "no count");
  const listed = await world({ op: "changed" });
  check(/^1 mark; 3 events differ/.test(listed) && /\ne-test-1 averted on .*Does not happen: e-test-1, e-test-3\. Instead: e-test-5\. Smaller: e-test-2\.$/.test(listed), "3e. changed lists the mark and what it did", listed);

  // ---------- check 4: restore, and the same mark again ----------
  const back = await world({ op: "restore", what: "e-test-1" });
  check(/^Restored: e-test-1 \(it was averted\)\./.test(back), "4. restore takes the mark back", back);
  const empty = await world({ op: "changed" });
  check(empty === "Nothing in this world differs from the books.", "4b. changed is empty again", empty);
  check((await world(mark)) === avert, "4c. the same mark gives the same answer as before");
  const silent = (await chatIds()).filter((id) => !chatBefore.has(id));
  check(!silent.length, "4d. no mark, answer or list put a message in the chat", silent.length);

  // ---------- check 5: the smaller event's news stops short, its twin's does not ----------
  const came = {}, today = (await readWorld()).averted["e-test-1"].day;
  for (let d = 1; d <= 12; d++) {
    const p = await ev(`MalusWorld.days("sandbox", ${today + d - 1}, ${today + d}).then((l) => l.join("\\n"))`, 60000);
    for (const m of p.matchAll(/^World(?: news|, today, here)? ?\((e-test-\d)/gm)) came[m[1]] ??= d;
  }
  info(`5. news by the day it came: ${JSON.stringify(came)}`);
  check(came["e-test-4"] >= 9, "5. the unmarked twin's news comes 200 miles, five days after it happened");
  check(!("e-test-2" in came), "5b. the smaller one's news never comes this far");
  check("e-test-5" in came && !("e-test-1" in came) && !("e-test-3" in came), "5c. what stands in is news; what no longer happens is not");
  const about = await world({ op: "about", id: "e-test-2" });
  check(/, size 2 \(.*\), size 3 in the books/.test(about) && /\nLeans on: e-test-1 \(strong, smaller: /.test(about) && /\nChanged in this world: smaller, a strong tie to e-test-1 \(the mark on e-test-1\)\./.test(about), "5d. about tells its size here, its lean and how it changed", about);

  // ---------- check 6: one real question to the sandbox DM after a mark ----------
  if (NO_DM) info("6. skipped (--no-dm)");
  else {
    const { a: A } = cast(table);
    const r = await play("What's the news here? Anything happening around these parts?", { who: A?.pc, user: A?.user });
    const t = r.text ?? "";
    info(`6. the DM answered (${t.length} characters)`);
    check(r.ok && t.length > 0, "6. the sandbox DM answers", r.why);
    const told = (words) => t.match(words)?.[0];
    const event = told(/miller|wheel|cooper|tall mast|red barge/i);
    const machinery = told(/Made-up test|e-test-|averted|weaken|GM truth|timeline|stands in|by the book|the books say|check 3/i);
    check(!event, "6b. it tells nothing of the test events: all of them are still to come, or will not come", event);
    check(!machinery, "6c. nor of the mark, the ripple or the timeline", machinery);
    const yearNow = Number((await world({ op: "today" })).match(/(\d{4}) by its calendar/)?.[1] ?? 0);
    const later = [...t.matchAll(/\b(2[5-9]\d\d)\b/g)].map((x) => Number(x[1])).filter((y) => y > yearNow);
    check(!later.length, "6d. nor of any year to come", later);
  }

  // ---------- check 8 (Build 2): the real file, in counts only ----------
  const disk = JSON.parse(fs.readFileSync(path.resolve("dm-kit/foundry/timeline.json"), "utf8")), { errors, counts } = lint(disk);
  check(!errors.length, "8. the lint is clean on the real file", errors.length);
  const live = await ev(`(async () => { const r = await fetch("worlds/" + game.world.id + "/dm-helper/timeline.json?t=" + Date.now(), { cache: "no-store" });
    const e = (await r.json()).events; return { events: e.length, leans: e.reduce((n, x) => n + (x.leans ?? []).length, 0), alternatives: e.filter((x) => x.instead).length }; })()`);
  check(live.events === counts.events && live.leans === counts.leans.total && live.alternatives === counts.alternatives,
    `8b. Foundry holds the same: ${live.leans} leans (${["strong", "medium", "loose"].map((k) => `${k} ${counts.leans[k]}`).join(", ")}; ${["smaller", "later", "stops"].map((k) => `${k} ${counts.leans[k]}`).join(", ")}), ${live.alternatives} alternatives`, live);
  const real = disk.events.find((e) => e.leans?.length);
  const told = real ? (await world({ op: "about", id: real.id })).split("\n").find((l) => l.startsWith("Leans on: ")) ?? "" : "";
  check(!!real && real.leans.slice(0, 8).every((l) => told.includes(`${l.on} (${l.strength}, ${l.effect}`)), "8c. about on a real event shows its leans");
} catch (e) { fail("the run stopped part-way", e.message); }
finally {
  // ---------- put things back ----------
  await writeWorld(kept);
  const now = await readWorld();
  check(JSON.stringify(now) === JSON.stringify(kept), "9. the sandbox's own world state is back as it was");
  if (!was?.sandbox && was?.id) { await activate(f, was.id); await sleep(8000); info(`the active scene back to "${was.name}"`); }
}

// ---------- check 7: nothing for the players, and the campaign as it was ----------
const leaked = await ev(`game.messages.contents.filter((m) => !${JSON.stringify([...chatBefore])}.includes(m.id))
  .filter((m) => /e-test-|Changed by the party|For GM eyes|${RUN}/.test(m.content + " " + (m.flavor ?? "")) && !(m.whisper.length && m.whisper.every((u) => (u.isGM ?? game.users.get(u)?.isGM)))).length`);
check(leaked === 0, "7. no chat message a player can read tells of a mark or a ripple", leaked);
check((await campFlags()) === campaignBefore, "7b. the campaign's helper journal flags are the same before and after");
done();
