// Tests for magic's Build 2a (issue #93, a player's caster): malus-narrator/magic-pc.js on a mocked Foundry, through
// magic.js as the module loads it. The player's dialog filled (armour, a grimoire, standing modifiers, Malignant
// Influence, Channel until success in a fight), a standing "none" or a spell still in effect refused; the table GM's
// window on a player's card: applied at once with nothing to choose, owed with the gold buttons (overcast, boon,
// target), the miscast's wait ended by "take it now" or by a reroll; the standing modifier's Do line on a token and on
// here, counted by an NPC's line too; held power kept or lost on the Cool Test, vented, and a drop in Wounds noticed;
// the table state. Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/magic/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const PC = await import(MOD("magic-pc.js"));   // the one magic.js loads (a single instance: initPCMagic starts it afresh)

class Coll extends Array { get(id) { return this.find((x) => x.id === id); } get contents() { return [...this]; } }
let n = 0, SAID, HARM, GIVEN, SETUPS, TABLES, USED, POSTS, HOLDS, WARNS, HOOKS, WANTS, NEXT, TABLE, OWED, HANDLERS;

const flagged = (o) => Object.assign(o, {
  getFlag(s, k) { return this.flags?.[s]?.[k]; },
  async setFlag(s, k, v) { ((this.flags ??= {})[s] ??= {})[k] = JSON.parse(JSON.stringify(v)); },
  async unsetFlag(s, k) { delete this.flags?.[s]?.[k]; },
});
function spell(name, o = {}) {
  return { id: `sp${++n}`, type: "spell", name, uuid: `Item.sp${n}`,
    system: { lore: { value: [o.lore ?? "fire"] }, cn: { value: o.cn ?? 4, SL: o.held ?? 0 }, memorized: { value: o.memorised ?? true },
      range: { value: o.range ?? "Willpower yards" }, target: { value: o.target ?? "1" }, damage: { value: o.damage ?? "" }, magicMissile: { value: !!o.missile } },
    _source: { system: { cn: { value: o.cn ?? 4 } } }, targetEffects: o.effects ?? [], areaEffects: [], effects: { size: (o.effects ?? []).length } };
}
class ActorDoc {}
function makeTest(a, item, ctx, rollClass) {
  const r = { ...(NEXT.shift() ?? { roll: 20, target: 50, SL: "+3", castOutcome: "success", outcome: "success" }) };
  // the system works a cast's target number out as the dialog closes, the modifiers in it (10.1.2, CastTest's constructor);
  // any other test adds its testModifier when it is rolled
  const target = /cast/i.test(rollClass) ? 55 + Number(ctx?.fields?.modifier ?? 0) : undefined;
  return { actor: a, item, spell: item, preData: { rollClass, target, testModifier: Number(ctx?.fields?.modifier ?? 0), slBonus: Number(ctx?.fields?.slBonus ?? 0),
    difficulty: "challenging", malignantInfluence: !!ctx?.fields?.malignantInfluence, channelUntilSuccess: !!ctx?.fields?.channelUntilSuccess, options: {} },
  context: { targets: ctx?.targets, breakdown: { modifier: 0, modifiersBreakdown: "" } }, result: r,
  async roll() { this.rolled = true; } };
}
function actor(o) {
  const a = Object.assign(Object.create(ActorDoc.prototype), { type: "character", flags: {}, ...o });
  a.system = { status: { fortune: { value: o.fortune ?? 0 }, wounds: { value: o.wounds ?? 12 } } };
  a.uuid = `Actor.${a.id}`;
  a.items = new Coll(...(o.items ?? []));
  a.itemTypes = { spell: a.items.filter((i) => i.type === "spell"), prayer: [], talent: [], weapon: [] };
  a.status = { armour: o.armour ?? {} };
  a.effects = new Coll();
  a.isOwner = true;
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.testUserPermission = (u) => !!u && u.id === o.owner;
  a.createEmbeddedDocuments = async (type, list) => { for (const d of list) a.effects.push(flagged({ id: `e${++n}`, parent: a, ...JSON.parse(JSON.stringify(d)) })); };
  a.deleteEmbeddedDocuments = async (type, ids) => { for (const id of ids) { const i = a.effects.findIndex((e) => e.id === id); if (i >= 0) a.effects.splice(i, 1); } };
  a.updateEmbeddedDocuments = async (type, ups) => { for (const u of ups) a.items.get(u._id).system.cn.SL = u["system.cn.SL"]; };
  a.applyEffect = async () => {};
  return a;
}
const token = (o) => { const t = { disposition: -1, ...o, uuid: `Scene.s1.Token.${o.id}` }; t.actorId = t.actor.id; t.actor.token = t; return t; };
function card(test, o = {}) {
  return flagged({ id: o.id ?? `m${++n}`, type: "test", flags: {}, system: { test }, async update() {} });
}
async function world() {
  SAID = []; HARM = []; GIVEN = []; SETUPS = []; TABLES = []; USED = []; POSTS = []; HOLDS = []; WARNS = []; HOOKS = {}; WANTS = []; NEXT = []; TABLE = true; OWED = []; HANDLERS = {};
  for (const k of Object.keys(ActorDoc.prototype)) delete ActorDoc.prototype[k];
  ActorDoc.prototype.setupCast = async function (item, ctx) { SETUPS.push({ who: this.name, item: item.name, ctx }); return makeTest(this, item, ctx, "WomCastTest"); };
  ActorDoc.prototype.setupChannell = async function (item, ctx) { SETUPS.push({ who: this.name, item: item.name, ctx, kind: "channel" }); return makeTest(this, item, ctx, "ChannelTest"); };
  ActorDoc.prototype.setupPrayer = async function (item, ctx) { SETUPS.push({ who: this.name, item: item.name, ctx, kind: "pray" }); return makeTest(this, item, ctx, "PrayerTest"); };
  const users = new Coll({ id: "uG", name: "Gamemaster", isGM: true, active: true }, { id: "uR", name: "Riki", isGM: false, active: true });
  const glow = { name: "Glow", system: { transferData: { avoidTest: { value: "none" } } }, convertToApplied() { return { name: "Glow", duration: { rounds: 3 } }; } };
  const lambert = actor({ id: "aL", name: "Lambert Georgroch", owner: "uR", fortune: 2,
    items: [spell("Dart", { cn: 0, damage: "0", missile: true }), spell("Bolt", { cn: 4, damage: "4", missile: true }), spell("Aura", { cn: 3, target: "You", effects: [glow] }),
      spell("Ward", { cn: 2, effects: [glow] }), spell("Old Words", { cn: 3, memorised: false }), spell("Hot Hand", { cn: 2, range: "Touch", damage: "2" })],
    armour: { body: { layers: [{ value: 2, armourType: "softLeather", source: { type: "armour" } }] } } });
  const magus = actor({ id: "aC", name: "Cult Magus", type: "npc", items: [spell("Dart", { cn: 0, damage: "0", missile: true })] });
  const goblin = actor({ id: "aG", name: "Goblin", type: "npc", wounds: 8 });
  const scene = flagged({ id: "s1", name: "Yard", flags: {} });
  scene.tokens = new Coll(token({ id: "tL", name: "Lambert", actor: lambert, disposition: 1, parent: scene }), token({ id: "tC", name: "Cult Magus", actor: magus, parent: scene }),
    token({ id: "tG", name: "Goblin", actor: goblin, parent: scene }));
  const combat = { id: "c1", started: true, round: 2, turn: 0, scene, combatants: new Coll({ tokenId: "tL", actorId: "aL" }, { tokenId: "tG", actorId: "aG" }) };
  const tables = { findTable: (k) => ({ formula: "1d100", name: k }), rollTable: async (k) => { TABLES.push(k); return { name: `${k} result`, result: `<p>What ${k} does.</p>` }; } };
  const messages = new Coll();
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); }, callAll: (h, ...a) => { for (const f of HOOKS[h] ?? []) f(...a); } };
  globalThis.ui = { notifications: { warn: (t) => WARNS.push(t) } };
  globalThis.game = { user: users.get("uG"), users, actors: new Coll(lambert, magus, goblin), messages, combats: new Coll(combat), time: { worldTime: 1000 },
    scenes: Object.assign(new Coll(scene), { active: scene }), settings: { get: () => "" }, socket: { emit: () => {}, on: () => {} },
    wfrp4e: { tables, config: { magicWind: { fire: "Aqshy", life: "Ghyran" }, difficultyModifiers: { challenging: 0, hard: -20, veryHard: -30 } } } };
  globalThis.foundry = { utils: { deepClone: (o) => JSON.parse(JSON.stringify(o)) } };
  globalThis.Roll = class { constructor() {} async roll() { this.total = 37; this.dice = [{ total: 37 }]; return this; } async toMessage() {} };
  globalThis.ChatMessage = { create: async (d) => { POSTS.push(d.content); } };
  globalThis.CONFIG = { Actor: { documentClass: ActorDoc }, ChatMessage: { dataModels: { magic: { create: async ({ test }) => { USED.push(test.item.name); return { id: "mm" }; } } } } };
  globalThis.fromUuid = async (u) => game.actors.find((a) => a.uuid === u) ?? null;
  globalThis.DMHelperWatch = { hold: (h) => HOLDS.push(h) };
  globalThis.MalusTests = { onResult: (k, fn) => { HANDLERS[k] = fn; }, owed: () => OWED,
    giveTest: async (a, spec) => { GIVEN.push({ who: a.name, ...spec }); return a.type === "character" ? { state: "owed", id: "o1" } : { state: "rolled", result: NEXT.cool ?? { roll: 80, target: 40, sl: -4, ok: false } }; } };
  globalThis.MalusFight = { tableGM: () => TABLE, running: () => true, say: async (mode, text) => { SAID.push(text); },
    harm: async (tok, amount) => { HARM.push({ on: tok.name, amount }); return { amount, loc: "body", before: 8, after: 8 - amount, crits: [], notes: [] }; },
    wantTouch: (a, t, id) => WANTS.push([a, t, id]), roundAndNext: () => ({ round: 2, next: "Goblin" }) };
  const M = await import(`${MOD("magic.js")}?pc=${++n}`);
  M.initMagic();
  return { M, scene, lambert, magus, goblin, users };
}
const last = () => SAID.at(-1);
const flagOn = (m) => m.flags?.["malus-narrator"]?.pcMagic;
// the player's own window
const asPlayer = () => { game.user = game.users.get("uR"); };
function castCard(a, item, r, o = {}) {
  const test = { actor: a, item, preData: { rollClass: o.rollClass ?? "WomCastTest", options: o.fill ? { malusFill: o.fill } : {} },
    context: { speaker: { scene: "s1", token: "tL" }, targets: [], _targets: (o.targets ?? []).map((t) => ({ token: t, scene: "s1" })), previousMessage: o.prev ?? null },
    result: { roll: 22, target: 55, SL: "+3", castOutcome: "success", outcome: "success", ...r }, async renderRollCard() {} };
  const m = card(test, o);
  game.messages.push(m);
  return m;
}

