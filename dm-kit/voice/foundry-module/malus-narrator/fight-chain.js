// Fights by code (fight.js), a part: A second blow in the same Turn: Deathblow (Core p. 160), Dual Wielder's second strike (Core p. 136),
// with one weapon that bears a Rune of Fury too (#179), and a player's that no rule gives, stopped before its dice (#200).
// Furious Assault's extra attack: fight-furious.js.
// fight.js holds the map of the parts and passes on what other files import.
import { secondRoll, secondOpen, secondNote, secondAfter, secondDown, advantageBack, furyRune } from "./two-weapon-engine.js";   // two-weapon fighting (#122)
import { paysItsWay } from "./fight-area.js";
import { furiousPays, furiousTest } from "./fight-furious.js";
import { normName, tokenNamed } from "./fight-lines.js";
import { deathblowWhy, deathblowStep } from "./fight-rules.js";
import { wounds, isDown, isOut, isPCActor, fightOn, spentAction, sizeNum, hasTrait, WANT_MS, G, localized, MOD, advOf, engineRunning, openHandler, tokenOf, playersScene, until,
  isRanged, lineOf, lostAction, markOwn, ownMark, modeOf, F } from "./fight-table.js";
import { deathblowNote, ownSecondText, ownSecondLine, stunnedText, stunnedLine, unloaded } from "./fight-words.js";
import { whirlOpen } from "./fight-whirl.js";
import { press } from "./table.js";   // a player's window tells the table's (#135)

// -------- Deathblow: each melee attack in a fight is a step of its attacker's Turn (deathblowStep), kept here on the table
// GM by the fight's Round and Turn. -> the line's words, or ""
const chains = new Map();     // "<combat>|<round>|<combatant whose Turn>|<attacker token>" -> deathblowStep's record
export function deathblow({ scene, atk, def, f, attackerTokenId, defenderTokenId, deadByCrit = false, paid = false }) {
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
  const step = deathblowStep(chains.get(key) ?? null, { wsb, defender: defenderTokenId ?? null, why, paid });
  chains.set(key, step.chain);
  if (isPCActor(atk)) markOwn(c, attackerTokenId, "deathblow", step.chain.started && !step.chain.ended && step.chain.left > 0 ? c.round || 1 : null);
  if (paid && !why && step.chain.started && !step.chain.ended && step.left > 0) return `${f.attacker}'s Deathblow is still open: ${step.left} of ${wsb} left this Turn.`;
  return deathblowNote({ attacker: f.attacker, defender: f.defender, pc: isPCActor(atk), wsb, step });
}

// The DM's "> Attack:" for a foe whose Action this Round is made (#141: in a rehearsal both foes of a fight struck twice in one
// Round, from lines played late and a tracker that had not moved on). -> the attacker's name when it is refused, else null. No
// second Action: a free attack, Dual Wielder's second strike, a Furious Assault, a Deathblow still open, a blow a rule gives
// ("extra"), a vehicle's, one paid for in Advantage (a Bite, a Tail Attack, a Breath: #178; fight-area.js refuses it when it
// cannot pay).
export function secondAction(a, scene) {
  if (!a || a.free || a.second || a.furious || a.extra || a.ram) return null;
  const c = fightOn(scene), toks = scene?.tokens?.contents ?? [...(scene?.tokens ?? [])], td = c ? tokenNamed(toks, a.attacker) : null;
  if (!td?.actor || isPCActor(td.actor) || !spentAction(c, td.id) || paysItsWay(a, td.actor)) return null;
  const chain = chains.get(`${c.id}|${c.round}|${c.combatant?.id ?? c.turn}|${td.id}`), open = chain?.started && !chain.ended && chain.left > 0;
  return open && !chain.struck.includes(tokenNamed(toks, a.target)?.id) ? null : td.name;   // (a Deathblow never takes the same one twice)
}

