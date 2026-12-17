// Tests for a PC who falls to Chaos (fallen to Chaos #82 Build 1; brief project-files/briefs/fallen-to-chaos.md, "How to
// check it worked"): the pure half (malus-narrator/fallen-engine.js): the counts, each species' body-or-mind split, the
// card's words, every refusal of the handover, the sheet-to-sheet mapping and its comparison, what hangs on the
// character and the "no card" reminder. The glue (fallen.js) and the handover in Foundry are proved in the PC step
// (dm-kit/build-test/fallen/test-fall.mjs). Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/fallen-engine.js")).href);

const mut = (name, kind, flag = null) => ({ type: "mutation", name, kind, flag });

// ---------------------------------------------------------------- body or mind (Core p. 183)
test("the split by species: Human 01-50 body, Dwarf 01-05, Halfling 01-10, an Elf always mind", () => {
  assert.equal(E.splitKind("Human", 50).kind, E.BODY);
  assert.equal(E.splitKind("Human", 51).kind, E.MIND);
  assert.equal(E.splitKind("Human (Reiklander)", 1).kind, E.BODY);
  assert.equal(E.splitKind("Dwarf", 5).kind, E.BODY);
  assert.equal(E.splitKind("Dwarf", 6).kind, E.MIND);
  assert.equal(E.splitKind("Halfling", 10).kind, E.BODY);
  assert.equal(E.splitKind("Halfling", 11).kind, E.MIND);
  assert.equal(E.splitKind("Human", 100).kind, E.MIND);
  for (const elf of ["Wood Elf", "High Elf", "Elf"]) {
    const s = E.splitKind(elf, 1);
    assert.equal(s.kind, E.MIND, elf);
    assert.equal(s.rolls, false, "no d100 for an Elf");
  }
  assert.match(E.splitKind("Human", 37).words, /01-50 body.*rolled 37, of the body/);
});

test("a species the book's split does not list is the DM's call, by a word on the line", () => {
  assert.match(E.splitKind("Ogre", 20).error, /lists no "Ogre".*body or mind/);
  assert.match(E.splitKind("", 20).error, /unknown species/);
  assert.deepEqual([E.splitKind("Ogre", 20, E.BODY).kind, E.splitKind("Ogre", 20, E.BODY).rolls], [E.BODY, false]);
  assert.equal(E.splitKind("Human", 1, E.MIND).kind, E.MIND, "the DM's word wins over the die");
  assert.equal(E.kindWord("body"), E.BODY);
  assert.equal(E.kindWord(" Mind "), E.MIND);
  assert.equal(E.kindWord("other"), null);
});

// ---------------------------------------------------------------- the counts
test("two separate counts: body against Toughness Bonus, mind against Willpower Bonus; more than the Bonus is broken", () => {
  const c = E.counts({ items: [mut("Extra Leg", "physical"), mut("Beast Within", "mental"), mut("Horns", "physical"), { type: "talent", name: "Hardy" }], tb: 2, wpb: 3 });
  assert.deepEqual([c.body, c.mind, c.tb, c.wpb, c.bodyLeft, c.mindLeft, c.any], [2, 1, 2, 3, 0, 2, false]);
  assert.equal(E.countsLine(c), "Mutations: body 2 of 2, mind 1 of 3");
  const over = E.counts({ items: [mut("a", "physical"), mut("b", "physical"), mut("c", "physical")], tb: 2, wpb: 3 });
  assert.deepEqual([over.broken.body, over.broken.mind, over.any], [true, false, true]);
  assert.match(E.countsLine(over), /OVER a limit/);
  assert.equal(E.counts({ items: [], tb: 3, wpb: 3 }).has, false);
});

