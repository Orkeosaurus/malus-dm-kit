// Tests for the round counter outside a fight (2026-11-26, issue #75 Build 2, brief project-files/briefs/round-end.md,
// "Build 2: the round counter"): malus-narrator/rounds-engine.js (what ticks, the strip, the opening and closing rule,
// the DM's lines) and the Foundry half in rounds.js on a mock of the few globals it reads, and do.js's "round" form.
// Run anywhere with Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/round-end/test-counter.mjs in the PC step (WFRP4e 10.1.2 in Foundry).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const K = await import(MOD("rounds-engine.js"));
const LBL = { bleeding: "Bleeding", poisoned: "Poisoned", stunned: "Stunned", blinded: "Blinded", fear: "Fear" };

// ---------------------------------------------------------------- the pure part
test("counter or fight: the counter's flag makes an encounter no fight", () => {
  const counter = { started: true, flags: { "malus-narrator": { counter: { by: "code" } } } };
  assert.equal(K.isCounter(counter), true);
  assert.equal(K.isFight(counter), false);
  assert.equal(K.isFight({ started: true, flags: {} }), true);
  assert.equal(K.isFight({ started: false }), false, "an encounter not started is no fight");
  assert.equal(K.isFight({ started: true, flags: { "malus-narrator": { counter: null } } }), true, "the flag taken off: a fight");
  assert.equal(K.isFight(null), false);
});

test("ticksOf: the seven Conditions and a real Fear tick; Prone and Fatigued do not; a dead body ticks no more", () => {
  assert.deepEqual(K.ticksOf({ conds: { bleeding: 2, prone: true, fatigued: 1 } }), [{ id: "bleeding", n: 2 }]);
  assert.deepEqual(K.ticksOf({ conds: { broken: 1, deafened: 1, ablaze: 1, poisoned: 1, stunned: 1, blinded: 1 } }).map((t) => t.id),
    ["poisoned", "ablaze", "stunned", "broken", "blinded", "deafened"]);
  assert.deepEqual(K.ticksOf({ conds: {}, fears: 1 }), [{ id: "fear", n: null }]);
  assert.deepEqual(K.ticksOf({ conds: { bleeding: 1, dead: true }, fears: 1 }), []);
  assert.deepEqual(K.ticksOf({}), []);
});

test("tickWords, whyWords: who ticks, for a refusal and for the DM's line", () => {
  const ps = [{ name: "Bandit 2", ticks: [{ id: "bleeding", n: 2 }] }, { name: "Miri", ticks: [{ id: "poisoned", n: 1 }, { id: "fear" }] },
    { name: "Gundrik", ticks: [] }];
  assert.equal(K.tickWords(ps, LBL), "Bandit 2 (Bleeding 2), Miri (Poisoned and Fear)");
  assert.equal(K.whyWords(ps, LBL), "Bandit 2 is Bleeding 2 and Miri is Poisoned and has a Fear");
  assert.equal(K.tickWords([], LBL), "");
});

test("stripText: the round and what ticks, someone unseen by look, an effect timed in rounds named", () => {
  const text = K.stripText({ round: 3, labels: LBL, people: [
    { name: "Bandit", shown: true, ticks: [{ id: "bleeding", n: 1 }] },
    { name: "Hooded man", shown: false, ticks: [{ id: "stunned", n: 2 }] },
    { name: "Miri", shown: true, ticks: [] },
    { name: "Lambert", shown: true, ticks: [], timed: [{ name: "Light", left: 2 }, { name: "Gone", left: 0 }] }] });
  assert.equal(text, "Round 3 · Bandit: Bleeding · Someone unseen: Stunned 2 · Lambert: Light, 2 rounds left");
  assert.equal(K.stripText({ round: 0, people: [] }), "Round 1");
});

