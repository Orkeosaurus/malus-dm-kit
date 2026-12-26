// The score (music that fits the moment, brief project-files/briefs/music-fit.md, thread "Build mood-fitting
// music", 2026-11-19): the real test in Foundry, for the PC step. Run from the clone's top folder:
//   node dm-kit/build-test/music-fit/test-score.mjs              (reloads the Gamemaster window first)
//   node dm-kit/build-test/music-fit/test-score.mjs --no-reload  (skips the reload and the locked-sound check)
// Options: --wait N (minutes to wait for Dustin's click, 3 by default), --no-player (skip the headless
// "Dustin (Player)" login for the dip check), --long (wait the 4 minutes an arrival track may last),
// --keep (leave the test's scenes and actors for a look).
// Needs: Foundry up with the Malus world, the hidden Claude login (Edge, CDP 9333), the Gamemaster window (the
// Foundry app) open, no player in the game, the deploy done. BACK UP THE WORLD FIRST (Start Malus makes a dated
// backup): the test makes its own actors ("zz Music test ..."), a bare scene for its fights and three places with
// the Scene Maker, starts and deletes combats, raises a sandbox PC copy's Corruption by one twice and puts it
// back, moves the world clock within the day and back, and switches the active scene and back. At the end it
// deletes only what it made (by id, with its flag and name). Layer 1 of Foundry Tube is put back as found, stopped.
// The sound checks need one click in the Gamemaster window after its reload: the script says when.
// Prints PASS / FAIL / WARN / INFO lines and exits 1 if any check failed. It writes no file.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { inPage } from "./page.mjs";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const sc = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/score.js")).href);
const LIB = JSON.parse(fs.readFileSync("dm-kit/foundry/music-library.json", "utf8"));
const MOODS = JSON.parse(fs.readFileSync("dm-kit/foundry/soundscape-moods.json", "utf8"));
const SCORE = LIB.score;
const opt = (k) => process.argv.includes(k);
const waitArg = process.argv.indexOf("--wait");
const WAIT_MIN = waitArg > 0 ? Math.max(1, Number(process.argv[waitArg + 1]) || 3) : 3;
const RUN = `mf${Date.now().toString(36)}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0, warns = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what} (at ${new Date().toTimeString().slice(0, 8)})${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const warn = (what) => { warns++; console.log(`WARN ${what}`); };
const info = (what, more = "") => console.log(`INFO ${what}${more ? `\n     ${String(more).replace(/\n/g, "\n     ")}` : ""}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
async function until(fn, ok, ms = 20000, every = 1000) {
  const end = Date.now() + ms;
  let v = await fn();
  while (!ok(v) && Date.now() < end) { await sleep(every); v = await fn(); }
  return v;
}

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const page = (what, arg = null, ms = 90000) => evaluate(found.page, `(${inPage.toString()})(${JSON.stringify(what)}, ${JSON.stringify(arg)})`, ms);

