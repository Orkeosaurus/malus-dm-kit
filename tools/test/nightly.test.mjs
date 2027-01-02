// The nightly run of the Foundry tests (brief project-files/briefs/nightly-tests.md): what needs no PC.
//   node --test tools/test/nightly.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULTS, dayOf, due, failLines, giveWay, idOf, inWindow, judge, lastCall, lintList, order, report, worldChanges, REASONS } from "../nightly/engine.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const file = JSON.parse(readFileSync(path.join(REPO, "tools", "nightly", "nightly.json"), "utf8"));
const cfg = { ...DEFAULTS, ...file };
const at = (h, m = 0, day = 2) => new Date(2027, 0, day, h, m);
// a PC where nothing is in the way
const quiet = () => ({ running: null, hold: null, pause: false, foundry: true,
  table: { players: [], others: [], fights: 0 }, dm: false, practice: false, tests: [], pcStep: 600, idle: 300, screen: false });

test("the run is switched off until Dustin's standing yes", () => {
  assert.equal(file.on, false);
  assert.match(due(cfg, {}, at(5)).why, /switched off/);
});

test("it is due once a night, inside its hours", () => {
  const on = { ...cfg, on: true };
  assert.deepEqual(due(on, {}, at(5)), { run: true });
  assert.match(due(on, {}, at(12)).why, /begins between/);
  assert.match(due(on, { night: dayOf(at(5)) }, at(6)).why, /done/);
  assert.deepEqual(due(on, { night: dayOf(at(5, 0, 1)) }, at(5)), { run: true });
  assert.deepEqual(due(cfg, { night: dayOf(at(12)) }, at(12), { now: true }), { run: true }, "by hand: whatever the switch says");
});

test("hours that cross midnight", () => {
  const late = { start_hour: 23, end_hour: 3 };
  assert.equal(inWindow(late, at(23, 30)), true);
  assert.equal(inWindow(late, at(2)), true);
  assert.equal(inWindow(late, at(3)), false);
  assert.equal(lastCall({ start_hour: 4, end_hour: 9 }, at(8, 50)), true);
  assert.equal(lastCall({ start_hour: 4, end_hour: 9 }, at(8, 30)), false);
});

test("a quiet PC is not in its way", () => assert.equal(giveWay(quiet(), cfg), null));

test("it gives way to a game, the PC test line, and Dustin at the PC", () => {
  const why = (change) => giveWay({ ...quiet(), ...change }, cfg)?.name;
  assert.equal(why({ table: { players: ["Sable"], others: ["Sable"], fights: 0 } }), "players");
  assert.equal(why({ table: { players: [], others: ["Gamemaster"], fights: 0 } }), "logins");
  assert.equal(why({ table: { players: [], others: [], fights: 1 } }), "fight");
  assert.equal(why({ hold: { why: "flying mounts" } }), "hold");
  assert.equal(why({ pause: true }), "sync");
  assert.equal(why({ tests: ["node dm-kit/build-test/blows/test-blows.mjs"] }), "tests");
  assert.equal(why({ pcStep: 10 }), "pc-step");
  assert.equal(why({ practice: true }), "practice");
  assert.equal(why({ dm: "campaign" }), "dm");
  assert.equal(why({ idle: 5 }), "idle");
  assert.equal(why({ screen: true }), "screen");
  assert.equal(why({ running: 4242 }), "running");
  assert.equal(why({ table: null, foundry: false }), "foundry");
  assert.match(giveWay({ ...quiet(), table: null, foundry: false }, cfg).why, /closed/);
  assert.match(giveWay({ ...quiet(), table: null }, cfg).why, /hidden Claude login/);
});

test("what it cannot read gives way too", () => {
  for (const k of ["dm", "tests", "pcStep", "idle", "screen"])
    assert.ok(giveWay({ ...quiet(), [k]: null }, cfg), `${k} unknown`);
});

test("a reason left out by hand is passed over, the others still hold", () => {
  const f = { ...quiet(), pcStep: 1, idle: 1 };
  assert.equal(giveWay(f, cfg, ["pc-step"]).name, "idle");
  assert.equal(giveWay(f, cfg, ["pc-step", "idle"]), null);
  assert.equal(giveWay({ ...f, table: { players: ["Riki"], others: ["Riki"], fights: 0 } }, cfg, ["pc-step", "idle"]).name, "players");
  assert.ok(REASONS.includes("pc-step") && REASONS.includes("idle"));
});

test("the list: every script is there, once, and takes no argument for a watched run", () => {
  const exists = (s) => existsSync(path.join(REPO, "dm-kit", "build-test", s));
  assert.deepEqual(lintList(file.tests, exists), []);
  assert.ok(file.tests.length >= 40);
  assert.match(lintList([{ script: "../tools/deploy.ps1" }], () => true)[0], /not a script/);
  assert.match(lintList([{ script: "a/test-a.mjs" }, { script: "a/test-a.mjs" }], () => true)[0], /twice/);
  assert.match(lintList([{ script: "a/test-a.mjs", args: ["--dm"] }], () => true)[0], /nobody watches/);
  assert.match(lintList([{ script: "a/test-a.mjs" }], () => false)[0], /no such script/);
  assert.match(lintList([], () => true)[0], /empty/);
});