test("the dialog: armour, a grimoire, standing modifiers and Malignant Influence added at the roll; an NPC's line untouched", async () => {
  const w = await world();
  await w.scene.setFlag("world", "malusInfluence", { on: true, why: "a warpstone shard" });
  assert.match(await PC.standing({ kind: "casting", who: "Lambert", tens: -10, why: "Cloying Tongue", for: { n: 6, unit: "rounds" } }, { scene: w.scene, token: w.scene.tokens.get("tL") }),
    /^ok: casting on Lambert: -10 \(Cloying Tongue\), 6 rounds of this fight\./);
  const old = w.lambert.items.find((i) => i.name === "Old Words");
  const t = await w.lambert.setupCast(old, { fields: { modifier: 10, slBonus: 1 } });
  assert.equal(SETUPS[0].ctx.fields.malignantInfluence, true, "the box ticked in the dialog itself");
  assert.equal(t.preData.slBonus, 1 - 2 - 3, "the player's own +1 SL stays; -2 armour and -3 for the grimoire added");
  assert.equal(t.preData.testModifier, 0, "the player's +10 stays; the standing -10 added");
  assert.equal(t.preData.target, 55, "and in the target number itself, which the system had worked out already: 55 + 10 - 10");
  assert.equal(t.preData.malignantInfluence, true);
  const fill = t.preData.options.malusFill;
  assert.deepEqual([fill.sl, fill.tens, fill.influence], [-5, -10, true]);
  assert.ok(fill.notes.some((x) => /-2 SL for armour/.test(x)), fill.notes.join(" | "));
  assert.ok(fill.notes.some((x) => /not memorised, so cast from a grimoire with its Casting Number doubled \(3 to 6/.test(x)));
  assert.ok(fill.notes.some((x) => /-10 \(Cloying Tongue\) \(a standing modifier\)/.test(x)));
  assert.match(t.context.breakdown.modifiersBreakdown, /Malignant Influence here \(a warpstone shard\).*\(added by the rules\)/);
  assert.equal(t.context.breakdown.modifier, -10);
  const npc = await w.magus.setupCast(w.magus.items[0], { fields: { modifier: 0 } });
  assert.equal(npc.preData.options.malusFill, undefined, "an NPC's roll is a line's, filled there");
});

test("a standing none, or the same spell still in effect, opens no dialog and says why; Channel until success off in a fight", async () => {
  const w = await world();
  await PC.standing({ kind: "casting", who: "Lambert", none: true, why: "Speak in Tongues" }, { scene: w.scene, token: w.scene.tokens.get("tL") });
  assert.equal(await w.lambert.setupCast(w.lambert.items[0], {}), null);
  assert.match(WARNS.at(-1), /^Lambert Georgroch cannot cast or channel now: no casting or channelling at all \(Speak in Tongues\)\./);
  assert.match(await PC.standing({ kind: "casting", who: "Lambert", off: true }, { scene: w.scene, token: w.scene.tokens.get("tL") }), /^ok: no standing casting modifier on Lambert now/);
  w.goblin.effects.push({ name: "Glow", origin: "Actor.aL.Item.x", disabled: false });
  const ward = w.lambert.items.find((i) => i.name === "Ward");
  assert.equal(await w.lambert.setupCast(ward, {}), null);
  assert.match(WARNS.at(-1), /^Ward is still in effect on Goblin: it must end or be dispelled before it is cast again/);
  const ch = await w.lambert.setupChannell(w.lambert.items[1], { fields: { channelUntilSuccess: true } });
  assert.equal(ch.preData.channelUntilSuccess, false, "one Channelling Test an Action in a fight");
  assert.ok(ch.preData.options.malusFill.notes.some((x) => /no "Channel until success"/.test(x)));
});

test("the dialog's notes shown, its influence box kept ticked and its until-success box off", async () => {
  const w = await world();
  const fake = (sel) => ({ checked: true, name: sel, disabled: false, addEventListener() {} });
  const mi = fake("malignantInfluence"), until = fake("channelUntilSuccess");
  const added = [];
  const el = { querySelector: (s) => (s.includes("slBonus") ? {} : s.includes("malignantInfluence") ? mi : s === ".malus-fill" ? null : s === "form" ? { prepend: (d) => added.push(d) } : null),
    querySelectorAll: () => [mi, until] };
  globalThis.document = { createElement: () => ({}) };
  await w.scene.setFlag("world", "malusInfluence", { on: true });
  let shown = null;
  ActorDoc.prototype.setupChannell = async function () { shown = PC.showNotes({ actor: { id: "aL" } }, el); return makeTest(this, {}, {}, "ChannelTest"); };
  delete ActorDoc.prototype._malusMagicFill;   // the double above stands in for the system's: wrapped afresh
  PC.initPCMagic({ loresOf: () => ["fire"], windsOf: () => ["Aqshy"], armourOf: () => [], influenceOf: (s) => s.getFlag("world", "malusInfluence"), effectsOf: () => [] });
  await w.lambert.setupChannell(w.lambert.items[1], {});
  assert.equal(shown, true);
  assert.equal(added.length, 1);
  assert.match(added[0].innerHTML, /Added by the rules when you roll/);
  assert.equal(mi.checked, true);
  assert.deepEqual([until.checked, until.disabled], [false, true]);
});

test("a cast with nothing to choose is used and applied at once: one turn, the player's tag", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items[1], { damage: 6, overcast: { total: 0, available: 0, usage: {} } }, { targets: ["tG"], fill: { notes: ["-2 SL for armour (2 Armour Points on the body)"] } });
  await PC.onCard(m);
  assert.deepEqual(USED, ["Bolt"]);
  assert.deepEqual(HARM, [{ on: "Goblin", amount: 6 }]);
  assert.equal(flagOn(m).state, "applied");
  assert.match(last(), /^\[Magic, from the DM Helper: a player's cast\. Rolled by the player/);
  assert.match(last(), /Lambert cast Bolt: 22 against 55, \+3 SL \(-2 SL for armour \(2 Armour Points on the body\)\), Casting Number 4\. It is cast\./);
  assert.match(last(), /Goblin: 6 damage, body: Wounds 8 -> 2\./);
  assert.match(last(), /Round 2\. Next: Goblin's turn\./);
});

test("spare SL: owed until the player's gold button; their targets then; nothing times out", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items[1], { damage: 4, overcast: { total: 2, available: 2, usage: { damage: { count: 0 } } } });
  await PC.onCard(m);
  assert.equal(USED.length, 0, "nothing applied while it waits");
  assert.deepEqual(flagOn(m).waits, ["overcast", "target"]);
  assert.match(w.M.statusLine(w.scene), /Lambert's Bolt is cast, not yet applied \(waits for their overcast and a target\)/);
  asPlayer();
  let o = PC.offers();
  assert.deepEqual(o.map((x) => x.label), ["Bolt: target someone, then apply"]);
  let r = await o[0].run();
  assert.match(WARNS.at(-1), /Bolt: target who it is on first/);
  assert.equal(USED.length, 0);
  game.user.targets = new Set([{ document: w.scene.tokens.get("tG") }]);
  o = PC.offers();
  assert.equal(o[0].label, "Bolt: apply to Goblin");
  m.system.test.result.overcast = { total: 2, available: 1, usage: { damage: { count: 1 } } };   // the player overcast on the card
  r = await o[0].run();
  assert.equal(r.applied, true);
  assert.deepEqual(HARM, [{ on: "Goblin", amount: 4 }]);
  assert.match(last(), /Overcast by the player: damage, 1 SL left unspent\./);
  assert.equal(PC.offers().length, 0);
});

test("a Critical Casting: the boon is the player's pick, Total Power puts the tens die on the card", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items[0], { roll: 33, critical: true, damage: 2, overcast: { total: 1, available: 1, usage: {} } }, { targets: ["tG"] });
  await PC.onCard(m);
  asPlayer();
  assert.deepEqual(PC.offers().map((x) => x.label), ["Dart: Critical Wound", "Dart: Total Power", "Dart: Unstoppable Force"]);
  await PC.offers()[1].run();
  assert.equal(m.system.test.result.overcast.available, 4, "1 spare + the tens die (3)");
  assert.deepEqual(flagOn(m).waits, ["overcast"]);
  await PC.offers()[0].run();
  assert.match(last(), /A Critical Casting: Total Power \(the roll's tens die added to the SL for overcasting\), the player's pick\./);
  assert.match(last(), /Total Power: \+3 SL to overcast with/);
});

