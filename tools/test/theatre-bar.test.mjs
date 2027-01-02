// What Theatre Inserts may put across the map (#227): node --test tools/test/theatre-bar.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { initTheatreBar, linksByName, offBar, standBefore } from "../../dm-kit/voice/foundry-module/malus-narrator/theatre-bar.js";

globalThis.game = { system: { id: "wfrp4e" }, modules: new Map([["theatre", { active: true }]]) };
const typed = { "malus-narrator": { by: "typed" } }, code = { "malus-narrator": { by: "code" } };
const narrator = { alias: "Narrator" };   // Theatre writes this on whatever its user posts in Narrator Mode
const INFECTED = "On failure, gain a @UUID[Compendium.wfrp4e-core.items.Item.kKccDTGzWzSXCBOb]{Festering Wound}";

test("the system's private note to the Gamemaster, and every other whisper, stays off the bar", () => {
  assert.equal(offBar({ content: INFECTED, whisper: ["gm1"], flags: code, type: "base", speaker: narrator }), true);
  assert.equal(offBar({ content: "I hide it", whisper: ["gm1"], flags: typed, type: "base" }), true);
});

test("a post no person typed stays off it: a macro's, a system card, this module's own", () => {
  assert.equal(offBar({ content: "Rain all day", whisper: [], flags: code, type: "base" }), true);
  assert.equal(offBar({ content: "x", whisper: [], flags: { wfrp4e: { test: 1 } }, type: "base" }), true);
  assert.equal(offBar({ content: "x", whisper: [], flags: { "malus-narrator": { machine: true } } }), true);
  assert.equal(offBar({ content: "x", whisper: [], flags: {}, type: "weapon" }), true);
});

test("a line a person typed goes on it, as the Narrator too, and so does one with no mark", () => {
  assert.equal(offBar({ content: "<p>Night falls.</p>", whisper: [], flags: typed, type: "base", speaker: narrator }), false);
  assert.equal(offBar({ content: "<p>Night falls.</p>", whisper: [], flags: {}, type: "base", speaker: narrator }), false);
});

test("a link reads as its name", () => {
  assert.equal(linksByName(INFECTED), "On failure, gain a Festering Wound");
  assert.equal(linksByName("He is @Condition[Ablaze 2] and @Condition[Prone]."), "He is Ablaze 2 and Prone.");
  const nameOf = (id) => (id === "Actor.abcdefgh12345678" ? "Kurt <the Left>" : "");
  assert.equal(linksByName("@UUID[Actor.abcdefgh12345678] nods", nameOf), "Kurt &lt;the Left> nods");
  assert.equal(linksByName("You find @UUID[Item.abcdefgh12345678].", nameOf), "You find something.");
  assert.equal(linksByName("Write to kurt@example.com [soon]"), "Write to kurt@example.com [soon]");
});

test("only Theatre's hook is stood in front of; the message it gets reads the same but for its words", () => {
  const got = [], others = [], usersTyping = {};
  const theatre = { fn(msg, _o, userId) { delete usersTyping[userId]; got.push(msg); } }, other = { fn: (msg) => others.push(msg) };
  const before = other.fn;
  assert.equal(standBefore({ createChatMessage: [other, theatre] }), 1);
  assert.equal(other.fn, before);
  // a real message keeps its parts behind private fields: a copy of it would not read
  class Message { #rolls = []; whisper = []; flags = typed; type = "base"; constructor(content) { this.content = content; } get rolls() { return this.#rolls; } }
  const plain = new Message("Night falls."), linked = new Message(`See @UUID[JournalEntry.x]{the map}`);
  theatre.fn(Object.assign(new Message(INFECTED), { whisper: ["gm1"], flags: code }), {}, "u1");
  assert.equal(got.length, 0);
  theatre.fn(plain, {}, "u1"); theatre.fn(linked, {}, "u1");
  assert.equal(got[0], plain);
  assert.equal(got[1].content, "See the map");
  assert.deepEqual(got[1].rolls, []);
  assert.equal(linked.content, "See @UUID[JournalEntry.x]{the map}");
});

test("without Theatre nothing is done; with its hook gone the console says so", () => {
  const warn = console.warn, said = [];
  console.warn = (...a) => said.push(a.join(" "));
  try {
    globalThis.Hooks = { events: { createChatMessage: [{ fn: () => 1 }] } };
    globalThis.game.modules.get("theatre").active = false;
    initTheatreBar();
    assert.equal(globalThis.MalusTheatreBar, undefined);
    globalThis.game.modules.get("theatre").active = true;
    initTheatreBar();
    assert.equal(globalThis.MalusTheatreBar.found, 0);
    assert.match(said.join(), /was not found/);
  } finally { console.warn = warn; }
});
