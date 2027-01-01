// Tests for driven vehicles in a fight in Foundry (#131, Build 2; brief project-files/briefs/driven-vehicles.md, "A driver's
// fight"): malus-narrator/vehicle-wreck.js through mount.js, vehicle.js and aboard.js, against the small Foundry
// (small-foundry.mjs). Harm itself is the fight engine's (fight.test.mjs): here a stand-in writes down who was hurt and how.
// The real Foundry is the PC step's (dm-kit/build-test/vehicles/test-wrecks.mjs).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, combat, click, drag, ops, as, reset, wait, fire, said, whispers, given, rolled, dice, handlers, load, gm, dustin, riki, mount as MM } from "./small-foundry.mjs";

const ML = await load("move-limit.js");
ML.initMoveLimit();
const V = globalThis.MalusVehicle, wreck = V.wreck;
const hurts = [];
globalThis.MalusFight = { hurt: async (td, words) => { hurts.push(`${td.name}: ${words}`); return { text: `${td.name} hurt.` }; } };
const gundrik = actor("Gundrik Gimlisnev", { type: "character", owners: ["u1"], species: "Dwarf", skills: { Drive: 5 }, move: 3 });
const lambert = actor("Lambert Georgroch", { type: "character", owners: ["u2"] });
const BEAST = ["Bestial", "Skittish", "Trained (Drive)"];
const horse = (name, o = {}) => actor(name, { type: "creature", size: "lrg", move: 8, traits: BEAST, proto: { width: 2, height: 2 }, ...o });
const wheeled = (name, { sheet = name, w = 2, h = 2, wounds = 30 } = {}) => {
  const a = actor(name, { type: "vehicle", vehicle: { type: "land", move: 0 }, proto: { width: w, height: h }, status: { carries: { value: 80, max: 80 }, wounds: { value: wounds, max: wounds } }, flags: { malusVehicle: { sheet } } });
  a.system.characteristics = { t: { bonus: 5 } };
  return a;
};
const at = (t) => [t.x / 100, t.y / 100];
const harm = (v) => v.actor.flags.world.malusVehicle.harm ?? null;
const loose = (v) => v.flags.world.malusVehicle.loose ?? null;
const aboard = (t) => t.flags.world?.malusAboard?.craft ?? null;
beforeEach(() => { reset(); hurts.length = 0; game.combats.length = 0; V.test.throws([]); });

// a coach facing east with two horses, a PC driver, a PC passenger; its horses' noses stand five squares east of its corner
async function coachOut(name, { driver = gundrik, passenger = lambert, sheet = "Coach", w = 3, h = 2, beasts = 2, x = 1000, y = 1000 } = {}) {
  const f = scene(name); canvas.scene = f; game.scenes.active = f;
  const v = token(f, wheeled(`${name} ${sheet}`, { sheet, w, h }), x, y);
  const team = []; for (let i = 0; i < beasts; i++) team.push(token(f, horse(`${name} horse ${i + 1}`), x, y + 300 + i * 200));
  assert.ok(!(await V.team(f.id, v.id, team.map((t) => t.id))).error);
  const folk = [];
  for (const a of [driver, passenger].filter(Boolean)) { const t = token(f, a, v.x + 100, v.y + v.height * 100); folk.push(t); await globalThis.MalusAboard.board(t, v); }
  if (driver) await globalThis.MalusAboard.take(folk[0], v);
  return { f, v, team, d: folk[0], p: folk[1] };
}
const drive = (v, user, squares) => drag(user, v, { x: v.x + squares * 100, y: v.y });
async function turn(c, t, round = c.round) {
  const was = c.round;
  if (t.flags.world?.malusMove) delete t.flags.world.malusMove;      // a fighter's path and what they drove end as their next Turn
  await t.clearMovementHistory();                                    // starts (move-limit.js, on Foundry's own hook)
  c.turn = c.combatants.findIndex((x) => x.tokenId === t.id); c.round = round;
  await fire("updateCombat", c, { turn: c.turn, ...(round !== was ? { round } : {}) });
  await wait(60);
}

