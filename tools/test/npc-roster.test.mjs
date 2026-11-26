// The NPC state's hands in Foundry (npc.js; issue #24, brief project-files/briefs/npc-state-movement.md, Build 1).
// Foundry is a mock with only what npc.js and party.js touch; the rules themselves are tested in npc-rules.test.mjs and
// the real check is dm-kit/build-test/npc-movement/ in the PC step. Seams: rosterOf (the "Who is here" entries),
// setState (a "> NPC:" line's state and the watch its "when" arms), runLine (the DM's lines from a do chore),
// pcMoved (the two quiet facts about a PC's move in a fight), sheetsFor (the turn sheets) and ran/markRan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;

function list(xs) {
  const a = [...xs];
  a.get = (id) => a.find((x) => x.id === id);
  a.getName = (n) => a.find((x) => x.name === n);
  return a;
}
function flagged(o, flags = {}) {
  o.flags = flags;
  o.getFlag = (s, k) => o.flags[s]?.[k];
  o.setFlag = async (s, k, v) => { o.flags[s] = { ...(o.flags[s] ?? {}), [k]: structuredClone(v) }; return o; };
  return o;
}
function actor(id, name, { owners = [], type = "npc", move = 4, wounds = [12, 12], adv = 0, size = "avg", items = [] } = {}) {
  return flagged({ id, name, type, items, testUserPermission: (u) => owners.includes(u.id), hasCondition: () => null,
    system: { details: { move: { value: move }, size: { value: size } }, status: { wounds: { value: wounds[0], max: wounds[1] }, advantage: { value: adv } } } });
}
let macroCalls = [];
let watchAnswer = (args) => `added w${macroCalls.length} "${args.label}" [armed, once]: ...`;
function world() {
  macroCalls = [];
  const users = list([
    { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: false },
    { id: "claude", name: "Claude", isGM: true, active: true, isSelf: false },
    { id: "p1", name: "Player One", isGM: false, active: true },
  ]);
  const pc = actor("pc1", "Ada Brandt", { owners: ["p1"], type: "character", move: 4 });
  const bandits = [1, 2, 3].map((n) => actor(`b${n}`, `Bandit ${n}`, { wounds: [10, 12] }));
  const keeper = actor("k", "Innkeeper");
  const sc = flagged({ id: "s1", name: "The Old Toll Inn", grid: { size: 100, distance: 2 } });
  const tok = (id, a, x, y, extra = {}) => flagged({ id, name: a.name, actor: a, actorId: a.id, x, y, width: 1, height: 1, hidden: false, disposition: -1, parent: sc, ...extra }, extra.flags ?? {});
  sc.tokens = list([
    tok("tp", pc, 0, 0, { disposition: 1 }),
    tok("t1", bandits[0], 500, 0), tok("t2", bandits[1], 600, 0), tok("t3", bandits[2], 1000, 0),
    tok("tk", keeper, 0, 400, { disposition: 0 }),
  ]);
  const macros = list([{ name: "DM Helper", execute: async ({ args }) => { macroCalls.push(args); return args.op === "add" ? watchAnswer(args) : `removed ${args.id}`; } }]);
  globalThis.game = { users, actors: list([pc, ...bandits, keeper]), settings: { get: () => "" }, macros, combats: list([]), time: { worldTime: 1000 } };
  return { sc, pc, bandits };
}
globalThis.Hooks = { once() {}, on() {} };
const N = await import(MOD("npc.js"));
const T = (sc, id) => sc.tokens.get(id);

test("a token with no state is named once among the stateless; a PC is never in the roster", () => {
  const { sc } = world();
  const r = N.rosterOf(sc);
  assert.deepEqual(r.entries, []);
  assert.deepEqual(r.stateless.map((e) => e.name).sort(), ["Bandit 1", "Bandit 2", "Bandit 3", "Innkeeper"]);
});

