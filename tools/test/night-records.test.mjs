// A practice night's own records read back (dm-kit/build-test/practice/night-records.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { runLines, logLines } from "../../dm-kit/build-test/practice/night-records.mjs";

test("runLines: a refused act, a turn, a whisper and a long pause are all there, in time order", () => {
  const t = 1798642800;
  const out = runLines({ records: {
    actions: [{ t: t + 200, login: "Bo", action: { roll: "attack with Pistol" }, result: "refused: the weapon is not loaded" }, { t, login: "Ansel", action: { end: true }, result: "ended" }],
    events: [{ t: t + 1, kind: "turn", round: 2, combatant: "Goblin", passed: "Lambert" }, { t: t + 2, kind: "chat", whisper: ["Bo"], text: "for you  alone" },
      { t: t + 3, kind: "chat", whisper: [], text: "public" }],
    transcript: [{ t: t + 4, role: "dm", text: "What do you do?" }, { t: t + 5, role: "roll", text: "x" }] } }).map((l) => l.replace(/^\[[\d:]+\] /, ""));
  assert.deepEqual(out, ['Ansel: {"end":true} -> ended', "TURN round 2: Goblin (after Lambert)", "WHISPER to Bo: for you alone", "DM: What do you do?",
    "          ... 196 seconds with nothing ...", 'Bo: {"roll":"attack with Pistol"} -> refused: the weapon is not loaded']);
});

test("logLines: the lines between two times, ends included", () => {
  const text = "# Log\n- 09:32:59 [x] a\n- 09:33:01 [x] b\n- 09:35:40 [x] c\n- 09:36:00 [x] d\nplain";
  assert.deepEqual(logLines(text, "09:33-09:35"), ["- 09:33:01 [x] b", "- 09:35:40 [x] c"]);
});
