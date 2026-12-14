// Tests for Advantage tokens on the map (issue #86; brief project-files/briefs/advantage-tokens.md, "How to check it
// worked"): the narrator module's pure half (advantage-engine.js), its guard and wrap against Foundry mocks
// (advantage.js) and the banner's count (combat.js). The Do line's parts are in do.test.mjs. The real check is
// dm-kit/build-test/advantage/ in the PC step. Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const E = await import(MOD("advantage-engine.js"));

// ---------------------------------------------------------------- the layout
test("no Advantage, no chips", () => {
  for (const n of [0, -1, null, undefined, "x"]) assert.deepEqual(E.chipLayout(n, 100, 100).chips, []);
});

test("1 to 5: one chip a point, in a row centred over the token's top edge", () => {
  for (let n = 1; n <= 5; n++) {
    const L = E.chipLayout(n, 100, 100);
    assert.equal(L.chips.length, n);
    assert.equal(L.label, null);
    assert.equal(L.size, 30, "three tenths of a square");
    const xs = L.chips.map((c) => c.x);
    assert.ok(Math.abs((xs[0] + xs.at(-1)) / 2 - 50) < 1e-9, `centred (${n})`);
    assert.ok(L.chips.every((c) => c.y === 0), "on the top edge: half on the token, half above it");
    for (let i = 1; i < n; i++) assert.ok(xs[i] - xs[i - 1] >= L.size, "chips do not overlap");
  }
});

test("the row is the same width on a large token, and still centred", () => {
  const man = E.chipLayout(3, 100, 100), ogre = E.chipLayout(3, 200, 100);
  const width = (L) => L.chips.at(-1).x - L.chips[0].x;
  assert.equal(ogre.size, man.size);
  assert.ok(Math.abs(width(ogre) - width(man)) < 1e-9);
  assert.ok(Math.abs((ogre.chips[0].x + ogre.chips.at(-1).x) / 2 - 100) < 1e-9);
});

test("6 and 10: one chip with the number beside it", () => {
  for (const n of [6, 10, 14]) {
    const L = E.chipLayout(n, 100, 100);
    assert.equal(L.chips.length, 1);
    assert.equal(L.label, String(n));
    assert.ok(L.labelAt.x > L.chips[0].x, "the number is to the chip's right");
  }
});

test("a chip is sized by the scene's grid, and a bad grid falls back to 100", () => {
  assert.equal(E.chipLayout(1, 50, 50).size, 15);
  assert.equal(E.chipLayout(1, 100, 0).size, 30);
});

test("a chip grows in over a quarter of a second and is full after it, whatever the clock did", () => {
  assert.ok(E.growAt(0) < 1);
  assert.ok(E.growAt(100) > E.growAt(0) && E.growAt(100) < 1);
  assert.equal(E.growAt(E.GROW_MS), 1);
  assert.equal(E.growAt(99999), 1);
  assert.equal(E.growAt(undefined), 1);
  assert.equal(E.fadeAt(0), 1);
  assert.equal(E.fadeAt(E.GROW_MS), 0);
});

// ---------------------------------------------------------------- a hand's edit
const PLAYER = { isGM: false }, GM = { isGM: true };
test("a player's bare change is taken out, and the other keys of the same update are kept", () => {
  const change = { _id: "a1", name: "x", system: { status: { advantage: { value: 4 }, wounds: { value: 7 } } } };
  const options = { deltaAdv: 4 };
  const r = E.handEdit(change, options, PLAYER);
  assert.deepEqual(r, { stopped: true, empty: false });
  assert.deepEqual(change, { _id: "a1", name: "x", system: { status: { wounds: { value: 7 } } } });
  assert.equal("deltaAdv" in options, false, "no floating +4 for a change that was not made");
});

