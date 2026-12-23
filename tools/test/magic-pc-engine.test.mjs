// Tests for magic's pure half, Build 2a (issue #93; brief project-files/briefs/magic-and-prayers.md, "Build 2", step
// 2a, and "How to check it worked": the standing modifier's grammar, its sum and its refusals; what is filled into a
// dialog; when a miscast waits and for how long; when a cast is applied at once and when it waits for the button; held
// power). The real check is dm-kit/build-test/magic/test-pc-casting.mjs in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/magic-engine.js")).href);
const FIGHT = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/fight.js")).href);

test("a standing modifier: what the line may say, and what it refuses", () => {
  assert.deepEqual(E.standingCheck({ kind: "casting", who: "Lambert", tens: -10, for: { n: 6, unit: "rounds" }, why: "Cloying Tongue" }),
    { kind: "casting", here: false, who: "Lambert", off: false, tens: -10, sl: 0, lore: "", none: false, for: { n: 6, unit: "rounds" }, why: "Cloying Tongue" });
  assert.equal(E.standingCheck({ kind: "casting", here: true, sl: 1, lore: "Ghyran", why: "the old grove" }).lore, "Ghyran");
  assert.equal(E.standingCheck({ kind: "casting", here: true, tens: -10, lore: "Ghyran" }).lore, "", "a Lore keeps only an SL change");
  const none = E.standingCheck({ kind: "praying", who: "Sister Anna", none: true, tens: -10, why: "Speak in Tongues" });
  assert.equal(none.none, true); assert.equal(none.tens, 0, "none needs no number");
  assert.deepEqual(E.standingCheck({ kind: "casting", who: "Lambert", off: true }), { kind: "casting", here: false, who: "Lambert", off: true });
  assert.match(E.standingCheck({ kind: "dancing", who: "x", tens: -10 }).error, /neither casting nor praying/);
  assert.match(E.standingCheck({ kind: "casting", tens: -10 }).error, /names nobody/);
  assert.match(E.standingCheck({ kind: "casting", who: "x" }).error, /changes nothing/);
  assert.match(E.standingCheck({ kind: "casting", who: "x", tens: -15 }).error, /in tens/);
  assert.match(E.standingCheck({ kind: "casting", who: "x", tens: -10, for: { n: 2, unit: "weeks" } }).error, /rounds, minutes, hours or days/);
});

test("standing modifiers add up for their own kind; a Lore's SL only for that Lore; none stops it", () => {
  const list = [
    { kind: "casting", tens: -10, why: "Cloying Tongue", on: "Lambert" },
    { kind: "casting", sl: -1, why: "the Winds are thin", on: "here" },
    { kind: "casting", sl: 1, lore: "Ghyran", why: "the old grove", on: "here" },
    { kind: "praying", tens: -10, why: "Heed My Lessons", on: "Lambert" },
  ];
  const fire = E.standingSum(list, { kind: "casting", lores: ["Fire"], winds: ["Aqshy"] });
  assert.equal(fire.tens, -10); assert.equal(fire.sl, -1); assert.equal(fire.none, null); assert.equal(fire.count, 2);
  assert.deepEqual(fire.words, ["-10 (Cloying Tongue)", "-1 SL (the Winds are thin), here"]);
  const life = E.standingSum(list, { kind: "casting", lores: ["Life"], winds: ["Ghyran"] });
  assert.equal(life.sl, 0, "the grove's +1 counts for Ghyran by its Wind");
  assert.ok(E.loreMatches("the Lore of Life", { lores: ["life"] }));
  assert.equal(E.standingSum(list, { kind: "praying" }).tens, -10);
  const stop = E.standingSum([...list, { kind: "casting", none: true, why: "Speak in Tongues" }], { kind: "casting" });
  assert.equal(stop.none.why, "Speak in Tongues");
});

test("the book's limits: code's part is cut so that everything stays -30 to +60, never pushed the other way", () => {
  assert.equal(E.withinLimits({ base: -20, add: -20 }), -10);
  assert.equal(E.withinLimits({ base: 0, add: -20 }), -20);
  assert.equal(E.withinLimits({ base: -40, add: -10 }), 0, "the player's own already past it: code adds nothing more");
  assert.equal(E.withinLimits({ base: -40, add: 0 }), 0, "and never lifts the player's own");
  assert.equal(E.withinLimits({ base: 50, add: 20 }), 10);
});

