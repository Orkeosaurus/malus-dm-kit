// Tests for the Foundry half of mounted fights (mounts and skycraft #111, Build 2; brief project-files/briefs/mounts.md):
// malus-narrator/mount-fight.js, through mount.js, against Foundry mocks. The tracker, the mount's attack button, thrown
// riders, the bolting mount, the Advantage pool, Shock Cavalry and Scene Maker's pair. The real Foundry is the PC step's
// (dm-kit/build-test/mounts/test-mounted-fights.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");

// ---------------------------------------------------------------- a small Foundry
class Coll extends Array {
  get contents() { return [...this]; }
  get(id) { return this.find((d) => d.id === id); }
}
function apply(obj, patch) {
  for (const [k, v] of Object.entries(patch)) {
    const parts = k.split(".");
    let o = obj;
    for (const p of parts.slice(0, -1)) o = o[p] ??= {};
    const last = parts.at(-1);
    if (last.startsWith("-=")) delete o[last.slice(2)];
    else if (v && typeof v === "object" && !Array.isArray(v) && o[last] && typeof o[last] === "object" && !("key" in v)) apply(o[last], v);
    else o[last] = v;
  }
}
let nextId = 1;
const id = (p) => `${p}${nextId++}`;
const said = [], whispers = [], moves = [], attacks = [], damage = [], rolled = [], given = [];
let dice = [];
const handlers = {};
const hooks = {};
const sockets = [];
const fire = async (h, ...args) => { let v; for (const f of hooks[h] ?? []) { const x = await f(...args); if (x === false) v = false; } return v; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function actor(name, { type = "creature", size = "avg", owners = [], flags = {}, move = 4, traits = [], skills = {}, proto = { width: 1, height: 1 }, sb = 3 } = {}) {
  const a = {
    id: id("a"), name, type, documentName: "Actor", flags: { world: { ...flags } }, ownership: {},
    system: { details: { size: { value: size }, move: { value: move } }, characteristics: { t: { bonus: 3 }, s: { bonus: sb } },
      status: { advantage: { value: 0 }, mount: { id: "", mounted: false, isToken: false, tokenData: {} } } },
    prototypeToken: { ...proto, toObject() { return { ...proto }; } }, conditions: [],
    get itemTypes() { return { skill: Object.entries(skills).map(([n, adv]) => ({ name: n, system: { advances: { value: adv } } })),
      trait: traits.map((t, i) => ({ id: `tr${i}`, name: t, type: "trait", system: {} })) }; },
    items: new Coll(),
    getFlag(s, k) { return this.flags[s]?.[k]; },
    async update(p, o) { await fire("preUpdateActor", this, p, o ?? {}); apply(this, p); await fire("updateActor", this, p, o ?? {}); },
    testUserPermission(u) { return owners.includes(u.id); },
    get hasPlayerOwner() { return owners.length > 0; },
    async addCondition(c) { this.conditions.push(c); },
    async removeCondition(c, n = 1) { for (let i = 0; i < n; i++) { const k = this.conditions.indexOf(c); if (k >= 0) this.conditions.splice(k, 1); } },
    hasCondition(c) { return this.conditions.includes(c) ? { conditionValue: this.conditions.filter((x) => x === c).length } : null; },
    async setAdvantage(n) { await this.update({ "system.status.advantage.value": n }); },
  };
  game.actors.push(a);
  return a;
}
function scene(name) {
  const s = { id: id("s"), name, flags: { world: { sceneMaker: { place: name } } }, grid: { size: 100, type: 1, distance: 2 }, tokens: new Coll(), walls: new Coll(),
    dimensions: { sceneRect: { x: 0, y: 0, width: 4000, height: 4000 } }, getFlag(sc, k) { return this.flags[sc]?.[k]; } };
  game.scenes.push(s);
  return s;
}
function token(sc, a, x, y, { disposition = -1, name = a.name } = {}) {
  const t = { id: id("t"), name, actorId: a.id, actorLink: true, x, y, _source: { x, y }, width: a.prototypeToken.width ?? 1, height: a.prototypeToken.height ?? 1,
    hidden: false, disposition, flags: {}, parent: sc, actor: a,
    async update(p) { apply(this, p); if ("x" in p) this._source.x = p.x; if ("y" in p) this._source.y = p.y; },
    async move(wps, o) { const e = wps.at(-1); moves.push({ name: this.name, x: e.x, y: e.y, mark: !!o?.malusMount }); this.x = this._source.x = e.x; this.y = this._source.y = e.y; } };
  sc.tokens.push(t);
  return t;
}
function combat(sc, tokens) {
  const c = { id: id("c"), started: true, round: 1, turn: 0, scene: sc, combatants: new Coll(),
    get combatant() { return this.combatants[this.turn]; },
    async deleteEmbeddedDocuments(kind, ids) { for (const i of ids) this.combatants.splice(this.combatants.findIndex((x) => x.id === i), 1); } };
  for (const t of tokens) c.combatants.push({ id: id("cb"), tokenId: t.id, actorId: t.actorId, actor: t.actor, sceneId: sc.id, parent: c });
  game.combats.push(c);
  return c;
}
const gm = { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true, targets: new Set() };
const sable = { id: "u1", name: "Sable", isGM: false, active: true, isSelf: false, targets: new Set() };
globalThis.game = {
  user: gm, users: Object.assign(Coll.from([gm, sable]), { activeGM: gm }), actors: new Coll(), scenes: new Coll(), folders: new Coll(), combats: new Coll(),
  journal: new Coll(), packs: new Map(), settings: { get: () => "", register() {} }, socket: { on(ch, fn) { sockets.push(fn); }, emit() {} }, i18n: { localize: (s) => s },
};
globalThis.Hooks = { on(h, f) { (hooks[h] ??= []).push(f); }, once() {}, callAll() {} };
globalThis.canvas = { scene: null };
globalThis.ui = { notifications: { info() {} } };
globalThis.ChatMessage = { create: async (m) => { whispers.push(m); return m; } };
globalThis.foundry = { utils: { setProperty(o, k, v) { apply(o, { [k]: v }); } } };
globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } };
globalThis.DMHelperWatch = { say: (line) => said.push(line) };
globalThis.MalusTests = {
  onResult(asker, fn) { handlers[asker] = fn; },
  rollNPC: async (a, spec) => { rolled.push(`${a.name}: ${spec.skill}`); const r = dice.length ? dice.shift() : { ok: true, sl: 1 }; return { state: "rolled", result: r }; },
  giveTest: async (a, spec) => {
    given.push({ who: a.name, skill: spec.skill, difficulty: spec.difficulty, asker: spec.asker, data: spec.data });
    if (a.type === "character") return { state: "owed", id: "o1" };
    const r = dice.length ? dice.shift() : { ok: true, sl: 1 };
    return { state: "rolled", result: r };
  },
};
globalThis.MalusFight = { attack: async (line) => { attacks.push(line); }, damage: async (line) => { damage.push(line); } };
globalThis.document = undefined;