test("a harness cut as it moves: the team is loose, and it runs on each Round on its old driver's turn until it strikes something", async () => {
  const { f, v, team, d, p } = await coachOut("Highway");
  const c = combat(f, [d, p]);
  await drive(v, dustin, 8);                                         // 16 yards of a team of Move 8: a Walk
  assert.deepEqual(wreck.gaitOf(v), { pace: "walk", yards: 16 });
  V.test.throws([3]);                                                // it has 3 Rounds
  const line = await wreck.critAt(v, { part: "harness", damage: 8 });
  assert.match(line, /harness of Highway Coach is cut through: Highway horse 1 and Highway horse 2 are loose/);
  assert.match(line, /Out of Control \(its harness is cut\).*on Gundrik's turn.*16 yards \(a walk\).*3 Rounds/);
  assert.ok(team.every((t) => !t.flags.world.malusTeam), "no animal is in harness");
  assert.ok(whispers.some((w) => /Jump off/.test(w.content)), "the players aboard are told");
  assert.deepEqual(ops(gundrik, f).filter((o) => /^v|getoff|letgo/.test(o)), ["vjump", "vhand"]);
  const x = v.x;
  await turn(c, p);
  assert.equal(v.x, x, "not on somebody else's turn");
  await turn(c, d, 2);
  assert.equal(v.x, x, "its driver may act first");
  assert.match(said.at(-1), /Gundrik has a moment with the reins/);
  await turn(c, p);
  assert.equal(v.x, x + 800, "their turn is over: it goes on");
  assert.deepEqual([aboard(d), aboard(p)], [v.id, v.id]);
  assert.ok(d.x >= v.x && d.x < v.x + 300, "everyone aboard goes with it");
  assert.match(said.at(-1), /runs on, 16 yards east\. 2 Rounds left/);
  await turn(c, d, 3); await turn(c, p);
  await turn(c, d, 4); await turn(c, p);
  assert.equal(loose(v), null, "the last of its Rounds");
  assert.equal(harm(v), "damaged", "at a walk it is Damaged, no Crash");
  assert.deepEqual(hurts, []);
});

test("Get it in hand: the driver's own Action, once a turn; another aboard may take free reins", async () => {
  const { f, v, d, p } = await coachOut("Lane");
  const c = combat(f, [d, p]);
  await drive(v, dustin, 8);
  V.test.throws([9]);
  await wreck.runaway(v, { why: "a mishap" });
  await turn(c, p);
  as(riki);
  assert.match(await MM.press(lambert, "vhand", { animal: v.id }), /Gundrik.* has the reins/);
  as(gm);
  await turn(c, d, 2);
  assert.match(await click(dustin, gundrik, "vhand", v), /Roll the Drive Test/);
  assert.deepEqual([given.at(-1).skill, given.at(-1).difficulty, given.at(-1).asker], ["Drive", "challenging", "vehicle_hand"]);
  as(dustin);
  assert.match(await MM.press(gundrik, "vhand", { animal: v.id }), /has tried/);
  as(gm);
  const x = v.x;
  let out = await handlers.vehicle_hand({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -2 } });
  assert.match(out, /cannot get Lane Coach in hand \(-2 SL\)\. Lane Coach runs on/);
  assert.equal(v.x, x + 800, "failed, and there is nothing more to wait for");
  await turn(c, d, 3);
  await click(dustin, gundrik, "vhand", v);
  out = await handlers.vehicle_hand({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 1 } });
  assert.match(out, /Gundrik has Lane Coach in hand again/);
  assert.equal(loose(v), null);
  const stands = v.x;
  await turn(c, p);
  assert.equal(v.x, stands);
});

test("into a wall at a Trot: a Crash, 2d10 each, everyone beside it, and it goes nowhere until mended", async () => {
  const { f, v, d, p } = await coachOut("Yard");
  f.walls.push({ id: "w1", c: [2600, 0, 2600, 4000], move: 20 });
  const c = combat(f, [p, d]);
  await turn(c, d);
  await drive(v, dustin, 9);                                         // 18 yards: a Trot (its Walk is 16)
  V.test.throws([5]);
  assert.match(await wreck.runaway(v, { why: "a mishap" }), /a trot/);
  V.test.throws([12, 7, 9]);
  await turn(c, p, 2); await turn(c, d); await turn(c, p, 3);
  assert.match(said.at(-1), /and strikes a wall\. Yard Coach Crashes/);
  assert.equal(harm(v), "crashed");
  assert.deepEqual(hurts, ["Yard Coach: 12, the crash", "Gundrik Gimlisnev: 7, roll, the crash", "Lambert Georgroch: 9, roll, the crash"]);
  for (const t of [d, p]) { assert.equal(aboard(t), null); assert.ok(t.x + 100 <= v.x || t.x >= v.x + 300 || t.y + 100 <= v.y || t.y >= v.y + 200, `${t.name} is beside it`); }
  assert.match(V.test.wrecks().map((x) => x.what).join(), /ran on/);
});

test("Jump off: Athletics in the player's window, the fall by its result, off to a free square; the driver gone, it runs on", async () => {
  const { f, v, d, p } = await coachOut("Bridge");
  const c = combat(f, [d, p]);
  await drive(v, dustin, 8);
  V.test.throws([9]);
  await wreck.runaway(v, { why: "a mishap" });
  await click(riki, lambert, "vjump", v);
  assert.deepEqual([given.at(-1).skill, given.at(-1).difficulty], ["Athletics", "average"]);
  assert.match(await handlers.vehicle_jump({ entry: given.at(-1), actor: lambert, result: { ok: true, sl: 2 } }), /Lambert is off Bridge Coach/);
  assert.deepEqual(hurts, ["Lambert Georgroch: fall of 2 yards, landed +2 SL"]);
  assert.equal(aboard(p), null);
  assert.deepEqual(await handlers.vehicle_jump({ entry: given.at(-1), actor: lambert, result: { ok: true, sl: 2 } }), "Lambert is no longer on Bridge Coach: nothing more.");
  await turn(c, p); await turn(c, d, 2);
  const x = v.x;
  await click(dustin, gundrik, "vjump", v);
  assert.match(await handlers.vehicle_jump({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -1 } }), /runs on/);
  assert.equal(hurts.at(-1), "Gundrik Gimlisnev: fall of 2 yards, landed badly");
  assert.equal(v.x, x + 800);
});

