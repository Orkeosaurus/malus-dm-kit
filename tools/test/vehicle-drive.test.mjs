// Tests for driving on land, the pure half (driven vehicles #131, Build 1): malus-narrator/vehicle-drive.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as V from "../../dm-kit/voice/foundry-module/malus-narrator/vehicle-drive.js";

const S = 100;
const box = (x, y, w, h) => ({ x: x * S, y: y * S, w: w * S, h: h * S });
const sq = (b) => [b.x / S, b.y / S, b.w / S, b.h / S];
const light = V.vehicleOf("Light Wagon"), cart = V.vehicleOf("Cart"), chair = V.vehicleOf("Chair"), heavy = V.vehicleOf("Heavy Wagon");

test("the nine land vehicles by their sheet's name, and nothing else", () => {
  assert.deepEqual(V.VEHICLES.map((v) => v.name).sort(), ["Cart", "Chair", "Coach", "Handcart", "Heavy Wagon", "Large Litter", "Light Wagon", "Medium Wagon", "Small Litter"]);
  assert.equal(V.vehicleOf("light wagon").name, "Light Wagon");
  assert.equal(V.vehicleOf("Lambert's Light Wagon").name, "Light Wagon", "a player's own, by the name code gave it");
  assert.equal(V.vehicleOf("Carts")?.name, "Cart", "the price list's plural");
  assert.equal(V.vehicleOf("Handcart").name, "Handcart", "never a Cart");
  assert.equal(V.vehicleOf("Coachman"), null);
  assert.equal(V.vehicleOf("Gyrocopter"), null);
  assert.equal(V.vehicleOf(""), null);
  // Enemy in Shadows Companion, "Vehicles of the Empire": who pulls, and how many
  assert.deepEqual([cart.pull, cart.min, cart.max], ["animals", 1, 1]);
  assert.deepEqual([heavy.pull, heavy.min, heavy.max], ["animals", 2, 8]);
  assert.deepEqual([chair.pull, chair.min, chair.max], ["people", 2, 2]);
  assert.deepEqual([light.w, light.l], [2, 3]);
});

test("a vehicle's box by the way it faces, and turned about its middle without creeping", () => {
  assert.deepEqual(V.sizeFor(light, "n"), { w: 2, l: 3, width: 2, height: 3 });
  assert.deepEqual(V.sizeFor(light, "e"), { w: 2, l: 3, width: 3, height: 2 });
  const e = box(5, 5, 3, 2);
  const n = V.turned(e, light, "n", { S });
  assert.deepEqual(sq(n), [5, 4, 2, 3]);
  assert.deepEqual(sq(V.turned(n, light, "e", { S })), [5, 5, 3, 2], "back where it was: no drift");
  assert.deepEqual(sq(V.turned(box(5, 5, 2, 4), heavy, "e", { S })), [4, 6, 4, 2]);
});

test("which way it faces: the way its last leg went, a diagonal keeping the way it had where it can", () => {
  const leg = (dx, dy, was) => V.headingOf({ x: 0, y: 0 }, { x: dx, y: dy }, was);
  assert.equal(leg(300, 0, "n"), "e");
  assert.equal(leg(-300, 100, "n"), "w");
  assert.equal(leg(0, -100, "e"), "n");
  assert.equal(leg(100, 200, "e"), "s");
  assert.equal(leg(200, 200, "e"), "e", "south east: it was going east");
  assert.equal(leg(200, 200, "s"), "s");
  assert.equal(leg(-200, -200, "e"), "n", "a quarter turn before a half one");
  assert.equal(leg(0, 0, "w"), "w");
  assert.equal(leg(0, 0, null), "n");
  // a path: only its corners count, the last one that goes anywhere
  assert.equal(V.headingAlong([{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: -300 }], "n"), "n");
  assert.equal(V.headingAlong([{ x: 0, y: 0 }, { x: 400, y: 100 }, { x: 400, y: 100 }], "n"), "e");
});