test("> NPC: sets doing and next on the token's flag, and the roster gives a line with how far from the nearest PC", async () => {
  const { sc } = world();
  const out = await N.runLine("npc", { text: "> NPC: Innkeeper, doing wiping the bar; next fetches the watch" }, { scene: sc });
  assert.equal(out, "ok");                       // a line that worked says nothing
  assert.equal(N.stateOf(T(sc, "tk")).doing, "wiping the bar");
  const line = N.rosterOf(sc).entries.find((e) => /Innkeeper/.test(e.line));
  assert.match(line.line, /^Innkeeper: .*8 yd from Ada Brandt\. Doing: wiping the bar\. Next: fetches the watch\.$/);
  assert.equal(line.by, "dm");
});

test("a group name sets every member; a state set on them as a group folds into one roster line", async () => {
  const { sc } = world();
  for (const id of ["t1", "t2", "t3"]) await T(sc, id).setFlag("world", N.FLAG, { group: "the bandits" });
  const r = await N.setState(sc, "the bandits", { doing: "dicing by the fire" });
  assert.equal(r.ok, true);
  assert.match(r.text, /^Bandit 1 to 3: doing dicing by the fire$/);
  const lines = N.rosterOf(sc).entries.map((e) => e.line);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^Bandit 1 to 3: 10 yd from Ada Brandt\. Doing: dicing by the fire\.$/);   // the nearest member's yards
});

test("one member named by its own name leaves the group and gets its own line", async () => {
  const { sc } = world();
  for (const id of ["t1", "t2", "t3"]) await T(sc, id).setFlag("world", N.FLAG, { group: "the bandits", doing: "dicing" });
  await N.setState(sc, "Bandit 3", { doing: "keeping watch at the door" });
  assert.equal(N.stateOf(T(sc, "t3")).group, undefined);
  const lines = N.rosterOf(sc).entries.map((e) => e.line);
  assert.equal(lines.length, 2);
  assert.ok(lines.some((l) => /^Bandit 1 to 2: .*Doing: dicing\.$/.test(l)));
  assert.ok(lines.some((l) => /^Bandit 3: .*Doing: keeping watch at the door\.$/.test(l)));
});

