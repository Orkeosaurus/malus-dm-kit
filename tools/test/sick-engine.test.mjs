// Tests for disease and healing (issue #94 Build 1, 2026-12-16; brief project-files/briefs/disease-and-healing.md):
// the engine (malus-narrator/sick-engine.js) on made-up people. Run anywhere with Node 18+:
//   node --test tools/test/sick-engine.test.mjs
// The real check is the PC step (dm-kit/build-test/disease-and-healing/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const E = await import(pathToFileURL(path.join(MOD, "sick-engine.js")).href);

// ---------- the data file ----------
test("symptoms.json parses and the engine's fallback table is the same rows", () => {
  const f = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/symptoms.json"), "utf8"));
  assert.deepEqual(f.symptoms, E.DEFAULT_SYMPTOMS);
  for (const r of f.symptoms) assert.ok(r.name && r.page && r.daily?.test && r.daily?.fail, r.name);
  const map = JSON.parse(readFileSync(path.join(ROOT, "tools/deploy-map.json"), "utf8"));
  assert.ok(JSON.stringify(map).includes("symptoms.json"), "deploy-map.json carries symptoms.json to Foundry");
});

// ---------- the rest word ----------
test("rest word: three kinds, names for the easy day, a wrong word says so", () => {
  assert.deepEqual(E.restOf({}), { word: null, easy: [] });
  assert.equal(E.restOf({ rest: "Easy" }).word, "easy");
  assert.equal(E.restOf({ rest: "sleep" }).word, "sleep");
  assert.equal(E.restOf({ rest: "rough" }).word, "rough");
  assert.deepEqual(E.restOf({ rest: "sleep", easy: "Miri and Lambert" }).easy, ["miri", "lambert"]);
  assert.match(E.restOf({ rest: "nap" }).error, /not a kind of night/);
  assert.ok(E.namedIn(["miri"], "Miri Starling (Tutorial)"));
  assert.ok(!E.namedIn(["miri"], "Gundrik Gimlisnev"));
});
test("a pass over a dawn with someone wounded and no rest word is refused; otherwise not", () => {
  assert.match(E.refusal({ dawns: 1, word: null, wounded: ["Miri"] }), /this crosses a dawn and Miri is wounded\. Say rest: easy, sleep or rough/);
  assert.match(E.refusal({ dawns: 2, word: null, wounded: ["Miri", "Otto"] }), /Miri and Otto are wounded/);
  assert.equal(E.refusal({ dawns: 0, word: null, wounded: ["Miri"] }), null);
  assert.equal(E.refusal({ dawns: 1, word: "rough", wounded: ["Miri"] }), null);
  assert.equal(E.refusal({ dawns: 1, word: null, wounded: [] }), null);
});

// ---------- Wounds ----------
test("Wounds given back stop at max less what the book holds back", () => {
  assert.deepEqual(E.giveWounds({ value: 7, max: 12, held: 1, amount: 9 }), { after: 11, healed: 4, short: 1 });
  assert.deepEqual(E.giveWounds({ value: 7, max: 12, amount: 2 }), { after: 9, healed: 2, short: 0 });
  assert.deepEqual(E.giveWounds({ value: 12, max: 12, held: 1, amount: 3 }), { after: 12, healed: 0, short: 1 }, "never takes Wounds away");
  assert.equal(E.heldBack({ wounded: 2, amputations: 1 }), 3);
  assert.ok(E.isWounded({ value: 10, max: 12, held: 1 }));
  assert.ok(!E.isWounded({ value: 11, max: 12, held: 1 }));
  assert.equal(E.restHeal({ sl: 2, tb: 3 }), 5);
  assert.equal(E.restHeal({ sl: -5, tb: 3 }), 0, "a bad night heals nothing, never harms");
});