// The hidden Claude login keeps the modules it loaded until it reloads; a deploy doesn't reload it. So it reloads
// first, or it runs the old narrator module (the first PC step, 2026-11-19: "liveList is not a function").
async function reloadClaude() {
  let was = null;
  try { was = await evaluate(found.page, "performance.timeOrigin", 5000); } catch { /* the wait below still needs a new page */ }
  try { await evaluate(found.page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
  const until_ = Date.now() + 90000;
  while (Date.now() < until_) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p.page) continue;
    try {
      const r = await evaluate(p.page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, ss: !!globalThis.MalusSoundscape, score: !!globalThis.MalusScore?.levels }))()", 5000);
      if (!r || r.origin === was || !r.ready || !r.ss || !r.score) continue;
      found.page = p.page;
      await sleep(5000);
      return true;
    } catch { /* still loading */ }
  }
  return false;
}
if (!(await reloadClaude())) { console.log("FAIL the hidden Claude login did not come back with the narrator module within 90 s of its reload"); process.exit(1); }
pass("the hidden Claude login reloaded, so it runs the pushed modules too");
const retry = (what) => async (args, tries = 6) => {
  for (let i = 1; ; i++) {
    const r = await page(what, args);
    if (!/^the Gamemaster window didn't answer|^no Gamemaster window is open/.test(r) || i >= tries) return r;
    await sleep(3000);
  }
};
const yt = retry("yt"), sm = retry("sm"), ss = retry("ss");
const score = (args = {}) => yt({ action: "score", ...args });
const L = (tab = 0) => page("layer", tab);
const gmLevels = () => page("levels").catch(() => null);

// ---------- 1. the table ----------
const who = await page("who");
console.log(`world ${who.world}, this login ${who.self}, Gamemaster window: ${who.tableGM ?? "none"}, players: ${who.players.join(", ") || "none"}, active scene: ${who.active?.name ?? "none"}`);
if (who.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (who.players.length) { console.log("FAIL players are in the game: test later (workflow rule 4)"); process.exit(1); }
if (!who.tableGM) { console.log("FAIL no Gamemaster window is open: open the Foundry app, log in as Gamemaster, then run this again"); process.exit(1); }
if (!who.tube || !who.narrator || who.macros.length) { console.log(`FAIL missing: ${[!who.tube && "Foundry Tube", !who.narrator && "Malus Narrator", ...who.macros.map((m) => `macro "${m}"`)].filter(Boolean).join(", ")}`); process.exit(1); }
info(`run ${RUN}: make sure the world was backed up first (Start Malus makes a dated backup)`);

// ---------- 2. the data: live tracks, tags, Dustin's links (check 12) ----------
let live = await page("live").catch((e) => { warn(`the live playlist couldn't be read: ${e.message}`); return []; });
const SAVED = LIB.music.foundry.tracks.map((x) => ({ id: x.id, title: x.title, author: "" }));
const isLive = live.length > 0 && live.some((x) => x.author);
if (!isLive) { warn("YouTube's playlist page couldn't be read here, so the data report uses the saved list (no authors)"); live = live.length ? live : SAVED; }
else pass(`the live "foundry" playlist read: ${live.length} tracks`);
const byId = new Map(live.map((x) => [x.id, x]));
const tagIds = new Set(Object.entries(SCORE.tags).map(([k, t]) => sc.tagId(k, t, live)).filter(Boolean));
const themeSet = sc.themeIds(LIB.themes, live);
const line = (x) => `${x.id}  "${x.title}"  ${x.author ? `by ${x.author}` : ""}${x.duration ? `  ${x.duration}` : ""}`;
const untagged = live.filter((x) => !tagIds.has(x.id) && !themeSet.has(x.id));
info(`live tracks with no tag line (${untagged.length}; they play only when asked)`, untagged.map(line).join("\n") || "none");
const checks = Object.entries(SCORE.tags).filter(([, t]) => t.check).map(([k, t]) => byId.get(k) ?? { id: k, title: t.title ?? "?", author: "" });
info(`tracks marked check (${checks.length}; never chosen by themselves until confirmed)`, checks.map(line).join("\n"));
const near = (f) => { const xs = live.filter((x) => sc.wordIn(x.title, f)).slice(0, 6); return xs.length ? `; titles with these words: ${xs.map(line).join(" | ")}` : "; no title has these words"; };
const finds = Object.entries(SCORE.tags).filter(([, t]) => t.find).map(([k, t]) => { const x = sc.findIn(live, t.find); return `${k}: find "${t.find}" -> ${x ? line(x) : `NOT FOUND (no unique title)${near(t.find)}`}`; });
const themeFinds = Object.entries(LIB.themes).flatMap(([k, t]) => (t.tracks ?? []).filter((x) => x.find).map((x) => { const y = sc.findIn(live, x.find); return `theme "${k}": find "${x.find}" -> ${y ? line(y) : `NOT FOUND${near(x.find)}`}`; }));
info("tracks named by title, as found now (pin these ids in the library in the cloud)", [...finds, ...themeFinds].join("\n"));
for (const id of ["eQ31R5B8-Eo", "zSDFaw078Hc", "ysUhh-JQZRw", "KdV05cskpc4"]) {
  const v = await page("video", id).catch(() => ({ id, read: false }));
  const inList = byId.get(id);
  info(`Dustin's link ${id}${inList ? " (in the playlist)" : ""}`, v.read ? `"${v.title}" by ${v.author}, ${v.seconds ? `${Math.floor(v.seconds / 60)}:${String(v.seconds % 60).padStart(2, "0")}` : "length ?"}, plays embedded: ${v.embed ?? "?"} (${v.how})` : inList ? line(inList) : `couldn't be read (${v.how ?? "no answer"})`);
  if (v.read && v.embed === false) warn(`${id} can't play embedded (YouTube error 101/150 in Foundry Tube)`);
}
info("species as the score reads it (system.details.species.value)", (await page("species").catch(() => [])).map((x) => `${x.type}: ${x.name}: ${JSON.stringify(x.species)}`).join("\n"));

// expected tracks for a cue, from the same code and data the Gamemaster window runs
const pool = (cue, o = {}) => new Set(sc.pool(cue, o, SCORE, themeSet, live).map((x) => x.id));
const within = (ids, set) => ids.length > 0 && ids.every((id) => set.has(id));
const sameSet = (ids, set) => ids.length === set.size && within(ids, set);

// ---------- 3. what is here now, to put back ----------
if (!opt("--no-reload")) {
  console.log("Reloading the Gamemaster window so it runs the pushed modules ...");
  await page("reload");
  for (let i = 0; i < 10 && (await page("gm-active")); i++) await sleep(500);
  let back = false;
  for (let i = 0; i < 60 && !(back = await page("gm-active")); i++) await sleep(1000);
  if (!back) { console.log("FAIL the Gamemaster window did not come back within a minute after the reload"); process.exit(1); }
  await sleep(12000);
  pass("Gamemaster window reloaded");
}
const before = await page("snapshot");
const startLevels = await gmLevels();
if (!startLevels?.score) { console.log(`FAIL the Gamemaster window has no score (old malus-narrator module? press F5 there): ${JSON.stringify(startLevels)}`); process.exit(1); }
const wasHeld = startLevels.score.hold === "dustin";
console.log(`layer 1 as found: ${before.playlist.length} tracks (index ${before.index}), volume ${before.volume}; score ${JSON.stringify(startLevels.score)}; sound ${startLevels.locked ? "locked" : "unlocked"}`);
await page("clear");
await score({ hold: false });

const made = { actors: [], scenes: [], combats: [], every: [] };
let copy = null, timeMoved = 0, player = null;
const A = {};

async function fight(foes, label) {
  const r = await page("fight", { run: RUN, scene: made.scenes[0], foes });
  if (r?.error) throw new Error(`${label}: ${r.error}`);
  made.combats.push(r.combat); made.every.push(r.combat);
  return r.combat;
}
async function endFight(c) {
  const ok = await page("end-fight", { run: RUN, combat: c });
  if (ok !== true) fail(`the test's fight ${c} could not be deleted`, ok);
  made.combats = made.combats.filter((x) => x !== c);
}
const quiet = () => until(() => L(0), (l) => l.n === 0, 15000);
// a fight's end: layer 1 goes quiet (or comes back as it was, when want says so)
async function endedQuiet(c, what) {
  await endFight(c);
  const l = await quiet();
  if (l.n === 0) return pass(`${what}: its end fades out to quiet`);
  const lv = await gmLevels();
  fail(`${what}: its end fades out to quiet`, { layer: { n: l.n, title: l.title }, score: lv?.score?.note || lv?.score });
}

async function clickWait() {
  let lv = await gmLevels();
  if (!lv?.locked) return true;
  console.log(`>>> Dustin: click once anywhere in the Gamemaster window (Foundry app). Sound starts only after a click there. Waiting up to ${WAIT_MIN} minute${WAIT_MIN === 1 ? "" : "s"} ...`);
  lv = await until(gmLevels, (x) => x && !x.locked, WAIT_MIN * 60000, 3000);
  return !lv?.locked;
}

async function run() {
  // the test's own actors and a bare scene for its fights (never activated)
  const list = [["goblin", "Goblin", "Goblin"], ["bandit", "Bandit", "Human"], ["skaven", "Clanrat", "Skaven"], ["thing", "Thing", ""], ["dwarf", "Dwarf ally", "Dwarf"]];
  const actors = await page("make-actors", { run: RUN, list: list.map(([, name, species]) => ({ name, species })) });
  list.forEach(([key], i) => { A[key] = actors[i]?.id; });            // make-actors answers in the order asked
  made.actors = actors.filter(Boolean).map((a) => a.id);
  made.scenes.push(await page("make-scene", { run: RUN }));
  check(actors.length === list.length && actors.every((a, i) => a && (a.species ?? "") === list[i][2]), `test actors made with their species (${actors.map((a, i) => a ? `${a.name}: ${a.species || "none"}` : `${list[i][1]}: not made`).join(", ")})`, actors);

  // check 10: sound locked in the Gamemaster window: "Tension: Combat" stands in, and an ended fight starts nothing later
  const lv0 = await gmLevels();
  if (lv0?.locked) {
    const c = await fight([{ actor: A.bandit, n: 2 }], "locked");
    const t = await until(() => page("tension"), (x) => x, 15000);
    check(t, '10. sound locked: "Tension: Combat" plays for the fight', t);
    const st = await score();
    check(/waits for a click in the Gamemaster window/.test(st), "10. the score's status says why", st.split("\n")[0]);
    await endFight(c);
    const t2 = await until(() => page("tension"), (x) => !x, 15000);
    check(!t2, '10. "Tension: Combat" stops with the fight', t2);
    if (!(await clickWait())) { fail(`no click came in the Gamemaster window within ${WAIT_MIN} minutes, so the sound checks were not run (run again with --no-reload --wait 10)`); return; }
    await sleep(4000);
    const l = await L(0);
    check(l.n === 0, "10. the click after that fight ended starts no fight music", l);
  } else {
    warn("10. sound was already unlocked in the Gamemaster window, so the locked-sound fallback was not tried (run without --no-reload)");
    if (!(await clickWait())) { fail("no click came in the Gamemaster window"); return; }
  }

  // check 1
  let r = await score();
  check(/^Score: (nothing playing|quiet)\./.test(r) && Object.keys(SCORE.cues).every((k) => r.includes(`\n${k}: `)), "1. {action: score} lists every cue and says nothing is playing", r);

  // check 2: goblins, terror; the ambience at half; the fight's end fades out and brings it back up
  let c = await fight([{ actor: A.goblin, n: 3 }], "goblins");
  const terrorFight = pool("terror", { fight: true });
  let l = await until(() => L(0), (x) => sameSet(x.ids, terrorFight), 20000);
  check(sameSet(l.ids, terrorFight), `2. three goblins: layer 1 holds the ${terrorFight.size} terror tracks`, { ids: l.ids });
  check(l.volume === (SCORE.cues.terror.volume ?? 30), `2. at the cue's volume (${SCORE.cues.terror.volume})`, l.volume);
  await sleep(2500);
  let lv = await gmLevels();
  check(lv?.duck === true && Math.abs(lv.duckGain - 0.5) < 0.05, `2. layer 2 at half while the music plays (gain ${lv?.duckGain?.toFixed?.(2)})`, lv);
  if (typeof lv?.vol2 === "number" && lv.mix2) check(lv.vol2 <= Math.round(lv.mix2 * 0.55), `2. its YouTube volume is about half its mix (${lv.vol2} of ${lv.mix2})`, lv);
  else info("2. layer 2 has no YouTube player playing here, so only the gain was checked");
  check(!(await page("tension")), '2. "Tension: Combat" is not playing', true);
  await endFight(c);
  l = await quiet();
  check(l.n === 0, "2. the fight's end: layer 1 fades out to quiet", l);
  await sleep(2000);
  lv = await gmLevels();
  check(lv?.duck === false && lv.duckGain > 0.95, "2. and layer 2 comes back up", lv);

  // check 3: bandits, battle; two creatures of no known kind, battle; a dwarf NPC ally, dwarf (Khazad-dum first)
  const battle = pool("battle", { fight: true });
  for (const [foes, what] of [[[{ actor: A.bandit, n: 2 }], "two bandits"], [[{ actor: A.thing, n: 2 }], "two creatures of no known kind"]]) {
    c = await fight(foes, what);
    l = await until(() => L(0), (x) => sameSet(x.ids, battle), 20000);
    check(sameSet(l.ids, battle), `3. ${what}: the battle tracks`, { ids: l.ids });
    await endedQuiet(c, `3. ${what}`);
  }
  c = await fight([{ actor: A.bandit, n: 2 }, { actor: A.dwarf, n: 1, disposition: 1 }], "dwarf ally");
  const dwarfIds = [...pool("dwarf", { fight: true })];
  l = await until(() => L(0), (x) => x.n > 0, 20000);
  check(dwarfIds.length ? l.ids[0] === dwarfIds[0] && within(l.ids.slice(1), battle) : within(l.ids, battle), `3. a dwarf NPC ally: ${dwarfIds.length ? "Khazad-dum, then battle" : "battle (Khazad-dum not found by title)"}`, { ids: l.ids.slice(0, 3), title: l.title });
  await endedQuiet(c, "3. a dwarf NPC ally");

  // check 4: a theme, then a fight starts and ends: the theme plays on
  r = await yt({ action: "theme", name: "Gundrik's deal" });
  check(/^layer 1: theme "gundrik's deal" playing/.test(r), "4. Gundrik's deal plays", r);
  const themeIds = LIB.themes["gundrik's deal"].tracks.map((x) => x.id);
  c = await fight([{ actor: A.bandit, n: 2 }], "under a theme");
  await sleep(6000);
  l = await L(0);
  lv = await gmLevels();
  check(JSON.stringify(l.ids) === JSON.stringify(themeIds) && lv?.score?.waiting, "4. the fight waits: the theme stays on layer 1", { ids: l.ids, score: lv?.score });
  await endFight(c);
  await sleep(6000);
  l = await L(0);
  check(JSON.stringify(l.ids) === JSON.stringify(themeIds), "4. the fight's end leaves the theme playing", l.ids);
  r = await yt({ action: "theme", end: true });
  check(/^theme "gundrik's deal" ended; layer 1 is quiet/.test(r), "4. theme end: quiet", r);

  // check 5: a foe named before the fight plays on into it, not restarted
  r = await score({ foe: "skaven" });
  const terrorStory = pool("terror");
  l = await until(() => L(0), (x) => x.n > 0, 15000);
  check(/^layer 1: "terror" music for skaven/.test(r) && sameSet(l.ids, terrorStory), `5. foe skaven: the ${terrorStory.size} terror tracks with no heavy one`, { r, ids: l.ids });
  const was = l;
  c = await fight([{ actor: A.skaven, n: 2 }], "skaven");
  await sleep(6000);
  l = await L(0);
  check(JSON.stringify(l.ids) === JSON.stringify(was.ids) && l.index >= was.index, "5. the skaven fight: the same music carries on, not restarted", { before: was.index, after: l.index });
  await endFight(c); l = await quiet();
  check(l.n === 0, "5. its end: quiet", l);

  // check 9: Dustin's shuffle holds the score; hold false lets the next fight play, and the shuffle comes back
  r = await yt({ action: "music", name: "foundry" });
  check(/^layer 1: music "foundry" playing/.test(r), '9. music "foundry" plays', r);
  const shuffle = (await L(0)).ids;
  c = await fight([{ actor: A.bandit, n: 2 }], "over the shuffle");
  await sleep(6000);
  l = await L(0);
  const st = await ss({ op: "statusline" });
  check(JSON.stringify(l.ids) === JSON.stringify(shuffle) && /Score: held while music Dustin asked for plays/.test(st), "9. a fight during the shuffle: it plays on, the status line says the score is held", { same: JSON.stringify(l.ids) === JSON.stringify(shuffle), st });
  await endFight(c);
  r = await score({ hold: false });
  check(/^the score is back on/.test(r), "9. hold false", r);
  c = await fight([{ actor: A.goblin, n: 2 }], "after hold false");
  l = await until(() => L(0), (x) => sameSet(x.ids, terrorFight), 20000);
  check(sameSet(l.ids, terrorFight), "9. the next fight plays its music over the shuffle", { n: l.n });
  await endFight(c);
  l = await until(() => L(0), (x) => JSON.stringify(x.ids) === JSON.stringify(shuffle), 15000);
  check(JSON.stringify(l.ids) === JSON.stringify(shuffle), "9. and its end brings the shuffle back", { n: l.n });
  r = await yt({ action: "stop", layer: 1 });
  info(`stop layer 1: ${r}`);
  await page("clear");

  // check 6: Corruption on a sandbox PC copy: the plain track; a Slaanesh cue; the flavour kept for a few minutes
  const copies = await page("copies");
  copy = copies.find((x) => x.pc) ?? null;
  if (!copy) fail("6. no sandbox PC copy counts as a PC here, so the Corruption check can't run", copies);
  else {
    copy.orig = copy.corruption;
    await page("corruption", { id: copy.id, value: copy.orig + 1 });
    l = await until(() => L(0), (x) => x.n > 0, 15000);
    check(JSON.stringify(l.ids) === JSON.stringify(["eQ31R5B8-Eo"]), `6. ${copy.name}'s Corruption ${copy.orig} -> ${copy.orig + 1}: the plain corruption track`, l.ids);
    r = await score({ end: true }); await quiet();
    r = await score({ cue: "corruption", flavour: "slaanesh" });
    l = await until(() => L(0), (x) => x.n > 0, 15000);
    check(JSON.stringify(l.ids) === JSON.stringify(["zSDFaw078Hc"]), "6. cue corruption, flavour slaanesh: zSDFaw078Hc", { r, ids: l.ids });
    await score({ end: true }); await quiet();
    await page("corruption", { id: copy.id, value: copy.orig + 2 });
    l = await until(() => L(0), (x) => x.n > 0, 15000);
    check(JSON.stringify(l.ids) === JSON.stringify(["zSDFaw078Hc"]), "6. a Corruption point within 5 minutes of the Slaanesh cue keeps the Slaanesh track", l.ids);
    await score({ end: true }); await quiet();
    await page("corruption", { id: copy.id, value: copy.orig });
    copy.restored = true;
    await sleep(3000);
    check((await L(0)).n === 0, "6. putting the Corruption back plays nothing", true);
  }

  // check 8: the dip under the narrator, here, on the Gamemaster window and on a player login
  if (!opt("--no-player")) player = await startPlayer().catch((e) => { warn(`8. the headless player login didn't start: ${e.message}`); return null; });
  r = await score({ cue: "dread" });
  await until(() => L(0), (x) => x.n > 0, 15000);
  await sleep(3000);
  const clip = await page("clip");
  if (!clip) warn("8. no narrator clip found under Data/malus-narrator or malus-combat, so the dip was not tried");
  else {
    info(`8. playing ${clip} on every client`);
    await page("play-clip", clip);
    const gm = await until(gmLevels, (x) => x && x.voice < 0.75, 5000, 300);
    const here = await page("levels", "here");
    const pl = player ? await player.levels() : null;
    check(gm?.voice < 0.75, `8. Gamemaster window: layer 1 dips while the clip plays (gain ${gm?.voice?.toFixed?.(2)}, YouTube volume ${gm?.vol1} of mix ${gm?.mix1})`, gm);
    if (here.locked) warn("8. the Claude login's own sound is locked (headless), so its dip wasn't seen");
    else check(here.voice < 0.75, `8. the Claude login: it dips too (gain ${here.voice?.toFixed?.(2)})`, here);
    if (player && pl?.locked) warn("8. the player login's sound is locked, so its dip wasn't seen");
    else if (player) check(pl?.voice < 0.75, `8. the player login: it dips too (gain ${pl?.voice?.toFixed?.(2)}, YouTube volume ${pl?.vol1})`, pl);
    const back = await until(gmLevels, (x) => x && x.voice > 0.95, 90000, 1000);
    check(back?.voice > 0.95, "8. and comes back after the clip", back);
    if (player) {
      const s = await player.slider();
      check(s.ok, `8. the player's own volume slider still works (${s.detail})`, s);
      if (s.lag) warn(`8. the player's YouTube volume read ${s.read} 1.5 s after master 20, not ${s.e20} (YouTube's own read lags; the sum above is what it was told)`);
    }
  }
  await score({ end: true }); await quiet();
  if (player) { await player.close(); player = null; }

  // check 7: a Kislev place: one kislev track; no music the second time
  const origScene = who.active?.id;
  r = await sm({ action: "make", place: "zz Music test Kislev", kind: "village", land: "kislev" });
  info(`7. make: ${r.split("\n")[0]}`);
  const kislev = pool("kislev");
  l = await until(() => L(0), (x) => x.n > 0, 20000);
  check(l.n === 1 && kislev.has(l.ids[0]), "7. arriving in a Kislev place: one kislev track", { ids: l.ids, title: l.title });
  r = await score();
  check(/arrival music "kislev".*min left/.test(r.split("\n")[0]), "7. it ends by itself (time left in the status)", r.split("\n")[0]);
  if (opt("--long")) {
    l = await until(() => L(0), (x) => x.n === 0, 5 * 60000, 5000);
    check(l.n === 0, "7. quiet after its track or 4 minutes", l);
  }
  await score({ hold: true });
  if (origScene) await page("activate", origScene);
  await sleep(6000);
  await score({ hold: false });
  r = await sm({ action: "open", place: "zz Music test Kislev" });
  await sleep(8000);
  l = await L(0);
  check(l.n === 0, "7. opening it again: no music the second time", l);

  // check 11: a Skaven tunnel's own ambience; night and weather on a forest
  r = await sm({ action: "make", place: "zz Music test Rat run", kind: "tunnel", by: "skaven" });
  info(`11. make: ${r.split("\n")[0]}`);
  const moodsNow = await ss({ op: "moods" });
  const moodId = (name) => new RegExp(`^${name}: .*?(?:youtu\\.be/|v=)([\\w-]{11})`, "m").exec(moodsNow)?.[1] ?? null;
  check(!!moodId("skaven tunnel"), '11. the mood "skaven tunnel" is in the live mood list', moodsNow.split("\n").filter((x) => /skaven/.test(x)).join("; ") || "missing");
  let l2 = await until(() => L(1), (x) => x.videoId === "KdV05cskpc4", 20000);
  check(l2.videoId === "KdV05cskpc4", `11. the Skaven tunnel plays Dustin's "skaven tunnel" track on layer 2 ("${l2.title}")`, l2);
  l = await L(0);
  check(l.n <= 1 && (l.n === 0 || pool("terror").has(l.ids[0])), "11. its arrival music (if any) is a terror track", l.ids);
  r = await sm({ action: "make", place: "zz Music test Glade", kind: "clearing" });
  info(`11. make: ${r.split("\n")[0]}`);
  const [day, night, rain] = [moodId("forest by day"), moodId("forest at night"), moodId("rain and storm")];
  l2 = await until(() => L(1), (x) => x.videoId === day, 20000);
  check(!!day && l2.videoId === day, "11. a clearing plays forest by day", { want: day, got: l2.videoId });
  const t0 = await page("time");
  const target = t0.hour >= 22 || t0.hour < 5 ? 12 : 23;            // within the same day, then back
  timeMoved = (target - t0.hour) * 3600;
  await page("time", { advance: timeMoved });
  const wantNight = target === 23 ? night : day;
  l2 = await until(() => L(1), (x) => x.videoId === wantNight, 20000);
  check(l2.videoId === wantNight, `11. the clock at ${target}:00: ${target === 23 ? "forest at night" : "forest by day"}`, { want: wantNight, got: l2.videoId });
  await page("time", { advance: -timeMoved });
  timeMoved = 0;
  const wantBack = target === 23 ? day : night;
  l2 = await until(() => L(1), (x) => x.videoId === wantBack, 20000);
  check(l2.videoId === wantBack, `11. the clock back at ${t0.hour}:00: the track for that hour again`, { want: wantBack, got: l2.videoId });
  info(`11. DM Tools fx rain: ${await page("dt", { action: "fx", scene: "zz Music test Glade", preset: "rain" })}`);
  l2 = await until(() => L(1), (x) => x.videoId === rain, 20000);
  check(!!rain && l2.videoId === rain, "11. rain on the clearing: rain and storm", { want: rain, got: l2.videoId });
  await page("dt", { action: "fx", scene: "zz Music test Glade", preset: "off" });
  l2 = await until(() => L(1), (x) => x.videoId !== rain, 20000);
  check(l2.videoId !== rain, "11. the rain off: the clearing's own track again", l2.videoId);
}

// ---------- the headless player login ("Dustin (Player)") for the dip check ----------
// one CDP command to a page (evaluate only sends Runtime.evaluate)
function cdp(target, method, params = {}, ms = 10000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, ms);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id !== 1) return; clearTimeout(t); ws.close(); m.error ? reject(new Error(m.error.message)) : resolve(m.result); };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}

