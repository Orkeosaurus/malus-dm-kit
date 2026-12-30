// The rules audit's slips (#153 to #160), each held to the page it broke: an attack from its line, or a player's own roll,
// through the fight engine to the DM's line (small-fight.mjs). Expected numbers are the book's, worked by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, lost, said, strike, world } from "./small-fight.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, n = 60) => { for (let i = 0; i < n && !fn(); i++) await wait(50); return fn(); };

// armour on one place, as the system counts it: layers with a source item, each AP off the damage, damageItem takes AP away
function armoured(a, { loc = "lArm", ap = 1, name = "Mail Shirt" } = {}) {
  const suit = { name, ap, system: { damageItem: async (n) => { suit.ap = Math.max(0, suit.ap - n); } } };
  a.physicalNonDamagedArmourAtLocation = (l) => (l === loc && suit.ap > 0 ? [suit] : []);
  const plain = a.applyDamage;
  a.applyDamage = (dmg, o) => plain.call(a, dmg - suit.ap, o);
  return suit;
}

// ---- #158: Critical Deflection (Core p. 299)
test("a deflected Critical: the armour loses its AP first, so the blow costs one Wound more, and no Critical Wound", async () => {
  // 33 is a Critical Hit; damage 7 + 1 SL + the 4 SL of a failed defence = 12; Toughness Bonus 3; armour 2, then 1
  const goblin = actor("Goblin"), gund = actor("Gundrik", { type: "character", wounds: 20, fortune: 1 }), suit = armoured(gund, { ap: 2 });
  world([goblin, gund], { dice: [33, 84] });
  await F.npcAttack(F.parseAttackLine("> Attack: Goblin on Gundrik"), "tutorial");
  await until(() => F.fightOffers().length);
  await F.fightOffers().find((o) => /^Defend with Sword/.test(o.label)).run();
  await until(() => F.fightOffers().some((o) => /^Deflect/.test(o.label)));
  F.fightOffers().find((o) => /^Deflect/.test(o.label)).run();
  await until(() => said().length);
  assert.equal(suit.ap, 1);
  assert.equal(lost(gund), 8, "12 damage, less Toughness Bonus 3 and the 1 AP the armour has left (Core p. 299)");
  assert.match(said()[0], /Gundrik's Mail Shirt took 1 damage instead of a Critical Wound to the left arm \(Critical Deflection, Core p\. 299\)/);
});