test("onScene: opens when something ticks and no fight runs; takes on a newcomer; closes code's counter once nothing ticks", () => {
  assert.equal(K.onScene({ fight: true, counter: false, ticking: 2 }), null, "a fight counts its own rounds");
  assert.equal(K.onScene({ fight: false, counter: false, ticking: 1 }), "open");
  assert.equal(K.onScene({ fight: false, counter: false, ticking: 0 }), null);
  assert.equal(K.onScene({ counter: true, by: "code", ticking: 2, missing: 1, tickingOnIt: true }), "add");
  assert.equal(K.onScene({ counter: true, by: "code", ticking: 1, missing: 0, tickingOnIt: true }), null);
  assert.equal(K.onScene({ counter: true, by: "code", ticking: 0, tickingOnIt: false }), "close");
  assert.equal(K.onScene({ counter: true, by: "dm", ticking: 0, tickingOnIt: false }), null, "the DM's stays until the DM ends it");
  assert.equal(K.onScene({ counter: true, by: "code", ticking: 0, tickingOnIt: false, busy: true }), null, "never while a round ends");
});

test("the round line's pure parts: how many rounds, why moving stops, the DM's lines", () => {
  assert.equal(K.roundsToMove(undefined), 1);
  assert.equal(K.roundsToMove(3), 3);
  assert.equal(K.roundsToMove(40), K.MAX_ROUNDS);
  assert.equal(K.stopWhy({ fell: [], open: [] }), null);
  assert.equal(K.stopWhy({ fell: [{ name: "Bandit", how: "dead" }], open: [] }), "Bandit died");
  assert.equal(K.stopWhy({ fell: [{ name: "Miri", how: "unconscious" }] }), "Miri fell Unconscious");
  assert.equal(K.stopWhy({ fell: [], open: ["Miri"] }), "Miri has a round-end test open for their player");
  assert.equal(K.stopWhy(null), "that round's end did not finish");
  assert.match(K.stopWhy({}, { gone: true }), /closed/);
  const o = K.openedLine({ scene: "The Inn", round: 4, on: ["Miri", "Bandit"], why: "Bandit is Bleeding", carried: true });
  assert.match(o, /^\[Round counter, from the DM Helper: open on "The Inn" at round 4, carrying on from the fight's count, because Bandit is Bleeding\. On it: Miri and Bandit\./);
  assert.match(o, /> Do: round next/);
  assert.doesNotMatch(o, /Fair warning/, "no PC ticks: no warning asked");
  const w = K.openedLine({ scene: "The Inn", round: 1, on: ["Miri"], why: "Miri is Bleeding", pcs: [{ name: "Miri", wounds: 3, max: 11,
    ticks: [{ id: "bleeding", n: 2 }, { id: "fear", n: null }] }, { name: "Lambert", wounds: 9, max: 12, ticks: [] }] });
  assert.match(w, /On it: Miri\. A PC ticks: Miri, 3 of 11 Wounds, Bleeding 2 and a Fear\. Fair warning first: /);
  assert.doesNotMatch(w, /Lambert/, "a PC with nothing ticking is not named");
  assert.equal(K.closedLine({ round: 3, why: "nothing on it ticks any more" }), "[Round counter, from the DM Helper: closed after round 3: nothing on it ticks any more.]");
  assert.match(K.stoppedLine({ moved: 2, asked: 5, round: 3, why: "Bandit died" }), /moved 2 of the 5 rounds you asked for and stopped at round 3: Bandit died/);
  assert.equal(K.startAnswer({ round: 1, on: ["Miri", "Gundrik"] }), "ok: Round 1. On it: Miri and Gundrik.");
});

// ---------------------------------------------------------------- the Foundry half (rounds.js)
const hooks = new Map();
globalThis.Hooks = { on: (n, f) => { if (!hooks.has(n)) hooks.set(n, []); hooks.get(n).push(f); return 1; }, off() {}, once() {}, callAll: (n, ...a) => fire(n, ...a) };
const fire = (n, ...a) => (hooks.get(n) ?? []).map((f) => f(...a));
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 3000) { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await tick(10); } return !!fn(); }
const coll = (arr) => Object.assign([...arr], { get(id) { return this.find((x) => x.id === id); } });
const els = new Map();
globalThis.document = {
  getElementById: (id) => els.get(id) ?? null,
  createElement: () => ({ id: "", hidden: false, textContent: "" }),
  body: { appendChild: (el) => els.set(el.id, el) }, head: { appendChild() {} },
};
const posted = [];
globalThis.fetch = async (url, o) => { posted.push({ url, body: JSON.parse(o.body) }); return { json: async () => ({}) }; };

