// Tests for journeys by air in Foundry (airship journeys #148, Build 1; brief project-files/briefs/airship-journeys.md):
// malus-narrator/air.js through mount.js and sky.js, against the small Foundry (small-foundry.mjs). The rules alone are
// air-engine.test.mjs; the real Foundry is the PC step's (dm-kit/build-test/mounts/test-air-journey.mjs).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, reset, given, rolled, dice, handlers, said } from "./small-foundry.mjs";

const V = globalThis.MalusVehicle, air = globalThis.MalusSky.journey, H = 3600, DAY = 86400;
const hurts = [];
globalThis.MalusFight = { hurt: async (td, words) => { hurts.push(`${td.name}: ${words}`); return { text: `${td.name} hurt.` }; } };
const gundrik = actor("Gundrik Gimlisnev", { type: "character", owners: ["u1"], species: "Dwarf", skills: { "Sail (Skycraft)": 5 } });
const lambert = actor("Lambert Georgroch", { type: "character", owners: ["u2"] });
const engineer = actor("Dwarf Engineer", { skills: { "Sail (Skycraft)": 10 } });
const mate = actor("Dwarf Mate", { skills: { "Sail (Skycraft)": 3 } });
let n = 0;
// a craft kept in the world, with no map: a new one each test
function craft(sheet = "Airship (Medium)", { move = 6, coal = 0, carries = 120, owner = gundrik } = {}) {
  const a = actor(`Craft ${++n}`, { type: "vehicle", vehicle: { move }, status: { carries: { value: carries, max: carries }, wounds: { value: 10, max: 20 } }, flags: { malusSky: { sheet, owner: owner?.id ?? null } } });
  if (coal) a.items.push({ id: `coal${n}`, name: "Coal", type: "trapping", system: { encumbrance: { value: coal }, quantity: { value: 1 } }, async update(p) { for (const [k, v] of Object.entries(p)) { const [, key] = k.split("."); this.system[key].value = v; } } });
  return a;
}
const flag = (a) => air.stateOf(a);
const coal = (a) => air.coalOn(a);
const throws = (...d) => V.test.throws(d);
const at = (hour, day = 3) => { game.time.worldTime = day * DAY + hour * H; };
// the pilot is named, as their player said (a flight with nobody named is asked about: its own test below)
// and fins, unless the call says steam, as their player said too
const by = (a, o = {}) => air.stage(a.name, { pcs: [gundrik, lambert], space: "campaign", driver: "Gundrik", ...(o.hours ? { power: "fins" } : {}), ...o });
const text = async (a, o) => (await by(a, o)).join("\n");
// the pilot's player rolls an owed test: its result comes back to the table's window
const answer = async (ok, sl = ok ? 1 : -1) => { const g = given.at(-1); return handlers.air_sail({ entry: { data: g.data }, actor: game.actors.find((a) => a.name === g.who), result: { ok, sl } }); };
// in the air with a light tail wind kept for this watch, so no die is thrown
async function aloft(a, { hour = 6, wind = { strength: "light", direction: "tail" }, more = {} } = {}) {
  at(hour);
  await a.update({ "flags.world.malusAir": { up: true, feet: 100, power: "fins", wind: { ...wind, at: Math.floor(game.time.worldTime / H / 6) }, at: 0, ...more } });
}
beforeEach(() => { reset(); hurts.length = 0; V.test.table({ dice: [] }); game.scenes.active = null; for (const s of game.scenes) s.tokens.length = 0; });

test("the DM Helper asks: a skycraft's journey is the air's, and nothing else is", () => {
  const a = craft();
  assert.equal(air.takes(a.name, "campaign"), true);
  assert.equal(air.takes("Cart", "campaign"), false);
  assert.equal(air.takes(a.name, "sandbox"), false);
});

