// Malus NPC rules (2026-11-26, issue #24, brief project-files/briefs/npc-state-movement.md, sections 5, 6 and 8).
// Pure: plain facts in, plain answers out. It reads nothing from Foundry itself; npc.js (the table GM's client) and the
// Scene Maker's move hand it the live numbers (Movement, Wounds, Advantage, Conditions, traits, talents, route lengths)
// each time, so nothing here is ever a stale copy of a sheet. It never chooses what an NPC does (Q2): it says what the
// book allows, and the DM picks.
//
// What it answers:
//   allowance(facts)        how far a fighter may Walk, Run or Fly this Turn, and what its Conditions stop (Core p. 165,
//                           pp. 167-169, Stride p. 342, Flight p. 339)
//   measureMove(...)        what a move of so many yards counts as, and where it must stop (the Turn's tally shared)
//   engagedWith(...)        who a fighter is Engaged with, as the book has it (Core p. 159): a melee attack this Round or
//                           the last between two fighters still in reach, never just standing close
//   engagedPairs(...)       everyone who is Engaged now, as pairs: the record, in reach, nobody who is down (#85)
//   outnumbering(...)       who outnumbers the fighter being attacked, from the Engaged pairs (Core p. 162, #85 Build 2);
//                           outnumberedAll, outnumberWord (the DM's word on a line), swarmLosses, unstableLosses
//   chargeCheck(...)        a Charge: allowed (not Engaged), and whether it earns +1 Advantage (Core p. 165)
//   leaveCheck(...)         leaving a foe's reach while Engaged: Disengage or Flee as the DM names it (Core p. 165,
//                           Relentless p. 142, Size p. 341, Swarm p. 342)
//   turnSheet(facts)        the few lines the DM reads before an NPC's turn in a fight (section 6)
//   parseWhen(words)        a "next" trigger in words -> a DM Helper watch, or kept as words (section 8)
//   parseNpcLine(line), parseMoveLine(line)   the DM's "> NPC:" and "> Move:" lines (sections 2 and 4)
//   rosterLine(entry)       one line of the DM's "Who is here" block (section 3)
//   parseRoutine(part), routineWords(r), parseTime(words), dueAt(...)   Build 2: a routine part of the "> NPC:" line
//                           (follows, beat, at <time> to, stop), in words, and when a timed step falls due
//   agoWords(secs, day)     game time ago in words ("2 days ago"), for the roster's age and the "Away" list (Build 2)
// Campaign-neutral: no campaign, map, PC or player name in this file. Tests: tools/test/npc-rules.test.mjs.

const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const half = (n) => Math.floor(num(n) / 2);

// ---------------------------------------------------------------- allowance
// facts: { movement, wounds?: {value, max}, conditions?: {prone: 1, ...} | ["prone", ...], stride?, flight?: N }
// -> { walk, run, fly, move: "normal" | "half" | "stand" | "none" | "flee", action, notes: [what the Conditions stop] }
//   "stand": Prone, the Move only stands it up or crawls (crawl yards in walk/run); at 0 Wounds it can only crawl
//   "flee": Broken, its Move and Action must take it away to hide
export function conditionSet(c) {
  if (!c) return new Set();
  if (c instanceof Set) return new Set([...c].map(lc));
  if (Array.isArray(c)) return new Set(c.map(lc));
  return new Set(Object.entries(c).filter(([, v]) => v && num(v, 1) > 0).map(([k]) => lc(k)));
}

export function allowance(f = {}) {
  const m = Math.max(0, num(f.movement));
  const cond = conditionSet(f.conditions);
  const zero = f.wounds && num(f.wounds.value, 1) <= 0;
  let walk = 2 * m, run = 4 * m;
  if (f.stride) run = Math.floor(run * 1.5);
  let fly = num(f.flight) > 0 ? num(f.flight) : 0;
  let move = "normal", action = true;
  const notes = [];
  if (cond.has("unconscious")) {
    return { walk: 0, run: 0, fly: 0, move: "none", action: false, crawl: 0, notes: ["Unconscious: it can do nothing this Turn (p. 169)"] };
  }
  if (cond.has("surprised")) {
    move = "none"; action = false; walk = run = fly = 0;
    notes.push("Surprised: no Move and no Action this Turn (p. 169)");
  }
  if (f.oops?.action) { action = false; notes.push("An Oops!: its Action this Round is lost (p. 160)"); }
  else if (f.oops?.minus) notes.push("An Oops!: its Action this Round is at -10 (p. 160), which code takes off an attack");
  if (f.oops?.move) { move = "none"; walk = run = fly = 0; notes.unshift("An Oops!: its Move this Round is lost (p. 160)"); }
  if (cond.has("entangled")) {
    move = "none"; walk = run = fly = 0;
    notes.push("Entangled: it may not Move; its Action may try to break free, an Opposed Strength Test (p. 168)");
  }
  if (cond.has("stunned")) {
    action = false;
    if (move === "normal") { move = "half"; walk = half(walk); run = half(run); fly = half(fly); }
    notes.push("Stunned: no Action, half its movement (p. 169)");
  }
  const crawl = half(m);
  if (cond.has("prone") || zero) {
    if (move !== "none") { move = "stand"; walk = run = crawl; fly = 0; }
    notes.push(zero ? "at 0 Wounds: it can only crawl, half its Movement in yards (p. 169)"
      : "Prone: its Move only stands it up, or crawls half its Movement in yards (p. 169)");
  }
  if (cond.has("broken")) {
    if (move === "normal" || move === "half") move = "flee";
    notes.push("Broken: its Move and Action must be used to run away and hide (p. 168)");
  }
  if (f.wobble && action && move !== "none") notes.push("Stinking Drunk: a Move or an Action this Turn, not both (p. 121)");
  return { walk, run, fly, move, action, crawl, notes };
}