let n = 0;
function effect(id, value = 1) { return { conditionId: id, conditionValue: value, isCondition: true, isNumberedCondition: typeof value === "number", name: id, _source: {} }; }
function actor(name, { type = "npc", owners = [], conds = [], wounds = 12, max = 12 } = {}) {
  return { id: `a${++n}`, name, type, documentName: "Actor", effects: conds.map(([c, v]) => effect(c, v)), items: [],
    system: { status: { wounds: { value: wounds, max } } },
    hasPlayerOwner: owners.length > 0, testUserPermission: (u) => owners.includes(u.id), getFlag: () => undefined, isToken: false };
}
const token = (a, extra = {}) => ({ id: `t${++n}`, name: a.name, actor: a, actorId: a.id, actorLink: true, hidden: false, ...extra });
const made = [];   // what each encounter was created with (Foundry's _onCreate throws for one made already started)
// every encounter update with its options; warhammer-lib 3.5.1 (src/hooks/combat.js) runs its start of a fight on an update
// of {round: 1, turn: 0} with no direction, and fails when nobody is on the encounter yet
const updates = [];
const libStartsFight = (d, o) => d.round == 1 && d.turn == 0 && !o?.direction;
class Combat {
  static async create(d) { made.push(d); const c = new Combat(d); globalThis.game.combats.push(c); fire("createCombat", c); return c; }
  constructor(d) {
    Object.assign(this, { id: `C${++n}`, round: d.round ?? 0, turn: d.turn ?? null, flags: d.flags ?? {}, sceneId: d.scene, active: !!d.active,
      combatants: coll([]), steps: 0 });
  }
  get started() { return this.round > 0; }
  get scene() { return globalThis.game.scenes.get(this.sceneId); }
  get turns() { return [...this.combatants]; }
  async createEmbeddedDocuments(type, list) {
    const made = list.map((x) => {
      const t = this.scene.tokens.get(x.tokenId);
      const cb = { id: `cb${++n}`, tokenId: t.id, name: t.name, actor: t.actor, token: t, hidden: !!x.hidden, combat: this };
      this.combatants.push(cb);
      return cb;
    });
    fire("createCombatant", made[0]);
    return made;
  }
  async update(d, o = {}) {
    updates.push({ id: this.id, d, o, people: this.combatants.length });
    for (const [k, v] of Object.entries(d)) {
      if (k.startsWith("flags.")) {
        const [, s, f] = k.split(".");
        (this.flags[s] ??= {})[f] = v;
      } else this[k] = v;
    }
    fire("updateCombat", this, d, o);
  }
  async nextTurn() {
    this.steps++;
    if ((this.turn ?? -1) + 1 >= this.turns.length) { this.previous = { round: this.round }; this.round += 1; this.turn = 0; fire("updateCombat", this, { round: this.round, turn: 0 }); }
    else { this.turn = (this.turn ?? -1) + 1; fire("updateCombat", this, { turn: this.turn }); }
  }
  async delete() { const cs = globalThis.game.combats; cs.splice(cs.indexOf(this), 1); fire("deleteCombat", this); }
}
globalThis.Combat = { implementation: Combat };

