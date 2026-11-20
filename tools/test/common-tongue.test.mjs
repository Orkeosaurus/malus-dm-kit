// Tests for malus-narrator/common-tongue.js (thread "Give everyone Reikspiel in chat languages", 2026-11-20):
// every player character knows the common tongue in Polyglot, next to the Language skills on its sheet.
// Polyglot's WFRP4e provider is copied in small (getUserLanguages reads "Language (X)" skills and the Read/Write
// talent, as Polyglot 2.10.4 does); the real check is dm-kit/build-test/common-tongue/test-common-tongue.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FILE = pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/common-tongue.js")).href;

class FakeWfrpProvider {
  constructor(langs) { this.languages = langs; }
  getSystemDefaultLanguage() { return "reikspiel"; }
  getUserLanguages(actor) {
    const known = new Set(), written = new Set();
    const lit = actor.items.some((i) => i.name === "Read/Write" && i.type === "talent");
    for (const i of actor.items) {
      const m = i.name.match(/Language\s*\((.+)\)/i);
      if (m) { known.add(m[1].trim().toLowerCase()); if (lit) written.add(m[1].trim().toLowerCase()); }
    }
    return [known, written];
  }
}

const LANGS = Object.fromEntries(["Reikspiel", "Khazalid", "Eltharin", "Classical", "Tilean"].map((l) => [l.toLowerCase(), { label: l }]));

function fakeGame({ defaultLanguage = "", provider = new FakeWfrpProvider(LANGS), readWrite = true } = {}) {
  const values = new Map([["polyglot.defaultLanguage", defaultLanguage], ["polyglot.ReadWrite", "Read/Write"]]);
  return {
    polyglot: provider ? { provider } : undefined,
    settings: {
      settings: new Map(readWrite ? [["polyglot.ReadWrite", {}], ["polyglot.defaultLanguage", {}]] : [["polyglot.defaultLanguage", {}]]),
      get: (ns, key) => values.get(`${ns}.${key}`),
    },
  };
}

const skill = (name) => ({ name, type: "skill" });
const talent = (name) => ({ name, type: "talent" });
const pc = (name, items, more = {}) => ({ name, type: "character", hasPlayerOwner: true, items, ...more });
const gundrik = pc("Gundrik", [skill("Language (Khazalid)"), skill("Evaluate")]);
const miri = pc("Miri", [skill("Language (Eltharin)"), skill("Dodge")]);
const lambert = pc("Lambert", [skill("Language (Classical)"), talent("Read/Write")]);
const blank = pc("Newcomer", []);
const bandit = { name: "Bandit", type: "creature", hasPlayerOwner: false, items: [skill("Language (Tilean)")] };

const hooks = [];
globalThis.Hooks = { once: (name, fn) => hooks.push([name, fn]) };
const { commonTongue, teachCommonTongue, isPlayerCharacter } = await import(FILE);
const langsOf = (g, actor) => g.polyglot.provider.getUserLanguages(actor).map((s) => [...s].sort());

test("it registers on setup (after Polyglot picks its provider) and again when Polyglot's languages are ready", () => {
  assert.deepEqual(hooks.map(([n]) => n), ["setup", "polyglot.languageProvider.ready"]);
});

test("the common tongue is the system default (Reikspiel) when Polyglot's Default Language is empty", () => {
  assert.equal(commonTongue(fakeGame()), "reikspiel");
});

test("Polyglot's Default Language setting wins, by key or by label, in any case", () => {
  assert.equal(commonTongue(fakeGame({ defaultLanguage: "tilean" })), "tilean");
  assert.equal(commonTongue(fakeGame({ defaultLanguage: "Tilean" })), "tilean");
  assert.equal(commonTongue(fakeGame({ defaultLanguage: " TILEAN " })), "tilean");
  assert.equal(commonTongue(fakeGame({ defaultLanguage: "Nonsense" })), "reikspiel");
});

test("Gundrik keeps Khazalid and gains Reikspiel; Miri keeps Eltharin and gains Reikspiel", () => {
  const g = fakeGame();
  assert.equal(teachCommonTongue(g), true);
  assert.deepEqual(langsOf(g, gundrik), [["khazalid", "reikspiel"], []]);
  assert.deepEqual(langsOf(g, miri), [["eltharin", "reikspiel"], []]);
});

test("a PC with Read/Write can read the common tongue too; one without can only speak it", () => {
  const g = fakeGame();
  teachCommonTongue(g);
  assert.deepEqual(langsOf(g, lambert), [["classical", "reikspiel"], ["classical", "reikspiel"]]);
  const scribe = pc("Scribe", [talent("Read/Write")]);
  assert.deepEqual(langsOf(g, scribe), [["reikspiel"], ["reikspiel"]]);
});

test("a PC with no Language skill at all speaks the common tongue", () => {
  const g = fakeGame();
  teachCommonTongue(g);
  assert.deepEqual(langsOf(g, blank), [["reikspiel"], []]);
});

test("NPCs and creatures are left to their sheets", () => {
  const g = fakeGame();
  teachCommonTongue(g);
  assert.equal(isPlayerCharacter(bandit), false);
  assert.deepEqual(langsOf(g, bandit), [["tilean"], []]);
  const hireling = { name: "Hireling", type: "npc", hasPlayerOwner: true, items: [] };
  assert.equal(isPlayerCharacter(hireling), true, "an NPC a player owns speaks for that player");
});

test("wrapping twice wraps once, and a second Default Language takes effect without a reload", () => {
  const g = fakeGame();
  assert.equal(teachCommonTongue(g), true);
  const once = g.polyglot.provider.getUserLanguages;
  assert.equal(teachCommonTongue(g), true);
  assert.equal(g.polyglot.provider.getUserLanguages, once);
  g.settings.get = (ns, key) => (key === "defaultLanguage" ? "Tilean" : "Read/Write");
  assert.deepEqual(langsOf(g, gundrik)[0], ["khazalid", "tilean"]);
});

test("the provider's own 'this' still works inside the wrap", () => {
  const p = new FakeWfrpProvider(LANGS);
  p.getUserLanguages = function (actor) { return FakeWfrpProvider.prototype.getUserLanguages.call(this, actor); };
  const g = fakeGame({ provider: p });
  teachCommonTongue(g);
  assert.deepEqual(langsOf(g, gundrik)[0], ["khazalid", "reikspiel"]);
});

test("no Polyglot, or no game at all, is no change and no error", () => {
  assert.equal(teachCommonTongue(fakeGame({ provider: null })), false);
  assert.equal(teachCommonTongue(undefined), false);
  assert.equal(commonTongue(undefined), "");
});

test("a provider answer it doesn't understand is passed through untouched", () => {
  const p = { languages: LANGS, getSystemDefaultLanguage: () => "reikspiel", getUserLanguages: () => null };
  const g = fakeGame({ provider: p });
  teachCommonTongue(g);
  assert.equal(g.polyglot.provider.getUserLanguages(gundrik), null);
});

test("it leaves a marker the Foundry test reads", () => {
  teachCommonTongue(fakeGame());
  assert.equal(globalThis.MalusCommonTongue.lang, "reikspiel");
});