test("a player's change of Advantage alone leaves nothing to write", () => {
  const nested = { _id: "a1", system: { status: { advantage: { value: 2 } } } };
  assert.deepEqual(E.handEdit(nested, {}, PLAYER), { stopped: true, empty: true });
  assert.deepEqual(nested, { _id: "a1" });
  for (const flat of [{ "system.status.advantage.value": 2 }, { "system.status.advantage": { value: 2 } }, { system: { "status.advantage.value": 2 } }]) {
    assert.equal(E.touchesAdvantage(flat), true, JSON.stringify(flat));
    assert.equal(E.advantageIn(flat), 2);
    assert.deepEqual(E.handEdit(flat, {}, PLAYER), { stopped: true, empty: true }, JSON.stringify(flat));
    assert.equal(E.touchesAdvantage(flat), false);
  }
});

test("a marked change passes, a Gamemaster's passes", () => {
  const mk = () => ({ system: { status: { advantage: { value: 3 } } } });
  let c = mk();
  assert.deepEqual(E.handEdit(c, { [E.MARK]: true }, PLAYER), { stopped: false, empty: false });
  assert.deepEqual(c, mk());
  c = mk();
  assert.deepEqual(E.handEdit(c, {}, GM), { stopped: false, empty: false });
  assert.deepEqual(c, mk());
});

test("an update that does not touch Advantage is not looked at", () => {
  const c = { system: { status: { wounds: { value: 3 }, advantage: { max: 10 } } } }, o = { deltaAdv: 1 };
  assert.deepEqual(E.handEdit(c, o, PLAYER), { stopped: false, empty: false });
  assert.deepEqual(c, { system: { status: { wounds: { value: 3 }, advantage: { max: 10 } } } });
  assert.equal(o.deltaAdv, 1);
  assert.equal(E.touchesAdvantage(null), false);
});

// ---------------------------------------------------------------- the line's sum, the banner's count
test("the DM's line: +N and -N change it, a number sets it, never below 0 or over the cap", () => {
  assert.equal(E.advantageAfter(1, { by: 1 }, 10), 2);
  assert.equal(E.advantageAfter(1, { by: -3 }, 10), 0);
  assert.equal(E.advantageAfter(9, { by: 4 }, 10), 10);
  assert.equal(E.advantageAfter(5, { value: 0 }, 10), 0);
  assert.equal(E.advantageAfter(0, { value: 3 }), 3);
  assert.equal(E.advantageAfter(0, {}, 10), null);
});

test("the banner's count: above 0 and seen, else none", () => {
  assert.equal(E.bannerCount(3), 3);
  assert.equal(E.bannerCount(0), null);
  assert.equal(E.bannerCount(3, false), null, "Someone unseen gets none");
});

// ---------------------------------------------------------------- advantage.js against a small Foundry
function foundry({ isGM = false, chips = true } = {}) {
  const hooks = {}, notices = [];
  class Actor {
    constructor(id) { this.id = id; this.uuid = `Actor.${id}`; this.system = { status: { advantage: { value: 0, max: 10 } } }; this.sent = []; }
    setAdvantage(val) { return this.update({ "system.status.advantage.value": val }); }
    modifyAdvantage(val) { return this.setAdvantage(this.system.status.advantage.value + val); }
    // as Foundry: preUpdate hooks on this window (false cancels), then the write
    async update(data, options = {}) {
      await null;
      const change = structuredClone(data);
      for (const fn of hooks.preUpdateActor ?? []) if (fn(this, change, options, "u1") === false) return undefined;
      this.sent.push({ change, options });
      const v = E.advantageIn(change);
      if (v !== undefined) this.system.status.advantage.value = v;
      return this;
    }
    getActiveTokens() { return []; }
  }
  globalThis.Hooks = { on: (h, fn) => { (hooks[h] ??= []).push(fn); }, once: (h, fn) => { (hooks[h] ??= []).push(fn); } };
  globalThis.CONFIG = { Actor: { documentClass: Actor } };
  globalThis.game = { user: { isGM }, settings: { get: () => chips, register() {} }, combats: [] };
  globalThis.ui = { notifications: { info: (m) => notices.push(m) } };
  globalThis.canvas = { ready: false };
  return { Actor, hooks, notices };
}

