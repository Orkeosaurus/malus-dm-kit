// Malus Narrator: the world timeline's engine (world timeline Build 1, thread "Build the living world timeline").
// Brief: project-files/briefs/world-timeline.md, "Design" sections 1 and 3. Pure code: no Foundry call, so it runs in
// the browser (world.js) and under node --test (tools/test/world-engine.test.mjs), like travel-geo.js.
// It is given:
//   data  the world timeline (dm-kit/foundry/timeline.json): events, pillars, places, regions, far lands, reach, holy days
//   state the world state of one game world (world.js keeps it in a flag): {seed, start, averted, gone, delayed,
//         weakened, done, told, heard, warned, holy, ended, tests, v, noSpotSaid} (newWorld makes one; tests are the sandbox's made-up
//         events; noSpotSaid is world.js's, set once it has said the party has no place on the travel maps)
//   cal   a small calendar adapter: day(y, m, d) -> day number; monthDays(y, m); fest(y, name) -> day number;
//         start(y) -> the first day of year y; ymd(n) -> {y, m?, d?, fest?}; monthName(m), festName(f) for words
//         (plainCalendar, and anchoredCalendar for the game's own day numbers)
// The DM Helper's `world` action is ask(); its status line is statusText() (engine half, tools/test/world-ask.test.mjs).
// Nothing here asks a model for anything: the dates, the news, the cancelling and the ripples are worked out from the one data
// file, and the words in every line are the file's own. GENERIC: no setting, place or person name lives in this
// file; they live in the data.

export const NEWS_MILES_A_DAY = 48;      // Core p. 262: a barge, Movement 8, 6 hours a day
export const LINES_A_DAY = 3;            // decision 14
export const SUMMARY_AFTER = 7;          // a stretch of more than 7 days gives one summary
export const SUMMARY_LINES = 12;
export const WARN_DAYS = 3;              // decision 12: three days' warning within a day's travel
export const HERE_MILES = 12;            // "today, here"
export const NEWS_DAYS = 90;             // news is what happened in the last 90 days; older is history
export const LINE_MAX = 240;
const SEASON_FEST = { spring: "mitterfruhl", summer: "sonnstill", autumn: "mittherbst", winter: "mondstille" };
const NEXT_SEASON = { spring: "summer", summer: "autumn", autumn: "winter", winter: "spring" };
export const DIRS = ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"];

