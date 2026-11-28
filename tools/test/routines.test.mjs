// NPC routines (routines.js; issue #24 Build 2, brief project-files/briefs/npc-state-movement.md "Build 2").
// Foundry is a mock with only what routines.js, npc.js and party.js touch; the Scene Maker is a mock that records each
// move and puts the token where it was sent. Seams: followJobs, beatJobs, timedJobs (who walks now), stopForFights and
// tick (the walks themselves). The real check is dm-kit/build-test/npc-movement/test-routines.mjs in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

function list(xs) {
  const a = [...xs];
  a.get = (id) => a.find((x) => x.id === id);
  a.getName = (n) => a.find((x) => x.name === n);
  return a;
}
function flagged(o, flags = {}) {
  o.flags = flags;
  o.getFlag = (s, k) => o.flags[s]?.[k];
  o.setFlag = async (s, k, v) => { o.flags[s] = { ...(o.flags[s] ?? {}), [k]: structuredClone(v) }; return o; };
  return o;
}
function actor(id, name, { owners = [], type = "npc" } = {}) {
  return flagged({ id, name, type, items: [], testUserPermission: (u) => owners.includes(u.id), hasCondition: () => null,
    system: { details: { move: { value: 4 }, size: { value: "avg" } }, status: { wounds: { value: 12, max: 12 }, advantage: { value: 0 } } } });
}
// where each spot of the mock map is (top-left px)
const SPOTS = { "the gate": [0, 1000], "the well": [1000, 1000], "the cellar": [2000, 0], "the yard": [0, 2000] };
let calls = [], said = [], answer = null;
function world({ paused = false, sandbox = false } = {}) {
  calls = []; said = []; answer = null;
  const users = list([
    { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true },
    { id: "p1", name: "Player One", isGM: false, active: true, viewedScene: "s1" },
  ]);
  const pc = actor("pc1", "Ada Brandt", { owners: ["p1"], type: "character" });
  const npcs = ["Watchman", "Hired sword", "Innkeeper"].map((n, i) => actor(`a${i}`, n));
  const sc = flagged({ id: "s1", name: "The Old Toll Inn", grid: { size: 100, distance: 2 } }, sandbox ? { world: { tutorial: true } } : {});
  const tok = (id, a, x, y, extra = {}) => {
    const t = flagged({ id, name: a.name, actor: a, actorId: a.id, x, y, width: 1, height: 1, hidden: false, disposition: 0, parent: sc, ...extra });
    t.update = async (ch) => { Object.assign(t, ch); return t; };
    return t;
  };
  sc.tokens = list([tok("tp", pc, 0, 0, { disposition: 1 }), tok("tw", npcs[0], 500, 500), tok("th", npcs[1], 1000, 0), tok("tk", npcs[2], 0, 500)]);
  // the Scene Maker's move: records the call and puts each token where it was sent ("ok"), unless answer says otherwise
  const sceneMaker = { name: "Scene Maker", execute: async ({ args }) => {
    calls.push(structuredClone(args));
    const a = answer?.(args);
    if (a) return a;
    for (const id of args.who) {
      const t = sc.tokens.get(id);
      if (args.to === "out") { t.hidden = true; continue; }
      const near = args.to?.near ? sc.tokens.get(args.to.near) : null;
      const [x, y] = near ? [near.x + 100, near.y] : SPOTS[args.to] ?? [t.x, t.y];
      Object.assign(t, { x, y });
      if (args.doing) await t.setFlag("world", "malusState", { ...(t.getFlag("world", "malusState") ?? {}), doing: args.doing, by: args.by });
    }
    return "ok";
  } };
  const scenes = list([sc]);
  scenes.active = sc;
  globalThis.game = { users, scenes, actors: list([pc, ...npcs]), settings: { get: () => "" }, macros: list([sceneMaker]), combats: list([]),
    time: { worldTime: 22 * 3600 }, paused, user: { isGM: true }, journal: list([]) };
  return { sc };
}
globalThis.Hooks = { once() {}, on() {} };
globalThis.DMHelperWatch = { say: (line, mode) => { said.push([line, mode]); return "queued"; } };
globalThis.MalusHand = { playersScene: (users, scenes) => scenes.get([...users].find((u) => !u.isGM && u.viewedScene)?.viewedScene) ?? scenes.active };
const N = await import(MOD("npc.js"));
const RT = await import(MOD("routines.js"));
const T = (sc, id) => sc.tokens.get(id);
const routine = (td, r) => td.setFlag("world", N.FLAG, { ...(N.stateOf(td) ?? {}), routine: r });
const settle = (ps) => Promise.all(ps);
function fight(sc) {
  const c = flagged({ id: "c1", started: true, scene: sc, sceneId: sc.id, round: 1, turn: 0, turns: [] });
  c.combatants = list([...sc.tokens].map((t, i) => ({ id: `cb${i}`, tokenId: t.id, token: t })));
  game.combats = list([c]);
  return c;
}

