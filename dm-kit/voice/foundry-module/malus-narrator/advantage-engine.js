// Malus Narrator: Advantage tokens on the map, the parts that need no Foundry (issue #86; brief
// project-files/briefs/advantage-tokens.md). advantage.js draws and guards with these; tools/test/advantage.test.mjs
// proves them. Core p. 164: Advantage "is recorded with tokens". Campaign-neutral.
export const ADV_PATH = "system.status.advantage.value";
export const MARK = "malusAdvantage";          // the update option that says "a rule did this" (advantage.js sets it)
export const ROW_MAX = 5;                      // up to this many: one chip a point; more: one chip with the number
export const CHIP_OF_GRID = 0.3;               // a chip's width in grid squares, whatever the token's size
export const GAP_OF_CHIP = 0.12;               // the space between two chips, in chip widths
export const GROW_MS = 250;                    // a chip that arrives grows in over this long; one that leaves fades
export const NOTICE = "Advantage is handed out by the rules and the DM.";

const whole = (n) => { const v = Math.floor(Number(n)); return Number.isFinite(v) && v > 0 ? v : 0; };

// The chips of a token that holds n Advantage. tokenW: the token's width in pixels; grid: the scene's grid size in
// pixels. -> { chips: [{x, y}] (each chip's CENTRE, from the token's top-left corner), size (a chip's width),
// label: null | "6" (the number beside a lone chip), labelAt: {x, y} (the label's left edge, its middle height) }.
// The row is centred over the token's top edge, half on the token and half above it.
export function chipLayout(n, tokenW, grid) {
  const count = whole(n), g = Number(grid) > 0 ? Number(grid) : 100, w = Number(tokenW) > 0 ? Number(tokenW) : g;
  const size = g * CHIP_OF_GRID;
  if (!count) return { chips: [], size, label: null, labelAt: null };
  const gap = size * GAP_OF_CHIP, mid = w / 2;
  if (count > ROW_MAX) {
    const label = String(count);
    // the chip and its number are centred together: the number takes about 0.6 of a chip a digit
    const textW = size * 0.6 * label.length, total = size + gap + textW, left = mid - total / 2;
    return { chips: [{ x: left + size / 2, y: 0 }], size, label, labelAt: { x: left + size + gap, y: 0 } };
  }
  const total = count * size + (count - 1) * gap, left = mid - total / 2;
  const chips = [];
  for (let i = 0; i < count; i++) chips.push({ x: left + size / 2 + i * (size + gap), y: 0 });
  return { chips, size, label: null, labelAt: null };
}

// How big a chip born `ms` ago is drawn (1 = full). Past GROW_MS, or with no birth time, it is full: a window whose
// timers stood still is right the next time it draws.
export function growAt(ms) {
  const t = Number(ms);
  if (!Number.isFinite(t) || t >= GROW_MS) return 1;
  if (t <= 0) return 0.3;
  return 0.3 + 0.7 * (t / GROW_MS);
}
export const fadeAt = (ms) => { const t = Number(ms); return !Number.isFinite(t) || t >= GROW_MS ? 0 : t <= 0 ? 1 : 1 - t / GROW_MS; };

// Does this update change Advantage? The change comes nested ({system: {status: {advantage: {value}}}}) or flat
// ({"system.status.advantage.value": n}, {"system.status.advantage": {value}}), as Foundry and its callers write it.
const FLAT = [
  [ADV_PATH, null], ["system.status.advantage", "value"], ["system.status", "advantage.value"], ["system", "status.advantage.value"],
];
const dig = (o, path) => path.split(".").reduce((x, k) => (x && typeof x === "object" && k in x ? x[k] : undefined), o);
const has = (o, path) => {
  const keys = path.split(".");
  let x = o;
  for (const k of keys) { if (!x || typeof x !== "object" || !(k in x)) return false; x = x[k]; }
  return true;
};
export function touchesAdvantage(change) {
  if (!change || typeof change !== "object") return false;
  if (has(change, ADV_PATH)) return true;
  return FLAT.some(([key, rest]) => key in change && (rest === null || has(change[key], rest)));
}
// the number an update would write, or undefined
export function advantageIn(change) {
  if (!change || typeof change !== "object") return undefined;
  if (has(change, ADV_PATH)) return dig(change, ADV_PATH);
  for (const [key, rest] of FLAT) if (key in change && (rest === null || has(change[key], rest))) return rest === null ? change[key] : dig(change[key], rest);
  return undefined;
}

// take a path out of an object, and every parent it leaves empty
function cut(o, keys) {
  if (!o || typeof o !== "object") return;
  const [k, ...rest] = keys;
  if (!(k in o)) return;
  if (!rest.length) { delete o[k]; return; }
  cut(o[k], rest);
  if (o[k] && typeof o[k] === "object" && !Object.keys(o[k]).length) delete o[k];
}

// A hand's edit in a player's window (decision 3). change: the update as preUpdateActor has it (changed in place);
// options: its options; user: {isGM}. -> { stopped: was Advantage taken out, empty: nothing else is left to write }.
// A Gamemaster's edit stands, a marked change (a rule's, through setAdvantage) passes, and an update that does not
// touch Advantage is not looked at. Every other key of the same update is kept.
export function handEdit(change, options, user) {
  if (!touchesAdvantage(change)) return { stopped: false, empty: false };
  if (user?.isGM || options?.[MARK]) return { stopped: false, empty: false };
  cut(change, ADV_PATH.split("."));
  for (const [key, rest] of FLAT) {
    if (!(key in change)) continue;
    if (rest === null) delete change[key];
    else { cut(change[key], rest.split(".")); if (change[key] && typeof change[key] === "object" && !Object.keys(change[key]).length) delete change[key]; }
  }
  if (options && typeof options === "object") delete options.deltaAdv;   // the system's floating "+N" for a change not made
  const left = Object.keys(change).filter((k) => k !== "_id" && k !== "_stats");
  return { stopped: true, empty: !left.length };
}

// The DM's line "> Do: advantage <token>, +1 | -1 | N" (do.js): the number after it. before: what the actor holds;
// args: {by} or {value}; max: the system's cap (10), when it is known. Never below 0.
export function advantageAfter(before, args, max) {
  const b = whole(before);
  const want = args?.by !== undefined ? b + Number(args.by) : Number(args?.value);
  if (!Number.isFinite(want)) return null;
  const top = Number(max) > 0 ? Number(max) : Infinity;
  return Math.max(0, Math.min(top, Math.floor(want)));
}

// The count on the turn-order banner: a number above 0 for a fighter this window may see, else null.
export const bannerCount = (n, seen = true) => (seen && whole(n) > 0 ? whole(n) : null);
