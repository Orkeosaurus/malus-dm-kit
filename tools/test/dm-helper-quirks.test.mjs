// The DM Helper's `quirks` action (issue #96): malus-narrator/quirks.js against a stand-in bridge and stand-in tables.
// Run: node --test tools/test/dm-helper-quirks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { action, LINES, NOT_PEOPLE, drawLine, entryText, initQuirks, linesFor, plain, rollInside, speciesOf, unfit }
  from "../../dm-kit/voice/foundry-module/malus-narrator/quirks.js";

// A table whose rolls come off a list in order (the last one repeats), counting its rolls.
function table(name, results, more = {}) {
  let i = 0;
  const t = { name, rolls: 0, ...more };
  t.get = async () => ({
    name,
    roll: async () => {
      t.rolls++;
      const r = results[Math.min(i++, results.length - 1)];
      return { results: [typeof r === "string" ? { name: r, description: "" } : r], roll: { total: i * 7 } };
    },
  });
  return t;
}
const EVERYONE = () => [
  table("Character Trait", ["Greedy"]), table("Character Motivation", ["Revenge"]), table("Character Ambition", ["To own an inn"]),
  table("Character Quirk", ["Hums hymns"]),
  table("Physical Quirks", [{ name: "Scarred", description: "A long scar runs from brow to jaw. It aches in the cold and they rub it." }]),
  table("Personality Quirks", [{ name: "Pious", description: "Prays before every meal. Others find it tiresome." }]),
  table("Beyond the Social Norm", [{ name: "Wanted", description: "Sought for a crime in another town, with a description posted at every toll house along the river for a year and a day now." }]),
];
const SPECIES = () => [
  table("Eye Colour - Human", ["Brown"]), table("Hair Colour - Human", ["Black"]),
  table("Dooming", ["Beware the one-eyed man in 1d10 months"]),
  table("Eye Colour - Dwarf", ["Coal"], { hay: "core" }), table("Eye Colour - Dwarf", ["Slate"], { hay: "dwarfs forged in legend" }),
  table("Hair Colour - Dwarf", ["Copper"], { src: "wfrp4e-dwarfs" }),
  table("Distinguishing Features - Dwarf", ["Broken nose"]), table("Place of Origin", ["Karak Hirn"]),
  table("Eye Colour - Wood Elf", ["Ivy green"]), table("Hair Colour - Wood Elf", ["Birch silver"]),
];

// The bridge as the helper meets it: GET /quirks, POST /rolled (writes like panel/rolled.py), POST /quirks {clear}.
function world(card = {}, opts = {}) {
  const tables = opts.tables ?? [...EVERYONE(), ...SPECIES()];
  const c = { exists: true, slug: "hilda", rel: "npcs/hilda.md", name: "Hilda Braun", value: "owed", lines: [], taken: {}, ...card };
  const w = { card: c, tables, posts: [], cleared: 0, updates: [], dice: [] };
  w.ctx = {
    sandbox: !!opts.sandbox,
    bridgeJSON: async (path, body) => {
      if (opts.down) return null;
      if (path.startsWith("/quirks?")) { w.asked = path; return { ok: true, ...c, lines: c.lines.map((l) => [...l]) }; }
      if (path === "/quirks") { if (body.clear && c.value === "owed") { c.value = ""; w.cleared++; } return { ok: true }; }
      if (path === "/rolled") {
        w.posts.push(body);
        const m = /^Card (\S+) rolled: (\w+)(?:; lines: (.*?))?(?:; drop: (.*))?$/.exec(body.answer);
        assert.ok(m, `a card line the bridge can read: ${body.answer}`);
        if (opts.refuse) return { ok: true, said: `code did NOT write ${m[1]}: it already says rolled: nemesis, and whoever wrote first wins` };
        c.value = m[2];
        for (const d of (m[4] ?? "").split(",").map((s) => s.trim()).filter(Boolean)) c.lines = c.lines.filter(([k]) => k !== d);
        for (const part of m[3] ? m[3].split(" | ") : []) {
          const k = part.slice(0, part.indexOf(": ")), v = part.slice(part.indexOf(": ") + 2);
          const at = c.lines.findIndex(([x]) => x === k);
          if (at >= 0) c.lines[at] = [k, v]; else c.lines.push([k, v]);
        }
        return { ok: true, said: `code set ${m[1]}: rolled: ${m[2]}` };
      }
      throw new Error("an unknown bridge path " + path);
    },
    tableCatalog: async () => tables,
    tableTiers: (cat, name) => cat.filter((t) => t.name === name),
    roll: async (formula) => { w.dice.push(formula); return 4; },
    now: () => "12 Jahrdrung 2512",
    actors: opts.actors ?? [],
    tokens: opts.tokens ?? [],
    hireRecord: async (name) => opts.hire?.[name] ?? null,
  };
  return w;
}
const actor = (name, species, w) => ({
  name, system: { details: { species: { value: species }, gmnotes: { value: "<p>old</p>" } } },
  update: async (u) => { w?.updates.push(u); },
});
const labels = (w) => w.card.lines.map(([k]) => k);
const rolls = (w) => w.tables.reduce((n, t) => n + t.rolls, 0);

