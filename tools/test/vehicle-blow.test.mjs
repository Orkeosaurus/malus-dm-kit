// A blow at a vehicle in melee, by code (#129), through the fight engine's own hooks on a small Foundry (small-fight.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, lost, said, strike, world } from "./small-fight.mjs";

const gyro = (o = {}) => actor("Gyrocopter", { type: "vehicle", t: 60, wounds: 40, ...o });

test("a goblin's blow at a gyrocopter standing on the ground: against -10 SL, its Toughness Bonus alone, no Dodge", async () => {
  const goblin = actor("Goblin", { size: "sml" }), craft = gyro();
  world([goblin, craft], { dice: [32] });
  const s = await strike("> Attack: Goblin on Gyrocopter");
  // WS 45, +10 for a larger target: 32 against 55 is +2 SL, 12 over -10: 7 + 12 = 19, less Toughness Bonus 6
  assert.match(s, /Goblin attacked Gyrocopter \(Sword\): 32 against 55 \(\+2 SL\)\./);
  assert.match(s, /Gyrocopter did not defend \(it stands still, so it counts as -10 SL: Dwarfs, Vehicle Rules\)\./);
  assert.match(s, /Hit, vehicle: 19 damage, 13 after armour and Toughness\. Gyrocopter Wounds 40 -> 27\./);
  assert.doesNotMatch(s, /could not be finished/);
  assert.equal(lost(craft), 13);
  assert.equal(craft.flags.oppose, undefined, "no flag left on the craft");
  assert.equal(goblin.system.status.advantage.value, 1, "wounding it without an opposed roll: +1 Advantage (Core p. 164)");
  assert.match(s, /Advantage: Goblin has 1\. Round 2\. Next: Gyrocopter's turn\./, "a vehicle has no Advantage to tell");
});

test("a failed blow at a craft that stands still still beats -10 SL", async () => {
  const goblin = actor("Goblin", { size: "sml" }), craft = gyro();
  world([goblin, craft], { dice: [71] });
  const s = await strike("> Attack: Goblin on Gyrocopter");
  assert.match(s, /71 against 55 \(-2 SL\)/);
  assert.match(s, /Hit, vehicle: 15 damage, 9 after/, "7 + 8");
  assert.equal(lost(craft), 9);
});

test("a moving gyrocopter: its pilot opposes with Sail (Skycraft), and a won defence takes nothing", async () => {
  const goblin = actor("Goblin", { size: "sml" }), craft = gyro(), hargin = actor("Hargin", { skills: { "Sail (Skycraft)": 52 } });
  world([goblin, craft, hargin], { pilot: { craft: "Gyrocopter", by: "Hargin" }, aboard: { Hargin: "Gyrocopter" }, moved: ["Gyrocopter"], dice: [42, 14] });
  goblin.system.status.advantage.value = 1;
  const s = await strike("> Attack: Goblin on Gyrocopter");
  assert.match(s, /Gyrocopter defended with Hargin's Sail \(Skycraft\): 14 against 52 \(\+4 SL\)\./);
  assert.match(s, /Miss: Gyrocopter won by 3 SL\./);
  assert.equal(lost(craft) + lost(hargin), 0);
  assert.match(s, /Advantage: Goblin has 0, Hargin 1\./, "the pilot won the Opposed Test");
  assert.equal(hargin.flags.oppose ?? craft.flags.oppose, undefined);
});

test("a lost defence harms the craft, never its pilot, and the attacker's Size against the pilot's counts for nothing", async () => {
  const troll = actor("Troll", { size: "enor", ws: 40 }), craft = gyro(), hargin = actor("Hargin", { skills: { "Sail (Skycraft)": 52 } });
  world([troll, craft, hargin], { pilot: { craft: "Gyrocopter", by: "Hargin" }, aboard: { Hargin: "Gyrocopter" }, moved: ["Gyrocopter"], dice: [12, 61] });
  hargin.system.status.advantage.value = 2;
  const s = await strike("> Attack: Troll on Gyrocopter");
  assert.match(s, /12 against 40 \(\+3 SL\)/, "an Enormous attacker is no smaller than an Enormous craft: no +10");
  assert.match(s, /Hit, vehicle: 11 damage, 5 after/, "7 + 4 SL, not twice that for an Enormous attacker on a man");
  assert.equal(lost(craft), 5);
  assert.equal(lost(hargin), 0);
  assert.match(s, /Advantage: Troll has 1, Hargin 0\./);
});

test("the DM's word beats the map, and a blow from aboard needs no defence", async () => {
  const goblin = actor("Goblin"), craft = gyro(), hargin = actor("Hargin", { skills: { "Sail (Skycraft)": 52 } });
  const ship = { pilot: { craft: "Gyrocopter", by: "Hargin" }, aboard: { Hargin: "Gyrocopter" } };
  world([goblin, craft, hargin], { ...ship, moved: ["Gyrocopter"], dice: [32] });
  assert.match(await strike("> Attack: Goblin on Gyrocopter, standing still"), /did not defend \(it stands still/);
  world([goblin, craft, hargin], { ...ship, moved: ["Gyrocopter"], dice: [32], fight: false });
  assert.match(await strike("> Attack: Goblin on Gyrocopter"), /did not defend \(it stands still/, "no fight on: a path left from the last one says nothing");
  world([goblin, craft, hargin], { ...ship, dice: [32, 20] });
  assert.match(await strike("> Attack: Goblin on Gyrocopter, moving"), /defended with Hargin's Sail/);
  world([goblin, craft, hargin], { ...ship, aboard: { Hargin: "Gyrocopter", Goblin: "Gyrocopter" }, moved: ["Gyrocopter"], dice: [32] });
  assert.match(await strike("> Attack: Goblin on Gyrocopter"), /did not defend \(a blow from aboard it/);
});

test("a free attack, a pilot who is down, or no pilot: a moving craft is hit only on a success", async () => {
  const goblin = actor("Goblin"), craft = gyro(), hargin = actor("Hargin", { skills: { "Sail (Skycraft)": 52 } });
  const ship = { pilot: { craft: "Gyrocopter", by: "Hargin" }, aboard: { Hargin: "Gyrocopter" }, moved: ["Gyrocopter"] };
  world([goblin, craft, hargin], { ...ship, dice: [32] });
  assert.match(await strike("> Attack: Goblin on Gyrocopter, free"), /did not defend \(a free attack\)\. Hit/);
  hargin.conds.add("unconscious");
  world([goblin, craft, hargin], { ...ship, dice: [82] });
  const s = await strike("> Attack: Goblin on Gyrocopter");
  assert.match(s, /did not defend \(it is moving, and code knows of no driver able to oppose the blow: Dwarfs, Vehicle Rules\)\. Miss: the attack failed\./);
});

test("a pilot who walked over and got on this Round has not moved the craft; once it goes, it is moving", async () => {
  const goblin = actor("Goblin"), craft = gyro(), hargin = actor("Hargin", { skills: { "Sail (Skycraft)": 52 } });
  const ship = { pilot: { craft: "Gyrocopter", by: "Hargin" }, aboard: { Hargin: "Gyrocopter" }, moved: ["Hargin"] };
  world([goblin, craft, hargin], { ...ship, boarded: { x: 0, y: 0, e: 0 }, dice: [32] });
  assert.match(await strike("> Attack: Goblin on Gyrocopter"), /did not defend \(it stands still/);
  world([goblin, craft, hargin], { ...ship, boarded: { x: 900, y: 0, e: 0 }, dice: [32, 20] });
  assert.match(await strike("> Attack: Goblin on Gyrocopter"), /defended with Hargin's Sail/, "its pilot's path tells it, when the craft is on no tracker or had its own Turn since");
});

// The table's window, covered, draws no walk to its end: td.x stays one move behind td._source (#131, PC run 1)
test("in a window nobody sees: the craft its pilot flew on counts as moving, and tokens are set down where they stand before a blow", async () => {
  const goblin = actor("Goblin"), craft = gyro(), hargin = actor("Hargin", { skills: { "Sail (Skycraft)": 52 } });
  world([goblin, craft, hargin], { pilot: { craft: "Gyrocopter", by: "Hargin" }, aboard: { Hargin: "Gyrocopter" }, moved: ["Hargin"], boarded: { x: 0, y: 0, e: 0 }, dice: [32, 20] });
  const c = W.tok("Gyrocopter"), g = W.tok("Goblin");
  c._source = { x: 600, y: 0, elevation: 0, width: 1, height: 1 };   // flown on; drawn where it was
  assert.match(await strike("> Attack: Goblin on Gyrocopter"), /defended with Hargin's Sail/);
  Object.assign(g, { width: 1, height: 1, _source: { x: 800, y: 0, elevation: 0, width: 1, height: 1 }, object: { stopAnimation() { g.x = g._source.x; } } });
  const setup = goblin.setupWeapon, seen = [];
  goblin.setupWeapon = function (...a) { seen.push(g.x); return setup.apply(this, a); };
  W.dice.push(32, 20);
  await strike("> Attack: Goblin on Gyrocopter", { lines: 2 });   // to its end: its line must not come in the next test's world
  assert.deepEqual(seen, [800], "the system measures a shot's range between the tokens as they are drawn");
});

test("a called shot at a standing wagon's wheels is no automatic hit: at -20, on a success, and the -20 counts once", async () => {
  const bandit = actor("Bandit"), wagon = actor("Wagon", { type: "vehicle", t: 40, wounds: 30 });
  world([bandit, wagon], { dice: [37] });
  let s = await strike("> Attack: Bandit on Wagon, called shot at the wheels");
  assert.match(s, /37 against 35 .*Wagon did not defend \(a called shot at -20, no defence: Enemy in Shadows Companion\)\. Miss: the attack failed\./);
  world([bandit, wagon], { moved: ["Wagon"], dice: [32] });
  s = await strike("> Attack: Bandit on Wagon, Sword, -20 called shot at its harness");
  assert.match(s, /32 against 35 .*Hit, vehicle/);
});

test("a wagon standing still is hit whatever the roll, a failed one at +0 SL; a moving one at -20", async () => {
  const bandit = actor("Bandit"), wagon = actor("Wagon", { type: "vehicle", t: 40, wounds: 30 });
  world([bandit, wagon], { dice: [32] });
  let s = await strike("> Attack: Bandit on Wagon");
  assert.match(s, /32 against 55 \(\+2 SL\)\. Wagon did not defend \(a blow at a vehicle that stands still hits automatically: Enemy in Shadows Companion\)\. Hit, vehicle: 9 damage, 5 after/);
  world([bandit, wagon], { dice: [78] });
  s = await strike("> Attack: Bandit on Wagon");
  assert.match(s, /78 against 55 \(-2 SL\).*Hit, vehicle: 7 damage, 3 after.*The roll failed, so the hit counts at \+0 SL\./);
  world([bandit, wagon], { moved: ["Wagon"], dice: [37] });
  s = await strike("> Attack: Bandit on Wagon");
  assert.match(s, /37 against 35 .*a called shot at -20, no defence.*Miss: the attack failed\./);
  assert.equal(lost(wagon), 8);
});

test("the attack card says what it counts: the book's Size once, and a moving wagon's -20", async () => {
  const bandit = actor("Bandit"), wagon = actor("Wagon", { type: "vehicle", t: 40, wounds: 30, length: 40 });   // the system: Large by its Length
  world([bandit, wagon], { moved: ["Wagon"], dice: [37] });
  await strike("> Attack: Bandit on Wagon");
  const atk = W.game.messages.find((m) => m.type === "handler").attack;
  assert.equal(atk.preData.testModifier, -10, "+10 for the larger target, as the system had it, and -20");
  assert.match(atk.context.breakdown.modifiersBreakdown, /A moving vehicle \(Enemy in Shadows Companion\) \(-20 Modifier\)/);
  assert.equal(atk.preData.options.malusVehicle.kind, "called");
  const giant = actor("Giant", { size: "mnst" });
  world([giant, wagon], { dice: [37] });
  await strike("> Attack: Giant on Wagon");
  assert.equal(W.game.messages.find((m) => m.type === "handler").attack.preData.testModifier, 0, "a Giant is no smaller than a wagon");
});

test("a boat goes by its own Size table: too small an attacker does it no harm, and the line says so", async () => {
  const goblin = actor("Goblin", { size: "sml", damage: 12 }), man = actor("Bandit", { damage: 12 }), boat = actor("Rowboat", { type: "vehicle", t: 30, wounds: 10, length: 8 }), barge = actor("River Barge", { type: "vehicle", t: 50, wounds: 80, length: 40 });
  world([goblin, man, boat, barge], { dice: [31] });
  let s = await strike("> Attack: Goblin on Rowboat");
  assert.match(s, /a blow at a boat hits automatically: Sea of Claws\)/);
  assert.match(s, /Hit, vehicle: 13 damage, 4 after/, "a Small attacker on a Tiny boat: its TB of 3 counts three times");
  assert.deepEqual([W.applied.at(-1).opposed, W.applied.at(-1).source], [true, false]);
  world([goblin, man, boat, barge], { dice: [33] });
  s = await strike("> Attack: Bandit on River Barge");
  assert.match(s, /Hit, vehicle: 14 damage, 0 after armour and Toughness\. River Barge Wounds 80 -> 80\./);
  assert.match(s, /Bandit is too small to harm a boat of River Barge's Size \(Sea of Claws, Size Comparison Table\)\./);
  assert.doesNotMatch(s, /Critical Hit on/, "33 is a Critical, but the blow could not harm it");
  assert.equal(lost(barge), 0);
});

test("a Critical on a vehicle is no Critical Wound, and 0 Wounds is no Prone: the craft is destroyed and down on the tracker", async () => {
  const goblin = actor("Goblin"), craft = gyro({ wounds: 13 });
  world([goblin, craft], { dice: [33] });
  const s = await strike("> Attack: Goblin on Gyrocopter");
  assert.match(s, /A Critical on Gyrocopter: no Critical Wound\. What it does is yours to make up/);
  assert.equal(s.match(/A Critical on/g).length, 1, "the system's own link at 0 Wounds adds no second");
  assert.match(s, /Gyrocopter is at 0 Wounds: destroyed \(Dwarfs, Vehicle Rules\)/);
  assert.equal(craft.conds.has("prone"), false);
  assert.equal(W.combat.combatants.get("cb-t-Gyrocopter").defeated, true);
  const settled = W.chat.find(([n]) => n === "malusFightSettled")[1];
  assert.deepEqual([settled.wounds, settled.crits, settled.defender.tokenId], [0, [], "t-Gyrocopter"], "no blood from a machine");
  assert.equal(W.chat.some(([n]) => n === "malusMeleeResolved"), false, "nobody is Engaged with a vehicle");
});

test("a Giant's blow at a wagon counts its Size, as at any smaller target (Core p. 341); at a boat the Sea of Claws' table does", async () => {
  const giant = actor("Giant", { size: "mnst" }), wagon = actor("Wagon", { type: "vehicle", t: 40, wounds: 60 }), boat = actor("Rowboat", { type: "vehicle", t: 30, wounds: 60, length: 8 });
  world([giant, wagon, boat], { dice: [32] });
  let s = await strike("> Attack: Giant on Wagon");
  // 32 against 45 is +1 SL: 7 + 1; Damaging puts the 2 for the 1, Impact 2 more, and two steps larger double it: 22, less 4
  assert.match(s, /Hit, vehicle: 22 damage, 18 after armour and Toughness\./);
  assert.match(s, /Giant is 2 steps larger than Wagon: Damaging, Impact, damage x2 \(Core p\. 341\)\./);
  assert.equal(lost(wagon), 18);
  world([giant, wagon, boat], { dice: [32] });
  s = await strike("> Attack: Giant on Rowboat");
  assert.match(s, /Hit, vehicle: 8 damage/);
  assert.doesNotMatch(s, /steps? larger/);
});

test("a wagon at 0 Wounds takes a Drive Test or a mishap, by the book: nothing says it is out of the fight", async () => {
  const bandit = actor("Bandit"), wagon = actor("Wagon", { type: "vehicle", t: 40, wounds: 3 });
  world([bandit, wagon], { dice: [32], fight: false });
  const s = await strike("> Attack: Bandit on Wagon, moving");
  assert.match(s, /Wagon is at 0 Wounds\. It was moving: its driver takes a Drive Test at -20, or you roll on the Vehicle Mishap table/, "the DM's word counts for what the hit does too");
  world([bandit, wagon], { dice: [32] });
  wagon.system.status.wounds.value = 3;
  assert.doesNotMatch(await strike("> Attack: Bandit on Wagon"), /Drive Test|defeated|destroyed/);
  assert.equal(W.combat.combatants.get("cb-t-Wagon").defeated, false);
  world([bandit, wagon], { dice: [22], fight: false });
  wagon.system.status.wounds.value = 30;
  assert.match(await strike("> Attack: Bandit on Wagon, moving"), /A Critical on Wagon: .*It was moving: its driver takes a Drive Test/);
});

test("a PC pilot at 0 Wounds is Prone, not out: their player still chooses (Core p. 172)", async () => {
  const goblin = actor("Goblin"), craft = gyro(), gund = actor("Gundrik", { type: "character", skills: { "Sail (Skycraft)": 52 } });
  gund.system.status.wounds.value = 0;
  world([goblin, craft, gund], { pilot: { craft: "Gyrocopter", by: "Gundrik" }, aboard: { Gundrik: "Gyrocopter" }, moved: ["Gyrocopter"], dice: [32] });
  await F.npcAttack(F.parseAttackLine("> Attack: Goblin on Gyrocopter"), "tutorial");
  await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(F.fightOffers().map((o) => o.label), ["Defend with Sail (Skycraft) (52)", "Don't defend"]);
  assert.equal(said().length, 0);
  await F.fightOffers()[1].run();
  for (let i = 0; i < 40 && !said().length; i++) await new Promise((r) => setTimeout(r, 100));
  assert.match(said()[0], /did not defend \(its driver did not oppose the blow\)/);
});

test("a touch spell at a moving craft: its pilot opposes the touch, and the spell is told who won", async () => {
  const mage = actor("Mage", { weapon: "Unarmed" }), craft = gyro(), hargin = actor("Hargin", { skills: { "Sail (Skycraft)": 52 } }), told = [];
  world([mage, craft, hargin], { pilot: { craft: "Gyrocopter", by: "Hargin" }, aboard: { Hargin: "Gyrocopter" }, moved: ["Gyrocopter"], dice: [42, 14] });
  globalThis.MalusMagic = { touched: async (id, x) => told.push([id, x.won, x.text]) };
  await F.touchAttack(W.tok("Mage"), W.tok("Gyrocopter"), "t1");
  for (let i = 0; i < 40 && !told.length; i++) await new Promise((r) => setTimeout(r, 100));
  delete globalThis.MalusMagic;
  assert.deepEqual(told.map((t) => t.slice(0, 2)), [["t1", false]], said().join("\n"));
  assert.match(told[0][2], /Gyrocopter's Sail \(Skycraft\) 14 against 52/);
  assert.equal(hargin.system.status.advantage.value, 1, "the pilot won the Opposed Test (Core p. 164)");
  assert.equal(lost(craft), 0);
});

test("a PC at the controls: their player rolls the defence, a lost one waits on their Fortune, and the harm is the craft's", async () => {
  const goblin = actor("Goblin"), craft = gyro(), gund = actor("Gundrik", { type: "character", skills: { "Sail (Skycraft)": 52 }, fortune: 1 });
  world([goblin, craft, gund], { pilot: { craft: "Gyrocopter", by: "Gundrik" }, aboard: { Gundrik: "Gyrocopter" }, moved: ["Gyrocopter"], dice: [32, 81] });
  await F.npcAttack(F.parseAttackLine("> Attack: Goblin on Gyrocopter"), "tutorial");
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(said().length, 0, "code never rolls a PC's defence (Rule Zero)");
  const offers = F.fightOffers();
  assert.deepEqual(offers.map((o) => o.label), ["Defend with Sail (Skycraft) (52)", "Don't defend"]);
  assert.match(offers[0].title, /Goblin attacks the Gyrocopter you steer/);
  await offers[0].run();
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(lost(craft), 0, "the hit waits on their Fortune");
  const held = F.fightOffers();
  assert.match(held[0].label, /^Hit on the Gyrocopter: take it now$/);
  assert.equal(held.some((o) => /Deflect/.test(o.label)), false);
  held[0].run();
  for (let i = 0; i < 40 && !said().length; i++) await new Promise((r) => setTimeout(r, 100));
  assert.match(said()[0], /Gyrocopter defended with Gundrik's Sail \(Skycraft\): 81 against 52 \(-3 SL\)\. Hit, vehicle: 12 damage, 6 after/);
  assert.equal(lost(craft), 6);
  assert.equal(lost(gund), 0);
});

test("a PC at the controls may leave the blow undefended: an ordinary blow without a defence", async () => {
  const goblin = actor("Goblin"), craft = gyro(), gund = actor("Gundrik", { type: "character", skills: { "Sail (Skycraft)": 52 } });
  world([goblin, craft, gund], { pilot: { craft: "Gyrocopter", by: "Gundrik" }, aboard: { Gundrik: "Gyrocopter" }, moved: ["Gyrocopter"], dice: [32] });
  await F.npcAttack(F.parseAttackLine("> Attack: Goblin on Gyrocopter"), "tutorial");
  await new Promise((r) => setTimeout(r, 300));
  await F.fightOffers().find((o) => o.label === "Don't defend").run();
  for (let i = 0; i < 40 && !said().length; i++) await new Promise((r) => setTimeout(r, 100));
  assert.match(said()[0], /Gyrocopter did not defend \(its driver did not oppose the blow\)\. Hit, vehicle: 9 damage, 3 after/);
  assert.equal(gund.flags.oppose ?? craft.flags.oppose, undefined, "no flag left on either");
});

test("a pilot attacked themselves defends as anyone does, and a fighter's own result is what it was", async () => {
  const goblin = actor("Goblin"), bandit = actor("Bandit");
  world([goblin, bandit], { dice: [32, 81] });
  const s = await strike("> Attack: Goblin on Bandit");
  assert.match(s, /Bandit defended with Sword: 81 against 45 \(-4 SL\)\. Hit, left arm: 12 damage, 9 after armour and Toughness\. Bandit Wounds 12 -> 3\./);
  assert.match(s, /Advantage: Goblin has 1, Bandit 0\./);
  assert.equal(W.evaluated, 1, "worked out once, by the system");
  assert.equal(W.chat.some(([n]) => n === "malusMeleeResolved"), true);
});

test("a routine blow at a vehicle is never told by code: the DM gets it", async () => {
  const goblin = actor("Goblin"), wagon = actor("Wagon", { type: "vehicle", t: 40, wounds: 30 });
  world([goblin, wagon], { dice: [32] });
  await strike("> Attack: Goblin on Wagon");
  const blow = globalThis.MalusFight.lines[0].blow;
  assert.equal(blow.routine, false);
});

// ---------------------------------------------------------------- a land vehicle that code drives (#131 Build 2). Its own half,
// vehicle-wreck.js, is a stand-in here (tools/test/vehicle-wreck-foundry.test.mjs has the real one): what it was asked is kept
const WE = await import("../../dm-kit/voice/foundry-module/malus-narrator/vehicle-wreck-engine.js");
const { vehicleOf } = await import("../../dm-kit/voice/foundry-module/malus-narrator/vehicle-drive.js");
function land(name, { drives = null, gait = null, aim = null, seated = [] } = {}) {
  const asked = [], aims = new Map(aim ? [[`t-${name}`, aim]] : []), is = (td) => td?.name === name, spec = vehicleOf(name);
  globalThis.MalusVehicle = { isLand: is, wreck: { engine: WE, gaitOf: (td) => (is(td) ? gait : null), partOn: (td, word) => WE.partOf(word, spec),
    aimAt: (id) => aims.get(id) ?? null, clearAim: (id) => { if (aims.delete(id)) asked.push(["clear"]); },
    coverFor: (td, by) => (seated.includes(td?.name) && !by?.flags.world?.malusAboard && WE.coverOf(spec) ? { v: W.tok(name), mod: WE.coverOf(spec) } : null),
    driveOf: (td) => (drives && td?.name === drives && gait ? td.actor.itemTypes.skill.find((s) => s.name === "Drive") : null),
    critAt: async (td, o) => { asked.push(["crit", td.name, o]); return `(the ${o.part})`; }, steady: async (td, o) => { asked.push(["steady", td.name, o]); return "(steady)"; },
    ramLine: async (a, t) => (asked.push(["ram", a.name, t.name]), a.name === "Gundrik" ? { error: "their player runs someone down" } : { text: `${a.name} runs ${t.name} down.` }), noLine: is } };
  return asked;
}
const bow = (n, o = {}) => actor(n, { weapon: "Bow", group: "bow", skills: { "Ranged (Bow)": 45 }, ...o });
const cannon = () => actor("Gunner", { weapon: "Cannon", group: "engineering", damage: 20, skills: { "Ranged (Engineering)": 45 } });
const wagon = (o = {}) => actor("Coach", { type: "vehicle", t: 40, wounds: 50, ...o });
const crits = (asked, what) => asked.filter(([k]) => k === what).map(([, name, o]) => [name, o]);

test("a Critical at a part of a wagon that code drives: code does what it does, half its Damage with it, then the driver's Drive Test", async () => {
  const bandit = actor("Bandit"), coach = wagon();
  world([bandit, coach], { dice: [22] });
  let asked = land("Coach", { gait: { pace: "trot", yards: 15 } });
  let s = await strike("> Attack: Bandit on Coach, called shot at the axle");
  // 22 against 35 is +1 SL: 7 + 1
  assert.deepEqual(crits(asked, "crit"), [["Coach", { part: "wheels", damage: 8, moving: true }]]);
  assert.deepEqual(crits(asked, "steady"), [["Coach", { moving: true }]]);
  assert.match(s, /called shot at -20.*A Critical on Coach: a vehicle takes no Critical Wound\. \(the wheels\) \(steady\)/);
  assert.doesNotMatch(s, /or you roll on the Vehicle Mishap table/);
  world([bandit, coach], { dice: [22] });
  asked = land("Coach");
  s = await strike("> Attack: Bandit on Coach, standing still");
  assert.deepEqual([crits(asked, "crit"), crits(asked, "steady")], [[], [["Coach", { moving: false }]]], "no part named: nothing of its own");
  delete globalThis.MalusVehicle;
});

test("a wagon that code drives, brought to 0 Wounds: one Drive Test, with a Critical too, and nothing left to the DM but the telling", async () => {
  const bandit = actor("Bandit"), coach = wagon({ wounds: 3 });
  world([bandit, coach], { dice: [32] });
  let asked = land("Coach", { gait: { pace: "trot", yards: 15 } });
  let s = await strike("> Attack: Bandit on Coach");
  assert.match(s, /Coach is at 0 Wounds\. \(steady\) What is left of it is yours to tell\./);
  coach.system.status.wounds.value = 3;
  world([bandit, coach], { dice: [22] });
  asked = land("Coach", { gait: { pace: "trot", yards: 15 } });
  s = await strike("> Attack: Bandit on Coach, called shot at the harness");
  assert.equal(crits(asked, "steady").length, 1);
  assert.match(s, /\(the harness\).*0 Wounds\. \(steady\)/);
  delete globalThis.MalusVehicle;
});

test("an arrow does a wagon no Damage, and says so; a Critical at the harness or the wheels still has its effect, at the seats none", async () => {
  const archer = bow("Archer"), coach = wagon();
  world([archer, coach], { dice: [32] });
  let asked = land("Coach");
  let s = await strike("> Attack: Archer on Coach");
  assert.match(s, /Hit, vehicle: no Damage\. Bow does no appreciable Damage to Coach/);
  assert.doesNotMatch(s, /Wounds 50/);
  assert.equal(lost(coach), 0);
  assert.equal(W.applied.length, 0);
  world([archer, coach], { dice: [22] });
  asked = land("Coach", { gait: { pace: "walk", yards: 10 } });
  s = await strike("> Attack: Archer on Coach, called shot at the wheels");
  assert.match(s, /22 against 45 /, "45, +20 for its Size, -20 for a called shot");
  assert.match(s, /no appreciable Damage.*A Critical on Coach: .*\(the wheels\)/);
  assert.deepEqual([crits(asked, "crit").length, crits(asked, "steady").length], [1, 0], "the wheel, and no Drive Test for a scratch");
  assert.equal(lost(coach), 0);
  world([archer, coach], { dice: [22] });
  asked = land("Coach");
  s = await strike("> Attack: Archer on Coach, called shot at the seats");
  assert.deepEqual(asked, []);
  assert.doesNotMatch(s, /A Critical on/);
  delete globalThis.MalusVehicle;
});

test("a cannon does a wagon its full Damage, and a boat or a craft is shot at as ever", async () => {
  const gunner = cannon(), archer = bow("Archer"), coach = wagon(), boat = actor("Rowboat", { type: "vehicle", t: 30, wounds: 10 });
  world([gunner, archer, coach, boat], { dice: [32] });
  land("Coach");
  assert.match(await strike("> Attack: Gunner on Coach"), /Hit, vehicle: 23 damage, 19 after/);
  world([gunner, archer, coach, boat], { dice: [32] });
  assert.match(await strike("> Attack: Archer on Rowboat"), /Hit, vehicle: 10 damage, 7 after/);
  delete globalThis.MalusVehicle;
});

test("a shot at someone aboard: their cover counts, once, never while they are Surprised; a miss by a hair strikes the vehicle", async () => {
  const archer = bow("Archer"), gunner = cannon(), rider = actor("Rider"), coach = wagon();
  world([archer, gunner, rider, coach], { aboard: { Rider: "Coach" }, dice: [36] });
  land("Coach", { seated: ["Rider"] });
  let s = await strike("> Attack: Archer on Rider");
  assert.match(s, /36 against 35 .*Miss: the shot failed\. Missed Rider by a hair: it strikes Coach, their cover \(Up in Arms\)\. Bow does no appreciable Damage/);
  world([archer, gunner, rider, coach], { aboard: { Rider: "Coach" }, dice: [36] });
  s = await strike("> Attack: Gunner on Rider");
  assert.match(s, /it strikes Coach, their cover \(Up in Arms\)\. .*Coach took 20 damage: 16 Wounds lost/);
  world([archer, gunner, rider, coach], { aboard: { Rider: "Coach" }, dice: [66] });
  assert.doesNotMatch(await strike("> Attack: Archer on Rider"), /strikes Coach/, "a miss by 3 SL is a miss");
  world([archer, gunner, rider, coach], { aboard: { Rider: "Coach" }, dice: [36] });
  rider.conds.add("surprised");
  assert.match(await strike("> Attack: Archer on Rider"), /36 against 45 .*Hit/);
  rider.conds.clear();
  rider.system.status.wounds.value = 12;
  world([archer, gunner, rider, coach], { aboard: { Rider: "Coach", Archer: "Coach" }, dice: [36] });
  assert.match(await strike("> Attack: Archer on Rider"), /36 against 45 .*Hit/, "from beside them there is no side in between");
  delete globalThis.MalusVehicle;
});

test("the driver of a moving wagon may meet a blow with Drive, never a shot", async () => {
  const goblin = actor("Goblin"), driver = actor("Driver", { ws: 25, skills: { Drive: 60 } }), coach = wagon();
  world([goblin, driver, coach], { aboard: { Driver: "Coach" }, dice: [42, 14] });
  land("Coach", { drives: "Driver", gait: { pace: "walk", yards: 10 } });
  assert.match(await strike("> Attack: Goblin on Driver"), /Driver defended with Drive: 14 against 60 /);
  assert.equal(F.defencesAgainst(F.defenceOptions(driver), { ranged: true, close: true }).some((o) => o.kind === "drive"), false, "a pistol in a melee neither");
  land("Coach", { drives: "Driver" });
  assert.equal(F.defenceOptions(driver).some((o) => o.kind === "drive"), false, "it stands");
  delete globalThis.MalusVehicle;
});

test("a player's pick on the panel aims their next attack, once; an NPC's goes by the line alone", async () => {
  const gund = actor("Gundrik", { type: "character" }), bandit = actor("Bandit"), coach = wagon();
  world([gund, bandit, coach]);
  const asked = land("Coach", { aim: "wheels" }), roll = async (a) => { const t = await a.setupWeapon(a.itemTypes.weapon[0], { targets: [W.tok("Coach")] }); F.afterSetup(t, {}); return t; };
  const npc = await roll(bandit), t = await roll(gund), again = await roll(gund);
  assert.deepEqual([npc, t, again].map((x) => [x.preData.options.malusVehicle.part, x.preData.options.malusVehicle.mod]), [[null, 0], ["wheels", -20], [null, 0]]);
  assert.deepEqual(asked, [["clear"]]);
  const shooter = bow("Gundrik", { type: "character" });
  world([shooter, coach]);
  land("Coach", { aim: "harness" });
  const shot = await roll(shooter);
  assert.deepEqual([shot.preData.options.malusShot, shot.preData.testModifier], [{ part: "harness" }, 0], "-20, and +20 for its Size");
  delete globalThis.MalusVehicle;
});

test("'ram' on an attack line is the vehicle's own business; a word the wreck engine refuses says why", async () => {
  const goblin = actor("Goblin"), gund = actor("Gundrik", { type: "character" }), coach = wagon();
  world([goblin, gund, coach]);
  const asked = land("Coach");
  assert.match(await strike("> Attack: Coach on Goblin, ram"), /Coach runs Goblin down\. Round 2\./);
  globalThis.MalusFight.lines = [];
  assert.match(await strike("> Attack: Gundrik on Goblin, runs them down"), /did nothing: their player runs someone down/);
  assert.deepEqual(asked, [["ram", "Coach", "Goblin"], ["ram", "Gundrik", "Goblin"]]);
  globalThis.MalusFight.lines = [];
  delete globalThis.MalusVehicle;
  assert.match(await strike("> Attack: Coach on Goblin, ram"), /did nothing: /);
});

test("hurt: a '> Damage:' line's own harm for whoever wrecks a vehicle, given back in words and not told (vehicle-wreck.js, #131)", async () => {
  const rider = actor("Rider"), coach = wagon();
  world([rider, coach]);
  const r = await globalThis.MalusFight.hurt(W.tok("Rider"), "13, roll, the crash");
  assert.match(r.text, /^Rider took 13 damage: 10 Wounds lost\. Rider Wounds 12 -> 2\. \(the crash\)$/);
  assert.equal(W.applied.at(-1).loc, "roll");
  assert.equal(said().length, 0, "the caller tells it");
  const walker = await globalThis.MalusFight.hurt({ actor: coach, name: "Coach" }, "9, what broke");
  assert.match(walker.text, /Coach took 9 damage: 5 Wounds lost/, "someone on no map: a journey");
  assert.match((await globalThis.MalusFight.hurt(W.tok("Rider"), "a scratch")).text, /could not be applied: put it on with "> Damage: Rider, a scratch"/);
});

// The table rules' check 1d on the PC (2026-12-24): a miss was settled again by a "take" that came after it was told
test("a miss is settled once: a late \"take it now\" tells nothing again and changes nothing", async () => {
  const goblin = actor("Goblin"), bandit = actor("Bandit");
  world([goblin, bandit], { dice: [94, 20] });
  assert.match(await strike("> Attack: Goblin on Bandit"), /Miss: Bandit won by/);
  const hid = W.game.messages.find((m) => m.type === "handler").id, adv = bandit.system.status.advantage.value;
  await new Promise((r) => setTimeout(r, 50));
  globalThis.MalusFight.choose(hid, "take");
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(said().length, 1, said().join("\n"));
  assert.equal(W.chat.filter(([n]) => n === "malusMeleeResolved").length, 1, "one attack, one step of its attacker's Turn");
  assert.equal(bandit.system.status.advantage.value, adv);
});

test("a reroll after a miss was told is a new result: it is settled and told", async () => {
  const goblin = actor("Goblin"), bandit = actor("Bandit");
  world([goblin, bandit], { dice: [94, 20] });
  await strike("> Attack: Goblin on Bandit");
  const h = W.game.messages.find((m) => m.type === "handler");
  Object.assign(h.attack.result, { roll: 4, SL: "+6", outcome: "success" });
  await h.system.opposedHandler.computeOpposeResult();
  for (let i = 0; i < 40 && said().length < 2; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(said().length, 2);
  assert.match(said()[1], /Hit, left arm/);
  assert.ok(lost(bandit) > 0);
});
