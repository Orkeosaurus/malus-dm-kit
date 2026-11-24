// The real browser check for the narrator module's clock (issue #52, brief project-files/briefs/hidden-window-timers.md).
// Cloud only, not in the node suite (it needs Chromium and a display, and takes about 2.5 minutes):
//   xvfb-run -a node tools/test/hidden-window.browser.mjs            (CHROME=<path> for another Chromium)
// It serves malus-narrator/clock.js and clock-worker.js to a page that runs one job every second on the clock and
// one on the page's own setInterval, hides that page behind a second tab, and switches on the browser's hold-back of
// hidden pages after 5 s instead of 5 minutes (the same rule the Foundry app's window meets after 5 minutes). The
// clock's job must keep its second while the page's own timer falls to about once a minute. Raw CDP, not Playwright,
// whose pages never go hidden. Prints PASS / FAIL lines and exits 1 on a FAIL.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const CHROME = process.env.CHROME ?? "/opt/pw-browsers/chromium";
const WATCH_S = Number(process.env.WATCH_S ?? 130);
const PORT = 8765, CDP = 9339;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (ok, what, got) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `\n     got: ${JSON.stringify(got)}`}`); if (!ok) fails++; };

const PAGE = `<!doctype html><meta charset="utf-8"><title>clock</title><script type="module">
import { setInterval as every, clockReport } from "/clock.js";
const t0 = performance.now();
window.log = { clock: [], page: [] };
every(() => log.clock.push(performance.now() - t0), 1000);
setInterval(() => log.page.push(performance.now() - t0), 1000);
window.report = () => clockReport();
</script>`;
const server = http.createServer((req, res) => {
  const p = req.url.split("?")[0];
  if (p === "/") { res.setHeader("Content-Type", "text/html"); res.end(PAGE); return; }
  const f = { "/clock.js": "clock.js", "/clock-worker.js": "clock-worker.js" }[p];
  if (!f) { res.statusCode = 404; res.end(); return; }
  res.setHeader("Content-Type", "text/javascript");
  res.end(fs.readFileSync(path.join(DIR, f)));
}).listen(PORT);

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "clock-browser-"));
const chrome = spawn(CHROME, ["--no-sandbox", "--no-first-run", `--remote-debugging-port=${CDP}`, `--user-data-dir=${profile}`,
  "--enable-features=IntensiveWakeUpThrottling:grace_period_seconds/5", "--intensive-wake-up-throttling-policy=1",
  `http://localhost:${PORT}/`], { stdio: "ignore" });
const end = (code) => { try { chrome.kill(); } catch {} server.close(); fs.rmSync(profile, { recursive: true, force: true }); process.exit(code); };

try {
  let list = [];
  for (let i = 0; i < 20 && !list.some((t) => t.url.startsWith(`http://localhost:${PORT}`)); i++) {
    await sleep(500);
    try { list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json(); } catch {}
  }
  const target = list.find((t) => t.url.startsWith(`http://localhost:${PORT}`));
  if (!target) { console.log("FAIL the browser did not open the page (no display? run it under xvfb-run -a)"); end(1); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let n = 0;
  const waits = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waits.get(d.id)?.(d); };
  const ev = (expression) => new Promise((r) => { const id = ++n; waits.set(id, (d) => r(d.result?.result?.value));
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true } })); });
  await sleep(2000);
  await fetch(`http://127.0.0.1:${CDP}/json/new?about:blank`, { method: "PUT" });   // a tab in front: the page is hidden
  await sleep(1500);
  check(await ev("document.visibilityState") === "hidden", "the page is hidden behind another tab");
  console.log(`INFO watching for ${WATCH_S} s ...`);
  await sleep(WATCH_S * 1000);
  const log = JSON.parse(await ev("JSON.stringify(window.log)"));
  const rep = await ev("window.report()");
  const gaps = (xs) => xs.slice(1).map((x, i) => Math.round(x - xs[i]));
  const most = (xs) => Math.max(0, ...gaps(xs));
  check(rep?.kind === "worker", "the clock runs on its worker", rep);
  check(most(log.page) >= 30000, `the page's own timer was held back (its longest gap ${Math.round(most(log.page) / 1000)} s)`, gaps(log.page).slice(-6));
  check(log.clock.length >= WATCH_S - 5 && most(log.clock) <= 1500,
    `the clock's job kept its second: ${log.clock.length} runs, longest gap ${most(log.clock)} ms`, gaps(log.clock).filter((g) => g > 1100));
  check(rep?.visibility === "hidden" && rep.hiddenSeconds >= WATCH_S - 5, `the clock's report says hidden for ${rep?.hiddenSeconds} s`, rep);
  check(rep?.lateMs <= 1500 && rep?.pageTimersLateMs >= 30000,
    `the report: clock jobs at most ${rep?.lateMs} ms late, the page's own timer ${Math.round((rep?.pageTimersLateMs ?? 0) / 1000)} s`, rep);
  console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
  end(fails ? 1 : 0);
} catch (e) {
  console.log(`FAIL ${e?.stack ?? e}`);
  end(1);
}
