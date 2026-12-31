// Fights by code (fight.js), a part: A second blow in the same Turn: Deathblow (Core p. 160), Dual Wielder's second strike (Core p. 136), and a player's that no rule gives, stopped before its dice (#200).
// fight.js holds the map of the parts and passes on what other files import.
import { secondRoll, secondOpen, secondNote, secondNotePC, secondAfter, advantageBack } from "./two-weapon-engine.js";   // two-weapon fighting (#122)
import { normName, tokenNamed } from "./fight-lines.js";
import { deathblowWhy, deathblowStep } from "./fight-rules.js";
import { wounds, isPCActor, fightOn, spentAction, sizeNum, hasTrait, WANT_MS, G, localized, MOD, advOf, engineRunning, openHandler, tokenOf, playersScene,
  isRanged, lostAction, markOwn, ownMark, modeOf, F } from "./fight-table.js";
import { deathblowNote, ownSecondText, ownSecondLine, unloaded } from "./fight-words.js";
import { press } from "./table.js";   // a player's window tells the table's (#135)

// -------- Deathblow: each melee attack in a fight is a step of its attacker's Turn (deathblowStep), kept here on the table
// GM by the fight's Round and Turn. -> the line's words, or ""
const chains = new Map();     // "<combat>|<round>|<combatant whose Turn>|<attacker token>" -> deathblowStep's record
export function deathblow({ scene, atk, def, f, attackerTokenId, defenderTokenId, deadByCrit = false }) {
  const c = fightOn(scene);
  if (!c || !atk || !attackerTokenId) return "";
  const turn = `${c.id}|${c.round}|${c.combatant?.id ?? c.turn}|`;   // by combatant: an add or remove on the tracker shifts the index
  const key = `${turn}${attackerTokenId}`;
  for (const k of chains.keys()) if (!k.startsWith(turn)) chains.delete(k);   // an earlier Turn's
  const hit = f.winner === "attacker" && !!f.hit && !f.hit.unknown;
  const dead = !!def?.hasCondition?.("dead") || deadByCrit;
  const sa = sizeNum(atk), sd = sizeNum(def);
  const why = deathblowWhy({ melee: true, hit, before: f.hit?.before, max: Number(def?.system?.status?.wounds?.max ?? 0), after: wounds(def), dead,
    swarm: hasTrait(atk, /^swarm\b/i), larger: Number.isFinite(sa) && Number.isFinite(sd) && sa > sd });
  const wsb = Number(atk.system?.characteristics?.ws?.bonus ?? 0);
  const step = deathblowStep(chains.get(key) ?? null, { wsb, defender: defenderTokenId ?? null, why });
  chains.set(key, step.chain);
  if (isPCActor(atk)) markOwn(c, attackerTokenId, "deathblow", step.chain.started && !step.chain.ended && step.chain.left > 0 ? c.round || 1 : null);
  return deathblowNote({ attacker: f.attacker, defender: f.defender, pc: isPCActor(atk), wsb, step });
}

// The DM's "> Attack:" for a foe whose Action this Round is made (#141: in a rehearsal both foes of a fight struck twice in one
// Round, from lines played late and a tracker that had not moved on). -> the attacker's name when it is refused, else null. No
// second Action: a free attack, Dual Wielder's second strike, a Deathblow still open, a blow a rule gives ("extra"), a vehicle's.
export function secondAction(a, scene) {
  if (!a || a.free || a.second || a.extra || a.ram) return null;
  const c = fightOn(scene), toks = scene?.tokens?.contents ?? [...(scene?.tokens ?? [])], td = c ? tokenNamed(toks, a.attacker) : null;
  if (!td?.actor || isPCActor(td.actor) || !spentAction(c, td.id)) return null;
  const chain = chains.get(`${c.id}|${c.round}|${c.combatant?.id ?? c.turn}|${td.id}`), open = chain?.started && !chain.ended && chain.left > 0;
  return open && !chain.struck.includes(tokenNamed(toks, a.target)?.id) ? null : td.name;   // (a Deathblow never takes the same one twice)
}

