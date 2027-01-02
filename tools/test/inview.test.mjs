// Tests for malus-narrator/inview.js (issue #25, Build 3, brief project-files/briefs/dm-in-chat.md, "Build 3: the
// DM says what the players see"): the tokens on a map, as one PC's Foundry screen shows them, become the DM's
// "In view" block and the player's own /look card.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const V = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/inview.js")).href);

// a map as the sender's screen shows it: yards from the PC, +x east, +y south (north is the top of the map)
const view = (others, more = {}) => ({ pc: "Gundrik", player: "Dustin", source: "screen", others, ...more });
const lines = (block) => block.split("\n").filter((l) => l.startsWith("- "));

test("someone in sight is listed with how far and which way", () => {
  const b = V.inViewBlock(view([{ name: "Pedlar woman", dx: 3, dy: 0, seen: true }]));
  assert.match(b.split("\n")[0], /^\[In view of Gundrik, from Foundry/);
  assert.deepEqual(lines(b), ["- Pedlar woman: 3 yd east."]);
});

test("nearest first, at most eight in view, and the rest counted", () => {
  const far = Array.from({ length: 9 }, (_, i) => ({ name: `Villager ${i + 1}`, dx: 0, dy: -(20 + i), seen: true }));
  const b = V.inViewBlock(view([...far, { name: "Smith", dx: -2, dy: 2, seen: true }]));
  const l = lines(b);
  assert.equal(l[0], "- Smith: 3 yd south-west.");
  assert.equal(l.length, 9);
  assert.equal(l[7], "- Villager 7: 26 yd north.");
  assert.equal(l[8], "- (2 more in view, farther off: call status.)");
});

test("who is out of sight within 60 yards goes on one line, with why", () => {
  const b = V.inViewBlock(view([
    { name: "Udo Brenner", dx: 29, dy: -29, seen: false, why: "wall" },
    { name: "Bandit", dx: -12, dy: 0, seen: false, why: "hidden" },
    { name: "Watchman", dx: 0, dy: 20, seen: false },
    { name: "Far rider", dx: 0, dy: -70, seen: false, why: "wall" },
  ]));
  assert.deepEqual(lines(b), [
    "- Hidden from Gundrik (yours alone): Bandit, 12 yd west (hidden); Watchman, 20 yd south (not seen); Udo Brenner, 41 yd north-east (no line of sight).",
  ]);
});

test("at most six out of view, the rest counted", () => {
  const behind = Array.from({ length: 8 }, (_, i) => ({ name: `Guard ${i + 1}`, dx: 10 + i, dy: 0, seen: false, why: "wall" }));
  const l = lines(V.inViewBlock(view(behind)));
  assert.equal(l.length, 1);
  assert.match(l[0], /Guard 6, 15 yd east \(no line of sight\); and 2 more\.$/);
  assert.doesNotMatch(l[0], /Guard 7/);
});

test("the DM is told who each one really is and whether the party knows them", () => {
  const l = lines(V.inViewBlock(view([
    { name: "Pedlar woman", real: "Wilma Rook", state: "stranger", dx: 3, dy: 0, seen: true, at: 'near "Notice board"' },
    { name: "Ermenrich Vanweiss", state: "known", dx: 0, dy: 6, seen: true },
    { name: "Lambert", pc: true, dx: -5, dy: 0, seen: true },
    { name: "Hooded man", state: "stranger", dx: 0, dy: -7, seen: true },
    { name: "Market crowd", dx: 9, dy: 0, seen: true },
    { name: "Udo Brenner", real: "Udo Brenner", state: "stranger", dx: 0, dy: -30, seen: false, why: "wall" },
  ])));
  assert.deepEqual(l, [
    '- Pedlar woman (real name Wilma Rook; a stranger to the party): 3 yd east, near "Notice board".',
    "- Lambert, a PC: 5 yd west.",
    "- Ermenrich Vanweiss (known): 6 yd south.",
    "- Hooded man (a stranger to the party): 7 yd north.",
    "- Market crowd: 9 yd east.",
    "- Hidden from Gundrik (yours alone): Udo Brenner (a stranger to the party), 30 yd north (no line of sight).",
  ]);
});

test("someone down or dead says so", () => {
  const l = lines(V.inViewBlock(view([{ name: "Bandit", dx: 2, dy: 0, seen: true, down: ["prone", "unconscious"] }])));
  assert.deepEqual(l, ["- Bandit: 2 yd east, prone, unconscious."]);
});

test("several who look the same are one line, counted", () => {
  const l = lines(V.inViewBlock(view([
    { name: "Toll-keeper's cousin", dx: 0, dy: -38, seen: false, why: "wall" },
    { name: "Toll-keeper's cousin", dx: 2, dy: -39, seen: false, why: "wall" },
    { name: "Market crowd", dx: 4, dy: 0, seen: true },
    { name: "Market crowd", dx: 5, dy: 1, seen: true },
    { name: "Market crowd", dx: 4, dy: 2, seen: true },
  ])));
  assert.deepEqual(l, [
    "- Market crowd x3: 4 yd east.",
    "- Hidden from Gundrik (yours alone): Toll-keeper's cousin x2, 38 yd north (no line of sight).",
  ]);
});

test("a PC with no token on the map is said plainly", () => {
  assert.deepEqual(lines(V.inViewBlock(view([], { noToken: true }))), ["- Gundrik has no token on this map."]);
});

test("the header says where the facts came from", () => {
  assert.match(V.inViewBlock(view([])).split("\n")[0], /what Dustin's screen shows/);
  assert.match(V.inViewBlock(view([], { source: "walls" })).split("\n")[0], /walls only: light and darkness are yours to judge/);
});

test("the ways out in sight close the DM's block, nearest first, doors with their state", () => {
  const l = lines(V.inViewBlock(view([], { exits: [
    { name: "street west", dx: -20, dy: 0, seen: true },
    { name: "door", dx: 0, dy: -4, seen: true, door: "locked" },
    { name: "cellar hatch", dx: 0, dy: 30, seen: false, door: "closed" },
  ] })));
  assert.deepEqual(l, ["- Ways out in sight: door, 4 yd north (locked); street west, 20 yd west."]);
});

// the fourth PC step, 2026-11-21: the DM read "Ways out in sight: ...; secret door, 12 yd north" and told the
// player of "a second shut door twelve yards north"
test("a secret door is the DM's alone: on the hidden line, never a way out in sight; the hidden line comes last", () => {
  const l = lines(V.inViewBlock(view([{ name: "Bandit", dx: 0, dy: -8, seen: false, why: "hidden" }], { exits: [
    { name: "door", dx: -8, dy: 9, seen: true, door: "closed" },
    { name: "secret door", dx: 0, dy: -12, seen: true, door: "closed", secret: true },
    { name: "cellar hatch", dx: 3, dy: 0, seen: true, door: "locked", secret: true },
  ] })));
  assert.deepEqual(l, [
    "- Ways out in sight: door, 12 yd south-west (closed).",
    "- Hidden from Gundrik (yours alone): Bandit, 8 yd north (hidden); cellar hatch, 3 yd east (secret, locked); secret door, 12 yd north (closed).",
  ]);
});

// ---------- /look: the player's own card ----------
const MAP = view([
  { name: "Pedlar woman", real: "Wilma Rook", state: "stranger", dx: 3, dy: 0, seen: true, at: 'near "Notice board"' },
  { name: "Lambert", pc: true, dx: -5, dy: 0, seen: true },
  { name: "Udo Brenner", real: "Udo Brenner", state: "stranger", dx: 0, dy: -30, seen: false, why: "wall" },
  { name: "Bandit", dx: -2, dy: 0, seen: false, why: "hidden" },
], { exits: [{ name: "door", dx: 0, dy: -4, seen: true, door: "locked" }, { name: "cellar hatch", dx: 0, dy: 30, seen: false }] });

test("/look shows the player only what their screen shows, by the names the tokens show", () => {
  const c = V.lookCard(MAP);
  assert.equal(c.title, "What Gundrik can see");
  assert.deepEqual(c.lines, [
    'Pedlar woman, 3 yd east, near "Notice board"',
    "Lambert, 5 yd west",
    "Ways out: door, 4 yd north (closed)",
  ]);
  const all = JSON.stringify(c);
  for (const secret of ["Wilma", "Udo", "Bandit", "stranger", "hatch", "locked"]) assert.ok(!all.includes(secret), secret);
});

test("/look with nobody in sight, and with no token", () => {
  assert.deepEqual(V.lookCard(view([])).lines, ["Nobody else in sight."]);
  assert.deepEqual(V.lookCard(view([], { noToken: true })).lines, ["Gundrik has no token on this map."]);
});

test("a full map stays short: long names are cut", () => {
  const long = "Very long description of a man in a cloak by the far wall of the yard";
  const many = Array.from({ length: 20 }, (_, i) => ({ name: `${long} ${i}`, dx: i + 1, dy: 0, seen: i % 2 === 0, why: "wall" }));
  const b = V.inViewBlock(view(many));
  assert.ok(b.length < 1400, `${b.length} chars`);
  assert.match(lines(b)[0], /^- Very long description of a man in a clo…: 1 yd east\.$/);
});

test("a crowded map keeps the block near 900 characters, every part still there", () => {
  const long = "Very long description of a man in a cloak by the far wall of the yard";
  const many = Array.from({ length: 30 }, (_, i) => ({ name: `${long} ${i}`, dx: i + 1, dy: 0, seen: i % 2 === 0, why: "wall" }));
  const exits = [1, 2, 3, 4].map((i) => ({ name: `Very long name of a way out number ${i} of this yard`, dx: 0, dy: -i * 5, seen: true, door: "open" }));
  const b = V.inViewBlock(view(many, { exits }));
  assert.ok(b.length <= V.BLOCK_MAX && V.BLOCK_MAX <= 1000, `${b.length} chars`);
  assert.match(b, /\n- Very long description of a man in a clo…: 1 yd east\./);       // the nearest stays
  assert.match(b, /\(\d+ more in view, farther off: call status\.\)/);
  assert.match(b, /\n- Hidden from Gundrik \(yours alone\): Very long description of a man in a clo…, 2 yd east \(no line of sight\)/);
  assert.match(b, /\n- Ways out in sight: Very long name of a way out number 1/);
});

// lights that burn down (issue #51): one line of the lit carried lights on that map, last, for the DM alone
test("the lit carried lights on the map are one Lights line at the end of the block", () => {
  const b = V.inViewBlock(view([{ name: "Bandit", dx: -12, dy: 0, seen: false, why: "hidden" }], {
    lights: [{ who: "Lambert", source: "lantern", left: 190 * 60, low: false }, { who: "Gundrik", source: "candle", left: 40 * 60, low: true },
      { who: "Miri", source: "torch", left: 20 * 60, down: true }],
  }));
  const l = lines(b);
  assert.equal(l[l.length - 1], "- Lights: Lambert lantern 3 h 10 min; Gundrik candle 40 min, low; torch set down by Miri 20 min.");
  assert.match(l[0], /^- Hidden from Gundrik/);
  assert.equal(lines(V.inViewBlock(view([{ name: "Smith", dx: 2, dy: 0, seen: true }], { lights: [] }))).length, 1, "no lights, no line");
  assert.doesNotMatch(V.lookCard(view([], { lights: [{ who: "Lambert", source: "lantern", left: 600 }] })).lines.join("\n"), /Lights/, "never on the player's own card");
});

// ---------- who can be talked to (#206) ----------
test("the talkers: whoever a PC can see, never a PC, nobody hidden or down, the same person once", () => {
  const row = (name, more = {}) => ({ name, actor: name, species: "Human", career: "", seen: true, ...more });
  const got = V.talkers([
    row("Gundrik", { pc: true }),
    row("Innkeeper", { actor: "Otto Kolb", career: "Innkeeper" }),
    row("Orc 1", { actor: "Orc", species: "Orc" }), row("Orc 2", { actor: "Orc", species: "Orc" }),
    row("Bandit", { hidden: true }), row("Goblin", { seen: false }),
    row("Dwarf", { down: ["dead"] }), row("Elf", { down: ["unconscious", "bleeding"] }),
    row("Halfling", { species: "Halfling", down: ["prone"] }),
  ]);
  assert.deepEqual(got, [
    { name: "Innkeeper", actor: "Otto Kolb", species: "Human", career: "Innkeeper" },
    { name: "Orc 1", actor: "Orc", species: "Orc", career: "" },
    { name: "Halfling", actor: "Halfling", species: "Halfling", career: "" },
  ]);
  assert.deepEqual(V.talkers(null), []);
  assert.equal(V.talkers(Array.from({ length: 40 }, (_, i) => row(`Villager ${"abcdefghij"[i % 10]}${i}x`))).length, V.TALKERS_MAX);
});
