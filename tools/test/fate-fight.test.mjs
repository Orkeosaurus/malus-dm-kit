// A character out of the encounter by Die Another Day (issue #138) is struck by nobody: the DM's own lines, through the
// fight engine on a small Foundry. The mark itself is fate.js's (fate.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, said, strike, world } from "./small-fight.mjs";
import { setTimeout as wait } from "node:timers/promises";
const N = await import("../../dm-kit/voice/foundry-module/malus-narrator/npc.js");

const goOut = () => { W.combat.flags.world = { [N.OUT]: { [W.tok("Miri").id]: { round: 2, took: true } } }; };
const engine = () => globalThis.MalusFight;
function yard({ out = true, wounds = 12 } = {}) {
  const miri = actor("Miri", { type: "character", owner: "p1", wounds }), gundrik = actor("Gundrik", { type: "character", owner: "p2" }), troll = actor("Troll");
  world([miri, gundrik, troll], { at: { Miri: [0, 0], Gundrik: [1, 1], Troll: [1, 0] }, foes: ["Troll"], dice: [20, 94] });
  W.game.users.push({ id: "p1", name: "One", isGM: false, active: true, targets: new Set() }, { id: "p2", name: "Two", isGM: false, active: true, targets: new Set() });
  N.initNPC();
  if (out) goOut();
  return { miri, gundrik, troll };
}

test("a foe's attack at them is refused, with why and what to write", async () => {
  const { miri } = yard();
  const s = await strike("> Attack: Troll on Miri");
  assert.match(s, /"> Attack: Troll on Miri" did nothing: Miri is out of this encounter by Die Another Day \(Core p\. 170\)/);
  assert.match(s, /somebody still in the fight/);
  assert.equal(miri.system.status.wounds.value, 12);
  assert.equal(W.dice.length, 2, "no die was rolled");
});

test("a character at 0 Wounds can still act, and the line says so; not of one who is Stunned or Unconscious too (#235)", async () => {
  const { gundrik } = yard({ out: false });
  await F.namedDamage({ who: "Gundrik", amount: 15, notes: [] }, "tutorial");
  assert.match(said().at(-1), /Gundrik is at 0 Wounds: Prone \(Core p\. 172\)\. They can still act on their Turn, defend and crawl, unless a Condition stops them,/);
  for (const id of ["stunned", "unconscious"]) {
    const { gundrik: g } = yard({ out: false });
    g.conds.add(id);
    await F.namedDamage({ who: "Gundrik", amount: 15, notes: [] }, "tutorial");
    assert.match(said().at(-1), /Gundrik is at 0 Wounds: Prone/);
    assert.doesNotMatch(said().at(-1), /still act/, id);
  }
  assert.equal(gundrik.system.status.wounds.value, 0);
});

test("the same attack at somebody still in the fight is played", async () => {
  yard();
  await F.npcAttack(F.parseAttackLine("> Attack: Troll on Gundrik"), "tutorial");
  assert.equal(W.dice.length, 1, "the troll rolled");
  assert.doesNotMatch(said().join(), /did nothing/);
});

