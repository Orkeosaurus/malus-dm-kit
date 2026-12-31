// Malus Narrator: areas, the pure parts (issue #178 Build 1, brief project-files/briefs/area-of-effect.md): how big an
// area is, who stands in it, which way a random vortex goes, when a lasting one ends, the words the DM and the table get.
// area.js does the Foundry side; area-rules.js holds what the spells' own items do not say. A bomb and a weapon's Blast
// (blast-engine.js, fight-blast.js) find who they reach with caught() here too, so the same token is judged the same way.
//
// The books (page is the source): "AoE (n yards)" on a spell is a DIAMETER (Core p. 238); a prayer's yards are counted
// from the one praying, or from the point its text names (Core pp. 221-228); a random vortex starts beside its caster,
// goes 2d10 yards, and after that 2d10 yards a Round by its table (Winds of Magic).
// Points are px on the scene; yards by its scale. Campaign-neutral: no scene, actor or PC named here.
// Tested in tools/test/area-engine.test.mjs.

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const lc = (s) => String(s ?? "").trim().toLowerCase();
const r1 = (n) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- how big
// the number in the system's own words for a target or a range: "AoE (8 Yards)", "45 yards", 8 -> yards; null: no number
export function yardsIn(text) {
  if (typeof text === "number") return Number.isFinite(text) ? text : null;
  const m = String(text ?? "").match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return /\bmiles?\b/i.test(String(text)) ? Number(m[1]) * 1760 : Number(m[1]);
}
// a spell's area is a diameter, a prayer's a radius -> the radius in yards
export const radiusOf = ({ kind = "spell", yards = 0 } = {}) => (lc(kind) === "prayer" ? num(yards) : num(yards) / 2);
export const isArea = (target, aoe = false) => !!aoe || /\baoe\b/i.test(String(target ?? ""));
export const isInstant = (duration) => /^(?:instant|immediate)/i.test(String(duration ?? "").trim());

