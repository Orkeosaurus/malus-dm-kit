// Malus Narrator: a player's character cannot be moved past its combat move, the pure half (issue #115; brief
// project-files/briefs/combat-move-limit.md). No Foundry: move-limit.js passes everything in.
//   - whose move is held (decisions A and B)
//   - the limit: the fighter's allowance (npc-rules.js allowance(): Core p. 165, the Conditions pp. 167-169), by the
//     movement action picked, plus yards the DM gave this Round (decisions C and F); how a path's yards are weighed
//   - the verdict on a move and the one line its player sees (decision E)
//   - the DM's "> Do: yards" line: a sprint's yards, the yards kept on the token, the answers (decision F)
// Campaign-neutral: no scene, actor or player name here. Test: tools/test/move-limit.test.mjs.

export const BUILD = "move limit #115, a flier's height #214 2027-01-02, a summoned group's #176, a Move lost to an Oops! #199 2026-12-31, a Move paid for a Furious Assault #179, a vehicle's driver, a boat's #131 B3";   // bump on every change to move-limit.js or this file: the PC test reloads a login that runs another

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const r1 = (n) => Math.round(num(n) * 10) / 10;
const EPS = 0.05;                     // yards: a rounding crumb in a measured path is not a yard over

// ---------------------------------------------------------------- whose move is held (decisions A and B)
// A person's own hand in a Gamemaster window (Foundry 14's movement methods): a drag or the arrow keys.
export const HAND_METHODS = new Set(["dragging", "keyboard"]);
// m: {fight, battleMap, pc, gm, claude, ownPC, method}
//   fight: a fight is running on the map and the PC is on its tracker; battleMap: not a travel map, a town map or the
//   GM screen; pc: the token is a PC's, or a mount a PC rides; gm: this window's user is a Gamemaster; claude: the
//   hidden Claude login; ownPC: the PC is the one played from this Gamemaster window.
// -> "player" | "gm-own" | null (not held)
export function held(m) {
  if (!m?.fight || !m.battleMap || !m.pc) return null;
  if (m.method === "undo") return null;                    // an undo gives the yards back (Foundry takes the path out of its history)
  if (!m.gm) return "player";                               // a player's login: any way the move is made, a practice stand-in's too
  if (m.claude || !m.ownPC) return null;                    // the Gamemaster's hand is never held; code and tools are #110's
  return HAND_METHODS.has(m.method) ? "gm-own" : null;
}

// An undo stays what Foundry made it before the count was kept for the Round: good only for a move made since the
// tracker last stepped (a move, a blow, then the move taken back a Turn later would be a free step away).
// movedAt, stepAt: this window's clock at the PC's last move and at the tracker's last step (0: not seen here)
export const undoStale = ({ movedAt, stepAt } = {}) => !(num(movedAt) > 0 && num(movedAt) >= num(stepAt));
export const undoLine = (name) => `${name}'s move stands: the fight has moved on since it was made.`;

