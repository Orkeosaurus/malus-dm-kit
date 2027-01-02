// Malus fights by code (2026-11-21, issue #32, brief project-files/briefs/fights-by-code.md).
// In a fight the DM tells the story and picks what the NPCs do; it never works out or applies a number.
// Every attack is resolved by the WFRP4e system's own opposed test in Foundry and applied once, here, and
// the DM gets one line that says what happened (kind "roll" to the bridge, like combat.js).
//
// What runs where:
//   - The table GM's client (the active GM login that isn't "Claude", as combat.js) is the engine. It reads
//     the DM's replies for "> Attack:" and "> Damage:" lines, rolls NPC attacks and NPC defences, applies
//     each opposed result once (actor.applyDamage, the system's own route), rolls the Critical Wounds and
//     Oops! the system calls for, moves Advantage by the rules, and tells the DM.
//   - Every client: the guard on "wfrp4e:applyDamage" refuses a second application of a result the engine
//     owns (the Apply Damage button on the opposed card and its right-click entries), and a player's panel
//     shows their PC's Defend and Hit choices (fightOffers(), drawn by panel.js).
// How WFRP4e 10.1.2 does it (read from the system's code at the 10.1.2 tag; the PC probe confirms it):
//   an attack rolled with targets makes one "handler" chat message per target and flags the target actor
//   (flags.oppose). Whatever test that actor rolls next is its defence; the system then posts an "opposed"
//   result message (system.opposedTest, system.handlerId). Nothing is applied until someone calls
//   actor.applyDamage(damage, {opposedTest}); the card's button and right-click menu are the only callers.
//   The system changes no Advantage after an opposed test, rolls no Critical Wound (it only shows a link)
//   and sets no Prone at 0 Wounds; it clears Advantage when a combat ends.
// The decisions: Rule Zero (a PC's player picks and rolls their defence; the engine never does), dice open,
// no Condition without a rule, Up in Arms crits/Bleeding/Shields and stat blocks as the system has them.
// Pure parts are exported and tested in tools/test/fight.test.mjs. Campaign-neutral: no campaign, PC or
// player name in this file.
//
// The parts (split by job, 2026-12, brief project-files/briefs/split-bridge-and-fight.md):
//   fight-lines.js    Reading the DM's lines (pure): names, hit locations, "> Attack:", "> Damage:", a fall, "> Test for".
//   fight-rules.js    The rules' sums (pure): who defends with what, Advantage, Surprise, held hits, misfires, Deathblow, shots into a melee.
//   fight-words.js    What the DM is told (pure): the line of every result, refusal, misfire, scatter, Blast and Deathblow. pages.py's look-ups match these words.
//                     (How a blow at a vehicle was met, its Critical and its 0 Wounds: vehicle-engine.js, matched the same way.)
//   fight-table.js    What every part shares: the game, the table GM's window, a token's and a sheet's facts, the engine's records, one line to the bridge (tellDM).
//   fight-harm.js     Harm put on a sheet: Critical Wounds, Oops!, 0 Wounds, Advantage moved and taken back, "> Damage:", a spell's harm, a reload.
//   fight-oops.js     What an Oops! costs in a Round to come (#199): kept on the tracker, the order put right at a Round's start, its -10 on an attack.
//   fight-odds.js     What a roll counts before it is made: shots at the Engaged and into a melee, the off-hand, Ranged groups, a vehicle's Size, outnumbering (afterSetup).
//   fight-vehicle.js  A blow at a vehicle in melee (#129): what it counts, who opposes it, how its damage lands, a Critical and 0 Wounds on any vehicle.
//   fight-attack.js   An attack begins: the DM's line, a PC's button, a roll from the sheet, a stray shot, a touch; and the defence rolled for it.
//   fight-aside.js    A roll that is no defence (a Charm the DM asked for, an owed test, a reroll) never answers a blow that waits (#209).
//   fight-handback.js A sheet attack at no target that code handed back: a foe targeted afterwards takes the same roll (#170), or it is told that nothing came of it (#203).
//   fight-finish.js   A foe's blow at a player character who lies Unconscious: the MAGI vote decides, and a killing blow comes one Turn after its warning (#113).
//   fight-nerve.js    Who tests their nerve after an attack: one hit while fleeing (Core p. 165), one shot at with blackpowder (Core p. 297).
//   fight-chain.js    A second blow in the same Turn: Deathblow (Core p. 160) and Dual Wielder's second strike (Core p. 136), a Rune of Fury's too, and a player's that no rule gives, stopped before its dice (#200).
//   fight-furious.js  Furious Assault (Core p. 138): one more attack after a melee hit, for 1 Advantage or the Move.
//   fight-area.js     An attack at more than one (#178 Build 2): Breath, Vomit, Howl and Spread: what they cost, who they take in, one line for the lot. (Pure parts: fight-area-engine.js.)
//   fight-smoke.js    The smoke of a creature's Breath: a ring everyone sees for its Rounds, with walls that stop sight and nothing else.
//   fight-whirl.js    Whirlwind of Death (the Dwarfs book): one blow at everyone Engaged with the fighter, one of them the DM picks to oppose it.
//   fight-after.js    What follows a blow for those near it: Corrosive Blood, a Bone Smasher's kill, a Grudgebuster's second blast, a carcass, a loud shot.
//   fight-luck.js     Fortune around a hit: a nemesis's lost defence held for the DM, a player's spend after the hit landed or the attack's turn passed.
//   fight-settle.js   An attack ends: the opposed result or the failed shot, applied once and told in one line.
//   fight-blast.js    A misfire on the shooter, a missed throw's scatter and a Blast, on the map and the sheets.
//   fight-run.js      The DM's replies: read every 2 seconds, a reply's lines played in the order written.
//   fight-rounds.js   Advantage at the end of a Round, and all of it lost on a Condition or Wounds.
//   fight-offers.js   Every client: the guard on Apply Damage, and a player's Defend and Hit choices.
//   fight-test.js     The PC step's test channel (dm-kit/build-test/fight-engine): what a test may ask the engine's window.
// Other files import from fight.js, never from a part. A change to any part changes BUILD here, or a test keeps the old code.
// A part's top-level code uses nothing of another part (they import each other in rings): inside functions only.
import { setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { byCode, onWounds, primeBlood } from "./fight-after.js";
import { areasOpen, tokenGone } from "./fight-area.js";
import { defenceOptions, clearStaleOppose, preparePCAttack, onHandler, rollDefence, sheetCaseOf, keepSheetAttack, touchAttack, breathe, breathPlan, breathRoll } from "./fight-attack.js";
import { patchAside } from "./fight-aside.js";
import { misfireHolds, misfireRerolled } from "./fight-blast.js";
import { dualMark, strikeToCome, onStopped, onSecondDown } from "./fight-chain.js";
import { foeNames, partyFacts, threatLine } from "./fight-finish.js";
import { turnPassed } from "./fight-handback.js";
import { critReply, critAsk, critical, failed, hurt, spellHarm } from "./fight-harm.js";
import { lc, strip, tokenNamed } from "./fight-lines.js";
import { luckPass, luckTaken, luckFor } from "./fight-luck.js";
import { guard, onOffer, choose, onChoice, seeHandler, fightOffers } from "./fight-offers.js";
import { noteAdvantage, onCombatUpdate, primeFight, advantageLoss, effectActor, onCombatEnd, keepUp } from "./fight-rounds.js";
import { orderSet } from "./fight-oops.js";
import { linesPlaying, noteTestLine, pollDM } from "./fight-run.js";
import { onResult, onFailedShot, letGo, letAllGo } from "./fight-settle.js";
import { G, isTableGM, engineOn, engineRunning, sceneOf, modeOf, forced, tellDM, recs, holdsHit, gained, wantTouch, roundAndNext, hasActed, actedOver, takeActed, CHANNEL, F, playedUpTo } from "./fight-table.js";
import { smokeGone, smokeSwept } from "./fight-smoke.js";
import { TEST_RUNS, asked, ask, onTestAsk } from "./fight-test.js";
import { isWhirl, onWhirl, whirlPick, whirlSwept, whirlWaits } from "./fight-whirl.js";
import { busy, handOver, onPress } from "./table.js";   // the table's window: its start, and what it hands on (#135)
export { TAG, shotRefusal, HOLD_HEAD, holdLine, heldRefusal, cardText, failLine, resultLine, damageLine, refusedLine, unloaded, reloadLine, misfireHoldFor,
  misfireText, misfireAloneLine, misfireHoldLine, scatterText, blastText, scatterHoldLine, waitLine, deathblowNote, strayText, groupText, offLine, outWhy, deathLine, fateLines } from "./fight-words.js";
export { REROLL_MS, DEAR_MS, MOMENT_MS, defencesAgainst, attackWeapon, defenceChoice, parseApplied, locOfTable, advantageMoves, decayAtRoundEnd,
  outnumberedLost, nextUp, nextIndex, attackBonus, endSurprise, longerWait, heldHit, holdFor, misfireOf, deathblowWhy, deathblowStep, MELEE_SHOT, groupBonus,
  strayShot, groupHit, advantageAfterLoss, OUTNUMBERED } from "./fight-rules.js";
export { normName, firstName, strip, locationKey, locationName, parseAttackLine, parseDamageLine, fallAmount, landedPart, fallCount, fallProne, fightPart,
  attackTarget, tokenNamed } from "./fight-lines.js";
export { engineOn, engineRunning, ownsCard, registerFightSettings, afterCrits, hasPistol, isOut, takeTurn, noteActed, noteOwn, stoodStill } from "./fight-table.js";
export { tellDM, spentAction, roundAndNext, withSheets, isDown, until, F, RUN, playedUpTo, afterBlow } from "./fight-table.js";   // for a group's blows (summon-fight.js, #176)
export { defenceOptions, clearStaleOppose, engineTakes, preparePCAttack, isStraying, rollDefence, sheetCaseOf, keepSheetAttack, sheetRoll, aloneSkill, npcAttack,
  touchAttack } from "./fight-attack.js";
export { asideMark, goesAside } from "./fight-aside.js";
export { anotherAttack, targetsChanged } from "./fight-handback.js";
export { openTable, critReply, critAsk, putCrit, reload, namedDamage, hurt, spellHarm } from "./fight-harm.js";
export { whirlSwept, whirlWaits } from "./fight-whirl.js";
export { aimAtAll, areaOf, smokeRises, spreadContext, spreadWords } from "./fight-area.js";
export { smokeGone } from "./fight-smoke.js";
export { breathOfSpell } from "./fight-area-engine.js";
export { isWhirl } from "./fight-whirl.js";
export { offhandOf, secondAction, deathblow, dualMark, ownSecond, secondAtDown, tellStopped } from "./fight-chain.js";
export { FURIOUS_FLAG, furiousAttack, furiousPays, furiousWord, paidFor } from "./fight-furious.js";
export { shotBlocked, shotBlockedFor, closeShot, pointBlank, testShotRefusal, meleeOthers, groupShot, unsayEngaged, unsayLine, sayModifier, strayCard, offhandOdds, heldOdds,
  rangedLabel, vehicleOdds, afterSetup } from "./fight-odds.js";
export { LUCK_MS } from "./fight-luck.js";
export { meleeResolved, fightSettled, defenceKind, itemFacts, settledInfo } from "./fight-settle.js";
export { applyMisfire, misfireWait, misfireRerolled, scatterShot, blastAt, strikeBlast, gridSize, perYard, centreOf, standsAt, wallAt, reachable } from "./fight-blast.js";
export { keepOops } from "./fight-oops.js";   // the PC step
export { callOffs, noteTestLine, playOrders, pollDM } from "./fight-run.js";
export { primeFight, advantageLoss } from "./fight-rounds.js";
export { guard, fightOffers } from "./fight-offers.js";
export { nerveNotes, dropShock } from "./fight-nerve.js";

export const BUILD = "fights-by-code 2027-01-02 d, nobody told dead before their player chose #230, lines played up to a reply #234, a Fumble taken back and a Stunned attack stopped #235; a second strike never at one who is down, none offered with nobody in reach #221, a Skill by itself is no attack #222, a check of an old blow never costs a roll #201; a fight no player character stands in goes on by itself till one side is left or nobody does a thing #226; a lost eye or ear on an NPC gets its side by code #207; a roll beside a blow that waits, a blow called off #209, whose turn it still is #210, one dead and one Prone #211; the rules audit's slips: a shot at Point Blank may be opposed #155, a fleer hit and a blackpowder weapon's target test their nerve #153 #154, a deflected Critical costs its Wound #158, what the -30 and +60 limit took off in the line #156 #157; creatures and guns at more than one #178 B2 (Breath, Vomit, Howl, Spread, Whirlwind of Death, Corrosive Blood, a Grudgebuster's second blast; a Bite, Tail or Tongue beside the Action for 1 Advantage), a foe attacked for before its turn, a sheet roll that came to nothing, a fumbled Dodge, a Blast that spares an absent PC and is told once #203, a second attack no rule gives is stopped before its dice #200, an Oops! by the number rolled #198 and its cost in the next Round kept by code #199, a foe's melee attack only at one in reach #197, a Blast is measured from where its target stands, not where a covered window drew it #196, what a practice run leaves open is let go #204, a spell's creatures strike in one go and told in one line, their player's never by the DM's lines #176, one weapon with a Rune of Fury strikes twice, Furious Assault's extra attack is told, taken and paid for, a player's Turn waits for their second strike (#179, #195), a settled attack says what it landed on, the guard and a misfire #174, a spell's harm may go past armour or Toughness and a Blast's finder is shared with the areas #178, Fortune on an attack whose turn has passed is given back #169, a sheet attack at nobody becomes the attack on the foe its player targets next #170, a player's own attack is their Action #173, once the table asks to stop what is left of an earlier reply is dropped, a walk that ends at the Run stops no run, a melee roll at no target goes to the one foe in reach; a foe has one Action a Round #141, whose turn it is reaches the bridge before a result does #141; a PC out by Die Another Day is no target, a foe's attack after a PC's done turn takes the turn, a run that ends on a foe's turn says so (#138); shots and Criticals at a boat #131 B3; a melee blow is on the Engaged record before its turn sheets are made #133; a foe's blow at a PC who lies Unconscious goes to the MAGI vote and lands a Turn after its warning #113; a result is settled once; carts, wagons and coaches in a fight #131 B2 (a Critical at a part and 0 Wounds done by code, arrows harmless to the wood, cover aboard, Drive as a defence, run down, the DM's words on a weapon attack counted before the odds), a covered window's tokens caught up with the map before a blow, a vehicle's driver from aboard.js #131; a blow at a vehicle #129 (by the books: a skycraft standing still at -10 SL, a moving one opposed by its driver, a wagon or boat hit without fail, a called shot at a wagon's wheels at -20, a larger attacker's Size in the damage; the harm on the vehicle, no Critical Wound, no Prone; a stray shot's card lists the first shot's modifiers), split by job into fight-*.js (#128, the same code), magic #93 B2a (wantTouch: a player's touch spell kept as the touch on its target, for a Brawling attack only, taken back when the dialog closes), scatter #120 (a missed throw, Bombs too: its dice in the open, half the distance at most, where it landed in the line) and Blast #121 (everyone within its yards hit, the thrower too, an Incendiary's 1+SL Ablaze, its hit no damage of its own), skycraft slips #118 (a shot at a vehicle counts its Size by the books, an NPC's ranged weapon needs its Specialisation, Engineering shoots Blackpowder and Explosives by ranged-skill.js, a stray shot at the aimed-at one's Size; 12-23 b), two-weapon #122 (an off-hand Defensive Parry weapon's attack takes the -20, defences offered at their off-hand target, Dual Wielder's second strike told and taken by line, rolled without the first strike's Advantage), misfires #119 (the shooter's primary arm hit, one weapon off the sheet, a PC's misfire waits for Fortune), Surprise #123 (the melee +20 the system's alone, none on shots, a missed shot ends it), nemesis Fortune #98 B2 (a lost defence held for the DM), magic #93 B1 (a spell's harm, a touch's Opposed Test, the three magic lines in a run), routine blows #88 (a result goes with its facts, a reply's fight lines play in the order written; B2: an attack rolled from the sheet at no target kept as the attack on the one foe it could be at), Engaged status #85 (Build 2: outnumbering +20 and +40 by code, -1 Advantage for ending a Round outnumbered; no bow from a melee, the opposed Pistol shot, a setup the system refuses is told, a -20 taken back leaves the card's list), falls by code (Core p. 166), Deathblow and Shooting into Melee on, a shot's look for the test, effects hook, away PCs, reloads, Advantage on Conditions, crit test names its roller, spend reminders #99 (Give me a moment), held hit #103, late spend #105";   // the probe prints it: a window not reloaded since the push shows the old one
// ---------------------------------------------------------------- wiring
F.build = BUILD;
export function initFight() {
  const H = globalThis.Hooks;
  patchAside();
  H.on("wfrp4e:applyDamage", guard);
  H.on("wfrp4e:rollWeaponTest", (test) => { try { dualMark(test); } catch (e) { console.warn("Malus fight | the Dual Wield mark", e); } });
  H.on("createChatMessage", (m) => {
    try {
      if (m.type === "handler") seeHandler(m);
      misfireRerolled(m);   // a PC's misfire waits only in this window (#119): a reroll of its shot ends the wait
      if (!isTableGM() || !engineOn()) return;
      const mode = () => modeOf(sceneOf(m.speaker));
      if (m.type === "test") onWhirl(m).catch((e) => console.error("Malus fight | Whirlwind", e));   // a player's Whirlwind of Death, rolled at nobody (#178)
      if (m.type === "handler") onHandler(m).catch((e) => { console.error("Malus fight | attack", e); failed(mode(), e); });
      else if (m.type === "opposed") onResult(m).catch((e) => {
        console.error("Malus fight | result", e);
        let r = null;
        try { r = recs.get(m.system?.handlerId) ?? null; } catch {}
        if (r) r.failed = true;
        failed(r?.mode ?? mode(), e, false, r?.card ?? null);
      });
      else if (m.flags?.["dice-so-nice"]?.linkedTo && strip(m.content) === strip(G().i18n.localize("OPPOSED.FailedRanged")))
        onFailedShot(m).catch((e) => console.error("Malus fight | failed shot", e));
    } catch (e) { console.error("Malus fight |", e); }
  });
  H.on("updateChatMessage", (m) => { if (m.type === "handler") seeHandler(m); });
  const watching = () => !isTableGM() && !!G().user?.isGM;   // a Gamemaster window that is not the table: it only keeps up (#135)
  H.on("updateActor", (a, ch, o) => { try { onWounds(a, ch, o); } catch (e) { console.warn("Malus fight | blood", e); } });   // Corrosive Blood (#178)
  H.on("preCreateChatMessage", (m) => { try { if (byCode(m, sceneOf(m.speaker) ?? G().scenes?.active)) return false; } catch {} return undefined; });   // a card of the system's for what code does (#178)
  H.on("createToken", (td) => { if (td?.parent === G().scenes?.active) primeBlood(td.parent); });
  H.on("updateScene", (sc, ch) => { if (ch?.active) primeBlood(sc); });
  H.on("deleteToken", (td) => tokenGone(td));
  H.on("deleteRegion", (region) => { smokeGone(region)?.catch?.((e) => console.warn("Malus fight | smoke", e)); });
  H.on("updateActor", (a) => { if (watching()) keepUp.actor(a); if (isTableGM()) noteAdvantage(a); if (isTableGM() && engineOn()) advantageLoss(a).catch(() => {}); });
  for (const ev of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) {
    H.on(ev, (e) => { if (watching() && effectActor(e)) keepUp.actor(effectActor(e)); if (isTableGM() && engineOn() && effectActor(e)) advantageLoss(effectActor(e)).catch(() => {}); });
  }
  H.on("updateCombat", (c, ch) => { if (watching()) keepUp.combat(c, ch); if (isTableGM() && engineOn()) primeFight(c); });
  H.on("createCombatant", (cb) => { if (isTableGM() && engineOn()) primeFight(cb.combat); });
  H.on("updateCombat", (c, ch) => { if (isTableGM() && engineOn()) onCombatUpdate(c, ch).catch((e) => console.error("Malus fight | round", e)); });
  H.on("updateCombat", (c, ch) => { if (("round" in (ch ?? {}) || "turn" in (ch ?? {})) && isTableGM() && engineOn()) orderSet(c); });   // whoever moved it (#199)
  // every window: a sheet attack at nobody whose turn has ended (#203)
  H.on("updateCombat", (c, ch) => { if ("round" in (ch ?? {}) || "turn" in (ch ?? {})) try { turnPassed(c); } catch (e) { console.warn("Malus fight | the turn passed", e); } });
  H.on("deleteCombat", (c) => { try { turnPassed(c, { over: true }); } catch (e) { console.warn("Malus fight | the turn passed", e); } });
  H.on("deleteCombat", (c) => { if (watching()) keepUp.end(c); if (isTableGM()) onCombatEnd(c).catch(() => {}); });
  busy("a fight", () => linesPlaying() || holdsHit() || areasOpen() || whirlWaits() || misfireHolds.size > 0);
  onPress("malusStopped", onStopped);   // a player's second attack stopped before its dice (#200)
  onPress("malusSecondDown", onSecondDown);   // ... and a second strike at one who is down (#221)
  handOver("fight", () => [...gained], (ids) => { for (const id of ids) gained.add(id); });   // who gained Advantage this Round
  handOver("fight actions", actedOver, takeActed);   // who has had their Action: foes (#141), and a PC by their own attack or spell (#173)
  G().socket.on(CHANNEL, (msg) => {
    if (msg?.fight) onOffer(msg.fight);
    if (msg?.fightChoice) onChoice(msg.fightChoice);
    if (msg?.fightCrit) critAsk(msg.fightCrit).catch((e) => console.warn("Malus fight | crit ask", e));
    if (msg?.fightCritReply) critReply(msg.fightCritReply);
    if (msg?.fightTest) onTestAsk(msg.fightTest);
    if (msg?.fightTestReply?.to === G().user.id) asked.get(msg.fightTestReply.id)?.(msg.fightTestReply);
  });
  try { for (const c of G().combats ?? []) primeFight(c); } catch {}   // a reload in the middle of a fight
  try { primeBlood(); smokeSwept().catch((e) => console.warn("Malus fight | smoke", e)); whirlSwept().catch((e) => console.warn("Malus fight | Whirlwind", e)); } catch {}
  setInterval(() => pollDM().catch((e) => console.error("Malus fight | poll", e)), 2000);
  // for the PC step's test (dm-kit/build-test/fight-engine): read what the engine did, drive its parts
  globalThis.MalusFight = Object.assign(F, {
    running: engineRunning, tableGM: isTableGM,
    hasActed,                                        // has this fighter had their Action this Round (hand.js, #141)
    strikeToCome,                                    // Dual Wielder's second strike is still open: the turn is not over (hands.js, #195)
    orderSet,                                        // the order at a Round's start, after an Oops! (#199)
    played: (mode) => playedUpTo[mode] ?? null,      // up to which reply they are played (hand.js, #234)
    playing: linesPlaying,                           // a reply's fight lines still play: combat.js looks at its turn after (#141)
    recs: () => [...recs.values()].map(({ timer, ...x }) => x),
    offers: () => fightOffers().map((o) => o.label),
    fightOffers,                                     // the offers with their run(), for the spend test (#99)
    attack: (line, mode = "tutorial") => ask("attack", { line, mode }),   // through the engine, wherever it runs
    damage: (line, mode = "tutorial", began = null) => ask("damage", { line, mode, began }),   // began: the reply's turn start (ms), as a DM reply carries it (#103)
    note: noteTestLine, choose, defenceOptions, clearStaleOppose, ask, prepare: preparePCAttack,
    forceHere: (list) => TEST_RUNS.force(list),   // this window's own rolls (a PC's defence the test rolls)
    luckFor, luckTaken, luckPass,                     // a nemesis's Fortune (#98 Build 2): nemesis.js and the PC step
    threatLine, partyFacts, foeNames,                 // a threatened killing blow on the turn sheet; the table for the MAGI (#113)
    breathe, breathPlan, breathRoll,                 // the spells that are a Breath attack (magic.js, magic-pc.js, #178)
    whirl: whirlPick, isWhirl,                        // "> Do: whirlwind <foe>" (do.js, #178)
    letGo,                                            // the blows at one who spent Fate to live (#138, fate.js)
    letAllGo,                                         // every blow still open, between two runs of a practice night (#204, practice.js)
    hurt,                                             // a crash, a fall off a cart (#131 Build 2, vehicle-wreck.js)
    say: tellDM, harm: spellHarm, touch: touchAttack, critical, forcedRoll: forced, roundAndNext,   // magic.js (#93) works through these
    // a player's touch spell (#93 Build 2a, magic-pc.js): their next Brawling roll at that target is the touch's test
    wantTouch,
    sheetCase: (test) => sheetCaseOf(test).why,       // #88 Build 2: why a roll is not a kept sheet attack (null: it is)
    // the same as panel.js's hook does with a roll, on this window's test; targets: token names standing in for the player's
    sheetRoll: async (test, { targets = null } = {}) => {
      const { td, why } = sheetCaseOf(test);
      if (!td) return { case: false, why };
      const targeted = targets ? targets.map((n) => tokenNamed(td.parent?.tokens?.contents ?? [...(td.parent?.tokens ?? [])], n)).filter(Boolean) : null;
      return { case: true, ...(await keepSheetAttack(test, td, { targeted })) };
    },
    defend: (actor, optId, handlerId) => rollDefence(actor, defenceOptions(actor).find((o) => o.id === optId || lc(o.name) === lc(optId)), handlerId),
  });
  console.log("Malus fight | ready");
}
