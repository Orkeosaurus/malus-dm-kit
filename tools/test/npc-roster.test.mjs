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
  const a = flagged({ id, name, type, items, testUserPermission: (u) => owners.includes(u.id), hasCondition: () => null,
    system: { details: { move: { value: move }, size: { value: size } }, status: { wounds: { value: wounds[0], max: wounds[1] }, advantage: { value: adv } } } });
  a.setAdvantage = async (n) => { a.system.status.advantage.value = n; };
  a.modifyAdvantage = async (n) => { a.system.status.advantage.value += n; };
  return a;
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
  const tok = (id, a, x, y, extra = {}) => {
    const t = flagged({ id, name: a.name, actor: a, actorId: a.id, x, y, width: 1, height: 1, hidden: false, disposition: -1, parent: sc, ...extra }, extra.flags ?? {});
    t.update = async (ch, opt) => { t.updates = [...(t.updates ?? []), [ch, opt]]; Object.assign(t, ch); return t; };
    return t;
  };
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
  assert.equal(N.stateOf(T(sc, "t3")).group ?? undefined, undefined);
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
  assert.equal(N.stateOf(T(sc, "t1")).next ?? undefined, undefined);
  assert.equal(N.stateOf(T(sc, "t1")).watch ?? undefined, undefined);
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
  // on the tracker: the turns given, else every token on the map
  c.combatants = list((turns ?? [...sc.tokens].map((t) => ({ token: t }))).map((t, i) => ({ id: `cb${i}`, tokenId: t.token?.id, token: t.token })));
  c.deleteEmbeddedDocuments = async (type, ids) => { c.deleted = [...(c.deleted ?? []), ...ids]; };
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

test("yards the DM gave a PC this Round (a sprint, #115) are not 'past their Run'", () => {
  const { sc } = world();
  const td = T(sc, "tp");
  td.flags = { ...(td.flags ?? {}), world: { ...(td.flags?.world ?? {}), malusMove: { combat: "c7", bonus: 14 } } };
  const now = { combat: "c7", round: 1, turn: 0 };
  assert.deepEqual(N.pcMoved(td, 16, null, { now }), []);
  assert.deepEqual(N.pcMoved(td, 14, null, { now }), []);            // Run 16 + 14 given: 30 yd is the book's
  assert.equal(N.pcMoved(td, 2, null, { now }).length, 1);            // one square more is not
  assert.equal(N.pcMoved(td, 20, null, { now: { combat: "c8", round: 1, turn: 0 } }).length, 1);   // another fight: the yards are gone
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
  assert.match(lines[0], /With no more Advantage than it has, leaving takes their Action \(an Opposed Dodge or Melee Test\), or is a Flee, and it attacks first \("> Attack: Bandit 1 on Ada Brandt, free"\)/);
});

