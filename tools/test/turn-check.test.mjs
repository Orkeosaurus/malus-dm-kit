// Tests for "the DM's turn stays with the tracker" (issue #141; brief project-files/briefs/rehearsal-fixes.md, part 3):
// what turn a reply gives the table, when it is compared with the tracker, and the note the DM gets.
// The real check is dm-kit/build-test/rehearsal-fixes/test-fixes.mjs in the PC step.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const T = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/turn-check.js")).href);

// a fight of three PCs and two goblins: the tracker is on Brakka, round 2
const TURNS = [
  { name: "Goblin 2", pc: false, players: [] },
  { name: "Brakka Ironfist (Tutorial)", pc: true, players: ["Dana"] },
  { name: "Goblin 1", pc: false, players: [] },
  { name: "Ysolde (Tutorial)", pc: true, players: ["Kim"] },
  { name: "Otto Kranz", pc: true, players: ["Lee"] }];
const fight = (over = {}) => ({ key: "c1:2:1", round: 2, turn: 1, turns: TURNS, ...over });
const wrong = (text, f = fight()) => T.mismatch(text, f);

test("a reply that gives another fighter the turn is caught", () => {
  for (const [s, who] of [
    ["The goblin reels back. It's Ysolde's turn. What do you do?", "Ysolde"], ["It is now Ysolde\u2019s turn.", "Ysolde"],
    ["**Ysolde's turn.** The yard is quiet.", "Ysolde"], ["Mud flies.\n\nYsolde's turn: the goblin is three yards off.", "Ysolde"],
    ["Ysolde, it's your turn.", "Ysolde"], ["Ysolde, you're up.", "Ysolde"], ["Your turn, Ysolde.", "Ysolde"], ["You\u2019re up, Kim!", "Ysolde"],
    ["Kim, your turn.", "Ysolde"], ["Then the goblin falls back, and it's Ysolde's turn.", "Ysolde"], ["The goblin isn't dead, but it's Ysolde's turn.", "Ysolde"], ["Round 2, Ysolde's turn.", "Ysolde"], ["It's Goblin 1's turn.", "Goblin 1"],
    ["Ysolde, what do you do?", "Ysolde"], ["What does Ysolde do?", "Ysolde"]]) {
    assert.equal(wrong(s)?.who, who, s);
  }
});

test("the turn the tracker is on is never caught, whatever name the reply uses for it", () => {
  for (const s of ["It's Brakka's turn.", "Brakka Ironfist's turn.", "Dana, your turn.", "Brakka, what do you do?", "Round 2. Brakka, you're up.",
    "Ysolde's turn. Then the goblin falls back, and it's Brakka's turn."]) assert.equal(wrong(s), null, s);
  assert.equal(wrong("It's the goblin's turn.", fight({ turn: 0 })), null, "one goblin of two");
});

test("a turn that is over, still to come, denied, asked about or spoken by somebody is no turn given", () => {
  for (const s of ["It's not Ysolde's turn yet.", "It isn't Ysolde's turn.", "Wait until it's Ysolde's turn.", "When it's Ysolde's turn she can stand.",
    "Ysolde's turn is over.", "Ysolde's turn is next.", "Ysolde's turn comes after the goblin's.", "Ysolde, you're up next.", "Ysolde, it's your turn next.",
    "Ysolde, you're up right after.", "Ysolde, your turn is coming up.", "Ysolde, your turn follows.", "Then it's Ysolde's turn.", "After Brakka it is Ysolde's turn.", "Is it Ysolde's turn?", "\u201cYour turn, Ysolde,\u201d the goblin spits.",
    "\"It's Ysolde's turn!\" the crowd shouts.", "> Combat: turn Ysolde", "It was Ysolde's turn.", "The lamp is Hanna's turn to carry.",
    "It's Hanna's turn.", "The goblins eye Ysolde.", ""]) assert.equal(wrong(s), null, s);
});

