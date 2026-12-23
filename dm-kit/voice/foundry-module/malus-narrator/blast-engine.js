// Thrown weapons that miss and weapons with Blast, the pure parts (2026-12-20, issues #120 and #121, found by the #79
// fight test; thread "Fix scatter and Blast fight rules"). fight.js does the Foundry side: the dice, the harm, the line.
//
// Scatter, Core p. 163: "On a failed Ranged (Throwing) Test, roll 1d10 and consult the following diagram to see where
// your weapon lands. 'T' marks the target.   1 2 3 / 4 T 5 / 6 7 8   A roll of 1-8 provides a direction: roll 2d10 to
// determine the distance the weapon scatters in yards - it scatters no more than half the distance between you and the
// target. A roll of 9 and the weapon lands at your feet. A 10, and it lands at your target's feet."
// Dustin's answers (#79, 12-19, "recc"): 2. a missed Bomb or Incendiary scatters too (WFRP4e 10.1.2 scatters only
// weapon group "throwing"; theirs is "explosives"); 3. the diagram's top row (1-3) is past the target, away from the
// thrower; 4. a scattered Blast does the weapon's Damage with no SL.
//
// Blast (Rating), Core p. 297: "All Characters within (Rating) yards of the struck target point take SL+Weapon Damage,
// and suffer any Conditions the weapon inflicts." Incendiary, p. 295: "An Incendiary gives every affected target 1+SL
// Ablaze Conditions." Measured here from the struck point to the centre of each square a token stands on (a circle, as
// a Blast template is), in yards at the scene's scale. Whoever is behind a wall that stops movement is left to the DM,
// not hit by code: no rule in the book says whether a wall stops a Blast. The landing point is where the dice put it,
// not snapped to a square, so the half-distance cap holds. Campaign-neutral: no campaign, PC or player name in this
// file. Tested in tools/test/blast.test.mjs.

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const lc = (s) => String(s ?? "").trim().toLowerCase();

// ---------------------------------------------------------------- the weapon
// Thrown weapons (the book's Ranged (Throwing)) and, by Dustin's answer 2, Bombs and Incendiaries (Ranged (Explosives))
export const THROWN_GROUPS = ["throwing", "explosives"];
export const isThrown = (item) => !!item && item.type === "weapon" && THROWN_GROUPS.includes(lc(item.system?.weaponGroup?.value));

// The Blast rating as the system counts it (its properties: an untrained user's weapon has no Qualities, Core p. 294;
// ammunition's "Blast +1" is added); the item's own list only when the system gives no properties. 0: no Blast.
export function blastRating(item) {
  const q = item?.system?.properties?.qualities;
  if (q && typeof q === "object") return Math.max(0, num(q.blast?.value));
  const raw = item?.system?.qualities?.value;
  const b = Array.isArray(raw) ? raw.find((x) => lc(x?.name ?? x?.key ?? x) === "blast") : null;
  return Math.max(0, num(b?.value));
}

// The Blast the system took off an untrained user's weapon (its properties' unusedQualities): told, never used. 0: none.
export const unusedBlast = (item) => Math.max(0, num(item?.system?.properties?.unusedQualities?.blast?.value));

// An Incendiary (Core p. 295), or a weapon whose own words give Ablaze by its SL
export function isIncendiary(item) {
  if (/\bincendiar/i.test(String(item?.name ?? ""))) return true;
  const said = String(item?.system?.special?.value ?? "");
  return /\bablaze\b/i.test(said) && /\bSL\b/.test(said);
}

// Whether the weapon has a Damage number at all (an Incendiary's is "Special": only its Ablaze)
export function hasDamage(item) {
  const f = lc(item?.system?.damage?.value);
  return !!f && f !== "0" && f !== "+0" && !/special|^-$|^–$/.test(f);
}

// An Incendiary with no Damage number of its own (the Core item's is 0; the book's "Special"): its hit harms the one
// struck by its 1+SL Ablaze alone, never by the SL the system adds to its 0 (Dustin's answer, #121)
export const ablazeOnly = (item) => isIncendiary(item) && !hasDamage(item);

// The Ablaze an Incendiary gives each one it reaches: 1+SL on a hit, 1 after a scatter (no SL, Dustin's answer 4)
export const ablazeOf = ({ sl = 0, scattered = false } = {}) => (scattered ? 1 : 1 + Math.max(0, Math.trunc(num(sl))));

// What an Incendiary's hit is said to do wherever another hit's damage number stands (a held hit, a failure): the
// attack test -> {ablaze, weapon}, {} for a weapon with Damage of its own (noSL: a hit at +0 SL, made only by the bonus
// for shooting into a group, Core p. 162); and those facts in words, "" without them (h may hold crit and loc too)
export const fireFacts = (test, { noSL = false } = {}) => (ablazeOnly(test?.item) ? { ablaze: ablazeOf({ sl: noSL ? 0 : test.result?.SL }), weapon: test.item.name } : {});
export const fireWords = (h) => (num(h?.ablaze) > 0
  ? `${h.ablaze} Ablaze from the ${h.weapon || "Incendiary"}, which does no damage of its own${h.crit ? `, and a Critical to the ${lc(h.loc) || "body"}` : ""}` : "");

// ---------------------------------------------------------------- the scatter
// The diagram, from the thrower's side: fwd along the line from thrower to target (+1 past it), side to the thrower's
// right (+1) or left (-1)
export const SCATTER = {
  1: { fwd: 1, side: -1, words: "past the target and to the thrower's left" },
  2: { fwd: 1, side: 0, words: "straight past the target, away from the thrower" },
  3: { fwd: 1, side: 1, words: "past the target and to the thrower's right" },
  4: { fwd: 0, side: -1, words: "to the target's side, on the thrower's left" },
  5: { fwd: 0, side: 1, words: "to the target's side, on the thrower's right" },
  6: { fwd: -1, side: -1, words: "short of the target, back towards the thrower and to their left" },
  7: { fwd: -1, side: 0, words: "short of the target, straight back towards the thrower" },
  8: { fwd: -1, side: 1, words: "short of the target, back towards the thrower and to their right" },
};

