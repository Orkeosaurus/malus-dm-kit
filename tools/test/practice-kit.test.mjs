// Tests for what a practice scenario sets up by code (dm-kit/practice/kit.mjs, the second practice fight night): the kit put on
// a sandbox copy, and the set dice of a stand-in's window, against small stand-ins for Foundry.   node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const K = await import(pathToFileURL(path.join(ROOT, "dm-kit/practice/kit.mjs")).href);
// as windows.mjs sends them: written out and read again, so a name from outside a function's own body would be missing
const sent = (fn) => new Function(`return (${fn})`)();
const kitFn = sent(K.kitFn), diceFn = sent(K.diceFn), diceUsedFn = sent(K.diceUsedFn);

const set = (o, k, v) => { const ks = k.split("."), last = ks.pop(); let x = o; for (const n of ks) x = x[n] ??= {}; x[last] = v; };
const copy = (o) => JSON.parse(JSON.stringify(o));
let ids = 0;
function world({ flags = { tutorialCopy: true }, items = [], pack = PACK } = {}) {
  const asked = [];
  const item = (d) => {
    const it = { ...copy(d), id: `i${++ids}`, update: async (ch, opt) => {
      asked.push([it.name, ch, opt]);
      for (const [k, v] of Object.entries(ch)) set(it, k, v);
      if ("system.equipped.value" in ch) set(it, "system.offhand.value", false);      // WFRP4e 10.1.2's own weapon rule
      total(it);
    } };
    total(it);
    return it;
  };
  const total = (it) => { if (it.type === "skill") set(it, "system.total.value", 30 + Number(it.system?.advances?.value ?? 0)); };
  const list = items.map(item);
  list.get = (id) => list.find((i) => i.id === id);
  const actor = { name: "Hero (Tutorial)", items: list, getFlag: (_, k) => flags[k],
    createEmbeddedDocuments: async (_, ds, opt) => ds.map((d) => { const it = item(d); asked.push([it.name, "made", opt]); list.push(it); return it; }) };
  const docs = pack.map((d, i) => ({ _id: `p${i}`, ...d }));
  globalThis.game = { actors: { get: (id) => (id === "copy" ? actor : undefined) },
    packs: { get: () => ({ getIndex: async () => docs, getDocument: async (id) => ({ toObject: () => copy(docs.find((d) => d._id === id)) }) }) } };
  globalThis.foundry = { utils: { setProperty: set } };
  return { actor, list, asked, named: (n) => list.find((i) => i.name === n) };
}
const PACK = [
  { type: "skill", name: "Ranged ( )", system: { advances: { value: 0 } } },
  { type: "talent", name: "Dual Wielder", system: {} },
  { type: "weapon", name: "Pistol", system: { quantity: { value: 1 }, ammunitionGroup: { value: "BPandEng" }, loading: true, equipped: { value: false }, offhand: { value: false } } },
  { type: "weapon", name: "Dagger", system: { quantity: { value: 1 }, ammunitionGroup: { value: "none" }, equipped: { value: false }, offhand: { value: false } } },
  { type: "ammunition", name: "Bullet and Powder", system: { ammunitionType: { value: "BPandEng" }, quantity: { value: 1 } } },
];
const SWORD = { type: "weapon", name: "Hand Weapon", system: { equipped: { value: true }, offhand: { value: false } } };

test("kitFn: a skill of its own Specialisation, a talent, and weapons in the hands they are for", async () => {
  const w = world({ items: [SWORD, { type: "weapon", name: "Shield", system: { equipped: { value: true }, offhand: { value: true } } }] });
  const r = await kitFn("copy", { skills: { "Ranged (Blackpowder)": 20 }, talents: ["Dual Wielder"],
    weapons: [{ name: "Pistol", hand: "main", quantity: 3 }, { name: "Dagger", hand: "off" }] });
  assert.deepEqual(r, { given: ["Ranged (Blackpowder) 50", "Dual Wielder", "3 Pistol (main hand)", "Dagger (off hand)"] });
  const gun = w.named("Pistol").system, held = w.list.filter((i) => i.system?.equipped?.value).map((i) => i.name);
  assert.deepEqual(held, ["Pistol", "Dagger"], "the sword and the shield are put away first: two hands");
  assert.equal(w.named("Dagger").system.offhand.value, true);
  assert.equal(gun.quantity.value, 3);
  assert.equal(gun.loaded.value, true);
  assert.equal(gun.currentAmmo.value, w.named("Bullet and Powder").id);
  assert.equal(w.named("Bullet and Powder").system.quantity.value, 12);
  for (const [what, , opt] of w.asked.filter((x) => x[1] === "made")) assert.ok(opt.skipSpecialisationChoice && opt.skipExperienceChecks, `${what}: no window asks on the hidden login`);
});

