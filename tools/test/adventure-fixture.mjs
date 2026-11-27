// Made-up data for the adventure loader's tests (tools/test/adventure-*.test.mjs): a compendium name index, find.py
// output for three stat blocks, and a whole made-up pack written to a temporary folder. Every number is made up, and
// so is every name but the few Core entries the code looks for by name (Human, Weapon, Very Strong and the like).
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const INDEX = {
  version: 1, made: "2026-11-23T00:00:00Z", foundry: "14.370", system: "wfrp4e 10.1.2",
  packs: {
    "wfrp4e-core.items": { label: "Items", module: "wfrp4e-core", type: "Item", entries: [
      { n: "Weapon", t: "trait" }, { n: "Armour", t: "trait" }, { n: "Bite", t: "trait" }, { n: "Night Vision", t: "trait" },
      { n: "Corruption", t: "trait" }, { n: "Size", t: "trait" },
      { n: "Melee (Basic)", t: "skill", c: "ws" }, { n: "Lore ()", t: "skill", c: "int", g: "isSpec" }, { n: "Perception", t: "skill", c: "i" },
      { n: "Ranged (Range)", t: "trait" },
      { n: "Charm", t: "skill", c: "fel" }, { n: "Dodge", t: "skill", c: "ag" },
      { n: "Dealmaker", t: "talent" }, { n: "Very Strong", t: "talent", e: 1, mods: { s: 5 } }, { n: "Acute Sense", t: "talent", e: 1, ask: 1 },
      { n: "Hardy", t: "talent", e: 1 },
      { n: "Hand Weapon", t: "weapon" }, { n: "Dagger", t: "weapon" }, { n: "Leather Jack", t: "armour" },
    ] },
    "wfrp4e-made-up-module.items": { label: "Made-up items", module: "wfrp4e-made-up-module", type: "Item", entries: [{ n: "Dagger", t: "weapon" }] },
    "wfrp4e-core.bestiary": { label: "Bestiary", module: "wfrp4e-core", type: "Actor", entries: [
      { n: "Human", t: "npc", m: 4, w: 13, ch: { ws: 31, bs: 24, s: 26, t: 23, i: 28, ag: 25, dex: 19, int: 18, wp: 17, fel: 16 },
        items: [["Weapon", "trait", "+5", 0], ["Melee (Basic)", "skill", "", 4], ["Dodge", "skill", "", 0], ["Charm", "skill", "", 2], ["Hand Weapon", "weapon", "", 0], ["Leather Jack", "armour", "", 0]] },
      { n: "Made-up Wolf", t: "creature", m: 8, w: 10, ch: { ws: 40, bs: 0, s: 30, t: 30, i: 35, ag: 40, dex: 0, int: 10, wp: 20, fel: 0 },
        items: [["Bite", "trait", "+6", 0], ["Night Vision", "trait", "", 0]] },
    ] },
  },
};

const nums = (a) => Object.fromEntries(["m", "ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel", "w"].map((k, i) => [k, a[i]]));
const it = (printed, name, spec, value) => ({ printed, name, ...(spec ? { spec } : {}), ...(value ? { value } : {}) });