test("asking a player what they do counts only against another player's turn, and never beside the one whose turn it is", () => {
  assert.equal(wrong("Ysolde, what do you do?", fight({ turn: 0, key: "c1:2:0" })), null, "a foe's turn: the DM may ask for an answer to it");
  assert.equal(wrong("Brakka, Ysolde, what do you do?"), null);
  assert.equal(wrong("Brakka, the way is clear. Ysolde, what do you do?")?.who, "Ysolde");
});

test("a name that opens on a letter English has not is a name like any other", () => {
  const turns = [...TURNS, { name: "\u00c9mile", pc: true, players: ["Zo\u00eb"] }];
  assert.equal(wrong("\u00c9mile, Brakka, what do you do?", fight({ turns, turn: 5 })), null);
  assert.equal(wrong("Zo\u00eb, your turn.", fight({ turns }))?.who, "\u00c9mile");
  assert.equal(wrong("What does \u00c9mile do?", fight({ turns }))?.who, "\u00c9mile");
});

test("a hidden foe's turn: the bridge hears it is hidden, and no reply is faulted for not saying so", () => {
  const turns = TURNS.map((t, i) => ({ ...t, hidden: i === 0 || i === 2 }));
  assert.equal(wrong("It's Ysolde's turn.", fight({ turns, turn: 2 })), null);
  assert.deepEqual(T.report(fight({ turns, turn: 1 })), { round: 2, turn: "Brakka Ironfist", pc: true, hidden: false, acted: false, next: "Ysolde", nextPC: true });
  assert.equal(T.report(fight({ turns, turn: 2 })).hidden, true);
});

test("hand.js: a report on its way is there before a line goes out, none overtakes another, and a hung one holds nothing up", async () => {
  const H = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/hand.js")).href);
  const log = [], free = [];
  const q = H.inOrder(() => new Promise((r) => { log.push("sent"); free.push(() => { log.push("there"); r(); }); }), 30);
  assert.equal(q.done(), null, "nothing on its way: nothing to wait for");
  q.run(); const second = q.run();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(log, ["sent"], "the second waits for the first");
  free[0](); await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(log, ["sent", "there", "sent"]);
  const done = q.done(); free[1](); await done; await second;
  assert.equal(log.at(-1), "there");
  q.run(); const t0 = Date.now(); await q.done();
  assert.ok(Date.now() - t0 >= 25, "a hung one: the wait ends by itself");
});

test("a round the tracker is not in is caught", () => {
  assert.equal(wrong("Round 3. The rain comes harder.")?.round, 3);
  assert.equal(wrong("**Round three**\nThe rain comes harder.")?.round, 3);
  assert.equal(wrong("It is now round 3.")?.round, 3);
  assert.equal(wrong("Round 3 begins, and it's Ysolde's turn.")?.who, "Ysolde");
  for (const s of ["Round 2.", "Round two begins.", "Round 1 is over.", "At the end of round 3 it goes out.", "Until round 4 it burns.", "Round one of ale is paid.",
    "Round 2 ends.", "It lasts until round 3."]) assert.equal(wrong(s), null, s);
});

test("the last turn a reply gives is the one that counts", () => {
  assert.equal(wrong("It's Brakka's turn. The blow lands. It's Ysolde's turn.")?.who, "Ysolde");
  assert.equal(wrong("Ysolde's turn. She is still dazed. It's Brakka's turn."), null);
});