// ---------------------------------------------------------------- the shapes
// {kind: "circle", at: {x, y}, z, r} | {kind: "line", from, to, z, z2, half} (all yards but the points): a line's half is
// half its width; a wall is a line; what a moving area passes over is a line as wide as the area.
export const circle = (at, r, z = 0) => ({ kind: "circle", at: { x: num(at?.x), y: num(at?.y) }, r: num(r), z: num(z) });
export const strip = (from, to, half, z = 0, z2 = z) => ({ kind: "line", from: { x: num(from?.x), y: num(from?.y) }, to: { x: num(to?.x), y: num(to?.y) }, half: num(half), z: num(z), z2: num(z2) });
// a straight line from the caster through a point, out to the end of the spell's range
export function lineThrough(from, through, yards, pxPerYard, half = 1) {
  const dx = through.x - from.x, dy = through.y - from.y, len = Math.hypot(dx, dy);
  if (!(len > 0)) return strip(from, from, half);
  const k = (num(yards) * num(pxPerYard, 50)) / len;
  return strip(from, { x: from.x + dx * k, y: from.y + dy * k }, half);
}
// a wall's two ends: its middle, its length, its turn in degrees (0: across the line from the caster to its middle)
export function wallAcross(caster, at, length, pxPerYard, turn = 0, deep = 1) {
  const base = caster && (caster.x !== at.x || caster.y !== at.y) ? Math.atan2(at.y - caster.y, at.x - caster.x) : Math.PI / 2;
  const a = base + Math.PI / 2 + (num(turn) * Math.PI) / 180, h = (num(length) * num(pxPerYard, 50)) / 2;
  return strip({ x: at.x - Math.cos(a) * h, y: at.y - Math.sin(a) * h }, { x: at.x + Math.cos(a) * h, y: at.y + Math.sin(a) * h }, num(deep, 1) / 2);
}
// a point's place on a segment (0 to 1) and how far off it is, in px
function onSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return { t, d: Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)) };
}
// the middles of the squares a token stands on (one smaller than a square: its own middle)
export function middlesOf(t) {
  const s = num(t.size, 100), w = Math.max(1, Math.round(num(t.w, 1))), h = Math.max(1, Math.round(num(t.h, 1)));
  if (num(t.w, 1) < 1 || num(t.h, 1) < 1) return [centreOf(t)];
  const out = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out.push({ x: num(t.x) + (i + 0.5) * s, y: num(t.y) + (j + 0.5) * s });
  return out;
}
export const centreOf = (t) => { const s = num(t.size, 100); return { x: num(t.x) + (num(t.w, 1) * s) / 2, y: num(t.y) + (num(t.h, 1) * s) / 2 }; };
// Who a shape takes in: a token is in when the middle of any square it stands on is. tokens: [{id, name, x, y, w, h (in
// squares), size (px a square), elevation (yards), hidden}]; blocked(from, to) -> true when a wall stops movement between
// them. -> {hit: [{id, name, yards, hidden?}], sheltered (behind a wall): the same}, nearest first: from a circle's
// middle, along a line from its start.
export function inside({ shape, tokens = [], pxPerYard = 50, blocked = () => false } = {}) {
  const per = num(pxPerYard, 50) || 50, hit = [], sheltered = [];
  const ring = shape?.kind === "circle", reach = ring ? num(shape.r) : num(shape?.half);
  if (!shape || !(reach > 0)) return { hit, sheltered };
  const L = ring ? 0 : Math.hypot(shape.to.x - shape.from.x, shape.to.y - shape.from.y) / per;
  for (const t of tokens ?? []) {
    let best = null;
    for (const c of middlesOf(t)) {
      const s = ring ? null : onSegment(c, shape.from, shape.to);
      const z = ring ? num(shape.z) : num(shape.z) + (num(shape.z2) - num(shape.z)) * s.t;
      const off = Math.hypot((ring ? Math.hypot(c.x - shape.at.x, c.y - shape.at.y) : s.d) / per, num(t.elevation) - z);
      if (!best || off < best.off || (off === best.off && s && s.t * L < best.along)) best = { off, along: ring ? off : s.t * L };
    }
    if (!best || best.off > reach + 1e-6) continue;
    const one = { id: t.id, name: t.name, yards: r1(best.along), ...(t.hidden ? { hidden: true } : {}) };
    let wall = false;
    try { wall = !!blocked(ring ? shape.at : shape.from, centreOf(t)); } catch { wall = false; }
    (wall ? sheltered : hit).push(one);
  }
  const order = (a, b) => a.yards - b.yards || String(a.name).localeCompare(String(b.name));
  return { hit: hit.sort(order), sheltered: sheltered.sort(order) };
}
// The same for a weapon's Blast: point: the struck point (px); rating: its yards; elevation: the point's
export const caught = ({ point, rating, tokens = [], pxPerYard = 50, elevation = 0, blocked = () => false } = {}) =>
  inside({ shape: point ? circle(point, rating, elevation) : null, tokens, pxPerYard, blocked });

// does a straight walk from a to b (px) go over the shape?
export function crosses(a, b, shape, pxPerYard = 50) {
  if (!shape || (a.x === b.x && a.y === b.y)) return false;
  const per = num(pxPerYard, 50) || 50;
  if (shape.kind === "circle") return onSegment(shape.at, a, b).d <= shape.r * per + 1e-6;
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const { from: c, to: d } = shape;
  if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) return true;
  const near = Math.min(onSegment(a, c, d).d, onSegment(b, c, d).d, onSegment(c, a, b).d, onSegment(d, a, b).d);
  return near <= shape.half * per + 1e-6;
}
// the middle of several points, and whether a circle there takes them all in
export function middleOf(points) {
  if (!points?.length) return null;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}
// one spot for several named targets: the middle of them when all fit in the area, else the first (brief, "An NPC's cast")
export function spotFor(points, r, pxPerYard) {
  const m = middleOf(points);
  if (!m || points.length === 1) return m;
  return points.every((p) => Math.hypot(p.x - m.x, p.y - m.y) <= num(r) * num(pxPerYard, 50) + 1e-6) ? m : { x: points[0].x, y: points[0].y };
}
export const SLACK = 0.5;     // yards: a spot counts as in range up to half a yard past it (a token's middle is not its edge)
export const yardsApart = (a, b, pxPerYard) => Math.hypot(b.x - a.x, b.y - a.y) / (num(pxPerYard, 50) || 50);
// a point moved some yards from another, towards a third (away: from it)
export function shifted(from, dir, yards, pxPerYard) {
  const l = Math.hypot(dir.x, dir.y) || 1;
  return { x: Math.round(from.x + (dir.x / l) * num(yards) * num(pxPerYard, 50)), y: Math.round(from.y + (dir.y / l) * num(yards) * num(pxPerYard, 50)) };
}
// as far from a towards b as `yards` allow (b itself when it is nearer)
export function towards(a, b, yards, pxPerYard) {
  return yardsApart(a, b, pxPerYard) <= num(yards) ? { x: b.x, y: b.y } : shifted(a, { x: b.x - a.x, y: b.y - a.y }, yards, pxPerYard);
}