export const FIND = {
  version: 1, file: "made_up_adventure.txt", sha256: "0".repeat(64), lines: 120, pages: 4,
  blocks: [
    { line: 10, page: 1, name: "Made-up Brute", numbers: nums([4, 41, 32, 43, 38, 35, 33, 29, 27, 36, 22, 13]), end_line: 16, problems: [],
      lists: {
        skills: [it("Melee (Basic) 51", "Melee", "Basic", "51"), it("Lore (Made-up Town) 37", "Lore", "Made-up Town", "37"), it("Perception 45", "Perception", null, "45")],
        traits: [it("Weapon +8", "Weapon", null, "+8"), it("Armour (Fur) 1", "Armour", "Fur", "1"), it("Fly 10", "Fly", null, "10")],
        talents: [it("Very Strong", "Very Strong"), it("Acute Sense (Sight)", "Acute Sense", "Sight"), it("Dealmaker 2", "Dealmaker", null, "2")],
        trappings: [it("Sword", "Sword"), it("26 Silver Shillings", "26 Silver Shillings"), it("Toll box", "Toll box"), it("Dagger", "Dagger")],
      } },
    { line: 30, page: 2, name: "Made-up Wolf", numbers: nums([8, 40, 0, 30, 30, 35, 40, 0, 10, 20, 0, 10]), end_line: 33, problems: [],
      lists: { traits: [it("Bite +6", "Bite", null, "+6"), it("Night Vision", "Night Vision")] } },
    { line: 50, page: 3, name: "Made-up Old Wolf", numbers: nums([8, 45, 0, 30, 35, 35, 40, 0, 10, 20, 0, 14]), end_line: 53, problems: [],
      lists: { traits: [it("Bite +6", "Bite", null, "+6"), it("Night Vision", "Night Vision")] } },
  ],
  tests: [{ line: 12, page: 1, difficulty: "Challenging", modifier: "+0", skill: "Perception" }, { line: 61, page: 3, difficulty: "Hard", modifier: "-20", skill: "Cool" }],
  mentions: [{ kind: "handout", line: 70, page: 3 }], rewards: [],
};

export const TITLE = "The Made-up Toll";
export const SLUG = "made-up-toll";

export const CAST_IN = [
  { name: "Made-up Brute", card: "made-up-brute", count: 1, block: { lines: [10, 16], page: 1 }, actor: { how: "book block", base: { name: "Human" } }, folder: `Adventures/${TITLE}` },
  { name: "Made-up Wolf", card: null, count: 3, block: { lines: [30, 33], page: 2 }, actor: { how: "unchanged", from: { name: "Made-up Wolf" } }, folder: `Adventures/${TITLE}` },
  { name: "Made-up Old Wolf", card: null, count: 1, block: { lines: [50, 53], page: 3 }, actor: { how: "unchanged", from: { name: "Made-up Wolf" } }, folder: `Adventures/${TITLE}` },
  { name: "Made-up Ferry Girl", card: "made-up-ferry-girl", count: 1, block: null, actor: null, folder: null },
];

export const METHODS_PASSED = {
  trial: { date: "2026-11-23", note: "made up for the tests" },
  items: { onBase: "update", found: "import", asks: "hand", plain: "data" }, byKind: {}, data: { system: "entry.system", effects: "entry.effects" },
  check: { include: ["prepared"], char: "actor.system.characteristics.{k}.value", m: "actor.system.details.move.value", w: "actor.system.status.wounds.max" },
  wounds: { autoCalc: "system.settings.autoCalc.wounds" },
};

export const SCENE = (id, part, place, map, lines, extra = {}) => `---
scene: ${id}
part: ${part}
place: ${place}
book: made_up_adventure.txt, lines ${lines[0]}-${lines[1]}, pages ${extra.pages ?? "1-2"}
map: ${map}
mood: ${extra.mood ?? "road"}
---
## What is here
- ${extra.here ?? "A made-up toll bridge with a gate and a hut."}

## Who is here at the start
${extra.who ?? "- `Made-up Brute`, 1, in the hut, in view, counting coin; comes out when anyone knocks."}

## Put them in
\`\`\`json
${extra.put ?? JSON.stringify({ action: "cast", who: [{ name: `Made-up Brute (${TITLE})`, count: 1, at: "hut", hidden: true, card: "made-up-brute", as: "Toll keeper" }] })}
\`\`\`

## What happens
- A made-up event when the party arrives (p. 1).

## Tests the book names
- Perception, Challenging (+0): a pass sees the made-up lantern (p. 1).

## What can be found
${extra.found ?? "- `lantern`: in the hut, free when they look."}

## Handouts
${extra.handouts ?? "None."}

## Fights
- ${extra.fight ?? "Made-up Brute, 1, at the book's numbers."}

## Ways on
- The made-up road east.

## Gaps here
${extra.gaps ?? "- `g-fly`: the made-up Fly trait is not owned: its rule is on p. 2."}
`;

