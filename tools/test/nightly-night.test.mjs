// One night of the nightly run with a made-up PC (tools/nightly/night.mjs; brief project-files/briefs/nightly-tests.md).
//   node --test tools/test/nightly-night.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DEFAULTS, argFaults, missed, report } from "../nightly/engine.mjs";
import { night } from "../nightly/night.mjs";
import { isNightly, isPractice, isTest, pcStepAgo, readHold, readIdle } from "../nightly/pc.mjs";
import { backupTaken } from "../world-cli/pc.mjs";

const cfg = { ...DEFAULTS, state_dir: mkdtempSync(path.join(os.tmpdir(), "nightly-")), report: "r.md", results: "r.json" };
const tests = ["a", "b", "c", "d"].map((x) => ({ script: `x/test-${x}.mjs` }));
const world = () => ({ players: [], others: [], fights: 0, active: "hub", activeName: "The Old Toll Inn", counts: { scenes: 40, actors: 200, journals: 90, items: 500 }, sounds: { bedsOn: true, fightSounds: true } });
const quiet = () => ({ running: null, hold: null, pause: false, foundry: true, table: world(), dm: false, practice: false, tests: [], pcStep: 600, idle: 300, screen: false });

// A PC that answers from a script: `runs[id]` is what that script does; `facts` may change as the night goes on.
function fakePc({ runs = {}, factsAt = () => quiet(), after = () => ({ table: world() }), minutesEach = 3, soundsWork = true } = {}) {
  const log = { ran: [], sounds: [], activated: [], saved: 0, said: [] };
  let clock = new Date(2027, 0, 2, 4, 15).getTime();
  return { log,
    now: () => clock,
    facts: async () => factsAt(log.ran.length),
    run: async (t) => { log.ran.push(t.script); clock += minutesEach * 60000; return { code: 0, timedOut: false, text: "all checks passed", minutes: minutesEach, usage: 0, ...(runs[t.script] ?? {}) }; },
    settle: async () => after(log.ran.at(-1)),
    sounds: async (to) => { log.sounds.push(to); return soundsWork; },
    remember: (was) => { log.remembered = was; },
    activate: async (id) => { log.activated.push(id); return true; },
    save: () => { log.saved++; },
    say: (l) => log.said.push(l) };
}

test("a quiet night runs the whole list, silent, and puts the sound switches back", async () => {
  const pc = fakePc(), results = {};
  const n = await night(cfg, tests, results, pc);
  assert.deepEqual(pc.log.ran, tests.map((t) => t.script));
  assert.equal(n.stopped, null);
  assert.equal(n.left, 0);
  assert.deepEqual(n.ran.map((r) => r.change), ["green", "green", "green", "green"]);
  assert.deepEqual(pc.log.sounds, [{ bedsOn: false, fightSounds: false }, { bedsOn: true, fightSounds: true }]);
  assert.equal(pc.log.saved, 4, "the results are kept after every script");
  assert.equal(results["x/test-a.mjs"].last, "green");
});

test("a script that fails after a green night is named as gone from green to red", async () => {
  const results = {};
  await night(cfg, tests, results, fakePc());
  const pc = fakePc({ runs: { "x/test-b.mjs": { code: 1, text: "PASS 1. set up\nFAIL 2. the blow lands\n     got: 0" } } });
  const n = await night(cfg, tests, results, pc);
  assert.deepEqual(n.ran.map((r) => r.change), ["green", "went red", "green", "green"]);
  assert.deepEqual(results["x/test-b.mjs"].lines, ["FAIL 2. the blow lands", "got: 0"]);
  assert.ok(pc.log.said.some((l) => /WENT FROM GREEN TO RED/.test(l)));
  assert.equal(pc.log.ran.length, 4, "a failed check does not end the night");
});

test("it stops between scripts when a player comes in, and says why", async () => {
  const pc = fakePc({ factsAt: (ran) => (ran < 2 ? quiet() : { ...quiet(), table: { ...world(), players: ["Sable"], others: ["Sable"] } }) });
  const n = await night(cfg, tests, {}, pc);
  assert.deepEqual(pc.log.ran, ["x/test-a.mjs", "x/test-b.mjs"]);
  assert.match(n.stopped, /a game is on \(Sable\)/);
  assert.equal(n.left, 2);
  assert.deepEqual(pc.log.sounds.at(-1), { bedsOn: true, fightSounds: true }, "the switches go back when it gives way too");
});

test("it stops for the PC test line's hold and for Dustin back at the PC", async () => {
  const held = await night(cfg, tests, {}, fakePc({ factsAt: (ran) => (ran < 1 ? quiet() : { ...quiet(), hold: { why: "flying mounts" } }) }));
  assert.match(held.stopped, /PC test line holds it off \(flying mounts\)/);
  assert.equal(held.ran.length, 1);
  const back = await night(cfg, tests, {}, fakePc({ factsAt: (ran) => (ran < 3 ? quiet() : { ...quiet(), idle: 0.5 }) }));
  assert.match(back.stopped, /the PC was used/);
  assert.equal(back.ran.length, 3);
});