// A player character's second attack in one Round, or any while Stunned, is stopped before its dice (#200; Dustin, 2026-12-31: "Stop it before the dice"):
// in the second practice night a shot misfired, and the unarmed attack rolled after it was fought in full. panel.js asks here, in
// the window that rolls, before the system sets the attack up. Through goes what a rule gives: the DM's "free" or "extra" on the
// line that offers it, Dual Wielder's second strike, a Deathblow still open, a touch that belongs to a spell, a defence. A
// Fortune reroll never comes this way, nor does a click on an empty weapon, which is its reload. A Furious Assault goes by its
// own button or the DM's line, where it is paid for (fight-furious.js, #179). Whether a Frenzy is on, code does not know: with
// it on the sheet a melee attack is let through.
// The hidden Claude login plays nobody: its build tests roll a player's attacks one after another (F.stopHere: the test of this).
// offer: the DM's line it answers; second: Dual Wielder's second strike or a Furious Assault. -> null, or {player, dm: the words for each, key: one a Round, tokenId}
export function ownSecond(actor, item, { offer = null, second = false, touch = false } = {}) {
  if (!engineRunning() || !isPCActor(actor) || offer?.free || offer?.extra || second || touch || unloaded(item)) return null;
  if (G().user?.name === "Claude" && !F.stopHere) return null;
  if (openHandler(actor.flags?.oppose?.opposeMessageId)) return null;   // it is their defence
  const td = tokenOf(actor, globalThis.canvas?.scene ?? playersScene()), c = td ? fightOn(td.parent) : null;
  if (!c) return null;
  const round = c.round || 1;
  // (Stunned: no Action on their Turn, the first as little as the second; it ends by its test at the Round's end: #235)
  if (actor.hasCondition?.("stunned")) return { player: stunnedText(td.name), dm: stunnedLine(td.name, item?.name), key: `${c.id}:${round}:${td.id}:stunned`, tokenId: td.id };
  if (!spentAction(c, td.id)) return null;
  const lost = lostAction(c, td.id), melee = !isRanged(item);
  if (!lost && ownMark(c, td.id, "deathblow") === round) return null;
  const own = [...(actor.itemTypes?.talent ?? []), ...(actor.itemTypes?.trait ?? []), ...(actor.itemTypes?.psychology ?? [])];
  if (!lost && melee && own.some((i) => /^frenzy\b/i.test(String(i.name ?? "")))) return null;
  return { player: ownSecondText(td.name, { lost, furious: furiousPays(actor, td).length > 0 }), dm: ownSecondLine(td.name, item?.name, { lost }), key: `${c.id}:${round}:${td.id}`, tokenId: td.id };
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
export const duals = new Map();      // attacker token id -> {turn, at, roll, crit, gained, used, weapon, ranged, rune, first: the token it hit}
export const DUAL_FLAG = "dualWielder";
export const turnKey = (c) => `${c.id}|${c.round}|${c.combatant?.id ?? c.turn}`;
export const turnKeyOf = (own) => turnKey({ id: own.combat, round: own.round, combatant: { id: own.who } });   // own: late-spend.js turnOf
// has the tracker moved on since the Turn an attack was made in? (a hit that Fortune made of a miss told before)
export function movedOn(scene, own) { const c = fightOn(scene); return !!c && !!own && own.combat === c.id && turnKeyOf(own) !== turnKey(c); }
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
// Who a second strike may go at (#221): the foes still up, in reach of a weapon for close combat. The one the first strike hit
// counts as a foe whatever side its token is on. Where code cannot tell (no npc.js) everyone up counts
const struckDown = (td) => (isPCActor(td?.actor) ? isOut(td) || !!td.actor.hasCondition?.("dead") : isDown(td));   // (a PC at 0 Wounds can still be struck)
function strikeable(td, { ranged = false, first = null } = {}) {
  const N = globalThis.MalusNPC;
  return [...(td?.parent?.tokens ?? [])].filter((o) => o.id !== td.id && !o.hidden && !struckDown(o) && (o.id === first || (N?.foes?.(td, o) ?? true))
    && (ranged || !N?.reachGap?.(td, o)));
}
// The card's Dual Wield button strikes whoever its player still points at, and that is the one the first strike just felled: no
// dice then, and the strike is still theirs (#221; panel.js, before the system sets it up). -> the words for them, or null
export function secondAtDown(actor, { targets = null } = {}) {
  if (!engineRunning() || !isPCActor(actor)) return null;
  const td = tokenOf(actor, globalThis.canvas?.scene ?? playersScene()), at = [...(targets ?? G().user?.targets ?? [])].map((x) => x?.document ?? x);
  const down = at.map((x) => td?.parent?.tokens?.get?.(x?.token ?? x?.id)).find((x) => x && struckDown(x));
  if (!down) return null;
  press("malusSecondDown", { actorUuid: actor.uuid, tokenId: td.id }, { what: "word of it" });
  return secondDown(down.name, strikeable(td, { ranged: isRanged(offhandOf(actor)) }).map((o) => o.name));
}
// ... the button put the second strike's -10 to defences on before it: off again while that strike is not made (the table's window)
export async function onSecondDown({ actorUuid, tokenId }) {
  const actor = globalThis.fromUuidSync?.(actorUuid), d = duals.get(tokenId);
  if (!actor || (d && thisTurn(d) && d.used)) return;   // (made already: the -10 is its own)
  await until(() => actor.hasSystemEffect?.("dualwielder"), 1500);
  if (actor.hasSystemEffect?.("dualwielder")) await actor.removeSystemEffect?.("dualwielder");
}
// Has the one whose turn it is a blow still to come that their hit opened? Then the turn stays theirs (hands.js turnOver, #195)
// -> "second" (Dual Wielder's), "furious" (#179), "whirl" (a Whirlwind of Death that waits for the DM's pick, #178) or null
export function strikeToCome(c, tokenId) {
  const d = duals.get(tokenId), cb = lineOf(c, tokenId);
  if (d?.turn && d.turn === turnKey(c) && !d.used && strikeable(cb?.token, d).length) return "second";
  if (whirlOpen(tokenId)) return "whirl";
  return cb?.actor && furiousPays(cb.actor, cb.token).length ? "furious" : null;
}
export const dualName = () => localized("NAME.DualWielder", "Dual Wielder");
// the weapon in hand that bears a Rune of Fury (#179): it counts as two, one in each hand
export const runedOf = (actor) => (actor?.itemTypes?.weapon ?? []).filter((w) => w.system?.isEquipped && furyRune(w));
// Has it Dual Wielder? The rune gives it, on the sheet or not (a weapon that came already equipped put no talent there)
export const dualWields = (actor) => !!actor?.has?.(dualName(), "talent") || runedOf(actor).length > 0;
// the weapon in the secondary hand: the named one (null when it is not there), else the first, as the system's Dual Wield
// button picks it. A runed weapon is in that hand too, after any that is there by itself
export function offhandOf(actor, name = null) {
  const held = (actor?.itemTypes?.weapon ?? []).filter((w) => w.system?.offhand?.value && w.system?.isEquipped);
  const ws = [...held, ...runedOf(actor).filter((w) => !held.includes(w))];
  if (!name) return ws[0] ?? null;
  return ws.find((w) => normName(w.name) === normName(name)) ?? ws.find((w) => normName(w.name).startsWith(normName(name))) ?? null;
}
// The mark that draws the card's Dual Wield button (every window, as the roll is made). The rune's script puts it on every
// roll with its weapon: not on a second strike, which opens no third, nor with no weapon for the other hand (#179). A
// Furious Assault is not the Action Dual Wielder speaks of ("for your Action"): it opens none, and the one open stays open.
// Nor on a Whirlwind of Death, which allows no other special attack (#178).
export function dualMark(test) {
  const r = test?.result, o = test?.options ?? test?.preData?.options ?? {}, runed = runedOf(test?.actor);
  if (!r) return;
  if (o.dualWieldOffhand || o.whirlwind || furiousTest(test)) { if (r.canDualWield) r.canDualWield = false; return; }
  if (r.canDualWield) r.canDualWield = runed.length > 0 || (test.actor?.itemTypes?.weapon ?? []).some((w) => w.system?.offhand?.value);
  // the runed weapon itself is in the off hand and this strike is the other hand's: the talent it gives may not be on the sheet
  else if (runed.some((w) => w.system?.offhand?.value) && test.item?.type === "weapon" && !test.item.system?.offhand?.value && !test.actor.noOffhand && !test.context?.edited) r.canDualWield = true;
}
// After an attack's Advantage moved (settle): keep a hit that opens a second strike, and put its words on the hit's line, an
// NPC's or a PC's; on a second strike, take back the first strike's Advantage when it missed, and say its -10 to defences.
// struck: the id of the token it hit. late: movedOn. The record's Turn is the tracker's as the hit is told, so a late hit's stands until the tracker's next step.
export async function dualStrike(r, { A, atk, f, scene, late = false, struck = null }) {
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
  // (nobody left in reach: none is offered and nobody waits; the record stays, for one who steps up to another this Turn)
  const note = (d) => {
    const td = scene?.tokens?.get?.(tokenId), foes = strikeable(td, d), first = scene?.tokens?.get?.(d.first);
    if (td && !foes.length) return;
    f.notes.push(secondNote({ attacker: f.attacker, weapon: d.weapon, roll: d.roll, crit: d.crit, rune: d.rune, pc: isPCActor(atk), late,
      down: first && struckDown(first) ? first.name : null, foes: foes.map((o) => o.name) }));
  };
  // an attack between the two: the extra one (#179), or a trait's, a Bite paid for beside the Action (#178)
  if (furiousTest(A) || A.item?.type === "trait") { if (dualLive(duals.get(tokenId))) note(duals.get(tokenId)); return; }
  duals.delete(tokenId);
  if (!secondOpen({ canDualWield: !!A.result?.canDualWield, hit, free: !!r.free, stray: !!r.stray })) return;
  const weapon2 = offhandOf(atk);
  if (!weapon2) return;
  // a Critical first strike: the Critical table's roll is the second's (settle rolls the attack's own Critical first; one
  // turned by Critical Deflection or not rolled leaves the reversed roll)
  const c0 = A.result?.critical && !f.hit?.unknown ? f.crits[0] : null;
  const critRoll = c0 && !c0.deflected && !c0.error ? (c0.roll ?? null) : null;
  const gained = r.adv.filter((x) => x.uuid === atk.uuid).reduce((n, x) => n + Math.max(0, x.after - x.before), 0);
  const d = { turn: turnOf(scene), at: Date.now(), roll: secondRoll({ roll: A.result?.roll, critRoll }), crit: critRoll != null, gained, used: false,
    weapon: weapon2.name, ranged: isRanged(weapon2), rune: !weapon2.system?.offhand?.value, first: struck };
  duals.set(tokenId, d);
  if (gained) try { await atk.setFlag(MOD, DUAL_FLAG, { turn: d.turn, at: d.at, gained }); } catch (e) { console.warn("Malus fight | Dual Wielder flag", e); }
  note(d);   // a PC's is their player's button: the DM hears that their Turn waits for it, and code does not move on (#195)
}