// ---------- one night ----------
const hurt = { value: 5, max: 12, tb: 3, held: 0 };
test("a night: who rolls, how, and who heals nothing", () => {
  assert.equal(E.night({ kind: "pc", here: false, ...hurt }, { word: "sleep" }).why, "away");
  assert.equal(E.night({ kind: "pc", here: true, ...hurt }, { hand: true }).why, "hand");
  assert.equal(E.night({ kind: "pc", here: true, ...hurt }, { word: null }).why, "no word");
  assert.equal(E.night({ kind: "pc", here: true, ...hurt }, { word: "rough" }).why, "rough");
  assert.equal(E.night({ kind: "pc", here: true, ...hurt, fasting: true }, { word: "easy" }).why, "fasting");
  assert.equal(E.night({ kind: "pc", here: true, value: 12, max: 12, tb: 3 }, { word: "easy" }).why, "full");
  assert.deepEqual(E.night({ kind: "pc", here: true, ...hurt }, { word: "sleep", dawns: 1 }), { why: null, first: false, roll: "offer", easy: 0 });
  assert.deepEqual(E.night({ kind: "pc", here: true, ...hurt }, { word: "easy", dawns: 3 }), { why: null, first: false, roll: "open", easy: 3 });
  assert.equal(E.night({ kind: "pc", here: true, ...hurt, offer: { k: 1, easy: false } }, { word: "sleep", dawns: 1 }).first, true);
  assert.equal(E.night({ kind: "hireling", ...hurt }, { word: "sleep", dawns: 1 }).roll, "open");
  assert.equal(E.night({ kind: "pc", here: true, ...hurt, easyNamed: true }, { word: "sleep", dawns: 1 }).easy, 3, "easy: names give the easy day beside another word");
  assert.equal(E.night({ kind: "pc", here: true, ...hurt, easyNamed: true }, { word: "rough", dawns: 1 }).why, "rough");
});
test("a recurring NPC sleeps each night whatever the party did; easy only when named; rolled hidden", () => {
  assert.deepEqual(E.night({ kind: "npc", ...hurt }, { word: "rough", dawns: 1 }), { why: null, first: false, roll: "hidden", easy: 0 });
  assert.equal(E.night({ kind: "npc", ...hurt }, { word: null, dawns: 1 }).roll, "hidden");
  assert.equal(E.night({ kind: "npc", ...hurt, easyNamed: true }, { word: "sleep" }).easy, 3);
  assert.equal(E.night({ kind: "npc", ...hurt }, { hand: true }).why, "hand");
});

// ---------- the days of an illness ----------
test("an item's next count: incubation, duration, the last day, dice not yet rolled, nothing to count", () => {
  const dis = (o) => ({ type: "disease", incubation: { value: "3", unit: "days" }, duration: { value: "5", unit: "days", active: false }, symptoms: "Fever, Lingering (Challenging)", ...o });
  assert.deepEqual(E.itemStep(dis()), { do: "click", phase: "incubation", unit: "days", left: 2 });
  assert.deepEqual(E.itemStep(dis({ incubation: { value: "1d10", unit: "days" } })), { do: "click", phase: "start", unit: "days" });
  assert.equal(E.itemStep(dis({ incubation: { value: "Instant", unit: "" } })).do, "skip");
  assert.deepEqual(E.itemStep(dis({ duration: { value: "5", unit: "days", active: true } })), { do: "click", phase: "duration", unit: "days", left: 4 });
  assert.deepEqual(E.itemStep(dis({ duration: { value: "1", unit: "days", active: true } })), { do: "last", unit: "days", lingering: "challenging" });
  assert.deepEqual(E.itemStep(dis({ duration: { value: "1", unit: "days", active: true }, symptoms: "Fever" })), { do: "last", unit: "days", lingering: null });
  assert.equal(E.itemStep(dis({ duration: { value: "1d10", unit: "days", active: true } })).phase, "start");
  assert.deepEqual(E.itemStep({ type: "injury", duration: { value: "12", unit: "days" } }), { do: "click", phase: "duration", unit: "days", left: 11 });
  assert.equal(E.itemStep({ type: "injury", duration: { value: "0", unit: "days" } }).do, "skip");
  assert.equal(E.itemStep({ type: "injury", permanent: true, duration: { value: "3" } }).why, "permanent");
  assert.equal(E.itemStep({ type: "injury", duration: { value: "", unit: "" } }).do, "skip");
});
test("units: days count at dawn, hours and weeks by the clock, rounds are left alone", () => {
  assert.equal(E.unitOf("Days"), "dawn");
  assert.equal(E.unitOf(""), "dawn");
  assert.equal(E.unitOf("hours"), 3600);
  assert.equal(E.unitOf("weeks"), 7 * 86400);
  assert.equal(E.unitOf("rounds"), null);
  assert.deepEqual(E.clockClicks(0, 3 * 3600 + 10, 3600), { clicks: 3, at: 3 * 3600 });
  assert.deepEqual(E.clockClicks(NaN, 500, 3600), { clicks: 0, at: 500 });
  assert.deepEqual(E.clockClicks(100, 50, 3600), { clicks: 0, at: 100 });
});