test("a dead driver, a Broken horse, fire: what the team does; a mount trained for it does not", async () => {
  const carter = actor("Carter", { skills: { Drive: 10 } });
  let r = await coachOut("Ford", { driver: carter, passenger: lambert });
  let c = combat(r.f, [r.d, r.p]);
  as(gm); await r.v.move([{ x: r.v.x + 800, y: r.v.y }], { method: "api" }); await wait(60);
  V.test.throws([4]);
  await carter.addCondition("dead"); await wait(60);
  assert.match(said.at(-1), /Ford Coach is Out of Control \(Carter is down\)/);
  assert.equal(globalThis.MalusAboard.driver(r.v), null, "the reins are free");
  assert.ok(ops(lambert, r.f).includes("vhand"), "whoever is aboard may take them");
  await turn(c, r.p);                                                // a dead man's turn may be skipped: its Round begins
  c.combatants[0].defeated = true;
  const x = r.v.x;
  await turn(c, r.p, 2);
  assert.equal(r.v.x, x + 800);

  game.combats.length = 0;
  r = await coachOut("Heath");
  c = combat(r.f, [r.d, r.p]);
  V.test.throws([4, 4]);   // one to spare: a second bolt would have its die
  await r.team[0].actor.addCondition("broken"); await wait(60);
  assert.match(said.at(-1), /Heath horse 1 is Broken and bolts in harness.*32 yards \(a run\)/, "from standing, as fast as it goes");
  await turn(c, r.p); await turn(c, r.d, 2);
  await click(dustin, gundrik, "vhand", r.v);
  assert.match(await handlers.vehicle_hand({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 0 } }), /Heath horse 1 is Broken no more/);
  await wait(80);
  assert.equal(loose(r.v), null, "and it stays in hand: Broken coming off frightens nobody");
  await r.team[0].actor.addCondition("broken", 2); await wait(60);
  assert.ok(loose(r.v), "Broken anew, it bolts anew");
  V.test.throws([4]);
  assert.match(await V.wreck.line("in hand", { vehicle: r.v.name }, { scene: r.f, pick: (list, name) => ({ hit: list.find((t) => t.name === name) }) }), /^ok: /);
  await wait(80);
  assert.equal(loose(r.v), null, "two of it taken off at once, the same");

  game.combats.length = 0;
  r = await coachOut("Moor");
  combat(r.f, [r.d, r.p]);
  // the die to spare is this one's
  await r.team[1].actor.addCondition("ablaze"); await wait(80);
  assert.ok(r.team[1].actor.statuses.has("broken"));
  assert.match(said.join(" "), /Moor horse 2 is struck by fire and Broken/);
  assert.ok(loose(r.v));

  r = await coachOut("Fen", { beasts: 0 });
  const calm = token(r.f, horse("Old Soldier", { traits: ["Bestial", "Trained (Broken, Drive)"] }), 500, 500), other = token(r.f, horse("Fen horse"), 500, 800);
  await V.team(r.f.id, r.v.id, [calm.id, other.id]);
  await calm.actor.addCondition("ablaze"); await wait(60);
  assert.equal(loose(r.v), null);

  // Broken twice before it was harnessed: one of them off is no fright, one more is
  const shy = token(r.f, horse("Fen filly"), 500, 1100);
  await shy.actor.addCondition("broken", 2);
  await V.team(r.f.id, r.v.id, [shy.id]);
  V.test.throws([4]);
  await shy.actor.removeCondition("broken"); await wait(80);
  assert.equal(loose(r.v), null);
  await shy.actor.addCondition("broken"); await wait(60);
  assert.ok(loose(r.v));
});

