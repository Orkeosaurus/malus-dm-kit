// Tests for magic's Foundry half (issue #93 Build 1): malus-narrator/magic.js on a mocked Foundry, a mocked fight engine
// and a mocked test engine: a PC caster refused, a spell not on the sheet refused with the sheet's list, a damaging cast
// with the armour penalty and the line's modifier in the system's fields, a failed cast's miscast rolled in the open, the
// overcast spent by the system's own _overcast, Malignant Influence ticked (never for a Dark Lore), a channel's held
// power, a prayer's Wrath and Sin, an effect's test (an NPC's rolled, a PC's owed and landed by the handler), a touch
// through the fight engine's Opposed Test. Run: node --test tools/test/*.test.mjs
// The real check is the PC step (dm-kit/build-test/magic/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

class Coll extends Array { get(id) { return this.find((x) => x.id === id); } }
let n = 0, SAID, HARM, GIVEN, HANDLERS, SETUPS, APPLIED, TABLES, OVER, USED, TOUCH, NEXT;

const effect = (name, avoid = null) => ({ name, system: { transferData: { avoidTest: avoid ?? { value: "none" } } },
  convertToApplied() { return { name, duration: { rounds: 3 }, system: { transferData: { avoidTest: { ...(avoid ?? { value: "none" }) } } } }; },
  toObject() { return this.convertToApplied(); } });