// ---------------------------------------------------------------- a random vortex (Winds of Magic)
const D = Math.SQRT1_2;
export const COMPASS = { 1: { x: 0, y: -1, words: "north" }, 2: { x: D, y: -D, words: "north-east" }, 3: { x: 1, y: 0, words: "east" }, 4: { x: D, y: D, words: "south-east" },
  5: { x: 0, y: 1, words: "south" }, 6: { x: -D, y: D, words: "south-west" }, 7: { x: -1, y: 0, words: "west" }, 8: { x: -D, y: -D, words: "north-west" } };
// its table, 1d10 each Round: 1 it is gone, 5 it stays, the rest a way on the map (north is up)
export const VORTEX = { 1: { ends: true, words: "it blows itself out" }, 2: COMPASS[1], 3: COMPASS[2], 4: COMPASS[3], 5: { stays: true, words: "it stays where it is" }, 6: COMPASS[4], 7: COMPASS[5], 8: COMPASS[6], 9: COMPASS[7], 10: COMPASS[8] };
export function vortexStep({ d10, yards, at, pxPerYard }) {
  const v = VORTEX[Math.min(10, Math.max(1, Math.round(num(d10, 1))))];
  if (v.ends || v.stays) return { ...v, d10, yards: 0, at };
  return { d10, yards, words: `${yards} yards ${v.words}`, at: shifted(at, v, yards, pxPerYard) };
}
export const onMap = (p, rect) => !rect || !(num(rect.width) > 0) || (p.x >= num(rect.x) && p.y >= num(rect.y) && p.x <= num(rect.x) + num(rect.width) && p.y <= num(rect.y) + num(rect.height));

// ---------------------------------------------------------------- how long it lasts
const SECONDS = { round: 10, minute: 60, hour: 3600, day: 86400, month: 30 * 86400, year: 365 * 86400 };   // a Round is about 10 seconds (Core p. 156)
// "4 Rounds", "35 minutes" and the number an overcast bought -> {n, unit}; null: no time in it ("Special", "Until sunrise")
export function timeOf(duration, bought = null) {
  const m = String(duration ?? "").match(/(\d+)?\s*(round|minute|hour|day|month|year)s?\b/i);
  if (!m) return null;
  const n = Number.isFinite(Number(bought)) && Number(bought) > 0 ? Number(bought) : Number(m[1] ?? 0);
  return n > 0 ? { n, unit: m[2].toLowerCase() } : null;
}
export const timeWords = (t) => (t ? `${t.n} ${t.unit}${t.n === 1 ? "" : "s"}` : "until it is ended");
// when it ends: in Rounds on a tracker, {combat, last}: the last Round whose end it still sees; else by the clock, {time}
export function endsFor(t, { combat = null, worldTime = 0 } = {}) {
  if (!t) return null;
  if (t.unit === "round" && combat?.id) return { combat: combat.id, last: Math.max(1, num(combat.round, 1)) + t.n - 1 };
  return { time: num(worldTime) + t.n * SECONDS[t.unit], ...(t.unit === "round" ? { rounds: true } : {}) };
}
// The end kept right as fights start and stop on its map. combat: the one running there now, or null; done: the Round
// whose end has just been settled. -> {ends, over}
export function endsNow(ends, { combat = null, worldTime = 0, done = null } = {}) {
  if (!ends) return { ends, over: false };
  if (ends.combat) {
    if (combat?.id === ends.combat) return { ends, over: (done ?? num(combat.round, 1) - 1) >= ends.last };
    // the fight is over (or another took its place): the Rounds it had left go on by the clock, or on the new tracker
    const left = Math.max(0, ends.last - num(ends.seen, 1) + 1);
    return left ? { ends: endsFor({ n: left, unit: "round" }, { combat, worldTime }), over: false } : { ends, over: true };
  }
  if (num(worldTime) >= num(ends.time)) return { ends, over: true };
  if (ends.rounds && combat?.id) return { ends: endsFor({ n: Math.ceil((ends.time - num(worldTime)) / SECONDS.round), unit: "round" }, { combat }), over: false };
  return { ends, over: false };
}
export function leftWords(ends, { combat = null, worldTime = 0 } = {}) {
  if (!ends) return "until ended";
  if (ends.combat) { const n = Math.max(0, ends.last - (combat?.id === ends.combat ? num(combat.round, 1) : num(ends.seen, 1)) + 1); return `${n} Round${n === 1 ? "" : "s"} left`; }
  const s = Math.max(0, ends.time - num(worldTime));
  const left = (n, w) => `${n} ${w}${n === 1 ? "" : "s"} left`;
  return ends.rounds ? left(Math.ceil(s / 10), "Round") : s >= 86400 ? left(Math.ceil(s / 86400), "day") : s >= 3600 ? left(Math.ceil(s / 3600), "hour") : left(Math.max(1, Math.ceil(s / 60)), "minute");
}