// ---------------------------------------------------------------- what a move counts as (section 5)
// yards: the walked route's length; used: yards this token has already moved this Turn (its tally); how: the DM's word
// (walk | run | charge | flee | fly, or none: the length decides); aloft: a flier off the ground (Core p. 339, #214): all it
// goes is flown, whatever the word. -> { as, allowed, short, limit, total, flown }
//   as: walk | run | charge | flee | fly | crawl | none; allowed: yards it may go now; short: yards it stops short by;
//   total: the tally after it; flown: it went by its Flight rating
export const PACES = ["walk", "run", "charge", "flee", "fly"];
export function measureMove({ yards, allowance: a, used = 0, how = null, aloft = false }) {
  const y = Math.max(0, num(yards)), u = Math.max(0, num(used));
  const h = PACES.includes(lc(how)) ? lc(how) : null;
  let limit, as, flown = false;
  if (!a || a.move === "none") { limit = 0; as = "none"; }
  else if (a.move === "stand") { limit = a.walk; as = "crawl"; }
  else if ((h === "fly" || aloft) && a.fly > 0) { limit = a.fly; as = ["charge", "flee"].includes(h) ? h : "fly"; flown = true; }
  else if (h === "walk") { limit = a.walk; as = "walk"; }
  else if (h && h !== "fly") { limit = a.run; as = h; }
  else { limit = u + y <= a.walk ? a.walk : a.run; as = u + y <= a.walk ? "walk" : "run"; }
  const allowed = Math.max(0, Math.min(y, limit - u));
  return { as, allowed: round1(allowed), short: round1(y - allowed), limit, total: round1(u + allowed), ...(flown ? { flown } : {}) };
}
// A Turn's yards so far, in the yards of the move now made (#214): what was walked and then flown shares the Round, as a
// climb does in a player's (8 yd walked of a Run of 16 is half of it, and so is 50 flown of a Flight of 100).
// turn: {moved: all its yards, flew: those it flew}; flown: the move now made is by air
export function usedFor({ moved = 0, flew = 0 } = {}, a, flown = false) {
  const air = Math.min(num(moved), num(flew)), foot = num(moved) - air;
  if (!air && !flown) return foot;
  const run = num(a?.run), fly = num(a?.fly);
  if (!(run > 0) || !(fly > 0)) return foot + air;
  return round1(flown ? air + foot * (fly / run) : foot + air * (run / fly));
}
const round1 = (n) => Math.round(n * 10) / 10;

// The walk (Build 1, 2026-11-26): a route (waypoints in px, centres) cut at `px` along it; how far along it a point lies
// (to decide which doors come before a cut); the pace in squares a second (Foundry's animation.movementSpeed, grid sizes
// a second, the probe): walk 4, run, charge and flee 8, and a walk that would take over six seconds is sped up to six.
const seg = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export function cutPath(path, px) {
  const out = [path[0]];
  let left = Math.max(0, num(px)), len = 0;
  for (let i = 1; i < path.length; i++) {
    const d = seg(path[i - 1], path[i]);
    if (d <= left + 1e-6) { out.push(path[i]); left -= d; len += d; continue; }
    const k = left / d, a = path[i - 1], b = path[i];
    if (left > 0) out.push({ x: Math.round(a.x + (b.x - a.x) * k), y: Math.round(a.y + (b.y - a.y) * k) });
    len += left;
    return { path: out, len: Math.round(len * 10) / 10 };
  }
  return { path: out, len: Math.round(len * 10) / 10 };
}
export function alongPath(path, p) {
  let best = Infinity, at = 0, run = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], d = seg(a, b);
    const t = d ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (d * d))) : 0;
    const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, off = seg(p, q);
    if (off < best - 1e-6) { best = off; at = run + d * t; }
    run += d;
  }
  return Math.round(at * 10) / 10;
}
export const FAST_PACES = ["run", "charge", "flee", "fly"];
export function paceSpeed(as, yards, yardsPerSquare = 2) {
  const base = FAST_PACES.includes(lc(as)) ? 8 : 4, squares = Math.max(0, num(yards)) / (num(yardsPerSquare) || 2);
  return squares / base > 6 ? Math.round((squares / 6) * 100) / 100 : base;
}

// ---------------------------------------------------------------- in reach, Engaged (Core p. 159)
export const PX_PER_YARD = 50;                 // a default for tests: 2 yards per 100 px (callers pass the scene's own)
export const REACH_YARDS = 2;                  // one square
// a, b: {x, y, w, h} in px (top-left, size). The gap between their edges in yards.
export function gapYards(a, b, pxPerYard = PX_PER_YARD) {
  const dx = Math.max(0, Math.abs((a.x + a.w / 2) - (b.x + b.w / 2)) - (a.w + b.w) / 2);
  const dy = Math.max(0, Math.abs((a.y + a.h / 2) - (b.y + b.h / 2)) - (a.h + b.h) / 2);
  return Math.hypot(dx, dy) / pxPerYard;
}
// The yards `a` has to go before `b` is in reach, in a straight line (0: in reach, unless a wall is between them).
// On a square scene (grid: {square: true, size: px a square}; square grid build 2026-11-30, brief briefs/square-grid.md
// part G) reach is a neighbouring square, corners included: the gap between the edges is under half a square, for a
// token of any size. A foe with one empty square between is not in reach. Gridless: 2 yards between edges, as before.
export function yardsToReach(a, b, { pxPerYard = PX_PER_YARD, grid = null } = {}) {
  const S = grid?.square ? num(grid.size) : 0;
  if (!(S > 0)) return Math.max(0, gapYards(a, b, pxPerYard) - REACH_YARDS);
  // judged on the squares they stand on: the nearest, for a token not yet snapped (a Shift-drag, a map before the squares
  // pass), and the whole square a token smaller than one stands in
  const side = (at, len) => (len < S ? [Math.floor((at + len / 2) / S) * S, S] : [Math.round(at / S) * S, len]);
  const sq = (t) => { const [x, w] = side(num(t.x), num(t.w)), [y, h] = side(num(t.y), num(t.h)); return { x, y, w, h }; };
  const yards = gapYards(sq(a), sq(b), pxPerYard);
  return yards * pxPerYard < S / 2 ? 0 : yards;
}
// The yards from the middle of a's nearest square to the middle of b's (a token of one square: middle to middle). For
// words only, never for reach (#138).
export function squareYards(a, b, { pxPerYard = PX_PER_YARD, grid = null } = {}) {
  const S = num(grid?.size) || REACH_YARDS * pxPerYard, more = (n) => Math.max(0, num(n) - S) / 2;
  const off = (p, q, pw, qw) => Math.max(0, Math.abs((p + pw / 2) - (q + qw / 2)) - more(pw) - more(qw));
  return Math.hypot(off(num(a.x), num(b.x), num(a.w), num(b.w)), off(num(a.y), num(b.y), num(a.h), num(b.h))) / pxPerYard;
}
export const inReach = (a, b, { wallBetween = false, ...scale } = {}) => !wallBetween && yardsToReach(a, b, scale) <= 0.05;

