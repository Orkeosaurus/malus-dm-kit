// Creatures and guns that hit more than one (issue #178 Build 2): the DM's "> Attack:" line to the one line that tells the
// lot, on a small Foundry (small-fight.mjs). The pure parts: fight-area-engine.test.mjs. The PC step proves the real one
// (dm-kit/build-test/fight-rules/test-area-attacks.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, lost, said, strike, world } from "./small-fight.mjs";
import { setTimeout as wait } from "node:timers/promises";
const N = await import("../../dm-kit/voice/foundry-module/malus-narrator/npc.js");

const attack = (line) => F.npcAttack(F.parseAttackLine(line), "tutorial");
const until = async (fn, ms = 3000) => { for (let i = 0; i < ms / 25 && !fn(); i++) await wait(25); return fn(); };
const pc = (name, owner, more = {}) => actor(name, { type: "character", owner, wounds: 30, skills: { Dodge: 40, "Melee (Basic)": 60 }, ...more });
const blows = () => W.chat.filter(([n]) => n === "malusAreaBlow").map(([, x]) => x);
const settled = () => W.chat.filter(([n]) => n === "malusFightSettled").map(([, x]) => x);
const spent = (name) => F.secondAction({ attacker: name, target: "nobody" }, W.scene) === name;   // is its Action of this Round made?
const adv = (a) => a.system.status.advantage.value;
const dodges = async (a, roll) => { const t = await a.setupSkill(a.itemTypes.skill.find((s) => s.name === "Dodge"), {}); t.preData.roll = roll; await t.roll(); };
// everyone on a map with yards, 2 to a square; the players at p1, p2 are in
function map(actors, { at, foes, dice = [], owed = [] }) {
  delete globalThis.CONFIG;
  world(actors, { at, foes, dice });
  W.game.users.push({ id: "p1", name: "One", isGM: false, active: true, targets: new Set() }, { id: "p2", name: "Two", isGM: false, active: true, targets: new Set() });
  W.game.canvas = { scene: W.scene };
  W.rolls = [];                                 // what a die in the open shows, in order (5 when none is left)
  globalThis.Roll = class { constructor(f) { this.formula = f; } async roll() { this.total = W.rolls.shift() ?? 5; this.dice = [{ total: this.total }]; return this; } async toMessage() {} };
  globalThis.MalusTests = { giveTest: async (a, q) => { owed.push([a.name, q.skill ?? q.characteristic, q.difficulty]); return a.type === "character" ? { state: "owed" } : { state: "rolled", result: { ok: false, roll: 80, target: 40, sl: -4 } }; } };
  N.initNPC();
}
const engage = async (a, b) => { await W.combat.setFlag("world", "malusEngaged", {}); await N.noteEngaged?.(W.tok(a), W.tok(b)); };

const FIRE = { name: "Breath", damage: 12, char: "bs", flag: "fire" };
function lair({ advantage = 2, dice = [20, 90], trait = FIRE, size = "avg", bandit = [7, 0], miri = [6, 1] } = {}) {
  const dragon = actor("Red Dragon", { s: 40, t: 40, bs: 60, advantage, size, traits: [{ name: "Weapon", damage: 9 }, trait, { name: "Bite", damage: 11 }] });
  const lambert = pc("Lambert", "p1"), m = pc("Miri", "p2", { skills: { Dodge: 70 } }), b = actor("Bandit", { wounds: 30, skills: { Dodge: 40, "Melee (Basic)": 60 } }), far = actor("Farmer");
  map([dragon, lambert, m, b, far], { at: { "Red Dragon": [0, 0], Lambert: [6, 0], Miri: miri, Bandit: bandit, Farmer: [6, 9] }, foes: ["Red Dragon", "Bandit"], dice });
  return { dragon, lambert, miri: m, bandit: b, far };
}

test("a Dragon's Breath: one roll at everyone in it, each their own Dodge, one line for the lot", async () => {
  const { dragon, lambert, miri, bandit, far } = lair();
  await attack("> Attack: Red Dragon, Breath on Lambert");
  assert.equal(adv(dragon), 0, "2 Advantage paid as it breathes");
  assert.ok(await until(() => lambert.isOpposing && miri.isOpposing), "both players are asked at the same time");
  await wait(300);
  assert.deepEqual(said(), [], "the DM hears nothing till the last of them has rolled");
  await dodges(lambert, 87);
  await wait(150);
  assert.deepEqual(said(), []);
  await dodges(miri, 5);
  assert.ok(await until(() => said().length));
  await wait(200);
  assert.equal(said().length, 1, "one line");
  const s = said()[0];
  assert.match(s, /Red Dragon breathed fire at Lambert \(Breath, for 2 Advantage\)/);
  for (const who of ["Lambert", "Miri", "Bandit"]) assert.match(s, new RegExp(who));
  assert.equal(lost(far), 0);
  assert.ok(lost(lambert) > 0 && lost(bandit) > 0);
  assert.equal(lost(miri), 0, "Miri dodged it");
  assert.ok(lambert.conds.has("ablaze") && bandit.conds.has("ablaze") && !miri.conds.has("ablaze"));
  const [blow] = blows();
  assert.equal(blows().length, 1, "the pictures hear of it once");
  assert.deepEqual({ ...blow, targets: [...blow.targets].sort() }, { kind: "breath", sceneId: "s1", from: "t-Red Dragon", to: { x: 650, y: 50 }, r: 4, type: "fire", targets: ["t-Bandit", "t-Lambert", "t-Miri"], item: "Breath" });
  assert.equal(settled().length, 3);
  assert.ok(settled().every((x) => x.area === true));
  assert.equal(spent("Red Dragon"), false, "a Free Attack: its Action is still to come");
  assert.doesNotMatch(s, /Engaged with: (?:Lambert|Miri)/, "it is no blow in melee");
});

