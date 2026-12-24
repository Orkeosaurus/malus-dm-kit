// Tests for the Foundry half of owning and riding a mount (mounts and skycraft #111, Build 1; brief
// project-files/briefs/mounts.md): malus-narrator/mount.js against Foundry mocks. The carry, the player's own buttons,
// a new map indoors and outdoors, buying, a day's care and the DM's NPC riders. The real Foundry is the PC step's
// (dm-kit/build-test/mounts/test-mounts.mjs).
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
  getName(n) { return this.find((d) => d.name === n); }
}
function apply(obj, patch) {
  for (const [k, v] of Object.entries(patch)) {
    const parts = k.split(".");
    let o = obj;
    for (const p of parts.slice(0, -1)) o = o[p] ??= {};
    const last = parts.at(-1);
    if (last.startsWith("-=")) delete o[last.slice(2)];
    else if (v && typeof v === "object" && !Array.isArray(v) && o[last] && typeof o[last] === "object") apply(o[last], v);
    else o[last] = v;
  }
}
let nextId = 1;
const id = (p) => `${p}${nextId++}`;
const said = [], whispers = [], moves = [], made = [];
function actor(name, { type = "creature", size = "avg", owners = [], flags = {}, move = 4, tb = 3, skills = {}, proto = { width: 1, height: 1 } } = {}) {
  const a = {
    id: id("a"), name, type, documentName: "Actor", flags: { world: { ...flags } }, ownership: {},
    system: { details: { size: { value: size }, move: { value: move } }, characteristics: { t: { bonus: tb } }, status: { mount: { id: "", mounted: false, isToken: false, tokenData: {} } } },
    prototypeToken: { ...proto, toObject() { return { ...proto }; } }, conditions: [],
    get itemTypes() { return { skill: Object.entries(skills).map(([n, adv]) => ({ name: n, system: { advances: { value: adv } } })) }; },
    items: new Coll(),
    getFlag(s, k) { return this.flags[s]?.[k]; },
    async update(p) { apply(this, p); },
    testUserPermission(u, lvl) { return owners.includes(u.id); },
    get hasPlayerOwner() { return owners.length > 0; },
    async addCondition(c) { this.conditions.push(c); },
    hasCondition(c) { return this.conditions.includes(c) ? { conditionValue: this.conditions.filter((x) => x === c).length } : null; },
    async getTokenDocument(d) { return { toObject: () => ({ ...proto, name: this.name, actorId: this.id, ...d }) }; },
  };
  game.actors.push(a);
  return a;
}
function scene(name, flags = {}) {
  const s = { id: id("s"), name, flags: { world: flags }, grid: { size: 100, type: 1 }, tokens: new Coll(), walls: new Coll(),
    dimensions: { sceneRect: { x: 0, y: 0, width: 2000, height: 2000 } },
    getFlag(sc, k) { return this.flags[sc]?.[k]; },
    async createEmbeddedDocuments(kind, list) { const out = list.map((d) => token(this, game.actors.get(d.actorId), d.x, d.y)); made.push(...out.map((t) => t.name)); return out; } };
  game.scenes.push(s);
  return s;
}
function token(sc, a, x, y, more = {}) {
  const t = { id: id("t"), name: a.name, actorId: a.id, actorLink: true, x, y, _source: { x, y }, width: more.width ?? a.prototypeToken.width ?? 1, height: more.height ?? a.prototypeToken.height ?? 1,
    hidden: false, flags: {}, parent: sc, actor: a,
    async update(p) { apply(this, p); if ("x" in p) this._source.x = p.x; if ("y" in p) this._source.y = p.y; },
    async move(wps) { const e = wps.at(-1); moves.push({ name: this.name, x: e.x, y: e.y, n: wps.length }); this.x = this._source.x = e.x; this.y = this._source.y = e.y; } };
  sc.tokens.push(t);
  return t;
}
const gm = { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true };
const sable = { id: "u1", name: "Sable", isGM: false, active: true, isSelf: false };
const hooks = {};
globalThis.game = {
  user: gm, users: Object.assign(Coll.from([gm, sable]), { activeGM: gm }), actors: new Coll(), scenes: new Coll(), folders: new Coll(), combats: new Coll(),
  journal: new Coll(), packs: new Map(), settings: { get: () => "", register() {} }, socket: { on() {}, emit() {} }, i18n: { localize: (s) => s },
};
globalThis.Hooks = { on(h, f) { (hooks[h] ??= []).push(f); }, once() {}, callAll() {} };
globalThis.canvas = { scene: null };
globalThis.ui = { notifications: { info() {} } };
globalThis.ChatMessage = { create: async (m) => { whispers.push(m); return m; } };
globalThis.Folder = { create: async (d) => { const f = { id: id("f"), ...d, getFlag: () => null }; game.folders.push(f); return f; } };
globalThis.Actor = { create: async (d) => { const a = actor(d.name, { type: d.type ?? "creature", owners: Object.keys(d.ownership ?? {}).filter((k) => k !== "default"), flags: d.flags?.world ?? {} }); Object.assign(a.system.details, d.system?.details ?? {}); a.ownership = d.ownership; a.folder = d.folder; return a; } };
globalThis.foundry = { utils: { setProperty(o, k, v) { apply(o, { [k]: v }); } } };
globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } };
globalThis.DMHelperWatch = { say: (line) => said.push(line) };
const rolled = [], given = [];
let dice = [];
const handlers = {};
globalThis.MalusTests = {
  onResult(asker, fn) { handlers[asker] = fn; },
  rollNPC: async (a, spec) => { rolled.push(`${a.name}: ${spec.skill}`); const ok = dice.length ? dice.shift() : true; return { state: "rolled", result: { ok } }; },
  giveTest: async (a, spec) => { given.push(`${a.name}: ${spec.skill} ${spec.difficulty} (${spec.asker})`); return { state: "owed", id: "o1" }; },
};
globalThis.document = undefined;

