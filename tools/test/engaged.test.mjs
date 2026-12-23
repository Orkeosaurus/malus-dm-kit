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

// ---------- Build 2: what the count feeds (outnumbering, the Round's end, Swarm and Unstable)
test("outnumberFor: two on one is +20, and a joining attacker counts itself; no fight, no answer", async () => {
  const { c, T, sc } = world();
  await N.noteMelee(T("t1"), T("tp"), null, c);
  assert.equal(E.outnumberFor(T("tp"), T("t1")).bonus, 0, "one on one");
  const joining = E.outnumberFor(T("tp"), T("t2"));
  assert.deepEqual([joining.ratio, joining.bonus, joining.by], [2, 20, ["Bandit 1", "Bandit 2"]]);
  await N.noteMelee(T("t2"), T("tp"), null, c);
  assert.equal(E.outnumberFor(T("tp"), T("t1")).bonus, 20);
  assert.equal(E.outnumberFor(T("t1"), T("tp")).bonus, 0, "her own blow at one of the two");
  c.combatants.find((cb) => cb.tokenId === "t2").defeated = true;
  assert.equal(E.outnumberFor(T("tp"), T("t1")).bonus, 0, "the down do not count");
  globalThis.game.combats = list([]);
  assert.equal(E.outnumberFor(T("tp"), T("t1")), null);
  assert.ok(sc);
});

test("outnumberedOf: read for the Round that just ended, after the tracker moved on", async () => {
  const { c, T } = world();
  await N.noteMelee(T("t1"), T("tp"), 1, c);          // Round 1, not renewed in Round 2
  await N.noteMelee(T("t2"), T("tp"), 2, c);
  c.round = 3;
  assert.deepEqual(E.outnumberedOf(c, { round: 2 }), [{ id: "tp", name: "Ada Brandt", ratio: 2, by: ["Bandit 1", "Bandit 2"] }]);
  assert.deepEqual(E.outnumberedOf(c), [], "in Round 3 the Round 1 pair has lapsed: one on one");
});

test("roundEndMelee: a Swarm's opponents lose 1 Wound, an Unstable creature the Advantage difference; a trait with its own Round-end script is left to the system", async () => {
  const { c, pc, b, T } = world();
  const trait = (name, effects = []) => ({ type: "trait", name, system: {}, effects });
  b[0].items = [trait("Swarm")];
  b[1].items = [trait("Unstable")];
  pc.system.status.advantage.value = 3;
  await N.noteMelee(T("t1"), T("tp"), null, c);
  await N.noteMelee(T("t2"), T("tp"), null, c);
  let r = E.roundEndMelee(c);
  assert.deepEqual(r.swarm, [{ id: "tp", n: 1, name: "Ada Brandt" }]);
  assert.deepEqual(r.unstable, [{ id: "t2", n: 3, of: "Ada Brandt", name: "Bandit 2" }]);
  assert.deepEqual(r.system, []);
  b[0].items = [trait("Swarm", [{ system: { scriptData: [{ trigger: "endRound", script: "" }] } }])];
  b[1].items = [{ ...trait("Unstable"), system: { disabled: true } }];
  r = E.roundEndMelee(c);
  assert.deepEqual([r.swarm, r.unstable, r.system], [[], [], ["Bandit 1 (Swarm)"]]);
});

test("the turn sheet says who outnumbers whom", async () => {
  const { c, T } = world();
  await N.noteMelee(T("t1"), T("tp"), null, c);
  await N.noteMelee(T("t2"), T("tp"), null, c);
  globalThis.MalusNPC = { outnumberFor: E.outnumberFor };
  try {
    assert.match(N.turnSheet(T("t1")), /Outnumbers Ada Brandt 2 to 1: code adds \+20/);
    T("t2").disposition = 1; T("t2").x = 400; T("t2").y = 200;   // Bandit 2 changes sides, at Bandit 1's other flank
    await N.noteMelee(T("t2"), T("t1"), null, c);
    const rec = { ...c.flags.world.malusEngaged }; delete rec["t2|tp"]; c.flags.world.malusEngaged = rec;
    assert.match(N.turnSheet(T("t1")), /Outnumbered 2 to 1 by Bandit 2, Ada Brandt: they get \+20/);
  } finally { delete globalThis.MalusNPC; }
});

// ---------------------------------------------------------------- when a pass runs (#125: a hand's status left on)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
test("a stream of changes cannot hold the pass off: one comes within MOST_MS of the first ask (#125)", async () => {
  const { b } = world();
  b[2].statuses.add("engaged");                      // a hand's status, on someone in no melee
  const t0 = Date.now();
  let off = null;
  while (Date.now() - t0 < 2000) {                   // token or combat updates every 100 ms, for 2 s
    E.syncSoon();
    await sleep(100);
    if (off === null && !has(b[2])) off = Date.now() - t0;
  }
  assert.ok(off !== null && off < E.MOST_MS + 400, `the pass took it off ${off === null ? "only after the stream ended" : `${off} ms`} after the first ask`);
});

