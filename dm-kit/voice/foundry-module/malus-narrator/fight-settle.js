// Fights by code (fight.js), a part: An attack ends: the opposed result or the failed shot, applied once and told in one line.
// fight.js holds the map of the parts and passes on what other files import.
import { ablazeOnly, fireFacts, blastRating, isThrown, unusedBlast } from "./blast-engine.js";   // scatter #120, Blast #121
import { routineWhy, condKey, blowData } from "./blows-engine.js";   // routine blows told by code (#88), the sheet-rolled attack kept (#88 Build 2)
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { markLanded, markTurn, lateTurn, turnOf } from "./late-spend.js";   // a Fortune spend after the hit landed (#105), or after the attack's turn (#169)
import { doubleOf } from "./offers.js";       // a double on a Dodge (#203)
import { isLent } from "./party.js";                              // a creature a spell called up, lent to its player (#176)
import { sureHit } from "./vehicle-engine.js";   // a blow at a vehicle (#129)
import { areaMoves, areaOf, areasLetGo, besideAction, goesOut, isSpewed, leftOut, onceForAll, hitBesides, spewHarm, toldTogether, woundsBesides } from "./fight-area.js";   // an attack at more than one (#178)
import { afterHit } from "./fight-after.js";     // what the odd weapon does besides (#178)
import { clearStaleOppose, strayHit } from "./fight-attack.js";
import { strikeBlast, applyMisfire, misfireHolds, misfireWait, scatterShot, blastAt } from "./fight-blast.js";
import { deathblow, dualStrike, movedOn } from "./fight-chain.js";
import { furiousStep, furiousTest } from "./fight-furious.js";
import { moveAdvantage, undoAdvantage, critical, deaths, oopsOnce, atZero, failed } from "./fight-harm.js";
import { takeBackOops } from "./fight-oops.js";
import { locationName, lc } from "./fight-lines.js";
import { limitWords } from "./limits-engine.js";   // what the book's -30 and +60 took off a roll (#156)
import { luckHold, poolsOf, lateBack, turnBack, holdSay, lateSkill, holdEnd, waitEnd } from "./fight-luck.js";
import { meleeOthers } from "./fight-odds.js";
import { offer } from "./fight-offers.js";
import { condsNow } from "./fight-rounds.js";
import { DEAR_MS, holdFor, groupHit, parseApplied, locOfTable, advantageMoves, endSurprise, misfireOf, strayShot } from "./fight-rules.js";
import { nameOf, isRanged, G, wounds, fortuneOf, tbOf, isPCActor, isAttack, sceneOf, modeOf, rec, setFlag, targetTokenId, autoRoll, advOf, until, afterCrits,
  playersScene, sleep, tellDM, fightOn, afterBlow, endsTurn, harmStarts, applying, roundAndNext, withSheets, combatantOf, tokenFacts, rollerToken, noteOwn, told, isVehicle, isOut, recs, RUN, stopAt } from "./fight-table.js";
import { nerveNotes } from "./fight-nerve.js";
import { airAtZero, airHit, blowOf, coverCaught, critAtZero, driverOf, harmVehicle, noHarm, onTheVehicle, spared, tooSmall, vehicleCritical } from "./fight-vehicle.js";
import { whirlwindHits, whirled, whirlsLetGo } from "./fight-whirl.js";   // Whirlwind of Death (#178)
import { landsOn } from "./effects-sounds.js";   // what a blow meets where it lands, for its sound (#174)
import { resultLine, blastText, strayText, groupText, misfireAloneLine } from "./fight-words.js";

// Any failed combat Test that is a double is a Fumble (Core p. 160), a Dodge too: the system marks only an attack's and a parry's (#203)
const fumbled = (test) => !!test?.result?.fumble || doubleOf(test?.result) === "fumble";

// the facts of an opposed result, before anything is applied
function factsOf(ot) {
  const A = ot.attackerTest, D = ot.defenderTest, r = ot.result ?? {};
  const unopposed = !!D?.context?.unopposed;
  const t = (x) => ({ roll: x?.result?.roll, target: x?.result?.target, sl: Number(x?.result?.SL ?? 0), crit: !!x?.result?.critical, fumble: fumbled(x), held: limitWords(x) });
  const defName = unopposed ? nameOf(D?.actor) : (D?.context?.speaker?.alias ?? nameOf(D?.actor));
  return {
    attacker: A?.context?.speaker?.alias ?? nameOf(A?.actor), defender: defName, weapon: A?.item?.name ?? "", ranged: isRanged(A?.item),
    atk: t(A), def: unopposed ? null : { ...t(D), how: D?.item?.name ?? D?.context?.title ?? "a test" }, unopposed: null,
    winner: r.winner, diff: Number(r.differenceSL ?? 0), crits: [], oops: [], notes: [], advantage: {},
  };
}
// free: a free attack; near: a shot that a Melee skill could have opposed (Point Blank, or Engaged with the shooter)
export function unopposedWhy(actor, item, { free = false, stray = null, near = false } = {}) {
  if (stray) return "a stray shot: it was not aimed at them";
  if (free) return "a free attack";
  if (actor?.hasCondition?.("unconscious")) return "Unconscious";
  if (actor?.hasCondition?.("surprised")) return "Surprised";
  if (isRanged(item) && !near) return "no defence against a shot without a shield";
  return "no defence";
}

// the vehicle a blow was at: its token, or null for any other attack (#129). Its driver may have rolled the defence, and the
// system then takes them for the one who was hit: the harm is the vehicle's
const struckVehicle = (A, hid) => { const td = G().messages.get(hid)?.system?.opposedHandler?.target ?? null; return blowOf(A, td) ? td : null; };

