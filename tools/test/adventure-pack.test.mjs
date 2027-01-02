// The adventure pack's lint and report (tools/adventure/lint.mjs, report.mjs) on a made-up pack: the good pack passes,
// each rule catches its fault, the seal lets a file changed in play keep only the shape rules, and the reply says
// counts only. Last, every real pack in dm-kit/adventures/ lints clean. Every name here is made up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CARD, FIND, TITLE, writePack } from "./adventure-fixture.mjs";
import { allPacks, bookGrams, lessSlug, lintDir, sharedRuns } from "../adventure/lint.mjs";
import { countPack, replyText, writeReport } from "../adventure/report.mjs";
import { pcNames, readPack } from "../adventure/pack.mjs";

const PCS = ["Orla Made-up-Hero", "Orla"];
const fileOf = (w, rel) => (rel.startsWith("npcs/") ? path.join(w.npcs, rel.slice(5)) : path.join(w.dir, rel));
const json = (w, rel, fn) => { const f = fileOf(w, rel); const j = JSON.parse(readFileSync(f, "utf8")); fn(j); writeFileSync(f, JSON.stringify(j, null, 1) + "\n"); };
const text = (w, rel, fn) => { const f = fileOf(w, rel); writeFileSync(f, fn(readFileSync(f, "utf8"))); };
const lint = (w, opts = {}) => lintDir(w.dir, { npcs: w.npcs, pcs: PCS, ...opts });
const S1 = "scenes/01-the-toll.md", S2 = "scenes/02-the-ferry.md", BRUTE = "npcs/made-up-brute.md";

test("the made-up good pack lints clean, and clean with its report written", () => {
  const w = writePack();
  const first = lint(w);
  assert.deepEqual(first.errors, []);
  assert.deepEqual(first.warnings, ["report.json: not written yet (report.mjs --write)"]);
  writeReport(w.dir, { npcs: w.npcs });
  assert.deepEqual(lint(w), { errors: [], warnings: [] });
});