// The Combat's record (flag world.malusEngaged): { "<id>|<id>": the Round of the last melee attack between them }.
export const pairKey = (a, b) => [String(a), String(b)].sort().join("|");
export function noteMelee(record, a, b, round) {
  if (!a || !b || a === b) return { ...(record ?? {}) };
  return { ...(record ?? {}), [pairKey(a, b)]: num(round) };
}
// The ids `id` is Engaged with in Round `round`: the record is from this Round or the last, and they are in reach.
export function engagedWith(record, id, round, inReachIds) {
  const near = new Set([...(inReachIds ?? [])].map(String));
  const out = [];
  for (const [k, r] of Object.entries(record ?? {})) {
    const [x, y] = k.split("|");
    const other = x === String(id) ? y : y === String(id) ? x : null;
    if (other && near.has(other) && num(r) >= num(round) - 1 && num(r) <= num(round)) out.push(other);
  }
  return out;
}

// ---------------------------------------------------------------- the Engaged set (issue #85 Build 1, brief engaged-status.md)
// The one answer every rule reads. A pair is Engaged when the record has a melee attack between them this Round or
// last, the two are in reach of each other, and neither is down (defeated on the tracker, Dead or Unconscious: a fighter
// who is down is Engaged with nobody, and nobody with it). Standing beside a foe is not Engaged (Core p. 159).
// record: the Combat's; round: its Round; inReach(a, b): are those two ids in reach now; down: the ids that are down.
// -> the pairs, each [a, b] with a < b, sorted.
export function engagedPairs({ record, round, inReach: near, down = [] } = {}) {
  const out = [], fallen = new Set([...(down ?? [])].map(String));
  for (const [k, r] of Object.entries(record ?? {})) {
    const [a, b] = k.split("|");
    if (!a || !b || a === b || fallen.has(a) || fallen.has(b)) continue;
    if (!(num(r) >= num(round) - 1 && num(r) <= num(round))) continue;
    if (near && !near(a, b)) continue;
    out.push([a, b].sort());
  }
  return out.sort((x, y) => (x[0] + "|" + x[1]).localeCompare(y[0] + "|" + y[1]));
}
// everyone who is Engaged now: the ids of those pairs, sorted
export const engagedSet = (pairs) => [...new Set((pairs ?? []).flat().map(String))].sort();
// The status follows the record: want, the ids that are Engaged; have, the ids that carry the status. Only the
// difference is changed.
export function statusDiff(want, have) {
  const w = new Set([...(want ?? [])].map(String)), h = new Set([...(have ?? [])].map(String));
  return { add: [...w].filter((id) => !h.has(id)).sort(), remove: [...h].filter((id) => !w.has(id)).sort() };
}
// The DM's ruling "not engaged <A>[ with <B>]": A's pairs, or that one pair, out of the record. -> {record, gone: n}
export function forgetPairs(record, a, b = null) {
  const out = {};
  let gone = 0;
  for (const [k, r] of Object.entries(record ?? {})) {
    const [x, y] = k.split("|");
    const hit = b == null ? x === String(a) || y === String(a) : k === pairKey(a, b);
    if (hit) gone++; else out[k] = r;
  }
  return { record: out, gone };
}
// Who is Engaged with whom, in words: "Bandit 1 with Ada; Bandit 2 with Ada" or "nobody". name(id) -> the name to say.
export function engagedWords(pairs, name = (id) => id) {
  const said = (pairs ?? []).map(([a, b]) => `${name(a)} with ${name(b)}`);
  return said.length ? said.join("; ") : "nobody";
}

