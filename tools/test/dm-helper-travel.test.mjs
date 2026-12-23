// Tests for the DM Helper's journeys by a vehicle (driven vehicles, issue #131, Build 1; brief
// project-files/briefs/driven-vehicles.md, "Journeys by road"): travel {stages | stage | pace | run, by}. Runs
// dm-kit/foundry/dm-helper.js (a macro body) with a stand-in for the narrator module's MalusVehicle.road, which is proved
// in vehicle-foundry.test.mjs. Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const macro = new AsyncFunction("args", "scope", readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8"));
const travel = (args) => macro({ action: "travel", space: "campaign", ...args }, null);

const asked = [];
function setup(plan = {}) {
  asked.length = 0;
  const list = (xs) => Object.assign([...xs], { contents: xs, get: (id) => xs.find((x) => x.id === id), getName: (n) => xs.find((x) => x.name === n) });
  const rain = { id: "w", name: "Weather Table - Autumn", formula: "1d100", results: { contents: [{ range: [1, 100], name: "Rain", description: "Rain" }] } };
  rain.results = Object.assign(rain.results.contents, { contents: rain.results.contents });
  const pc = { id: "p", name: "Miri Starling", type: "character", hasPlayerOwner: true, flags: {}, items: [], itemTypes: { skill: [] }, getFlag: () => undefined,
    system: { details: { move: { value: 4 }, status: {} }, characteristics: {}, status: {} } };
  globalThis.game = { user: { isGM: true, id: "gm", name: "Gamemaster" }, users: list([]), actors: list([pc]), scenes: list([]), journal: list([]), tables: list([rain]), packs: [],
    time: { worldTime: 86400 }, i18n: { localize: (s) => s }, settings: { get: () => null }, folders: list([]) };
  globalThis.foundry = { utils: { deepClone: structuredClone, mergeObject: (a, b) => ({ ...a, ...b }) } };
  globalThis.Roll = class { async evaluate() { this.total = 5; return this; } };
  const say = (op) => async (by, o) => { asked.push([op, by, o]); return [`${op} said`]; };
  globalThis.MalusVehicle = { road: { plan: (by, o) => { asked.push(["plan", by, o]); return { move: 6, halve: true, who: "a public coach", line: "By a public coach.", ...plan }; }, stage: say("stage"), pace: say("pace"), run: say("run") } };
  globalThis.MalusMount = { pace: async () => ["the riders'"] };
}

test("a journey's plan by a vehicle: its own pace halves or adds to the Stages, whatever the PCs' Move", async () => {
  setup();
  const coach = await travel({ stages: 4, days: 4, by: "coach" });
  assert.match(coach, /^Journey: 2 Stages\. 4 by .*halved for everyone riding at Move 6 or more \(rounded up\), now 2\.\nBy a public coach\./);
  assert.match(coach, /travel \{stage: 1, of: 2, by: "coach"\}/);
  assert.equal(asked[0][2].space, "campaign");
  setup({ halve: false, move: 3, who: "Ox 1", line: "By the cart." });
  assert.match(await travel({ stages: 2, by: "Cart" }), /Journey: 3 Stages\. .*\+1 for the slowest Move 3 \(Ox 1;/);
  setup({ halve: false, move: 5, who: "Dobbin" });
  assert.match(await travel({ stages: 2, by: "Cart" }), /Journey: 2 Stages\. .*slowest Move 5 \(Dobbin\), no change/);
  setup({ error: "there is no vehicle \"boat\" here" });
  assert.equal(await travel({ stages: 2, by: "boat" }), 'travel by: there is no vehicle "boat" here');
});

test("a Stage hands the drawn weather, the road and the DM's difficulty to the driver's Test", async () => {
  setup();
  const out = await travel({ stage: 1, of: 2, by: "Cart", road: "bad", difficulty: "Hard", driver: "Miri", season: "Autumn", roll: 40 });
  assert.match(out, /Rain: .*\n[^]*stage said\nTravel Endeavours/);
  assert.match(out, /then travel \{stage: 2, of: 2, by: "Cart"\}/);
  const [, by, o] = asked[0];
  assert.deepEqual([by, o.road, o.weather, o.difficulty, o.driver, o.stage, o.aboard], ["Cart", "bad", "Rain", "Hard", "Miri", 1, null]);
  setup();
  await travel({ stage: 1, of: 2, season: "Autumn", roll: 40 });
  assert.equal(asked.length, 0, "with no vehicle, as before");
});

test("hours at a pace and miles at a Run go to the vehicle's code; without it the answer says so", async () => {
  setup();
  assert.match(await travel({ pace: "trot", hours: 3, by: "Cart" }), /^Cart at a trot for 3 h [^]*pace said/);
  assert.match(await travel({ pace: "trot", hours: 3 }), /the riders'/);
  assert.equal(await travel({ run: 3, by: "Cart" }), "run said");
  assert.equal(asked.at(-1)[2].miles, 3);
  assert.match(await travel({ run: 3 }), /give by, the vehicle/);
  delete globalThis.MalusVehicle;
  for (const a of [{ run: 3 }, { pace: "trot", hours: 1 }, { stages: 2 }]) assert.match(await travel({ ...a, by: "Cart" }), /is not loaded in this window/);
});