test("running someone down: the player drives at a target straight ahead; Drive against Dodge; the collision's sum as Damage", async () => {
  const { f, v, d } = await coachOut("Market", { passenger: null });
  const goblin = token(f, actor("Goblin"), 2000, 1000), c = combat(f, [d, goblin]);
  dustin.targets = new Set([goblin]);
  try {
    as(dustin);
    const b = MM.rowFor(gundrik, f).buttons.find((x) => x.op === "vram");
    as(gm);
    assert.equal(b?.label, "Run down Goblin");
    assert.match(await click(dustin, gundrik, "vram", v, { with: goblin.id }), /drives Market Coach at Goblin/);
    await wait(120);
    assert.equal(v.x, 1500, "the horses' noses are at the goblin");
    assert.equal(given.at(-1).asker, "vehicle_ram");
    dice.push({ ok: false, sl: -1 });
    const line = await handlers.vehicle_ram({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 1, target: 40 } });
    assert.ok(rolled.includes("Goblin: Dodge challenging"));
    assert.match(line, /Market Coach runs Goblin down for 16 Damage/);   // TB 5, 30 Wounds, Move 8
    assert.deepEqual(hurts, ["Goblin: 16, roll, run down by Market Coach"]);
    as(dustin);
    assert.match(await MM.press(gundrik, "vram", { animal: v.id, with: goblin.id }), /this turn already/);
    as(gm);
    // the next turn it dodges, and steps out of the way
    c.round = 2;
    await fire("updateCombat", c, { round: 2 }); await wait(30);
    await click(dustin, gundrik, "vram", v, { with: goblin.id }); await wait(60);
    dice.push({ ok: true, sl: 3 });
    assert.match(await handlers.vehicle_ram({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 1, target: 40 } }), /Goblin is out of the way of Market Coach/);
    assert.ok(goblin.y < 1000 || goblin.y >= 1200, "off its lane");
  } finally { dustin.targets = new Set(); }
});

test("the DM's ram line: an NPC driver's vehicle; a player's own refused; a PC who dodges picks their square", async () => {
  const carter = actor("Drover", { skills: { Drive: 10 } });
  const { f, v, d } = await coachOut("Gate", { driver: carter, passenger: null });
  const l = token(f, lambert, 1800, 1100);
  combat(f, [d, l]);
  dice.push({ ok: true, sl: 2 });
  const line = (await wreck.ramLine(v, l)).text;
  assert.match(line, /Drover drives Gate Coach at Lambert Georgroch, 6 yards.*Lambert's Dodge Test is in their player's window/);
  assert.equal(given.at(-1).asker, "vehicle_dodge");
  const was = at(l);
  assert.match(await handlers.vehicle_dodge({ entry: given.at(-1), actor: lambert, result: { ok: true, sl: 4 } }), /Lambert jumps clear of Gate Coach, and their player picks/);
  assert.deepEqual(at(l), was, "code never moves a player's character");
  assert.match(whispers.at(-1).content, /move your token out of its way/);
  assert.match((await wreck.ramLine(v, l)).error, /this turn already/);
  const mine = await coachOut("Square", { passenger: null });
  const g = token(mine.f, actor("Gob"), 1700, 1000);
  assert.match((await wreck.ramLine(mine.v, g)).error, /their player runs someone down with their own button \(Rule Zero\)/);
});

test("into something big: both take the other's rating and the Move of the one that hit", async () => {
  const carter = actor("Teamster", { skills: { Drive: 10 } });
  const { f, v, d } = await coachOut("Crossing", { driver: carter, passenger: null });
  const cart = token(f, wheeled("Hay Cart", { sheet: "Cart", wounds: 12 }), 1700, 1000);
  combat(f, [d]);
  dice.push({ ok: true, sl: 1 });
  assert.match((await wreck.ramLine(v, cart)).text, /Crossing Coach and Hay Cart run into each other/);
  assert.deepEqual(hurts, ["Hay Cart: 16, roll, the collision", "Crossing Coach: 14, the collision"]);   // 5+3+8; 5+1+8
});

test("wheels: a cart tips everyone out, a coach only stops; the seats' half Damage finds someone", async () => {
  let r = await coachOut("Ditch", { sheet: "Cart", w: 2, h: 2, beasts: 1 });
  assert.match(await wreck.critAt(r.v, { part: "wheels", damage: 9 }), /tips over and sheds its load, and Gundrik and Lambert with it/);
  assert.deepEqual(hurts, ["Gundrik Gimlisnev: fall of 1 yard", "Lambert Georgroch: fall of 1 yard"]);
  assert.equal(harm(r.v), "broken");
  hurts.length = 0;
  r = await coachOut("Rut");
  assert.match(await wreck.critAt(r.v, { part: "wheels", damage: 9 }), /A wheel of Rut Coach breaks/);
  assert.deepEqual([hurts.length, aboard(r.d)], [0, r.v.id]);
  V.test.throws([2]);
  assert.match(await wreck.critAt(r.v, { part: "seats", damage: 9 }), /Half the Damage \(4\) goes on to Lambert aboard/);
  assert.deepEqual(hurts, ["Lambert Georgroch: 4, roll, through Rut Coach"]);
  assert.equal(await wreck.critAt(r.v, { part: null, damage: 9 }), "");
});