// -------- a result (opposed message): hold for a PC's reroll if the rules give one, then settle
export async function onResult(msg) {
  const ot = msg.system?.opposedTest;
  const hid = msg.system?.handlerId;
  if (!ot || !hid || !isAttack(ot.attackerTest)) return;
  const r = rec(hid);
  waitEnd(r);
  r.mode ??= modeOf(sceneOf(ot.defenderTest?.context?.speaker) ?? sceneOf(ot.attackerTest?.context?.speaker));
  if (r.applied) {   // a reroll after the hit was applied: the first result stands, and the spend is given back (#105 B1)
    await setFlag(msg, { state: "late" });
    try { await msg.system.updateResultMessage?.("Applied once already by the DM Helper: this later result changes nothing."); } catch {}
    await lateBack(r, ot).catch((e) => console.warn("Malus fight | late spend", e));
    return;
  }
  const late = lateTurn(ot.attackerTest);
  if (late) {   // Fortune on an attack that missed in a turn long past: the miss stands, the spend is given back (#169)
    await setFlag(msg, { state: "late" });
    try { await msg.system.updateResultMessage?.("The turn this attack was made in has passed: this later result changes nothing."); } catch {}
    return turnBack(ot.attackerTest, late, r.mode).catch((e) => console.warn("Malus fight | late spend", e));
  }
  r.result = msg.id;
  clearTimeout(r.timer);
  try {   // for the hold guard and the failure line (#103): whose hit, and what the card says
    r.defTokenId = targetTokenId(hid) ?? ot.defenderTest?.context?.speaker?.token ?? r.defTokenId ?? null;
    r.defActorUuid = ot.defenderTest?.actor?.uuid ?? r.defActorUuid ?? null;
    r.card = cardFacts(ot);
  } catch {}
  await setFlag(G().messages.get(hid), { state: "pending", at: Date.now() });
  const vehicle = struckVehicle(ot.attackerTest, hid);
  let res = ot.result ?? {};
  if (vehicle) {
    r.defActorUuid = vehicle.actor.uuid;
    res = (await onTheVehicle(ot, vehicle)).result ?? {};
    if (r.card) Object.assign(r.card, { defender: vehicle.name, damage: res.damage?.value ?? null, loc: "vehicle" });
  }
  const D = ot.defenderTest;
  const burns = ablazeOnly(ot.attackerTest?.item);   // an Incendiary's hit: its Ablaze alone (#121)
  if (res.winner === "attacker" && (burns || (Number.isFinite(Number(res.damage?.value)) && res.damage?.value !== null))) {
    const def = D?.actor;
    // a kept greenskin leader who lost a defence and holds Fortune (nemesis traits #98 Build 2): the hit waits for the DM
    if (await luckHold(r, hid, ot)) return;
    // (a vehicle's driver has their Fortune to think of, no Wounds of their own)
    const crit = !vehicle && !!ot.attackerTest?.result?.critical && !whirled(ot.attackerTest);   // (a Whirlwind of Death's double is no Critical, #178)
    const ms = holdFor({ pcDefender: isPCActor(def), fortune: fortuneOf(def), crit,
      damage: burns || vehicle ? 0 : res.damage.value, tb: tbOf(def), wounds: wounds(def) });
    if (ms && !r.take) {
      // a reroll inside "Give me a moment" keeps the longer wait
      r.until = r.extended && r.until > Date.now() + ms ? r.until : Date.now() + ms;
      const loc = res.hitloc?.value;
      const canDeflect = crit && (def.physicalNonDamagedArmourAtLocation?.(loc)?.length ?? 0) > 0;
      // the facts the player's options note needs (options.js): the defence roll and the attack's SL and target
      const A = ot.attackerTest, dMsg = D && !D.context?.unopposed ? (D.message?.id ?? D.context?.messageId ?? null) : null;
      const used = D?.fortuneUsed ?? {};
      r.hitOffer = { handlerId: hid, actorUuid: def.uuid, loc: locationName(loc, vehicle?.actor ?? def), ...(vehicle ? { vehicle: vehicle.name } : {}), damage: res.damage?.value ?? null, ...fireOf(A), crit, canDeflect,
        dear: ms === DEAR_MS, atkSL: Number(A?.result?.SL ?? 0), atkTarget: Number(A?.result?.target ?? 0),
        def: dMsg ? { messageId: dMsg, failed: !!D.failed, sl: Number(D.result?.SL ?? 0), target: Number(D.result?.target ?? 0),
          canReroll: !!D.failed && !used.reroll, canAddSL: !used.SL } : null };
      offer({ hit: { ...r.hitOffer, until: r.until, extended: !!r.extended } });
      if (!r.held) holdSay(r, def, false, vehicle?.name);
      // what the PC holds as the hold begins: a hit dropped later is still closed to a spend (#105 B1); landing overwrites it
      try { if (isPCActor(def)) r.pools ??= { [def.uuid]: { ...poolsOf(def), used: { ...(D?.fortuneUsed ?? {}) } } }; } catch {}
      r.timer = setTimeout(() => settle(hid).catch((e) => console.error("Malus fight | settle", e)), r.until - Date.now());
      return;
    }
  }
  await settle(hid);
}
// A shot into a group whose hit only the group bonus made (groupHit: +0 SL), else null; and an Incendiary's facts with it
const groupMade = (A, damage = 0) => {
  const g = A?.preData?.options?.malusGroup;
  return g ? groupHit({ bonus: g.bonus, roll: A.result?.roll, target: A.result?.target, sl: A.result?.SL, damage, autoWin: autoRoll().autoWin }) : null;
};
export const fireOf = (A) => fireFacts(A, { noSL: !!groupMade(A) });
// the card's facts, read while they can be (a card whose actor is gone may throw)
function cardFacts(ot) {
  try {
    const A = ot?.attackerTest, D = ot?.defenderTest, res = ot?.result ?? {};
    const dmg = res.damage?.value;
    return { attacker: A?.context?.speaker?.alias ?? nameOf(A?.actor), defender: D?.context?.speaker?.alias ?? nameOf(D?.actor),
      winner: res.winner, diff: Number(res.differenceSL ?? 0) || 0, damage: Number.isFinite(Number(dmg)) && dmg !== null ? Number(dmg) : null, ...fireOf(A),
      blast: A?.result?.outcome === "success" ? blastRating(A.item) : 0,
      loc: res.hitloc?.value ? locationName(res.hitloc.value, D?.actor) : "" };
  } catch { return null; }
}