export const CARD = (name, extra = "") => `---
name: ${name}
aliases: []
role: a made-up toll keeper
place: the made-up toll bridge
status: alive
met: false
source: ${TITLE}, p. 1
adventure: ${SLUG}
actor: ${name} (${TITLE})
group:
seen_as: Toll keeper
seen_token: watchman
token:
---
## At the table
- Spelled and addressed as: ${name}
- Tell: jingles a made-up purse
- First line: "Coin first."

## Wants
- Made-up coin (p. 1).

## Knows
- The made-up lantern: tells if pressed (p. 1).

## Secrets
- None of note.

## Feels about each PC

## Promises, debts and grudges

## What happened

## Players know
${extra}
`;

// A whole good pack in a temporary folder: { dir, npcs, root } (root holds dm-kit/adventures/<slug> and dm-kit/npcs).
export function writePack(over = {}) {
  const root = mkdtempSync(path.join(os.tmpdir(), "adv-pack-"));
  const dir = path.join(root, "dm-kit", "adventures", SLUG), npcs = path.join(root, "dm-kit", "npcs");
  for (const d of [dir, path.join(dir, "parts"), path.join(dir, "scenes"), npcs]) mkdirSync(d, { recursive: true });
  const put = (rel, v) => writeFileSync(path.join(dir, rel), typeof v === "string" ? v : JSON.stringify(v, null, 1) + "\n");
  const files = {
    "pack.json": { version: 1, slug: SLUG, title: TITLE, edition: "4e", kind: "book", loader: "1",
      source: { file: "made_up_adventure.txt", sha256: "0".repeat(64), lines: 120, pages: 4 },
      parts: [{ n: 1, title: TITLE, file: "parts/01-made-up-toll.md", loaded: true }],
      notUsed: [{ kind: "test", line: 61, why: "a made-up test in a sidebar the adventure never uses" }],
      thread: "made-up thread", loadedAt: "2026-11-23" },
    "outline.md": `# ${TITLE} (outline, GM only)\n\nA made-up premise in our own words (p. 1).\n\n## Parts\n1. ${TITLE}: the toll and the ferry.\n`,
    "parts/01-made-up-toll.md": `# Part 1: ${TITLE} (GM only)\n\n## Scenes\n1. The toll: scenes/01-the-toll.md\n2. The ferry: scenes/02-the-ferry.md\n\n## Clocks\n- The made-up flood\n\n## Conclusions\n- \`who-took-the-toll\`\n`,
    "scenes/01-the-toll.md": SCENE("s01-the-toll", 1, "The Made-up Toll", "ready town-street", [1, 40]),
    "scenes/02-the-ferry.md": SCENE("s02-the-ferry", 1, "none", "words only", [41, 119], { who: "- `Made-up Ferry Girl`, 1, on the ferry, in view, poling.", put: JSON.stringify({ action: "cast", who: [] }), found: "- `ferry-tally`: the ferry girl's tally, if asked.\n- `mud-prints`: in the mud.", fight: "None.", gaps: "None.", handouts: "- `h-toll-note`: when the box is opened, to whoever opens it." }),
    "cast.json": over.cast ?? [
      { name: "Made-up Brute", card: "made-up-brute", count: 1, block: { lines: [10, 16], page: 1 },
        actor: { how: "book block", base: { pack: "wfrp4e-core.bestiary", name: "Human" }, numbers: FIND.blocks[0].numbers,
          items: [{ kind: "trait", printed: "Fly 10", name: "Fly", from: null }] }, folder: `Adventures/${TITLE}` },
      { name: "Made-up Wolf", card: null, count: 3, block: { lines: [30, 33], page: 2 }, actor: { how: "unchanged", from: { pack: "wfrp4e-core.bestiary", name: "Made-up Wolf" } }, folder: `Adventures/${TITLE}` },
      { name: "Made-up Ferry Girl", card: "made-up-ferry-girl", count: 1, block: null, actor: null, folder: null },
    ],
    "clues.json": { conclusions: [{ id: "who-took-the-toll", what: "a made-up conclusion", must: true, clues: [
      { id: "lantern", where: "the hut", shows: "a made-up lantern", page: 1, lines: [12, 13], routes: [{ by: "Perception", gives: "it was lit late" }] },
      { id: "ferry-tally", where: "the ferry", shows: "a made-up tally", page: 3, lines: [60, 62], routes: [{ by: "asking the ferry girl", gives: "who crossed" }, { by: "Evaluate", gives: "who crossed", ours: true, reaches: "ferry-tally" }] },
      { id: "mud-prints", where: "the bank", shows: "made-up prints", page: 3, lines: [64, 65], routes: [{ by: "Track", gives: "two went east" }] },
    ] }] },
    "clocks.json": [{ name: "The made-up flood", goal: "the river rises", source: `${TITLE}, p. 3`, steps: [{ text: "the ford goes under", trace: "a drowned cart", inDays: 1 }, { text: "the ferry stops", trace: "the rope cut", inDays: 2 }] }],
    "maps.json": [{ scene: "s01-the-toll", needs: ["a street", "a hut by the road"], choice: "ready", catalogue: "town-street", place: "The Made-up Toll", why: "has a street and houses" },
      { scene: "s02-the-ferry", needs: [], choice: "words", why: "positions never matter" }],
    "prepare-maps.json": [{ scene: "s01-the-toll", place: "The Made-up Toll", call: { action: "open", place: "The Made-up Toll", map: "town-street", go: false } }],
    "handouts.json": [{ id: "h-toll-note", lines: [70, 71], page: 3, scene: "s02-the-ferry", how: "text", for: "whoever opens the box" }],
    "gaps.json": [{ id: "g-fly", kind: "item", where: ["s01-the-toll", "Made-up Brute"], item: "Fly 10", fills: null, page: 2, instead: "the DM reads the trait's rule on p. 2 and applies it by hand" }],
    "quiz.json": { questions: Array.from({ length: 20 }, (_, i) => ({ n: i + 1, q: `made-up question ${i + 1}`, a: `made-up answer ${i + 1}`, page: 1 })),
      marks: Array.from({ length: 20 }, (_, i) => ({ n: i + 1, mark: i < 19 ? "right" : "missing" })) },
    ...over.files,
  };
  for (const [rel, v] of Object.entries(files)) if (v !== null) put(rel, v);
  writeFileSync(path.join(npcs, "made-up-brute.md"), over.brute ?? CARD("Made-up Brute"));
  writeFileSync(path.join(npcs, "made-up-ferry-girl.md"), over.girl ?? CARD("Made-up Ferry Girl").replace("seen_as: Toll keeper", "seen_as: Ferry girl").replace(`actor: Made-up Ferry Girl (${TITLE})`, "actor:"));
  return { root, dir, npcs };
}