test("a 'when' the DM Helper can watch arms one watch, owned by the tokens; a new next drops it", async () => {
  const { sc } = world();
  const out = await N.runLine("npc", { text: "> NPC: Bandit 1, doing dozing; next shouts for the others; when a PC comes within 6 yards" }, { scene: sc });
  assert.equal(out, "ok");
  const add = macroCalls.find((a) => a.op === "add");
  assert.equal(add.kind, "near");
  assert.equal(add.within, 6);
  assert.equal(add.target, "Bandit 1");
  assert.deepEqual(add.owner, ["t1"]);
  assert.equal(add.once, true);
  assert.match(add.note, /Bandit 1's next: shouts for the others/);
  const id = N.stateOf(T(sc, "t1")).watch;
  assert.match(id, /^w\d+$/);
  assert.match(N.rosterOf(sc).entries[0].line, /Next: shouts for the others \(watched\)\.$/);
  await N.runLine("npc", { text: "> NPC: Bandit 1, next -" }, { scene: sc });
  assert.deepEqual(macroCalls.at(-1), { action: "watch", op: "remove", id });
  assert.equal(N.stateOf(T(sc, "t1")).next, undefined);
  assert.equal(N.stateOf(T(sc, "t1")).watch, undefined);
});

test("a 'when' in words is kept as the DM's to notice, and a refused watch says so in the answer", async () => {
  const { sc } = world();
  let out = await N.runLine("npc", { text: "> NPC: Innkeeper, doing counting coin; next sends for the watch; when the party mentions the poster" }, { scene: sc });
  assert.equal(out, "ok: Innkeeper: doing counting coin; next sends for the watch, when the party mentions the poster (not watched, yours to notice)");
  assert.equal(macroCalls.filter((a) => a.op === "add").length, 0);
  watchAnswer = () => "no scene \"\"";
  try {
    out = await N.runLine("npc", { text: "> NPC: Bandit 2, doing drinking; next runs; when he is hurt" }, { scene: sc });
    assert.match(out, /^ok: Bandit 2: .*\(not watched: no scene ""; yours to notice\)$/);
  } finally { watchAnswer = (args) => `added w${macroCalls.length} "${args.label}" [armed, once]: ...`; }
});

test("a hurt 'when' watches that token's own Wounds, below what it has now", async () => {
  const { sc } = world();
  await N.runLine("npc", { text: "> NPC: Bandit 2, doing drinking; next flees for the door; when hurt" }, { scene: sc });
  const add = macroCalls.find((a) => a.op === "add");
  assert.equal(add.kind, "vital");
  assert.equal(add.field, "wounds");
  assert.equal(add.atOrBelow, 9);          // 10 now
  assert.equal(add.tokenId, "t2");
  assert.equal(add.who, "Bandit 2");
});

test("a line for nobody on the map fails with the names that are", async () => {
  const { sc } = world();
  const out = await N.runLine("npc", { text: "> NPC: Watchman, doing standing" }, { scene: sc });
  assert.match(out, /^failed: no NPC token "Watchman" on "The Old Toll Inn" \(NPC tokens: Bandit 1, Bandit 2, Bandit 3, Innkeeper\)$/);
  assert.match(await N.runLine("npc", { text: "> NPC: Innkeeper" }, { scene: sc }), /^failed: not an NPC line/);
  assert.equal(await N.runLine("npc", { text: "> NPC: Innkeeper, doing x" }, {}), "failed: no map is up for the players");
});

test("a put-away token is out of the roster and can't be given a state", async () => {
  const { sc } = world();
  await T(sc, "tk").setFlag("world", N.FLAG, { gone: true, doing: "gone home" });
  assert.ok(!N.rosterOf(sc).stateless.some((e) => e.name === "Innkeeper"));
  assert.match(await N.runLine("npc", { text: "> NPC: Innkeeper, doing back" }, { scene: sc }), /^failed: no NPC token/);
});

test("a > Move: line goes to the Scene Maker's move with the DM as mover and the route as 'way'", async () => {
  const { sc } = world();
  let got = null;
  const macro = () => ({ execute: async ({ args }) => { got = args; return "ok"; } });
  assert.equal(await N.runLine("move", { text: "> Move: Innkeeper out by the back door, then gone for the watch" }, { scene: sc, macro }), "ok");
  assert.equal(got.action, "move");
  assert.equal(got.to, "out");
  assert.equal(got.by, "dm");
  assert.equal(got.way, "the back door");
  assert.equal(got.doing, "gone for the watch");
  assert.equal(got.open, true, "an NPC opens an unlocked door on its way (brief Q5); a locked one needs a key");
  const no = () => ({ execute: async () => "Bandit 1 is Engaged with Ada Brandt: a Disengage or a Flee" });
  assert.equal(await N.runLine("move", { text: "> Move: Bandit 1 to the door, walk" }, { scene: sc, macro: no }),
    "failed: [Move] Bandit 1 is Engaged with Ada Brandt: a Disengage or a Flee");
});

function fight(sc, { round = 2, turn = 0, turns } = {}) {
  const c = flagged({ id: "c1", started: true, scene: sc, sceneId: sc.id, round, turn, turns: turns ?? [] });
  game.combats = list([c]);
  return c;
}

test("a PC who moves past their Run in one Turn is told once, quietly", () => {
  const { sc } = world();
  const td = T(sc, "tp");
  const now = { combat: "c1", round: 1, turn: 0 };
  assert.deepEqual(N.pcMoved(td, 10, null, { now }), []);
  const far = N.pcMoved(td, 8, null, { now });
  assert.equal(far.length, 1);
  assert.match(far[0], /^Ada Brandt \(Player One\) has moved 18 yd this Turn\. Walk 8, Run 16 yd \(Core p\. 165\)/);
  assert.deepEqual(N.pcMoved(td, 8, null, { now }), []);             // once per Turn
  assert.equal(N.pcMoved(td, 20, null, { now: { ...now, round: 2 } }).length, 1);   // a new Turn starts the count again
});

test("a PC who leaves the reach of a foe they are Engaged with gets the Disengage fact; one not Engaged gets none", async () => {
  const { sc } = world();
  const c = fight(sc, { round: 2 });
  const td = T(sc, "tp");
  await N.noteMelee(td, T(sc, "t1"), 2, c);
  // the PC stood next to Bandit 1 (x 400) and Bandit 2 is still far; now it is back at x 0
  const fromBox = { x: 400, y: 0, w: 100, h: 100 };
  const lines = N.pcMoved(td, 8, fromBox, { now: { combat: "c1", round: 2, turn: 1 }, combat: c });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /moved out of Bandit 1's reach while Engaged with it \(Advantage: Ada Brandt 0, Bandit 1 0\)/);
  assert.match(lines[0], /Disengage, a Flee and Bandit 1's free attack/);
});

test("the turn sheets cover the hostile NPC turns up to the next PC", () => {
  const { sc } = world();
  const cb = (id) => ({ token: T(sc, id) });
  const c = fight(sc, { turn: 0, turns: [cb("tp"), cb("t1"), cb("tk"), cb("t2"), cb("tp")] });
  const sheets = N.sheetsFor(c, { from: 1 });
  assert.equal(sheets.length, 2);                       // the Innkeeper is neutral: no sheet
  assert.match(sheets[0], /Bandit 1/);
  assert.match(sheets[1], /Bandit 2/);
});

test("ran waits for markRan, and answers at once for a reply already run or one with no seq", async () => {
  assert.equal(await N.ran(null), true);
  const p = N.ran(41, 2000);
  N.markRan(41);
  assert.equal(await p, true);
  assert.equal(await N.ran(41), true);
  assert.equal(await N.ran(42, 20), false);
});

// ---------- watch.js: a watch owned by one token, and the DM's own walks (section 8) ----------
const W = await import(MOD("watch.js"));
test("a vital or condition watch with a tokenId matches only that token's own actor, linked or not", () => {
  world();
  const base = { id: "A1", name: "Human" };
  const syn = (tid) => ({ id: "A1", name: "Human", isToken: true, token: { id: tid, name: `Bandit ${tid}` } });
  const tokens = [{ id: "t1", actorLink: false, actorId: "A1" }, { id: "t2", actorLink: false, actorId: "A1" }, { id: "tk", actorLink: true, actorId: "K" }];
  const w = { kind: "vital", actor: "Human", tokenId: "t2" };
  assert.equal(W.actorMatches(w, syn("t2"), tokens), true);
  assert.equal(W.actorMatches(w, syn("t1"), tokens), false, "another Bandit sharing the stat block");
  assert.equal(W.actorMatches(w, base, tokens), false, "the stat block itself");
  assert.equal(W.actorMatches({ kind: "vital", actor: "Innkeeper", tokenId: "tk" }, { id: "K", name: "Innkeeper" }, tokens), true, "a linked token: its actor");
  assert.equal(W.actorMatches({ kind: "vital", actor: "Human" }, syn("t1"), tokens), true, "no tokenId: by name as before");
  assert.equal(W.actorMatches({ kind: "vital", actor: "Human", tokenId: "gone" }, syn("t1"), tokens), false);
});

test("a move made by the DM's own line is the DM's doing", () => {
  assert.equal(W.dmOwn({ malusNpc: "dm" }), true);
  assert.equal(W.dmOwn({ malusNpc: "trigger" }), false);
  assert.equal(W.dmOwn(undefined), false);
});

// ---------- combat.js: the start note carries the sheets, under a head private.js cuts ----------
const C = await import(MOD("combat.js"));
const PV = await import(MOD("private.js"));
test("a fight's start note gets the foes' turn sheets under their own head; none when no foe is up before a PC", () => {
  const t = C.sheetText({}, { sheetsFor: () => ["Bandit 1: Wounds 10/12.", "Bandit 2: Wounds 10/12."] });
  assert.ok(t.startsWith(PV.SHEETS));
  assert.match(t, /Yours alone: never read out or shown\.\]\nBandit 1: Wounds 10\/12\.\nBandit 2: Wounds 10\/12\.$/);
  assert.equal(C.sheetText({}, { sheetsFor: () => [] }), "");
  assert.equal(C.sheetText({}, null), "");
  assert.equal(C.sheetText({}, { sheetsFor: () => { throw new Error("x"); } }), "");
});
