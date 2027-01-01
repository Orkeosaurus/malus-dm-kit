// Tests for the pure half of owning and riding a mount (mounts and skycraft #111, Build 1; brief
// project-files/briefs/mounts.md): dm-kit/voice/foundry-module/malus-narrator/mount-engine.js.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/mount-engine.js";

const INDEX = [
  { pack: "wfrp4e-core.actors", id: "c1", name: "Horse", type: "creature" },
  { pack: "wfrp4e-core.actors", id: "c2", name: "Dog", type: "creature" },
  { pack: "wfrp4e-eis.actors", id: "e1", name: "Riding Horse", type: "creature" },
  { pack: "wfrp4e-eis.actors", id: "e2", name: "Mule", type: "creature" },
  { pack: "wfrp4e-eis.actors", id: "e3", name: "Dog", type: "creature" },
  { pack: "wfrp4e-eis.actors", id: "e4", name: "Donkey", type: "creature" },
  { pack: "wfrp4e-eis.actors", id: "e5", name: "Light Warhorse", type: "creature" },
  { pack: "wfrp4e-up-in-arms.actors", id: "u1", name: "Riding Horse", type: "creature" },
  { pack: "wfrp4e-up-in-arms.actors", id: "u2", name: "Destrier", type: "creature" },
  { pack: "wfrp4e-up-in-arms.actors", id: "u3", name: "Destrier Rider", type: "npc" },
  { pack: "some-other.actors", id: "x1", name: "Pony", type: "creature" },
];

test("an animal is made from its owned sheet by name: Enemy in Shadows first, Up in Arms for the Destrier, Core last", () => {
  assert.equal(E.sheetFor("Riding Horse", INDEX).id, "e1");
  assert.equal(E.sheetFor("riding  horse", INDEX).id, "e1", "case and spaces do not matter");
  assert.equal(E.sheetFor("Destrier", INDEX).id, "u2");
  assert.equal(E.sheetFor("Horse", INDEX).id, "c1");
  assert.equal(E.sheetFor("Hunting Dog", INDEX).id, "e3", "Core's Hunting Dog is Enemy in Shadows' Dog");
  assert.equal(E.sheetFor("Donkey or Mule", INDEX).id, "e4");
  assert.equal(E.sheetFor("Pony", INDEX), null, "only the owned books' packs count");
  assert.equal(E.sheetFor("Saddle and Harness", INDEX), null);
  assert.equal(E.sheetFor("", INDEX), null);
});

test("a thing bought is an animal when it is a container or a trapping with a sheet; a look-alike with none is refused", () => {
  assert.equal(E.animalOf({ name: "Riding Horse", type: "container" }, INDEX).id, "e1");
  assert.equal(E.animalOf({ name: "Mule", type: "trapping" }, INDEX).id, "e2");
  assert.equal(E.animalOf({ name: "Riding Horse", type: "weapon" }, INDEX), null);
  assert.equal(E.animalOf({ name: "Saddle and Harness", type: "trapping" }, INDEX), null);
  assert.ok(E.looksAnimal({ name: "Draught Horse", type: "container" }), "an animal with no sheet here: refused with a line");
  assert.ok(!E.looksAnimal({ name: "Saddle and Harness", type: "trapping" }));
  assert.ok(!E.looksAnimal({ name: "Horse Feed", type: "trapping" }));
  assert.ok(!E.looksAnimal({ name: "Lantern", type: "trapping" }));
  assert.deepEqual(E.nearSheets("Draught Horse", INDEX).sort(), ["Horse", "Light Warhorse", "Riding Horse"].sort());
});

test("its name is the PC's first name and the sheet's, and a four-legged one takes the quadruped table", () => {
  assert.equal(E.animalName("Gundrik Gimlisnev", "Pony"), "Gundrik's Pony");
  assert.equal(E.animalName("Miri Starling (Tutorial)", "Riding Horse"), "Miri's Riding Horse");
  for (const n of ["Riding Horse", "Mule", "Destrier", "Light Warhorse", "Dog", "War Boar", "Giant Wolf", "Demigryph Mount", "Ox"]) assert.ok(E.fourLegged(n), n);
  for (const n of ["Giant Spider", "Pegasus", "Griffon", "Hopping Squig"]) assert.ok(!E.fourLegged(n), n);
  assert.equal(E.QUADRUPED, "quadruped");
});

