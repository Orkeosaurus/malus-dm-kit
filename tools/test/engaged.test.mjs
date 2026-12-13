// The Engaged status's hands in Foundry (engaged.js; issue #85 Build 1, brief project-files/briefs/engaged-status.md).
// Foundry is a mock with only what engaged.js, npc.js and party.js touch; the set itself is tested in
// npc-rules.test.mjs and the real check is dm-kit/build-test/engaged/ in the PC step. Seams: syncEngaged (the pass:
// the status follows the record, a hand's click is put back, the setting, a fight that ended), engagedLine (the DM's
// two rulings) and npc.js's engagedWith with the down left out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

function list(xs) {
  const a = [...xs];
  a.get = (id) => a.find((x) => x.id === id);
  return a;
}
function flagged(o, flags = {}) {
  o.flags = flags;
  o.getFlag = (s, k) => o.flags[s]?.[k];
  // as Foundry: an object flag is merged into the one stored, and a "-=key" deletes that key
  o.setFlag = async (s, k, v) => {
    const old = o.flags[s]?.[k], next = old && typeof old === "object" ? { ...old } : {};
    for (const [kk, vv] of Object.entries(v)) { if (kk.startsWith("-=")) delete next[kk.slice(2)]; else next[kk] = vv; }
    o.flags[s] = { ...(o.flags[s] ?? {}), [k]: next };
    return o;
  };
  return o;
}
function actor(id, name, { owners = [], type = "npc" } = {}) {
  const a = flagged({ id, uuid: `Actor.${id}`, name, type, items: [], statuses: new Set(), calls: [],
    testUserPermission: (u) => owners.includes(u.id),
    system: { details: { move: { value: 4 }, size: { value: "avg" } }, status: { wounds: { value: 10, max: 10 }, advantage: { value: 0 } } } });
  a.hasCondition = (c) => (a.statuses.has(c) ? { conditionId: c } : null);
  a.addCondition = async (c) => { a.calls.push(`+${c}`); a.statuses.add(c); };
  a.removeCondition = async (c) => { a.calls.push(`-${c}`); a.statuses.delete(c); };
  return a;
}
let settings;
function world({ self = "gm" } = {}) {
  settings = { engagedStatus: true };
  const users = list([
    { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: self === "gm" },
    { id: "p1", name: "Player One", isGM: false, active: true, isSelf: self === "p1" },
  ]);
  const pc = actor("pc1", "Ada Brandt", { owners: ["p1"], type: "character" });
  const b = [1, 2, 3].map((n) => actor(`b${n}`, `Bandit ${n}`));
  const sc = flagged({ id: "s1", name: "The Yard", grid: { size: 100, distance: 2, type: 1 } });
  const tok = (id, a, x, y, disposition = -1) => flagged({ id, name: a.name, actor: a, actorId: a.id, actorLink: true, x, y, width: 1, height: 1, hidden: false, disposition, parent: sc });
  // Ada at (2,2); Bandit 1 beside her, Bandit 2 at her corner, Bandit 3 five squares off
  sc.tokens = list([tok("tp", pc, 200, 200, 1), tok("t1", b[0], 300, 200), tok("t2", b[1], 100, 100), tok("t3", b[2], 700, 200)]);
  const scenes = list([sc]);
  scenes.active = sc;
  const c = flagged({ id: "c1", started: true, scene: sc, sceneId: sc.id, round: 2, turn: 0 });
  c.combatants = list([...sc.tokens].map((t, i) => ({ id: `cb${i}`, tokenId: t.id, token: t, defeated: false })));
  globalThis.game = { users, user: users.get(self), actors: list([pc, ...b]), scenes, combats: list([c]), macros: list([]), time: { worldTime: 0 },
    settings: { get: (m, k) => (m === "malus-narrator" && k in settings ? settings[k] : ""), register() {} } };
  return { sc, c, pc, b, T: (id) => sc.tokens.get(id) };
}
globalThis.Hooks = { once() {}, on() {} };
const N = await import(MOD("npc.js"));
const E = await import(MOD("engaged.js"));
const has = (a) => a.statuses.has("engaged");

test("the pass puts the status on both fighters of a melee, and on nobody who only stands beside a foe", async () => {
  const { c, pc, b, T } = world();
  let r = await E.syncEngaged();
  assert.deepEqual([r.added, r.removed], [[], []], "no melee attack yet: standing beside a foe is not Engaged");
  await N.noteMelee(T("t1"), T("tp"), null, c);
  r = await E.syncEngaged();
  assert.deepEqual(r.added.sort(), ["Ada Brandt", "Bandit 1"]);
  assert.ok(has(pc) && has(b[0]) && !has(b[1]) && !has(b[2]));
  r = await E.syncEngaged();
  assert.deepEqual([r.added, r.removed], [[], []], "a second pass changes nothing");
  assert.deepEqual(pc.calls, ["+engaged"], "the system's own addCondition, once");
});

test("the status goes when the Round runs out, when they move apart, when the foe is down, and comes back inside the Round", async () => {
  const { c, pc, b, T } = world();
  await N.noteMelee(T("t1"), T("tp"), null, c);
  await E.syncEngaged();
  T("t1").x = 600;                                   // out of reach
  await E.syncEngaged();
  assert.ok(!has(pc) && !has(b[0]), "moved apart: off both");
  T("t1").x = 300;                                   // back beside her in the same Round
  await E.syncEngaged();
  assert.ok(has(pc) && has(b[0]), "back inside the same Round: on again");
  c.combatants.find((cb) => cb.tokenId === "t1").defeated = true;
  await E.syncEngaged();
  assert.ok(!has(pc) && !has(b[0]), "the foe is down: both lose it");
  c.combatants.find((cb) => cb.tokenId === "t1").defeated = false;
  c.round = 4;                                       // a full Round with no attack between them
  await E.syncEngaged();
  assert.ok(!has(pc) && !has(b[0]));
  assert.deepEqual(N.engagedWith(T("tp")), []);
});

