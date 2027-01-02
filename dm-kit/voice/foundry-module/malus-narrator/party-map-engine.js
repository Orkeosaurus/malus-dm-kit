// Malus Narrator: the party's own map, and how it is wrong (bad maps #188, 2027-01-01, thread "Build maps that can be wrong").
// Brief: project-files/briefs/bad-maps.md. The pure part: no Foundry here, so the node tests run it (tools/test/party-map.test.mjs).
//   - The party has a map of a grade, by what was paid: none, scratch, common, good, fine. A table rule of our own: the
//     books only say maps are unreliable.
//   - Only small places can be wrong: never a city, never a place the party knows, never a river, a wood or a coast.
//   - The dice are kept with the map (one seed): a place is wrong when its own roll is under the grade's share, so the
//     same places are wrong each time, and a better map is wrong in FEWER of the same places, never in new ones.
//   - A wrong place is missing, or shown some miles from where it is; some wrong places also start a road that is not there.
// GENERIC: no campaign, place or PC name lives here.
export const BUILD = 3;
export const GRADES = ["none", "scratch", "common", "good", "fine"];
// about how many small places are wrong (the brief: one in three, one in eight, one in twenty, none)
export const SHARE = { none: 1, scratch: 1 / 3, common: 1 / 8, good: 1 / 20, fine: 0 };
export const PRICE = { none: "no map", scratch: "shillings", common: "3 GC (Core p. 304)", good: "tens of GC", fine: "hundreds of GC" };
export const MOVED = 0.3;                    // of the wrong places, the share shown in the wrong spot (the rest are missing)
export const ROADS = 0.4;                    // of the wrong places, the share that start a road that is not there
export const MOVED_MILES = [4, 10];          // how far off a moved place is shown
export const ROAD_MILES = [3, 25];           // a false road joins two places this far apart
const ALIASES = { no: "none", nothing: "none", cheap: "scratch", sketch: "scratch", rough: "scratch", ordinary: "common", plain: "common", proper: "good", best: "fine" };

export const fold = (s) => String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").replace(/^the\s+/, "");
export function gradeOf(s) {
  const g = String(s ?? "").trim().toLowerCase();
  return GRADES.includes(g) ? g : ALIASES[g] ?? null;
}
export const better = (a, b) => (GRADES.indexOf(a) >= GRADES.indexOf(b) ? a : b);
export const proper = (g) => g === "good" || g === "fine";      // the book's +20 on a journey's first Test (Enemy in Shadows)