const MM = await import(pathToFileURL(path.join(M, "mount.js")).href);
const api = MM.initMount();
const reset = () => { for (const l of [said, whispers, moves, attacks, damage, rolled, given]) l.length = 0; dice = []; };
const asPlayer = () => { game.user = sable; gm.isSelf = false; sable.isSelf = true; };
const asGM = () => { game.user = gm; gm.isSelf = true; sable.isSelf = false; };
const seat = async (r, h) => { await r.actor.update({ "system.status.mount.id": h.actorId, "system.status.mount.mounted": true }, { malusMount: true }); r.flags.wfrp4e = { mount: h.id }; };

const WAR = ["Trained (Broken, Mount, War)", "Stride", "Weapon"], NAG = ["Skittish", "Stride", "Trained (Broken, Mount)"];
const miri = actor("Miri Starling", { type: "character", owners: ["u1"], skills: { "Ride (Horse)": 5 } });
const horse = actor("Miri's Warhorse", { size: "lrg", owners: ["u1"], move: 8, traits: WAR, proto: { width: 2, height: 2 }, flags: { malusMount: { owner: miri.id, state: "ridden", carer: "owner" } } });

test("the tracker: a ridden mount gets no line; combat.js names the pair", async () => {
  reset();
  const f = scene("Field A");
  const r = token(f, miri, 1000, 1000, { disposition: 1 }), h = token(f, horse, 1000, 1000, { disposition: 1 });
  await seat(r, h);
  assert.deepEqual(api.riddenMount(h), { mount: "Miri's Warhorse", rider: "Miri Starling" });
  assert.equal(api.riddenMount(r), null);
  assert.equal(await fire("preCreateCombatant", { sceneId: f.id, tokenId: h.id }), false, "a hand's add of the ridden horse is refused");
  assert.match(said.at(-1), /Miri's Warhorse/);
  assert.equal(await fire("preCreateCombatant", { sceneId: f.id, tokenId: r.id }), undefined);
  assert.match(api.startPart([{ mount: "Miri's Warhorse", rider: "Miri Starling" }]), /Miri's Warhorse/);
  f.tokens.length = 0; await miri.update({ "system.status.mount.mounted": false }, { malusMount: true });
});

test("the mount's attack: a button on its rider's turn, once a turn, rolled as the mount's own attack", async () => {
  reset();
  const f = scene("Field B"); canvas.scene = f;
  const r = token(f, miri, 1000, 1000, { disposition: 1 }), h = token(f, horse, 1000, 1000, { disposition: 1 });
  const gob = actor("Goblin"), g = token(f, gob, 1200, 1000);
  await seat(r, h);
  const c = combat(f, [r, g]);
  asPlayer();
  assert.ok(api.rowFor(miri, f).buttons.some((b) => b.op === "attack"), "her turn: the attack button");
  assert.match(await api.press(miri, "attack", { animal: horse.id }), /target/i, "no target chosen: told to pick one");
  sable.targets = new Set([{ document: g }]);
  const asks = [];
  game.socket.emit = (ch, m) => asks.push(m);
  assert.match(await api.press(miri, "attack", { animal: horse.id }), /attacks Goblin/);
  asGM();
  const ask = asks.at(-1)?.mountAsk ?? asks.at(-1);
  assert.ok(ask, "the click is sent to the table's window");
  for (const fn of sockets) await fn({ mountAsk: ask });
  await wait(10);
  assert.deepEqual(attacks, ["> Attack: Miri's Warhorse on Goblin"]);
  asPlayer();
  assert.ok(!api.rowFor(miri, f).buttons.some((b) => b.op === "attack"), "once a turn");
  assert.match(await api.press(miri, "attack", { animal: horse.id }), /has attacked this turn/);
  c.turn = 1;
  assert.match(await api.press(miri, "attack", { animal: horse.id }), /turn/i, "not on another's turn");
  asGM(); sable.targets = new Set();
  game.combats.length = 0; f.tokens.length = 0; await miri.update({ "system.status.mount.mounted": false }, { malusMount: true });
});

test("thrown riders: a Stunned PC owes Ride; a failed test is the fall, Prone, the horse steps aside and the rider's token stays", async () => {
  reset();
  const f = scene("Field C"); canvas.scene = f;
  const r = token(f, miri, 1000, 1000, { disposition: 1 }), h = token(f, horse, 1000, 1000, { disposition: 1 });
  await seat(r, h);
  combat(f, [r]);
  await fire("createActiveEffect", { parent: miri, statuses: new Set(["stunned"]) });
  await wait(10);
  assert.deepEqual(given.map((g) => `${g.who} ${g.skill} ${g.difficulty} ${g.asker}`), ["Miri Starling Ride challenging mountSeat"]);
  assert.equal(miri.system.status.mount.mounted, true, "nothing happens until her player rolls");
  const line = await handlers.mountSeat({ entry: { data: given[0].data }, actor: miri, result: { ok: false, sl: -2 } });
  assert.match(line, /thrown from Miri's Warhorse/);
  assert.deepEqual(damage, ["> Damage: Miri Starling, fall of 3 yards"]);
  assert.equal(miri.system.status.mount.mounted, false);
  assert.ok(miri.conditions.includes("prone"));
  assert.deepEqual([r.x, r.y], [1000, 1000], "code never moves the PC");
  assert.ok(h.x !== 1000 || h.y !== 1000, "the horse stepped aside");
  assert.ok(moves.every((m) => m.name === "Miri's Warhorse" && m.mark));
  miri.conditions.length = 0; game.combats.length = 0; f.tokens.length = 0;
});

test("a mount that dies throws its rider (an NPC pair): no stepping aside, no Perception", async () => {
  reset();
  const f = scene("Field D"); canvas.scene = f;
  const gob = actor("Goblin Rider"), wolf = actor("Giant Wolf", { traits: ["Bite"] });
  const g = token(f, gob, 600, 600), w = token(f, wolf, 600, 600);
  await seat(g, w);
  combat(f, [g]);
  wolf.conditions.push("dead");
  await fire("createActiveEffect", { parent: wolf, statuses: new Set(["dead"]) });
  await wait(10);
  assert.deepEqual(damage, ["> Damage: Goblin Rider, fall of 2 yards"]);
  assert.equal(gob.system.status.mount.mounted, false);
  assert.equal(moves.length, 0);
  assert.equal(rolled.length, 0);
  assert.match(said.at(-1), /Goblin Rider is thrown from Giant Wolf/);
  game.combats.length = 0; f.tokens.length = 0;
});

test("the bolting mount: Cool first, the player offered Calm and Jump off; unanswered at the turn's end it runs, carrying the PC", async () => {
  reset();
  const f = scene("Field E"); canvas.scene = f;
  const r = token(f, miri, 2000, 2000, { disposition: 1 }), h = token(f, horse, 2000, 2000, { disposition: 1 });
  const orc = actor("Orc", { size: "lrg", proto: { width: 2, height: 2 } }), o = token(f, orc, 2400, 2000);
  await seat(r, h);
  horse.conditions.push("broken", "broken");
  const c = combat(f, [r, o]);
  dice = [{ ok: false, sl: -1 }];                      // the horse's own Cool fails
  await api.fight.turn(c);
  assert.deepEqual(rolled, ["Miri's Warhorse: Cool"]);
  assert.equal(api.fight.pending().length, 1);
  assert.equal(whispers.length, 1, "her player is told privately what she may do");
  asPlayer();
  assert.deepEqual(api.rowFor(miri, f).buttons.map((b) => b.op).filter((x) => ["calm", "jump", "attack"].includes(x)), ["calm", "jump"]);
  asGM();
  assert.equal(moves.length, 0, "nothing moves while the choice is open");
  c.turn = 1;
  await api.fight.turn(c);
  assert.ok(h.x < 2000 && h.y === 2000, "straight away from the Orc");
  assert.deepEqual([r.x, r.y], [h.x, h.y], "the rider is carried: the one exception");
  assert.ok(moves.every((m) => m.mark), "every move is marked as the carry's, so the guard lets it by");
  assert.equal((2000 - h.x) / 100, 16, "its Run: Move 8 x 4 = 32 yards = 16 squares");
  assert.match(said.at(-1), /bolted 32 yards away from Orc, carrying Miri Starling/);
  assert.equal(api.fight.pending().length, 0);
  horse.conditions.length = 0; game.combats.length = 0; f.tokens.length = 0; await miri.update({ "system.status.mount.mounted": false }, { malusMount: true });
});

test("Calm: a passed Ride Test takes Broken off and nothing bolts; an NPC rider's is rolled by code", async () => {
  reset();
  const f = scene("Field F"); canvas.scene = f;
  const r = token(f, miri, 2000, 2000, { disposition: 1 }), h = token(f, horse, 2000, 2000, { disposition: 1 });
  token(f, actor("Orc"), 2300, 2000);
  await seat(r, h);
  horse.conditions.push("broken");
  const c = combat(f, [r]);
  dice = [{ ok: false, sl: -1 }];
  await api.fight.turn(c);
  for (const fn of sockets) await fn({ mountAsk: { op: "calm", pc: miri.id, animal: horse.id, scene: f.id, user: "u1" } });
  await wait(10);
  const g = given.find((x) => x.asker === "mountCalm");
  assert.ok(g && g.difficulty === "challenging" && g.skill === "Ride");
  const line = await handlers.mountCalm({ entry: { data: g.data }, actor: miri, result: { ok: true, sl: 0 } });
  assert.match(line, /Miri's Warhorse/);
  assert.equal(horse.conditions.length, 0);
  assert.equal(moves.length, 0);
  assert.equal(api.fight.pending().length, 0);
  // an NPC pair: the mount's Cool, then the rider's Ride, both by code; both fail: it bolts with its rider
  const kn = actor("Knight", { skills: { "Ride (Horse)": 10 } }), dest = actor("Destrier", { size: "lrg", move: 8, traits: WAR, proto: { width: 2, height: 2 } });
  const k = token(f, kn, 1000, 3000), d = token(f, dest, 1000, 3000);
  await seat(k, d);
  dest.conditions.push("broken");
  const c2 = combat(f, [k]);
  rolled.length = 0; dice = [{ ok: false, sl: -1 }, { ok: false, sl: -3 }];
  await api.fight.turn(c2);
  assert.deepEqual(rolled, ["Destrier: Cool", "Knight: Ride"]);
  assert.ok(d.x !== 1000 || d.y !== 3000, "bolted");
  assert.deepEqual([k.x, k.y], [d.x, d.y]);
  void c;
  horse.conditions.length = 0; game.combats.length = 0; f.tokens.length = 0; await miri.update({ "system.status.mount.mounted": false }, { malusMount: true });
});

test("one Advantage pool: mirrored between a war-trained mount and a rider with Ride; a loss halves it once; an untrained mount holds none", async () => {
  reset();
  const f = scene("Field G"); canvas.scene = f;
  const r = token(f, miri, 1000, 1000, { disposition: 1 }), h = token(f, horse, 1000, 1000, { disposition: 1 });
  await seat(r, h);
  combat(f, [r]);
  await miri.setAdvantage(5); await wait(5);
  assert.equal(horse.system.status.advantage.value, 5, "one number on both");
  await horse.setAdvantage(6); await wait(5);
  assert.equal(miri.system.status.advantage.value, 6);
  assert.equal(api.poolLoss(miri), 3, "halved, rounding down");
  assert.equal(api.poolLoss(horse), 3, "the same misfortune by another road: halved once");
  assert.match(said.at(-1), /halved it to 3/);
  f.tokens.length = 0; await miri.update({ "system.status.mount.mounted": false }, { malusMount: true });
  // an untrained nag: no pool, and it keeps no Advantage of its own while ridden
  const kat = actor("Kat", { type: "character", owners: ["u1"], skills: { "Ride (Horse)": 5 } }), nag = actor("Nag", { size: "lrg", traits: NAG, proto: { width: 2, height: 2 } });
  const k = token(f, kat, 500, 500, { disposition: 1 }), n = token(f, nag, 500, 500, { disposition: 1 });
  await seat(k, n);
  await kat.setAdvantage(4); await wait(5);
  assert.equal(nag.system.status.advantage.value, 0);
  await nag.setAdvantage(2); await wait(5);
  assert.equal(nag.system.status.advantage.value, 0, "a mount without Trained (War) holds none");
  assert.equal(api.poolLoss(kat), null, "no pool: fight.js empties it as ever");
  game.combats.length = 0; f.tokens.length = 0;
});

test("Shock Cavalry: a ride through a smaller foe in a fight gives it the Dodge Test, and 4 + SB on a failure", async () => {
  reset();
  const f = scene("Field H"); canvas.scene = f;
  const kn = actor("Lancer", { type: "character", owners: ["u1"], skills: { "Ride (Horse)": 10 } });
  const dest = actor("Shock Destrier", { size: "lrg", move: 8, sb: 5, owners: ["u1"], traits: ["Trained (Broken, Mount, War, Shock Cavalry)"], proto: { width: 2, height: 2 }, flags: { malusMount: { owner: kn.id, state: "ridden" } } });
  const k = token(f, kn, 1000, 1000, { disposition: 1 }), d = token(f, dest, 1000, 1000, { disposition: 1 });
  const gob = actor("Goblin"), g = token(f, gob, 1500, 1000);
  await seat(k, d);
  combat(f, [k, g]);
  dice = [{ ok: false, sl: -1 }];
  d.movement = { origin: { x: 1000, y: 1000 }, passed: { waypoints: [] }, pending: { waypoints: [{ x: 2000, y: 1000 }] }, destination: { x: 2000, y: 1000 } };
  await d.update({ x: 2000, y: 1000 });
  await fire("updateToken", d, { x: 2000, y: 1000 }, { movement: { [d.id]: { method: "dragging" } } }, "u1");
  await wait(20);
  assert.deepEqual(given.filter((x) => x.asker === "mountShock").map((x) => `${x.who} ${x.skill} ${x.difficulty}`), ["Goblin Dodge challenging"]);
  assert.deepEqual(damage, ["> Damage: Goblin, 9, ridden through"]);
  assert.match(said.find((l) => /rode through/.test(l)) ?? "", /Goblin/);
  game.combats.length = 0; f.tokens.length = 0;
});

test("Scene Maker's pair: an NPC is seated on the mount made under it; a PC or a player's animal is refused", async () => {
  reset();
  const f = scene("Field I"); canvas.scene = f;
  const gob = actor("Wolf Rider"), wolf = actor("Giant Wolf");
  const g = token(f, gob, 700, 700), w = token(f, wolf, 700, 700);
  const out = await api.pair(f.id, g.id, w.id);
  assert.match(out.line, /Wolf Rider rides Giant Wolf \(four-legged hit table\)/);
  assert.equal(gob.system.status.mount.mounted, true);
  assert.equal(g.flags.wfrp4e.mount, w.id);
  assert.equal(wolf.system.details.hitLocationTable.value, "quadruped");
  const r = token(f, miri, 900, 900, { disposition: 1 });
  assert.ok((await api.pair(f.id, r.id, w.id)).error, "never a PC");
  const h = token(f, horse, 1200, 1200, { disposition: 1 });
  assert.ok((await api.pair(f.id, g.id, h.id)).error, "never a player's animal");
  f.tokens.length = 0;
});