test("an untyped mutation is not guessed: it is named for the DM to sort", () => {
  const c = E.counts({ items: [mut("Strange Growth", ""), mut("Horns", "physical")], tb: 3, wpb: 3 });
  assert.deepEqual([c.body, c.mind, c.untyped], [1, 0, ["Strange Growth"]]);
  assert.match(E.countsLine(c), /1 with no type on the item \(Strange Growth\)/);
  assert.equal(c.has, true);
});

test("a Creature Trait given by the table's GM's Choice counts by its flag", () => {
  const c = E.counts({ items: [{ type: "trait", name: "Tentacles", flag: "physical" }, { type: "trait", name: "Night Vision" }, mut("x", "", "mental")], tb: 3, wpb: 3 });
  assert.deepEqual([c.body, c.mind, c.untyped.length], [1, 1, 0]);
});

test("a mutation that lowers its own Bonus can itself break the limit (the sheet's Bonuses as they stand)", () => {
  const items = [mut("a", "mental"), mut("b", "mental"), mut("c", "mental"), mut("Fearful Concern", "mental")];
  assert.equal(E.counts({ items, tb: 3, wpb: 4 }).any, false, "four of the mind at Willpower Bonus 4");
  assert.equal(E.counts({ items, tb: 3, wpb: 3 }).broken.mind, true, "the same four once Fearful Concern took 10 off Willpower");
});

test("countsOf reads an actor: the items' own type field and world flag, the sheet's Bonuses", () => {
  const actor = { system: { characteristics: { t: { bonus: 3 }, wp: { bonus: 4 } } },
    items: [{ type: "mutation", name: "Horns", system: { mutationType: { value: "physical" } } },
      { type: "trait", name: "Wings", flags: { world: { mutation: "physical" } } },
      { type: "mutation", name: "Dread", system: { mutationType: { value: "mental" } } }] };
  const c = E.countsOf(actor);
  assert.deepEqual([c.body, c.mind, c.tb, c.wpb], [2, 1, 3, 4]);
});

test("the fair warning names how many more of each kind, and I Deny You!", () => {
  const c = E.counts({ items: [mut("a", "physical"), mut("b", "physical"), mut("c", "mental")], tb: 3, wpb: 4 });
  const w = E.warnLine("Miri Starling (Tutorial)", c, { you: true });
  assert.match(w, /^Miri now has 2 mutations of the body \(Toughness Bonus 3\) and 1 of the mind \(Willpower Bonus 4\)\./);
  assert.match(w, /can bear 1 more of the body and 3 more of the mind; one beyond that and Miri falls to Chaos and is lost to you \(Core p\. 183\)/);
  assert.match(w, /I Deny You!.*Core p\. 171/);
  assert.doesNotMatch(w, /one mutation from a limit/);
  const edge = E.warnLine("Miri", E.counts({ items: [mut("a", "physical")], tb: 1, wpb: 4 }));
  assert.match(edge, /no more of the body.*lost to their player.*They are one mutation from a limit/);
  assert.match(E.warnLine("Miri", E.counts({ items: [mut("a", "physical"), mut("b", "physical")], tb: 1, wpb: 4 })), /a limit is broken\. Miri has fallen to Chaos/);
});

test("wouldFall: one more of that kind, by the Bonuses as they stand", () => {
  const c = E.counts({ items: [mut("a", "physical"), mut("b", "physical")], tb: 2, wpb: 3 });
  assert.equal(E.wouldFall(c, E.BODY), true);
  assert.equal(E.wouldFall(c, E.MIND), false);
  // a limit already broken (a Bonus dropped since the last mutation): any mutation taken now is the fall
  const over = E.counts({ items: [mut("a", "physical"), mut("b", "physical")], tb: 1, wpb: 3 });
  assert.equal(E.wouldFall(over, E.MIND), true);
  const npc = E.npcData({ name: "X", system: {}, flags: { core: { sheetClass: "wfrp4e.ActorSheetWFRP4eCharacter", other: 1 } } }, {});
  assert.deepEqual(npc.flags.core, { other: 1 });
});