test("a failed roll's miscast waits for a reroll; take it now ends the wait, a reroll stands in its place", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items[1], { roll: 88, SL: "-4", castOutcome: "failure", outcome: "failure", minormis: true });
  const going = PC.onCard(m);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(flagOn(m).state, "waiting");
  assert.match(POSTS.at(-1), /A Minor Miscast is coming for Lambert: they may reroll \(Fortune or a Dark Deal\) within 15 seconds/);
  assert.match(HOLDS[0].line, /Lambert's Bolt failed and a Minor Miscast waits on Riki/);
  assert.match(w.M.statusLine(w.scene), /Lambert's Bolt: a Minor Miscast waits on their reroll/);
  asPlayer();
  assert.deepEqual(PC.offers().map((x) => x.label), ["Bolt: take the Minor Miscast now"]);
  await PC.offers()[0].run();
  await going;
  assert.deepEqual(TABLES, ["minormis"]);
  assert.equal(HOLDS.at(-1).done, true);
  assert.match(last(), /The casting failed: nothing happens\. Minor Miscast, rolled in the open: rolled 37/);

  // the next: rerolled in time, so the first roll's miscast is never rolled; the reroll's own result is the cast
  game.user = game.users.get("uG"); TABLES.length = 0;
  const m2 = castCard(w.lambert, w.lambert.items[1], { roll: 91, SL: "-5", castOutcome: "failure", outcome: "failure", minormis: true });
  const going2 = PC.onCard(m2);
  await new Promise((r) => setTimeout(r, 20));
  const m3 = castCard(w.lambert, w.lambert.items[1], { roll: 15, SL: "+4", damage: 5, overcast: { total: 0, available: 0, usage: {} } }, { targets: ["tG"], prev: m2.id });
  await PC.onCard(m3);
  await going2;
  assert.equal(flagOn(m2).state, "rerolled");
  assert.deepEqual(TABLES, [], "the first roll's miscast is never rolled");
  assert.match(last(), /A reroll: it stands in place of the first roll\./);
  assert.equal(flagOn(m3).state, "applied");
});

