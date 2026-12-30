// Tests for the Tone button (malus-narrator/tone.js, world cards #114 Build 2, decision 14): Dustin's own Gamemaster
// window, or the owner's seat (#168; owners-seat.test.mjs), sets or clears a short mood line for the story DM; the bridge (tone.py) puts it on the prompts. Run anywhere
// with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const T = await import(pathToFileURL(path.join(MOD, "tone.js")).href);

const DUSTIN = { id: "u1", name: "Dustin", isGM: true };
globalThis.game = { users: [DUSTIN], actors: [], settings: { get: () => "" } };   // no PC is played from the GM login: no owner's seat
const TONE = { text: "Bleak and wet", since: 1_766_000_000, by: "Dustin" };

test("only a human Gamemaster window may set it", () => {
  assert.equal(T.canSet(DUSTIN), true);
  assert.equal(T.canSet({ name: "Claude", isGM: true }), false);
  assert.equal(T.canSet({ name: "Sable", isGM: false }), false);
  assert.equal(T.canSet(null), false);
});

test("the button says whether one is set, and for which mode", () => {
  assert.equal(T.buttonText(null), "Tone");
  assert.equal(T.buttonText(TONE), "Tone: on");
  assert.match(T.buttonTitle(TONE, "tutorial"), /sandbox DM's Tone line.*"Bleak and wet"/);
  assert.match(T.buttonTitle(null, "campaign"), /for the campaign DM/);
});

test("the dialog: the mode, the rule, the current line escaped, at most 150 characters", () => {
  const html = T.dialogContent({ ...TONE, text: 'a "quote" <b>' }, "campaign");
  assert.match(html, /for the campaign DM/);
  assert.match(html, /never goes above Rule Zero, the rules or a book's facts/);
  assert.match(html, /maxlength="150"/);
  assert.match(html, /value="a &quot;quote&quot; &lt;b&gt;"/);
  assert.match(html, /by Dustin/);
  assert.doesNotMatch(T.dialogContent(null, "tutorial"), /Set .* by/);
});

test("what the bridge is asked for each answer", () => {
  assert.equal(T.request(null, TONE), null, "closed");
  assert.equal(T.request("cancel", TONE), null);
  assert.deepEqual(T.request("clear", TONE), { clear: true });
  assert.equal(T.request("clear", null), null, "nothing to clear");
  assert.deepEqual(T.request({ text: "  Light,\n a lark " }, null), { text: "Light, a lark" });
  assert.deepEqual(T.request({ text: "   " }, TONE), { clear: true }, "an emptied box and Set clears it");
  assert.equal(T.request({ text: "" }, null), null);
  assert.equal(T.request({ text: "Bleak and wet" }, TONE), null, "unchanged: nothing sent");
});

function fakes(answer, tone = null) {
  const calls = [], notes = [];
  const api = async (p, body) => {
    calls.push([p, body]);
    if (p.startsWith("/tone?")) return { ok: true, tone };
    return { ok: true, tone: body.clear ? null : { text: body.text, since: 1, by: body.user } };
  };
  let shown = null;
  const D = { wait: async (opts) => { shown = opts; return typeof answer === "function" ? answer(opts) : answer; } };
  const notify = { info: (m) => notes.push(["info", m]), warn: (m) => notes.push(["warn", m]) };
  return { calls, notes, deps: { api, mode: () => "tutorial", user: DUSTIN, D, notify }, shown: () => shown };
}

test("toneDialog: Set reads the box and posts it with the login's name; Clear clears; Cancel sends nothing", async () => {
  const set = fakes((opts) => opts.buttons.find((b) => b.action === "set").callback({}, { form: { elements: { tone: { value: "Grim" } } } }));
  assert.deepEqual(await T.toneDialog(set.deps), { text: "Grim", since: 1, by: "Dustin" });
  assert.deepEqual(set.calls, [["/tone?mode=tutorial", undefined], ["/tone", { text: "Grim", user: "Dustin", user_id: "u1", gm: true }]]);
  assert.deepEqual(set.shown().buttons.map((b) => b.action), ["set", "cancel"], "no Clear while none is set");
  assert.match(set.shown().window.title, /sandbox/);
  assert.equal(set.notes[0][0], "info");

  const clear = fakes("clear", TONE);
  assert.equal(await T.toneDialog(clear.deps), null);
  assert.deepEqual(clear.calls.at(-1), ["/tone", { clear: true, user: "Dustin", user_id: "u1", gm: true }]);
  assert.deepEqual(clear.shown().buttons.map((b) => b.action), ["set", "clear", "cancel"]);

  const cancel = fakes("cancel", TONE);
  assert.deepEqual(await T.toneDialog(cancel.deps), TONE);
  assert.equal(cancel.calls.length, 1, "only the read");
});

test("toneDialog: the Claude login and a player never get as far as asking", async () => {
  for (const user of [{ name: "Claude", isGM: true }, { name: "Sable", isGM: false }]) {
    const f = fakes("cancel");
    assert.equal(await T.toneDialog({ ...f.deps, user }), null);
    assert.equal(f.calls.length, 0);
  }
});

test("toneDialog: a refusal or no bridge is said, and the old line stands", async () => {
  const f = fakes(() => ({ text: "x".repeat(10) }), TONE);
  f.deps.api = async (p) => (p.startsWith("/tone?") ? { ok: true, tone: TONE } : { ok: false, error: "only a Gamemaster login sets the Tone" });
  assert.deepEqual(await T.toneDialog(f.deps), TONE);
  assert.deepEqual(f.notes, [["warn", "Tone: only a Gamemaster login sets the Tone"]]);
  const g = fakes("cancel");
  g.deps.api = async () => { throw new TypeError("fetch failed"); };
  assert.equal(await T.toneDialog(g.deps), null);
  assert.match(g.notes[0][1], /isn't running/);
});

test("the panel: the button asks the bridge itself, never the players' relay, and /tone is never relayed", () => {
  const src = readFileSync(path.join(MOD, "panel.js"), "utf8");
  assert.match(src, /initToneButton\(toneBtn, \{ api: \(p, body\) => direct\(/);
  const relay = src.match(/if \(!\/\^\\\/\(([^)]+)\)/);
  assert.ok(relay, "the relay's list of paths");
  assert.ok(!relay[1].split("|").includes("tone"), "the players' relay never carries /tone");
  assert.ok(!relay[1].split("|").includes("known"), "nor /known");
});