test("the plan: who has the controls, the load, the hours and coal on fins and on steam, and the miles are kept", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  const p = await air.plan(a.name, { pcs: [gundrik, lambert], space: "campaign", miles: 80 });
  assert.equal(p.air, true);
  assert.match(p.line, /At the controls: Gundrik; nobody aboard could relieve them/);
  assert.match(p.line, /Aboard: Gundrik, Lambert\. Load: 102 of 120 Enc\./);
  assert.match(p.line, /On vanes and fins: 2 miles an hour in still air \(Move is miles an hour\), 80 miles in 40 hours: 7 watches, 4 days flying dawn to dusk or 2 days round the clock; no coal\./);
  assert.match(p.line, /On steam: 6 miles an hour.*80 miles in 13\.3 hours.*coal 22\.2 Enc at 100 feet/);
  assert.match(p.line, /Coal aboard: 90 Enc, 54 hours of steam at 100 feet/);
  assert.equal(flag(a).left, 80);
  assert.match((await air.plan("Nothing", { space: "campaign" })).error, /there is no skycraft "Nothing" here \(there is /);
});

test("she does not fly from the ground: take-off is the pilot's own Test, owed in their player's window", async () => {
  const a = craft();
  assert.match(await text(a, { hours: 6 }), /is on the ground\. To fly on: travel \{by: "Craft \d+", hours: <under way>, takeoff: true\}/);
  at(6);
  assert.match(await text(a, { hours: 6, takeoff: true }), /^Gundrik owes an Average \(\+20\) Sail \(Skycraft\) Test to take off/);
  assert.deepEqual([given.at(-1).who, given.at(-1).skill, given.at(-1).difficulty, given.at(-1).asker], ["Gundrik Gimlisnev", "Sail (Skycraft)", "average", "air_sail"]);
  assert.equal(flag(a).up, false);
  assert.match(await answer(false), /failed the take-off Test.*stays on the ground/);
  assert.equal(flag(a).up, false);
  assert.match(await answer(true), /Gundrik took Craft \d+ up: 100 feet\. Then travel \{by: "Craft \d+", hours: 6\}\./);
  assert.deepEqual([flag(a).up, flag(a).feet], [true, 100]);
});

test("a Stage on fins with a light tail wind: the miles, and no coal burned; on steam 10 Enc for six hours", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  await aloft(a);
  const fins = await text(a, { hours: 6, power: "fins" });
  assert.match(fins, /flies 6 hours on vanes and fins at 100 feet: 2\.1 miles an hour \(a light tail wind: \+5% for the wind\), 12\.6 miles\. No coal burned\./);
  assert.match(fins, /Flown in this call: 6 hours\. `pass` them\./);
  assert.equal(coal(a), 90);
  await aloft(a);
  const steam = await text(a, { hours: 6, power: "steam" });
  assert.match(steam, /flies 6 hours on steam at 100 feet: 6\.3 miles an hour.*37\.8 miles\. Coal burned: 10 Enc, 80 Enc left\./);
  assert.equal(coal(a), 80);
});

test("the wind: both dice at the start, then a d10 at dusk only, and a new direction when it changes", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  at(12);
  await a.update({ "flags.world.malusAir": { up: true, feet: 100 } });
  throws(4, 2);        // light, tail
  const first = await text(a, { hours: 3 });
  assert.match(first, /^The wind \(4, 2\): a light tail wind\./);
  assert.match(first, /flies 3 hours/);
  // twelve hours from 15:00 cross dusk once, and stop at the night watch: one pilot
  throws(7);
  const dusk = await text(a, { hours: 12 });
  assert.match(dusk, /flies 3 hours.*\nDusk: the wind is checked \(7\): it holds, a light tail wind\./);
  assert.match(dusk, /Dusk: Gundrik has flown Craft \d+ since dawn and nobody aboard can relieve them \(table rule/);
  assert.match(dusk, /Flown in this call: 3 hours\. `pass` them, then call again with hours: 9\./);
  assert.equal((dusk.match(/wind is checked/g) ?? []).length, 1);
  // the lone pilot flies on: an Endurance Test owed for the night watch, and the flight does not wait for it
  at(18);
  const night = await text(a, { hours: 6, night: "on" });
  assert.match(night, /Gundrik owes a Challenging \(\+0\) Endurance Test for the night watch/);
  assert.match(night, /flies 6 hours/);
  assert.equal(given.at(-1).skill, "Endurance");
  assert.match(await answer(false), /Gundrik failed the Endurance Test for the night watch: Fatigued\./);
  assert.ok(gundrik.statuses.has("fatigued"));
  await gundrik.removeCondition("fatigued");
  // midnight: the wind changes on a 1
  at(0, 4);
  throws(1, 8, 9);     // it changes, stronger, a head wind
  assert.match(await text(a, { hours: 2, night: "on" }), /Midnight: the wind is checked \(1, 8, 9\): it rises to a bracing head wind\./);
  assert.deepEqual([flag(a).wind.strength, flag(a).wind.direction], ["bracing", "head"]);
});

