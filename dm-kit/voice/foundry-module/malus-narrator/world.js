// Malus Narrator: the world timeline in Foundry (world timeline Build 1, engine half, thread "Build the living world
// timeline", #30). Brief: project-files/briefs/world-timeline.md, "Design" section 4.
//
// It loads the world timeline (timeline.json, deployed beside world-sheets.json in the world's dm-helper folder) once,
// builds the calendar from it and anchors it to Calendaria's years, keeps one world state per space and exposes
// globalThis.MalusWorld for the DM Helper macro:
//   days(space, from, to)   the world's lines for game days from+1 .. to (the helper's runDays: pass, tick, a hand move)
//   statusLine(space)       the one line status gains
//   act(space, args)        the helper's `world` action: news, sheet (Build 3), heard, history, about, today, test; from Build 2 (the
//                           chain) gone, avert, delay, restore, who, newparty, reset; from the branching timeline (#45)
//                           weaken, changed
//   health()                for Check Malus: how many events loaded, or why not
// Day numbers are the DM Helper's own: whole days of world time, counted from midnight by the active calendar.
// The world state is flag world.dmHelperWorld on that space's helper journal ("DM Helper" or "DM Helper (Sandbox)"):
// seed, start, averted, gone, delayed, weakened (each with its day and why), done, told, heard, warned, here (region states the
// party was last found in), holy (the holy days told, #191), ended, tests, v, and noSpotSaid (the no-place line
// was said once). The sandbox has its own. A sandbox reset puts back the helper's start (sandbox.js restoreHelper),
// so the sandbox's world goes back to what it was when the sandbox was built, or to none.
// Nothing here asks a model for anything: the engine (world-engine.js) works every line out of the one data file, so
// no model makes, picks, words or changes an event in play (Dustin, 2026-11-20). GM material: never shown to players.
// GENERIC: no setting, place or person name lives in this file.
import * as E from "./world-engine.js";
import { activeSpace, helperJournalName } from "./space.js";

const FLAG = "dmHelperWorld";
const BUILD = "world 2027-01-01 holy days 2";   // change it when world.js or world-engine.js changes
const file = () => `worlds/${game.world.id}/dm-helper/timeline.json`;
const CAL = () => globalThis.CALENDARIA?.api ?? null;
let data = null, dataError = null, calCache = null, calError = null;

