// Gundrik's theme and the "foundry" playlist: the real test in Foundry (PC step 4).
// Run from the clone's top folder, with Foundry up, the hidden Claude login in the world, the
// Gamemaster window (Foundry app) open, and no players in the game:
//   node dm-kit/build-test/gundrik-theme/test-music.mjs            (reloads the Gamemaster window first)
//   node dm-kit/build-test/gundrik-theme/test-music.mjs --no-reload
//   node dm-kit/build-test/gundrik-theme/test-music.mjs --no-reload --wait 10   (minutes to wait for the click; 3 by default)
// It drives the "YouTube Music" macro through the hidden Claude login, as the DM's bridge does, so
// the music plays in the Gamemaster window. Sound there starts only after a click: the script says
// when Dustin needs to click once in that window, and waits for it (3 minutes, or --wait). Without the
// click the sound checks are not run (FAIL). A request left waiting for the click is cancelled before
// layer 1 is put back, so it can't start later over what was there.
// The track count is the live playlist's, minus the theme's tracks. A WARN names tracks that differ
// from the saved fallback list in dm-kit/foundry/music-library.json, so it can be refreshed in the cloud.
// It changes layer 1 of Foundry Tube while it runs and puts it back, stopped, at the end. Layer 2
// (the scene soundscape) is only read. It writes no file. Exit code 0 when every check passes.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { inPage } from "./page.mjs";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const THEME = ["f4-nJKC_x7U", "mLSzTDUpHdw", "RDbVYk-J9fI", "45grVh1GXLs"];
let SAVED = null;                                                         // the saved fallback list, to compare
try { SAVED = JSON.parse(fs.readFileSync("dm-kit/foundry/music-library.json", "utf8")).music.foundry; } catch { /* no compare */ }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0, warns = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const warn = (what) => { warns++; console.log(`WARN ${what}`); };
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const page = (what, arg = null, ms = 60000) => evaluate(found.page, `(${inPage.toString()})(${JSON.stringify(what)}, ${JSON.stringify(arg)})`, ms);
// The Gamemaster window can take a few seconds after a reload before it answers the relay.
async function yt(args, tries = 6) {
  for (let i = 1; ; i++) {
    const r = await page("yt", args, 60000);
    if (!/^the Gamemaster window didn't answer|^no Gamemaster window is open/.test(r) || i >= tries) return r;
    console.log(`  (the Gamemaster window didn't answer yet, trying again: ${i})`);
    await sleep(3000);
  }
}
const waitArg = process.argv.indexOf("--wait");
const WAIT_MIN = waitArg > 0 ? Math.max(1, Number(process.argv[waitArg + 1]) || 3) : 3;

// 1. The table
const who = await page("who");
console.log(`world ${who.world}, this login ${who.self}, Gamemaster window: ${who.tableGM ?? "none"}, players: ${who.players.join(", ") || "none"}`);
if (who.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (who.players.length) { console.log("FAIL players are in the game: test later (workflow rule 4)"); process.exit(1); }
if (!who.tableGM) { console.log("FAIL no Gamemaster window is open: open the Foundry app, log in as Gamemaster, then run this again"); process.exit(1); }
if (!who.tube || !who.narrator || !who.macro) { console.log(`FAIL missing: ${[!who.tube && "Foundry Tube", !who.narrator && "Malus Narrator", !who.macro && 'macro "YouTube Music"'].filter(Boolean).join(", ")}`); process.exit(1); }

// 2. The Gamemaster window loads the pushed soundscape.js only on a reload
if (!process.argv.includes("--no-reload")) {
  console.log("Reloading the Gamemaster window so it runs the pushed soundscape.js ...");
  await page("reload");
  for (let i = 0; i < 10 && (await page("gm-active")); i++) await sleep(500);
  let back = false;
  for (let i = 0; i < 60 && !(back = await page("gm-active")); i++) await sleep(1000);
  if (!back) { console.log("FAIL the Gamemaster window did not come back within a minute after the reload"); process.exit(1); }
  await sleep(10000);                                                     // modules ready, soundscape settled
  pass("Gamemaster window reloaded");
}
const before = await page("snapshot");
const l2before = await page("layer", 1);
console.log(`layer 1 as found: ${before.playlist.length} tracks (index ${before.index}), volume ${before.volume}; layer 2: ${l2before.title || "nothing"}`);

async function checks() {
  // 3. The library
  const lib = await yt({ action: "library" });
  check(/music "foundry"/.test(lib) && /theme "gundrik's deal" for Gundrik/.test(lib), "library lists music \"foundry\" and theme \"gundrik's deal\"", lib);

  // 4. The "foundry" playlist (waits for Dustin's click in the Gamemaster window)
  let r = await yt({ action: "music", name: "foundry" });
  console.log(`  music: ${r}`);
  if (/^waiting: sound is locked/.test(r)) {
    console.log(`>>> Dustin: click once anywhere in the Gamemaster window (Foundry app). Sound starts only after a click there. Waiting up to ${WAIT_MIN} minute${WAIT_MIN === 1 ? "" : "s"} ...`);
    for (let i = 0; i < WAIT_MIN * 12 && /^waiting/.test(r); i++) { await sleep(5000); r = await yt({ action: "music", name: "foundry" }); }
    console.log(`  music: ${r}`);
    if (/^waiting/.test(r)) {
      fail(`no click came in the Gamemaster window within ${WAIT_MIN} minute${WAIT_MIN === 1 ? "" : "s"}, so the sound checks were not run (run again with --no-reload --wait 10)`);
      console.log(`  cancel the waiting request: ${await yt({ action: "theme", end: true })}`);
      return;
    }
  }
  const started = /^layer 1: music "foundry" playing, (\d+) tracks shuffled/.exec(r);
  check(!!started || /^music "foundry" is already playing/.test(r), "music \"foundry\" plays on layer 1, shuffled", r);
  const live = !!started && !/YouTube couldn't be read/.test(r);
  if (started && !live) warn("YouTube's playlist page couldn't be read through Foundry Tube's proxies, so the saved list played (Dustin's later edits to the playlist won't show until it can)");
  let l1 = await page("layer", 0);
  const N = started ? Number(started[1]) : l1.n;                          // the playlist minus the theme's tracks
  check(N >= 100 && l1.n === N && !l1.ids.some((id) => THEME.includes(id)), `layer 1 holds the playlist minus the 4 theme tracks (${N}), no Uncut Gems track`, { reply: N, n: l1.n });
  if (SAVED?.tracks) {
    // After a click the answer is "already playing", so it can't say whether the live read worked; a
    // queue that differs from the saved list can only have come from the live playlist.
    const saved = new Set(SAVED.tracks.map((x) => x.id));
    const added = l1.ids.map((id, i) => `${id} "${l1.titles[i]}"`).filter((_, i) => !saved.has(l1.ids[i]));
    const gone = SAVED.tracks.filter((x) => !THEME.includes(x.id) && !l1.ids.includes(x.id)).map((x) => `${x.id} "${x.title}"`);
    if (added.length || gone.length) warn(`the live playlist differs from the saved fallback list (as of ${SAVED.tracksAsOf}); new: ${added.join(", ") || "none"}; gone: ${gone.join(", ") || "none"}`);
    else if (live) pass("the saved fallback list matches the live playlist");
  }
  check(l1.volume === 30, "layer 1 volume 30", l1.volume);
  r = await yt({ action: "music", name: "foundry" });
  check(/^music "foundry" is already playing/.test(r), "asking again leaves it playing (Gamemaster window confirms the track is playing)", r);
  const l2 = await page("layer", 1);
  check(l2.videoId === l2before.videoId && l2.volume === l2before.volume, "layer 2 (scene soundscape) untouched", { before: l2before, after: l2 });
  await sleep(3000);
  l1 = await page("layer", 0);
  check(l1.here === l1.videoId && !!l1.videoId, "another client (the Claude login) was sent the same track", { table: l1.videoId, claude: l1.here });

  // 5. Gundrik's theme over the music, then back
  await sleep(10000);
  const spot = await page("layer", 0);
  r = await yt({ action: "theme", name: "Gundrik's deal" });
  console.log(`  theme: ${r}`);
  check(/^layer 1: theme "gundrik's deal" playing \("The Ballad Of Howie Bling"\)/.test(r), "theme starts with The Ballad Of Howie Bling", r);
  check(/brings back music "foundry"/.test(r), "theme says theme end brings the foundry music back", r);
  l1 = await page("layer", 0);
  check(JSON.stringify(l1.ids) === JSON.stringify(THEME) && l1.volume === 40, "layer 1 holds the four Uncut Gems tracks in order, volume 40", { ids: l1.ids, volume: l1.volume });
  const line = await page("statusline");
  check(/Theme "gundrik's deal" is on layer 1/.test(line), "the soundscape status line reminds the DM the theme is on", line);
  if (who.helper) {
    const st = await page("helper-status");
    if (/Theme "gundrik's deal" is on layer 1/.test(st)) pass("DM Helper status shows the reminder");
    else warn(`DM Helper status has no soundscape line here (it shows one only on a scene the players are on): ${st.split("\n")[0]}`);
  }
  r = await yt({ action: "theme", name: "gundrik's deal" });
  check(/is already playing/.test(r), "asking for the theme again leaves it playing", r);
  r = await yt({ action: "theme", end: true });
  console.log(`  theme end: ${r}`);
  check(r === `theme "gundrik's deal" ended; layer 1 plays music "foundry"`, "theme end brings the foundry music back", r);
  l1 = await page("layer", 0);
  check(l1.n === N && l1.index === spot.index && l1.volume === 30, "the music is back on the same track, volume 30", { n: l1.n, index: l1.index, was: spot.index, volume: l1.volume });
  await sleep(3000);
  r = await yt({ action: "music", name: "foundry" });
  check(/^music "foundry" is already playing/.test(r), "and it is playing again", r);

  // 6. A theme on a quiet layer 1
  await page("clear");
  r = await yt({ action: "theme", pc: "Gundrik" });
  check(/^Gundrik has 2 themes: "gundrik's deal" .*"gundrik's stand"/.test(r), "a PC with two themes (2026-11-19: Gundrik's stand) is asked which", r);
  r = await yt({ action: "theme", name: "Gundrik's deal" });
  check(/theme "gundrik's deal" playing .* stops layer 1\.$/.test(r), "theme by name on a quiet layer 1", r);
  r = await yt({ action: "theme", end: true });
  l1 = await page("layer", 0);
  check(r === `theme "gundrik's deal" ended; layer 1 is quiet` && l1.n === 0, "theme end leaves layer 1 quiet", { r, n: l1.n });
  r = await yt({ action: "theme", end: true });
  check(r === "no theme is playing", "theme end with no theme says so", r);
}

try {
  await checks();
} catch (e) {
  fail(`the test stopped: ${e.message}`);
} finally {
  // First cancel a music or theme request still waiting for the click: left alone it would start
  // after the restore and replace what layer 1 held (it did in the first PC run).
  const left = await yt({ action: "theme", end: true }, 2).catch((e) => `couldn't cancel: ${e.message}`);
  if (left !== "no theme is playing") console.log(`  before putting layer 1 back: ${left}`);
  const back = await page("restore", before).catch((e) => ({ error: e.message }));
  console.log(`layer 1 put back as found, stopped: ${JSON.stringify(back)}, volume ${before.volume}`);
}

console.log(fails ? `\n${fails} check(s) FAILED, ${warns} warning(s)` : `\nAll checks passed${warns ? `, ${warns} warning(s)` : ""}`);
process.exit(fails ? 1 : 0);