test("a mount is never smaller than its rider; a fall from it is 2 yards and 1 more a size step above Average", () => {
  assert.ok(E.mayRide("avg", "lrg"));
  assert.ok(E.mayRide("sml", "sml"));
  assert.ok(!E.mayRide("avg", "sml"));
  assert.equal(E.fallYards("lrg"), 3);
  assert.equal(E.fallYards("avg"), 2);
  assert.equal(E.fallYards("sml"), 2);
  assert.equal(E.fallYards("enor"), 4);
});

test("the seat is the system's own: the mount at the rider's corner, a quarter square in when both are one size", () => {
  assert.deepEqual(E.seat({ x: 200, y: 300 }, false, 100), { x: 200, y: 300 });
  assert.deepEqual(E.seat({ x: 200, y: 300 }, true, 100), { x: 225, y: 325 });
  assert.ok(E.inPlace({ x: 200, y: 300 }, { x: 200, y: 300 }, false, 100));
  assert.ok(E.inPlace({ x: 200, y: 300 }, { x: 225, y: 325 }, false, 100), "the system's quarter step counts as in place");
  assert.ok(!E.inPlace({ x: 200, y: 300 }, { x: 300, y: 300 }, false, 100));
});

test("the carry: the mount follows its rider, and a moved mount brings its rider to its corner", () => {
  const S = 100;
  assert.deepEqual(E.carry({ moved: "rider", rider: { x: 600, y: 200 }, mount: { x: 200, y: 200 }, sameSize: false, S }), [{ who: "mount", x: 600, y: 200 }]);
  assert.deepEqual(E.carry({ moved: "rider", rider: { x: 600, y: 200 }, mount: { x: 200, y: 200 }, sameSize: true, S }), [{ who: "mount", x: 625, y: 225 }]);
  assert.deepEqual(E.carry({ moved: "mount", rider: { x: 200, y: 200 }, mount: { x: 400, y: 200 }, sameSize: false, S }), [{ who: "rider", x: 400, y: 200 }]);
  assert.deepEqual(E.carry({ moved: "mount", rider: { x: 200, y: 200 }, mount: { x: 400, y: 200 }, sameSize: true, S }),
    [{ who: "rider", x: 375, y: 175 }], "one size: the mount stays where it was dropped, the rider a quarter square up and left of it");
  assert.deepEqual(E.carry({ moved: "mount", rider: { x: 375, y: 175 }, mount: { x: 400, y: 200 }, sameSize: true, S }), [], "then in place: no second step");
  assert.deepEqual(E.carry({ moved: "rider", rider: { x: 600, y: 200 }, mount: { x: 600, y: 200 }, sameSize: false, S }), [], "in place: nothing (no loop)");
  assert.deepEqual(E.carry({ moved: "mount", rider: { x: 600, y: 200 }, mount: { x: 625, y: 225 }, sameSize: true, S }), []);
});

test("settle: a pair in place but a few pixels apart puts the mount exactly on the seat; never the rider", () => {
  const S = 100;
  assert.deepEqual(E.settle({ rider: { x: 600, y: 400 }, mount: { x: 604, y: 400 }, sameSize: false, S }), { who: "mount", x: 600, y: 400 });
  assert.deepEqual(E.settle({ rider: { x: 600, y: 400 }, mount: { x: 600, y: 400 }, sameSize: true, S }), { who: "mount", x: 625, y: 425 },
    "one size, the HUD's place (the rider on the mount's corner): the mount to the system's seat");
  assert.equal(E.settle({ rider: { x: 600, y: 400 }, mount: { x: 600, y: 400 }, sameSize: false, S }), null, "exact: nothing");
  assert.equal(E.settle({ rider: { x: 600, y: 400 }, mount: { x: 200, y: 400 }, sameSize: false, S }), null, "apart: the carry's business");
});

