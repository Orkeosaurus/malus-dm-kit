// Tests for Psychology's Foundry half (issue #91): malus-narrator/psych.js on a mocked Foundry and a mocked test
// engine: a fight's start (the warning before any test, a PC's test owed, an NPC's rolled, one sting for two
// Terrors, none for a Fear, nothing from a hidden or a held token), a Terror's Broken and the Fear after it, the DM's
// line (hold, free, a hidden source refused), the system's whisper dropped, the -1 SL never taken twice, an afraid
// NPC's Move tested first. Run: node --test tools/test/*.test.mjs
// The real check is the PC step (dm-kit/build-test/psychology/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

let HOOKS, CHAT, SENT, ORDER, FX, GIVEN, HANDLERS, NEXT;
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } }
let n = 0;
// as Foundry keeps what it is given: a key with a dot in it is a path
const paths = (v) => { if (!v || typeof v !== "object" || Array.isArray(v)) return v; const out = {};
  for (const [k, x] of Object.entries(v)) { const p = k.split("."), last = p.pop(); let o = out; for (const q of p) o = o[q] ??= {}; o[last] = paths(x); } return out; };
function actor(o) {
  const a = { type: "npc", flags: {}, conditions: {}, sizeNum: 3, ...o };
  a.uuid = `Actor.${a.id}`;
  a.items = new Coll(...(o.items ?? []));
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.testUserPermission = (u) => (a.owners ?? []).includes(u.id);
  a.hasCondition = (id) => (a.conditions[id] ? { conditionValue: a.conditions[id] } : null);
  a.addCondition = async (id, v = 1) => { a.conditions[id] = (a.conditions[id] ?? 0) + v; };
  a.createEmbeddedDocuments = async (kind, list) => list.map((d) => {
    const it = { ...d, id: `i${++n}`, parent: a }; a.items.push(it); ORDER.push(`item:${a.name}`); return it; });
  return a;
}
const trait = (name, value) => ({ id: `t${++n}`, type: "trait", name, system: { specification: { value } } });
function token(o) {
  const t = { x: 0, y: 0, width: 1, height: 1, disposition: -1, hidden: false, flags: {}, actorId: o.actor.id, ...o };
  t.getFlag = (s, k) => t.flags?.[s]?.[k];
  t.setFlag = async (s, k, v) => { (t.flags[s] ??= {})[k] = v; };
  t.unsetFlag = async (s, k) => { delete t.flags?.[s]?.[k]; };
  t.actor.token = t;
  return t;
}
async function world() {
  HOOKS = {}; CHAT = []; SENT = []; ORDER = []; FX = []; GIVEN = []; HANDLERS = {}; NEXT = {};
  const users = new Coll({ id: "uG", name: "Gamemaster", isGM: true, active: true }, { id: "uS", name: "Sable", isGM: false, active: true },
    { id: "uR", name: "Riki", isGM: false, active: false });
  const miri = actor({ id: "aM", name: "Miri Starling", type: "character", owners: ["uS"] });
  const lam = actor({ id: "aL", name: "Lambert Georgroch", type: "character", owners: ["uR"] });
  const troll = actor({ id: "aT", name: "Troll", sizeNum: 4, items: [trait("Fear", "2")] });
  const thing = actor({ id: "aW", name: "Wight", items: [trait("Terror", "3")] });
  const ghoul = actor({ id: "aH", name: "Ghoul", items: [trait("Terror", "1")] });
  const gob = actor({ id: "aG", name: "Goblin", sizeNum: 3 });
  const scene = { id: "s1", name: "Yard", flags: {}, grid: { size: 100, distance: 2 } };
  scene.getFlag = (s, k) => scene.flags?.[s]?.[k];
  scene.setFlag = async (s, k, v) => { (scene.flags[s] ??= {})[k] = paths(JSON.parse(JSON.stringify(v))); };
  scene.unsetFlag = async (s, k) => { delete scene.flags?.[s]?.[k]; };
  scene.tokens = new Coll(
    token({ id: "tM", name: "Miri", actor: miri, disposition: 1, x: 0, parent: scene }),
    token({ id: "tL", name: "Lambert", actor: lam, disposition: 1, x: 100, parent: scene }),
    token({ id: "tT", name: "Troll", actor: troll, x: 1000, parent: scene, width: 2, height: 2 }),
    token({ id: "tW", name: "Wight", actor: thing, x: 1500, parent: scene }),
    token({ id: "tH", name: "Ghoul", actor: ghoul, x: 1600, parent: scene }),
    token({ id: "tG", name: "Goblin 1", actor: gob, x: 600, parent: scene }));
  const combat = { id: "c1", round: 1, started: true, scene, flags: {}, getFlag: () => null,
    combatants: new Coll(...scene.tokens.map((t) => ({ id: `cb${t.id}`, tokenId: t.id, name: t.name }))) };
  globalThis.game = {
    user: users.get("uG"), users, actors: new Coll(miri, lam, troll, thing, ghoul, gob), combats: new Coll(combat),
    scenes: Object.assign(new Coll(scene), { active: scene }), settings: { get: () => "" },
    socket: { emit: () => {}, on: () => {} },
    wfrp4e: { config: { systemItems: { fear: { name: "Fear", type: "extendedTest", system: { SL: { current: 0, target: 1 } }, flags: { wfrp4e: {} } } } } },
  };
  globalThis.foundry = { utils: { duplicate: (o) => JSON.parse(JSON.stringify(o)),
    setProperty: (o, k, v) => { const ks = k.split("."); let c = o; for (const p of ks.slice(0, -1)) c = (c[p] ??= {}); c[ks.at(-1)] = v; } } };
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); } };
  globalThis.ChatMessage = { create: async (d) => { CHAT.push(d); ORDER.push("warning"); } };
  globalThis.fetch = async (url, o) => { SENT.push(JSON.parse(o.body)); return { ok: true }; };
  globalThis.MalusEffects = { terror: (td) => { FX.push(`effect:${td.name}`); ORDER.push("effect"); }, sting: () => { FX.push("sting"); ORDER.push("sting"); } };
  // the test engine: a PC's test is owed (an away player's is "away"), an NPC's is rolled with NEXT[<actor name>]
  const away = (a) => a.type === "character" && !users.some((u) => u.active && (a.owners ?? []).includes(u.id));
  const roll = (a, spec) => {
    const r = NEXT[a.name] ?? { ok: true, sl: 1 };
    if (spec.extended && r.ok) { const i = a.items.findIndex((x) => x.id === spec.extended); if (i >= 0) a.items.splice(i, 1); }
    return { state: "rolled", result: { roll: 30, target: 40, ...r } };
  };
  globalThis.MalusTests = {
    playerAway: away, windowOf: (a) => users.find((u) => u.active && (a.owners ?? []).includes(u.id)) ?? null,
    onResult: (name, f) => { HANDLERS[name] = f; },
    giveTest: async (a, spec) => {
      GIVEN.push({ who: a.name, ...spec }); ORDER.push(`test:${a.name}`);
      if (a.type === "character") return away(a) ? { state: "away" } : { state: "owed", id: `o${GIVEN.length}` };
      return roll(a, spec);
    },
    rollNPC: async (a, spec) => roll(a, spec),
  };
  const P = await import(`${MOD("psych.js")}?w=${++n}`);
  P.initPsych();
  globalThis.MalusPsych.quiet = true;
  return { P, scene, combat, miri, lam, troll, thing, gob, tok: (id) => scene.tokens.get(id) };
}