// The index the stat block trial picks from (tools/adventure/trial.mjs): a made-up slice of the Core packs, details merged.
export const TRIAL_INDEX = { version: 1, made: "2026-11-23T10:00:00.000Z", packs: {
  "wfrp4e-core.items": { label: "Items", module: "wfrp4e-core", type: "Item", entries: [
    { n: "Weapon", t: "trait" }, { n: "Armour", t: "trait" }, { n: "Melee (Basic)", t: "skill", c: "ws" }, { n: "Dodge", t: "skill", c: "ag" },
    { n: "Charm", t: "skill", c: "fel" }, { n: "Lore (Reikland)", t: "skill", c: "int" }, { n: "Lore ()", t: "skill", c: "int", g: "isSpec" },
    { n: "Very Strong", t: "talent", e: 1, mods: { s: 5 } }, { n: "Acute Sense", t: "talent", e: 1, ask: 1 }, { n: "Dagger", t: "weapon" },
    { n: "Hand Weapon", t: "weapon" }, { n: "Leather Jack", t: "armour" }, { n: "Ranged (Range)", t: "trait" }] },
  "wfrp4e-core.bestiary": { label: "Bestiary", module: "wfrp4e-core", type: "Actor", entries: [
    { n: "Human", t: "npc", m: 4, w: 13, ch: { ws: 21, bs: 24, s: 26, t: 23, i: 22, ag: 25, dex: 19, int: 18, wp: 17, fel: 16 },
      items: [["Ranged (50)", "trait", "+4", 0], ["Weapon", "trait", "+5", 0], ["Melee (Basic)", "skill", "", 4], ["Dodge", "skill", "", 0], ["Charm", "skill", "", 2], ["Hand Weapon", "weapon", "", 0], ["Leather Jack", "armour", "", 0]] },
    { n: "Made-up Bear", t: "creature", m: 4, w: 30, ch: { ws: 40 }, items: [["Armour", "trait", "2", 0]] }] } } };