test("hurt as it moves: the driver's -20 Drive, then the table; Broken pulls the driver off, faster than a walk it is a Crash", async () => {
  const { f, v, d, p } = await coachOut("Causeway");
  combat(f, [d, p]);
  assert.equal(await wreck.steady(v), "", "it stands");
  await drive(v, dustin, 8);
  assert.match(await wreck.steady(v), /Gundrik owes a Hard \(-20\) Drive Test/);
  assert.deepEqual([given.at(-1).difficulty, given.at(-1).asker, given.at(-1).data.gait], ["hard", "vehicle_steady", { pace: "walk", yards: 16 }]);
  assert.match(await handlers.vehicle_steady({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 0 } }), /keeps Causeway Coach on the road/);
  V.test.mishaps([{ roll: 85, text: "Broken" }]); V.test.throws([6]);
  const line = await handlers.vehicle_steady({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -3 } });
  assert.match(line, /fails the Hard \(-20\) Drive Test \(-3 SL\)\. Vehicle Mishap \(rolled 85\): Broken\. Causeway Coach is Broken/);
  assert.deepEqual(hurts, ["Causeway Coach: 6, what broke", "Gundrik Gimlisnev: 1, ignores armour and toughness, shaken", "Lambert Georgroch: 1, ignores armour and toughness, shaken"]);
  assert.equal(given.at(-1).asker, "vehicle_hold");
  assert.match(await handlers.vehicle_hold({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -1 } }), /Gundrik is pulled off by the reins/);
  assert.ok(gundrik.statuses.has("prone") && gundrik.statuses.has("entangled"));
  assert.equal(aboard(d), null);
  for (const k of ["prone", "entangled"]) await gundrik.removeCondition(k, 9);
});

test("a Run's Drive Test failed: a Walk, each animal's Endurance, no further this Round; at -6 the table", async () => {
  const { f, v, d, p } = await coachOut("Turnpike");
  combat(f, [d, p]);
  await drive(v, dustin, 15);                                        // 30 yards: a Run of 32
  assert.equal(given.at(-1).asker, "vehicle_drive");
  dice.push({ ok: true, sl: 1 }, { ok: false, sl: -2 });
  const line = await handlers.vehicle_drive({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -2 } });
  assert.match(line, /drops to a Walk, and Turnpike Coach goes no further this Round\. Turnpike horse 1 keeps its wind.*Turnpike horse 2 fails its Endurance: 1 Fatigued/);
  assert.equal(await drive(v, dustin, 1), false, "the Round's Run is over");
  assert.equal(wreck.gaitOf(v).pace, "walk");
  V.test.mishaps([{ roll: 60, text: "Damaged" }]);
  assert.match(await handlers.vehicle_drive({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -6 } }), /Vehicle Mishap \(rolled 60\): Damaged/);
  assert.equal(harm(v), "damaged");
});

test("a Fumble on the Run's Drive Test is an Astounding Failure whatever its SL: the table too, and the line says why", async () => {
  const { f, v, d, p } = await coachOut("Post Road");
  combat(f, [d, p]);
  await drive(v, dustin, 15);
  dice.push({ ok: true, sl: 1 }, { ok: true, sl: 1 });
  V.test.mishaps([{ roll: 60, text: "Damaged" }]);
  const line = await handlers.vehicle_drive({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -1, roll: 55, target: 45 } });
  assert.match(line, /failed the Drive Test for a Run \(-1 SL, a Fumble on 55: an Astounding Failure\).*Vehicle Mishap \(rolled 60\): Damaged/);
});

test("Board beside a moving vehicle: a leap, 20 harder from standing still", async () => {
  const { f, v, d } = await coachOut("Pass", { passenger: null });
  const l = token(f, lambert, 2000, 1200);
  combat(f, [d, l]);
  await drive(v, dustin, 8);
  assert.match(MM.rowFor(lambert, f).buttons.find((b) => b.op === "getin").title, /Leap onto/);
  assert.match(await click(riki, lambert, "getin", v), /^Lambert leaps for Pass Coach: roll the Athletics Test/, "the panel does not say they are on it yet");
  assert.deepEqual([given.at(-1).skill, given.at(-1).difficulty, given.at(-1).asker], ["Athletics", "hard", "vehicle_leap"]);
  assert.match(await handlers.vehicle_leap({ entry: given.at(-1), actor: lambert, result: { ok: false, sl: -1 } }), /Lambert misses Pass Coach/);
  assert.deepEqual([hurts, aboard(l)], [["Lambert Georgroch: fall of 2 yards"], null]);
  assert.match(await handlers.vehicle_leap({ entry: given.at(-1), actor: lambert, result: { ok: true, sl: 1 } }), /Lambert leaps onto Pass Coach/);
  assert.equal(aboard(l), v.id);
});

test("the tracker: no line for a vehicle or an animal in harness; one cut loose that will fight gets one", async () => {
  const { f, v, team, d } = await coachOut("Camp", { passenger: null, beasts: 0 });
  const war = token(f, horse("Charger", { traits: ["Bestial", "Trained (Drive, War)"] }), 500, 500), nag = token(f, horse("Camp nag"), 500, 800);
  await V.team(f.id, v.id, [war.id, nag.id]);
  const c = combat(f, [d]), add = (t) => fire("preCreateCombatant", { token: t, parent: c }, { tokenId: t.id });
  assert.equal(await add(v), false);
  assert.equal(await add(war), false);
  assert.match(said.at(-1), /Charger takes no line of its own/);
  assert.notEqual(await add(d), false);
  assert.equal(team.length, 0);
  assert.match(await wreck.critAt(v, { part: "harness", damage: 5 }), /Charger is loose, and fights on its own.*stands where it is/);
  assert.deepEqual(c.combatants.map((x) => x.tokenId), [d.id, war.id], "never the skittish one");
});

