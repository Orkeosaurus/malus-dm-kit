// Tests for the pure half of skycraft and flying (mounts and skycraft #111, Build 3; brief
// project-files/briefs/mounts.md, "Skycraft"): dm-kit/voice/foundry-module/malus-narrator/sky-engine.js.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/sky-engine.js";

const INDEX = [
  { pack: "wfrp4e-dwarfs.actors", id: "d1", name: "Gyrocopter", type: "vehicle" },
  { pack: "wfrp4e-dwarfs.actors", id: "d2", name: "Gyrobomber", type: "vehicle" },
  { pack: "wfrp4e-dwarfs.actors", id: "d3", name: "War Balloon", type: "vehicle" },
  { pack: "wfrp4e-dwarfs.actors", id: "d4", name: "Airship (Small)", type: "vehicle" },
  { pack: "wfrp4e-dwarfs.actors", id: "d5", name: "Steam Barge", type: "vehicle" },
  { pack: "wfrp4e-dwarfs.actors", id: "d6", name: "Gyrocopter Pilot", type: "npc" },
  { pack: "wfrp4e-core.actors", id: "c1", name: "Gyrocopter", type: "vehicle" },
];
// Core's weapon bands as the system builds them (a Crossbow, 60 yd): pb +40, short +20, normal 0, long -20, extreme -40
const BANDS = {
  pb: { range: [0, 6], modifier: 40 }, short: { range: [6, 30], modifier: 20 }, normal: { range: [30, 60], modifier: 0 },
  long: { range: [60, 120], modifier: -20 }, extreme: { range: [120, 180], modifier: -40 },
};

test("a skycraft is an air vehicle, or a vehicle by the Dwarfs book's names; a barge is not", () => {
  assert.ok(E.isSkycraft({ type: "vehicle", vehicleType: "air", name: "Anything" }));
  assert.ok(E.isSkycraft({ type: "vehicle", vehicleType: "land", name: "Gyrocopter" }));
  assert.ok(E.isSkycraft({ type: "vehicle", name: "Airship (Large)" }));
  assert.ok(!E.isSkycraft({ type: "vehicle", vehicleType: "water", name: "Steam Barge" }));
  assert.ok(!E.isSkycraft({ type: "npc", name: "Gyrocopter Pilot" }));
});

test("a craft is bought from the Dwarfs pack's own sheet, by name", () => {
  assert.equal(E.craftSheet("Gyrocopter", INDEX).id, "d1");
  assert.equal(E.craftSheet("  war   balloon ", INDEX).id, "d3");
  assert.equal(E.craftSheet("small airship", INDEX).id, "d4");
  assert.equal(E.craftSheet("Airship, small", INDEX).id, "d4");
  assert.equal(E.craftSheet("Steam Barge", INDEX), null, "a barge is no skycraft");
  assert.equal(E.craftSheet("Gyrocopter Pilot", INDEX), null, "an NPC sheet is not a craft");
  assert.equal(E.craftSheet("Horse", INDEX), null);
  assert.equal(E.craftName("Gundrik Gimlisnev", "Gyrocopter"), "Gundrik's Gyrocopter");
  assert.equal(E.priceGC({ name: "Gyrocopter", gc: 0 }), 250, "the book's table when the sheet has none");
  assert.equal(E.priceGC({ name: "Airship (Large)" }), 5000);
  assert.equal(E.priceGC({ name: "Gyrocopter", gc: 260 }), 260, "the sheet's own price first");
  assert.equal(E.craftName("Gundrik (Tutorial)", "Gyrocopter"), "Gundrik's Gyrocopter");
});

test("only advances in Sail (Skycraft) fly one; only a Dwarf buys one", () => {
  assert.equal(E.sailAdvances([{ name: "Sail (Skycraft)", adv: 5 }, { name: "Sail (Barge)", adv: 10 }]), 5);
  assert.equal(E.sailAdvances([{ name: "Sail", adv: 10 }]), 0);
  assert.ok(E.mayPilot([{ name: "sail ( skycraft )", adv: 1 }]));
  assert.ok(!E.mayPilot([{ name: "Sail (Skycraft)", adv: 0 }]));
  assert.ok(E.isDwarf("Dwarf"));
  assert.ok(!E.isDwarf("Human"));
  assert.ok(!E.isDwarf("Wood Elf"));
});