test("a touch in a fight: the player's Brawling at the target first; the spell lands on a win", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items.find((i) => i.name === "Hot Hand"), { damage: 3, overcast: { total: 0, available: 0, usage: {} } }, { targets: ["tG"] });
  await PC.onCard(m);
  assert.equal(flagOn(m).state, "touch");
  assert.match(last(), /Goblin: the touch waits on Lambert's Opposed Melee \(Brawling\) Test/);
  assert.equal(HARM.length, 0);
  const id = flagOn(m).touches[0].id;
  asPlayer();
  assert.deepEqual(PC.offers().map((x) => x.label), ["Hot Hand: touch Goblin (Brawling)"]);
  await w.M.touched(id, { won: true, text: "Brawling 30 against 45, +1 SL; Goblin's Dodge 70 against 30, -4 SL" });
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(HARM, [{ on: "Goblin", amount: 3 }]);
  assert.match(last(), /Goblin: the touch landed \(Brawling 30 against 45/);
  assert.equal(flagOn(m).state, "applied");
});

test("standing modifiers on here and a token: an NPC's line counts them, and a none refuses it", async () => {
  const w = await world();
  assert.match(await PC.standing({ kind: "casting", here: true, sl: -1, why: "the Winds are thin" }, { scene: w.scene }), /^ok: casting on Yard: -1 SL \(the Winds are thin\), until it is taken off\./);
  assert.match(await PC.standing({ kind: "casting", here: true, sl: 1, lore: "Ghyran", why: "the old grove" }, { scene: w.scene }), /\+1 SL to Ghyran/);
  NEXT.push({ roll: 20, target: 50, SL: "+2", castOutcome: "success", damage: 3, overcast: { total: 0, available: 0, usage: {} } });
  await w.M.line("> Cast: Cult Magus, Dart on Goblin");
  assert.equal(SETUPS.at(-1).ctx.fields.slBonus, -1, "the -1 SL here counts; Ghyran's +1 not for a fire caster");
  assert.match(last(), /-1 SL \(the Winds are thin\), here \(a standing modifier\)/);
  await PC.standing({ kind: "casting", who: "Cult Magus", none: true, why: "gagged" }, { scene: w.scene, token: w.scene.tokens.get("tC") });
  await w.M.line("> Cast: Cult Magus, Dart on Goblin");
  assert.match(last(), /Cult Magus cannot cast or channel now: no casting or channelling at all \(gagged\)/);
  assert.match(w.M.statusLine(w.scene), /Standing casting modifier here: -1 SL \(the Winds are thin\) \(until taken off\)/);
  assert.match(await PC.standing({ kind: "casting", here: true, off: true }, { scene: w.scene }), /^ok: no standing casting modifier on Yard now/);
  assert.match(await PC.standing({ kind: "casting", who: "Lambert", tens: -15 }, { scene: w.scene, token: w.scene.tokens.get("tL") }), /^refused: -15: a Difficulty change goes in tens/);
});

