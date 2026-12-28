// The trailer's recorder (brief project-files/briefs/trailer.md): films the hidden Claude login's page while a command
// runs, for footage of the real game. Run it from the clone's top folder with Foundry up and no player in the game:
//   node dm-kit/build-test/trailer/record.mjs --name tour -- node dm-kit/build-test/trailer/tour.mjs
//   node dm-kit/build-test/trailer/record.mjs --name fight -- node dm-kit/build-test/effects/test-effects.mjs
//   node dm-kit/build-test/trailer/record.mjs --name ui --mode screen --seconds 30
// --mode canvas (the default) records the map alone, as the page draws it (tokens, lights, effects, no windows), as
//   webm made by the browser itself, about 1 MB a second. --mode screen records the whole page with its windows and
//   chat, as a file of JPEG frames (.mjpeg) with their times beside it (.json), several MB a second: keep it short.
// --size 1920x1080 sets the page's size for the take (it goes back by itself when the recorder ends); --seconds N stops
//   the recording after N seconds (with no command, that is the whole take); --port another headless Edge's debug port
//   (a player's window, ../player-window.mjs); --fps, --quality (screen), --bps (canvas), --tail seconds kept after the
//   command ends; --out the folder (rec-lib.mjs OUT). A part file stays under 300 MB and no earlier take is written over.
// It changes nothing in the world. It refuses while a player is in the game. The command's own lines pass through;
// its exit code is told and does not fail the take. Prints PASS / FAIL / INFO lines; exits 1 when nothing was recorded.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { parseArgs, pacer, parts, MAX_PART } from "./rec-lib.mjs";

const FOUNDRY = "http://localhost:30000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const info = (s) => console.log(`INFO ${s}`);
const stop = (s) => { console.log(`FAIL ${s}`); process.exit(1); };

let o;
try { o = parseArgs(process.argv.slice(2)); } catch (e) { stop(e.message); }

// ---------- the page, and one lasting DevTools connection to it ----------
async function gamePage(port) {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function connect(page) {
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  const waiting = new Map(), handlers = new Map();
  let id = 0;
  const open = new Promise((ok, no) => { ws.onopen = () => ok(); ws.onerror = () => no(new Error("the DevTools connection failed")); });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); }
    else if (m.method) handlers.get(m.method)?.(m.params);
  };
  ws.onclose = () => { for (const w of waiting.values()) w.no(new Error("the DevTools connection closed")); waiting.clear(); };
  const send = (method, params = {}, ms = 30000) => new Promise((ok, no) => {
    const n = ++id;
    const t = setTimeout(() => { waiting.delete(n); no(new Error(`${method} timed out`)); }, ms);
    waiting.set(n, { ok: (r) => { clearTimeout(t); ok(r); }, no: (e) => { clearTimeout(t); no(e); } });
    try { ws.send(JSON.stringify({ id: n, method, params })); } catch (e) { clearTimeout(t); waiting.delete(n); no(e); }
  });
  const run = async (fn, arg = null, ms = 30000) => {
    const r = await send("Runtime.evaluate", { expression: `(${fn.toString()})(${JSON.stringify(arg)})`, returnByValue: true, awaitPromise: true }, ms);
    if (r.exceptionDetails) throw new Error(String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? "page error").split("\n")[0]);
    return r.result?.value;
  };
  return { open, send, run, on: (method, fn) => handlers.set(method, fn), close: () => { try { ws.close(); } catch { /* closed already */ } } };
}

// ---------- in the page: the map's own recorder (canvas mode) ----------
// Each call hands over what was recorded since the last one. With no recorder there (the first call, or the page was
// reloaded) and make, it starts one. With cut it ends the stream first, so the part file is whole, and forgets it.
// A recorder left by another take (one that was killed) is stopped and dropped, never read.
async function take(a) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let R = window.__trailerRec, started = null;
  if (R && R.id !== a.id) {                                 // an earlier take that was killed before its cut: not this film
    try { R.rec.ondataavailable = null; if (R.rec.state !== "inactive") R.rec.stop(); } catch { /* it is dropped either way */ }
    delete window.__trailerRec;
    R = null;
  }
  if (!R) {
    if (!a.make) return {};
    if (!globalThis.game?.ready || !globalThis.canvas?.ready) return { waiting: true };
    const view = canvas.app.view ?? canvas.app.canvas;
    const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    if (!mime) return { error: "this browser records no webm" };
    const rec = new MediaRecorder(view.captureStream(a.fps), { mimeType: mime, videoBitsPerSecond: a.bps });
    R = window.__trailerRec = { rec, q: [], id: a.id };
    rec.ondataavailable = (e) => { if (e.data?.size) R.q.push(e.data); };
    rec.start(500);
    started = { mime, w: view.width, h: view.height };
  }
  if (a.cut && R.rec.state !== "inactive") {
    const done = new Promise((r) => { R.rec.onstop = r; });
    R.rec.stop();
    await Promise.race([done, wait(3000)]);
  }
  const blobs = R.q.splice(0);
  if (a.cut) delete window.__trailerRec;
  let b64 = "";
  if (blobs.length) {
    const u = new Uint8Array(await new Blob(blobs).arrayBuffer());
    let s = "";
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    b64 = btoa(s);
  }
  return { started, b64, cut: !!a.cut, state: R.rec.state };
}