test("a second pilot aboard flies the night watch with no stop", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  await aloft(a, { hour: 18 });
  const out = await air.stage(a.name, { pcs: [gundrik, lambert], aboard: "Gundrik, Lambert, Dwarf Mate", driver: "Gundrik", power: "fins", space: "campaign", hours: 4 });
  assert.match(out.join("\n"), /flies 4 hours/);
  assert.doesNotMatch(out.join("\n"), /table rule/);
});

test("a Bracing side wind: the pilot's tack is owed in their window; passed gives +5%, failed nothing", async () => {
  const a = craft();
  await aloft(a, { wind: { strength: "bracing", direction: "side" } });
  const owed = await text(a, { hours: 6 });
  assert.match(owed, /^Gundrik owes a Challenging \(\+0\) Sail \(Skycraft\) to tack across the wind \(a bracing side wind\): the flight waits/);
  assert.deepEqual([given.at(-1).skill, given.at(-1).difficulty], ["Sail (Skycraft)", "challenging"]);
  assert.match(await answer(true), /Gundrik tacked her across the wind\. .*2\.1 miles an hour \(a bracing side wind: \+5% for the wind\), 12\.6 miles\..*Flown in this call: 6 hours\./);
  await aloft(a, { wind: { strength: "bracing", direction: "side" } });
  await by(a, { hours: 6 });
  assert.match(await answer(false), /could not tack her.*2 miles an hour \(a bracing side wind: the wind gives nothing\), 12 miles\./);
});

test("height: 2 Enc an hour at 800 feet and 6 at 1,600, on fins too; coal out, she is on fins at 100 feet and says so", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await aloft(a);
  assert.match(await text(a, { hours: 2, feet: 800 }), /at 800 feet.*Coal burned: 4 Enc, 26 Enc left\./);
  await aloft(a);
  assert.match(await text(a, { hours: 2, feet: 1600 }), /at 1,600 feet.*Coal burned: 12 Enc, 14 Enc left\./);
  await aloft(a, { more: { feet: 1600 } });
  const out = await text(a, { hours: 6, power: "steam", feet: 1600 });
  assert.match(out, /flies 1\.8 hours on steam at 1,600 feet/);
  assert.match(out, /is out of coal: the steam and the heat are gone\. She comes down to 100 feet and flies on vanes and fins alone/);
  assert.deepEqual([coal(a), flag(a).power, flag(a).feet], [0, "fins", 100]);
  await aloft(a);
  assert.match(await text(a, { hours: 2, feet: 900 }), /has no coal to heat her gas: she stays at 100 feet\./);
  assert.match(await text(a, { hours: 2, power: "steam" }), /is out of coal/);
});

test("a watch's worth of coal left is told once", async () => {
  const a = craft("Airship (Medium)", { coal: 25 });
  await aloft(a);
  const one = await text(a, { hours: 3, power: "steam" });
  assert.doesNotMatch(one, /coal left: about/);
  await aloft(a, { more: { power: "steam" } });
  await a.update({ "flags.world.malusAir": { said: null, burned: 0 } });
  assert.match(await text(a, { hours: 6, power: "steam" }), /has 10 Enc of coal left: about 6 hours more as she flies now\./);
});

test("the DM says how much coal is aboard, and it counts against her Carries: the SL shows once", async () => {
  const a = craft("Airship (Medium)", { carries: 120 });
  assert.match(await text(a, { coal: 90 }), /carries 90 Enc of coal now\. Load: 102 of 120 Enc\./);
  assert.equal(coal(a), 90);
  assert.match(await text(a, { coal: "+60" }), /carries 150 Enc of coal now\. Load: 162 of 120 Enc, -3 SL on every Sail \(Skycraft\) Test/);
  at(6);
  await by(a, { takeoff: true });
  assert.equal(given.at(-1).slBonus, -3);
});

