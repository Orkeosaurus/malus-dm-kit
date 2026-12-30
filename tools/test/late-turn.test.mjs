// Fortune on an attack whose turn has passed (practice fight night, issue #169): malus-narrator/late-spend.js (the rule and
// the mark on the roll's card) and the engine's glue on a small Foundry (fight-settle.js onResult and onFailedShot,
// fight-attack.js onHandler, fight-luck.js turnBack). The system's own reroll is a stand-in here: a new card whose test names
// the one before (context.previousMessage), as WFRP4e 10.1.2 makes it; the PC step proves it.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
await import(MOD("fight.js"));
const L = await import(MOD("late-spend.js"));
const { onResult, onFailedShot } = await import(MOD("fight-settle.js"));
const { onHandler } = await import(MOD("fight-attack.js"));
const { recs, hasActed } = await import(MOD("fight-table.js"));

// ---------- the rule ----------
const mark = (more = {}) => ({ combat: "c1", round: 5, who: "cbG", until: 20_000, fortune: 2, corruption: 0, used: {}, ...more });

test("turnPassed: open while the tracker stands on the turn, and to `until` once it has moved on; shut at that turn's next coming or the fight's end", () => {
  assert.equal(L.turnPassed(mark(), { round: 5, who: "cbG" }, 90_000), false, "the same turn, however long it takes");
  assert.equal(L.turnPassed(mark(), { round: 5, who: "cbT" }, 19_000), false, "code moves the tracker within a second of a told miss: the player still has their moment");
  assert.equal(L.turnPassed(mark(), { round: 5, who: "cbT" }, 21_000), true);
  assert.equal(L.turnPassed(mark(), { round: 6, who: "cbG" }, 19_000), true, "their next turn has come: never late in it");
  assert.equal(L.turnPassed(mark(), null, 19_000), true, "the fight is over");
  assert.equal(L.turnPassed(null, null), false, "a roll without the mark (no fight, a defence) is never late by this");
});

test("lateAttack: a reroll is judged by the roll before it, a +1 SL by the card's own mark, the other side's reroll never", () => {
  const passed = { mark: mark(), passed: true }, open = { mark: mark(), passed: false };
  assert.deepEqual(L.lateAttack({ prev: passed, used: { reroll: true, SL: true } }), { mark: mark(), what: "reroll" });
  assert.equal(L.lateAttack({ prev: open, used: { reroll: true, SL: true } }), null, "in time");
  assert.deepEqual(L.lateAttack({ own: passed, used: { SL: true } }), { mark: mark(), what: "+1 SL" });
  assert.equal(L.lateAttack({ own: passed, used: {} }), null, "a nemesis rolls his defence again: this side spent nothing");
  const after = { mark: mark({ used: { reroll: true, SL: true } }), passed: true };
  assert.equal(L.lateAttack({ own: after, prev: passed, used: { reroll: true, SL: true } }), null, "an earlier reroll, told in its time");
  assert.equal(L.lateAttack({}), null);
});