function setWorld({ tokens, me = "claude", players = ["sable"] }) {
  const users = coll([
    { id: "claude", name: "Claude", isGM: true, active: true },
    { id: "gm", name: "Gamemaster", isGM: true, active: true },
    { id: "sable", name: "Sable", isGM: false, active: players.includes("sable") },
    { id: "riki", name: "Riki", isGM: false, active: players.includes("riki") },
  ]);
  for (const u of users) Object.defineProperty(u, "isSelf", { get: () => globalThis.game.user.id === u.id });
  users.activeGM = users.get("claude");
  const scene = { id: `s${++n}`, name: "The Old Inn", tokens: coll(tokens), active: true, getFlag: () => undefined };
  const sent = [];
  globalThis.game = {
    user: users.get(me), users, scenes: { active: scene, get: (id) => (id === scene.id ? scene : null) }, combats: coll([]),
    actors: coll(tokens.map((t) => t.actor)), settings: { get: () => "" }, i18n: { localize: (k) => ({ "NAME.Fear": "Fear" }[k] ?? k) },
    wfrp4e: { config: { conditions: { bleeding: "Bleeding", poisoned: "Poisoned", stunned: "Stunned", blinded: "Blinded", prone: "Prone" } } },
    socket: { emit: (ch, m) => sent.push(m), on: (ch, f) => { globalThis.__roundsSocket = f; } },
  };
  globalThis.canvas = { scene };
  posted.length = 0;
  return { scene, sent };
}
const RD = await import(MOD("rounds.js"));
Object.assign(RD.T, { soon: 10, pass: 1500, ask: 200, strip: 5 });
let inited = false;
const init = () => { if (!inited) { RD.initRounds(); inited = true; } };
// Build 1's pass, as the hook it fires when a round's end is done (round-end.js finish)
let passResult = () => ({ fell: [], open: [] });
hooks.set("updateCombat", [(c, d) => { if ("round" in d && c.previous) setTimeout(() => fire("malusRoundEnd", { combatId: c.id, round: c.previous.round, ...passResult(c) }), 5); }]);
const counter = () => globalThis.game.combats.find((c) => K.isCounter(c)) ?? null;
const roundLines = () => posted.filter((p) => p.url.endsWith("/round-end")).map((p) => p.body.text);

test("something ticks on an NPC outside a fight: the counter opens at round 1 with the PCs in the game and that NPC, the DM told", async () => {
  const miri = actor("Miri", { type: "character", owners: ["sable"] }), lambert = actor("Lambert", { type: "character", owners: ["riki"] });
  const bandit = actor("Bandit", { conds: [["bleeding", 1]] }), farmer = actor("Farmer");
  setWorld({ tokens: [token(miri), token(lambert), token(bandit), token(farmer)], players: ["sable"] });
  init();
  fire("createActiveEffect", { ...bandit.effects[0], parent: bandit });
  assert.ok(await until(() => counter()), "a counter opened");
  const c = counter();
  assert.equal(c.round, 1);
  assert.equal(c.flags["malus-narrator"].counter.by, "code");
  assert.deepEqual(c.combatants.map((cb) => cb.name).sort(), ["Bandit", "Miri"], "Lambert's player is away; the farmer has nothing ticking");
  assert.ok(await until(() => roundLines().length));
  assert.match(roundLines()[0], /open on "The Old Inn" at round 1, because Bandit is Bleeding\. On it: /);
  assert.ok(await until(() => globalThis.MalusRounds.strip() === "Round 1 · Bandit: Bleeding"), globalThis.MalusRounds.strip());
});

test("the counter is made unstarted and then moved to its round; a PC in the game who ticks is on it once", async () => {
  const gundrik = actor("Gundrik", { type: "character", owners: ["sable"], conds: [["bleeding", 1]], wounds: 2, max: 14 });
  setWorld({ tokens: [token(gundrik)] });
  init();
  made.length = 0;
  updates.length = 0;
  fire("createActiveEffect", { ...gundrik.effects[0], parent: gundrik });
  assert.ok(await until(() => counter() && counter().combatants.length));
  assert.ok(!(made[0].round > 0), "created with no round: Foundry's _onCreate reads a previous state a new encounter lacks");
  assert.equal(counter().round, 1);
  assert.equal(counter().turn, 0);
  const mine = updates.filter((u) => u.id === counter().id);
  assert.ok(mine.length && !mine.some((u) => libStartsFight(u.d, u.o)), `no update the library takes for a fight starting: ${JSON.stringify(mine)}`);
  assert.deepEqual(counter().combatants.map((cb) => cb.name), ["Gundrik"], "in the PCs and in those who tick, on it once");
  assert.ok(await until(() => roundLines().length));
  assert.match(roundLines()[0], /A PC ticks: Gundrik, 2 of 14 Wounds, Bleeding\. Fair warning first: before a line moves a round, say in one "> " line what each round costs them/);
  assert.ok(await until(() => globalThis.MalusRounds.strip() === "Round 1 · Gundrik: Bleeding"), globalThis.MalusRounds.strip());
  gundrik.effects = [];
  fire("deleteActiveEffect", { conditionId: "bleeding", parent: gundrik });
  assert.ok(await until(() => !counter()));
});

