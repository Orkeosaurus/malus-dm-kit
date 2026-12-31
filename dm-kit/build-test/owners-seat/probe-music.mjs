// Can the hidden Claude login run the music (issue #168, brief project-files/briefs/one-window-player.md, "Music")? The
// build's FIRST PC step: with no Gamemaster window open that hidden window drives Foundry Tube, and nobody can click in it.
//
//   node dm-kit/build-test/owners-seat/probe-music.mjs            (about 4 minutes)
//
// Needs: Foundry up with the Malus world, the hidden Claude login in, no player and no Gamemaster window. Run it from the
// clone's top folder. It needs nothing of the rest of the build, so it can run before the build goes to main. Every window
// it uses is muted: nothing is heard on the PC. It changes nothing in the world but Foundry Tube's own layer 2, which it
// stops again.
//   1  the hidden login's Edge is closed and started with --autoplay-policy=no-user-gesture-required, muted as ever, and
//      the Claude login goes in
//   2  what still holds its sound: nothing, or Foundry's own wait for a first click; then a made-up key press on the page,
//      then a real one through the debug port, until it is free
//   3  a scene mood is played there as the DM's own line would: does the video really run, for 15 seconds
//   4  a player's window (a sandbox copy's login) beside it: after one click there, does the same video run in it
// Prints PASS / FAIL / INFO lines, then one VERDICT line, and exits 1 if music does not run from the hidden window.
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { playerWindow } from "../player-window.mjs";
import { closeEdge, startEdge, startOutside, edgeArgs, commandLine, browserClose, portOpen, edgePids, stopPids } from "../../panel/login-edge.mjs";

const { findGamePage, evaluate, CDP_PORT: PORT, FOUNDRY } = await import(pathToFileURL(resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const FLAG = "--autoplay-policy=no-user-gesture-required", LAYER = 1;      // LAYER: soundscape.js plays a scene's mood there
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";   // as in panel\claude-login.mjs
const NAME = "MalusClaudeLogin", PROFILE = `J:\\Malus\\${NAME}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const info = (what, got) => console.log(`INFO  ${what}${got === undefined ? "" : `: ${typeof got === "string" ? got : JSON.stringify(got)}`}`);
const check = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${what}${got === undefined ? "" : `  (${typeof got === "string" ? got : JSON.stringify(got)})`}`); return ok; };
const stop = (why) => { console.log(`FAIL  ${why}`); process.exit(1); };
function cdp(page, method, params = {}) {
  return new Promise((ok, no) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl), t = setTimeout(() => { ws.close(); no(new Error(`${method}: no answer`)); }, 15000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id !== 1) return; clearTimeout(t); ws.close(); if (m.error) no(new Error(m.error.message)); else ok(m.result); };
    ws.onerror = () => { clearTimeout(t); no(new Error(`${method}: no connection`)); };
  });
}
// the join form of any Foundry login without a password
const JOIN = (name) => `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 40 && !document.querySelector("select"); i++) await sleep(500);
  const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
  const o = s && [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
  if (!o || o.disabled) return !s ? "no join form" : !o ? "no such login" : "that login is still in";
  s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
  await sleep(300);
  (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
  return "joining";
})()`;
const READY = "!!globalThis.game?.ready && !!globalThis.MalusSoundscape && !!globalThis.MalusTests && !!globalThis.window.tubeApp";
async function hiddenPage(ms) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(1500)) {
    const { page } = await findGamePage();
    if (page && await evaluate(page, READY, 5000).catch(() => false)) return page;
  }
  return null;
}
// layer 2 of Foundry Tube in a page: {video, state (1 = playing), time, muted...} | null
const TUBE = `(() => { const a = window.tubeApp, s = a?.tabsState?.[${LAYER}], p = a?.players?.[${LAYER}];
  return { video: p?.getVideoData?.()?.video_id ?? s?.localVideoId ?? s?.playlist?.[s.currentIndex]?.id ?? null, state: p?.getPlayerState?.() ?? null,
    time: Math.round((p?.getCurrentTime?.() ?? 0) * 10) / 10, volume: p?.getVolume?.() ?? null, locked: !!game.audio?.locked }; })()`;
async function runs(page, seconds) {                       // the video's own clock moves for that long
  const a = await evaluate(page, TUBE), t0 = Date.now();
  await sleep(seconds * 1000);
  const b = await evaluate(page, TUBE), real = (Date.now() - t0) / 1000;
  return { ok: b.state === 1 && b.time - a.time > real * 0.7, from: a, to: b, seconds: Math.round(real) };
}

// ---------- 0. the table ----------
let page = await hiddenPage(8000);
if (!page) stop("the hidden Claude login is not in the world with the narrator module and Foundry Tube on (node tools/start-foundry.mjs)");
const s0 = await evaluate(page, `({ world: game.world.id, in: game.users.filter((u) => u.active && u.name !== "Claude").map((u) => u.name),
  tube: game.modules.get("foundry-tube")?.version ?? null, core: game.version, was: MalusSoundscape.state(),
  player: game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin"))
    .map((a) => game.users.find((u) => !u.isGM && a.testUserPermission(u, "OWNER"))?.name).find(Boolean) ?? null })`);
if (s0.world !== "malus") stop("the Malus world is not running");
if (s0.in.length) stop(`${s0.in.join(", ")} is in the game: this test restarts the hidden login and needs nobody else in`);
info(`Foundry ${s0.core}, Foundry Tube ${s0.tube}; the scene's sound before the test`, s0.was);

