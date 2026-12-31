// Malus Narrator: sounds at a spot on the map, the pure part (background sounds #174, Build 3; brief
// project-files/briefs/background-sounds.md). A campfire, a hearth, a forge, a well, a mill's wheel and a river sound
// from where they stand: louder as a token nears them, muffled through a wall. No Foundry here.
// The data is "spots" in dm-kit/foundry/sound-beds.json: {file, level, yards (how far it carries), fire (it sounds only
// while its light burns), bed (the bed layer it stands in for), marks (the Scene Maker's names for the piece), props
// (its props), every (squares between two spots along a line), muffle (1 to 10)}.
//   spotsOf(place, data, {size})      where a place sounds: [{kind, x, y}]
//     place: solid [{name, box: [x, y, ...]}] (its marks), tiles [{prop, x, y}], lights, river [[x, y], ...],
//            wheels [[x, y], ...], rect [x0, y0, x1, y1] (the map's edges); all in scene pixels
//   soundFor(spot, data, {size, perYard, flags})   the AmbientSound to make there
//   fresh(spots, sounds, size)        those where none of the same kind stands yet
//   burning(at, lights, size)         does a light burn on that fire
//   covered(spots, lights, data, {listening, size})   the bed layers this window leaves to the map
//   check(data)                       what is wrong with the data ([] when whole)
export const BUILD = "spots #174 B3 2026-12-31";
const REACH = 0.6;                   // squares: a light this near a fire is that fire's
const MUFFLE = 4;

const near = (a, b, d) => Math.hypot(a.x - b.x, a.y - b.y) <= d;
const flagOf = (d) => d?.flags?.world?.sceneMaker ?? {};
// a light that is a fire's own: not a torch someone laid down there, not the sky through a hole
const firelight = (l) => !l.flags?.world?.malusLight?.down && !flagOf(l).opening;
const shines = (l) => !l.hidden && (Number(l.config?.dim) > 0 || Number(l.config?.bright) > 0);

export const burning = (at, lights, size) => [...(lights ?? [])].some((l) => firelight(l) && shines(l) && near(at, l, REACH * size));

// points along a line, one every step, the first half a step in; only those inside rect
function along(pts, step, rect) {
  const out = [];
  let next = step / 2;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay);
    for (; next <= len; next += step) out.push({ x: ax + ((bx - ax) * next) / len, y: ay + ((by - ay) * next) / len });
    next -= len;
  }
  const [x0, y0, x1, y1] = rect ?? [-Infinity, -Infinity, Infinity, Infinity];
  return out.filter((p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1);
}

export function spotsOf(place = {}, data = {}, { size = 100 } = {}) {
  const table = Object.entries(data.spots ?? {}), out = [];
  const add = (kind, p) => { if (!out.some((s) => s.kind === kind && near(s, p, REACH * size))) out.push({ kind, x: p.x, y: p.y }); };
  const lights = [...(place.lights ?? [])].filter(firelight);
  const piece = (word, list, p) => {
    const [kind, s] = table.find(([, e]) => e[list]?.includes(word)) ?? [];
    if (kind && (!s.fire || lights.some((l) => near(p, l, REACH * size)))) add(kind, p);     // a fire drawn cold has no light
  };
  for (const m of place.solid ?? []) if (m?.box) piece(m.name, "marks", { x: m.box[0], y: m.box[1] });
  for (const t of place.tiles ?? []) piece(t.prop, "props", t);
  for (const [x, y] of data.spots?.["mill wheel"] ? place.wheels ?? [] : []) add("mill wheel", { x, y });
  const river = data.spots?.river;
  if (river && place.river?.length > 1) for (const p of along(place.river, (river.every ?? 4) * size, place.rect)) add("river", p);
  return out;
}

export const fresh = (spots, sounds, size) => spots.filter((s) => ![...(sounds ?? [])].some((d) => flagOf(d).spot === s.kind && near(s, d, REACH * size)));

// Foundry plays a sound at full loudness, whatever its level, for a token that stands on its very point; tokens stand
// on whole, half and quarter squares, so a spot never does
function beside(v, size) {
  const q = size / 4, r = Math.round(v), off = ((r % q) + q) % q;
  return Math.min(off, q - off) > 2 ? r : r + 4;
}

export function soundFor(spot, data, { size = 100, perYard = 1, flags = {} } = {}) {
  const s = data.spots[spot.kind];
  return {
    name: spot.kind, x: beside(spot.x, size), y: beside(spot.y, size), radius: s.yards * perYard, path: `${data.base ?? ""}${s.file}`, volume: s.level,
    repeat: true, easing: true, hidden: false,
    walls: false, effects: { muffled: { type: "lowpass", intensity: s.muffle ?? MUFFLE } },     // walls: true would silence it behind a wall, not muffle it
    flags: { world: { sceneMaker: { ...flags, spot: spot.kind, ...(s.fire ? { fire: true } : {}) } } },
  };
}

export function covered(spots, lights, data = {}, { listening = true, size = 100 } = {}) {
  const layers = new Set();
  for (const kind of new Set(spots.map((s) => s.kind))) {
    const layer = data.spots?.[kind]?.bed;
    if (!layer) continue;
    const allOut = !!data.spots[kind].fire && !spots.some((s) => s.kind === kind && burning(s, lights, size));
    if (listening || allOut) layers.add(layer);
  }
  return [...layers];
}

export function check(data = {}) {
  const bad = [];
  for (const [n, s] of Object.entries(data.spots ?? {})) {
    if (!data.files?.[s.file]) bad.push(`spot ${n}: file "${s.file}" is not in files`);
    if (!(s.level > 0 && s.level <= 1)) bad.push(`spot ${n}: level ${s.level}`);
    if (!(s.yards > 0)) bad.push(`spot ${n}: yards ${s.yards}`);
    if (s.bed && !data.layers?.[s.bed]) bad.push(`spot ${n}: no layer "${s.bed}"`);
    if (s.muffle != null && !(Number.isInteger(s.muffle) && s.muffle >= 1 && s.muffle <= 10)) bad.push(`spot ${n}: muffle ${s.muffle}`);
  }
  return bad;
}
