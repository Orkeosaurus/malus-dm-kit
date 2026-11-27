// Long books loaded by part (adventure loader Build 3, issue #55; brief project-files/briefs/adventure-loader.md,
// section 8): the lint's part rules, the seal that keeps play the DM's, the next-part tool, and the loader's tools
// run on one part. A made-up book in three parts, two loaded (tools/test/adventure-fixture.mjs). Every name is made up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CARD, FIND, INDEX, METHODS_PASSED, TITLE, writeLongPack, writePack } from "./adventure-fixture.mjs";
import { lintDir } from "../adventure/lint.mjs";
import { countPack, replyText, writeReport } from "../adventure/report.mjs";
import { begin, briefText, logMentions, nextPartBrief } from "../adventure/next-part.mjs";
import { matchCast } from "../adventure/match.mjs";
import { buildChange, mapFolderChange } from "../adventure/build-change.mjs";
import { cardShowsPlay, chosenPart, nextPart, partOf, partTag, playFiles, readPack, sceneParts } from "../adventure/pack.mjs";

const fileOf = (w, rel) => (rel.startsWith("npcs/") ? path.join(w.npcs, rel.slice(5)) : path.join(w.dir, rel));
const json = (w, rel, fn) => { const f = fileOf(w, rel); const j = JSON.parse(readFileSync(f, "utf8")); fn(j); writeFileSync(f, JSON.stringify(j, null, 1) + "\n"); };
const text = (w, rel, fn) => { const f = fileOf(w, rel); writeFileSync(f, fn(readFileSync(f, "utf8"))); };
const lint = (w) => lintDir(w.dir, { npcs: w.npcs, pcs: ["Orla Made-up-Hero", "Orla"] });
const read = (w) => readPack(w.dir, { npcs: w.npcs });
const S2 = "scenes/02-the-ferry.md", P2 = "parts/02-made-up-ferry.md", GIRL = "npcs/made-up-ferry-girl.md", BRUTE = "npcs/made-up-brute.md";

test("the long made-up pack lints clean, and clean once sealed", () => {
  const w = writeLongPack();
  assert.deepEqual(lint(w).errors, []);
  writeReport(w.dir, { npcs: w.npcs });
  assert.deepEqual(lint(w), { errors: [], warnings: [] });
});