test("a fight's start: the warning first, a PC's test owed, an away PC named, an NPC rolled, the Size Fear too", async () => {
  const w = await world();
  w.tok("tW").hidden = true; w.tok("tH").hidden = true;
  const part = await w.P.fightStart(w.combat, w.scene);
  assert.match(part, /^ Fear and Terror, started by code: Fear 2, Troll: Miri tests Cool; Lambert not tested \(no player of theirs in the game\)\./);
  assert.equal(CHAT.length, 1);
  assert.match(CHAT[0].content, /Troll causes Fear 2: an Extended Cool Test to 2 SL/);
  assert.equal(CHAT[0].flags["malus-narrator"].machine, true);
  assert.ok(ORDER.indexOf("warning") < ORDER.indexOf("test:Miri Starling"));
  assert.deepEqual(FX, [], "a Fear has no effect and no sting");
  const fear = w.miri.items.find((i) => i.type === "extendedTest");
  assert.equal(fear.system.SL.target, 2);
  assert.equal(fear.flags.wfrp4e.fearName, "Troll");
  assert.equal(fear.flags["malus-narrator"].fearKind, "actor:aT");
  assert.equal(GIVEN[0].extended, fear.id);
  assert.equal(GIVEN[0].scope, "combat:c1");
  assert.equal(w.lam.items.length, 0, "an away PC gets nothing on the sheet");
  assert.doesNotMatch(part, /Wight|Ghoul/, "a hidden token starts nothing and is not named");
  // a second start for the same kind: nobody is started twice, no second warning
  const again = await w.P.fightStart(w.combat, w.scene, [{ tokenId: "tT" }]);
  assert.equal(CHAT.length, 1);
  assert.doesNotMatch(again, /Miri tests/);
});