// ---------- symptoms ----------
test("symptoms are read from the disease's own text", () => {
  assert.deepEqual(E.symptomsOf("Fever, Lingering (Challenging), Malaise, Wounded"),
    [{ name: "fever", grade: "" }, { name: "lingering", grade: "challenging" }, { name: "malaise", grade: "" }, { name: "wounded", grade: "" }]);
  assert.deepEqual(E.symptomsOf("<p>Blight (Moderate), Coughs and Sneezes</p>")[0], { name: "blight", grade: "moderate" });
  assert.equal(E.lingeringOf("Malaise, Lingering (Very Hard)"), "vhard");
  assert.equal(E.lingeringOf("Malaise"), null);
});
test("daily tests: Blight by its grade, Gangrene, a Wounded sore unless tended or already festering", () => {
  const ds = [{ name: "Minor Infection", active: true, symptoms: "Lingering (Easy), Malaise, Wounded" },
    { name: "The Black Plague", active: true, symptoms: "Blight (Severe), Buboes" },
    { name: "Ratte Fever", active: false, symptoms: "Wounded" }];
  const t = E.dailyTests(ds);
  assert.deepEqual(t.map((x) => [x.disease, x.symptom, x.difficulty]), [["Minor Infection", "Wounded", "average"], ["The Black Plague", "Blight", "average"]]);
  assert.match(t[0].fail, /Festering Wound/);
  assert.deepEqual(E.dailyTests(ds, { tended: true }).map((x) => x.symptom), ["Blight"]);
  assert.deepEqual(E.dailyTests(ds, { hasFestering: true }).map((x) => x.symptom), ["Blight"]);
  assert.equal(E.dailyTests([{ name: "X", active: true, symptoms: "Blight" }])[0].difficulty, "veasy");
  assert.equal(E.dailyTests([{ name: "X", active: true, symptoms: "Blight (Moderate)" }])[0].difficulty, "easy");
  assert.deepEqual(E.woundedSores([...ds, { name: "Rot", active: true, symptoms: "Gangrene" }]).map((s) => s.disease), ["Minor Infection", "Rot"]);
  assert.equal(E.heldText(E.woundedSores(ds)), "1 Wound stays open: Wounded (Minor Infection)");
});
test("the Lingering test by the book (Core p. 189)", () => {
  assert.deepEqual(E.lingering({ ok: true, sl: 0 }), { end: true });
  assert.deepEqual(E.lingering({ ok: false, sl: 0 }), { extend: true });
  assert.deepEqual(E.lingering({ ok: false, sl: -1 }), { extend: true });
  assert.deepEqual(E.lingering({ ok: false, sl: -2 }), { end: true, add: "Festering Wound" });
  assert.deepEqual(E.lingering({ ok: false, sl: -5 }), { end: true, add: "Festering Wound" });
  assert.deepEqual(E.lingering({ ok: false, sl: -6 }), { end: true, add: "Blood Rot" });
  assert.deepEqual(E.lingering({ ok: false, sl: -1, roll: 55 }), { end: true, add: "Blood Rot" }, "a Fumble is an Astounding Failure (table rule 11-28)");
  assert.deepEqual(E.lingering({ ok: false, sl: 0, roll: 99 }), { end: true, add: "Blood Rot" });
});