test("the team's places: pairs from the vehicle outward, an odd last one in the middle, swinging with the heading", () => {
  const e = box(5, 5, 3, 2);   // facing east: its front is at x 8
  assert.deepEqual(V.teamPlaces({ box: e, face: "e", count: 4, S }).map(sq), [[8, 5, 2, 1], [8, 6, 2, 1], [10, 5, 2, 1], [10, 6, 2, 1]]);
  assert.deepEqual(V.teamPlaces({ box: e, face: "e", count: 1, S }).map(sq), [[8, 5.5, 2, 1]]);
  assert.deepEqual(V.teamPlaces({ box: e, face: "e", count: 3, S }).map(sq)[2], [10, 5.5, 2, 1]);
  assert.deepEqual(V.teamPlaces({ box: e, face: "w", count: 2, S }).map(sq), [[3, 6, 2, 1], [3, 5, 2, 1]], "the left horse stays the left horse");
  const n = box(5, 5, 2, 3);
  assert.deepEqual(V.teamPlaces({ box: n, face: "n", count: 2, S }).map(sq), [[5, 3, 1, 2], [6, 3, 1, 2]]);
  assert.deepEqual(V.teamPlaces({ box: n, face: "s", count: 2, S }).map(sq), [[6, 8, 1, 2], [5, 8, 1, 2]]);
  assert.equal(V.teamPlaces({ box: n, face: "n", count: 0, S }).length, 0);
});

test("the handles: front, then behind, by turns", () => {
  const c = box(5, 5, 1, 1);
  assert.deepEqual(V.handlePlaces({ box: c, face: "e", count: 2, S }).map(sq), [[6, 5, 1, 1], [4, 5, 1, 1]]);
  const big = box(5, 5, 2, 2);   // a large litter, four bearers
  assert.deepEqual(V.handlePlaces({ box: big, face: "n", count: 4, S }).map(sq), [[5, 4, 1, 1], [5, 7, 1, 1], [6, 4, 1, 1], [6, 7, 1, 1]]);
  assert.deepEqual(V.handlePlaces({ box: c, face: "s", count: 1, S }).map(sq), [[5, 6, 1, 1]]);
});

test("everyone keeps their seat through a turn", () => {
  const size = { w: S, h: S }, E = { w: 3 * S, h: 2 * S, face: "e" }, N = { w: 2 * S, h: 3 * S, face: "n" }, W = { ...E, face: "w" }, So = { ...N, face: "s" };
  const frontLeft = { dx: 2 * S, dy: 0 };          // facing east: the front is the east edge, the left the north one
  assert.deepEqual(V.seatTurned(frontLeft, size, E, N), { dx: 0, dy: 0 });
  assert.deepEqual(V.seatTurned(frontLeft, size, E, W), { dx: 0, dy: S });
  assert.deepEqual(V.seatTurned(frontLeft, size, E, So), { dx: S, dy: 2 * S });
  const backRight = { dx: 0, dy: S };
  assert.deepEqual(V.seatTurned(backRight, size, E, N), { dx: S, dy: 2 * S });
  assert.deepEqual(V.seatTurned(V.seatTurned(backRight, size, E, N), size, N, E), backRight);
  assert.deepEqual(V.seatTurned(backRight, size, E, E), backRight);
});

test("a picture somebody chose themselves: its own way of pointing, and the same size on its side", () => {
  const up = V.pictureAt("worlds/malus/my-cart.webp", "n"), own = { x: 0.5, y: 0.5 };
  assert.deepEqual(V.artFor(light, "n", up), { rotation: 0, scale: 1, ...own });
  assert.deepEqual(V.artFor(light, "e", up), { rotation: 90, scale: 1.5, ...own });
  assert.deepEqual(V.artFor(light, "s", up), { rotation: 180, scale: 1, ...own });
  assert.deepEqual(V.artFor(light, "n", V.pictureAt("my-cart.webp", "s")), { rotation: 180, scale: 1, ...own }, "a picture whose shafts point down");
  assert.deepEqual(V.artFor(cart, "w", up), { rotation: 270, scale: 1, ...own });
  assert.equal(V.pictureAt(undefined, "x").points, "n");
});