test("a gale stops the flight and names three choices, the player's alone", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  await aloft(a, { wind: { strength: "very strong", direction: "head" } });
  const stop = await text(a, { hours: 6 });
  assert.match(stop, /^A gale: a very strong head wind on Craft \d+\. The flight stops here, and the choice is Gundrik's player's alone/);
  assert.match(stop, /gale: "land".*gale: "ride".*gale: "run", hours: <under way>.*gale: "steam", minutes: N/);
  assert.equal(given.length, 0);
  assert.equal(flag(a).up, true);
  // a Very Strong tail wind is only +25%
  await aloft(a, { wind: { strength: "very strong", direction: "tail" } });
  assert.match(await text(a, { hours: 2 }), /2\.5 miles an hour/);
});

test("a gale, land: passed she is down and waits for the wind to drop; failed she rides the watch out", async () => {
  const a = craft();
  await aloft(a, { wind: { strength: "very strong", direction: "head" } });
  assert.match(await text(a, { gale: "land" }), /Gundrik owes a Challenging \(\+0\) Sail \(Skycraft\) to land before the gale harms her/);
  assert.match(await answer(true), /brought Craft \d+ down and struck her fragile parts/);
  assert.deepEqual([flag(a).up, flag(a).down], [false, "gale"]);
  at(12);
  throws(5);
  assert.match(await text(a, { hours: 6 }), /Midday: the wind is checked \(5\): it holds.*\n.*waits on the ground for 6 hours; the wind is still a very strong head wind\./);
  at(18);
  throws(1, 3, 2);
  assert.match(await text(a, { hours: 6 }), /it drops to a strong tail wind\.\nThe gale has dropped to a strong tail wind\. Craft \d+ may fly: travel \{by: "Craft \d+", hours: <under way>, takeoff: true\}\./);
  // failed: the ride's Difficult Test is owed next
  const b = craft();
  await aloft(b, { wind: { strength: "very strong", direction: "side" } });
  await by(b, { gale: "land" });
  assert.match(await answer(false), /could not bring Craft \d+ down in this wind: she rides this watch out in the air\. Gundrik owes a Difficult \(-10\) Sail \(Skycraft\) to steer her through the gale/);
  assert.equal(given.at(-1).difficulty, "difficult");
});

test("a gale, ride: a failed Test is a Critical on a rolled part and 2d10 feet lost", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  await aloft(a, { wind: { strength: "very strong", direction: "head" } });
  await by(a, { gale: "ride" });
  assert.match(await answer(true), /Gundrik held Craft \d+ in the gale for 6 hours: no miles made, no harm\./);
  await aloft(a, { wind: { strength: "very strong", direction: "head" } });
  await by(a, { gale: "ride" });
  throws(65, 13);      // the front column: Engine; 13 feet
  const hit = await answer(false);
  assert.match(hit, /a Critical on Craft \d+'s engine \(65 on the location chart\) and 13 feet of height gone, 87 feet now\. Whether that brings her against treetops or rock is yours to rule\./);
  assert.match(hit, /Engine \(1 now\): she is a quarter slower for each, and every Sail Test is -1 SL/);
  assert.match(hit, /> Test for <PC>: Trade \(Engineering\), Difficult, mending Craft \d+, engine/);
  assert.deepEqual([flag(a).crits.engine, flag(a).feet], [1, 87]);
  // the slower Engine, and its SL on the next Sail test
  await aloft(a, { more: { crits: { engine: 1 } } });
  assert.match(await text(a, { hours: 2, power: "steam" }), /4\.73 miles an hour \(a light tail wind: \+5% for the wind, 1 Engine Critical\)/);
  await by(a, { land: true });
  assert.equal(given.at(-1).slBonus, -1);
});

