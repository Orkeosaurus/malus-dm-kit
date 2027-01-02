// A small Foundry for the fight engine: an attack from its "> Attack:" line to the DM's result line, through the engine's
// own hooks (fight.js). The system's half is a stand-in written from WFRP4e 10.1.2 as read on the PC (2026-12-23): a
// vehicle has no Characteristic but Toughness, so a Dodge throws; whoever is flagged rolls the defence, and the result is
// then about them; applyDamage with an opposed test in melee goes by the Sea of Claws' Size table; a Critical link comes at
// 0 Wounds. The PC step proves the real one. Used by vehicle-blow.test.mjs (#129), turn-sheet.test.mjs (#133) and
// fight-area.test.mjs (#178: traits, a weapon's range bands and Spread, a roll at several).
import assert from "node:assert/strict";

globalThis.setInterval = () => ({ unref() {} });   // the engine's poll of the DM's replies is not wanted here
export const F = await import("../../dm-kit/voice/foundry-module/malus-narrator/fight.js");

const FASTER = { tiny: 0, ltl: 1, sml: 2, avg: 3, lrg: 4, enor: 5, mnst: 6 };
export let W = null;       // the world of the running test (importers see it change)
let seq = 0;

class Coll extends Map {
  get contents() { return [...this.values()]; }
  [Symbol.iterator]() { return this.values(); }
  find(fn) { return this.contents.find(fn); }
  some(fn) { return this.contents.some(fn); }
}
const RANGED = new Set(["bow", "crossbow", "blackpowder", "sling", "engineering"]);
const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);