// what Foundry draws: the largest size whose whole unturned picture fits the token's box, times the scale
const drawnSquares = (spec, face, pic) => {
  const art = V.artFor(spec, face, pic), box = V.sizeFor(spec, face), fits = Math.min(box.width / pic.at[0], box.height / pic.at[1]) * art.scale;
  return { art, body: [pic.at[0] * fits * pic.wide, pic.at[1] * fits * pic.long], ahead: pic.at[1] * fits * (1 - pic.mid) };
};
test("a known piece: its body fills the vehicle's squares whichever way it lies, its shafts reach out in front", () => {
  for (const spec of V.VEHICLES) {
    const pic = V.pictureOf(spec);
    for (const [face, rotation] of [["n", 180], ["e", 270], ["s", 0], ["w", 90]]) {
      const { art, body, ahead } = drawnSquares(spec, face, pic), full = [body[0] / spec.w, body[1] / spec.l];
      assert.equal(art.rotation, rotation, `${spec.name} facing ${face}: the picture points down`);
      assert.ok(Math.abs(Math.max(...full) - 1) < 0.01, `${spec.name} facing ${face}: its body is ${body} squares, not ${spec.w} by ${spec.l}`);
      if (spec.wheels) assert.ok(ahead > spec.l / 2 + 0.2, `${spec.name}: its shafts or pole lie past its front edge`);
      else assert.doesNotMatch(pic.img, /Cart|Wagon/, `${spec.name} is carried: no wheels under it`);
      assert.deepEqual([art.x, art.y], [0.5, pic.mid]);
    }
  }
});
test("a picture is known by its file, written as an address or not; a sheet made before keeps the coal cart, turned right", () => {
  const coal = "assets/fa-free/!Core_Settlements/Vehicles/Carts_and_Wagons/Filled/Cart_Wood_Ashen_Filled_A1_2x3.webp";
  assert.equal(V.pictureAt(coal, "n").points, "s");
  assert.equal(V.pictureAt(encodeURIComponent(coal).replaceAll("%2F", "/"), "n").points, "s");
  assert.equal(V.pictureAt(V.pictureOf(light).img), V.pictureOf(light));
});

