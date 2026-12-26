// The table is told when the DM stops (issue #137, brief project-files/briefs/dm-stopped.md): the PC step. Run from the
// clone's top folder with no player in the game, after the bridge runs the pushed code
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and the Gamemaster window, if one is open, was reloaded
// (reload-gm.mjs --if-stale). It reloads the hidden Claude login itself:
//   node dm-kit/build-test/dm-stopped/test-dm-stopped.mjs
// The sandbox DM is made to fail by a switch of the bridge's (POST /dm-stopped, in memory only), so no failure costs a call:
// (Its lines begin with "I" or name the DM, so the gatekeeper sends each one on.)
//   1 a line said while the plan's limit is "reached": one line in chat from Table help with the reason and the time, for
//     everyone, and the status line says when it is back;
//   2 the same again: nothing more in chat, but the panel's log has it;
//   3 once the time has passed the status line says so;
//   4 a passing failure, twice: told in chat each time; none of the chat lines went to the DM;
//   5 the switch off: the DM answers (one real sandbox turn) and the status line is "Your move." again;
//   6 the real plan: both shares known after Check Malus's own small call (one Haiku call), and the row Check Malus makes.
// About 2 minutes. It leaves its three chat lines in the world's chat. Prints PASS / FAIL / INFO; exits 1 on a FAIL.
// GENERIC: it knows no campaign, PC or player.
import { execFileSync } from "node:child_process";
import { MODE, sleep, fail, info, check, done, get, post, state, play, preflight } from "../fresh-conversation/lib.mjs";
import { reloadClaude } from "../fight-engine/fight-lib.mjs";

const { f } = await preflight();
const set = (fail_, more = {}) => post("/dm-stopped", { mode: MODE, fail: fail_, ...more });
if (!(await get("/claude-plan").catch(() => null))) {
  fail("0. the bridge runs this build (GET /claude-plan): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs");
  done();
}
check(await reloadClaude(), "0. the hidden login is in again, with the module's files as they are on disk");

// The chat lines with a mark of this build since `at`, and the status line this login's module makes of GET /state.
const lines = (at) => f.ev(`game.messages.filter((m) => m.timestamp >= ${at} && m.flags?.world?.malusDM?.kind === "stopped")
  .map((m) => ({ from: m.speaker?.alias, text: m.content.replace(/<[^>]+>/g, ""), whisper: m.whisper.length, mode: m.flags.world.malusDM.mode }))`);
const strip = async () => {
  const st = await state(MODE, 999999);
  return f.ev(`import(new URL("modules/malus-narrator/typing.js", location.origin + "/").href)
    .then((m) => m.statusLine(${JSON.stringify({ ...st, history: [] })}, game.user.id))`);
};
const at = await f.ev("Date.now()"), from = (await state()).count;
const say = async (text) => { const r = await play(text, { timeoutMs: 180000 }); await sleep(2500); return r; };

try {
  // ---------- 1. a limit ----------
  const back = Date.now() / 1000 + 45;
  await set("limit", { back_in: 45 });
  await say("I look around the room.");
  let got = await lines(at);
  check(got.length === 1 && got[0].from === "Table help" && !got[0].whisper && got[0].mode === MODE
    && /5-hour limit\. It should be back at \d+:\d\d [AP]M\. The last line/.test(got[0].text), "1. one chat line for everyone: why, and when it is back", got);
  let s = await strip();
  check(s.err && /^The DM has stopped\. Back at \d+:\d\d [AP]M\.$/.test(s.text), "1. the status line says so, not \"Your move.\"", s);

  // ---------- 2. again ----------
  const r = await say("DM, are you there?");
  got = await lines(at);
  check(got.length === 1, "2. the same stop is not told twice in chat", got);
  check(r.entries.some((e) => e.role === "error" && !e.clip), "2. the panel's log has it all the same", r.entries.map((e) => e.role));

  // ---------- 3. its time has passed ----------
  await sleep(Math.max(0, (back - Date.now() / 1000) * 1000) + 1500);
  s = await strip();
  check(s.text === "The DM should be back. Say your last line again.", "3. after that time the status line says to try again", s);

  // ---------- 4. a passing failure ----------
  await set("servers");
  await say("I sit down.");
  await say("I stand up again.");
  got = (await lines(at)).slice(1);
  check(got.length === 2 && got.every((l) => /Claude's own servers.*Say your last line again/.test(l.text)), "4. a lost line is told each time", got);
  const sent = (await state(MODE, from)).history.filter((e) => e.role !== "error" && /DM has stopped|DM couldn't answer/.test(e.text));
  check(!sent.length, "4. none of these lines went to the DM", sent);
} finally {
  await set(null);
}

// ---------- 5. it answers again ----------
const r = await say("I look out of the window.");
check(r.entries.some((e) => e.role === "dm"), "5. with the switch off the DM answers", r.entries.map((e) => `${e.role}: ${e.text}`));
const s = await strip();
check(s.text === "Your move." && !(await state(MODE, 999999)).stopped, "5. the status line is itself again", s);

// ---------- 6. the real plan ----------
const h = await post("/hand-test", { mode: MODE }).catch((e) => ({ ok: false, why: String(e?.message ?? e) }));
const { plan } = await get("/claude-plan");
check(["five_hour", "seven_day"].every((w) => plan?.windows.some((x) => x.window === w && x.used >= 0 && x.resets > Date.now() / 1000)),
  "6. how much of the plan is used, for both limits", { plan, hand: h });
const row = JSON.parse(execFileSync("python", ["-c", "import sys; sys.path.insert(0, 'dm-kit/panel'); import check_malus as c, json; "
  + "print(json.dumps(c.check_plan(c.load_config(), {'health': {}, 'hand_test': {'ok': True}})))"], { encoding: "utf8" }));
check(["ok", "warn"].includes(row.state) && /5-hour \d+%.*weekly \d+%/.test(row.detail), "6. Check Malus's row", row);
info(`6. it reads: [${row.state}] ${row.detail}`);
done();
