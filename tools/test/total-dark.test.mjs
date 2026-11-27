// Night Vision needs a faint light (thread "Fix Lambert going blind again", 2026-11-27; Core p. 141). In total
// darkness every token's own sight is 0 yards and comes back on a lit map.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/total-dark-engine.js";

const env = (d, on, max = 0.9) => ({ darknessLevel: d, globalLight: { enabled: on, darkness: { max } } });

test("total darkness: underground with no global light; a dim night above ground is not", () => {
  assert.equal(E.totalDark(env(1, false)), true);
  assert.equal(E.totalDark(env(1, true, 0.9)), true, "global light off past its max");
  assert.equal(E.totalDark(env(0.85, true)), false, "moon and stars");
  assert.equal(E.totalDark(env(0.6, false)), false, "dark but not total: the DM's in words");
  assert.equal(E.totalDark(env(0, false)), false);
});

test("sight goes to 0 in total darkness and comes back after", () => {
  assert.deepEqual(E.darkChange({ range: 20 }, null, true), { range: 0, keep: 20 });
  assert.equal(E.darkChange({ range: 0 }, 20, true), null, "already dark, keeps what it kept");
  assert.equal(E.darkChange({ range: 0 }, null, true), null, "no Night Vision: nothing to take");
  assert.deepEqual(E.darkChange({ range: 0 }, 20, false), { range: 20, keep: null });
  assert.equal(E.darkChange({ range: 20 }, null, false), null);
});