test("follow: once the followed token has stood still a second, the follower walks to beside it, once per stop", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "follow", who: "tp", name: "Ada Brandt" });
  const t0 = 1e6;
  assert.deepEqual(RT.followJobs(sc, t0), [], "first look: where the PC stands is noted");
  assert.deepEqual(RT.followJobs(sc, t0 + 600), [], "not still for a second yet");
  await settle(await RT.tick(t0 + 1100));
  assert.equal(calls.length, 1);
  assert.deepEqual({ who: calls[0].who, to: calls[0].to, by: calls[0].by, quiet: calls[0].quiet, open: calls[0].open, place: calls[0].place },
    { who: ["tw"], to: { near: "tp" }, by: "routine", quiet: true, open: true, place: "s1" });
  assert.equal(T(sc, "tw").x, 100, "beside the PC");
  await settle(await RT.tick(t0 + 3000));
  assert.equal(calls.length, 1, "the PC has not moved: no second walk");
  Object.assign(T(sc, "tp"), { x: 1500, y: 1500 });
  await settle(await RT.tick(t0 + 3500));
  await settle(await RT.tick(t0 + 4600));
  assert.equal(calls.length, 2, "the PC moved and stopped: it walks again");
});

test("follow: two followers of one token walk in one move; one already beside it does not", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "follow", who: "tp" });
  await routine(T(sc, "th"), { kind: "follow", who: "tp" });
  await routine(T(sc, "tk"), { kind: "follow", who: "tp" });
  Object.assign(T(sc, "tk"), { x: 0, y: 150 });                         // 1 yard from the PC's edge
  RT.followJobs(sc, 0);
  const jobs = RT.followJobs(sc, 2000);
  assert.equal(jobs.length, 1);
  assert.deepEqual(jobs[0].followers.map((t) => t.id).sort(), ["th", "tw"]);
});

test("follow and beat wait while the game is paused, and walk on the players' map only", async () => {
  RT.reset();
  const { sc } = world({ paused: true });
  await routine(T(sc, "tw"), { kind: "follow", who: "tp" });
  await routine(T(sc, "th"), { kind: "beat", spots: ["the gate", "the well"] });
  await settle(await RT.tick(0));
  await settle(await RT.tick(5000));
  assert.equal(calls.length, 0);
  game.paused = false;
  game.users.find((u) => u.id === "p1").viewedScene = "s2";
  game.scenes.active = { id: "s2", name: "Elsewhere", tokens: list([]), getFlag: () => null };
  game.scenes.push(game.scenes.active);
  await settle(await RT.tick(9000));
  assert.equal(calls.length, 0, "nobody is on that map");
});

test("beat: spot to spot in order with a pause at each; a spot it cannot reach is tried again, and after three tries the beat stops and tells the DM once", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "beat", spots: ["the gate", "the well"] });
  const t0 = Date.now() + 1e6;
  await settle(await RT.tick(t0));
  assert.equal(calls.at(-1).to, "the gate");
  await settle(await RT.tick(t0 + 5000));
  assert.equal(calls.length, 1, "the pause at the gate");
  await settle(await RT.tick(t0 + RT.PAUSE_MS + 100));
  assert.equal(calls.at(-1).to, "the well");
  await settle(await RT.tick(t0 + 2 * RT.PAUSE_MS + 200));
  assert.equal(calls.at(-1).to, "the gate", "and round again");
  answer = () => "Watchman stays where it is: the cellar door is locked.";
  const t1 = t0 + 3 * RT.PAUSE_MS + 300;
  await settle(await RT.tick(t1));
  assert.equal(calls.at(-1).to, "the well");
  assert.equal(N.stateOf(T(sc, "tw")).routine.kind, "beat", "a door shut for a moment does not end the beat");
  assert.equal(said.length, 0);
  await settle(await RT.tick(t1 + 1000));
  assert.equal(calls.filter((c) => c.to === "the well").length, 2, "not again before RETRY_MS");
  await settle(await RT.tick(t1 + RT.RETRY_MS + 100));
  assert.equal(N.stateOf(T(sc, "tw")).routine.kind, "beat");
  await settle(await RT.tick(t1 + 2 * RT.RETRY_MS + 200));
  assert.equal(calls.filter((c) => c.to === "the well").length, 1 + RT.TRIES);
  assert.equal(N.stateOf(T(sc, "tw")).routine ?? null, null);
  assert.equal(said.length, 1);
  assert.match(said[0][0], /^Watchman's beat stopped: it could not walk to the well \(Watchman stays where it is: the cellar door is locked\)\. It stands where it is\.$/);
  assert.equal(said[0][1], "campaign");
});