test("a gale, run: no Test; a head wind adds to the way left, a side wind carries her off to one side", async () => {
  const a = craft();
  await aloft(a, { wind: { strength: "very strong", direction: "head" }, more: { left: 40 } });
  const head = await text(a, { gale: "run", hours: 4 });
  assert.equal(given.length, 0);
  assert.match(head, /runs before the gale for 4 hours: 10 miles back the way she came, 50 miles now lie between her and where she was going\. \(For you alone/);
  assert.equal(flag(a).left, 50);
  await aloft(a, { wind: { strength: "very strong", direction: "side" }, more: { left: 20 } });
  throws(8);
  const side = await text(a, { gale: "run", hours: 6 });
  assert.match(side, /15 miles off to starboard, 25 miles now lie between her and where she was going/);
  assert.deepEqual([flag(a).left, flag(a).off], [25, { miles: 15, side: "starboard", base: 20 }]);
  // the gale's answer when the wind has dropped: nothing flown, no miles made
  await aloft(a, { more: { left: 20 } });
  const none = await text(a, { gale: "ride" });
  assert.match(none, /There is no gale on Craft \d+ now/);
  assert.doesNotMatch(none, /flies/);
});

test("Rule Zero: who has the controls and fins or steam are asked, never taken; an NPC pilot needs no asking", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  await aloft(a);
  const who = (await air.stage(a.name, { pcs: [gundrik, lambert], space: "campaign", hours: 6, power: "fins" })).join("\n");
  assert.match(who, /^Who has the controls of Craft \d+\? Gundrik could .* Never choose for them\.$/);
  assert.equal(flag(a).at, 0, "nothing flown");
  const power = (await air.stage(a.name, { pcs: [gundrik, lambert], space: "campaign", driver: "Gundrik", hours: 6 })).join("\n");
  assert.match(power, /^Fins or steam\? Ask Gundrik's player for this watch/);
  assert.doesNotMatch(power, /flies/);
  // once named, the pilot stays hers; the power is asked again each call
  assert.match(await text(a, { hours: 2, driver: null }), /flies 2 hours on vanes and fins/);
  assert.match((await air.stage(a.name, { pcs: [gundrik, lambert], space: "campaign", hours: 2 })).join("\n"), /^Fins or steam\?/);
  assert.match((await air.stage(a.name, { pcs: [gundrik, lambert], space: "campaign", gale: "steam" })).join("\n"), /no gale|How many minutes/);
});

test("landing in a gale is the gale's own Challenging test, and a landing on a map is known to the journey", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  await aloft(a, { wind: { strength: "very strong", direction: "head" } });
  assert.match(await text(a, { land: true }), /owes a Challenging \(\+0\) Sail \(Skycraft\) to land before the gale harms her/);
  assert.equal(given.at(-1).difficulty, "challenging");
  await aloft(a);
  await air.landed({ actor: a });
  assert.deepEqual([flag(a).up, flag(a).feet], [false, 0]);
});

test("riding a gale out high up still burns the coal her height costs; hours told once across an owed test", async () => {
  const a = craft("Airship (Medium)", { coal: 90 });
  await aloft(a, { wind: { strength: "very strong", direction: "head" }, more: { feet: 1600 } });
  assert.match(await text(a, { gale: "ride" }), /owes a Difficult \(-10\)/);
  const held = await answer(true);
  assert.match(held, /held Craft \d+ in the gale for 6 hours: no miles made, no harm\. Coal burned for her height: 36 Enc, 54 Enc left\./);
  assert.equal(coal(a), 54);
  // a tack owed in the second watch of a call: the first six hours were told already, the answer tells only the next six
  await aloft(a, { hour: 6 });
  throws(1, 8, 5);   // midday: the wind changes, stronger, from the side: a bracing side wind
  const first = await text(a, { hours: 12 });
  assert.match(first, /owes a Challenging \(\+0\) Sail \(Skycraft\) to tack/);
  assert.match(first, /Flown in this call: 6 hours\./);
  const then = await answer(true);
  assert.match(then, /Flown in this call: 6 hours\./);
  assert.doesNotMatch(then, /12 hours/);
});