test("the note says where the tracker stands and how to put it right, for a player's turn and for a foe's", () => {
  const n = T.note(fight(), wrong("Round 3. It's Ysolde's turn."));
  assert.match(n, /^\[Fight, from the DM Helper\.\] The tracker is on round 2, Brakka Ironfist's turn \(a player's\)\. Your reply told the table round 3 and Ysolde's turn\./);
  assert.match(n, /"> Combat: next"/);
  assert.match(n, /ask Brakka Ironfist what they do/);
  assert.doesNotMatch(n, /Tutorial/);
  const g = T.note(fight({ turn: 0, key: "c1:2:0" }), { who: "Ysolde", round: null });
  assert.match(g, /Goblin 2's turn \(yours to play\)/);
  assert.doesNotMatch(g, /ask Goblin/);
});

test("the note says when the Action is made already: a PC is offered no other, a foe's turn is ended (#173)", () => {
  const acted = (i) => fight({ turn: i, key: `c1:2:${i}`, turns: TURNS.map((t, k) => ({ ...t, acted: k === i })) });
  const n = T.note(acted(1), { who: "Ysolde", round: null });
  assert.match(n, /Brakka Ironfist's Action this Round is made: offer no other, unless a line of code's has just given them a Deathblow, a second strike or a Furious Assault\. If Brakka Ironfist's player has ended their turn, write "> Combat: next" and nothing else\./);
  assert.match(n, /ask Brakka Ironfist only whether they still move or are done\./);
  assert.doesNotMatch(n, /what they do/);
  const g = T.note(acted(0), { who: "Ysolde", round: null });
  assert.match(g, /Goblin 2's Action this Round is made: once any Deathblow or extra strike is done, write "> Combat: next" and nothing else\./);
  assert.doesNotMatch(g, /play its turn/);
});

test("the facts: an Action made is a foe's or a player's", () => {
  const cb = (tokenId, actor) => ({ tokenId, name: tokenId, actor });
  const f = T.factsOf({ id: "c1", started: true, round: 1, turn: 0, turns: [cb("pc", { pc: true }), cb("foe", {}), cb("other", {})] },
    { isPC: (a) => !!a.pc, playersAt: () => [{ name: "Dana" }], acted: (id) => id !== "other" });
  assert.deepEqual(f.turns.map((t) => t.acted), [true, true, false]);
  assert.equal(T.report(f).acted, true);
});

// ---------------------------------------------------------------- when it looks
const look = (w, more = {}) => w.look("campaign", { busy: false, playing: false, fight: fight(), ...more });

test("it looks once the reply is over, its lines are played and the tracker has stood still for one more look", () => {
  const w = T.createWatch();
  w.heard("campaign", { role: "dm", text: "It's Ysolde's turn." });
  assert.equal(look(w, { playing: true }), null, "its fight lines still play");
  assert.equal(look(w), null, "the first look at rest only notes where the tracker is");
  assert.equal(look(w, { busy: true }), null, "the DM still writes");
  assert.match(look(w), /Ysolde's turn/);
  assert.equal(look(w), null, "one note a reply");
});

test("a tracker a player moved on since the reply is no fault of the reply's", () => {
  const w = T.createWatch();
  w.heard("campaign", { role: "dm", text: "It's Brakka's turn." });
  look(w);
  assert.equal(look(w, { fight: fight({ turn: 2, key: "c1:2:2" }) }), null);
  assert.equal(look(w, { fight: fight({ turn: 2, key: "c1:2:2" }) }), null);
});

test("a reply in two pieces is read as one, a new reply takes the place of the last, and code's own blow lines are not read", () => {
  const w = T.createWatch();
  w.heard("campaign", { role: "dm", text: "It's Ysolde's turn." });
  w.heard("campaign", { role: "dm", text: "The bell stops, and it's Brakka's turn.", follows: true });
  look(w);
  assert.equal(look(w), null, "the second piece put it right");
  w.heard("campaign", { role: "dm", text: "It's Ysolde's turn." });
  w.heard("campaign", { role: "dm", text: "The bell stops." });
  look(w);
  assert.equal(look(w), null, "a newer reply says nothing of a turn");
  w.heard("campaign", { role: "dm", text: "It's Ysolde's turn." });
  w.heard("campaign", { role: "dm", text: "Goblin 2 misses Brakka.", desk: "blow" });
  look(w);
  assert.match(look(w), /Ysolde/);
});

test("a reply with fight lines waits for fight.js to take them up, and the roll desk's line is read with it", () => {
  const w = T.createWatch();
  w.heard("campaign", { role: "dm", text: "It's Ysolde's turn.", orders: [{ k: "combat", line: "> Combat: next" }] });
  assert.equal(look(w, { fight: fight({ turn: 0, key: "c1:2:0" }) }), null);      // not yet played: the tracker is where it was
  assert.equal(look(w), null);                                                     // played between two looks
  assert.match(look(w), /Brakka Ironfist's turn/);
  w.heard("campaign", { role: "dm", text: "It's Ysolde's turn." });
  w.heard("campaign", { role: "dm", text: "Kim passes the Dodge test.", desk: "roll" });
  look(w);
  assert.match(look(w), /Ysolde/);
});

test("no more than two notes for one turn of the tracker, and none with no fight on", () => {
  const w = T.createWatch();
  const again = (more) => { w.heard("campaign", { role: "dm", text: "It's Ysolde's turn." }); look(w, more); return look(w, more); };
  assert.ok(again()); assert.ok(again());
  assert.equal(again(), null, "the third time it is left");
  assert.ok(again({ fight: fight({ turn: 0, key: "c1:3:0", round: 3 }) }), "a new turn counts afresh");
  assert.equal(again({ fight: null }), null);
});

test("the tracker's facts from Foundry's combat: whose turn, a player's or not, who comes next", () => {
  const cb = (name, actor, more = {}) => ({ name, actor, ...more });
  const pc = (id) => ({ id, type: "character", getFlag: () => null, items: [] });
  const c = { id: "c1", round: 2, turn: 1, started: true, turns: [cb("Goblin 2", { type: "npc" }), cb("Ysolde", pc("y")), cb("Goblin 1", { type: "npc" }, { isDefeated: true }),
    cb("Otto", pc("o"))] };
  const f = T.factsOf(c, { isPC: (a) => a?.type === "character", playersAt: (a) => (a.id === "y" ? [{ name: "Kim" }] : []) });
  assert.equal(f.key, "c1:2:1");
  assert.deepEqual(f.turns[1], { name: "Ysolde", pc: true, players: ["Kim"], out: false, hidden: false, acted: false, oops: "" });
  assert.deepEqual(T.report(f), { round: 2, turn: "Ysolde", pc: true, hidden: false, acted: false, next: "Otto", nextPC: true });
  const struck = T.factsOf({ ...c, turn: 0, turns: c.turns.map((t, i) => ({ ...t, tokenId: `t${i}` })) }, { isPC: (a) => a?.type === "character", playersAt: () => [], acted: () => true });
  assert.equal(T.report(struck).acted, true, "a foe that has had its Action this Round");
  assert.equal(struck.turns[1].acted, true, "a PC whose attack or spell is told: the DM offers them no other (#173)");
  assert.equal(T.factsOf({ ...c, started: false }, {}), null);
  assert.equal(T.factsOf(null, {}), null);
});

test("who comes after the last of a Round counts who acts last in the next one (#210)", () => {
  const turns = ["Otto", "Goblin", "Ysolde"].map((name, i) => ({ id: name, tokenId: name, name, initiative: 50 - i, actor: { pc: name !== "Goblin" }, flags: {} }));
  const c = { id: "c1", started: true, round: 2, turn: 2, turns }, o = { isPC: (a) => a.pc, playersAt: () => [] };
  assert.equal(T.report(T.factsOf(c, o)).next, "Otto");
  turns[0].flags["malus-narrator"] = { oops: { last: 3 } };
  assert.equal(T.report(T.factsOf(c, o)).next, "Goblin");
  assert.equal(T.report(T.factsOf({ ...c, turn: 0 }, o)).next, "Goblin", "the one after, in the same Round");
});