test("a standing modifier's time runs out: the table GM's sweep takes it off", async () => {
  const w = await world();
  await PC.standing({ kind: "casting", who: "Lambert", tens: -10, for: { n: 1, unit: "minutes" } }, { scene: w.scene, token: w.scene.tokens.get("tL") });
  assert.equal(w.lambert.effects.length, 1);
  assert.equal(PC.standingFor(w.lambert, w.scene, "casting").tens, -10);
  game.time.worldTime = 1061;
  assert.equal(PC.standingFor(w.lambert, w.scene, "casting").count, 0, "past its time it no longer counts");
  assert.equal(await PC.RUNS.sweep(), "swept");
  assert.equal(w.lambert.effects.length, 0);
});

test("held power: the table state; a hurt NPC's Cool Test fails, the power goes and a Minor Miscast is rolled; vent; interrupt", async () => {
  const w = await world();
  w.magus.items[0].system.cn.SL = 3;
  assert.match(w.M.statusLine(w.scene), /Cult Magus holds 3 SL of Aqshy/);
  game.actors.push(w.magus);
  PC.initPCMagic({ say: async (mode, t) => SAID.push(t), loresOf: () => [], windsOf: () => [], armourOf: () => [], influenceOf: () => null, strip: (x) => String(x).replace(/<[^>]*>/g, "") });
  w.magus.system.status.wounds.value = 9;
  for (const f of HOOKS.updateActor) f(w.magus, { system: { status: { wounds: { value: 9 } } } });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(GIVEN.at(-1) && [GIVEN.at(-1).skill, GIVEN.at(-1).difficulty, GIVEN.at(-1).asker], ["Cool", "hard", "magic-held"]);
  assert.equal(w.magus.items[0].system.cn.SL, 0);
  assert.deepEqual(TABLES, ["minormis"]);
  assert.match(last(), /^\[Magic, from the DM Helper: held power\.\] Cult Magus lost hold of the power \(Hard Cool Test, 80 against 40, -4 SL\): 3 SL of Aqshy gone\. Minor Miscast, rolled in the open/);

  w.lambert.items[1].system.cn.SL = 2;
  assert.match(await PC.interrupt(w.scene.tokens.get("tL"), "the roof comes down"), /^ok: Lambert holds 2 SL of Aqshy: a Hard Cool Test to keep it \(the roof comes down\) is owed in their player's window/);
  assert.match(await PC.vent(w.scene.tokens.get("tL")), /^ok: Lambert let the power go \(2 SL of Aqshy\): no test, no miscast/);
  assert.equal(w.lambert.items[1].system.cn.SL, 0);
  assert.match(await PC.vent(w.scene.tokens.get("tL")), /^refused: Lambert holds no power/);
});

test("panel.js: a player's cast or channel is ours with a table GM in; a prayer or an NPC's is not", async () => {
  const w = await world();
  const t = (a, rollClass) => ({ actor: a, preData: { rollClass, options: {} } });
  assert.equal(PC.takes(t(w.lambert, "WomCastTest")), true);
  assert.equal(PC.takes(t(w.lambert, "ChannelTest")), true);
  assert.equal(PC.takes(t(w.lambert, "PrayerTest")), false, "2b's");
  assert.equal(PC.takes(t(w.magus, "WomCastTest")), false);
  game.users.get("uG").active = false;
  assert.equal(PC.takes(t(w.lambert, "WomCastTest")), false, "no table window: the roll goes to the DM as ever");
});

test("review fixes: a Lore's modifier counts for that Lore's spells only; a player's prayer gets the praying ones", async () => {
  const w = await world();
  w.lambert.itemTypes.talent = [{ name: "Arcane Magic (Life)" }];
  await PC.standing({ kind: "casting", here: true, sl: 1, lore: "Ghyran", why: "the old grove" }, { scene: w.scene });
  const bolt = w.lambert.items.find((i) => i.name === "Bolt");   // Lore of Fire
  const petty = spell("Sparks", { lore: "petty", cn: 0 });
  w.lambert.items.push(petty);
  assert.equal(PC.fillOf(w.lambert, bolt, "cast").sl, -2, "a Fire spell: the armour only, Ghyran's +1 not added (the caster's own Life Lore does not lend it)");
  assert.equal(PC.fillOf(w.lambert, petty, "cast").sl, -1, "a Petty spell is cast with the caster's Lore: Ghyran's +1 added");

  await PC.standing({ kind: "praying", who: "Lambert", tens: -10, why: "his god is angered" }, { scene: w.scene, token: w.scene.tokens.get("tL") });
  const prayer = { id: "pr1", type: "prayer", name: "Blessing of Might", uuid: "Item.pr1", system: {}, targetEffects: [] };
  const t = await w.lambert.setupPrayer(prayer, { fields: {} });
  assert.equal(t.preData.testModifier, -10);
  assert.equal(t.preData.target, undefined, "no number of its own yet: the system adds the modifier when it is rolled");
  assert.ok(t.preData.options.malusFill.notes.every((x) => !/armour/.test(x)), "no armour on a prayer");
  await PC.standing({ kind: "praying", who: "Lambert", none: true, why: "excommunicated" }, { scene: w.scene, token: w.scene.tokens.get("tL") });
  assert.equal(await w.lambert.setupPrayer(prayer, { fields: {} }), null);
  assert.match(WARNS.at(-1), /Lambert Georgroch cannot pray now: no praying at all \(excommunicated\)/);
});

test("review fixes: a closed touch dialog takes the touch back; a reload mid-way goes on or goes to the DM", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items.find((i) => i.name === "Hot Hand"), { damage: 3, overcast: { total: 0, available: 0, usage: {} } }, { targets: ["tG"] });
  await PC.onCard(m);
  const id = flagOn(m).touches[0].id;
  assert.deepEqual(await PC.onOp({ op: "untouch", id: m.id, touch: id, from: "uR" }), {});
  assert.deepEqual(WANTS.at(-1), ["Lambert", "Goblin", null], "the fight engine's want taken back");

  // the table window reloads: a touch still to be rolled goes to the DM; a miscast's wait goes on for its time left
  const f = flagOn(m);
  const waiting = castCard(w.lambert, w.lambert.items[1], { roll: 88, SL: "-4", castOutcome: "failure", outcome: "failure", minormis: true });
  waiting.flags = { "malus-narrator": { pcMagic: { actorId: "aL", tokenId: "tL", sceneId: "s1", caster: "Lambert", spell: "Bolt", mode: "tutorial", kind: "cast", state: "waiting", labels: ["Minor Miscast"], until: Date.now() + 30 } } };
  PC.initPCMagic({ say: async (mode, t) => SAID.push(t), loresOf: () => [], windsOf: () => [], armourOf: () => [], influenceOf: () => null, roundOf: () => ({}) });
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(flagOn(m).state, "told");
  assert.ok(SAID.some((x) => /Lambert's Hot Hand: the Gamemaster window reloaded part-way, so the touch on Goblin was still to be rolled/.test(x)), SAID.join(" | "));
  assert.equal(f.state, "touch");
  assert.deepEqual(TABLES, ["minormis"], "the wait went on and ended: the miscast rolled once");
  assert.equal(flagOn(waiting).state, "told");
  assert.match(last(), /The casting failed: nothing happens\. Minor Miscast, rolled in the open/);
});

test("review fixes: only a Cool Test's reroll is the held-power reroll; a dropped owed test can be given again", async () => {
  const w = await world();
  w.lambert.items[1].system.cn.SL = 2;
  assert.match(await PC.interrupt(w.scene.tokens.get("tL"), "the roof"), /is owed in their player's window/);
  OWED = [{ id: "o1", asker: "magic-held" }];
  assert.match(await PC.interrupt(w.scene.tokens.get("tL"), "again"), /already given/);
  OWED = [];   // the DM dropped it
  assert.match(await PC.interrupt(w.scene.tokens.get("tL"), "again"), /is owed in their player's window/, "given again once the owed entry is gone");

  // the player rolls it and fails, holding Fortune: the wait; another test's reroll in it is not taken as the Cool reroll
  const going = HANDLERS["magic-held"]({ entry: { data: { actorUuid: w.lambert.uuid } }, result: { roll: 80, target: 40, sl: -4, ok: false } });
  await new Promise((r) => setTimeout(r, 20));
  const other = card({ actor: w.lambert, item: { name: "Dodge" }, preData: { options: {} }, context: { previousMessage: "mX" }, result: { roll: 10, target: 50, SL: "+4", outcome: "success" } });
  await PC.onCard(other);
  const cool = card({ actor: w.lambert, item: { name: "Cool" }, preData: { options: {} }, context: { previousMessage: "mY" }, result: { roll: 12, target: 40, SL: "+2", outcome: "success" } });
  await PC.onCard(cool);
  const got = await going;
  assert.match(got.text, /kept hold of the power \(Hard Cool Test, rerolled: 12 against 40, \+2 SL\)/);
  assert.ok(!got.left, "nothing left for the DM to apply");
  assert.equal(w.lambert.items[1].system.cn.SL, 2);
});

test("PC run 1: an owed cast keeps its button however long the chat grows, until the DM's owed drop", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items[0], { damage: 4, overcast: { total: 2, available: 2, usage: {} } }, { targets: ["tG"] });
  await PC.onCard(m);
  assert.equal(flagOn(m).state, "owed");
  assert.deepEqual(flagOn(m).targets, [{ id: "tG", name: "Goblin" }], "the target the player cast at, from the list the system sets aside");
  for (let i = 0; i < 120; i++) game.messages.push(flagged({ id: `x${i}`, type: "base", flags: {} }));
  asPlayer();
  assert.deepEqual(PC.offers().map((x) => x.label), ["Dart: apply to Goblin"]);
  assert.match(w.M.statusLine(w.scene), /Lambert's Dart is cast, not yet applied/);
  game.user = game.users.get("uG");
  assert.deepEqual(await PC.dropCasts(w.lambert, "Bolt"), [], "another spell's name drops nothing");
  assert.deepEqual(await PC.dropCasts(w.lambert, null), ["Dart"]);
  assert.equal(flagOn(m).state, "dropped");
  asPlayer();
  assert.deepEqual(PC.offers(), []);
  assert.match((await PC.onOp({ op: "apply", id: m.id, from: "uR" })).text, /Dart is not waiting on you now/);
});

// a +1 SL (or an edit) rolls the same card again: its test changes, no new card comes, the targets are lost (10.1.2)
async function changeCard(m, r) {
  Object.assign(m.system.test.result, r);
  m.system.test.context._targets = []; m.system.test.context.fortuneUsedAddSL = true;
  for (const f of HOOKS.updateChatMessage ?? []) f(m, { system: { testData: {} } });
  await new Promise((r2) => setTimeout(r2, 30));
}
test("the system's source: a reroll's card comes without the targets, so the first card's are kept", async () => {
  const w = await world();
  const none = { overcast: { total: 0, available: 0, usage: {} } };
  const fail = { roll: 88, SL: "-4", castOutcome: "failure", outcome: "failure" };
  const m1 = castCard(w.lambert, w.lambert.items[1], fail, { targets: ["tG"] });
  await PC.onCard(m1);
  const m2 = castCard(w.lambert, w.lambert.items[1], fail, { prev: m1.id });   // Fortune: failed again
  await PC.onCard(m2);
  const m3 = castCard(w.lambert, w.lambert.items[1], { ...none, roll: 15, SL: "+4", damage: 5 }, { prev: m2.id });   // a Dark Deal
  await PC.onCard(m3);
  assert.equal(flagOn(m3).state, "applied");
  assert.deepEqual(HARM, [{ on: "Goblin", amount: 5 }]);
  // the first card never seen by this window: its own test is read
  const m4 = castCard(w.lambert, w.lambert.items[0], fail, { targets: ["tC"] });
  await PC.onCard(castCard(w.lambert, w.lambert.items[0], { ...none, roll: 15, SL: "+4", damage: 1 }, { prev: m4.id }));
  assert.deepEqual(HARM.at(-1), { on: "Cult Magus", amount: 1 });
});

test("a passed Test short of its Casting Number: told so at once; the +1 SL that casts it is applied, one more turn", async () => {
  const w = await world();
  const none = { overcast: { total: 0, available: 0, usage: {} } };
  const m = castCard(w.lambert, w.lambert.items[1], { ...none, SL: "+3", castOutcome: "failure", outcome: "success", minormis: true }, { targets: ["tG"] });
  await PC.onCard(m);
  assert.equal(flagOn(m).state, "told", "no wait: the system offers no reroll of a Test that passed");
  assert.match(last(), /The Test passed, but its SL is short of the Casting Number: nothing happens\. They hold Fortune: \+1 SL is theirs to add\./);
  assert.deepEqual(TABLES, ["minormis"]);
  await changeCard(m, { SL: "+4", castOutcome: "success", damage: 6 });
  assert.deepEqual(HARM, [{ on: "Goblin", amount: 6 }]);
  assert.equal(flagOn(m).state, "applied");
  assert.equal(SAID.length, 2);
  assert.match(last(), /22 against 55, \+4 SL, Casting Number 4\. It is cast\..*The roll changed after you had its result: \+3 SL before, \+4 SL now/);
  assert.deepEqual(TABLES, ["minormis"], "its miscast is not rolled a second time");

  // after code has applied it: one line, nothing more applied; an overcast on the card leaves the SL alone, so no line
  await changeCard(m, { SL: "+5" });
  assert.equal(SAID.length, 3);
  assert.match(last(), /Lambert's Bolt: its roll changed after code had applied it \(\+4 SL before, \+5 SL now\): code applies nothing more/);
  assert.equal(HARM.length, 1);
  await changeCard(m, { overcast: { total: 1, available: 0, usage: {} } });
  assert.equal(SAID.length, 3);
});

test("a +1 SL on a cast that waits on its player: the button stays, no turn; on a channel the held SL is told again", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items[1], { SL: "+5", damage: 4, overcast: { total: 1, available: 1, usage: {} } }, { targets: ["tG"] });
  await PC.onCard(m);
  await changeCard(m, { SL: "+6", overcast: { total: 2, available: 2, usage: {} } });
  assert.deepEqual([flagOn(m).state, SAID.length], ["owed", 0]);
  assert.deepEqual(flagOn(m).targets, [{ id: "tG", name: "Goblin" }]);
  asPlayer();
  await PC.offers()[0].run();
  assert.match(last(), /22 against 55, \+6 SL/);

  game.user = game.users.get("uG");
  const bolt = w.lambert.items[1];
  bolt.system.cn.SL = 2;   // the owner's write was heard before the card
  const t0 = Date.now();
  const c = castCard(w.lambert, bolt, { SL: "+2", channelledDisplay: "2" }, { rollClass: "ChannelTest" });
  await PC.onCard(c);
  assert.ok(Date.now() - t0 < 500, "the card says how much is held: no waiting for a change that has already come");
  assert.match(last(), /Power held: 2 of 4 SL\./);
  bolt.system.cn.SL = 3;
  await changeCard(c, { SL: "+3", channelledDisplay: "3" });
  assert.match(last(), /Power held: 3 of 4 SL\./);
});

test("second review: a +1 SL on an owed Critical Casting keeps the miscast already rolled, and the boon picked", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items[0], { roll: 33, SL: "+2", critical: true, minormis: true, damage: 2, overcast: { total: 1, available: 1, usage: {} } }, { targets: ["tG"] });
  await PC.onCard(m);
  assert.deepEqual(TABLES, ["minormis"], "rolled at once: the Test passed");
  await changeCard(m, { SL: "+3", overcast: { total: 2, available: 2, usage: {} } });
  assert.deepEqual([flagOn(m).state, SAID.length], ["owed", 0]);
  assert.deepEqual(PC.owedCasts(w.lambert), ["Dart"]);
  await PC.onOp({ op: "boon", id: m.id, boon: "power", from: "uR" });
  assert.equal(m.system.test.result.overcast.available, 5);
  await changeCard(m, { SL: "+4", overcast: { total: 3, available: 3, usage: {} } });   // the system rolls the card afresh
  assert.equal(flagOn(m).boon, "power", "their pick stands");
  assert.equal(m.system.test.result.overcast.available, 6, "and its tens die is on the card again");
  await PC.onOp({ op: "apply", id: m.id, targets: [], from: "uR" });
  assert.equal(SAID.length, 1);
  assert.match(last(), /33 against 55, \+4 SL.*Total Power.*Minor Miscast, rolled in the open: rolled 37/);
  assert.deepEqual(TABLES, ["minormis"], "one roll of it");

  const m2 = castCard(w.lambert, w.lambert.items[0], { roll: 44, critical: true, minormis: true, overcast: { total: 0, available: 0, usage: {} } }, { targets: ["tG"] });
  await PC.onCard(m2);
  assert.match((await PC.dropCasts(w.lambert, "Dart"))[0], /^Dart \(Minor Miscast, rolled in the open: rolled 37/, "a dropped cast's miscast still happened");
});