// [what is wrong, how to make it wrong, the fault it must give]
const CASES = [
  ["a long book's part with no book lines", (w) => json(w, "pack.json", (j) => { delete j.parts[2].lines; }), /parts\[2\]: a long book's part has its own book lines and pages/],
  ["parts whose lines overlap", (w) => json(w, "pack.json", (j) => { j.parts[1].lines = [30, 100]; }), /parts 1 and 2: their book lines overlap/],
  ["a part loaded out of order", (w) => json(w, "pack.json", (j) => { j.parts[1].loaded = false; j.parts[2].loaded = true; writeFileSync(path.join(w.dir, "parts/03-made-up-ford.md"), "# 3\n\n## What play has changed\nNone.\n"); }), /the loaded parts are the first ones in order/],
  ["a part not loaded with its file there", (w) => writeFileSync(path.join(w.dir, "parts/03-made-up-ford.md"), "# 3\n"), /part 3 is not loaded, but its file parts\/03-made-up-ford\.md is there/],
  ["a part's file outside parts/", (w) => json(w, "pack.json", (j) => { j.parts[2].file = "ford.md"; }), /parts\[2\]: file is where its plan goes/],
  ["a part's file with no number", (w) => json(w, "pack.json", (j) => { j.parts[2].file = "parts/ford.md"; }), /parts\[2\]: file is where its plan goes, parts\/NN-<slug>\.md/],
  ["playSeen naming a file play does not list", (w) => { writeReport(w.dir, { npcs: w.npcs }); json(w, "pack.json", (j) => { j.playSeen = { [S2]: "x" }; }); }, /playSeen is each play file's hash/],
  ["a scene of a part not loaded", (w) => text(w, S2, (t) => t.replace("part: 2", "part: 3")), /part 3 is not loaded: a scene comes with its part's load/],
  ["a scene outside its part's lines", (w) => text(w, S2, (t) => t.replace("lines 41-100", "lines 41-110")), /book lines 41-110 are not inside part 2's \(41-100\)/],
  ["a cast record of a part not loaded", (w) => json(w, "cast.json", (j) => { j[2].part = 3; }), /"Made-up Ferry Girl": part 3 is not a loaded part/],
  ["a clock of a part not loaded", (w) => json(w, "clocks.json", (j) => { j[1].part = 3; }), /"The made-up ferryman": part 3 is not a loaded part/],
  ["an outline that leaves a part out", (w) => text(w, "outline.md", (t) => t.replace("3. The Made-up Ford: the flood (not loaded yet).\n", "")), /does not name part 3, "The Made-up Ford"/],
  ["a later part with no word on play", (w) => text(w, P2, (t) => t.replace("## What play has changed\nNone.\n\n", "")), /"## What play has changed" section/],
  ["play naming a file the seal never took", (w) => { writeReport(w.dir, { npcs: w.npcs }); json(w, "pack.json", (j) => { j.play = ["scenes/09-nowhere.md"]; }); }, /play lists the sealed scene notes and cards/],
  ["a card with no adventure line, not marked the DM's", (w) => text(w, GIRL, (t) => t.replace("adventure: made-up-toll\n", "")), /cardInPlay/],
  ["cardInPlay on a record with no card", (w) => json(w, "cast.json", (j) => { j[1].cardInPlay = true; }), /cardInPlay is true, on a record with a card/],
];
for (const [what, spoil, fault] of CASES) {
  test(`the lint catches ${what}`, () => {
    const w = writeLongPack();
    spoil(w);
    const { errors } = lint(w);
    assert.ok(errors.some((e) => fault.test(e)), `wanted ${fault}, got:\n${errors.join("\n")}`);
  });
}

test("a short book needs no part lines, and its first part needs no word on play", () => {
  const w = writePack();
  assert.deepEqual(lint(w).errors, []);
});

test("a card the DM made in play is linked, never held to a load's rules, never sealed", () => {
  const w = writeLongPack();
  text(w, GIRL, () => CARD("Made-up Ferry Girl", "- Met at the ferry; she took their coin.").replace("adventure: made-up-toll\n", "").replace("met: false", "met: true")
    .replace(`actor: Made-up Ferry Girl (${TITLE})`, "actor:"));
  json(w, "cast.json", (j) => { j[2].cardInPlay = true; });
  assert.deepEqual(lint(w).errors, []);
  const { pack } = writeReport(w.dir, { npcs: w.npcs });
  assert.ok(!(GIRL in pack.files), "the DM's own card is not in the seal");
  assert.ok(BRUTE in pack.files);
});

test("the seal keeps what play changed as the DM's, through any later reseal", () => {
  const w = writeLongPack();
  writeReport(w.dir, { npcs: w.npcs });
  const sealed = JSON.parse(readFileSync(path.join(w.dir, "pack.json"), "utf8")).files;
  // play: the DM meets the brute and adds a line to the ferry's notes
  text(w, BRUTE, (t) => t.replace("met: false", "met: true").replace("## What happened\n", "## What happened\n- Took the party's toll.\n"));
  text(w, S2, (t) => t + "\nThe DM's own note from play.\n");
  assert.deepEqual(playFiles(read(w), { npcs: w.npcs }), [S2, BRUTE].sort());
  // the next load begins: play is recorded before it edits anything
  const r = begin(w.dir, { npcs: w.npcs, date: "2026-11-28", thread: "made-up load thread" });
  assert.equal(r.part, 3);
  assert.deepEqual(r.play, [BRUTE, S2].sort());
  const pk = JSON.parse(readFileSync(path.join(w.dir, "pack.json"), "utf8"));
  assert.deepEqual(pk.parts[2], { ...pk.parts[2], loaded: true, loadedAt: "2026-11-28", thread: "made-up load thread" });
  assert.equal(Object.keys(pk).at(-1), "files", "files stays last");
  assert.deepEqual(Object.keys(pk.playSeen).sort(), [BRUTE, S2].sort(), "each play file's hash as --begin found it");
  // the load writes part 3 and mends an untouched file of its own; then it seals again
  writeFileSync(path.join(w.dir, "parts/03-made-up-ford.md"), "# Part 3: The Made-up Ford (GM only)\n\n## What play has changed\n- Play: the toll keeper has met the party (npcs/made-up-brute.md).\n");
  text(w, "outline.md", (t) => t.replace("(not loaded yet)", "(loaded)"));
  const { pack, retaken, edited } = writeReport(w.dir, { npcs: w.npcs });
  assert.deepEqual(edited, [], "the load left the play files as they were");
  assert.ok(!("playSeen" in pack), "the seal drops playSeen");
  assert.equal(pack.files[S2], sealed[S2], "the DM's scene notes keep their seal");
  assert.equal(pack.files[BRUTE], sealed[BRUTE], "the DM's card keeps its seal");
  assert.notEqual(pack.files["outline.md"], sealed["outline.md"], "the load's own edit is sealed");
  assert.deepEqual(retaken, ["outline.md"]);
  assert.deepEqual(pack.play, [BRUTE, S2].sort());
  assert.deepEqual(lint(w).errors, [], "the brute's card is the DM's now: no load rule faults it");
  // and again, after the PC step
  const again = writeReport(w.dir, { npcs: w.npcs, numbers: "matched" });
  assert.equal(again.pack.files[BRUTE], sealed[BRUTE]);
});

test("a load's edit to a play file is said aloud at the seal, which still keeps the DM's seal", () => {
  const w = writeLongPack();
  const sealed = writeReport(w.dir, { npcs: w.npcs }).pack.files;
  text(w, S2, (t) => t + "\nThe DM's own note from play.\n");
  begin(w.dir, { npcs: w.npcs, date: "2026-11-28" });
  writeFileSync(path.join(w.dir, "parts/03-made-up-ford.md"), "# Part 3: The Made-up Ford (GM only)\n\n## What play has changed\nNone.\n");
  text(w, S2, (t) => t.replace("The DM's own note from play.", "A load's rewrite of it."));
  const { pack, edited } = writeReport(w.dir, { npcs: w.npcs });
  assert.deepEqual(edited, [S2]);
  assert.equal(pack.files[S2], sealed[S2]);
});

test("a card's notes from play, not yet filed, are play too", () => {
  assert.ok(!cardShowsPlay(CARD("Made-up Someone", "")));
  assert.ok(cardShowsPlay(CARD("Made-up Someone", "") + "\n## Notes from play (to file)\n- Owes the party a favour.\n"));
});

test("a tool's --part: the loaded part named, or the whole pack when one part is loaded", () => {
  const long = JSON.parse(readFileSync(path.join(writeLongPack().dir, "pack.json"), "utf8"));
  assert.throws(() => chosenPart(long, null, "its maps"), /more than one part loaded: name the new one with --part n \(its maps alone\)/);
  assert.throws(() => chosenPart(long, "3", "its maps"), /--part 3 is not a loaded part/);
  assert.equal(chosenPart(long, "2", "its maps"), 2);
  assert.equal(chosenPart(JSON.parse(readFileSync(path.join(writePack().dir, "pack.json"), "utf8")), undefined, "its maps"), null);
  assert.deepEqual([partTag(null), partTag(2), partTag(12)], ["", "-part-02", "-part-12"]);
});

test("a card that shows play keeps its seal even when nobody ran --begin", () => {
  const w = writePack();
  writeReport(w.dir, { npcs: w.npcs });
  const before = JSON.parse(readFileSync(path.join(w.dir, "pack.json"), "utf8")).files[BRUTE];
  text(w, BRUTE, (t) => t.replace("met: false", "met: true"));
  assert.ok(cardShowsPlay(readFileSync(fileOf(w, BRUTE), "utf8")));
  const { pack } = writeReport(w.dir, { npcs: w.npcs });
  assert.equal(pack.files[BRUTE], before);
  assert.deepEqual(pack.play, [BRUTE]);
  assert.deepEqual(lint(w).errors, []);
});

test("begin refuses when every part is loaded, and --play records play alone", () => {
  const w = writePack();
  assert.throws(() => begin(w.dir, { npcs: w.npcs }), /every part of The Made-up Toll is loaded/);
  writeReport(w.dir, { npcs: w.npcs });
  text(w, "scenes/01-the-toll.md", (t) => t + "\nA DM's line.\n");
  const r = begin(w.dir, { npcs: w.npcs, markLoaded: false });
  assert.equal(r.part, null);
  assert.deepEqual(r.play, ["scenes/01-the-toll.md"]);
  assert.equal(JSON.parse(readFileSync(path.join(w.dir, "pack.json"), "utf8")).parts[0].loaded, true);
});

test("begin refuses a long book's next part with no book lines", () => {
  const w = writeLongPack();
  json(w, "pack.json", (j) => { delete j.parts[2].lines; });
  assert.throws(() => begin(w.dir, { npcs: w.npcs }), /part 3 has no book lines/);
});

test("the next-part brief: what to read, the ids in use, play, the log's lines and the DM's own cards", () => {
  const w = writeLongPack();
  writeReport(w.dir, { npcs: w.npcs });
  text(w, BRUTE, (t) => t.replace("status: alive", "status: dead").replace("## What happened\n", "## What happened\n- Fell off the made-up bridge.\n"));
  writeFileSync(path.join(w.npcs, "made-up-wolf-pack.md"), CARD("Made-up Wolf").replace("adventure: made-up-toll\n", ""));
  writeFileSync(path.join(w.dir, "ties.md"), "Our own: `tie-wolves`.\n");
  const log = "# Log\n\n## Session log\n- The party crossed at The Made-up Toll and paid.\n- Nothing here.\n- The Made-up Brute fell.\n";
  const b = nextPartBrief(read(w), { npcs: w.npcs, logText: log });
  assert.deepEqual(b.next, { n: 3, title: "The Made-up Ford", file: "parts/03-made-up-ford.md", lines: [101, 120], pages: [4, 4] });
  assert.deepEqual(b.loaded, [1, 2]);
  assert.deepEqual(b.used.scenes, ["s01-the-toll", "s02-the-ferry"]);
  assert.ok(b.used.clues.includes("ferry-tally") && b.used.gaps.includes("g-fly") && b.used.clocks.includes("The made-up ferryman"));
  assert.deepEqual(b.used.ties, ["tie-wolves"]);
  assert.deepEqual(b.play, [BRUTE]);
  assert.deepEqual(b.cards.map((c) => [c.path, c.status, c.filled]), [[BRUTE, "dead", ["what happened"]]]);
  assert.deepEqual(b.log.map((m) => m.line), [4, 6]);
  assert.deepEqual(b.dmCards.map((c) => [c.slug, c.cast]), [["made-up-wolf-pack", "Made-up Wolf"]]);
  const t = briefText(b);
  assert.match(t, /Next part of The Made-up Toll: part 3 of 3, "The Made-up Ford"/);
  assert.match(t, /lines 101-120, pages 4-4; python3 tools\/adventure\/find\.py <book> --lines 101-120 --out <scratch>\/find-part-03\.json/);
  assert.match(t, /"part": 3 on every record it adds/);
  assert.match(t, /campaign-log\.md line 6 \(cast "Made-up Brute"\)/);
  assert.match(t, /"cardInPlay": true/);
  assert.match(briefText(nextPartBrief(read(writePack()), { logText: "" })), /Every part of The Made-up Toll is loaded/);
});

test("the campaign log's lines are matched by whole names, longest first", () => {
  const names = new Map([["made up toll", "place"], ["made up toll gate", "place gate"], ["orc", "cast Orc"]]);
  const m = logMentions("At the made-up toll gate.\nA sorcerer passed.\nAn orc!", names);
  assert.deepEqual(m.map((x) => [x.line, x.names]), [[1, "place gate"], [3, "cast Orc"]]);
});

test("a record's part: its own, else the first part", () => {
  const pack = { parts: [{ n: 1 }, { n: 2 }] };
  assert.equal(partOf({}, pack), 1);
  assert.equal(partOf({ part: 2 }, pack), 2);
  assert.deepEqual(nextPart({ parts: [{ n: 2, loaded: false }, { n: 1, loaded: true }] }), { n: 2, loaded: false });
  assert.equal(nextPart({ parts: [{ n: 1, loaded: true }] }), null);
  assert.deepEqual([...sceneParts(read(writeLongPack()))], [["s01-the-toll", 1], ["s02-the-ferry", 2]]);
});

test("the report counts each loaded part, and a later part's reply says what it added", () => {
  const w = writeLongPack();
  const c = countPack(read(w));
  assert.deepEqual(c.byPart, { 1: { scenes: 1, cards: 1, sheets: 2, clocks: 1 }, 2: { scenes: 1, cards: 1, sheets: 0, clocks: 1 } });
  assert.deepEqual(c.parts, { loaded: 2, of: 3 });
  const reply = replyText(c);
  assert.match(reply, /^Loaded: The Made-up Toll, part 2 of 3 \(2 of 3 now loaded\)\. This part: scenes 1, people with a card 1, sheets 0, clocks 1\./);
  assert.match(reply, /In all: scenes 2\./);
  assert.ok(!/Ferry Girl|ferryman|Made-up Ford/.test(reply), "counts only, never a name from the story");
  // a short book's count and reply are as Build 1 wrote them
  const short = countPack(read(writePack()));
  assert.equal(short.byPart, undefined);
  assert.match(replyText(short), /^Loaded: The Made-up Toll, part 1 of 1\.\nScenes 2\./);
});

test("match.mjs --part matches that part's records alone", () => {
  const cast = [
    { name: "Made-up Brute", card: null, count: 1, block: { lines: [10, 16], page: 1 }, actor: { how: "book block", base: { name: "Human" } } },
    { name: "Made-up Wolf", card: null, count: 3, block: { lines: [30, 33], page: 2 }, actor: { how: "unchanged", from: { name: "Made-up Wolf" } }, part: 2 },
  ];
  const pack = { parts: [{ n: 1, loaded: true }, { n: 2, loaded: true }] };
  const find2 = { ...FIND, blocks: FIND.blocks.filter((b) => b.line === 30) };     // find.py read part 2's lines only
  const { cast: out, report } = matchCast(cast, find2, INDEX, { title: TITLE, only: { part: 2, pack } });
  assert.deepEqual(report.problems, [], "the first part's record is not looked for in part 2's lines");
  assert.equal(report.matched, 1);
  assert.deepEqual(out[0], cast[0], "part 1's record passes through untouched");
  assert.equal(out[1].actor.how, "unchanged");
});

test("build-change.mjs --part writes that part's sheets and maps alone, in files of its own", () => {
  const w = writeLongPack();
  const p = read(w);
  json(w, "cast.json", (j) => {
    j.push({ name: "Made-up Ferryman", card: null, count: 1, block: { lines: [60, 62], page: 3 }, part: 2,
      actor: { how: "unchanged", from: { pack: "wfrp4e-core.bestiary", name: "Human" }, numbers: { m: 4, ws: 31, bs: 24, s: 26, t: 23, i: 28, ag: 25, dex: 19, int: 18, wp: 17, fel: 16, w: 13 } },
      folder: `Adventures/${TITLE}` });
  });
  const cast = JSON.parse(readFileSync(path.join(w.dir, "cast.json"), "utf8"));
  const r = buildChange({ pack: p.pack, cast, index: INDEX, methods: METHODS_PASSED, date: "2026-11-28", part: 2 });
  assert.equal(r.file, "2026-11-28-load-made-up-toll-part-02-actors.json");
  assert.deepEqual(r.change.check.map((c) => c.note.split(":")[0]), ["Made-up Ferryman"]);
  assert.ok(r.change.steps.some((s) => s.command === "folder.create" && s.params.data.name === "Adventures"), "the folders are found again by name");
  const whole = buildChange({ pack: p.pack, cast, index: INDEX, methods: METHODS_PASSED, date: "2026-11-28" });
  assert.equal(whole.file, "2026-11-28-load-made-up-toll-actors.json");
  assert.equal(whole.change.check.length, 3);
  const prepare = [
    { scene: "s01-the-toll", place: "The Made-up Toll", call: { action: "open", place: "The Made-up Toll", map: "town-street", go: false } },
    { scene: "s02-the-ferry", place: "The Made-up Ferry", call: { action: "make", place: "The Made-up Ferry", kind: "riverbank", go: false } },
  ];
  const m = mapFolderChange({ pack: p.pack, prepare, date: "2026-11-28", part: 2, scenes: sceneParts(p) });
  assert.equal(m.file, "2026-11-28-load-made-up-toll-part-02-map-folder.json");
  assert.deepEqual(m.change.steps.filter((s) => s.command === "scene.update").map((s) => s.note), ["The Made-up Ferry"]);
  assert.equal(mapFolderChange({ pack: p.pack, prepare: prepare.slice(0, 1), date: "2026-11-28", part: 2, scenes: sceneParts(p) }), null);
});