test("how long it lasts: rounds of this fight, else the game clock; when it is over", () => {
  const c = { id: "c1", round: 3, turn: 1 };
  const r = E.standingTime({ n: 2, unit: "rounds" }, { combat: c, worldTime: 1000 });
  assert.deepEqual(r.duration, { rounds: 2, startRound: 3, startTurn: 1, combat: "c1" });
  assert.deepEqual(r.ends, { combat: "c1", round: 5 });
  assert.equal(E.standingOver(r.ends, { combats: [{ id: "c1", round: 4 }] }), false);
  assert.equal(E.standingOver(r.ends, { combats: [{ id: "c1", round: 5 }] }), true);
  assert.equal(E.standingOver(r.ends, { combats: [] }), true, "the fight ended: its rounds are over");
  assert.equal(E.standingLeft(r.ends, { combats: [{ id: "c1", round: 4 }] }), "1 Round left");
  const m = E.standingTime({ n: 4, unit: "minutes" }, { worldTime: 1000 });
  assert.deepEqual(m.ends, { time: 1240 }); assert.equal(m.words, "4 minutes");
  assert.equal(E.standingOver(m.ends, { worldTime: 1239 }), false);
  assert.equal(E.standingOver(m.ends, { worldTime: 1240 }), true);
  const out = E.standingTime({ n: 3, unit: "rounds" }, { combat: null, worldTime: 0 });
  assert.deepEqual(out.ends, { time: 30 }); assert.match(out.words, /30 seconds of game time: no fight is on/);
  assert.equal(E.standingTime(null).ends, null);
  assert.equal(E.standingOver(null, {}), false);
});

test("the dialog: armour, a grimoire, standing modifiers, influence, Channel until success in a fight; none refuses", () => {
  const armour = E.armourPenalty({ locations: [{ loc: "body", layers: [{ value: 2, type: "mail" }] }] });
  const standing = E.standingSum([{ kind: "casting", tens: -10, why: "Cloying Tongue", on: "Lambert" }], { kind: "casting" });
  const f = E.fillFor({ kind: "cast", who: "Lambert", armour, standing, influence: { on: true, why: "a warpstone shard" },
    grimoire: E.grimoireFill({ memorised: false, cn: 4 }) });
  assert.equal(f.refuse, null);
  assert.equal(f.sl, -6, "-2 armour, -4 the grimoire's doubled number");
  assert.equal(f.tens, -10); assert.equal(f.influence, true); assert.equal(f.noUntil, false);
  assert.deepEqual(f.notes, ["-2 SL for armour (2 Armour Points on the body)",
    "-4 SL: not memorised, so cast from a grimoire with its Casting Number doubled (4 to 8; Winds of Magic)",
    "-10 (Cloying Tongue) (a standing modifier)", "Malignant Influence here (a warpstone shard): a failed cast or channel is a Minor Miscast"]);
  const ch = E.fillFor({ kind: "channel", inFight: true });
  assert.equal(ch.noUntil, true); assert.match(ch.notes[0], /no "Channel until success"/);
  const pray = E.fillFor({ kind: "pray", armour, influence: { on: true } });
  assert.equal(pray.sl, 0); assert.equal(pray.influence, false, "armour and influence have no part in a prayer");
  const no = E.fillFor({ kind: "cast", who: "Lambert", standing: E.standingSum([{ kind: "casting", none: true, why: "Speak in Tongues" }]) });
  assert.equal(no.refuse, "Lambert cannot cast or channel now: no casting or channelling at all (Speak in Tongues).");
  assert.equal(E.grimoireFill({ memorised: true, cn: 4 }), null);
  assert.equal(E.grimoireFill({ memorised: false, cn: 0 }), null, "a Petty spell's 0 doubles to 0");
  assert.equal(E.grimoireFill({ memorised: false, cn: 4, doubled: true }), null, "the system doubled it already");
  assert.match(E.inEffectText("Mantle", ["Gundrik", "Miri"]), /^Mantle is still in effect on Gundrik and Miri: it must end or be dispelled/);
});

