// The ladder of ages (#190, brief project-files/briefs/places-that-age.md): how long ago, as one of seven words.
// Run anywhere with Node 18+:  node --test tools/test/ages.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { LADDER, YEAR, rungOfDays, rungOf, younger, pastYears } from "../../dm-kit/voice/foundry-module/malus-narrator/ages.js";

test("the ladder runs from fresh to millennia", () => {
  assert.deepEqual(LADDER, ["fresh", "days", "weeks", "years", "decades", "centuries", "millennia"]);
});

test("days on the world's clock give a rung, each from its own first day", () => {
  const at = { 0: "fresh", 0.9: "fresh", 1: "days", 6: "days", 7: "weeks", [YEAR - 1]: "weeks", [YEAR]: "years",
    [YEAR * 10 - 1]: "years", [YEAR * 10]: "decades", [YEAR * 100]: "centuries", [YEAR * 1000]: "millennia", [YEAR * 9000]: "millennia" };
  for (const [d, rung] of Object.entries(at)) assert.equal(rungOfDays(Number(d)), rung, `${d} days`);
  assert.equal(rungOfDays(-3), "fresh", "a clock set back is not an error");
});

test("the DM gives an age as a word or a number of years", () => {
  for (const [said, rung] of [["centuries", "centuries"], ["Century", "centuries"], ["a few decades", "decades"], ["millennium", "millennia"],
    [300, "centuries"], ["300", "centuries"], ["300 years", "centuries"], ["4,000 years", "millennia"], ["3 centuries", "centuries"], ["12 centuries", "millennia"],
    [5, "years"], ["about 300 years", "centuries"], ["over 1,000 years", "millennia"], ["hundreds of years", "centuries"], ["a thousand years", "millennia"],
    ["thousands of years", "millennia"], ["fifty years", "decades"], ["ten centuries", "millennia"], ["3 weeks", "weeks"], ["2 days", "days"], ["fresh", "fresh"]])
    assert.equal(rungOf(said), rung, String(said));
  for (const bad of ["old", "", null, undefined, -5, "ancient times", NaN, {}]) assert.equal(rungOf(bad), null, String(bad));
});

test("one step younger, never younger than fresh", () => {
  assert.equal(younger("millennia"), "centuries");
  assert.equal(younger("decades"), "years");
  assert.equal(younger("centuries", 2), "years");
  assert.equal(younger("fresh"), "fresh");
});

test("steps past the years: what an old place is drawn by", () => {
  assert.deepEqual(LADDER.map(pastYears), [0, 0, 0, 0, 1, 2, 3]);
});