test("a gale, steam: a forced engine burns 6 Enc a minute and holds her place", async () => {
  const a = craft("Airship (Medium)", { coal: 30 });
  await aloft(a, { wind: { strength: "very strong", direction: "head" } });
  assert.match(await text(a, { gale: "steam", minutes: 3 }), /steams into the gale under a forced engine for 3 minutes and holds her place: 18 Enc of coal burned, 12 Enc left\./);
  assert.equal(coal(a), 12);
  await aloft(a);
  assert.match(await text(a, { gale: "steam", minutes: 3 }), /There is no gale on/);
});

test("the miles are counted down, and she is there when they are made", async () => {
  const a = craft();
  await aloft(a, { wind: { strength: "calm", direction: "tail" }, more: { left: 15 } });
  assert.match(await text(a, { hours: 5 }), /10 miles\.[^]*5 miles left\./);
  at(11);
  throws(5);
  const there = await text(a, { hours: 6 });
  assert.match(there, /flies 1 hour .*2 miles\.[^]*flies 1\.5 hours.*3 miles\./);
  assert.match(there, /Flown in this call: 2\.5 hours\. `pass` them\.\nCraft \d+ is there: the miles are made\. Landing is travel \{by: "Craft \d+", land: true\}\./);
});

test("each part's Critical: the spill, the splinters, the ceiling, and the fourth Balloon Critical", async () => {
  const a = craft("Airship (Medium)", { coal: 60 });
  a.items.push({ id: "g", name: "Ale", type: "trapping", system: { encumbrance: { value: 120 }, quantity: { value: 1 } } });
  // Hull, by a failed ride on the front column
  await aloft(a, { wind: { strength: "very strong", direction: "head" } });
  await by(a, { gale: "ride" });
  throws(20, 4);
  assert.match(await answer(false), /Hull \(1 now\): her cargo spills, 1 Enc a Round until it is mended; a repair takes 15 minutes, so 90 Enc go first\. People do not spill\. Ask what the players hold on to, then travel \{by: "Craft \d+", spill: 90, hold: <Enc held>\}/);
  assert.match(await text(a, { spill: 90, hold: 30 }), /spilled 60 Enc in 90 Rounds \(30 Enc held on to\): 20 Enc of coal \(40 Enc left\) and 40 Enc of her other goods: say what went, and take it off her sheet\./);
  assert.equal(coal(a), 40);
  // Deck: who stands on it is the DM's to name; a PC's Test is owed, an NPC's rolled
  dice.push({ ok: false, sl: -2 });
  const deck = await air.stage(a.name, { pcs: [gundrik, lambert], aboard: "Gundrik, Lambert, Dwarf Mate", space: "campaign", deck: "Lambert, Dwarf Mate" });
  assert.match(deck[0], /Lambert owes a Challenging \(\+0\) Athletics Test on the deck: failed, a Strength 5 hit from splinters\./);
  assert.match(deck[1], /Dwarf Mate is struck by splinters: put it on with "> Damage: Dwarf Mate, 5"\./);
  assert.equal(given.at(-1).skill, "Athletics");
  assert.match(await answer(true), /Lambert keeps clear of the splinters\./);
  // Balloon: above her new ceiling she sinks to it; the fourth brings her down
  await aloft(a, { wind: { strength: "very strong", direction: "side" }, more: { feet: 1800 } });
  await by(a, { gale: "ride", feet: 1800 });
  throws(10, 4);       // the side column: Balloon
  assert.match(await answer(false), /Balloon \(1 now\): she can reach no more than 1,500 feet, and sinks to it\./);
  assert.equal(flag(a).feet, 1500);
  await aloft(a, { wind: { strength: "very strong", direction: "side" }, more: { crits: { balloon: 3 } } });
  await by(a, { gale: "ride" });
  throws(10, 4);
  assert.match(await answer(false), /Balloon \(4 now\): she can hold no height and sinks to the ground\. The landing is yours to tell\./);
  assert.deepEqual([flag(a).up, flag(a).down], [false, "sunk"]);
  assert.match(await text(a, { takeoff: true, hours: 2 }), /her balloon will not lift her until it is mended/);
});

