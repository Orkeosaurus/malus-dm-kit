// Malus Narrator: a player's character cannot be moved past its combat move, the pure half (issue #115; brief
// project-files/briefs/combat-move-limit.md). No Foundry: move-limit.js passes everything in.
//   - whose move is held (decisions A and B)
//   - the limit: the fighter's allowance (npc-rules.js allowance(): Core p. 165, the Conditions pp. 167-169), by the
//     movement action picked, plus yards the DM gave this Round (decisions C and F)
//   - the verdict on a move and the one line its player sees (decision E)
//   - the DM's "> Do: yards" line: a sprint's yards, the yards kept on the token, the answers (decision F)
// Campaign-neutral: no scene, actor or player name here. Test: tools/test/move-limit.test.mjs.

export const BUILD = "move limit #115 2026-12-17 r1";   // bump on every change to move-limit.js or this file: the PC test reloads a login that runs another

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

// ---------------------------------------------------------------- the limit (decision C)
// a: npc-rules.js allowance() of the mover (the mount's, for a mounted PC); o: {action, amphibious, bonus}
//   action: Foundry's movement action for the move (walk | fly | swim | crawl | climb | blink | ...), as the WFRP4e
//   system's own ruler reads it: climb and swim half, swim whole for Amphibious, crawl half Movement, fly the Flight rating
// -> {limit, base, bonus, why}: yards for the Round; why names the Condition that stops all movement
export function limitOf(a, o = {}) {
  if (!a || a.move === "none") {
    const why = String(a?.notes?.[0] ?? "").split(":")[0].trim() || null;
    return { limit: 0, base: 0, bonus: 0, why };
  }
  const action = String(o.action ?? "walk").toLowerCase();
  let base = num(a.run);
  if (a.move === "stand") base = num(a.walk);              // Prone or at 0 Wounds: a crawl, whatever is picked
  else if (action === "fly" && num(a.fly) > 0) base = num(a.fly);
  else if (action === "climb" || (action === "swim" && !o.amphibious)) base = num(a.run) / 2;
  else if (action === "crawl") base = num(a.crawl);
  const bonus = Math.max(0, num(o.bonus));
  return { limit: r1(base + bonus), base: r1(base), bonus: r1(bonus), why: null };
}

// how far a section of path counts (Foundry's {cost, distance}, in the scene's yards): its cost, which is its length
// unless the ground makes it dearer or the move is a displacement (0); its length where Foundry has no cost for it
export function yardsOf(section) {
  if (!section) return 0;
  const c = Number(section.cost);
  return Math.max(0, Number.isFinite(c) && section.cost !== null && section.cost !== undefined ? c : num(section.distance));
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
export function bonusAfter(flag, combatId, add) {
  return { combat: combatId, bonus: r1(bonusOf(flag, combatId) + Math.max(0, num(add))) };
}
const sl = (n) => `${n < 0 ? "-" : "+"} ${Math.abs(n)} SL`;
export function gaveLine({ name, yards, sprint = null, run = null, left }) {
  const how = sprint === null || sprint === undefined ? "" : ` (a sprint: Run ${r1(run)} ${sl(Math.trunc(num(sprint)))})`;
  return `ok: ${name} may move ${r1(yards)} yd more this Round${how}; ${r1(left)} yd left`;
}
export const againLine = ({ name, limit }) => `ok: ${name}'s movement this Round is counted from nothing again (${r1(limit)} yd)`;