// ---------------------------------------------------------------- the card
test("the card: one Roll button first; then the result, the fall in plain words, and the two choices", () => {
  const roll = E.cardHtml({ stage: "roll", cause: "corruption" }, { name: "Miri Starling (Tutorial)", resilience: 2 });
  assert.match(roll, /data-malus-mutation="roll"[^>]*>Roll the mutation</);
  assert.doesNotMatch(roll, /data-malus-mutation="(deny|take)"/);
  const before = E.counts({ items: [mut("a", "physical"), mut("b", "physical"), mut("c", "physical"), mut("d", "physical")], tb: 4, wpb: 3 });
  const st = { stage: "choice", cause: "corruption", split: { kind: E.BODY, words: "Human: 01-50 body" }, result: { name: "Extra Leg", roll: 62, table: "Physical Corruption Table" },
    before, falls: true };
  const choice = E.cardHtml(st, { name: "Miri Starling", resilience: 1 });
  assert.match(choice, /This is the fifth of the body \(limit 4\)\. Miri would fall to Chaos and be lost to you \(Core p\. 183\)\./);
  assert.match(choice, /data-malus-mutation="deny"[^>]*>I Deny You! \(one Resilience, for good; Core p\. 171\)</);
  assert.match(choice, /data-malus-mutation="take"[^>]*>Take it</);
  assert.match(choice, /No timer/);
  const none = E.cardHtml(st, { name: "Miri", resilience: 0 });
  assert.doesNotMatch(none, /data-malus-mutation="deny"/, "I Deny You! is shown only with Resilience 1 or more");
  assert.match(none, /data-malus-mutation="take"/);
  const safe = E.cardHtml({ ...st, falls: false, before: E.counts({ items: [mut("a", "physical")], tb: 4, wpb: 3 }) }, { name: "Miri", resilience: 1 });
  assert.match(safe, /the second of the body \(limit 4\): by the Bonuses as they stand Miri stays yours/);
});

test("the card after the choice has no button left, and escapes what it shows", () => {
  const denied = E.cardHtml({ stage: "denied", result: { name: "<b>Horns</b>" } }, { name: "Miri" });
  assert.doesNotMatch(denied, /<button/);
  assert.match(denied, /&lt;b&gt;Horns/);
  assert.match(denied, /no Corruption points are lost \(Core p\. 171\)/);
  const taken = E.cardHtml({ stage: "taken", fell: true, result: { name: "Horns" }, counts: E.counts({ items: [mut("a", "physical")], tb: 0, wpb: 3 }) }, { name: "Miri" });
  assert.doesNotMatch(taken, /<button/);
  assert.match(taken, /Miri has fallen to Chaos \(Core p\. 183\)\.<\/b> The last moment is yours to tell/);
  assert.match(E.cardHtml({ stage: "name", split: { kind: E.BODY } }, { name: "Miri" }), /the DM names it/);
});