// ---------------------------------------------------------------- the limit (decision C)
// Yards count by their length and the movement action they were made by, never by Foundry's own "cost": the WFRP4e
// system's ruler reads climb and swim as half, a crawl as half Movement and flight as the Flight rating, Foundry
// prices a climbed or crawled yard double on top of that, and it prices a move in a window that has not drawn the map
// at nothing (v14.370 token.mjs). So a yard is weighed here, the same in every window.
const FREE = new Set(["displace"]);   // a shove by an effect, not the fighter's own movement
// Who flies (Core p. 339, #214): height decides, never the action, since the system offers "fly" only to a token whose OWN
// actor has Flight, so never to a rider's. flight: the mover's rating now (0: none, or it cannot); up: it is off the ground.
// A flier still on the ground has the action Foundry gives it, and "fly" there is a walk.
export function actionAt(action, { flight = 0, up = false } = {}) {
  const act = String(action ?? "walk").toLowerCase();
  if (!(num(flight) > 0) || FREE.has(act)) return act;
  return up ? "fly" : act === "fly" ? "walk" : act;
}
// How far the fighter may go in a Round by one movement action alone.
// a: npc-rules.js allowance() of the mover (the mount's, for a mounted PC); o: {amphibious}
export function reachOf(a, action = "walk", o = {}) {
  if (!a || a.move === "none") return 0;
  if (a.move === "stand") return num(a.walk);              // Prone or at 0 Wounds: a crawl, whatever is picked
  const act = String(action ?? "walk").toLowerCase(), run = num(a.run);
  if (act === "fly" && num(a.fly) > 0) return num(a.fly);
  if (act === "climb" || (act === "swim" && !o.amphibious)) return run / 2;
  if (act === "crawl") return num(a.crawl);
  return run;
}
// o: {action, amphibious, bonus, paid}: action is Foundry's movement action for the move (walk | fly | swim | crawl | climb |
// blink | ...); bonus the yards the DM gave this Round, in Run yards; paid: the Move went on a Furious Assault (#179), so
// only the yards the DM gave are left
// -> {limit, base, bonus, why}: yards for the Round by that action; why names the Condition that stops all movement
export function limitOf(a, o = {}) {
  if (!a || a.move === "none") {
    const why = String(a?.notes?.[0] ?? "").split(":")[0].trim() || null;
    return { limit: 0, base: 0, bonus: 0, why };
  }
  const base = reachOf(a, o.action, o), whole = reachOf(a, "walk", o);
  const bonus = whole > 0 ? Math.max(0, num(o.bonus)) * Math.min(1, base / whole) : 0;   // yards given are Run yards: half as many climbed, no more flown
  if (o.paid) return { limit: r1(bonus), base: 0, bonus: r1(bonus), why: PAID_WHY };
  return { limit: r1(base + bonus), base: r1(base), bonus: r1(bonus), why: null };
}
export const PAID_WHY = "the Move went on a Furious Assault, Core p. 138";
// The yards a path has used, told in yards of one movement action (o.action): each leg {yards, action} takes the share
// of the Round its own action gives it (8 yd walked of a Run of 16 is half the Round, and so is 4 yd climbed).
export function yardsIn(legs, a, o = {}) {
  const base = reachOf(a, o.action, o);
  let sum = 0;
  for (const l of legs ?? []) {
    const act = String(l?.action ?? "walk").toLowerCase(), yards = Math.max(0, num(l?.yards));
    if (FREE.has(act) || !yards) continue;
    const reach = reachOf(a, act, o);
    sum += base > 0 && reach > 0 ? yards * (base / reach) : yards;   // a fighter who cannot move: any yard is a yard too many
  }
  return sum;
}

// ---------------------------------------------------------------- the verdict (decision E)
// v: {name, limit, spent, pending, why}: spent the yards moved since the fighter's own Turn began, pending this move's
// -> {ok: true, left} | {ok: false, left, line}: left the yards still open (after the move, when it goes through)
export function verdict(v) {
  const limit = num(v?.limit), spent = Math.max(0, num(v?.spent)), pending = Math.max(0, num(v?.pending));
  if (pending <= EPS) return { ok: true, left: r1(Math.max(0, limit - spent)) };
  if (spent + pending <= limit + EPS) return { ok: true, left: r1(Math.max(0, limit - spent - pending)) };
  const left = r1(Math.max(0, limit - spent));
  let line;
  if (limit <= 0 && v?.why) line = `${v.name} cannot move this Turn (${v.why}).`;
  else if (left <= EPS) line = `${v.name} can move no farther this Round (${r1(spent)} of ${r1(limit)} yd moved).`;
  else line = `That is too far: ${v.name} has ${left} yd of movement left this Round (${r1(spent)} of ${r1(limit)} yd moved).`;
  return { ok: false, left, line };
}