test("who is a person: species off a sheet, creatures never, a trade named for a creature is a person", () => {
  assert.deepEqual(speciesOf("Human (Reiklander)"), { creature: false, species: "Human" });
  assert.equal(speciesOf("Wood Elf").species, "Wood Elf");
  assert.equal(speciesOf("Elf").species, "Elf");
  assert.equal(speciesOf("Ogre").creature, false);
  for (const t of ["Orc", "Goblin Boss", "Giant Rat", "Ghoul", "Daemon", "Wolf"]) assert.equal(speciesOf(t).creature, true, t);
  for (const t of ["rat catcher", "Troll Slayer", "horse trader"]) assert.equal(NOT_PEOPLE.test(t), false, t);
  assert.equal(linesFor("Human").map((d) => d.key).join(), "trait,motivation,ambition,quirk,looks,manner,status,eyes,hair,dooming");
  assert.equal(linesFor("Dwarf").map((d) => d.key).join(), "trait,motivation,ambition,quirk,looks,manner,status,eyes,hair,feature,from");
  assert.equal(linesFor("Ogre").length, 7);
  assert.equal(linesFor(null).length, 7);
});

test("a result's text: a long entry is its first sentence, and book and roll are left out of a compare", () => {
  const looks = LINES.find((d) => d.key === "looks");
  assert.equal(entryText({ name: "Scarred", description: "A long scar. It aches." }, looks), "Scarred: A long scar");
  assert.equal(plain("Scarred: A long scar (Up in Arms p. 116, roll 14)"), "scarred: a long scar");
  assert.equal(unfit("Often mistaken for a Dwarf", "Dwarf"), true);
  assert.equal(unfit("Often mistaken for an Elf", "Wood Elf"), true);
  assert.equal(unfit("Often mistaken for a Dwarf", "Human"), false);
});

test("dice inside a result are rolled and dated", async () => {
  const w = world();
  assert.equal(await rollInside("Beware the one-eyed man in 1d10 months", w.ctx), "Beware the one-eyed man in 4 months, from 12 Jahrdrung 2512");
  assert.deepEqual(w.dice, ["1d10"]);
  assert.equal(await rollInside("Loses [[/r 2d10]] crowns", w.ctx), "Loses 4 crowns");
});