// ---------------------------------------------------------------- who counts
// facts: {same (the caster), side (the caster's), disposition, undead, daemonic, construct, mutated, tainted (more
// Corruption than they can hold), darkSight, talents: ["Arcane Magic (Beasts)"]} ->
// true when a rule's word takes them in. "allies" and "enemies" go by the tokens' sides, as a touch does; "sided": either.
export function counts(who, f) {
  if (!who || who === "all") return true;
  const neutral = !f.same && !num(f.disposition);
  return [who].flat().every((w) => ({
    allies: f.side && !neutral, enemies: !f.side && !neutral, others: !f.same, sided: !neutral, living: !f.undead && !f.construct,
    undead: !!f.undead, daemonic: !!f.daemonic, unholy: !!f.undead || !!f.daemonic, profane: !!f.undead || !!f.daemonic || !!f.mutated || !!f.tainted, sees: !f.darkSight,
  }[w] ?? (w.startsWith("not:") ? !(f.talents ?? []).some((t) => lc(t).startsWith(`arcane magic (${lc(w.slice(4))}`)) : true)));
}

// What of a rule a player may see at work: whose side somebody is on. That one is Undead, tainted or a wizard of some Lore
// is not told by leaving them out of a list, so to a player the rest of the rule is silent.
export const openWho = (who) => [who ?? []].flat().filter((w) => ["allies", "enemies", "others", "sided"].includes(w));

// ---------------------------------------------------------------- the words
export const TAG = "[Areas, from the DM Helper. Rolled and applied by code: do not roll or apply any of it again.]";
export function listNames(names) {
  const n = (names ?? []).filter(Boolean);
  return n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`;
}
// what the finder made of a cast, for the DM: {where, names (who it lands on), friends, friendWord, hidden, sheltered, spared}
export function foundText(f) {
  const out = [];
  if (f.where) out.push(`The area: ${f.where}.`);
  if (!f.names?.length && !f.hidden?.length) out.push(f.sheltered?.length ? "Nobody else stands in it." : "Nobody stands in it.");
  if (f.friends?.length) out.push(`${f.friendWord ?? "The caster's own side"} caught in it too: ${listNames(f.friends)}.`);
  if (f.spared?.length) out.push(`In it and untouched by its rules: ${listNames(f.spared)}.`);
  if (f.sheltered?.length) out.push(`Behind a wall from its middle, left to you: ${listNames(f.sheltered)}.`);
  if (f.hidden?.length) out.push(`Hidden in it, no player was told, left to you: ${listNames(f.hidden)}.`);
  return out.join(" ");
}
export const shapeWords = (s, pxPerYard = 50) => (s.kind === "circle" ? `${r1(s.r * 2)} yards across`
  : `${r1(Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y) / (num(pxPerYard, 50) || 50))} yards long`);
// the player's gold button and the words beside the circle under the mouse
export const spotLabel = ({ spell, wall = false, way = false } = {}) => `${spell}: ${way ? "click the way it goes" : wall ? "click where the wall stands" : "click where it lands"}`;
export const caughtLabel = ({ spell, names = [] } = {}) => (names.length ? `${spell}: apply it (inside: ${listNames(names)})` : `${spell}: apply it (you see nobody inside)`);
export const underMouse = ({ names = [], yards = null, range = null } = {}) =>
  (range != null && yards != null && yards > range + 0.05 ? `Out of range: ${r1(yards)} of ${r1(range)} yards` : names.length ? names.join("\n") : "Nobody you can see");