async function load(force = false) {
  if (data && !force) return data;
  try {
    const r = await fetch(`${file()}?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    data = await r.json();
    dataError = null;
    calCache = null;
  } catch (e) {
    data = null;
    dataError = `the timeline file did not load (${e.message}); a deploy puts it in the world's dm-helper folder`;
  }
  return data;
}

// ---------- the clock: the DM Helper's day numbers (this must count days as dm-helper.js's DAYS does), and the timeline's calendar anchored to Calendaria's years ----------
function clock() {
  const api = CAL();
  const cal = (() => { try { return api?.getActiveCalendar?.() ?? null; } catch (e) { return null; } })();
  const d = cal?.days ?? game.time.calendar?.days ?? {};
  const spm = Number(d.secondsPerMinute) || 60, S = (Number(d.hoursPerDay) || 24) * (Number(d.minutesPerHour) || 60) * spm;
  let off = 0;
  if (api?.timestampToDate && api?.dateToTimestamp) {
    try {
      const n = api.timestampToDate(game.time.worldTime);
      const mid = api.dateToTimestamp({ year: n.year, month: n.month, day: n.day, hour: 0, minute: 0 });
      off = ((mid % S) + S) % S;
    } catch (e) { off = 0; }
  }
  return { S, off };
}
const dayAt = (ts, c = clock()) => Math.floor((Number(ts) - c.off) / c.S);
// This space's world time: the world clock while one of its scenes is active, else the date it parked (space.js)
function timeOf(space) {
  if (activeSpace() === space) return game.time.worldTime;
  const j = journalOf(space === "campaign" ? "campaign" : "sandbox");
  const t = space === "campaign" ? j?.getFlag("world", "dmHelperParked")?.t : j?.getFlag("world", "sandboxTime")?.t;
  return Number.isFinite(Number(t)) ? Number(t) : game.time.worldTime;
}
const todayOf = (space) => dayAt(timeOf(space));
// The first day of the current year by Calendaria, found by walking back to where its year changes, gives the anchor;
// the timeline's year must be as long as Calendaria's, else nothing runs and the status line says so.
function calendar(d) {
  if (calCache) return calCache;
  const api = CAL();
  if (!api?.timestampToDate) { calError = "the calendar module (Calendaria) is not loaded"; return null; }
  const months = d?.calendar?.months;
  if (!Array.isArray(months) || !months.length) { calError = "the timeline file has no calendar"; return null; }
  try {
    const c = clock(), noon = (n) => n * c.S + c.off + Math.floor(c.S / 2);
    const yearOf = (n) => Number(api.timestampToDate(noon(n)).year);
    const n0 = dayAt(game.time.worldTime, c), y0 = yearOf(n0);
    const len = months.reduce((s, m) => s + Number(m.days), 0);
    let first = n0;
    for (let k = 0; k < len + 5 && yearOf(first - 1) === y0; k++) first--;
    if (yearOf(first + len - 1) !== y0 || yearOf(first + len) !== y0 + 1) {
      calError = `Calendaria's year ${y0} is not ${len} days long as the timeline's calendar is`;
      return null;
    }
    calCache = { cal: E.anchoredCalendar({ months }, y0, first), year: y0, first };
    calError = null;
    return calCache;
  } catch (e) { calError = `the calendar could not be read (${e.message})`; return null; }
}
function calendariaDate(space) {
  try { const api = CAL(); return api.formatDate(api.timestampToDate(timeOf(space))); } catch (e) { return null; }
}

// ---------- the world state, one per space ----------
const journalOf = (space) => game.journal.getName(helperJournalName(space));
const readWorld = (space) => journalOf(space)?.getFlag("world", FLAG) ?? null;
async function save(space, st) {
  const j = journalOf(space);
  if (!j) return;
  // replace the whole flag: an update merges nested objects, so a key deleted from gone, averted, delayed or weakened (restore,
  // test clear) would otherwise stay in the stored state (PC step 2026-12-04, check 8c)
  await j.unsetFlag("world", FLAG);
  await j.setFlag("world", FLAG, st);
}
// a world starts the first time it is asked or moved: a random seed of its own, and the day before its first new day
async function stateOf(space, start) {
  const st = readWorld(space);
  if (st?.seed) return st;
  const fresh = E.newWorld({ seed: foundry.utils.randomID(16), start, version: data?.version ?? 1 });
  await save(space, fresh);
  return fresh;
}
let queue = Promise.resolve();
function serial(fn) { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; }

// the party's spot: the middle of the largest group of PCs in the travel state (travel.js), or null
function spotOf(space, d) {
  const T = globalThis.MalusTravel;
  if (!T?.readState || !T?.party) return null;
  try {
    const st = T.readState(space);
    return E.partySpot(T.party(space).map((a) => st.pcs?.[a.id]?.w).filter(Array.isArray), d?.miles_per_px);
  } catch (e) { return null; }
}
const NO_SPOT = 'World: news of the world reaches the party only once its place is set on the travel maps ' +
  '(Scene Maker journey {op: "set"}); until then only what is seen in the sky and the holy days.';

// ---------- what the DM Helper calls ----------
async function days(space, from, to) {
  if (!(Number(to) > Number(from))) return [];
  const d = await load();
  const c = d && calendar(d);
  if (!c) return [];
  return serial(async () => {
    const st = await stateOf(space, from);
    const spot = spotOf(space, d);
    const r = E.days(E.withTests(d, st), st, c.cal, from, to, spot);
    const lines = [...r.lines];
    if (!spot && !st.noSpotSaid) { lines.push(NO_SPOT); r.state.noSpotSaid = true; }
    if (spot) delete r.state.noSpotSaid;
    await save(space, r.state);
    return lines;
  });
}
async function statusLine(space) {
  const d = await load();
  if (!d) return `World timeline: not loaded (${dataError}).`;
  const c = calendar(d);
  if (!c) return `World timeline: not running (${calError}).`;
  return serial(async () => E.statusText(d, await stateOf(space, todayOf(space)), c.cal, todayOf(space), spotOf(space, d)));
}
async function act(space, args = {}) {
  const d = await load(!!args.reload);
  if (!d) return `World timeline: not loaded (${dataError}).`;
  const c = calendar(d);
  if (!c) return `World timeline: not running (${calError}).`;
  return serial(async () => {
    const today = todayOf(space);
    const st = await stateOf(space, today);
    const r = E.ask(d, st, c.cal, today, spotOf(space, d), args, { sandbox: space === "sandbox", seed: foundry.utils.randomID(16) });
    if (JSON.stringify(r.state) !== JSON.stringify(st)) await save(space, r.state);
    if (String(args.op ?? "").trim().toLowerCase() === "today") return `${r.text} Calendaria says ${calendariaDate(space) ?? "(no date)"}.`;
    return r.text;
  });
}
async function health() {
  const d = await load();
  const c = d && calendar(d);
  return { build: BUILD, events: d?.events?.length ?? null, version: d?.version ?? null, error: dataError ?? (d && !c ? calError : null) };
}

export function initWorld() {
  if (globalThis.MalusWorld?.build === BUILD) return;
  globalThis.MalusWorld = { days, statusLine, act, health, build: BUILD, engine: E,
    reload: () => load(true), get calendar() { return calCache ? { year: calCache.year, first: calCache.first } : null; } };
  if (game.user?.isGM) load().catch(() => {});
  console.log("Malus DM | world timeline ready");
}
