// Tests for a player's prayers and Sin (issue #93 Build 2b): malus-narrator/magic-pc.js on a mocked Foundry, through
// magic.js as the module loads it. A Blessing granted and applied by code, its extras owed on the gold button; the
// Wrath of the Gods rolled at once after a passed test and after the wait when it failed; Sin taken off once a prayer
// that brought the Wrath, by code and never by the system's own card; a reroll that brings none costs none; Sin in the
// table state and on the table's line. Dispelling: tools/test/magic-dispel.test.mjs.
// Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/magic/test-pc-praying.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PC, world, castCard, asPlayer, asTable, last, flagOn, SAID, APPLIED, TABLES, MODS, USED, POSTS, HOLDS, WARNS, HOOKS } from "./magic-table.mjs";

const none = { total: 0, available: 0, usage: {} };
const prayCard = (a, item, r, o = {}) => castCard(a, item, { castOutcome: undefined, target: 45, SL: "+1", overcast: none, ...r }, { rollClass: "PrayerTest", token: "tA", ...o });
const sin = (a) => a.system.status.sin.value;
const soon = (ms = 20) => new Promise((r) => setTimeout(r, ms));

test("the prayer's dialog: a standing none refuses it, and so does the same prayer still in effect", async () => {
  const w = await world();
  const [battle] = w.anna.itemTypes.prayer;
  w.goblin.effects.push({ id: "e9", name: "Glow", origin: `${w.anna.uuid}.Item.${battle.id}`, flags: {} });
  assert.equal(await w.anna.setupPrayer(battle, { fields: {} }), null);
  assert.equal(WARNS.at(-1), "Blessing of Battle is still in effect on Goblin: it must end before you pray for it again (Core p. 217).");
  w.goblin.effects.length = 0;
  assert.ok(await w.anna.setupPrayer(battle, { fields: {} }));
  await PC.standing({ kind: "praying", who: "Sister Anna", none: true, for: { n: 2, unit: "rounds" }, why: "Heed My Lessons" }, { scene: w.scene, token: w.scene.tokens.get("tA") });
  assert.equal(await w.anna.setupPrayer(battle, { fields: {} }), null);
  assert.match(WARNS.at(-1), /Sister Anna cannot pray now: no praying at all \(Heed My Lessons\)/);
});

