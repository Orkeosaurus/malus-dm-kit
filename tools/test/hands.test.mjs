// Tests for "a PC's turn and token are its player's" (Rule Zero slips, issue #110; brief
// project-files/briefs/rule-zero-slips.md, "How to check it worked"): the pure half (hands-engine.js), the turn hold in
// combat.js's "> Combat:" lines against Foundry mocks, and the Gamemaster window's guard on a PC's token (hands.js).
// The real check is dm-kit/build-test/rule-zero-slips/test-rule-zero-slips.mjs in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const E = await import(MOD("hands-engine.js"));

// ---------------------------------------------------------------- the words that end a turn (decision A1)
test("a line that is only a turn-ending word ends the turn", () => {
  for (const s of ["done", "Done.", "pass", "I pass", "end turn", "End my turn!", "that's my turn", "That's it.", "nothing else",
    "I'm done", "(done)", "((pass))", "/ooc done", "ok, done", "Right, that's all", "skip my turn", "<p>done</p>", "I wait"]) {
    assert.equal(E.endsTurn(s), true, s);
  }
});

test("a move, talk, a question or an action never ends a turn", () => {
  for (const s of ["Lambert edges round the stable corner", "is it done?", "done with the timber, now I swing at him",
    "pass me the rope", "wait!", "What do I see?", "I'm done for if he hits me", "", null]) {
    assert.equal(E.endsTurn(s), false, String(s));
  }
});

// ---------------------------------------------------------------- may a PC's turn be left? (decisions A1 to A6)
const pcTurn = (more = {}) => ({ pc: true, name: "Lambert", canAct: true, playerIn: true, acts: [], ...more });

test("a PC's turn with nothing from its player is held", () => {
  assert.deepEqual(E.turnVerdict(pcTurn()), { leave: false });
});

test("a move, talk or a question from the player still holds it (0051 run 1, round 3)", () => {
  const acts = [{ text: "(Which token is the goblin two yards off Lambert?)" }, { text: "Lambert keeps his timber up and heads round the path" },
    { move: true }];
  assert.deepEqual(E.turnVerdict(pcTurn({ acts })), { leave: false });
});

test("a roll by its player, a turn-ending word or the End my turn click lets it go", () => {
  assert.deepEqual(E.turnVerdict(pcTurn({ acts: [{ roll: true }] })), { leave: true, why: "roll" });
  assert.deepEqual(E.turnVerdict(pcTurn({ acts: [{ text: "Lambert waits" }, { text: "done" }] })), { leave: true, why: "word" });
  assert.deepEqual(E.turnVerdict(pcTurn({ acts: [{ click: true }] })), { leave: true, why: "click" });
});

test("an NPC's turn, a PC who cannot act and a PC whose player is away are not waited for", () => {
  assert.deepEqual(E.turnVerdict({ pc: false, name: "Goblin 1" }), { leave: true, why: "not a pc" });
  assert.deepEqual(E.turnVerdict(pcTurn({ canAct: false })), { leave: true, why: "cannot act" });
  assert.deepEqual(E.turnVerdict(pcTurn({ playerIn: false })), { leave: true, why: "away" });
  assert.deepEqual(E.turnVerdict(null), { leave: true, why: "not a pc" });
});

test("a PC can act unless Unconscious, Surprised or defeated on the tracker", () => {
  assert.equal(E.canAct({ statuses: ["prone", "bleeding"], defeated: false }), true);
  assert.equal(E.canAct({ statuses: ["unconscious"], defeated: false }), false);
  assert.equal(E.canAct({ statuses: ["surprised"], defeated: false }), false);
  assert.equal(E.canAct({ statuses: [], defeated: true }), false);
  assert.equal(E.canAct({}), true);
});

test("a turn the tracker reached in a burst counts the player's word from the turn before (CATCH_UP)", () => {
  assert.equal(E.sinceOf({ at: 100_000, prevAt: 40_000 }, 100_004), 40_000);   // reached 4 s ago: the turn before counts
  assert.equal(E.sinceOf({ at: 100_000, prevAt: 40_000 }, 130_000), 100_000);  // a real turn: from its own start
  assert.equal(E.sinceOf(null, 1_000_000), 1_000_000 - E.UNKNOWN_START_MS);     // unknown (a reload): the last ten minutes
});

// ---------------------------------------------------------------- the lines
test("the held note says it did nothing, names the PC and the player, and never offers to pass", () => {
  const n = E.heldNote({ cmd: "next", pc: "Lambert (Tutorial)", players: ["Ansel"] });
  assert.match(n, /^"> Combat: next" did nothing/);
  assert.match(n, /still Lambert \(Tutorial\)'s turn/);
  assert.match(n, /Ansel has been shown the End my turn button/);
  assert.match(n, /Rule Zero/);
  assert.doesNotMatch(n, /you may pass|pass it for/i);
  const two = E.heldNote({ cmd: "next 3", pc: "Gundrik", players: ["Bo", "Dustin"], moved: 2 });
  assert.match(two, /Bo and Dustin have been shown/);
  assert.match(two, /2 turns moved on before it/);
});

test("the ended note names who ended it and whose turn it is now", () => {
  assert.match(E.endedNote({ player: "Ansel", pc: "Lambert", next: "Goblin 2", nextPC: false }), /Ansel ended Lambert's turn\. It is Goblin 2's turn: play it\./);
  assert.match(E.endedNote({ player: "Ansel", pc: "Lambert", next: "Gundrik", nextPC: true }), /It is Gundrik's turn, a PC's: wait for their player\./);
  assert.match(E.endedNote({ player: "Ansel", pc: "Lambert", next: null }), /Ansel ended Lambert's turn\./);
});

// ---------------------------------------------------------------- the GM window's guard on a PC's token (decision B)
const mv = (more = {}) => ({ tableGM: true, pcToken: true, method: "api", marked: false, allowed: false, ...more });

test("the DM's tools moving a PC's token in the Gamemaster window are refused", () => {
  assert.equal(E.moveVerdict(mv()), "refuse");
  assert.equal(E.moveVerdict(mv({ method: undefined })), "refuse");
  assert.equal(E.moveVerdict(mv({ method: "config" })), "refuse");
});

test("a person's hand, code's own mark, an NPC and any other window are let through", () => {
  for (const m of ["dragging", "keyboard", "undo"]) assert.equal(E.moveVerdict(mv({ method: m })), null, m);
  assert.equal(E.moveVerdict(mv({ marked: true })), null);
  assert.equal(E.moveVerdict(mv({ allowed: true })), null);
  assert.equal(E.moveVerdict(mv({ pcToken: false })), null);
  assert.equal(E.moveVerdict(mv({ tableGM: false })), null);
});

test("code's marks on a move's options", () => {
  for (const k of ["malusPC", "malusTravel", "malusStack"]) assert.equal(E.markedOp({ [k]: true }), true, k);
  assert.equal(E.markedOp({ animate: false }), false);
  assert.equal(E.markedOp(null), false);
});

test("the refused line tells the DM to ask the player, and the move stands as they said it", () => {
  const l = E.refusedMoveLine({ pc: "Gundrik (Tutorial)", players: ["Bo"] });
  assert.match(l, /Code stopped your tools moving Gundrik \(Tutorial\)'s token/);
  assert.match(l, /only by its player's hand \(Rule Zero\)/);
  assert.match(l, /Ask Bo to drag it/);
  assert.match(l, /\/bug/);
});