// ---- the system's tests
class SysTest {
  constructor(actor, item, target, context = {}) {
    this.actor = actor; this.item = item; this.preData = { options: { ...context }, testModifier: 0 };   // (the system keeps the setup's context on the test)
    this.base = target; this.context = context; this.result = {};
  }
  get outcomeFailed() { return this.result.outcome === "failure"; }
  get failed() { return this.outcomeFailed; }
  async rollDices() {   // limits.js holds the modifiers before it
    const o = this.preData.options;
    this.result = { roll: (o.dualWieldOffhand && o.offhandReverse) || (this.preData.roll ?? W.dice.shift()) };
  }
  async roll() {
    await this.rollDices();
    const roll = this.result.roll;
    const target = this.preData.target ?? this.base + (this.preData.testModifier ?? 0);
    const ok = roll <= 5 || (roll <= target && roll < 96);
    let sl = Math.floor(target / 10) - Math.floor(roll / 10);
    if (ok && sl < 0) sl = 0;
    const double = roll % 11 === 0;
    this.result = { roll, target, SL: ok ? signed(Math.max(0, sl)) : sl, outcome: ok ? "success" : "failure", additionalDamage: 0, hitloc: this.item?.type === "skill" ? undefined : { result: "body" },
      ...(double && ok && this.item?.type !== "skill" ? { critical: "Critical", critModifier: 0 } : {}), ...(double && !ok && this.item?.type !== "skill" ? { fumble: "Fumble" } : {}) };
    // Dual Wielder's mark (computeDualWielder), then the weapon's own scripts (a Rune of Fury's), then the hook
    if (this.item?.type === "weapon") {
      this.result.canDualWield = !this.item.system.offhand?.value && !!this.actor.has("Dual Wielder", "talent") && this.actor.itemTypes.weapon.some((w) => w.system.offhand?.value);
      if (this.item.effects?.some((e) => e.name === "Rune of Fury")) this.result.canDualWield = true;
      for (const fn of W.hooks["wfrp4e:rollWeaponTest"] ?? []) fn(this);
    }
    W.card(this);
    await this.handleOpposed();
    return this;
  }
  async handleOpposed() { return W.rolled(this); }
  // the system's Fortune (useFortune): "reroll" is a new roll on a new card, "addSL" the same dice and one SL more
  async useFortune(how) {
    this.context = { ...this.context, previousMessage: this.context.messageId, ...(how === "reroll" ? { fortuneUsedReroll: true } : { fortuneUsedAddSL: true }) };
    const sl = parseInt(this.result.SL ?? 0);
    if (how === "reroll") return this.roll();
    this.result = { ...this.result, SL: sl + 1 };
    W.card(this);
    await this.handleOpposed();
    return this;
  }
  async createOpposedMessage(target) {      // the card the one it is at answers, as the system opens it (a TokenDocument)
    const hid = `h${++seq}`;
    const m = { id: hid, type: "handler", attack: this, target, system: { opposedData: { messageId: hid }, get opposedHandler() { return new Handler(m); } } };
    await target.actor.update({ "flags.oppose": { opposeMessageId: hid } });
    return W.post(m);
  }
}
class StandIn {     // game.wfrp4e.rolls.CharacteristicTest, for an undefended blow
  constructor(data, actor) { this.actor = actor; this.preData = { ...data, options: {} }; this.context = { unopposed: data.unopposed }; this.result = {}; this.item = { type: "characteristic", name: "Toughness" }; }
  initializeResult() {}
  async roll() { this.result = { roll: 0, target: this.preData.target || this.actor.system.characteristics.t.value, SL: this.preData.SL === 0 ? "+0" : this.preData.SL, outcome: "success" }; }
}
class SysOpposed {
  constructor(attackerTest, defenderTest, opposeResult = {}) { this.attackerTest = attackerTest; this.defenderTest = defenderTest; this.data = { opposeResult }; }
  get result() { return this.data.opposeResult; }
  async evaluate() {
    W.evaluated++;
    const A = this.attackerTest, D = this.defenderTest;
    if (D.context.unopposed) await D.roll();
    const a = parseInt(A.result.SL ?? 0), d = parseInt(D.result.SL ?? 0);
    const won = a > d || (a === d && (A.result.target > D.result.target || (D.context.unopposed && A.result.outcome === "success")));
    const r = { winner: won ? "attacker" : "defender", differenceSL: Math.abs(a - d), breakdown: { opposedSL: a - d } };
    if (won) {
      // Size counts only against somebody who is no vehicle: a pilot who rolled the defence would be taken for the one hit
      const times = D.actor.type !== "vehicle" ? Math.max(1, FASTER[A.actor.size] - FASTER[D.actor.size]) : 1;
      r.damage = { value: (A.item.Damage + (a - d)) * times };
      r.hitloc = { value: "lArm" };
    }
    this.data = { opposeResult: r };
  }
}
class Handler {
  constructor(m) { this.m = m; }
  get data() { return this.m.system.opposedData; }
  get target() { return this.m.target; }
  get attackerTest() { return this.m.attack; }
  get defenderTest() {
    if (this.data.unopposed) return new StandIn({ item: "ws", SL: 0, target: 0, roll: 0, unopposed: true }, this.target.actor);
    return W.game.messages.get(this.data.defenderMessageId)?.system.test;
  }
  async computeOpposeResult() {
    const ot = new SysOpposed(this.attackerTest, this.defenderTest);
    await ot.evaluate();
    const id = `res${++seq}`;
    this.data.resultMessageId = id;
    W.post({ id, type: "opposed", system: { opposedTest: ot, handlerId: this.m.id, updateResultMessage: async (html) => { W.cards.push(html); } } });
  }
  async resolveUnopposed() {
    this.data.unopposed = true;
    await this.computeOpposeResult();
    await this.defenderTest.actor.clearOpposed();
  }
}