// A blow that lands on nobody after all: applied nowhere, told nothing, and a run that waited for it goes on
export async function dropBlow(r) {
  clearTimeout(r.timer);
  if (r.luck) r.luck.done = true;
  r.dropped = r.applied = true;
  offer({ done: r.id });
  waitEnd(r);
  holdEnd(r);
  if (RUN.on && !r.area) RUN.n++;
  await setFlag(G().messages.get(r.id), { state: "dropped", at: Date.now() });
  await leftOut(r);        // one of several (#178): the line of the lot waits for the others alone
}
// The blows at this token that have not landed yet are dropped (a Fate point spent to live, #138, fate.js). waiting: those
// it has not defended against yet too, else only a hit. -> how many
export async function letGo(td, { waiting = true } = {}) {
  let n = 0;
  for (const r of recs.values()) {
    if (r.applied || r.settling || (r.result ? r.settled === r.result : !waiting) || targetTokenId(r.id) !== td?.id) continue;
    if (td.actor?.flags?.oppose?.opposeMessageId === r.id) await td.actor.clearOpposed?.();
    await dropBlow(r);
    n++;
  }
  return n;
}

// The DM's "> Attack: Goblin 1 on <PC>, called off" (#209: the players talked it down while its blow waited): those of this foe's
// that wait for this one's defence. One defended already, or a hit, is played out. -> how many
export async function callOff(from, to) {
  const off = [...recs.values()].filter((r) => !r.applied && !r.settling && !r.result && r.attackerTokenId === from?.id && targetTokenId(r.id) === to?.id);
  for (const r of off) {
    const who = (r.waitingFor && globalThis.fromUuidSync?.(r.waitingFor)) || to.actor;
    if (who?.flags?.oppose?.opposeMessageId === r.id) await who.clearOpposed?.();
    await dropBlow(r);
  }
  return off.length;
}

// The table is cleared for another fight (a practice night between two runs, #204): every blow of this mode that has not landed
// is dropped, and what a reply still has to play stops here. Nobody is told. -> how many blows
export async function letAllGo(mode = "tutorial") {
  stopAt[mode] = Date.now() / 1000;
  let n = whirlsLetGo(mode);
  areasLetGo(mode);
  for (const end of [...misfireHolds.values()]) { end("dropped"); n++; }
  for (const r of [...recs.values()]) {
    if (r.applied || r.settling || (r.result && r.settled === r.result)) continue;
    const td = G().messages.get(r.id)?.system?.opposedHandler?.target ?? null;
    if ((r.mode ?? (td ? modeOf(td.parent) : mode)) !== mode) continue;
    try { await td?.actor?.clearOpposed?.(); } catch (e) { console.warn("Malus fight | a blow let go", e); }
    await dropBlow(r);
    n++;
  }
  return n;
}

