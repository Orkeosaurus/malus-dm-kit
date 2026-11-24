// The Gamemaster window keeps time when it is minimized (issue #52, brief project-files/briefs/hidden-window-timers.md
// "How to check it worked"): the real test, for the PC step. Run from the clone's top folder with no player in the
// game, after the sync, the deploy check and node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale:
//   node dm-kit/build-test/hidden-window/test-hidden.mjs
// Up to about 12 minutes (run it in the background when the session cuts commands at 10). Dustin minimizes the
// Foundry app (the Gamemaster window) before it starts and leaves it minimized, with nothing playing in it, until it
// ends; the test says so first and waits for it. A covered window may not count as hidden in the Foundry app: minimized
// is the sure way.
// Checks:
// 0. the table's window is Dustin's Gamemaster login (its health report, not the Claude login's) and runs this build:
//    its report has "clock" and the clock runs on its worker;
// 1. that window has been hidden for 5.5 minutes (it waits up to 2 minutes for the window to go hidden, then up to
//    7 minutes from then);
// 2. over 3 minutes hidden, its health reports (one every 20 s) come at most 25 s apart (#27's runs saw 52 s and more);
// 3. over those minutes its clock still ran on its worker and its jobs were at most 3 s late, while a plain page timer
//    beside them was held back by 20 s or more: the window was held back and the clock kept time;
// 4. a ready check marked "test" (the DM is never told) in the conversation that window's panel follows: the window
//    tells the bridge who is expected within 8 s (its panel's poll), still hidden; then the test cancels it. Last, as
//    it may chime. Not run (a ready check already open, or nobody expected): the run is "not proven".
// What it changes: nothing in the world; one test ready check, cancelled. Prints PASS / FAIL / INFO lines. Exits 0 when
// every check passed, 1 on a FAIL, 2 when the run proved nothing (the window was not hidden long enough or was not
// held back: sound playing in it?): then run it again with the window minimized and silent; no fix is owed.
import { sleep, pass, fail, info, check, failures, get, post, state, preflight } from "../fresh-conversation/lib.mjs";

const HIDDEN_S = 330, FIRST_HIDDEN_WAIT_S = 120, HIDDEN_WAIT_S = 7 * 60;
const WATCH_S = 180, GAP_S = 25, LATE_MS = 3000, HELD_MS = 20000, READY_S = 8;
const notProven = [];
const finish = () => {
  const n = failures();
  if (n) console.log(`${n} check(s) FAILED`);
  else if (notProven.length) console.log(`NOT PROVEN: ${notProven.join("; ")}. Run it again with the Foundry app minimized and silent.`);
  else console.log("all checks passed");
  process.exit(n ? 1 : notProven.length ? 2 : 0);
};

// ---------- 0. the table's window ----------
const { f, table } = await preflight();
const health = async () => { try { const h = await get("/health"); return { s: h?.health_seconds ?? null, h: h?.health ?? null }; } catch (e) { return { s: null, h: null, error: String(e?.message ?? e) }; } };
const gm = table.gms.find((n) => n !== "Claude");
if (!gm) { fail("0. the Foundry app is logged in as a Gamemaster (only the Claude login is in the world)", table.gms); finish(); }
let beat = await health();
for (let i = 0; i < 25 && (beat.h?.reportedBy !== gm || beat.s > 25); i++) { await sleep(1000); beat = await health(); }
check(beat.h?.reportedBy === gm, `0. the table's window is ${gm}'s, not the Claude login's (it sends the health report)`, beat.h?.reportedBy ?? beat);
const clock = beat.h?.clock;
if (!clock) { fail("0. the table's window runs this build (its health report has \"clock\"): reload it with node dm-kit/build-test/reload-gm/reload-gm.mjs", Object.keys(beat.h ?? {})); finish(); }
check(clock.kind === "worker", "0. the table's window runs its timers on the clock's worker", clock);
if (failures()) finish();

// The window's own view, as of its last report plus the time since (a report comes every 20 s and on each change).
// A "beat" is one read of GET /health: {s: seconds since the window's last report, h: that report}.
const hiddenFor = (x) => (x.h?.clock?.visibility === "hidden" ? (x.h.clock.hiddenSeconds ?? 0) + (x.s ?? 0) : 0);

// ---------- 1. hidden long enough ----------
console.log(">>> Dustin: minimize the Foundry app (the Gamemaster window) now and leave it minimized, with nothing playing in it, until this ends (about 10 minutes).");
let seen = null;
for (const t0 = Date.now(); Date.now() - t0 < FIRST_HIDDEN_WAIT_S * 1000;) {
  beat = await health();
  if (hiddenFor(beat) > 0) { seen = Date.now(); break; }
  await sleep(2000);
}
if (!seen) {
  info(`1. the window stayed in view for ${FIRST_HIDDEN_WAIT_S} s (${beat.h?.clock?.visibility ?? "unknown"})`);
  notProven.push("the window was never hidden"); finish();
}
info(`1. the window is hidden (${Math.round(hiddenFor(beat))} s so far); waiting until it has been hidden ${HIDDEN_S} s`);
let lastNote = 0;
while (hiddenFor(beat) < HIDDEN_S && Date.now() - seen < HIDDEN_WAIT_S * 1000) {
  await sleep(5000);
  const was = hiddenFor(beat);
  beat = await health();
  if (was > 0 && hiddenFor(beat) === 0) info("1. the window came back into view: waiting again (leave it minimized)");
  if (Date.now() - lastNote > 60000) { lastNote = Date.now(); info(`1. hidden ${Math.round(hiddenFor(beat))} s`); }
}
if (hiddenFor(beat) < HIDDEN_S) {
  info(`1. the window was hidden only ${Math.round(hiddenFor(beat))} s in ${HIDDEN_WAIT_S / 60} minutes`);
  notProven.push("the window was not hidden long enough"); finish();
}
pass(`1. the window has been hidden ${Math.round(hiddenFor(beat))} s (the browser holds a hidden page back after 300 s)`);