test("no counter while a fight runs there; one opens at once, at the fight's round, when the fight ends with something ticking", async () => {
  const miri = actor("Miri", { type: "character", owners: ["sable"] }), bandit = actor("Bandit", { conds: [["blinded", 1]] });
  const { scene } = setWorld({ tokens: [token(miri), token(bandit)] });
  init();
  const fight = await Combat.create({ scene: scene.id, round: 4 });
  fire("createActiveEffect", { ...bandit.effects[0], parent: bandit });
  await tick(60);
  assert.equal(counter(), null, "a fight's rounds are its own");
  await fight.delete();
  assert.ok(await until(() => counter()));
  assert.equal(counter().round, 4, "the round count carries on, so Blinded keeps its count");
  assert.ok(await until(() => roundLines().some((l) => /carrying on from the fight's count/.test(l))));
});

test("the closing rule: code's counter closes once nothing on it ticks; the DM's stays until the DM ends it", async () => {
  const miri = actor("Miri", { type: "character", owners: ["sable"] }), bandit = actor("Bandit", { conds: [["stunned", 1]] });
  setWorld({ tokens: [token(miri), token(bandit)] });
  init();
  fire("createActiveEffect", { ...bandit.effects[0], parent: bandit });
  assert.ok(await until(() => counter()));
  bandit.effects = [];
  fire("deleteActiveEffect", { conditionId: "stunned", parent: bandit });
  assert.ok(await until(() => !counter()), "closed by itself");
  assert.ok(await until(() => roundLines().some((l) => /closed after round 1: nothing on it ticks any more/.test(l))));
  // the DM's own
  assert.match(await RD.line({ op: "start", why: "picking the lock", sceneId: globalThis.game.scenes.active.id }), /^ok: Round 1\. On it: Miri\.$/);
  fire("deleteActiveEffect", { conditionId: "x", parent: bandit });
  await tick(60);
  assert.ok(counter(), "stays: the DM opened it");
  assert.equal(await RD.line({ op: "end", sceneId: globalThis.game.scenes.active.id }), "ok");
  assert.equal(counter(), null);
  assert.equal(await RD.line({ op: "end", sceneId: globalThis.game.scenes.active.id }), "ok: no round counter was open");
});

test("> Do: round next 3: every turn stepped unseen, each round's end waited for; it stops at the round someone fell", async () => {
  const miri = actor("Miri", { type: "character", owners: ["sable"] }), bandit = actor("Bandit", { conds: [["bleeding", 1]] });
  const { scene } = setWorld({ tokens: [token(miri), token(bandit)] });
  init();
  assert.match(await RD.line({ op: "start", why: "bleeding out", sceneId: scene.id }), /^ok: Round 1\. On it: Miri and Bandit\.$/);
  let ends = 0;
  passResult = () => (++ends === 2 ? { fell: [{ name: "Bandit", how: "dead" }], open: [] } : { fell: [], open: [] });
  assert.match(await RD.line({ op: "next", n: 3, sceneId: scene.id }), /^ok: round 1 is ending, then up to 2 more/);
  assert.match(await RD.line({ op: "next", n: 1, sceneId: scene.id }), /^failed: the counter is still moving/);
  assert.ok(await until(() => !globalThis.MalusRounds.moving));
  const c = counter();
  assert.equal(c.round, 3, "two rounds moved, the second one's end had a death");
  assert.equal(c.steps, 4, "two turns stepped through in each round");
  assert.ok(roundLines().some((l) => /moved 2 of the 3 rounds you asked for and stopped at round 3: Bandit died/.test(l)));
  passResult = () => ({ fell: [], open: [] });
});

test("> Do: round next stops at a PC's round-end test still open for its player; it is refused in a fight; it needs a counter", async () => {
  const miri = actor("Miri", { type: "character", owners: ["sable"], conds: [["stunned", 1]] });
  const { scene } = setWorld({ tokens: [token(miri)] });
  init();
  assert.match(await RD.line({ op: "next", n: 2, sceneId: scene.id }), /^failed: no round counter is open/);
  fire("createActiveEffect", { ...miri.effects[0], parent: miri });
  assert.ok(await until(() => counter()));
  passResult = () => ({ fell: [], open: ["Miri"] });
  await RD.line({ op: "next", n: 2, sceneId: scene.id });
  assert.ok(await until(() => !globalThis.MalusRounds.moving));
  assert.equal(counter().round, 2, "one round: the next round's end would close Miri's test as did not try");
  assert.ok(roundLines().some((l) => /stopped at round 2: Miri has a round-end test open for their player/.test(l)));
  passResult = () => ({ fell: [], open: [] });
  await counter().delete();
  await Combat.create({ scene: scene.id, round: 2 });
  assert.match(await RD.line({ op: "next", sceneId: scene.id }), /^refused: a fight runs on "The Old Inn"/);
  assert.match(await RD.line({ op: "start", sceneId: scene.id }), /^refused: a fight runs/);
});

test("> Do: round add and end: a token put on it once; the end refused while something on it ticks, naming it", async () => {
  const miri = actor("Miri", { type: "character", owners: ["sable"] }), bandit = actor("Bandit", { conds: [["poisoned", 2]] }), dog = actor("Dog");
  const { scene } = setWorld({ tokens: [token(miri), token(bandit), token(dog)] });
  init();
  fire("createActiveEffect", { ...bandit.effects[0], parent: bandit });
  assert.ok(await until(() => counter()));
  const dogT = scene.tokens.find((t) => t.name === "Dog");
  assert.equal(await RD.line({ op: "add", tokenId: dogT.id, sceneId: scene.id }), "ok");
  assert.equal(await RD.line({ op: "add", tokenId: dogT.id, sceneId: scene.id }), "ok: Dog was already on it");
  assert.equal(await RD.line({ op: "end", sceneId: scene.id }),
    "refused: something on it still ticks: Bandit (Poisoned 2). Move the rounds, or take the Condition off when a rule ends it");
  assert.equal(RD.ticking("campaign"), "Bandit (Poisoned 2)", "DM Helper pass is refused with this");
  assert.equal(RD.ticking("sandbox"), "", "the sandbox's pass: the players' map is the campaign's");
  assert.match(RD.statusLine(scene), /^Round counter \(no fight\): round 1, opened by code\. On it: Miri, Bandit, Dog\. Ticking: Bandit \(Poisoned 2\)\.$/);
  assert.equal(await RD.closeIdle("campaign"), null, "something ticks: pass would have been refused, nothing closes");
  bandit.effects = [];
  hooks.get("deleteActiveEffect")[0]({ parent: { documentName: "Item" } });   // not an actor's: nothing to look at
  assert.equal(await RD.closeIdle("campaign"), 1, "time passing with nothing ticking closes it");
});

test("a line from the table GM's window goes to the active GM's window and its answer comes back", async () => {
  const miri = actor("Miri", { type: "character", owners: ["sable"] });
  const { scene, sent } = setWorld({ tokens: [token(miri)], me: "gm" });
  init();
  const p = RD.line({ op: "start", why: "a chase", sceneId: scene.id });
  assert.ok(await until(() => sent.some((m) => m.rounds?.kind === "line")));
  const ask = sent.find((m) => m.rounds?.kind === "line").rounds;
  assert.equal(ask.to, "claude");
  assert.deepEqual(ask.q, { op: "start", why: "a chase", sceneId: scene.id });
  globalThis.__roundsSocket({ rounds: { kind: "reply", id: ask.id, to: "gm", result: "ok: Round 1. On it: Miri." } });
  assert.equal(await p, "ok: Round 1. On it: Miri.");
  const q = await RD.line({ op: "end", sceneId: scene.id });
  assert.match(q, /^failed: Claude's window, which counts the rounds, did not answer/);
});

test("hold: the PC step's scripted fights open nothing by themselves", async () => {
  const bandit = actor("Bandit", { conds: [["bleeding", 1]] });
  setWorld({ tokens: [token(bandit)] });
  init();
  globalThis.MalusRounds.hold = true;
  fire("createActiveEffect", { ...bandit.effects[0], parent: bandit });
  await tick(60);
  assert.equal(counter(), null);
  globalThis.MalusRounds.hold = false;
});

// ---------------------------------------------------------------- do.js's "round" form
const D = await import(MOD("do.js"));
test("do.js: a round line goes to the round counter with the token it names; an unknown token fails here", async () => {
  const calls = [];
  const rounds = { line: async (q) => { calls.push(q); return "ok"; } };
  const scene = { id: "S", name: "Inn", tokens: [{ id: "T1", name: "Bandit 2" }, { id: "T2", name: "Bandit 3" }], getFlag: () => undefined };
  const env = { scene, mode: "campaign", rounds, isPlayerToken: () => false };
  assert.equal(await D.runLine({ form: "round", args: { op: "next", n: 3 } }, env), "ok");
  assert.deepEqual(calls[0], { op: "next", why: null, n: 3, tokenId: null, sceneId: "S" });
  assert.equal(await D.runLine({ form: "round", args: { op: "add", token: "bandit 3" } }, env), "ok");
  assert.equal(calls[1].tokenId, "T2");
  assert.match(await D.runLine({ form: "round", args: { op: "add", token: "Ogre" } }, env), /^failed: no token "Ogre" on "Inn"/);
  assert.match(await D.runLine({ form: "round", args: { op: "next" } }, { ...env, rounds: null }), /not loaded/);
  assert.equal(await D.runLine({ form: "round", args: { op: "next" } }, { ...env, scene: null }), "failed: no map is up for the players");
});

test("a Resolve spend that lasts a round ticks (#99 Build 2), costs nothing to warn of, and is named plainly", () => {
  assert.deepEqual(K.ticksOf({ conds: {}, resolve: 1 }), [{ id: "resolve", n: null }]);
  assert.deepEqual(K.ticksOf({ conds: { dead: true }, resolve: 1 }), [], "a dead body ticks no more");
  const L = { ...LBL, resolve: "Resolve spent" };
  const p = [{ name: "Miri", ticks: [{ id: "resolve", n: null }] }];
  assert.equal(K.whyWords(p, L), "Miri has spent Resolve for a round");
  assert.equal(K.tickWords(p, L), "Miri (Resolve spent)");
  assert.equal(K.stripText({ round: 1, people: p, labels: L }), "Round 1 · Miri: Resolve spent");
  const opened = K.openedLine({ scene: "Yard", round: 1, on: ["Miri"], why: "Miri has spent Resolve for a round", pcs: [{ name: "Miri", wounds: 9, max: 12, ticks: p[0].ticks }], labels: L });
  assert.doesNotMatch(opened, /Fair warning/, "nothing a round costs them");
  const both = K.openedLine({ scene: "Yard", round: 1, on: ["Miri"], why: "x", pcs: [{ name: "Miri", wounds: 9, max: 12, ticks: [{ id: "bleeding", n: 1 }, { id: "resolve", n: null }] }], labels: L });
  assert.match(both, /A PC ticks: Miri, 9 of 12 Wounds, Bleeding\. Fair warning/);
});
