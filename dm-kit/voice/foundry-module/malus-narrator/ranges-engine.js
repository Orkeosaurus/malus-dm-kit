// Malus Narrator: weapon ranges on the map, the engine (issue #81, brief project-files/briefs/weapon-ranges.md).
// Dustin, 2026-11-27: "how do players know how far their weapon can fire", then "could ranges be shown"; his nine
// answers are the brief's "Decisions".
//
// Pure: no Foundry call in this file. ranges.js is its hands in Foundry (the band wrap on the weapon's data model,
// the Range Finder adapter, the warning past Extreme). Tested with node: tools/test/ranges.test.mjs.
//
// The numbers are always the WFRP4e system's own (10.1.2, WeaponModel#computeRangeBands): every owned ranged weapon
// has system.range.bands = {pb, short, normal, long, extreme}, each {range: [from, to], modifier, label}, in whole
// yards, ammunition and a thrown weapon's Strength Bonus already in. Nothing here works a band out again from the
// Range; it only reads the system's bands, so the rings, the tags and the roll are one set of numbers.

export const VERSION = 1;
export const KEYS = ["pb", "short", "normal", "long", "extreme"];
export const NAMES = { pb: "Point Blank", short: "Short", normal: "", long: "Long", extreme: "Extreme" };
export const UNITS = "yd";
export const NOT_YARDS = "Ranges show on maps measured in yards";

// The system's bands as the five in order, or null when the weapon has none (a melee weapon, a spell, a trapping).
export function bandList(bands) {
  if (!bands || typeof bands !== "object") return null;
  const out = [];
  for (const key of KEYS) {
    const b = bands[key];
    const r = b?.range;
    if (!Array.isArray(r) || !Number.isFinite(Number(r[0])) || !Number.isFinite(Number(r[1]))) return null;
    out.push({ key, from: Number(r[0]), to: Number(r[1]), modifier: Number(b.modifier) || 0, label: b.label ?? key });
  }
  return out;
}

// The gap fix (decision 6). The system's bands are whole yards with a one-yard hole between each pair (pb [0, 3],
// short [4, 12], ...) and its test is from <= distance <= to, so on a gridless map a shot at 3.5 yd matched no band
// and got no modifier. Each band now starts where the one before ends; pb stays at 0. The dialog takes the first
// band that matches, so a distance right on an edge keeps the nearer band ("up to"), and a fraction above an edge
// falls in the next band out. Changes the bands in place and gives them back; running it twice changes nothing.
export function closeGaps(bands) {
  if (!bandList(bands)) return bands;
  for (let i = 1; i < KEYS.length; i++) bands[KEYS[i]].range[0] = bands[KEYS[i - 1]].range[1];
  return bands;
}

// The band the system's dialog picks for a distance: WeaponDialog#_computeRangeModifiers's own loop, the first band
// with from <= distance <= to, in the system's order. null when none matches (past Extreme, or a gap left open).
export function bandAt(bands, distance) {
  const list = bandList(bands);
  if (!list || !Number.isFinite(distance)) return null;
  return list.find((b) => distance >= b.from && distance <= b.to)?.key ?? null;
}

// What the dialog adds for a shot at that distance, as _computeRangeModifiers does it: the band's modifier; for an
// Engaged shooter only a penalty, never a bonus. Sniper and any other talent or effect with a script of its own is
// not in here: the dialog shows what those add.
//   { band, modifier, outOfReach, reach }   outOfReach: farther than Extreme's far edge (the shot cannot reach)
export function shotAt(bands, distance, { engaged = false } = {}) {
  const list = bandList(bands);
  if (!list) return null;
  const band = bandAt(bands, distance);
  const raw = band ? list.find((b) => b.key === band).modifier : 0;
  const modifier = engaged ? Math.min(0, raw) : raw;
  const reach = list[list.length - 1].to;
  return { band, modifier: modifier || 0, outOfReach: Number.isFinite(distance) && distance > reach, reach };
}

