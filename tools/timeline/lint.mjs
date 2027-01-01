// The world timeline's lint (world timeline Build 1; brief project-files/briefs/world-timeline.md, section 2,
// step 6). Checks dm-kit/foundry/timeline.json, or the file named, and exits 1 on any fault:
//   node tools/timeline/lint.mjs [file]
// node --test runs it too (tools/test/timeline-lint.test.mjs). It checks: the shape; unique ids; every date reads on
// the calendar; every record has a source with book and reference; needs, any and ends point at things that
// exist; no loops; nothing is dated before a thing it needs; every where is a point on the sheet, a region, a far
// land or the sky; at most one end record; the length limits; the branching timeline's leans and alternatives (#45,
// brief project-files/briefs/branching-timeline.md, "Design" section 1); and the holy days (#191, brief
// project-files/briefs/holy-days.md): each falls on a day, somebody keeps it, and its line fits whole. GENERIC: it knows no place, person or book.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ENGINE = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/world-engine.js");
const { windowOf, plainCalendar, placeIndex, fold, holyLine, LINE_MAX, WARN_DAYS, STRENGTHS, EFFECTS } = await import(pathToFileURL(ENGINE).href);

export const LIMITS = { what: 300, say: 160, signs: 200 };
const BECAUSE_MAX = 120;
const LEAN_KEYS = ["on", "strength", "effect", "days", "because", "src"];
const SEASONS = ["spring", "summer", "autumn", "winter"];
const PARTS = ["early", "mid", "late", "start of year"];
const KINDS = ["person", "thing", "force", "place"];
const WHEN_KEYS = ["y", "m", "d", "fest", "season", "part", "y2", "season2", "approx"];
const EVENT_KEYS = ["id", "when", "order", "where", "size", "tags", "what", "say", "signs", "names", "fated", "needs", "any",
  "leans", "instead", "ends", "state", "end", "adventure", "src", "also"];
const HOLY_KEYS = ["id", "name", "when", "days", "who", "join", "where", "miles", "needs", "done", "src"];
const isPoint = (a) => Array.isArray(a) && a.length === 2 && a.every((n) => Number.isFinite(n) && n >= 0);
const isStr = (s) => typeof s === "string" && s.trim() !== "";

// the calendar the dates are read on: the file's own months, else a plain 400-day year of the same shape
export function calendarOf(data) {
  const months = data.calendar?.months;
  if (Array.isArray(months) && months.length) return plainCalendar({ months });
  throw new Error("calendar.months is missing: the dates cannot be read");
}

function checkWhen(w, cal, say) {
  if (!w || typeof w !== "object") return say("no when");
  for (const k of Object.keys(w)) if (!WHEN_KEYS.includes(k)) say(`when has an unknown field ${k}`);
  if (!Number.isInteger(w.y)) return say("when.y is not a whole year");
  if (w.y2 !== undefined && (!Number.isInteger(w.y2) || w.y2 < w.y)) say("when.y2 is not a year at or after y");
  if (w.season !== undefined && !SEASONS.includes(w.season)) say(`when.season ${w.season} is not a season`);
  if (w.season2 !== undefined && !SEASONS.includes(w.season2)) say(`when.season2 ${w.season2} is not a season`);
  if (w.part !== undefined && !PARTS.includes(w.part)) say(`when.part ${w.part} is not early, mid, late or start of year`);
  if (w.d !== undefined && w.m === undefined) say("when has a day with no month");
  if (w.m !== undefined) {
    if (!Number.isInteger(w.m) || w.m < 1 || w.m > 12) return say(`when.m ${w.m} is not a month`);
    if (w.d !== undefined && (!Number.isInteger(w.d) || w.d < 1 || w.d > cal.monthDays(w.y, w.m))) say(`when.d ${w.d} is not a day of month ${w.m}`);
  }
  try { const [a, b] = windowOf(w, cal); if (!(a <= b)) say("when reads as an empty window"); return [a, b]; }
  catch (e) { say(`when does not read: ${e.message}`); }
  return null;
}

