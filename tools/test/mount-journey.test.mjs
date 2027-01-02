// Journeys on flying mounts (flying mounts #214 Build 1): mount-engine.js flightDays and mount.js flight, on a small Foundry.
import { test } from "node:test";
import assert from "node:assert/strict";
import { actor, reset, rolled, dice, dustin, riki, mount as MM, load } from "./small-foundry.mjs";

const E = await load("mount-engine.js");
const pc = (name, user) => actor(name, { type: "character", owners: [user.id] });
const flier = (name, owner, sheet, move, more = {}) => {
  const a = actor(name, { type: "creature", size: "lrg", move, traits: ["Flight (80)"], owners: [dustin.id], flags: { malusMount: { owner: owner.id, state: "led", sheet } }, ...more });
  a.system.characteristics = { t: { bonus: 4 } };
  owner.system.status.mount = { id: a.id, mounted: false, isToken: false };
  return a;
};

test("its Move in miles an hour, six hours a day: the brief's own numbers", () => {
  for (const [move, day] of [[8, 48], [7, 42], [6, 36], [4, 24]]) assert.equal(E.flightDays({ miles: 100, move }).day, day);
  assert.deepEqual(E.flightDays({ miles: 80, move: 8 }), { mph: 8, day: 48, all: 10, days: 2, rest: 4, flown: 0, left: 80, over: 0 });
  assert.deepEqual(E.flightDays({ miles: 48, move: 8 }), { mph: 8, day: 48, all: 6, days: 1, rest: 6, flown: 0, left: 48, over: 0 });
  const day = E.flightDays({ miles: 80, move: 8, hours: 8 });
  assert.deepEqual([day.flown, day.left, day.over], [64, 16, 2]);
  assert.equal(E.flightDays({ miles: 50, move: 8, hours: 12 }).over, 1, "they are there after 6.25 hours: one hour begun past 6");
  assert.equal(E.flightDays({ miles: 0, move: 8 }), null);
});

test("who flies: the slowest sets the pace; somebody with no flying mount is refused; the plan throws no dice", async () => {
  reset();
  const mina = pc("Mina Rider", dustin), otto = pc("Otto Knight", riki);
  flier("Snow", mina, "Pegasus", 8);
  assert.ok(MM.flies("pegasus") && MM.flies("Snow") && !MM.flies("Griffon") && !MM.flies("Snow", "sandbox"));
  const no = await MM.flight({ pcs: [mina, otto], by: "Pegasus", miles: 80 });
  assert.match(no.join(), /^travel by: Otto has no flying mount.*actors: \["<who flies>"\]/);
  const plan = (await MM.flight({ pcs: [mina], by: "Pegasus", miles: 80 })).join("\n");
  assert.match(plan, /^By air, 80 miles in a straight line .*Mina on Snow \(Move 8\): 8 miles an hour, 6 hours a day \(Core p\. 262\), 48 miles a day\.\nThere in 2 days, the last 4 hours\./);
  assert.match(plan, /a sight below unless it can fly or shoot that high/);
  flier("Beak", otto, "Griffon", 6);
  assert.match((await MM.flight({ pcs: [mina, otto], by: "Pegasus", miles: 80 })).join("\n"), /Mina on Snow \(Move 8\); Otto on Beak \(Move 6\): 6 miles an hour, the slowest's Move, .*36 miles a day/);
  assert.equal(rolled.length, 0);
});

test("hours past six: each is a pushed hour, as on horseback", async () => {
  reset();
  const lena = pc("Lena Wizard", dustin), w = flier("Gale", lena, "Pegasus", 8);
  let out = (await MM.flight({ pcs: [lena], by: "Gale", miles: 80, hours: 5 })).join("\n");
  assert.match(out, /5 hours flown today: 40 miles, 40 still to go\.$/);
  assert.equal(rolled.length, 0);
  dice.push({ ok: true, sl: 1 }, { ok: false, sl: -1 });
  out = (await MM.flight({ pcs: [lena], by: "Gale", miles: 80, hours: 8, drawMishap: async () => "Nothing much" })).join("\n");
  assert.match(out, /8 hours flown today: 64 miles, 16 still to go\. 2 hours pushed past 6:\nGale \(ridden by Lena\):\n  hour 1: Fatigued, Endurance passed\n  hour 2: Fatigued, Endurance failed, another Fatigued and a Riding Mishap: Nothing much/);
  assert.deepEqual(rolled, ["Gale: Endurance challenging", "Gale: Endurance challenging"]);
  assert.equal(w.conditions.fatigued, 3);
});
