// Tests for malus-narrator/papers-view.js: what each window decides about a paper (issue #28 Build 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { toTell, whereLine, coverText, receiveText, first, languageKey, canRead, unreadText, writing, noteName, noteFolded,
  canPass, passTargets, giveAsk, papersOf, statusLine, canSend, seenText, writesIn } = await import(
  pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/papers-view.js")).href);

const PARTY = ["Miri Starling", "Gundrik Gimlisnev", "Lambert Georgroch"];

test("a reader is told once for each time the paper goes up to them; an old file's names are not", () => {
  const readers = [{ pc: "Miri", t: 10 }, { pc: "Lambert", t: 12 }, { pc: "Gundrik", t: 0 }];
  assert.deepEqual(toTell(readers, {}).map((r) => r.pc), ["Miri", "Lambert"]);
  assert.deepEqual(toTell(readers, { Miri: 10 }).map((r) => r.pc), ["Lambert"]);
  assert.deepEqual(toTell(readers, { Miri: 10, Lambert: 12 }), []);
  assert.deepEqual(toTell([{ pc: "Miri", t: 20 }], { Miri: 10 }).map((r) => r.pc), ["Miri"], "handed again");
});

test("where the paper is, for each viewer", () => {
  assert.equal(whereLine({ holder: "Miri", held: true }, "Miri Starling"), "In your hands");
  assert.equal(whereLine({ holder: "Miri", held: true }, "Lambert"), "In Miri's hands");
  assert.equal(whereLine({ holder: "Miri", held: true }, null), "In Miri's hands");
  assert.equal(whereLine({ holder: null, held: true, gone: "burned in the grate" }, "Miri"),
    "No longer in the party's hands: burned in the grate");
  assert.equal(whereLine({ holder: null, held: false, gone: null }, "Miri"), null, "a bill on a wall says nothing");
});

test("the Gamemaster window covers another PC's paper", () => {
  const base = { gm: true, claude: false, gmPC: "Gundrik Gimlisnev", party: PARTY };
  assert.equal(coverText({ ...base, readers: ["Miri"] }), "For Miri only.");
  assert.equal(coverText({ ...base, readers: ["Miri", "Lambert"] }), "For Miri and Lambert only.");
  assert.equal(coverText({ ...base, readers: ["Miri", "Gundrik"] }), null, "the PC played here read it");
  assert.equal(coverText({ ...base, gmPC: null, readers: ["Miri", "Gundrik", "Lambert"] }), null, "the whole party read it");
  assert.equal(coverText({ ...base, readers: ["Miri"], all: true }), null, "a recap");
  assert.equal(coverText({ ...base, readers: ["Miri"], claude: true }), null, "the hidden Claude login");
  assert.equal(coverText({ ...base, gm: false, readers: ["Miri"] }), null, "a player login has its own ownership");
  assert.equal(coverText({ ...base, readers: ["Miri"], notPaper: true }), null);
});

test("the private line and first names", () => {
  assert.equal(receiveText("handed by the DM", "A letter"), "You receive: A letter");
  assert.equal(receiveText("shown by the DM", "A letter"), "You are shown: A letter");
  assert.equal(first("Miri Starling (Tutorial)"), "Miri");
});

// ---------- Build 2 ----------
const LANGS = { reikspiel: { label: "Reikspiel" }, khazalid: { label: "Khazalid" }, "elthárin": { label: "Elthárin" } };

test("a paper's language: the common tongue by default, plain for recaps and 'plain', by key or label", () => {
  assert.deepEqual(languageKey(undefined, { languages: LANGS, common: "reikspiel" }), { key: "reikspiel", label: "Reikspiel" });
  assert.deepEqual(languageKey("Khazalid", { languages: LANGS, common: "reikspiel" }), { key: "khazalid", label: "Khazalid" });
  assert.equal(languageKey("eltharin", { languages: LANGS }).key, "elthárin", "accents do not matter");
  assert.equal(languageKey("plain", { languages: LANGS, common: "reikspiel" }), null);
  assert.equal(languageKey(undefined, { languages: LANGS, common: "reikspiel", recap: true }), null, "a recap is plain");
  assert.equal(languageKey("Khazalid", { languages: LANGS, recap: true }).key, "khazalid", "unless it names one");
  assert.deepEqual(languageKey("Fan-Eltharin", { languages: LANGS }), { key: "fan-eltharin", label: "Fan-Eltharin", unknown: true });
  assert.equal(languageKey(undefined, { languages: {}, common: "" }), null, "no Polyglot: no rule");
  assert.equal(languageKey(undefined, { languages: {}, common: "reikspiel" }).key, "reikspiel", "the same key before Polyglot's list is read");
});

test("who can read it (Core p. 142): GMs always; a player when their PC is literate in it", () => {
  assert.equal(canRead({ gm: true, key: "khazalid", literate: new Set() }), true);
  assert.equal(canRead({ gm: false, key: "khazalid", literate: new Set(["reikspiel"]) }), false, "no Khazalid");
  assert.equal(canRead({ gm: false, key: "reikspiel", literate: new Set() }), false, "no Read/Write: an empty literate set");
  assert.equal(canRead({ gm: false, key: "reikspiel", literate: new Set(["reikspiel"]) }), true);
  assert.equal(canRead({ gm: false, key: null, literate: null }), true, "plain");
  assert.equal(unreadText("Khazalid"), "You can't read this. Someone who reads Khazalid could.");
});

test("the writing goes into Polyglot's spans, one per line, never round a paragraph", () => {
  const h = writing("Come at **once**.\nAlone.\n\n*Unsigned.*", "khazalid");
  assert.equal(h, '<p><span class="polyglot-journal" data-language="khazalid">Come at <b>once</b>.</span><br>' +
    '<span class="polyglot-journal" data-language="khazalid">Alone.</span></p>' +
    '<p><span class="polyglot-journal" data-language="khazalid"><i>Unsigned.</i></span></p>');
  assert.equal(writing("a <b>", ""), "<p>a &lt;b&gt;</p>", "plain: no span, and escaped");
});

test("notes: a page per PC, folded on a GM window unless it is the PC played there", () => {
  assert.equal(noteName("Miri Starling"), "What Miri noticed");
  assert.equal(noteFolded({ gm: true, claude: false, gmPC: "Gundrik", notePC: "Miri" }), true);
  assert.equal(noteFolded({ gm: true, claude: false, gmPC: "Gundrik Gimlisnev", notePC: "Gundrik" }), false);
  assert.equal(noteFolded({ gm: true, claude: true, gmPC: null, notePC: "Miri" }), false, "the hidden Claude login");
  assert.equal(noteFolded({ gm: false, claude: false, gmPC: null, notePC: "Miri" }), false, "a player sees only their own page anyway");
});

test("Show and Give: only for the holder's player, to the other PCs", () => {
  assert.equal(canPass({ claude: false, viewerPC: "Miri Starling", holder: "Miri", gone: null }), true);
  assert.equal(canPass({ claude: false, viewerPC: "Gundrik", holder: "Miri", gone: null }), false);
  assert.equal(canPass({ claude: false, viewerPC: "Miri", holder: null, gone: "burned" }), false);
  assert.equal(canPass({ claude: true, viewerPC: "Miri", holder: "Miri", gone: null }), false);
  assert.deepEqual(passTargets(PARTY, "Miri"), ["Gundrik", "Lambert"]);
  assert.equal(giveAsk("Lambert Georgroch"), "Give it to Lambert? You will no longer hold it.");
  assert.equal(receiveText("given by Miri", "A letter"), "Miri gives you: A letter");
  assert.equal(receiveText("shown by Miri", "A letter"), "Miri shows you: A letter");
  assert.equal(receiveText("shown by the DM", "A letter"), "You are shown: A letter");
});

test("/papers and the status line", () => {
  const ps = [{ title: "A", holder: "Miri", readers: ["Miri", "Gundrik"] }, { title: "B", holder: "Gundrik", readers: ["Gundrik"] },
    { title: "C", holder: null, gone: "burned", readers: ["Miri"] }, { title: "D", holder: "Miri", readers: ["Miri"], sandbox: true },
    { title: "E", holder: "Miri", gone: null, readers: ["Miri"] }];
  const m = papersOf(ps, "Miri Starling");
  assert.deepEqual(m.held.map((p) => p.title), ["A", "E"]);
  assert.deepEqual(m.read.map((p) => p.title), ["C"]);
  assert.deepEqual(papersOf(ps, "Gundrik").read.map((p) => p.title), ["A"]);
  assert.deepEqual(papersOf(ps, "Miri", true).held.map((p) => p.title), ["D"], "the sandbox's own");
  assert.equal(statusLine(ps), 'Papers: Miri holds 2: "A", "E"; Gundrik holds 1: "B".');
  assert.equal(statusLine([{ title: "C", holder: null, readers: ["Miri"] }]), null);
});

// ---------- Build 3 ----------
const B3 = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/papers-view.js")).href);

test("the hand: a letter neat, a note rough, print none", () => {
  assert.equal(B3.handOf("letter"), "neat");
  assert.equal(B3.handOf(undefined), "neat");
  assert.equal(B3.handOf("note"), "rough");
  assert.equal(B3.handOf("letter", "rough"), "rough");
  assert.equal(B3.handOf("note", "neat"), "neat");
  assert.equal(B3.handOf("bill", "rough"), null);
  assert.equal(B3.handOf("chronicle"), null);
});

test("a seal: a colour gets Foundry's castle, an icon path red wax", () => {
  assert.deepEqual(B3.sealOf("black"), { wax: "black", icon: "icons/svg/castle.svg" });
  assert.deepEqual(B3.sealOf("icons/svg/skull.svg"), { wax: "red", icon: "icons/svg/skull.svg" });
  assert.equal(B3.sealOf("purple"), null);
  assert.equal(B3.sealOf(""), null);
});

test("a map piece is a square cut inside the picture, marks fall on it", () => {
  const box = B3.mapBox({ u: [50, 50], hx: 10, imgW: 4000, imgH: 3000 });
  assert.deepEqual(box, { sx: 1600, sy: 1100, side: 800 });
  const edge = B3.mapBox({ u: [1, 99], hx: 10, imgW: 4000, imgH: 3000 });
  assert.deepEqual(edge, { sx: 0, sy: 2200, side: 800 }, "kept inside");
  const huge = B3.mapBox({ u: [50, 50], hx: 90, imgW: 4000, imgH: 3000 });
  assert.equal(huge.side, 3000, "no bigger than the picture");
  assert.deepEqual(B3.markAt([50, 50], box, { imgW: 4000, imgH: 3000, out: 1000 }), [500, 500]);
  assert.equal(B3.markAt([90, 50], box, { imgW: 4000, imgH: 3000, out: 1000 }), null, "outside the piece");
  assert.equal(B3.mapFile("sandbox-sketch", "ab12"), "sandbox-sketch-ab12.webp");
});

test("a pin: yards or a named spot from the Scene Maker's where", () => {
  const where = '"Old Toll Inn": 40 × 30 yards (x: y)\nWays in: front door [20, 29], yard gate [39, 15]\nRooms: taproom\nSpots: notice board [12, 3] (wall; 1 of 1 free), bar [8, 10]\nTokens (yards from top-left): none';
  const spots = B3.spotsOf(where);
  assert.deepEqual(spots, { "front door": [20, 29], "yard gate": [39, 15], "notice board": [12, 3], "bar": [8, 10] });
  const d = { sceneX: 500, sceneY: 400, size: 100, distance: 2 };
  assert.deepEqual(B3.pinPoint("Notice board", d, spots), { x: 1100, y: 550 });
  assert.deepEqual(B3.pinPoint([2, 4], d, spots), { x: 600, y: 600 });
  assert.deepEqual(B3.pinPoint("notice", d, spots), { x: 1100, y: 550 }, "a start of a name");
  assert.match(B3.pinPoint("well", d, spots).error, /no spot or way in called "well"/);
  assert.equal(B3.pinnedLine({ pinned: true, pinScene: "Old Toll Inn" }), 'Pinned up on "Old Toll Inn" for anyone to see');
  assert.equal(B3.pinnedLine({ pinned: true, holder: "Miri" }), null);
});

test("Read it to me only for a reader of a text paper", () => {
  const ok = { claude: false, hasText: true, all: false, covered: false, readable: true };
  assert.equal(B3.canHear(ok), true);
  assert.equal(B3.canHear({ ...ok, readable: false }), false, "scrambled");
  assert.equal(B3.canHear({ ...ok, covered: true }), false, "covered");
  assert.equal(B3.canHear({ ...ok, hasText: false }), false, "a picture");
  assert.equal(B3.canHear({ ...ok, all: true }), false, "a recap");
  assert.equal(B3.canHear({ ...ok, claude: true }), false);
});

// ---------- slow mail (#183) ----------
test("Send is for the PC who holds a letter, until the DM has been told", () => {
  const base = { claude: false, viewerPC: "Miri Starling", holder: "Miri", gone: null, letter: { to: "Otto", at: "Altdorf", asked: false } };
  assert.equal(canSend(base), true);
  assert.equal(canSend({ ...base, letter: { ...base.letter, asked: true } }), false);
  assert.equal(canSend({ ...base, letter: null }), false, "any other paper");
  assert.equal(canSend({ ...base, viewerPC: "Gundrik" }), false);
  assert.equal(canSend({ ...base, holder: null, gone: "sent to Otto in Altdorf" }), false);
  assert.equal(canSend({ ...base, claude: true }), false);
});

test("a broken seal is seen by anyone who holds it, beside the paper's own look", () => {
  assert.equal(seenText({}), "");
  assert.equal(seenText({ seen: "Black wax." }), "Black wax.");
  assert.equal(seenText({ seen: "Black wax.", broken: true }), "Black wax. The seal is broken.");
  assert.equal(seenText({ broken: true }), "The seal is broken.");
});

test("the languages a PC can write in: the common tongue first, none for one who cannot write", () => {
  const langs = { ...LANGS, ancient: { label: "Ancient" } };
  assert.deepEqual(writesIn({ literate: new Set(["khazalid", "reikspiel", "odd"]), languages: langs, common: "reikspiel" }).map((l) => l.label), ["Reikspiel", "Khazalid"]);
  assert.deepEqual(writesIn({ literate: new Set(), languages: langs, common: "reikspiel" }), []);
  assert.equal(writesIn({ literate: null, languages: langs }), null, "no Polyglot: no rule");
});
