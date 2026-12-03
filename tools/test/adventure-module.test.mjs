// The adventure loader on a module adventure (issue #55 Build 2): the made-up pack again, turned into a made-up
// Foundry module's adventure. Its wolves are the module's own sheet and the ferry is the module's own scene, both
// used as they are; its note is the module's own handout picture. The lint takes the good pack and catches each
// module fault, the checklist holds the module's links, the report says counts only, and the read-back file
// reads and never writes. Every name and id here is made up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { FIND, INDEX, METHODS_PASSED, TITLE, writePack } from "./adventure-fixture.mjs";
import { lintDir } from "../adventure/lint.mjs";
import { countPack, replyText } from "../adventure/report.mjs";
import { readPack } from "../adventure/pack.mjs";
import { buildChange, moduleCheck } from "../adventure/build-change.mjs";
import { lint as lintChange } from "../world-cli/runner.mjs";
import { loadRegistry, makeRules } from "../world-cli/rules.mjs";

const MOD = "wfrp4e-made-up-module";
const WOLF_ID = "WoLfMadeUp000001", FERRY_ID = "FeRrYMadeUp00001";
const PCS = ["Orla Made-up-Hero", "Orla"];
const OWNED = new Set(["wfrp4e-core", MOD]);
const BOOK_HANDOUTS = new Map([["mu-handout-1", { id: "mu-handout-1", module: MOD }], ["other-handout-1", { id: "other-handout-1", module: "wfrp4e-other" }]]);
const S1 = "scenes/01-the-toll.md", S2 = "scenes/02-the-ferry.md";

const json = (w, rel, fn) => { const f = path.join(w.dir, rel); const j = JSON.parse(readFileSync(f, "utf8")); fn(j); writeFileSync(f, JSON.stringify(j, null, 1) + "\n"); };
const text = (w, rel, fn) => { const f = path.join(w.dir, rel); writeFileSync(f, fn(readFileSync(f, "utf8"))); };

// find.py's module output for the made-up text: two journal pages and the links in them
const MFIND = { ...FIND, file: `foundry_${MOD}.txt`, kind: "module", module: MOD,
  pageNames: [{ page: 1, line: 1, journal: "Made-up Journal", name: "The Toll" }, { page: 2, line: 41, journal: "Made-up Journal", name: "The Ferry" }],
  links: [
    { kind: "actor", id: WOLF_ID, label: "Made-up Wolf", line: 30, page: 2 },
    { kind: "scene", id: FERRY_ID, label: "Made-up Ferry Landing", line: 45, page: 2 },
    { kind: "compendium", module: "wfrp4e-core", pack: "items", id: "CoReItem00000001", own: false, line: 12, page: 1 },
    { kind: "compendium", module: "wfrp4e-not-owned", pack: "journals", id: "NoTOwned00000001", own: false, line: 80, page: 3 },
  ] };

function writeModulePack() {
  const w = writePack();
  w.papers = path.join(w.root, "dm-kit", "handouts");
  mkdirSync(w.papers, { recursive: true });
  writeFileSync(path.join(w.papers, "mu-toll-note.json"), JSON.stringify({ title: "A made-up note", book: "mu-handout-1" }) + "\n");
  json(w, "pack.json", (j) => {
    j.kind = "module"; j.module = MOD; j.source.file = `foundry_${MOD}.txt`;
    j.notUsed.push({ kind: "block", line: 50, why: "a made-up block the adventure never uses" });
    j.notUsed.push({ kind: "link", line: 80, why: "a made-up link to a page of another module's lore" });
  });
  for (const [rel, page] of [[S1, "The Toll"], [S2, "The Ferry"]]) {
    text(w, rel, (t) => t.replace("book: made_up_adventure.txt", `book: foundry_${MOD}.txt`).replace(/^mood: (.*)$/m, `mood: $1\njournal: Made-up Journal > ${page}`));
  }
  text(w, S2, (t) => t.replace("place: none", "place: Made-up Ferry Landing").replace("map: words only", 'map: book scene "Made-up Ferry Landing"'));
  json(w, "cast.json", (j) => {
    j[1] = { name: "Made-up Wolf", card: null, count: 3, block: { lines: [30, 33], page: 2 }, actorName: "Made-up Wolf",
      actor: { how: "module", from: { pack: `${MOD}.actors`, name: "Made-up Wolf" }, world: { id: WOLF_ID, name: "Made-up Wolf" } } };
  });
  json(w, "maps.json", (j) => {
    j[1] = { scene: "s02-the-ferry", needs: ["a landing"], choice: "book scene", place: "Made-up Ferry Landing", book: { id: FERRY_ID, name: "Made-up Ferry Landing" }, why: "the module's own scene" };
  });
  json(w, "handouts.json", (j) => { j[0].how = "module"; j[0].book = "mu-handout-1"; j[0].paper = "mu-toll-note"; });
  return w;
}
const lint = (w, opts = {}) => lintDir(w.dir, { npcs: w.npcs, pcs: PCS, owned: OWNED, handoutsBook: BOOK_HANDOUTS, papers: w.papers, ...opts });