test("a fight stops every routine on its map, with the note the roster shows; a hireling's own following only waits", async () => {
  RT.reset();
  const { sc } = world();
  game.journal = list([flagged({ id: "j1", name: "DM Helper" }, { world: { dmHelperLedger: [{ id: "h1", name: "Hired sword", status: "employed", employer: "Ada Brandt", actorId: "a1" }] } })]);
  T(sc, "th").actorLink = true;
  await routine(T(sc, "tw"), { kind: "beat", spots: ["the gate", "the well"] });
  await routine(T(sc, "tk"), { kind: "follow", who: "tp", name: "Ada Brandt" });
  fight(sc);
  await settle(await RT.tick(Date.now() + 1e6));
  assert.equal(calls.length, 0, "nothing walks in a fight");
  assert.equal(N.stateOf(T(sc, "tw")).routine, null);
  assert.equal(N.stateOf(T(sc, "tw")).stopped, "walks a beat: the gate, the well");
  assert.equal(N.stateOf(T(sc, "tk")).stopped, "follows Ada Brandt");
  assert.equal(N.routineOf(T(sc, "th"))?.hire, true, "the hireling still follows its employer once the fight is over");
  const lines = N.rosterOf(sc).entries.map((e) => e.line);
  assert.ok(lines.some((l) => /^Watchman: .*Routine stopped by the fight \(was: walks a beat: the gate, the well\)\./.test(l)), lines.join("\n"));
  assert.equal(N.rosterOf(sc).entries.find((e) => /^Watchman/.test(e.line)).by, "fight");
  game.combats = list([]);
  RT.followJobs(sc, 0);
  assert.deepEqual(RT.followJobs(sc, 2000).map((j) => j.followers.map((t) => t.id)), [["th"]]);
});

test("a timed step: when the world time passes the hour, it walks there with players on the map, once, and the DM gets one line", async () => {
  RT.reset();
  const { sc } = world();
  game.time.worldTime = 22 * 3600;
  assert.equal(await N.runLine("npc", { text: "> NPC: Innkeeper, at 23:00 to the cellar, then counting barrels" }, { scene: sc }), "ok");
  assert.deepEqual(RT.timedJobs(), []);
  game.time.worldTime = 23 * 3600 + 60;
  await settle(await RT.tick());
  assert.equal(calls.length, 1);
  assert.equal(calls[0].to, "the cellar");
  assert.equal(calls[0].force, undefined, "walked: players are on the map");
  assert.equal(calls[0].doing, "counting barrels");
  assert.deepEqual([T(sc, "tk").x, T(sc, "tk").y], SPOTS["the cellar"]);
  assert.equal(N.stateOf(T(sc, "tk")).routine, null, "spent");
  assert.equal(N.stateOf(T(sc, "tk")).doing, "counting barrels");
  assert.deepEqual(said, [["Timed step (23:00): Innkeeper went to the cellar; doing counting barrels.", "campaign"]]);
  await settle(await RT.tick());
  assert.equal(calls.length, 1, "once");
});

test("a timed step with nobody there is put there; one that cannot walk is put there and says why; out goes by its way", async () => {
  RT.reset();
  const { sc } = world();
  game.users.find((u) => u.id === "p1").viewedScene = null;
  game.scenes.active = { id: "s9", name: "The road", tokens: list([]), getFlag: () => null };
  game.time.worldTime = 23 * 3600 + 60;
  await routine(T(sc, "tk"), { kind: "at", hour: 23, minute: 0, to: "the cellar", due: 23 * 3600 });
  await routine(T(sc, "tw"), { kind: "at", hour: 23, minute: 0, to: "out", by: "the gate", due: 23 * 3600 });
  await settle(await RT.tick());
  const k = calls.find((c) => c.who[0] === "tk"), w = calls.find((c) => c.who[0] === "tw");
  assert.equal(k.force, true);
  assert.equal(w.to, "out");
  assert.equal(w.way, "the gate");
  assert.ok(said.some(([l]) => l === "Timed step (23:00): Innkeeper went to the cellar, put there with nobody watching."), JSON.stringify(said));
  assert.ok(said.some(([l]) => l === "Timed step (23:00): Watchman went out by the gate, put there with nobody watching."));
  RT.reset(); calls = []; said = [];
  game.scenes.active = sc;
  game.users.find((u) => u.id === "p1").viewedScene = "s1";
  answer = (args) => (args.force ? null : "Hired sword stays where it is: no way through the bar.");
  await routine(T(sc, "th"), { kind: "at", hour: 23, minute: 0, to: "the yard", due: 23 * 3600 });
  await settle(await RT.tick());
  assert.equal(calls.length, 2);
  assert.equal(calls[1].force, true);
  assert.match(said[0][0], /^Timed step \(23:00\): Hired sword went to the yard \(it could not walk there: Hired sword stays where it is: no way through the bar; put there\)\.$/);
});