test("someone lying Prone in a Breath shifts nothing: it is set up at one, and as no blow in melee", async () => {
  const { dragon, lambert, bandit } = lair(), seen = [], setup = dragon.setupTrait;
  bandit.conds.add("prone");
  dragon.itemTypes.trait.find((t) => t.name === "Breath").system.rollable.attackType = "melee";
  dragon.setupTrait = function (i, ctx) { seen.push([ctx.targets.map((t) => t.name), i.system.rollable.attackType]); return setup.call(this, i, ctx); };
  await attack("> Attack: Red Dragon, Breath on Lambert");
  assert.deepEqual(seen, [[["Lambert"], ""]]);
  assert.equal(dragon.itemTypes.trait.find((t) => t.name === "Breath").system.rollable.attackType, "melee", "as its sheet says it, afterwards");
  assert.ok(await until(() => lambert.isOpposing && lost(bandit) > 0), "all the same, everyone in it is struck");
});

test("a miss rolled again with Fortune while its line is written is settled anew", async () => {
  const { bandit } = lair({ dice: [90, 5], miri: [6, 9] });
  W.tok("Lambert").x = 5000;
  let again = false;
  W.hooks.malusFightSettled = [() => {
    if (again) return;
    again = true;
    const m = W.game.messages.find((x) => x.type === "handler"), slow = m.setFlag;
    m.setFlag = async (...x) => { if ("said" in x[2]) await wait(300); return slow(...x); };          // its words take their time
    Object.assign(m.attack.result, { roll: 5, SL: "+6", outcome: "success" });
    m.system.opposedHandler.computeOpposeResult();
  }];
  await attack("> Attack: Red Dragon, Breath on Bandit");
  assert.equal(lost(bandit), 0);
  assert.ok(await until(() => lost(bandit) > 0), said().join("\n"));
  delete W.hooks.malusFightSettled;
});

test("with 1 Advantage the Breath is refused, and nothing is rolled or paid", async () => {
  const { dragon } = lair({ advantage: 1 });
  const s = await strike("> Attack: Red Dragon, Breath on Lambert");
  assert.match(s, /did nothing: Red Dragon has 1 Advantage and its Breath takes 2/);
  assert.equal(adv(dragon), 1);
  assert.equal(W.dice.length, 2);
  assert.equal(blows().length, 0);
});