test("a miscast after a player's roll: at once after a success, waits after a failed roll, by the fight engine's times", () => {
  assert.equal(E.HOLD_MS.reroll, FIGHT.REROLL_MS); assert.equal(E.HOLD_MS.dear, FIGHT.DEAR_MS);
  const minor = [{ key: "minormis", label: "Minor Miscast" }], major = [{ key: "majormis", label: "Major Miscast" }];
  assert.equal(E.miscastHold({ pc: true, ok: true, fortune: 2, tables: minor }), 0, "a Critical Casting: nothing rerolls a success");
  assert.equal(E.miscastHold({ pc: true, ok: false, fortune: 2, tables: minor }), 15000);
  assert.equal(E.miscastHold({ pc: true, ok: false, fortune: 0, tables: minor }), 0, "no Fortune: a Minor one lands at once");
  assert.equal(E.miscastHold({ pc: true, ok: false, fortune: 0, tables: major }), 30000, "a Major one waits, Fortune or not (a Dark Deal)");
  assert.equal(E.miscastHold({ pc: true, ok: false, fortune: 2, rerolled: true, tables: major }), 0, "the reroll stands");
  assert.equal(E.miscastHold({ pc: false, ok: false, fortune: 2, tables: major }), 0, "an NPC's: at once");
  assert.equal(E.miscastHold({ pc: true, ok: false, fortune: 2, tables: [] }), 0);
  assert.equal(E.comingLine({ caster: "Lambert", labels: ["Minor Miscast"], seconds: 15 }),
    "A Minor Miscast is coming for Lambert: they may reroll (Fortune or a Dark Deal) within 15 seconds, and the reroll stands in its place.");
  assert.match(E.holdLine({ caster: "Lambert", player: "Riki", spell: "Dart", labels: ["Major Miscast"], seconds: 30 }),
    /^\[Magic, from the DM Helper: a player's cast waits\.\] Lambert's Dart failed and a Major Miscast waits on Riki .* tell nothing of the cast or the miscast/);
});

test("a successful cast: applied at once with nothing to choose; else it waits for the player's choices", () => {
  assert.deepEqual(E.waitsFor({ targets: 1 }), []);
  assert.deepEqual(E.waitsFor({ targets: 1, spare: 2 }), ["overcast"]);
  assert.deepEqual(E.waitsFor({ critical: true, targets: 1 }), ["boon"]);
  assert.deepEqual(E.waitsFor({ critical: true, boon: "wound", targets: 1 }), []);
  assert.deepEqual(E.waitsFor({ targets: 0 }), ["target"]);
  assert.deepEqual(E.waitsFor({ targets: 0, needsTarget: false }), [], "a spell on oneself needs no target");
  assert.equal(E.needsTarget("You"), false); assert.equal(E.needsTarget("Special"), false); assert.equal(E.needsTarget("1"), true);
  assert.equal(E.needsTarget("AoE (Willpower Bonus yards)"), true, "a player targets those in the area");
  assert.equal(E.applyLabel({ spell: "Dart", targets: ["Goblin"] }), "Dart: apply to Goblin");
  assert.equal(E.applyLabel({ spell: "Dart", targets: [] }), "Dart: target someone, then apply");
  assert.equal(E.applyLabel({ spell: "Aethyric Armour", self: true }), "Aethyric Armour: apply it");
  assert.equal(E.applyLabel({ spell: "Dart", critical: true }), "Dart: pick the Critical Casting's boon");
  assert.deepEqual(E.spentOvercasts({ damage: { count: 2 }, range: { count: 0 }, target: { count: 1, AoE: true } }), ["damage x2", "area"]);
  assert.equal(E.playerOvercastText({ usage: { damage: { count: 1 } }, available: 1 }), "Overcast by the player: damage, 1 SL left unspent.");
  assert.equal(E.playerOvercastText({ usage: {}, available: 2 }), "2 SL spare, not overcast (the player's choice).");
});

test("a player's cast told in one turn, with its own tag and the player's boon", () => {
  const t = E.answerLine({ pc: true, kind: "cast", caster: "Lambert", spell: "Dart", test: { roll: 22, target: 55, sl: 3 }, cn: 0,
    mods: ["-1 SL for armour (1 Armour Point on the body)"], outcome: "cast", critical: true, boon: "wound", damaging: true,
    overcast: "Overcast by the player: damage.", targets: [{ name: "Goblin", damage: { amount: 6, loc: "body", before: 8, after: 2 }, effects: [] }] });
  assert.ok(t.startsWith(E.PC_TAG));
  assert.match(t, /Lambert cast Dart: 22 against 55, \+3 SL \(-1 SL for armour/);
  assert.match(t, /A Critical Casting: Critical Cast \(a Critical Wound on each one it wounds\), the player's pick\./);
  assert.match(t, /Overcast by the player: damage\. Goblin: 6 damage, body: Wounds 8 -> 2\./);
});

test("held power: once a Lore, and the words", () => {
  const h = E.heldOf([{ name: "Dart", sl: 3, wind: "Aqshy" }, { name: "Fireball", sl: 3, wind: "Aqshy" }, { name: "Glow", sl: 0, wind: "Hysh" }]);
  assert.deepEqual(h, [{ what: "Aqshy", sl: 3, spells: ["Dart", "Fireball"] }]);
  assert.equal(E.heldWords("Lambert", h), "Lambert holds 3 SL of Aqshy");
  assert.equal(E.heldWords("Lambert", []), "");
  assert.deepEqual(E.HELD_TEST, { skill: "Cool", difficulty: "hard" });
  assert.equal(E.heldLostText({ who: "Lambert", held: h, test: "78 against 45, -3 SL", table: "Minor Miscast, rolled in the open: 37." }),
    "Lambert lost hold of the power (Hard Cool Test, 78 against 45, -3 SL): 3 SL of Aqshy gone. Minor Miscast, rolled in the open: 37.");
});

test("a player's touch in a fight waits on their own Brawling roll", () => {
  const line = E.answerLine({ pc: true, kind: "cast", caster: "Lambert", spell: "Burning Touch", test: { roll: 12, target: 50, sl: 4 }, cn: 2,
    outcome: "cast", scripted: true, targets: [{ name: "Goblin", touch: { rolls: "Lambert" } }] });
  assert.match(line, /Goblin: the touch waits on Lambert's Opposed Melee \(Brawling\) Test, rolled by their player from their gold button/);
});