test("beside: the squares round a token, nearest first; touching counts a corner", () => {
  const spots = E.besideSpots({ x: 200, y: 200, w: 200, h: 200 }, { w: 100, h: 100 }, 100, 1);
  assert.equal(spots.length, 12, "ring 1 round a 2x2 box: 12 squares");
  assert.ok(spots.every((p) => !E.overlaps({ ...p, w: 100, h: 100 }, { x: 200, y: 200, w: 200, h: 200 })));
  const d = (p) => Math.hypot(p.x + 50 - 300, p.y + 50 - 300);
  for (let i = 1; i < spots.length; i++) assert.ok(d(spots[i - 1]) <= d(spots[i]) + 1e-9, "nearest first");
  assert.equal(E.besideSpots({ x: 200, y: 200, w: 100, h: 100 }, { w: 100, h: 100 }, 100, 2).length, 8 + 16);
  assert.ok(E.touching({ x: 0, y: 0, w: 100, h: 100 }, { x: 100, y: 100, w: 200, h: 200 }, 100), "a diagonal corner touches");
  assert.ok(E.touching({ x: 0, y: 0, w: 100, h: 100 }, { x: 100, y: 0, w: 200, h: 200 }, 100));
  assert.ok(!E.touching({ x: 0, y: 0, w: 100, h: 100 }, { x: 200, y: 0, w: 200, h: 200 }, 100), "a square between: not beside");
});

test("getting off: the nearest free square, inside the map, on nobody, with no wall between", () => {
  const box = { x: 400, y: 400, w: 200, h: 200 }, size = { w: 100, h: 100 }, S = 100;
  const first = E.freeBeside({ box, size, S });
  assert.ok(first && !E.overlaps({ ...first, ...size }, box));
  // someone on the first spot: the next one
  const next = E.freeBeside({ box, size, S, taken: [{ ...first, ...size }] });
  assert.notDeepEqual(next, first);
  // a wall all along the left side: no spot to the left
  const walls = [{ c: [395, 0, 395, 1000], move: 20, door: 0, ds: 0 }];
  for (let i = 0; i < 6; i++) {
    const p = E.freeBeside({ box, size, S, walls, taken: [] });
    assert.ok(p.x >= 400, "never through the wall");
  }
  // an open door in that wall lets feet through; a closed one does not
  assert.ok(E.wallBetween({ x: 500, y: 500 }, { x: 350, y: 500 }, [{ c: [395, 0, 395, 1000], move: 20, door: 1, ds: 0 }]));
  assert.ok(!E.wallBetween({ x: 500, y: 500 }, { x: 350, y: 500 }, [{ c: [395, 0, 395, 1000], move: 20, door: 1, ds: 1 }]));
  assert.ok(!E.wallBetween({ x: 500, y: 500 }, { x: 350, y: 500 }, [{ c: [395, 0, 395, 1000], move: 0 }]), "a wall feet pass is no wall");
  // the map's edge
  const edge = E.freeBeside({ box: { x: 0, y: 0, w: 200, h: 200 }, size, S, bounds: { x: 0, y: 0, w: 1000, h: 1000 } });
  assert.ok(edge.x >= 0 && edge.y >= 0);
  assert.equal(E.freeBeside({ box, size, S, bounds: { x: 400, y: 400, w: 200, h: 200 } }), null, "no room at all: null");
});

