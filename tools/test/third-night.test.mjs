// What the third practice night broke (2027-01-01, #202 and #209 to #211): a roll that is no defence beside a blow that waits,
// a blow called off, and what the DM is told of both, through the fight engine (small-fight.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, lost, said, world } from "./small-fight.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, n = 60) => { for (let i = 0; i < n && !fn(); i++) await wait(50); return fn(); };
const skill = (a, name) => a.itemTypes.skill.find((s) => s.name === name);
const waiting = (a) => a.flags.oppose?.opposeMessageId ?? null;
const press = (re) => F.fightOffers().find((o) => re.test(o.label)).run();

const SKILLS = { Dodge: 60, Charm: 40, Endurance: 40, "Ride (Horse)": 30 };
// a goblin's blow (41 of 45: +0 SL) waits for Gundrik's defence
async function struck(dice, o = {}) {
  const goblin = actor("Goblin"), gund = actor("Gundrik", { type: "character", wounds: 20, skills: SKILLS, ...o });
  world([goblin, gund], { dice: [41, ...dice], ...o.world });
  await F.npcAttack(F.parseAttackLine("> Attack: Goblin on Gundrik"), "tutorial");
  await until(() => F.fightOffers().length && waiting(gund));
  return { goblin, gund };
}

test("which rolls may answer a blow: a weapon, Melee, Dodge; another Skill on the DM's word alone (Core p. 159)", () => {
  const { asideMark } = F;
  assert.equal(asideMark({ owed: true }), "owed");
  assert.equal(asideMark({}), null);
  assert.equal(asideMark({ offer: { notes: ["for the sausage"] } }), "asked");
  assert.equal(asideMark({ offer: { notes: ["against the goblin's defence of the gate"] } }), "asked");
  for (const n of ["as a defence", "defence", "as his defense", "to defend", "defending"]) assert.equal(asideMark({ offer: { notes: [n] } }), "defence", n);
});

test("a Charm Test while a blow waits is no defence: it stays a roll of its own, and the Dodge after it answers the blow", async () => {
  const { gund } = await struck([11, 5]), id = waiting(gund);
  const charm = await gund.setupSkill(skill(gund, "Charm"), { malusAside: "asked" });
  assert.equal(F.engineTakes(charm), false, "the DM hears of it");
  await charm.roll();
  assert.equal(W.evaluated, 0, "nothing was opposed to the knife");
  assert.equal(waiting(gund), id, "the blow waits on");
  await press(/^Defend with Dodge/);
  await until(() => said().length);
  assert.match(said()[0], /Gundrik defended with Dodge: 5 against 60/);
});

test("nor is a test a rule asks for, a Skill from the sheet, or Fortune on an earlier roll; the DM may let a Skill defend", async () => {
  const { gund } = await struck([50, 70, 30, 20]), id = waiting(gund);
  await (await gund.setupSkill(skill(gund, "Endurance"), { malusAside: "owed" })).roll();
  const charm = await (await gund.setupSkill(skill(gund, "Charm"), {})).roll();
  await charm.useFortune("reroll");
  assert.deepEqual([W.evaluated, waiting(gund)], [0, id]);
  const begs = await gund.setupSkill(skill(gund, "Charm"), { malusAside: "defence" });
  assert.equal(F.engineTakes(begs), true);
  await begs.roll();
  await until(() => said().length);
  assert.match(said()[0], /Gundrik defended with Charm: 20 against 40/);
});

test("Fortune on a defence is the engine's to tell: the new roll's card gives the DM no turn", async () => {
  const { gund } = await struck([88, 12], { fortune: 2 });
  await press(/^Defend with Dodge/);
  await until(() => F.fightOffers().some((o) => /^Hit/.test(o.label)));
  const roll = W.game.messages.contents.filter((m) => m.type === "test").at(-1).system.test;
  assert.equal(F.engineTakes(roll), false, "the first defence was taken when it was rolled");
  const takes = [], was = W.card;
  W.card = (t) => { takes.push(F.engineTakes(t)); was(t); };
  await roll.useFortune("reroll");
  assert.deepEqual(takes, [true]);
  await until(() => said().length);
  assert.match(said()[0], /Gundrik defended with Dodge: 12 against 60/);
  assert.equal(lost(gund), 0);
});

const OFF = "> Attack: Goblin on Gundrik, called off";
test("the words that call a blow off", () => {
  for (const w of ["called off", "call it off", "calls off", "cancelled", "is called off"]) assert.equal(F.parseAttackLine(`> Attack: Goblin on Gundrik, ${w}`).off, true, w);
  assert.equal(F.parseAttackLine("> Attack: Goblin on Gundrik, Cutlass").off, false);
});
test("the DM hears once that the blow waits, and calls it off: nobody is struck, and no button is left", async () => {
  const holds = [];
  globalThis.DMHelperWatch = { hold: (e) => holds.push(e), say: (t) => holds.push(t) };
  const { gund } = await struck([]);
  assert.match(holds[0].line, /Goblin's attack on Gundrik waits for .+ to defend: .*"> Attack: Goblin on Gundrik, called off"/);
  const left = await F.callOffs({ role: "dm", text: `It lowers the knife.\n${OFF}`, orders: [{ k: "attack", line: OFF }] }, "tutorial", true);
  assert.deepEqual([left.orders, left.text], [[], "It lowers the knife."]);
  assert.equal(said().length, 1);
  assert.match(said()[0], /Goblin's attack on Gundrik is called off: it strikes nobody/);
  assert.deepEqual([F.fightOffers().length, waiting(gund), lost(gund), holds.at(-1).done], [0, null, 0, true]);
  const again = await gund.setupSkill(skill(gund, "Dodge"), {});
  assert.equal(F.engineTakes(again), false, "a Dodge after it answers nothing");
  await F.callOffs({ role: "dm", text: OFF }, "tutorial", true);
  assert.match(said()[1], /did nothing: no attack of Goblin's waits for Gundrik's defence now/);
  delete globalThis.DMHelperWatch;
});
test("a run that waits for the blow ends with it, and the DM hears which lines were not played", async () => {
  const gob = actor("Goblin"), gund = actor("Gundrik", { type: "character", wounds: 20, skills: SKILLS });
  world([gob, gund], { dice: [41] });
  const run = F.playOrders({ orders: [{ k: "attack", line: "> Attack: Goblin on Gundrik" }, { k: "damage", line: "> Damage: Gundrik, 3" }], text: "" }, "tutorial", true, { beat: 0 });
  await until(() => F.fightOffers().length && waiting(gund));
  await F.callOffs({ role: "dm", text: OFF }, "tutorial", true);
  await run;
  assert.equal(said().length, 1, said().join("\n"));
  assert.match(said()[0], /called off: .* not played and are dropped \(write the rest again\): > Damage: Gundrik, 3/);
  assert.equal(lost(gund), 0);
});
test("a reply that calls it off and plays on gives the DM no turn for it: the digest says it", async () => {
  const digest = [];
  globalThis.DMHelperWatch = { hold: () => {}, say: (t) => digest.push(t) };
  await struck([]);
  const left = await F.callOffs({ role: "dm", text: "", orders: [{ k: "attack", line: OFF }, { k: "combat", line: "> Combat: next" }] }, "tutorial", true);
  assert.deepEqual(left.orders.map((o) => o.k), ["combat"]);
  assert.deepEqual([said().length, digest.length], [0, 1]);
  delete globalThis.DMHelperWatch;
});