test("an Ablaze vehicle burns once at each Round's end, its Toughness no help; the DM's 'in hand' ends a runaway", async () => {
  const { f, v, d, p } = await coachOut("Barn");
  const c = combat(f, [d, p]);
  await v.actor.addCondition("ablaze", 2);
  V.test.throws([4]);
  await turn(c, d, 2);
  assert.deepEqual(hurts, ["Barn Coach: 5, ignores armour and toughness"]);
  await turn(c, p);
  assert.equal(hurts.length, 1);
  assert.match(await wreck.line("inhand", { vehicle: "Barn Coach" }, { scene: f, pick }), /^refused: Barn Coach is not Out of Control/);
  await drive(v, dustin, 5);
  V.test.throws([4]);
  await wreck.runaway(v, { why: "a mishap" });
  assert.match(await wreck.line("inhand", { vehicle: "Barn Coach" }, { scene: f, pick }), /^ok: Barn Coach is in hand again/);
  assert.equal(loose(v), null);
});

test("a part aimed at: this window's pick, kept for the next attack", async () => {
  const { f, v } = await coachOut("Ambush", { driver: null, passenger: null });
  token(f, lambert, 900, 900);
  riki.targets = new Set([v]);
  try {
    as(riki);
    const b = MM.rowFor(lambert, f).buttons.find((x) => x.op === "vaim");
    assert.deepEqual(b.options.map((o) => o.id), ["", "harness", "wheels", "seats", "cargo"]);
    assert.match(await MM.press(lambert, "vaim", { animal: v.id, item: "wheels" }), /goes at the wheels: a called shot at -20/);
    assert.equal(wreck.aimAt(v.id), "wheels");
    wreck.clearAim(v.id);
    assert.equal(wreck.aimAt(v.id), null, "the attack it was for is set up");
    await MM.press(lambert, "vaim", { animal: v.id, item: "seats" });
    assert.match(await MM.press(lambert, "vaim", { animal: v.id, item: "" }), /whatever you can hit/);
    assert.equal(wreck.aimAt(v.id), null);
  } finally { riki.targets = new Set(); as(gm); }
});

test("what the fight engine asks: a part by its word, whose cover, the driver's Drive only while it moves; the DM's word on moving", async () => {
  const { f, v, d, p } = await coachOut("Toll Road");
  const c = combat(f, [d, p]), bystander = token(f, actor("Pedlar", {}), 3000, 3000);
  assert.deepEqual([wreck.partOn(v, "axle"), wreck.partOn(v, "roof")], ["wheels", null]);
  assert.deepEqual([wreck.coverFor(p)?.mod, wreck.coverFor(p)?.v.id, wreck.coverFor(bystander), wreck.coverFor(v)], [-10, v.id, null, null]);
  assert.equal(wreck.driveOf(d), null, "it stands");
  assert.equal(await wreck.steady(v, { moving: false }), "");
  assert.match(await wreck.steady(v, { moving: true }), /Gundrik owes a Hard \(-20\) Drive Test/, "the DM says that it moves");
  await drive(v, dustin, 8);
  assert.equal(wreck.driveOf(d)?.name, "Drive");
  assert.equal(wreck.driveOf(p), null, "a passenger has no reins");
  assert.equal(await wreck.steady(v, { moving: false }), "", "the DM says that it stood by then");
  V.test.throws([2]);
  await wreck.critAt(v, { part: "harness", damage: 5 });
  assert.equal(wreck.driveOf(d), null, "nobody steers a runaway");
  assert.ok(c);
});

test("a chair's seat: half the blow goes on to whoever sits in it, a carrying pole breaks and it goes nowhere", async () => {
  const f = scene("Promenade"); canvas.scene = f; game.scenes.active = f;
  const v = token(f, wheeled("Sedan Chair", { sheet: "Chair", w: 1, h: 1 }), 1000, 1000), t = token(f, lambert, 1000, 1100);
  await globalThis.MalusAboard.board(t, v);
  V.test.throws([1]);
  assert.match(await wreck.critAt(v, { part: "seats", damage: 9 }), /Half the Damage \(4\) goes on to Lambert aboard.*A carrying pole of Sedan Chair breaks/);
  assert.equal(harm(v), "broken");
});

const pick = (l, n) => { const hit = [...l].find((t) => t.name === n); return hit ? { hit } : { error: `no ${n}` }; };
const off = (v, t) => t.x + t.width * 100 <= v.x || t.x >= v.x + v.width * 100 || t.y + t.height * 100 <= v.y || t.y >= v.y + v.height * 100;

