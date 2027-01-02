// Tests for malus-narrator/masked.js (fifth practice night, 2027-01-02, #233): a foe hidden when the fight starts keeps
// its real name for the DM's side and is hidden on the tracker, and shows itself there as soon as its token is shown.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const tick = () => new Promise((r) => setTimeout(r, 5));

async function world({ me = "gm", cbs = [] } = {}) {
  const hooks = {};
  globalThis.Hooks = { on: (h, f) => { (hooks[h] ??= []).push(f); }, callAll() {} };
  const call = (h, ...a) => (hooks[h] ?? []).every((f) => f(...a) !== false);
  const combatant = (o) => {
    const cb = { hidden: false, tokenId: o.token.id, asked: [], ...o };
    // Foundry's own: a refused change is not made
    cb.update = async (ch) => { cb.asked.push(ch); if (call("preUpdateCombatant", cb, ch)) Object.assign(cb, ch); return cb; };
    return cb;
  };
  const users = [{ id: "gm", name: "Gamemaster", isGM: true, active: true }, { id: "claude", name: "Claude", isGM: true, active: true }, { id: "p", name: "Sable", isGM: false, active: true }];
  const list = cbs.map(combatant);
  globalThis.game = { users, user: users.find((u) => u.id === me), combats: [{ id: "c", combatants: list }] };
  const X = await import(MOD("masked.js") + `?v=${Math.random()}`);
  X.initMasked();
  return { X, call, list };
}
const token = (hidden) => ({ id: "t1", name: "Goblin 2", hidden, texture: { src: "goblin.webp" } });
const SYSTEM = { name: "???", img: "systems/wfrp4e/tokens/unknown.png" };   // what wfrp4e.js asks for

test("a foe hidden as the fight starts keeps its name and is hidden on the tracker", async () => {
  const { list: [cb] } = await world({ cbs: [{ name: "Goblin 2", token: token(true) }] });
  await cb.update({ ...SYSTEM });
  await tick();
  assert.deepEqual([cb.name, cb.hidden, cb.img], ["Goblin 2", true, undefined]);
});

test("its token shown, it shows itself on the tracker; hidden again, it is gone from there", async () => {
  const td = token(true);
  const { call, list: [cb] } = await world({ cbs: [{ name: "Goblin 2", token: td, hidden: true }] });
  td.hidden = false;
  call("updateToken", td, { hidden: false });
  await tick();
  assert.equal(cb.hidden, false);
  td.hidden = true;
  call("updateToken", td, { hidden: true });
  await tick();
  assert.deepEqual([cb.name, cb.hidden], ["Goblin 2", true]);
  const n = cb.asked.length;
  call("updateToken", td, { x: 100 });
  await tick();
  assert.equal(cb.asked.length, n, "a step asks for nothing");
});

test("a fight that stood open masked gets its names back as the module loads", async () => {
  const { list: [cb, other] } = await world({ cbs: [{ ...SYSTEM, token: token(false) }, { name: "Miri", token: { id: "t2", name: "Miri", hidden: false } }] });
  await tick();
  assert.deepEqual([cb.name, cb.img, cb.hidden, other.asked], ["Goblin 2", "goblin.webp", false, []]);
});

test("a window that is not the table's refuses the mask too, and leaves the rest to the table", async () => {
  const { list: [cb] } = await world({ me: "claude", cbs: [{ name: "Goblin 2", token: token(true) }] });
  await cb.update({ ...SYSTEM });
  await tick();
  assert.deepEqual([cb.name, cb.hidden, cb.asked.length], ["Goblin 2", false, 1]);
});
