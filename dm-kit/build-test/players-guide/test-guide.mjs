// The players' guide journal (2026-11-28, thread "Write a players' guide to the DM"; Dustin: "yes" to having the guide
// as a Foundry journal the players can open): the real test in Foundry, for the PC step. Run from the clone's top
// folder, with no player in the game, after the sync and deploy (players-guide.md is a tools/deploy-map.json copy)
// and the Gamemaster window reloaded (node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale):
//   node dm-kit/build-test/players-guide/test-guide.mjs
// What it changes: nothing of its own but one hand edit to the guide's first page (check 4), which the module puts back
// from the file; the world is backed up first. The journal itself is the module's (malus-narrator/guide.js) and stays.
// The DM takes no turn. Checks:
// 1. the deployed file is served at worlds/malus/dm-helper/players-guide.md and is the repo's dm-kit/players-guide.md;
// 2. one journal "Players' guide", in the Handouts folder, one page per "## " part in the file's order, each page the
//    file's text now (its fingerprint), every player login able to open the journal and every page;
// 3. an unchanged file writes nothing (no page touched over a minute and a bit);
// 4. a page edited by hand (here by the hidden Claude login) is put back from the file within a minute and a bit.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, normalize } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const G = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/guide-engine.js")).href);
const FILE = fs.readFileSync(path.resolve("dm-kit/players-guide.md"), "utf8");
const WANT = G.guidePages(FILE).map((p) => ({ key: p.key, name: p.name, h: G.hash(p.html) }));
const WAIT = 75000;                                       // the table GM's window checks the file every minute
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const done = () => { console.log(fails ? `${fails} check(s) failed` : "all checks passed"); process.exit(fails ? 1 : 0); };

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const claude = (expr, ms = 15000) => evaluate(found.page, expr, ms);

// ---------- 0. the table ----------
const t0 = await claude(`(() => ({ world: game.world?.id, guide: !!globalThis.MalusGuide,
  users: game.users.map((u) => ({ id: u.id, name: u.name, gm: u.isGM, active: u.active })) }))()`);
