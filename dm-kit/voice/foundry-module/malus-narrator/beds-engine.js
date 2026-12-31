// Malus Narrator: background sounds, the pure part (spec #174, Build 1; brief project-files/briefs/background-sounds.md).
// No Foundry here: facts in, layers out. The data is dm-kit/foundry/sound-beds.json (its note says what each table is).
//   plan(facts, data)      what a window plays now: {bed, travel, weather, part, by, off, layers: [{layer, file, level}], shots}
//     facts: bed        the bed of the scene's mood (soundscape-moods.json "bed"), or null
//            people     the scene's mood has no bed: its YouTube track plays, and only the weather is added here
//            indoor, underground   the scene's own (a bed that is one by nature says so itself)
//            hour       0 to 23 by the world clock
//            weather    the scene's weather word (flag world.weather), or null
//            travel     what the party travels in now, a key of data.travel, or null
//            covered    layers left to the map's own spots (spots-engine.js, Build 3; a fire that is out too): not played here
//            override   the DM's word, kept on the scene: {bed?, travel?, off?, battle?}
//   command(words, data)   what a "> Do: sound ..." line means; overrideAfter(was, command) the override it leaves
//   shotsDue(names, data, {slot, seed})   the small harmless sounds of one 20 second slot of the real clock: the same in
//                          every window, since each reckons them from the slot's number and the scene's id alone
//   check(data)            what is wrong with the data file ([] when whole); words(plan) the plan in a line
export const BUILD = "beds #174 B3b 2026-12-31";
export const SLOT = 20;                       // seconds of real time in one slot of the small sounds

const lc = (s) => String(s ?? "").trim().toLowerCase();
const r4 = (n) => Math.round(n * 10000) / 10000;
const pair = (e) => (Array.isArray(e) ? { name: String(e[0]), factor: Number(e[1]) } : { name: String(e), factor: 1 });

export function partOfDay(hour, hours = {}) {
  const h = ((Math.floor(Number(hour) || 0) % 24) + 24) % 24;
  for (const [part, [from, to]] of Object.entries(hours)) if (from <= to ? h >= from && h < to : h >= from || h < to) return part;
  return "day";
}

export function weatherOf(word, data) {
  const w = lc(word);
  if (!w) return null;
  return (data.weather ?? []).find((row) => row.words.some((x) => w.includes(lc(x)))) ?? null;
}

// where a file of the data is: in the ambient folder, or (an entry with "pack") in the WFRP4e - Sounds pack's folder
export const srcOf = (f, data = {}) => (data.files?.[f]?.pack ? `${data.pack ?? ""}${data.files[f].pack}` : `${data.base ?? ""}${f}`);

export function plan(facts = {}, data = {}) {
  const o = facts.override ?? {};
  const none = { bed: null, travel: null, weather: null, part: null, by: null, off: false, people: false, layers: [], shots: [], covered: [] };
  if (o.off) return { ...none, off: true, by: "the DM" };
  const bedName = o.bed && data.beds?.[o.bed] ? o.bed : !o.bed && facts.bed && data.beds?.[facts.bed] ? facts.bed : null;
  const bed = bedName ? data.beds[bedName] : null;
  const travelName = [o.travel, facts.travel].find((t) => t && data.travel?.[t]) ?? null;
  const travel = travelName ? data.travel[travelName] : null;
  const people = !bed && !!facts.people;
  // a bed the DM named counts by its own nature; the scene's own bed also by what the scene is
  const mine = !!o.bed && !!bed;
  const underground = !travel?.alone && (!!bed?.underground || (!mine && !!facts.underground));
  const indoor = !travel?.alone && (underground || !!bed?.indoor || (!mine && !!facts.indoor));
  const known = !!(bed || people || travel);
  const w = known && !underground ? weatherOf(bed?.weather ?? facts.weather, data) : null;
  const part = bed?.hour ?? partOfDay(facts.hour, data.hours);
  const got = new Map(), covered = new Set();
  const add = (entries, factor = 1) => {
    for (const e of entries ?? []) {
      const { name, factor: f } = pair(e), layer = data.layers?.[name];
      if (!layer) continue;
      if (facts.covered?.includes(name)) { covered.add(name); continue; }
      const level = r4(Number(layer.level) * f * factor);
      if (level > 0 && level > (got.get(name)?.level ?? 0)) got.set(name, { layer: name, file: srcOf(layer.file, data), level });
      else if (level > 0 && !got.has(name)) got.set(name, { layer: name, file: srcOf(layer.file, data), level });
    }
  };
  if (bed && !travel?.alone) {
    add(bed.layers);
    if (!indoor && !w?.quiets) add(bed.hours?.[part]);
  }
  if (travel) add(travel.layers);
  if (w) add(w.layers, indoor ? Number(w.indoor) || 0 : 1);
  if (o.battle && data.battle?.layer) add([data.battle.layer]);
  // a people place has no bed, only its own small sounds (a tavern: a burp, a hiccup, talk), named on its mood
  const shots = [...(bed && !travel?.alone ? bed.shots ?? [] : []), ...(people && !o.bed && !travel?.alone ? facts.shots ?? [] : []), ...(travel?.shots ?? [])].filter((n, i, all) => {
    const s = data.shots?.[n];
    return !!s && all.indexOf(n) === i && !(s.parts && (indoor || !s.parts.includes(part))) && !(s.dry && w);
  });
  return { bed: bedName, travel: travelName, weather: w?.name ?? null, part: bed && !indoor && !travel?.alone ? part : null,
    by: o.bed || o.travel || o.battle ? "the DM" : null, off: false, people, layers: [...got.values()], shots, covered: [...covered] };
}

