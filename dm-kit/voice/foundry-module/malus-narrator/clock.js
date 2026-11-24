// Malus Narrator: a clock that keeps time in a window that is minimized or covered (issue #52, brief
// project-files/briefs/hidden-window-timers.md). Chrome, and so the Foundry app, holds a page's timers back to about
// once a minute when it has been hidden for 5 minutes and silent; a dedicated worker's timers are not held back, and
// the message it posts wakes the page at once. So every file in this module takes setTimeout, setInterval,
// clearTimeout and clearInterval from here, by those same names, and its calls stay as they are:
//   import { setTimeout, setInterval } from "./clock.js";
// The worker (clock-worker.js) keeps the times; at each one it posts the job's id and this page runs the job. Where no
// worker can run (Node, the cloud tests; a worker the page refuses or that fails to load) the same names are the
// page's own timers, looked up at each call. The health report carries clockReport() (health.js).
// This file must never use the bare names inside: here they are its own exports, so the page's are globalThis.*.
// Tests: tools/test/clock.test.mjs (a fake worker, and a check that every module file imports from here),
// tools/test/hidden-window.browser.mjs (a real hidden page, cloud only); in Foundry dm-kit/build-test/hidden-window/.

const WINDOW_MS = 180000;                 // the report covers the last 3 minutes
const KEEP_MS = 10 * 60000;               // samples older than this are dropped
const SAMPLE_MS = 50;                     // lateness under this is not worth keeping

// What setTimeout and setInterval hand back here: the clock's own object, never a number a page timer could also use.
class Handle {
  constructor(id) { this.id = id; }
  unref() { return this; }                // as a Node timer has (score.js, soundscape.js, fight.js, tube-window.js call it)
}

// opts are for the tests; the defaults are the real ones.
export function makeClock({
  Worker = globalThis.Worker, host = globalThis, workerUrl = null, doc = globalThis.document ?? null,
  now = () => globalThis.performance.now(), wall = () => Date.now(),
  reportError = (e) => (typeof globalThis.reportError === "function" ? globalThis.reportError(e) : console.error(e)),
} = {}) {
  let kind = null, why = null, worker = null, next = 1, canary = false, hiddenAt = null;
  const jobs = new Map(), late = [], pageLate = [];       // jobs: handle id -> {h, fn, args, ms, every, last, due, page?}
  const clearOnPage = (id) => { host.clearTimeout(id); host.clearInterval(id); };   // either kind, as the page's own do

  const note = (list, ms) => {
    if (!(ms > SAMPLE_MS)) return;
    const t = now();
    list.push([t, ms]);
    while (list.length && (list[0][0] < t - KEEP_MS || list.length > 1000)) list.shift();
  };
  if (doc?.addEventListener) {
    hiddenAt = doc.visibilityState === "hidden" ? wall() : null;
    doc.addEventListener("visibilitychange", () => {
      hiddenAt = doc.visibilityState === "hidden" ? (hiddenAt ?? wall()) : null;
    });
  }

  const run = (j) => { try { j.fn(...j.args); } catch (e) { reportError(e); } };
  const onPage = (j) => (j.every
    ? host.setInterval(() => run(j), j.ms)
    : host.setTimeout(() => { jobs.delete(j.h.id); run(j); }, Math.max(0, j.due - now())));   // what is left of its time

  function fallBack(reason) {
    if (kind !== "worker") return;
    kind = "timers"; why = reason;
    try { worker?.terminate?.(); } catch {}
    worker = null;
    for (const j of jobs.values()) j.page = onPage(j);
  }

  function start() {
    if (kind) return kind === "worker";
    try {
      if (typeof Worker !== "function") throw new Error("no worker in this place");
      worker = new Worker(workerUrl ?? new URL("./clock-worker.js", import.meta.url));
      worker.onmessage = (e) => fire(e.data);
      worker.onerror = (e) => fallBack(`the worker failed: ${e?.message ?? "it did not load"}`);
      kind = "worker";
    } catch (e) {
      kind = "timers"; why = String(e?.message ?? e); worker = null;
    }
    if (kind === "worker" && doc) {       // one plain page timer beside the clock: how hard the browser holds this window
      let prev = now();
      host.setInterval(() => { const t = now(); note(pageLate, t - prev - 1000); prev = t; }, 1000);
      canary = true;
    }
    return kind === "worker";
  }

  function fire(id) {
    const j = jobs.get(id);
    if (!j || j.page !== undefined) return;
    const t = now();
    if (j.every) {
      if (t - j.last < j.ms / 2) return;    // fires that stacked up behind a busy page: one run, not a burst
      note(late, t - j.last - j.ms);
      j.last = t;
    } else {
      jobs.delete(id);
      note(late, t - j.due);
    }
    run(j);
  }

  function set(fn, ms, args, every) {
    if (typeof fn !== "function" || !start()) return every ? host.setInterval(fn, ms, ...args) : host.setTimeout(fn, ms, ...args);
    ms = Math.max(0, Number(ms) || 0);
    const h = new Handle(next++), t = now();
    jobs.set(h.id, { h, fn, args, ms, every, last: t, due: t + ms });
    // the delay, not a due time: the worker sets them in the order they came, so jobs with one delay keep their order
    worker.postMessage({ op: "set", id: h.id, ms, every });
    return h;
  }

  function clear(h) {
    if (h instanceof Handle) {
      const j = jobs.get(h.id);
      if (!j) return;
      jobs.delete(h.id);
      if (j.page !== undefined) clearOnPage(j.page);
      else worker?.postMessage({ op: "clear", id: h.id });
      return;
    }
    if (h !== undefined && h !== null) clearOnPage(h);
  }

  function report() {
    const since = now() - WINDOW_MS;
    const most = (list) => Math.round(list.reduce((m, [at, ms]) => (at >= since && ms > m ? ms : m), 0));
    return {
      kind: kind ?? "not started", why, jobs: jobs.size,
      visibility: doc?.visibilityState ?? null,
      hiddenSeconds: hiddenAt === null ? 0 : Math.round((wall() - hiddenAt) / 1000),
      windowSeconds: WINDOW_MS / 1000,
      lateMs: most(late),                               // the clock's jobs, at their worst in the window
      pageTimersLateMs: canary ? most(pageLate) : null, // a plain page timer beside them
    };
  }

  return {
    setTimeout: (fn, ms, ...args) => set(fn, ms, args, false),
    setInterval: (fn, ms, ...args) => set(fn, ms, args, true),
    clearTimeout: clear, clearInterval: clear, report,
  };
}

const CLOCK = makeClock();                // this window's one clock
export const setTimeout = CLOCK.setTimeout;
export const setInterval = CLOCK.setInterval;
export const clearTimeout = CLOCK.clearTimeout;
export const clearInterval = CLOCK.clearInterval;
export const clockReport = () => CLOCK.report();