if (t0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
const playing = t0.users.filter((u) => !u.gm && u.active);
if (playing.length) { console.log(`FAIL players are in the game (${playing.map((u) => u.name).join(", ")}): run it when nobody plays`); process.exit(1); }
if (!t0.guide) {
  info("0. the hidden Claude login runs a narrator module without guide.js: reloading it");
  const was = await claude("performance.timeOrigin").catch(() => null);
  await claude("setTimeout(() => location.reload(), 100), 'reloading'", 5000).catch(() => {});
  for (let i = 0; i < 60; i++) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p.page) continue;
    const r = await evaluate(p.page, "(() => ({ o: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, g: !!globalThis.MalusGuide }))()", 5000).catch(() => null);
    if (r && r.o !== was && r.ready) { found.page = p.page; await sleep(5000); break; }
  }
  t0.guide = await claude("!!globalThis.MalusGuide").catch(() => false);
}
check(t0.guide, "0. the hidden Claude login runs guide.js");
const gm = t0.users.find((u) => u.gm && u.active && u.name !== "Claude");
info(`0. the window that keeps the journal: ${gm ? `${gm.name}'s (the table GM)` : "the hidden Claude login's (no Gamemaster window is open)"}`);
const players = t0.users.filter((u) => !u.gm).map((u) => u.name);

// ---------- 1. the deployed file ----------
const served = await claude(`fetch("worlds/" + game.world.id + "/dm-helper/players-guide.md", { cache: "no-store" })
  .then(async (r) => ({ status: r.status, text: r.ok ? await r.text() : "" }))`, 20000).catch((e) => ({ status: 0, text: "", error: e.message }));
check(served.status === 200, "1. worlds/malus/dm-helper/players-guide.md is served (run tools\\deploy.ps1 if not)", served.status);
check(normalize(served.text) === normalize(FILE), "1. the served file is the repo's dm-kit/players-guide.md",
  `${served.text.length} characters served, ${FILE.length} in the repo`);

// ---------- 2. the journal ----------
const READ = `(() => {
  const js = game.journal.filter((e) => e.getFlag("world", "malusGuide"));
  const j = js[0];
  if (!j) return { count: 0 };
  return { count: js.length, name: j.name, folder: j.folder?.name ?? null, def: j.ownership?.default,
    open: Object.fromEntries(game.users.filter((u) => !u.isGM).map((u) => [u.name, j.testUserPermission(u, "OBSERVER")])),
    pages: [...j.pages].sort((a, b) => a.sort - b.sort).map((p) => ({ id: p.id, key: p.getFlag("world", "malusGuidePage") ?? null,
      name: p.name, h: p.getFlag("world", "malusGuideHash") ?? null, format: p.text?.format, len: (p.text?.content ?? "").length,
      tables: ((p.text?.content ?? "").match(/<table/g) ?? []).length, scribbled: (p.text?.content ?? "").includes("scribbled by the PC test"),
      modified: p._stats?.modifiedTime ?? null,
      shut: game.users.filter((u) => !u.isGM && !p.testUserPermission(u, "OBSERVER")).map((u) => u.name) })) };
})()`;
const current = (j) => j.count === 1 && JSON.stringify(j.pages.map((p) => [p.key, p.name, p.h])) === JSON.stringify(WANT.map((w) => [w.key, w.name, w.h]));
let j = await claude(READ);
for (let t = 0; !current(j) && t < 120000; t += 5000) { await sleep(5000); j = await claude(READ); }
check(j.count === 1, "2. one \"Players' guide\" journal", j.count);
if (!j.count) { info("2. no journal: is the Gamemaster window running the new narrator module? run node dm-kit/build-test/reload-gm/reload-gm.mjs"); done(); }
check(j.name === "Players' guide" && j.folder === "Handouts", "2. named \"Players' guide\", in the Handouts folder", { name: j.name, folder: j.folder });
check(JSON.stringify(j.pages.map((p) => p.name)) === JSON.stringify(WANT.map((w) => w.name)),
  `2. ${WANT.length} pages, one per part of the file, in its order`, j.pages.map((p) => p.name));
check(current(j), "2. every page holds the file's text now (its fingerprint)", j.pages.filter((p, i) => p.h !== WANT[i]?.h).map((p) => p.name));
check(j.pages.every((p) => p.format === 1 && p.len > 80), "2. every page is HTML with text in it", j.pages.map((p) => [p.name, p.format, p.len]));
const tables = FILE.split("\n").filter((l) => /^\| *-{3}/.test(l)).length;
check(j.pages.reduce((n, p) => n + p.tables, 0) === tables, `2. the file's ${tables} tables are tables in the journal`, j.pages.map((p) => [p.name, p.tables]));
check(j.def === 2, "2. the journal's default ownership is Observer", j.def);
check(players.length > 0 && players.every((n) => j.open[n]) && j.pages.every((p) => !p.shut.length),
  `2. every player login can open the journal and every page (${players.join(", ")})`, { journal: j.open, pages: j.pages.filter((p) => p.shut.length).map((p) => [p.name, p.shut]) });

// ---------- 3. nothing written while the file is unchanged ----------
const before = Object.fromEntries(j.pages.map((p) => [p.id, p.modified]));
info(`3. waiting ${Math.round(WAIT / 1000)} s: one check of the file, which should write nothing`);
await sleep(WAIT);
j = await claude(READ);
const touched = j.pages.filter((p) => before[p.id] !== p.modified).map((p) => p.name);
check(!touched.length && j.pages.length === WANT.length, "3. an unchanged file writes nothing", touched);

// ---------- 4. a hand edit is put back ----------
try {
  const pcm = path.resolve("tools/world-cli/pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("tools/world-cli/pc.mjs not found");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check(!!bk?.path, `4. world backed up before the hand edit: ${bk?.path} (${bk?.files} files)`, bk);
} catch (e) { fail("4. world backup", e.message); done(); }
const first = j.pages[0];
const edit = await claude(`(async () => {
  const j = game.journal.find((e) => e.getFlag("world", "malusGuide"));
  const p = j.pages.get(${JSON.stringify(first.id)});
  await p.update({ "text.content": "<p>scribbled by the PC test</p>" });
  return p.text.content.includes("scribbled by the PC test");
})()`).catch((e) => e.message);
check(edit === true, `4. the hidden Claude login edits "${first.name}" by hand`, edit);
let back = null;
for (let t = 0; t < WAIT + 15000; t += 5000) {
  await sleep(5000);
  back = (await claude(READ)).pages.find((p) => p.id === first.id);
  if (back && !back.scribbled && back.h === WANT[0].h) break;
}
check(back && !back.scribbled && back.h === WANT[0].h && back.len === first.len, `4. "${first.name}" is put back from the file`, back);
done();