// one roll in [0, 1) for a map's seed, a place and what is asked (FNV-1a, then a mix): the hidden dice
export function roll(seed, key, salt = "") {
  const t = `${seed}|${key}|${salt}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export const newSeed = (rnd = Math.random) => Math.floor(rnd() * 0xffffffff).toString(36);

// The party's map state: {seed, base, regions: {<map id>: {grade, t}}, right: [<folded name>], told}
export function clean(pm, { base = "common", seed = null } = {}) {
  const p = pm && typeof pm === "object" ? pm : {};
  const regions = {};
  for (const [id, r] of Object.entries(p.regions ?? {})) { const g = gradeOf(r?.grade); if (g) regions[id] = { grade: g, t: r.t ?? 0 }; }
  return { seed: p.seed ?? seed, base: gradeOf(p.base) ?? base, regions, right: Array.isArray(p.right) ? [...new Set(p.right.map(fold))] : [], told: !!p.told };
}
// The grade of the party's map at a world point: the best of the maps they hold that show it, the map of everywhere
// among them (a worse map of one region never spoils a better map of everywhere). holds(mapId, w) says whether that
// travel map holds the point.
export function gradeAt(pm, w, holds) {
  let g = pm.base ?? "common";
  for (const [id, r] of Object.entries(pm.regions ?? {})) if (holds(id, w)) g = better(g, r.grade);
  return g;
}
// Set a grade. A better map of the same stretch stays (the party keeps it) unless replace is said.
export function setGrade(pm, { region = null, grade, replace = false, now = 0 }) {
  const g = gradeOf(grade);
  if (!g) return { error: `grade is one of: ${GRADES.join(", ")}` };
  const had = region ? pm.regions?.[region]?.grade ?? null : pm.base;
  const next = replace || !had ? g : better(had, g);
  if (region) pm.regions = { ...(pm.regions ?? {}), [region]: { grade: next, t: now } };
  else pm.base = next;
  return { had, grade: next, kept: next !== g };
}

// The small places of a list of printed names [{name, w}]: each name once, without the big ones (cities and towns,
// folded names), the names no settlement bears (never: regular expressions, as rivers and woods), and what the party
// knows (known: folded names, pinned or put right).
export function smallPlaces(names, { big = new Set(), never = [], known = new Set() } = {}) {
  const rx = never.map((s) => (s instanceof RegExp ? s : new RegExp(s, "i")));
  const seen = new Set(), out = [];
  for (const n of names ?? []) {
    const key = fold(n.name);
    if (!key || seen.has(key) || !Array.isArray(n.w)) continue;
    seen.add(key);
    if (big.has(key) || known.has(key) || rx.some((r) => r.test(n.name))) continue;
    out.push({ key, name: String(n.name).trim(), w: n.w, ...(n.box ? { box: n.box } : {}) });
  }
  return out;
}

const unit = (deg) => [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)];
const span = ([a, b], u) => a + (b - a) * u;
// What is wrong on the party's map among these small places.
//   seed: the map's dice; grade(place): the party's grade there; mpp: miles per world px; ok(w): may a drawn thing
//   stand at this world point (on the map, in no inset); labels: false when the map's picture prints no names (a
//   moved name can then not be drawn: the place is missing instead); all: the settlements a false road may end at;
//   minMiles: the least a moved place is off on THIS map (a big map's token reaches further than a few miles: a false
//   spot must stand clear of the true one, or a drop cannot tell them apart).
// Answers {wrong: [{key, name, w, kind: "missing" | "moved", to?, miles?, grade}], roads: [{key, from, to, a, b}]}
export function mistakes(places, { seed, grade, mpp = null, ok = () => true, labels = true, all = null, minMiles = 0 } = {}) {
  const wrong = [], roads = [];
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const p of places ?? []) {
    const g = grade(p), share = SHARE[g] ?? 0;
    if (!(roll(seed, p.key, "wrong") < share)) continue;
    const m = { key: p.key, name: p.name, w: p.w, kind: "missing", grade: g, ...(p.box ? { box: p.box } : {}) };
    if (g !== "none" && labels && mpp && roll(seed, p.key, "kind") < MOVED) {
      const miles = Math.max(MOVED_MILES[0], minMiles) + span([0, MOVED_MILES[1] - MOVED_MILES[0]], roll(seed, p.key, "miles")), deg0 = roll(seed, p.key, "way") * 360;
      for (let k = 0; k < 8; k++) {
        const [dx, dy] = unit(deg0 + k * 45), to = [Math.round(p.w[0] + dx * miles / mpp), Math.round(p.w[1] + dy * miles / mpp)];
        if (!ok(to)) continue;
        Object.assign(m, { kind: "moved", to, miles: Math.round(miles) });
        break;
      }
    }
    wrong.push(m);
    // a road in ink where there is none: from this place to another printed one, a fair walk off
    if (g !== "none" && mpp && roll(seed, p.key, "road") < ROADS) {
      const ends = (all ?? places).filter((q) => fold(q.name) !== p.key && Array.isArray(q.w))
        .map((q) => ({ q, miles: dist(p.w, q.w) * mpp })).filter((x) => x.miles >= ROAD_MILES[0] && x.miles <= ROAD_MILES[1] && ok(x.q.w))
        .sort((x, y) => roll(seed, `${p.key}>${fold(x.q.name)}`, "end") - roll(seed, `${p.key}>${fold(y.q.name)}`, "end"));
      const from = m.kind === "moved" ? m.to : p.w;
      if (ends.length) roads.push({ key: p.key, from: p.name, to: String(ends[0].q.name).trim(), a: from, b: ends[0].q.w, bend: roll(seed, p.key, "bend") - 0.5 });
    }
  }
  return { wrong, roads };
}

// A false road's line, with one bend so it reads as a road: [[x, y], ...] in whatever unit a and b are in
export function roadLine(a, b, bend = 0.2, steps = 6) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
  const c = [mx - dy * bend * 0.5, my + dx * bend * 0.5], out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

// The place the party's map shows at a point and that is not there: a moved name's false spot within reach (world px)
export function falseAt(wrong, p, reach) {
  const hit = (wrong ?? []).filter((m) => m.kind === "moved").map((m) => ({ m, d: Math.hypot(m.to[0] - p[0], m.to[1] - p[1]) })).filter((x) => x.d <= reach).sort((x, y) => x.d - y.d)[0];
  return hit?.m ?? null;
}
// What a visit puts right: the wrong places whose true spot or false spot the party stands at
export function seenAt(wrong, pts, reach) {
  const near = (w) => (pts ?? []).some((p) => Math.hypot(w[0] - p[0], w[1] - p[1]) <= reach);
  return (wrong ?? []).filter((m) => near(m.w) || (m.to && near(m.to))).map((m) => m.key);
}

// For the DM's eyes: what the party's map gets wrong, in words
// The paper laid over one wrong place, in per cent of the map's picture (x of its width, y of its height; sizes of its
// width). u: the place's own point there; m.box (a place read off the picture): {e: [x, y] its emblem, b: [x, y, w] the
// middle and width of its name's banner}. Answers [{id, c: [x, y], w, h, a, from: [x, y, w, h]}]: an ellipse at c, of
// opacity a, in the colour of the picture round the box `from`. A soft edge is layers; small ones in the colour of each
// side break the flat stain.
export function patches(m, u, look) {
  const out = [], soft = m.grade !== "none", layers = soft ? look.layers : [[1, 0.95]];
  const blob = (tag, cx, cy, w, h, mottle) => {
    layers.forEach(([s, a], i) => out.push({ id: `${tag}${i}`, c: [cx, cy], w: w * s, h: h * s, a, from: [cx, cy, w, h] }));
    if (!soft || !mottle) return;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy], i) => out.push({ id: `${tag}m${i}`, c: [cx + sx * w * 0.24, cy + sy * h * 0.2 * look.aspect], w: w * 0.55, h: h * 0.7, a: look.mottle,
      from: [cx + sx * w * 0.75, cy + sy * h * 1.1 * look.aspect, w * 0.3, h * 0.3] }));
  };
  if (m.box?.b) {
    const [bx, by, bw] = m.box.b;
    blob("b", bx, by, Math.max(look.w * 0.6, bw * look.over), look.h, true);
    if (m.box.e) blob("e", m.box.e[0], m.box.e[1], look.emblem, look.emblem, false);
  } else if (u) blob("", u[0] + look.dx, u[1] + look.dy * look.aspect, look.w, look.h, true);
  return out;
}

export function sayWrong({ wrong = [], roads = [] }, { max = 12, dir = null } = {}) {
  const part = (m) => (m.kind === "moved" ? `${m.name} (drawn about ${m.miles} miles${dir ? ` ${dir(m.w, m.to)}` : ""} of where it is)` : m.name);
  const shown = wrong.filter((m) => m.grade !== "none");
  const list = shown.slice(0, max).map(part);
  const out = [];
  if (shown.length) out.push(`not as drawn: ${list.join(", ")}${shown.length > max ? ` and ${shown.length - max} more` : ""}`);
  const blank = wrong.length - shown.length;
  if (blank) out.push(`${blank} small place${blank === 1 ? "" : "s"} not on any map the party has`);
  if (roads.length) out.push(`a road drawn where there may be none: ${roads.slice(0, 6).map((r) => `${r.from} to ${r.to}`).join("; ")}${roads.length > 6 ? ` and ${roads.length - 6} more` : ""}`);
  return out.join("; ");
}