test("no listed script sends the DM a line, plays a night, or is one of the sound tests", () => {
  for (const t of file.tests) {
    const src = readFileSync(path.join(REPO, "dm-kit", "build-test", t.script), "utf8");
    assert.doesNotMatch(src, /"\/say"|\bplay\(|fight-night\.mjs/, `${t.script} can start a DM turn`);
    assert.doesNotMatch(t.script, /background-sounds|music|voice|sign-in|practice\//, t.script);
  }
});

test("tonight's order: never run first, then the longest ago", () => {
  const tests = ["a", "b", "c", "d"].map((x) => ({ script: `x/test-${x}.mjs` }));
  const results = { "x/test-a.mjs": { at: 300 }, "x/test-c.mjs": { at: 100 } };
  assert.deepEqual(order(tests, results).map(idOf), ["x/test-b.mjs", "x/test-d.mjs", "x/test-c.mjs", "x/test-a.mjs"]);
  assert.deepEqual(order(tests, results, ["test-a", "test-d"]).map(idOf), ["x/test-d.mjs", "x/test-a.mjs"]);
  assert.equal(idOf({ script: "x/test-a.mjs", args: ["--no-player"] }), "x/test-a.mjs --no-player");
});

test("a result beside the last one", () => {
  const green = judge(undefined, { ok: true, at: 1000, minutes: 3 });
  assert.equal(green.change, "green");
  assert.equal(green.rec.green_at, 1000);
  const red = judge(green.rec, { ok: false, at: 2000, why: "exit 1", lines: ["FAIL 3. the blow lands"] });
  assert.equal(red.change, "went red");
  assert.deepEqual([red.rec.last, red.rec.green_at, red.rec.red_since], ["red", 1000, 2000]);
  const still = judge(red.rec, { ok: false, at: 3000 });
  assert.equal(still.change, "still red");
  assert.equal(still.rec.red_since, 2000, "red since the night it went red");
  assert.equal(judge(still.rec, { ok: true, at: 4000 }).change, "green again");
  const never = judge(undefined, { ok: false, at: 500 });
  assert.equal(never.change, "never green");
  assert.equal(judge(never.rec, { ok: false, at: 600 }).change, "never green");
  assert.equal(judge(never.rec, { ok: false, at: 600 }).rec.red_since, 500);
});

test("the lines kept from a failed script", () => {
  const out = "PASS 1. set up\nFAIL 2. the blow lands\n     got: {\"wounds\":0}\nINFO x\nFAIL 3. told once\n1 check(s) FAILED";
  assert.deepEqual(failLines(out), ["FAIL 2. the blow lands", "got: {\"wounds\":0}", "FAIL 3. told once"]);
  assert.deepEqual(failLines("it\nfell\nover\nTypeError: x is not a function"), ["fell", "over", "TypeError: x is not a function"]);
  assert.equal(failLines(`FAIL ${"x".repeat(900)}`)[0].length, 300);
});

test("what a script left in the world", () => {
  const w = { active: "s1", activeName: "The Old Toll Inn", counts: { scenes: 40, actors: 200 }, fights: 0, others: [] };
  assert.deepEqual(worldChanges(w, { ...w }), []);
  const left = worldChanges(w, { ...w, active: "s2", activeName: "zz Test", counts: { scenes: 41, actors: 198 }, fights: 1, others: ["Dustin (Player)"] });
  assert.equal(left.length, 5);
  assert.match(left[1].text, /scenes: \+1/);
  assert.deepEqual([left[0].scene, left[1].left, left[2].left], [true, true, false], "a reset that takes things away is told, not held against it");
  assert.match(left[2].text, /actors: -2/);
  assert.equal(worldChanges(w, null)[0].left, true);
});

test("the report leads with what went from green to red", () => {
  const tests = ["a", "b", "c"].map((x) => ({ script: `x/test-${x}.mjs` }));
  const results = {
    "x/test-a.mjs": { last: "red", at: at(5).getTime(), green_at: at(5, 0, 1).getTime(), red_since: at(5).getTime(), why: "a check failed", lines: ["FAIL 2. the `blow` lands"] },
    "x/test-b.mjs": { last: "green", at: at(5).getTime(), green_at: at(5).getTime() },
  };
  const night = { began: at(4, 15).getTime(), ended: at(5, 2).getTime(), stopped: "the PC was used 1 minute ago", left: 1, skipped: null,
    ran: [{ id: "x/test-a.mjs", change: "went red" }, { id: "x/test-b.mjs", change: "green", notes: ["2 lines of AI usage were logged while it ran"] }] };
  const text = report(night, results, tests);
  assert.match(text, /2027-01-02 04:15 to 05:02: 2 scripts run, 1 WENT FROM GREEN TO RED/);
  assert.match(text, /stopped early: the PC was used 1 minute ago/);
  assert.ok(text.indexOf("## Went from green to red") < text.indexOf("## Where every script stands"));
  assert.match(text, /last green 2027-01-01 05:00/);
  assert.match(text, /FAIL 2\. the 'blow' lands/);
  assert.match(text, /note: 2 lines of AI usage/);
  assert.match(text, /3 on the list: 1 green, 1 red, 1 not run yet/);
  const none = report({ began: at(8, 50).getTime(), skipped: "a game is on (Sable)", ran: [] }, results, tests);
  assert.match(none, /2027-01-02: it did not run\.\*\* A game is on \(Sable\)\./);
});
