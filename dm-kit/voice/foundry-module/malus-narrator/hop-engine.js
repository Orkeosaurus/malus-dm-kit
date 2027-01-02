// Malus Narrator: spells that move somebody in one jump ("hops"), the pure parts (issue #214 Build 2, brief
// project-files/briefs/flying-and-hops.md "Hops"). The table of every such spell (a new one is a new row, not new code), how
// far each goes, what bars a spot, who goes by whose word, and the words. No Foundry in here: tools/test/hop-engine.test.mjs.
// The hands are hop.js. Campaign-neutral: no scene, actor or player name.
export const BUILD = "hops 2027-01-02 #214 B2 r1";   // change it with every push: the PC test reloads a login that runs another
export const FLAG = "hops";            // on a scene (our module's flag): the hops that still wait for somebody or for the Round's end
export const UNDER = "hopUnder";       // on a token (our module's flag): under the earth until the next Round starts
export const ASKER = "hop-dodge";      // the test engine's word for a PC's test against being carried off
export const TAG = "[A spell that moves somebody, from the DM Helper. Moved by code: move nobody for it again.]";
export const SLACK = 0.5;              // yards: a spot counts as in range up to half a yard past it
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const r0 = (n) => Math.round(num(n));

// ---------------------------------------------------------------- the table
// who      "self" (the caster), "one" (the caster or one other), "area" (the willing in an area), "many" (up to `count`)
// reach    how far they go: {by: "wp" | "wpb" | yards, more: what each overcast adds, col: the system's overcast column}
// from     where that is measured from: "mover" (where each stands), "area" (its middle), "caster"
// within   how far off the other (or the area) may be: the spell's Range
// across   the area's width; together: how near each other the many must stand
// walls    "past" (through anything), "over" (a clear line, not through), "stone" (earth and water, not stone: a wall bars it,
//          and a map underground has no earth at all)
// late     they arrive at the next Round's start (with no fight on: at once). under: gone from the map meanwhile
// surprise whom it Surprises among the enemies: "leave" (Engaged with them as they go), "arrive" (as they appear)
// avoid    the Test somebody unwilling takes not to be moved; carried: the unwilling are moved with no Test
// advantage +1 Advantage to each that lands beside an enemy
export const ROWS = {
  "teleport": { who: "self", reach: { by: "wpb", more: "wpb", col: "other" }, from: "mover", walls: "past" },
  "shadowstep": { who: "self", reach: { by: "wp", col: "range" }, from: "mover", walls: "past", surprise: ["leave", "arrive"] },
  "earthpool": { who: "self", reach: { by: "wp", more: "wp", col: "other" }, from: "mover", walls: "stone", late: true, under: true, surprise: ["arrive"] },
  "grey wings": { who: "one", within: { by: "wp", col: "range" }, reach: { yards: 100, more: 100, col: "other" }, from: "mover", walls: "past", avoid: { skill: "Dodge", difficulty: "easy" } },
  "bridge of shadows": { who: "area", within: { by: "wp", col: "range" }, across: { by: "wpb" }, reach: { by: "wp" }, from: "area", walls: "over", late: true, willing: true },
  "the hand of gork": { who: "many", count: "1d10", together: { by: "wpb" }, reach: { by: "wp", col: "range" }, from: "caster", walls: "past", carried: true, advantage: true },
};
const ALIAS = { "hand of gork": "the hand of gork" };
// "Teleport (Shadow)" is Teleport; "The Hand of Gork" by either name
export const keyOf = (name) => { const k = lc(name).replace(/[’`]/g, "'").replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, " "); return ALIAS[k] ?? k; };
export const rowOf = (name) => (Object.hasOwn(ROWS, keyOf(name)) ? ROWS[keyOf(name)] : null);

// ---------------------------------------------------------------- how far
// c: {wp, wpb} of the caster; usage: the cast's overcast columns as the system keeps them ({other: {count, current}, ...})
function yardsBy(spec, c, usage) {
  if (!spec) return null;
  const u = spec.col ? usage?.[spec.col] : null, base = spec.yards ?? num(c?.[spec.by]), bought = num(u?.count);
  const own = base + (spec.more ? bought * (typeof spec.more === "number" ? spec.more : num(c?.[spec.more])) : spec.col === "range" ? bought * base : 0);
  return Math.max(0, num(u?.current) > 0 ? num(u.current) : own);
}
export const reachOf = (row, c, usage = {}) => yardsBy(row?.reach, c, usage);
export const withinOf = (row, c, usage = {}) => yardsBy(row?.within, c, usage);
export const acrossOf = (row, c) => (row?.across ? Math.max(1, num(c?.[row.across.by])) : null);
export const togetherOf = (row, c) => (row?.together ? Math.max(1, num(c?.[row.together.by])) : null);

// ---------------------------------------------------------------- may they appear there
// yards: the spell's reach; off: how far the spot is; wall: something solid between; taken: somebody they can see stands
// there; underground: the map is one; onMap: the spot is on it -> {ok} | {ok: false, why}
export function judge({ row, yards = 0, off = 0, wall = false, taken = false, underground = false, onMap = true } = {}) {
  if (!onMap) return { ok: false, why: "off the map" };
  if (row?.walls === "stone" && underground) return { ok: false, why: "underground there is only stone: it sinks into earth and water" };
  if (num(off) > num(yards) + SLACK) return { ok: false, why: `out of range: ${r0(off)} of ${r0(yards)} yards` };
  if (wall && row?.walls === "stone") return { ok: false, why: "a wall between: it goes through earth and water, not stone" };
  if (wall && row?.walls === "over") return { ok: false, why: "something solid in the way: it goes over things, not through them" };
  if (taken) return { ok: false, why: "somebody stands there" };
  return { ok: true };
}
// the other one, or the area, is too far off for the spell -> why | null
export const tooFar = (row, within, off, what = "that") => (within != null && num(off) > num(within) + SLACK ? `${what} is ${r0(off)} yards off, and it reaches ${r0(within)}` : null);
// the spot as far that way as the spell goes (an NPC's line that names a place too far off)
export function clamp(from, to, yards, pxPerYard) {
  const d = Math.hypot(to.x - from.x, to.y - from.y), most = num(yards) * num(pxPerYard, 50);
  if (d <= most + SLACK * num(pxPerYard, 50) || !(d > 0)) return { x: to.x, y: to.y, short: false };
  return { x: Math.round(from.x + ((to.x - from.x) * most) / d), y: Math.round(from.y + ((to.y - from.y) * most) / d), short: true };
}

// ---------------------------------------------------------------- the DM's line
// what stands after the caster on a "> Cast:" line: "Teleport to the door", "Grey Wings on Lambert to the well", "The Hand
// of Gork on Orc 1, Orc 2 and Orc 3 to the gate", "Bridge of Shadows at the cart to the tower"
// -> {on: [names], at: the area's place | null, to: the place | null}
export function parseWhere(text) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim(), out = { on: [], at: null, to: null };
  const to = [...s.matchAll(/(?:^|[\s,])to\s+/gi)].at(-1);
  const head = to ? s.slice(0, to.index) : s;
  if (to) out.to = s.slice(to.index + to[0].length).replace(/[.,\s]+$/, "") || null;
  const at = head.match(/(?:^|\s)at\s+(.+?)[,\s]*$/i);
  if (at) out.at = at[1].trim();
  const on = (at ? head.slice(0, at.index) : head).match(/(?:^|\s)on\s+(.+?)[,\s]*$/i);
  if (on) out.on = on[1].split(/\s*,\s*|\s+and\s+/i).map((n) => n.trim()).filter(Boolean);
  return out;
}

// ---------------------------------------------------------------- who goes by whose word (Rule Zero)
// mover: {same: it is the caster, pc, side}; caster: {side}; willing: the DM's word on the line for an NPC (true | false | null)
// -> "go" (code moves them now), "ask" (a PC: their player's "Go along"), "dodge" (their Test first), "carried" (a PC: their
//    player's "You are carried off"), "stays" (the spell takes only the willing)
export function consentOf({ row, mover = {}, caster = {}, willing = null } = {}) {
  if (mover.same) return "go";
  const friend = mover.pc ? num(mover.side) === num(caster.side) : willing ?? num(mover.side) === num(caster.side);
  if (friend) return mover.pc ? "ask" : "go";
  if (row?.willing) return "stays";
  if (row?.avoid) return "dodge";
  return mover.pc ? "carried" : "go";
}
// after the Test of somebody unwilling: it avoids the spell when it succeeds
export const afterDodge = ({ pc = false, avoided = false } = {}) => (avoided ? "stays" : pc ? "carried" : "go");
// a "Go along" lapses with the Round after the one it was offered in; what must happen (carried, a late arrival) never does
export const lapsed = (entry, rec, { combatId = null, round = 0 } = {}) => entry.how === "ask" && !entry.ok && !rec.late && (!rec.combatId || (rec.combatId === combatId && num(round) > num(rec.round)));

// ---------------------------------------------------------------- the words
const list = (names) => { const l = [...names]; return l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`; };
export const listNames = list;
const PAST = { past: "through walls and anything else", over: "over things, not through them", stone: "through earth and water, not stone" };
// a player's gold button, and what it says when the mouse is on it
export function buttonLabel({ spell, row, name = null } = {}) {
  if (row.who === "area") return `${spell}: click the area, then where they land`;
  if (row.who === "many") return `${spell}: click where they are set down`;
  return `${spell}: click where ${name ? `${name} appears` : "you appear"}`;
}
export function buttonTitle({ row, yards, within = null, buy = "" } = {}) {
  const far = `Up to ${r0(yards)} yards, ${PAST[row.walls]}.`;
  const who = row.who === "one" ? ` It is on you, or on the one you target first (hover and press T), within ${r0(within)} yards.`
    : row.who === "area" ? " First click the middle of the area (the willing in it go), then the place they fly to: another player's character goes only on their own \"Go along\"."
    : row.who === "many" ? " Target who it takes first (hover and press T on each)." : "";
  return `${buy} Then click on the map: red is a spot you cannot take. Right click goes back. ${far}${who}${row.late ? " In a fight they arrive as the next Round starts." : ""}`.replace(/\s+/g, " ").trim();
}
// beside the mouse: where they would appear
export const mouseWords = ({ ok, why = "", off = 0, yards = 0, name = null, area = false } = {}) =>
  (ok ? (area ? `The area: ${r0(off)} of ${r0(yards)} yards` : `${name ? `${name} appears` : "You appear"} here: ${r0(off)} of ${r0(yards)} yards`) : `${why[0].toUpperCase()}${why.slice(1)}`);
export const offerLabel = ({ spell, how, caster } = {}) => (how === "carried" ? `${spell}: you are carried off` : `${spell}: go along with ${caster}`);
export const offerTitle = ({ spell, how, caster, late = false } = {}) => (how === "carried"
  ? `${caster}'s ${spell} has hold of your character. Press it and code moves them to where it sets them down.`
  : `${caster}'s ${spell} takes only the willing. Press it and your character goes${late ? " when its Round ends" : ""}; leave it and they stay.`);

// The DM's part of a cast's answer (magic-engine.js answerLine f.hop). r:
//   {spell, yards, noMap: the map has no yards, moved: [{name, yards, unsaddled, left: the craft's name}], waits: [{name, how,
//    test}], stays: [{name, why}], late: "under" | "round" | null, who: [names] that arrive late, short: the place was too
//    far, aside: a hidden somebody stood there, surprised: [names], advantage: [names], none: nobody was in it}
export function landedText(r) {
  const out = [], one = (n) => (n === 1 ? "yard" : "yards");
  if (r.noMap) return `${r.spell} carries them up to ${r0(r.yards)} yards: this map has no yards to count, so where they come out is yours to tell.`;
  if (r.none) return `${r.spell}: nobody willing stood in its area, so nobody was moved.`;
  for (const m of r.moved ?? []) out.push(`${m.name} is ${r0(m.yards)} ${one(r0(m.yards))} off now, moved by code${m.unsaddled ? `, out of the saddle (${m.unsaddled} stays)` : ""}${m.left ? `, off ${m.left}` : ""}.`);
  if (r.late === "under" && r.who?.length) out.push(`${list(r.who)} sank into the ground and is off the map until the next Round starts: nothing can reach them, and code brings them up then, ${r0(r.yards)} ${one(r0(r.yards))} at most from where they went down.`);
  if (r.late === "round" && r.who?.length) out.push(`${list(r.who)} ${r.who.length === 1 ? "lands" : "land"} when this Round ends: code moves them then.`);
  for (const w of r.waits ?? []) out.push(w.how === "ask" ? `${w.name} goes only if their player presses "Go along": never move or tell them there yourself (Rule Zero).`
    : w.how === "dodge" ? `${w.name} owes ${w.test} to avoid it: their player rolls it, and a line follows.`
      : `${w.name} is carried off: their player has a button that moves them; tell nothing of where they are until they are there.`);
  for (const s of r.stays ?? []) out.push(`${s.name} stays${s.why ? ` (${s.why})` : ""}.`);
  if (r.short) out.push(`The place named was out of its ${r0(r.yards)} yards: they came out as far that way as it reaches.`);
  if (r.aside) out.push("Yours alone: somebody hidden stands on the spot that was picked, so code used the nearest free square.");
  if (r.surprised?.length) out.push(`${list(r.surprised)} ${r.surprised.length === 1 ? "is" : "are"} Surprised (the spell's own words): code put it on.`);
  if (r.advantage?.length) out.push(`${list(r.advantage)} landed beside an enemy: +1 Advantage each, given by code.`);
  if ((r.moved ?? []).length) out.push("It is one jump, not a Move: no yards of the Round used, no free attack for leaving a fight, and Engaged is worked out anew.");
  return out.join(" ");
}
// a line of its own later: somebody pressed their button, came up out of the ground, or rolled their Test
export const laterLine = (text) => `${TAG} ${text}`.replace(/\s+/g, " ").trim();
export const statusText = (rec, { waits = [], late = [] } = {}) => [
  waits.length ? `${rec.caster}'s ${rec.spell} waits for ${list(waits)} (their own button)` : "",
  late.length ? `${list(late)} ${rec.under ? "is under the ground" : "will land"} until the Round ends (${rec.spell})` : "",
].filter(Boolean).join("; ");