test("a gyrocopter has a seat for one pilot; the others carry by their own sheet", () => {
  assert.equal(E.roomOf("Gundrik's Gyrocopter"), 1);
  assert.equal(E.roomOf("War Balloon"), null, "a balloon's Crew is who operates it, not a cap");
  assert.equal(E.roomOf("Airship (Large)"), null);
  assert.equal(E.placesLeft("Gyrocopter", 0), 1);
  assert.equal(E.placesLeft("Gyrocopter", 1), 0);
  assert.equal(E.placesLeft("Gyrocopter", 3), 0);
  assert.equal(E.placesLeft("War Balloon", 9), null);
  assert.ok(E.mayBurst("Gyrocopter") && E.mayBurst("Gyrobomber"));
  assert.ok(!E.mayBurst("War Balloon"), "only gyrocopters burst");
});

test("the tests are the book's: take-off and landing Average, a burst Challenging, a repair Difficult", () => {
  assert.deepEqual([E.TESTS.takeoff.skill, E.TESTS.takeoff.difficulty], ["Sail (Skycraft)", "average"]);
  assert.equal(E.TESTS.land.difficulty, "average");
  assert.equal(E.TESTS.burst.difficulty, "challenging");
  assert.deepEqual([E.TESTS.repair.skill, E.TESTS.repair.difficulty], ["Trade (Engineering)", "difficult"]);
});

test("a typed height is yards above the ground; nothing typed is the default", () => {
  assert.deepEqual(E.heightOf(""), { yards: E.DEFAULT_UP });
  assert.deepEqual(E.heightOf("20"), { yards: 20 });
  assert.deepEqual(E.heightOf("20 yd"), { yards: 20 });
  assert.deepEqual(E.heightOf(" 35 Yards up "), { yards: 35 });
  assert.deepEqual(E.heightOf("2.6"), { yards: 3 });
  assert.ok(E.heightOf("0").error);
  assert.ok(E.heightOf("-5").error);
  assert.ok(E.heightOf("high").error);
  assert.ok(E.heightOf("5000").error);
});

test("off the ground is an elevation above 0; flying is that and a craft, Flight, or carried by one", () => {
  assert.ok(E.upOf(10));
  assert.ok(!E.upOf(0));
  assert.ok(!E.upOf(undefined));
  assert.ok(E.flyingOf({ elevation: 10, craft: true }));
  assert.ok(E.flyingOf({ elevation: 10, flight: true }));
  assert.ok(E.flyingOf({ elevation: 10, carried: true }));
  assert.ok(!E.flyingOf({ elevation: 10 }), "a token put on a roof is up, not flying");
  assert.ok(!E.flyingOf({ elevation: 0, craft: true }), "a craft on the ground does not fly");
  assert.ok(E.hasFlight(["Flight 12", "Bite +7"]));
  assert.ok(!E.hasFlight(["Flighty"]));
});

test("a shot at a flier counts one band further; a flier's own shot is -20", () => {
  let r = E.flightShot({ bands: BANDS, distance: 20, target: true });
  assert.deepEqual(r.mods.map((m) => [m.n, m.from, m.to]), [[-20, "short", "normal"]]);
  r = E.flightShot({ bands: BANDS, distance: 4, target: true });
  assert.deepEqual(r.mods.map((m) => m.n), [-20], "Point Blank +40 becomes Short +20");
  r = E.flightShot({ bands: BANDS, distance: 90, target: true });
  assert.deepEqual(r.mods.map((m) => [m.n, m.to]), [[-20, "extreme"]]);
  r = E.flightShot({ bands: BANDS, distance: 150, target: true });
  assert.deepEqual(r, { mods: [], past: true }, "one band further than Extreme cannot reach");
  r = E.flightShot({ bands: BANDS, distance: 500, target: true });
  assert.deepEqual(r, { mods: [], past: false }, "already out of range: the system says so itself");
  r = E.flightShot({ bands: BANDS, distance: 20, shooter: true });
  assert.deepEqual(r.mods.map((m) => m.n), [-20]);
  r = E.flightShot({ bands: BANDS, distance: 20, target: true, shooter: true });
  assert.deepEqual(r.mods.map((m) => m.n), [-20, -20], "both: a flier shooting at a flier");
  r = E.flightShot({ bands: null, distance: 20, target: true, shooter: true });
  assert.deepEqual(r.mods.map((m) => m.n), [-20], "no bands: only the shooter's own -20");
});

test("an Engaged shooter counts only a penalty, as the system's dialog does", () => {
  const r = E.flightShot({ bands: BANDS, distance: 4, target: true, engaged: true });
  assert.deepEqual(r.mods.map((m) => m.n), [0], "Point Blank and Short both count 0 Engaged");
  const r2 = E.flightShot({ bands: BANDS, distance: 40, target: true, engaged: true });
  assert.deepEqual(r2.mods.map((m) => m.n), [-20]);
});

