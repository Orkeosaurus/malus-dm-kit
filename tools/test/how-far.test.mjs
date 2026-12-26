// How far a creature is, told the same everywhere (issue #138). In the practice night of 2026-12-25 the DM's "In view"
// block put a troll "3 yd" off a PC it stood right beside: the yards ran from middle to middle, and a troll is two squares
// wide. The turn sheet called it in reach, the DM believed the yards, and a fight stood on it. One measure now: whoever
// npc.js says is in reach is told so, and else the yards run to the nearest square they stand on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
globalThis.Hooks = { once() {}, on() {} };
const list = (xs) => Object.assign([...xs], { get: (id) => xs.find((x) => x.id === id), getName: (n) => xs.find((x) => x.name === n), contents: xs });
const flagged = (o) => Object.assign(o, { flags: {}, getFlag: () => undefined });

// tokens: [name, column, row, squares wide]; Ada is the PC. Two yards a square of 100 px.
function map(tokens, { moving = null } = {}) {
  const users = list([{ id: "gm", name: "Gamemaster", isGM: true, active: true }, { id: "p1", name: "Player One", isGM: false, active: true }]);
  const sc = flagged({ id: "s1", name: "The ford", active: true, grid: { size: 100, distance: 2, type: 1, units: "yd" }, walls: [], notes: [], regions: [], viewed: true });
  const actors = [];
  const toks = tokens.map(([name, x, y, w = 1]) => {
    const pc = name === "Ada";
    const a = flagged({ id: `a-${name}`, name, type: pc ? "character" : "npc", items: [], effects: [], statuses: new Set(),
      testUserPermission: (u) => pc && u.id === "p1", hasCondition: () => null,
      system: { status: { wounds: { value: 9, max: 9 }, advantage: { value: 0 } }, details: { size: { value: w > 1 ? "lrg" : "avg" } } } });
    actors.push(a);
    const at = { x: x * 100, y: y * 100, width: w, height: w, elevation: 0 };
    const drawn = name === moving ? { ...at, x: at.x + 900 } : at;        // a window that has not drawn the walk to its end
    return flagged({ id: `t-${name}`, name, actor: a, actorId: a.id, hidden: false, disposition: pc ? 1 : -1, displayName: 50, parent: sc, ...drawn, _source: at });
  });
  sc.tokens = list(toks);
  globalThis.game = { user: users[0], users, actors: list(actors), scenes: Object.assign(list([sc]), { active: sc }), combats: list([]), journal: list([]),
    messages: list([]), macros: list([]), settings: { get: () => "" }, time: { worldTime: 0 }, i18n: { localize: (s) => s }, folders: list([]), packs: list([]), world: { id: "w" } };
  globalThis.canvas = { scene: sc };
  N.initNPC();
  return { sc, t: (n) => sc.tokens.get(`t-${n}`) };
}
const N = await import(MOD("npc.js"));
const V = await import(MOD("view.js"));
const I = await import(MOD("inview.js"));
const view = () => V.viewOf({ pc: "Ada", player: null, actor: "a-Ada", scene: "s1", seen: null });
const block = () => I.inViewBlock(view()).split("\n").filter((l) => l.startsWith("- "));

test("apart: in reach beside a big foe or corner to corner; else the yards to its nearest square", () => {
  const m = map([["Ada", 2, 2], ["Troll", 3, 2, 2], ["Goblin", 1, 1], ["Ogre", 6, 2, 2], ["Wolf", 2, 6]]);
  const a = (n) => N.apart(m.t("Ada"), m.t(n));
  assert.deepEqual([a("Troll").reach, a("Goblin").reach, a("Ogre").reach, a("Wolf").reach], [true, true, false, false]);
  assert.equal(a("Ogre").yards, 8, "four columns on, not the four and a half to its middle");
  assert.equal(a("Wolf").yards, 8);
});

test("the In view block says who is in reach, not how far their middle is", () => {
  map([["Ada", 2, 2], ["Troll", 3, 2, 2], ["Goblin", 1, 1], ["Ogre", 6, 2, 2]]);
  assert.deepEqual(block(), ["- Goblin: in reach, north-west.", "- Troll: in reach, east.", "- Ogre: 8 yd east."].sort((a, b) => /Troll/.test(b) - /Troll/.test(a)));
});

test("a token is where it is stored, not where a hidden window last drew it (#133)", () => {
  map([["Ada", 2, 2], ["Troll", 3, 2, 2]], { moving: "Troll" });
  assert.deepEqual(block(), ["- Troll: in reach, east."]);
});

test("the player's own card says it the same way", () => {
  map([["Ada", 2, 2], ["Troll", 3, 2, 2]]);
  assert.deepEqual(I.lookCard(view()).lines, ["Troll, in reach, east"]);
});

test("the roster and the DM Helper's status say in reach too", async () => {
  const m = map([["Ada", 2, 2], ["Troll", 3, 2, 2], ["Ogre", 6, 2, 2]]);
  for (const n of ["Troll", "Ogre"]) m.t(n).flags = { world: { malusState: { doing: "drooling" } } }, m.t(n).getFlag = (s, k) => m.t(n).flags[s]?.[k];
  const lines = N.rosterOf(m.sc).entries.map((e) => e.line);
  assert.match(lines[0], /^Troll: in reach of Ada\. Doing: drooling/);
  assert.match(lines[1], /^Ogre: 8 yd from Ada\. Doing: drooling/);
  const src = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
  const out = String(await new (Object.getPrototypeOf(async () => {}).constructor)("args", "scope", src)({ action: "status" }, {}));
  assert.match(out, /\n- Troll: [^\n]*, in reach of Ada, Wounds 9\/9/);
  assert.match(out, /\n- Ogre: [^\n]*, 8 yd from Ada, Wounds 9\/9/);
});