async function startPlayer() {
  const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
  if (!who.player) throw new Error('no user "Dustin (Player)"');
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const PORT = 9335, dir = path.join(os.tmpdir(), "malus-music-test-player");
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--autoplay-policy=no-user-gesture-required", "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 40; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`no page at ${prefix}`);
  };
  const join = await pageAt(`${FOUNDRY}/join`);
  await sleep(2000);
  // Foundry v14's join form, as dm-kit/panel/claude-login.mjs fills it for the Claude login (that one works)
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form at " + location.pathname;
    const o = [...s.options].find((o) => o.value === ${JSON.stringify(who.player)} || o.textContent.trim() === "Dustin (Player)");
    if (!o) return "no Dustin (Player) on the join form";
    if (o.disabled) return "Dustin (Player) is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000);
  if (joined !== "joining") throw new Error(joined);
  const game_ = await pageAt(`${FOUNDRY}/game`);
  for (let i = 0; i < 60; i++) { if (await evaluate(game_, "!!(window.game?.ready && globalThis.MalusScore?.levels)").catch(() => false)) break; await sleep(1000); }
  await sleep(3000);
  // one real click on the board (a trusted input event over CDP), so Foundry unlocks this login's sound
  await cdp(game_, "Input.dispatchMouseEvent", { type: "mousePressed", x: 640, y: 420, button: "left", clickCount: 1 }).catch(() => {});
  await cdp(game_, "Input.dispatchMouseEvent", { type: "mouseReleased", x: 640, y: 420, button: "left", clickCount: 1 }).catch(() => {});
  await sleep(1500);
  pass("8. a headless player login as Dustin (Player) is in the game");
  const ev = (x) => evaluate(game_, x, 30000);
  return {
    levels: () => ev(`({ ...globalThis.MalusScore.levels(), vol1: window.tubeApp?.players?.[0]?.getVolume?.() ?? null, locked: !!game.audio?.locked })`),
    async slider() {                                                     // the hook's sum is checked exactly; the iframe's own read lags, so it waits and only warns
      const a0 = await ev(`(() => { const a = window.tubeApp; const p = a?.players?.[0]; if (!p?.getVolume) return { ok: false, detail: "no layer 1 player here" };
        const g = globalThis.MalusScore.levels(), gain = g.fade * g.voice, mix = a.tabVolumes[0];
        const e20 = a._getEffectiveVolume(0, 20), want = Math.round(Math.round(mix * 20 / 100) * gain);
        a._applyAllVolumes(20);
        return { ok: e20 === want, e20, want, mix, gain, detail: "master 20 gives " + e20 + " (mix " + mix + ", gain " + gain.toFixed(2) + ", want " + want + ")" }; })()`);
      if (!a0 || a0.e20 === undefined) return a0 ?? { ok: false, detail: "the player window didn't answer" };
      await sleep(1500);
      const read = await ev(`window.tubeApp?.players?.[0]?.getVolume?.() ?? null`);
      await ev(`(window.tubeApp._applyAllVolumes(), true)`);
      await sleep(1500);
      const back = await ev(`window.tubeApp?.players?.[0]?.getVolume?.() ?? null`);
      return { ...a0, read, back, lag: read !== null && Math.abs(read - a0.e20) > 1, detail: `${a0.detail}; YouTube reads ${read} after 1.5 s, back to ${back}` };
    },
    async close() {
      try { const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1000); }; ws.onerror = r; }); } catch {}
      try { child.kill(); } catch {}
    },
  };
}