test("coal: 8 hours from take-off, 4 once the steam gun has fired more than once", () => {
  assert.ok(E.burnsCoal("Gundrik's Gyrocopter"));
  assert.ok(E.burnsCoal("Gyrobomber"));
  assert.ok(!E.burnsCoal("Airship (Small)"), "the book gives an airship no coal clock");
  const H = 3600;
  let c = E.coalPrime(1000, "Gyrocopter");
  assert.equal(E.coalLeft(c, 1000), 8 * H);
  assert.equal(E.coalCheck(c, 1000 + 6 * H), null);
  assert.equal(E.coalCheck(c, 1000 + 7 * H), "hour");
  assert.equal(E.coalCheck({ ...c, said: "hour" }, 1000 + 7.5 * H), null, "the hour is told once");
  assert.equal(E.coalCheck({ ...c, said: "hour" }, 1000 + 8 * H), "out");
  assert.equal(E.coalCheck({ ...c, said: "out" }, 1000 + 9 * H), null, "out is told once");
  assert.equal(E.coalCheck(c, 1000 + 8 * H), "out", "a jump past the hour tells out");
  let s = E.coalShot(c);
  assert.equal(s.heavy, false, "one shot keeps the 8 hours");
  s = E.coalShot(s.coal);
  assert.equal(s.heavy, true, "the second shot is repeated use");
  assert.equal(E.coalHours(s.coal), 4);
  assert.equal(E.coalCheck(s.coal, 1000 + 3.5 * H), "hour");
  s = E.coalShot(s.coal);
  assert.equal(s.heavy, false, "the third shot changes nothing more");
  assert.deepEqual(E.coalShot(null), { coal: null, heavy: false });
  assert.ok(E.isSteamGun("Steam Gun") && E.isSteamGun("steam cannon"));
  assert.ok(!E.isSteamGun("Handgun"));
  assert.equal(E.dur(3 * H + 600), "3 h 10 min");
  assert.equal(E.dur(2400), "40 min");
  assert.equal(E.dur(10), "under a minute");
});

test("coal: a War Balloon carries a week's, and has no gun rule", () => {
  const H = 3600;
  const b = E.coalPrime(0, "War Balloon");
  assert.equal(E.coalHours(b), 168);
  const s = E.coalShot(E.coalShot(b).coal);
  assert.equal(s.heavy, false);
  assert.equal(E.coalHours(s.coal), 168);
  assert.equal(E.coalCheck(b, 167 * H), "hour");
  assert.match(E.S.takeoff({ pilot: "P", craft: "War Balloon", yards: 30, coal: 168 }), /coal for 7 days from now/);
});

