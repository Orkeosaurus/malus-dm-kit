// Tests for the words of a voyage (sailing #132, Build 1): malus-narrator/sail-lines.js, pure. What the players' card
// says is what the navigator believes; the truth stands only in the DM's lines.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const E = await import(at("sail-engine.js"));
const L = await import(at("sail-lines.js"));

const clear = { rain: "none", sight: "clear", heat: "mild", wind: "light" };
const at_sea = (more = {}) => ({ ...E.setOut({ boat: "The Gull", to: "Far Haven", miles: 120, heading: "east", wind: "west" }), weather: { ...clear }, nav: { name: "Bert" }, ...more });

test("the wind as the boat has it, and none at all", () => {
  assert.equal(L.windWords(at_sea()), "A Light Breeze from the west, behind her");
  assert.equal(L.windWords(at_sea({ wind: "east" })), "A Light Breeze from the east, in her teeth");
  assert.equal(L.windWords(at_sea({ wind: "north" })), "A Light Breeze from the north, on her port side");
  assert.equal(L.windWords(at_sea({ weather: { ...clear, wind: "doldrums" } })), "No wind at all (the Doldrums)");
});

test("the weather in words, and what it takes off tests on deck", () => {
  assert.equal(L.skyWords(clear), "Dry, clear and neither hot nor cold");
  assert.equal(L.deckWords(clear), "");
  assert.equal(L.deckWords({ ...clear, rain: "heavy", sight: "foggy" }), "Athletics, Climb and guns -20, Sail, Row, Navigation, Perception and Leadership -10 and -2 SL to Navigation, and to sight and shots past 10 yards");
  assert.match(L.weatherLine(at_sea({ weather: { ...clear, heat: "hot" } }), { first: true }), /^The weather as they put out: .*two gallons of water/);
  assert.match(L.weatherLine(at_sea({ day: 3 })), /^Dawn, day 3 at sea: /);
});

test("off course: the card says what they believe, the DM's line the truth as well", () => {
  const v = at_sea({ left: 132, off: "port", hand: { name: "Anna" } }), card = L.card(v, { clock: "08:00" });
  assert.equal(card.title, "The Gull");
  assert.deepEqual(card.lines, ["Day 1 at sea, 08:00, bound for Far Haven, heading east.", "A Light Breeze from the west, behind her. Dry, clear and neither hot nor cold.", "By your navigator's reckoning: 120 miles still to go."]);
  assert.ok(!JSON.stringify(card).includes("132"));
  const dm = L.statusLine(v, { hand: "Anna", clock: "08:00" });
  assert.match(dm, /they believe 120 miles still to go\. The truth, yours alone: truly 132 miles to go and her bow truly points a quarter turn to port of what they believe\./);
  assert.match(dm, /Anna at the tiller/);
  assert.equal(L.truth(at_sea()), "", "nothing to tell when they have it right");
});

test("the card asks the hand alone, and never a boat aground", () => {
  const v = at_sea({ how: "oars", push: 2 });
  assert.equal(L.card(v, {}).push, null);
  assert.deepEqual(L.card(v, { mine: true }).push, { how: "oars", choices: [1, 2], on: 2 });
  assert.equal(L.card({ ...v, aground: true }, { mine: true }).push, null);
  assert.match(L.card(at_sea({ nav: null }), {}).lines[2], /^Nobody is navigating/);
  assert.match(L.card(at_sea({ nav: null, coast: true }), {}).lines[2], /^By the coast: /);
});

test("a stretch in one line: under way, becalmed, at anchor, driven", () => {
  const v = at_sea(), leg = (o) => E.leg({ m: 6, hours: 8, ...o });
  assert.match(L.stretchLine(v, { leg: leg({ wind: "fresh" }), sailed: 50, hours: 8, sl: 1, push: 1 }), /^The Gull makes 50 miles in 8 hours: Move [\d.]+, .*the wind gives 10%, pushed \+1\.$/);
  assert.match(L.stretchLine(v, { leg: leg({ wind: "fresh", rel: "side", tack: false }), sailed: 40, hours: 8, sl: 1, push: 0, tack: false }), /the tack failed, so the wind gives nothing, the push came to nothing/);
  assert.match(L.stretchLine(v, { leg: leg({ wind: "doldrums" }), sailed: 0, hours: 8 }), /becalmed/);
  assert.match(L.stretchLine(v, { leg: leg({ wind: "storm", anchor: true }), sailed: 0, hours: 8 }), /rides at anchor/);
  assert.match(L.stretchLine(v, { leg: leg({ wind: "storm", rel: "side", side: "port" }), sailed: 10, hours: 8 }), /driven 10 miles off to starboard/);
});

test("where she is after it: reached, run past, or on", () => {
  assert.match(L.whereLine(at_sea(), { arrived: true }), /Far Haven is reached/);
  assert.match(L.whereLine(at_sea({ aside: 12, left: -3 }), { abreast: true }), /run past Far Haven out of sight of it \(12 miles to starboard\)/);
  assert.equal(L.whereLine(at_sea()), "They believe 120 miles still to go.");
});

test("the navigator's day, for the DM", () => {
  assert.equal(L.navLine("right", null), "she heads the way they believe");
  assert.match(L.navLine("slight", null), /the next one rolls on Course Change/);
  assert.match(L.navLine("wild", "about"), /turned about and heading back, and they do not know it/);
});