// ---------- 1. the hidden login's Edge, with the switch ----------
const had = edgeArgs(PROFILE, PORT, `${FOUNDRY}/join`), args = had.includes(FLAG) ? had : [...had.slice(0, -1), FLAG, had.at(-1)];
info("the switch is", had.includes(FLAG) ? "in the login's own start already" : "added by this test");
// the bridge leaves the login to this start (login_watch.py; a bridge from before this build has no such address)
await fetch("http://127.0.0.1:30777/login-watch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ starting: true }),
  signal: AbortSignal.timeout(3000) }).catch(() => {});
const closed = await closeEdge({ pids: () => edgePids(NAME), portOpen: () => portOpen(PORT), browserClose: () => browserClose(PORT), kill: stopPids, sleep });
if (closed.closed === "stuck") stop("the hidden Edge would not close");
const how = await startEdge({ outside: () => startOutside(commandLine(EDGE, args), dirname(EDGE)),
  running: async () => edgePids(NAME).length > 0 || await portOpen(PORT), direct: () => spawn(EDGE, args, { detached: true, stdio: "ignore" }).unref() });
info("Edge was closed and started", `${closed.closed}, ${how.how}`);
let join = null;
for (let i = 0; i < 40 && !join; i++) {
  await sleep(1000);
  join = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((p) => p.type === "page" && p.url.startsWith(FOUNDRY)) ?? null, () => null);
}
if (!join) stop("the new Edge shows no page (node dm-kit/panel/claude-login.mjs brings the usual one back)");
await sleep(3000);
info("the join form", await evaluate(join, JOIN("Claude"), 40000).catch(() => "joining"));
page = await hiddenPage(120000);
if (!check(!!page, "1. the hidden login is back in the world with the switch on")) stop("run node dm-kit/panel/claude-login.mjs to bring the login back");
await sleep(5000);

// ---------- 2. what holds its sound ----------
const locked = () => evaluate(page, "!!game.audio?.locked");
let by = null;
if (!(await locked())) by = "nothing was needed after the start (or the module's own key did it)";
if (!by) {
  await evaluate(page, `document.dispatchEvent(new KeyboardEvent("keydown", { key: "F24", code: "F24", bubbles: true })), true`);
  await sleep(1500);
  if (!(await locked())) by = "a made-up key press on the page (what soundscape.js wakeSound does)";
}
if (!by) {
  for (const type of ["keyDown", "keyUp"]) await cdp(page, "Input.dispatchKeyEvent", { type, key: "F24", code: "F24", windowsVirtualKeyCode: 135 });
  await sleep(1500);
  if (!(await locked())) by = "a real key press through the debug port (the login's start must send one: claude-login.mjs)";
}
check(!!by, "2. the hidden window's sound is free", by ?? "Foundry still waits for a click there");
info("its audio contexts", await evaluate(page, `Object.fromEntries(["music", "environment", "interface"].map((k) => [k, game.audio?.[k]?.state ?? null]))`).catch((e) => e.message));

// ---------- 3. a mood, as the DM's line would play it ----------
const mood = await evaluate(page, `MalusSoundscape.handle({ op: "moods" }).then((t) => t.split("\\n")[0].split(":")[0])`);
info(`3. playing the mood "${mood}"`);
const said = await evaluate(page, `MalusSoundscape.handle({ op: "play", mood: ${JSON.stringify(mood)} })`, 60000).catch((e) => `error: ${e.message}`);
info("the module said", said);
let here = await runs(page, 15);
if (!here.ok) { await sleep(5000); here = await runs(page, 15); }          // an advert, a slow line
check(here.ok, "3. the video runs in the hidden window", here);

// ---------- 4. a player beside it ----------
let there = null;
if (here.ok && s0.player) {
  const P = playerWindow({ port: 9353, ready: "!!window.tubeApp" });
  try {
    await P.open(s0.player);
    info(`${s0.player}'s window before a click there`, await P.pv(TUBE));
    for (const type of ["mousePressed", "mouseReleased"]) await cdp(P.page(), "Input.dispatchMouseEvent", { type, x: 700, y: 450, button: "left", clickCount: 1 });
    await sleep(3000);
    // started anew, as a change of mood in play would be: a window that came in late is Foundry Tube's own affair, told here
    info("after the click", await P.pv(TUBE));
    // (Foundry Tube's own "autoplay" choice is off in a player's window: such a one hears the next track, not this one).
    // The stop is let land first: YouTube says "playing" a moment longer, and the module then took the track as running
    await evaluate(page, `MalusSoundscape.handle({ op: "stop" })`, 60000);
    for (let i = 0; i < 20 && (await evaluate(page, TUBE)).state === 1; i++) await sleep(500);
    info("stopped here", await evaluate(page, TUBE));
    info("the mood again, said", await evaluate(page, `MalusSoundscape.handle({ op: "play", mood: ${JSON.stringify(mood)} })`, 60000));
    await sleep(4000);
    there = await runs(P.page(), 10);
    if (!there.ok) { await sleep(5000); there = await runs(P.page(), 10); }      // an advert, a slow line
    const mine = await evaluate(page, TUBE);
    check(there.ok && there.to.video === mine.video, "4. the same video runs in the player's window", { there, mine });
  } catch (e) { check(false, "4. the player's window", e.message); } finally { await P.close(); }
} else if (here.ok) info("4. no sandbox copy's login to look from: not checked");

// ---------- the end ----------
await evaluate(page, `MalusSoundscape.handle({ op: ${JSON.stringify(s0.was?.stopped ? "stop" : s0.was?.layer2?.playing ? "resume" : "stop")} })`, 60000).then((t) => info("put back", t), (e) => info("put back", e.message));
console.log(here.ok
  ? `VERDICT  the hidden window can run the music${there?.ok ? ", and a player's window plays it" : ""}. What freed its sound: ${by}.`
  : "VERDICT  the hidden window can NOT run the music: stop here, the choice is Dustin's (the brief, Open points).");
process.exit(failed ? 1 : 0);
