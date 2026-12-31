// The world timeline's calendar data has the books' order (issue #205): the summer solstice after Sommerzeit and the
// winter one after Ulriczeit (2e core p. 174, the Dwarf module's table), as Foundry's own calendar has it (read on the
// PC 2026-12-31: Sonnstill on day 167 of the year, Mondstille on day 367).
//   node --test tools/test/world-calendar.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("the six festivals fall on the books' days of the year", () => {
  const { calendar } = JSON.parse(fs.readFileSync(path.join(ROOT, "dm-kit/foundry/timeline.json"), "utf8"));
  let n = 0;
  const days = {};
  for (const m of calendar.months) { if (m.fest) days[m.name] = n + 1; n += Number(m.days); }
  assert.deepEqual(days, { Hexenstag: 1, Mitterfruhl: 67, Sonnstill: 167, Geheimnistag: 201, Mittherbst: 267, Mondstille: 367 });
  assert.equal(n, 400);
});