test("the whole length finds room, or what is in the way is named", () => {
  const from = box(2, 5, 3, 2), east = [{ x: 200, y: 500 }, { x: 1000, y: 500 }];
  const bounds = box(0, 0, 40, 40);
  const ask = (more = {}) => V.roomFor({ box: from, spec: light, face: "e", path: east, team: 2, S, bounds, ...more });
  assert.deepEqual(ask(), { ok: true, face: "e", box: box(10, 5, 3, 2) });
  // a wall across the road: the team would go through it even where the wagon's own middle stops short
  const wall = { c: [1400, 0, 1400, 2000], move: 20 };
  const no = ask({ walls: [wall] });
  assert.equal(no.ok, false);
  assert.equal(no.by.kind, "wall");
  assert.equal(ask({ walls: [{ ...wall, door: 1, ds: 1 }] }).ok, true, "an open gate");
  assert.equal(ask({ walls: [{ ...wall, move: 0 }] }).ok, true, "a wall that stops no feet");
  assert.equal(ask({ walls: [{ c: [0, 500, 4000, 500], move: 20 }] }).ok, true, "a hedge along the road is not in the way");
  // a token on the squares it would end on is in the way; one it only passes is not, unless it is something big
  const man = { name: "Old Man", box: box(13, 5, 1, 1) }, passed = { name: "Dog", box: box(7, 6, 1, 1) };
  assert.deepEqual(ask({ tokens: [man] }).by, { kind: "token", name: "Old Man" });
  assert.equal(ask({ tokens: [passed] }).ok, true);
  assert.deepEqual(ask({ tokens: [{ name: "Coach", box: box(7, 5, 3, 2), solid: true }] }).by, { kind: "token", name: "Coach" });
  // the map's edge
  assert.equal(ask({ bounds: box(0, 0, 14, 40) }).by.kind, "edge");
  // round a corner: the wagon and its team swing, and the swing needs room too
  const corner = [{ x: 200, y: 500 }, { x: 1000, y: 500 }, { x: 1000, y: 1200 }];
  const turn = V.roomFor({ box: from, spec: light, face: "e", path: corner, team: 2, S, bounds });
  assert.equal(turn.ok, true);
  assert.equal(turn.face, "s");
  assert.deepEqual([turn.box.w, turn.box.h], [200, 300]);
  // a gap one square wide: a pair does not fit it, a single cart horse's cart (2 wide) neither
  const gap = [{ c: [900, 0, 900, 500], move: 20 }, { c: [900, 600, 900, 2000], move: 20 }];
  assert.equal(ask({ walls: gap }).ok, false);
  assert.equal(V.roomFor({ box: box(2, 5, 1, 1), spec: chair, face: "e", path: [{ x: 200, y: 500 }, { x: 1200, y: 500 }], hands: 2, S, bounds, walls: gap }).ok, true, "a chair and its bearers go through");
  assert.match(V.wayLine("Lambert's Light Wagon", { kind: "wall" }), /wall|obstacle/i);
  assert.match(V.wayLine("Coach", { kind: "token", name: "Old Man" }), /Old Man/);
});

test("the pace from the drag's length: walk 2 x M, trot 3 x M, run 4 x M; people only walk", () => {
  const p = V.pacesOf({ walk: 10, run: 20 });
  assert.deepEqual(p, { walk: 10, trot: 15, run: 20 });
  assert.equal(V.paceFor(8, p), "walk");
  assert.equal(V.paceFor(10.04, p), "walk", "a rounding crumb");
  assert.equal(V.paceFor(12, p), "trot");
  assert.equal(V.paceFor(20, p), "run");
  assert.equal(V.paceFor(22, p), null);
  assert.equal(V.paceFor(0, p), null);
  assert.deepEqual(V.pacesOf({ walk: 8, run: 16 }, { people: true }), { walk: 8 });
  assert.equal(V.paceFor(12, V.pacesOf({ walk: 8, run: 16 }, { people: true })), null);
  assert.deepEqual(V.pacesOf({ walk: 10, run: 20 }, { harm: "damaged" }), { walk: 10 }, "Damaged: a walk at most");
  assert.deepEqual(V.pacesOf({ walk: 10, run: 20 }, { harm: "broken" }), {});
  assert.equal(V.paceWords("Coach", p), "Coach: walk 10, trot 15, run 20 yards a Round");
  assert.equal(V.paceWords("Chair", { walk: 8 }), "Chair: walk 8 yards a Round");
  // table rule (Dustin, answer 5): a Walk or a Trot is the driver's Move, a Run their Move and Action
  assert.equal(V.spends("trot"), "Move");
  assert.equal(V.spends("run"), "Move and Action");
  // the slowest of the team sets it
  assert.deepEqual(V.slowest([{ name: "A", walk: 16, run: 32 }, { name: "B", walk: 10, run: 20 }]).name, "B");
  assert.equal(V.slowest([]), null);
});