test("a Blessing granted with nothing to choose: used and applied at once, one turn, the prayer's own tag", async () => {
  const w = await world();
  const m = prayCard(w.anna, w.anna.items[0], { roll: 34 }, { targets: ["tL"] });
  await PC.onCard(m);
  assert.deepEqual(USED, ["Blessing of Battle"]);
  assert.deepEqual(APPLIED, [{ on: "Lambert Georgroch", what: "Glow" }]);
  assert.equal(flagOn(m).state, "applied");
  assert.equal(SAID.length, 1);
  assert.match(last(), /^\[Magic, from the DM Helper: a player's prayer\. .* Sister Anna prayed for Blessing of Battle: 34 against 45, \+1 SL\. The prayer is granted\. Sin is 2 now\. Lambert: Glow is on them/);
  assert.doesNotMatch(last(), /Casting|Critical/);
  assert.equal(sin(w.anna), 2);
  await PC.onCard(prayCard(w.anna, w.anna.items[0], { roll: 87, outcome: "failure", SL: "-4" }, { targets: ["tL"] }));
  assert.match(last(), /The prayer is refused: nothing happens\./);
  assert.deepEqual(USED, ["Blessing of Battle"], "a refused one is never used");
});

test("a prayer's extras for SL are the player's clicks: owed until the gold button; none to buy, nothing waits", async () => {
  const w = await world();
  const m = prayCard(w.anna, w.anna.items[0], { roll: 14, SL: "+3", overcast: { total: 1, available: 1, usage: { range: { count: 0 }, target: { count: 0 }, duration: { count: 0 } } } }, { targets: ["tL"] });
  await PC.onCard(m);
  assert.deepEqual(flagOn(m).waits, ["overcast"]);
  assert.match(w.M.statusLine(w.scene), /Sister Anna's Blessing of Battle is granted, not yet applied \(waits for its extras\)/);
  asPlayer("uS");
  const [b] = PC.offers();
  assert.equal(b.label, "Blessing of Battle: apply to Lambert");
  assert.match(b.title, /^Buy its extras on the chat card first if you want to/);
  m.system.test.result.overcast = { total: 1, available: 0, usage: { duration: { count: 1 } } };
  asTable();
  await b.run();
  assert.match(last(), /Extras bought by the player: duration\./);
  // a Miracle whose own text says what SL buys: no column on the card, so nothing to wait for
  const m2 = prayCard(w.anna, w.anna.items[1], { roll: 12, SL: "+3", overcast: { total: 1, available: 1, usage: {} } });
  await PC.onCard(m2);
  assert.equal(flagOn(m2).state, "applied");
  assert.match(last(), /1 extra for its SL not bought \(the player's choice\)\. Sister Anna: Glow is on them/);
});

test("the Wrath after a passed Pray Test: at once, +10 a Sin, and one Sin off by code", async () => {
  const w = await world();
  const m = prayCard(w.anna, w.anna.items[0], { roll: 31, wrath: "Wrath", wrathModifier: 20 }, { targets: ["tL"] });
  await PC.onCard(m);
  assert.deepEqual([TABLES, MODS], [["wrath"], [20]]);
  assert.equal(HOLDS.length, 0, "nothing rerolls a success");
  assert.equal(sin(w.anna), 1);
  assert.match(last(), /The prayer is granted\. Wrath of the Gods, rolled in the open: rolled 37 \+20: .* Sin was 2 at that roll \(the number its text counts by\), 1 now\. Lambert: Glow is on them/);
  // a +1 SL later: the card is rolled again, its Wrath still shown; neither the table nor the Sin comes twice
  m.system.test.result.SL = "+2";
  await PC.onCardChanged(m);
  assert.deepEqual(TABLES, ["wrath"]);
  assert.equal(sin(w.anna), 1);
});

test("the Wrath after a failed one waits 30 seconds, Fortune or not; rerolled away it costs no Sin", async () => {
  const w = await world();
  const m = prayCard(w.anna, w.anna.items[0], { roll: 81, SL: "-4", outcome: "failure", wrath: "Wrath", wrathModifier: 20 }, { targets: ["tL"] });
  const going = PC.onCard(m);
  await soon();
  assert.match(POSTS.at(-1), /The Wrath of the Gods is coming for Sister Anna: they may reroll \(Fortune or a Dark Deal\) within 30 seconds/);
  assert.match(HOLDS[0].line, /^\[Magic, from the DM Helper: a player's prayer waits\.\] Sister Anna's Blessing of Battle failed and the Wrath of the Gods waits on Sable/);
  assert.match(w.M.statusLine(w.scene), /Sister Anna's Blessing of Battle: the Wrath of the Gods waits on their reroll/);
  assert.equal(sin(w.anna), 2, "nothing off while it waits");
  await PC.onCard(prayCard(w.anna, w.anna.items[0], { roll: 25 }, { prev: m.id }));
  await going;
  assert.deepEqual(TABLES, [], "no Wrath in the reroll: the first roll's is never rolled");
  assert.equal(sin(w.anna), 2);
  assert.match(last(), /The prayer is granted\. Sin is 2 now\. Lambert: Glow is on them.* A reroll: it stands in place of the first roll\./);
  // the next: not rerolled, taken now
  const m2 = prayCard(w.anna, w.anna.items[0], { roll: 82, SL: "-4", outcome: "failure", wrath: "Wrath", wrathModifier: 20 });
  const going2 = PC.onCard(m2);
  await soon();
  asPlayer("uS");
  const [b] = PC.offers();
  assert.equal(b.label, "Blessing of Battle: take the Wrath of the Gods now");
  asTable();
  await b.run();
  await going2;
  assert.deepEqual([TABLES, MODS, sin(w.anna)], [["wrath"], [20], 1]);
  assert.match(last(), /The prayer is refused: nothing happens\. Wrath of the Gods, rolled in the open/);
  // Fortune spent after that: the reroll stands, and its Wrath is the one already rolled
  await PC.onCard(prayCard(w.anna, w.anna.items[0], { roll: 91, SL: "-5", outcome: "failure", wrath: "Wrath", wrathModifier: 10 }, { prev: m2.id }));
  assert.deepEqual([TABLES, sin(w.anna)], [["wrath"], 1], "one Wrath and one Sin a prayer");
  assert.match(last(), /The prayer is refused: nothing happens\. Sin is 1 now\. .*The Wrath of the Gods came for the first roll: no second one for the reroll\./);
});

test("the system's own point: never taken for a player's prayer, whatever rolls the card again; an NPC's as ever", async () => {
  const w = await world();
  class PrayerTest {   // as 10.1.2's postTest does it, on every roll of the card
    constructor(a, options = {}) { this.actor = a; this.preData = { rollClass: "PrayerTest", options }; this.result = { wrath: "Wrath" }; }
    async postTest() { if (this.result.wrath) this.actor.update({ "system.status.sin.value": Math.max(0, this.actor.system.status.sin.value - 1) }); }
  }
  const rolled = (t) => { for (const f of HOOKS["wfrp4e:rollPrayerTest"]) f(t, {}); return t.postTest(); };
  const t = new PrayerTest(w.anna);
  await rolled(t); await rolled(t);
  assert.equal(sin(w.anna), 2, "a roll and an edit: nothing off");
  assert.equal(t.result.wrath, "Wrath", "the card still shows it");
  w.magus.system.status.sin.value = 2;
  await rolled(new PrayerTest(w.magus, { malusLine: true }));
  assert.equal(sin(w.magus), 1, "an NPC's line: Build 1 counts on the system");
  game.users.get("uG").active = false;
  await rolled(new PrayerTest(w.anna));
  assert.equal(sin(w.anna), 1, "no table window to keep it: the system's own");
});

test("Sin: a player's named in the table state over 0, an NPC's never; the DM's line tells the table", async () => {
  const w = await world();
  w.magus.system.status.sin.value = 3;
  assert.match(w.M.statusLine(w.scene), /Sister Anna has 2 Sin/);
  assert.doesNotMatch(w.M.statusLine(w.scene), /Magus has|Lambert has/);
  await globalThis.MalusMagic.sinChanged(w.anna, 2, 4, "broke an oath <b>");
  assert.match(POSTS.at(-1), /Sister Anna's Sin goes from 2 to 4: broke an oath &lt;b&gt;\./);
});