const lc = (s) => String(s ?? "").trim().toLowerCase();
export const fold = (s) => lc(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'").replace(/^the\s+/, "");

// ---------- dates: a `when` becomes a window of days ----------
function festDay(cal, y, name) {
  const n = lc(name);
  if (n === "geheimnisnacht") return cal.fest(y, "geheimnistag") - 1;   // the night before Mystery Day
  if (n === "hexensnacht") return cal.start(y + 1) - 1;                  // the last night of the year
  return cal.fest(y, n);
}
function seasonWindow(cal, y, season, startOfYear) {
  const s = lc(season);
  if (s === "winter") {
    const from = startOfYear ? festDay(cal, y - 1, SEASON_FEST.winter) : festDay(cal, y, SEASON_FEST.winter);
    const yy = startOfYear ? y : y + 1;
    return [from, festDay(cal, yy, SEASON_FEST.spring) - 1];
  }
  return [festDay(cal, y, SEASON_FEST[s]), festDay(cal, y, SEASON_FEST[NEXT_SEASON[s]]) - 1];
}
function thirds([a, b], part) {
  const p = lc(part);
  if (!["early", "mid", "late"].includes(p)) return [a, b];
  const len = b - a + 1, k = ["early", "mid", "late"].indexOf(p);
  const from = a + Math.floor((len * k) / 3), to = a + Math.floor((len * (k + 1)) / 3) - 1;
  return [from, Math.max(from, to)];
}
// -> [first day, last day]
export function windowOf(when, cal) {
  if (!when || !Number.isFinite(Number(when.y))) throw new Error("a date needs a year");
  const y = Number(when.y);
  let w;
  if (Number.isFinite(Number(when.m)) && Number.isFinite(Number(when.d))) { const d = cal.day(y, Number(when.m), Number(when.d)); w = [d, d]; }
  else if (Number.isFinite(Number(when.m))) { const a = cal.day(y, Number(when.m), 1); w = [a, a + cal.monthDays(y, Number(when.m)) - 1]; }
  else if (when.fest) { const d = festDay(cal, y, when.fest); w = [d, d]; }
  else if (when.season) w = seasonWindow(cal, y, when.season, lc(when.part) === "start of year");
  else w = [cal.start(y), cal.start(y + 1) - 1];               // a year alone, or a range (it starts in its first year)
  return thirds(w, when.part);
}

// ---------- the hidden day (decision 3): seed + id, the book's order kept within one window ----------
export function hash(s) {          // FNV-1a, 32 bit: the same seed and id give the same number everywhere
  let h = 0x811c9dc5;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const byId = (data) => {
  const m = new Map();
  for (const e of data.events ?? []) m.set(e.id, e);
  return m;
};
const isWorldEvent = (e) => !e.adventure;            // decision 9: adventures wait for the party

// every world event's day, before delays: {id: day}
export function rolledDays(data, state, cal) {
  const seed = String(state?.seed ?? "0");
  const groups = new Map();
  const win = {};
  for (const e of data.events ?? []) {
    if (!isWorldEvent(e)) continue;
    const w = windowOf(e.when, cal);
    win[e.id] = w;
    const k = `${w[0]}:${w[1]}${e.instead ? `:${e.id}` : ""}`;   // an alternative rolls alone, so it moves nobody else's day
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const day = {};
  for (const [k, list] of groups) {
    const [a, b] = k.split(":").map(Number);
    const span = b - a + 1;
    const offs = list.map((e) => (span === 1 ? 0 : hash(`${seed}|${e.id}`) % span)).sort((x, y) => x - y);
    const ordered = [...list].sort((x, y) => (Number(x.order ?? 0) - Number(y.order ?? 0)) || String(x.id).localeCompare(String(y.id)));
    ordered.forEach((e, i) => { day[e.id] = a + offs[i]; });
  }
  return { day, win };
}

// ---------- the plan (decision 6): the future as it now stands, worked out fresh each time, never stored ----------
// Ripples (the branching timeline, #45; brief project-files/briefs/branching-timeline.md, "Design" section 2): a mark
// (gone, averted, delayed, weakened) is step 0. What strictly needs a thing that no longer happens does not happen
// either, all the way down and at the same step. What only leans on it changes by a roll of the world's own seed, one
// step further on, and nothing leans further than step 2. A mark reaches only what comes after the day it was made.
const LATER_DAYS = 100;                                  // a lean that moves an event and names no span: one season (ours)
export const STRENGTHS = ["loose", "medium", "strong"];  // of three rolls, one, two or all three carry
export const EFFECTS = ["stops", "later", "smaller"];    // the strongest first
const MARKS = ["gone", "averted", "delayed", "weakened"];  // what the DM can write down of play, each a list in the state
const PASSES = 12;                                 // the passes settle in three or so; this only stops a loop the lint missed
// does this lean carry in this world? `lower` drops it one strength; below loose nothing carries
const carries = (seed, id, lean, lower) =>
  hash(`${seed}|ripple|${id}|${lean.on}`) % 3 <= STRENGTHS.indexOf(lean.strength) - (lower ? 1 : 0);
const linksOf = (e) => [...(e.needs ?? []), ...(e.any ?? [])];
// how a change got to an event: from `c`, the mark or the change before it, by way of `through` on `on`
const traceOf = (c, through, on, step = c.step) => ({ by: c.by, step, through, on, day: c.day });
const markTrace = (id, m) => ({ by: id, step: 0, through: "mark", on: id, day: m.day });
// the marks of play, {id: {day, why, days?}} each; an entry may be the bare day, or a delay's bare number of days
function marksOf(st) {
  const read = (kind) => Object.fromEntries(Object.entries(st?.[kind] ?? {})
    .map(([id, m]) => [id, m && typeof m === "object" ? m : { [kind === "delayed" ? "days" : "day"]: m }]));
  return Object.fromEntries(MARKS.map((kind) => [kind, read(kind)]));
}
// each first day moved on until no event falls on or before what `links` ties it to
function follow(ev, first, links) {
  const days = {}, path = new Set();
  const dayOf = (id) => {
    if (id in days) return days[id];
    if (!(id in first)) return null;                   // a pillar, or an event that waits for an adventure
    if (path.has(id)) return first[id];
    path.add(id);
    let d = first[id];
    for (const n of links(ev.get(id))) {
      const nd = dayOf(n);
      if (nd !== null && d <= nd) d = nd + 1;
    }
    path.delete(id);
    days[id] = d;
    return d;
  };
  for (const id of Object.keys(first)) dayOf(id);
  return days;
}
// -> {days: {id: day}, happens: Set of ids, order: [ids in day order], why: {id: reason it does not happen},
//     size: {id: size in this world}, changed: {id: {stopped?, smaller?, later?}}, standing: {id: how},
//     ended: {pillar: {day, by: the first event that ends it}}, moves: {id: {days, trace}}, the ripples' own,
//     book: the plan of the same world with nothing marked (this one, when nothing is)}
// changed holds only what differs from the books because of a mark. Each entry says how it got there: {by: the mark's
// event or pillar, step, through: "mark" | "needs" | the lean's strength, on: what it needs or leans on, day: the
// mark's day}, and `later` its days. standing holds what happens here and not by the books: an alternative ("instead"
// of `on`) and what needs one ("needs").
export function plan(data, state, cal) {
  const st = state ?? {}, ev = byId(data), marks = marksOf(st);
  const { day: rolled } = rolledDays(data, st, cal);
  const w = { ev, marks, seed: String(st.seed ?? "0"), start: Number.isFinite(st.start) ? st.start : -Infinity,
    done: new Set(st.done ?? []),                  // happened in this running world: never undone
    pillars: new Set((data.pillars ?? []).map((p) => p.id)), needers: new Map(),
    // by the book an event comes after what it needs and after what it leans on, whatever the hidden days rolled
    bookDays: follow(ev, rolled, (e) => [...linksOf(e), ...(e.leans ?? []).map((l) => l.on)]) };
  for (const e of ev.values()) for (const n of linksOf(e)) w.needers.set(n, [...(w.needers.get(n) ?? []), e.id]);
  const marked = Object.values(marks).some((m) => Object.keys(m).length);
  const book = marked ? settle({ ...w, marks: marksOf({}), done: new Set() }, null) : null, P = settle(w, book);
  if (!book) return { ...P, book: P };
  const standing = {};
  for (const id of P.order) {
    if (!P.happens.has(id) || book.happens.has(id)) continue;
    const on = linksOf(ev.get(id)).find((n) => standing[n]);
    const t = P.standing[id] ?? (on ? traceOf(standing[on], "needs", on) : null);
    if (t) standing[id] = t;
  }
  return { ...P, book, standing };
}
// A ripple that moves an event changes the days, and an event that does not happen may call up an alternative, so the
// way through is walked again with those in it, until what it finds is what it walked with.
function settle(w, book) {
  let P = null, was = "[{},{}]";
  for (let k = 0; k < PASSES; k++) {
    P = walk(w, book, P?.moves ?? {}, P?.standing ?? {});
    const now = JSON.stringify([P.moves, P.standing]);
    if (now === was) break;
    was = now;
  }
  return P;
}
// one way through the events in day order. book: the same world with nothing marked (null when this is that one);
// moves: the ripples' own, {id: {days, trace}}, and stands: the alternatives that happen, both from the pass before
function walk(w, book, moves, stands) {
  const { ev, marks, seed, start, done, pillars, needers, bookDays } = w;
  // a move takes along everything that needs the event, directly or through others
  const shift = {}, moved = {};
  const move = (id, days, trace) => {
    const seen = new Set(), q = [[id, trace]];
    while (q.length) {
      const [x, t] = q.shift();
      if (seen.has(x)) continue;
      seen.add(x);
      shift[x] = (shift[x] ?? 0) + days;
      if (!moved[x] || Math.abs(days) > Math.abs(moved[x].days)) moved[x] = { ...t, days };
      for (const y of needers.get(x) ?? []) q.push([y, traceOf(t, "needs", x)]);
    }
  };
  for (const [id, m] of Object.entries(marks.delayed)) move(id, Number(m.days || 0), markTrace(id, m));
  for (const [id, m] of Object.entries(moves)) move(id, m.days, m.trace);
  // an alternative comes after the day of the mark that called it up
  const firstDay = (id) => Math.max(bookDays[id], (stands[id]?.day ?? -Infinity) + 1) + (shift[id] ?? 0);
  const days = follow(ev, Object.fromEntries(Object.keys(bookDays).map((id) => [id, firstDay(id)])), linksOf);
  const order = Object.keys(days).sort((a, b) => days[a] - days[b] || String(a).localeCompare(String(b)));

  const happens = new Set(), why = {}, size = {}, changed = {}, found = {};
  const off = {};                                                     // an alternative called up that lacks something: how
  const took = new Map([...ev.values()].filter((e) => e.instead && done.has(e.id)).map((e) => [e.instead, e.id]));
  // by the book, or already happened here; an alternative is never the past by the book
  const past = (id, d) => done.has(id) || (d < start && !ev.get(id).instead);
  const goneBy = (p, d) => p in marks.gone && !(marks.gone[p].day > d);
  const lacks = (e, holds) => {                                       // the strict needs that fail, or null
    const need = (e.needs ?? []).filter((n) => !holds(n)), any = e.any ?? [];
    if (need.length) return { failed: need, why: `needs ${need.join(", ")}` };
    return any.length && !any.some(holds) ? { failed: any, why: `needs one of ${any.join(", ")}` } : null;
  };
  const ended = {};                                                   // pillar -> {day, by}: the first event that ends it
  // what took a pillar away by day d, when the books still have it then: its mark, or an event that ended it sooner
  const lost = (p, d) => {
    if (goneBy(p, d)) return markTrace(p, marks.gone[p]);
    const end = ended[p];
    return end?.day < d && !(book?.ended[p]?.day < d) ? stands[end.by] ?? moved[end.by] ?? null : null;
  };
  // the change behind the things that failed: the one furthest from its mark
  const behind = (failed, d) => {
    let t = null;
    for (const n of failed) {
      const c = pillars.has(n) ? lost(n, d) : changed[n]?.stopped ?? struck[n]?.trace;
      if (c && (!t || c.step > t.step)) t = traceOf(c, "needs", n);
    }
    return t;
  };
  // First what the marks stop by strict needs alone, all of it step 0. It does not wait for its day: an event held up
  // and then averted is known not to come before the day it was held up to.
  const struck = {};
  const strike = (id) => {
    if (id in struck) return struck[id];
    struck[id] = null;                                                // a loop, which the lint refuses, ends here
    const e = ev.get(id), d = days[id];
    if (d === undefined || past(id, d)) return null;
    if (id in marks.averted) return (struck[id] = { trace: markTrace(id, marks.averted[id]) });
    const no = lacks(e, (n) => (pillars.has(n) ? !goneBy(n, d) : !strike(n)));
    return no ? (struck[id] = { trace: behind(no.failed, d) }) : null;
  };
  for (const id of order) if (strike(id) && book?.happens.has(id)) changed[id] = { stopped: struck[id].trace };

  // what an event leans on, when that has changed: its trace, and `lower`: whether the lean rolls one strength lower.
  // Only moved in time is no change here.
  const leanedOn = (n, d) => {
    const off = pillars.has(n) ? lost(n, d) : changed[n]?.stopped, c = off ?? changed[n]?.smaller;
    return c && c.step <= 1 ? { ...c, lower: !off || c.step === 1 } : null;
  };
  // the ripples that reach an event: [{effect, days, trace}], the strongest first
  const ripples = (e, d) => {
    const got = [];
    for (const l of e.leans ?? []) {
      const c = leanedOn(l.on, d);
      if (!c || !(Number.isFinite(c.day) ? c.day < d : !done.has(e.id)) || !carries(seed, e.id, l, c.lower)) continue;
      const effect = l.effect === "stops" && c.lower ? "smaller" : l.effect;
      if (e.end && effect !== "later") continue;                      // the end is stopped only through its strict needs
      got.push({ effect, days: effect === "later" ? Number(l.days ?? LATER_DAYS) : 0,
        trace: traceOf(c, l.strength, l.on, c.step + 1) });
    }
    return got.sort((a, b) => EFFECTS.indexOf(a.effect) - EFFECTS.indexOf(b.effect) || b.days - a.days || a.trace.step - b.trace.step);
  };
  for (const id of order) {
    const e = ev.get(id), d = days[id], byBook = book?.happens.has(id), waits = e.instead && !stands[id];
    const no = waits ? null : lacks(e, (n) => (pillars.has(n) ? !goneBy(n, d) && !(ended[n]?.day < d) : happens.has(n) && days[n] < d));
    let stopped = null, smaller = null, ok = past(id, d);
    if (!ok) {                                                        // what has happened stays, whatever it needs
      if (id in marks.averted) [stopped, why[id]] = [markTrace(id, marks.averted[id]), "averted"];
      else if (waits) why[id] = `happens only if ${e.instead} does not`;
      else if (no) {
        why[id] = no.why;
        // a pillar the books end by then: the event came too late, so what moved it is behind this
        stopped = behind(no.failed, d) ?? (moved[id] ? traceOf(moved[id], "needs", no.failed[0]) : null);
      } else if (took.has(id)) why[id] = `${took.get(id)} has happened in its place`;   // the mark that called it up is taken back
      else ok = true;
    }
    if (book && id in marks.weakened && !e.end) smaller = markTrace(id, marks.weakened[id]);
    // a marked event is as its mark has it; every other one takes the strongest ripple that reaches it
    if (book && d >= start && !(id in marks.averted || id in marks.delayed || id in marks.weakened)) {
      const got = ripples(e, d), later = got.find((r) => r.effect === "later");
      // a move is kept even if the event then lacks what it needs: it was moved first. One that a ripple stops never moves
      if (later && got[0].effect !== "stops") found[id] = later;
      if (ok && got[0]?.effect === "stops" && !done.has(id)) { ok = false; stopped = got[0].trace; why[id] = `leans on ${stopped.on}`; }
      else if (got[0]?.effect === "smaller") smaller = got[0].trace;
    }
    size[id] = Math.max(1, Number(e.size ?? 1) - (smaller ? 1 : 0));
    if (ok) {
      const by = byBook ? days[id] - book.days[id] : shift[id] ?? 0;   // what the books never have has only its moves
      if (smaller || (by && moved[id])) changed[id] = { ...(smaller ? { smaller } : {}), ...(by && moved[id] ? { later: { ...moved[id], days: by } } : {}) };
    } else if (stopped && (byBook || (id in marks.averted && !waits && !no))) changed[id] = { stopped };
    else if (stopped && stands[id]) off[id] = stopped;                 // in neither world: no difference
    if (!ok) continue;
    happens.add(id);
    for (const p of e.ends ?? []) ended[p] ??= { day: d, by: id };
  }
  const standing = {};
  for (const e of ev.values()) {
    const gone = changed[e.instead]?.stopped ?? off[e.instead];
    if (gone) standing[e.id] = traceOf(gone, "instead", e.instead);
  }
  return { days, happens, order, why, size, changed, standing, ended, moves: found };
}

// the events as this world has them, by id: a smaller one with its size here and its region's state half as long
function inWorld(data, P) {
  const ev = byId(data);
  for (const [id, c] of Object.entries(P.changed)) {
    const e = ev.get(id);
    if (c.smaller) ev.set(id, { ...e, size: P.size[id], ...(e.state ? { state: { ...e.state, days: Math.ceil(Number(e.state.days ?? 1) / 2) } } : {}) });
  }
  return ev;
}

// ---------- places and distances ----------
export function placeIndex(data) {
  const m = new Map();
  for (const [name, p] of Object.entries(data.places ?? {})) {
    m.set(fold(name), { name, at: p.at ?? p });
    for (const a of p.aliases ?? []) m.set(fold(a), { name, at: p.at });
  }
  return m;
}
// a `where` -> {at: [x, y] | null, r: miles around it, name, sky, far}
export function spotOf(where, data) {
  if (!where) return { at: null, r: 0, name: null };
  if (where.sky) return { at: null, r: 0, name: "the sky", sky: true };
  if (where.far) {
    const f = data.far?.[where.far];
    const gate = f ? placeIndex(data).get(fold(f.gate)) : null;
    return { at: gate?.at ?? null, r: 0, name: where.name ?? where.far, far: where.far, days: Number(f?.days ?? 0) };
  }
  if (Array.isArray(where.at)) return { at: where.at, r: 0, name: where.name ?? null };
  if (where.name) { const p = placeIndex(data).get(fold(where.name)); if (p) return { at: p.at, r: 0, name: where.name }; }
  if (where.region) {
    const g = data.regions?.[where.region];
    if (g) return { at: g.at, r: Number(g.miles ?? 0), name: where.name ?? where.region };
  }
  return { at: null, r: 0, name: where.name ?? where.region ?? null };
}
export const mpp = (data) => Number(data.miles_per_px ?? 0.1965);
export function miles(data, a, b) {
  if (!a || !b) return Infinity;
  return Math.hypot(b[0] - a[0], b[1] - a[1]) * mpp(data);
}
export function compass(a, b) {          // direction from a to b on the sheet (y grows southward)
  const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  return DIRS[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8];
}
// miles from the party's spot to an event's place: 0 inside its region
function milesTo(data, sp, party) {
  if (!sp.at || !party) return Infinity;
  return Math.max(0, miles(data, party, sp.at) - (sp.r || 0));
}
// the day word of an event reaches the party's spot, or null when it never does (decisions 4, 10, 11)
export function arrival(e, d, data, party) {
  const sp = spotOf(e.where, data);
  const size = Number(e.size ?? 1);
  if (sp.sky) return d;
  if (sp.far && size < 4) return null;               // far lands reach the timeline's own lands only at the two biggest sizes
  const reach = data.reach?.[String(size)];
  const m = milesTo(data, sp, party);
  if (!Number.isFinite(m)) return null;
  if (reach !== null && reach !== undefined && m > Number(reach)) return null;
  return d + (sp.far ? sp.days : 0) + Math.ceil(m / NEWS_MILES_A_DAY);
}

// ---------- lines (each at most 240 characters; the words are the data's own) ----------
function cut(s, n) {
  s = String(s ?? "");
  if (s.length <= n) return s;
  const t = s.slice(0, Math.max(0, n - 1));
  return `${t.slice(0, t.lastIndexOf(" ") > n * 0.6 ? t.lastIndexOf(" ") : t.length)}…`;
}
const src = (e) => { const s = (e.src ?? [])[0]; return s ? `[${s.book} ${s.ref}]` : ""; };
const WHOLE = Infinity;   // a part never cut: the source, so that every line ends with its book and page
function fit(head, parts, max = LINE_MAX) {
  // parts: [[text, minimum]] cut from the most room first until the line fits; if the minimums leave it too long,
  // every part but a WHOLE one may go below its minimum
  const len = (ps) => (head + ps.map((p) => p[0]).join("")).length;
  if (len(parts) <= max) return head + parts.map((p) => p[0]).join("");
  const ps = parts.map((p) => [...p]);
  for (const floor of [false, true]) {
    if (floor) ps.forEach((p) => { if (p[1] !== WHOLE) p[1] = 0; });
    for (let guard = 0; guard < 8 && len(ps) > max; guard++) {
      const over = len(ps) - max;
      let k = -1, best = 0;
      ps.forEach((p, i) => { const room = p[0].length - p[1]; if (room > best) { best = room; k = i; } });
      if (k < 0) break;
      ps[k][0] = cut(ps[k][0], Math.max(ps[k][1], ps[k][0].length - over));
    }
  }
  return (head + ps.map((p) => p[0]).join("")).slice(0, max);
}
const placeText = (sp) => sp.name ? ` at ${sp.name}` : "";
export function newsLine(e, d, today, data, party) {
  const sp = spotOf(e.where, data);
  const age = today - d;
  const m = milesTo(data, sp, party);
  const from = sp.sky ? "in the sky" : sp.far ? `from ${sp.name ?? sp.far}, far away`
    : m < 1 ? "from here" : `from ${Math.round(m)} miles ${compass(party, sp.at)}`;
  return fit(`World news (${e.id}, ${age} day${age === 1 ? "" : "s"} old, ${from}): `,
    [[`People say: "${e.say ?? ""}" `, 30], [`GM truth: ${e.what ?? ""} `, 60], [src(e), WHOLE]]);
}
export function comingLine(e, d, today, data, party) {
  const sp = spotOf(e.where, data);
  const m = milesTo(data, sp, party), k = d - today;
  const at = m < 1 ? `here${placeText(sp)}` : `${Math.round(m)} miles ${compass(party, sp.at)}${placeText(sp)}`;
  return fit(`World, coming in ${k} day${k === 1 ? "" : "s"}, ${at} (${e.id}): `,
    [[`${e.what ?? ""}`, 60], [e.signs ? ` Signs: ${e.signs}` : "", 0], [` ${src(e)}`, WHOLE]]);
}
export const hereLine = (e, data) => fit(`World, today, here (${e.id}): `, [[`${e.what ?? ""} `, 60], [src(e), WHOLE]]);
export const anniversaryLine = (e) => fit(`On this day in ${e.when.y}: `, [[`${e.what ?? ""} `, 60], [src(e), WHOLE]]);

// ---------- region states (decision 13, Build 2): a fact on a region for a time, named when the party is there ----------
// an event's state covers its region (a region of the data, else the event's own place) from its day for `days` days
function stateSpot(e, data) {
  const st = e.state;
  if (st?.region && data.regions?.[st.region]) return { at: data.regions[st.region].at, r: Number(data.regions[st.region].miles ?? 0), name: st.region };
  const sp = spotOf(e.where, data);
  return sp.at && !sp.far && !sp.sky ? { ...sp, r: Math.max(sp.r || 0, 12), name: st?.region ?? sp.name } : null;
}
// the states running on `today` at `spot` (a world point), or everywhere when spot is null: [{id, tag, region, from, to}]
export function statesAt(data, state, cal, today, spot, P = plan(data, state, cal)) {
  const ev = inWorld(data, P), out = [];
  for (const id of P.order) {
    const e = ev.get(id), d = P.days[id];
    if (!e?.state || !P.happens.has(id) || d > today) continue;
    const to = d + Math.max(1, Number(e.state.days ?? 1)) - 1;
    if (to < today) continue;
    const sp = stateSpot(e, data);
    if (!sp) continue;
    if (spot && miles(data, spot, sp.at) > (sp.r || 0)) continue;
    out.push({ id, tag: String(e.state.tag), region: sp.name ?? "its region", from: d, to });
  }
  return out;
}
export const stateLine = (s, cal, today) => fit(`World, here: ${s.region} is under ${s.tag} (${s.id}), `,
  [[`since ${dateName(cal, s.from)}, about ${s.to - today + 1} day${s.to - today === 0 ? "" : "s"} more by the book. `, 0],
    ["A fact to rule from with the books you use.", 0]]);

// ---------- holy days (#191, brief project-files/briefs/holy-days.md): a festival near or on, and who keeps it ----------
// data.holyDays: [{id, name, when: {m, d} or {fest}, days?, who: [keys of data.holyFolk], join?, where?, miles?, needs?: [pillars],
// done, src}], made by tools/timeline/build-timeline.py --holy. `a` is the first day of the one meant.
// how to play it goes with the lines told: the guide part comes once a conversation only, and without this the DM knew the
// day and let nobody speak of it (PC step, 2027-01-01)
export const HOLY_PLAY = "Play the holy day: in your next scene with people in it, one of them brings the day up unasked, in passing " +
  "(a Dwarf only the Dwarfs' own). Never say what a PC believes or keeps.";
const holyEnd = (h, a) => a + Number(h.days ?? 1) - 1;
// one holy day as it stands today: still to come, on, or over since yesterday
export function holyLine(h, data, cal, a, today) {
  const b = holyEnd(h, a);
  const [when, talk] = a > today ? [`in ${a - today} day${s_(a - today)}`, ""] : b < today ? ["yesterday", " Still talked of today."]
    : b > a ? [`today, day ${today - a + 1} of ${b - a + 1}`, " Still talked of the day after it ends."] : ["today", " Still talked of tomorrow."];
  const from = cal.ymd(a), to = cal.ymd(b);
  const date = a === b ? dayWords(cal, from) : from.m && from.m === to.m ? `${from.d} to ${dayWords(cal, to)}` : `${dayWords(cal, from)} to ${dayWords(cal, to)}`;
  const keeps = [...h.who.map((w) => data.holyFolk?.[w] ?? w), ...(h.join ? [h.join] : [])].join(", ");
  return fit(`Holy day, ${when}: ${h.name} (${fold(h.name).includes(fold(date)) ? "" : `${date}; `}${keeps}): `,
    [[`${h.done}.`, 60], [talk, 0], [` [${h.src.map((s) => `${s.book} ${s.ref}`).join("; ")}]`, WHOLE]]);
}
// The lines of one stretch, each holy day once, as it stands on the stretch's last day (that is when the DM reads them):
// one while it is still to come, from WARN_DAYS off, and one on it or the day after. Those over before the stretch's last
// two days are only named. `told` is the state's list of what was told, and gains what is told here; `kept(h, a)` says
// whether what a day hangs on is still there. After those told in full comes HOLY_PLAY, once.
function holyLines(data, cal, from, to, party, told, kept) {
  const full = [], names = [];
  for (const h of data.holyDays ?? []) {
    if (h.where && !(milesTo(data, spotOf(h.where, data), party) <= Number(h.miles ?? 0))) continue;
    for (let y = cal.ymd(from).y - 1; y <= cal.ymd(to).y + 1; y++) {
      const [a] = windowOf({ ...h.when, y }, cal), b = holyEnd(h, a);
      if (b <= from || a > to + WARN_DAYS || !kept(h, a)) continue;
      const on = `${h.id}@${a}`, key = a > to ? `${on} coming` : on;
      if (told.has(on) || told.has(key)) continue;
      told.add(key);
      if (b < to - 1) names.push({ a, s: h.name });
      else full.push({ a, s: holyLine(h, data, cal, a, to) });
    }
  }
  const inOrder = (list) => list.sort((x, y) => x.a - y.a).map((x) => x.s), lines = inOrder(full);
  if (full.length) lines.push(HOLY_PLAY);
  if (names.length) lines.push(`Holy days gone by in these ${to - from} days: ${[...new Set(inOrder(names))].join("; ")}.`);
  return lines;
}

// ---------- one stretch of days: what reaches the party (decisions 4, 5, 12, 14) ----------
// -> {lines: [string], state: the new state (a copy), held: n}
// party: [x, y] world point of the party's spot, or null (then only sky events are heard, and the holy days kept everywhere)
export function days(data, state0, cal, from, to, party) {
  const state = structuredClone(state0 ?? {});
  state.done = state.done ?? []; state.told = state.told ?? []; state.warned = state.warned ?? [];
  const P = plan(data, state, cal);
  const ev = inWorld(data, P);
  const start = Number.isFinite(state.start) ? state.start : from;
  const done = new Set(state.done), told = new Set(state.told), warned = new Set(state.warned);
  const out = [];
  const long = to - from > SUMMARY_AFTER;
  const queue = [];                     // news not yet told, carried from day to day
  let here = new Set(state.here ?? []);  // the region states the party was last found inside
  const pending = new Set();
  // news of events that happened since the world started
  const candidates = P.order.filter((id) => P.happens.has(id) && P.days[id] >= start && P.days[id] <= to && !told.has(id));
  const arrive = {};
  for (const id of candidates) {
    const a = arrival(ev.get(id), P.days[id], data, party);
    if (a !== null) arrive[id] = a;
  }
  // anniversaries: day-exact events of size 3 or more, or within 50 miles, that this world has seen on their day
  const seen = (id) => P.happens.has(id) && !P.changed[id]?.later;
  const annis = [...ev.values()].filter((e) => isWorldEvent(e) && Number.isFinite(Number(e.when?.m)) && Number.isFinite(Number(e.when?.d))
    && (Number(e.size ?? 1) >= 3 || milesTo(data, spotOf(e.where, data), party) <= 50));
  for (let t = from + 1; t <= to; t++) {
    const lines = [];
    // done: the plan's events of this day happen
    for (const id of P.order) if (P.days[id] === t && P.happens.has(id)) done.add(id);
    // today, here
    for (const id of P.order) {
      if (P.days[id] !== t || !P.happens.has(id) || told.has(id)) continue;
      const e = ev.get(id), sp = spotOf(e.where, data);
      if (!sp.sky && !sp.far && milesTo(data, sp, party) <= HERE_MILES) { lines.push({ s: hereLine(e, data), big: 99 }); told.add(id); pending.delete(id); }
    }
    // coming: within three days and within a day's travel, once
    for (const id of P.order) {
      const d = P.days[id];
      if (d <= t || d > t + WARN_DAYS || !P.happens.has(id) || warned.has(id)) continue;
      const e = ev.get(id), sp = spotOf(e.where, data);
      if (sp.sky || sp.far) continue;
      if (milesTo(data, sp, party) <= NEWS_MILES_A_DAY) { lines.push({ s: comingLine(e, d, t, data, party), big: 98 }); warned.add(id); }
    }
    // news arriving today joins the queue
    for (const [id, a] of Object.entries(arrive)) {
      if (a <= t && !told.has(id) && !pending.has(id) && t - P.days[id] <= NEWS_DAYS) { queue.push(id); pending.add(id); }
    }
    queue.sort((x, y) => (Number(ev.get(y).size ?? 1) - Number(ev.get(x).size ?? 1))
      || (milesTo(data, spotOf(ev.get(x).where, data), party) - milesTo(data, spotOf(ev.get(y).where, data), party))
      || (P.days[x] - P.days[y]));
    let room = Math.max(0, LINES_A_DAY - lines.length);
    const anni = room > 0 ? annis.find((e) => {
      const ymd = cal.ymd(t);
      return ymd && Number(e.when.m) === ymd.m && Number(e.when.d) === ymd.d && Number(e.when.y) < ymd.y && seen(e.id);
    }) : null;
    if (anni) room -= 1;                                   // last in the day's three
    while (room > 0 && queue.length) {
      const id = queue.shift();
      pending.delete(id);
      if (told.has(id)) continue;
      lines.push({ s: newsLine(ev.get(id), P.days[id], t, data, party), big: Number(ev.get(id).size ?? 1) });
      told.add(id);
      room -= 1;
    }
    if (anni) lines.push({ s: anniversaryLine(anni), big: 0 });
    // a region's state, once when it begins where the party is or the party is first found inside it
    if (party) {
      const now = statesAt(data, state, cal, t, party, P);
      for (const s of now) if (!here.has(s.id)) out.push({ t, s: stateLine(s, cal, t), big: 97 });
      here = new Set(now.map((s) => s.id));
    }
    for (const l of lines) out.push({ t, s: l.s, big: l.big });
  }
  // the end (Build 2): the one record that ends the world
  for (const id of P.order) {
    const e = ev.get(id);
    if (e.end && P.happens.has(id) && P.days[id] > from && P.days[id] <= to && !state.ended) {
      state.ended = P.days[id];
      out.push({ t: P.days[id], s: fit(`World: the world has ended (${e.id}). `, [[`${e.what ?? ""} `, 60], [src(e), WHOLE]]), big: 100 });
    }
  }
  let lines = out.map((o) => o.s), held = queue.filter((id) => !told.has(id)).length;
  if (long && out.length > SUMMARY_LINES) {
    const keep = [...out].sort((a, b) => b.big - a.big || a.t - b.t).slice(0, SUMMARY_LINES).sort((a, b) => a.t - b.t);
    // what was cut is not lost: news goes back to untold (held), coming lines stay warned
    const kept = new Set(keep.map((o) => o.s));
    for (const o of out) if (!kept.has(o.s)) {
      const m = o.s.match(/^World news \(([^,]+),/);
      if (m) { told.delete(m[1]); held += 1; }
    }
    lines = [`World, ${to - from} days in short: ${keep.length} lines${held ? `, ${held} more held (world {op: "news"})` : ""}.`, ...keep.map((o) => o.s)];
  } else if (long && out.length) {
    lines = [`World, ${to - from} days in short:`, ...lines];
  }
  if (held && !(long && out.length > SUMMARY_LINES)) lines.push(`World: ${held} more news item${held === 1 ? "" : "s"} held (world {op: "news"}).`);
  // the holy days come after the news and take none of its places
  const holy = new Set(state.holy ?? []), gone = marksOf(state).gone;
  lines.push(...holyLines(data, cal, from, to, party, holy, (h, a) => !(h.needs ?? []).some((p) => (p in gone && !(gone[p].day > a)) || P.ended[p]?.day < a)));
  state.done = [...done]; state.told = [...told]; state.warned = [...warned]; state.holy = [...holy];
  if (party) state.here = [...here];
  return { lines, state, held };
}

// ---------- asking: news here, the past, one record ----------
// what is known at a spot from the last 90 days: [{id, day, line, heard}]
export function newsAt(data, state, cal, today, spot, { max = 8 } = {}) {
  const P = plan(data, state, cal);
  const ev = inWorld(data, P);
  const start = Number.isFinite(state?.start) ? state.start : -Infinity;
  const heard = new Set(state?.heard ?? []);
  const got = [];
  for (const id of P.order) {
    const d = P.days[id];
    if (!P.happens.has(id) || d > today || d < start || today - d > NEWS_DAYS) continue;
    const a = arrival(ev.get(id), d, data, spot);
    if (a === null || a > today) continue;
    got.push({ id, day: d, heard: heard.has(id), size: Number(ev.get(id).size ?? 1) });
  }
  got.sort((a, b) => b.size - a.size || b.day - a.day);
  return got.slice(0, max).map((g) => ({ ...g, line: `${g.heard ? "(heard) " : ""}${newsLine(ev.get(g.id), g.day, today, data, spot)}` }));
}
// the count of news here not yet heard by the party
export function unheard(data, state, cal, today, spot) {
  return newsAt(data, state, cal, today, spot, { max: 1e9 }).filter((n) => !n.heard).length;
}
// the past by place (within 30 miles, wider if nothing), by year or range, or by a word: at most `max` lines
export function history(data, state, cal, today, q = {}) {
  const P = plan(data, state, cal);
  const ev = byId(data);
  const max = Math.min(Math.max(1, Math.floor(Number(q.max ?? 8)) || 8), 20);
  // what happened since this world began is in the past only once its news reached the party (decision 12)
  const start = Number.isFinite(state?.start) ? state.start : -Infinity, told = new Set(state?.told ?? []);
  const past = P.order.filter((id) => P.happens.has(id) && P.days[id] <= today && (P.days[id] <= start || told.has(id)));
  let pool = past.map((id) => ev.get(id));
  let note = "";
  if (q.year !== undefined || q.y2 !== undefined) {
    const a = Number(q.year ?? q.y2), b = Number(q.y2 ?? q.year);
    pool = pool.filter((e) => { const w = whenHere(e, P, cal); return Number(w.y) <= b && Number(w.y2 ?? w.y) >= a; });
  }
  if (q.about) {
    const w = fold(q.about);
    pool = pool.filter((e) => [e.what, e.say, e.where?.name, e.where?.region, ...(e.tags ?? []), ...(e.names ?? [])].some((s) => fold(s).includes(w)));
  }
  if (q.place || q.at) {
    let at = Array.isArray(q.at) ? q.at : null;
    if (!at && q.place) at = placeIndex(data).get(fold(q.place))?.at ?? data.regions?.[q.place]?.at ?? null;
    const byName = q.place ? pool.filter((e) => fold(e.where?.name) === fold(q.place) || fold(e.where?.region) === fold(q.place)
      || (e.names ?? []).some((n) => fold(n) === fold(q.place))) : [];
    let near = [];
    if (at) for (const r of [30, 60, 120]) {
      near = pool.filter((e) => { const sp = spotOf(e.where, data); return !sp.sky && !sp.far && milesTo(data, sp, at) <= r; });
      if (near.length) { if (r > 30) note = ` (nothing within 30 miles; within ${r})`; break; }
    }
    const ids = new Set([...byName, ...near].map((e) => e.id));
    pool = pool.filter((e) => ids.has(e.id));
    if (!at && !byName.length) note = ` (no place called ${q.place} in the timeline)`;
  }
  pool.sort((a, b) => P.days[b.id] - P.days[a.id]);
  const lines = pool.slice(0, max).map((e) => fit(`${yearText(whenHere(e, P, cal))} (${e.id}): `, [[`${e.what ?? ""} `, 60], [src(e), WHOLE]]));
  return { lines, more: Math.max(0, pool.length - max), note };
}
export function yearText(w) {
  const y = (n) => (Number(n) < 0 ? `${-Number(n)} years before the Empire` : `${n}`);
  const c = w.approx ? "c. " : "";
  return `${c}${w.season ? `${w.part && w.part !== "start of year" ? `${w.part} ` : ""}${w.season} ` : ""}${y(w.y)}${w.y2 && w.y2 !== w.y ? ` to ${y(w.y2)}` : ""}`;
}
// an event's `when` as this world has it: the books' own, or the year of its day here once something moved it
const whenHere = (e, P, cal) => (P.changed[e.id]?.later ? { y: Number(cal.ymd(P.days[e.id]).y) } : e.when);
export function about(data, state, cal, id) {
  const book = byId(data).get(id);
  if (!book) return null;
  const P = plan(data, state, cal);
  return { e: inWorld(data, P).get(id), book, day: P.days[id] ?? null, happens: P.happens.has(id), why: P.why[id] ?? null, changed: P.changed[id] ?? {} };
}

// ---------- a calendar adapter from a plain description, for tests and for world.js ----------
// spec: {months: [{name, days, fest?: true}], yearZero?: 0}: months in year order, festival days as 1-day months.
// m in day(y, m, d) counts the ordinary months only (1 to 12 on the data's calendar), as `when.m` does in the data.
export function plainCalendar(spec) {
  const list = spec.months;
  const len = list.reduce((s, m) => s + m.days, 0);
  const normal = list.filter((m) => !m.fest);
  const offset = (k) => list.slice(0, k).reduce((s, m) => s + m.days, 0);
  const start = (y) => y * len;
  return {
    yearDays: () => len,
    start,
    day: (y, m, d) => { const k = list.indexOf(normal[m - 1]); return start(y) + offset(k) + (d - 1); },
    monthDays: (y, m) => normal[m - 1].days,
    fest: (y, name) => { const k = list.findIndex((m) => m.fest && fold(m.name) === fold(name)); if (k < 0) throw new Error(`no festival ${name}`); return start(y) + offset(k); },
    ymd: (n) => {
      const y = Math.floor(n / len); let r = n - start(y);
      for (const m of list) {
        if (r < m.days) return m.fest ? { y, fest: fold(m.name) } : { y, m: normal.indexOf(m) + 1, d: r + 1 };
        r -= m.days;
      }
      return { y };
    },
    monthName: (m) => normal[m - 1]?.name ?? null,
    festName: (f) => list.find((x) => x.fest && fold(x.name) === fold(f))?.name ?? null,
  };
}
// The same calendar, its day numbers moved so that the first day of `year` is `firstDay`: world.js gives it the game's
// own day number (the DM Helper's: whole days of world time) of the first day of the current year, read from Calendaria.
export function anchoredCalendar(spec, year, firstDay) {
  const c = plainCalendar(spec);
  const off = Number(firstDay) - c.start(Number(year));
  return { ...c, start: (y) => c.start(y) + off, day: (y, m, d) => c.day(y, m, d) + off,
    fest: (y, name) => c.fest(y, name) + off, ymd: (n) => c.ymd(n - off) };
}
// a day number in words: "12 Brauzeit 2512", a festival day by its name ("Mitterfruhl 2512")
export function dateName(cal, n) {
  const d = cal.ymd(n);
  return d ? [dayWords(cal, d), d.y].filter((x) => x !== "").join(" ") : `day ${n}`;
}
// the same without its year, from a date the calendar read
const dayWords = (cal, d) => (d.fest ? cal.festName?.(d.fest) ?? d.fest : d.m ? `${d.d} ${cal.monthName?.(d.m) ?? `month ${d.m}`}` : "");

// ---------- the world state, and the DM Helper's `world` action (brief, Design section 4) ----------
export function newWorld({ seed, start, version = 1 } = {}) {
  return { v: version, seed: String(seed ?? "0"), start, averted: {}, gone: {}, delayed: {}, weakened: {}, done: [], told: [], heard: [],
    warned: [], holy: [], ended: null, tests: [] };
}
// the timeline with the sandbox's made-up test events (world {op: "test"}) added; they live in the world state only
export function withTests(data, state) {
  const t = state?.tests ?? [], tp = state?.testPillars ?? [];
  if (!t.length && !tp.length) return data;
  return { ...data, events: [...(data.events ?? []), ...t], pillars: [...(data.pillars ?? []), ...tp] };
}
// The party's spot: the middle of the largest group of PCs (points on the world sheet), PCs within `gapMiles` of one
// another being one group. A tie goes to the group of the first PC in the list.
export function partySpot(points, mppValue = 0.1965, gapMiles = 5) {
  const pts = (points ?? []).filter((p) => Array.isArray(p) && p.length >= 2);
  if (!pts.length) return null;
  const gap = gapMiles / Number(mppValue || 0.1965);
  const group = pts.map((_, i) => i);
  const root = (i) => (group[i] === i ? i : (group[i] = root(group[i])));
  for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) {
    if (Math.hypot(pts[i][0] - pts[k][0], pts[i][1] - pts[k][1]) <= gap) group[root(k)] = root(i);
  }
  const sets = new Map();
  pts.forEach((p, i) => { const r = root(i); if (!sets.has(r)) sets.set(r, []); sets.get(r).push(p); });
  const best = [...sets.values()].sort((a, b) => b.length - a.length)[0];
  return [best.reduce((s, p) => s + p[0], 0) / best.length, best.reduce((s, p) => s + p[1], 0) / best.length];
}
// a size in words, from the data's own reach table (no setting names in code)
export function sizeWords(data, size) {
  const r = data?.reach?.[size];
  return r === null ? "its news goes everywhere" : Number.isFinite(Number(r)) && r !== undefined ? `its news goes about ${r} miles` : "?";
}
const s_ = (n) => (n === 1 ? "" : "s");
const idList = (v) => (Array.isArray(v) ? v : String(v ?? "").split(/[\s,]+/)).map((x) => String(x).trim()).filter(Boolean);
// a place the DM names: a place of the timeline (or one of its other names), a region, or a world point [x, y]
function resolveAt(data, at) {
  if (Array.isArray(at) && at.length >= 2) return { at: [Number(at[0]), Number(at[1])], name: `world point ${Math.round(at[0])}, ${Math.round(at[1])}` };
  const p = placeIndex(data).get(fold(at));
  if (p) return { at: p.at, name: p.name };
  for (const [name, g] of Object.entries(data.regions ?? {})) {
    if ([name, ...(g.aliases ?? [])].some((n) => fold(n) === fold(at))) return { at: g.at, name };
  }
  return null;
}
function whereWords(w) {
  if (!w) return "nowhere given";
  if (w.sky) return "in the sky";
  if (w.far) return `far away, in ${w.far}${w.name && w.name !== w.far ? ` (${w.name})` : ""}`;
  if (w.name && w.region) return `at ${w.name} (${w.region})`;
  if (w.name) return `at ${w.name}`;
  if (w.region) return `in ${w.region}`;
  if (Array.isArray(w.at)) return `at world point ${Math.round(w.at[0])}, ${Math.round(w.at[1])}`;
  return "nowhere given";
}
const OPS = 'world ops: news {at?} | sheet {at?, ids?, max?, min?, masthead?} | heard {ids} | history {place?, year?, y2?, about?, max?} | about {id} | today | ' +
  'gone {what, why} | avert {id, why} | delay {id, days, why} | weaken {id, why} | restore {what} | changed | who {name} | newparty | ' +
  'reset {confirm: "back to the books"} | test {what, in?, at?, size?, say?, signs?, leans?, instead?} or {clear: true} (sandbox only).';

// ---------- newssheets (Build 3): a printed sheet of the news known at a spot, in the data's own "say" words ----------
// A sheet prints only what people say (never the GM truth): the biggest news first, by default only news that travels
// beyond its own district (size 2 and up). -> {id, paper, ids} or {error}. The paper is a handout of style "broadsheet"
// (dm-kit/handouts/README.md); its id is news-<y>-<m>-<d> of the day (festival days by name).
export const SHEET_MAX = 6;
export function printedSay(s) {
  let t = String(s ?? "").trim().replace(/^(?:they|people|folk|folks|some)\s+(?:say|says|said|whisper|claim)s?(?:\s+that)?[,:]?\s+/i, "");
  if (!t) return "";
  t = t[0].toUpperCase() + t.slice(1);
  return /[.!?…]$/.test(t) ? t : `${t}.`;
}
function headlineOf(s) {
  const t = printedSay(s).replace(/[.!?…]+$/, "");
  const first = t.split(/[,;:]| - | — /)[0].trim() || t;
  const words = first.split(/\s+/);
  return (words.length > 9 ? words.slice(0, 9).join(" ") : first).toUpperCase();
}
export function newssheet(data, state, cal, today, spot, args = {}) {
  const all = newsAt(data, state, cal, today, spot, { max: 1e9 });
  const ev = byId(data);
  const want = idList(args.ids ?? args.id);
  let got;
  if (want.length) {
    const here = new Map(all.map((n) => [n.id, n]));
    const no = want.filter((id) => !here.has(id));
    if (no.length) return { error: `World sheet: ${no.join(", ")} ${no.length === 1 ? "is" : "are"} not news known here now (world {op: "news"} lists it). No sheet was made.` };
    got = want.map((id) => here.get(id));
  } else {
    const min = Math.max(1, Math.min(5, Math.floor(Number(args.min ?? 2)) || 2));
    got = all.filter((n) => n.size >= min);
    if (!got.length) return { error: `World sheet: no news of size ${min} or more has reached here in the last ${NEWS_DAYS} days, so there is nothing to print (min: 1 takes local news too).` };
  }
  const max = Math.min(Math.max(1, Math.floor(Number(args.max ?? 4)) || 4), SHEET_MAX);
  got = got.filter((n) => String(ev.get(n.id)?.say ?? "").trim()).slice(0, max);
  if (!got.length) return { error: "World sheet: the news here has no words of what people say, so there is nothing to print." };
  const d = cal.ymd(today) ?? {};
  const pid = `news-${d.y ?? "x"}-${d.fest ? fold(d.fest).replace(/[^a-z0-9]+/g, "-") : `${d.m ?? 0}-${d.d ?? 0}`}`;
  const masthead = String(args.masthead ?? "").trim() || "The News-Sheet";
  const says = got.map((n) => printedSay(ev.get(n.id).say));
  const paper = { title: `${masthead}, ${dateName(cal, today)}`, style: "broadsheet", masthead,
    dateline: dateName(cal, today), headline: headlineOf(ev.get(got[0].id).say), text: says.join("\n\n") };
  return { id: pid, paper, ids: got.map((n) => n.id) };
}

// ---------- the chain (Build 2): pillars and events the party changed in play ----------
// a pillar by its id, its name or one of its other names
export function findPillar(data, what) {
  const w = fold(what);
  if (!w) return null;
  return (data.pillars ?? []).find((p) => p.id === String(what).trim() || [p.name, ...(p.aliases ?? [])].some((n) => fold(n) === w)) ?? null;
}
// how a change got to an event, in words (a trace of the plan's)
function howText(t) {
  const way = t.through === "mark" ? "marked" : t.through === "needs" ? `needs ${t.on}` : t.through === "instead" ? `stands in for ${t.on}` : `a ${t.through} tie to ${t.on}`;
  return t.step === 2 ? `${way}, second step` : way;
}
const NAMES_MAX = 8;            // names a kind in one answer
const CHANGED_NAMES = 60;       // and in `changed`, shared out over its marks when they are few
const listed = (list, sep = "; ", max = NAMES_MAX) => `${list.slice(0, max).join(sep)}${list.length > max ? `${sep}and ${list.length - max} more` : ""}`;
const signed = (days) => `${days > 0 ? "+" : ""}${days} days`;
// what a mark (or taking one back) made different: the plan before `a` and after `b`, for events still to come after
// `today`. For GM eyes, at most seven lines: one a kind, each event with how it got there, and what to do about it.
function diffText(data, a, b, today) {
  const ev = byId(data);
  const name = (id, t) => { const e = ev.get(id); return `${id} (${yearText(e.when)}${e.where?.name ? `, ${e.where.name}` : e.where?.region ? `, ${e.where.region}` : ""})${t ? `, ${howText(t)}` : ""}`; };
  const kinds = { "No longer happens": [], "Happens again": [], "Happens instead": [], Moved: [], Smaller: [], "Back to full size": [] };
  for (const id of a.order) {
    const was = a.happens.has(id) && a.days[id] > today, now = b.happens.has(id) && b.days[id] > today, c = b.changed[id];
    if (was && !b.happens.has(id)) kinds["No longer happens"].push(name(id, c?.stopped));
    if (now && !a.happens.has(id)) kinds[b.book.happens.has(id) ? "Happens again" : "Happens instead"].push(name(id, b.standing[id]));
    if (was && now && a.days[id] !== b.days[id]) kinds.Moved.push(`${id} ${signed(b.days[id] - a.days[id])}${c?.later ? `, ${howText(c.later)}` : ""}`);
    if (now && b.size[id] < b.book.size[id] && !(was && a.size[id] === b.size[id])) kinds.Smaller.push(name(id, c.smaller));
    if (was && now && a.size[id] < b.size[id]) kinds["Back to full size"].push(name(id));
  }
  const out = Object.entries(kinds).filter(([, list]) => list.length).map(([kind, list]) => `${kind} (${list.length}): ${listed(list)}.`);
  if (!out.length) out.push("Nothing still to come changes.");
  if (kinds["Happens instead"].length) out.push("Tell what happens instead as its record has it; nothing else takes the place of what no longer happens.");
  else if (kinds["No longer happens"].length) out.push("Nothing replaces what no longer happens: play what follows as ordinary story.");
  return out.join("\n");
}
// everything that differs from the books in this world, a line for each mark, the newest first; at most `max` lines
function changedText(data, state, cal, max = 12) {
  const P = plan(data, state, cal), marks = [];
  for (const [kind, list] of Object.entries(marksOf(state))) {
    for (const [id, m] of Object.entries(list)) marks.push({ id, m, words: kind === "delayed" ? `delayed by ${m.days} days` : kind });
  }
  if (!marks.length) return "Nothing in this world differs from the books.";
  marks.sort((x, y) => (y.m.day ?? -Infinity) - (x.m.day ?? -Infinity));
  const show = marks.length < max ? marks : marks.slice(0, max - 2), rest = marks.slice(show.length), n = Object.keys(P.changed).length;
  const room = Math.max(NAMES_MAX, Math.floor(CHANGED_NAMES / show.length));   // few marks: each is told in full
  const by = (id, kind) => P.order.filter((x) => (kind ? P.changed[x]?.[kind] : P.standing[x])?.by === id);
  const line = ({ id, m, words }) => {
    const p = (data.pillars ?? []).find((x) => x.id === id), got = [];
    const put = (label, list) => { if (list.length) got.push(` ${label}: ${listed(list, ", ", room)}.`); };
    put("Does not happen", by(id, "stopped"));
    put("Instead", by(id));
    put("Later or sooner", by(id, "later").map((x) => `${x} ${signed(P.changed[x].later.days)}`));
    put("Smaller", by(id, "smaller"));
    return `${p ? `${p.name} (${id})` : id} ${words}${Number.isFinite(m.day) ? ` on ${dateName(cal, m.day)}` : ""}${m.why ? ` (${m.why})` : ""}.${got.join("") || " No event differs by it."}`;
  };
  return [`${marks.length} mark${s_(marks.length)}; ${n} event${s_(n)} differ${n === 1 ? "s" : ""} from the books. For GM eyes:`, ...show.map(line),
    ...(rest.length ? [`${rest.length} older marks not shown: ${listed(rest.map((x) => x.id), ", ")}.`] : [])].join("\n");
}
// has this event already happened in this running world (or before it began, by the book)?
function alreadyHappened(data, state, cal, today, id) {
  if ((state.done ?? []).includes(id)) return true;
  const P = plan(data, state, cal);
  return P.happens.has(id) && Number.isFinite(P.days[id]) && P.days[id] <= today;
}
// who: where the books place a figure around today, at the book's precision (decision 15)
export function who(data, state, cal, today, name) {
  const w = fold(name);
  const p = findPillar(data, name);
  const P = plan(data, state, cal);
  const ev = byId(data);
  const tied = (e) => (p && [...(e.needs ?? []), ...(e.any ?? []), ...(e.ends ?? [])].includes(p.id))
    || (e.names ?? []).some((n) => fold(n) === w || (p && fold(n) === fold(p.name)));
  const list = P.order.filter((id) => P.happens.has(id) && tied(ev.get(id)));
  const out = [];
  if (!p && !list.length) return `No figure called "${name}" in the timeline (its pillars and the names on its events). Nothing places them: they are not on stage by the timeline.`;
  const head = p ? `${p.name} (${p.id}, a ${p.kind})` : `"${name}"`;
  const gone = p ? marksOf(state).gone[p.id] : undefined;
  const endBy = p ? P.order.find((id) => P.happens.has(id) && (ev.get(id).ends ?? []).includes(p.id) && P.days[id] <= today) : null;
  if (gone) out.push(`${head}: gone in this world, marked by the DM${Number.isFinite(gone.day) ? ` on ${dateName(cal, gone.day)}` : ""}${gone.why ? ` (${gone.why})` : ""}.`);
  else if (endBy) out.push(`${head}: gone by the book (${endBy}, ${yearText(whenHere(ev.get(endBy), P, cal))}).`);
  else out.push(`${head}: ${p?.kind === "person" || !p ? "alive and at large as far as the timeline knows." : "still stands as far as the timeline knows."}`);
  const past = list.filter((id) => P.days[id] <= today).slice(-1)[0];
  const next = list.find((id) => P.days[id] > today);
  if (past) out.push(`Last placed: ${yearText(whenHere(ev.get(past), P, cal))}, ${whereWords(ev.get(past).where)} (${past}).`);
  if (next) out.push(`Next placed by the books: ${yearText(whenHere(ev.get(next), P, cal))}, ${whereWords(ev.get(next).where)} (${next}); its day stays hidden.`);
  if (!past && !next) out.push("No event places them on a date.");
  if (p?.stat) out.push(`Stats: ${p.stat.book} ${p.stat.ref}.`);
  else if (p?.kind === "person") out.push("No owned 4e stat block: use the nearest owned 4e profile with the gear the books describe, and tell the table it is a stand-in.");
  out.push("Only where and when this places them; never a novel hero.");
  return out.join("\n");
}

// The `world` action: -> {text, state}. `party` is the party's spot ([x, y] on the world sheet) or null; ctx.sandbox is
// true in the test sandbox. The state given is never changed: the answer carries a new one, which world.js saves.
export function ask(data0, state0, cal, today, party, args = {}, ctx = {}) {
  const state = structuredClone(state0 ?? newWorld({ start: today }));
  state.heard = state.heard ?? []; state.tests = state.tests ?? [];
  const data = withTests(data0, state);
  const op = lc(args?.op);
  const say = (text) => ({ text, state });
  const why = String(args.why ?? "").trim();
  if (op === "gone") {
    const p = findPillar(data, args.what ?? args.id);
    if (!p) return say(`world gone: no pillar "${args.what ?? args.id ?? ""}" in the timeline (a person, thing or force events depend on). Nothing was changed; world {op: "who", name} finds one.`);
    if (!why) return say("world gone needs why: what the party did in play that removed it. Nothing was changed.");
    if (p.id in (state.gone ?? {})) return say(`${p.name} (${p.id}) is already gone in this world. Nothing was changed.`);
    const before = plan(data, state, cal);
    state.gone = { ...(state.gone ?? {}), [p.id]: { day: today, why } };
    return say(`Gone from ${dateName(cal, today)}: ${p.name} (${p.id}). Why: ${why}. For GM eyes:\n${diffText(data, before, plan(data, state, cal), today)}`);
  }
  if (op === "avert" || op === "delay" || op === "weaken") {
    const id = String(args.id ?? "").trim(), e = byId(data).get(id);
    if (!e) return say(`world ${op}: no event ${id || "(none given)"} in the timeline. Nothing was changed.`);
    if (e.adventure) return say(`world ${op}: ${id} is the plot of ${e.adventure}, which waits for the party; it is not in the plan. Nothing was changed.`);
    if (!why) return say(`world ${op} needs why: what the party did in play. Nothing was changed.`);
    if (alreadyHappened(data, state, cal, today, id)) return say(`world ${op}: ${id} has already happened in this world, and what happened is never undone. Nothing was changed.`);
    const before = plan(data, state, cal);
    if (op !== "delay") {
      const kind = `${op}ed`;                          // averted, weakened
      if (op === "weaken" && e.end) return say(`world weaken: ${id} is the end record, which a hurt does not make smaller. Nothing was changed.`);
      if (state[kind]?.[id]) return say(`world ${op}: ${id} is already ${kind} in this world. Nothing was changed.`);
      if (op === "weaken" && !before.happens.has(id)) return say(`world weaken: ${id} does not happen in this world as things stand (${before.why[id]}). Nothing was changed.`);
      state[kind] = { ...(state[kind] ?? {}), [id]: { day: today, why } };
      return say(`${op === "avert" ? "Averted" : "Weakened"} on ${dateName(cal, today)}: ${id}${op === "weaken" ? ", which still happens, one size smaller" : ""}. ` +
        `Why: ${why}. For GM eyes:\n${diffText(data, before, plan(data, state, cal), today)}`);
    }
    const k = Math.round(Number(args.days));
    if (!Number.isFinite(k) || k === 0 || Math.abs(k) > 4000) return say("world delay needs days: a whole number of days, not 0 (negative brings it sooner). Nothing was changed.");
    const had = Number(marksOf(state).delayed[id]?.days ?? 0);
    state.delayed = { ...(state.delayed ?? {}), [id]: { days: had + k, day: today, why } };
    const after = plan(data, state, cal);
    if (after.days[id] <= today) { return { text: `world delay: that would put ${id} on or before today. Nothing was changed.`, state: structuredClone(state0) }; }
    return say(`Delayed on ${dateName(cal, today)}: ${id} by ${k} days (${had + k} in all), and everything that needs it. Why: ${why}. For GM eyes:\n${diffText(data, before, after, today)}`);
  }
  if (op === "restore") {
    const what = String(args.what ?? args.id ?? "").trim();
    const p = findPillar(data, what), key = p ? p.id : what;
    const where = MARKS.filter((k) => state[k] && key in state[k]);
    if (!where.length) return say(`world restore: ${what || "(nothing given)"} is not gone, averted, delayed or weakened in this world. Nothing was changed.`);
    const before = plan(data, state, cal);
    for (const k of where) { const c = { ...state[k] }; delete c[key]; state[k] = c; }
    return say(`Restored: ${p ? `${p.name} (${p.id})` : key} (it was ${where.join(", ")}). For GM eyes:\n${diffText(data, before, plan(data, state, cal), today)}`);
  }
  if (op === "changed") return say(changedText(data, state, cal));
  if (op === "who") {
    if (!String(args.name ?? "").trim()) return say('world who needs name: a figure of the timeline.');
    return say(who(data, state, cal, today, args.name));
  }
  if (op === "newparty") {
    const n = (state.heard ?? []).length;
    state.heard = []; state.told = []; state.warned = []; state.here = []; state.holy = [];
    return say(`New party: what the party had heard (${n}), was told and was warned of is cleared. The world itself carries on: its date, and what was gone, averted, delayed or weakened, stay.`);
  }
  if (op === "reset") {
    if (String(args.confirm ?? "").trim().toLowerCase() !== "back to the books") {
      return say('world reset puts this world back to the books: a new hidden roll for every vague date, nothing gone, averted, delayed or weakened, nothing heard. Only on Dustin\'s word: world {op: "reset", confirm: "back to the books"}. Nothing was changed.');
    }
    const fresh = newWorld({ seed: String(ctx.seed ?? hash(`${state.seed}|${today}|reset`)), start: today, version: state.v ?? 1 });
    if (ctx.sandbox) fresh.tests = [];
    return { text: `The world is back to the books from ${dateName(cal, today)}: a new hidden roll for every vague date; nothing gone, averted, delayed or weakened; nothing heard.`, state: fresh };
  }
  if (op === "news") {
    let spot = party, at = "here";
    if (args.at !== undefined && args.at !== null && args.at !== "") {
      const p = resolveAt(data, args.at);
      if (!p) return say(`World news: no place called "${args.at}" in the timeline (its places, their other names and its regions), or give at: [x, y] on the world sheet.`);
      spot = p.at; at = p.name;
    }
    if (!spot) return say('World news needs the party\'s place on the travel maps (Scene Maker journey {op: "set"}), or ask with at: a place.');
    const all = newsAt(data, state, cal, today, spot, { max: 1e9 });
    const where = at === "here" ? "here" : at;
    if (!all.length) return say(`No world news has reached ${where} from the last ${NEWS_DAYS} days.`);
    const max = Math.min(Math.max(1, Math.floor(Number(args.max ?? 8)) || 8), 20);
    const not = all.filter((n) => !n.heard).length;
    const out = [`World news known ${at === "here" ? "here" : `at ${at}`} from the last ${NEWS_DAYS} days: ${all.length} (${not} not yet heard).`,
      ...all.slice(0, max).map((n) => n.line)];
    if (all.length > max) out.push(`${all.length - max} more, smaller or older: ask with max (up to 20).`);
    return say(out.join("\n"));
  }
  if (op === "sheet") {
    let spot = party, at = "here";
    if (args.at !== undefined && args.at !== null && args.at !== "") {
      const p = resolveAt(data, args.at);
      if (!p) return say(`World sheet: no place called "${args.at}" in the timeline (its places, their other names and its regions).`);
      spot = p.at; at = p.name;
    }
    if (!spot) return say('World sheet needs the party\'s place on the travel maps (Scene Maker journey {op: "set"}), or ask with at: a place.');
    const r = newssheet(data, state, cal, today, spot, args);
    if (r.error) return say(r.error);
    const json = JSON.stringify(r.paper, null, 1);
    return say([`A newssheet from the news known ${at === "here" ? "here" : `at ${at}`} (${r.ids.length} item${s_(r.ids.length)}: ${r.ids.join(", ")}). ` +
      "Its words are only what people say, never the GM truth. Only when a PC buys, finds or is shown such a sheet, put this in " +
      "your reply, then the handout line:", `[handout ${r.id}]`, json, "[/handout]",
      `> Handout shown to <who>: ${r.id}`,
      `Then: > Do: DM Helper world {"op": "heard", "ids": ${JSON.stringify(r.ids)}}`].join("\n"));
  }
  if (op === "heard") {
    const ids = idList(args.ids ?? args.id);
    const known = new Set((data.events ?? []).map((e) => e.id));
    const yes = ids.filter((id) => known.has(id)), no = ids.filter((id) => !known.has(id));
    state.heard = [...new Set([...state.heard, ...yes])];
    const left = party ? ` News here not yet heard: ${unheard(data, state, cal, today, party)}.` : "";
    return say(`Marked heard: ${yes.join(", ") || "none"}.${no.length ? ` Not in the timeline: ${no.join(", ")}.` : ""}${left}`);
  }
  if (op === "history") {
    const q = { place: args.place, at: args.at, year: args.year, y2: args.y2, about: args.about, max: args.max };
    if (!q.place && !q.at && q.year === undefined && q.y2 === undefined && !q.about) {
      return say('History needs a place, a year or a word: world {op: "history", place: "<place>"} (or year, y2, about).');
    }
    const label = [q.place ? `at ${q.place}` : Array.isArray(q.at) ? `at world point ${q.at.map(Math.round).join(", ")}` : "",
      q.year !== undefined && q.y2 !== undefined && Number(q.y2) !== Number(q.year) ? `from ${q.year} to ${q.y2}` : q.year !== undefined ? `in ${q.year}` : q.y2 !== undefined ? `in ${q.y2}` : "",
      q.about ? `about "${q.about}"` : ""].filter(Boolean).join(" ");
    const h = history(data, state, cal, today, q);
    if (!h.lines.length) return say(`Nothing in the timeline ${label}${h.note}.`);
    return say([`The past ${label} (${h.lines.length + h.more})${h.note}:`, ...h.lines,
      ...(h.more ? [`${h.more} more: ask with year or about to narrow it.`] : [])].join("\n"));
  }
  if (op === "about") {
    const id = String(args.id ?? "").trim();
    const a = about(data, state, cal, id);
    if (!a) return say(`No event ${id || "(none given)"} in the timeline. Ids are in the news and history lines.`);
    const { e } = a, size = Number(e.size ?? 1), full = Number(a.book.size ?? 1);
    const mark = (t) => (t ? ` (the mark on ${t.by})` : "");
    const out = [`${e.id}: ${yearText(e.when)}, ${whereWords(e.where)}, size ${size} (${sizeWords(data, size)})${size < full ? `, size ${full} in the books` : ""}${e.tags?.length ? `, tags ${e.tags.join(", ")}` : ""}.`,
      `GM truth: ${e.what ?? ""}`];
    if (e.say) out.push(`People say: "${e.say}"`);
    if (e.signs) out.push(`Signs: ${e.signs}`);
    if (e.needs?.length) out.push(`Needs: ${e.needs.join(", ")}.`);
    if (e.any?.length) out.push(`Needs one of: ${e.any.join(", ")}.`);
    if (e.ends?.length) out.push(`Ends: ${e.ends.join(", ")}.`);
    if (e.leans?.length) out.push(`Leans on: ${listed(e.leans.map((l) => `${l.on} (${l.strength}, ${l.effect}${l.effect === "later" ? ` by ${l.days ?? LATER_DAYS} days` : ""}: ${String(l.because ?? "").replace(/\.$/, "")})`))}.`);
    const leaners = (data.events ?? []).filter((x) => (x.leans ?? []).some((l) => l.on === id)).map((x) => x.id);
    if (leaners.length) out.push(`Leaned on by: ${listed(leaners, ", ")}.`);
    if (e.instead) out.push(`Stands in for: ${e.instead}, and happens only if that does not.`);
    if (e.state) out.push(`Leaves: ${e.state.tag} in ${e.state.region ?? "its region"} for ${e.state.days ?? "?"} days.`);
    if (e.adventure) out.push(`Waits for the party: the plot of ${e.adventure}.`);
    else if (a.day === null) out.push("Not in the plan (its date did not read).");
    else if (a.happens && a.day <= today) {
      const start = Number.isFinite(state.start) ? state.start : -Infinity;
      out.push(a.day <= start ? "Has happened (before this world began, by the book)."
        : (state.told ?? []).includes(e.id) ? `Has happened, on ${dateName(cal, a.day)}.`
        : "Has happened, but its news has not reached the party; its day stays hidden.");
    } else if (a.happens) out.push("Still to come: in the plan; its day stays hidden.");
    else {
      out.push(`${a.day <= today ? "Did not happen" : "Will not happen as things stand"}: ${a.why}${mark(a.changed.stopped)}.`);
      const other = (data.events ?? []).find((x) => x.instead === id);
      if (other) out.push(`The books have ${other.id} instead.`);
    }
    const { smaller, later } = a.changed;
    const how = [smaller && `smaller, ${howText(smaller)}${mark(smaller)}`, later && `${Math.abs(later.days)} days ${later.days > 0 ? "later" : "sooner"}, ${howText(later)}${mark(later)}`].filter(Boolean);
    if (how.length) out.push(`Changed in this world: ${how.join("; ")}.`);
    if (e.also?.length) out.push(`Other dates: ${e.also.map((x) => `${yearText(x.when ?? {})} (${x.book} ${x.ref}, tier ${x.tier})`).join("; ")}.`);
    out.push(`Sources: ${(e.src ?? []).map((x) => `${x.book} ${x.ref} (tier ${x.tier})`).join("; ") || "none"}.`);
    return say(out.join("\n"));
  }
  if (op === "today") {
    const n = (data0.events ?? []).length, t = state.tests.length;
    return say(`World timeline: ${dateName(cal, today)} by its calendar; ${n} event${s_(n)}${t ? `, ${t} test event${s_(t)}` : ""}; ` +
      `this world began on ${Number.isFinite(state.start) ? dateName(cal, state.start) : "(not set)"}.`);
  }
  if (op === "test") {
    if (!ctx.sandbox) return say('Refused: test events go in the sandbox only (this call is in the campaign). Ask the sandbox\'s DM Helper (space: "sandbox").');
    if (args.clear) {
      const n = state.tests.length, gone = new Set(state.tests.map((e) => e.id));
      const tp = state.testPillars ?? [], np = tp.length;
      if (Number.isFinite(state.ended) && state.tests.some((e) => e.end)) state.ended = null;   // a test end never stays
      state.tests = [];
      state.testPillars = [];
      for (const k of ["done", "told", "heard", "warned", "here"]) state[k] = (state[k] ?? []).filter((id) => !gone.has(id));
      for (const k of MARKS)
        for (const id of Object.keys(state[k] ?? {}))   // and any test id an earlier run left behind
          if (gone.has(id) || tp.some((p) => p.id === id) || /^[ep]-test-\d+$/.test(id)) delete state[k][id];
      return say(`Removed ${n} test event${s_(n)}${np ? ` and ${np} test pillar${s_(np)}` : ""}.`);
    }
    if (args.pillar !== undefined) {           // a made-up pillar for check 8: test events can need or end it
      const name = String(args.pillar ?? "").trim();
      if (!name) return say("world test pillar needs a name.");
      state.testPillars = state.testPillars ?? [];
      const id = `p-test-${state.testPillars.length + 1}`;
      state.testPillars.push({ id, name, kind: "person", stat: null });
      return say(`Added test pillar ${id} (${name}). It is the sandbox's alone; world {op: "test", clear: true} removes it.`);
    }
    const k = Number(args.in ?? 1);
    if (!Number.isInteger(k) || k < 1 || k > 400) return say("world test needs in: 1 to 400 days ahead (the day it happens).");
    const d = today + k, ymd = cal.ymd(d);
    if (!ymd || !Number.isFinite(Number(ymd.y))) return say(`world test: day ${d} is outside the timeline's calendar.`);
    const when = ymd.fest ? { y: ymd.y, fest: ymd.fest } : { y: ymd.y, m: ymd.m, d: ymd.d };
    let where, words;
    const at = args.at;
    if (at && typeof at === "object" && !Array.isArray(at) && at.sky) { where = { sky: true }; words = " in the sky"; }
    else if (at && typeof at === "object" && !Array.isArray(at)) {
      const dir = DIRS.indexOf(lc(at.dir ?? "north"));
      if (!party) return say("world test with miles and dir needs the party's place on the travel maps.");
      if (dir < 0) return say(`world test: dir is one of ${DIRS.join(", ")}.`);
      const px = Number(at.miles ?? 0) / mpp(data), ang = (dir * Math.PI) / 4;
      where = { at: [Math.round((party[0] + Math.cos(ang) * px) * 10) / 10, Math.round((party[1] - Math.sin(ang) * px) * 10) / 10] };
      words = `, ${Number(at.miles ?? 0)} miles ${DIRS[dir]} of the party`;
    } else if (at !== undefined && at !== null && at !== "") {
      const p = resolveAt(data, at);
      if (!p) return say(`world test: no place called "${at}" in the timeline; give a place, [x, y], {miles, dir} or {sky: true}.`);
      where = Array.isArray(at) ? { at: p.at } : { name: p.name };
      words = ` at ${p.name}`;
    } else {
      if (!party) return say("world test with no at needs the party's place on the travel maps.");
      where = { at: [...party] }; words = " where the party is";
    }
    const n = Math.max(0, ...state.tests.map((e) => Number(String(e.id).replace(/^e-test-/, "")) || 0)) + 1;
    const size = Math.max(1, Math.min(5, Number(args.size ?? 2) || 2));
    const e = { id: `e-test-${n}`, when, order: 0, where, size, tags: ["test"],
      what: String(args.what ?? "a made-up test event."), say: String(args.say ?? "word of a made-up test event."),
      ...(args.signs ? { signs: String(args.signs) } : {}), src: [{ book: "Made-up test event", ref: "sandbox", tier: 1 }] };
    const known = new Set([...(data.pillars ?? []), ...(state.testPillars ?? [])].map((p) => p.id).concat(state.tests.map((t) => t.id)));
    for (const k of ["needs", "ends"]) {
      if (args[k] === undefined) continue;
      const list = (Array.isArray(args[k]) ? args[k] : [args[k]]).map(String);
      const bad = list.filter((x) => !known.has(x) || (k === "ends" && !/^p-/.test(x)));
      if (bad.length) return say(`world test: ${k} names ${bad.join(", ")}, not a pillar${k === "needs" ? " or test event" : ""} here. Nothing was added.`);
      e[k] = list;
    }
    if (args.instead !== undefined) {
      e.instead = String(args.instead);
      if (!known.has(e.instead) || /^p-/.test(e.instead)) return say(`world test: instead names ${e.instead}, not a test event here. Nothing was added.`);
    }
    for (const l of args.leans === undefined ? [] : [args.leans].flat()) {
      if (!known.has(l?.on)) return say(`world test: leans names ${l?.on ?? "nothing"}, not a pillar or test event here. Nothing was added.`);
      if (!STRENGTHS.includes(l.strength) || !EFFECTS.includes(l.effect)) return say(`world test: a lean is {on, strength: ${[...STRENGTHS].reverse().join(", ")}, effect: ${[...EFFECTS].reverse().join(", ")}, days?}. Nothing was added.`);
      e.leans = [...(e.leans ?? []), { on: l.on, strength: l.strength, effect: l.effect, ...(l.effect === "later" && l.days ? { days: Number(l.days) } : {}), because: "a made-up tie.", src: { book: "Made-up test event", ref: "sandbox" } }];
    }
    if (args.end === true) e.end = true;
    state.tests.push(e);
    return say(`Added test event ${e.id} on ${dateName(cal, d)}${words}, size ${size} (${sizeWords(data, size)}). It is the sandbox's alone; ` +
      'world {op: "test", clear: true} removes every test event.');
  }
  return say(OPS);
}

// the one line `status` gains (decision 14), with how many events the party has changed
export function statusText(data0, state, cal, today, party) {
  const data = withTests(data0, state);
  if (Number.isFinite(state?.ended)) return `World: the world ended on ${dateName(cal, state.ended)} (the timeline's end record).`;
  const P = plan(data, state, cal), n = Object.keys(P.changed).length, count = n ? ` Changed by the party: ${n}.` : "";
  if (!party) return `World: news reaches the party only once its place is set on the travel maps (Scene Maker journey {op: "set"}).${count}`;
  const news = unheard(data, state, cal, today, party);
  const head = news ? `World: ${news} news item${s_(news)} here not yet heard by the party (world {op: "news"}).` : "World: no news here the party has not heard.";
  const st = statesAt(data, state, cal, today, party, P);
  return `${head}${st.length ? ` Here now: ${st.map((x) => `${x.region}: ${x.tag} (${x.id})`).join("; ")}.` : ""}${count}`;
}
