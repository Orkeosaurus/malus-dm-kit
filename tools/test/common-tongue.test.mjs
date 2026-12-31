// Tests for malus-narrator/common-tongue.js (thread "Give everyone Reikspiel in chat languages", 2026-11-20):
// every player character knows the common tongue and its species' native tongue in Polyglot, next to the Language
// skills on its sheet, and the chat's language box starts on the common tongue.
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
  getDefaultLanguage() { this.defaultLanguage = this.getSystemDefaultLanguage(); }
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

const LANGS = Object.fromEntries(["Reikspiel", "Khazalid", "Elthárin", "Classical", "Tilean", "Mootish"].map((l) => [l.toLowerCase(), { label: l }]));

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
const pc = (name, items, species = "human") => ({ name, type: "character", hasPlayerOwner: true, items, system: { details: { species: { value: species } } } });
const gundrik = pc("Gundrik", [skill("Language (Khazalid)"), skill("Evaluate")], "dwarf");
const miri = pc("Miri", [skill("Dodge")], "welf");     // as on the table: a Wood Elf with no Language skill
const lambert = pc("Lambert", [skill("Language (Classical)"), talent("Read/Write")]);
const blank = pc("Newcomer", []);
const bandit = { name: "Bandit", type: "creature", hasPlayerOwner: false, items: [skill("Language (Tilean)")], system: { details: { species: { value: "dwarf" } } } };

const hooks = [];
globalThis.Hooks = { once: (name, fn) => hooks.push([name, fn]) };
await import(new URL("./party.js", FILE).href);   // who a character is; it brings the table's own hooks (table.js), not looked at here
hooks.length = 0;
const { commonTongue, nativeTongue, teachCommonTongue, startOnCommonTongue, isPlayerCharacter, plain } = await import(FILE);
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

test("Gundrik keeps Khazalid and gains Reikspiel; Miri, a Wood Elf with no Language skill, gains Elthárin and Reikspiel", () => {
  const g = fakeGame();
  assert.equal(teachCommonTongue(g), true);
  assert.deepEqual(langsOf(g, gundrik), [["khazalid", "reikspiel"], []]);
  assert.deepEqual(langsOf(g, miri), [["elthárin", "reikspiel"], []]);
});

test("native tongues by species, whether the sheet holds the key or the name, matched to Polyglot's own key", () => {
  const g = fakeGame();
  const of = (species) => nativeTongue(pc("x", [], species), g);
  assert.equal(of("dwarf"), "khazalid");
  assert.equal(of("Dwarf"), "khazalid");
  assert.equal(of("welf"), "elthárin");
  assert.equal(of("High Elf"), "elthárin");
  assert.equal(of("helf"), "elthárin");
  assert.equal(of("halfling"), "mootish");
  assert.equal(of("human"), "");
  assert.equal(of(""), "");
  assert.equal(of("gnome"), "", "Ghassally isn't in this Polyglot list, so nothing is added");
  assert.equal(nativeTongue({ name: "no system" }, g), "");
  assert.equal(plain(" Elthárin "), "eltharin");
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

test("NPCs and creatures are left to their sheets, species and all", () => {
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

test("Polyglot's default language is settled at setup, so a box drawn before the languages load starts on it", () => {
  const p = new FakeWfrpProvider(LANGS);
  assert.equal(p.defaultLanguage, undefined);
  teachCommonTongue(fakeGame({ provider: p }));
  assert.equal(p.defaultLanguage, "reikspiel");
  p.defaultLanguage = "tilean";                       // Polyglot's own later answer wins and is not undone
  teachCommonTongue(fakeGame({ provider: p }));
  assert.equal(p.defaultLanguage, "tilean");
});

test("when the languages are ready the box is set back to Polyglot's default, whatever it showed while loading", () => {
  const p = new FakeWfrpProvider(LANGS);
  p.defaultLanguage = "reikspiel";
  const g = fakeGame({ provider: p });
  g.polyglot.lastSelection = "khazalid";              // picked by Polyglot on the half-loaded list
  assert.equal(startOnCommonTongue(g), "reikspiel");
  assert.equal(g.polyglot.lastSelection, "reikspiel");
  const none = fakeGame({ provider: new FakeWfrpProvider(LANGS) });
  none.polyglot.lastSelection = "khazalid";
  assert.equal(startOnCommonTongue(none), "", "no default yet: the box is left alone");
  assert.equal(none.polyglot.lastSelection, "khazalid");
  assert.equal(startOnCommonTongue(undefined), "");
});

test("it leaves a marker the Foundry test reads", () => {
  teachCommonTongue(fakeGame());
  assert.equal(globalThis.MalusCommonTongue.lang, "reikspiel");
  assert.equal(globalThis.MalusCommonTongue.version, 3);
});
