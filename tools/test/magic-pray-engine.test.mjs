// Tests for magic's pure half, Build 2b (issue #93; brief project-files/briefs/magic-and-prayers.md, step 2b): when the
// Wrath of the Gods waits for a reroll and what the table and the DM read meanwhile; Sin in the answer and the table
// state; the Opposed Test of a dispel, won, tied and lost; who is offered one and which NPC takes it by itself; the
// Round's record (who dispelled, which Lore on whom) and the Advantage it gives. The real check is
// dm-kit/build-test/magic/test-pc-praying.mjs in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/magic-engine.js")).href);

test("the Wrath after a player's prayer: at once when it passed, 30 seconds when it failed, Fortune or not", () => {
  const wrath = E.tablesToRoll({ wrath: "Wrath", wrathModifier: 20 }).roll;
  assert.deepEqual(wrath, [{ key: "wrath", label: "Wrath of the Gods", modifier: 20 }]);
  assert.equal(E.miscastHold({ pc: true, ok: true, fortune: 2, tables: wrath }), 0, "nothing rerolls a success");
  assert.equal(E.miscastHold({ pc: true, ok: false, fortune: 2, tables: wrath }), 30000);
  assert.equal(E.miscastHold({ pc: true, ok: false, fortune: 0, tables: wrath }), 30000, "a Dark Deal needs no Fortune");
  assert.equal(E.miscastHold({ pc: true, ok: false, fortune: 2, rerolled: true, tables: wrath }), 0, "a reroll stands");
  assert.equal(E.comingLine({ caster: "Anna", labels: ["Wrath of the Gods"], seconds: 30 }),
    "The Wrath of the Gods is coming for Anna: they may reroll (Fortune or a Dark Deal) within 30 seconds, and the reroll stands in its place.");
  assert.match(E.comingLine({ caster: "Lambert", labels: ["Minor Miscast"], seconds: 15 }), /^A Minor Miscast is coming for Lambert/);
  const hold = E.holdLine({ kind: "pray", caster: "Anna", player: "Riki", spell: "Blessing of Battle", labels: ["Wrath of the Gods"], seconds: 30 });
  assert.match(hold, /^\[Magic, from the DM Helper: a player's prayer waits\.\] Anna's Blessing of Battle failed and the Wrath of the Gods waits on Riki /);
  assert.match(hold, /tell nothing of the prayer or the Wrath, and apply nothing\. This line is yours alone: write none of it for the table\.$/);
  assert.match(E.holdLine({ caster: "Lambert", player: "Riki", spell: "Dart", labels: ["Minor Miscast"], seconds: 15 }),
    /^\[Magic, from the DM Helper: a player's cast waits\.\] .* tell nothing of the cast or the miscast, and apply nothing\. This line is yours alone: write none of it for the table\.$/);
});

test("a player's prayer told in one turn: its own tag, granted or refused, Sin before and after the Wrath", () => {
  const f = { pc: true, kind: "pray", caster: "Anna", spell: "Blessing of Battle", test: { roll: 31, target: 45, sl: 1 }, outcome: "granted", mods: [],
    tables: [{ label: "Wrath of the Gods", roll: 44, modifier: 20, name: "Cease", text: "No prayers for 2d10 + Sin points Rounds." }], sinWas: 2, sin: 1,
    scripted: true, targets: [{ name: "Gundrik", effects: [{ name: "Blessing of Battle", state: "on", duration: "6 Rounds" }] }] };
  const said = E.answerLine(f);
  assert.match(said, /^\[Magic, from the DM Helper: a player's prayer\. Rolled by the player/);
  assert.match(said, /The prayer is granted\./);
  assert.match(said, /Wrath of the Gods, rolled in the open: rolled 44 \+20: Cease\./);
  assert.match(said, /Sin was 2 at that roll \(the number its text counts by\), 1 now\./);
  assert.match(said, /Gundrik: Blessing of Battle is on them \(6 Rounds\)\./);
  const none = E.answerLine({ ...f, tables: [], sinWas: undefined, sin: 2 });
  assert.match(none, /Sin is 2 now\./);
  assert.doesNotMatch(E.answerLine({ ...f, tables: [], sinWas: undefined, sin: undefined }), /Sin/);
  assert.match(E.answerLine({ kind: "pray", caster: "Priest", spell: "Bless", test: { roll: 80, target: 45, sl: -4 }, outcome: "refused" }),
    /^\[Magic, from the DM Helper\. /, "an NPC's keeps Build 1's tag");
});

test("Sin: one off for a prayer that brought the Wrath, never under 0; the table state names it over 0 only", () => {
  assert.equal(E.sinAfterWrath(2), 1);
  assert.equal(E.sinAfterWrath(0), 0);
  assert.equal(E.sinWords("Anna", 2), "Anna has 2 Sin");
  assert.equal(E.sinWords("Anna", 0), "");
  assert.equal(E.sinLine({ who: "Anna", was: 0, now: 2, why: "broke an oath" }), "Anna's Sin goes from 0 to 2: broke an oath.");
  assert.equal(E.sinLine({ who: "Anna", was: 2, now: 1 }), "Anna's Sin goes from 2 to 1.");
});

test("a dispel is an Opposed Test: the higher SL wins, a tie goes to the higher skill, a loss leaves the opposed SL", () => {
  const cast = { sl: 3, skill: 55 };
  assert.deepEqual(E.dispelResult({ cast, dispel: { sl: 4, skill: 40 }, need: 0 }), { won: true, left: -1, stands: false });
  assert.deepEqual(E.dispelResult({ cast, dispel: { sl: 1, skill: 40 }, need: 2 }), { won: false, left: 2, stands: true });
  assert.deepEqual(E.dispelResult({ cast, dispel: { sl: 2, skill: 40 }, need: 2 }), { won: false, left: 1, stands: false }, "lost, but short of its number now");
  assert.deepEqual(E.dispelResult({ cast, dispel: { sl: 2, skill: 40 }, need: 6, power: true }), { won: false, left: 1, stands: true }, "Total Power: cast whatever its number");
  assert.equal(E.dispelResult({ cast, dispel: { sl: 9, skill: 40 }, need: 6, power: true }).stands, false, "but it can be dispelled");
  assert.equal(E.dispelResult({ cast, dispel: { sl: 3, skill: 60 }, need: 0 }).won, true, "a tie: the higher skill");
  assert.equal(E.dispelResult({ cast, dispel: { sl: 3, skill: 55 }, need: 0 }).won, false, "a tie all the way: the spell stands");
  assert.deepEqual(E.dispelResult({ cast, dispel: { sl: -2, skill: 40 }, need: 4 }), { won: false, left: 5, stands: true }, "the opposed SL, a poor dispel's too");
  assert.equal(E.needOf({ cn: 6, channelled: 4 }), 2);
  assert.equal(E.needOf({ cn: 4, channelled: 9 }), 0);
});

test("a dispel in words: won, stood, short; the cast's one answer says it was dispelled", () => {
  const roll = { roll: 22, target: 45, sl: 2 };
  assert.equal(E.dispelText({ who: "Lambert", roll, castSl: 1, won: true, left: -1, stands: false }),
    "Lambert dispelled it (Opposed Language (Magick) Test: 22 against 45, +2 SL, against its +1 SL).");
  assert.equal(E.dispelText({ who: "Cult Magus", roll, castSl: 5, won: false, left: 3, stands: true }),
    "Cult Magus tried to dispel it (Opposed Language (Magick) Test: 22 against 45, +2 SL, against its +5 SL): it stands, at +3 SL.");
  assert.equal(E.dispelText({ who: "Cult Magus", roll, castSl: 5, won: false, left: 3, stands: false }),
    "Cult Magus tried to dispel it (Opposed Language (Magick) Test: 22 against 45, +2 SL, against its +5 SL): +3 SL is left, short of its Casting Number.");
  const said = E.answerLine({ kind: "cast", caster: "Cult Magus", spell: "Dart", test: { roll: 31, target: 55, sl: 1 }, cn: 0, outcome: "dispelled", damaging: true,
    dispels: ["Lambert dispelled it (…)."], targets: [] });
  assert.match(said, /Casting Number 0\. It was cast, and dispelled: nothing happens\. Lambert dispelled it/);
  assert.doesNotMatch(said, /No target was named/);
  assert.match(E.answerLine({ kind: "cast", caster: "Cult Magus", spell: "Dart", test: { roll: 31, target: 55, sl: 1 }, cn: 0, outcome: "cast", damaging: true,
    dispels: ["Miri let it come (their player's choice)."], targets: [{ name: "Miri" }] }), /It is cast\. Miri let it come \(their player's choice\)\. Miri: /);
});

test("who may dispel: the skill, on their feet, once a Round, a target or one they see within Willpower yards", () => {
  const can = { skill: 45, wp: 30 };
  assert.equal(E.mayDispel({ ...can, target: true }), true);
  assert.equal(E.mayDispel({ ...can, near: [{ yards: 30, seen: true }] }), true);
  assert.equal(E.mayDispel({ ...can, near: [{ yards: 31, seen: true }, { yards: 4, seen: false }] }), false);
  assert.equal(E.mayDispel({ ...can, skill: 0, target: true }), false, "no Language (Magick)");
  assert.equal(E.mayDispel({ ...can, down: true, target: true }), false, "Surprised, Stunned or Unconscious");
  assert.equal(E.mayDispel({ ...can, spent: true, target: true }), false, "one a Round");
  assert.equal(E.mayDispel({ ...can }), false);
  // an NPC takes it by itself only as an unwilling target, and unless the DM switched it off
  assert.equal(E.npcDispels({ skill: 45, target: true, casterSide: 1, targetSide: -1 }), true);
  assert.equal(E.npcDispels({ skill: 45, target: true, casterSide: -1, targetSide: -1 }), false, "its own side's spell");
  assert.equal(E.npcDispels({ skill: 45, target: true, casterSide: -1, targetSide: -1, willing: false }), true, "the line says unwilling");
  assert.equal(E.npcDispels({ skill: 45, target: true, casterSide: 1, targetSide: -1, willing: true }), false);
  assert.equal(E.npcDispels({ skill: 45, target: true, casterSide: 1, targetSide: -1, off: true }), false, "> Do: dispel <name>, off");
  assert.equal(E.npcDispels({ skill: 45, target: true, casterSide: 1, targetSide: -1, spent: true }), false);
  assert.equal(E.npcDispels({ skill: 45, target: true, casterSide: 1, targetSide: -1, down: true }), false);
});

test("the Round's record: who dispelled and which Lore on whom, gone with the Round; +1 Advantage for the same Lore", () => {
  const at = { combat: "c1", round: 2 };
  let b = E.roundRecord(null, at);
  assert.deepEqual(b, { combat: "c1", round: 2, dispelled: [], lores: [] });
  b = E.withDispel(b, "tL"); b = E.withDispel(b, "tL");
  assert.deepEqual(b.dispelled, ["tL"]);
  b = E.withLore(b, ["tG", "tH"], ["Fire"]); b = E.withLore(b, ["tG"], ["fire"]); b = E.withLore(b, ["tG"], ["Life"]);
  assert.deepEqual(Object.fromEntries(b.lores.map((x) => [x.id, x.lores])), { tG: ["fire", "life"], tH: ["fire"] }, "a list: Foundry merges a flag's keys");
  assert.equal(E.roundRecord(b, at), b, "the same Round keeps it");
  assert.deepEqual(E.roundRecord(b, { combat: "c1", round: 3 }).lores, [], "the next Round starts empty");
  assert.deepEqual(E.roundRecord(b, { combat: "c2", round: 2 }).dispelled, []);
  assert.equal(E.sameLore(b, ["tH"], ["Fire"]), "tH");
  assert.equal(E.sameLore(b, ["tH"], ["Life"]), null);
  assert.equal(E.sameLore(b, ["tX"], ["Fire"]), null);
  assert.equal(E.sameLore(b, ["tG"], []), null, "a spell of no Lore");
  assert.equal(E.sameLoreText("Goblin", "Fire"), "+1 Advantage: Goblin already had a spell of the same Lore (Fire) cast on it this Round");
});

test("the offer's buttons and what the table and the DM read while it waits", () => {
  assert.equal(E.dispelLabel({ spell: "Blast", sl: 3 }), "Dispel Blast (Language (Magick) against +3 SL)");
  assert.equal(E.dispelLabel({ spell: "Blast", sl: 0 }), "Dispel Blast (Language (Magick) against +0 SL)");
  assert.equal(E.letLabel({ spell: "Blast" }), "Blast: let it come");
  assert.match(E.offerLine({ caster: "Cult Magus", spell: "Blast", names: ["Lambert", "Miri"] }),
    /^\[Magic, from the DM Helper: a dispel waits\.\] Cult Magus's Blast is cast, and Lambert and Miri may dispel it: their player picks "Dispel" or "let it come"\. /);
  assert.match(E.offerLine({ caster: "Cult Magus", spell: "Blast", names: ["Lambert"] }), /tell nothing of what it does, and apply nothing\.$/);
  assert.equal(E.offerWords({ caster: "Cult Magus", spell: "Blast", names: ["Lambert"] }), "Cult Magus's Blast waits on Lambert: dispel it, or let it come");
});

test("the cast after the dispels, one after the other, and again when its own SL changed", () => {
  const d = (who, sl, skill = 40) => ({ who, roll: { roll: 30, target: 45, sl }, skill });
  const two = E.afterDispels({ sl: 5, skill: 55, need: 2, dispels: [d("Cult Magus", 1), d("Hedge Witch", 3)] });
  assert.deepEqual([two.left, two.won, two.stands, two.texts.length], [1, false, false, 2]);
  assert.match(two.texts[1], /^Hedge Witch tried to dispel it .* against its \+4 SL\): \+1 SL is left, short of its Casting Number\.$/);
  const plus = E.afterDispels({ sl: 6, skill: 55, need: 2, dispels: [d("Cult Magus", 1), d("Hedge Witch", 3)] });
  assert.deepEqual([plus.left, plus.stands], [2, true], "the caster's +1 SL makes it stand");
  assert.deepEqual(E.afterDispels({ sl: 1, skill: 55, dispels: [d("A", 4), d("B", 9)] }).texts.length, 1, "gone at the first: the second is not told");
  assert.deepEqual(E.afterDispels({ sl: 3 }), { left: 3, won: false, stands: true, texts: [] });
});

test("the SL left to overcast with after a dispel", () => {
  assert.equal(E.spareAfter({ left: 5, need: 2 }), 3);
  assert.equal(E.spareAfter({ left: 1, need: 2 }), 0);
  assert.equal(E.spareAfter({ left: 1, need: 2, tens: 4 }), 4, "Total Power's tens die stays");
  assert.equal(E.spareAfter({ left: 7, need: 2, wom: false }), 2, "Core: one for each +2 SL");
});

test("a player's dispel that falls short waits for their Fortune only where it could count", () => {
  const at = { cast: { sl: 3, skill: 55 }, need: 0 };
  assert.equal(E.dispelHold({ ...at, dispel: { sl: 1, skill: 40 }, fortune: 1 }), 0, "a Test that passed cannot be rerolled, and +1 SL is not enough");
  assert.equal(E.dispelHold({ ...at, dispel: { sl: -2, skill: 40 }, fortune: 1, failed: true }), E.HOLD_MS.reroll);
  assert.equal(E.dispelHold({ ...at, dispel: { sl: 3, skill: 40 }, fortune: 1 }), E.HOLD_MS.reroll, "+1 SL beats it");
  assert.equal(E.dispelHold({ cast: { sl: 3, skill: 55 }, need: 2, dispel: { sl: 1, skill: 40 }, fortune: 1 }), E.HOLD_MS.reroll, "+1 SL takes it under its number");
  assert.equal(E.dispelHold({ ...at, dispel: { sl: -2, skill: 40 }, fortune: 0, failed: true }), 0);
  assert.equal(E.dispelHold({ ...at, dispel: { sl: -2, skill: 40 }, fortune: 2, failed: true, spent: true }), 0, "spent on it already");
  assert.equal(E.dispelHold({ ...at, dispel: { sl: 4, skill: 40 }, fortune: 2 }), 0, "won: nothing to wait for");
});

test("the offer's other lines: the table's, the run's wait, a dispel after the end", () => {
  assert.equal(E.offerPost({ caster: "Cult Magus", spell: "Blast", names: ["Lambert"] }), "Cult Magus casts Blast. Lambert may dispel it or let it come, on their gold buttons; the spell waits for that.");
  assert.match(E.offerWaitedLine({ what: "> Cast: Cult Magus, Blast on Lambert", names: ["Lambert"], minutes: 5 }), /^\[Magic, from the DM Helper: a dispel waits\.\] "> Cast: Cult Magus, Blast on Lambert" still waits on Lambert after 5 minutes .* never send the line again\.$/);
  assert.match(E.dispelShortPost({ who: "Lambert", spell: "Blast", seconds: 15 }), /^Lambert's dispel does not stop Blast: they may spend Fortune on it .* within 15 seconds\.$/);
  assert.equal(E.dispelLatePost({ who: "Lambert", spell: "Blast" }), "Blast is settled already: Lambert's dispel roll changes nothing.");
  assert.equal(E.awayText("Lambert"), "Lambert could have dispelled it, but their player is away.");
});