test("when a Drive test is owed: no Drive in a fight, a Run always, a Round once", () => {
  assert.equal(V.driveTest({ fight: true, pace: "walk", skilled: true }), null);
  assert.equal(V.driveTest({ fight: true, pace: "trot", skilled: false }).why, "no Drive");
  assert.equal(V.driveTest({ fight: true, pace: "run", skilled: true }).why, "a Run");
  assert.equal(V.driveTest({ fight: true, pace: "run", skilled: false }).why, "a Run");
  assert.equal(V.driveTest({ fight: true, pace: "walk", skilled: false, done: "no Drive" }), null, "one a Round");
  assert.equal(V.driveTest({ fight: true, pace: "run", skilled: false, done: "no Drive" }).why, "a Run", "the walk became a Run");
  assert.equal(V.driveTest({ fight: false, pace: "walk", skilled: false }), null, "outside a fight the DM asks when it matters");
  assert.equal(V.driveTest({ fight: true, pace: "walk", skilled: false, people: true }), null, "nobody drives a chair");
});

test("the load: goods and people at 6 Enc each, a tenth over costs a Success Level, in words people use", () => {
  assert.deepEqual(V.loadOf({ goods: 68, people: 2, carries: 100 }), { load: 80, carries: 100, room: 20, penalty: 0 });
  assert.equal(V.loadOf({ goods: 90, people: 4, carries: 30 }).penalty, -28);
  assert.equal(V.loadOf({ goods: 32, people: 0, carries: 30 }).penalty, 0, "less than a tenth over");
  assert.equal(V.loadOf({ goods: 33, people: 0, carries: 30 }).penalty, -1);
  assert.equal(V.loadOf({ goods: 5, people: 0, carries: 0 }).penalty, 0, "a sheet with no Carries: nothing to go by");
  assert.equal(V.loadWords(V.loadOf({ goods: 68, people: 2, carries: 100 })), "80 of 100 Enc, 4 people more would strain it");
  assert.equal(V.loadWords(V.loadOf({ goods: 78, people: 2, carries: 100 })), "90 of 100 Enc, 2 people more would strain it");
  assert.equal(V.loadWords(V.loadOf({ goods: 100, people: 0, carries: 100 })), "100 of 100 Enc, one person more would strain it");
  assert.equal(V.loadWords(V.loadOf({ goods: 105, people: 0, carries: 100 })), "105 of 100 Enc: strained, no penalty yet");
  assert.equal(V.loadWords(V.loadOf({ goods: 125, people: 0, carries: 100 })), "125 of 100 Enc: overloaded, -2 SL on Drive");
});

test("the team's share: a tenth of the vehicle and all in it, evenly", () => {
  assert.equal(V.shareOf({ own: 30, load: 30, count: 2 }), 3);
  assert.equal(V.shareOf({ own: 75, load: 100, count: 4 }), 4.4);
  assert.equal(V.shareOf({ own: 10, load: 0, count: 0 }), 0);
});

test("a Run on the road: a test a mile, ten harder each, stopped by the first failure", () => {
  assert.deepEqual([1, 2, 3, 4].map(V.runModifier), [0, -10, -20, -30]);
  // the animals' Endurance after the driver's failure (EiS, Vehicle Speeds)
  assert.deepEqual(V.runEndurance({ passed: true, sl: 1 }), { fatigued: 0, wounds: false });
  assert.deepEqual(V.runEndurance({ passed: false, sl: -1 }), { fatigued: 1, wounds: false });
  assert.deepEqual(V.runEndurance({ passed: false, sl: -4 }), { fatigued: 2, wounds: false });
  assert.deepEqual(V.runEndurance({ passed: false, sl: -6 }), { fatigued: 2, wounds: true });
  assert.deepEqual(V.runEndurance({ passed: false, sl: -2, roll: 66 }), { fatigued: 2, wounds: true }, "a Fumble is an Astounding Failure (table rule 11-28)");
});

test("the Vehicle Mishap table's four rows and what each leaves on the sheet", () => {
  assert.deepEqual(V.mishapOf("Out of Control! By some mischance, the reins break"), { key: "control", name: "Out of Control" });
  assert.deepEqual(V.mishapOf("<p><b>Damaged</b>: Something vital is damaged"), { key: "damaged", name: "Damaged", harm: "damaged" });
  assert.deepEqual(V.mishapOf("Broken"), { key: "broken", name: "Broken", harm: "broken" });
  assert.deepEqual(V.mishapOf("Crash! The vehicle collides with something at speed."), { key: "crash", name: "Crash", harm: "crashed" });
  assert.equal(V.mishapOf("nothing of the kind"), null);
  // faster than a walk, Broken is a Crash instead
  assert.equal(V.mishapOf("Broken", { fast: true }).key, "crash");
  assert.equal(V.mishapOf("Damaged", { fast: true }).key, "damaged");
});