test("second review: a cast cut by a reload is never applied again; a touch still to be rolled lands with the +1 SL", async () => {
  const w = await world();
  const none = { overcast: { total: 0, available: 0, usage: {} } };
  const cut = castCard(w.lambert, w.lambert.items[1], { ...none, damage: 4 }, { targets: ["tG"] });
  cut.flags = { "malus-narrator": { pcMagic: { actorId: "aL", tokenId: "tL", sceneId: "s1", caster: "Lambert", spell: "Bolt", mode: "tutorial", kind: "cast", state: "applying", sl: 3, targets: [{ id: "tG", name: "Goblin" }] } } };
  await PC.resumeCards();
  assert.equal(flagOn(cut).state, "told");
  await changeCard(cut, { SL: "+4" });
  assert.equal(HARM.length, 0, "the DM has it to finish by hand: code does not apply it a second time");

  const m = castCard(w.lambert, w.lambert.items.find((i) => i.name === "Hot Hand"), { ...none, damage: 3 }, { targets: ["tG"] });
  await PC.onCard(m);
  const said = SAID.length, id = flagOn(m).touches[0].id;
  await changeCard(m, { SL: "+4", damage: 4 });
  assert.equal(SAID.length, said, "nothing has landed yet, so nothing is told");
  await w.M.touched(id, { won: true, text: "won" });
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(HARM.at(-1), { on: "Goblin", amount: 4 });
  assert.match(last(), /\+4 SL/);
});