test("a runaway is steered by nobody: not by its player's drag, a passenger's, or the DM's line; it is left only by a jump", async () => {
  const carter = actor("Post Boy", { skills: { Drive: 10 } });
  let { f, v, d, p } = await coachOut("Pike");
  const c = combat(f, [d, p]);
  await drive(v, dustin, 8);
  V.test.throws([9]);
  await wreck.runaway(v, { why: "a mishap" });
  await turn(c, d, 2);                                               // their own turn again: nothing driven yet
  const was = at(v);
  assert.equal(await drag(dustin, v, { x: v.x, y: v.y + 400 }), false);
  assert.match(V.test.refused().at(-1).line, /Pike Coach is Out of Control: nobody steers it/);
  await drag(dustin, d, { x: d.x, y: d.y + 500 });                   // their own token, off it: the vehicle driven, on any other turn
  await drag(riki, p, { x: p.x, y: p.y + 500 });
  await wait(60);
  assert.deepEqual([at(v), aboard(d), aboard(p)], [was, v.id, v.id]);
  assert.ok(!off(v, p) && !off(v, d));

  game.combats.length = 0;
  ({ f, v, d, p } = await coachOut("Turn", { driver: carter }));
  combat(f, [d, p]);
  as(gm); await v.move([{ x: v.x + 800, y: v.y }], { method: "api" }); await wait(60);
  V.test.throws([9]);
  await wreck.runaway(v, { why: "a mishap" });
  assert.match(await V.moveLine(f, { who: "Turn Coach", to: "the gate" }, async () => assert.fail("no walk is planned")), /^failed: \[Move\] Turn Coach is Out of Control/);
  dice.push({ ok: true, sl: 1 });
  assert.match(await globalThis.MalusAboard.npcAlight(d), /^ok: Post Boy is off Turn Coach/, "an NPC jumps too, and falls");
  assert.ok(rolled.includes("Post Boy: Athletics average"));
  assert.deepEqual(hurts, ["Post Boy: fall of 2 yards, landed +1 SL"]);
});

test("a Test rolled late: the mishap goes by the pace of then, and a new Turn is not charged for the last one's Run", async () => {
  let { f, v, d, p } = await coachOut("Dyke"), c = combat(f, [d, p]);
  await drive(v, dustin, 9);                                         // a Trot
  await wreck.steady(v);
  let owed = given.at(-1);
  await turn(c, p); await turn(c, d, 2);
  assert.equal(wreck.gaitOf(v), null, "this Turn it has not been driven");
  V.test.mishaps([{ roll: 20, text: "Out of Control" }]); V.test.throws([4]);
  assert.match(await handlers.vehicle_steady({ entry: owed, actor: gundrik, result: { ok: false, sl: -2 } }), /Out of Control\. Dyke Coach is Out of Control \(a mishap\).*24 yards \(a trot\)/);
  assert.equal(loose(v)?.pace, "trot");

  game.combats.length = 0;
  ({ f, v, d, p } = await coachOut("Weir")); c = combat(f, [d, p]);
  assert.match(await wreck.steady(v, { moving: true }), /owes a Hard/, "by the DM's word alone");
  V.test.mishaps([{ roll: 20, text: "Out of Control" }]); V.test.throws([4]);
  assert.match(await handlers.vehicle_steady({ entry: given.at(-1), actor: gundrik, result: { ok: false, sl: -2 } }), /16 yards \(a walk\)/);

  game.combats.length = 0;
  ({ f, v, d, p } = await coachOut("Mile")); c = combat(f, [d, p]);
  await drive(v, dustin, 15);
  owed = given.at(-1);
  await turn(c, p); await turn(c, d, 2);
  dice.push({ ok: true, sl: 1 }, { ok: true, sl: 1 });
  const line = await handlers.vehicle_drive({ entry: owed, actor: gundrik, result: { ok: false, sl: -2 } });
  assert.match(line, /drops to a Walk\. Mile horse 1 keeps its wind/);
  assert.notEqual(await drive(v, dustin, 5), false, "the new Turn is theirs whole");
});

