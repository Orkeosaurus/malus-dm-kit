// The clear-out's rules (dm-kit/build-test/clear-out/clear-engine.mjs, project review item 16): what goes for good and what stays.
// Run anywhere with Node 18+:  node --test tools/test/clear-out.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { sortMessage, sortBinned, plan, chunks, LAST_PLAY, DAY } from "../../dm-kit/build-test/clear-out/clear-engine.mjs";

const NOW = Date.parse("2026-12-26T03:00:00Z"), DEC = Date.parse("2026-12-10T12:00:00Z"), PLAY = Date.parse("2026-11-20T06:30:00Z");
const msg = (o) => sortMessage({ t: DEC, by: "Gamemaster", mode: null, scene: null, actor: null, test: false, waiting: false, ...o }, NOW);
const doc = (o) => sortBinned({ family: "actor", by: "Sandbox setup build", at: "2026-12-10", flagged: true, sandboxPiece: false, playerSheet: false, refs: [], ...o }, NOW);

test("the campaign's own chat always stays", () => {
  assert.equal(msg({ mode: "campaign" }).go, false);
  assert.equal(msg({ mode: "campaign", t: PLAY }).go, false);
  assert.equal(msg({ mode: "campaign", scene: "sandbox", by: "Claude", test: true }).go, false, "even where a test stood");
});

test("the last campaign evening stays unless it is plainly the sandbox's", () => {
  assert.ok(PLAY < LAST_PLAY);
  for (const o of [{}, { scene: "campaign" }, { by: "Claude" }, { scene: "gone" }, { actor: "gone" }]) assert.equal(msg({ t: PLAY, ...o }).go, false, JSON.stringify(o));
  assert.equal(msg({ t: PLAY, mode: "tutorial" }).go, true);
  assert.equal(msg({ t: PLAY, scene: "sandbox" }).go, true);
});

test("the sandbox's, the tests' and the hidden login's chat goes", () => {
  for (const o of [{ mode: "tutorial" }, { scene: "sandbox" }, { scene: "binned" }, { actor: "sandbox" }, { actor: "binned" }, { test: true }, { by: "Claude" }, { scene: "gone" }])
    assert.equal(msg(o).go, true, JSON.stringify(o));
});

test("a day's chat, an unread private note and anything unsure stay", () => {
  assert.equal(msg({ mode: "tutorial", t: NOW - DAY + 1000 }).go, false);
  assert.equal(msg({ mode: "tutorial", waiting: true }).go, false);
  assert.equal(msg({ mode: "tutorial", t: 0 }).go, false);
  assert.match(msg({}).why, /^not sure/);
  assert.match(msg({ scene: "campaign" }).why, /^not sure/);
});

test("a build's leftover in the bin goes; what is used, a player's, new or unmarked stays", () => {
  assert.equal(doc({}).go, true);
  assert.equal(doc({ playerSheet: true, sandboxPiece: true }).go, true, "a player's sandbox copy is a build's piece");
  for (const o of [{ refs: ["scene x"] }, { flagged: false }, { by: "hireling takeover" }, { by: "takeover undone" }, { playerSheet: true }, { at: "2026-12-26" }, { at: null }, { at: "?" }])
    assert.equal(doc(o).go, false, JSON.stringify(o));
});

test("the plan names every id it clears once, and counts what stays", () => {
  const p = plan([{ id: "a", t: DEC, mode: "tutorial", bytes: 10 }, { id: "b", t: DEC, mode: "tutorial", bytes: 5 }, { id: "c", t: DEC, mode: "campaign", bytes: 1 }], sortMessage, NOW);
  assert.deepEqual(p.clear, [{ family: "message", id: "a" }, { family: "message", id: "b" }]);
  assert.deepEqual(p.rows.map((r) => [r.go, r.n, r.bytes]), [[true, 2, 15], [false, 1, 1]]);
  assert.deepEqual(chunks([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunks([], 2), []);
});