// ---------- 2. its reports keep coming ----------
const arrivals = [];                                     // when each report came (the one before the watch counts too)
let lastS = Infinity, back = false;
const watchStart = Date.now();
for (const t0 = watchStart; Date.now() - t0 < WATCH_S * 1000;) {
  await sleep(1000);
  const x = await health();
  if (typeof x.s !== "number") continue;
  if (x.s < lastS) {
    arrivals.push(Date.now() - x.s * 1000);
    if (x.h?.clock?.visibility !== "hidden") back = true;
    beat = x;
  }
  lastS = x.s;
}
const gaps = arrivals.slice(1).map((t, i) => Math.round((t - arrivals[i]) / 1000));
const tail = arrivals.length ? Math.round((Date.now() - arrivals.at(-1)) / 1000) : WATCH_S;   // the last report to the watch's end
const worst = Math.max(tail, ...gaps);
if (back) { info("2. the window came into view during the watch"); notProven.push("the window was in view during the watch"); }
check(arrivals.length >= 2 && worst <= GAP_S,
  `2. over ${WATCH_S} s hidden its health reports came at most ${worst} s apart (one every 20 s; at most ${GAP_S})`,
  { gaps_s: gaps, since_last_s: tail });

// ---------- 3. its clock kept time while the window was held back ----------
const c = beat.h?.clock ?? {};
check(c.kind === "worker", "3. the clock still ran on its worker at the watch's end (a worker that failed hands its jobs to the page's timers)", c);
check(typeof c.lateMs === "number" && c.lateMs <= LATE_MS,
  `3. its clock's jobs were at most ${c.lateMs} ms late over the last ${c.windowSeconds} s (at most ${LATE_MS})`, c);
if (typeof c.pageTimersLateMs === "number" && c.pageTimersLateMs >= HELD_MS)
  pass(`3. the window was held back: a plain page timer there came ${Math.round(c.pageTimersLateMs / 1000)} s late (so the check above was a real one)`);
else {
  info(`3. a plain page timer in the window was only ${Math.round((c.pageTimersLateMs ?? 0) / 1000)} s late: the browser was not holding it back (sound playing there?)`);
  notProven.push("the window was not held back during the watch");
}

// ---------- 4. the panel's poll in that window ----------
const views = await (async () => { try { return JSON.parse(String(await f.ev(`(() => { const u = game.users.getName(${JSON.stringify(gm)}); const s = game.scenes.get(u?.viewedScene); return JSON.stringify(s ? { scene: s.name, sandbox: !!s.getFlag("world", "tutorial") } : null); })()`))); } catch { return null; } })();
const mode = (views ? views.sandbox : table.active?.sandbox) ? "tutorial" : "campaign";
info(`4. ${gm}'s window views ${views?.scene ? `"${views.scene}"` : "no known scene (the table's active scene is used)"}: the ${mode} conversation`);
const readyNow = async () => (await state(mode, 999999)).ready ?? null;
const open = await readyNow().catch(() => null);
// The bridge shows "nobody answered yet" and "nobody is expected" alike, so first: does the window expect anyone? The
// same reading of Foundry as ready.js makes there (the Gamemaster login is expected while it plays a PC whose player
// is away), made in the Claude login.
const expect = await f.ev("JSON.stringify(globalThis.MalusReady?.expectedNow?.() ?? null)").then((x) => JSON.parse(String(x))).catch(() => null);
if (open?.open) { info("4. a ready check is already open there: left alone, check 4 not run"); notProven.push("check 4 did not run (a ready check was open)"); }
else if (Array.isArray(expect) && !expect.length) {
  info("4. nobody would be expected in a ready check now (the Gamemaster login plays no PC): check 4 can't time the window, not run");
  notProven.push("check 4 could not run (nobody expected)");
} else {
  try { await post("/ready", { op: "start", mode, reason: "a build test (hidden window)", by: "build test", test: true }); }
  catch (e) { fail("4. the bridge started a test ready check", String(e?.message ?? e)); finish(); }
  const t0 = Date.now();
  let got = null;
  while (Date.now() - t0 < 20000) {
    const r = await readyNow().catch(() => null);
    if (r?.expected?.length) { got = { s: (Date.now() - t0) / 1000, who: r.expected.map((p) => p.name) }; break; }
    await sleep(250);
  }
  try { await post("/ready", { op: "cancel", mode, by: "build test" }); } catch (e) { info(`4. the cancel failed: ${e?.message ?? e}`); }
  if (!got) fail(`4. the window told the bridge who is expected within ${READY_S} s (nothing in 20 s)`);
  else check(got.s <= READY_S, `4. the window told the bridge who is expected after ${got.s.toFixed(1)} s (${got.who.join(", ")}; at most ${READY_S})`, got);
  // still hidden? (a window brought back sends a report at once, so this read is current)
  const after = await health();
  if (after.h?.clock?.visibility === "hidden") pass("4. the window was still hidden when it answered");
  else { info(`4. the window was ${after.h?.clock?.visibility ?? "unknown"} by then`); notProven.push("the window was in view at check 4"); }
}
finish();
