// What the fourth practice night broke (2027-01-01, #201, #202, #219 to #223), through the fight engine (small-fight.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALONE } from "../../dm-kit/voice/foundry-module/malus-narrator/rounds-engine.js";
import { F, W, actor, said, world } from "./small-fight.mjs";

const skill = (a, name) => a.itemTypes.skill.find((s) => s.name === name);

test("Fortune on a Skill is told though an old blow's foe is gone (#201)", async () => {
  const gund = actor("Gundrik", { type: "character", wounds: 20, fortune: 2, skills: { Perception: 30 } });
  world([gund], { dice: [12, 12] });
  const gone = (data) => ({ type: "opposed", system: { opposedTestData: data, get opposedTest() { throw new TypeError("Cannot read properties of null"); } } });
  W.post({ id: "old1", ...gone({ attackerTestData: { context: { messageId: "m-old" } } }) });      // nobody defended
  W.post({ id: "old2", ...gone(undefined) });
  const roll = await (await gund.setupSkill(skill(gund, "Perception"), {})).roll();
  const takes = [], was = W.card;
  W.card = (t) => { takes.push(F.engineTakes(t)); was(t); };
  await roll.useFortune("addSL");
  assert.deepEqual(takes, [false], "the DM hears of the +1 SL");
});

test("the lines that say something waits are for the DM alone (#202)", () => {
  const who = { pc: "Gundrik", player: "Dustin", weapon: "Pistol", seconds: 15 };
  for (const l of [F.holdLine(who), F.misfireHoldLine(who), F.scatterHoldLine(who), F.waitLine({ foe: "Goblin", ...who })]) assert.ok(l.endsWith(ALONE), l);
});

// ---- #221: the second strike of a two-weapon fighter
const MINE = (td) => td.actor.type === "character";
function fencer({ orc = 1, near = ["Orc 1", "Orc 2"], dice = [20, 94] } = {}) {
  const a = { Brakka: actor("Brakka", { type: "character", owner: "p1", weapon: "Axe", offhand: "Dagger", talents: ["Dual Wielder"] }), "Orc 1": actor("Orc 1", { wounds: orc }), "Orc 2": actor("Orc 2", { wounds: 30 }) };
  world(Object.values(a), { at: { Brakka: [0, 0], "Orc 1": [1, 0], "Orc 2": [0, 1] }, foes: ["Orc 1", "Orc 2"], dice });
  W.game.users.push({ id: "p1", name: "p1", isGM: false, active: true, targets: new Set() });
  globalThis.MalusHands = { turnOver: () => true };
  globalThis.MalusNPC = { foes: (x, y) => MINE(x) !== MINE(y), reachGap: (x, y) => (near.includes(y.name) ? null : { yards: 8, why: "far" }) };
  globalThis.MalusFight.quiet = false;
  globalThis.fetch = async (url, o) => ({ json: async () => (o?.body && JSON.parse(o.body).blow ? { blow: JSON.parse(o.body).blow.routine ? "told" : "dm" } : {}) });
  return a;
}
const until = async (fn, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end && !fn();) await new Promise((r) => setTimeout(r, 25)); return fn(); };
const blows = () => globalThis.MalusFight.lines.filter((l) => l.blow);
async function strike(who, on) {
  const t = await who.setupWeapon(who.items.find((i) => i.id === "w1"), { targets: [W.tok(on)] });
  await t.roll();
  assert.ok(await until(() => blows().length), said().join("\n"));
}
const toCome = () => globalThis.MalusFight.strikeToCome(W.combat, "t-Brakka");

test("the first strike fells its foe: the second is offered at another in reach, and at the dead one no dice roll (#221)", async () => {
  const a = fencer();
  await strike(a.Brakka, "Orc 1");
  assert.match(blows()[0].text, /strike again with the Dagger at another foe in reach that they pick \(Orc 2; Orc 1 is down\)/);
  assert.equal(toCome(), "second");
  await a.Brakka.addSystemEffect("dualwielder");      // (the card's button puts it on first)
  assert.match(F.secondAtDown(a.Brakka, { targets: [W.tok("Orc 1")] }), /^Orc 1 is down, so no dice were rolled .* \(Orc 2\)/);
  assert.ok(await until(() => !a.Brakka.hasSystemEffect("dualwielder")), "no -10 to defences for a strike that was not made");
  assert.equal(toCome(), "second", "it is still theirs");
  assert.equal(F.secondAtDown(a.Brakka, { targets: [W.tok("Orc 2")] }), null);
});

test("... and with nobody left in reach none is offered, and nobody waits for it (#221)", async () => {
  const a = fencer({ near: ["Orc 1"] });
  await strike(a.Brakka, "Orc 1");
  assert.doesNotMatch(blows()[0].text, /Dual Wielder/);
  assert.equal(toCome(), null);
  globalThis.MalusNPC.reachGap = () => null;
  assert.equal(toCome(), "second", "one who steps up to another this Turn has it");
});

// ---- #222: a Skill is no attack
test("a Melee Skill rolled by itself in a fight: the DM hears that it cannot become an attack, the player what to click (#222)", async () => {
  const lam = actor("Lambert", { type: "character", owner: "p1", skills: { "Melee (Brawling)": 35, Perception: 30 } }), thief = actor("Thief");
  world([lam, thief], { at: { Lambert: [0, 0], Thief: [1, 0] }, foes: ["Thief"], dice: [33, 33] });
  const t = await (await lam.setupSkill(skill(lam, "Melee (Brawling)"), {})).roll();
  const a = F.aloneSkill(t, "Melee (Brawling)");
  assert.match(a.fact, /not an attack, and it cannot become one, whoever they target\. No attack of Lambert's is made yet/);
  assert.match(a.player, /^That was the Melee \(Brawling\) Skill alone, not an attack: nothing was struck/);
  assert.match(F.aloneSkill(t, "Melee (Brawling) attack on the knife man").player, /the Melee \(Brawling\) Skill alone/);
  assert.equal(F.aloneSkill(t, "Perception"), null);
  W.combat.started = false;
  assert.equal(F.aloneSkill(t, "Melee (Brawling)"), null, "no fight: a roll like any other");
});