// ---------------------------------------------------------------- the DM's "> Do: yards" line (decision F)
// Running (Core p. 165): the Action, an Average (+20) Athletics Test, "you sprint your Run movement + SL in yards",
// on top of the Move. The book's example: Move 4 and -2 SL sprints 14.
export const sprintYards = (run, sl) => Math.max(0, num(run) + Math.trunc(num(sl)));
// The yards given, kept on the token (flag world.malusMove {combat, bonus}) until its own next Turn starts.
export const FLAG = "malusMove";
export function bonusOf(flag, combatId) {
  return flag && combatId && flag.combat === combatId ? Math.max(0, num(flag.bonus)) : 0;
}
// what the Round's flag holds already, for this fight only: a new count beside the others
const kept = (flag, combatId) => (flag && combatId && flag.combat === combatId ? flag : {});
export function bonusAfter(flag, combatId, add) {
  return { ...kept(flag, combatId), combat: combatId, bonus: r1(bonusOf(flag, combatId) + Math.max(0, num(add))) };
}
// ---------------------------------------------------------------- aboard a vehicle and driving one (#131)
// carried: yards of the recorded path that were the vehicle's, not the fighter's own steps. drove: {yards the vehicle went
// this Round, share: of the driver's Round (a Run is the whole of it), test: why a Drive test was asked | null}
// stood: it used its Move to stand up (a summoned group's button, #176)
export const stoodOf = (flag, combatId) => kept(flag, combatId).stood === true;
export const stoodAfter = (flag, combatId) => ({ ...kept(flag, combatId), combat: combatId, bonus: bonusOf(flag, combatId), stood: true });
export const carriedOf = (flag, combatId) => Math.max(0, num(kept(flag, combatId).carried));
export const carriedAfter = (flag, combatId, yards) => ({ ...kept(flag, combatId), combat: combatId, bonus: bonusOf(flag, combatId), carried: r1(carriedOf(flag, combatId) + Math.max(0, num(yards))) });
export function droveOf(flag, combatId) {
  const d = kept(flag, combatId).drove ?? {};
  return { yards: Math.max(0, num(d.yards)), share: Math.max(0, num(d.share)), test: d.test ?? null };
}
export const droveAfter = (flag, combatId, drove) => ({ ...kept(flag, combatId), combat: combatId, bonus: bonusOf(flag, combatId), drove: { yards: r1(drove.yards), share: Math.round(num(drove.share) * 1000) / 1000, test: drove.test ?? null } });
// ---------------------------------------------------------------- the Move as a price (Furious Assault, Core p. 138, #179)
// paid: this Round's Move is given away, until the fighter's next Turn clears the flag. An NPC's token carries it too.
export const paidOf = (flag, combatId) => !!kept(flag, combatId).paid;
export const paidAfter = (flag, combatId) => ({ ...kept(flag, combatId), combat: combatId, bonus: bonusOf(flag, combatId), paid: true });
// Is the Move still whole, to be given? a: the mover's allowance; legs: its path since its Turn began; carried: yards of it
// a vehicle made; drove: what it drove; tally: yards code walked an NPC this Turn
export function moveWhole({ a, legs = [], carried = 0, drove = 0, tally = 0, paid = false } = {}) {
  if (paid || !a || ["none", "flee"].includes(a.move) || !(num(a.run) > 0)) return false;   // held fast; or Broken, whose Move must run away
  const gone = legs.reduce((n, l) => n + (FREE.has(String(l?.action ?? "walk").toLowerCase()) ? 0 : Math.max(0, num(l?.yards))), 0);
  return gone - num(carried) <= EPS && !(num(drove) > 0) && !(num(tally) > 0);
}
const sl = (n) => `${n < 0 ? "-" : "+"} ${Math.abs(n)} SL`;
export function gaveLine({ name, yards, sprint = null, run = null, left }) {
  const how = sprint === null || sprint === undefined ? "" : ` (a sprint: Run ${r1(run)} ${sl(Math.trunc(num(sprint)))})`;
  return `ok: ${name} may move ${r1(yards)} yd more this Round${how}; ${r1(left)} yd left`;
}
export const againLine = ({ name, limit }) => `ok: ${name}'s movement this Round is counted from nothing again (${r1(limit)} yd)`;
