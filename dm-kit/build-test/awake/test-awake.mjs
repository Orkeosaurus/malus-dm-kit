// The PC stays awake while a player is in the game (brief project-files/briefs/no-windows-stops.md): the PC step. Run from
// the clone's top folder with no player in the game, once the bridge runs the pushed code
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/awake/test-awake.mjs [--player "<login>"]     about 2 minutes
//   node dm-kit/build-test/awake/test-awake.mjs --after                  16 minutes later or more: it has let go
//   1 Windows drops a request with the thread that made it, and keeps the keeper's (power.py);
//   2 with nobody in, the bridge does not hold the PC awake;
//   3 a player logs in (a headless browser window of the test's own): the bridge holds it within 40 s, and Windows says so;
//   4 the player leaves: still held, for 15 minutes (an F5, a dropped line); --after sees the end of that;
//   5 Check Malus's Windows restart row, beside what Windows keeps.
// It changes nothing in the world. Prints PASS / FAIL / INFO lines; exits 1 if any check failed. GENERIC: the logins come
// from Foundry.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { playerWindow } from "../player-window.mjs";
import { HERE as LIB, PANEL, sleep, pass, fail, info, check, done, get, foundry } from "../fresh-conversation/lib.mjs";

const argv = process.argv.slice(2);
const PYTHON = JSON.parse(fs.readFileSync(path.join(PANEL, "check-config.json"), "utf8")).python;
const power = (what) => JSON.parse(execFileSync(PYTHON, [path.join(LIB, "..", "awake", "power.py"), what], { encoding: "utf8", timeout: 30000 }));
const J = JSON.stringify;
async function until(test, ms) {
  for (const end = Date.now() + ms; ; await sleep(1000)) { const v = await test(); if (v || Date.now() > end) return v; }
}

const first = await get("/awake").catch(() => null);
if (!first || first.held === undefined) { fail("0. the bridge knows /awake: restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs", first); done(); }
if (first.why.includes("practice")) { fail("0. no practice night is on", first); done(); }

if (argv.includes("--after")) {
  check(!first.held && !first.why.length, "4. the bridge has let go", first);
  info(`Windows: ${J(power("state"))} (another program may hold it: a video, a call)`);
  done();
}

const t = power("threads");
if (t.before) info(`1. another program keeps the PC awake already, so Windows cannot show ours: ${J(t)}`);
else {
  check(t.during === true && t.thread_ended === false, "1. a request ends with the thread that made it", t);
  check(t.keeper === true && t.keeper_let_go === false, "1. the keeper's stands until it lets go", t);
}

const f = await foundry();
if (!f.ev) { fail("2. the hidden Claude login answers", f.why); done(); }
const on = await f.ev("game.users.filter((u) => u.active && !u.isGM).map((u) => u.name)");
if (on.length) { fail("2. no player is in the game", on.length); done(); }
if (first.held) info(`2. still held from a player who left less than 15 minutes ago: ${J(first)}`);
else pass("2. nobody in: not held");

const at = argv.indexOf("--player");
const name = at >= 0 ? argv[at + 1] : await f.ev(`(() => {
  const free = game.users.filter((u) => !u.isGM && !u.active);
  return (free.find((u) => game.actors.some((a) => /\\(Tutorial\\)$/.test(a.name) && a.testUserPermission(u, "OWNER"))) ?? free[0])?.name ?? null;
})()`);
if (!name) { fail("3. a player's login to test with"); done(); }
const W = playerWindow({ port: 9351 });
try {
  await W.open(name);
  const seen = await until(async () => { const a = await get("/awake"); return a.held && a.why.includes("players") ? a : null; }, 40000);
  check(!!seen, "3. a player is in: the bridge holds the PC awake", await get("/awake"));
  check(power("state").system === true, "3. Windows says the PC is held awake", power("state"));
} catch (e) {
  fail("3. a player's window opened", e.message);
} finally {
  await W.close();
}
await sleep(70000);                                  // past the minute after which the logins' last word is old
const left = await get("/awake");
check(left.held, "4. a minute after the player left it is still held", left);
info(`4. run it again with --after from ${new Date(Date.now() + 15 * 60000).toLocaleTimeString("en-US")} on`);

const r = power("restart");
info(`5. Windows keeps: ${J(r.raw)}, restart waiting: ${r.read.waiting}`);
check(["ok", "warn"].includes(r.row?.state), "5. Check Malus has its Windows restart row", r.row);
info(`5. ${r.row?.state}: ${r.row?.detail} ${r.row?.fix ?? ""}`);
done();