test("an animal's state: led by default, its carer its owner, and the buttons a player sees", () => {
  assert.deepEqual(E.stateOf(null), { owner: null, state: "led", place: "", carer: "owner", item: null, space: "campaign", neglect: 0, made: 0 });
  assert.equal(E.stateOf({ state: "flying" }).state, "led");
  assert.equal(E.stateOf({ state: "left", place: "stabled at an inn", space: "sandbox" }).space, "sandbox");
  const horse = { id: "h", name: "Bess", state: "led", beside: true }, mule = { id: "m", name: "Mule", state: "left", place: "at the mill", beside: false };
  const ops = (b) => b.map((x) => `${x.op}:${x.id}`);
  assert.deepEqual(ops(E.buttons({ animals: [horse, mule] })), ["mount:h", "leave:h", "care:h", "lead:m", "care:m"]);
  assert.deepEqual(ops(E.buttons({ riding: horse, animals: [{ ...horse, state: "ridden" }, mule] })), ["dismount:h", "care:h", "lead:m", "care:m"]);
  assert.deepEqual(ops(E.buttons({ animals: [{ ...horse, beside: false }] })), ["leave:h", "care:h"], "not beside: no Mount");
  assert.deepEqual(ops(E.buttons({ animals: [horse], outdoors: false })), ["leave:h", "care:h"], "indoors: no Mount");
  assert.deepEqual(ops(E.buttons({ animals: [{ ...horse, dead: true }] })), []);
  assert.deepEqual(ops(E.buttons({ animals: [{ ...horse, rideable: false }] })), ["leave:h", "care:h"], "smaller than its PC (a dog): led, never Mount");
  assert.equal(E.stateOf({ state: "left", auto: true }).auto, true, "left by code at an indoor map");
  assert.equal(E.stateOf({ state: "left" }).auto, undefined);
  assert.match(E.buttons({ riding: horse })[0].title, /uses your Move/);
  assert.equal(E.leftPlace("  stabled at the Red Moon ", "the market"), "stabled at the Red Moon");
  assert.equal(E.leftPlace("the old mill", "the market"), "at the old mill");
  assert.equal(E.leftPlace("", "the market"), "at the market");
  assert.equal(E.leftPlace("", ""), "left behind");
});

test("a day's care by the book: the stable, an Animal Care advance, an onerous day's test, neglect", () => {
  assert.deepEqual(E.careOf({ carer: "stable" }), { kind: "stable" });
  assert.deepEqual(E.careOf({ carer: "owner", has: true }), { kind: "ok" });
  assert.deepEqual(E.careOf({ carer: "owner", has: true, hard: "challenging" }), { kind: "test", difficulty: "challenging" });
  assert.deepEqual(E.careOf({ carer: "Hans", has: true, hard: "average" }), { kind: "test", difficulty: "average" });
  assert.equal(E.careOf({ carer: "owner", has: false }).kind, "endurance");
  assert.equal(E.careOf({ carer: "nobody", has: true }).kind, "endurance");
  assert.equal(E.careOf({ carer: "owner", state: "left", has: true }).kind, "endurance", "left with nobody: neglected");
  assert.equal(E.careOf({ carer: "Hans", state: "left", has: true }).kind, "ok", "left with a hireling who cares for it");
  assert.deepEqual(E.careOf({ carer: "owner", state: "left", place: "stabled at the Red Moon" }), { kind: "stable" }, "a stabled animal is cared for by the stable");
  assert.deepEqual(E.careOf({ carer: "nobody", state: "left", place: "Stabled at the mill" }), { kind: "stable" });
  assert.equal(E.careOf({ carer: "owner", state: "led", place: "stabled at the Red Moon" }).kind, "endurance", "led again: the stable no longer has it");
  assert.deepEqual(E.careOf({ carer: "owner", state: "left", auto: true, has: true }), { kind: "ok" }, "waiting outside while its PC is indoors: its owner is close by");
  assert.deepEqual(E.neglectStep(0, true), { neglect: 0, fatigued: false, worse: false });
  assert.deepEqual(E.neglectStep(0, false), { neglect: 1, fatigued: true, worse: false }, "Fatigued on the first failure");
  assert.deepEqual(E.neglectStep(1, false), { neglect: 2, fatigued: false, worse: true }, "worse after");
});