function spell(name, o = {}) {
  const s = { id: `sp${++n}`, type: o.type ?? "spell", name, system: { lore: { value: o.lore ?? "fire" }, cn: { value: o.cn ?? 4, SL: o.held ?? 0 },
    range: { value: o.range ?? "Willpower yards" }, target: { value: o.target ?? "1" }, damage: { value: o.damage ?? "" }, magicMissile: { value: !!o.missile } },
    targetEffects: o.effects ?? [], areaEffects: [], effects: { size: (o.effects ?? []).length } };
  return s;
}
function actor(o) {
  const a = { type: "npc", flags: {}, system: { status: { sin: { value: o.sin ?? 0 } } }, ...o };
  a.uuid = `Actor.${a.id}`;
  a.items = new Coll(...(o.items ?? []));
  a.itemTypes = { spell: a.items.filter((i) => i.type === "spell"), prayer: a.items.filter((i) => i.type === "prayer"), talent: o.talents ?? [], weapon: [] };
  a.status = { armour: o.armour ?? {} };
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.applyEffect = async ({ effectData }) => { APPLIED.push({ on: a.name, data: effectData[0] }); };
  const setup = (kind) => async (item, ctx) => {
    SETUPS.push({ kind, who: a.name, item: item.name, ctx });
    const r = { ...(NEXT.shift() ?? { roll: 20, target: 50, SL: "+3", castOutcome: "success", outcome: "success" }) };
    const t = { item, spell: item, actor: a, preData: {}, context: { targets: ctx.targets }, result: r,
      async roll() { this.rolled = this.preData.roll ?? true; if (kind === "channel") item.system.cn.SL += Number(r.SL); },
      async _overcast(col) { OVER.push(col); const oc = this.result.overcast; const u = oc.usage[col]; oc.available -= 1; u.count++; } };
    if (r.overcast) t.result.overcast = JSON.parse(JSON.stringify(r.overcast));
    return t;
  };
  a.setupCast = setup("cast"); a.setupChannell = setup("channel"); a.setupPrayer = setup("pray");
  return a;
}
function token(o) {
  const t = { disposition: -1, ...o, uuid: `Scene.s1.Token.${o.id}` };
  t.actor.token = t;
  return t;
}
async function world() {
  SAID = []; HARM = []; GIVEN = []; HANDLERS = {}; SETUPS = []; APPLIED = []; TABLES = []; OVER = []; USED = []; TOUCH = []; NEXT = [];
  const users = new Coll({ id: "uG", name: "Gamemaster", isGM: true, active: true });
  const sleep = effect("Sleepy", { value: "custom", prevention: true, skill: "Cool", difficulty: "hard" });
  const plain = effect("Glow");
  const magus = actor({ id: "aC", name: "Cult Magus", items: [spell("Dart", { cn: 0, damage: "0", missile: true }), spell("Blast", { cn: 4, damage: "4", missile: true }),
    spell("Drowse", { effects: [sleep] }), spell("Shroud", { cn: 2 }), spell("Burning Touch", { range: "Touch", effects: [plain] })],
    armour: { body: { layers: [{ value: 2, armourType: "mail", source: { type: "armour" } }, { value: 1, armourType: "softLeather", source: { type: "armour" } }] },
      head: { layers: [{ value: 1, armourType: "softLeather", source: { type: "armour" } }] }, shield: { layers: [{ value: 9 }] } } });
  const necro = actor({ id: "aN", name: "Necromancer", items: [spell("Dart", { lore: "necromancy", cn: 0, damage: "0", missile: true })] });
  const priest = actor({ id: "aP", name: "Priest", items: [spell("Blessing of Healing", { type: "prayer", effects: [plain] })], sin: 1 });
  const miri = actor({ id: "aM", name: "Miri Starling", type: "character", items: [spell("Dart")] });
  const bandit = actor({ id: "aB", name: "Bandit" });
  const scene = { id: "s1", name: "Yard", flags: {} };
  scene.getFlag = (s, k) => scene.flags?.[s]?.[k];
  scene.setFlag = async (s, k, v) => { (scene.flags[s] ??= {})[k] = v; };
  scene.unsetFlag = async (s, k) => { delete scene.flags?.[s]?.[k]; };
  scene.tokens = new Coll(token({ id: "tC", name: "Cult Magus", actor: magus, parent: scene }), token({ id: "tN", name: "Necromancer", actor: necro, parent: scene }),
    token({ id: "tP", name: "Priest", actor: priest, parent: scene }), token({ id: "tM", name: "Miri", actor: miri, disposition: 1, parent: scene }),
    token({ id: "tB", name: "Bandit", actor: bandit, parent: scene }));
  const combat = { started: true, combatants: new Coll({ tokenId: "tC" }, { tokenId: "tM" }) };
  const tables = { findTable: (k) => ({ formula: "1d100", name: k }), rollTable: async (k, o) => { TABLES.push(k); return { name: `${k} result`, result: `<p>What ${k} does.</p>` }; } };
  globalThis.game = { user: users.get("uG"), users, combats: new Coll(combat), scenes: Object.assign(new Coll(scene), { active: scene }),
    settings: { get: (m, k) => (k === "useWoMOvercast" ? true : "") }, socket: { emit: () => {}, on: () => {} },
    wfrp4e: { tables, config: { magicWind: { fire: "Aqshy", necromancy: "Dhar" },
      overCastTable: () => ({ range: [{ cost: 1 }], target: [{ cost: 1 }, { cost: 4 }], AoE: [{ cost: 3 }], duration: [{ cost: 2 }], damage: [{ cost: 1 }, { cost: 1 }], other: [{ cost: 2 }] }) } } };
  globalThis.foundry = { utils: { deepClone: (o) => JSON.parse(JSON.stringify(o)) } };
  globalThis.Roll = class { constructor() {} async roll() { this.total = 37; this.dice = [{ total: 37 }]; return this; } async toMessage() {} };
  globalThis.CONFIG = { ChatMessage: { dataModels: { magic: { create: async ({ test }) => { USED.push(test.item.name); return { id: "m1" }; } } } } };
  globalThis.fromUuid = async (u) => scene.tokens.find((t) => t.uuid === u) ?? null;
  globalThis.MalusTests = { onResult: (name, f) => { HANDLERS[name] = f; },
    giveTest: async (a, spec) => { GIVEN.push({ who: a.name, ...spec }); return a.type === "character" ? { state: "owed", id: "o1" } : { state: "rolled", result: { roll: 70, target: 40, sl: -3, ok: false } }; } };
  globalThis.MalusFight = { tableGM: () => true, running: () => NEXT.engine !== false, say: async (mode, text) => { SAID.push(text); },
    harm: async (tok, amount, o) => { HARM.push({ on: tok.name, amount, loc: o.loc, extraCrit: o.extraCrit }); return { amount, loc: "body", before: 12, after: 12 - amount, crits: [], notes: [] }; },
    touch: async (ct, tok, id) => { TOUCH.push(tok.name); setTimeout(() => globalThis.MalusMagic.touched(id, { won: NEXT.touch ?? true, text: "Brawling 2 SL against 1" }), 5); return {}; } };
  const M = await import(`${MOD("magic.js")}?w=${++n}`);
  M.initMagic();
  return { M, scene, magus, miri, bandit, priest };
}
const last = () => SAID.at(-1);