// the line of a blow: code moves the tracker on right after one it tells itself, so the turn that stands until then is not said (#210)
const lineFor = (f, blow, scene) => resultLine(endsTurn(blow, fightOn(scene)) ? { ...f, stays: null } : f);
export async function settle(hid) {
  const r = rec(hid);
  if (r.settling) r.asked = r.result;      // a reroll that lands while the result before it is being told: settled after it (below)
  if (r.settling || r.applied) return;
  if (r.result && r.settled === r.result) return;   // told already: a miss is never `applied`, and a "take it now" that came late settled it again. A reroll is a new result
  r.settling = true;
  r.asked = null;
  const about = r.result;
  r.blastSaid = "";
  clearTimeout(r.timer);
  offer({ done: hid });
  holdEnd(r);
  let landed = () => {};
  try {
    const msg = G().messages.get(r.result);
    const ot = msg?.system?.opposedTest;
    if (!ot) return;
    await undoAdvantage(r);                       // an earlier result of this attack (a reroll since) no longer stands
    const A = ot.attackerTest, D = ot.defenderTest;
    // a blow at a vehicle (#129): it takes the harm, whoever rolled for it. opp: the one who opposed the attack, or could have
    const vehicle = struckVehicle(A, hid), way = vehicle ? r.blow ??= blowOf(A, vehicle) : null;
    const sum = vehicle ? await onTheVehicle(ot, vehicle) : ot, res = sum.result ?? {};
    const atk = A.actor, opp = D.actor, def = vehicle?.actor ?? opp;
    landed = harmStarts(def, atk);
    const conds0 = condKey(condsNow(atk)) + "|" + condKey(condsNow(def));   // a Condition that comes or goes makes it no routine blow (#88)
    // a held hit with nobody left to take it (a test's clean-up, #103 A5), or on one who is out of the encounter (#138)
    if ((r.held && defenderGone(def, r.defTokenId ?? targetTokenId(hid), sceneOf(D.context?.speaker) ?? sceneOf(A.context?.speaker)))
      || isOut(G().messages.get(hid)?.system?.opposedHandler?.target)) return await dropBlow(r);
    const scene = sceneOf(D.context?.speaker) ?? sceneOf(A.context?.speaker) ?? playersScene();
    const f = factsOf(ot);
    f.notes.push(...(await Promise.all([A, f.def ? D : null].map(takeBackOops))).filter(Boolean));   // a reroll in a Fumble's place (#235)
    if (vehicle) {
      if (f.def) f.def.how = `${f.defender}'s ${f.def.how}`;
      f.defender = vehicle.name;
    }
    if (!f.def) f.unopposed = r.unopposed ?? (way ? "its driver did not oppose the blow" : unopposedWhy(def, A.item, r));
    if (r.stray) f.notes.push(strayText(r.stray));
    if (r.stray?.aimedNote) f.notes.push(r.stray.aimedNote);
    const grp = f.ranged ? A.preData?.options?.malusGroup ?? null : null;   // Shooting into a Group (afterSetup)
    if (grp) f.notes.push(groupText(grp));
    // an unopposed attack hits only on a success (Core p. 159); the system lets a failed roll at 0 SL through
    if (!f.def && f.winner === "attacker" && A.result?.outcome !== "success" && !def?.hasCondition?.("unconscious")) {
      if (!sureHit(way?.kind)) f.winner = "defender";
      else if (way.kind === "auto") f.notes.push("The roll failed, so the hit counts at +0 SL.");
    }
    // a hit only the group bonus made succeeds with +0 SL (Core p. 162): its damage without the SL, and against a
    // defence (a shield) the opposed test is won again at +0 SL, or lost (higher SL wins; a tie, the higher target)
    const burns = ablazeOnly(A.item);             // an Incendiary's hit: its Ablaze alone (#121, below)
    const dull = f.winner !== "attacker" ? "" : burns ? noHarm(A, def) : await spared(A, def, res.damage?.value);   // an arrow in the wood of a wagon, or in whoever stands on a boat (#131)
    const gh = grp && f.winner === "attacker" && (burns || res.damage?.value != null) ? groupMade(A, res.damage?.value ?? 0) : null;
    if (gh && f.def) {
      const dsl = Number(D.result?.SL ?? 0);
      if (!(dsl < 0 || (dsl === 0 && Number(A.result?.target) > Number(D.result?.target)))) {
        f.winner = "defender";
        f.notes.push(`Only the group bonus made the shot hit, so it is a hit at +0 SL (Core p. 162), and at +0 SL ${f.defender}'s defence (${dsl >= 0 ? "+" : ""}${dsl} SL) wins.`);
      }
    }
    if (r.touch) {   // a touch spell's Opposed Test (#93): the attack does no harm of its own; magic.js lands the spell or not
      r.applied = true;
      await setFlag(G().messages.get(hid), { state: "applied", at: Date.now(), touch: true });
      await moveAdvantage(r, advantageMoves({ opposed: !!f.def, winner: f.winner, wounded: false }), atk, opp);
      const t = (x) => (x ? `${x.result?.roll ?? "?"} against ${x.result?.target ?? "?"}, ${Number(x.result?.SL ?? 0) >= 0 ? "+" : ""}${Number(x.result?.SL ?? 0)} SL` : "");
      const text = f.def ? `Brawling ${t(A)}; ${f.defender}'s ${D.item?.name ?? D.result?.skill ?? "defence"} ${t(D)}` : `Brawling ${t(A)}, unopposed (${f.unopposed})`;
      try { await globalThis.MalusMagic?.touched?.(r.touch, { won: f.winner === "attacker", text }); } catch (e) { console.error("Malus fight | touch", e); }
      return;
    }
    let woundedDef = false, woundedAtk = false;
    let struckOn = "";   // what the blow lands on, before a hit or a Critical Wound damages it (its sound, #174)
    if (f.winner === "attacker") {
      const loc = res.hitloc?.value ?? "body";
      struckOn = landsOn(def, loc);
      if (!burns && (res.damage?.value === null || res.damage?.value === undefined)) {
        f.hit = { loc: locationName(loc, def), unknown: true };
      } else {
        const before = wounds(def);
        // an Incendiary's hit does no damage of its own (Core p. 295, Damage: Special; Dustin's answer, #121): the system's
        // 0+SL is not applied, and its 1+SL Ablaze (the Blast below) is the harm. A double is still a Critical (Core p. 159).
        if (gh?.less) f.notes.push(`Only the group bonus made it hit, so it is a hit at +0 SL${burns ? "" : `: ${gh.less} less damage than the card's`} (Core p. 162).`);
        const dmg = gh ? gh.damage : res.damage?.value;
        if (res.sizeNote) f.notes.push(res.sizeNote);   // a larger attacker on a vehicle: more than the card's damage (#129)
        const whirl = whirled(A);       // Whirlwind of Death: no Critical but at 0 Wounds (#178)
        // Critical Deflection (Core p. 299): the armour there loses its AP before the damage is counted, "and given your APs
        // are now 1 point lower, you probably suffer an extra Wound" (#158)
        const arm = !isVehicle(def) && A.result?.critical && !whirl && r.deflect ? def.physicalNonDamagedArmourAtLocation?.(loc)?.[0] ?? null : null;
        if (arm) await arm.system.damageItem(1, [loc]);
        let html = dull ? dull : burns ? `The ${A.item?.name ?? "Incendiary"} does no damage of its own (Core p. 295, Damage: Special): only its Ablaze, given by the DM Helper.` : null;
        if (!burns && !dull) {
          applying.add(hid);
          try { html = vehicle ? await harmVehicle(def, dmg, { ot: sum, book: way.book }) : await def.applyDamage(dmg, { opposedTest: ot, ...spewHarm(A) }); } finally { applying.delete(hid); }
        }
        r.applied = true;
        await setFlag(G().messages.get(hid), { state: "applied", at: Date.now(), html: String(html ?? "").slice(0, 2000) });
        try {   // what each PC holds as the hit lands, and the defence's own roll marked landed (#105 B1, B2)
          r.pools = {};
          for (const x of [opp, atk]) if (isPCActor(x)) r.pools[x.uuid] = { ...poolsOf(x), used: { ...((x === opp ? D : A)?.fortuneUsed ?? {}) } };
          const dMsg = f.def ? (D.message ?? (D.context?.messageId ? G().messages.get(D.context.messageId) : null)) : null;
          if (dMsg && isPCActor(opp)) await markLanded(dMsg, { actor: opp.uuid, skill: lateSkill(D), hid });
          // a PC's own hit takes no Fortune now either; an attack at several stays open for the others
          const aMsg = isPCActor(atk) && (A.context?.targets?.length ?? 1) < 2 ? A.message ?? G().messages.get(A.context?.messageId) : null;
          if (aMsg) await markLanded(aMsg, { hid });
        } catch (e) { console.warn("Malus fight | landed mark", e); }
        try { await msg.system.updateResultMessage(html); } catch (e) { console.warn("Malus fight | card", e); }
        let ap = {};
        if (dull) f.hit = { loc: locationName(loc, def), none: dull, before, after: before };
        else if (burns) f.hit = { loc: locationName(loc, def), ablazeOnly: true, before, after: before };
        else {
          ap = parseApplied(html);
          if (vehicle && ap.refused) f.notes.push(tooSmall(f.attacker, f.defender));   // a boat's Size table: no Wounds to wait for
          else await until(() => wounds(def) !== before, 2000);
          f.hit = { loc: locationName(loc, def), damage: dmg, wounds: ap.lost ?? Math.max(0, before - wounds(def)), before, after: wounds(def), ward: ap.ward };
          woundedDef = before > wounds(def);
        }
        const n0 = f.crits.length;
        if (isVehicle(def)) {   // one line of the book's, never a Critical Wound (#129)
          const c = !ap.refused && (A.result?.critical || (ap.crit && critAtZero(def, before)) || airAtZero(def, before))
            ? await vehicleCritical(def, { moving: way?.moving, part: way?.part ?? A.preData?.options?.malusShot?.part ?? null, damage: dmg, before, dull: !!dull }) : null;
          if (c) f.crits.push(c);
          const lit = dull || burns ? "" : await airHit(def, A, f.hit.wounds);   // a flaming hit on an airship's hull (#148 Build 2)
          if (lit) f.notes.push(lit);
          ap.crit = null;
        } else if ((A.result?.critical && !whirl) || (woundsBesides(A) && wounds(def) < before)) {
          f.crits.push(arm ? { on: nameOf(def), loc: locationName(loc, def), deflected: arm.name } : await critical(def, loc, Number(A.result?.critModifier ?? 0)));
        }
        if (ap.crit) f.crits.push(await critical(def, locOfTable(ap.crit.table) ?? loc, ap.crit.modifier));
        f.hit.after = await afterCrits(def, f.crits.slice(n0), f.hit.after);
        if (wounds(def) < before) woundedDef = true;
        const besides = await hitBesides(A, def, f.hit);   // what a Breath's type does, Vomit's acid (#178)
        if (besides) f.notes.push(besides);
        await atZero(def, before, f.notes, scene, way?.moving);
        if (whirl) f.notes.push(...await whirlwindHits(whirl, { A, scene, first: targetTokenId(hid), damage: dmg, loc }));
      }
    }
    const struck = scene?.tokens?.get?.(targetTokenId(hid) ?? D.context?.speaker?.token) ?? null;
    f.blast = await strikeBlast({ A, hid, scene, struck, won: f.winner === "attacker", noSL: !!gh });
    r.blastSaid = blastText(f.blast);             // for the failure line, should the rest fail
    const nDef = f.crits.length;                  // the Critical Wounds so far are the defender's (effects on the map)
    // a defender's successful double with a weapon is a Critical too (Core p. 160): the attacker takes it
    if (f.def && D.result?.critical && D.result?.hitloc?.result) {
      const loc = atk.convertHitLoc?.(D.result.hitloc.result) ?? D.result.hitloc.result;
      const before = wounds(atk);
      const c = await critical(atk, loc, Number(D.result?.critModifier ?? 0));
      f.crits.push(c);
      await afterCrits(atk, [c], before);
      woundedAtk = true;
      await atZero(atk, before, f.notes, scene);
    }
    if (A.result?.fumble && onceForAll(r, "fumble")) f.oops.push(...await oopsOnce(A, atk, { td: rollerToken(A), acted: !r.free && !besideAction(A) }));
    if (f.def && fumbled(D)) f.oops.push(...await oopsOnce(D, opp, { td: rollerToken(D) }));
    f.notes.push(...deaths(f.crits));
    if (!r.stray) {   // Surprise ends after the first attack on them, a free attack too (Core pp. 157, 169); a stray shot was not at them
      const n = await endSurprise(def, f.defender);
      if (n) f.notes.push(n);
    }
    f.notes.push(...await nerveNotes(A, struck, { fled: !!r.free && !f.ranged && !!f.hit, aimed: !r.stray, wounded: woundedDef }));
    // a stray shot was aimed at someone else: the shooter gains nothing by it; the one it hit loses all Advantage when it
    // wounds them (Core p. 164), as anyone who loses Wounds does
    const moves = r.stray ? (woundedDef ? [{ who: "defender", op: "zero" }] : []) : advantageMoves({ opposed: !!f.def, winner: f.winner, wounded: woundedDef });
    await moveAdvantage(r, areaMoves(r, moves), atk, opp);
    if (woundedAtk && advOf(atk)) await moveAdvantage(r, [{ who: "attacker", op: "zero" }], atk, opp);
    const own = r.turn ?? turnOf(A, fightOn(scene)), late = movedOn(scene, own);   // the Turn it was made in (#169)
    // told once for all an attack takes in, and a Whirlwind of Death allows no other special attack with it (#178)
    const more = (!r.area || r.area.first) && !whirled(A);
    try { if (more) await dualStrike(r, { A, atk, f, scene, late, struck: r.defTokenId }); } catch (e) { console.warn("Malus fight | Dual Wielder", e); }   // #122
    f.advantage = { [f.attacker]: advOf(atk), ...(isVehicle(opp) ? {} : { [vehicle ? nameOf(opp) : f.defender]: advOf(opp) }) };   // a vehicle has none
    if (vehicle) for (const x of [def, driverOf(vehicle)?.token.actor]) await clearStaleOppose(x);   // the system takes its flag off one of the two
    // one is Engaged with an opponent (Core p. 159), not with a thing. Noted before the turn sheets are made: they say who (#133)
    const melee = !isRanged(A.item) && !vehicle && !isSpewed(A);
    if (melee) await meleeResolved({ attacker: atk, defender: def, winner: f.winner, hit: !!f.hit, free: !!r.free, handlerId: hid, scene });
    landed();
    Object.assign(f, roundAndNext(scene, A.context?.speaker?.token));
    if (!r.applied) await setFlag(G().messages.get(hid), { state: f.winner === "attacker" ? "applied" : "miss", at: Date.now() });
    if (melee && !whirled(A)) {   // a vehicle falls to no Deathblow, and a Whirlwind of Death allows no other special attack
      try {   // a Deathblow that cannot be read costs its note only, never the line of a hit already applied
        const dn = deathblow({ scene, atk, def, f, attackerTokenId: A.context?.speaker?.token, defenderTokenId: targetTokenId(hid) ?? D.context?.speaker?.token,
          deadByCrit: f.crits.slice(0, nDef).some((c) => c.death), paid: !!furiousTest(A) });
        if (dn) f.notes.push(dn);
      } catch (e) { console.warn("Malus fight | Deathblow", e); }
    }
    f.notes.push(...await afterHit({ A, f, scene, def, won: f.winner === "attacker", struck, mode: r.mode }));   // a hammer's ring, a second blast (#178)
    try { if (more) await furiousStep({ A, atk, f, scene, melee, own, late }); } catch (e) { console.warn("Malus fight | Furious Assault", e); }   // #179
    fightSettled(() => settledInfo({ handlerId: hid, area: !!(areaOf(A) ?? whirled(A)), sceneId: scene?.id ?? null, item: A.item, winner: f.winner,
      attacker: tokenFacts(scene, A.context?.speaker?.token), defender: tokenFacts(scene, targetTokenId(hid) ?? D.context?.speaker?.token),
      defence: f.def ? defenceKind(D) : "", wounds: Number.isFinite(f.hit?.before) && !isVehicle(def) ? f.hit.before - wounds(def) : 0,
      crits: f.crits.map((c, i) => ({ ...c, side: i < nDef ? "defender" : "attacker" })), fumble: !!A.result?.fumble, down: wounds(def) <= 0,
      struckOn, guard: f.def ? D.item : null }));
    f.held = !!r.held;
    r.settled = msg.id;      // the result this line is about: r.result may name a reroll by now
    if (!r.free && (isPCActor(atk) || isLent(rollerToken(A)))) noteOwn(scene, rollerToken(A)?.id);   // (one a player's spell called up too, #176)
    if (r.area && !r.applied && isPCActor(atk)) await markTurn(A, own, poolsOf(atk));
    if (await toldTogether(r, f)) return;     // one line for all it took in (#178)
    let blow = null;
    try {   // the result as data, with the rule that says whether code may tell it (#88); facts that cannot be read wake the holder
      const aTok = A.context?.speaker?.token ?? null, dTok = targetTokenId(hid) ?? D.context?.speaker?.token ?? null;
      const hit = f.winner === "attacker" && !!f.hit;
      blow = blowData({ attacker: { name: f.attacker, tokenId: aTok, pc: isPCActor(atk) }, defender: { name: f.defender, tokenId: dTok, pc: isPCActor(def) },
        hit, part: f.hit?.loc, lost: f.hit?.wounds, before: f.hit?.before, after: f.hit?.after, max: Number(def?.system?.status?.wounds?.max ?? 0) || null,
        defence: f.def ? defenceKind(D) : "", ranged: f.ranged, weapon: f.weapon, round: f.round ?? null, next: f.next ?? null, nextPC: f.nextPC, free: !!r.free,
        why: hit && isVehicle(def) ? "a hit on a vehicle" : routineWhy({ hit, unknown: !!f.hit?.unknown, crit: !!(f.atk?.crit || f.def?.crit), fumble: !!(f.atk?.fumble || f.def?.fumble),
          critWounds: f.crits.length, oops: f.oops.length, ward: !!f.hit?.ward, atkWounds: wounds(atk), defWounds: wounds(def),
          defPC: isPCActor(def), atkPC: isPCActor(atk), after: f.hit?.after, max: def?.system?.status?.wounds?.max,
          conds: conds0 !== condKey(condsNow(atk)) + "|" + condKey(condsNow(def)), notes: f.notes.length + (f.blast ? 1 : 0) + (f.hit?.ablazeOnly ? 1 : 0),
          atkIn: !!combatantOf(scene?.tokens?.get?.(aTok)), defIn: !!combatantOf(scene?.tokens?.get?.(dTok)) }) });
    } catch (e) { console.warn("Malus fight | blow facts", e); blow = null; }
    if (!r.applied && !r.stray && isPCActor(atk)) await markTurn(A, own, poolsOf(atk));   // how long Fortune may still change this miss (#169)
    const line = r.line = lineFor(f, blow, scene);
    const ans = await tellDM(r.mode, withSheets(line, f), blow);
    if (blow) await afterBlow(r.mode, blow, ans, scene);
  } catch (e) {
    console.error("Malus fight | settle", e);
    r.failed = true;
    await failed(r.mode, e, r.applied, r.card, r.blastSaid);
    await leftOut(r);
  } finally {      // (whichever way it was told, alone or in the line of an attack at several)
    landed();
    r.settling = false;
    if (r.asked && r.asked !== about && r.asked === r.result) await settle(hid);
  }
}

// Every resolved melee attack passes through here, from an NPC line or a player's own roll. The NPC movement
// build (brief npc-state-movement.md) adds its note of who is Engaged (Core p. 159) at this one place. A listener whose
// work the DM's line has to wait for puts its promise in `waits`; one that never ends holds the line NOTED_MS at most.
const NOTED_MS = 2000;
export async function meleeResolved(info) {
  const waits = [];
  try { globalThis.Hooks?.callAll?.("malusMeleeResolved", { ...info, waits }); } catch (e) { console.warn("Malus fight | melee hook", e); }
  if (!waits.length) return;
  const noted = await Promise.race([Promise.allSettled(waits).then(() => true), sleep(NOTED_MS)]);
  if (!noted) console.warn("Malus fight | the Engaged record was not written in time: this result's turn sheets may leave the blow out");
}

// Effects on the map (issue #50, effects.js plays them): every attack settled for good, every failed shot and every
// "> Damage:" line passes through here once, after the numbers are applied. Nothing waits on it, and the fight's own
// numbers, line and timing stay as they were. It takes a function that makes the facts, so a fact that cannot be
// read costs the effect only, never the DM's line.
export function fightSettled(facts) {
  try { globalThis.Hooks?.callAll?.("malusFightSettled", facts()); } catch (e) { console.warn("Malus fight | settled hook", e); }
}
// What the defender rolled: "" unopposed, "melee" a melee weapon or trait or a Melee skill (a parry, a shield),
// "dodge", else "other"
export function defenceKind(test) {
  if (!test) return "";
  const i = test.item;
  if ((i?.type === "weapon" && !isRanged(i)) || (i?.type === "trait" && i.system?.isMelee)) return "melee";
  const name = lc(i?.name ?? test.context?.title ?? "");
  if (i?.type === "skill" && /^melee\b/.test(name)) return "melee";
  if (/\bdodge\b/.test(name)) return "dodge";
  return "other";
}
// A weapon or attack trait as the hook carries it (effects.js picks its animation from these)
export const itemFacts = (item) => ({ name: String(item?.name ?? ""), type: item?.type === "trait" ? "trait" : "weapon",
  group: item?.type === "weapon" ? String(item.system?.weaponGroup?.value ?? "") : "", ranged: isRanged(item) });
// The hook's facts, plain values only: crits are [{side: "defender" | "attacker", death, deflected?}] (one turned by
// armour is none), wounds what the defender lost in all
// area: the blow took in more than one (#178), and its own hook (malusAreaBlow, fight-area.js) has said where
export function settledInfo({ handlerId = null, area = false, messageId = null, sceneId = null, attacker = null, defender = null, item = null,
  winner = "defender", defence = "", wounds = 0, crits = [], fumble = false, down = false, landed = null, struckOn = "", guard = null, misfire = false } = {}) {
  const tok = (t) => ({ tokenId: t?.tokenId ?? null, hidden: !!t?.hidden });
  return {
    handlerId, area: !!area, messageId, sceneId, attacker: tok(attacker), defender: tok(defender),
    item: item ? itemFacts(item) : null,
    winner: winner === "attacker" ? "attacker" : "defender", defence: defence || "",
    wounds: Math.max(0, Number(wounds) || 0),
    crits: (crits ?? []).filter((c) => c && !c.deflected && !c.vehicle).map((c) => ({ on: c.side === "attacker" ? "attacker" : "defender", death: !!c.death })),
    fumble: !!fumble, down: !!down,
    // where a missed throw came down (#120), px on the scene: effects.js plays the throw (and a bomb's blast) there
    landed: landed && Number.isFinite(Number(landed.x)) && Number.isFinite(Number(landed.y)) ? { x: Math.round(Number(landed.x)), y: Math.round(Number(landed.y)) } : null,
    // for its sound (effects-sounds.js, #174): what is worn where the blow landed (or "wood", a vehicle), what the defender held it off with, a misfire
    struckOn: struckOn || "", guard: guard ? itemFacts(guard) : null, misfire: !!misfire,
  };
}
// the defender of a held hit is gone: its actor deleted, or its token no longer on the fight's scene
function defenderGone(def, tokenId, scene) {
  if (!def) return true;
  try {
    if (!def.isToken && def.id && G().actors?.get && !G().actors.get(def.id)) return true;
    if (tokenId && scene?.tokens?.get && !scene.tokens.get(tokenId)) return true;
  } catch {}
  return false;
}

// -------- a failed shot: the system posts "failed" and makes no result (and leaves the target flagged)
export async function onFailedShot(msg) {
  const aid = msg.flags?.["dice-so-nice"]?.linkedTo;
  if (!aid || told.has(aid)) return;
  const am = G().messages.get(aid);
  const A = am?.system?.test;
  if (!isAttack(A) || !isRanged(A.item)) return;
  told.add(aid);
  const late = lateTurn(A);   // Fortune on a shot of a turn long past, and it failed again: the first stands (#169)
  const me = rollerToken(A);
  if (late) return turnBack(A, late, modeOf(me?.parent)).catch((e) => console.warn("Malus fight | late spend", e));
  const turn = turnOf(A, fightOn(me?.parent));   // before any wait below: the turn it was shot in
  const item = A.item, o = A.preData?.options ?? {}, who = A.context?.speaker?.alias ?? nameOf(A.actor);
  const aTok = A.context?.speaker?.token ?? null;
  const strays = strayShot({ roll: A.result?.roll, target: A.result?.target, engagedModifier: o.engagedModifier, outcome: A.result?.outcome, autoFail: autoRoll().autoFail });
  // a misfire (#119), once for the shot, whatever it was aimed at: a PC's waits for their Fortune first (a reroll in time
  // is a shot of its own, and this one is told nothing), then it lands at once, before the line is written
  const sp0 = A.context?.targets?.[0], scene0 = sp0 ? G().scenes.get(sp0.scene) : null;
  const td0 = sp0 ? scene0?.tokens?.get(sp0.token) : null;
  const strayFirst = !!(strays && td0 && meleeOthers(td0, aTok).length);
  let mis = misfireOf(A);
  if (mis && strayFirst) mis = null;   // a stray hit, no Fumble (above)
  // a missed throw scatters (#120), Bombs and Incendiaries too: not one that misfired (it blew up in the hand), nor one
  // that goes astray into a melee (it hits one of those Engaged there instead)
  const throwMiss = !mis && !strayFirst && !!td0 && isThrown(item);
  const rating = throwMiss ? blastRating(item) : 0, unused = throwMiss && !rating ? unusedBlast(item) : 0;
  let misfire = null, scatter = null, blast = null;
  if (isPCActor(A.actor)) noteOwn(scene0 ?? me?.parent, me?.id);   // before a wait for their Fortune: no second attack meanwhile (#200)
  if (mis) {
    const how = await misfireWait(aid, A, mis, { mode: modeOf(scene0) });
    if (how === "rerolled" || how === "dropped") return;
    await markLanded(am, { hid: aid });   // first: its Fortune entries close on the roll's menu (late-spend.js), the misfire stands
    misfire = await applyMisfire(A, who, mis, { item, scene: scene0 });
  } else if (throwMiss) {
    if (rating) {   // its Blast will land (#121): a PC's waits for their Fortune first, as a misfire does, then stands
      const how = await misfireWait(aid, A, { rating }, { mode: modeOf(scene0), kind: "scatter" });
      if (how === "rerolled" || how === "dropped") return;
      await markLanded(am, { hid: aid });
    }
    if (scene0?.tokens?.get?.(td0.id)) {   // (a target gone while it waited: nothing to scatter from)
      scatter = await scatterShot(A, td0, aTok, { scene: scene0 });
      if ((rating || unused) && !scatter.error) blast = await blastAt(scene0, scatter.at, { test: A, item, rating, unused, scattered: true, where: "where it landed" });
    }
  }
  goesOut(A, scene0, { misfired: !!mis });
  let back = await takeBackOops(A);   // a reroll in a Fumble's place (#235)
  for (const sp of A.context?.targets ?? []) {
    const td = G().scenes.get(sp.scene)?.tokens?.get(sp.token);
    if (!td?.actor) continue;
    await clearStaleOppose(td.actor);
    if (areaOf(A) && sp.token !== areaOf(A).first) continue;   // a scatter of shot that missed is told once, of the one it was aimed at (#178)
    const f = { attacker: who, defender: td.name, weapon: item?.name, ranged: true,
      atk: { roll: A.result?.roll, target: A.result?.target, sl: Number(A.result?.SL ?? 0), crit: !!A.result?.critical, fumble: !!A.result?.fumble, held: limitWords(A) },
      failedShot: true, winner: "defender", crits: [], oops: [], notes: [], advantage: {} };
    if (back) { f.notes.push(back); back = null; }   // told on the first line only
    if (o.malusGroup) f.notes.push(groupText(o.malusGroup));
    try { await dualStrike({ adv: [] }, { A, atk: A.actor, f, scene: td.parent }); } catch (e) { console.warn("Malus fight | Dual Wielder", e); }   // Dual Wielder's second strike, missed with a pistol (#195)
    // a missed shot is an attempt to attack them too: a Surprised target's Surprise ends (Core p. 169, #123)
    // their nerve too, though it missed (Core p. 297); Spread targets every one it takes in (Up in Arms p. 89, #178)
    const aimedAt = [];
    for (const t of [td, ...(areaOf(A)?.ids ?? []).filter((id) => id !== td.id).map((id) => td.parent?.tokens?.get?.(id)).filter((x) => x?.actor)]) {
      aimedAt.push(...[await endSurprise(t.actor, t.name), ...await nerveNotes(A, t)].filter(Boolean));
    }
    f.notes.push(...aimedAt);
    // Shooting into Melee: a miss that only the -20 made is a hit on one of the target's Engaged opponents; that hit's own
    // line says it all (an Oops! cannot come with it: a roll that passes without the -20 is no Fumble)
    if (strays && isPCActor(A.actor)) await markTurn(A, turn, poolsOf(A.actor));   // its line comes with the stray hit's card: the shot's own is marked here
    if (strays && await strayHit(A, td, f, aimedAt.join(" "))) continue;
    const caught = strays || misfire || scatter ? "" : await coverCaught(A, td);   // their cover aboard a wagon takes it (#131)
    if (caught) f.notes.push(caught);
    if (A.result?.fumble) f.oops.push(...await oopsOnce(A, A.actor, { td: me, acted: true }));
    if (misfire) { f.misfire = misfire; misfire = null; }   // told on the first line only
    const landed = misfire || f.misfire ? null : scatter?.at ?? null;
    if (scatter) { f.scatter = scatter; f.blast = blast; scatter = blast = null; }   // so is a scatter, and its Blast
    if (!f.misfire) f.notes.push(...await afterHit({ A, f, scene: td.parent, failed: true, landed }));   // a Grudgebuster bursts twice, wherever it lands (#178)
    Object.assign(f, roundAndNext(td.parent, aTok));
    fightSettled(() => settledInfo({ messageId: aid, area: !!areaOf(A), sceneId: td.parent?.id ?? null, item, winner: "defender", fumble: !!A.result?.fumble,
      attacker: tokenFacts(td.parent, aTok), defender: tokenFacts(td.parent, td.id), landed: f.scatter?.at ?? null, misfire: !!mis,
      crits: (f.misfire?.crits ?? []).map((c) => ({ ...c, side: "attacker" })) }));
    let blow = null;
    try {
      blow = blowData({ attacker: { name: f.attacker, tokenId: aTok, pc: isPCActor(A.actor) }, defender: { name: f.defender, tokenId: td.id, pc: isPCActor(td.actor) },
        hit: false, ranged: true, weapon: f.weapon, round: f.round ?? null, next: f.next ?? null, nextPC: f.nextPC, max: Number(td.actor?.system?.status?.wounds?.max ?? 0) || null,
        why: routineWhy({ hit: false, fumble: !!f.atk?.fumble, oops: f.oops.length, atkWounds: wounds(A.actor), defWounds: wounds(td.actor),
          defPC: isPCActor(td.actor), atkPC: isPCActor(A.actor), notes: f.notes.length + (f.scatter ? 1 : 0) + (f.blast ? 1 : 0),
          atkIn: !!combatantOf(td.parent?.tokens?.get?.(aTok)), defIn: !!combatantOf(td) }) });
    } catch (e) { console.warn("Malus fight | blow facts", e); blow = null; }
    const mode = modeOf(td.parent);
    if (isPCActor(A.actor)) { await markTurn(A, turn, poolsOf(A.actor)); noteOwn(td.parent, me?.id); }
    const ans = await tellDM(mode, withSheets(lineFor(f, blow, td.parent), f), blow);
    if (blow) await afterBlow(mode, blow, ans, td.parent);
  }
  // its target gone from the map while it waited: the misfire still lands, and is told by itself
  if (misfire) {
    await tellDM(modeOf(scene0), misfireAloneLine({ who, weapon: item?.name, misfire, oops: A.result?.fumble ? await oopsOnce(A, A.actor, { td: me, acted: true }) : [],
      atk: { roll: A.result?.roll, target: A.result?.target, sl: Number(A.result?.SL ?? 0), fumble: !!A.result?.fumble } }));
  }
}
