// A character out of the encounter by Die Another Day (issue #138) is struck by nobody: the DM's own lines, through the
// fight engine on a small Foundry. The mark itself is fate.js's (fate.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, said, strike, world } from "./small-fight.mjs";
const N = await import("../../dm-kit/voice/foundry-module/malus-narrator/npc.js");

function yard({ out = true } = {}) {
  const miri = actor("Miri", { type: "character", owner: "p1" }), gundrik = actor("Gundrik", { type: "character", owner: "p2" }), troll = actor("Troll");
  world([miri, gundrik, troll], { at: { Miri: [0, 0], Gundrik: [1, 1], Troll: [1, 0] }, foes: ["Troll"], dice: [20, 94] });
  W.game.users.push({ id: "p1", name: "One", isGM: false, active: true, targets: new Set() }, { id: "p2", name: "Two", isGM: false, active: true, targets: new Set() });
  N.initNPC();
  if (out) W.combat.flags.world = { [N.OUT]: { [W.tok("Miri").id]: { round: 2, took: true } } };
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

test("the same attack at somebody still in the fight is played", async () => {
  yard();
  await F.npcAttack(F.parseAttackLine("> Attack: Troll on Gundrik"), "tutorial");
  assert.equal(W.dice.length, 1, "the troll rolled");
  assert.doesNotMatch(said().join(), /did nothing/);
});

test("a Death that lands names both of Fate's options and the line for each", () => {
  const s = F.deathLine("Miri");
  assert.match(s, /Miri's Critical Wound is Death: Fate can save them \(the player's choice\)/);
  assert.match(s, /"> Do: fate Miri, another day".*"> Do: fate Miri, missed"/);
});