// A player character's second attack in one Round is stopped before its dice (#200; Dustin, 2026-12-31: "Stop it before the dice"):
// in the second practice night a shot misfired, and the unarmed attack rolled after it was fought in full. panel.js asks here, in
// the window that rolls, before the system sets the attack up. Through goes what a rule gives: the DM's "free" or "extra" on the
// line that offers it, Dual Wielder's second strike, a Deathblow still open, a touch that belongs to a spell, a defence. A
// Fortune reroll never comes this way, nor does a click on an empty weapon, which is its reload. Whether a Frenzy is on, and
// whether Furious Assault is paid for, code does not know: with either on the sheet a melee attack is let through.
// The hidden Claude login plays nobody: its build tests roll a player's attacks one after another (F.stopHere: the test of this).
// offer: the DM's line it answers. -> null, or {player, dm: the words for each, key: one a Round, tokenId}
export function ownSecond(actor, item, { offer = null, second = false, touch = false } = {}) {
  if (!engineRunning() || !isPCActor(actor) || offer?.free || offer?.extra || second || touch || unloaded(item)) return null;
  if (G().user?.name === "Claude" && !F.stopHere) return null;
  if (openHandler(actor.flags?.oppose?.opposeMessageId)) return null;   // it is their defence
  const td = tokenOf(actor, globalThis.canvas?.scene ?? playersScene()), c = td ? fightOn(td.parent) : null;
  if (!c || !spentAction(c, td.id)) return null;
  const round = c.round || 1, lost = lostAction(c, td.id), melee = !isRanged(item);
  if (!lost && ownMark(c, td.id, "deathblow") === round) return null;
  const own = [...(actor.itemTypes?.talent ?? []), ...(actor.itemTypes?.trait ?? []), ...(actor.itemTypes?.psychology ?? [])];
  if (!lost && melee && own.some((i) => /^(?:frenzy|furious assault)\b/i.test(String(i.name ?? "")))) return null;
  return { player: ownSecondText(td.name, { lost }), dm: ownSecondLine(td.name, item?.name, { lost }), key: `${c.id}:${round}:${td.id}`, tokenId: td.id };
}
// ... and the DM is told, on its next prompt, by the table's window: once a Round, however often they press
const stoppedSaid = new Set();
export function tellStopped(no, scene = null) { press("malusStopped", { line: no.dm, key: no.key, mode: modeOf(scene) }, { what: "word of it" }); }
export function onStopped({ line, key, mode }) {
  if (stoppedSaid.has(key)) return;
  stoppedSaid.add(key);
  globalThis.DMHelperWatch?.say?.(line, mode);
}