const TIDY = (s) => lc(s).replace(/[.!]+$/, "").replace(/^(?:the|a|an)\s+/, "").replace(/\s+/g, " ");
export function command(words, data = {}) {
  const raw = lc(words).replace(/[.!]+$/, "").replace(/\s+/g, " "), w = TIDY(words);
  if (!w) return { error: `sound needs a bed, a named sound, "battle", "battle off", "off" or "resume"` };
  if (w === "resume") return { op: "resume" };
  if (w === "off" || w === "silence") return { op: "off" };
  if (w === "battle" || w === "battle on") return { op: "battle", on: true };
  if (w === "battle off" || w === "battle end" || w === "battle ends") return { op: "battle", on: false };
  const is = (name, e) => [name, ...(e.words ?? [])].some((x) => lc(x) === w || lc(x) === raw);
  for (const [name] of Object.entries(data.beds ?? {})) if (lc(name) === w) return { op: "bed", bed: name };
  for (const [name, e] of Object.entries(data.named ?? {})) if (is(name, e)) return { op: "named", name };
  for (const [name, e] of Object.entries(data.travel ?? {})) if (is(name, e)) return { op: "travel", travel: name };
  return { error: `no sound "${w}". Beds: ${Object.keys(data.beds ?? {}).join(", ")}. On the move: ${Object.keys(data.travel ?? {}).join(", ")}. ` +
    `Named sounds: ${Object.keys(data.named ?? {}).join(", ")}. Also: battle, battle off, off, resume.` };
}

export function overrideAfter(was, c) {
  const o = { ...(was ?? {}) };
  if (c?.op === "bed") { delete o.off; o.bed = c.bed; }
  else if (c?.op === "travel") { delete o.off; o.travel = c.travel; }
  else if (c?.op === "off") { for (const k of Object.keys(o)) delete o[k]; o.off = true; }
  else if (c?.op === "resume") { delete o.bed; delete o.travel; delete o.off; }
  else if (c?.op === "battle") { if (c.on) o.battle = true; else delete o.battle; }
  return Object.keys(o).length ? o : null;
}