test("a Fear overcome is not tested again in that encounter", async () => {
  const w = await world();
  w.tok("tW").hidden = true; w.tok("tH").hidden = true;
  await w.P.fightStart(w.combat, w.scene);
  const i = w.miri.items.findIndex((x) => x.type === "extendedTest"), [fear] = w.miri.items.splice(i, 1);
  fear.system.SL.current = 2;
  for (const f of [HOOKS.deleteItem].flat()) f(fear);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(w.P.facts(w.tok("tM")).overcame, ["actor:aT"]);
  assert.doesNotMatch(await w.P.fightStart(w.combat, w.scene), /Miri tests/);
});

test("a vehicle has no mind and no Fear of its own Size: it tests nothing and starts nothing (PC step of #129)", async () => {
  const w = await world();
  w.tok("tH").hidden = true; w.tok("tT").hidden = true;
  const cart = actor({ id: "aC", name: "Cart", type: "vehicle", sizeNum: 5 }), wagon = actor({ id: "aV", name: "War Wagon", type: "vehicle", sizeNum: 6 });
  w.scene.tokens.push(token({ id: "tC", name: "Cart", actor: cart, disposition: 1, x: 300, parent: w.scene }),
    token({ id: "tV", name: "War Wagon", actor: wagon, disposition: -1, x: 800, parent: w.scene }));
  w.combat.combatants.push({ id: "cbC", tokenId: "tC", name: "Cart" }, { id: "cbV", tokenId: "tV", name: "War Wagon" });
  const part = await w.P.fightStart(w.combat, w.scene);
  assert.match(part, /Terror 3, Wight: Miri tests/, "the Wight's Terror still starts for the living");
  assert.doesNotMatch(part, /Cart|War Wagon/, part);
  assert.ok(!GIVEN.some((g) => /Cart|Wagon/.test(g.who)), "no test is asked of a vehicle");
  assert.deepEqual(w.P.sceneFacts(w.scene, w.combat).map((f) => f.id).filter((i) => i === "tC" || i === "tV"), []);
});

test("two Terrors at once: one sting, an effect on each creature, the Terror's test and no Fear until it is rolled", async () => {
  const w = await world();
  w.tok("tT").hidden = true;
  const part = await w.P.fightStart(w.combat, w.scene);
  assert.deepEqual(FX.filter((f) => f === "sting").length, 1);
  assert.deepEqual(FX.filter((f) => f.startsWith("effect:")).sort(), ["effect:Ghoul", "effect:Wight"]);
  assert.ok(ORDER.indexOf("warning") < ORDER.indexOf("effect") && ORDER.lastIndexOf("sting") < ORDER.indexOf("test:Miri Starling"));
  assert.match(part, /Terror 3, Wight: Miri tests Cool/);
  assert.equal(w.miri.items.length, 0);
  const t = GIVEN.find((g) => g.who === "Miri Starling" && g.asker === "terror");
  assert.equal(t.skill, "Cool");
  // the player rolls it: a fail at -2 SL is Broken 5, then the Fear 3 with the name
  const said = await HANDLERS.terror({ entry: { name: "Miri Starling", data: t.data, scope: t.scope }, actor: w.miri, result: { ok: false, sl: -2 } });
  assert.equal(w.miri.conditions.broken, 5);
  assert.match(said, /Miri: Broken 5\./);
  assert.match(said, /Sable/);
  assert.match(said, /Then Fear 3 of Wight: its own Cool Test is owed\./);
  assert.equal(w.miri.items.find((i) => i.type === "extendedTest").flags.wfrp4e.fearName, "Wight");
});

test("a passed Terror gives no Broken and still the Fear; an NPC's is rolled in the open with its limit told", async () => {
  const w = await world();
  const said = await HANDLERS.terror({ entry: { name: "Miri Starling", data: { rating: 3, sourceName: "Wight", sourceKind: "actor:aW", sceneId: "s1" } }, actor: w.miri, result: { ok: true, sl: 1 } });
  assert.equal(w.miri.conditions.broken, undefined);
  assert.match(said, /held against the Terror: no Broken\. Then Fear 3 of Wight/);
  // the party's side causes it: "> Do: terror 2, Miri, on Goblin 1"
  NEXT.Goblin = { ok: false, sl: -1 };
  const r = await w.P.line({ kind: "terror", rating: 2, source: "Miri", on: ["Goblin 1"] }, { scene: w.scene });
  assert.match(r, /^ok: Terror 2, Miri: /);
  assert.equal(w.gob.conditions.broken, 3);
  assert.match(r, /Goblin 1: Broken 3\./);
  assert.equal(w.gob.items.filter((i) => i.type === "extendedTest").length, 1, "the Fear stays: its own test failed too");
});

