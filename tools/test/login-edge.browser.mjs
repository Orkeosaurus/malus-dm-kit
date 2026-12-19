// The real browser check for closing the hidden login's Edge (dm-kit/panel/login-edge.mjs; brief
// project-files/briefs/hidden-login-storage.md). Cloud only, not in the node suite (it needs Chromium; about 30 s):
//   node tools/test/login-edge.browser.mjs            (CHROME=<path> for another Chromium)
// A page on a fresh profile saves a value, waits until it is on disk, then saves another and the browser is closed
// 2 s later, twice: once by a kill (what claude-login.mjs did before 2026-12-19), once by closeEdge with the real
// browserClose (Browser.close over the debug port). The value must survive closeEdge; the kill shows why it matters:
// Chromium writes page storage out at most about once a minute, so a kill drops the last minute's writes
// (2026-12-19: lost 40 s after the write, kept 70 s after). Prints PASS / FAIL lines and exits 1 on a FAIL.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/panel/login-edge.mjs")).href);
const CHROME = process.env.CHROME ?? "/opt/pw-browsers/chromium";
const PORT = 8766, CDP = 9338;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (ok, what, got) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `\n     got: ${JSON.stringify(got)}`}`); if (!ok) fails++; };
const INFO = (s) => console.log(`INFO ${s}`);

const server = http.createServer((req, res) => { res.setHeader("Content-Type", "text/html"); res.end("<!doctype html><title>store</title>"); }).listen(PORT);

// this machine's processes on a profile (pgrep), as edgePids is on Windows
const pids = (dir) => String(spawnSync("pgrep", ["-f", `user-data-dir=${dir}`], { encoding: "utf8" }).stdout ?? "")
  .split("\n").filter(Boolean).map(Number);
const killAll = (ids) => { for (const id of ids) { try { process.kill(id, "SIGKILL"); } catch { /* gone */ } } };

async function start(dir) {
  spawn(CHROME, ["--no-sandbox", "--headless=new", "--no-first-run", `--remote-debugging-port=${CDP}`, `--user-data-dir=${dir}`,
    `http://127.0.0.1:${PORT}/`], { stdio: "ignore", detached: true }).unref();
  for (let i = 0; i < 100; i++) {
    try {
      const pg = (await (await fetch(`http://127.0.0.1:${CDP}/json`)).json()).find((p) => p.type === "page" && p.url.startsWith(`http://127.0.0.1:${PORT}`));
      if (pg) return pg;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error("Chromium did not start");
}
function ev(pg, expression) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(pg.webSocketDebuggerUrl);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true } }));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) { ws.close(); resolve(m.result?.result?.value); } };
    ws.onerror = () => reject(new Error("CDP"));
  });
}

const dirs = [];
async function round(how) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "login-edge-"));
  dirs.push(dir);
  let pg = await start(dir);
  await ev(pg, "localStorage.setItem('pairing', 'old')");
  await sleep(8000);                                    // the first write of a page goes to disk within a few seconds
  await ev(pg, "localStorage.setItem('pairing', 'new')");
  await sleep(2000);
  let closed;
  if (how === "kill") { killAll(pids(dir)); closed = "killed"; }
  else closed = (await E.closeEdge({ pids: () => pids(dir), portOpen: () => E.portOpen(CDP), browserClose: () => E.browserClose(CDP),
    kill: killAll, sleep })).closed;
  for (let i = 0; i < 40 && pids(dir).length; i++) await sleep(250);
  pg = await start(dir);
  const got = await ev(pg, "localStorage.getItem('pairing')");
  killAll(pids(dir));
  for (let i = 0; i < 40 && pids(dir).length; i++) await sleep(250);
  fs.rmSync(dir, { recursive: true, force: true });
  return { closed, got };
}

try {
  const k = await round("kill");
  INFO(`killed 2 s after the write: the page read back "${k.got}" (Chromium had not written it out yet)`);
  const g = await round("gentle");
  check(g.closed === "gently", "closeEdge closed the browser over its debug port, with no kill", g.closed);
  check(g.got === "new", "the value saved 2 s before closeEdge is there after the restart", g.got);
} catch (e) {
  check(false, "the check ran", e?.message ?? String(e));
} finally {
  server.close();
  for (const d of dirs) { killAll(pids(d)); try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* still in use */ } }
}
process.exit(fails ? 1 : 0);