try {
  await run();
} catch (e) {
  fail(`the test stopped: ${e.message}`);
} finally {
  // what the score saw and did, for the cloud thread to read with the FAIL lines (their times match)
  if (fails) {
    const lv = await gmLevels();
    info("the score's trail in the Gamemaster window (last 80)", (lv?.score?.trail ?? ["(none: the Gamemaster window didn't answer)"]).join("\n"));
  }
  // put everything back: fights, the scene, the clock, the copy's Corruption, layer 1, the score's switch
  if (player) await player.close().catch(() => {});
  for (const c of made.combats) await page("end-fight", { run: RUN, combat: c }).catch(() => {});
  await score({ hold: true }).catch(() => {});
  if (timeMoved) await page("time", { advance: -timeMoved }).catch((e) => console.log(`  couldn't put the clock back: ${e.message}`));
  if (copy && !copy.restored) await page("corruption", { id: copy.id, value: copy.orig }).catch(() => {});
  const now = await page("who").catch(() => null);
  if (who.active && now?.active?.id !== who.active.id) await page("activate", who.active.id).catch(() => {});
  await sleep(6000);
  const back = await page("restore", before).catch((e) => ({ error: e.message }));
  console.log(`layer 1 put back as found, stopped: ${JSON.stringify(back)}, volume ${before.volume}`);
  await sleep(1000);
  if (!wasHeld) await score({ hold: false }).catch(() => {});
  const places = (await page("scenes").catch(() => [])).filter((s) => s.made && /^zz Music test (Kislev|Rat run|Glade)$/.test(s.name)).map((s) => s.id);
  await page("mark", { run: RUN, scenes: places }).catch(() => {});
  if (opt("--keep")) console.log(`kept for a look: actors ${made.actors.join(", ")}; scenes ${[...made.scenes, ...places].join(", ")} (delete the "zz Music test" ones by hand)`);
  else {
    const gone = await page("cleanup", { run: RUN, combats: made.every, actors: made.actors, scenes: [...made.scenes, ...places] }).catch((e) => [`cleanup failed: ${e.message}`]);
    console.log(`deleted what this test made: ${gone.join(", ") || "nothing"}`);
  }
}

console.log("13. Report whether this PC step's commands ran without an approval prompt (the PC session writes it in its report).");
console.log(fails ? `\n${fails} check(s) FAILED, ${warns} warning(s)` : `\nAll checks passed${warns ? `, ${warns} warning(s)` : ""}`);
process.exit(fails ? 1 : 0);