test("a Stage by road: when a Drive test is owed", () => {
  const ask = (m) => V.stageTest({ skilled: true, road: "good", weather: "Fair", ...m });
  assert.equal(ask({}), null);
  assert.equal(ask({ weather: "Dry" }), null);
  assert.equal(ask({ skilled: false }).why, "no Drive");
  assert.equal(ask({ road: "bad" }).why, "a bad road");
  for (const w of ["Rain", "Downpour", "Snow", "Blizzard"]) assert.match(ask({ weather: w }).why, new RegExp(w, "i"));
  assert.equal(ask({ people: true, skilled: false }), null, "nobody drives a litter");
  assert.equal(ask({ road: "bad", weather: "Snow", skilled: false }).why, "no Drive, a bad road, snow", "one test, with every reason");
});

test("a journey by it: who sets the pace, and when the Stages halve", () => {
  assert.deepEqual(V.journeyOf({ by: "Light Wagon", animals: [{ name: "Draught Horse", move: 5 }, { name: "Mule", move: 7 }] }), { move: 5, who: "Draught Horse", halve: false });
  assert.deepEqual(V.journeyOf({ by: "Coach", animals: [{ name: "Riding Horse", move: 8 }] }), { move: 8, who: "Riding Horse", halve: true });
  assert.deepEqual(V.journeyOf({ by: "Coach", animals: [{ name: "Riding Horse", move: 8 }], beside: [{ who: "Dieter", move: 4, on: null }] }), { move: 4, who: "Dieter on foot", halve: false }, "someone walks beside it");
  assert.equal(V.journeyOf({ by: "Cart", animals: [] }), null, "nothing pulls it");
});

test("mending: an hour each, 1d10 and the SL back, never less than nothing and never past whole", () => {
  assert.deepEqual(V.mended({ die: 6, sl: 2, wounds: 20, max: 35 }), { back: 8, wounds: 28 });
  assert.deepEqual(V.mended({ die: 9, sl: 3, wounds: 30, max: 35 }), { back: 5, wounds: 35 });
  assert.deepEqual(V.mended({ die: 1, sl: 0, wounds: 35, max: 35 }), { back: 0, wounds: 35 });
  assert.equal(V.mendingWhat("mending Lambert's Light Wagon"), "Lambert's Light Wagon");
  assert.equal(V.mendingWhat("mending the Coach"), "Coach");
  assert.equal(V.mendingWhat("mending"), "");
  assert.equal(V.mendingWhat("climbing the wall"), null);
});

test("cast's team in words", () => {
  assert.deepEqual(V.teamWords("4 Draught Horse"), [{ name: "Draught Horse", n: 4 }]);
  assert.deepEqual(V.teamWords("2 Draught Horses"), [{ name: "Draught Horse", n: 2 }]);
  assert.deepEqual(V.teamWords("Mule"), [{ name: "Mule", n: 1 }]);
  assert.deepEqual(V.teamWords(["2 Mules", "Pony"]), [{ name: "Mule", n: 2 }, { name: "Pony", n: 1 }]);
  assert.deepEqual(V.teamWords("2 Ponies, 1 Mule"), [{ name: "Pony", n: 2 }, { name: "Mule", n: 1 }]);
  assert.deepEqual(V.teamWords(""), []);
});

test("the owner's state: with the party or left, kept across maps", () => {
  assert.equal(V.stateOf({}).state, "with");
  assert.equal(V.stateOf({ state: "left", place: "at the Inn" }).place, "at the Inn");
  assert.deepEqual(V.stateOf({ team: ["a", "a", "b"], aboard: ["p"] }).team, ["a", "b"]);
  assert.equal(V.stateOf({ harm: "sideways" }).harm, null);
});