// ---------------------------------------------------------------- outnumbering (issue #85 Build 2, Core pp. 162, 164)
// Counted from the Engaged pairs alone, so it needs no sides and works for PC against PC (Dustin's decision 6).
// For the fighter being attacked, X: F = everyone Engaged with X (an attacker who is just joining counts itself);
// A = X plus everyone who is Engaged with a member of F and is not in F. F >= 3 x A: 3 to 1, +40. F >= 2 x A: 2 to 1,
// +20. The down are not in the pairs (engagedPairs leaves them out). -> {f: [ids], a: [ids], ratio: 0 | 2 | 3, bonus}
export function outnumbering({ pairs, target, attacker = null } = {}) {
  const x = String(target), near = new Map();
  const link = (a, b) => { if (!near.has(a)) near.set(a, new Set()); near.get(a).add(b); };
  for (const [a, b] of pairs ?? []) { link(String(a), String(b)); link(String(b), String(a)); }
  const F = new Set(near.get(x) ?? []);
  if (attacker != null && String(attacker) !== x) F.add(String(attacker));
  const A = new Set([x]);
  for (const f of F) for (const y of near.get(f) ?? []) if (!F.has(y)) A.add(y);
  const ratio = F.size >= 3 * A.size ? 3 : F.size >= 2 * A.size ? 2 : 0;
  return { f: [...F].sort(), a: [...A].sort(), ratio, bonus: OUTNUMBER_BONUS[ratio] };
}
export const OUTNUMBER_BONUS = { 0: 0, 2: 20, 3: 40 };
export const outnumberText = (o) => `${Number(o?.ratio) >= 3 ? 3 : 2} to 1`;
// Everyone who is outnumbered now (the Round's end: each loses 1 Advantage, Core p. 164): [{id, ratio, f, a}], by id
export function outnumberedAll(pairs) {
  const out = [];
  for (const id of engagedSet(pairs)) {
    const o = outnumbering({ pairs, target: id });
    if (o.ratio) out.push({ id, ratio: o.ratio, f: o.f, a: o.a });
  }
  return out;
}
// The DM's word on an "> Attack:" or "> Test for" line, which replaces code's count: "outnumbering 2 to 1",
// "outnumbering 3 to 1", "not outnumbered", and the old way of writing it, "+20 outnumbering 2 to 1" (the number then
// is the DM's). One part of the line -> {bonus, ratio} or null.
export function outnumberWord(part) {
  const s = String(part ?? "").replace(/[*_`]/g, "").replace(/[\u2212\u2013]/g, "-").trim();
  if (/^(?:not\s+outnumber(?:ed|ing)|no\s+outnumbering)$/i.test(s)) return { bonus: 0, ratio: 0 };
  const m = s.match(/^(?:([+-]\s*\d+)\s+)?outnumber(?:ing|ed|s)?(?:\s+(\d+)\s*(?:to|:)\s*1)?$/i);
  if (!m || (!m[1] && !m[2])) return null;
  const said = m[1] ? Number(m[1].replace(/\s/g, "")) : null;
  const ratio = m[2] ? (Number(m[2]) >= 3 ? 3 : Number(m[2]) >= 2 ? 2 : 0) : said >= 40 ? 3 : said >= 20 ? 2 : 0;
  return { bonus: said ?? OUTNUMBER_BONUS[ratio], ratio };
}

// ---------------------------------------------------------------- Swarm and Unstable at the Round's end (#85 Build 2)
// Swarm (Core p. 342): "All opponents Engaged with a Swarm automatically lose 1 Wound at the end of every Round".
// One for each Swarm a fighter is Engaged with; another Swarm is an opponent too. -> [{id, n}], by id
export function swarmLosses({ pairs, swarms = [] } = {}) {
  const sw = new Set([...(swarms ?? [])].map(String)), n = new Map();
  for (const [a, b] of pairs ?? []) {
    if (sw.has(String(a))) n.set(String(b), (n.get(String(b)) ?? 0) + 1);
    if (sw.has(String(b))) n.set(String(a), (n.get(String(a)) ?? 0) + 1);
  }
  return [...n].map(([id, k]) => ({ id, n: k })).sort((x, y) => x.id.localeCompare(y.id));
}
// Unstable (Core p. 343): ending a Round Engaged with an opponent of higher Advantage, it "loses as many Wounds as the
// difference between its Advantage, and the highest Advantage engaged with it". advantage: {id: n}.
// -> [{id, n, of: the id that holds the highest}], by id
export function unstableLosses({ pairs, unstable = [], advantage = {} } = {}) {
  const out = [];
  for (const u of [...new Set([...(unstable ?? [])].map(String))].sort()) {
    let top = null;
    for (const [a, b] of pairs ?? []) {
      const o = String(a) === u ? String(b) : String(b) === u ? String(a) : null;
      if (o && (top === null || num(advantage[o]) > num(advantage[top]))) top = o;
    }
    const diff = top === null ? 0 : num(advantage[top]) - num(advantage[u]);
    if (diff > 0) out.push({ id: u, n: diff, of: top });
  }
  return out;
}

// ---------------------------------------------------------------- Charge (Core p. 165)
// yards: the route to reach the target from where the charger stands; engaged: names it is Engaged with; flown: it comes by
// air ("may Charge as it does so", Flight, p. 339): its Flight rating for its Run.
export function chargeCheck({ yards, movement, allowance: a, engaged = [], flown = false }) {
  if (engaged.length) return { ok: false, why: `it is Engaged with ${engaged.join(", ")}: no Charge (Core p. 165). Disengage first, or attack where it stands` };
  if (a && (a.move === "none" || a.move === "stand")) return { ok: false, why: `it cannot Charge: ${a.notes.join("; ")}` };
  const y = num(yards), run = a ? (flown && a.fly > 0 ? a.fly : a.run) : 4 * num(movement);
  const reaches = y <= run + 0.05;
  return { ok: true, advantage: reaches && y >= num(movement) - 0.05, reaches };
}
// turn: a token's malusState.turn ({combat, round, turn, moved, how}); now: the combat's {combat, round, turn}.
export const sameTurn = (t, now) => !!t && !!now && t.combat === now.combat && num(t.round) === num(now.round) && num(t.turn) === num(now.turn);
export const chargedThisTurn = (t, now) => sameTurn(t, now) && t.how === "charge";

// ---------------------------------------------------------------- leaving while Engaged (Core p. 165)
// The system's size keys, smallest first (game.wfrp4e.config.actorSizes; the probe confirms them).
export const SIZES = ["tiny", "ltl", "sml", "avg", "lrg", "enor", "mnst"];
export const sizeStep = (s) => { const i = SIZES.indexOf(lc(s)); return i < 0 ? 3 : i; };
const names = (xs) => xs.map((x) => x.name).join(", ");
// mover: {name, advantage, relentless?: level, size?, swarm?}; foes: the fighters it is Engaged with whose reach the
// move leaves ({id, name, advantage, size, pc?, free?: a free attack on record this Turn});
// how: {disengage?, won?, flee?, noFree?, charge?, run?}
// -> { ok, kind: free | size | swarm | disengage | won | flee, setAdvantage?, foesGain: [ids], pace?, why? }
export function leaveCheck({ mover = {}, foes = [], how = {} }) {
  const pace = how.charge ? "charge" : how.flee ? "flee" : how.run ? "run" : null;
  if (!foes.length) return { ok: true, kind: "free", foesGain: [], pace };
  if (mover.swarm) return { ok: true, kind: "swarm", foesGain: [], pace, note: "a Swarm ignores the Engaged rules when it moves (p. 342)" };
  if (foes.every((f) => sizeStep(mover.size) > sizeStep(f.size))) {
    return { ok: true, kind: "size", foesGain: [], pace, note: `larger than ${names(foes)}: it brushes them aside and needs no Disengage (p. 341)` };
  }
  const adv = num(mover.advantage), best = Math.max(...foes.map((f) => num(f.advantage)));
  if (how.flee) {
    const owed = foes.filter((f) => !f.free && !how.noFree);
    if (owed.length) {
      const asks = owed.map((f) => (f.pc ? `"> Test for ${f.name}: Attack on ${mover.name}, free" (the player's roll)` : `"> Attack: ${f.name} on ${mover.name}, free"`));
      return { ok: false, kind: "flee", foesGain: [], why: `fleeing ${names(foes)}: ${names(owed)} first gets +1 Advantage and a free attack at +20 (Core p. 165). Ask for it with ${asks.join(" and ")}, then the Move line again; or write "no free attack" when they waive it` };
    }
    return { ok: true, kind: "flee", foesGain: how.noFree ? foes.filter((f) => !f.free).map((f) => f.id) : [], pace: "flee" };
  }
  if (how.disengage && how.won) return { ok: true, kind: "won", foesGain: [], pace };
  if (how.disengage) {
    const rel = num(mover.relentless);
    if (adv > best) return { ok: true, kind: "disengage", setAdvantage: rel > 0 ? Math.min(adv, rel) : 0, foesGain: [], pace };
    if (rel > 0 && adv >= 1) return { ok: true, kind: "disengage", setAdvantage: Math.min(adv, rel), foesGain: [], pace, note: `Relentless ${rel} (p. 142)` };
    const theirs = foes.map((f) => `${f.name} ${num(f.advantage)}`).join(", ");
    return { ok: false, kind: "disengage", foesGain: [], why: `Disengage needs more Advantage than ${names(foes)} (has ${adv}, ${theirs}); else its Action goes on an Opposed Dodge/Melee Test, and once it has won, "disengage, won" (Core p. 165)` };
  }
  return { ok: false, kind: "none", foesGain: [], why: `it is Engaged with ${names(foes)} (a melee attack this Round or last, Core p. 159). To leave, name one: "disengage" (more Advantage, or "disengage, won" after an Opposed Dodge/Melee Test), or "flee" (each gets +1 Advantage and a free attack at +20 first); or "not engaged" if you rule they are not` };
}

// ---------------------------------------------------------------- the turn sheet (section 6)
// What a trait binds, in our own words, with its Core page. A trait not here is named only.
export const TRAITS = {
  afraid: "Fear 0 of its target (p. 338)",
  animosity: "goes at its target with jibes or fists (p. 338)",
  belligerent: "immune to Psychology while it has more Advantage than its foe (p. 338)",
  bestial: "flees below half Wounds unless cornered, guarding young or Territorial (then Frenzy); defends only with Dodge; shies from fire (p. 338)",
  ethereal: "passes through solid things; only magic harms it (p. 339)",
  fear: "causes Fear (p. 339)",
  flight: "flies as its Move over obstacles and people, and may Charge so (p. 339)",
  frenzy: "can Frenzy: then runs at the nearest foe and never flees (p. 339)",
  hatred: "must destroy its target by the fastest means (p. 340)",
  hungry: "after a kill, Average (+20) Willpower Test or it feasts, losing its next Move and Action (p. 340)",
  skittish: "magic or a loud noise gives it +3 Broken (p. 342)",
  stride: "Run x 1.5, counted above (p. 342)",
  stupid: "with no ally free of Stupid near, Easy (+40) Intelligence Test each round or it loses Move and Action (p. 342)",
  swarm: "ignores Engaged when it moves (p. 342)",
  territorial: "fights to the death for its ground; will not normally chase past it (p. 342)",
  terror: "causes Terror (p. 342)",
  trained: "trained (p. 342)",
};
// does a name answer to n, the start of it (both lower case)? "Mina Rider" answers to "mina", "Mina's Pegasus" does not (#214)
export const answersTo = (name, n) => { const s = lc(name).replace(/\u2019/g, "'").replace(/^the\s+/, ""); return !!n && s.startsWith(n) && !s.startsWith(`${n}'s `); };
const traitKey = (t) => lc(t).replace(/\s*\(.*$/, "").replace(/[^a-z ]/g, "").trim();
export function traitLines(traits = [], { larger = false, engagedNames = "" } = {}) {
  const out = [], plain = [];
  for (const t of traits) {
    const k = traitKey(t);
    if (k === "size") { if (larger && engagedNames) out.push(`${t}: larger than ${engagedNames}, it leaves without Disengaging (p. 341)`); continue; }
    if (TRAITS[k]) out.push(`${t}: ${TRAITS[k]}`);
    else if (String(t ?? "").trim()) plain.push(String(t).trim());
  }
  if (plain.length) out.push(`also ${plain.join(", ")}`);
  return out;
}
function reachWord({ yards, apart, aloft }, a, movement, engaged) {
  const y = num(yards);
  if (y <= 0.05) return apart || "in reach";
  const plus = y >= num(movement) - 0.05 ? " for +1 Adv" : "";
  if (a.move === "none") return "no Move";
  if (a.move === "stand") return y <= a.walk ? "a crawl" : "not this Turn";
  if (aloft) return y <= a.fly ? `fly, or charge by air${plus}` : "not this Turn";   // it is up: its Flight rating (#214)
  if (y <= a.walk) return engaged ? "walk" : `walk, or charge${plus}`;
  if (y <= a.run) return engaged ? "run" : `run, or charge${plus}`;
  if (y <= num(a.fly)) return engaged ? "fly" : `by air: ", fly" or ", charge, fly"${plus}`;   // from the ground, its Move by air (#214)
  return "not this Turn";
}
// f: { name, wounds: {value, max}, advantage, movement, allowance, engaged: [{name, advantage}], reach: [{name, yards}]
//      (the yards to go to reach each PC; apart: what keeps one 0 yards off out of reach), traits: [names], next, larger?: larger than every foe it is Engaged with }
export function turnSheet(f) {
  const a = f.allowance ?? allowance({ movement: f.movement });
  const w = f.wounds ?? {};
  const past = num(w.max) > 0 && num(w.value) < num(w.max) / 2;
  const parts = [];
  parts.push(`${f.name}: Wounds ${num(w.value)}/${num(w.max)}${past ? ", PAST HALF" : ""}, Adv ${num(f.advantage)}.`);
  const fly = a.fly > 0 ? `, Fly ${a.fly}` : "";
  parts.push(a.move === "none" ? "No Move." : a.move === "stand" ? `Crawl ${a.walk} yd.` : `Walk ${a.walk}, Run ${a.run}${fly} yd.`);
  for (const n of a.notes ?? []) parts.push(n[0].toUpperCase() + n.slice(1) + ".");
  const eng = f.engaged ?? [];
  const engNames = eng.map((e) => e.name).join(", ");
  parts.push(`Engaged with: ${engNames || "nobody"}.`);
  if ((f.reach ?? []).length) {
    const words = (f.reach ?? []).map((r, i) => `${r.name} ${Math.round(num(r.yards))}${i === 0 ? " yd" : ""} (${reachWord(r, a, f.movement, eng.length > 0)})`);
    parts.push(`Reaches: ${words.join(", ")}.`);
  }
  for (const t of traitLines(f.traits, { larger: !!f.larger, engagedNames: engNames })) parts.push(t[0].toUpperCase() + t.slice(1) + ".");
  if (eng.length && !f.larger && !(f.traits ?? []).some((t) => traitKey(t) === "swarm")) {
    const theirs = eng.map((e) => `${e.name} ${num(e.advantage)}`).join(", ");
    parts.push(`To leave ${engNames}: Disengage needs more Advantage (has ${num(f.advantage)}, ${theirs}) or its Action; Fleeing gives ${eng.length > 1 ? "each" : engNames} +1 Advantage and a free attack at +20 first.`);
  }
  // #85 Build 2: who outnumbers whom, so the DM plays the Turn knowing (the count is code's; the line's word wins)
  for (const o of f.outnumbers ?? []) parts.push(`Outnumbers ${o.name} ${outnumberText(o)}: code adds +${OUTNUMBER_BONUS[num(o.ratio) >= 3 ? 3 : 2]} to its attacks on them.`);
  if (f.outnumbered?.ratio) parts.push(`Outnumbered ${outnumberText(f.outnumbered)} by ${(f.outnumbered.by ?? []).join(", ")}: they get +${OUTNUMBER_BONUS[num(f.outnumbered.ratio) >= 3 ? 3 : 2]} to hit it, and it loses 1 Advantage at the Round's end.`);
  parts.push(`Plan: ${String(f.next ?? "").trim() || "none set"}.`.replace(/\.\.$/, "."));
  return parts.join(" ");
}

// ---------------------------------------------------------------- "when": the trigger of a next (section 8)
// -> a watch spec for the DM Helper's `watch` (near | area | door | vital | condition; the caller adds the token, scene,
// note and owner), { kind: "words", words } when code cannot see it, or null for nothing.
export const CONDITIONS = ["ablaze", "bleeding", "blinded", "broken", "deafened", "entangled", "fatigued", "poisoned", "prone",
  "stunned", "surprised", "unconscious"];
export function parseWhen(text) {
  let w = String(text ?? "").replace(/[*_`]/g, "").trim().replace(/[.;]+$/, "");
  if (!w) return null;
  w = w.replace(/^(?:when|if|once|as soon as)\s+/i, "").trim();
  const l = lc(w);
  const who = /^(?:a\s+pc|the\s+pcs|any\s+pc|one\s+of\s+the\s+pcs|the\s+party|a\s+player)\b/.test(l) ? "pcs"
    : /^(?:someone|anyone|anybody|somebody)\b/.test(l) ? "anyone" : null;
  let m;
  if (who && (m = l.match(/\bwithin\s+(\d+(?:\.\d+)?)\s*(?:yards?|yd)\b(?:\s+of\s+(.+?))?(?:\s+and\s+sees?\b.*)?$/))) {
    const spec = { kind: "near", within: Number(m[1]), who, los: /\bsees?\b/.test(l) };
    if (m[2] && !/^(?:him|her|it|them|me)$/.test(m[2])) spec.target = w.slice(l.indexOf(m[2]), l.indexOf(m[2]) + m[2].length);
    return spec;
  }
  if (who && /\bsees?\b/.test(l)) return { kind: "near", within: 40, who, los: true };
  if (who && (m = w.match(/\b(?:enters?|comes?\s+into|walks?\s+into|goes\s+into|steps?\s+into)\s+(?:the\s+)?(.+)$/i))) {
    return { kind: "area", place: m[1].trim(), who };
  }
  if (who && (m = w.match(/\bopens?\s+(?:the\s+)?(.+)$/i))) return { kind: "door", door: m[1].trim(), on: "open" };
  if ((m = w.match(/^(?:the\s+)?(.+?)\s+(?:opens|is\s+opened|swings\s+open|is\s+opened\s+by\s+.+)$/i))) {
    return { kind: "door", door: m[1].trim(), on: "open" };
  }
  if (/^(?:(?:it|he|she|they)\s+(?:is|are|gets?|get)\s+)?(?:hurt|wounded|hit|injured|harmed)$/.test(l)) return { kind: "vital", field: "wounds", below: "hurt" };
  if (/\b(?:below|under|past)\s+half(?:\s+(?:its|his|her|their))?\s+wounds\b/.test(l)) return { kind: "vital", field: "wounds", below: "half" };
  if (/\b(?:at\s+)?0\s+wounds\b|\bout\s+of\s+wounds\b/.test(l)) return { kind: "vital", field: "wounds", atOrBelow: 0 };
  const c = CONDITIONS.find((k) => new RegExp(`^(?:(?:it|he|she|they)\\s+(?:is|are|gets?|becomes?|goes)\\s+)?(?:knocked\\s+|made\\s+|left\\s+)?${k}$`).test(l));
  if (c) return { kind: "condition", name: c };
  return { kind: "words", words: w };
}

// ---------------------------------------------------------------- the DM's lines (sections 2 and 4)
const clean = (line) => String(line ?? "").replace(/[*_`]/g, "").trim();
// "> NPC: <token name, name prefix or group>, doing <words>[; next <words>][; when <trigger>][; <routine>]"
//   -> {who, doing?, next?, when?, routine?}
// "next -" clears the next (next: null); doing alone keeps the old one. null: not such a line, or nothing to set.
// A routine (Build 2, Q7; set only by the DM): "follows <token>" | "beat <spot>, <spot>[, ...]" |
// "at 23:00 to <place>[, then <doing>]" (or "at 23:00 out[ by <way in>]") | "stop" (routine: null). A routine part that
// cannot be read is {kind: "bad", words, why}: npc.js answers why and sets nothing.
export const NPC_LINE = /^>\s*NPC\s*:\s*(.+)$/i;
// a timed step is "at <time> to|out": ", at 3 yards from the gate" in a name is not one
const NPC_PART = /,\s*(?:(?:doing|next|when|follows?|following|beat|stops?)\b|at\s+(?:\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?|midnight|noon|midday)\s*,?\s*(?:(?:goes|walks)\s+)?(?:to|out)\b)/i;
export function parseNpcLine(line) {
  const m = clean(line).match(NPC_LINE);
  if (!m) return null;
  const body = m[1].trim();
  const at = body.search(NPC_PART);
  if (at < 0) return null;
  const who = body.slice(0, at).trim();
  const out = { who };
  for (const part of body.slice(at + 1).split(";")) {
    const t = part.trim();
    const r = parseRoutine(t);
    if (r !== undefined) { out.routine = r; continue; }
    const p = t.match(/^(doing|next|when)\b\s*(.*)$/i);
    if (!p) continue;
    const k = lc(p[1]), v = p[2].trim().replace(/[.]+$/, "");
    if (k === "next" && /^[-–—]$|^none$|^nothing$/i.test(v)) out.next = null;
    else if (v) out[k] = v;
  }
  return who && Object.keys(out).length > 1 ? out : null;
}

// ---------------------------------------------------------------- routines (Build 2, Q7)
// A time of day in words: "23:00", "7:30 am", "11 pm", "midnight", "noon" -> {hour, minute} | null
export function parseTime(words) {
  const w = lc(words).replace(/\./g, "");
  if (w === "midnight") return { hour: 0, minute: 0 };
  if (w === "noon" || w === "midday") return { hour: 12, minute: 0 };
  const m = w.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2] ?? 0);
  if (m[3]) { if (hour < 1 || hour > 12) return null; hour = (hour % 12) + (m[3] === "pm" ? 12 : 0); }
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}
const hhmm = (h, m) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
const bareName = (s) => String(s ?? "").trim().replace(/^the\s+/i, "").replace(/[.]+$/, "").trim();
// One part of an NPC line -> a routine, null ("stop"), or undefined (not a routine part)
export function parseRoutine(part) {
  const t = String(part ?? "").trim().replace(/[.]+$/, "");
  let m;
  if (/^(?:stops?|no\s+routine|stop\s+(?:the\s+)?routine)$/i.test(t)) return null;
  if ((m = t.match(/^(?:follows?|following)\s+(.+)$/i))) return { kind: "follow", who: bareName(m[1]) };
  if ((m = t.match(/^beat\s+(.+)$/i))) {
    const spots = m[1].split(/\s*,\s*|\s+and\s+/).map((s) => s.trim()).filter(Boolean);
    return spots.length >= 2 ? { kind: "beat", spots } : { kind: "bad", words: t, why: "a beat needs two spots or more (\"beat the gate, the well\")" };
  }
  if ((m = t.match(/^at\s+(.+?)\s*(?:,\s*)?(?:(?:goes\s+|walks\s+)?to\s+(.+?)|(?:goes\s+|walks\s+)?out(?:\s+by\s+(.+?))?)(?:\s*,\s*then\s+(.+))?$/i))) {
    const time = parseTime(m[1]);
    if (!time) return { kind: "bad", words: t, why: `"${m[1]}" is not a time of day ("at 23:00", "at 7 am", "at midnight")` };
    const r = { kind: "at", ...time, to: m[2] ? m[2].trim() : "out" };
    if (!m[2] && m[3]) r.by = m[3].trim();
    if (m[4]) r.then = m[4].trim();
    return r;
  }
  if (/^at\s+(?:\d|midnight|noon)/i.test(t)) return { kind: "bad", words: t, why: "write a timed step as \"at 23:00 to <place>[, then <doing>]\" or \"at 23:00 out[ by <way in>]\"" };
  return undefined;
}
// A routine in a few words, for the roster, status and answers
export function routineWords(r) {
  if (!r) return "";
  if (r.kind === "follow") return `follows ${r.name ?? r.who}${r.hire ? " (hireling)" : ""}`;
  if (r.kind === "beat") return `walks a beat: ${(r.spots ?? []).join(", ")}`;
  if (r.kind === "at") return `at ${hhmm(r.hour, r.minute)} ${r.to === "out" ? `goes out${r.by ? ` by ${r.by}` : ""}` : `goes to ${r.to}`}${r.then ? `, then ${r.then}` : ""}`;
  return "";
}
// The world time of the next HH:MM strictly after now. nowSecs: the world time; intoDay: seconds since midnight now;
// day: seconds in a day (86400 on a 24-hour calendar).
export function dueAt(nowSecs, intoDay, hour, minute, day = 86400) {
  const want = (num(hour) * 3600 + num(minute) * 60) % day;
  let d = (want - (num(intoDay) % day) + day) % day;
  if (d === 0) d = day;
  return num(nowSecs) + d;
}
// Game time in words: 90 -> "1 minute", 7200 -> "2 hours", 3 * 86400 -> "3 days"
export function spanWords(secs, day = 86400) {
  const s = Math.max(0, num(secs));
  const n = (v, w) => `${v} ${w}${v === 1 ? "" : "s"}`;
  if (s < 60) return "moments";
  // rounded first, so 59 min 40 s reads "1 hour", not "60 minutes"
  const mins = Math.round(s / 60);
  if (mins < 60) return n(mins, "minute");
  const hours = Math.round(s / 3600);
  if (hours < Math.round(day / 3600)) return n(hours, "hour");
  return n(Math.max(1, Math.round(s / day)), "day");
}
export const agoWords = (secs, day) => (num(secs) < 60 ? "just now" : `${spanWords(secs, day)} ago`);
export const AGE_SHOWN = 3600;              // a state older than an hour of game time shows its age in the roster

// "> Move: <who> to <place>[, walk | run | charge | disengage | flee | fly][, won][, no free attack][, not engaged]
//   [, with the key][, shut][, then <doing words>]"; leaving: "> Move: <who> out[ by <way in>]" (or "to out ...")
// -> {who, to, by?, how: {walk?, run?, trot? (a vehicle's team, #131), charge?, disengage?, flee?, fly?, won?, noFree?, notEngaged?, up?: yards, land?,
//     noTest?}, key, shut, then}. Skycraft and fliers (mounts #111 Build 3): "N yards up" (or "up N yards") rises to that
//     height, "land" (or "down") comes down, "no test" is the DM's ruling with no take-off or landing test (sky.js).
export const MOVE_LINE = /^>\s*Move\s*:\s*(.+)$/i;
const HOW_WORDS = [[/^walk(?:s|ing)?$/, "walk"], [/^run(?:s|ning)?$/, "run"], [/^trot(?:s|ting)?$/, "trot"], [/^charg(?:e|es|ing)$/, "charge"],
  [/^disengag(?:e|es|ing)$/, "disengage"], [/^flee(?:s|ing)?$/, "flee"], [/^fl(?:y|ies|ying)$/, "fly"], [/^(?:it\s+)?won(?:\s+the\s+test)?$/, "won"],
  [/^no\s+free\s+attacks?$/, "noFree"], [/^not\s+engaged$/, "notEngaged"]];
export function parseMoveLine(line) {
  const m = clean(line).match(MOVE_LINE);
  if (!m) return null;
  let body = m[1].trim(), then = null;
  const t = body.search(/,\s*then\b/i);
  if (t >= 0) { then = body.slice(t).replace(/^,\s*then\s*/i, "").trim().replace(/[.]+$/, "") || null; body = body.slice(0, t); }
  const [head, ...opts] = body.split(/\s*,\s*/);
  let who, to, by = null, mm;
  if ((mm = head.match(/^(.+?)\s+(?:to\s+)?out(?:\s+by\s+(.+))?$/i)) && !/\s+to\s+(?!out\b)/i.test(head)) {
    who = mm[1].trim(); to = "out"; by = mm[2]?.trim() || null;
  } else if ((mm = head.match(/^(.+?)\s+to\s+(.+)$/i))) {
    who = mm[1].trim(); to = mm[2].trim();
  } else return null;
  const how = {};
  let key = false, shut = false;
  for (const o of opts) {
    const w = lc(o);
    if (!w) continue;
    if (/^with\s+(?:the|a|its|his|her|their)?\s*key$/.test(w) || w === "key") { key = true; continue; }
    if (/^(?:shut|close)s?(?:\s+(?:it|the\s+door))?(?:\s+behind(?:\s+(?:it|him|her|them))?)?$/.test(w)) { shut = true; continue; }
    const hw = HOW_WORDS.find(([re]) => re.test(w));
    if (hw) { how[hw[1]] = true; continue; }
    const upm = w.match(/^(?:up\s+(\d+(?:\.\d+)?)\s*(?:y|yd|yds|yards?)|(\d+(?:\.\d+)?)\s*(?:y|yd|yds|yards?)\s+up)$/);
    if (upm) { how.up = Number(upm[1] ?? upm[2]); continue; }
    if (/^(?:lands?|landing|down|comes?\s+down)$/.test(w)) { how.land = true; continue; }
    if (/^no\s+tests?$/.test(w)) how.noTest = true;
  }
  const out = { who, to, how, key, shut, then };
  if (to === "out") return { who, to, by, how, key, shut, then };
  return who && to ? out : null;
}

// ---------------------------------------------------------------- the "Who is here" lines (section 3)
const cut = (s, n) => { const t = String(s ?? "").trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t; };
// e: {name, hidden?, place, nearest?: {name, yards, reach?}, doing, next, watched?, routine?: words, stopped?: words,
//     age?: words ("2 days ago", Build 2: a state set over an hour of game time ago)}
export function rosterLine(e) {
  const where = [e.place, e.nearest?.name ? `${e.nearest.reach ? "in reach of" : `${Math.round(num(e.nearest.yards))} yd from`} ${e.nearest.name}` : ""].filter(Boolean).join(", ");
  const head = `${e.name}${e.hidden ? " (hidden)" : ""}: ${where || "on the map"}.`;
  const routine = String(e.routine ?? "").trim() ? ` Routine: ${cut(e.routine, 50)}.` : "";
  const stopped = String(e.stopped ?? "").trim() ? ` Routine stopped by the fight (was: ${cut(e.stopped, 40)}).` : "";
  if (!String(e.doing ?? "").trim() && !String(e.next ?? "").trim()) return `${head}${routine}${stopped} No state yet.`.replace(/\.\./g, ".");
  const doing = String(e.doing ?? "").trim() ? ` Doing: ${cut(e.doing, 50)}.` : "";
  const next = String(e.next ?? "").trim() ? ` Next: ${cut(e.next, 60)}${e.watched ? " (watched)" : ""}.` : "";
  const age = String(e.age ?? "").trim() ? ` Set ${e.age}.` : "";
  return (head + doing + next + routine + stopped + age).replace(/\.\./g, ".");
}
// "Bandit 1 to 3", "Bandit 1, 3 and 4", or the names as they are.
export function groupName(names) {
  const nums = names.map((n) => String(n).match(/^(.*?)\s+(\d+)$/));
  const base = nums[0]?.[1];
  if (!nums.every((m) => m && m[1] === base)) return names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(" and ");
  const ns = nums.map((m) => Number(m[2])).sort((a, b) => a - b);
  if (ns.every((n, i) => i === 0 || n === ns[i - 1] + 1)) return `${base} ${ns[0]} to ${ns.at(-1)}`;
  return `${base} ${ns.slice(0, -1).join(", ")} and ${ns.at(-1)}`;
}
// entries: [{id, name, group?, hidden, place, nearest, doing, next, watched, by?}] -> lines' entries, nearest first:
// members of one group with the same doing, next and hidden fold into one ({ids, name: "Bandit 1 to 3", ...nearest's})
export function foldRoster(entries) {
  const out = [], groups = new Map();
  for (const e of entries ?? []) {
    if (!e.group || (!e.doing && !e.next)) { out.push({ ...e, ids: [e.id] }); continue; }
    const k = [e.group, lc(e.doing), lc(e.next), !!e.hidden].join("\u0001");
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  for (const members of groups.values()) {
    if (members.length === 1) { out.push({ ...members[0], ids: [members[0].id] }); continue; }
    const near = [...members].sort((a, b) => num(a.nearest?.yards, 1e9) - num(b.nearest?.yards, 1e9))[0];
    out.push({ ...near, ids: members.map((m) => m.id), name: groupName(members.map((m) => m.name)),
      watched: members.some((m) => m.watched), by: members.find((m) => m.by && m.by !== "dm")?.by ?? near.by });
  }
  return out.sort((a, b) => num(a.nearest?.yards, 1e9) - num(b.nearest?.yards, 1e9));
}

// ---------------------------------------------------------------- the state record (section 1)
// On the token, flag world.malusState: {doing, next, when, watch, group, since, by, turn, gone}. Wounds, Conditions,
// Advantage, Movement and traits are never copied in: they are read live each time.
// patch: {doing?, next? (null clears it), when?, group? (null clears it), routine? (null stops it), stay?: true | false}
// -> {state, nextChanged, dropWatch, routineEnded?}
// Routines (Build 2): a routine in the patch replaces the old one (null stops it) and clears a fight's stop note; the
// DM's own doing with no routine in the same line ends a follow or a beat (the DM has taken the NPC in hand: "wait
// here"), never a timed step (an appointment). stay: a hireling told to wait (true) or to follow again (false).
export function mergeState(old, patch = {}, { now = 0, by = "dm" } = {}) {
  const s = { ...(old ?? {}) };
  let nextChanged = false, dropWatch = null, routineEnded = null;
  if (patch.routine !== undefined) {
    if (patch.routine === null) { if (s.routine) routineEnded = s.routine; delete s.routine; }
    else s.routine = { ...patch.routine, set: now };
    delete s.stopped;
  } else if (by === "dm" && patch.doing !== undefined && String(patch.doing ?? "").trim()) {
    if (s.routine && ["follow", "beat"].includes(s.routine.kind)) { routineEnded = s.routine; delete s.routine; }
    delete s.stopped;
  }
  if (patch.stay === true) s.stay = true;
  else if (patch.stay === false) delete s.stay;
  if (patch.doing !== undefined && String(patch.doing ?? "").trim()) { s.doing = String(patch.doing).trim(); s.since = now; }
  if (patch.next !== undefined) {
    const n = patch.next === null ? null : String(patch.next).trim();
    if ((n || null) !== (s.next || null)) {
      nextChanged = true;
      if (s.watch) dropWatch = s.watch;
      delete s.watch; delete s.when;
      if (n) s.next = n; else delete s.next;
    }
  }
  if (patch.when !== undefined && s.next) {
    const w = String(patch.when ?? "").trim();
    if (w !== (s.when ?? "")) { if (s.watch && !dropWatch) dropWatch = s.watch; delete s.watch; nextChanged = true; }
    if (w) s.when = w; else delete s.when;
  }
  if (patch.group === null) delete s.group;
  else if (patch.group) s.group = String(patch.group);
  s.by = by;
  return { state: s, nextChanged, dropWatch, ...(routineEnded ? { routineEnded } : {}) };
}
// tokens: [{id, name, state}]; who: a group, a token's name, or a name prefix -> the tokens it names (ownName: true
// when it named one token by its own name, which takes it out of its group, section 1)
export function pickTokens(tokens, who) {
  const bare = (s) => lc(s).replace(/^the\s+/, "");
  const w = bare(who);
  if (!w) return [];
  const all = tokens ?? [];
  const grp = all.filter((t) => t.state?.group && bare(t.state.group) === w);
  if (grp.length) return grp;
  const exact = all.filter((t) => lc(t.name) === w);
  if (exact.length) return exact.map((t) => ({ ...t, ownName: true }));
  return all.filter((t) => lc(t.name).startsWith(w));
}