// ---------- the Heal skill ----------
test("a Heal test line's endings: the patient, the ending, what was used", () => {
  assert.deepEqual(E.healEnds(["on Miri"]), { on: "Miri", mode: "heal", used: [], rest: [] });
  assert.deepEqual(E.healEnds(["on Miri", "staunch"]), { on: "Miri", mode: "staunch", used: [], rest: [] });
  assert.deepEqual(E.healEnds(["on Miri", "dressed with a healing poultice", "+10 good light"]), { on: "Miri", mode: "dressed", used: ["a healing poultice"], rest: ["+10 good light"] });
  assert.deepEqual(E.healEnds(["on Miri", "dressed", "with bandages"]).used, ["bandages"]);
  assert.equal(E.healEnds(["on Miri", "tend"]).mode, "tend");
  assert.equal(E.healEnds(["+10 good light"]), null);
});
test("what a Heal roll does: Intelligence Bonus plus SL, a cost below 0, one roll each, the endings", () => {
  assert.deepEqual(E.healOutcome({ ok: true, sl: 2 }, { ib: 3 }), { mode: "heal", heal: 5, cost: 0, infection: false, bleedOff: 0, tend: false, dressed: false });
  assert.equal(E.healOutcome({ ok: false, sl: -2 }, { ib: 3 }).heal, 0);
  assert.equal(E.healOutcome({ ok: false, sl: -2 }, { ib: 3 }).cost, 0);
  assert.equal(E.healOutcome({ ok: false, sl: -5 }, { ib: 3 }).cost, 2);
  const bad = E.healOutcome({ ok: false, sl: -6 }, { ib: 3 });
  assert.equal(bad.cost, 3);
  assert.equal(bad.infection, true);
  assert.equal(E.healOutcome({ ok: false, sl: -1, roll: 55 }, { ib: 3 }).infection, true);
  assert.match(E.healOutcome({ ok: true, sl: 2 }, { ib: 3, had: true }).refused, /one Heal roll/);
  assert.equal(E.healOutcome({ ok: true, sl: 2 }, { ib: 3, mode: "staunch", bleeding: 5 }).bleedOff, 3);
  assert.equal(E.healOutcome({ ok: true, sl: 4 }, { ib: 3, mode: "staunch", bleeding: 2 }).bleedOff, 2);
  assert.equal(E.healOutcome({ ok: true, sl: 4 }, { ib: 3, mode: "staunch", bleeding: 2, had: true }).bleedOff, 2, "staunching is not the one Heal roll");
  assert.equal(E.healOutcome({ ok: false, sl: -1 }, { ib: 3, mode: "staunch", bleeding: 2 }).bleedOff, 0);
  assert.equal(E.healOutcome({ ok: true, sl: 0 }, { mode: "tend" }).tend, true);
  assert.equal(E.healOutcome({ ok: true, sl: 1 }, { ib: 3, mode: "dressed" }).dressed, true);
  assert.equal(E.healOutcome({ ok: false, sl: -1 }, { ib: 3, mode: "dressed" }).dressed, false);
});
test("the Heal line: a token, a number, a reason", () => {
  assert.deepEqual(E.parseHealLine("> Heal: Miri, 4, a healing draught"), { who: "Miri", amount: 4, reason: "a healing draught" });
  assert.deepEqual(E.parseHealLine("> Heal: Bandit 2, +3"), { who: "Bandit 2", amount: 3, reason: "" });
  assert.equal(E.parseHealLine("> Heal: Miri"), null);
  assert.equal(E.parseHealLine("> Heal: Miri, 0"), null);
  assert.equal(E.parseHealLine("> Damage: Miri, 4"), null);
});

// ---------- words ----------
test("the lines the DM reads", () => {
  assert.equal(E.restLine("Miri", { nights: 3, healed: 9, after: 12, max: 12 }), "Miri: 3 nights, healed 9, now 12 of 12.");
  assert.equal(E.restLine("Miri", { nights: 1, healed: 4, after: 11, max: 12, held: "1 Wound stays open: Wounded (Minor Infection)" }),
    "Miri: 1 night, healed 4, now 11 of 12. 1 Wound stays open: Wounded (Minor Infection).");
  assert.match(E.restLine("Otto", { nights: 1, healed: 5, after: 9, max: 13, rolls: [{ roll: 23, target: 55, sl: 3 }], easy: 3, hidden: true }), /23 against 55, \+3 SL; 3 for the easy day\)\. \(to you alone\)$/);
  assert.match(E.healLine("Lambert", "Miri", { ok: true, sl: 2 }, E.healOutcome({ ok: true, sl: 2 }, { ib: 3 }), { ib: 3, healed: 5, after: 10, max: 12 }), /healed 5 \(Intelligence Bonus 3 \+ 2 SL\)\. Miri now 10 of 12\. This was Miri's one Heal roll/);
  assert.match(E.healLine("Lambert", "Miri", { ok: true, sl: 2 }, { refused: "they have had their one Heal roll" }), /they have had their one Heal roll\.$/);
  assert.equal(E.itemLine("Minor Infection", { do: "click", phase: "duration", left: 2 }), "Minor Infection, 2 days left");
  assert.equal(E.itemLine("Ratte Fever", { do: "click", phase: "incubation", left: 0 }), "Ratte Fever takes hold: its symptoms are on");
  assert.match(E.dueText({ offer: { k: 5 } }), /rest roll offered/);
  assert.equal(E.dueText({}), "");
});
test("state on a sheet is read safely", () => {
  assert.deepEqual(E.norm(null), { day: null, offer: null, heal: null, tend: null, clock: {} });
  assert.deepEqual(E.norm({ day: "5", offer: { k: 3, easy: 1 }, heal: 7, tend: 9, clock: { a: 4, b: "x" } }), { day: 5, offer: { k: 3, easy: true }, heal: 7, tend: 9, clock: { a: 4 } });
});