// ---------- start ----------
const page = await gamePage(o.port);
if (!page) stop(`no Foundry game page on debug port ${o.port} (the hidden Claude login: node tools/start-foundry.mjs)`);
const c = connect(page);
try { await c.open; } catch (e) { stop(e.message); }
const table = await c.run(() => ({ world: globalThis.game?.world?.id ?? null, ready: !!globalThis.game?.ready,
  players: globalThis.game?.users?.filter((u) => u.active && !u.isGM).map((u) => u.name) ?? [] })).catch((e) => ({ error: e.message }));
if (table.error || !table.ready) stop(`the page is not in a world yet (${table.error ?? "still loading"})`);
if (table.world !== "malus") stop(`the world is ${table.world}, not malus`);
if (table.players.length && o.port === 9333) stop(`players are in the game (${table.players.join(", ")}): the take waits until they leave`);
if (o.size) await c.send("Emulation.setDeviceMetricsOverride", { width: o.size.w, height: o.size.h, deviceScaleFactor: 1, mobile: false });
await c.send("Page.bringToFront").catch((e) => info(`could not bring the page to the front (${e.message}): a page that is not seen draws nothing`));
await sleep(1500);

let ending = false, failed = null;
const done = { files: [] };

// canvas mode: ask the page for its recording once a second, a new part when one is full or the page was reloaded
async function canvasLoop() {
  const P = parts(o.out, o.name, "webm", MAX_PART, { roll: false });
  const id = `${process.pid}-${Date.now()}`;                 // this take's own name for its recorder in the page
  let errors = 0;
  for (;;) {
    const last = ending;
    let r = null;
    try { r = await c.run(take, { id, fps: o.fps, bps: o.bps, make: !last, cut: last || P.full() }, 20000); errors = 0; }
    catch (e) { if (++errors === 1) info(`the page did not answer (${e.message}): asking again`); if (errors > 60) { failed = "the page stopped answering"; break; } }
    if (r?.error) { failed = r.error; break; }
    if (r?.started) { P.next(); info(`recording the map: ${r.started.w}x${r.started.h}, ${r.started.mime}`); }
    if (r?.b64) P.write(Buffer.from(r.b64, "base64"));
    if (r?.cut) P.next();
    if (last) break;
    await sleep(800);
  }
  done.files = P.close();
}

// screen mode: the page's own pictures as it paints them, no more than --fps a second
async function screenLoop() {
  const P = parts(o.out, o.name, "mjpeg");
  const keep = pacer(o.fps), stamps = [];
  let t0 = null;
  c.on("Page.screencastFrame", (p) => {
    c.send("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => {});
    const t = Number(p.metadata?.timestamp ?? Date.now() / 1000);
    if (ending || !keep(t)) return;
    t0 ??= t;
    P.write(Buffer.from(p.data, "base64"));
    stamps.push(Math.round((t - t0) * 1000));
  });
  await c.send("Page.startScreencast", { format: "jpeg", quality: o.quality, maxWidth: o.size?.w ?? 1920, maxHeight: o.size?.h ?? 1080, everyNthFrame: 1 });
  info("recording the whole page");
  while (!ending) await sleep(300);
  await c.send("Page.stopScreencast").catch(() => {});
  done.files = P.close();
  if (done.files.length) fs.writeFileSync(done.files[0].file.replace(/\.mjpeg$/, ".json"), JSON.stringify({ fps: o.fps, files: done.files.map((f) => path.basename(f.file)), ms: stamps }));
}

const loop = (o.mode === "canvas" ? canvasLoop() : screenLoop()).catch((e) => { failed = e.message; });

// ---------- the command, or the seconds ----------
let code = null;
const ran = !o.cmd.length ? null : new Promise((res) => {
  const child = spawn(o.cmd[0], o.cmd.slice(1), { stdio: "inherit" });
  child.on("error", (e) => { info(`the command did not start: ${e.message}`); code = -1; res(); });
  child.on("exit", (n) => { code = n; res(); });
});
const limit = o.seconds === null ? null : sleep(o.seconds * 1000);
await Promise.race([ran, limit, loop].filter(Boolean));
if (ran && code === null && !failed) info("the seconds are up: the recording stops here, the command runs on to its end");
if (!failed) await sleep(o.tail * 1000);
ending = true;
await loop;
if (o.size) await c.send("Emulation.clearDeviceMetricsOverride").catch(() => {});
c.close();
if (ran) { await ran; info(`the command ended with code ${code}`); }

// ---------- what was made ----------
if (failed) console.log(`FAIL the recording stopped: ${failed}`);
const good = done.files.filter((f) => f.bytes > 20000);
for (const f of done.files) console.log(`${f.bytes > 20000 ? "PASS recorded" : "FAIL too small:"} ${f.file} (${(f.bytes / 1048576).toFixed(1)} MB)`);
if (!done.files.length) console.log("FAIL nothing was recorded");
process.exit(good.length && !failed ? 0 : 1);