test("the DM's line: hold and free, a hidden source refused, free words sting with no effect", async () => {
  const w = await world();
  assert.match(await w.P.line({ op: "hold", source: "Wight" }, { scene: w.scene }), /^ok: Wight held/);
  assert.equal(w.tok("tW").flags.world.malusFearHold, true);
  w.tok("tT").hidden = true; w.tok("tH").hidden = true;
  assert.equal(await w.P.fightStart(w.combat, w.scene), "", "a held token starts nothing");
  assert.match(await w.P.line({ op: "free", source: "Wight" }, { scene: w.scene }), /^ok: Wight is free/);
  assert.match(await w.P.line({ kind: "fear", rating: 2, source: "Troll" }, { scene: w.scene }), /^refused: "Troll" is hidden/);
  assert.match(await w.P.line({ kind: "fear", rating: 2, source: "Nobody", on: ["Bob"] }, { scene: w.scene }), /^failed: no token "Bob"/);
  const r = await w.P.line({ kind: "terror", rating: 2, source: "the thing in the well", on: ["Miri"] }, { scene: w.scene });
  assert.match(r, /^ok: Terror 2, the thing in the well: Miri tests Cool\./);
  assert.deepEqual(FX, ["sting"]);
  assert.match(CHAT.at(-1).content, /The thing in the well causes Terror 2/);
});

test("the system's own whisper is dropped; anything else is left", async () => {
  await world();
  const drop = HOOKS.preCreateChatMessage[0];
  assert.equal(drop({ speaker: { alias: "Fear & Terror" }, content: "<p>@Fear[2,Troll]</p>" }), false);
  assert.equal(drop({ speaker: { alias: "Fear & Terror" }, content: "hello" }), true);
  assert.equal(drop({ speaker: { alias: "Miri" }, content: "@Fear[2,Troll]" }), true);
});

test("the -1 SL: not when the system takes it by the name, once for another token of the kind", async () => {
  const w = await world();
  w.gob.items.push({ id: "f1", type: "extendedTest", system: { SL: { current: 0, target: 2 } }, flags: { wfrp4e: { fearName: "Troll" }, "malus-narrator": { fearKind: "actor:aT" } } });
  assert.equal(w.P.slFix(w.gob, w.tok("tT")).sl, 0);
  const other = { id: "tT2", name: "Troll 2", actorId: "aT", actor: w.troll };
  assert.equal(w.P.slFix(w.gob, other).sl, -1);
  const ctx = w.P.withFear(w.gob, { targets: [{ document: other }], fields: { slBonus: 1, modifier: 10 } });
  assert.deepEqual(ctx.fields, { slBonus: 0, modifier: 10 });
  const same = { targets: [{ document: w.tok("tM") }] };
  assert.equal(w.P.withFear(w.gob, same), same, "no Fear of that kind: the context is handed back as it came");
});

test("an afraid NPC sent at what it fears is tested first: a fail refuses the Move, a pass lets it go", async () => {
  const w = await world();
  w.gob.items.push({ id: "f1", type: "extendedTest", system: { SL: { current: 0, target: 2 } }, flags: { wfrp4e: { fearName: "Troll" }, "malus-narrator": { fearKind: "actor:aT" } } });
  NEXT.Goblin = { ok: false, sl: -1 };
  assert.match(await w.P.beforeMove(w.scene, w.tok("tG"), "Troll"), /Goblin 1 fears Troll and failed its Cool Test/);
  NEXT.Goblin = { ok: true, sl: 0 };
  assert.equal(await w.P.beforeMove(w.scene, w.tok("tG"), "Troll"), null);
  assert.equal(await w.P.beforeMove(w.scene, w.tok("tG"), "the gate"), null);
  assert.equal(await w.P.beforeMove(w.scene, w.tok("tM"), "Troll"), null, "never a PC's token");
});