test("a Breath too far, one of no known type, and one at its own kind are refused with why", async () => {
  lair({ bandit: [7, 0] });
  W.tok("Lambert").x = 2000;
  assert.match(await strike("> Attack: Red Dragon, Breath on Lambert"), /Lambert is 40 yards away, and its Breath reaches 24/);
  lair({ trait: { name: "Breath", damage: 12, char: "bs", flag: "various" } });
  assert.match(await strike("> Attack: Red Dragon, Breath on Lambert"), /has no type on its sheet.*Breath, fire"/);
  const { lambert } = lair({ trait: { name: "Breath", damage: 12, char: "bs", flag: "various" } });
  lambert.itemTypes.trait.push({ type: "trait", name: "Breath (Cold)", flags: {}, system: {} });
  assert.match(await strike("> Attack: Red Dragon, Breath on Lambert, cold"), /Lambert breathes cold too/);
});

test("whoever breathes the same is left out of it, and the DM is told", async () => {
  const { bandit } = lair({ miri: [12, 9] });
  bandit.itemTypes.trait.push({ type: "trait", name: "Breath", flags: { wfrp4e: { breath: "fire" } }, system: {} });
  await attack("> Attack: Red Dragon, breathes fire on Lambert");
  await until(() => W.game.messages.some((m) => m.type === "handler"));
  await dodges(W.tok("Lambert").actor, 87);
  await until(() => said().length);
  assert.equal(lost(bandit), 0);
  assert.match(said()[0], /Untouched, for they breathe fire themselves: Bandit/);
});

test("a token taken off the map, or a player's death by Fate, does not hold the line up", async () => {
  const { lambert } = lair();
  await attack("> Attack: Red Dragon, Breath on Lambert");
  await until(() => lambert.isOpposing);
  await dodges(lambert, 87);
  const td = W.tok("Miri");
  W.scene.tokens.delete(td.id);
  for (const fn of W.hooks.deleteToken) fn(td);
  assert.ok(await until(() => said().length));
  assert.match(said()[0], /Lambert/);
  assert.doesNotMatch(said()[0], /Miri/);
});

test("a Troll's Vomit: 3 Advantage, 2 yards round, its acid on what they wear", async () => {
  const troll = actor("Troll", { t: 50, bs: 60, advantage: 3, traits: [{ name: "Weapon", damage: 9 }, { name: "Vomit", damage: 9, char: "bs" }] });
  const a = actor("Guard", { wounds: 30, skills: { Dodge: 20 } }), b = actor("Clerk", { wounds: 30, skills: { Dodge: 20 } }), c = actor("Priest"), worn = [];
  a.itemTypes.weapon[0].system.damageItem = async (n) => worn.push(["Sword", n]);
  map([troll, a, b, c], { at: { Troll: [0, 0], Guard: [2, 0], Clerk: [3, 0], Priest: [5, 0] }, foes: ["Troll"], dice: [20, 90, 90] });
  await attack("> Attack: Troll, Vomit on Guard");
  await until(() => said().length);
  assert.equal(said().length, 1);
  assert.match(said()[0], /Troll vomited at Guard \(Vomit, for 3 Advantage\)/);
  assert.ok(lost(a) > 0 && lost(b) > 0 && lost(c) === 0);
  assert.deepEqual(worn, [["Sword", 1]]);
  assert.match(said()[0], /The acid does 1 damage to Sword/);
});

test("a Banshee's Howl: no roll to hit, all its Advantage, the living within its Initiative in yards", async () => {
  const owed = [], banshee = actor("Banshee", { i: 40, advantage: 4, traits: [{ name: "Ghostly Howl" }, { name: "Undead" }] });
  const lambert = pc("Lambert", "p1"), guard = actor("Guard"), bones = actor("Skeleton", { traits: [{ name: "Undead" }] });
  map([banshee, lambert, guard, bones], { at: { Banshee: [0, 0], Lambert: [2, 0], Guard: [4, 0], Skeleton: [3, 0] }, foes: ["Banshee", "Skeleton"], owed });
  W.rolls = [6, 3];
  await attack("> Attack: Banshee, Ghostly Howl");
  assert.equal(said().length, 1);
  assert.equal(adv(banshee), 0);
  assert.equal(lost(lambert) > 0 && lost(guard) > 0, true, said()[0]);
  assert.equal(lost(bones), 0, "the dead do not mind it");
  assert.deepEqual(owed, [["Lambert", "Endurance", "average"], ["Guard", "Endurance", "average"]]);
  assert.ok(guard.conds.has("deafened") && guard.conds.has("broken"));
  assert.deepEqual(blows().map((b) => [b.kind, "to" in b, b.r]), [["howl", false, 40]]);
  assert.match(said()[0], /Banshee/);
  banshee.system.status.advantage.value = 1;
  assert.match(await strike("> Attack: Banshee, Ghostly Howl", { lines: 2 }), /has 1 Advantage and its Ghostly Howl takes all it has, 2 at the least/);
});

const BANDS = { pb: { range: [0, 3] }, short: { range: [4, 10] }, normal: { range: [11, 20] }, long: { range: [21, 40] }, extreme: { range: [41, 60] } };
function hunt({ at, dice }) {
  const hunter = actor("Outlaw", { bs: 60, weapon: "Blunderbuss", group: "blackpowder", damage: 8, spread: 3, bands: BANDS, skills: { "Ranged (Blackpowder)": 60 } });
  const crowd = ["Ann", "Bo", "Cy"].map((n) => actor(n, { wounds: 30, skills: { Dodge: 20 } }));
  map([hunter, ...crowd], { at, foes: ["Outlaw"], dice });
  return crowd;
}
test("a blunderbuss at Short range takes in those near its target; at Point Blank only the one it is aimed at", async () => {
  let [ann, bo, cy] = hunt({ at: { Outlaw: [0, 0], Ann: [3, 0], Bo: [4, 0], Cy: [9, 0] }, dice: [20, 90, 90] });
  await attack("> Attack: Outlaw on Ann");
  await until(() => said().length);
  await wait(200);
  assert.equal(said().length, 1, "one line for the shot");
  assert.ok(lost(ann) > 0 && lost(bo) > 0);
  assert.equal(lost(cy), 0, "12 yards from her");
  assert.deepEqual(blows().map((b) => [b.kind, b.targets, "r" in b]), [["spread", ["t-Ann", "t-Bo"], false]]);
  assert.equal(blows()[0].weapon.ranged, true, "the weapon's facts go with it, for its sound (#174)");
  [ann, bo, cy] = hunt({ at: { Outlaw: [0, 0], Ann: [1, 0], Bo: [2, 0], Cy: [9, 0] }, dice: [20, 90] });
  await attack("> Attack: Outlaw on Ann");
  await until(() => said().length);
  assert.ok(lost(ann) > 0);
  assert.equal(lost(bo), 0);
  assert.match(said()[0], /Point Blank/);
});

test("a blunderbuss that misses is told once", async () => {
  hunt({ at: { Outlaw: [0, 0], Ann: [3, 0], Bo: [4, 0], Cy: [9, 0] }, dice: [90] });
  await attack("> Attack: Outlaw on Ann");
  await until(() => said().length);
  await wait(300);
  assert.equal(said().length, 1, said().join("\n"));
  assert.match(said()[0], /Ann/);
});
test("a blunderbuss aims at everyone its shot takes in: each of them tests their nerve, hit or missed (#154)", async () => {
  for (const dice of [[20, 90, 90], [90]]) {
    const asked = [];
    hunt({ at: { Outlaw: [0, 0], Ann: [3, 0], Bo: [4, 0], Cy: [9, 0] }, dice });
    const gun = W.tok("Outlaw").actor.itemTypes.weapon[0];
    gun.properties.qualities.blackpowder = {};
    globalThis.MalusPsych = { nerve: async (td, kind) => { asked.push([td.name, kind]); return `(${td.name} tests its nerve)`; } };
    await attack("> Attack: Outlaw on Ann");
    await until(() => said().length);
    await wait(300);
    delete globalThis.MalusPsych;
    assert.deepEqual(asked.sort(), [["Ann", "powder"], ["Bo", "powder"]]);
    assert.equal(said().length, 1, said().join("\n"));
    assert.match(said()[0], /Ann tests its nerve/);
    assert.match(said()[0], /Bo tests its nerve/);
  }
});

test("a Bear's Bite beside its Action costs 1 Advantage; without it, refused; no weapon named is its Weapon trait", async () => {
  const bear = actor("Bear", { ws: 60, advantage: 1, weapon: null, traits: [{ name: "Bite", damage: 9 }, { name: "Weapon", damage: 7 }] });
  const guard = actor("Guard", { wounds: 40 });
  map([bear, guard], { at: { Bear: [0, 0], Guard: [1, 0] }, foes: ["Bear"], dice: [50, 20] });   // (the Guard wins it: nothing more to count)
  await strike("> Attack: Bear, Bite on Guard");
  assert.equal(W.applied.length, 0);
  assert.equal(adv(bear), 0);
  assert.equal(spent("Bear"), false, "its Action is still there");
  const s = await strike("> Attack: Bear, Bite on Guard", { lines: 2 });
  assert.match(s, /Bear has 0 Advantage and its Bite takes 1/);
  W.dice.push(20, 90);
  assert.match(await strike("> Attack: Bear on Guard", { lines: 3 }), /Weapon/);
  assert.equal(spent("Bear"), true);
});

test("a beast with nothing but its Bite makes it as its Action, free, and pays for the next", async () => {
  const wolf = actor("Wolf", { ws: 60, weapon: null, traits: [{ name: "Bite", damage: 9 }] }), guard = actor("Guard", { wounds: 40 });
  map([wolf, guard], { at: { Wolf: [0, 0], Guard: [1, 0] }, foes: ["Wolf"], dice: [50, 20] });
  await strike("> Attack: Wolf on Guard");
  assert.equal(spent("Wolf"), true);
  assert.match(await strike("> Attack: Wolf, Bite on Guard", { lines: 2 }), /Wolf has 0 Advantage and its Bite takes 1/);
});

test("Corrosive Blood: a sword's blow sprays whoever is Engaged with it, once, in its own line", async () => {
  const beast = actor("Beast", { wounds: 20, ws: 20, traits: [{ name: "Weapon", damage: 7 }, { name: "Corrosive Blood" }] });
  const lambert = pc("Lambert", "p1", { ws: 60 }), guard = actor("Guard", { wounds: 30 });
  map([beast, lambert, guard], { at: { Beast: [1, 0], Lambert: [0, 0], Guard: [6, 6] }, foes: ["Beast"], dice: [90] });
  W.rolls = [9];
  const t = await lambert.setupWeapon(lambert.itemTypes.weapon[0], { targets: [W.tok("Beast")] });
  t.preData.roll = 20;
  await t.roll();
  await until(() => lost(beast));
  for (const fn of W.hooks.updateActor) fn(beast, { system: { status: { wounds: { value: 0 } } } }, { deltaWounds: -lost(beast) });
  assert.ok(await until(() => said().length === 2), said().join("\n"));
  assert.match(said()[1], /Corrosive Blood/);
  assert.match(said()[1], /Lambert/);
  assert.ok(lost(lambert) > 0);
  assert.equal(lost(guard), 0);
  assert.deepEqual(blows().map((b) => [b.kind, b.from, b.targets]), [["blood", "t-Beast", ["t-Lambert"]]]);
});

test("Corrosive Blood: a second blow that lands while the first is told sprays again", async () => {
  const beast = actor("Beast", { wounds: 40, ws: 20, traits: [{ name: "Weapon", damage: 7 }, { name: "Corrosive Blood" }] });
  const lambert = pc("Lambert", "p1", { ws: 60 }), miri = pc("Miri", "p2", { ws: 60 });
  map([beast, lambert, miri], { at: { Beast: [1, 0], Lambert: [0, 0], Miri: [2, 0] }, foes: ["Beast"], dice: [90, 90] });
  globalThis.MalusNPC = { ...globalThis.MalusNPC, engagedWith: (td) => (td.name === "Beast" ? [W.tok("Lambert"), W.tok("Miri")] : [W.tok("Beast")]) };
  const update = beast.applyDamage;
  beast.applyDamage = async function (...a) { const was = lost(beast), r = await update.apply(this, a); for (const fn of W.hooks.updateActor) fn(beast, { system: { status: { wounds: { value: 0 } } } }, { deltaWounds: was - lost(beast) }); return r; };
  const hit = async (who) => { const t = await who.setupWeapon(who.itemTypes.weapon[0], { targets: [W.tok("Beast")] }); t.preData.roll = 20; await t.roll(); };
  await hit(lambert);
  await until(() => lost(beast));
  await hit(miri);
  assert.ok(await until(() => said().filter((s) => /Corrosive Blood/.test(s)).length === 2, 8000), said().join("\n"));
  await wait(900);
  assert.equal(blows().filter((b) => b.kind === "blood").length, 2);
});

test("the system's own cards for what code does stay out: its blood, its second scatter; never the bomb's own roll", () => {
  const g = pc("Gundrik", "p1");
  map([g, actor("Orc")], { at: { Gundrik: [0, 0], Orc: [2, 0] }, foes: ["Orc"] });
  const kept = (m) => W.hooks.preCreateChatMessage.every((fn) => fn({ speaker: { scene: "s1" }, ...m }) !== false);
  assert.equal(kept({ content: "<b>Corrosive Blood</b> sprays" }), false);
  assert.equal(kept({ flavor: "Grudgebuster Bomb", content: "<strong>9</strong>: Failed to Scatter" }), false);
  assert.equal(kept({ flavor: "Grudgebuster Bomb", type: "test", content: "the attack" }), true);
  assert.equal(kept({ content: "<p><b>Scatter</b>: Gundrik's Grudgebuster bounds on</p>" }), true);
  W.game.combats = [];
  assert.equal(kept({ content: "<b>Corrosive Blood</b> sprays" }), true, "outside a fight the table does it by hand");
});

// a player's Whirlwind of Death on three foes: the roll is made at nobody (panel.js), the DM picks who opposes it
function storm({ dice = [90], foes = 3 } = {}) {
  const g = pc("Gundrik", "p1", { ws: 60, talents: ["Whirlwind of Death"] }), orcs = Array.from({ length: foes }, (_, i) => actor(`Orc ${i + 1}`, { wounds: 30, ws: 30 }));
  map([g, ...orcs], { at: { Gundrik: [2, 2], "Orc 1": [1, 2], "Orc 2": [3, 2], "Orc 3": [2, 1] }, foes: orcs.map((o) => o.name), dice });
  globalThis.MalusNPC = { ...globalThis.MalusNPC, engagedWith: (td) => (td.name === "Gundrik" ? orcs.map((o) => W.tok(o.name)) : [W.tok("Gundrik")]) };
  return { g, orcs };
}
const whirl = async (g, roll) => { const t = await g.setupWeapon(g.itemTypes.weapon[0], { targets: [], whirlwind: true }); t.preData.roll = roll;
  await t.roll(); return t; };
test("a Whirlwind of Death: the DM picks who opposes it, and the same blow falls on the others", async () => {
  const { g, orcs } = storm();
  await whirl(g, 21);
  assert.ok(await until(() => said().length));
  assert.match(said()[0], /Whirlwind of Death/);
  assert.match(said()[0], /> Do: whirlwind/);
  assert.match(await globalThis.MalusFight.whirl("Gob"), /^refused: Gob is not one of those it strikes \(Orc 1, Orc 2 and Orc 3\)/);
  assert.match(await globalThis.MalusFight.whirl("Orc 2"), /^ok: Orc 2 opposes/);
  assert.ok(await until(() => said().length === 2), said().join("\n"));
  assert.deepEqual(orcs.map((o) => lost(o) > 0), [true, true, true]);
  assert.match(said()[1], /The same blow on Orc 1/);
  assert.match(said()[1], /The same blow on Orc 3/);
  assert.match(await globalThis.MalusFight.whirl("Orc 2"), /^refused: no Whirlwind of Death waits/);
  assert.deepEqual(blows().map((b) => [b.kind, b.targets.length]), [["whirlwind", 3]]);
});

test("a player's Whirlwind at one foe needs no pick; at nobody it strikes nobody; no answer: the nearest opposes it", async (t) => {
  const { g, orcs } = storm({ foes: 1 });
  await whirl(g, 21);
  assert.ok(await until(() => said().length));
  assert.match(said()[0], /Gundrik attacked Orc 1/);
  assert.ok(lost(orcs[0]) > 0);
  const b = storm({ foes: 0 });
  await whirl(b.g, 21);
  assert.ok(await until(() => said().length));
  assert.match(said()[0], /Engaged with nobody, so it strikes nobody/);
});

test("a foe's Whirlwind is no Critical for the player who takes it: no Deflect button, and the armour keeps its AP", async () => {
  const boss = actor("Slayer King", { ws: 60, fortune: 1, talents: ["Whirlwind of Death"] }), g = pc("Gundrik", undefined, { fortune: 1 }), suit = { name: "Mail Shirt", ap: 2 };
  suit.system = { damageItem: async (n) => { suit.ap -= n; } };
  g.physicalNonDamagedArmourAtLocation = () => [suit];
  map([boss, g], { at: { "Slayer King": [2, 2], Gundrik: [1, 2] }, foes: ["Slayer King"], dice: [33, 95] });   // 33: a double
  globalThis.MalusNPC = { ...globalThis.MalusNPC, engagedWith: () => [W.tok("Gundrik")] };
  await attack("> Attack: Slayer King, whirlwind on Gundrik");
  assert.ok(await until(() => F.fightOffers().length));
  await F.fightOffers().find((o) => /^Defend/.test(o.label)).run();
  assert.ok(await until(() => F.fightOffers().some((o) => /take it now/.test(o.label))));
  assert.deepEqual(F.fightOffers().filter((o) => /Deflect|a Critical/.test(o.label)), []);
  await F.fightOffers().find((o) => /take it now/.test(o.label)).run();
  assert.ok(await until(() => said().length));
  assert.equal(suit.ap, 2);
  assert.ok(lost(g) > 0);
});

test("a foe's Whirlwind of Death: the one named opposes it, a Fortune point and its Action are gone", async () => {
  const boss = actor("Slayer King", { ws: 60, fortune: 1, talents: ["Whirlwind of Death"] }), a = actor("Ann", { wounds: 30 }), b = actor("Bo", { wounds: 30 });
  map([boss, a, b], { at: { "Slayer King": [2, 2], Ann: [1, 2], Bo: [3, 2] }, foes: ["Slayer King"], dice: [21, 90] });
  globalThis.MalusNPC = { ...globalThis.MalusNPC, engagedWith: () => [W.tok("Ann"), W.tok("Bo")] };
  await strike("> Attack: Slayer King, whirlwind on Bo");
  assert.match(said()[0], /Slayer King attacked Bo/);
  assert.match(said()[0], /The same blow on Ann/);
  assert.ok(lost(a) > 0 && lost(b) > 0);
  assert.equal(boss.system.status.fortune.value, 0);
  assert.equal(spent("Slayer King"), true);
  assert.ok(settled().every((x) => x.area));
  W.combat.round = 3;
  boss.system.status.fortune.max = 1;
  assert.match(await strike("> Attack: Slayer King, whirlwind on Bo", { lines: 2 }), /takes a Fortune point, and Slayer King has none left/);
});

test("a Bone Smasher that kills rings: everyone living within 10 yards tests, not its bearer", async () => {
  const owed = [], g = pc("Gundrik", "p1", { ws: 60, weapon: "Bone Smasher", damage: 12 }), orc = actor("Orc", { wounds: 5 }), near = actor("Goblin"), far = actor("Snotling");
  map([g, orc, near, far], { at: { Gundrik: [0, 0], Orc: [1, 0], Goblin: [4, 0], Snotling: [9, 0] }, foes: ["Orc", "Goblin", "Snotling"], dice: [90], owed });
  const t = await g.setupWeapon(g.itemTypes.weapon[0], { targets: [W.tok("Orc")] });
  t.preData.roll = 21;
  await t.roll();
  assert.ok(await until(() => said().length));
  assert.deepEqual(owed, [["Goblin", "Endurance", "challenging"]]);
  assert.match(said()[0], /The hammer rings as it kills.*Goblin: Challenging Endurance Test/);
  assert.ok(near.conds.has("deafened"));
});

test("a Grudgebuster goes off, bounds on and goes off again; a 9 or 10 on the die: only once", async () => {
  for (const [dice, second] of [[[5, 10, 5, 10], true], [[5, 10, 9, 10], false]]) {
    const g = actor("Gundrik", { bs: 40, weapon: "Grudgebuster", group: "engineering", damage: 8 }), orc = actor("Orc", { wounds: 30 });
    map([g, orc], { at: { Gundrik: [0, 0], Orc: [8, 0] }, foes: ["Orc"] });
    const it = g.itemTypes.weapon[0];
    it.properties = it.system.properties = { qualities: { blast: { value: 3 } }, flaws: {} };
    const t = await g.setupWeapon(it, { targets: [W.tok("Orc")] });
    t.preData.roll = 21; t.preData.options.malusScatter = dice;
    await t.roll();
    assert.ok(await until(() => said().length, 6000));
    assert.equal(/bursts a second time/.test(said()[0]), second, said()[0]);
    assert.equal(/does not burst again/.test(said()[0]), !second, said()[0]);
  }
});

test("a player's Spread shot is set up at everyone it takes in, and says so before the roll", () => {
  const g = pc("Gundrik", "p1", { bs: 60, weapon: "Blunderbuss", group: "blackpowder", spread: 3, bands: BANDS }), a = actor("Ann"), b = actor("Bo");
  map([g, a, b], { at: { Gundrik: [0, 0], Ann: [3, 0], Bo: [4, 0] }, foes: ["Ann", "Bo"] });
  const gun = g.itemTypes.weapon[0], c = F.spreadContext(g, gun, { targets: [W.tok("Ann")] });
  assert.deepEqual(c.targets.map((x) => x.name), ["Ann"], "set up at the one it is aimed at: what lies on the others does not shift the roll");
  assert.equal(c.appendTitle, " (also at Bo)");
  assert.equal(c.malusArea.band, "short");
  assert.equal(F.spreadContext(g, gun, c), c, "once");
  const same = { targets: [W.tok("Ann")] };
  gun.properties = gun.system.properties = { qualities: {} };
  assert.equal(F.spreadContext(g, gun, same), same, "a weapon with no Spread is left alone");
});

test("the others a shot takes in join the roll once it is set up; aimed at another in the window, it is worked out anew", () => {
  const g = pc("Gundrik", "p1", { bs: 60, weapon: "Blunderbuss", group: "blackpowder", spread: 3, bands: BANDS }), a = actor("Ann"), b = actor("Bo"), c = actor("Cid");
  map([g, a, b, c], { at: { Gundrik: [0, 0], Ann: [3, 0], Bo: [4, 0], Cid: [3, 9] }, foes: ["Ann", "Bo", "Cid"] });
  const gun = g.itemTypes.weapon[0], ctx = F.spreadContext(g, gun, { targets: [W.tok("Ann")] });
  const roll = (who) => ({ actor: g, item: gun, preData: { options: { malusArea: ctx.malusArea } }, context: { speaker: { token: "t-Gundrik", scene: "s1" }, targets: [{ token: `t-${who}`, scene: "s1" }] } });
  const at = (t) => t.context.targets.map((x) => x.token);
  const one = roll("Ann");
  F.aimAtAll(one); F.aimAtAll(one);
  assert.deepEqual(at(one), ["t-Ann", "t-Bo"], "once");
  const two = roll("Bo");
  F.aimAtAll(two);
  assert.deepEqual(at(two), ["t-Bo", "t-Ann"]);
  assert.equal(two.preData.options.malusArea.first, "t-Bo");
  const far = roll("Cid");
  F.aimAtAll(far);
  assert.deepEqual(at(far), ["t-Cid"], "nobody stands near that one");
});

test("a Spread weapon's band goes into the roll in the words the system compares with", () => {
  for (const [band, word] of [["pb", "Point Blank"], ["extreme", "Extreme"], ["short", "short"]]) {
    const t = { item: { properties: { qualities: { spread: { value: 3 } } } }, preData: { options: { rangeBand: band } } };
    F.spreadWords(t); F.spreadWords(t);
    assert.equal(t.preData.options.rangeBand, word);
  }
});

// the trait a spell is rolled as (breathItem): what the mock's setupTrait reads of it
const asItem = () => { globalThis.Item = { implementation: class { constructor(d) { Object.assign(this, d, { char: d.system.rollable.rollCharacteristic, Damage: Number(d.system.specification.value), properties: { qualities: {}, flaws: {} } }); this.system.isMelee = true; this.system.properties = this.properties; } } }; };
test("a spell that is a Breath attack: an NPC's is rolled at once, past armour, its acid too, and a boon wounds", async () => {
  const magus = actor("Magus", { bs: 60, s: 40, advantage: 0 }), a = actor("Ann", { wounds: 40, skills: { Dodge: 20 } }), b = actor("Bo", { wounds: 40, skills: { Dodge: 20 } });
  map([magus, a, b], { at: { Magus: [0, 0], Ann: [5, 0], Bo: [3, 0] }, foes: ["Magus"], dice: [20, 90, 90] });
  W.game.wfrp4e.config.DAMAGE_TYPE = { IGNORE_AP: "ap" };
  asItem();
  const worn = [];
  a.itemTypes.weapon[0].system.damageItem = async (n) => worn.push(n);
  const r = await globalThis.MalusFight.breathe(W.tok("Magus"), W.tok("Ann"), F.breathOfSpell({ spell: "stream of corruption", name: "Stream of Corruption", damage: 7, spare: 3 }));
  assert.ok(r.test);
  assert.ok(await until(() => said().length));
  assert.equal(said().length, 1);
  assert.match(said()[0], /Magus breathed poison at Ann \(Stream of Corruption\)/);
  assert.deepEqual(W.applied.map((x) => [x.on, x.dmg, x.damageType]), [["Ann", 20, "ap"], ["Bo", 20, "ap"]], "7 and 2 for its spare SL, and what the Opposed Test gave; the one on the way too");
  assert.ok(a.conds.has("poisoned") && worn.length === 1);
  assert.equal(adv(magus), 1, "nothing paid, and the hit's own Advantage");
  assert.match((await globalThis.MalusFight.breathe(W.tok("Magus"), W.tok("Ann"), { name: "Breath", type: "fire", damage: 7 })).test ? "made" : "", /made/);
  assert.ok(await until(() => said().length === 2));
  W.tok("Ann").x = 5000;
  assert.match((await globalThis.MalusFight.breathe(W.tok("Magus"), W.tok("Ann"), { name: "Breath", type: "fire", damage: 7 })).error, /its Breath reaches 23/);
});

// a wall that stops both steps and sight between any two points either side of x
const walled = (x) => { globalThis.canvas = { scene: W.scene }; const testCollision = (a, b) => (a.x < x) !== (b.x < x); globalThis.CONFIG = { Canvas: { polygonBackends: { move: { testCollision }, sight: { testCollision } } } }; };
const noWalls = () => { delete globalThis.CONFIG; delete globalThis.canvas; };
test("a wall: nobody vomits at someone they do not see, and whoever a Howl does not reach behind one is named to the DM", async () => {
  try {
    const troll = actor("Troll", { t: 50, bs: 60, advantage: 3, traits: [{ name: "Vomit", damage: 9, char: "bs" }] });
    map([troll, actor("Guard")], { at: { Troll: [0, 0], Guard: [2, 0] }, foes: ["Troll"], dice: [20, 90] });
    walled(150);
    assert.match(await strike("> Attack: Troll, Vomit on Guard"), /Troll does not see Guard from there/);
    assert.equal(adv(troll), 3);
    const banshee = actor("Banshee", { i: 40, advantage: 2, traits: [{ name: "Ghostly Howl" }] }), near = actor("Ann"), far = actor("Bo");
    map([banshee, near, far], { at: { Banshee: [0, 0], Ann: [1, 0], Bo: [4, 0] }, foes: ["Banshee"] });
    walled(300);
    await attack("> Attack: Banshee, Ghostly Howl");
    assert.ok(lost(near) > 0 && lost(far) === 0);
    assert.match(said()[0], /Behind a wall from it, left to you: Bo\./);
  } finally { noWalls(); }
});

test("only an attack at several, a Bite, a Tail or a Tongue ends the attacker's name at its comma", () => {
  const read = (l) => { const a = F.parseAttackLine(l); return [a.attacker, a.weapon, a.target]; };
  assert.deepEqual(read("> Attack: Hans, the Butcher on Ann, Cleaver"), ["Hans, the Butcher", "Cleaver", "Ann"]);
  assert.deepEqual(read("> Attack: Red Dragon, Breath on Ann"), ["Red Dragon", "Breath", "Ann"]);
  assert.deepEqual(read("> Attack: Hans, the Butcher, whirlwind on Ann"), ["Hans, the Butcher", "whirlwind", "Ann"]);
  assert.deepEqual(read("> Attack: Bear, its bite on Ann"), ["Bear", "bite", "Ann"]);
});

test("a foe's Whirlwind the system makes no roll for costs no Fortune; a player's still asks when the table's window is loaded anew", async () => {
  const boss = actor("Slayer King", { ws: 60, fortune: 1, talents: ["Whirlwind of Death"] }), a = actor("Ann", { wounds: 30 });
  map([boss, a], { at: { "Slayer King": [2, 2], Ann: [1, 2] }, foes: ["Slayer King"], dice: [21, 90] });
  globalThis.MalusNPC = { ...globalThis.MalusNPC, engagedWith: () => [W.tok("Ann")] };
  boss.setupWeapon = async () => null;
  assert.match(await strike("> Attack: Slayer King, whirlwind on Ann"), /the system made no roll/);
  assert.equal(boss.system.status.fortune.value, 1);
  const { g } = storm();
  await whirl(g, 21);
  assert.ok(await until(() => said().length === 1));
  assert.equal(F.whirlWaits(), true, "the table does not change hands meanwhile");
  await F.whirlSwept();
  assert.equal(said().length, 2, "asked again");
  assert.match(await globalThis.MalusFight.whirl("Orc 2"), /^ok/);
  assert.ok(await until(() => said().length === 3));
  await F.whirlSwept();
  await wait(100);
  assert.equal(said().length, 3, "an answered one is not");
  assert.equal(F.whirlWaits(), false);
});

// ---------------------------------------------------------------- with one more strike (#179)
const beside = (who, more, dice) => {
  const beast = actor(who, { ws: 60, fortune: 1, ...more }), guard = actor("Guard", { wounds: 60 }), boy = actor("Boy", { wounds: 60 });
  map([beast, guard, boy], { at: { [who]: [1, 1], Guard: [2, 1], Boy: [1, 2] }, foes: [who], dice });
  W.game.combats.get = (id) => W.game.combats.find((c) => c.id === id);
  return { beast, guard, boy };
};
const next = (line) => strike(line, { lines: said().length + 1 });

test("a Bite that hits opens a Furious Assault; the extra attack may be a Bite at one price, never a Breath or a whirlwind", async () => {
  const { beast } = beside("Gor", { talents: ["Furious Assault", "Whirlwind of Death"], advantage: 3, traits: [{ name: "Bite", damage: 9 }, FIRE] }, [20, 90, 20, 90]);
  assert.match(await next("> Attack: Gor, Bite on Guard"), /Furious Assault \(Core p\. 138\): Gor may make one extra attack now/);
  assert.equal(spent("Gor"), false, "its Action is still to come");
  const had = adv(beast);
  assert.match(await next("> Attack: Gor, Breath on Guard, furious assault"), /the Breath is no melee weapon/);
  assert.match(await next("> Attack: Gor, whirlwind on Guard, furious assault"), /the whirlwind is no melee weapon/);
  assert.equal(adv(beast), had, "a refused one costs nothing");
  assert.equal(beast.system.status.fortune.value, 1);
  assert.match(await next("> Attack: Gor, Bite on Guard, furious assault"), /Gor attacked Guard \(Bite, Furious Assault for 1 Advantage\)/);
  assert.equal(adv(beast), had - 1 + 1, "1 paid, for the extra attack alone, and 1 for the blow it won");
  assert.equal(spent("Gor"), false);
});

test("a Whirlwind of Death opens no second strike and no Furious Assault", async () => {
  const { beast, guard, boy } = beside("Gor", { talents: ["Furious Assault", "Whirlwind of Death"], advantage: 1, runes: ["Rune of Fury"] }, [20, 90]);
  globalThis.MalusNPC = { ...globalThis.MalusNPC, engagedWith: () => [W.tok("Guard"), W.tok("Boy")] };
  const s = await next("> Attack: Gor, whirlwind on Guard");
  assert.ok(lost(guard) > 0 && lost(boy) > 0, s);
  assert.doesNotMatch(s, /Furious Assault|Dual Wielder/);
  assert.equal(beast.system.status.fortune.value, 0);
  const t = { result: { canDualWield: true }, options: { whirlwind: true }, actor: beast };
  F.dualMark(t);
  assert.equal(t.result.canDualWield, false, "nor the card's button for one");
});

test("a Bite between the two strikes of a Dual Wielder leaves the second one open", async () => {
  beside("Gor", { runes: ["Rune of Fury"], advantage: 1, traits: [{ name: "Bite", damage: 9 }] }, [24, 90, 20, 90, 90]);
  assert.match(await next("> Attack: Gor on Guard"), /Gor may strike again with the Sword/);
  assert.match(await next("> Attack: Gor, Bite on Guard"), /Gor may strike again with the Sword/);
  assert.match(await next("> Attack: Gor on Boy, second strike"), /Gor attacked Boy \(Sword\): 42 against/);
});

// ---------------------------------------------------------------- with the second practice night's fixes (#197, #199, #200, #203, #204)
test("a foe's reach: a Bite goes at one beside it, a Breath and a Tongue as far as their own rule says", async () => {
  lair({ bandit: [3, 0], miri: [6, 9] });
  assert.match(await strike("> Attack: Red Dragon, Bite on Lambert"), /did nothing: Lambert is \d+ yards off, out of reach of a melee attack/);
  lair({ bandit: [3, 0], miri: [6, 9] });
  assert.match(await strike("> Attack: Red Dragon, Breath on Bandit"), /breathed fire at Bandit/);
  const toad = (at) => { map([actor("Toad", { advantage: 2, traits: [{ name: "Weapon", damage: 5 }, { name: "Tongue Attack +5 (12)", damage: 5 }] }), actor("Hen", { wounds: 30 })], { at: { Toad: [0, 0], Hen: [at, 0] }, foes: ["Toad"], dice: [20, 90] }); return strike("> Attack: Toad, Tongue on Hen"); };
  assert.match(await toad(5), /Toad attacked Hen/, "10 yards, and its tongue reaches 12");
  assert.match(await toad(9), /did nothing: Hen is \d+ yards away, and its tongue reaches 12/);
});

test("an Oops! of last Round takes 10 from the Action's attack alone, not from a Bite paid for beside it", async () => {
  const bear = actor("Bear", { ws: 50, advantage: 2, traits: [{ name: "Weapon", damage: 7 }, { name: "Bite", damage: 9 }] }), hunter = actor("Hunter", { wounds: 60 });
  map([bear, hunter], { at: { Bear: [0, 0], Hunter: [1, 0] }, foes: ["Bear"], dice: [20, 90, 20, 90] });
  await W.combat.turns[0].setFlag("malus-narrator", "oops", { minus: W.combat.round });
  await strike("> Attack: Bear, Bite on Hunter");
  const marks = () => [...W.game.messages].filter((m) => m.attack?.item?.name && m.attack.actor?.name === "Bear").map((m) => [m.attack.item.name, m.attack.preData.options.malusOops ?? 0]);
  await attack("> Attack: Bear on Hunter");
  assert.ok(await until(() => said().length > 1));
  assert.deepEqual(Object.fromEntries(marks()), { Bite: 0, Sword: -10 });
});

test("a player's Whirlwind that waits for the DM's pick: their Action is made, and the turn stays theirs", async () => {
  const { g } = storm();
  await globalThis.MalusFight.letAllGo("campaign");   // (what the tests before this one left)
  await whirl(g, 21);
  assert.ok(await until(() => said().length));
  assert.equal(globalThis.MalusFight.strikeToCome(W.combat, "t-Gundrik"), "whirl");
  assert.ok(F.ownSecond(g, g.itemTypes.weapon[0]), "no second attack while it waits");
  assert.equal(await globalThis.MalusFight.letAllGo("campaign"), 1, "a practice night lets it go between two runs");
  assert.equal(globalThis.MalusFight.strikeToCome(W.combat, "t-Gundrik"), null);
});

test("a character whose player is away stands in a Breath: nobody is asked to dodge for them, the line comes, and the DM is told", async () => {
  const { miri, bandit } = lair({ bandit: [6, 0], miri: [6, 1] });
  W.tok("Lambert").x = 5000;
  W.game.users.find((u) => u.id === "p2").active = false;
  W.combat.combatants.delete("cb-t-Miri"); W.combat.turns = W.combat.turns.filter((t) => t.name !== "Miri");
  const s = await strike("> Attack: Red Dragon, Breath on Bandit");
  assert.match(s, /In it, but left out, for their player is not in the game and they take no part: Miri\. Tell no harm to them\./);
  assert.ok(lost(bandit) > 0);
  assert.equal(lost(miri), 0);
  assert.ok(!miri.isOpposing);
});