test("the words: what is late, and what comes back", () => {
  assert.deepEqual(L.lateSpend({ turn: true, kind: "fortune" }), { fortune: 1, words: L.TURN_PASSED });
  assert.deepEqual(L.lateSpend({ turn: true, kind: "dark deal" }), { corruption: -1, words: L.TURN_PASSED_DARK });
  assert.match(L.TURN_PASSED, /^Too late: the turn that attack was made in has passed.*Your Fortune point is back\.$/);
  assert.match(L.lateFact({ pc: "Gundrik", turn: true }), /Gundrik's Fortune reroll came after the turn that attack was made in had passed: nothing changed, the point is back\. Nothing to do\.$/);
});

// ---------- the engine ----------
function world({ fortune = 2, ranged = false } = {}) {
  const said = [], posts = [], facts = [], updates = [];
  const scene = { id: "s1", name: "The Yard", active: true, getFlag: () => undefined, flags: {} };
  const actor = (name, type, more = {}) => {
    const a = { id: name, uuid: `Actor.${name}`, name, type, flags: {}, statuses: new Set(), effects: [], itemTypes: {}, items: new Map(), prototypeToken: { name },
      system: { status: { wounds: { value: 12, max: 12 }, fortune: { value: 0 }, corruption: { value: 0 }, advantage: { value: 0 } }, characteristics: { t: { bonus: 3 }, ws: { value: 40 } } },
      getFlag: () => undefined, hasCondition: () => undefined, testUserPermission: (u) => u.id === "u1", isOpposing: false,
      modifyAdvantage: async () => {}, clearOpposed: async () => { a.flags.oppose = null; }, applyDamage: async () => { updates.push([name, "damage"]); a.system.status.wounds.value -= 4; return "<p>4 Wounds</p>"; },
      async update(ch) { updates.push([name, ch]); for (const [k, v] of Object.entries(ch)) { const m = /^system\.status\.(\w+)\.value$/.exec(k); if (m) a.system.status[m[1]].value = v; } },
      ...more };
    return a;
  };
  const pc = actor("Gundrik", "character"), foe = actor("Troll", "creature");
  pc.system.status.fortune.value = fortune;
  const toks = [["tG", pc], ["tT", foe]].map(([id, a]) => ({ id, name: a.name, actor: a, actorId: a.id, parent: scene, x: 0, y: 0 }));
  scene.tokens = { contents: toks, get: (id) => toks.find((t) => t.id === id), [Symbol.iterator]: () => toks[Symbol.iterator]() };
  const turns = [{ id: "cbG", tokenId: "tG", name: "Gundrik", actor: pc }, { id: "cbT", tokenId: "tT", name: "Troll", actor: foe }];
  const combat = { id: "c1", started: true, active: true, scene, round: 5, turn: 0, turns, combatants: turns, flags: {}, getFlag: () => undefined,
    get combatant() { return turns[this.turn]; }, async nextTurn() { this.turn++; if (this.turn >= turns.length) { this.turn = 0; this.round++; } } };
  const messages = [];
  const users = [{ id: "u1", name: "Bo", isGM: false, active: true }, { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true }];
  users.contents = users;
  globalThis.game = { user: users[1], users, combats: Object.assign([combat], { get: (id) => (id === "c1" && combat.on !== false ? combat : null) }),
    scenes: { active: scene, get: (id) => (id === "s1" ? scene : null) }, actors: { get: (id) => [pc, foe].find((a) => a.id === id) },
    messages: { contents: messages, get: (id) => messages.find((m) => m.id === id) ?? null },
    settings: { get: (s, k) => (k === "automaticSuccess" ? 5 : k === "automaticFailure" ? 96 : true) }, i18n: { localize: (k) => k }, socket: { emit() {} } };
  globalThis.fetch = async (url, o) => { said.push(JSON.parse(o.body)); return { json: async () => ({ blow: "dm" }) }; };
  globalThis.ChatMessage = { create: async (d) => { posts.push(d); return d; } };
  globalThis.DMHelperWatch = { say: (line) => facts.push(line), hold() {} };
  globalThis.Hooks = { callAll() {}, on() {}, once() {} };
  globalThis.fromUuidSync = () => null;
  const card = (id, type, system) => {
    const m = { id, type, system, flags: {}, timestamp: Date.now(),
      async setFlag(s, k, v) { (m.flags[s] ??= {})[k] = structuredClone(v); }, getFlag: (s, k) => m.flags[s]?.[k] };
    messages.push(m);
    return m;
  };
  const weapon = { type: "weapon", name: ranged ? "Crossbow" : "Axe", uuid: "I.w", system: { isRanged: ranged, isMelee: !ranged, properties: { qualities: {}, flaws: {} } } };
  const targets = [{ token: "tT", scene: "s1" }];
  // a roll's card; prev: the card it rolls again
  const roll = (id, { hit, prev = null, used = {} }) => {
    const t = { item: weapon, actor: pc, result: { roll: hit ? 20 : 92, target: 42, SL: hit ? 2 : -5, outcome: hit ? "success" : "failure" }, failed: !hit, preData: { options: {} },
      fortuneUsed: { reroll: false, SL: false, ...used }, context: { messageId: id, speaker: { token: "tG", scene: "s1", alias: "Gundrik" }, targets, ...(prev ? { previousMessage: prev } : {}) } };
    t.message = card(id, "test", { test: t });
    return t;
  };
  const defence = { item: null, skill: { name: "Dodge" }, actor: foe, result: { roll: 50, target: 30, SL: -2, outcome: "failure" }, failed: true, fortuneUsed: {}, context: { messageId: "d1", speaker: { token: "tT", scene: "s1", alias: "Troll" } } };
  const handler = (id, A) => card(id, "handler", { opposedData: { messageId: id }, opposedHandler: { target: toks[1], attackerTest: A, data: {}, async resolveUnopposed() { updates.push(["unopposed", id]); } } });
  let n = 0;
  const result = (hid, A) => card(`r${++n}`, "opposed", { handlerId: hid, async updateResultMessage(h) { this.html = h; },
    opposedTest: { attackerTest: A, defenderTest: defence, result: { winner: A.failed ? "defender" : "attacker", differenceSL: 3, ...(A.failed ? {} : { damage: { value: 7 }, hitloc: { value: "body" } }) } } });
  recs.clear();
  const spendOne = () => { pc.system.status.fortune.value--; };
  return { said, posts, facts, updates, scene, pc, foe, combat, messages, roll, handler, result, card, defence, spendOne };
}
const flagsOf = (m) => m.flags["malus-narrator"] ?? {};
const longAgo = (m) => { flagsOf(m).turn.until = Date.now() - 60_000; };

test("a miss is marked with its turn, and a reroll in its time is fought as ever", async () => {
  const w = world();
  const A = w.roll("a1", { hit: false });
  w.handler("h1", A);
  await onResult(w.result("h1", A));
  assert.equal(w.said.length, 1);
  const m = flagsOf(A.message).turn;
  assert.deepEqual([m.combat, m.round, m.who, m.fortune, m.used], ["c1", 5, "cbG", 2, { reroll: false, SL: false }]);
  await w.combat.nextTurn();   // code moved on at once: the player still has their moment
  w.spendOne();
  const B = w.roll("a2", { hit: true, prev: "a1", used: { reroll: true, SL: true } });
  assert.equal(L.lateTurn(B), null);
  await onResult(w.result("h1", B));
  assert.equal(w.said.length, 2, "the reroll's hit is told");
  assert.deepEqual(w.updates.filter((u) => u[1] === "damage"), [["Troll", "damage"]]);
  assert.equal(w.pc.system.status.fortune.value, 1, "spent");
});

test("a player's own attack, told on their own turn, is their Action this Round; a blow of theirs on another's turn is not (#173)", async () => {
  for (const ranged of [false, true]) for (const [turn, made] of [[0, true], [1, false]]) {
    const w = world({ ranged });
    w.combat.id = `c-${ranged}-${turn}`;   // what is noted is kept by the fight and the Round
    w.combat.turn = turn;
    const id = `own-${turn}`, A = w.roll(id, { hit: false });
    if (ranged) await onFailedShot({ type: "text", content: "OPPOSED.FailedRanged", flags: { "dice-so-nice": { linkedTo: id } } });
    else { w.handler("h1", A); await onResult(w.result("h1", A)); }
    assert.equal(w.said.length > 0, true);
    assert.equal(hasActed(w.combat, "tG", 5), made, `${ranged ? "a shot" : "a blow"}, turn ${turn}`);
  }
});

test("the night's case: Reroll pressed in the next round changes nothing, costs nothing and tells no turn", async () => {
  const w = world();
  const A = w.roll("a1", { hit: false });
  w.handler("h1", A);
  await onResult(w.result("h1", A));
  w.combat.round = 6;          // the troll and another had their turns: Gundrik's round 6
  w.spendOne();
  const B = w.roll("a2", { hit: true, prev: "a1", used: { reroll: true, SL: true } });
  assert.equal(L.settledTest(B), true, "panel.js: no roll for the DM, and the new turn's Attack button stays");
  const r = w.result("h1", B);
  await onResult(r);
  assert.equal(w.said.length, 1, "no turn for the DM");
  assert.deepEqual(w.updates.filter((u) => u[1] === "damage"), [], "nobody is hurt");
  assert.equal(w.pc.system.status.fortune.value, 2, "the point is back");
  assert.equal(flagsOf(r).fight.state, "late");
  assert.match(r.system.html, /has passed/);
  assert.equal(w.posts.length, 1);
  assert.match(w.posts[0].content, /Too late: the turn that attack was made in has passed/);
  assert.deepEqual(w.posts[0].whisper, ["u1"], "their player alone");
  assert.match(w.facts[0], /Gundrik's Fortune reroll came after the turn/);
  assert.equal(w.combat.turn, 0, "still Gundrik's turn");
  // the reroll's own card is as late: a Dark Deal on it is given back too
  assert.equal(L.spendShut(B.message), "turn");
  w.pc.system.status.corruption.value = 1;
  const C = w.roll("a3", { hit: true, prev: "a2", used: { reroll: true, SL: true } });
  await onResult(w.result("h1", C));
  assert.equal(w.said.length, 1);
  assert.equal(w.pc.system.status.corruption.value, 0);
  assert.equal(w.pc.system.status.fortune.value, 2, "no Fortune for a Dark Deal");
  assert.match(w.posts[1].content, /The Corruption point is taken back/);
});

test("a +1 SL on the old card is late too, and a point spent elsewhere meanwhile stays spent", async () => {
  const w = world({ fortune: 3 });
  const A = w.roll("a1", { hit: false });
  w.handler("h1", A);
  await onResult(w.result("h1", A));
  await w.combat.nextTurn();
  longAgo(A.message);
  w.spendOne();                // on a defence in the troll's turn
  A.fortuneUsed.SL = true;     // the system changes the same card
  w.spendOne();
  await onResult(w.result("h1", A));
  assert.equal(w.said.length, 1);
  assert.equal(w.pc.system.status.fortune.value, 2, "the late point back, the other spent");
  assert.match(w.facts[0], /\+1 SL came after the turn/);
});

test("the other side's reroll (a nemesis's Fortune) is no late spend of the PC's", async () => {
  const w = world();
  const A = w.roll("a1", { hit: false });
  w.handler("h1", A);
  await onResult(w.result("h1", A));
  w.combat.round = 6;
  await onResult(w.result("h1", A));
  assert.equal(w.facts.length, 0);
  assert.equal(w.said.length, 2, "a new result of the same attack is told as ever");
});

test("a failed shot: its reroll in a later turn is given back, whether it hits or misses again", async () => {
  const w = world({ ranged: true });
  const A = w.roll("s1", { hit: false });
  const failed = (id) => ({ type: "text", content: "OPPOSED.FailedRanged", flags: { "dice-so-nice": { linkedTo: id } } });
  await onFailedShot(failed("s1"));
  assert.equal(w.said.length, 1);
  assert.deepEqual([flagsOf(A.message).turn.round, flagsOf(A.message).turn.who], [5, "cbG"]);
  w.combat.round = 6;
  w.spendOne();
  w.roll("s2", { hit: false, prev: "s1", used: { reroll: true, SL: true } });
  await onFailedShot(failed("s2"));
  assert.equal(w.said.length, 1, "the second miss is told nobody");
  assert.equal(w.pc.system.status.fortune.value, 2);
  w.spendOne();
  const C = w.roll("s3", { hit: true, prev: "s1", used: { reroll: true, SL: true } });
  const h = w.handler("h3", C);
  w.foe.flags.oppose = { opposeMessageId: "h3" };
  await onHandler(h);
  assert.equal(w.foe.flags.oppose, null, "the foe waits for no defence");
  assert.deepEqual([flagsOf(h).fight.state, recs.get("h3").applied], ["dropped", true]);
  assert.equal(w.said.length, 1);
  assert.equal(w.pc.system.status.fortune.value, 2);
  assert.deepEqual(w.updates.filter((u) => u[0] === "unopposed"), []);
});

test("a hit of the PC's own is applied and done: its card takes no more Fortune, unless it was at several foes", async () => {
  const w = world();
  const A = w.roll("a1", { hit: true });
  w.handler("h1", A);
  await onResult(w.result("h1", A));
  assert.equal(L.spendShut(A.message), "landed");
  const two = world(), B = two.roll("a1", { hit: true });
  B.context.targets.push({ token: "tG", scene: "s1" });
  two.handler("h1", B);
  await onResult(two.result("h1", B));
  assert.equal(L.spendShut(B.message), null, "at two foes: the other may still be to come");
});

test("a shot that went astray into the melee is marked with its turn too", async () => {
  const w = world({ ranged: true });
  const A = w.roll("st1", { hit: false });
  A.result.roll = 50; A.result.target = 42;                   // 50 against 42 with the -20: 62 without it
  A.preData.options.engagedModifier = -20;
  const other = { ...w.foe, id: "Rat", uuid: "Actor.Rat", name: "Rat" };
  w.scene.tokens.contents.push({ id: "tR", name: "Rat", actor: other, actorId: "Rat", parent: w.scene, x: 0, y: 0 });
  let strayed = 0;
  w.pc.setupWeapon = async () => ({ preData: { options: {} }, context: {}, async roll() { strayed++; } });
  globalThis.MalusNPC = { engagedWith: () => [w.scene.tokens.contents.at(-1)], isGone: () => false, isDown: () => false };
  try { await onFailedShot({ type: "text", content: "OPPOSED.FailedRanged", flags: { "dice-so-nice": { linkedTo: "st1" } } }); } finally { delete globalThis.MalusNPC; }
  assert.equal(strayed, 1, "it hit the rat");
  assert.equal(w.said.length, 0, "the stray hit's own card tells it");
  assert.deepEqual([flagsOf(A.message).turn?.round, flagsOf(A.message).turn?.who], [5, "cbG"]);
});

test("a card whose speaker names no scene: a miss, a shot or a blow, is marked and is their Action all the same", async () => {
  for (const ranged of [false, true]) {
    const w = world({ ranged });
    w.combat.id = `c-noscene-${ranged}`;
    globalThis.game.combats.get = (id) => (id === w.combat.id ? w.combat : null);
    const id = `ns-${ranged}`, A = w.roll(id, { hit: false });
    A.context.speaker = { actor: "Gundrik", token: "tG", alias: "Gundrik" };
    if (ranged) await onFailedShot({ type: "text", content: "OPPOSED.FailedRanged", flags: { "dice-so-nice": { linkedTo: id } } });
    else { w.handler("h1", A); await onResult(w.result("h1", A)); }
    assert.deepEqual([flagsOf(A.message).turn?.round, flagsOf(A.message).turn?.who], [5, "cbG"], `ranged ${ranged}`);
    assert.equal(hasActed(w.combat, "tG", 5), true, `ranged ${ranged}`);
  }
});

test("spendShut: a landed hit, a passed turn or a roll at nobody closes the card's spends; any other is open", () => {
  const w = world();
  const card = (f) => ({ flags: { "malus-narrator": f } });
  assert.equal(L.spendShut(card({ landed: { at: 1 } })), "landed");
  assert.equal(L.spendShut(card({ turn: mark({ until: 0 }) })), null, "the tracker stands on that turn still");
  w.combat.turn = 1;
  assert.equal(L.spendShut(card({ turn: mark({ until: 0 }) })), "turn");
  assert.equal(L.spendShut(card({ turn: mark({ until: Date.now() + 5000 }) })), null);
  w.combat.on = false;
  assert.equal(L.spendShut(card({ turn: mark({ until: Date.now() + 5000 }) })), "turn");
  assert.equal(L.spendShut(card({ nobody: { combat: "c1" } })), "nobody");
  assert.equal(L.spendShut(card({ nobody: null })), null);
  assert.equal(L.spendShut({ flags: {} }), null);
  assert.equal(L.spendShut(null), null);
});