test("what the DM is told at each step: wait, never press; the falling line names the Do line", () => {
  assert.match(E.dmLine("Miri Starling", { stage: "roll" }), /^\[Mutation, from the DM Helper\.\] Miri Starling's player has the mutation card.*never press, hurry or choose/);
  assert.match(E.dmLine("Miri", { stage: "name", split: { kind: E.BODY } }), /> Do: mutate Miri, choice <its name>/);
  assert.match(E.dmLine("Miri", { stage: "choice", falls: true, split: { kind: E.MIND }, result: { name: "Dread" } }), /rolled Dread \(of the mind\): taking it would break the limit and Miri would FALL/);
  assert.match(E.dmLine("Miri", { stage: "denied" }), /I Deny You!/);
  const c = E.counts({ items: [mut("a", "physical"), mut("b", "physical")], tb: 1, wpb: 3 });
  const f = E.dmLine("Miri Starling", { stage: "taken", fell: true, result: { name: "Horns" } }, c);
  assert.match(f, /Miri Starling took Horns and is FALLING to Chaos \(2 of the body against Toughness Bonus 1; Core p\. 183\)/);
  assert.match(f, /ask Miri's player for the last moment and stop/);
  assert.match(f, /"> Do: fall Miri Starling"/);
  assert.match(E.dmLine("Miri", { stage: "taken", result: { name: "Horns" } }, E.counts({ items: [mut("a", "physical")], tb: 3, wpb: 3 })), /Miri took Horns\. Miri now has 1 mutation of the body/);
});

// ---------------------------------------------------------------- the handover's refusals
test("every refusal of the fall: no way to hand over a character that is not over the limit by its own player's press", () => {
  const broken = E.counts({ items: [mut("a", "physical"), mut("b", "physical")], tb: 1, wpb: 3 });
  const ok = { name: "Miri", type: "character", isPC: true, falling: { at: 1, by: "u1" }, byPlayer: true, counts: broken };
  assert.equal(E.fallRefusal(ok), null);
  assert.match(E.fallRefusal({ ...ok, fallen: true }), /already fallen/);
  assert.match(E.fallRefusal({ ...ok, type: "npc" }), /not a player's character/);
  assert.match(E.fallRefusal({ ...ok, isPC: false }), /nobody's PC/);
  assert.match(E.fallRefusal({ ...ok, falling: null }), /not falling: its own player has not taken a mutation.*Rule Zero/);
  assert.match(E.fallRefusal({ ...ok, byPlayer: false }), /not made by its own player's press/);
  assert.match(E.fallRefusal({ ...ok, counts: E.counts({ items: [mut("a", "physical")], tb: 1, wpb: 3 }) }), /no longer breaks a limit \(Mutations: body 1 of 1, mind 0 of 3\)/);
});

// ---------------------------------------------------------------- sheet to sheet
const SHEET = {
  name: "Miri Starling (Tutorial)", type: "character", img: "miri.webp", ownership: { default: 0, u1: 3, gm1: 3 },
  system: { characteristics: { ws: { initial: 30, advances: 5, modifier: 0 }, t: { initial: 28, advances: 2, modifier: 0 } },
    status: { wounds: { value: 7, max: 12 }, corruption: { value: 2 }, fate: { value: 2 }, fortune: { value: 1 }, resilience: { value: 1 }, resolve: { value: 1 } },
    details: { species: { value: "Wood Elf" }, move: { value: 5 }, experience: { total: 500, spent: 400 } } },
  items: [{ _id: "i1", type: "skill", name: "Dodge" }, { _id: "i2", type: "mutation", name: "Dread" }, { _id: "i3", type: "money", name: "Gold Crown" }],
  effects: [{ _id: "e1", name: "Bleeding" }],
  prototypeToken: { name: "Miri Starling (Tutorial)", actorLink: true, texture: { src: "miri-token.webp" } },
  flags: { world: { tutorialCopy: true, tutorialOf: "real1", falling: { at: 1 }, malusLight: { on: true } }, other: { keep: 1 } },
};

test("the NPC sheet: everything carried but Fate, Fortune, Resilience, Resolve and XP; linked token; no copy flags", () => {
  const d = E.npcData(SHEET, { folder: "F1", sandbox: true, from: "old1", at: 5 });
  assert.equal(d.type, "npc");
  assert.equal(d.name, "Miri Starling", "the fallen keeps the name");
  assert.equal(d.folder, "F1");
  assert.deepEqual(d.ownership, { default: 0 }, "no player owns the NPC");
  assert.deepEqual(d.system.characteristics, SHEET.system.characteristics);
  assert.deepEqual(d.system.status.wounds, { value: 7, max: 12 }, "Wounds as they stand");
  assert.equal(d.system.status.corruption.value, 2);
  for (const k of ["fate", "fortune", "resilience", "resolve"]) assert.equal(k in d.system.status, false, k);
  assert.equal("experience" in d.system.details, false);
  assert.equal(d.system.details.species.value, "Wood Elf");
  assert.equal(d.items.length, 3, "every item, money included");
  assert.equal(d.effects.length, 1);
  assert.deepEqual([d.prototypeToken.actorLink, d.prototypeToken.name, d.prototypeToken.texture.src], [true, "Miri Starling", "miri-token.webp"]);
  assert.deepEqual(d.flags.world, { malusLight: { on: true }, fallenFrom: "old1", fallenAt: 5, sandbox: true });
  assert.deepEqual(d.flags.other, { keep: 1 });
  assert.equal(SHEET.system.status.fate.value, 2, "the source is not touched");
  assert.equal("sandbox" in E.npcData(SHEET, { from: "x" }).flags.world, false, "a campaign fall carries no sandbox flag");
});

test("the comparison names every difference and is empty when the sheets match", () => {
  const a = { system: { characteristics: { ws: { value: 35 }, t: { value: 30 } }, status: { wounds: { value: 7, max: 12 }, corruption: { value: 2 } }, details: { move: { value: 5 } } },
    items: [{ type: "skill", name: "Dodge", system: { total: { value: 45 } } }, { type: "skill", name: "Cool", system: { characteristic: { value: "t" }, advances: { value: 5 } } }, { type: "money", name: "x" }] };
  const fa = E.sheetFacts(a);
  assert.deepEqual(fa.skills, { Dodge: 45, Cool: 35 });
  assert.deepEqual(E.compare(fa, E.sheetFacts(a)), []);
  const b = JSON.parse(JSON.stringify(a));
  b.system.characteristics.ws.value = 30; b.system.status.wounds.value = 12; b.items[0].system.total.value = 40; b.items.pop();
  assert.deepEqual(E.compare(fa, E.sheetFacts(b)), ["WS 35 -> 30", "Wounds 7/12 -> 12/12", "3 items -> 2", "Dodge 45 -> 40"]);
});

test("the kept sheet: renamed, in the folder, every player's access none, a GM's kept; and the undo puts it back", () => {
  const users = [{ id: "u1", isGM: false }, { id: "u2", isGM: false }, { id: "gm1", isGM: true }];
  const record = { name: SHEET.name, folder: "Fold0", ownership: { ...SHEET.ownership }, npc: "N1" };
  const p = E.keptPatch(SHEET, { folder: "F1", users, record });
  assert.equal(p.name, "Miri Starling (Tutorial) (before the fall)");
  assert.equal(p.folder, "F1");
  assert.deepEqual(p.ownership, { default: 0, u1: 0, gm1: 3 });   // u2 had no line: the default (none) covers it
  assert.equal(p["flags.world.fallen"], record);
  const u = E.undoPatch(record);
  assert.deepEqual([u.name, u.folder, u.ownership], [SHEET.name, "Fold0", { default: 0, u1: 3, gm1: 3 }]);
  assert.deepEqual(Object.keys(u).sort(), ["folder", "name", "ownership"]);   // nothing else rides on that update
});

// ---------------------------------------------------------------- what hangs on the character
test("what hangs on the character is listed, never settled: wages, accounts, handouts, a light, watches", () => {
  const who = { id: "A1", name: "Miri Starling (Tutorial)" };
  const lines = E.hangs(who, {
    ledger: [{ id: "h1", name: "Karl", employer: "Miri Starling", status: "employed" }, { id: "h2", name: "Uwe", employer: "Miri", status: "dismissed" },
      { id: "h3", name: "Jo", employer: "Gundrik", status: "employed" }],
    accounts: [{ id: "a1", kind: "debt", text: "12 shillings owed to Otto", pc: "Miri" }, { id: "a2", kind: "promise", text: "x", pc: "Miri", state: "closed" },
      { id: "a3", kind: "debt", text: "y", pc: "Gundrik" }],
    papers: [{ name: "Wanted poster", holders: ["Miri Starling"] }, { name: "Letter", holders: ["Lambert"] }],
    light: true,
    watches: [{ id: "w1", label: "low luck", actor: "A1" }, { id: "w2", label: "other", actor: "A9" }, { id: "w3", label: "spent", actor: "A1", spent: true }],
  });
  assert.deepEqual(lines, ["employs Karl (h1) on wages", "open debt: 12 shillings owed to Otto [a1]", 'holds the handout "Wanted poster"', "carries a lit light",
    'watch w1 "low luck" is set on it']);
  assert.deepEqual(E.hangs(who, {}), []);
});

test("the reminder: a fallen with no card is named until a card's actor names it, or it is dead; silent with no bridge", () => {
  const npcs = [{ name: "Miri Starling" }, { name: "Karl Brandt" }, { name: "Old Dead", dead: true }];
  assert.deepEqual(E.reminders(npcs, [{ actor: "Karl Brandt", name: "The Twisted Man" }]),
    ["Fallen: Miri Starling has no card (write its [card] with actor: Miri Starling; guide/corruption/fall.md)"]);
  assert.deepEqual(E.reminders(npcs, [{ name: "Miri Starling" }, { actor: "karl brandt" }]), []);
  assert.deepEqual(E.reminders(npcs, null), []);
});

// ================================================================ Build 2: the hook
test("Build 2, the reminders: no clock until one is tied, the fallen is dead (sheet or card) or marked caught", () => {
  const npcs = [{ name: "Miri Starling", id: "N1" }, { name: "Karl Brandt", id: "N2", caught: true }, { name: "Old Dead", id: "N3", dead: true }, { name: "Uwe", id: "N4" }];
  const cards = [{ actor: "Miri Starling" }, { actor: "Karl Brandt" }, { actor: "Uwe", status: "dead" }];
  const lines = E.reminders(npcs, cards, []);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^Fallen: Miri Starling has no clock \(.*offstage add with fallen: "Miri Starling".*fallen \{op: "caught", who\}/);
  assert.deepEqual(E.reminders(npcs, cards, [{ id: "c1", fallen: "miri starling" }]), []);
  assert.deepEqual(E.reminders(npcs, cards, [{ id: "c1", fallen: "Renamed", fallenActor: "N1", finished: true }]), [], "a finished clock still counts: it had one");
  assert.deepEqual(E.reminders(npcs, cards, [{ id: "c1", name: "Miri Starling" }]).length, 1, "a clock that only shares the name is not tied");
  // no bridge: nothing is said of cards, the clock is still asked for
  assert.deepEqual(E.reminders([npcs[0]], null, []).map((l) => l.slice(0, 34)), ["Fallen: Miri Starling has no clock"]);
  // Build 1's callers, with no clocks asked: unchanged
  assert.deepEqual(E.reminders([{ name: "Miri Starling" }], []), ["Fallen: Miri Starling has no card (write its [card] with actor: Miri Starling; guide/corruption/fall.md)"]);
});

test("Build 2, a fallen's clock: three to five steps, each with a trace", () => {
  const step = (t = "a trace") => ({ text: "does a thing", trace: t });
  assert.equal(E.clockError({ steps: [step()] }), null, "not a fallen's clock: any shape");
  assert.match(E.clockError({ fallen: "Miri", steps: [step(), step()] }), /three to five steps \(this one has 2\)/);
  assert.match(E.clockError({ fallen: "Miri", steps: Array.from({ length: 6 }, () => step()) }), /this one has 6/);
  assert.match(E.clockError({ fallen: "Miri", size: 4, steps: [] }), /this one has 0/);
  assert.match(E.clockError({ fallen: "Miri", steps: [step(), step(""), step(" ")] }), /step 2, 3 has none/);
  assert.equal(E.clockError({ fallen: "Miri", steps: [step(), step(), step()] }), null);
  assert.equal(E.clockError({ fallen: "Miri", steps: Array.from({ length: 5 }, () => step()) }), null);
});

test("Build 2, the held last step: only the last, only while that player has no PC", () => {
  const c = { fallen: "Miri", lastWaitsFor: "Sable", steps: [{}, {}, {}], done: 1 };
  assert.equal(E.lastHeld(c, false), false, "the second of three is not the last");
  assert.equal(E.lastHeld({ ...c, done: 2 }, false), true);
  assert.equal(E.lastHeld({ ...c, done: 2 }, true), false, "a new character lets it come");
  assert.equal(E.lastHeld({ ...c, done: 3, finished: true }, false), false);
  assert.equal(E.lastHeld({ steps: [{}], done: 0 }, false), false, "no lastWaitsFor: never held");
  assert.match(E.heldWords(c), /^waiting for Sable's new character/);
});

test("Build 2, a hireling taken over: Fate and Resilience as a new character of its species (Core p. 33), the Extra Points the player's", () => {
  assert.deepEqual([E.ATTRS.human, E.ATTRS.dwarf, E.ATTRS.halfling, E.ATTRS.elf].map((t) => [t.fate, t.resilience, t.extra]), [[2, 1, 3], [0, 2, 2], [0, 2, 3], [0, 0, 2]]);
  assert.deepEqual([E.ATTRS.gnome.fate, E.ATTRS.gnome.resilience, E.ATTRS.gnome.extra], [2, 0, 2]);
  const ask = E.takeoverPoints("Human (Reiklander)", {});
  assert.match(ask.ask, /Ask the player how they place the 3 Extra Points: a new Human starts with Fate 2, Resilience 1.*never yours/);
  assert.match(E.takeoverPoints("Human", { extraFate: 1 }).ask, /Ask the player/, "half an answer is no answer");
  const h = E.takeoverPoints("Human", { extraFate: 1, extraResilience: 2 });
  assert.deepEqual([h.fate, h.resilience], [3, 3]);
  assert.match(h.words, /Fate 3, Resilience 3 \(Human: 2 and 1, the 3 Extra Points placed 1 and 2 by the player; Core p\. 33\)/);
  assert.match(E.takeoverPoints("Dwarf", { extraFate: 2, extraResilience: 2 }).error, /is not 2/);
  assert.deepEqual([E.takeoverPoints("Wood Elf", { extraFate: 0, extraResilience: 2 }).fate, E.takeoverPoints("Wood Elf", { extraFate: 0, extraResilience: 2 }).resilience], [0, 2]);
  assert.equal(E.takeoverPoints("Gnome", { extraFate: 2, extraResilience: 0 }).fate, 4);
  assert.match(E.takeoverPoints("Halfling", { extraFate: -1, extraResilience: 4 }).ask, /Ask the player/, "no negative placing");
  assert.match(E.takeoverPoints("Ogre", {}).error, /no owned Attributes table lists "Ogre": give fate and resilience/);
  assert.deepEqual([E.takeoverPoints("Ogre", { fate: 0, resilience: 1 }).fate, E.takeoverPoints("Ogre", { fate: 0, resilience: 1 }).resilience], [0, 1]);
});

test("Build 2, every refusal of a takeover", () => {
  const ok = { asked: "Karl", askedPlayer: "Sable", found: true, name: "Karl Brandt", type: "npc", fallen: false, player: "Sable", hasPC: false, employed: true };
  assert.equal(E.takeoverRefusal(ok), null);
  assert.match(E.takeoverRefusal({ ...ok, found: false }), /no NPC called "Karl"/);
  assert.match(E.takeoverRefusal({ ...ok, type: "character" }), /a character sheet already/);
  assert.match(E.takeoverRefusal({ ...ok, fallen: true }), /never returned to a player \(Core p\. 183\)/);
  assert.match(E.takeoverRefusal({ ...ok, player: null }), /no player login called "Sable"/);
  assert.match(E.takeoverRefusal({ ...ok, hasPC: true }), /Sable has a character already/);
  assert.match(E.takeoverRefusal({ ...ok, employed: false }), /not on the party's wages.*Core p\. 309/);
});

test("Build 2, the hireling's sheet as a character: everything carried, the player's, Fortune and Resolve from the new points", () => {
  const npc = { name: "Karl Brandt", type: "npc", img: "k.webp", ownership: { default: 0, gm1: 3 },
    system: { characteristics: { ws: { initial: 31, advances: 4 } }, status: { wounds: { value: 9, max: 12 }, corruption: { value: 1 } }, details: { species: { value: "Human" }, move: { value: 4 } } },
    items: [{ type: "skill", name: "Dodge" }, { type: "trapping", name: "Rope" }], effects: [{ name: "Bleeding" }],
    prototypeToken: { name: "Karl", actorLink: false, texture: { src: "k-token.webp" } },
    flags: { core: { sheetClass: "wfrp4e.ActorSheetWFRP4eNPC" }, world: { malusLook: { known: true }, malusState: { gone: true }, sandboxStartSheet: { a: 1 }, buildBin: { x: 1 } } } };
  const d = E.pcData(npc, { folder: "F1", owner: "u1", sandbox: true, from: "N9", at: 5, fate: 3, resilience: 3 });
  assert.deepEqual([d.type, d.name, d.folder, d.img], ["character", "Karl Brandt", "F1", "k.webp"]);
  assert.deepEqual(d.ownership, { default: 0, u1: 3 });
  assert.deepEqual([d.system.status.fate.value, d.system.status.fortune.value, d.system.status.resilience.value, d.system.status.resolve.value], [3, 3, 3, 3]);
  assert.deepEqual(d.system.status.wounds, { value: 9, max: 12 });
  assert.equal(d.system.status.corruption.value, 1);
  assert.deepEqual(d.system.details.experience, { total: 0, spent: 0, current: 0 });
  assert.deepEqual(d.system.characteristics, npc.system.characteristics);
  assert.deepEqual([d.items.length, d.effects.length], [2, 1]);
  assert.deepEqual([d.prototypeToken.actorLink, d.prototypeToken.texture.src], [true, "k-token.webp"]);
  assert.equal(d.flags.core.sheetClass, undefined, "an NPC's sheet class would not draw a character");
  assert.deepEqual(d.flags.world, { malusLook: { known: true }, takenOver: { from: "N9", at: 5 }, sandbox: true });
  assert.deepEqual(E.pcData(npc, { owner: null }).ownership, { default: 0 }, "the PC played from the Gamemaster window has no player owner");
  assert.equal(npc.flags.world.buildBin.x, 1, "the source is not changed");
});

test("Build 2, the fallen's own mutation: only a fallen PC's NPC sheet, the table named, a choice only after a GM's choice row", () => {
  const ok = { name: "Miri Starling", fallenNpc: true, kind: E.BODY, choice: null, pending: null };
  assert.equal(E.fallenMutateRefusal(ok), null);
  assert.match(E.fallenMutateRefusal({ ...ok, fallenNpc: false }), /only a fallen PC's NPC sheet mutates by this line/);
  assert.match(E.fallenMutateRefusal({ ...ok, kind: null }), /name the table: "> Do: mutate Miri Starling, body" or ", mind"/);
  assert.match(E.fallenMutateRefusal({ ...ok, choice: "Horns" }), /no roll of Miri Starling's waits for a GM's choice of the body/);
  assert.match(E.fallenMutateRefusal({ ...ok, choice: "Horns", pending: E.MIND }), /waits for a GM's choice of the body/);
  assert.equal(E.fallenMutateRefusal({ ...ok, choice: "Horns", pending: E.BODY }), null);
});