test("the made-up module pack lints clean, its checklist too", () => {
  const w = writeModulePack();
  assert.deepEqual(lint(w).errors, []);
  assert.deepEqual(lint(w, { find: MFIND }).errors, []);
});

// [what is wrong, how to make it wrong, the fault it must give]
const CASES = [
  ["a module pack with no module", (w) => json(w, "pack.json", (j) => { delete j.module; }), /names its module's id/],
  ["a module pack reading another text", (w) => json(w, "pack.json", (j) => { j.source.file = "made_up_adventure.txt"; }), /reads its module's journal text/],
  ["a module Dustin does not own", (w) => json(w, "pack.json", (j) => { j.module = "wfrp4e-not-owned"; j.source.file = "foundry_wfrp4e-not-owned.txt"; }), /is not one Dustin owns/],
  ["a module sheet with no world id", (w) => json(w, "cast.json", (j) => { j[1].actor.world.id = "short"; }), /actor\.world is the module's own sheet/],
  ["a module sheet under another name", (w) => json(w, "cast.json", (j) => { j[1].actorName = "Made-up Wolf (Made-up)"; }), /actorName is the module sheet's own name/],
  ["a module sheet moved to a folder", (w) => json(w, "cast.json", (j) => { j[1].folder = `Adventures/${TITLE}`; }), /stays in the module's own folder/],
  ["a module sheet with numbers", (w) => json(w, "cast.json", (j) => { j[1].actor.numbers = FIND.blocks[1].numbers; }), /no numbers or items here/],
  ["a book scene with no id", (w) => json(w, "maps.json", (j) => { delete j[1].book.id; }), /book: the module's scene in the world/],
  ["a book scene under another place", (w) => json(w, "maps.json", (j) => { j[1].place = "Somewhere"; }), /place is the module scene's own name/],
  ["a book scene with a prepare call", (w) => json(w, "prepare-maps.json", (j) => { j.push({ scene: "s02-the-ferry", place: "Made-up Ferry Landing", call: { action: "open", place: "Made-up Ferry Landing", map: "town-street", go: false } }); }), /is never prepared, moved or changed/],
  ["a book scene its scene note does not name", (w) => text(w, S2, (t) => t.replace('map: book scene "Made-up Ferry Landing"', "map: words only")), /map line is book scene "Made-up Ferry Landing"/],
  ["a scene note with no journal", (w) => text(w, S1, (t) => t.replace(/^journal: .*\n/m, "")), /name its journal and page/],
  ["a module handout not in the books' handouts", (w) => json(w, "handouts.json", (j) => { j[0].book = "mu-handout-9"; }), /is no handout in handouts\/book-handouts\.json/],
  ["another module's handout", (w) => json(w, "handouts.json", (j) => { j[0].book = "other-handout-1"; }), /is another module's handout/],
  ["a module handout with no paper", (w) => json(w, "handouts.json", (j) => { j[0].paper = "mu-gone"; }), /paper handouts\/mu-gone\.json is not there/],
  ["a module handout's paper already given", (w) => writeFileSync(path.join(w.papers, "mu-toll-note.json"), JSON.stringify({ title: "t", book: "mu-handout-1", for: "Orla" })), /is prepared: no "for" or "holder"/],
];
for (const [what, make, fault] of CASES) {
  test(`the lint catches ${what}`, () => {
    const w = writeModulePack();
    make(w);
    const { errors } = lint(w);
    assert.ok(errors.some((x) => fault.test(x)), `wanted ${fault}, got:\n${errors.join("\n") || "(no faults)"}`);
  });
}

test("a book pack can't use the module's sheets or scenes", () => {
  const w = writeModulePack();
  json(w, "pack.json", (j) => { j.kind = "book"; delete j.module; j.source.file = "made_up_adventure.txt"; });
  for (const rel of [S1, S2]) text(w, rel, (t) => t.replace(`book: foundry_${MOD}.txt`, "book: made_up_adventure.txt"));
  const { errors } = lint(w);
  assert.ok(errors.some((x) => /actor\.how "module" is for a module pack/.test(x)), errors.join("\n"));
  assert.ok(errors.some((x) => /"book scene" is a module's own scene/.test(x)), errors.join("\n"));
});

test("the checklist: every module actor, scene and unowned link is in the pack or set aside", () => {
  const w = writeModulePack();
  const more = { ...MFIND, links: [...MFIND.links,
    { kind: "actor", id: "OtHeRActor000001", label: "x", line: 90, page: 3 },
    { kind: "scene", id: "OtHeRScene000001", label: "x", line: 91, page: 3 },
    { kind: "compendium", module: "wfrp4e-not-owned", pack: "actors", id: "NoTOwned00000002", own: false, line: 92, page: 3 },
    { kind: "compendium", module: MOD, pack: `${MOD}.actors`, id: "OwNLink000000001", label: "Made-up Wolf", own: true, line: 93, page: 3 },
    { kind: "compendium", module: MOD, pack: `${MOD}.actors`, id: "OwNLink000000002", label: "Made-up Bear", own: true, line: 94, page: 3 }] };
  assert.deepEqual(lint(w, { find: more }).errors, [
    "checklist: the module actor linked at line 90 (OtHeRActor000001) is in no cast record (actor.world.id) and not in notUsed",
    "checklist: the module scene linked at line 91 (OtHeRScene000001) is no map choice (maps.json book.id) and not in notUsed",
    "checklist: the link at line 92 to wfrp4e-not-owned, a module Dustin does not own, is in no book or adventure gap (\"links\") and not in notUsed",
    "checklist: the module's compendium actor linked at line 94 (\"Made-up Bear\") is in no cast record (actor.from) and not in notUsed",
  ]);
  json(w, "pack.json", (j) => { j.notUsed.push({ kind: "actor", line: 90, why: "made up" }, { kind: "map", line: 91, why: "made up" }, { kind: "actor", line: 94, why: "made up" }); });
  json(w, "gaps.json", (j) => { j.push({ id: "g-other", kind: "adventure", where: ["s02-the-ferry"], fills: "Made-up Other Module", links: [92], status: "can't be run as written", instead: "ask Dustin" }); });
  assert.deepEqual(lint(w, { find: more }).errors, []);
  assert.ok(lint(w, { find: { ...MFIND, pageNames: MFIND.pageNames.slice(0, 1) } }).errors.some((x) => /journal "Made-up Journal > The Ferry" is no journal page/.test(x)));
});

test("the report says the module's own sheets and scenes in counts, never a name", () => {
  const w = writeModulePack();
  const c = countPack(readPack(w.dir, { npcs: w.npcs }));
  assert.equal(c.module, true);
  assert.equal(c.moduleSheets, 1);
  assert.equal(c.maps.book, 1);
  const reply = replyText(c, { numbers: "matched" });
  assert.match(reply, /Sheets 2 for 4 creatures, 1 of them the module's own, used as they are and 1 made from stat blocks\./);
  assert.match(reply, /1 the module's own/);
  assert.match(reply, /every module sheet and scene the pack uses is in the world under its own name, and nothing of the module was changed/);
  assert.match(replyText(c, {}), /the module's sheets and scenes are not checked in Foundry yet/);
  for (const name of ["Wolf", "Ferry", "Landing", "Brute", "Journal"]) assert.ok(!reply.includes(name), `the reply names "${name}"`);
});

test("the module read-back file reads each sheet and scene by id and by name, writes nothing, and lints", () => {
  const w = writeModulePack();
  const p = readPack(w.dir, { npcs: w.npcs });
  const mc = moduleCheck({ pack: p.pack, cast: p.cast, maps: p.maps, date: "2026-12-03", thread: "made-up thread" });
  assert.equal(mc.file, "2026-12-03-load-made-up-toll-module-check.json");
  assert.deepEqual(mc.change.steps.map((s) => [s.read, Object.values(s.params)[0]]), [["actor.get", WOLF_ID], ["scene.get", FERRY_ID]]);
  assert.ok(mc.change.steps.every((s) => s.read && !s.command), "every step reads");
  assert.deepEqual(mc.change.check.map((x) => x.expect.equals), [
    { "actor.name": "Made-up Wolf" }, { "actor.id": WOLF_ID }, { "scene.name": "Made-up Ferry Landing" }, { "scene.id": FERRY_ID }]);
  const registry = loadRegistry();
  assert.deepEqual(lintChange(mc.change, { registry, rules: makeRules(registry), fileName: mc.file }).errors, []);
  assert.equal(moduleCheck({ pack: p.pack, cast: p.cast.filter((r) => r.actor?.how !== "module"), maps: [], date: "2026-12-03" }), null);
});

test("the sheets file makes no module sheet", () => {
  const w = writeModulePack();
  const p = readPack(w.dir, { npcs: w.npcs });
  const { change } = buildChange({ pack: p.pack, cast: p.cast, index: INDEX, methods: METHODS_PASSED, date: "2026-12-03" });
  const made = JSON.stringify(change.steps);
  assert.ok(made.includes("Made-up Brute") && !made.includes("Made-up Wolf") && !made.includes(WOLF_ID), "the brute is made, the module's wolf is not");
});