test("advantage.js: a rule's change through setAdvantage carries the mark and is written from a player's window", async () => {
  const F = foundry({ isGM: false });
  const A = await import(MOD("advantage.js") + "?player");
  assert.equal(A.wrapSetAdvantage(), true);
  A.guard();
  const a = new F.Actor("a1");
  await a.modifyAdvantage(1);
  assert.equal(a.system.status.advantage.value, 1);
  assert.equal(a.sent[0].options[E.MARK], true);
  assert.equal(F.notices.length, 0);
  assert.equal(A.wrapSetAdvantage(), true, "wrapping twice is harmless");
  await a.setAdvantage(0);
  assert.equal(a.sent.length, 2);
});

test("advantage.js: a player's bare update is not written and the notice shows once", async () => {
  const F = foundry({ isGM: false });
  const A = await import(MOD("advantage.js") + "?player2");
  A.wrapSetAdvantage(); A.guard();
  const a = new F.Actor("a1");
  await a.update({ "system.status.advantage.value": 5 });
  await a.update({ "system.status.advantage.value": 6 });
  assert.equal(a.system.status.advantage.value, 0);
  assert.equal(a.sent.length, 0, "nothing was sent");
  assert.deepEqual(F.notices, [E.NOTICE], "one notice for edits typed close together");
  await a.update({ "system.status.advantage.value": 5, "system.status.wounds.value": 3 });
  assert.equal(a.sent.length, 1);
  assert.equal(E.touchesAdvantage(a.sent[0].change), false);
  assert.equal(a.sent[0].change["system.status.wounds.value"], 3);
});

test("advantage.js: a Gamemaster's bare update stands", async () => {
  const F = foundry({ isGM: true });
  const A = await import(MOD("advantage.js") + "?gm");
  A.wrapSetAdvantage(); A.guard();
  const a = new F.Actor("a1");
  await a.update({ "system.status.advantage.value": 5 });
  assert.equal(a.system.status.advantage.value, 5);
  assert.equal(F.notices.length, 0);
});

test("advantage.js: with no setAdvantage to wrap, nothing is stopped (code's own changes must never be)", async () => {
  const F = foundry({ isGM: false });
  delete F.Actor.prototype.setAdvantage;
  const A = await import(MOD("advantage.js") + "?nowrap");
  assert.equal(A.wrapSetAdvantage(), false);
  A.guard();
  const a = new F.Actor("a1");
  await a.update({ "system.status.advantage.value": 2 });
  assert.equal(a.system.status.advantage.value, 2);
});

// ---------------------------------------------------------------- the banner (combat.js)
test("the banner: a fighter's count beside its portrait, none for Someone unseen or with the chips off; a fold splits on it", async () => {
  let chips = true;
  globalThis.Hooks = { on() {}, once() {} };
  globalThis.game = { user: { isGM: false }, settings: { get: () => chips }, users: [], combats: [] };
  const { foldTurns, advOfTurn } = await import(MOD("combat.js") + "?adv");
  const cb = (name, adv, more = {}) => ({ name, img: `t/${name.split(" ")[0]}.webp`, visible: true, hidden: false,
    actor: { system: { status: { advantage: { value: adv } } } }, ...more });
  assert.equal(advOfTurn(cb("Orc", 3)), 3);
  assert.equal(advOfTurn(cb("Orc", 0)), null);
  assert.equal(advOfTurn(cb("Orc", 3, { hidden: true })), null, "a hidden fighter is Someone unseen to a player");
  assert.equal(advOfTurn({ name: "x" }), null);
  const sn = [cb("Snotling 1", 0), cb("Snotling 2", 0), cb("Snotling 3", 2), cb("Snotling 4", 0)];
  const f = foldTurns([cb("Gundrik", 1), ...sn], null);
  assert.deepEqual(f.map((x) => [x.n, x.adv]), [[1, 1], [2, null], [1, 2], [1, null]]);
  chips = false;
  assert.equal(advOfTurn(cb("Orc", 3)), null);
  assert.deepEqual(foldTurns(sn, null).map((x) => x.n), [4], "with the chips off the fold is as before");
});