export function lint(data) {
  const errors = [];
  const say = (where) => (msg) => errors.push(`${where}: ${msg}`);
  if (!data || typeof data !== "object") return { errors: ["the file is not an object"], counts: {} };
  if (data.version !== 1) say("top")("version is not 1");
  let cal = null;
  try { cal = calendarOf(data); } catch (e) { say("calendar")(e.message); }
  for (const k of ["events", "pillars"]) if (!Array.isArray(data[k])) say("top")(`${k} is not a list`);
  for (const k of ["places", "regions", "far", "reach"]) if (!data[k] || typeof data[k] !== "object") say("top")(`${k} is missing`);
  if (errors.length) return { errors, counts: {} };

  for (const [name, p] of Object.entries(data.places)) if (!isPoint(p?.at)) say(`place ${name}`)("at is not a point on the sheet");
  for (const [name, r] of Object.entries(data.regions)) {
    if (!isPoint(r?.at)) say(`region ${name}`)("at is not a point on the sheet");
    if (!(Number(r?.miles) > 0)) say(`region ${name}`)("miles is not a radius");
  }
  const places = placeIndex(data);
  for (const [name, f] of Object.entries(data.far)) {
    if (!places.get(fold(f?.gate))) say(`far ${name}`)(`gate ${f?.gate} is not a place`);
    if (!(Number(f?.days) >= 0)) say(`far ${name}`)("days is not a number");
  }
  for (const k of ["1", "2", "3", "4", "5"]) {
    const v = data.reach[k];
    if (!(v === null || Number(v) > 0)) say("reach")(`size ${k} has no reach`);
  }

  const ids = new Map();
  const pillarIds = new Set();
  for (const p of data.pillars) {
    const s = say(`pillar ${p?.id}`);
    if (!/^p-[a-z0-9-]+$/.test(p?.id ?? "")) s("id is not p-<words>");
    if (ids.has(p.id)) s("id used twice");
    ids.set(p.id, p); pillarIds.add(p.id);
    if (!isStr(p.name)) s("no name");
    if (!KINDS.includes(p.kind)) s(`kind ${p.kind} is not one of ${KINDS.join(", ")}`);
    if (p.stat !== null && p.stat !== undefined && !(isStr(p.stat.book) && isStr(p.stat.ref))) s("stat needs book and ref");
  }
  const win = {};
  let ends = 0;
  for (const e of data.events) {
    const s = say(`event ${e?.id}`);
    if (!/^e-m?\d+-[a-z0-9-]+$/.test(e?.id ?? "")) s("id is not e-<year>-<words>");
    if (ids.has(e.id)) s("id used twice");
    ids.set(e.id, e);
    for (const k of Object.keys(e)) if (!EVENT_KEYS.includes(k)) s(`unknown field ${k}`);
    const w = cal && checkWhen(e.when, cal, s);
    if (w) win[e.id] = w;
    if (e.order !== undefined && !Number.isInteger(e.order)) s("order is not a whole number");
    if (!Number.isInteger(e.size) || e.size < 1 || e.size > 5) s("size is not 1 to 5");
    if (!Array.isArray(e.tags) || !e.tags.every(isStr)) s("tags is not a list of words");
    if (e.names !== undefined && (!Array.isArray(e.names) || !e.names.every(isStr))) s("names is not a list of names");
    if (!isStr(e.what)) s("no what");
    for (const [k, max] of Object.entries(LIMITS)) if ((e[k] ?? "").length > max) s(`${k} is ${e[k].length} characters, over ${max}`);
    if (e.say !== undefined && typeof e.say !== "string") s("say is not text");
    if (e.adventure !== null && e.adventure !== undefined && !isStr(e.adventure)) s("adventure is not a book title");
    // where: a point, a place, a region, a far land or the sky
    const wh = e.where;
    if (!wh || typeof wh !== "object") s("no where");
    else if (wh.sky) { if (wh.sky !== true) s("where.sky is not true"); }
    else if (wh.far !== undefined) { if (!data.far[wh.far]) s(`far land ${wh.far} is not in far`); }
    else if (wh.at !== undefined) { if (!isPoint(wh.at)) s("where.at is not a point on the sheet"); }
    else if (wh.region !== undefined) { if (!data.regions[wh.region]) s(`region ${wh.region} is not in regions`); }
    else if (wh.name !== undefined) { if (!places.get(fold(wh.name))) s(`place ${wh.name} is not in places`); }
    else s("where names nothing");
    // sources
    if (!Array.isArray(e.src) || !e.src.length) s("no source");
    else for (const x of e.src) {
      if (!isStr(x?.book) || !isStr(x?.ref)) s("a source needs book and ref");
      if (![1, 2, 3, 4].includes(x?.tier)) s(`a source's tier ${x?.tier} is not 1 to 4`);   // 4: the fan wiki, below every book
    }
    for (const x of e.also ?? []) {
      if (!isStr(x?.book) || !isStr(x?.ref)) s("an also needs book and ref");
      if (cal) checkWhen(x?.when, cal, (m) => s(`also: ${m}`));
    }
    if (e.state !== undefined && e.state !== null) {
      if (!isStr(e.state.tag)) s("state needs a tag");
      if (e.state.region !== undefined && !data.regions[e.state.region]) s(`state region ${e.state.region} is not in regions`);
      if (!(Number(e.state.days) > 0)) s("state needs days");
    }
    if (e.end !== undefined && typeof e.end !== "boolean") s("end is not true or false");
    if (e.end === true) ends++;
  }
  if (ends > 1) say("events")(`${ends} records end the world; at most one may`);

  // links: needs, any and leans point at events or pillars, ends at pillars, instead at an event; no loops; nothing
  // before what it needs or leans on
  const links = new Map(), stands = new Map(), counts = { total: 0, ...Object.fromEntries([...STRENGTHS, ...EFFECTS].map((k) => [k, 0])) };
  for (const e of data.events) {
    const s = say(`event ${e.id}`);
    const out = [];
    for (const k of ["needs", "any"]) {
      if (e[k] === undefined) continue;
      if (!Array.isArray(e[k])) { s(`${k} is not a list`); continue; }
      for (const n of e[k]) {
        if (!ids.has(n)) s(`${k} names ${n}, which does not exist`);
        else if (n === e.id) s(`${k} names itself`);
        else out.push(n);
        if (win[e.id] && win[n] && win[e.id][1] <= win[n][0]) s(`dated before ${n}, which it needs`);
      }
    }
    if (e.leans !== undefined && !Array.isArray(e.leans)) s("leans is not a list");
    else for (const l of e.leans ?? []) {
      const t = (msg) => s(`lean on ${l?.on}: ${msg}`);
      counts.total++; counts[l?.strength]++; counts[l?.effect]++;
      for (const k of Object.keys(l ?? {})) if (!LEAN_KEYS.includes(k)) t(`unknown field ${k}`);
      if (!ids.has(l?.on)) s(`leans names ${l?.on}, which does not exist`);
      else if (l.on === e.id) s("leans names itself");
      else {
        if ([e.needs, e.any].some((list) => Array.isArray(list) && list.includes(l.on))) s(`both needs and leans on ${l.on}`);
        if (e.leans.find((x) => x?.on === l.on) !== l) s(`leans on ${l.on} twice`);
        if (win[e.id] && win[l.on] && win[e.id][1] <= win[l.on][0]) s(`dated before ${l.on}, which it leans on`);
        out.push(l.on);
      }
      if (!STRENGTHS.includes(l?.strength)) t(`strength ${l?.strength} is not one of ${STRENGTHS.join(", ")}`);
      if (!EFFECTS.includes(l?.effect)) t(`effect ${l?.effect} is not one of ${EFFECTS.join(", ")}`);
      if (l?.strength === "strong" && l?.effect === "stops") t("a strong lean that stops is a strict need: write it in needs");
      if (l?.days !== undefined && l?.effect !== "later") t("days only goes with later");
      if (l?.days !== undefined && !(Number.isInteger(l.days) && l.days > 0)) t("days is not a whole number above 0");
      if (!isStr(l?.because)) t("no because");
      else if (l.because.length > BECAUSE_MAX) t(`because is ${l.because.length} characters, over ${BECAUSE_MAX}`);
      if (!isStr(l?.src?.book) || !isStr(l?.src?.ref)) t("src needs book and ref");
    }
    if (e.instead !== undefined) {
      if (!ids.has(e.instead) || pillarIds.has(e.instead)) s(`instead names ${e.instead}, which is not an event`);
      else if (e.instead === e.id) s("instead names itself");
      else {
        if (stands.has(e.instead)) s(`instead names ${e.instead}, which already has the alternative ${stands.get(e.instead)}`);
        else stands.set(e.instead, e.id);
        if (out.includes(e.instead)) s(`both stands in for ${e.instead} and needs or leans on it`);
        out.push(e.instead);
      }
      if (!(e.src ?? []).some((x) => [1, 2, 3].includes(x?.tier))) s("an alternative needs a source of tier 1 to 3: a book has to say it");
      if (e.end === true) s("an alternative is not the end record");
    }
    if (e.ends !== undefined) {
      if (!Array.isArray(e.ends)) s("ends is not a list");
      else for (const p of e.ends) if (!pillarIds.has(p)) s(`ends names ${p}, which is not a pillar`);
    }
    links.set(e.id, out);
  }
  const state = new Map();               // 1 = on the path, 2 = done
  const visit = (id, trail) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) { say(`event ${id}`)(`a loop: ${[...trail.slice(trail.indexOf(id)), id].join(" -> ")}`); return; }
    state.set(id, 1);
    for (const n of links.get(id) ?? []) visit(n, [...trail, id]);
    state.set(id, 2);
  };
  for (const id of links.keys()) visit(id, []);

  const holyIds = new Set();
  for (const h of data.holyDays ?? []) {
    const s = say(`holy day ${h?.id}`), was = errors.length;
    if (!/^h-[a-z0-9-]+$/.test(h?.id ?? "")) s("id is not h-<words>");
    if (holyIds.has(h?.id)) s("id used twice");
    holyIds.add(h?.id);
    for (const k of Object.keys(h ?? {})) if (!HOLY_KEYS.includes(k)) s(`unknown field ${k}`);
    for (const k of ["name", "done"]) if (!isStr(h?.[k])) s(`no ${k}`);
    const keys = Object.keys(h?.when ?? {}).sort().join();
    const at = keys === "d,m" || keys === "fest" ? checkWhen({ ...h.when, y: 2500 }, cal, s)?.[0] : s("when is not {m, d} or {fest}");
    if (h?.days !== undefined && !(Number.isInteger(h.days) && h.days > 1)) s("days is not a whole number above 1");
    if (!Array.isArray(h?.who) || !h.who.length) s("who is not a list of who keeps it");
    else for (const w of h.who) if (!isStr(data.holyFolk?.[w])) s(`who names ${w}, which is not in holyFolk`);
    if (h?.where !== undefined && !(h.where?.region ? data.regions[h.where.region] : places.get(fold(h.where?.name)))) s("where is not a place or a region");
    if (h?.miles !== undefined && !(Number(h.miles) >= 0)) s("miles is not a number");
    if (h?.where?.name && h.miles === undefined) s("a named place needs miles: how far round it the day is kept");
    if (h?.needs !== undefined && !(Array.isArray(h.needs) && h.needs.every((p) => pillarIds.has(p)))) s("needs is not a list of pillars");
    if (!Array.isArray(h?.src) || !h.src.length || !h.src.every((x) => isStr(x?.book) && isStr(x?.ref))) s("no source with book and ref");
    if (errors.length > was) continue;
    for (const k of [-WARN_DAYS, 0, (h.days ?? 1) - 1, h.days ?? 1]) {
      const l = holyLine(h, data, cal, at, at + k);
      if (l.length > LINE_MAX || l.includes("…")) { s(`its line does not fit in ${LINE_MAX} characters: shorten it`); break; }
    }
  }

  const ys = data.events.map((e) => e.when?.y).filter(Number.isInteger);
  return {
    errors,
    counts: { events: data.events.length, pillars: data.pillars.length, places: Object.keys(data.places).length,
      regions: Object.keys(data.regions).length, far: Object.keys(data.far).length, first: Math.min(...ys), last: Math.max(...ys),
      adventure: data.events.filter((e) => e.adventure).length, leans: counts, alternatives: stands.size, holyDays: holyIds.size },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2] ?? path.join(ROOT, "dm-kit/foundry/timeline.json");
  const { errors, counts } = lint(JSON.parse(readFileSync(file, "utf8")));
  for (const e of errors) console.log(e);
  console.log(errors.length ? `${errors.length} fault(s) in ${path.relative(ROOT, file)}` : `${path.relative(ROOT, file)} is clean: ${JSON.stringify(counts)}`);
  process.exit(errors.length ? 1 : 0);
}