// a small sure hash to a number in [0, 1): the same in every window
function unit(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function shotsDue(names, data = {}, { slot = 0, seed = "" } = {}) {
  const out = [];
  for (const n of names ?? []) {
    const s = data.shots?.[n];
    if (!s?.files?.length) continue;
    const key = `${seed}|${slot}|${n}`;
    if (unit(key) >= SLOT / Math.max(SLOT, Number(s.gap) || 180)) continue;
    out.push({ shot: n, file: srcOf(s.files[Math.floor(unit(`${key}|file`) * s.files.length)], data), level: Number(s.level) || 0.3,
      delay: Math.floor(unit(`${key}|at`) * SLOT * 1000) });
  }
  return out.slice(0, 1);                      // never two at once
}

export function check(data = {}) {
  const bad = [], files = data.files ?? {}, layers = data.layers ?? {};
  const file = (f, where) => { if (!files[f]) bad.push(`${where}: file "${f}" is not in files`); };
  const layer = (e, where) => { const { name, factor } = pair(e); if (!layers[name]) bad.push(`${where}: no layer "${name}"`); if (!(factor > 0 && factor <= 1.5)) bad.push(`${where}: factor ${factor}`); };
  for (const [f, e] of Object.entries(files)) {
    if (!/^[a-z0-9-]+\/[a-z0-9-]+\.(ogg|wav|mp3)$/.test(f)) bad.push(`files: "${f}" is not a plain path`);
    if (e.pack && !(data.pack && /^[a-z]+\/(?:funny\/)?[A-Za-z0-9_]+\.ogg$/.test(e.pack))) bad.push(`files: "${f}" names no plain file of the pack`);
    if (!e.have && !e.wanted && !e.pack && !(e.url && /^[0-9a-f]{64}$/.test(e.sha256 ?? ""))) bad.push(`files: "${f}" has no url and sha256`);
    if (e.make && !(/^[0-9a-f]{64}$/.test(e.make.from ?? "") && e.make.parts?.length && /\.wav$/.test(f))) bad.push(`files: "${f}" is made of nothing that can be checked`);
    if (!e.wanted && !(e.page && e.author && e.licence)) bad.push(`files: "${f}" needs page, author and licence`);
  }
  for (const [n, l] of Object.entries(layers)) { file(l.file, `layer ${n}`); if (!(l.level > 0 && l.level <= 1)) bad.push(`layer ${n}: level ${l.level}`); }
  const parts = Object.keys(data.hours ?? {});
  for (const [n, b] of Object.entries(data.beds ?? {})) {
    for (const e of b.layers ?? []) layer(e, `bed ${n}`);
    for (const [p, list] of Object.entries(b.hours ?? {})) { if (!parts.includes(p)) bad.push(`bed ${n}: no part "${p}"`); for (const e of list) layer(e, `bed ${n} ${p}`); }
    for (const s of b.shots ?? []) if (!data.shots?.[s]) bad.push(`bed ${n}: no shot "${s}"`);
    if (b.hour && !parts.includes(b.hour)) bad.push(`bed ${n}: no part "${b.hour}"`);
    if (b.weather && !weatherOf(b.weather, data)) bad.push(`bed ${n}: no weather "${b.weather}"`);
    if (n !== lc(n)) bad.push(`bed ${n}: lower case`);
  }
  for (const [n, t] of Object.entries(data.travel ?? {})) {
    for (const e of t.layers ?? []) layer(e, `travel ${n}`);
    for (const s of t.shots ?? []) if (!data.shots?.[s]) bad.push(`travel ${n}: no shot "${s}"`);
    if (data.beds?.[n]) bad.push(`travel ${n}: a bed has that name`);
  }
  for (const row of data.weather ?? []) for (const e of row.layers ?? []) layer(e, `weather ${row.name}`);
  for (const [n, s] of Object.entries(data.shots ?? {})) { for (const f of s.files ?? []) file(f, `shot ${n}`); if (!(s.gap >= 60)) bad.push(`shot ${n}: gap under a minute`); }
  for (const [n, s] of Object.entries(data.named ?? {})) { file(s.file, `named ${n}`); if (data.beds?.[n] || data.travel?.[n]) bad.push(`named ${n}: a bed has that name`); }
  if (data.battle?.layer && !layers[data.battle.layer]) bad.push(`battle: no layer "${data.battle.layer}"`);
  const said = new Map();
  for (const [kind, table] of [["travel", data.travel], ["named", data.named]]) for (const [n, e] of Object.entries(table ?? {})) {
    for (const k of new Set([n, ...(e.words ?? [])].map(TIDY))) {
      if (said.has(k) || data.beds?.[k]) bad.push(`${kind} ${n}: the word "${k}" means two things`);
      said.set(k, n);
    }
  }
  return bad;
}

const PART = { dawn: "at dawn", day: "by day", dusk: "at dusk", night: "by night" };
export function words(p) {
  if (!p) return "none";
  if (p.off) return "off (the DM's word)";
  if (!p.layers.length && !p.bed && !p.travel) return "none";
  const map = p.covered?.length ? `; left to the map: ${p.covered.join(", ")}` : "";
  const head = [p.bed ? `${p.bed}${p.part ? ` ${PART[p.part] ?? p.part}` : ""}` : p.people ? "the place's own track," : "",
    p.weather ? `in ${p.weather}${p.travel ? "," : ""}` : "", p.travel ? `by ${p.travel}` : ""].filter(Boolean).join(" ").replace(/,$/, "");
  return `${head}${p.by ? " (the DM's word)" : ""}: ${p.layers.map((l) => l.layer).join(", ") || "nothing"}${map}`;
}