// ---------- Build 2: a fight's end, the disease line ----------
test("a fight's end: a Critical Wound, an Infected creature's Wounds, a Disease trait", () => {
  const people = [{ id: "t1", name: "Miri", kind: "pc" }, { id: "t2", name: "Gundrik", kind: "pc" }, { id: "t3", name: "Otto", kind: "hireling" }];
  const r = E.fightEnd({ people, crits: ["t1", "t9"], infected: [{ d: "t2", by: "Giant Rat 1" }, { d: "t2", by: "Giant Rat 1" }, { d: "t2", by: "Giant Rat 2" }, { d: "t9", by: "Giant Rat 1" }],
    diseased: [{ d: "t3", by: "Plague Rat", what: "The Black Plague" }, { d: "t1", by: "Plague Rat", what: "The Black Plague" }, { d: "t9", by: "Plague Rat", what: "" }] });
  assert.deepEqual(r.tests.map((t) => [t.name, t.cause, t.difficulty, t.adds, t.by]), [["Miri", "crit", "veasy", "Minor Infection", []], ["Gundrik", "infected", "easy", "Festering Wound", ["Giant Rat 1", "Giant Rat 2"]]]);
  assert.deepEqual(r.diseases, [{ by: "Plague Rat", what: "The Black Plague", names: ["Otto", "Miri"] }]);
  assert.deepEqual(E.fightEnd({ people, crits: [], infected: [], diseased: [] }), { tests: [], diseases: [] });
  const both = E.fightEnd({ people, crits: ["t1"], infected: [{ d: "t1", by: "Ghoul" }] });
  assert.equal(both.tests.length, 2, "a Critical Wound and an Infected creature are two tests");
});
test("a fight's end in words: owed, away, rolled, and nothing when nothing is asked", () => {
  const crit = { name: "Miri", cause: "crit", by: [], ...E.INFECTIONS.crit }, inf = { name: "Otto", cause: "infected", by: ["Ghoul 1", "Ghoul 2"], ...E.INFECTIONS.infected };
  assert.match(E.infectionLine(crit, { state: "owed" }), /^Miri, a Critical Wound: owes a Very Easy \(\+60\) Endurance Test, open in their player's window; a fail adds Minor Infection\. A Heal test with clean dressings before it is rolled drops it$/);
  assert.match(E.infectionLine(crit, { state: "away" }), /their player is away/);
  assert.match(E.infectionLine(inf, { state: "rolled", result: { roll: 97, target: 75, sl: -2, ok: false }, added: true }), /^Otto, wounded by Ghoul 1 and Ghoul 2, Infected: Easy \(\+40\) Endurance Test \(97 against 75, -2 SL\), failed: Festering Wound added, its incubation running$/);
  assert.match(E.infectionLine(inf, { state: "rolled", result: { roll: 12, target: 75, sl: 6, ok: true }, hidden: true }), /passed, no infection \(to you alone\)$/);
  assert.match(E.infectionLine(inf, { state: "rolled", result: { roll: 97, target: 75, sl: -2, ok: false }, added: false }), /could not find that illness/);
  assert.match(E.infectionLine(inf, { state: "refused", why: "no window" }), /not asked \(no window\); ask it yourself$/);
  assert.equal(E.fightEndText([], []), "");
  const text = E.fightEndText([E.infectionLine(crit, { state: "owed" })], [{ by: "Plague Rat", what: "The Black Plague", names: ["Miri", "Otto"] }]);
  assert.match(text, /^\[Fight's end, from the DM Helper: Infection: Miri, .*drops it\. Disease: Plague Rat has the Disease trait \(The Black Plague\) and wounded Miri and Otto\..*`> Do: disease <name>, The Black Plague, test endurance, <difficulty>`\. The tests are given by code \(Core p\. 187\): don't ask them again\.\]$/);
  assert.match(E.fightEndText([], [{ by: "Plague Rat", what: "", names: ["Miri"] }]), /^\[Fight's end, from the DM Helper: Disease: Plague Rat has the Disease trait and wounded Miri\..*<the disease>, test endurance, <difficulty>`\.\]$/);
  assert.equal(E.diseaseOfTrait("Disease (Ratte Fever)"), "Ratte Fever");
  assert.equal(E.diseaseOfTrait("Disease", "Packer's Pox"), "Packer's Pox");
  assert.equal(E.diseaseOfTrait("Disease"), "");
  assert.equal(E.isTraitNamed({ type: "trait", name: "Infected" }, "Infected"), true);
  assert.equal(E.isTraitNamed({ type: "trait", name: "Infestation" }, "Infected"), false);
  assert.equal(E.isTraitNamed({ type: "talent", name: "Infected" }, "Infected"), false);
});
test("the disease line: near names for a wrong one, days up and down", () => {
  const names = ["Ratte Fever", "The Black Plague", "Blood Rot", "Bloody Flux", "Minor Infection", "Festering Wound", "Packer's Pox"];
  assert.deepEqual(E.nearNames("Rat Fever", names), ["Ratte Fever"]);
  assert.deepEqual(E.nearNames("Black Plague", names), ["The Black Plague"]);
  assert.deepEqual(E.nearNames("Blood Fever", names).slice(0, 2), ["Blood Rot", "Ratte Fever"]);
  assert.deepEqual(E.nearNames("Zzz", names), []);
  assert.deepEqual(E.daysChange({ incubation: { value: "0" }, duration: { value: "6", active: true } }, -2), { path: "system.duration.value", value: "4", phase: "duration", left: 4, was: 6 });
  assert.equal(E.daysChange({ incubation: { value: "0" }, duration: { value: "2", active: true } }, -5).left, 1, "a treatment never ends it");
  assert.equal(E.daysChange({ incubation: { value: "3" }, duration: { value: "1d10", active: false } }, 2).value, "5");
  assert.equal(E.daysChange({ incubation: { value: "1" }, duration: { value: "1d10", active: false } }, -4).left, 0);
  assert.match(E.daysChange({ incubation: { value: "0" }, duration: { value: "1d10", active: true } }, -1).refused, /not a number of days/);
});

// ---------- Build 2: injuries ----------
test("an injury by its name: broken, torn, an amputation; the Heal line's two endings", () => {
  assert.deepEqual(E.injuryKind("Broken Bone (Minor)"), { kind: "broken", grade: "minor" });
  assert.deepEqual(E.injuryKind("Broken Bone (Major)"), { kind: "broken", grade: "major" });
  assert.deepEqual(E.injuryKind("Torn Muscle (Major)"), { kind: "torn", grade: "major" });
  assert.deepEqual(E.injuryKind("Severed Hand"), { kind: "amputation", grade: null });
  assert.deepEqual(E.injuryKind("Amputated Leg"), { kind: "amputation", grade: null });
  assert.deepEqual(E.injuryKind("Lost Eye"), { kind: "amputation", grade: null });
  assert.deepEqual(E.injuryKind("Odd Thing"), { kind: "other", grade: null });
  assert.deepEqual(E.injuryKind("Odd Thing", [{ name: "odd thing", kind: "amputation" }]), { kind: "amputation", grade: null });
  assert.deepEqual(E.healEnds(["on Gundrik", "injury Broken Arm"]), { on: "Gundrik", mode: "injury", used: [], rest: [], what: "Broken Arm" });
  assert.deepEqual(E.healEnds(["on Miri", "surgery on the Severed Hand", "Challenging"]), { on: "Miri", mode: "surgery", used: [], rest: ["Challenging"], what: "Severed Hand" });
  assert.deepEqual(E.healOutcome({ ok: true, sl: 2 }, { mode: "injury", had: true }), { mode: "injury", heal: 0, cost: 0, infection: false, bleedOff: 0, tend: false, dressed: false, ok: true, sl: 2 });
});
test("an injury Heal: a bone set within the week, a minor torn muscle once, nothing for a major one", () => {
  const bone = { kind: "broken", grade: "minor", set: false };
  assert.deepEqual(E.injuryHelp(bone, { ok: true, sl: 1 }, { age: 3 }), { set: true });
  assert.match(E.injuryHelp(bone, { ok: false, sl: -1 }, { age: 3 }).told, /not set/);
  assert.match(E.injuryHelp(bone, { ok: true, sl: 1 }, { age: 8 }).told, /8 days old/);
  assert.deepEqual(E.injuryHelp(bone, { ok: true, sl: 1 }, { age: null }), { set: true });
  assert.match(E.injuryHelp({ ...bone, set: true }, { ok: true, sl: 1 }).told, /already set/);
  assert.deepEqual(E.injuryHelp({ kind: "torn", grade: "minor" }, { ok: true, sl: 3 }), { daysOff: 4 });
  assert.deepEqual(E.injuryHelp({ kind: "torn", grade: "minor" }, { ok: true, sl: 0 }), { daysOff: 1 });
  assert.match(E.injuryHelp({ kind: "torn", grade: "minor", helped: true }, { ok: true, sl: 3 }).told, /once already/);
  assert.match(E.injuryHelp({ kind: "torn", grade: "major" }, { ok: true, sl: 3 }).told, /does nothing for a major/);
  assert.match(E.injuryHelp({ kind: "other" }, { ok: true, sl: 3 }).told, /your ruling/);
});
test("surgery: refused without the Talent; an amputation treated on a pass; the Endurance Test after either way", () => {
  assert.match(E.surgeryHelp({ kind: "amputation" }, { ok: true }, { surgeon: false }).refused, /no Surgery Talent/);
  assert.deepEqual(E.surgeryHelp({ kind: "amputation" }, { ok: true }, { surgeon: true }), { treated: true, told: "the stump is treated: the Wound it held back can heal now", after: true });
  const f = E.surgeryHelp({ kind: "amputation" }, { ok: false }, { surgeon: true });
  assert.equal(f.treated, false); assert.equal(f.after, true);
  assert.match(E.surgeryHelp({ kind: "amputation", treated: true }, { ok: true }, { surgeon: true }).refused, /already/);
  const c = E.surgeryHelp({ kind: "critical" }, { ok: true }, { surgeon: true });
  assert.equal(c.after, true); assert.match(c.told, /your ruling/);
  assert.equal(E.heldBack({ wounded: 1, amputations: 2 }), 3);
});
test("a broken bone's last day is its end test; set, it only ends; a permanent injury is never counted", () => {
  const inj = (v, extra = {}) => ({ type: "injury", duration: { value: v, unit: "days", active: true }, ...extra });
  assert.deepEqual(E.itemStep(inj("1", { bone: { grade: "major", set: false } })), { do: "last", unit: "days", lingering: null, bone: { grade: "major", set: false } });
  assert.equal(E.itemStep(inj("2", { bone: { grade: "minor", set: false } })).do, "click");
  assert.equal(E.itemStep(inj("1")).do, "click");
  assert.deepEqual(E.itemStep(inj("5", { permanent: true })), { do: "skip", why: "permanent" });
  assert.equal(E.BONE.minor.difficulty, "average"); assert.equal(E.BONE.major.difficulty, "challenging");
  assert.match(E.boneLoss("major"), /-10 to Agility Tests with a damaged arm/);
  assert.equal(E.carryText({ name: "Torn Muscle (Minor)", kind: "torn", left: 19, penalty: "-10 to tests with that location" }), "Torn Muscle (Minor), 19 days left, -10 to tests with that location");
  assert.equal(E.carryText({ name: "Severed Hand", kind: "amputation" }), "Severed Hand, for good; 1 Wound stays open until a surgeon treats it");
  assert.equal(E.carryText({ name: "Broken Bone (Minor)", kind: "broken", left: 30, set: true }), "Broken Bone (Minor), 30 days left, set");
});

// ---------- Build 2: healers for hire ----------
test("a healer for hire: the book's fee for each kind, the doktor's range, a temple's donation, a printed price, surgery only by a surgeon", () => {
  const file = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/healers.json"), "utf8")).healers;
  assert.deepEqual(E.DEFAULT_HEALERS, file, "healers.json and the engine's defaults are the same rows");
  const plan = (a) => E.healerPlan(a);
  const d = plan({ kind: "doktor", patient: "Miri", for: "heal" });
  assert.deepEqual([d.bp, d.heal, d.ib, d.surgery, d.mode], [60, 51, 4, true, "heal"]);
  assert.equal(plan({ kind: "doktor", patient: "Miri", for: "heal", fee: 72 }).bp, 72);
  assert.match(plan({ kind: "doktor", patient: "Miri", for: "heal", fee: 96 }).refused, /from 4 to 6 shillings/);
  const b = plan({ kind: "barber", patient: "Gundrik", for: "surgery Severed Hand", name: "Gotthard Neuber" });
  assert.deepEqual([b.bp, b.heal, b.ib, b.mode, b.what, b.name], [36, 50, 4, "surgery", "Severed Hand", "Gotthard Neuber"]);
  assert.match(plan({ kind: "barber", patient: "Gundrik", fee: 12 }).refused, /fixed/);
  assert.equal(plan({ kind: "apprentice", patient: "Miri" }).bp, 4);
  assert.match(plan({ kind: "apprentice", patient: "Miri", for: "surgery Severed Hand" }).refused, /no Surgery Talent/);
  assert.equal(plan({ kind: "hedge", patient: "Miri", for: "tend" }).mode, "tend");
  const t = plan({ kind: "temple", patient: "Lambert", for: "tend" });
  assert.equal(t.bp, 0); assert.match(t.note, /a donation is expected, never demanded/);
  assert.equal(plan({ kind: "temple", patient: "Lambert", donation: 24 }).bp, 24);
  assert.match(plan({ kind: "printed", patient: "Miri" }).refused, /Never make a price up/);
  const p = plan({ kind: "printed", patient: "Miri", fee: 24, target: 45, ib: 3, source: "Middenheim: City of the White Wolf" });
  assert.deepEqual([p.bp, p.heal, p.ib, p.page], [24, 45, 3, "Middenheim: City of the White Wolf"]);
  assert.match(plan({ kind: "wizard", patient: "Miri" }).refused, /kind: doktor \| barber/);
  assert.match(plan({ kind: "doktor" }).refused, /patient/);
  assert.match(plan({ kind: "doktor", patient: "Miri", for: "a chat" }).refused, /needs for/);
  assert.equal(E.healerJob(b, "Gundrik"), "Gotthard Neuber: surgery (Severed Hand) for Gundrik");
  assert.equal(E.healerJob(d, "Miri"), "a Guild doktor: healing for Miri");
});

test("what someone carries says how its penalty is counted, so it is counted once", () => {
  assert.match(E.carryText({ name: "Broken Body (Minor)", kind: "broken", left: 12, penalty: "-30 Strength and Agility", effect: "applies" }), /-30 Strength and Agility \[the sheet applies it by itself: never add it\]$/);
  assert.match(E.carryText({ name: "Torn Arm Muscle (Minor)", kind: "torn", left: 9, penalty: "-10 to tests with that arm", effect: "choice" }), /9 days left, -10 to tests with that arm \[a player's own roll window offers it/);
  assert.equal(E.carryText({ name: "Deep Cut", kind: "other", left: 2, penalty: "-10", effect: "not probed" }), "Deep Cut, 2 days left, -10");
});

test("what a roll's own list of modifiers counted of what the roller carries", () => {
  const html = "&#8226; Torn Arm Muscle (-10 Modifier)<br>&#8226; Outnumbering (+20 Modifier)<br>";
  assert.equal(E.countedText(html, ["Torn Arm Muscle (Minor)", "Torn Arm Muscle"]), "counted: Torn Arm Muscle -10");
  assert.equal(E.countedText("<p>• Tests involving the arm (-10 Modifier)</p>", ["Torn Arm Muscle (Minor)", "Tests involving the arm"]), "counted: Tests involving the arm -10");
  assert.equal(E.countedText(html, ["Broken Leg (Minor)"]), "");
  // as the system's own window words it (PC step 2026-12-16)
  assert.equal(E.countedText("<p>&#8226; Using Torn Muscle (Left Arm) (-10 Modifier)</p>", ["Torn Arm Muscle (Minor)", "Torn Arm Muscle"]), "counted: Using Torn Muscle (Left Arm) -10");
  assert.equal(E.countedText("<p>&#8226; Using Torn Muscle (Left Arm) (-10 Modifier)</p>", ["Torn Leg Muscle (Minor)"]), "");
  assert.equal(E.countedText("", ["Torn Arm Muscle"]), "");
  assert.equal(E.countedText(html, []), "");
});