test("a PC is refused, a spell not on the sheet is refused with the sheet's list, a bad line says its form", async () => {
  const w = await world();
  await w.M.line("> Cast: Miri, Dart on Bandit");
  assert.match(last(), /Miri is a PC: their player casts or prays from the sheet/);
  await w.M.line("> Cast: Cult Magus, Fireball on Miri");
  assert.match(last(), /Cult Magus has no spell "Fireball" on the sheet \(has: Dart, Blast, Drowse, Shroud, Burning Touch\)/);
  await w.M.line("> Cast: Cult Magus, Dart on Nobody");
  assert.match(last(), /no single token "Nobody" on Yard/);
  await w.M.line("> Cast: Cult Magus");
  assert.match(last(), /write it as/);
  assert.equal(SETUPS.length, 0, "nothing rolled for a refused line");
});

test("a damaging cast: the line's modifier and the armour penalty go into the system's own test, damage lands by the fight engine", async () => {
  const w = await world();
  NEXT.push({ roll: 23, target: 55, SL: "+3", castOutcome: "success", damage: 5, hitloc: { result: "body" },
    overcast: { total: 2, available: 2, usage: { damage: { count: 0 }, range: { count: 0 } } } });
  await w.M.line("> Cast: Cult Magus, Dart on Miri, -10 the smoke");
  const s = SETUPS[0];
  assert.equal(s.kind, "cast"); assert.equal(s.ctx.skipDialog, true);
  assert.equal(s.ctx.fields.modifier, -10); assert.equal(s.ctx.fields.slBonus, -3); assert.equal(s.ctx.fields.rollMode, "publicroll");
  assert.equal(s.ctx.fields.malignantInfluence, undefined);
  assert.deepEqual(USED, ["Dart"]);
  assert.deepEqual(HARM, [{ on: "Miri", amount: 5, loc: "body", extraCrit: false }]);
  assert.match(last(), /^\[Magic, from the DM Helper\./);
  assert.match(last(), /-3 SL for armour \(3 Armour Points on the body\)/);
  assert.match(last(), /2 SL spare, none spent \(the line named no overcast\)\./);
  assert.match(last(), /Miri: 5 damage, body: Wounds 12 -> 7\./);
  assert.deepEqual(OVER, []);
});

test("overcast: the line's columns spent by the system's _overcast; a Critical Casting's boon", async () => {
  const w = await world();
  NEXT.push({ roll: 11, target: 55, SL: "+4", castOutcome: "success", critical: true, minormis: true, damage: 6, hitloc: { result: "head" },
    overcast: { total: 3, available: 3, usage: { damage: { count: 0 }, target: { count: 0 } } } });
  await w.M.line("> Cast: Cult Magus, Blast on Miri and Bandit, overcast damage, targets");
  assert.deepEqual(OVER, ["damage", "target"]);
  assert.deepEqual(TABLES, ["minormis"], "a successful double still brings its Minor Miscast");
  assert.match(last(), /Minor Miscast, rolled in the open: rolled 37: minormis result\. What minormis does\./);
  assert.match(last(), /A Critical Casting: Critical Cast/);
  assert.deepEqual(HARM.map((h) => [h.on, h.extraCrit]), [["Miri", true], ["Bandit", true]]);
  assert.match(last(), /Overcast: damage \(1 SL\) and targets \(1 SL\) bought from 3 spare SL, 1 left\./);
});

test("a failed cast lands nothing; Malignant Influence ticks the box, never a Dark Lore's", async () => {
  const w = await world();
  assert.match(await w.M.influence(true, "a warpstone shard", { scene: w.scene }), /^ok: Malignant Influence is on Yard \(a warpstone shard\)/);
  assert.equal(w.M.statusLine(w.scene), "Malignant Influence here (a warpstone shard): a failed cast or channel is a Minor Miscast");
  NEXT.push({ roll: 80, target: 50, SL: "-3", castOutcome: "failure", minormis: true });
  await w.M.line("> Cast: Cult Magus, Dart on Miri");
  assert.equal(SETUPS[0].ctx.fields.malignantInfluence, true);
  assert.match(last(), /The casting failed: nothing happens\. Minor Miscast, rolled in the open/);
  assert.deepEqual(HARM, []); assert.deepEqual(USED, []);
  NEXT.push({ roll: 80, target: 50, SL: "-3", castOutcome: "failure" });
  await w.M.line("> Cast: Necromancer, Dart on Miri");
  assert.equal(SETUPS[1].ctx.fields.malignantInfluence, undefined, "a Dark Lore caster is its own influence");
  await w.M.influence(false, "", { scene: w.scene });
  assert.equal(w.M.statusLine(w.scene), "");
});

test("a channel says the power held; a prayer's Wrath with its modifier, and Sin as the sheet has it", async () => {
  const w = await world();
  NEXT.push({ roll: 20, target: 50, SL: "+3", outcome: "success" });
  await w.M.line("> Channel: Cult Magus, Blast");
  assert.equal(SETUPS[0].kind, "channel");
  assert.match(last(), /Cult Magus channelled for Blast: 20 against 50, \+3 SL \(-3 SL for armour/);
  assert.match(last(), /Power held: 3 of 4 SL\./);
  NEXT.push({ roll: 88, target: 45, SL: "-4", outcome: "failure", wrath: true, wrathModifier: 10 });
  await w.M.line("> Pray: Priest, Blessing of Healing on Bandit");
  assert.equal(SETUPS[1].kind, "pray"); assert.equal(SETUPS[1].ctx.fields.slBonus, 0, "no armour penalty on a prayer");
  assert.deepEqual(TABLES, ["wrath"]);
  assert.match(last(), /The prayer is refused: nothing happens\. Wrath of the Gods, rolled in the open: rolled 37 \+10/);
  assert.match(last(), /Sin is 0 now\./, "the system takes 1 Sin after its Wrath");
});

test("an effect's own test: an NPC's rolled now, a PC's owed and put on by the handler when it fails", async () => {
  const w = await world();
  NEXT.push({ roll: 10, target: 50, SL: "+4", castOutcome: "success" });
  await w.M.line("> Cast: Cult Magus, Drowse on Bandit and Miri");
  assert.deepEqual(GIVEN.map((g) => [g.who, g.skill, g.difficulty, g.asker]), [["Bandit", "Cool", "hard", "spell-resist"], ["Miri Starling", "Cool", "hard", "spell-resist"]]);
  assert.match(last(), /Bandit: did not resist Sleepy \(70 against 40, -3 SL\): it is on them \(3 Rounds\)\./);
  assert.match(last(), /Miri: Sleepy waits on their Hard Cool Test, owed in their player's window/);
  assert.deepEqual(APPLIED.map((x) => x.on), ["Bandit"]);
  assert.equal(APPLIED[0].data.system.transferData.avoidTest.value, "none", "its test was ours: the system does not ask again");
  const said = await HANDLERS["spell-resist"]({ entry: { name: "Miri Starling", data: GIVEN[1].data }, result: { roll: 90, target: 45, sl: -4, ok: false } });
  assert.equal(said, "Miri did not resist Sleepy (90 against 45, -4 SL): it is on them.");
  assert.deepEqual(APPLIED.map((x) => x.on), ["Bandit", "Miri Starling"]);
  const ok = await HANDLERS["spell-resist"]({ entry: { name: "Miri Starling", data: GIVEN[1].data }, result: { roll: 12, target: 45, sl: 3, ok: true } });
  assert.equal(ok, "Miri Starling resisted Sleepy (12 against 45, +3 SL).");
});

test("an effect whose own script waits on a dialog does not hold the answer", async () => {
  const w = await world();
  globalThis.MalusMagic.applyMs = 20;
  w.bandit.applyEffect = () => new Promise(() => {});   // Twitch's script asks for a Dexterity Test in a dialog nobody answers
  NEXT.push({ roll: 10, target: 50, SL: "+4", castOutcome: "success" });
  await w.M.line("> Cast: Cult Magus, Burning Touch on Bandit");
  assert.match(last(), /Bandit: Glow's script waits on a dialog in the Gamemaster window \(a test it asks for\): answer it there\./);
  delete globalThis.MalusMagic.applyMs;
});

test("an unscripted spell says so; a touch on a foe in a fight goes through the fight engine first", async () => {
  const w = await world();
  NEXT.push({ roll: 10, target: 50, SL: "+4", castOutcome: "success" });
  await w.M.line("> Cast: Cult Magus, Shroud on Bandit");
  assert.match(last(), /No scripted effect: apply it by the spell's text\./);
  NEXT.push({ roll: 10, target: 50, SL: "+4", castOutcome: "success" });
  await w.M.line("> Cast: Cult Magus, Burning Touch on Miri");
  assert.deepEqual(TOUCH, ["Miri"]);
  assert.match(last(), /Miri: the touch landed \(Brawling 2 SL against 1\); Glow is on them \(3 Rounds\)\./);
  NEXT.push({ roll: 10, target: 50, SL: "+4", castOutcome: "success" });
  await w.M.line("> Cast: Cult Magus, Burning Touch on Bandit");
  assert.deepEqual(TOUCH, ["Miri"], "a target on the caster's own side takes no Opposed Test");
  NEXT.engine = false;   // fights by code off: the touch is the DM's to roll, nothing promised
  NEXT.push({ roll: 10, target: 50, SL: "+4", castOutcome: "success" });
  await w.M.line("> Cast: Cult Magus, Burning Touch on Miri");
  assert.deepEqual(TOUCH, ["Miri"]);
  assert.match(last(), /Miri: the touch missed \(not rolled: fights by code are off; roll it with "> Attack: Cult Magus, Unarmed on Miri"/);
  delete NEXT.engine;
});

test("targets after a comma may be joined by 'and'; a name there that is no token is refused", async () => {
  const w = await world();
  NEXT.push({ roll: 23, target: 55, SL: "+3", castOutcome: "success", damage: 5, hitloc: { result: "body" } });
  await w.M.line("> Cast: Cult Magus, Dart on Miri, Bandit and Priest, the smoke");
  assert.deepEqual(HARM.map((h) => h.on), ["Miri", "Bandit", "Priest"]);
  assert.match(last(), /\(the smoke\)/);
  await w.M.line("> Cast: Cult Magus, Dart on Miri, Bandit and Nobody");
  assert.match(last(), /no single token "Nobody" on Yard/);
});

test("an NPC's Breath spell (#178): its sort on the line or asked before a die falls, then an attack of its own", async () => {
  const w = await world(), made = [], breath = spell("Breath", { cn: 6, damage: "3", missile: true });
  w.magus.items.push(breath); w.magus.itemTypes.spell.push(breath);
  Object.assign(globalThis.MalusFight, { breathPlan: (at, tt) => ({ why: tt.name === "Miri" ? null : `${tt.name} is 90 yards away.` }), breathe: async (at, tt, b) => { made.push([at.name, tt.name, b.type, b.damage]); return { test: {} }; } });
  await w.M.line("> Cast: Cult Magus, Breath on Miri");
  assert.match(last(), /did nothing: Cult Magus's Breath has no type on it: you say which suits their magic\. Write the line again with one: "> Cast: Cult Magus, Breath on Miri, fire"/);
  await w.M.line("> Cast: Cult Magus, Breath");
  assert.match(last(), /it is a Breath attack at one target/);
  await w.M.line("> Cast: Cult Magus, Breath on Bandit, fire");
  assert.match(last(), /Bandit is 90 yards away/);
  assert.equal(SETUPS.length, 0, "nothing was cast");
  NEXT.push({ roll: 23, target: 55, SL: "+7", castOutcome: "success", damage: 6 });
  await w.M.line("> Cast: Cult Magus, Breath on Miri, fire");
  assert.match(last(), /It is a Breath attack at Miri \(fire, Damage 6\), rolled now/);
  assert.deepEqual(made, [["Cult Magus", "Miri", "fire", 6]]);
  assert.equal(HARM.length, 0, "the spell itself does no harm of its own");
});