// -------- Dual Wielder (Core p. 136, #122; pure parts in two-weapon-engine.js): a hit that opens a second strike is kept
// here on the table GM by its attacker's token, for that Turn of the fight (outside a fight, WANT_MS). An NPC's line says
// so, and "> Attack: <NPC> on <token>, second strike" takes it once with the system's own off-hand roll (offhandReverse,
// as its card's Dual Wield button does for a PC's player). Either way the second strike's result settles here too. The
// Advantage the first strike gave goes on the attacker's actor too (flag DUAL_FLAG), so that the second strike's roll
// leaves it out in whichever window it is set up (a PC's is in its player's).
export const duals = new Map();      // attacker token id -> {turn, at, roll, crit, gained, used}
export const DUAL_FLAG = "dualWielder";
const turnKey = (c) => `${c.id}|${c.round}|${c.combatant?.id ?? c.turn}`;
const turnOf = (scene) => { const c = fightOn(scene); return c ? turnKey(c) : null; };
// a first strike's record (here, or the flag on its actor) stands for the Turn of the fight it was made in (the fight's
// id leads the key, so any window can check it), or outside a fight WANT_MS
export function thisTurn(d) {
  if (!d) return false;
  if (!d.turn) return Date.now() - (Number(d.at) || 0) < WANT_MS;
  const c = G().combats?.get?.(String(d.turn).split("|")[0]);
  return !!c && turnKey(c) === d.turn;
}
export const dualLive = (d) => thisTurn(d) && !d.used;
// Has the one whose turn it is a second strike still to come? Then the turn stays theirs (hands.js turnOver, #195)
export const strikeToCome = (c, tokenId) => { const d = duals.get(tokenId); return !!d?.turn && d.turn === turnKey(c) && !d.used; };
export const dualName = () => localized("NAME.DualWielder", "Dual Wielder");
// the weapon in the secondary hand: the named one (null when it is not there), else the first, as the system's Dual Wield
// button picks it
export function offhandOf(actor, name = null) {
  const ws = (actor?.itemTypes?.weapon ?? []).filter((w) => w.system?.offhand?.value && w.system?.isEquipped);
  if (!name) return ws[0] ?? null;
  return ws.find((w) => normName(w.name) === normName(name)) ?? ws.find((w) => normName(w.name).startsWith(normName(name))) ?? null;
}
// After an attack's Advantage moved (settle): keep a hit that opens a second strike, and put its words on an NPC's line;
// on a second strike, take back the first strike's Advantage when it missed, and say its -10 to defences.
export async function dualStrike(r, { A, atk, f, scene }) {
  const tokenId = A.context?.speaker?.token ?? null;
  if (!tokenId || !atk) return;
  const hit = f.winner === "attacker" && !f.failedShot && !!f.hit;
  if (A.options?.dualWieldOffhand ?? A.preData?.options?.dualWieldOffhand) {
    // the record stays (used) for a Fortune reroll's settle of this same second strike
    const d = duals.get(tokenId), flag = atk.flags?.[MOD]?.[DUAL_FLAG];
    const first = thisTurn(d) ? d : thisTurn(flag) ? flag : null;
    if (d) d.used = true;
    if (flag) try { await atk.unsetFlag(MOD, DUAL_FLAG); } catch (e) { console.warn("Malus fight | Dual Wielder flag", e); }
    const now = advOf(atk), back = advantageBack({ hit, gained: first?.gained ?? 0, now });
    if (back) { await atk.setAdvantage(now - back); r.adv.push({ uuid: atk.uuid, before: now, after: advOf(atk) }); }
    f.notes.push(secondAfter({ attacker: f.attacker, hit, tookBack: back }));
    return;
  }
  duals.delete(tokenId);
  if (!secondOpen({ canDualWield: !!A.result?.canDualWield, hit, free: !!r.free, stray: !!r.stray })) return;
  const weapon2 = offhandOf(atk);
  if (!weapon2) return;
  // a Critical first strike: the Critical table's roll is the second's (settle rolls the attack's own Critical first; one
  // turned by Critical Deflection or not rolled leaves the reversed roll)
  const c0 = A.result?.critical && !f.hit?.unknown ? f.crits[0] : null;
  const critRoll = c0 && !c0.deflected && !c0.error ? (c0.roll ?? null) : null;
  const gained = r.adv.filter((x) => x.uuid === atk.uuid).reduce((n, x) => n + Math.max(0, x.after - x.before), 0);
  const d = { turn: turnOf(scene), at: Date.now(), roll: secondRoll({ roll: A.result?.roll, critRoll }), crit: critRoll != null, gained, used: false };
  duals.set(tokenId, d);
  if (gained) try { await atk.setFlag(MOD, DUAL_FLAG, { turn: d.turn, at: d.at, gained }); } catch (e) { console.warn("Malus fight | Dual Wielder flag", e); }
  // (the note also keeps the blow from being a routine one, after which code would pass the turn on: a PC's strike came on a foe's turn, #195)
  f.notes.push(isPCActor(atk) ? secondNotePC({ attacker: f.attacker, weapon: weapon2.name }) : secondNote({ attacker: f.attacker, weapon: weapon2.name, roll: d.roll, crit: d.crit }));
}