test("a night that is not quiet at its start runs nothing and touches no switch", async () => {
  const pc = fakePc({ factsAt: () => ({ ...quiet(), table: null, foundry: false }) });
  const n = await night(cfg, tests, {}, pc);
  assert.deepEqual([pc.log.ran.length, pc.log.sounds.length], [0, 0]);
  const late = fakePc({ factsAt: () => ({ ...quiet(), table: { ...world(), players: ["Riki"], others: ["Riki"] } }) });
  await night(cfg, tests, {}, late);
  assert.equal(late.log.sounds.length, 0, "a player who came in first never has the sound flick off");
  assert.match(n.stopped, /Foundry is closed/);
});

test("the night ends when its minutes are up; the rest comes first the next night", async () => {
  const results = {}, pc = fakePc({ minutesEach: 50 });
  const n = await night(cfg, tests, results, pc, { minutes: 100 });
  assert.deepEqual(pc.log.ran, ["x/test-a.mjs", "x/test-b.mjs"]);
  assert.match(n.stopped, /100 minutes were up/);
  const next = fakePc({ minutesEach: 50 });
  await night(cfg, tests, results, next, { minutes: 100 });
  assert.deepEqual(next.log.ran, ["x/test-c.mjs", "x/test-d.mjs"]);
});

test("a script that leaves the world changed is red, its scene is put back, and the night ends there", async () => {
  const pc = fakePc({ after: (s) => ({ table: s === "x/test-b.mjs" ? { ...world(), active: "zz", activeName: "zz Test", counts: { ...world().counts, scenes: 41 } } : world() }) });
  const results = {}, n = await night(cfg, tests, results, pc);
  assert.deepEqual(pc.log.ran, ["x/test-a.mjs", "x/test-b.mjs"]);
  assert.deepEqual(pc.log.activated, ["hub"]);
  assert.equal(results["x/test-b.mjs"].last, "red");
  assert.match(results["x/test-b.mjs"].why, /left the world changed/);
  assert.match(n.stopped, /nothing more is run on top of that/);
  assert.ok(n.ran[1].notes.some((x) => /scenes: \+1/.test(x)));
});

test("a sandbox reset that takes things away, and AI usage logged meanwhile, are notes on a green script", async () => {
  const pc = fakePc({ runs: { "x/test-a.mjs": { usage: 2 } }, after: (s) => ({ table: s === "x/test-a.mjs" ? { ...world(), counts: { ...world().counts, actors: 197 } } : world() }) });
  const n = await night(cfg, [tests[0]], {}, pc);
  assert.equal(n.ran[0].change, "green");
  assert.match(n.ran[0].notes.join("; "), /actors: -3.*2 lines of AI usage/);
});

test("a script that runs out of time is red and ends the night", async () => {
  const pc = fakePc({ runs: { "x/test-a.mjs": { code: -1, timedOut: true, text: "PASS 1. set up" } } });
  const results = {}, n = await night(cfg, tests, results, pc);
  assert.equal(pc.log.ran.length, 1);
  assert.match(results["x/test-a.mjs"].why, /stopped after 25 minutes/);
  assert.match(n.stopped, /ran out of time/);
});

test("by hand: only the named scripts, and the reasons left out", async () => {
  const pc = fakePc({ factsAt: () => ({ ...quiet(), pcStep: 1, idle: 1 }) });
  const n = await night(cfg, tests, {}, pc, { only: ["test-c"], ignore: ["pc-step", "idle"] });
  assert.deepEqual(pc.log.ran, ["x/test-c.mjs"]);
  assert.equal(n.stopped, null);
});

test("the switches go off only once nothing is in the way, and what they were is kept for a run that dies", async () => {
  const pc = fakePc();
  await night(cfg, [tests[0]], {}, pc);
  assert.deepEqual(pc.log.remembered, { bedsOn: true, fightSounds: true });
});

test("switches that cannot be put back are said, loudly", async () => {
  const pc = fakePc({ soundsWork: null });
  const n = await night(cfg, [tests[0]], {}, pc);
  assert.deepEqual(n.sounds, { bedsOn: true, fightSounds: true });
  assert.ok(pc.log.said.some((l) => /could not be put back/.test(l)));
  assert.match(report(n, {}, [tests[0]]), /THE SOUND SWITCHES COULD NOT BE PUT BACK/);
});

test("Foundry unreadable after a script ends the night, and is not held against the script", async () => {
  const pc = fakePc({ after: () => ({ table: null }) });
  const results = {}, n = await night(cfg, tests, results, pc);
  assert.equal(results["x/test-a.mjs"].last, "green");
  assert.match(n.stopped, /could not be read after x\/test-a/);
  assert.equal(pc.log.ran.length, 1);
});

test("a fault in the run itself keeps what was run", async () => {
  const pc = fakePc();
  const run = pc.run;
  pc.run = async (t) => { if (t.script === "x/test-c.mjs") throw new Error("disk full"); return run(t); };
  const n = await night(cfg, tests, {}, pc);
  assert.equal(n.ran.length, 2);
  assert.match(n.stopped, /the run itself failed: disk full/);
  assert.deepEqual(pc.log.sounds.at(-1), { bedsOn: true, fightSounds: true });
});