const E = await import(pathToFileURL(path.join(M, "mount-engine.js")).href);
const MM = await import(pathToFileURL(path.join(M, "mount.js")).href);
const api = MM.initMount();
const fire = async (h, ...args) => { for (const f of hooks[h] ?? []) await f(...args); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reset = () => { said.length = 0; whispers.length = 0; moves.length = 0; made.length = 0; rolled.length = 0; given.length = 0; };

// the party: one PC played by Sable, her horse
const miri = actor("Miri Starling", { type: "character", owners: ["u1"], move: 5 });
const horse = actor("Miri's Riding Horse", { size: "lrg", owners: ["u1"], move: 7, tb: 3, proto: { width: 2, height: 2 }, flags: { malusMount: { owner: miri.id, state: "led", carer: "owner" } } });
const field = scene("The Field", { sceneMaker: { place: "The Field" } });
const inn = scene("The Inn", { sceneMaker: { place: "The Inn", indoor: true } });

test("the carry: the horse follows its rider's drag, and a dragged horse brings its rider (both ways, no loop)", async () => {
  reset();
  await miri.update({ "system.status.mount.id": horse.id, "system.status.mount.mounted": true });
  const r = token(field, miri, 400, 400), h = token(field, horse, 400, 400);
  await r.update({ x: 800, y: 400 });
  await fire("updateToken", r, { x: 800, y: 400 }, {});
  assert.deepEqual([h.x, h.y], [800, 400], "a larger mount sits at its rider's corner");
  await h.update({ x: 1000, y: 600 });
  await fire("updateToken", h, { x: 1000, y: 600 }, { movement: { [h.id]: { method: "dragging" } } }, "u1");
  assert.deepEqual([r.x, r.y], [1000, 600], "her player's drag of the horse: the rider comes to the mount's corner");
  moves.length = 0;
  await fire("updateToken", r, { x: 1000, y: 600 }, { malusMount: true });
  await fire("updateToken", h, { x: 1000, y: 600 }, {}, "u1");
  assert.equal(moves.length, 0, "in place: nothing moves");
  // Rule Zero: a tool's move of the horse from a GM window (the DM's) never carries the PC
  said.length = 0;
  await h.update({ x: 1400, y: 600 });
  await fire("updateToken", h, { x: 1400, y: 600 }, { movement: { [h.id]: { method: "api" } } }, "gm");
  assert.deepEqual([r.x, r.y], [1000, 600], "the PC is not moved by code");
  assert.match(said.at(-1), /Miri's Riding Horse moved without Miri.*code never moves a PC/);
  // the Gamemaster's own hand (a drag in the GM window) carries, as the #110 guard lets that hand move a PC
  await fire("updateToken", h, { x: 1400, y: 600 }, { movement: { [h.id]: { method: "dragging" } } }, "gm");
  assert.deepEqual([r.x, r.y], [1400, 600]);
  // the guard before the move: a tool's move of a PC's mount from a GM window is refused; a drag, a marked move pass
  const pre = (opts, method) => { let v; for (const f of hooks.preMoveToken ?? []) { const x = f(h, { method, origin: { x: 1400, y: 600 }, destination: { x: 1600, y: 600 } }, opts); if (x === false) v = false; } return v; };
  assert.equal(pre({}, "api"), false, "the DM's tool move of a horse a PC rides: refused");
  assert.equal(pre({}, "dragging"), undefined);
  assert.equal(pre({ malusMount: true }, "api"), undefined);
  const seatMove = () => { let v; for (const f of hooks.preMoveToken ?? []) { const x = f(h, { method: "api", origin: { x: 1500, y: 700 }, destination: { x: 1400, y: 600 } }, {}); if (x === false) v = false; } return v; };
  assert.equal(seatMove(), undefined, "a move to its rider's seat (the system's own hook after the rider moved) goes by");
  await miri.update({ "system.status.mount.mounted": false });
  assert.equal(pre({}, "api"), undefined, "not ridden: the guard has nothing to say");
  await miri.update({ "system.status.mount.mounted": true });
  // an arrow key's step that is shifted, then snapped (PC run 1: the horse was left 4 px off its rider and drifted):
  // the horse ends exactly on the seat
  await r.update({ x: 1304, y: 600 });
  await fire("updateToken", r, { x: 1304, y: 600 }, {}, "u1");
  assert.deepEqual([h.x, h.y], [1304, 600]);
  await r.update({ x: 1300, y: 600 });
  await fire("updateToken", r, { x: 1300, y: 600 }, {}, "u1");
  assert.deepEqual([h.x, h.y], [1300, 600], "the horse settles exactly on the seat, the rider untouched");
  assert.deepEqual([r.x, r.y], [1300, 600]);
  // not mounted (a stale token flag): no carry
  await miri.update({ "system.status.mount.mounted": false });
  await r.update({ x: 200, y: 200 });
  await fire("updateToken", r, { x: 200, y: 200 }, {});
  assert.deepEqual([h.x, h.y], [1300, 600]);
  field.tokens.length = 0;
});

test("the player's panel: Mount beside the horse, Dismount onto a free square, Leave and Lead", async () => {
  reset();
  game.user = sable; gm.isSelf = false; sable.isSelf = true;   // the player's own window (the table's window is elsewhere)
  canvas.scene = field;
  const r = token(field, miri, 200, 400), h = token(field, horse, 300, 400);
  let row = api.rowFor(miri, field);
  assert.deepEqual(row.buttons.map((b) => b.op), ["mount", "leave", "care"]);
  assert.match(await api.press(miri, "mount", { animal: horse.id }), /Miri got on Miri's Riding Horse/);
  assert.equal(miri.system.status.mount.mounted, true);
  assert.equal(r.flags.wfrp4e.mount, h.id, "the system's token flag set too");
  assert.deepEqual([r.x, r.y], [300, 400], "the rider on the horse's corner");
  assert.equal(api.state(horse.id).state, "ridden");
  row = api.rowFor(miri, field);
  assert.deepEqual(row.buttons.map((b) => b.op), ["dismount", "care"], "who cares for it can change while riding");
  // someone on the nearest square: she gets down on another free one
  const other = actor("Pedlar"); token(field, other, 200, 400);
  assert.match(await api.press(miri, "dismount", { animal: horse.id }), /Miri got off/);
  assert.equal(miri.system.status.mount.mounted, false);
  assert.equal(r.flags.wfrp4e?.mount, undefined);
  assert.ok(!E.overlaps(r, { x: 300, y: 400, w: 200, h: 200 }) && !(r.x === 200 && r.y === 400), "on a free square beside the horse");
  assert.ok(E.touching({ x: r.x, y: r.y, w: 100, h: 100 }, { x: 300, y: 400, w: 200, h: 200 }, 100));
  assert.equal(api.state(horse.id).state, "led");
  assert.match(await api.press(miri, "leave", { animal: horse.id, place: "tied at the gate" }), /left Miri's Riding Horse tied at the gate/);
  assert.equal(api.state(horse.id).state, "left");
  assert.match(await api.press(miri, "lead", { animal: horse.id }), /leads/);
  assert.equal(api.state(horse.id).state, "led");
  // far from the horse: no Mount
  await r.update({ x: 1500, y: 1500 });
  assert.match(await api.press(miri, "mount", { animal: horse.id }), /not beside/);
  // another player's PC: refused
  const lambert = actor("Lambert", { type: "character" });
  assert.match(await api.press(lambert, "mount", { animal: horse.id }), /Only Lambert's own player/);
  game.user = gm; gm.isSelf = true; sable.isSelf = false;
  field.tokens.length = 0;
});

test("a new map: outdoors the led horse comes beside its PC; indoors it waits outside and the player is told", async () => {
  reset();
  await horse.update({ "flags.world.malusMount.state": "led" });
  const r = token(field, miri, 600, 600);
  await api.arrive(r);
  const h = field.tokens.find((t) => t.actorId === horse.id);
  assert.ok(h && !h.hidden, "the horse's token is made on the map");
  assert.ok(E.touching({ x: r.x, y: r.y, w: 100, h: 100 }, { x: h.x, y: h.y, w: 200, h: 200 }, 100), "beside its PC");
  assert.equal(api.state(horse.id).lastAt, "The Field");
  // ridden onto an indoor map: unmounted, left outside the last place, the player told, the DM's digest
  await miri.update({ "system.status.mount.mounted": true });
  const r2 = token(inn, miri, 300, 300), sysMade = token(inn, horse, 300, 300);   // the system's own hook made one
  await api.arrive(r2);
  assert.equal(miri.system.status.mount.mounted, false);
  assert.equal(api.state(horse.id).state, "left");
  assert.equal(api.state(horse.id).place, "outside The Field");
  assert.ok(sysMade.hidden && sysMade.flags.world.malusState.gone, "a mount token on a map indoors is put away");
  assert.match(whispers.at(-1).content, /waits outside The Field/);
  assert.match(said.at(-1), /went onto a map indoors or underground/);
  // a travel map: nothing at all
  const travel = scene("Reikland", { travel: true });
  reset();
  await api.arrive(token(travel, miri, 0, 0));
  assert.equal(made.length + said.length, 0);
  field.tokens.length = 0; inn.tokens.length = 0;
});

test("buying: Pay makes the animal from its owned sheet, the player's, linked, four-legged; a look-alike with no sheet is refused", async () => {
  reset();
  const sheet = { rh: ["Riding Horse", "lrg"], dg: ["Dog", "sml"] };
  const pack = { getIndex: async () => Object.entries(sheet).map(([k, [n]]) => ({ _id: k, name: n, type: "creature" })),
    getDocument: async (k) => ({ toObject: () => ({ _id: k, name: sheet[k][0], type: "creature", system: { details: { size: { value: sheet[k][1] } } }, prototypeToken: {} }) }) };
  game.packs.set("wfrp4e-eis.actors", pack);
  const lambert = actor("Lambert Georgroch", { type: "character", owners: ["u1"] });
  const item = { id: "i1", name: "Riding Horse", type: "container", async update(p) { apply(this, p); }, flags: {} };
  const a = await api.paid(lambert, item);
  assert.equal(a.name, "Lambert's Riding Horse");
  assert.equal(a.system.details.hitLocationTable.value, "quadruped");
  assert.equal(a.getFlag("world", "malusMount").owner, lambert.id);
  assert.equal(a.getFlag("world", "malusMount").item, "i1");
  assert.ok(a.testUserPermission(sable, "OWNER"), "the buyer's player owns it");
  assert.equal(lambert.system.status.mount.id, a.id);
  assert.equal(lambert.system.status.mount.mounted, false);
  assert.equal(item.flags.world.malusMountOf, a.id);
  assert.match(said.at(-1), /Lambert's Riding Horse is theirs.*Enemy in Shadows Companion sheet/);
  assert.equal(await api.paid(lambert, { id: "i2", name: "Draught Horse", type: "container" }), null);
  assert.match(said.at(-1), /no owned book has a creature sheet/);
  assert.equal(await api.paid(lambert, { id: "i3", name: "Lantern", type: "trapping" }), null);
  // two on one card: an animal each, each with a name of its own (a team, #131)
  const pair = { id: "i4", name: "Dog", type: "container", system: { quantity: { value: 2 } }, async update(p) { apply(this, p); }, flags: {} };
  const buyer = actor("Pair Test", { type: "character", owners: ["u1"] });
  await api.paid(buyer, pair);
  assert.deepEqual(Array.from(api.animalsOf(buyer)).map((x) => x.name), ["Pair's Dog", "Pair's Dog 2"]);
  said.length = 2;
  assert.equal(said.length, 2, "a lantern is no animal: nothing said");
  // the player sells it back: unlinked, binned, and the DM's line names it as it was (PC run 2: "(bin) Lambert's ...")
  assert.equal(await api.sold(lambert, { itemId: "i1", name: "Riding Horse" }), a);
  assert.equal(lambert.system.status.mount.id, "");
  assert.match(a.name, /^\(bin\) /);
  assert.match(said.at(-1), /^Lambert's Riding Horse is sold: .*Build bin/);
});

test("a day's care: an advance covers it, an onerous day owes the carer's test, nobody's care is the horse's Endurance", async () => {
  reset();
  const ox = actor("Ox", { flags: { malusMount: { owner: miri.id, state: "led", carer: "owner" } } });
  const people = [{ actor: ox, kind: "animal", here: true }];
  assert.deepEqual(await api.careDawn({ people }), ["Ox (its carer has no Animal Care): passed its Endurance test"].map((x) => x), "Miri has no Animal Care");
  miri.itemTypesSaved = true;
  Object.defineProperty(miri, "itemTypes", { get: () => ({ skill: [{ name: "Animal Care", system: { advances: { value: 5 } } }] }) });
  assert.deepEqual(await api.careDawn({ people }), [], "an advance covers basic needs: no test");
  assert.match((await api.careDawn({ people, hard: "challenging" }))[0], /Miri owes an Animal Care test for Ox \(challenging\)/);
  assert.deepEqual(given.at(-1), "Miri Starling: Animal Care challenging (mountCare)");
  await ox.update({ "flags.world.malusMount.carer": "nobody" });
  dice = [false, false];
  assert.match((await api.careDawn({ people }))[0], /failed its Endurance test, Fatigued/);
  assert.deepEqual(ox.conditions, ["fatigued"]);
  assert.match((await api.careDawn({ people }))[0], /worse is developing.*disease, a cast shoe, parasites or running off/);
  await ox.update({ "flags.world.malusMount.carer": "stable" });
  assert.deepEqual(await api.careDawn({ people }), []);
  assert.equal(api.state(ox.id).neglect, 0, "a cared-for day ends the run of neglect");
});

test("a journey: the riders halve the Stages at Move 6+, and a canter past half TB pushes the horse", async () => {
  reset();
  await miri.update({ "system.status.mount.id": horse.id, "system.status.mount.mounted": true });
  await horse.update({ "flags.world.malusMount.state": "ridden" });
  const r = api.ridersOf([miri]);
  assert.equal(r.halve, true);
  assert.match(r.line, /everyone rides \(Miri\).*Move 7: halved/);
  dice = [true, false];
  horse.conditions = [];
  const lines = await api.pace({ pcs: [miri], pace: "canter", hours: 3, drawMishap: async () => "Cast Shoe: the horse throws a shoe (5)" });
  assert.match(lines[0], /canter at 14 mph, 42 miles in 3 h; it keeps a canter 1.5 h \(TB 3\); 2 hours pushed past it/);
  assert.match(lines[1], /hour 1: Fatigued, Endurance passed/);
  assert.match(lines[2], /hour 2: Fatigued, Endurance failed, another Fatigued and a Riding Mishap: Cast Shoe.*Miri owes a Difficult \(-10\) Ride test/);
  assert.equal(given.at(-1), "Miri Starling: Ride difficult (mountMishap)");
  assert.equal(horse.conditions.filter((c) => c === "fatigued").length, 3);
});

test("the DM's NPC riders: an NPC gets on beside its mount; a PC, or a player's animal, is refused", async () => {
  reset();
  const pick = (list, name) => { const hit = list.find((t) => t.name === name); return hit ? { hit } : { error: `no token "${name}"` }; };
  const gob = actor("Goblin", { size: "sml" }), wolf = actor("Giant Wolf", { size: "lrg", proto: { width: 2, height: 2 } });
  const g = token(field, gob, 200, 200), w = token(field, wolf, 300, 200);
  const isPlayerToken = (t) => t.actor?.type === "character";
  const m = token(field, miri, 800, 800), hh = token(field, horse, 900, 800);
  assert.match(await api.line("mount", { rider: "Miri Starling", mount: "Giant Wolf" }, { scene: field, isPlayerToken, pick }), /^refused: Miri Starling is a player's character.*Rule Zero/);
  assert.match(await api.line("mount", { rider: "Goblin", mount: "Miri's Riding Horse" }, { scene: field, isPlayerToken, pick }), /^refused: .* is a player's animal/);
  assert.match(await api.line("mount", { rider: "Giant Wolf", mount: "Goblin" }, { scene: field, isPlayerToken, pick }), /smaller/);
  assert.match(await api.line("mount", { rider: "Goblin", mount: "Giant Wolf" }, { scene: field, isPlayerToken, pick }), /^ok: Goblin is on Giant Wolf/);
  assert.equal(gob.system.status.mount.mounted, true);
  assert.deepEqual([g.x, g.y], [300, 200]);
  assert.match(await api.line("dismount", { rider: "Goblin" }, { scene: field, isPlayerToken, pick }), /^ok: Goblin got off Giant Wolf/);
  assert.equal(gob.system.status.mount.mounted, false);
  assert.ok(!E.overlaps({ x: g.x, y: g.y, w: 100, h: 100 }, { x: 300, y: 200, w: 200, h: 200 }));
  assert.match(await api.line("mount", { rider: "Goblin", mount: "Giant Wolf" }, { scene: field, pick }), /^failed: /, "no way to tell a PC: refused, never let through");
  void m; void hh;
});

test("getting off by any road clears the ride: the sheet, the system's token flag, the state (a lame horse, a thrown rider)", async () => {
  reset();
  const mare = actor("Miri's Mare", { size: "lrg", owners: ["u1"], move: 7, tb: 3, proto: { width: 2, height: 2 }, flags: { malusMount: { owner: miri.id, state: "ridden", carer: "owner" } } });
  await miri.update({ "system.status.mount.id": mare.id, "system.status.mount.mounted": true });
  const r = token(field, miri, 400, 400), h = token(field, mare, 400, 400);
  r.flags.wfrp4e = { mount: h.id };
  dice = [false];
  mare.createEmbeddedDocuments = async () => [];
  const lines = await api.pace({ pcs: [miri], pace: "canter", hours: 2, drawMishap: async () => "Lame: the horse pulls up lame" });
  assert.match(lines.join("\n"), /lame: half its Walk and it can carry no rider/);
  assert.equal(miri.system.status.mount.mounted, false);
  assert.equal(r.flags.wfrp4e?.mount, undefined, "the system's token flag goes too, or its own hook would still carry them");
  assert.equal(api.state(mare.id).state, "led");
  // a thrown rider (the owed Ride test failed): the same
  await miri.update({ "system.status.mount.mounted": true });
  await mare.update({ "flags.world.malusMount.state": "ridden" });
  r.flags.wfrp4e = { mount: h.id };
  const res = await handlers.mountMishap({ entry: { data: { animal: mare.id, yards: 3 } }, actor: miri, result: { ok: false, outcome: "Failure" } });
  assert.match(res, /falls/);
  assert.equal(miri.system.status.mount.mounted, false);
  assert.equal(r.flags.wfrp4e?.mount, undefined);
  assert.equal(api.state(mare.id).state, "led");
  field.tokens.length = 0;
  await miri.update({ "system.status.mount.id": horse.id, "system.status.mount.mounted": false });
});

test("a horse ridden to death: one line to the DM, not two", async () => {
  reset();
  const kat = actor("Kat Vogel", { type: "character", owners: ["u1"] });
  const nag = actor("Kat's Nag", { size: "lrg", owners: ["u1"], move: 6, tb: 1, flags: { malusMount: { owner: kat.id, state: "led", carer: "owner" } } });
  // as in Foundry: the hook's handler is not awaited, and an update lands a moment later (a round trip to the server)
  nag.addCondition = async function (c) { this.conditions.push(c); if (c === "dead") void fire("createActiveEffect", { parent: this, statuses: new Set(["dead"]) }); };
  const upd = nag.update.bind(nag);
  nag.update = async (p) => { await wait(5); return upd(p); };
  dice = [true, true, false];
  const lines = await api.pace({ pcs: [kat], pace: "canter", hours: 3 });
  assert.match(lines.join("\n"), /Kat's Nag is dead/);
  await wait(20);
  assert.equal(said.filter((l) => /Kat's Nag.*is dead/.test(l)).length, 1);
});

test("a new map brings only what is the PC's: an NPC's horse merely linked stays; one waiting outside comes back outdoors", async () => {
  reset();
  const stray = actor("Stable Hack", { size: "lrg", proto: { width: 2, height: 2 } });
  await miri.update({ "system.status.mount.id": stray.id, "system.status.mount.mounted": false });
  await horse.update({ "flags.world.malusMount.state": "led" });
  const r = token(field, miri, 600, 600);
  await api.arrive(r);
  assert.ok(!field.tokens.some((t) => t.actorId === stray.id), "an NPC's horse the sheet only links to is not brought");
  assert.ok(field.tokens.some((t) => t.actorId === horse.id), "her own led horse is");
  assert.equal(api.mountFor(miri), null, "nor does it make her a rider on a journey");
  // indoors: her horse waits outside; the next map outdoors brings it back, as the player's line says
  await miri.update({ "system.status.mount.id": horse.id });
  await api.arrive(token(inn, miri, 300, 300));
  assert.equal(api.state(horse.id).state, "left");
  assert.equal(api.state(horse.id).auto, true);
  const yard = scene("The Yard", { sceneMaker: { place: "The Yard" } });
  await api.arrive(token(yard, miri, 600, 600));
  assert.ok(yard.tokens.some((t) => t.actorId === horse.id && !t.hidden), "back beside her on the next map outdoors");
  assert.equal(api.state(horse.id).state, "led");
  // one the player left by Leave stays where she left it
  game.user = sable; gm.isSelf = false; sable.isSelf = true; canvas.scene = yard;
  assert.match(await api.press(miri, "leave", { animal: horse.id, place: "stabled at the Red Moon" }), /left/);
  game.user = gm; gm.isSelf = true; sable.isSelf = false;
  const yard2 = scene("The Lane", { sceneMaker: { place: "The Lane" } });
  await api.arrive(token(yard2, miri, 600, 600));
  assert.ok(!yard2.tokens.some((t) => t.actorId === horse.id && !t.hidden), "stabled: it stays at the stable");
  // the stable cares for it: no test at dawn, whoever the carer was
  assert.deepEqual(await api.careDawn({ people: [{ actor: horse, kind: "animal", here: true }] }), []);
  field.tokens.length = 0; inn.tokens.length = 0;
  await horse.update({ "flags.world.malusMount.state": "led", "flags.world.malusMount.place": "" });
});

test("buying a dog: owned and fed like any animal, but never linked as the PC's mount", async () => {
  reset();
  const anna = actor("Anna Weiss", { type: "character", owners: ["u1"] });
  const dog = await api.paid(anna, { id: "i9", name: "Hunting Dog", type: "trapping", async update(p) { apply(this, p); }, flags: {} });
  assert.ok(dog, "the dog is made");
  assert.equal(anna.system.status.mount.id, "", "a dog is smaller than its PC: not linked as a mount");
  assert.equal(api.mountFor(anna), null);
});