test("timed steps run only on maps of the space whose date is up, and never while the date is being swapped", async () => {
  RT.reset();
  const { sc } = world({ sandbox: true });
  game.scenes.active = { id: "s9", name: "Campaign map", tokens: list([]), getFlag: () => null };
  game.time.worldTime = 23 * 3600 + 60;
  await routine(T(sc, "tk"), { kind: "at", hour: 23, minute: 0, to: "the cellar", due: 23 * 3600 });
  assert.deepEqual(RT.timedJobs(), [], "a sandbox map while the campaign's date is up");
  game.scenes.active = sc;
  globalThis.MalusSpace = { jumping: true };
  try { assert.deepEqual(RT.timedJobs(), []); } finally { delete globalThis.MalusSpace; }
  assert.equal(RT.timedJobs().length, 1);
});

test("the DM changing a beat walker's state starts its beat afresh", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "beat", spots: ["the gate", "the well"] });
  const t0 = Date.now() + 1e6;
  await settle(await RT.tick(t0));
  assert.equal(RT.beatJobs(sc, t0 + 1000).length, 0, "pausing");
  await N.runLine("npc", { text: "> NPC: Watchman, beat the well, the gate" }, { scene: sc });
  const jobs = RT.beatJobs(sc, t0 + 1000);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].spot, "the well");
});

test("a timed step that cannot go is tried again RETRY_MS later and spent after three tries, with one line", async () => {
  RT.reset();
  const { sc } = world();
  game.time.worldTime = 23 * 3600 + 60;
  await routine(T(sc, "tk"), { kind: "at", hour: 23, minute: 0, to: "the cellar", due: 23 * 3600 });
  answer = () => "no Scene Maker macro";
  const t0 = 1e6;
  await settle(await RT.tick(t0));
  assert.equal(N.stateOf(T(sc, "tk")).routine.kind, "at", "not spent on a failure that may pass");
  assert.equal(said.length, 0);
  await settle(await RT.tick(t0 + 1000));
  assert.equal(calls.length, 2, "one walk and its forced try; not again before RETRY_MS");
  answer = null;
  await settle(await RT.tick(t0 + RT.RETRY_MS + 100));
  assert.equal(N.stateOf(T(sc, "tk")).routine, null, "it went the second time");
  assert.deepEqual(said, [["Timed step (23:00): Innkeeper went to the cellar.", "campaign"]]);
  RT.reset(); said = []; calls = [];
  await routine(T(sc, "tw"), { kind: "at", hour: 23, minute: 0, to: "the cellar", due: 23 * 3600 });
  answer = () => "no Scene Maker macro";
  for (let i = 0; i < RT.TRIES; i++) await settle(await RT.tick(t0 + i * (RT.RETRY_MS + 100)));
  assert.equal(N.stateOf(T(sc, "tw")).routine, null, "spent after three tries");
  assert.deepEqual(said, [["Timed step (23:00): Watchman could not go (no Scene Maker macro). It stays where it was; the step is spent.", "campaign"]]);
});

test("a follow walk that failed is tried again RETRY_MS later while the followed token stands still", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "follow", who: "tp" });
  const t0 = 1e6;
  RT.followJobs(sc, t0);
  answer = () => "Watchman stays where it is: the cellar door is locked.";
  await settle(await RT.tick(t0 + 1100));
  assert.equal(calls.length, 1);
  await settle(await RT.tick(t0 + 3000));
  assert.equal(calls.length, 1, "not again at once");
  answer = null;
  await settle(await RT.tick(t0 + 1100 + RT.RETRY_MS + 100));
  assert.equal(calls.length, 2, "again, though the PC has not moved");
  assert.equal(T(sc, "tw").x, 100);
  await settle(await RT.tick(t0 + 2 * RT.RETRY_MS + 3000));
  assert.equal(calls.length, 2, "beside it now: no more walks");
});