test("Dead and Unconscious are down too: Engaged with nobody, and nobody with them", async () => {
  const { c, pc, b, T } = world();
  await N.noteMelee(T("t1"), T("tp"), null, c);
  await N.noteMelee(T("t2"), T("tp"), null, c);
  assert.deepEqual(N.engagedWith(T("tp")).map((t) => t.name).sort(), ["Bandit 1", "Bandit 2"]);
  b[0].statuses.add("unconscious");
  assert.deepEqual(N.engagedWith(T("tp")).map((t) => t.name), ["Bandit 2"]);
  assert.deepEqual(N.engagedWith(T("t1")), []);
  pc.statuses.add("dead");
  await E.syncEngaged();
  assert.ok(!has(pc) && !has(b[0]) && !has(b[1]));
});

test("a hand's click is put back: a status the record does not give is taken off, one it gives is put on again", async () => {
  const { c, pc, b, T } = world();
  b[2].statuses.add("engaged");                      // someone clicked it on a token far from any melee
  let r = await E.syncEngaged();
  assert.deepEqual(r.removed, ["Bandit 3"]);
  await N.noteMelee(T("t1"), T("tp"), null, c);
  await E.syncEngaged();
  pc.statuses.delete("engaged");                     // someone clicked it off
  r = await E.syncEngaged();
  assert.deepEqual(r.added, ["Ada Brandt"]);
  assert.ok(has(pc));
});

test("the fight ends, or the setting goes off: nobody keeps the status; only the table GM's window changes anything", async () => {
  const { c, pc, b, T } = world();
  await N.noteMelee(T("t1"), T("tp"), null, c);
  await E.syncEngaged();
  settings.engagedStatus = false;
  let r = await E.syncEngaged();
  assert.equal(r.on, false);
  assert.ok(!has(pc) && !has(b[0]), "the setting off: no status anywhere");
  settings.engagedStatus = true;
  await E.syncEngaged();
  assert.ok(has(pc) && has(b[0]));
  game.combats = list([]);                           // the fight was deleted
  await E.syncEngaged();
  assert.ok(!has(pc) && !has(b[0]), "the fight ended: nobody has it");

  const w = world({ self: "p1" });                   // a player's window
  await N.noteMelee(w.T("t1"), w.T("tp"), null, w.c);
  assert.equal(await E.syncEngaged(), null);
  assert.ok(!has(w.pc));
});

test("> Do: engaged A with B writes the pair at this Round; refused when they are not in reach, or one is down", async () => {
  const { sc, c, pc, b } = world();
  let out = await E.engagedLine({ aId: "t2", bId: "tp" }, { scene: sc });
  assert.equal(out, "ok: Engaged now: Bandit 2 with Ada Brandt");
  assert.deepEqual(N.engagedRecord(c), { "t2|tp": 2 });
  assert.ok(has(pc) && has(b[1]), "the pass ran before the answer");
  out = await E.engagedLine({ aId: "t3", bId: "tp" }, { scene: sc });
  assert.match(out, /^refused: Bandit 3 and Ada Brandt are not in reach of each other \(8 yd between them/);
  b[0].statuses.add("unconscious");
  out = await E.engagedLine({ aId: "t1", bId: "tp" }, { scene: sc });
  assert.match(out, /^refused: Bandit 1 is down/);
  game.combats = list([]);
  assert.match(await E.engagedLine({ aId: "t2", bId: "tp" }, { scene: sc }), /^refused: no fight is running on "The Yard"/);
  assert.equal(await E.engagedLine({ aId: "tp", off: true }, { scene: sc }), 'ok: no fight is running on "The Yard": nobody is Engaged');
});

test("> Do: not engaged A takes A's pairs out of the record, with B that one pair; the next attack makes them Engaged again", async () => {
  const { sc, c, pc, b, T } = world();
  await N.noteMelee(T("t1"), T("tp"), null, c);
  await N.noteMelee(T("t2"), T("tp"), null, c);
  await E.syncEngaged();
  let out = await E.engagedLine({ aId: "t1", bId: "tp", off: true }, { scene: sc });
  assert.equal(out, "ok: Bandit 1 and Ada Brandt are not Engaged with each other. Their next melee attack makes them Engaged again. Engaged now: Bandit 2 with Ada Brandt");
  assert.deepEqual(N.engagedRecord(c), { "t2|tp": 2 });
  assert.ok(has(pc) && !has(b[0]) && has(b[1]));
  out = await E.engagedLine({ aId: "tp", off: true }, { scene: sc });
  assert.match(out, /^ok: Ada Brandt is Engaged with nobody\. .* Engaged now: nobody$/);
  assert.ok(!has(pc) && !has(b[1]));
  out = await E.engagedLine({ aId: "tp", off: true }, { scene: sc });
  assert.match(out, /the record had nothing to take out/);
  await N.noteMelee(T("t1"), T("tp"), null, c);
  await E.syncEngaged();
  assert.ok(has(pc) && has(b[0]));
});
