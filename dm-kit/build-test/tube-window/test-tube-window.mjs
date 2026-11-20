// The YouTube player stays the way it was left after a reload (brief project-files/briefs/tube-window.md,
// thread "Keep the YouTube player open after reloads", 2026-11-20): the real test in Foundry, for the PC step.
// Run from the clone's top folder:
//   node dm-kit/build-test/tube-window/test-tube-window.mjs
// Needs: Foundry up with the Malus world, the hidden Claude login (tools/claude-login.mjs), the Gamemaster
// window (the Foundry app) open, no player in the game. It refuses to run when a player is logged in.
// It drives the Foundry Tube player in the Gamemaster window through soundscape.js's op "tube" (the relay the
// DM Helper uses), and reloads that window four times with game.socket.emit("reload"), waiting up to 90 s each
// time: first so it runs the pushed narrator module, then once after each change. At the end the player is put
// back shown, at the place and minimized state it was found in. It changes nothing in the world and writes no
// file. Sound in the Gamemaster window waits for one click there afterwards (any reload does that).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { inPage } from "./page.mjs";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const RELOAD_S = 90;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0, reloads = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what} (at ${new Date().toTimeString().slice(0, 8)})${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const page = (what, arg = null, ms = 30000) => evaluate(found.page, `(${inPage.toString()})(${JSON.stringify(what)}, ${JSON.stringify(arg)})`, ms);

// The Gamemaster window's answer to op "tube", parsed; {why} when the answer isn't one (old code, no answer).
async function tube(arg = {}) {
  let r;
  try { r = await page("tube", arg, 20000); } catch (e) { return { why: String(e?.message ?? e) }; }
  try { const s = JSON.parse(r); return s && typeof s === "object" ? s : { why: r }; } catch { return { why: r }; }
}
// Only Dustin's window counts: while it is away, the relay can fall back to the Claude login's own player.
const fromGM = (s) => !!s && typeof s.shown === "boolean" && !!s.user && s.user !== "Claude";
const same = (a, b) => !!a && !!b && a.shown === b.shown && a.minimized === b.minimized && a.top === b.top && a.left === b.left;
const show = (s) => (fromGM(s) ? `${s.shown ? "shown" : "hidden"}, ${s.minimized ? "minimized" : "not minimized"}, top ${s.top}, left ${s.left}` : s?.why ?? "no answer");

// Reload the Gamemaster window, then wait for a NEW page there (its load time differs) whose tube window
// keeper has put the player back and is watching it.
async function reloadGM(before) {
  reloads++;
  await page("reload");
  const end = Date.now() + RELOAD_S * 1000;
  let s = null;
  while (Date.now() < end) {
    await sleep(2000);
    s = await tube();
    if (fromGM(s) && s.watching && (before === null || s.loaded !== before)) return s;
  }
  return { why: `the Gamemaster window did not come back with the tube window keeper within ${RELOAD_S} s (last answer: ${s?.why ?? JSON.stringify(s)})` };
}

// ---------- 1. the table ----------
const who = await page("who");
console.log(`world ${who.world}, this login ${who.self}, Gamemaster window: ${who.tableGM ?? "none"}, players: ${who.players.join(", ") || "none"}`);
if (who.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (who.players.length) { console.log("FAIL players are in the game: test later (workflow rule 4)"); process.exit(1); }
if (!who.tableGM) { console.log("FAIL no Gamemaster window is open: open the Foundry app, log in as Gamemaster, then run this again"); process.exit(1); }
if (!who.tube || !who.narrator) { console.log(`FAIL missing: ${[!who.tube && "Foundry Tube", !who.narrator && "Malus Narrator"].filter(Boolean).join(", ")}`); process.exit(1); }

// ---------- 2. the Gamemaster window runs the pushed module only after a reload ----------
console.log("Reloading the Gamemaster window so it runs the pushed narrator module (tube-window.js) ...");
let s = await reloadGM(null);
if (!fromGM(s)) { fail("the Gamemaster window answers op \"tube\" after its reload", s.why); process.exit(1); }
pass("the Gamemaster window reloaded and answers op \"tube\" (tube-window.js is running there)");
const start = s;
info(`as found after that reload: ${show(start)}; saved in its browser: ${start.saved ? JSON.stringify(start.saved) : "nothing (Foundry Tube's default)"}${start.restored?.length ? `; put back: ${start.restored.join(", ")}` : ""}`);

async function checks() {
  // ---------- 3. shown and moved ----------
  const A = { shown: true, minimized: false, top: 160, left: 240 };
  s = await tube({ show: true, minimized: false, top: 160, left: 240 });
  check(fromGM(s) && same(s, A) && same(s.saved, A), "shown at top 160, left 240, and saved at once", s);
  s = await reloadGM(s.loaded);
  if (!fromGM(s)) return fail("reload after showing", s.why);
  check(same(s, A), "after a reload: shown, at top 160, left 240", show(s));
  check(same(s.saved, A), "after a reload: what was saved is unchanged (Foundry Tube's startup hide was not saved over it)", s.saved);
  info(`put back on that load: ${s.restored?.join(", ") || "nothing"}`);

  // ---------- 4. minimized ----------
  const B = { ...A, minimized: true };
  s = await tube({ minimized: true });
  check(fromGM(s) && same(s, B) && same(s.saved, B), "minimized (still shown, same place), and saved", s);
  s = await reloadGM(s.loaded);
  if (!fromGM(s)) return fail("reload after minimizing", s.why);
  check(same(s, B), "after a reload: minimized, shown, at top 160, left 240", show(s));

  // ---------- 5. hidden ----------
  const C = { ...A, shown: false };
  s = await tube({ minimized: false, show: false });
  check(fromGM(s) && same(s, C) && same(s.saved, C), "un-minimized and hidden, and saved", s);
  s = await reloadGM(s.loaded);
  if (!fromGM(s)) return fail("reload after hiding", s.why);
  check(same(s, C), "after a reload: hidden, as it was left (same place, not minimized)", show(s));
}
await checks();

// ---------- 6. put it back: shown, where and how it was found ----------
const back = { shown: true, minimized: !!start.minimized, top: start.top ?? 100, left: start.left ?? 115 };
s = await tube({ show: true, minimized: back.minimized, top: back.top, left: back.left });
check(fromGM(s) && same(s, back) && same(s.saved, back),
  `put back: shown, ${back.minimized ? "minimized" : "not minimized"}, at top ${back.top}, left ${back.left}, and saved (the next reload keeps it open)`, s);

console.log(`>>> Dustin: the Gamemaster window was reloaded ${reloads} time${reloads === 1 ? "" : "s"}; click once anywhere in it so its sound can start again.`);
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