// makePasses with a clock of the test's own: t is the time, tick(ms) moves it and runs the jobs that fall due
function fakeClock() {
  const c = { t: 0, jobs: [], held: false };
  c.later = (fn, ms) => { const h = { fn, at: c.t + ms }; c.jobs.push(h); return h; };
  c.cancel = (h) => { c.jobs = c.jobs.filter((j) => j !== h); };
  c.now = () => c.t;
  c.tick = async (ms) => {
    const end = c.t + ms;
    for (;;) {
      const due = c.held ? [] : c.jobs.filter((j) => j.at <= end).sort((a, b) => a.at - b.at);
      if (!due.length) break;
      const j = due[0];
      c.jobs = c.jobs.filter((x) => x !== j);
      c.t = Math.max(c.t, j.at);
      j.fn();
      await sleep(0);
    }
    c.t = end;
    await sleep(0);
  };
  return c;
}
// a pass the test ends by hand: runs[i].done() ends the i-th pass
function passesWith(clock) {
  const runs = [];
  const P = E.makePasses({ later: clock.later, cancel: clock.cancel, now: clock.now,
    run: (opts) => new Promise((done) => runs.push({ opts, at: clock.t, done: () => done({ n: runs.length }) })) });
  return { P, runs };
}

test("makePasses: a burst of asks settles first: one pass PASS_MS after the last ask", async () => {
  const k = fakeClock(), { P, runs } = passesWith(k);
  P.soon(); await k.tick(100); P.soon(); await k.tick(100); P.soon();
  await k.tick(E.PASS_MS - 1);
  assert.equal(runs.length, 0, "not while the burst may go on");
  await k.tick(1);
  assert.deepEqual(runs.map((r) => r.at), [200 + E.PASS_MS]);
});

test("makePasses: a stream of asks cannot push the pass past MOST_MS after the first", async () => {
  const k = fakeClock(), { P, runs } = passesWith(k);
  P.soon();
  for (let i = 0; i < 30; i++) { await k.tick(100); P.soon(); runs.forEach((r) => r.done()); }
  assert.equal(runs[0].at, E.MOST_MS, "the first pass at MOST_MS after the first ask");
  assert.ok(runs.length >= 2, `passes go on through the stream (${runs.length} in 3 s)`);
});

test("makePasses: an ask during a pass runs one more pass after it, with { all } kept", async () => {
  const k = fakeClock(), { P, runs } = passesWith(k);
  P.soon();
  await k.tick(E.PASS_MS);
  assert.equal(runs.length, 1);
  P.soon({ all: true });                             // a change while the pass runs
  await k.tick(E.MOST_MS * 4);
  assert.equal(runs.length, 1, "no second pass beside a running one");
  assert.equal(P.state().again, true);
  runs[0].done();
  await k.tick(0);                                   // its end arms the next
  await k.tick(E.PASS_MS);
  assert.equal(runs.length, 2, "one more pass after it");
  assert.equal(runs[1].opts?.all, true);
});

test("makePasses: a ruling's pass waits for a running one, and an ask made meanwhile is not lost", async () => {
  const k = fakeClock(), { P, runs } = passesWith(k);
  P.soon();
  await k.tick(E.PASS_MS);                           // pass 1 runs
  const ruling = P.now();                            // a ruling's pass, awaited
  await k.tick(5000);
  assert.equal(runs.length, 1, "it waits for the running pass, however long");
  runs[0].done();
  await k.tick(0);
  assert.equal(runs.length, 2, "then runs its own");
  P.soon();                                          // a hand's change while the ruling's pass runs
  await k.tick(E.PASS_MS);
  runs[1].done();
  assert.deepEqual(await ruling, { n: 2 });
  await k.tick(E.PASS_MS);
  assert.equal(runs.length, 3, "the hand's change gets its pass after the ruling's");
});

test("makePasses: a pass whose timer was held back runs at the next ask; state() says it is overdue", async () => {
  const k = fakeClock(), { P, runs } = passesWith(k);
  k.held = true;                                     // the window's timers held back
  P.soon();
  await k.tick(3000);
  assert.equal(runs.length, 0);
  assert.ok(P.state().armed.inMs < -2000, "overdue by more than 2 s");
  P.soon();
  await k.tick(0);
  assert.equal(runs.length, 1, "the next ask runs it at once");
  k.held = false;
  await k.tick(1000);
  assert.equal(runs.length, 1, "and its held timer does not run a second one");
});

test("a system call that never answers holds a pass CHANGE_MS at most; the next pass leaves that actor to it", async () => {
  const { pc, b, c, T } = world();
  let answer = null;
  b[2].statuses.add("engaged");                      // a hand's status, far from any melee
  b[2].removeCondition = (cond) => { b[2].calls.push(`-${cond}`); return new Promise((r) => { answer = () => { b[2].statuses.delete(cond); r(); }; }); };
  await N.noteMelee(T("t1"), T("tp"), null, c);
  const t0 = Date.now();
  let r = await E.syncEngaged({ changeMs: 50 });
  assert.ok(Date.now() - t0 < 1000, "the pass went on");
  assert.deepEqual([r.added.sort(), r.removed], [["Ada Brandt", "Bandit 1"], []], "the others were changed");
  assert.match(E.engagedState().log.at(-2)?.what ?? "", /had not taken the status off Bandit 3 after 0 s/);
  assert.deepEqual(E.engagedState().changing, ["Actor.b3"], "still under way");
  r = await E.syncEngaged({ changeMs: 50 });
  assert.deepEqual(b[2].calls, ["-engaged"], "not asked a second time while the first call is under way");
  answer();
  await sleep(0);
  assert.deepEqual(E.engagedState().changing, [], "known as code's own until it settled");
  assert.ok(has(pc) && !has(b[2]));
});