test("a Dodge, a leap, a Drive at someone, each rolled late: the runaway's own sum, no leap at what has gone by", async () => {
  let { f, v, d, p } = await coachOut("Ferry Road"), c = combat(f, [p, d]);
  await turn(c, d);
  await drive(v, dustin, 8);
  const l = token(f, actor("Riki's other", { type: "character", owners: ["u2"] }), v.x + 700, v.y);
  V.test.throws([9]);
  await wreck.critAt(v, { part: "harness", damage: 8 });
  for (const t of f.tokens.filter((x) => /horse/.test(x.name))) { t.x = 100; t.y = 3000; t._source.x = 100; t._source.y = 3000; }
  await turn(c, p, 2); await turn(c, d); await turn(c, p, 3);
  const owed = given.at(-1);
  assert.equal(owed.asker, "vehicle_dodge");
  await wreck.line("inhand", { vehicle: v.name }, { scene: f, pick });
  await handlers.vehicle_dodge({ entry: owed, actor: l.actor, result: { ok: false, sl: -1 } });
  assert.deepEqual(hurts, ["Riki's other: 16, roll, run down by Ferry Road Coach"], "TB 5, 30 Wounds, the Move 8 it had");

  game.combats.length = 0;
  ({ f, v, d } = await coachOut("Canal", { passenger: null })); hurts.length = 0;
  const w = token(f, lambert, 2000, 1200);
  c = combat(f, [d, w]);
  await drive(v, dustin, 8);
  await click(riki, lambert, "getin", v);
  const leap = given.at(-1);
  await drive(v, dustin, 4);
  assert.match(await handlers.vehicle_leap({ entry: leap, actor: lambert, result: { ok: true, sl: 3 } }), /Lambert is too late: Canal Coach has gone by/);
  assert.deepEqual([aboard(w), hurts], [null, []]);

  game.combats.length = 0;
  ({ f, v, d } = await coachOut("Fair", { passenger: null }));
  const goblin = token(f, actor("Hob"), 2000, 1000);
  combat(f, [d, goblin]);
  await click(dustin, gundrik, "vram", v, { with: goblin.id }); await wait(120);
  goblin.x = goblin._source.x = 2600;
  assert.match(await handlers.vehicle_ram({ entry: given.at(-1), actor: gundrik, result: { ok: true, sl: 3, target: 40 } }), /Hob is no longer where Fair Coach drove at them/);
  assert.deepEqual(hurts, []);
});

test("an animal let out of harness by the DM's line has its line on the tracker too, if it will fight", async () => {
  const { f, v, d } = await coachOut("Muster", { passenger: null, beasts: 0 });
  const war = token(f, horse("Destrier", { traits: ["Bestial", "Trained (Drive, War)"] }), 500, 500), nag = token(f, horse("Muster nag"), 500, 800);
  await V.team(f.id, v.id, [war.id, nag.id]);
  const c = combat(f, [d]), o = { scene: f, pick, isPlayerToken: () => false };
  assert.match(await V.line("unhitch", { animal: "Destrier" }, o), /^ok: Destrier is out of the harness of Muster Coach\. Destrier is loose, and fights on its own/);
  assert.match(await V.line("unhitch", { animal: "Muster nag" }, o), /^ok: Muster nag is out of the harness of Muster Coach, which has nothing left to pull it$/);
  assert.deepEqual(c.combatants.map((x) => x.tokenId), [d.id, war.id]);
});

test("the fight over with a runaway on the map: the DM counts its Rounds, and 'crash' ends it by the book", async () => {
  let { f, v, d, p } = await coachOut("Border"), c = combat(f, [d, p]);
  await drive(v, dustin, 8);
  V.test.throws([6]);
  await wreck.runaway(v, { why: "a mishap" });
  await fire("deleteCombat", c); game.combats.length = 0; await wait(30);
  assert.match(said.at(-1), /Border Coach is still Out of Control, at a walk.*6 Rounds.*"> Do: crash Border Coach"/);
  assert.match(await wreck.line("crash", { vehicle: "Border Coach" }, { scene: f, pick }), /^ok: Border Coach is Damaged/);
  assert.deepEqual([loose(v), harm(v), hurts], [null, "damaged", []]);
  assert.match(await wreck.line("crash", { vehicle: "Border Coach" }, { scene: f, pick }), /^refused: Border Coach is not Out of Control/);

  ({ f, v, d, p } = await coachOut("March")); c = combat(f, [d, p]);
  await drive(v, dustin, 9);
  V.test.throws([6]);
  assert.match(await wreck.runaway(v, { why: "a mishap" }), /at the latest/);
  V.test.throws([11, 12, 13]);
  assert.match(await wreck.line("crash", { vehicle: "March Coach" }, { scene: f, pick }), /^ok: March Coach Crashes/);
  assert.deepEqual([harm(v), hurts.length, aboard(d), aboard(p)], ["crashed", 3, null, null]);
});

test("the PC step's words to the table's window: dice and mishap rows in place of what waited, and what it did and told", async () => {
  const { v, d } = await coachOut("Test Lane");
  V.test.throws([1, 2]); V.test.mishaps([{ roll: 60, text: "Damaged" }]);
  const now = V.test.table({ dice: [4], mishaps: [{ roll: 20, text: "Out of Control" }] });
  assert.deepEqual([now.build, now.dice, now.mishaps], [V.build, 1, 1]);
  assert.deepEqual([V.test.table().dice, V.test.table().mishaps], [1, 1], "asked nothing, it changes nothing");
  assert.match(await wreck.runFailed(v, d, { ok: false, sl: -6 }), /Vehicle Mishap \(rolled 20\): Out of Control\..* 4 Rounds/);
  assert.equal(V.test.table().log.at(-1).what, "runaway");
  assert.deepEqual([V.test.table({ dice: [], mishaps: [] }).dice, V.test.table().mishaps], [0, 0]);
});