// Where a missed throw lands. d10: the direction die; rolled: the 2d10 yards; from: the thrower's centre (px, or null
// when the thrower has no token: map-up, no cap), to: the target's centre (px); pxPerYard: the scene's scale.
// -> {d10, rolled, yards (after the cap), apart (yards thrower to target), half, capped, feet: "thrower" | "target" |
//    null, words, at: {x, y}}
export function scatterLanding({ d10, rolled = 0, from = null, to, pxPerYard = 50 } = {}) {
  const k = Math.round(num(d10, 10));
  const per = num(pxPerYard, 50) || 50;
  const apart = from && to ? Math.hypot(to.x - from.x, to.y - from.y) / per : null;
  const half = apart == null ? null : apart / 2;
  const base = { d10: k, rolled: null, yards: 0, apart, half, capped: false };
  if (k === 9 && from) return { ...base, feet: "thrower", words: "at the thrower's feet", at: { x: Math.round(from.x), y: Math.round(from.y) } };
  const dir = SCATTER[k];
  if (!dir) return { ...base, d10: k === 9 ? 9 : 10, feet: "target", words: k === 9 ? "at the thrower's feet, and the thrower has no token: at the target's" : "at the target's feet", at: { x: Math.round(to.x), y: Math.round(to.y) } };
  const r = Math.max(0, num(rolled));
  const yards = half == null ? r : Math.min(r, half);
  let ux = 0, uy = -1;   // map-up when there is no thrower to face from, or both stand on one spot
  const len = from ? Math.hypot(to.x - from.x, to.y - from.y) : 0;
  if (len > 0) { ux = (to.x - from.x) / len; uy = (to.y - from.y) / len; }
  const rx = -uy, ry = ux;   // the thrower's right on a map whose y grows downwards
  let dx = dir.fwd * ux + dir.side * rx, dy = dir.fwd * uy + dir.side * ry;
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl; dy /= dl;
  return { ...base, rolled: r, yards: Math.round(yards * 10) / 10, capped: half != null && r > half, feet: null, words: dir.words,
    at: { x: Math.round(to.x + dx * yards * per), y: Math.round(to.y + dy * yards * per) } };
}

// A point moved back towards where it came from by px (a scatter stopped by a wall lands on the near side of it)
export function backOff(from, to, px) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  if (!(d > 0)) return { x: Math.round(to.x), y: Math.round(to.y) };
  const k = Math.max(0, d - num(px)) / d;
  return { x: Math.round(from.x + (to.x - from.x) * k), y: Math.round(from.y + (to.y - from.y) * k) };
}
// A point kept inside a rectangle {x, y, width, height}, inset by pad px (a scatter stays on the map)
export function keepInside(pt, rect, pad = 0) {
  if (!rect || !(num(rect.width) > 0) || !(num(rect.height) > 0)) return pt;
  const x0 = num(rect.x) + pad, y0 = num(rect.y) + pad, x1 = num(rect.x) + num(rect.width) - pad, y1 = num(rect.y) + num(rect.height) - pad;
  return { x: Math.min(Math.max(pt.x, x0), Math.max(x0, x1)), y: Math.min(Math.max(pt.y, y0), Math.max(y0, y1)) };
}

// ---------------------------------------------------------------- the Blast
// Who a Blast reaches. point: the struck point (px); rating: its yards; tokens: [{id, name, x, y, w, h (in squares),
// size (px a square), elevation (yards), hidden}]; pxPerYard; elevation: the point's; blocked(point, centre) -> true
// when a wall stops movement between them. -> {hit: [{id, name, yards, hidden?}], sheltered (behind a wall): the same},
// nearest first
export function caught({ point, rating, tokens = [], pxPerYard = 50, elevation = 0, blocked = () => false } = {}) {
  const per = num(pxPerYard, 50) || 50, R = num(rating);
  const hit = [], sheltered = [];
  if (!point || !(R > 0)) return { hit, sheltered };
  for (const t of tokens ?? []) {
    const s = num(t.size, 100), w = Math.max(1, Math.round(num(t.w, 1))), h = Math.max(1, Math.round(num(t.h, 1)));
    const dz = num(t.elevation) - num(elevation);
    let best = null;
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
      // a token smaller than a square stands on its own centre
      const c = num(t.w, 1) < 1 || num(t.h, 1) < 1 ? { x: num(t.x) + (num(t.w, 1) * s) / 2, y: num(t.y) + (num(t.h, 1) * s) / 2 }
        : { x: num(t.x) + (i + 0.5) * s, y: num(t.y) + (j + 0.5) * s };
      const yd = Math.hypot(Math.hypot(c.x - point.x, c.y - point.y) / per, dz);
      if (!best || yd < best.yd) best = { yd, c };
    }
    if (!best || best.yd > R + 1e-6) continue;
    const one = { id: t.id, name: t.name, yards: Math.round(best.yd * 10) / 10, ...(t.hidden ? { hidden: true } : {}) };
    let wall = false;
    try { wall = !!blocked(point, { x: num(t.x) + (num(t.w, 1) * s) / 2, y: num(t.y) + (num(t.h, 1) * s) / 2 }); } catch { wall = false; }
    (wall ? sheltered : hit).push(one);
  }
  const order = (a, b) => a.yards - b.yards || String(a.name).localeCompare(String(b.name));
  return { hit: hit.sort(order), sheltered: sheltered.sort(order) };
}