// "+40", "–10", "0" (Range Finder's own en dash for a minus).
export const fmtMod = (n) => (!n ? "0" : `${n < 0 ? "–" : "+"}${Math.abs(n)}`);
// 24 -> "24", 24.5 -> "24.5", 24.04 -> "24".
export const fmtYards = (d) => { const r = Math.round(Number(d) * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };
// A scene measured in yards ("yd", "yds", "yards"); the travel maps are in miles and the GM screen has none.
export const isYards = (units) => /^(yd|yds|yard|yards)\.?$/i.test(String(units ?? "").trim());

const noneSpec = (note, itemName) => ({ kind: "none", bands: [], overlays: [], note: note ?? null, itemName: String(itemName ?? "") });

// Range Finder's spec for a weapon (its scripts/core/spec.mjs shape): five bands from the system's own numbers.
// A band's max is the system band's far edge, its min the far edge of the band before (0 for the first), its penalty
// what the dialog adds there. A band the system leaves empty (Range 1's Short: [2, 1]) is never chosen by the dialog
// and is left out. Labels in plain words and yards: "Point Blank · 3 yd · +40", "Short · 12 yd · +20", "24 yd",
// "Long · 48 yd · –10", "Extreme · 72 yd · –30". Anything with no bands gives the "none" spec (no button), a scene
// not in yards the "none" spec with a note (the button says why, and no ring is ever drawn in miles).
export function rangeSpec(bands, { engaged = false, units = UNITS, itemName = "" } = {}) {
  const list = bandList(bands);
  if (!list) return noneSpec(null, itemName);
  if (!isYards(units)) return noneSpec(NOT_YARDS, itemName);
  const out = [];
  let min = 0;
  for (const b of list) {
    if (!(b.to > min)) continue;            // empty: the dialog never picks it (and Range Finder needs max > min)
    const penalty = engaged ? Math.min(0, b.modifier) : b.modifier;
    const label = [NAMES[b.key], `${fmtYards(b.to)} ${UNITS}`, penalty ? fmtMod(penalty) : ""].filter(Boolean).join(" · ");
    out.push({ min, max: b.to, penalty: penalty || 0, tone: b.key === "long" || b.key === "extreme" ? "increment" : "base", label, band: b.key });
    min = b.to;
  }
  if (!out.length) return noneSpec(null, itemName);
  return { kind: "increments", bands: out, overlays: [], note: null, itemName: String(itemName ?? "") };
}

// The short label in the token's right-click list: "24 yd (72 max)".
export function listLabel(spec) {
  if (!spec || spec.kind === "none" || !spec.bands?.length) return spec?.note ?? "";
  const normal = spec.bands.find((b) => b.band === "normal") ?? spec.bands[0];
  const last = spec.bands[spec.bands.length - 1];
  return `${fmtYards(normal.max)} ${UNITS} (${fmtYards(last.max)} max)`;
}

// The warning past Extreme (decision 7): one plain line, nothing blocked.
export function warningText({ target, weapon, distance, reach }) {
  return `${target || "The target"} is ${fmtYards(distance)} ${UNITS} away. Your ${weapon || "weapon"} reaches ${fmtYards(reach)} ${UNITS} at most: the shot cannot reach.`;
}

// Cell to cell distance on a square grid under Foundry's diagonal rule (CONST.GRID_DIAGONALS, v14): the same rule
// SquareGrid#measurePath uses between the squares two points stand in. WFRP4e's default (and the world's, square
// grid build #83) is 4, ALTERNATING_1: every second diagonal step costs two squares.
export const DIAGONALS = Object.freeze({ EQUIDISTANT: 0, EXACT: 1, APPROXIMATE: 2, RECTILINEAR: 3, ALTERNATING_1: 4, ALTERNATING_2: 5, ILLEGAL: 6 });
export function cellDistance(a, b, unit = 2, rule = DIAGONALS.ALTERNATING_1) {
  const di = Math.abs(a.i - b.i), dj = Math.abs(a.j - b.j);
  const straight = Math.max(di, dj), diagonal = Math.min(di, dj);
  switch (rule) {
    case DIAGONALS.EQUIDISTANT: return unit * straight;
    case DIAGONALS.EXACT: return unit * (straight + (Math.SQRT2 - 1) * diagonal);
    case DIAGONALS.APPROXIMATE: return unit * (straight + 0.5 * diagonal);
    case DIAGONALS.RECTILINEAR:
    case DIAGONALS.ILLEGAL: return unit * (di + dj);
    case DIAGONALS.ALTERNATING_2: return unit * (straight + Math.ceil(diagonal / 2));
    case DIAGONALS.ALTERNATING_1:
    default: return unit * (straight + Math.floor(diagonal / 2));
  }
}
