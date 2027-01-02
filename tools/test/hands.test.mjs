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

test("a longer line that says the turn ends is the player's word too; one that asks, denies or puts it off is not", () => {
  for (const s of ["Marten has moved up beside the troll. He has no weapon yet, so he ends his turn and plans to draw next turn.",
    "I swing the timber, then I end my turn", "Ysolde passes her turn.", "I'll end my turn there",
    "I move behind the cart and end my turn", "He draws his knife and ends his turn.", "She can hardly stand, so she ends her turn."]) assert.equal(E.endsTurn(s), true, s);
  for (const s of ["Should I end my turn?", "I won't end my turn yet", "before I end my turn, what do I see", "if he moves I end my turn",
    "I end his life", "Marten turns the wheel", "when does the troll end his turn", "the troll ends his turn here, I guess",
    "Nobody ends their turn", "Ysolde passes her turn at the tiller to Marten.", "If he moves, I end my turn"]) assert.equal(E.endsTurn(s), false, s);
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

test("a roll by its player or a turn-ending word lets it go", () => {
  assert.deepEqual(E.turnVerdict(pcTurn({ acts: [{ roll: true }] })), { leave: true, why: "roll" });
  assert.deepEqual(E.turnVerdict(pcTurn({ acts: [{ text: "Lambert waits" }, { text: "done" }] })), { leave: true, why: "word" });
});

test("the first strike's roll does not end a turn whose second strike is still to come; the player's word does (#195)", () => {
  const v = (more) => E.turnVerdict({ pc: true, playerIn: true, canAct: true, ...more }).leave;
  assert.equal(v({ acts: [{ roll: true }] }), true);
  assert.equal(v({ second: true, acts: [{ roll: true }] }), false);
  assert.equal(v({ second: true, acts: [{ roll: true }, { text: "done" }] }), true);
  assert.equal(v({ second: true, playerIn: false, acts: [{ roll: true }] }), true, "nobody is waited for who is away");
  const n = E.heldNote({ cmd: "next", pc: "Brakka", players: ["Ansel"], second: true });
  assert.match(n, /did nothing: it is still Brakka's turn\. Their hit opened Dual Wielder's second strike \(Core p\. 136\)/);
  assert.match(n, /Ansel has been shown the End my turn button/);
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
  assert.match(E.endedNote({ player: "Ansel", pc: "Lambert", next: "Goblin 2", acted: true }), /It is Goblin 2's turn, and its Action this Round is made: no second one\. End its turn with "> Combat: next"\./);
  assert.match(E.endedNote({ player: "Ansel", pc: "Lambert", next: "Gundrik", nextPC: true }), /It is Gundrik's turn, a PC's: wait for their player\./);
  assert.match(E.endedNote({ player: "Ansel", pc: "Lambert", next: "Gundrik", nextPC: true, idle: true }), /It is Gundrik's turn, which nobody waits for \(they can do nothing with it, or their player is away\): "> Combat: next" goes past it\./, "(#235)");
  assert.match(E.endedNote({ player: "Ansel", pc: "Lambert", next: null }), /Ansel ended Lambert's turn\./);
});

// ---------------------------------------------------------------- the GM window's guard on a PC's token (decision B)
const mv = (more = {}) => ({ gmWindow: true, pcToken: true, method: "api", marked: false, allowed: false, ...more });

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
  assert.equal(E.moveVerdict(mv({ gmWindow: false })), null);
});

test("code's marks on a move's options", () => {
  for (const k of ["malusTravel", "malusStack", "malusMount"]) assert.equal(E.markedOp({ [k]: true }), true, k);   // malusMount: a rider carried (#111)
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

// ---------------------------------------------------------------- hands.js against Foundry mocks
function list(xs) { const a = [...xs]; a.get = (id) => a.find((x) => x.id === id); a.contents = a; return a; }
function actor(id, name, owners, flags = {}, type = "character", statuses = []) {
  return { id, name, type, flags, statuses: new Set(statuses), getFlag: (s, k) => flags[s]?.[k],
    testUserPermission: (u) => owners.includes(u.id) };
}
const sent = { socket: [], bridge: [], said: [] };
const practice = () => sent.socket.filter((m) => m.handsEvent).map((m) => m.handsEvent);
function world({ me = "gm", away = [], statuses = [], gmIn = true } = {}) {
  const users = list([
    { id: "gm", name: "Gamemaster", isGM: true, active: gmIn },
    { id: "claude", name: "Claude", isGM: true, active: true },
    { id: "riki", name: "Riki", isGM: false, active: !away.includes("riki") },
    { id: "bo", name: "Bo", isGM: false, active: true },
  ]);
  Object.defineProperty(users, "activeGM", { get: () => users.find((u) => u.active && u.isGM) ?? null });   // Foundry's designated GM
  const lambert = actor("l", "Lambert", ["riki"]);
  const copy = actor("lt", "Lambert (Tutorial)", ["riki", "bo"], { world: { tutorialCopy: true, tutorialOf: "l" } }, "character", statuses);
  const goblin = actor("g1", "Goblin 1", [], {}, "npc");
  const cbs = [{ id: "c0", name: "Lambert (Tutorial)", actor: copy, isDefeated: false }, { id: "c1", name: "Goblin 1", actor: goblin, isDefeated: false }];
  const c = { id: "fight", started: true, round: 3, turn: 0, flags: {}, turns: cbs, scene: { id: "s", getFlag: () => false },
    get combatant() { return this.turns[this.turn]; }, active: true,
    nextTurn: async function () { this.turn = (this.turn + 1) % this.turns.length; } };
  globalThis.game = { users, user: users.get(me), actors: list([lambert, copy, goblin]), messages: list([]), combats: list([c]),
    settings: { get: () => "" }, socket: { emit: (_s, m) => sent.socket.push(m), on() {} } };
  globalThis.fetch = async (url, o) => { sent.bridge.push({ url, body: JSON.parse(o.body) }); return { ok: true }; };
  globalThis.DMHelperWatch = { say: (line) => sent.said.push(line) };
  delete globalThis.MalusPractice;
  for (const k of Object.keys(sent)) sent[k].length = 0;
  return { c, copy, goblin, users };
}
const say = (user, content, more = {}) => game.messages.push({ timestamp: Date.now(), author: game.users.get(user), content, ...more });

globalThis.Hooks = { on() {}, once() {} };
const H = await import(MOD("hands.js"));
const C = await import(MOD("combat.js"));

test("hold: the 0051 shape (a question, a move line) on Lambert's turn holds the DM's next, and tells the player", async () => {
  const { c } = world();
  H.noteTurn(c);
  H._test.starts.get("fight").at -= 60_000;            // the turn began a minute ago
  say("riki", "(Which token is the goblin two yards off Lambert?)");
  say("riki", "Lambert keeps his timber up and heads round the path");
  const note = await H.holdFor(c, "next");
  assert.ok(H.isHeld(note), note);
  assert.match(note, /Riki and Bo have been shown the End my turn button|Riki has been shown/);
  assert.equal(practice().at(-1).what, "held");
  assert.deepEqual(sent.socket.find((m) => m.malusTurnHeld)?.malusTurnHeld.pc, "Lambert (Tutorial)");
});

test("hold: a roll's card (marked code's by made-by.js) counts; a defence roll is no Action", async () => {
  let { c } = world();
  H._test.starts.delete("fight"); H.noteTurn(c); H._test.starts.get("fight").at -= 60_000;
  say("riki", "<div>Dodge</div>", { isRoll: true, flags: { "malus-narrator": { by: "code" } }, system: { test: { context: { defending: true } } } });
  assert.ok(H.isHeld(await H.holdFor(c, "next")));
  say("riki", "<div>Melee (Basic)</div>", { type: "test", flags: { "malus-narrator": { by: "code" } }, system: { test: { context: {} } } });
  assert.equal(await H.holdFor(c, "next"), null);
});

test("hold: a Fortune reroll of an earlier turn's attack is no Action of this one (practice fight night, #169)", async () => {
  const { c } = world();
  H._test.starts.delete("fight"); H.noteTurn(c); H._test.starts.get("fight").at -= 60_000;
  say("riki", "<div>Melee (Basic)</div>", { type: "test", system: { test: { context: { previousMessage: "m5", fortuneUsedReroll: true } } } });
  assert.ok(H.isHeld(await H.holdFor(c, "next")), "the turn is still the player's");
});

test("hold: a card whose pistol blew up cannot be read any more: it is a roll of that turn, and a defence is still none (#194)", async () => {
  const gone = (context) => ({ testData: { context }, get test() { throw new TypeError("Cannot read properties of undefined (reading 'system')"); } });
  const { c } = world();
  H._test.starts.delete("fight"); H.noteTurn(c); H._test.starts.get("fight").at -= 60_000;
  say("riki", "<div>Pistol</div>", { type: "test", system: gone({ defending: true }) });
  assert.ok(H.isHeld(await H.holdFor(c, "next")), "what the card keeps of it is read");
  say("riki", "<div>Pistol</div>", { type: "test", system: gone({}) });
  assert.equal(H.turnOver(c), true);
  assert.equal(await H.holdFor(c, "next"), null);
});

test("noTurn: a PC whose player is away or who can do nothing is waited for nowhere in the order (#203)", () => {
  const cb = (w) => w.c.turns.find((t) => /Lambert/.test(t.name ?? t.actor?.name));
  const here = cb(world());
  assert.equal(H.noTurn(here), false);
  assert.equal(H.noTurn({ ...here, actor: here.actor, isDefeated: true }), true);
  const w = world({ away: ["riki"] });
  w.users.get("bo").active = false;
  assert.equal(H.noTurn(cb(w)), true);
});

test("hold: 'next 2' from the goblin stops at the PC even when the PC defended on the goblin's turn", async () => {
  const { c } = world();
  game.scenes = { active: c.scene };
  c.turn = 1; H._test.starts.delete("fight"); H.noteTurn(c); H._test.starts.get("fight").at -= 30_000;
  const t = Date.now() - 10_000;                                                           // on the goblin's turn:
  say("riki", "", { isRoll: true, timestamp: t, system: { test: { context: { defending: true } } } });   // Lambert's Dodge
  say("riki", "Done.", { timestamp: t });                                                  // ... and a word
  const two = await C.combatLine("next 2");
  assert.ok(H.isHeld(two), two);
  assert.equal(c.turn, 0);
});

test("hold: a roll by its player, or 'done', lets the next through", async () => {
  let { c } = world();
  H.noteTurn(c); H._test.starts.get("fight").at -= 60_000;
  say("riki", "<div>Melee (Basic)</div>", { isRoll: true });
  assert.equal(await H.holdFor(c, "next"), null);
  ({ c } = world()); H._test.starts.delete("fight"); H.noteTurn(c); H._test.starts.get("fight").at -= 60_000;
  say("bo", "Done.");
  assert.equal(await H.holdFor(c, "next"), null);
});

test("hold: a rolled first strike with a second one to come still holds the DM's next (#195)", async () => {
  const { c } = world();
  H.noteTurn(c);
  say("riki", "", { isRoll: true });
  globalThis.MalusFight = { strikeToCome: (x, id) => x === c && id === c.combatant.tokenId };
  assert.match(await H.holdFor(c, "next"), /second strike/);
  globalThis.MalusFight = { strikeToCome: () => "furious" };   // (#179)
  assert.match(await H.holdFor(c, "next"), /opened a Furious Assault \(Core p\. 138\).*the button on the note in their own window/);
  globalThis.MalusFight = { strikeToCome: () => "whirl" };   // (#178)
  assert.match(await H.holdFor(c, "next"), /did nothing: it is still .+'s turn\. Their Whirlwind of Death is rolled and has not landed: pick who opposes it with "> Do: whirlwind <foe>" first\.$/);
  globalThis.MalusFight = undefined;
  assert.equal(await H.holdFor(c, "next"), null);
});

test("hold: the DM's own posts from the Gamemaster window are no word of the player's", async () => {
  const { c } = world();
  H._test.starts.delete("fight"); H.noteTurn(c); H._test.starts.get("fight").at -= 60_000;
  say("gm", "done", { speaker: { actor: "g1" } });
  say("gm", "", { isRoll: true, speaker: { actor: "g1" } });
  assert.ok(H.isHeld(await H.holdFor(c, "next")));
});

test("hold: an Unconscious PC, a PC whose players are away and an NPC's turn are not waited for", async () => {
  let { c } = world({ statuses: ["unconscious"] });
  assert.equal(await H.holdFor(c, "next"), null);
  ({ c } = world({ away: ["riki"] }));
  game.users.get("bo").active = false;
  assert.equal(await H.holdFor(c, "next"), null);
  ({ c } = world()); c.turn = 1;
  assert.equal(await H.holdFor(c, "next"), null);
});

test("combat.js: '> Combat: next' on a silent PC's turn leaves the tracker; 'next 2' from the goblin stops at the PC", async () => {
  const { c } = world();
  game.scenes = { active: c.scene };
  H._test.starts.delete("fight"); H.noteTurn(c); H._test.starts.get("fight").at -= 60_000;
  const note = await C.combatLine("next");
  assert.ok(H.isHeld(note), note);
  assert.equal(c.turn, 0);
  c.turn = 1; H.noteTurn(c);                            // the goblin's turn: next 2 goes to Lambert, then holds there
  const two = await C.combatLine("next 2");
  assert.ok(H.isHeld(two), two);
  assert.match(two, /1 turn moved on before it/);
  assert.equal(c.turn, 0);
  say("riki", "", { isRoll: true });                    // Lambert's Action rolled: the next goes through
  assert.equal(await C.combatLine("next"), null);
  assert.equal(c.turn, 1);
});

// the turn a reply gives the table (turn-check.js, #141; its own tests: turn-check.test.mjs), read by combat.js's look
for (const [who, me] of [["the Gamemaster's window", {}], ["the hidden login alone", { me: "claude", gmIn: false }]]) test(
  `combat.js in ${who}: a reply that gives another fighter the turn than the tracker's gets the DM one line, a right one none`, async () => {
  const { c } = world(me);                               // round 3, Lambert's turn
  game.user.isSelf = true;
  game.scenes = { active: c.scene };
  const replies = { campaign: [], tutorial: [] };
  let busy = false;
  const say = [];
  globalThis.fetch = async (url, o) => {
    if (o?.method === "POST") { say.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ ok: true }) }; }
    const u = new URL(url), h = replies[u.searchParams.get("mode")];
    return { ok: true, json: async () => ({ count: h.length, busy, history: h.slice(Number(u.searchParams.get("since"))) }) };
  };
  await C.pollDM();                                      // the first look only learns where the talk is (a new count: a new session)
  replies.campaign.push({ role: "dm", text: "Rain." });
  await C.pollDM();
  replies.campaign.push({ role: "dm", text: "The mist lifts. It's Lambert's turn." });
  for (let i = 0; i < 4; i++) await C.pollDM();
  assert.equal(say.length, 0);
  busy = true;
  replies.campaign.push({ role: "dm", text: "The goblin squeals. It's Goblin 1's turn." });
  for (let i = 0; i < 3; i++) await C.pollDM();
  assert.equal(say.length, 0, "the DM still writes");
  busy = false;
  for (let i = 0; i < 4; i++) await C.pollDM();
  assert.equal(say.length, 1);
  assert.equal(say[0].kind, "roll");
  assert.equal(say[0].mode, "campaign");
  assert.match(say[0].text, /The tracker is on round 3, Lambert's turn \(a player's\)\. Your reply told the table Goblin 1's turn/);
  assert.equal(c.turn, 0, "the tracker is never moved to fit the words");
});

test("End my turn: the player's window asks, the Gamemaster window moves the tracker on and wakes the DM", async () => {
  let { c } = world({ me: "riki" });
  assert.equal(H.endMyTurn(), "asked");
  const ask = sent.socket.find((m) => m.malusEndTurn)?.malusEndTurn;
  assert.equal(ask.from, "riki");
  ({ c } = world({ me: "gm" }));
  await H._test.onEndTurn(ask);
  assert.equal(c.turn, 1);
  assert.match(sent.bridge.at(-1).body.text, /Riki ended Lambert \(Tutorial\)'s turn\. It is Goblin 1's turn: play it\./);
  assert.equal(practice().at(-1).what, "ended");
});

test("End my turn: a second GM window never moves the tracker too", async () => {
  const { c, users } = world({ me: "gm" });
  users.push({ id: "gm2", name: "Assistant GM", isGM: true, active: true });
  game.user = users.get("gm2");
  await H._test.onEndTurn({ combat: "fight", round: 3, turn: 0, combatant: "c0", from: "riki" });
  assert.equal(c.turn, 0);
  game.user = users.get("gm");
  await H._test.onEndTurn({ combat: "fight", round: 3, turn: 0, combatant: "c0", from: "riki" });
  assert.equal(c.turn, 1);
});

test("End my turn: with only the hidden Claude login in as Gamemaster, it is the table and moves the tracker on", async () => {
  const { c } = world({ me: "claude", gmIn: false });
  await H._test.onEndTurn({ combat: "fight", round: 3, turn: 0, combatant: "c0", from: "riki" });
  assert.equal(c.turn, 1);
  assert.match(sent.bridge.at(-1).body.text, /Riki ended Lambert \(Tutorial\)'s turn/);
  // with the Gamemaster window in, the hidden login leaves it to that window
  const w = world({ me: "claude" });
  await H._test.onEndTurn({ combat: "fight", round: 3, turn: 0, combatant: "c0", from: "riki" });
  assert.equal(w.c.turn, 0);
});

test("the practice record: a held turn in the hidden login's own window reaches its recorder there too", async () => {
  const { c } = world({ me: "claude", gmIn: false });
  const got = [];
  globalThis.MalusPractice = { hands: (e) => got.push(e) };
  assert.match(await H.holdFor(c, "next"), /did nothing: it is still Lambert \(Tutorial\)'s turn/);
  assert.equal(got.at(-1)?.what, "held");
  assert.equal(practice().at(-1)?.what, "held");   // and over the socket, for a recorder in another window
});

test("the PC test's questions: the table's window answers over the socket, or in the hidden login when it is the table", async () => {
  const { users } = world({ me: "claude", gmIn: false });
  const st = await H.ask({ op: "state" });
  assert.equal(st.build, E.BUILD);
  assert.equal(st.user, "Claude");
  game.user = users.get("gm");
  assert.equal((await H.ask({ op: "state" })).user, "Gamemaster");
});

test("End my turn: a stale ask or one from a login that does not play the PC does nothing", async () => {
  const { c } = world({ me: "gm" });
  await H._test.onEndTurn({ combat: "fight", round: 3, turn: 0, combatant: "c0", from: "claude" });
  assert.equal(c.turn, 0);
  await H._test.onEndTurn({ combat: "fight", round: 2, turn: 0, combatant: "c0", from: "riki" });
  assert.equal(c.turn, 0);
  game.user = game.users.get("bo");
  c.turn = 1;
  assert.equal(H.endMyTurn(), "refused: it is not your turn");
});

test("guard: the Gamemaster window refuses a tool's move of a PC's token and tells the DM; a drag, a mark, an NPC go", () => {
  const { copy, goblin } = world({ me: "gm" });
  const td = { id: "tk", name: "Lambert (Tutorial)", actor: copy, parent: { getFlag: () => false } };
  assert.equal(H.onPreMove(td, { method: "api" }, {}), false);
  assert.match(sent.said.at(-1), /Code stopped your tools moving Lambert \(Tutorial\)'s token/);
  assert.equal(practice().at(-1).what, "refused");
  assert.equal(H.onPreMove(td, { method: "dragging" }, {}), undefined);
  assert.equal(H.onPreMove(td, { method: "api" }, { malusTravel: true }), undefined);
  H.allow("tk");
  assert.equal(H.onPreMove(td, { method: "api" }, {}), undefined);
  H._test.allowed.clear();
  assert.equal(H.onPreMove({ id: "g", name: "Goblin 1", actor: goblin }, { method: "api" }, {}), undefined);
  game.user = game.users.get("claude");
  assert.equal(H.onPreMove(td, { method: "api" }, {}), undefined);   // the hidden login: code and the build tests act there
});

test("guard: a change that leaves a PC's token on its spot (its size, its shape) is no move and passes, without a word", () => {
  // practice night 2026-12-15_2354: 47 refusals at fight moments (a blow's result, a defence, a turn's change), none a
  // move across the map: Foundry 14 runs preMoveToken for width, height and shape as well as x and y
  const { copy } = world({ me: "gm" });
  const td = { id: "tk2", name: "Lambert (Tutorial)", actor: copy, parent: { getFlag: () => false }, _source: { x: 200, y: 300 } };
  const here = { x: 200, y: 300, width: 1, height: 1 };
  assert.equal(H.onPreMove(td, { method: "api", origin: here, destination: { ...here, width: 2, height: 2 } }, {}), undefined);
  assert.equal(H.onPreMove(td, { method: "api", destination: { x: 200, y: 300, elevation: 0 } }, {}), undefined);
  assert.equal(sent.said.length, 0);
  assert.equal(practice().length, 0);
  // across the map: refused, and the record says from where to where and which code asked
  assert.equal(H.onPreMove(td, { method: "api", origin: here, destination: { ...here, x: 240 } }, {}), false);
  const r = H._test.refused.at(-1);
  assert.deepEqual([r.from, r.to], [{ x: 200, y: 300 }, { x: 240, y: 300 }]);
  assert.equal(typeof r.by, "string");
  assert.deepEqual(practice().at(-1).to, { x: 240, y: 300 });
});

test("guard: the hidden login is never a guard window, even as the table, unless the PC test asks for a moment", () => {
  const { copy } = world({ me: "claude", gmIn: false });
  const td = { id: "tk", name: "Lambert (Tutorial)", actor: copy, parent: { getFlag: () => false } };
  assert.equal(H.onPreMove(td, { method: "api" }, {}), undefined);
  H.guardHere(10000);
  assert.equal(H.onPreMove(td, { method: "api" }, {}), false);
  assert.equal(H.onPreMove(td, { method: "dragging" }, {}), undefined);
  H.guardHere(0);
  assert.equal(H.onPreMove(td, { method: "api" }, {}), undefined);
});

test("noteTurn: the order put right after an Oops! changes who stands at the step, and nobody's turn has ended by it (#199)", async () => {
  const { c } = world({ me: "gm" });
  H._test.starts.delete("fight"); H._test.lastCb.delete("fight");
  H.noteTurn(c);
  const was = H._test.starts.get("fight").at;
  c.turns.push(c.turns.shift());                       // the first in the order goes last: the turn's number stays
  H.noteTurn(c, "riki");
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(sent.bridge.length, 0, "no word of a turn ended");
  assert.equal(H._test.lastCb.get("fight").id, c.combatant.id);
  assert.equal(H._test.starts.get("fight").at, was);
});

test("noteTurn: a player ending their own PC's turn on Foundry's tracker wakes the DM", async () => {
  const { c } = world({ me: "gm" });
  H._test.starts.delete("fight"); H._test.lastCb.delete("fight");
  H.noteTurn(c);
  c.turn = 1;
  H.noteTurn(c, "riki");
  await new Promise((r) => setTimeout(r, 0));
  assert.match(sent.bridge.at(-1)?.body.text ?? "", /Riki ended Lambert \(Tutorial\)'s turn/);
  c.turn = 0; c.round = 4;
  H.noteTurn(c, "gm");                                 // the GM's own (code's) moves tell nothing
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(sent.bridge.length, 1);
});