// ---- actors, tokens, the map
export function actor(name, { type = "npc", size = "avg", wounds = 12, t = 30, ws = 45, length = 25, skills = {}, damage = 7, weapon = "Sword", group = "basic", fortune = 0, owner = null, compendiumSource = null, talents = [], move = 4, runes = [], offhand = null, advantage = 0,
  s = 30, i = 30, bs = 45, traits = [], spread = 0, bands = null, ammo = null } = {}) {
  const a = {
    id: `a-${name}`, uuid: `Actor.${name}`, name, type, size, flags: {}, effects: [], conds: new Set(), itemTypes: { skill: [], weapon: [], trait: [], talent: [] },
    _stats: { compendiumSource }, isOwner: true, hasPlayerOwner: !!owner,
    system: { characteristics: type === "vehicle" ? { t: { value: t, bonus: Math.floor(t / 10) } }
      : { t: { value: t, bonus: Math.floor(t / 10) }, ws: { value: ws }, ag: { value: 30 }, s: { value: s, bonus: Math.floor(s / 10) }, i: { value: i, bonus: Math.floor(i / 10) }, bs: { value: bs } },
    status: { wounds: { value: wounds, max: wounds }, ...(type === "vehicle" ? {} : { advantage: { value: advantage }, fortune: { value: fortune } }) }, details: { size: { value: size }, length: { value: length }, move: { value: move } } },
    get sizeNum() { return type === "vehicle" ? FASTER[length <= 10 ? "tiny" : length <= 20 ? "sml" : length <= 35 ? "avg" : "lrg"] : FASTER[size]; },
    get isOpposing() { return !!this.flags.oppose; },
    getFlag: () => undefined, testUserPermission: (u) => u.id === owner, has: (n, kind) => (kind === "talent" && talents.includes(n) ? { name: n } : null),
    async setFlag(m, k, v) { (this.flags[m] ??= {})[k] = structuredClone(v); }, async unsetFlag(m, k) { delete this.flags[m]?.[k]; },
    hasSystemEffect(k) { return this.conds.has(k); }, async addSystemEffect(k) { this.conds.add(k); }, async removeSystemEffect(k) { this.conds.delete(k); }, speakerData: (td) => ({ token: td.id, scene: "s1", alias: td.name }), convertHitLoc: (l) => l,
    hasCondition(k) { return this.conds.has(k); },
    async addCondition(k, n = 1) { this.conds.add(k); (this.put ??= []).push([k, n]); },
    async update(p) {
      if (p["flags.oppose"]) this.flags.oppose = p["flags.oppose"];
      if ("system.status.fortune.value" in p) this.system.status.fortune.value = p["system.status.fortune.value"];
      if ("system.status.wounds.value" in p) this.system.status.wounds.value = p["system.status.wounds.value"];
    },
    async clearOpposed() { delete this.flags.oppose; },
    async modifyAdvantage(n) { if (type === "vehicle") throw new Error("a vehicle has no Advantage"); this.system.status.advantage.value += n; },   // throws on a vehicle, as the system's does
    async setAdvantage(n) { if (type !== "vehicle") this.system.status.advantage.value = n; },
    async setupSkill(s, ctx) {
      if (type === "vehicle") throw new Error("Cannot read properties of undefined (reading 'value')");   // the crash of #129
      return new SysTest(this, s, s.system?.total?.value ?? this.system.characteristics.ws.value, { ...ctx, speaker: { token: W.of(this).id, scene: "s1", alias: W.of(this).name }, targets: [] });
    },
    async setupTrait(i, ctx, options) { return this.setupWeapon(i, ctx, options); },
    async setupWeapon(i, ctx, options) {
      const t = new SysTest(this, i, this.system.characteristics[i.system.isRanged ? "bs" : i.char ?? "ws"].value, { ...ctx, speaker: { token: W.of(this).id, scene: "s1", alias: W.of(this).name },
        targets: (ctx.targets ?? []).map((x) => ({ token: x.id, scene: "s1" })), breakdown: { modifier: 0, modifiersBreakdown: "" } });
      t.preData.testModifier = Number(ctx.fields?.modifier) || 0;
      t.preData.options.malusMinus = ctx.malusMinus;   // the system keeps the whole context as the roll's options
      if (i.band) t.preData.options.rangeBand = i.band;   // the band the system's dialog found for the shot ("pb": Point Blank)
      const own = t.preData.testModifier;
      if (own) t.context.breakdown = { modifier: own, modifiersBreakdown: `<p>&#8226; WH.Dialog.Initial (${signed(own)} Modifier)</p>` };
      for (const [label, n] of i.lines ?? []) {   // what the system's dialog found, on the card's list as it writes it
        t.preData.testModifier += n;
        t.context.breakdown.modifier += n;
        t.context.breakdown.modifiersBreakdown += `<p>&#8226; ${label} (${n >= 0 ? "+" : ""}${n} Modifier)</p>`;
      }
      if (i.engaged) t.preData.options.engagedModifier = i.engaged;
      for (const k of ["dualWieldOffhand", "offhandReverse", "malusFurious"]) if (k in ctx) t.preData.options[k] = ctx[k];   // the system keeps the context's own keys
      W.setups.push({ by: name, item: i.name, advantage: this.system.status.advantage?.value, title: ctx.appendTitle ?? "" });
      if (W.closed) return ctx.skipDialog || options?.resolveClose ? undefined : new Promise(() => {});   // the player closed the dialog: the library then answers only one who asked for it (resolveClose), else never
      const victim = ctx.targets?.[0]?.actor;
      if (victim && FASTER[size] < victim.sizeNum) { t.preData.options.sizeModifier = 10; t.preData.testModifier += 10; }
      return t;
    },
    async applyDamage(dmg, { opposedTest = null, sourceTest = null, sourceItem = null, damageType = null, weaponProperties = {}, loc = "body" } = {}) {
      W.applied.push({ on: name, dmg, opposed: !!opposedTest, source: !!sourceTest, sourceItem, damageType, loc, weaponProperties });
      let tb = this.system.characteristics.t.bonus;
      if (type === "vehicle" && opposedTest?.attackerTest.item?.system.isMelee) {
        const d = FASTER[opposedTest.attackerTest.actor.size] - this.sizeNum;
        if (d <= 0) return "This attacker is too small to damage it.";
        tb *= { 1: 4, 2: 3, 3: 2, 4: 1 }[d] ?? 1;
      }
      const lost = Math.max(1, dmg - tb), was = this.system.status.wounds.value, now = Math.max(0, was - lost);
      this.system.status.wounds.value = now;
      return `<span class='applied-breakdown'>: ${lost}</span>${was - lost <= 0 ? `<a class="critical-roll" data-table="crit${loc}">Critical</a>` : ""}`;
    },
  };
  for (const [n, v] of Object.entries(skills)) a.itemTypes.skill.push({ id: `s-${n}`, type: "skill", name: n, system: { total: { value: v }, advances: { value: 10 } } });
  if (type !== "vehicle") a.itemTypes.weapon.push({ id: "w1", uuid: `Item.${name}`, type: "weapon", name: weapon, Damage: damage, properties: { qualities: {}, flaws: {} },
    system: { isMelee: !RANGED.has(group), isRanged: RANGED.has(group), isEquipped: true, weaponGroup: { value: group }, Damage: damage, properties: { qualities: {}, flaws: {} } } });
  if (type !== "vehicle") a.itemTypes.weapon[0].effects = runes.map((n) => ({ name: n, disabled: false }));
  if (offhand) a.itemTypes.weapon.push({ id: "w2", uuid: `Item.${name}.2`, type: "weapon", name: offhand, Damage: damage, properties: { qualities: {}, flaws: {} }, effects: [],
    system: { isMelee: true, isRanged: false, isEquipped: true, offhand: { value: true }, weaponGroup: { value: "basic" }, Damage: damage, properties: { qualities: {}, flaws: {} } } });
  if (weapon === null) a.itemTypes.weapon = [];
  const gun = a.itemTypes.weapon[0];
  if (gun && spread) { gun.properties = gun.system.properties = { qualities: { spread: { value: spread } }, flaws: {} }; gun.range = { bands }; }
  if (gun && ammo) gun.system.ammo = ammo;
  // a trait: {name, damage?, char?, flag? (a Breath's type on the sheet)}; with no damage it rolls nothing
  for (const [n, x] of traits.entries()) a.itemTypes.trait.push({ id: `t${n}`, uuid: `Item.${name}.t${n}`, type: "trait", name: x.name, Damage: x.damage ?? 0, char: x.char ?? "ws", flags: { wfrp4e: x.flag ? { breath: x.flag } : {} }, properties: { qualities: {}, flaws: {} },
    runScripts: () => ["the trait's own"], system: { rollable: { damage: x.damage !== undefined }, isMelee: true, isRanged: false, disabled: false, properties: { qualities: {}, flaws: {} } } });
  for (const n of talents) a.itemTypes.talent.push({ id: `ta-${n}`, type: "talent", name: n, system: {} });
  a.items = Object.assign([...a.itemTypes.weapon, ...a.itemTypes.trait, ...a.itemTypes.skill], { get(id) { return this.find((x) => x.id === id) ?? null; } });
  return a;
}