test("a Death that lands names both of Fate's options and the line for each", () => {
  const s = F.deathLine("Miri", 2);
  assert.match(s, /^Miri's Critical Wound is Death, and nobody has chosen yet: /);      // the bridge reads this beginning and the line (panel/dying.py OPEN)
  assert.match(s, /"> Do: fate Miri, another day".*"> Do: fate Miri, missed"/);
  assert.match(s, /Until it comes nobody is dead: .*ask for no last moment/);
});

test("with no Fate left there is no choice to wait for", () => {
  assert.equal(F.deathLine("Miri", 0), "Miri's Critical Wound is Death, and they have no Fate left: it stands.");
});

// the troll's blow at Miri, rolled and not yet landed. undefended: she takes it, and the hit waits for a Fortune point
async function blowOnItsWay({ undefended = false } = {}) {
  await F.npcAttack(F.parseAttackLine("> Attack: Troll on Miri"), "tutorial");
  await wait(50);
  const hid = engine().recs().at(-1).id;
  if (undefended) {
    await W.game.messages.get(hid).system.opposedHandler.resolveUnopposed();
    for (let i = 0; i < 40 && !engine().recs().at(-1).held; i++) await wait(50);
    assert.equal(engine().recs().at(-1).held, true, "the hit waits");
  }
  return hid;
}

test("a hit still waiting to land never lands once they are out of it", async () => {
  const { miri } = yard({ out: false, wounds: 3 });
  const hid = await blowOnItsWay({ undefended: true });
  assert.equal(await engine().letGo(W.tok("Miri")), 1);
  goOut();
  engine().choose(hid, "take");
  await wait(300);
  assert.equal(miri.system.status.wounds.value, 3);
  assert.deepEqual(said(), [], "and the DM hears of it from the Fate line alone");
  assert.equal(await engine().letGo(W.tok("Miri")), 0, "once");
});

test("a blow they have not defended against yet is let go too, or left standing when only a hit is meant", async () => {
  const { miri } = yard({ out: false });
  await blowOnItsWay();
  assert.equal(await engine().letGo(W.tok("Miri"), { waiting: false }), 0, "How Did That Miss? answers a hit");
  assert.ok(miri.isOpposing);
  assert.equal(await engine().letGo(W.tok("Gundrik")), 0, "nobody else's");
  assert.equal(await engine().letGo(W.tok("Miri")), 1);
  assert.equal(miri.isOpposing, false, "their next roll is no defence");
});

test("between two runs of a practice night every open blow is let go, and nobody is told (#204)", async () => {
  const { miri, gundrik } = yard({ out: false, wounds: 3 });
  W.scene.getFlag = (m, k) => (k === "tutorial" ? true : undefined);                    // the sandbox's own map
  const hid = await blowOnItsWay({ undefended: true });
  await F.npcAttack(F.parseAttackLine("> Attack: Troll on Gundrik"), "tutorial");       // not defended yet
  await wait(50);
  assert.ok(gundrik.isOpposing);
  await engine().letAllGo("campaign");
  assert.ok(gundrik.isOpposing, "another table's blows stand");
  assert.equal(await engine().letAllGo("tutorial"), 2);
  assert.equal(gundrik.isOpposing, false);
  engine().choose(hid, "take");
  await wait(300);
  assert.deepEqual([miri.system.status.wounds.value, said()], [3, []]);
  assert.equal(await engine().letAllGo("tutorial"), 0, "once");
});

test("a result that comes for them all the same is applied nowhere", async () => {
  const { miri } = yard({ out: false, wounds: 3 });
  const hid = await blowOnItsWay({ undefended: true });
  goOut();
  engine().choose(hid, "take");
  await wait(300);
  assert.equal(miri.system.status.wounds.value, 3);
});

test("no named harm, crash or spell touches them", async () => {
  const { miri } = yard();
  await F.namedDamage({ who: "Miri", amount: 9, notes: [] }, "tutorial");
  assert.match(said().at(-1), /"> Damage: Miri, 9" did nothing: Miri is out of this encounter/);
  assert.match((await engine().hurt(W.tok("Miri"), "13")).text, /Miri is out of this encounter by Die Another Day \(Core p\. 170\): nothing in it can hurt them/);
  const spell = await engine().harm(W.tok("Miri"), 9);
  assert.equal(spell.lost, 0);
  assert.equal(spell.error, undefined, "nothing for the DM to put on by hand");
  assert.equal(miri.system.status.wounds.value, 12);
});

test("they strike nobody either: their button says why, and a roll from the sheet is played on no one", async () => {
  const { miri, troll } = yard();
  assert.match((await F.preparePCAttack(miri, miri.itemTypes.weapon[0], "Troll", { button: true })).why, /out of this encounter/);
  const t = await miri.setupWeapon(miri.itemTypes.weapon[0], { targets: [{ id: W.tok("Troll").id }] });
  await t.roll();
  await wait(300);
  assert.equal(troll.system.status.wounds.value, 12);
  assert.equal(troll.isOpposing, false);
  assert.match(said().at(-1), /"Miri's attack on Troll" did nothing: Miri is out of this encounter/);
  assert.match(F.testShotRefusal("> Test for Miri: Attack on Troll, Challenging"), /did nothing: Miri is out of this encounter/);
});