test("the riding pace: walk 12 hours (an hour's pause gives TB more), trot TB, canter half TB; each pushed hour counted", () => {
  assert.equal(E.paceLimit("walk", 3), 12);
  assert.equal(E.paceLimit("walk", 3, 1), 15);
  assert.equal(E.paceLimit("trot", 3), 3);
  assert.equal(E.paceLimit("canter", 3), 1.5);
  assert.deepEqual(E.paceHours({ pace: "canter", hours: 3, tb: 3, move: 7 }), { pace: "canter", mph: 14, limit: 1.5, over: 2, miles: 42 });
  assert.equal(E.paceHours({ pace: "canter", hours: 1.5, tb: 3, move: 7 }).over, 0);
  assert.equal(E.paceHours({ pace: "trot", hours: 4, tb: 4, move: 8 }).over, 0);
  assert.equal(E.paceHours({ pace: "trot", hours: 4.5, tb: 4, move: 8 }).over, 1, "part of an hour past the limit is one pushed hour");
  assert.equal(E.paceHours({ pace: "gallop", hours: 2, tb: 3, move: 7 }).pace, "walk", "an unknown pace is a walk");
  assert.equal(E.paceHours({ pace: "walk", hours: 6, tb: 3, move: 7 }).miles, 42);
});

test("a pushed hour: Fatigued and the test; a failure another Fatigued and a mishap; past TB the animal collapses", () => {
  assert.deepEqual(E.pushHour({ fatigued: 0, tb: 3, passed: true }), { fatigued: 1, mishap: false, collapse: false });
  assert.deepEqual(E.pushHour({ fatigued: 1, tb: 3, passed: false }), { fatigued: 3, mishap: true, collapse: false });
  assert.deepEqual(E.pushHour({ fatigued: 3, tb: 3, passed: true }), { fatigued: 4, mishap: false, collapse: true });
  assert.equal(E.mishapKind("Broken Tack: the saddle slips"), "tack");
  assert.equal(E.mishapKind("Cast Shoe"), "shoe");
  assert.equal(E.mishapKind("Lame"), "lame");
  assert.equal(E.mishapKind("Broken Leg"), "leg");
  assert.equal(E.mishapKind("Being Dragged"), null);
  assert.deepEqual(E.MISHAP_RIDE, { skill: "Ride", difficulty: "difficult" }, "the fall's height is fallYards, by the mount's size");
  assert.equal(E.HARD, undefined);
});