test("a seat aboard: the first square nobody stands on, then a quarter square in for each one more", () => {
  const craft = { x: 0, y: 0, w: 200, h: 200 };
  assert.deepEqual(E.seatOn({ craft, size: { w: 100, h: 100 }, S: 100 }), { x: 0, y: 0 });
  assert.deepEqual(E.seatOn({ craft, size: { w: 100, h: 100 }, S: 100, taken: [{ x: 0, y: 0, w: 100, h: 100 }] }), { x: 100, y: 0 });
  const all = [[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => ({ x, y, w: 100, h: 100 }));
  assert.deepEqual(E.seatOn({ craft, size: { w: 100, h: 100 }, S: 100, taken: all }), { x: 0, y: 0 });
  assert.deepEqual(E.seatOn({ craft: { x: 0, y: 0, w: 100, h: 100 }, size: { w: 100, h: 100 }, S: 100, taken: [{ x: 0, y: 0, w: 100, h: 100 }] }), { x: 25, y: 25 });
  assert.deepEqual(E.carriedTo({ x: 500, y: 300 }, { dx: 100, dy: 0 }), { x: 600, y: 300 });
});

test("the panel: only a pilot with Sail advances takes off, lands and bursts; boarding only on the ground", () => {
  const base = { id: "t1", name: "Gundrik's Gyrocopter", up: 0 };
  let ops = E.skyButtons({ crafts: [{ ...base, aboard: true, pilot: true, sail: 5 }] }).map((b) => b.op);
  assert.deepEqual(ops, ["takeoff", "alight"]);
  ops = E.skyButtons({ crafts: [{ ...base, up: 20, aboard: true, pilot: true, sail: 5, burst: true }] }).map((b) => b.op);
  assert.deepEqual(ops, ["land", "height", "burst"]);
  ops = E.skyButtons({ crafts: [{ ...base, name: "War Balloon", up: 20, aboard: true, pilot: true, sail: 5, burst: false }] }).map((b) => b.op);
  assert.deepEqual(ops, ["land", "height"], "a balloon has no burst");
  ops = E.skyButtons({ crafts: [{ ...base, aboard: true, pilot: true, sail: 0 }] }).map((b) => b.op);
  assert.deepEqual(ops, ["alight"], "a copy without Sail gets no Take off button");
  ops = E.skyButtons({ crafts: [{ ...base, up: 20, aboard: true, pilot: false, sail: 5 }] }).map((b) => b.op);
  assert.deepEqual(ops, [], "a passenger in the air has nothing to press");
  ops = E.skyButtons({ crafts: [{ ...base, beside: true, places: 1 }] }).map((b) => b.op);
  assert.deepEqual(ops, ["board"]);
  ops = E.skyButtons({ crafts: [{ ...base, beside: true, places: 0 }] }).map((b) => b.op);
  assert.deepEqual(ops, [], "a full craft has no Board button");
  ops = E.skyButtons({ crafts: [{ ...base, beside: true, places: null, riding: true }] }).map((b) => b.op);
  assert.deepEqual(ops, [], "a rider gets off the mount first");
  ops = E.skyButtons({ crafts: [{ ...base, up: 5, beside: true, places: 1 }] }).map((b) => b.op);
  assert.deepEqual(ops, [], "nobody boards a craft in the air");
  const take = E.skyButtons({ crafts: [{ ...base, aboard: true, pilot: true, sail: 5 }] })[0];
  assert.equal(take.input, true, "Take off has a box for the height");
});

test("the panel: a ridden mount with Flight flies up and comes down", () => {
  let b = E.skyButtons({ mount: { id: "m1", name: "Griffon", up: 0 } });
  assert.deepEqual(b.map((x) => x.op), ["flyup"]);
  b = E.skyButtons({ mount: { id: "m1", name: "Griffon", up: 30 } });
  assert.deepEqual(b.map((x) => x.op), ["flydown", "flyheight"]);
});

test("the lines name the book and leave the failure to the DM", () => {
  assert.match(E.S.notDwarf("Lambert Georgroch", "Gyrocopter"), /Refused: .*never willingly given or sold to an outsider\. Lambert is no Dwarf/);
  assert.match(E.S.takeoffFail("Gundrik", "Gundrik's Gyrocopter"), /stays on the ground.*> Move: Gundrik's Gyrocopter to here, N yards up, no test/);
  assert.match(E.S.critical("Gyrocopter", 30), /30 yards up.*drops suddenly/);
  assert.equal(E.S.crew("Gyrocopter", ["Dwarf Engineer"], "Dwarf Engineer"), "Aboard Gyrocopter: Dwarf Engineer (Dwarf Engineer its pilot).");
  assert.match(E.S.crew("War Balloon", ["Thug"], null), /Nobody aboard has advances in Sail \(Skycraft\): War Balloon cannot take off/);
  assert.match(E.S.takeoff({ pilot: "Gundrik", craft: "G", yards: 10, coal: 8, fight: true }), /10 yards up, coal for 8 hours from now \(in a fight: that was the craft's Move\)/);
  assert.match(E.S.burst("Gundrik", "G", 20), /up to 5 times its Move \(Move 20, so 100\)/);
});

// ---------- #118: a shot at a vehicle counts its Size by the books; a craft's own weapon ----------
test("sizeByLength: Core p. 162's Size by height or length, in yards", () => {
  assert.equal(E.sizeByLength(0.3).name, "Tiny", "under a foot");
  assert.equal(E.sizeByLength(0.5).name, "Little", "18 inches");
  assert.equal(E.sizeByLength(1).name, "Small", "3 feet");
  assert.equal(E.sizeByLength(2).name, "Average", "6 feet");
  assert.equal(E.sizeByLength(4).name, "Large", "12 feet");
  assert.equal(E.sizeByLength(5).name, "Enormous", "15 feet");
  assert.equal(E.sizeByLength(6.6).name, "Enormous", "20 feet: still 'up to 20'");
  assert.equal(E.sizeByLength(8).name, "Monstrous", "24 feet");
  assert.equal(E.sizeByLength(0), null);
  assert.equal(E.sizeByLength("x"), null);
  assert.deepEqual(E.SIZES.map((s) => s.mod), [-30, -20, -10, 0, 20, 40, 60]);
});

test("vehicleSize: the Dwarfs book's lengths; any other vehicle Large (Enemy in Shadows Companion)", () => {
  const g = E.vehicleSize("Gundrik's Gyrocopter / Gyrocopter");
  assert.deepEqual([g.name, g.mod, g.yards], ["Enormous", 40, 5]);
  assert.match(g.why, /Gyrocopter, 5 yards long \(Dwarfs\)/);
  assert.deepEqual([E.vehicleSize("zz NPC Gyrobomber").name, E.vehicleSize("zz NPC Gyrobomber").yards], ["Monstrous", 8]);
  assert.equal(E.vehicleSize("War Balloon").mod, 60);
  assert.equal(E.vehicleSize("Airship (Large)").yards, 45);
  assert.equal(E.vehicleSize("Medium Airship").yards, 30);
  assert.equal(E.vehicleSize("The Sky Wolf / Airship").yards, 15, "an airship of no named size: the smallest the book gives");
  assert.equal(E.vehicleSize("Ironclad").name, "Monstrous");
  assert.equal(E.vehicleSize("Earth Borer Cab").yards, 8);
  const cart = E.vehicleSize("Light Wagon");
  assert.deepEqual([cart.name, cart.mod, cart.yards], ["Large", 20, null]);
  assert.match(cart.why, /most vehicles are Large targets \(Enemy in Shadows Companion\)/);
});

test("sizeLine: the system's own size line on a test's card", () => {
  assert.deepEqual(E.sizeLine("<p>&#8226; Shooting at a Tiny target. (-30 Modifier)<br>&#8226; Range - Short Range (+20 Modifier)</p>"),
    { name: "Tiny", mod: -30, text: "Shooting at a Tiny target. (-30 Modifier)", label: "Shooting at a Tiny target." });
  assert.equal(E.sizeLine("Shooting at an Enormous target (+40 Modifier)").mod, 40);
  assert.equal(E.sizeLine("Range - Short Range (+20 Modifier)"), null);
  assert.equal(E.sizeLine(undefined), null);
});

test("vehicleShot: the books' size in place of what the system gave, and its line", () => {
  const s = E.vehicleShot({ name: "Gyrocopter", had: -30 });
  assert.equal(s.n, 70, "+40 in place of -30");
  assert.equal(s.mod, 40);
  assert.equal(s.label, "Shooting at an Enormous target: Gyrocopter, 5 yards long (Dwarfs), Core p. 162");
  assert.equal(E.vehicleShot({ name: "Gyrocopter" }).n, 40, "the system gave none");
  assert.equal(E.vehicleShot({ name: "Coach", had: -30 }).label, "Shooting at a Large target: most vehicles are Large targets (Enemy in Shadows Companion)");
});

test("armsOf: a Gyrocopter's Steam Gun, a Gyrobomber's Clattergun; the others none by code", () => {
  assert.deepEqual(E.armsOf("Gundrik's Gyrocopter / Gyrocopter"), ["Steam Gun"]);
  assert.deepEqual(E.armsOf("zz NPC Gyrobomber / Gyrobomber"), ["Clattergun"]);
  assert.deepEqual(E.armsOf("War Balloon"), []);
  assert.deepEqual(E.armsOf("Airship (Small)"), []);
  assert.deepEqual(E.armsMissing("Gyrocopter", ["Steam Gun"]), [], "already on its sheet");
  assert.deepEqual(E.armsMissing("Gyrocopter", ["steam gun "]), [], "by name, as typed");
  assert.deepEqual(E.armsMissing("Gyrocopter", ["Brimstone Gun"]), [], "a sheet with a weapon of its own is left as it is (a variant's Brimstone Gun)");
  assert.deepEqual(E.armsMissing("Gyrocopter", []), ["Steam Gun"]);
  assert.match(E.S.armed("Gyrocopter", ["Steam Gun"]), /^Gyrocopter carries its Steam Gun \(Dwarfs\)/);
});

test("bookCraft: a vehicle's names one at a time, its sheet's first; the first that names a Dwarfs craft wins", () => {
  assert.equal(E.bookCraft("War Balloon / Gyrocopter Hunter")[2], "War Balloon");
  assert.equal(E.bookCraft(["Gyrobomber", "Gyrocopter"])[2], "Gyrobomber");
  assert.equal(E.bookCraft("Cart / Coach"), null);
  assert.equal(E.vehicleSize("War Balloon / Gyrocopter Hunter").name, "Monstrous");
  assert.deepEqual(E.armsOf("War Balloon / Gyrocopter Hunter"), [], "no Steam Gun on a balloon");
  assert.deepEqual(E.armsOf("Gundrik's Gyrocopter / Gyrocopter"), ["Steam Gun"]);
});