// [what is wrong, how to make it wrong, the fault it must give]
const CASES = [
  ["edition not 4e", (w) => json(w, "pack.json", (j) => { j.edition = "2e"; }), /edition is not "4e"/],
  ["slug not the folder", (w) => json(w, "pack.json", (j) => { j.slug = "other-toll"; }), /is not the folder's name/],
  ["a loaded part with no file", (w) => json(w, "pack.json", (j) => { j.parts[0].file = "parts/09-gone.md"; }), /parts\/09-gone\.md is not in parts/],
  ["a bad notUsed entry", (w) => json(w, "pack.json", (j) => { j.notUsed = [{ kind: "x" }]; }), /notUsed\[0\]/],
  ["outline over its size", (w) => text(w, "outline.md", (t) => t + "x".repeat(4200)), /outline\.md: \d+ bytes, over 4096/],
  ["cast member with neither card nor sheet", (w) => json(w, "cast.json", (j) => { j[2].card = null; }), /neither a card nor a sheet/],
  ["an item owned nowhere with no gap", (w) => json(w, "gaps.json", (j) => { j.length = 0; }), /"Fly 10" is in no owned compendium/],
  ["a book block without its numbers", (w) => json(w, "cast.json", (j) => { delete j[0].actor.numbers; }), /twelve numbers/],
  ["a sheet outside the adventure's folder", (w) => json(w, "cast.json", (j) => { j[1].folder = "Elsewhere"; }), /folder is "Adventures\/The Made-up Toll"/],
  ["a stand-in without Dustin's words", (w) => json(w, "cast.json", (j) => { j[1].actor = { how: "stand-in", from: { pack: "p", name: "n" } }; }), /stand-in carries Dustin's words/],
  ["a card of another adventure", (w) => text(w, BRUTE, (t) => t.replace("adventure: made-up-toll", "adventure: other")), /adventure line is not "made-up-toll"/],
  ["a loaded card already met", (w) => text(w, BRUTE, (t) => t.replace("met: false", "met: true")), /starts met: false/],
  ["a loaded card with Players know filled", (w) => text(w, BRUTE, () => CARD("Made-up Brute", "- They paid the toll.")), /"players know" is filled in/],
  ["a card's actor not its sheet", (w) => text(w, BRUTE, (t) => t.replace(`actor: Made-up Brute (${TITLE})`, "actor: Someone")), /actor is "Made-up Brute \(The Made-up Toll\)"/],
  ["a question mark in seen_as", (w) => text(w, BRUTE, (t) => t.replace("seen_as: Toll keeper", "seen_as: Toll keeper?")), /no question marks/],
  ["a must conclusion with one route", (w) => json(w, "clues.json", (j) => { j.conclusions[0].clues.splice(1); }), /must be reached and has 1 route/],
  ["an ours route that reaches no book clue", (w) => json(w, "clues.json", (j) => { j.conclusions[0].clues[1].routes[1].reaches = "nowhere"; }), /names the book clue it reaches/],
  ["a clue with no page", (w) => json(w, "clues.json", (j) => { delete j.conclusions[0].clues[0].page; }), /a clue is the book's/],
  ["a clue in no scene", (w) => json(w, "clues.json", (j) => { j.conclusions[0].clues.push({ id: "stray", where: "w", shows: "s", page: 1, lines: [2, 3], routes: [{ by: "Perception" }] }); }), /clue stray is in no scene/],
  ["a clock step with inDays and on", (w) => json(w, "clocks.json", (j) => { j[0].steps[0].on = "the third night"; }), /inDays or on, not both/],
  ["a missing book not yet asked", (w) => json(w, "gaps.json", (j) => { j.push({ id: "g-book", kind: "book", where: ["s01-the-toll"], fills: "Made-up Bestiary", instead: "a stand-in once Dustin says" }); }), /can't be run as written/],
  ["a missing book with no title", (w) => json(w, "gaps.json", (j) => { j.push({ id: "g-book", kind: "book", where: ["s01-the-toll"], status: "can't be run as written", instead: "ask" }); }), /named by its title/],
  ["a gap that bites nowhere", (w) => json(w, "gaps.json", (j) => { j[0].where = ["s99-nowhere"]; }), /where "s99-nowhere" is no scene/],
  ["a handout not made, with no gap", (w) => json(w, "handouts.json", (j) => { j[0].how = "none"; }), /needs a handout gap/],
  ["a scene head with no mood", (w) => text(w, S1, (t) => t.replace("mood: road\n", "")), /head has no mood/],
  ["a mood nobody has", (w) => text(w, S1, (t) => t.replace("mood: road", "mood: disco")), /mood "disco"/],
  ["a scene id used twice", (w) => text(w, S2, (t) => t.replace("scene: s02-the-ferry", "scene: s01-the-toll")), /is also scenes\/01-the-toll\.md/],
  ["a scene's book lines past the end", (w) => text(w, S2, (t) => t.replace("lines 41-119", "lines 41-500")), /book lines 41-500 are not inside the book/],
  ["a scene from another book", (w) => text(w, S1, (t) => t.replace("book: made_up_adventure.txt", "book: other.txt")), /is not the pack's source/],
  ["a ready map not in the catalogue", (w) => text(w, S1, (t) => t.replace("map: ready town-street", "map: ready made-up-map")), /made-up-map is not in map-catalogue\.json/],
  ["a scene its part does not name", (w) => text(w, "parts/01-made-up-toll.md", (t) => t.replace("scenes/02-the-ferry.md", "")), /does not name it \(scenes\/02-the-ferry\.md\)/],
  ["headings out of order", (w) => text(w, S1, (t) => t.replace("## Fights", "## Fighting")), /headings are, in order/],
  ["a scene over its size", (w) => text(w, S1, (t) => t.replace("- The made-up road east.", "- " + "x".repeat(4200))), /scenes\/01-the-toll\.md: \d+ bytes, over 4096/],
  ["Who is here names nobody in the cast", (w) => text(w, S1, (t) => t.replace("- `Made-up Brute`, 1", "- `Made-up Stranger`, 1")), /does not start with a cast name/],
  ["Put them in names no sheet", (w) => text(w, S1, (t) => t.replace(`"Made-up Brute (${TITLE})"`, '"Made-up Brute"')), /no sheet in cast\.json/],
  ["Put them in shows a stranger by sheet name", (w) => text(w, S1, (t) => t.replace('"hidden":true,"card":"made-up-brute","as":"Toll keeper"', '"hidden":false,"card":"made-up-brute"')), /shows in view under its sheet name/],
  ["Put them in not JSON", (w) => text(w, S1, (t) => t.replace(/```json\n.*\n```/, "```json\n{oops\n```")), /is not JSON/],
  ["What can be found names no clue", (w) => text(w, S1, (t) => t.replace("`lantern`", "`lamp`")), /names clue `lamp`/],
  ["a ready map with no maps.json entry", (w) => json(w, "maps.json", (j) => { j.splice(0, 1); }), /maps\.json has no entry for this scene/],
  ["a map prepared in view", (w) => json(w, "prepare-maps.json", (j) => { j[0].call.go = true; }), /go is false/],
  ["a ready map opened from another map", (w) => json(w, "prepare-maps.json", (j) => { j[0].call.map = "keep"; }), /a ready map is opened from town-street/],
  ["a quiz of 19", (w) => json(w, "quiz.json", (j) => { j.questions.pop(); }), /19 questions, not 20/],
  ["a player character named in a scene", (w) => text(w, S2, (t) => t.replace("- The made-up road east.", "- Orla would like this road.")), /names a player character \("Orla"\)/],
  ["a player character named in the map calls", (w) => json(w, "prepare-maps.json", (j) => { j[0].why = "for Orla"; }), /prepare-maps\.json: names a player character/],
  ["a gap that does not say what the DM does instead", (w) => json(w, "gaps.json", (j) => { delete j[0].instead; }), /says what the DM does instead/],
  ["a scene with no book line", (w) => text(w, S1, (t) => t.replace(/^book: .*\n/m, "")), /head has no book/],
  ["a loaded card with a feeling filled in", (w) => text(w, BRUTE, (t) => t.replace("## Feels about each PC\n", "## Feels about each PC\n- Someone: wary (-1). Why: made up\n")), /"feels about each pc" is filled in/],
];

for (const [what, make, fault] of CASES) {
  test(`the lint catches ${what}`, () => {
    const w = writePack();
    make(w);
    const { errors } = lint(w);
    assert.ok(errors.some((x) => fault.test(x)), `wanted ${fault}, got:\n${errors.join("\n") || "(no faults)"}`);
  });
}

test("a file the DM changed in play keeps only the shape rules", () => {
  const w = writePack();
  writeReport(w.dir, { npcs: w.npcs });
  text(w, BRUTE, () => CARD("Made-up Brute", "- They paid the toll.").replace("met: false", "met: true"));
  text(w, S1, (t) => t.replace("## Fights", "## Fighting").replace("- The made-up road east.", "- Orla took this road. " + "x".repeat(4200)));
  json(w, "clocks.json", (j) => { j.push({ name: "A clock the DM added", goal: "made up", source: "the DM, in play", steps: [{ text: "a step", trace: "a sign" }] }); });
  const after = lint(w);
  assert.deepEqual(after.errors, []);
  assert.ok(after.warnings.some((x) => /changed in play since/.test(x)), after.warnings.join("\n"));
  json(w, "prepare-maps.json", (j) => { j[0].why = "Orla asked for it"; });      // changed in play: the DM's words now
  assert.deepEqual(lint(w).errors, []);
  text(w, S1, (t) => t.replace("mood: road\n", ""));                 // a shape rule still bites
  assert.ok(lint(w).errors.some((x) => /head has no mood/.test(x)));
});

test("a report.json that is not a fresh count is a fault", () => {
  const w = writePack();
  writeReport(w.dir, { npcs: w.npcs });
  json(w, "report.json", (j) => { j.counts.scenes = 9; });
  assert.ok(lint(w).errors.some((x) => /not a fresh count/.test(x)));
});

test("the copy check finds a run shared with the book, and lets a common phrase be", () => {
  assert.deepEqual(sharedRuns("they walk in the hut in view of all", bookGrams("Lights burn in the hut in view of the road.")), []);
  assert.deepEqual(sharedRuns("Tell: jingles a made-up purse.", bookGrams("He jingles a made-up purse and grins.")), ["jingles a made up purse"]);
  assert.deepEqual(sharedRuns("differ from theirs (bs, s, t, i, ag, dex, int, wp, fel, w)", bookGrams("M WS BS S T I Ag Dex Int WP Fel W")), []);
  const w = writePack();
  json(w, "gaps.json", (j) => { j[0].instead = "the DM reads the old rule aloud from the made-up page"; });
  const book = "Lights burn in the hut in view of the road. He jingles a made-up purse and grins. Then he reads the old rule aloud from the made-up page.";
  const { errors } = lint(w, { book });
  assert.ok(errors.some((x) => /^npcs\/made-up-brute\.md: shares a run/.test(x)), errors.join("\n"));
  assert.ok(errors.some((x) => /^gaps\.json: gaps\[0\]\.instead shares a run/.test(x)), errors.join("\n"));
  assert.ok(!errors.some((x) => /in the hut/.test(x)), errors.join("\n"));
});

test("the copy check lets the pack's own slug be, however long, and still reads the words beside it", () => {
  const grams = bookGrams("Long Nights and Cold Days is a made-up book. He jingles a made-up purse and grins.");
  const card = "adventure: long-nights-and-cold-days\nTell: jingles a made-up purse.";
  assert.deepEqual(sharedRuns(card, grams), ["long nights and cold days", "jingles a made up purse"]);
  assert.deepEqual(sharedRuns(lessSlug(card, "long-nights-and-cold-days"), grams), ["jingles a made up purse"]);
  assert.equal(lessSlug("no slug here", undefined), "no slug here");
});

test("the checklist: every block, test and handout find.py found is in the pack or set aside", () => {
  const w = writePack();
  const first = lint(w, { find: FIND }).errors;
  assert.deepEqual(first, ["checklist: the stat block at line 50 is in no cast record and not in notUsed"]);
  json(w, "pack.json", (j) => { j.notUsed.push({ kind: "block", line: 50, why: "a made-up block for a beast the adventure never uses" }); });
  assert.deepEqual(lint(w, { find: FIND }).errors, []);
  text(w, S2, (t) => t.replace("lines 41-119", "lines 41-60"));
  assert.deepEqual(lint(w, { find: FIND }).errors, []);                   // line 61 is set aside in notUsed
  json(w, "pack.json", (j) => { j.notUsed = j.notUsed.filter((n) => n.kind !== "test"); });
  assert.deepEqual(lint(w, { find: FIND }).errors, ["checklist: the test at line 61 is in no scene's book lines and not in notUsed"]);
  assert.ok(lint(w, { find: { ...FIND, sha256: "1".repeat(64) } }).errors.some((x) => /not the hash of the text find\.py read/.test(x)));
});

test("the report counts the pack, and its reply says counts and gap kinds, never a story name", () => {
  const w = writePack();
  const { report, pack } = writeReport(w.dir, { npcs: w.npcs, numbers: "matched" });
  assert.deepEqual(report.counts, {
    title: TITLE, parts: { loaded: 1, of: 1 }, scenes: 2, cards: 2, statBlocks: 2, sheets: 2, creatures: 4,
    maps: { ready: 1, made: 0, built: 0, book: 0, words: 1 }, handouts: 1, clocks: 1, conclusions: 1, routes: 4, routesOurs: 1,
    gaps: { item: 1 }, needsDustin: 0, quiz: { right: 19, of: 20, invented: 0 },
  });
  assert.equal(Object.keys(pack.files).length, 15);                       // 13 own files and 2 cards
  assert.ok(pack.files["npcs/made-up-brute.md"] && pack.files["report.json"]);
  const reply = replyText(report.counts, { numbers: "matched", titles: report.gapTitles });
  assert.equal(reply, [
    `Loaded: ${TITLE}, part 1 of 1.`,
    "Scenes 2. People with a card 2. Stat blocks 2, on 2 sheets for 4 creatures. Maps: 1 ready, 1 played in words. Handouts 1. Clocks 1. Conclusions 1, with 4 routes (1 ours).",
    "Checks: every number on every sheet matches the book. Quiz 19 of 20, nothing invented.",
    "Gaps: 1 stat block item not in your modules. Nothing needs you.",
  ].join("\n"));
  for (const name of ["Brute", "Wolf", "Ferry", "lantern", "flood", "hut"]) assert.ok(!reply.includes(name), `the reply names "${name}"`);
});

test("a missing book shows its title and asks for Dustin's answer", () => {
  const w = writePack();
  json(w, "gaps.json", (j) => { j.push({ id: "g-book", kind: "book", where: ["s01-the-toll"], fills: "Made-up Bestiary", status: "can't be run as written", instead: "ask Dustin" }); });
  const p = readPack(w.dir, { npcs: w.npcs });
  const reply = replyText(countPack(p), { titles: ["Made-up Bestiary"] });
  assert.match(reply, /Gaps: 1 stat block item not in your modules, 1 creature or rule from a book you don't own \(Made-up Bestiary\)\. 1 needs your answer\./);
  assert.match(reply, /the sheets are not in Foundry yet/);
});

test("every real pack in dm-kit/adventures/ lints clean", () => {
  const pcs = pcNames();
  for (const dir of allPacks()) {
    const { errors } = lintDir(dir, { pcs });
    assert.deepEqual(errors, [], `${path.basename(dir)}:\n${errors.join("\n")}`);
  }
});