// a document's flags: a write lands a moment later, when the server has answered (Foundry merges an object into the old one; this replaces it)
const flagged = (o) => Object.assign(o, { getFlag(m, k) { return this.flags[m]?.[k]; },
  async setFlag(m, k, v) { await new Promise((r) => setTimeout(r, 20)); (this.flags[m] ??= {})[k] = structuredClone(v); return this; } });

// pilot: {craft, by} and aboard: {who: craft}, by name; boarded: where the craft stood when they got on; moved: who has a path;
// at: {who: [column, row]}, the squares they stand on (all on the first when not said); foes: who is hostile
export function world(actors, { pilot = null, aboard = {}, boarded = null, moved = [], dice = [], at = {}, foes = [], user = { id: "gm", name: "Gamemaster", isGM: true }, fight = true } = {}) {

  const hooks = {}, scene = { id: "s1", name: "The Yard", active: true, tokens: new Coll(), grid: { size: 100, distance: 2, type: 1, units: "yd" }, flags: {}, getFlag: () => undefined };
  for (const a of actors) {
    const id = `t-${a.name}`;
    const [col, row] = at[a.name] ?? [0, 0];
    const td = flagged({ id, name: a.name, actor: a, actorId: a.id, parent: scene, x: col * 100, y: row * 100, width: 1, height: 1, elevation: 0, disposition: foes.includes(a.name) ? -1 : 1, flags: aboard[a.name] ? { world: { malusAboard: { craft: `t-${aboard[a.name]}`, ...(boarded ? { at: boarded } : {}) } } } : {},
      movementHistory: moved.includes(a.name) ? [{ x: 0, y: 0, elevation: 0 }, { x: 300, y: 0, elevation: 0 }] : [] });
    scene.tokens.set(id, td);
  }
  const messages = new Coll();
  const combat = flagged({ id: `c${++seq}`, started: true, scene, round: 2, turn: 0, turns: [], combatants: new Coll(), flags: {},
    async nextTurn() { this.turn++; if (this.turn >= this.turns.length) { this.turn = 0; this.round++; } },
    async update(p) { Object.assign(this, p); },
    // Foundry sorts the tracker by Initiative and leaves the turn's number as it was: another fighter may stand there now
    async updateEmbeddedDocuments(kind, list) {
      for (const { _id, initiative, ...rest } of list) {
        const cb = this.combatants.get(_id);
        if (initiative !== undefined) cb.initiative = initiative;
        for (const [k, v] of Object.entries(rest)) { const [, mod, key] = k.split("."); (cb.flags[mod] ??= {})[key] = structuredClone(v); }
      }
      this.turns.sort((a, b) => b.initiative - a.initiative);
    } });
  Object.defineProperty(combat, "combatant", { get() { return this.turns[this.turn] ?? null; } });
  for (const td of scene.tokens) { const cb = flagged({ id: `cb-${td.id}`, tokenId: td.id, actorId: td.actor.id, actor: td.actor, token: td, name: td.name, defeated: false, flags: {}, initiative: 50 - 5 * combat.turns.length, get isDefeated() { return this.defeated; }, async update(p) { Object.assign(this, p); } });
    combat.combatants.set(cb.id, cb); combat.turns.push(cb); }
  W = { dice, setups: [], closed: false, applied: [], cards: [], chat: [], evaluated: 0, scene, combat, hooks,
    tok: (n) => scene.tokens.get(`t-${n}`), of: (a) => scene.tokens.find((t) => t.actor === a),
    post(m) {
      m.getFlag = (mod, k) => m.flags?.[mod]?.[k]; m.setFlag = async (mod, k, v) => { ((m.flags ??= {})[mod] ??= {})[k] = v; }; m.timestamp = Date.now(); m.speaker = { scene: "s1" };
      messages.set(m.id, m);
      for (const fn of hooks.createChatMessage ?? []) fn(m);
      return m;
    },
    card(t) {
      const id = `roll${++seq}`;
      t.context.messageId = id;
      t.message = W.post({ id, type: "test", system: { test: t } });
    },
    // the system's handleOpposed, right after a roll
    async rolled(t) {
      const id = t.context.messageId;
      if (t.actor.isOpposing) {
        t.context.defending = true;
        const m = messages.get(t.actor.flags.oppose.opposeMessageId);
        m.system.opposedData.defenderMessageId = id;
        await m.system.opposedHandler.computeOpposeResult();
        await t.actor.clearOpposed();
      } else if (t.context.defending) {     // a defence rolled again: the same attack is worked out once more
        const m = messages.find((x) => x.type === "handler" && x.system.opposedData.defenderMessageId === t.context.previousMessage);
        m.system.opposedData.defenderMessageId = id;
        await m.system.opposedHandler.computeOpposeResult();
      } else if (t.item.system.isRanged && t.result.outcome === "failure") W.post({ id: `miss${++seq}`, type: "base", content: "OPPOSED.FailedRanged", flags: { "dice-so-nice": { linkedTo: id } } });   // a failed shot opens no Opposed Test
      else for (const sp of t.context.targets) await t.createOpposedMessage(scene.tokens.get(sp.token));
    },
    game: null };
  const users = [user, ...(user.isGM ? [] : [{ id: "gm", name: "Gamemaster", isGM: true, active: true }])].map((u) => ({ active: true, isSelf: u.id === user.id, targets: new Set(), ...u }));
  users.activeGM = users.find((u) => u.isGM);
  globalThis.Hooks = { on: (n, fn) => (hooks[n] ??= []).push(fn), callAll: (n, ...a) => { W.chat.push([n, ...a]); for (const fn of hooks[n] ?? []) fn(...a); } };
  globalThis.ChatMessage = { create: async (m) => { W.cards.push(m.content); } };
  globalThis.Roll = class { constructor(f) { this.formula = f; } async roll() { this.total = W.dice.shift(); this.dice = [{ total: this.total }]; return this; } async toMessage() {} };
  globalThis.fetch = async () => ({ json: async () => ({}) });
  globalThis.fromUuidSync = (u) => actors.find((a) => a.uuid === u) ?? null;
  globalThis.foundry = { utils: { deepClone: (x) => structuredClone(x) } };
  globalThis.game = W.game = { user: users[0], users, messages, scenes: Object.assign(new Coll([["s1", scene]]), { active: scene }), combats: Object.assign(fight ? [combat] : [], { get(id) { return this.find((c) => c.id === id); } }), actors: new Coll(actors.map((a) => [a.id, a])),
    settings: { get: (m, k) => (k === "fightEngine" ? true : undefined) }, socket: { on: () => {}, emit: (c, x) => { W.sent = x; } }, i18n: { localize: (k) => k, format: (k) => k },
    wfrp4e: { tables: { findTable: () => ({ formula: "1d100", name: "Oops! Table" }), rollTable: async (k, { lookup }) => ({ result: W.oopsText?.(lookup) ?? "" }) }, config: { actorSizeNums: FASTER }, rolls: { TestWFRP: SysTest, CharacteristicTest: StandIn } } };
  const who = pilot ? { token: W.tok(pilot.by), item: W.tok(pilot.by).actor.itemTypes.skill.find((s) => /sail/i.test(s.name)) ?? null, skill: "Sail (Skycraft)" } : null;
  globalThis.MalusSky = { vehicleNames: (td) => td.name, critLine: () => "" };
  globalThis.MalusAboard = { driverOf: (td) => (pilot && td.id === `t-${pilot.craft}` ? who : null), aboardOf: (td) => td.flags.world?.malusAboard ?? null };
  F.initFight();
  globalThis.MalusFight.quiet = true;
  globalThis.MalusFight.lines = [];
  return W;
}
export const said = () => globalThis.MalusFight.lines.map((l) => l.text);
export async function strike(line, { lines = 1 } = {}) {
  await F.npcAttack(F.parseAttackLine(line), "tutorial");
  for (let i = 0; i < 60 && said().length < lines; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(said().length, lines, said().join("\n") || "the engine said nothing");
  return said().at(-1);
}
export const lost = (a) => a.system.status.wounds.max - a.system.status.wounds.value;