test("no doubles: a line another living card has is drawn again, and a Dwarf is never mistaken for a Dwarf", async () => {
  const trait = LINES.find((d) => d.key === "trait"), looks = LINES.find((d) => d.key === "looks");
  let w = world({}, { tables: [table("Character Trait", ["Greedy", "Greedy", "Kind"])] });
  assert.equal((await drawLine(trait, "Human", ["greedy"], w.ctx)).text, "Kind");
  w = world({}, { tables: [table("Physical Quirks", ["Mistaken for a Dwarf", "Squint"])] });
  assert.match((await drawLine(looks, "Dwarf", [], w.ctx)).text, /^Squint \(Up in Arms p\. 116, roll \d+\)$/);
  w = world({}, { tables: [table("Physical Quirks", ["Unremarkable"])] });
  assert.match((await drawLine(looks, "Human", ["Unremarkable"], w.ctx)).text, /^Unremarkable/, "the free result may repeat");
  w = world({}, { tables: [] });
  assert.deepEqual(await drawLine(trait, "Human", [], w.ctx), { missing: "Character Trait" });
});

test("an owed Human card gets the ten Human lines, one draw a table, written by the bridge alone", async () => {
  const w = world({}, { actors: [] });
  w.ctx.actors = [actor("Hilda Braun", "Human", w)];
  w.card.actor = "Hilda Braun";
  const said = await action({ card: "hilda", owed: true }, w.ctx);
  assert.equal(w.asked, "/quirks?mode=campaign&card=hilda");
  assert.equal(w.card.value, "character");
  assert.deepEqual(labels(w), ["Trait", "Motivation", "Ambition", "Quirk", "Looks", "Manner", "Status", "Eyes", "Hair", "Dooming"]);
  assert.equal(rolls(w), 10, "one draw a table");
  assert.equal(w.posts.length, 1);
  assert.match(said, /^Rolled for Hilda Braun \(npcs\/hilda\.md\), true and yours alone, never read out:\nTrait: Greedy; /);
  assert.match(said, /What the table has already seen of them stands\.$/);
  const by = Object.fromEntries(w.card.lines);
  assert.equal(by.Looks, "Scarred: A long scar runs from brow to jaw (Up in Arms p. 116, roll 7)");
  assert.equal(by.Status, "Wanted (Core p. 50)", "a long entry of a cited table is its name");
  assert.match(by.Dooming, /^Beware the one-eyed man in 4 months, from 12 Jahrdrung 2512 \(roll \d+\)$/);
  assert.equal(w.updates.length, 1, "their own sheet's GM notes carry the lines");
  assert.match(w.updates[0]["system.details.gmnotes.value"], /^<p>old<\/p><p><strong>Rolled \(DM Helper, the GM's alone\)<\/strong>: Trait: Greedy; /);
});

test("a Dwarf by a token tied to the card: the Dwarf book's eyes and hair, Feature and From, no Dooming, no shared sheet written", async () => {
  const w = world({ slug: "borin", rel: "sandbox/npcs/borin.md", name: "Borin" }, { sandbox: true });
  const shared = actor("Dwarf Miner", "Dwarf", w);
  w.ctx.tokens = [{ flags: { world: { malusLook: { card: "borin" } } }, actor: shared }];
  await action({ card: "sandbox/npcs/Borin.md", owed: true }, w.ctx);
  assert.equal(w.asked, "/quirks?mode=tutorial&card=borin");
  assert.equal(w.posts[0].mode, "tutorial");
  const by = Object.fromEntries(w.card.lines);
  assert.equal(by.Eyes, "Slate", "the Dwarf book's table, not the core one");
  assert.equal(by.Hair, "Copper");
  assert.equal(by.Feature, "Broken nose");
  assert.equal(by.From, "Karak Hirn");
  assert.equal(by.Dooming, undefined);
  assert.equal(w.updates.length, 0, "a stat block many tokens share is never written");
});

test("a species code cannot read: the seven lines everyone gets and a way to add the rest", async () => {
  const w = world();
  const said = await action({ card: "hilda" }, w.ctx);
  assert.equal(labels(w).length, 7);
  assert.match(said, /species is not known to code.*quirks \{card: "hilda", species: "<species>"\} adds them/);
  const more = await action({ card: "hilda", species: "wood elf" }, w.ctx);
  assert.deepEqual(labels(w).slice(7), ["Eyes", "Hair"]);
  assert.equal(Object.fromEntries(w.card.lines).Eyes, "Ivy green");
  assert.equal(rolls(w), 9, "the first seven are not drawn again");
  assert.match(more, /^Rolled for Hilda Braun/);
  assert.match(await action({ card: "hilda", species: "Wood Elf" }, w.ctx), /^Nothing to add/);
});

test("an Ogre gets the lines everyone gets", async () => {
  const w = world({ actor: "Gurk" });
  w.ctx.actors = [actor("Gurk", "Ogre", w)];
  const said = await action({ card: "hilda", owed: true }, w.ctx);
  assert.equal(labels(w).length, 7);
  assert.match(said, /A Ogre has no tables of their own|An? Ogre has no tables of their own/);
  assert.equal(w.updates.length, 0, "the card's actor is not their own sheet by name");
});

test("a greenskin, a beast: never rolled; the owed mark comes off so the nemesis traits can still write", async () => {
  let w = world({ actor: "Orc Boss" });
  w.ctx.actors = [actor("Orc Boss", "Orc", w)];
  assert.match(await action({ card: "hilda", owed: true }, w.ctx), /^Not rolled: /);
  assert.equal(w.card.value, "");
  assert.equal(w.cleared, 1);
  assert.equal(w.posts.length, 0);
  assert.equal(rolls(w), 0);
  w = world({ value: "", creature_words: true });
  assert.match(await action({ card: "hilda" }, w.ctx), /^Refused: .*nothing changed\.$/);
  assert.equal(w.posts.length, 0);
  // the DM's word wins over the card's words: "Bat" the pedlar is a Human
  assert.match(await action({ card: "hilda", species: "Human" }, w.ctx), /^Rolled for Hilda Braun/);
  assert.equal(labels(w).length, 10);
  assert.match(await action({ card: "hilda", species: "Ogre" }, world({ value: "" }).ctx), /^Refused: "Ogre" is no species with lines of its own/);
});

test("one roll set per NPC: a card that has a roll is refused, and a nemesis card is left alone", async () => {
  for (const value of ["character", "hireling", "nemesis", "none"]) {
    const w = world({ value });
    assert.match(await action({ card: "hilda" }, w.ctx), /^Refused: .*already has a roll.*nothing changed\.$/, value);
    assert.match(await action({ card: "hilda", owed: true }, w.ctx), /^Nothing owed/, value);
    assert.equal(w.posts.length + rolls(w), 0, value);
  }
  const w = world({}, { refuse: true });
  assert.match(await action({ card: "hilda", owed: true }, w.ctx), /^Refused: code did NOT write .*nothing changed \(the card stays owed\)\.$/);
});

test("a hireling keeps what their hire rolled: copied, no new dice", async () => {
  const hire = { "Hilda Braun": { template: "Camp Follower", templateRoll: 31, physical: "Missing a finger. Lost to a mill.", work: "Lazy", workRoll: 12, personality: "Sullen", personalityRoll: 80 } };
  const w = world({}, { hire });
  const said = await action({ card: "hilda", owed: true }, w.ctx);
  assert.equal(w.card.value, "hireling");
  assert.deepEqual(w.card.lines, [["Template", "Camp Follower (roll 31)"], ["Looks", "Missing a finger"], ["Work ethic", "Lazy (roll 12)"], ["Manner", "Sullen (roll 80)"]]);
  assert.equal(rolls(w) + w.dice.length, 0, "no new dice");
  assert.match(said, /is a hireling: their card now carries the lines their hire rolled, no new dice/);
  assert.match(await action({ card: "hilda", again: "looks" }, w.ctx), /^Refused: .*a hireling keeps the lines their hire rolled; nothing changed\.$/);
  const w2 = world({ name: "Hilda", aliases: ["Hilda Braun"] }, { hire });
  await action({ card: "hilda", owed: true }, w2.ctx);
  assert.equal(w2.card.value, "hireling", "a hireling carded under a shorter name is found by the card's aliases");
});

test("again draws one line, drop takes one off, every other line stands", async () => {
  const w = world();
  await action({ card: "hilda", owed: true }, w.ctx);
  const before = Object.fromEntries(w.card.lines);
  w.tables.find((t) => t.name === "Character Trait").rolls = 0;
  w.tables.splice(0, 1, table("Character Trait", ["Greedy", "Brave"]));
  const said = await action({ card: "hilda", again: "Trait" }, w.ctx);
  const after = Object.fromEntries(w.card.lines);
  assert.equal(after.Trait, "Brave", "the old result is not drawn a second time");
  assert.match(said, /^Drawn again for Hilda Braun, yours alone\. Trait: Brave \(it was: Greedy; that is off the card\)/);
  for (const k of Object.keys(before)) if (k !== "Trait") assert.equal(after[k], before[k], k);
  assert.equal(w.posts.at(-1).answer, "Card npcs/hilda.md rolled: character; lines: Trait: Brave");

  assert.match(await action({ card: "hilda", drop: "quirk" }, w.ctx), /^Dropped Hilda Braun's Quirk line \(it was: Hums hymns\)/);
  assert.equal(w.posts.at(-1).answer, "Card npcs/hilda.md rolled: character; drop: Quirk");
  assert.equal(labels(w).includes("Quirk"), false);
  assert.equal(labels(w).length, 6);
  assert.match(await action({ card: "hilda", drop: "quirk" }, w.ctx), /^Refused: .*has no Quirk line; nothing changed\.$/);
  assert.match(await action({ card: "hilda", again: "boots" }, w.ctx), /^Refused: "boots" is no line/);
  assert.match(await action({ card: "hilda", again: "hair" }, w.ctx), /^Refused: a Hair line is for .*species: "<species>"/);
  await action({ card: "hilda", again: "hair", species: "Human" }, w.ctx);
  assert.equal(Object.fromEntries(w.card.lines).Hair, "Black");
});

test("none marks a card as not rolled; a rolled one is refused", async () => {
  let w = world({ value: "" });
  assert.match(await action({ card: "hilda", none: true }, w.ctx), /^Hilda Braun gets no rolled character/);
  assert.equal(w.card.value, "none");
  assert.equal(rolls(w), 0);
  w = world({ value: "character" });
  assert.match(await action({ card: "hilda", none: true }, w.ctx), /^Refused: .*nothing changed\.$/);
});

test("refusals: no card name, no such card, no bridge, no tables", async () => {
  assert.match(await action({}, world().ctx), /^quirks \{card: "<slug>"\} rolls a character/);
  assert.match(await action({ card: "hilda" }, world({ exists: false }).ctx), /^Refused: no card npcs\/hilda\.md/);
  assert.match(await action({ card: "hilda" }, world({}, { down: true }).ctx), /^Refused: the card could not be read/);
  const w = world({}, { tables: [] });
  assert.match(await action({ card: "hilda", owed: true }, w.ctx), /^Refused: none of the tables is in this world .*nothing changed/);
  assert.equal(w.card.value, "owed");
});

test("tables missing from a world are left out and named", async () => {
  const w = world({}, { tables: EVERYONE().slice(0, 4) });
  const said = await action({ card: "hilda", owed: true }, w.ctx);
  assert.deepEqual(labels(w), ["Trait", "Motivation", "Ambition", "Quirk"]);
  assert.match(said, /Not in this world, so left out: Physical Quirks, Personality Quirks, Beyond the Social Norm\./);
});

test("the module hands itself to the DM Helper", () => {
  const q = initQuirks();
  assert.equal(globalThis.MalusQuirks, q);
  assert.equal(typeof q.action, "function");
});