test("a journey's riders: the slowest sets the pace, and the Stages halve only when everyone rides at Move 6 or more", () => {
  const horse = { name: "Miri's Riding Horse", move: 7 }, pony = { name: "Gundrik's Pony", move: 6 };
  const all = E.riders([{ name: "Miri Starling", move: 5, mount: horse }, { name: "Gundrik Gimlisnev", move: 3, mount: pony }]);
  assert.equal(all.all, true);
  assert.equal(all.halve, true);
  assert.deepEqual(all.slowest, { who: "Gundrik", move: 6, on: "Gundrik's Pony" });
  assert.match(E.ridersLine(all), /everyone rides \(Miri, Gundrik\), the slowest Gundrik's Pony at Move 6: halved/);
  const one = E.riders([{ name: "Miri Starling", move: 5, mount: horse }, { name: "Lambert Georgroch", move: 4, mount: null }]);
  assert.equal(one.halve, false);
  assert.deepEqual(one.slowest, { who: "Lambert", move: 4, on: null });
  assert.match(E.ridersLine(one), /Miri rides, but the slowest is Lambert on foot at Move 4/);
  const slowMule = E.riders([{ name: "Miri", move: 5, mount: { name: "Miri's Mule", move: 5 } }]);
  assert.equal(slowMule.halve, false);
  assert.match(E.ridersLine(slowMule), /not halved/);
  assert.deepEqual(E.riders([]), { all: false, slowest: null, halve: false, riders: [] });
});

test("where a mount may go: never indoors or underground; nothing happens on travel maps, journeys or the GM screen", () => {
  assert.equal(E.mapKind({ sceneMaker: { place: "The mill" } }), "outdoor");
  assert.equal(E.mapKind({ sceneMaker: { place: "The inn", indoor: true } }), "indoor");
  assert.equal(E.mapKind({ sceneMaker: { place: "A cave", underground: true } }), "indoor");
  assert.equal(E.mapKind({ travel: true }), "none");
  assert.equal(E.mapKind({ sceneMaker: { journey: true } }), "none");
  assert.equal(E.mapKind({}, "GM Screen"), "none");
  assert.equal(E.mapKind({ sceneMaker: { town: true } }), "outdoor", "a town map takes a mount");
  assert.ok(E.mapTakesMount({}));
  assert.equal(E.mapPlace("Scene 1", { sceneMaker: { place: "The Red Moon" } }), "The Red Moon");
});

test("the lines name the PC by first name and keep Rule Zero", () => {
  assert.match(E.L.ruleZero("Miri Starling"), /their player gets on and off with the panel's Mount and Dismount buttons \(Rule Zero\)/);
  assert.match(E.L.paid({ pc: "Miri Starling", animal: "Miri's Riding Horse", sheet: "Riding Horse", from: "Enemy in Shadows", item: "Riding Horse", quad: true }),
    /Miri's Riding Horse is theirs.*four-legged table/);
  assert.match(E.L.noSheet("Miri Starling", "Draught Horse", ["Riding Horse"]), /no owned book has a creature sheet.*Riding Horse/);
  assert.match(E.L.mounted("Miri Starling", "Bess", true), /Miri got on Bess \(in a fight: that was their Move, table rule\)/);
  assert.equal(E.L.mounted("Miri Starling", "Bess", false), "Miri got on Bess.");
});

// ================================================================ Build 2: mounted fights
test("a mount's training: the words of its Trained trait, Skittish, and when it attacks as its rider chooses", () => {
  const riding = ["Skittish", "Stride", "Trained (Broken, Mount)", "Weapon (3)"];
  const war = ["Stride", "Trained (Broken, Mount, War)", "Weapon"], destrier = ["Trained (Broken, Mount, Shock Cavalry, War)", "Skittish"];
  assert.deepEqual([...E.trainedOf(riding)], ["broken", "mount"]);
  assert.equal(E.warTrained(riding), false);
  assert.equal(E.warTrained(war), true);
  assert.equal(E.shockCavalry(destrier), true);
  assert.equal(E.shockCavalry(war), false);
  assert.equal(E.skittish(riding), true);
  assert.equal(E.attacksForRider(riding), false, "Skittish and not war-trained: only as the GM sees fit");
  assert.equal(E.attacksForRider(war), true);
  assert.equal(E.attacksForRider(destrier), true, "Trained (War) counts whatever else the sheet says");
  assert.equal(E.attacksForRider(["Bite", "Night Vision"]), true, "a wolf without Skittish is a combatant (Core p. 163)");
  assert.deepEqual([...E.trainedOf(["Trained"])], []);
});

test("thrown riders: who falls outright and who owes a Ride test (My Province for a Horse!)", () => {
  for (const st of ["prone", "unconscious", "dead"]) {
    assert.equal(E.seatCase({ who: "rider", status: st }).kind, "fall");
    assert.equal(E.seatCase({ who: "mount", status: st }).kind, "fall");
  }
  assert.deepEqual(E.seatCase({ who: "rider", status: "Surprised" }), { kind: "test", difficulty: "easy", why: "Surprised in the saddle" });
  assert.equal(E.seatCase({ who: "rider", status: "stunned" }).difficulty, "challenging");
  assert.equal(E.seatCase({ who: "mount", status: "surprised", skittish: true }).difficulty, "easy");
  assert.equal(E.seatCase({ who: "mount", status: "entangled", skittish: true }).difficulty, "challenging");
  assert.equal(E.seatCase({ who: "mount", status: "surprised", skittish: false }), null, "a steady mount Surprised throws nobody");
  assert.equal(E.seatCase({ who: "mount", status: "stunned", skittish: true }), null);
  assert.equal(E.seatCase({ who: "rider", status: "bleeding" }), null);
  assert.equal(E.seatCase({ who: "rider", status: "entangled" }), null, "an Entangled rider is the DM's (the anchored item's test)");
  assert.deepEqual(E.seatResult({ ok: true }), { fall: false, dragged: false });
  assert.deepEqual(E.seatResult({ ok: false, outcome: "Failure" }), { fall: true, dragged: false });
  assert.deepEqual(E.seatResult({ ok: false, outcome: "failure", sl: -6, roll: 97 }), { fall: true, dragged: true }, "the system's outcome is only success or failure");
  assert.deepEqual(E.seatResult({ ok: false, outcome: "failure", sl: -5, roll: 86 }), { fall: true, dragged: false });
  assert.deepEqual(E.seatResult({ ok: false, outcome: "failure", sl: -1, roll: 55 }), { fall: true, dragged: true }, "a Fumble");
  assert.equal(E.fallYards("lrg"), 3);
});

test("a Broken mount: a pass takes 1 Broken off and 1 more per SL", () => {
  assert.equal(E.brokenLeft(3, { ok: false, sl: -2 }), 3);
  assert.equal(E.brokenLeft(3, { ok: true, sl: 0 }), 2);
  assert.equal(E.brokenLeft(3, { ok: true, sl: 2 }), 0);
  assert.equal(E.brokenLeft(1, { ok: true, sl: 4 }), 0);
});

test("a bolting mount runs its Run straight away from the nearest foe, shorter or aside when something is in the way", () => {
  const box = { x: 1000, y: 1000, w: 200, h: 200 }, bounds = { x: 0, y: 0, w: 4000, h: 4000 };
  const west = [{ x: 850, y: 1100 }, { x: 3000, y: 1100 }];
  const a = E.boltSpot({ box, foes: west, S: 100, squares: 14, bounds });
  assert.deepEqual(a, { x: 2400, y: 1000, squares: 14, from: 0 }, "away from the nearer foe, the whole Run");
  // the map's edge: as far as it goes
  const edge = E.boltSpot({ box, foes: west, S: 100, squares: 14, bounds: { x: 0, y: 0, w: 2000, h: 4000 } });
  assert.ok(edge.x + 200 <= 2000 && edge.x >= 1700, "inside the map, as far as it can get");
  // someone stands where it would end: it stops short or goes aside, never onto them
  const blocked = E.boltSpot({ box, foes: west, S: 100, squares: 14, bounds, taken: [{ x: 2400, y: 1000, w: 100, h: 100 }] });
  assert.ok(!E.overlaps({ ...blocked, w: 200, h: 200 }, { x: 2400, y: 1000, w: 100, h: 100 }));
  assert.ok(blocked.x > 1000, "still away from the foe");
  // a wall across the way: no run through it
  const wall = [{ c: [1500, 0, 1500, 4000], move: 20 }];
  const walled = E.boltSpot({ box, foes: west, S: 100, squares: 14, bounds, walls: wall });
  assert.ok(walled === null || walled.x + 100 < 1500, "never beyond the wall");
  assert.equal(E.boltSpot({ box, foes: [], S: 100, squares: 14, bounds }), null, "nobody to run from");
  assert.equal(E.boltSpot({ box, foes: west, S: 100, squares: 0, bounds }), null);
  // a same-size pair's quarter-square offset is kept
  const off = E.boltSpot({ box: { x: 1025, y: 1025, w: 100, h: 100 }, foes: [{ x: 900, y: 1075 }], S: 100, squares: 4, bounds });
  assert.deepEqual([off.x, off.y], [1425, 1025]);
});

test("one Advantage pool: a war-trained mount and a rider with Ride share it; a loss halves it, rounding down", () => {
  assert.equal(E.pooled({ war: true, rideAdvances: 5 }), true);
  assert.equal(E.pooled({ war: true, rideAdvances: 0 }), false, "no advance in Ride: no pool");
  assert.equal(E.pooled({ war: false, rideAdvances: 10 }), false);
  assert.equal(E.poolAfterLoss(5), 2);
  assert.equal(E.poolAfterLoss(1), 0);
  assert.equal(E.poolAfterLoss(0), 0);
  assert.equal(E.poolMirror({ shared: true, value: 3, other: 2 }), 3, "the other shows the same pool");
  assert.equal(E.poolMirror({ shared: true, value: 3, other: 3 }), null);
  assert.equal(E.poolMirror({ shared: false, value: 3, other: 0 }), null);
  assert.equal(E.mountKeeps({ war: false, shared: false, value: 2 }), 0, "a mount without Trained (War) holds no Advantage");
  assert.equal(E.mountKeeps({ war: true, shared: false, value: 2 }), 2);
});

test("Shock Cavalry: the smaller creatures whose squares the mount passed over, never one it stopped on", () => {
  const size = { w: 200, h: 200 }, path = [{ x: 0, y: 400 }, { x: 1000, y: 400 }];
  const others = [
    { id: "goblin", box: { x: 500, y: 500, w: 100, h: 100 }, step: 2 },
    { id: "far", box: { x: 500, y: 900, w: 100, h: 100 }, step: 2 },
    { id: "ogre", box: { x: 700, y: 400, w: 200, h: 200 }, step: 4 },
    { id: "target", box: { x: 1100, y: 500, w: 100, h: 100 }, step: 3 },   // the one charged, where the mount stops: not ridden through
    { id: "start", box: { x: 100, y: 500, w: 100, h: 100 }, step: 3 },
  ];
  assert.deepEqual(E.riddenThrough({ path, size, others, mountStep: 4, S: 100 }), ["goblin"]);
  assert.deepEqual(E.riddenThrough({ path: [{ x: 0, y: 400 }], size, others, mountStep: 4, S: 100 }), []);
  assert.deepEqual(E.riddenThrough({ path: [{ x: 0, y: 400 }, { x: 0, y: 800 }, { x: 600, y: 800 }], size, others, mountStep: 4, S: 100 }), ["far"], "a path with a corner");
  assert.equal(E.shockDamage(4), 8);
});

test("the fight's buttons: the mount's attack once a turn on the rider's own turn; a Broken mount offers Calm and Jump off", () => {
  const horse = { id: "h", name: "Bess", attacks: true, attacked: false, broken: 0 };
  assert.deepEqual(E.fightButtons({ riding: horse, myTurn: true }).map((b) => b.op), ["attack"]);
  assert.match(E.fightButtons({ riding: horse, myTurn: true })[0].label, /^Bess: attack$/);
  assert.deepEqual(E.fightButtons({ riding: horse, myTurn: false }), []);
  assert.deepEqual(E.fightButtons({ riding: { ...horse, attacked: true }, myTurn: true }), []);
  assert.deepEqual(E.fightButtons({ riding: { ...horse, attacks: false }, myTurn: true }), [], "a Skittish riding horse has no attack button");
  assert.deepEqual(E.fightButtons({ riding: { ...horse, broken: 2 }, myTurn: true }).map((b) => b.op), ["calm", "jump"], "a Broken mount does not attack");
  assert.deepEqual(E.fightButtons({ riding: { ...horse, broken: 2, calmed: true }, myTurn: true }).map((b) => b.op), ["jump"]);
  assert.deepEqual(E.fightButtons({ riding: null, myTurn: true }), []);
});

test("Build 2's lines: thrown, bolted, and Rule Zero's exception said plainly", () => {
  const t = E.F.thrown({ rider: "Miri", mount: "Bess", why: "Stunned in the saddle", yards: 3, fell: true, aside: true, noticed: false, dragged: true, pc: true });
  assert.match(t, /Miri is thrown from Bess \(Stunned in the saddle\): a fall of 3 yards, rolled and applied by code, and Miri is Prone where they fell; Bess stepped aside\./);
  assert.match(t, /did not notice/);
  assert.match(t, /Being Dragged/);
  assert.match(E.F.thrown({ rider: "Goblin 1", mount: "Giant Wolf 1", why: "its mount is dead", yards: 3, fell: false, aside: false, noticed: null }), /write "> Damage: Goblin 1, fall of 3 yards"/);
  assert.match(E.F.bolted({ mount: "Bess", rider: "Miri", yards: 28, foe: "Orc 1", pc: true }), /Bess bolted 28 yards away from Orc 1, carrying Miri \(code moved the PC with it, as a bolting mount does\)/);
  assert.match(E.F.bolted({ mount: "Bess", rider: null, yards: 8, foe: "Orc 1" }), /riderless/);
  assert.match(E.F.startPart([{ mount: "Bess", rider: "Miri" }]), /Ridden mounts take no line of their own: Bess acts on Miri's turn\./);
  assert.equal(E.F.startPart([]), "");
});