test("Fear's side rules on a move: the source nearer opens an owed Cool Test, a fail is 1 Broken; a PC is never moved", async () => {
  const w = await world();
  w.miri.items.push({ id: "f1", type: "extendedTest", system: { SL: { current: 0, target: 2 } }, flags: { wfrp4e: { fearName: "Troll" }, "malus-narrator": { fearKind: "actor:aT" } } });
  const troll = w.tok("tT");
  const from = { x: 1000, y: 0, w: 200, h: 200 };
  troll.x = 400;
  await w.P.moved(troll, from);
  const g = GIVEN.find((x) => x.asker === "fear-near");
  assert.equal(g.who, "Miri Starling");
  assert.match(globalThis.MalusPsych.lines.at(-1).text, /Troll came closer to Miri, who fears it: Miri owes a Challenging Cool Test/);
  assert.match(await HANDLERS["fear-near"]({ entry: { name: "Miri Starling", data: g.data }, actor: w.miri, result: { ok: false, sl: -1 } }), /Miri: Broken 1\./);
  // the afraid PC's own token dragged nearer: the test opens, the token stays
  const miri = w.tok("tM");
  miri.x = 200;
  await w.P.moved(miri, { x: 0, y: 0, w: 100, h: 100 });
  assert.equal(GIVEN.at(-1).asker, "fear-close");
  assert.equal(miri.x, 200);
  // a covered window's td.x lags a walk: the stored place and the move's own end are what count
  GIVEN.length = 0;
  miri._source = { x: 200, y: 0 }; miri.x = 0;
  await w.P.moved(miri, { x: 0, y: 0, w: 100, h: 100 });
  assert.equal(GIVEN.at(-1)?.asker, "fear-close", "the stored place, not the lagging td.x");
  GIVEN.length = 0;
  miri._source = { x: 0, y: 0 };
  await w.P.moved(miri, { x: 0, y: 0, w: 100, h: 100 }, { x: 200, y: 0, w: 100, h: 100 });
  assert.equal(GIVEN.at(-1)?.asker, "fear-close", "the move's own end");
  delete miri._source; miri.x = 200;
  assert.match(await HANDLERS["fear-close"]({ entry: { name: "Miri Starling", data: GIVEN.at(-1).data }, actor: w.miri, result: { ok: false, sl: -1 } }), /cannot go closer to Troll this turn .* Code did not move the token\./);
});

// spend reminders #99 Build 2: the Resolve mark (resolve-mark.js) on a PC, as a player's click leaves it
const resolveMark = (until) => ({ id: "e1", name: "Resolve: immune to Psychology", flags: { "malus-narrator": { resolveMark: { use: "psych", until, off: [] } } } });

test("immune by Resolve: a start names them and tests nobody else less; no -1 SL and no side rules while it lasts", async () => {
  const w = await world();
  w.tok("tW").hidden = true; w.tok("tH").hidden = true;
  w.miri.effects = [resolveMark(2)];
  const part = await w.P.fightStart(w.combat, w.scene);
  assert.match(part, /Fear 2, Troll: .*Miri is immune until the end of round 2 \(Resolve\)/);
  assert.equal(GIVEN.filter((g) => g.who === "Miri Starling").length, 0, "no test for an immune PC");
  assert.equal(w.miri.items.length, 0, "and no Fear on the sheet");
  // a Fear they already had: no -1 SL from code, no Cool Test when the source comes closer or they go closer
  w.miri.items.push({ id: "f1", type: "extendedTest", system: { SL: { current: 0, target: 2 } }, flags: { wfrp4e: { fearName: "Troll" }, "malus-narrator": { fearKind: "actor:aT" } } });
  assert.equal(w.P.slFix(w.miri, { id: "tT2", name: "Troll 2", actorId: "aT", actor: w.troll, parent: w.scene }).sl, 0);
  GIVEN.length = 0;
  w.tok("tT").x = 400;
  await w.P.moved(w.tok("tT"), { x: 1000, y: 0, w: 200, h: 200 });
  w.tok("tM").x = 200;
  await w.P.moved(w.tok("tM"), { x: 0, y: 0, w: 100, h: 100 });
  assert.deepEqual(GIVEN, [], "no side rule test while immune");
  // the round passes the mark's last: the mark no longer counts (the round end takes it off)
  w.combat.round = 3;
  assert.equal(w.P.slFix(w.miri, { id: "tT2", name: "Troll 2", actorId: "aT", actor: w.troll, parent: w.scene }).sl, -1);
  await w.P.moved(w.tok("tM"), { x: 0, y: 0, w: 100, h: 100 });
  assert.equal(GIVEN.at(-1)?.asker, "fear-close");
  // the mark counts by its own encounter's rounds, not by another one's on this map (the round counter elsewhere, say)
  const own = { id: "cOwn", round: 2, started: true, scene: null, combatants: new Coll() };
  globalThis.game.combats.push(own);
  w.miri.effects = [{ ...resolveMark(2), flags: { "malus-narrator": { resolveMark: { use: "psych", until: 2, off: [], combatId: "cOwn" } } } }];
  assert.equal(w.P.slFix(w.miri, { id: "tT2", name: "Troll 2", actorId: "aT", actor: w.troll, parent: w.scene }).sl, 0, "round 2 of its own: still immune");
  own.round = 3;
  assert.equal(w.P.slFix(w.miri, { id: "tT2", name: "Troll 2", actorId: "aT", actor: w.troll, parent: w.scene }).sl, -1);
});