export const TRIAL_PROBE = {
  check: { include: ["prepared"], char: "prepared.system.characteristics.{k}.value", m: "prepared.system.details.move.value", w: "prepared.system.status.wounds.max" },
  data: { system: "entry.system", effects: "entry.effects" }, windowsBefore: [{ kind: "Sidebar", title: "" }], errors: [],
  // as the real Core Human holds them: a leftover flag at null, and the yes/no WFRP4e 10 reads
  autoCalc: [{ path: "flags.autoCalcWounds", value: null }, { path: "system.settings.autoCalc.wounds", value: true }], woundsSwitch: "system.settings.autoCalc.wounds",
  made: "2026-11-23T10:00:00.000Z" };

// A long made-up book loaded by part (adventure loader Build 3): the same pack cut into three parts, two loaded.
// Part 1 holds the toll (lines 1-40), part 2 the ferry (41-100), part 3 the ford (101-120), not loaded yet.
export const LONG_PARTS = [
  { n: 1, title: TITLE, file: "parts/01-made-up-toll.md", loaded: true, lines: [1, 40], pages: [1, 2] },
  { n: 2, title: "The Made-up Ferry", file: "parts/02-made-up-ferry.md", loaded: true, lines: [41, 100], pages: [2, 3], loadedAt: "2026-11-27" },
  { n: 3, title: "The Made-up Ford", file: "parts/03-made-up-ford.md", loaded: false, lines: [101, 120], pages: [4, 4] },
];
export function writeLongPack(over = {}) {
  const base = writePack(over);
  const rd = (rel) => JSON.parse(readFileSync(path.join(base.dir, rel), "utf8"));
  const wr = (rel, v) => writeFileSync(path.join(base.dir, rel), typeof v === "string" ? v : JSON.stringify(v, null, 1) + "\n");
  const pack = rd("pack.json");
  pack.parts = over.parts ?? LONG_PARTS;
  wr("pack.json", pack);
  wr("outline.md", `# ${TITLE} (outline, GM only)\n\nA made-up premise in our own words (p. 1).\n\n## Parts\n1. ${TITLE}: the toll.\n2. The Made-up Ferry: the crossing.\n3. The Made-up Ford: the flood (not loaded yet).\n`);
  wr("parts/01-made-up-toll.md", `# Part 1: ${TITLE} (GM only)\n\n## Scenes\n1. The toll: scenes/01-the-toll.md\n\n## Clocks\n- The made-up flood\n\n## Conclusions\n- \`who-took-the-toll\`\n`);
  wr("parts/02-made-up-ferry.md", `# Part 2: The Made-up Ferry (GM only)\n\n## What play has changed\n${over.playChanged ?? "None."}\n\n## Scenes\n1. The ferry: scenes/02-the-ferry.md\n\n## Clocks\n- The made-up ferryman\n`);
  const s2 = readFileSync(path.join(base.dir, "scenes/02-the-ferry.md"), "utf8").replace("part: 1", "part: 2").replace("lines 41-119", "lines 41-100");
  wr("scenes/02-the-ferry.md", s2);
  const cast = rd("cast.json");
  cast.find((r) => r.name === "Made-up Ferry Girl").part = 2;
  wr("cast.json", cast);
  const clocks = rd("clocks.json");
  clocks.push({ name: "The made-up ferryman", goal: "the fare doubles", source: `${TITLE}, p. 3`, part: 2,
    steps: [{ text: "raises the fare", trace: "a new price chalked up", inDays: 1 }] });
  wr("clocks.json", clocks);
  return base;
}