test("a follower whose target moves back while its walk is still under way follows it back (the PC step's yard and back)", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "follow", who: "tp" });
  const pc = T(sc, "tp"), sh = T(sc, "tw");
  Object.assign(sh, { x: 100, y: 0 });                                  // beside the PC already
  const t0 = 1e6;
  await settle(await RT.tick(t0));
  await settle(await RT.tick(t0 + 1100));
  assert.equal(calls.length, 0, "beside it: no walk");
  Object.assign(pc, { x: 3000, y: 2000 });                              // the PC copy goes out to the yard
  await settle(await RT.tick(t0 + 1500));
  let release;
  const gate = new Promise((r) => { release = r; });
  answer = (args) => (async () => { Object.assign(sh, { x: pc.x + 100, y: pc.y }); await gate; return "ok"; })();
  const walks = await RT.tick(t0 + 2700);
  assert.equal(calls.length, 1, "it walks after it");
  Object.assign(pc, { x: 0, y: 0 });                                    // and back in, before that walk has answered
  await settle(await RT.tick(t0 + 3000));
  release();
  await settle(walks);
  answer = null;
  await settle(await RT.tick(t0 + 3500));
  await settle(await RT.tick(t0 + 4700));
  assert.equal(calls.length, 2, "it follows it back in");
  assert.equal(sh.x, 100);
});

test("a follow walk that failed keeps no old 'walked to here': the target going back there is followed at once (a new place)", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "follow", who: "tp" });
  const pc = T(sc, "tp"), sh = T(sc, "tw");
  Object.assign(sh, { x: 100, y: 0 });                                  // beside the PC: "walked to here" is noted
  const t0 = 1e6;
  await settle(await RT.tick(t0));
  await settle(await RT.tick(t0 + 1100));
  Object.assign(pc, { x: 3000, y: 2000 });
  await settle(await RT.tick(t0 + 1500));
  answer = (args) => { Object.assign(sh, { x: pc.x + 100, y: pc.y }); return "Watchman: something odd. Not moved."; };   // it got there, but the answer is not "ok"
  await settle(await RT.tick(t0 + 2700));
  answer = null;
  Object.assign(pc, { x: 0, y: 0 });                                    // back where it first stood
  await settle(await RT.tick(t0 + 3000));
  await settle(await RT.tick(t0 + 4100));
  assert.equal(calls.length, 2, "it follows it back once the target has stood still a second, with no retry wait");
  assert.equal(sh.x, 100);
  assert.match(RT.walks().at(-1).said, /^ok/);
  assert.equal(RT.walks()[0].kind, "follow");
});

test("a follow retry waits only while the target stands where the failed walk was going", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "follow", who: "tp" });
  const pc = T(sc, "tp"), t0 = 1e6;
  RT.followJobs(sc, t0);
  answer = () => "Watchman stays where it is: the cellar door is locked.";
  await settle(await RT.tick(t0 + 1100));
  assert.equal(calls.length, 1);
  answer = null;
  await settle(await RT.tick(t0 + 2500));
  assert.equal(calls.length, 1, "the same place: it waits out the retry");
  Object.assign(pc, { x: 2000, y: 2000 });                              // the target goes somewhere new
  await settle(await RT.tick(t0 + 3000));
  await settle(await RT.tick(t0 + 4200));
  assert.equal(calls.length, 2, "a new place: it walks there once the target has stood still a second");
  assert.equal(T(sc, "tw").x, 2100);
});

test("the walks under way are listed for the health report, with how long each has run, and the file's stamp is on MalusRoutines", async () => {
  RT.reset();
  const { sc } = world();
  await routine(T(sc, "tw"), { kind: "follow", who: "tp" });
  const t0 = Date.now();
  RT.followJobs(sc, t0 - 2000);
  let release;
  const gate = new Promise((r) => { release = r; });
  answer = () => gate.then(() => "ok");
  const walks = await RT.tick(t0);
  assert.equal(calls.length, 1);
  const now = RT.busyNow(t0 + 5000);
  assert.deepEqual(now.map((b) => b.who), ["Watchman"]);
  assert.ok(now[0].ms >= 4000 && now[0].ms <= 6000, `about 5 s: ${now[0].ms}`);
  release();
  await settle(walks);
  answer = null;
  assert.deepEqual(RT.busyNow(), [], "none once it answered");
  assert.match(RT.BUILD, /^routines \d{4}-\d{2}-\d{2} /);
  game.user.isGM = false;                                              // only the globals: no timers in a test
  RT.initRoutines();
  assert.equal(globalThis.MalusRoutines.BUILD, RT.BUILD);
  assert.equal(typeof globalThis.MalusRoutines.busyNow, "function");
});
