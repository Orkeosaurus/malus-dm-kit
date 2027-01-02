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

test("a flying mount goes by miles, its hours and who flies ahead handed on; other words point there (#214)", async () => {
  setup();
  const calls = [];
  globalThis.MalusMount.flies = (by, space) => space === "campaign" && /pegasus/i.test(by);
  globalThis.MalusMount.flight = async (o) => { calls.push(o); return ["By air.", "There."]; };
  assert.equal(await travel({ miles: 80, by: "Pegasus" }), "By air.\nThere.");
  assert.deepEqual([calls[0].miles, calls[0].by, calls[0].hours, Array.isArray(calls[0].pcs), calls[0].mode], [80, "Pegasus", null, true, "campaign"]);
  await travel({ miles: 80, by: "Pegasus", hours: 8, actors: ["Miri"] });
  assert.deepEqual([calls[1].hours, calls[1].pcs.map((p) => p.name)], [8, ["Miri Starling"]]);
  for (const a of [{ stages: 2 }, { stage: 1 }, { pace: "trot", hours: 2 }, { days: 2 }]) assert.match(await travel({ ...a, by: "Pegasus" }), /^travel by: Pegasus flies: travel \{miles: /);
  assert.equal(asked.length, 0);
  assert.match(await travel({ miles: 80, by: "Nag" }), /^travel miles: for a river boat .* or a PC's flying mount/);
});

// a stand-in for MalusBoat.river (#131 Build 3), which is proved in boat-foundry.test.mjs
function onWater(plan = {}) {
  setup();
  const say = (op) => async (by, o) => { asked.push([op, by, o]); return [`${op} on the river`]; };
  globalThis.MalusBoat = { river: { takes: (by) => /^(otter|barge)$/i.test(by), plan: (by, o) => { asked.push(["plan", by, o]); return { water: true, line: "By Otter, at the oars.", ...plan }; }, stage: say("stage"), pace: say("pace"), run: say("run"), hazard: say("hazard") } };
}

test("a journey by river boat goes to the boats' code: its Stages keep their number, and each knows the river and the hours", async () => {
  try {
    onWater();
    const plan = await travel({ stages: 3, days: 3, by: "Otter", river: "up" });
    assert.match(plan, /^Journey: 3 Stages\..*by river, so nobody's own Move counts\.\nBy Otter, at the oars\./);
    assert.match(plan, /travel \{stage: 1, of: 3, by: "Otter", river: "up", hours: <under way>\}/);
    const st = await travel({ stage: 1, of: 3, by: "Otter", river: "up", hours: 8, driver: "Miri", way: "oars", season: "Autumn", roll: 40 });
    assert.match(st, /stage on the river\n[^]*travel \{stage: 2, of: 3, by: "Otter", river: "up"\}/);
    const o = asked.at(-1)[2];
    assert.deepEqual([o.river, o.hours, o.driver, o.way, o.stage], ["up", 8, "Miri", "oars", 1]);
    assert.equal(await travel({ miles: 40, by: "Otter", river: "down" }), "By Otter, at the oars.");
    assert.equal(asked.at(-1)[2].miles, 40);
    assert.equal(await travel({ hazard: "rocks", by: "Otter" }), "hazard on the river");
    assert.equal(asked.at(-1)[2].hazard, "rocks");
    assert.match(await travel({ pace: "walk", hours: 3, by: "Otter", river: "down" }), /pace on the river/);
    onWater({ public: true });
    assert.match(await travel({ stages: 2, by: "barge" }), /travel \{stage: 1, of: 2, by: "barge"\}/);
    assert.equal(await travel({ hazard: "rocks", by: "Cart" }), 'travel hazard: there is no river boat "Cart" here.');
    assert.match(await travel({ miles: 10, by: "Cart" }), /a road journey is travel \{stages, by\}/);
    await travel({ stage: 1, by: "Cart", season: "Autumn", roll: 40 });
    assert.equal(asked.at(-1)[2].river, undefined, "a cart goes by road as before");
  } finally { delete globalThis.MalusBoat; }
});

// a stand-in for MalusSky.journey (airship journeys #148), which is proved in air-foundry.test.mjs
test("a journey by skycraft goes to the air's code: the plan, a Stage's flight, and calls on the way with no Stage card", async () => {
  setup();
  const say = (op) => async (by, o) => { asked.push([op, by, o]); return [`${op} in the air`]; };
  globalThis.MalusSky = { journey: { takes: (by) => /^thunderer$/i.test(by), plan: async (by, o) => { asked.push(["plan", by, o]); return { air: true, line: "By Thunderer." }; }, stage: say("stage"), pace: say("pace"), run: say("run"), hazard: say("hazard") } };
  try {
    const plan = await travel({ stages: 2, days: 3, by: "Thunderer", miles: 80 });
    assert.match(plan, /^Journey: 2 Stages\..*by air, so nobody's own Move counts: the miles and the hours decide the days\.\nBy Thunderer\./);
    assert.match(plan, /travel \{stage: 1, of: 2, by: "Thunderer", hours: <under way>, power: "fins" \| "steam" \(an airship\), takeoff: true\}/);
    assert.equal(asked.at(-1)[2].miles, 80);
    assert.equal(await travel({ miles: 80, by: "Thunderer" }), "By Thunderer.");
    const st = await travel({ stage: 1, of: 2, by: "Thunderer", hours: 6, power: "steam", feet: 800, takeoff: true, driver: "Miri", season: "Autumn", roll: 40 });
    assert.match(st, /^Stage 1 of 2\. Weather[^]*stage in the air\n[^]*travel \{stage: 2, of: 2, by: "Thunderer", hours: <under way>, power: "fins" \| "steam" \(an airship\)\}/);
    const o = asked.at(-1)[2];
    assert.deepEqual([o.hours, o.power, o.feet, o.takeoff, o.driver, o.space, o.river], [6, "steam", 800, true, "Miri", "campaign", undefined]);
    assert.equal(await travel({ by: "Thunderer", gale: "run", hours: 4 }), "stage in the air");
    assert.deepEqual([asked.at(-1)[0], asked.at(-1)[2].gale, asked.at(-1)[2].hours], ["stage", "run", 4]);
    assert.equal(await travel({ by: "Thunderer", coal: 90 }), "stage in the air");
    assert.equal(asked.at(-1)[2].coal, 90);
    assert.equal(await travel({ by: "Thunderer", land: true }), "stage in the air");
    assert.match(await travel({ pace: "walk", hours: 3, by: "Thunderer" }), /pace in the air/);
    assert.equal(typeof asked.at(-2)[2].off, "number", "the calendar's midnight goes with the call, for the watches");
    await travel({ stage: 1, of: 2, by: "Cart", season: "Autumn", roll: 40 });
    assert.equal(asked.at(-1)[2].hours, undefined, "a cart goes by road as before");
    // a river boat that answers to words a skycraft's name only holds keeps them; her very name is the air's
    const had = globalThis.MalusBoat;
    globalThis.MalusSky.journey.takes = (by, space, exact) => (exact ? /^thunderer$/i.test(by) : /thunder/i.test(by));
    globalThis.MalusBoat = { river: { takes: (by) => /^thunder$/i.test(by), plan: async () => ({ water: true, line: "By the boat Thunder." }) } };
    try {
      assert.equal(await travel({ miles: 10, by: "Thunder", river: "down" }), "By the boat Thunder.");
      assert.equal(await travel({ miles: 10, by: "Thunderer" }), "By Thunderer.");
    } finally { globalThis.MalusBoat = had; }
  } finally { delete globalThis.MalusSky; }
});
