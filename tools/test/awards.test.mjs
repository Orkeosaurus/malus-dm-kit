// Tests for malus-narrator/awards.js (XP by the book, issue #97): who sees the card, the per-PC sums, the amount
// limits, what Approve sends, and the tripwire. The bridge side: dm-kit/panel/test_awards.py.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = "dm-kit/voice/foundry-module/malus-narrator/";
const { canSeeCard, clampAmount, cardModel, approveRows, riseOutside, reopens } =
  await import(pathToFileURL(path.join(ROOT, M, "awards.js")).href);

const VIEW = { open: true, id: "p1", rev: 4, since: "2026-12-06", session_mark: "2026-12-06 19:00", rows: [
  { id: "r1", pc: "Miri", kind: "xp", amount: 100, reason: "the session, good" },
  { id: "r2", pc: "Lambert", kind: "xp", amount: 50, reason: "roleplaying" },
  { id: "r3", pc: "miri", kind: "xp", amount: 50, reason: "short-term Ambition" },
  { id: "r4", pc: "Lambert", kind: "fate", amount: 1, reason: "the adventure's end" }] };

test("only a human GM login sees the card, or the owner's seat (owners-seat.test.mjs): never the Claude login, never a player", () => {
  globalThis.game = { users: [], actors: [], settings: { get: () => "" } };   // no PC is played from the GM login: no owner's seat
  assert.equal(canSeeCard({ name: "Gamemaster", isGM: true }), true);
  assert.equal(canSeeCard({ name: "Claude", isGM: true }), false);
  assert.equal(canSeeCard({ name: "Sable", isGM: false }), false);
  assert.equal(canSeeCard(null), false);
});

test("the rows are grouped by PC with XP now and after", () => {
  const g = cardModel(VIEW, (pc) => ({ Miri: 1200, Lambert: 900 })[pc] ?? null);
  assert.deepEqual(g.map((x) => [x.pc, x.rows.length, x.now, x.after, x.stats]),
    [["Miri", 2, 1200, 1350, []], ["Lambert", 2, 900, 950, ["fate +1"]]]);
});

test("a changed amount and a struck row change the sums, and a missing sheet says so", () => {
  const g = cardModel(VIEW, () => null, { r1: { amount: 75 }, r3: { struck: true }, r4: { amount: 0 } });
  assert.equal(g[0].add, 75);
  assert.equal(g[0].after, null);
  assert.equal(g[0].rows[0].changed, true);
  assert.equal(g[1].rows[1].struck, true);
  assert.deepEqual(g[1].stats, []);
});

test("amount limits: xp 0 to 1000 in steps of 5, Fate and Resilience 0 to 5", () => {
  assert.equal(clampAmount("xp", 33), 35);
  assert.equal(clampAmount("xp", 5000), 1000);
  assert.equal(clampAmount("xp", -20), 0);
  assert.equal(clampAmount("fate", 9), 5);
  assert.equal(clampAmount("xp", "abc"), null);
});

test("Approve sends only the rows Dustin changed or struck", () => {
  assert.deepEqual(approveRows(VIEW, { r1: { amount: 100 }, r2: { amount: 25 }, r3: { struck: true } }),
    [{ id: "r2", amount: 25 }, { id: "r3", struck: true }]);
  assert.deepEqual(approveRows(VIEW, {}), []);
});

test("the tripwire: a rise outside an approved award, never an approved one or a spend", () => {
  assert.equal(riseOutside(1200, 1300, {}), 100);
  assert.equal(riseOutside(1200, 1300, { malusAward: true }), 0);
  assert.equal(riseOutside(1200, 1200, {}), 0);
  assert.equal(riseOutside(1200, 1100, {}), 0);
});

test("a card set aside comes back for a new proposal or a new session", () => {
  assert.equal(reopens(VIEW, null), true);
  assert.equal(reopens(VIEW, { id: "p1", mark: "2026-12-06 19:00" }), false);
  assert.equal(reopens(VIEW, { id: "p1", mark: "2026-12-05 19:00" }), true);
  assert.equal(reopens(VIEW, { id: "p0", mark: "2026-12-06 19:00" }), true);
  assert.equal(reopens({ ...VIEW, open: false }, null), false);
});

test("the players' relay never carries /awards", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(path.join(ROOT, M, "panel.js"), "utf8");
  const rx = src.match(/if \(!\/\^\\\/\(([^)]*)\)/);
  assert.ok(rx, "the relay's path list");
  assert.ok(!rx[1].split("|").includes("awards"));
});