test("a PC with more Advantage who leaves a foe's reach: the line to write for the Disengage; a larger one owes none (#173)", async () => {
  const left = async (set, combat) => {
    const { sc } = world();
    const c = fight(sc, { round: 2 }), td = T(sc, "tp");
    set(td.actor.system);
    await N.noteMelee(td, T(sc, "t1"), 2, c);
    return N.pcMoved(td, 8, { x: 400, y: 0, w: 100, h: 100 }, { now: { combat, round: 2, turn: 1 }, combat: c });
  };
  const [line, ...more] = await left((s) => { s.status = { ...s.status, advantage: { value: 1 } }; }, "c-adv");
  assert.deepEqual(more, []);
  assert.match(line, /Advantage: Ada Brandt 1, Bandit 1 0\)\. That is a Disengage and costs their Advantage \(Core p\. 165\): write "> Do: advantage Ada Brandt, 0", unless their Action went on/);
  assert.deepEqual(await left((s) => { s.details = { ...s.details, size: { value: "enor" } }; }, "c-size"), []);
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

// ---------- the walk: what a move may do in a fight (section 5), and going out (section 7) ----------
// Routes as the placement engine gives them: centres in px (50 px a yard here), length in yards, the doors on the way.
const route = (pts, doors = []) => {
  const path = pts.map(([x, y]) => ({ x, y }));
  let px = 0;
  for (let i = 1; i < path.length; i++) px += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  return { ok: true, path, yards: Math.round(px / 5) / 10, doors };
};
const door = (id, x, y) => ({ id, name: id, ds: 0, c: [x - 50, y, x + 50, y] });

test("out of a fight a move walks its whole route at a walk", () => {
  const { sc } = world();
  const p = N.planMove(T(sc, "t1"), route([[550, 50], [550, 1150]]), {});
  assert.equal(p.ok, true);
  assert.equal(p.yards, 22);
  assert.equal(p.short, 0);
  assert.equal(p.as, "walk");
  assert.equal(p.speed, 4);                          // 11 squares at 4 a second, under six seconds
  const far = N.planMove(T(sc, "t1"), route([[550, 50], [550, 3050]]), { run: true });
  assert.equal(far.speed, 8);
  assert.equal(N.planMove(T(sc, "t1"), route([[550, 50], [550, 4050]]), {}).speed, 6.67, "a 80 yd walk is sped up to six seconds");
});

test("in a fight a move past the token's Run stops there, and only the doors before the stop are on its way", () => {
  const { sc } = world();
  fight(sc);
  const rt = route([[550, 50], [550, 1150]], [door("near door", 550, 500), door("far door", 550, 1000)]);
  const p = N.planMove(T(sc, "t1"), rt, {});
  assert.equal(p.ok, true);
  assert.equal(p.as, "run");
  assert.equal(p.yards, 16);                         // Movement 4: Run 16 yd (Core p. 165)
  assert.equal(p.short, 6);
  assert.deepEqual(p.path.at(-1), { x: 550, y: 850 });
  assert.deepEqual(p.doors.map((d) => d.id), ["near door"]);
  assert.equal(N.planMove(T(sc, "t1"), route([[550, 50], [550, 450]]), { walk: true }).as, "walk");
});

test("two moves in one Turn share the allowance; one with nothing left stays put", async () => {
  const { sc } = world();
  fight(sc);
  await N.addMoved(T(sc, "t1"), 10);
  const p = N.planMove(T(sc, "t1"), route([[550, 50], [550, 550]]), {});
  assert.equal(p.yards, 6);
  assert.equal(p.short, 4);
  await N.addMoved(T(sc, "t1"), 6);
  const none = N.planMove(T(sc, "t1"), route([[550, 50], [550, 550]]), {});
  assert.equal(none.ok, false);
  assert.match(none.why, /already moved 16 yd this Turn \(Walk 8, Run 16 yd, Core p\. 165\)/);
});

test("leaving the reach of a foe it is Engaged with needs a disengage or a flee; 'not engaged' is the DM's ruling", async () => {
  const { sc } = world();
  const c = fight(sc, { round: 2 });
  T(sc, "tp").x = 400;                               // the PC stands against Bandit 1
  await N.noteMelee(T(sc, "t1"), T(sc, "tp"), 2, c);
  const away = route([[550, 50], [550, 650]]);
  const no = N.planMove(T(sc, "t1"), away, {});
  assert.equal(no.ok, false);
  assert.match(no.why, /it is Engaged with Ada Brandt/);
  assert.equal(N.planMove(T(sc, "t1"), away, { engaged: false }).ok, true);
  assert.equal(N.planMove(T(sc, "t1"), route([[550, 50], [550, 120]]), {}).ok, true, "a step that stays in reach leaves nobody");
  const lose = N.planMove(T(sc, "t1"), away, { disengage: true });
  assert.equal(lose.ok, false, "Advantage 0 against 0 is not more");
  assert.match(lose.why, /Disengage needs more Advantage/);
  T(sc, "t1").actor.system.status.advantage.value = 2;
  const ok = N.planMove(T(sc, "t1"), away, { disengage: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.leave.kind, "disengage");
  assert.equal(ok.leave.setAdvantage, 0);
});

test("a flee waits for each foe's free attack; 'no free attack' gives the foe its +1 Advantage by the move", async () => {
  const { sc } = world();
  const c = fight(sc, { round: 2, turn: 1 });
  T(sc, "tp").x = 400;
  await N.noteMelee(T(sc, "t1"), T(sc, "tp"), 2, c);
  const away = route([[550, 50], [550, 650]]);
  const first = N.planMove(T(sc, "t1"), away, { flee: true });
  assert.equal(first.ok, false);
  assert.match(first.why, /"> Test for Ada Brandt: Attack on Bandit 1, free" \(the player's roll\)/);
  await N.noteFree(T(sc, "tp"), T(sc, "t1"), c);
  const then = N.planMove(T(sc, "t1"), away, { flee: true });
  assert.equal(then.ok, true);
  assert.equal(then.as, "flee");
  assert.deepEqual(then.leave.foesGain, []);
  const waived = N.planMove(T(sc, "t2"), route([[650, 50], [650, 650]]), { flee: true, noFree: true });
  assert.equal(waived.ok, true, "Bandit 2 is Engaged with nobody");
  await N.noteMelee(T(sc, "t2"), T(sc, "tp"), 2, c);
  T(sc, "t2").x = 500; T(sc, "t1").x = 1500;
  const w2 = N.planMove(T(sc, "t2"), route([[550, 50], [550, 650]]), { flee: true, noFree: true });
  assert.deepEqual(w2.leave.foesGain, ["tp"]);
});

test("a charge: +1 Advantage from at least its Movement away, none while Engaged, and the tally keeps it", async () => {
  const { sc } = world();
  const c = fight(sc, { round: 2 });
  const long = N.planMove(T(sc, "t3"), route([[1050, 50], [350, 50]]), { charge: true, to: "Ada Brandt" });
  assert.equal(long.ok, true);
  assert.equal(long.as, "charge");
  assert.equal(long.chargeAdv, true);                // 14 yd: past its Movement 4, within its Run 16
  const over = N.planMove(T(sc, "t3"), route([[1050, 50], [150, 50]]), { charge: true, to: "Ada Brandt" });
  assert.equal(over.short, 2, "18 yd is past its Run: cut at 16");
  assert.equal(over.chargeAdv, false, "a charge that does not reach gives nothing");
  assert.match(N.planMove(T(sc, "t3"), route([[1050, 50], [350, 50]]), { charge: true, to: "the bar" }).why, /a Charge needs a token/);
  const near = N.planMove(T(sc, "t1"), route([[550, 50], [450, 50]]), { charge: true, to: "Ada Brandt" });
  assert.equal(near.chargeAdv, false, "2 yd is under its Movement");
  await N.noteMelee(T(sc, "t2"), T(sc, "t1"), 2, c);
  T(sc, "t2").disposition = 1;                       // a friendly NPC fighting Bandit 1
  const held = N.planMove(T(sc, "t1"), route([[550, 50], [150, 50]]), { charge: true, to: "Ada Brandt" });
  assert.equal(held.ok, false);
  assert.match(held.why, /Engaged with Bandit 2: no Charge/);
  await N.afterMove(T(sc, "t3"), long, {});
  assert.equal(N.chargedThisTurn(T(sc, "t3")), true);
  assert.equal(N.tally(T(sc, "t3")).moved, 14);
});

test("a Move line: what the sky asks of the walk reaches the Scene Maker (#214)", async () => {
  const { sc } = world(), asked = [];
  const macro = () => ({ execute: async ({ args }) => { asked.push(args.lands ?? null); return "ok"; } });
  const sky = { moveLine: async (_s, _p, walk) => { await walk(); return walk({ lands: true }); } };
  assert.equal(await N.runLine("move", { text: "> Move: Bandit 1 to Ada Brandt, charge" }, { scene: sc, macro, sky, vehicle: null, psych: null }), "ok");
  assert.deepEqual(asked, [null, true]);
});

const flight = (n) => ({ type: "trait", name: "Flight", system: { specification: { value: String(n) } } });
test("a flier off the ground goes by its Flight, charges by it, and its rider's sheet knows (#214)", async () => {
  const { sc, bandits } = world();
  fight(sc, { round: 2 });
  bandits[2].items.push(flight(80));
  const way = route([[3050, 50], [350, 50]]);          // 54 yd
  assert.equal(N.planMove(T(sc, "t3"), way, {}).short, 38, "on the ground: its Run, 16");
  assert.equal(N.planMove(T(sc, "t3"), way, { fly: true }).short, 0, "it flies and lands within the one Move");
  const up = N.planMove(T(sc, "t3"), way, { charge: true, fly: true, to: "Ada Brandt" });
  assert.deepEqual([up.ok, up.short, up.chargeAdv], [true, 0, true], "a Charge by air from the ground");
  T(sc, "t3").elevation = 10;
  const p = N.planMove(T(sc, "t3"), way, { charge: true, to: "Ada Brandt" });
  assert.equal(p.ok, true); assert.equal(p.short, 0); assert.equal(p.as, "charge"); assert.equal(p.flown, true); assert.equal(p.chargeAdv, true);
  await N.afterMove(T(sc, "t3"), p, {});
  assert.deepEqual([N.tally(T(sc, "t3")).moved, N.tally(T(sc, "t3")).flew], [54, 54]);
  const left = N.moveLeft(T(sc, "t3"));
  assert.equal(left.fly, 26); assert.ok(left.run < 6, "54 of 80 flown: under a third of its Run is left");
  const far = N.planMove(T(sc, "t3"), route([[50, 50], [2050, 50]]), {});
  assert.equal(far.short, 14);
  assert.match(far.notes[0], /^its Flight is 80 yd and it had moved 54 already \(Core p\. 339\)$/);
  // an NPC on a flying mount flies by the mount's wings
  bandits[0].system.status.mount = { id: "b3", mounted: true };
  T(sc, "t1").elevation = 10;
  assert.equal(N.allowanceFor(T(sc, "t1")).fly, 80);
  assert.match(N.turnSheet(T(sc, "t1")), /Fly 80 yd/);
  assert.match(N.turnSheet(T(sc, "t1")), /Ada Brandt 16 yd \(fly, or charge by air for \+1 Adv\)/);
});

test("in a fight a ridden mount named in the DM's line moves on its rider's Turn; a name's start is not its owner's beast (#214)", async () => {
  const { sc, bandits } = world();
  let got = null;
  const env = { scene: sc, sky: null, vehicle: null, psych: null, macro: () => ({ execute: async ({ args }) => { got = args; return "ok"; } }) };
  bandits[0].system.status.mount = { id: "b3", mounted: true };
  await N.runLine("move", { text: "> Move: Bandit 3 to the door" }, env);
  assert.equal(got.who, "Bandit 3", "no fight: as named");
  const c = fight(sc, { round: 2, turns: [{ token: T(sc, "t1") }, { token: T(sc, "tp") }] });
  await N.runLine("move", { text: "> Move: Bandit 3 to the door" }, env);
  assert.equal(got.who, "t1", "its rider's Move, and the pair walks");
  await N.runLine("move", { text: "> Move: Bandit 2 to the door" }, env);
  assert.equal(got.who, "Bandit 2");
  c.combatants = list([]);
  await N.runLine("move", { text: "> Move: Bandit 3 to the door" }, env);
  assert.equal(got.who, "Bandit 3", "its rider is not in the fight");
  // a charge at "Ada" is at Ada Brandt, never at the beast that carries her name
  fight(sc, { round: 3 });
  T(sc, "t2").name = "Ada\u2019s Pony"; T(sc, "t2").x = 900; sc.tokens.sort((a, b) => (a.id === "t2" ? -1 : b.id === "t2" ? 1 : 0));
  const p = N.planMove(T(sc, "t3"), route([[1050, 50], [250, 50]]), { charge: true, to: "Ada" });
  assert.equal(p.ok && p.chargeAdv, true, JSON.stringify(p));
});

test("yards told are the yards moved, walked and flown together (#214)", async () => {
  const { sc, bandits } = world();
  fight(sc, { round: 2 });
  bandits[2].items.push(flight(80));
  await N.afterMove(T(sc, "t3"), N.planMove(T(sc, "t3"), route([[3050, 50], [3650, 50]]), {}), {});   // 12 yd walked of a Run of 16
  T(sc, "t3").elevation = 10;
  const p = N.planMove(T(sc, "t3"), route([[3650, 50], [650, 50]]), {});
  assert.equal(p.short, 40, "a quarter of its Flight is left: 20 of 60");
  assert.match(p.notes[0], /it had moved 12 already/);
});

test("a PC's flown yards are not past its Run (#214)", () => {
  const { sc, pc } = world();
  fight(sc, { round: 2 });
  pc.items.push(flight(30));
  T(sc, "tp").elevation = 10;
  const now = { combat: "c1", round: 2, turn: 0 };
  assert.deepEqual(N.pcMoved(T(sc, "tp"), 30, null, { now }), []);
  assert.match(N.pcMoved(T(sc, "tp"), 4, null, { now })[0], /has moved 34 yd this Turn\. Flight 30 yd \(Core p\. 339\)/);
});

test("after a move: a Disengage sets the mover's Advantage, a waived free attack gives the foe +1, then sets doing", async () => {
  const { sc } = world();
  fight(sc);
  T(sc, "t1").actor.system.status.advantage.value = 3;
  const said = await N.afterMove(T(sc, "t1"), { ok: true, fight: true, yards: 6, as: "walk", leave: { kind: "disengage", setAdvantage: 0, foesGain: ["tp"] } }, { doing: "guarding the door", by: "dm" });
  assert.equal(T(sc, "t1").actor.system.status.advantage.value, 0);
  assert.equal(T(sc, "tp").actor.system.status.advantage.value, 1);
  assert.equal(N.stateOf(T(sc, "t1")).doing, "guarding the door");
  assert.match(said, /Bandit 1's Advantage is now 0 \(Disengage, Core p\. 165\)/);
  assert.match(said, /Ada Brandt \+1 Advantage/);
});

test("going out: the token is hidden, marked gone, taken off the tracker and its watch dropped", async () => {
  const { sc } = world();
  const cb = (id) => ({ token: T(sc, id) });
  const c = fight(sc, { turns: [cb("tp"), cb("t1")] });
  await T(sc, "t1").setFlag("world", N.FLAG, { doing: "dicing", next: "shouts", when: "hurt", watch: "w7" });
  await N.putAway(T(sc, "t1"), { by: "dm" });
  assert.equal(T(sc, "t1").hidden, true);
  assert.equal(N.stateOf(T(sc, "t1")).gone, true);
  assert.equal(N.stateOf(T(sc, "t1")).watch, null, "written as null: Foundry would keep a key left out");
  assert.deepEqual(c.deleted, ["cb1"]);
  assert.deepEqual(macroCalls.at(-1), { action: "watch", op: "remove", id: "w7" });
  assert.equal(T(sc, "t1").updates.at(-1)[1].malusNpc, "dm");
  await N.bringBack(T(sc, "t1"), { by: "dm" });
  assert.equal(T(sc, "t1").hidden, false);
  assert.equal(N.stateOf(T(sc, "t1")).gone, null);
});

test("in a fight a token not on the tracker walks as out of one", () => {
  const { sc } = world();
  const cb = (id) => ({ token: T(sc, id) });
  fight(sc, { turns: [cb("tp"), cb("t1")] });
  const p = N.planMove(T(sc, "tk"), route([[50, 450], [50, 1550]]), {});
  assert.equal(p.yards, 22);
  assert.equal(p.short, 0);
  assert.equal(N.planMove(T(sc, "t1"), route([[550, 50], [550, 1150]]), {}).short, 6);
});

test("a state write clears what it drops, as Foundry's merging flag update would keep it", async () => {
  const { sc } = world();
  const td = T(sc, "t1");
  td.setFlag = async (s, k, v) => { td.flags[s] = { ...(td.flags[s] ?? {}), [k]: { ...(td.flags[s]?.[k] ?? {}), ...structuredClone(v) } }; return td; };
  await N.setState(sc, "Bandit 1", { doing: "dozing", next: "shouts", when: "a PC comes within 6 yards" });
  assert.match(N.stateOf(td).watch, /^w\d+$/);
  await N.setState(sc, "Bandit 1", { next: null });
  assert.equal(N.stateOf(td).next ?? null, null);
  assert.equal(N.stateOf(td).watch ?? null, null);
  assert.equal(N.stateOf(td).when ?? null, null);
  await N.putAway(td);
  await N.bringBack(td);
  assert.equal(N.isGone(td), false);
  assert.equal(N.stateOf(td).doing, "dozing");
});

// ---------- Build 2: routines, hirelings, people who left (brief "Build 2")
// The helper's journal for the scene's space ("DM Helper"; a sandbox scene's would be the twin), with a wage ledger
function helperJournal(ledger = []) {
  const j = flagged({ id: "j1", name: "DM Helper" }, { world: { dmHelperLedger: ledger } });
  game.journal = list([j]);
  return j;
}

test("> NPC: follows a PC by first name: the routine names the token by id; follows itself or nobody fails", async () => {
  const { sc } = world();
  assert.equal(await N.runLine("npc", { text: "> NPC: Innkeeper, follows Ada" }, { scene: sc }), "ok");
  assert.deepEqual(N.stateOf(T(sc, "tk")).routine, { kind: "follow", who: "tp", name: "Ada Brandt", set: 1000 });
  assert.match(N.rosterOf(sc).entries[0].line, /^Innkeeper: .*Routine: follows Ada Brandt\.( No state yet\.)?$/);
  assert.match(await N.runLine("npc", { text: "> NPC: Bandit 1, follows Bandit 1" }, { scene: sc }), /^failed: no token "Bandit 1" .* to follow$/);
  assert.match(await N.runLine("npc", { text: "> NPC: Bandit 1, beat the gate" }, { scene: sc }), /^failed: a beat needs two spots/);
  assert.equal(N.stateOf(T(sc, "t1"))?.routine ?? null, null, "a refused line sets nothing");
});

test("a timed step gets the world time it falls due; stop takes any routine off and says what it was", async () => {
  const { sc } = world();
  game.time.worldTime = 10 * 3600;                      // 10:00 on a 24-hour day with no calendar
  await N.runLine("npc", { text: "> NPC: Innkeeper, at 11:30 to the cellar, then counting barrels" }, { scene: sc });
  const r = N.stateOf(T(sc, "tk")).routine;
  assert.equal(r.kind, "at");
  assert.equal(r.due, 10 * 3600 + 5400);
  const r2 = await N.setState(sc, "Innkeeper", { routine: null });
  assert.equal(r2.text, "Innkeeper: no routine now (it was: at 11:30 goes to the cellar, then counting barrels)");
  assert.equal(N.stateOf(T(sc, "tk")).routine, null);
});

test("a hireling follows its employer by itself; the DM's doing makes it wait; 'follows <employer>' starts it again", async () => {
  const { sc } = world();
  helperJournal([{ id: "h1", name: "Innkeeper", status: "employed", employer: "Ada Brandt", actorId: "k" }]);
  T(sc, "tk").actorLink = true;
  assert.deepEqual(N.routineOf(T(sc, "tk")), { kind: "follow", who: "tp", name: "Ada Brandt", hire: true });
  assert.match(N.rosterOf(sc).entries[0].line, /Routine: follows Ada Brandt \(hireling\)\./);
  const said = await N.setState(sc, "Innkeeper", { doing: "guarding the cart" });
  assert.match(said.text, /waits here/);
  assert.equal(N.routineOf(T(sc, "tk")), null);
  await N.runLine("npc", { text: "> NPC: Innkeeper, follows Ada" }, { scene: sc });
  assert.equal(N.stateOf(T(sc, "tk")).stay ?? null, null);
  assert.equal(N.stateOf(T(sc, "tk")).routine ?? null, null, "its own following is computed, never stored");
  assert.equal(N.routineOf(T(sc, "tk")).hire, true);
  fight(sc);
  await N.setState(sc, "Innkeeper", { doing: "swinging a club" });
  assert.equal(N.stateOf(T(sc, "tk")).stay ?? null, null, "a doing in a fight is the fight's: it follows again after");
});

test("a hireling the DM moves waits where it was put; one moved by a routine or in a fight does not", async () => {
  const { sc } = world();
  helperJournal([{ id: "h1", name: "Innkeeper", status: "employed", employer: "Ada Brandt", actorId: "k" }]);
  T(sc, "tk").actorLink = true;
  await N.afterMove(T(sc, "tk"), {}, { by: "routine" });
  assert.equal(N.stateOf(T(sc, "tk"))?.stay ?? null, null);
  await N.afterMove(T(sc, "tk"), {}, { by: "dm" });
  assert.equal(N.stateOf(T(sc, "tk")).stay, true);
});

test("the DM's move of a follower or a beat walker ends its routine; a timed step stays", async () => {
  const { sc } = world();
  await T(sc, "t1").setFlag("world", N.FLAG, { routine: { kind: "beat", spots: ["a", "b"] } });
  await T(sc, "t2").setFlag("world", N.FLAG, { routine: { kind: "at", hour: 23, minute: 0, to: "bed", due: 9e9 } });
  await N.afterMove(T(sc, "t1"), {}, { by: "dm" });
  await N.afterMove(T(sc, "t2"), {}, { by: "dm" });
  assert.equal(N.stateOf(T(sc, "t1")).routine, null);
  assert.equal(N.stateOf(T(sc, "t2")).routine.kind, "at");
});

test("a named person who goes out is remembered with the way and what they were doing; a cast brings back the last known line", async () => {
  const { sc } = world();
  const j = helperJournal();
  const td = T(sc, "tk");
  td.flags.world = { ...(td.flags.world ?? {}), malusLook: { card: "marta-holz" } };
  await td.setFlag("world", N.FLAG, { doing: "carrying the takings", next: "hides them in the cellar" });
  game.time.worldTime = 5000;
  await N.putAway(td, { way: "the back door" });
  const rec = j.getFlag("world", N.PEOPLE);
  assert.equal(rec.length, 1);
  assert.deepEqual({ key: rec[0].key, name: rec[0].name, scene: rec[0].scene, way: rec[0].way, doing: rec[0].doing, at: rec[0].at },
    { key: "card:marta-holz", name: "Innkeeper", scene: "The Old Toll Inn", way: "the back door", doing: "carrying the takings", at: 5000 });
  await N.putAway(T(sc, "t1"));                           // a nameless foe is forgotten
  assert.equal(j.getFlag("world", N.PEOPLE).length, 1);
  game.time.worldTime = 5000 + 2 * 86400;
  const line = await N.cameBack({ parent: sc, flags: { world: {} }, getFlag: () => null }, { card: "marta-holz" });
  assert.equal(line, 'Last known: Innkeeper, 2 days ago: left "The Old Toll Inn" by the back door; doing carrying the takings; next hides them in the cellar.');
  assert.equal(j.getFlag("world", N.PEOPLE).length, 0, "off the Away list");
  assert.equal(await N.cameBack(td), "", "only once");
});

test("a state set over an hour of game time ago shows its age in the roster", async () => {
  const { sc } = world();
  game.time.worldTime = 1000;
  await N.setState(sc, "Innkeeper", { doing: "wiping the bar" });
  assert.doesNotMatch(N.rosterOf(sc).entries[0].line, /Set /);
  game.time.worldTime = 1000 + 3 * 3600;
  assert.match(N.rosterOf(sc).entries[0].line, /Doing: wiping the bar\. Set 3 hours ago\.$/);
});

test("a > Move: line asks the Scene Maker for a quiet answer; a PC test's verbose run gets the walk words", async () => {
  const { sc } = world();
  let got = null;
  const macro = () => ({ execute: async ({ args }) => { got = args; return args.quiet ? "ok" : "ok: Innkeeper walked 6 yards to the bar."; } });
  assert.equal(await N.runLine("move", { text: "> Move: Innkeeper to the bar" }, { scene: sc, macro }), "ok");
  assert.equal(got.quiet, true);
  assert.equal(await N.runLine("move", { text: "> Move: Innkeeper to the bar" }, { scene: sc, macro, verbose: true }), "ok: Innkeeper walked 6 yards to the bar.");
});

test("the players' scene: the one most players view, else the active one (hand.js, given the users and scenes)", () => {
  const { sc } = world();
  const other = { id: "s2", name: "Elsewhere" };
  game.scenes = list([sc, other]); game.scenes.active = sc;
  game.users.find((u) => u.id === "p1").viewedScene = "s2";
  globalThis.MalusHand = { playersScene: (users, scenes) => { const u = [...users].find((x) => x.viewedScene); return scenes.get(u?.viewedScene) ?? scenes.active; } };
  try { assert.equal(N.playersSceneNow(), other); }
  finally { delete globalThis.MalusHand; }
  assert.equal(N.playersSceneNow(), sc);
});

// Review fixes (Build 2): Foundry merges a flag update, so a mock that merges as Foundry does, "-=" keys included
function foundryMerge(td) {
  const merge = (into, ch) => {
    for (const [k, v] of Object.entries(ch)) {
      if (k.startsWith("-=")) { delete into[k.slice(2)]; continue; }
      if (v && typeof v === "object" && !Array.isArray(v) && into[k] && typeof into[k] === "object" && !Array.isArray(into[k])) merge(into[k], v);
      else into[k] = structuredClone(v);
    }
    return into;
  };
  td.setFlag = async (s, k, v) => { td.flags[s] ??= {}; merge(td.flags[s], { [k]: v }); return td; };
  return td;
}

test("a new routine keeps nothing of the old one's, as Foundry's merging flag update would", async () => {
  const { sc } = world();
  const td = foundryMerge(T(sc, "tk"));
  game.time.worldTime = 10 * 3600;
  await N.runLine("npc", { text: "> NPC: Innkeeper, at 11:30 to the cellar, then counting barrels" }, { scene: sc });
  assert.equal(N.stateOf(td).routine.then, "counting barrels");
  await N.runLine("npc", { text: "> NPC: Innkeeper, at 12:00 to the kitchen" }, { scene: sc });
  assert.equal(N.stateOf(td).routine.to, "the kitchen");
  assert.equal(N.stateOf(td).routine.then, undefined, "no 'then' left from the old step");
  await N.runLine("npc", { text: "> NPC: Innkeeper, follows Ada" }, { scene: sc });
  assert.deepEqual(Object.keys(N.stateOf(td).routine).sort(), ["kind", "name", "set", "who"]);
});

test("a hireling with a routine of its own, told to follow its employer, drops it and follows again", async () => {
  const { sc } = world();
  helperJournal([{ id: "h1", name: "Innkeeper", status: "employed", employer: "Ada Brandt", actorId: "k" }]);
  T(sc, "tk").actorLink = true;
  await N.runLine("npc", { text: "> NPC: Innkeeper, beat the gate, the well" }, { scene: sc });
  assert.equal(N.routineOf(T(sc, "tk")).kind, "beat");
  const said = await N.setState(sc, "Innkeeper", { routine: { kind: "follow", who: "Ada" } });
  assert.equal(N.stateOf(T(sc, "tk")).routine ?? null, null);
  assert.deepEqual(N.routineOf(T(sc, "tk")), { kind: "follow", who: "tp", name: "Ada Brandt", hire: true });
  assert.match(said.text, /follows Ada Brandt \(hireling\)/);
});

test("follows The Ferryman: a token whose name starts with 'The' is found", async () => {
  const { sc } = world();
  T(sc, "t3").name = "The Ferryman";
  assert.equal(await N.runLine("npc", { text: "> NPC: Innkeeper, follows The Ferryman" }, { scene: sc }), "ok");
  assert.equal(N.stateOf(T(sc, "tk")).routine.who, "t3");
});

test("a hireling the DM moves to its employer goes on following it; one that waited follows again", async () => {
  const { sc } = world();
  helperJournal([{ id: "h1", name: "Innkeeper", status: "employed", employer: "Ada Brandt", actorId: "k" }]);
  T(sc, "tk").actorLink = true;
  await N.afterMove(T(sc, "tk"), {}, { by: "dm", to: { near: "tp" } });
  assert.equal(N.stateOf(T(sc, "tk"))?.stay ?? null, null);
  await N.afterMove(T(sc, "tk"), {}, { by: "dm", to: "the bar" });
  assert.equal(N.stateOf(T(sc, "tk")).stay, true);
  await N.afterMove(T(sc, "tk"), {}, { by: "dm", to: "Ada" });
  assert.equal(N.stateOf(T(sc, "tk")).stay ?? null, null, "moved to Ada: it follows her again");
  assert.equal(N.routineOf(T(sc, "tk")).hire, true);
});