test("the words on the command line", () => {
  assert.deepEqual(argFaults(["--now", "--only", "blows", "--minutes", "30", "--ignore", "pc-step,idle"]), []);
  assert.match(argFaults(["--now", "--minutes", "abc"])[0], /number above 0/);
  assert.match(argFaults(["--now", "--only"])[0], /needs a value/);
  assert.match(argFaults(["--now", "--only", "--minutes", "5"])[0], /needs a value/);
  assert.match(argFaults(["--ignore", "idle"])[0], /only/);
  assert.match(argFaults(["--now", "--ignore", "everything"])[0], /takes/);
});

test("hours that went by with no run are said once", () => {
  const on = { ...DEFAULTS, on: true }, d = new Date(2027, 0, 2, 10, 5);
  assert.equal(missed(on, {}, d), true);
  assert.equal(missed(on, { night: "2027-01-02" }, d), false);
  assert.equal(missed(on, {}, new Date(2027, 0, 2, 3, 0)), false, "before its hours");
  assert.equal(missed({ ...on, on: false }, {}, d), false);
});

// ---------- the PC's side, what can be tried without one ----------
test("what Windows says about the keyboard and the screen", () => {
  assert.deepEqual(readIdle("5400000 1 1\r\n"), { idle: 90, screen: false });
  assert.deepEqual(readIdle("1000 3 2"), { idle: 1000 / 60000, screen: true });
  assert.deepEqual(readIdle("1000 1 0"), { idle: null, screen: false }, "session 0 has no keyboard");
  assert.deepEqual(readIdle("-1 -1 1"), { idle: null, screen: null });
  assert.deepEqual(readIdle(""), { idle: null, screen: null });
});

test("which programs are the PC test line's, and which are this run's own", () => {
  const p = (cmd, name = "node.exe") => ({ name, cmd });
  assert.equal(isTest(p("node dm-kit/build-test/blows/test-blows.mjs")), true);
  assert.equal(isTest(p("node.exe \"J:\\warhammer fantasy roleplay\\Malus DM\\build-test\\campaign-rehearsal\\rehearse.mjs\" --inner")), true, "started outside: the link's real path");
  assert.equal(isTest(p("node.exe J:\\Malus\\repos\\malus-dm-kit\\dm-kit\\build-test\\guide-room\\fight-night.mjs --cap 150")), true);
  assert.equal(isTest(p("node tools/world-change.mjs run world-changes/x.json")), true);
  assert.equal(isTest(p("powershell -File tools/deploy.ps1", "powershell.exe")), true);
  assert.equal(isTest(p("node dm-kit/build-test/nightly/run.mjs --now")), false);
  assert.equal(isTest(p("node.exe C:\\x\\tools\\nightly-tests.mjs")), false);
  assert.equal(isTest(p("node tools/play-copy.mjs")), false);
  assert.equal(isNightly(p("node.exe \"C:\\Users\\daldr\\repos\\malus-dm-kit\\tools\\nightly-tests.mjs\"")), true);
  assert.equal(isPractice(p("msedge.exe --user-data-dir=C:\\tmp\\malus-practice-1", "msedge.exe")), true);
});

test("when a PC step last wrote", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "claude-projects-")), now = Date.now();
  assert.equal(pcStepAgo(path.join(root, "nowhere")), null, "unreadable: unknown");
  mkdirSync(path.join(root, "J--warhammer-fantasy-roleplay-Malus-DM"));
  writeFileSync(path.join(root, "J--warhammer-fantasy-roleplay-Malus-DM", "a.jsonl"), "{}");
  assert.equal(pcStepAgo(root, now), null, "no folder of the clone's: unknown, and it gives way");
  mkdirSync(path.join(root, "J--Malus-repos-malus-dm-kit"));
  assert.equal(pcStepAgo(root, now), 1e6, "the clone's folder with nothing in it: no PC step yet");
  const f = path.join(root, "J--Malus-repos-malus-dm-kit", "s.jsonl");
  writeFileSync(f, "{}");
  utimesSync(f, new Date(now - 20 * 60000), new Date(now - 20 * 60000));
  assert.ok(Math.abs(pcStepAgo(root, now) - 20) < 0.1);
});

test("the PC test line's hold runs out by itself", () => {
  writeFileSync(path.join(cfg.state_dir, "HOLD"), JSON.stringify({ at: 1000, why: "flying mounts" }));
  assert.equal(readHold(cfg, 1000 + 3600000).why, "flying mounts");
  assert.equal(readHold(cfg, 1000 + 5 * 3600000), null);
});

test("a script's own world backup is the night's one backup", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "backup-"));
  assert.equal(backupTaken({ MALUS_BACKUP_TAKEN: dir }), null, "no world in it: not taken for one");
  writeFileSync(path.join(dir, "world.json"), "{}");
  assert.equal(backupTaken({ MALUS_BACKUP_TAKEN: dir }), dir);
  assert.equal(backupTaken({}), null);
});