test("kitFn: two of the same weapon, the second under its own name, both loaded", async () => {
  const w = world({ items: [SWORD] });
  const kit = { weapons: [{ name: "Pistol", hand: "main" }, { name: "Pistol", as: "Second Pistol", hand: "off" }] };
  assert.deepEqual(await kitFn("copy", kit), { given: ["Pistol (main hand)", "Second Pistol (off hand)"] });
  const [one, two] = [w.named("Pistol").system, w.named("Second Pistol").system];
  assert.deepEqual([one.loaded.value, two.loaded.value, !!one.offhand.value, two.offhand.value], [true, true, false, true]);
  assert.equal(one.currentAmmo.value, two.currentAmmo.value, "one pouch of shot for both");
  await kitFn("copy", kit);
  assert.equal(w.list.filter((i) => i.type === "weapon").length, 3, "a second go makes no third pistol");
});

test("kitFn: what the sheet has already is used, never taken down", async () => {
  const w = world({ items: [SWORD, { type: "skill", name: "Ranged (Blackpowder)", system: { advances: { value: 30 } } }] });
  assert.deepEqual(await kitFn("copy", { skills: { "Ranged (Blackpowder)": 20 }, weapons: [{ name: "Hand Weapon", hand: "main" }] }),
    { given: ["Ranged (Blackpowder) 60", "Hand Weapon (main hand)"] });
  assert.equal(w.list.length, 2);
});

test("kitFn: only a sandbox copy, and what cannot be given is said", async () => {
  world({ flags: {} });
  assert.match((await kitFn("copy", {})).error, /no sandbox copy/);
  assert.match((await kitFn("other", {})).error, /no sandbox copy/);
  world();
  assert.match((await kitFn("copy", { weapons: [{ name: "Trebuchet" }] })).error, /no Trebuchet in the Core items/);
  assert.match((await kitFn("copy", { talents: ["Flight"] })).error, /no Flight talent/);
});

// ---------- the set dice ----------
class TestWFRP {
  constructor(name, more = {}) { Object.assign(this, { item: { name }, preData: {}, context: {}, actor: {}, result: {} }, more); }
  async rollDices() {
    this.result.roll = Number.isFinite(this.preData.roll) ? this.preData.roll : Math.ceil((1 - CONFIG.Dice.randomUniform()) * 100);
    this.result.after = CONFIG.Dice.randomUniform();
  }
}
class WeaponTest extends TestWFRP { async rollDices() { await super.rollDices(); } }
const rolled = async (t) => { await t.rollDices(); return t.result.roll; };

test("diceFn: the next rolls with that weapon show what was set, in order, and nothing else changes", async () => {
  const luck = () => 0.5;                                                    // a d100 of 50
  globalThis.CONFIG = { Dice: { randomUniform: luck } };
  globalThis.game = { wfrp4e: { rolls: { TestWFRP, WeaponTest } } };
  delete globalThis.MalusSetDice;
  assert.equal(diceFn([{ on: "Pistol", rolls: [88, 100] }, { on: "Stealth", rolls: [3] }]), 2, "each class that rolls, once");
  assert.equal(await rolled(new WeaponTest("Dagger")), 50);
  assert.equal(await rolled(new WeaponTest("Pistol", { context: { defending: true } })), 50, "a defence is left alone");
  assert.equal(await rolled(new WeaponTest("Pistol", { actor: { isOpposing: true } })), 50);
  assert.equal(await rolled(new WeaponTest("Pistol", { preData: { roll: 21 } })), 21, "the system's own reversed second strike stands");
  const shot = new WeaponTest("Pistol");
  assert.equal(await rolled(shot), 88);
  assert.equal(shot.result.after, 0.5, "only the d100 was set");
  assert.equal(await rolled(shot), 100, "a reroll takes the next one");
  assert.equal(await rolled(shot), 50, "then the dice are the game's again");
  assert.equal(await rolled(new TestWFRP("Stealth (Rural)")), 3);
  assert.deepEqual(diceUsedFn().map((d) => [d.on, d.roll]), [["Pistol", 88], ["Pistol", 100], ["Stealth (Rural)", 3]]);
  assert.deepEqual(diceUsedFn(), [], "told once: the window's next run does not tell them again");
  assert.equal(CONFIG.Dice.randomUniform, luck);
  assert.equal(diceFn([]), 2, "set again for the next run: wrapped once, and none left");
  assert.deepEqual(diceUsedFn(), []);
  assert.equal(await rolled(new WeaponTest("Pistol")), 50);
});

test("diceFn: every face of a d100 comes out as set", async () => {
  globalThis.CONFIG = { Dice: { randomUniform: () => 0.5 } };
  globalThis.game = { wfrp4e: { rolls: { WeaponTest } } };
  diceFn([{ on: "Bomb", rolls: Array.from({ length: 100 }, (_, i) => i + 1) }]);
  for (let n = 1; n <= 100; n++) assert.equal(await rolled(new WeaponTest("Bomb")), n);
});
