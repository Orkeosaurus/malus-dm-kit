// Tests for tools/start-foundry.mjs (thread "Launch Foundry and log in as GM", 2026-12-03): the step it takes next
// from what it sees. The real launch and login are proved only in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, checkCommand, LAUNCH_MS, LOGIN_MS } from "../start-foundry.mjs";

const malus = { active: true, world: "malus", version: "14.370", users: 1 };
const base = { port: true, status: malus, login: "in", launched: false, sinceLaunch: 0, loginTried: false, sinceLogin: 0 };
const at = (o) => decide({ ...base, ...o });

test("Foundry closed: launch it", () => {
  assert.equal(at({ port: false, status: null, login: "down" }).act, "launch");
});

test("launched and not up yet: wait, then give up after the launch limit", () => {
  assert.equal(at({ port: false, status: null, login: "down", launched: true, sinceLaunch: 60_000 }).act, "wait");
  const r = at({ port: false, status: null, login: "down", launched: true, sinceLaunch: LAUNCH_MS + 1 });
  assert.equal(r.act, "fail");
  assert.match(r.why, /didn't open/);
});

test("launched, server up but the world still loading: wait", () => {
  assert.equal(at({ status: { active: false }, login: "down", launched: true, sinceLaunch: 30_000 }).act, "wait");
  assert.equal(at({ status: null, login: "down", launched: true, sinceLaunch: 30_000 }).act, "wait");
});

test("already running on the setup screen (not launched by us): fail, never pick a world", () => {
  const r = at({ status: { active: false }, login: "down" });
  assert.equal(r.act, "fail");
  assert.match(r.why, /no world open/);
});

test("another world open: fail and name it", () => {
  const r = at({ status: { active: true, world: "other" }, login: "down" });
  assert.equal(r.act, "fail");
  assert.match(r.why, /"other"/);
});

test("Malus open and Claude in: done", () => {
  assert.equal(at({}).act, "done");
  assert.equal(at({ launched: true, sinceLaunch: 90_000 }).act, "done");
});

test("Malus open, Claude not in: log in", () => {
  assert.equal(at({ login: "down" }).act, "login");
  assert.equal(at({ login: "down", launched: true }).act, "login");
});

test("Claude not in and more than one user connected in a Foundry we found running: refuse (a player may be in)", () => {
  const r = at({ login: "down", status: { ...malus, users: 2 } });
  assert.equal(r.act, "fail");
  assert.match(r.why, /player/);
  // A Foundry we launched ourselves had nobody in when it opened.
  assert.equal(at({ login: "down", status: { ...malus, users: 2 }, launched: true }).act, "login");
});

test("login started: wait, then give up after the login limit", () => {
  assert.equal(at({ login: "down", loginTried: true, sinceLogin: 20_000 }).act, "wait");
  const r = at({ login: "down", loginTried: true, sinceLogin: LOGIN_MS + 1 });
  assert.equal(r.act, "fail");
  assert.match(r.why, /claude-login\.log/);
});

test("port answers oddly (not refused, not open): wait a little, then fail", () => {
  assert.equal(at({ port: null, status: null, login: "down", launched: true, sinceLaunch: 5_000 }).act, "wait");
  assert.equal(at({ port: null, status: null, login: "down" }).act, "fail");
});

// The sign-in start's --check (review 2027-01-02): Check Malus with no window, no voice line, its page only on red.
test("Check Malus's command: the windowless Python the settings name, page only when red, no voice", () => {
  const cmd = checkCommand('\uFEFF{"python": "C:\\\\Py\\\\python.exe"}', "J:\\kit\\panel");
  assert.equal(cmd, '"C:\\Py\\pythonw.exe" "J:\\kit\\panel\\check_malus.py" --open-if-problems --no-voice');
  assert.doesNotMatch(cmd, / --open( |$)/);
});

test("Check Malus's command with settings that can't be read: pythonw from the path", () => {
  assert.match(checkCommand("not json", "J:\\kit\\panel"), /^"pythonw\.exe" /);
  assert.match(checkCommand('{"python": "C:\\\\Py\\\\pythonw.exe"}', "P"), /^"C:\\Py\\pythonw\.exe" /);
});