test("a repair undoes one Critical's effect, takes one of her three repairs, and a failed one takes none", async () => {
  const a = craft();
  await a.update({ "flags.world.malusAir": { crits: { engine: 2, hull: 1 } } });
  const mend = (o) => air.mend({ who: "Gundrik", id: gundrik.id, space: "campaign", sl: 1, ...o });
  assert.match(await mend({ vehicle: a.name, ok: true }), /has more than one part broken \(Hull 1, Engine 2\): name it/);
  assert.match(await mend({ vehicle: `${a.name}, engine`, ok: false }), /could not mend Craft \d+'s engine: 15 minutes gone \(`pass` them\), no material used\./);
  assert.equal(flag(a).kit.repairs, 3);
  assert.match(await mend({ vehicle: `${a.name}, the engine`, ok: true }), /Gundrik mended Craft \d+'s engine in 15 minutes \(`pass` them\): that Critical's effect is undone; still broken: Hull 1, Engine 1\. Material for 2 more repairs aboard\./);
  assert.match(await mend({ vehicle: `${a.name}, the engine`, ok: true, again: true }), /is done already: the reroll changes nothing/);
  assert.deepEqual([flag(a).crits.engine, flag(a).kit.repairs], [1, 2]);
  assert.match(await mend({ vehicle: `${a.name}, balloon`, ok: true, id: "x" }), /balloon has no Critical on it/);
  await a.update({ "flags.world.malusAir": { kit: { repairs: 0 } } });
  assert.match(await mend({ vehicle: `${a.name}, hull`, ok: true, id: "y" }), /has no material left for a repair/);
  assert.match(await text(a, { repairs: 3 }), /is on the ground/);
  assert.equal(flag(a).kit.repairs, 3);
  // nothing broken: the live temporary repair, Wounds back
  const b = craft();
  throws(6);
  assert.match(await mend({ vehicle: b.name, ok: true, id: "z" }), /Gundrik mended Craft \d+: 7 Wounds back, 17 of 20/);
  assert.equal(await mend({ vehicle: "the old cart", ok: true }), null, "no skycraft is meant: the vehicles' own answer stands");
});

test("a gyrocopter goes in hops of its eight hours, with no wind; each take-off primes its coal", async () => {
  const a = craft("Gyrocopter", { move: 20, carries: 10 });
  const p = await air.plan(a.name, { pcs: [gundrik], space: "campaign", miles: 200 });
  assert.match(p.line, /Under her engine: 20 miles an hour/);
  assert.match(p.line, /Her coal lasts 8 hours from each take-off: 2 hops for this way; each landing and take-off is an Average \(\+20\) Sail \(Skycraft\) Test\. No wind table for her\./);
  at(6);
  await a.update({ "flags.world.malusAir": { up: true, feet: 100, left: 200 } });
  const hop = await air.stage(a.name, { pcs: [gundrik], space: "campaign", hours: 10 });
  assert.doesNotMatch(hop.join("\n"), /wind/);
  assert.match(hop.join("\n"), /flies 6 hours under her engine at 100 feet: 20 miles an hour, 120 miles\.\nCraft \d+ flies 2 hours under her engine at 100 feet: 20 miles an hour, 40 miles\.\nCraft \d+'s coal is spent: she must land.*\nFlown in this call: 8 hours\. `pass` them, then call again with hours: 2\.\n40 miles left\./);
  at(14);
  await air.stage(a.name, { pcs: [gundrik], space: "campaign", land: true });
  assert.match(await answer(true), /Gundrik landed Craft \d+\./);
  await air.stage(a.name, { pcs: [gundrik], space: "campaign", takeoff: true });
  await answer(true);
  assert.equal(flag(a).steamed, 0);
  assert.match((await air.stage(a.name, { pcs: [gundrik], space: "campaign", hours: 2 })).join("\n"), /40 miles\.[^]*is there: the miles are made/);
});

test("a War Balloon with a strong head wind: Move 4 less 20%, and a gale is hers too", async () => {
  const a = craft("War Balloon", { move: 4, carries: 60 });
  await aloft(a, { wind: { strength: "strong", direction: "head" } });
  const out = await air.stage(a.name, { pcs: [gundrik], driver: "Gundrik", space: "campaign", hours: 5 });
  assert.match(out.join("\n"), /flies 5 hours under her engine at 100 feet: 3\.2 miles an hour \(a strong head wind: -20% for the wind\), 16 miles\./);
  assert.doesNotMatch(out.join("\n"), /Coal burned|No coal burned/);
  await aloft(a, { wind: { strength: "very strong", direction: "side" } });
  assert.match((await air.stage(a.name, { pcs: [gundrik], driver: "Gundrik", space: "campaign", hours: 5 })).join("\n"), /^A gale/);
});

test("an NPC pilot: every Test is rolled by code, none owed", async () => {
  const a = craft("Airship (Medium)", { coal: 90, owner: null });
  const crew = { pcs: [], aboard: "Dwarf Engineer, Dwarf Mate", space: "campaign" };
  at(6);
  dice.push({ ok: true, sl: 2 });
  throws(7, 5);        // strong, side: a tack
  dice.push({ ok: true, sl: 1 });
  const out = (await air.stage(a.name, { ...crew, takeoff: true, hours: 6, power: "steam" })).join("\n");
  assert.match(out, /^Dwarf Engineer took Craft \d+ up: 100 feet\.\nThe wind \(7, 5\): a strong side wind\.\nDwarf Engineer tacked her across the wind\.\nCraft \d+ flies 6 hours on steam at 100 feet: 6\.6 miles an hour/);
  assert.equal(given.length, 0);
  assert.deepEqual(rolled, ["Dwarf Engineer: Sail (Skycraft) average", "Dwarf Engineer: Sail (Skycraft) challenging"]);
  // the crew is remembered when the call names nobody, and two pilots fly through the night
  at(18);
  throws(5, 5);        // she has sat out a watch: both dice again; bracing, side
  dice.push({ ok: false, sl: -1 });
  const night = (await air.stage(a.name, { pcs: [], space: "campaign", hours: 3 })).join("\n");
  assert.match(night, /Dwarf Engineer could not tack her/);
  assert.doesNotMatch(night, /table rule/);
  // a gale: ridden out by code, the dice in the open
  await aloft(a, { hour: 6, wind: { strength: "very strong", direction: "head" } });
  dice.push({ ok: false, sl: -3 });
  throws(55, 11);
  assert.match((await air.stage(a.name, { pcs: [], space: "campaign", gale: "ride" })).join("\n"), /Dwarf Engineer lost her to the gale: a Critical on Craft \d+'s deck \(55 on the location chart\)[^]*Deck: everyone standing on it owes/);
});

test("nobody aboard with Sail (Skycraft): she does not fly, and a named hand must have it", async () => {
  const a = craft();
  assert.match((await air.stage(a.name, { pcs: [lambert], space: "campaign", hours: 3, takeoff: true })).join("\n"), /Nobody aboard Craft \d+ has advances in Sail \(Skycraft\)/);
  assert.match((await air.stage(a.name, { pcs: [gundrik, lambert], space: "campaign", driver: "Lambert", hours: 3 })).join("\n"), /By air: Lambert has no advances in Sail \(Skycraft\)/);
});

test("on a map: a journey's take-off lifts her token to 100 feet, and a token already up is in the air for the journey", async () => {
  const f = scene("Crag"); canvas.scene = f; game.scenes.active = f;
  const a = craft("Airship (Medium)", { coal: 20 }), c = token(f, a, 1000, 1000);
  at(6);
  dice.push({ ok: true, sl: 1 });
  const out = (await air.stage(c.name, { pcs: [], aboard: "Dwarf Engineer", space: "campaign", takeoff: true })).join("\n");
  assert.match(out, /Dwarf Engineer took Craft \d+ up: 100 feet\./);
  assert.equal(c.elevation, 33);
  dice.push({ ok: true, sl: 1 });
  assert.match((await air.stage(c.name, { pcs: [], space: "campaign", land: true })).join("\n"), /Dwarf Engineer landed Craft \d+\./);
  assert.equal(c.elevation, 0);
  await c.update({ elevation: 20 });
  throws(2, 1);
  assert.match((await air.stage(c.name, { pcs: [], space: "campaign", hours: 1 })).join("\n"), /flies 1 hour on vanes and fins at 60 feet/);
  void said;
});