test("second review: a +1 SL while code is still telling the first result is not lost", async () => {
  const w = await world();
  const m = castCard(w.lambert, w.lambert.items[1], { SL: "+3", castOutcome: "failure", minormis: true, overcast: { total: 0, available: 0, usage: {} } }, { targets: ["tG"] });
  const going = PC.onCard(m);   // no flag on the card yet
  Object.assign(m.system.test.result, { SL: "+4", castOutcome: "success", damage: 6 });
  for (const f of HOOKS.updateChatMessage ?? []) f(m, { system: { testData: {} } });
  await going;
  assert.deepEqual([flagOn(m).state, HARM.length], ["applied", 1]);
  assert.deepEqual(TABLES, ["minormis"]);
});

test("PC run 2: held power lost on an owed Cool Test: the miscast's text is left to the DM, and the line says so once", async () => {
  const T = await import(MOD("tests-engine.js"));
  const w = await world();
  w.lambert.system.status.fortune.value = 0;
  w.lambert.items[1].system.cn.SL = 6;
  await PC.interrupt(w.scene.tokens.get("tL"), "the roof");
  const { why } = GIVEN.at(-1);
  const got = await HANDLERS["magic-held"]({ entry: { data: { actorUuid: w.lambert.uuid } }, result: { roll: 96, target: 26, sl: -7, ok: false } });
  assert.equal(got.left, true);
  const line = T.resultLine({ entry: { name: "Lambert", test: { name: "Cool" }, why }, result: { roll: 96, target: 26, sl: -7, ok: false }, extra: got.text, handled: true, left: got.left });
  assert.match(line, /Lambert's Cool for holding the power \(the roof\): 96 against 26, -7 SL, failed\. Lambert lost hold of the power .*6 SL of Aqshy gone\. Minor Miscast, rolled in the open/);
  assert.match(line, /Apply what it says with your lines\. Nobody typed this\.\]$/);
  assert.ok(!/Already done by code/.test(line), "the DM must not read the miscast as applied");
});