test("a nerve tested by a shot or a free attack: a PC's Cool Test is owed, an NPC's rolled, and code puts the Broken on", async () => {
  const w = await world();
  const owed = await w.P.nerve(w.tok("tM"), "powder", { by: "Goblin 1", scope: "combat:c1", round: 2 });
  assert.equal(owed, "Miri owes an Average (+20) Cool Test (shot at by Goblin 1 with blackpowder, Core p. 297; a fail is Broken): it is in their player's window.");
  const g = GIVEN.at(-1);
  assert.deepEqual([g.who, g.skill, g.difficulty, g.asker, g.scope], ["Miri Starling", "Cool", "average", "nerve", "combat:c1"]);
  assert.equal(g.why, "shot at by Goblin 1 with blackpowder, Round 2", "a shot in each Round is a test of its own");
  assert.deepEqual(w.miri.conditions, {}, "nothing before the player's roll");
  // the player's roll comes back: a fail at -2 SL is 1 Broken for a shot, 3 for one who fled
  const back = (kind, result) => HANDLERS.nerve({ entry: { name: "Miri Starling", data: { kind } }, actor: w.miri, result });
  assert.equal(await back("powder", { ok: true, sl: 1 }), "Miri held their nerve: no Broken.");
  assert.match(await back("powder", { ok: false, sl: -2 }), /^Miri: Broken 1\..* Ask Sable what we see of Miri \(Rule Zero\)\.$/);
  w.miri.conditions = {};
  assert.match(await back("fled", { ok: false, sl: -2 }), /^Miri: Broken 3\./);
  // NPCs, at once: a pass says nothing
  NEXT.Goblin = { ok: true, sl: 0 };
  assert.equal(await w.P.nerve(w.tok("tG"), "fled", { by: "Miri" }), "");
  NEXT.Goblin = { ok: false, sl: -1, roll: 51, target: 40 };
  assert.match(await w.P.nerve(w.tok("tG"), "fled", { by: "Miri" }), /^Goblin 1's nerve breaks: Challenging \(\+0\) Cool Test, 51 against 40, -1 SL \(hit by Miri while fleeing, Core p\. 165\)\. Goblin 1: Broken 2\./);
  assert.equal(GIVEN.at(-1).difficulty, "challenging");
});

test("who tests no nerve: Unshakable not wounded by the shot, a Construct, a vehicle; an away player's PC is named", async () => {
  const w = await world();
  const before = GIVEN.length, talent = { id: "u1", type: "talent", name: "Unshakable" };
  w.gob.items.push(talent);
  assert.equal(await w.P.nerve(w.tok("tG"), "powder", { by: "Miri" }), null, "Core p. 147: only if wounded by it");
  assert.equal(GIVEN.length, before);
  NEXT.Goblin = { ok: false, sl: -1 };
  assert.match(await w.P.nerve(w.tok("tG"), "powder", { by: "Miri", wounded: true }), /Broken 1/);
  w.thing.items.push(trait("Construct", ""));
  assert.equal(await w.P.nerve(w.tok("tW"), "powder", { by: "Miri", wounded: true }), null, "it has no Willpower and never tests it (Core p. 339)");
  const cart = token({ id: "tC", name: "Cart", actor: actor({ id: "aC", name: "Cart", type: "vehicle" }), parent: w.scene });
  assert.equal(await w.P.nerve(cart, "powder", { by: "Miri", wounded: true }), null);
  assert.match(await w.P.nerve(w.tok("tL"), "powder", { by: "Goblin 1" }), /^Lambert's Average \(\+20\) Cool Test \(shot at by Goblin 1 with blackpowder, Core p\. 297\) was not given: no player of theirs is in the game\.$/);
});