test("the panel's buttons for one player's character", () => {
  const names = (o) => V.buttons(o).map((b) => b.label);
  const v = { id: "v1", name: "Light Wagon", sheet: "Light Wagon", people: false, beside: true, aboard: false, reins: null, mine: true, state: "with", here: true };
  assert.deepEqual(names({ vehicles: [v] }), ["Board Light Wagon", "Leave Light Wagon"]);
  assert.deepEqual(names({ vehicles: [{ ...v, mine: false }] }), ["Board Light Wagon"]);
  assert.deepEqual(names({ vehicles: [{ ...v, aboard: true, mine: false }] }), ["Get off Light Wagon", "Take the reins"]);
  assert.deepEqual(names({ vehicles: [{ ...v, aboard: true, reins: "me", mine: false }] }), ["Get off Light Wagon", "Let go"]);
  assert.deepEqual(names({ vehicles: [{ ...v, aboard: true, reins: "other", mine: false }] }), ["Get off Light Wagon"]);
  assert.ok(names({ vehicles: [{ ...v, mine: false, hitch: [{ id: "a1", name: "Bess" }] }] }).includes("Hitch Bess"));
  assert.ok(names({ vehicles: [{ ...v, mine: false, team: [{ id: "a1", name: "Bess", mine: true }] }] }).includes("Unhitch Bess"));
  assert.ok(names({ vehicles: [{ ...v, mine: false, fight: true, team: [{ id: "a1", name: "Bess", mine: true }] }] }).includes("Cut Bess loose"));
  assert.ok(!names({ vehicles: [{ ...v, mine: false, fight: true, hitch: [{ id: "a1", name: "Bess" }] }] }).includes("Hitch Bess"), "no hitching in a turn of a fight");
  const c = { ...v, name: "Chair", sheet: "Chair", people: true, mine: false };
  assert.deepEqual(names({ vehicles: [c] }), ["Board Chair", "Take the handles"]);
  assert.deepEqual(names({ vehicles: [{ ...c, hands: true }] }), ["Let go of the handles"]);
  assert.deepEqual(names({ vehicles: [{ ...v, beside: false, state: "left", here: false }] }), ["Bring Light Wagon"]);
  assert.deepEqual(names({ vehicles: [{ ...v, beside: false, here: false }] }), ["Bring Light Wagon", "Leave Light Wagon"], "with the party, but it found no room on this map");
  assert.deepEqual(names({ vehicles: [{ ...v, beside: false, mine: false }] }), []);
  // goods: beside it or aboard, with something to move
  const g = V.buttons({ vehicles: [{ ...v, mine: false, goods: [{ id: "i1", name: "Rope", n: 1 }], own: [{ id: "i2", name: "Ale", n: 6 }] }] });
  assert.deepEqual(g.filter((b) => ["load", "takeout"].includes(b.op)).map((b) => [b.op, b.options.length]), [["load", 1], ["takeout", 1]]);
});

test("a mishap row that is only a link is read by its roll; a public coach by its words", () => {
  const key = (roll) => V.mishapOf("@UUID[x]", { roll })?.key;
  assert.deepEqual([1, 50, 51, 79, 80, 95, 96, 100].map(key), ["control", "control", "damaged", "damaged", "broken", "broken", "crash", "crash"]);
  assert.equal(V.mishapOf("Broken", { roll: 3, fast: true }).key, "crash", "the words count before the roll");
  assert.equal(V.mishapOf("something else"), null);
  for (const by of ["coach", "a public coach", "the stage coach", "hired coach"]) assert.ok(V.publicCoach(by), by);
  for (const by of ["Gundrik's Coach", "Coach 2", "cart", ""]) assert.ok(!V.publicCoach(by), by);
});
