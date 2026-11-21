// Malus Narrator: the world timeline's engine (world timeline Build 1, thread "Build the living world timeline").
// Brief: project-files/briefs/world-timeline.md, "Design" sections 1 and 3. Pure code: no Foundry call, so it runs in
// the browser (world.js) and under node --test (tools/test/world-engine.test.mjs), like travel-geo.js.
// It is given:
//   data  the world timeline (dm-kit/foundry/timeline.json): events, pillars, places, regions, far lands, reach
//   state the world state of one game world (world.js keeps it in a flag): {seed, start, averted, gone, delayed,
//         done, told, heard, warned, ended, v}
//   cal   a small calendar adapter: day(y, m, d) -> day number; monthDays(y, m); fest(y, name) -> day number;
//         start(y) -> the first day of year y; ymd(n) -> {y, m?, d?, fest?}
// Nothing here asks a model for anything: the dates, the news and the cancelling are worked out from the one data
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
    const k = `${w[0]}:${w[1]}`;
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
// -> {days: {id: day}, happens: Set of ids, order: [ids in day order], why: {id: reason it does not happen}}
export function plan(data, state, cal) {
  const ev = byId(data);
  const { day: rolled } = rolledDays(data, state, cal);
  const st = state ?? {};
  const start = Number.isFinite(st.start) ? st.start : -Infinity;
  const averted = new Set(Object.keys(st.averted ?? {}));
  const gone = st.gone ?? {};                     // {pillarId: day it went}
  const delayed = st.delayed ?? {};               // {eventId: days}
  const done = new Set(st.done ?? []);            // happened in this running world: never undone
  const pillars = new Set((data.pillars ?? []).map((p) => p.id));
  // a delay moves an event and everything that needs it, directly or through others
  const shift = {};
  const dependents = new Map();
  for (const e of ev.values()) for (const n of [...(e.needs ?? []), ...(e.any ?? [])]) {
    if (!dependents.has(n)) dependents.set(n, []);
    dependents.get(n).push(e.id);
  }
  for (const [id, d] of Object.entries(delayed)) {
    const seen = new Set(), q = [id];
    while (q.length) {
      const x = q.shift();
      if (seen.has(x)) continue;
      seen.add(x);
      shift[x] = (shift[x] ?? 0) + Number(d || 0);
      for (const y of dependents.get(x) ?? []) q.push(y);
    }
  }
  // day order with "never on or before what it needs" (topological: an event waits for what it needs)
  const days = {};
  const visiting = new Set();
  const dayOf = (id) => {
    if (id in days) return days[id];
    if (!(id in rolled)) return null;
    if (visiting.has(id)) return rolled[id];
    visiting.add(id);
    let d = rolled[id] + (shift[id] ?? 0);
    const e = ev.get(id);
    for (const n of [...(e.needs ?? []), ...(e.any ?? [])]) {
      if (pillars.has(n)) continue;
      const nd = dayOf(n);
      if (nd !== null && d <= nd) d = nd + 1;
    }
    visiting.delete(id);
    days[id] = d;
    return d;
  };
  for (const id of Object.keys(rolled)) dayOf(id);
  const order = Object.keys(days).sort((a, b) => days[a] - days[b] || String(a).localeCompare(String(b)));
  const happens = new Set(), why = {};
  const pillarEnd = {};                       // pillarId -> day an event that happens ends it
  const holdsAt = (n, d) => {
    if (pillars.has(n)) {
      if (Number.isFinite(gone[n]) && gone[n] <= d) return false;
      if (n in gone && !Number.isFinite(gone[n])) return false;
      if (Number.isFinite(pillarEnd[n]) && pillarEnd[n] < d) return false;
      return true;
    }
    return happens.has(n) && days[n] < d;
  };
  for (const id of order) {
    const e = ev.get(id), d = days[id];
    let ok;
    if (done.has(id) || d < start) ok = true;                       // by the book, or already happened here
    else if (averted.has(id)) { ok = false; why[id] = "averted"; }
    else {
      const need = (e.needs ?? []).filter((n) => !holdsAt(n, d));
      const any = e.any ?? [];
      ok = !need.length && (!any.length || any.some((n) => holdsAt(n, d)));
      if (!ok) why[id] = need.length ? `needs ${need.join(", ")}` : `needs one of ${any.join(", ")}`;
    }
    if (ok) {
      happens.add(id);
      for (const p of e.ends ?? []) if (!Number.isFinite(pillarEnd[p]) || pillarEnd[p] > d) pillarEnd[p] = d;
    }
  }
  return { days, happens, order, why };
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
  if (sp.far && size < 4) return null;               // far lands reach the Empire only at the two biggest sizes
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
function fit(head, parts, max = LINE_MAX) {
  // parts: [[text, minimum]] cut from the longest first until the line fits
  let line = head + parts.map((p) => p[0]).join("");
  if (line.length <= max) return line;
  const ps = parts.map((p) => [...p]);
  for (let guard = 0; guard < 8 && (head + ps.map((p) => p[0]).join("")).length > max; guard++) {
    const over = (head + ps.map((p) => p[0]).join("")).length - max;
    let k = -1, best = 0;
    ps.forEach((p, i) => { const room = p[0].length - p[1]; if (room > best) { best = room; k = i; } });
    if (k < 0) break;
    ps[k][0] = cut(ps[k][0], Math.max(ps[k][1], ps[k][0].length - over));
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
    [[`People say: "${e.say ?? ""}" `, 30], [`GM truth: ${e.what ?? ""} `, 60], [src(e), 0]]);
}
export function comingLine(e, d, today, data, party) {
  const sp = spotOf(e.where, data);
  const m = milesTo(data, sp, party), k = d - today;
  const at = m < 1 ? `here${placeText(sp)}` : `${Math.round(m)} miles ${compass(party, sp.at)}${placeText(sp)}`;
  return fit(`World, coming in ${k} day${k === 1 ? "" : "s"}, ${at} (${e.id}): `,
    [[`${e.what ?? ""}`, 60], [e.signs ? ` Signs: ${e.signs}` : "", 0], [` ${src(e)}`, 0]]);
}
export const hereLine = (e, data) => fit(`World, today, here (${e.id}): `, [[`${e.what ?? ""} `, 60], [src(e), 0]]);
export const anniversaryLine = (e) => fit(`On this day in ${e.when.y}: `, [[`${e.what ?? ""} `, 60], [src(e), 0]]);

// ---------- one stretch of days: what reaches the party (decisions 4, 5, 12, 14) ----------
// -> {lines: [string], state: the new state (a copy), held: n}
// party: [x, y] world point of the party's spot, or null (then only sky events are heard)
export function days(data, state0, cal, from, to, party) {
  const state = structuredClone(state0 ?? {});
  state.done = state.done ?? []; state.told = state.told ?? []; state.warned = state.warned ?? [];
  const P = plan(data, state, cal);
  const ev = byId(data);
  const start = Number.isFinite(state.start) ? state.start : from;
  const done = new Set(state.done), told = new Set(state.told), warned = new Set(state.warned);
  const out = [];
  const long = to - from > SUMMARY_AFTER;
  const queue = [];                     // news not yet told, carried from day to day
  const pending = new Set();
  // news of events that happened since the world started
  const candidates = P.order.filter((id) => P.happens.has(id) && P.days[id] >= start && P.days[id] <= to && !told.has(id));
  const arrive = {};
  for (const id of candidates) {
    const a = arrival(ev.get(id), P.days[id], data, party);
    if (a !== null) arrive[id] = a;
  }
  // anniversaries: day-exact events of size 3 or more, or within 50 miles, before the world started
  const annis = (data.events ?? []).filter((e) => isWorldEvent(e) && Number.isFinite(Number(e.when?.m)) && Number.isFinite(Number(e.when?.d))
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
      return ymd && Number(e.when.m) === ymd.m && Number(e.when.d) === ymd.d && Number(e.when.y) < ymd.y;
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
    for (const l of lines) out.push({ t, s: l.s, big: l.big });
  }
  // the end (Build 2): the one record that ends the world
  for (const id of P.order) {
    const e = ev.get(id);
    if (e.end && P.happens.has(id) && P.days[id] > from && P.days[id] <= to && !state.ended) {
      state.ended = P.days[id];
      out.push({ t: P.days[id], s: fit(`World: the world has ended (${e.id}). `, [[`${e.what ?? ""} `, 60], [src(e), 0]]), big: 100 });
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
  state.done = [...done]; state.told = [...told]; state.warned = [...warned];
  return { lines, state, held };
}

// ---------- asking: news here, the past, one record ----------
// what is known at a spot from the last 90 days: [{id, day, line, heard}]
export function newsAt(data, state, cal, today, spot, { max = 8 } = {}) {
  const P = plan(data, state, cal);
  const ev = byId(data);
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
  const max = Math.min(Number(q.max ?? 8) || 8, 20);
  const past = P.order.filter((id) => P.happens.has(id) && P.days[id] <= today);
  let pool = past.map((id) => ev.get(id));
  let note = "";
  if (q.year !== undefined || q.y2 !== undefined) {
    const a = Number(q.year ?? q.y2), b = Number(q.y2 ?? q.year);
    pool = pool.filter((e) => Number(e.when.y) <= b && Number(e.when.y2 ?? e.when.y) >= a);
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
  const lines = pool.slice(0, max).map((e) => fit(`${yearText(e.when)} (${e.id}): `, [[`${e.what ?? ""} `, 60], [src(e), 0]]));
  return { lines, more: Math.max(0, pool.length - max), note };
}
export function yearText(w) {
  const y = (n) => (Number(n) < 0 ? `${-Number(n)} years before the Empire` : `${n}`);
  const c = w.approx ? "c. " : "";
  return `${c}${w.season ? `${w.part && w.part !== "start of year" ? `${w.part} ` : ""}${w.season} ` : ""}${y(w.y)}${w.y2 && w.y2 !== w.y ? ` to ${y(w.y2)}` : ""}`;
}
export function about(data, state, cal, id) {
  const e = byId(data).get(id);
  if (!e) return null;
  const P = plan(data, state, cal);
  return { e, day: P.days[id] ?? null, happens: P.happens.has(id), why: P.why[id] ?? null };
}

// ---------- a calendar adapter from a plain description, for tests and for world.js's fallback ----------
// spec: {months: [{name, days, fest?: true}], yearZero?: 0}: months in year order, festival days as 1-day months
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
  };
}
