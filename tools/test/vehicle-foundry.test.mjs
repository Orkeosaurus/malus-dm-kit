// Tests for carts, wagons, coaches, handcarts and litters in Foundry (driven vehicles #131, Build 1; brief
// project-files/briefs/driven-vehicles.md): malus-narrator/vehicle.js and vehicle-own.js, through mount.js, aboard.js and
// move-limit.js, against the small Foundry (small-foundry.mjs). The real Foundry is the PC step's
// (dm-kit/build-test/vehicles/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, combat, click, drag, ops, as, reset, wait, fire, said, whispers, given, rolled, dice, handlers, hooks, load, gm, dustin, riki, screen, mount as MM } from "./small-foundry.mjs";

const ML = await load("move-limit.js");
ML.initMoveLimit();
const V = globalThis.MalusVehicle, land = V.engine;
const gundrik = actor("Gundrik Gimlisnev", { type: "character", owners: ["u1"], species: "Dwarf", skills: { "Drive": 5 }, move: 3 });
const lambert = actor("Lambert Georgroch", { type: "character", owners: ["u2"], species: "Human" });
const horse = (name, { owner = null, move = 8, traits = ["Trained (Drive)"] } = {}) => actor(name, { type: "creature", size: "lrg", move, traits, proto: { width: 2, height: 2 },
  owners: owner ? ["u1"] : [], flags: owner ? { malusMount: { owner: owner.id, state: "led", carer: "owner" } } : {} });
const wheeled = (name, { owner = null, sheet = name, carries = 25, w = 2, h = 2, wounds = 10 } = {}) => actor(name, { type: "vehicle", vehicle: { type: "land", move: 0 }, proto: { width: w, height: h },
  owners: owner ? ["u1"] : [], status: { carries: { value: carries, max: carries }, wounds: { value: wounds, max: wounds } }, flags: { malusVehicle: { sheet, ...(owner ? { owner: owner.id, state: "with", space: "campaign" } : {}) } } });
const at = (t) => [t.x, t.y];
const size = (t) => [t.width, t.height];
const seatOf = (t, v) => [t.x - v.x, t.y - v.y];
const ask = (pc, sc, op) => MM.rowFor(pc, sc)?.buttons.find((b) => b.op === op);

test("hitching: the player's own led horse goes in harness, narrow, in front; out again it is led and its own size", async () => {
  reset();
  const f = scene("Yard"); canvas.scene = f;
  const cart = token(f, wheeled("Gundrik's Cart", { owner: gundrik, sheet: "Cart" }), 1000, 1000), g = token(f, gundrik, 900, 1200);
  const bessA = horse("Bess", { owner: gundrik }), bess = token(f, bessA, 700, 1100);
  assert.equal(ask(gundrik, f, "hitch").label, "Hitch Bess");
  await click(dustin, gundrik, "hitch", cart, { with: bess.id });
  assert.deepEqual([bess.flags.world.malusTeam.vehicle, bessA.flags.world.malusMount.state], [cart.id, "hitched"]);
  assert.deepEqual([size(bess), bess.y], [[1, 2], 800], "one square wide, two long, in front of a cart facing up the map");
  assert.match(said.at(-1), /^Gundrik hitched Bess to Gundrik's Cart\.$/);
  assert.ok(!ops(gundrik, f).includes("hitch"), "a cart takes one animal");
  as(dustin);
  assert.match(await MM.press(gundrik, "mount", { animal: bessA.id }), /in harness: Unhitch it first/);
  as(gm);
  await click(dustin, gundrik, "unhitch", cart, { with: bess.id });
  assert.deepEqual([bess.flags.world.malusTeam, bessA.flags.world.malusMount.state, size(bess)], [undefined, "led", [2, 2]]);
  assert.equal(at(g).join(), "900,1200", "nobody else moved");
});

test("the driver's player drags it: it turns the way it went, the team swings to the front, everyone keeps their seat", async () => {
  reset();
  const f = scene("Road"); canvas.scene = f;
  const cart = token(f, wheeled("Cart"), 1000, 1000), g = token(f, gundrik, 900, 1000), l = token(f, lambert, 1200, 1100);
  const bess = token(f, horse("Old Bess"), 1000, 800);
  assert.equal(await V.line("hitch", { animal: "Old Bess", vehicle: "Cart" }, { scene: f, isPlayerToken: () => false, pick: (l2, n) => ({ hit: [...l2].find((t) => t.name === n) }) }), "ok: Old Bess is in harness to Cart");
  assert.ok(ops(gundrik, f).includes("getin"));
  await click(dustin, gundrik, "getin", cart);
  await click(riki, lambert, "getin", cart);
  assert.ok(await drag(riki, cart, { x: 1500, y: 1000 }) === false, "nobody drives it yet");
  assert.match(V.test.refused().at(-1).line, /Nobody has the reins of Cart/);
  await click(dustin, gundrik, "reins", cart);
  assert.match(said.at(-1), /^Gundrik took the reins of Cart\.$/);
  assert.ok(await drag(riki, cart, { x: 1500, y: 1000 }) === false, "nor does a passenger's player");
  const before = [seatOf(g, cart), seatOf(l, cart)];
  await drag(dustin, cart, { x: 1500, y: 1000 });
  assert.equal(V.faceOf(cart), "e");
  assert.deepEqual([at(cart), size(bess), bess.x], [[1500, 1000], [2, 1], 1700], "the horse walks east in front of it");
  for (const t of [g, l]) assert.ok(t.x >= 1500 && t.x < 1700 && t.y >= 1000 && t.y < 1200, `${t.name} is on it`);
  await drag(dustin, cart, { x: 1500, y: 400 });
  assert.equal(V.faceOf(cart), "n");
  assert.deepEqual([seatOf(g, cart), seatOf(l, cart)], before, "back the way it faced first, they sit as they sat");
  assert.deepEqual([at(cart), bess.y], [[1500, 400], 200]);
});

test("the table's window covered: what turned and moved is read where it stands, not as it was last drawn", async () => {
  reset();
  const f = scene("Dark road"); canvas.scene = f;
  const coach = token(f, wheeled("Night Coach", { sheet: "Coach", w: 2, h: 3, carries: 80 }), 2000, 2000), g = token(f, gundrik, 1900, 2100);
  const pair = [1, 2].map((n) => token(f, horse(`Night horse ${n}`), 1500, 1000 + n * 300));
  screen.covered = true;
  try {
    assert.ok((await V.team(f.id, coach.id, pair.map((t) => t.id))).line);
    await click(dustin, gundrik, "getin", coach);
    await click(dustin, gundrik, "reins", coach);
    const S = (t) => t._source, box = (t) => ({ x: S(t).x, y: S(t).y, w: S(t).width * 100, h: S(t).height * 100 });
    for (const [face, x, y] of [["e", 2600, 2000], ["s", 2600, 2600], ["e", 3100, 2600]]) {
      await drag(dustin, coach, { x, y });
      const places = land.teamPlaces({ box: box(coach), face, count: 2, S: 100 });
      assert.deepEqual([V.faceOf(coach), [S(coach).width, S(coach).height]], [face, face === "e" ? [3, 2] : [2, 3]]);
      assert.deepEqual(pair.map(box), places.map(({ x, y, w, h }) => ({ x, y, w, h })), `its team in front of it, facing ${face}`);
      assert.ok(S(g).x >= S(coach).x && S(g).x < S(coach).x + box(coach).w && S(g).y >= S(coach).y && S(g).y < S(coach).y + box(coach).h, "its driver on it");
    }
    assert.deepEqual(g.flags.world.malusAboard.at, { x: 2000, y: 2000, e: 0 });
  } finally { screen.covered = false; }
});

test("the driver's own token dragged off it drives it that far; a passenger's own token walks off it", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Road"), cart = f.tokens.find((t) => t.name === "Cart"), g = f.tokens.find((t) => t.actorId === gundrik.id), l = f.tokens.find((t) => t.actorId === lambert.id);
  canvas.scene = f;
  const was = at(cart), from = at(g);
  await drag(dustin, g, { x: from[0], y: from[1] + 1000 });
  assert.deepEqual(at(cart), [was[0], was[1] + 1000]);
  assert.equal(V.faceOf(cart), "s");
  await drag(riki, l, { x: 1000, y: 1400 });
  assert.deepEqual([at(l), l.flags.world.malusAboard], [[1000, 1400], undefined], "off it, by his player's own hand");
  await click(dustin, gundrik, "letgo", cart);
  assert.equal(await drag(dustin, cart, { x: 1000, y: 1000 }), false, "nobody drives it again");
});

test("refused: too few animals, a gap too narrow for its whole length, a broken one, an animal in harness, an undo", async () => {
  reset();
  const f = scene("Gate"); canvas.scene = f;
  const wagon = token(f, wheeled("Light Wagon", { w: 2, h: 3 }), 1000, 1500), g = token(f, gundrik, 1200, 1700);
  await click(dustin, gundrik, "getin", wagon);
  await click(dustin, gundrik, "reins", wagon);
  assert.equal(await drag(dustin, wagon, { x: 1000, y: 1000 }), false);
  assert.match(V.test.refused().at(-1).line, /needs 2 animals in harness, and it has none/);
  const team = ["Ox", "Red"].map((n, i) => token(f, horse(n, { move: 6 }), 1000 + i * 200, 1200));
  const r = await V.team(f.id, wagon.id, team.map((t) => t.id));
  assert.match(r.line, /Ox and Red|two|2/i);
  assert.deepEqual(team.map((t) => t.y), [1300, 1300], "side by side in front");
  f.walls.push({ c: [0, 1100, 1050, 1100], move: 20 }, { c: [1150, 1100, 4000, 1100], move: 20 });
  assert.equal(await drag(dustin, wagon, { x: 1000, y: 1200 }), false);
  assert.match(V.test.refused().at(-1).line, /Light Wagon/);
  f.walls.length = 0;
  assert.equal(await drag(dustin, team[0], { x: 400, y: 400 }), false);
  assert.match(V.test.refused().at(-1).line, /Ox is in harness: it moves with Light Wagon/);
  assert.equal((await fire("preMoveToken", wagon, { origin: { x: 1000, y: 1500 }, destination: { x: 1000, y: 1600 }, method: "undo" }, {})), false);
  await wagon.actor.update({ "flags.world.malusVehicle.harm": "broken" });
  assert.equal(await drag(dustin, wagon, { x: 1000, y: 1400 }), false);
  assert.match(V.test.refused().at(-1).line, /broken/);
  assert.equal(g.flags.world.malusAboard.craft, wagon.id);
});

test("in a fight: a Trot is the driver's Move, a Run asks the Drive test, and past the Run it does not go", async () => {
  reset();
  const f = scene("Ambush road"); canvas.scene = f;
  const cart = token(f, wheeled("Cart"), 1000, 3000), g = token(f, gundrik, 1200, 3000), l = token(f, lambert, 1200, 3100);
  const nag = token(f, horse("Nag", { move: 6 }), 1000, 2700);
  await V.team(f.id, cart.id, [nag.id]);
  await click(dustin, gundrik, "getin", cart);
  await click(riki, lambert, "getin", cart);
  await click(dustin, gundrik, "reins", cart);
  const c = combat(f, [g, l]);
  const paces = V.pacesOf(cart);
  assert.deepEqual(paces, { walk: 12, trot: 18, run: 24 });
  await drag(dustin, cart, { x: 1000, y: 2300 });                         // 14 yards: a trot
  assert.deepEqual([given.length, g.flags.world.malusMove.drove.yards], [0, 14]);
  assert.match(said.at(-1), /Gundrik drove Cart 14 yards/);
  await drag(dustin, cart, { x: 1000, y: 2100 });                         // 18: still a trot
  assert.equal(given.length, 0);
  assert.equal(ML.stateOf({ pc: l, mount: null }, c).spent, 0, "a passenger has walked nothing");
  await drag(dustin, cart, { x: 1000, y: 1900 });                         // 22: a run
  assert.deepEqual([given.length, given[0].skill, given[0].difficulty], [1, "Drive", "challenging"]);
  assert.match(await handlers.vehicle_drive({ entry: { data: given[0].data }, actor: gundrik, result: { ok: false, sl: -2 } }), /Gundrik/);
  assert.equal(await drag(dustin, cart, { x: 1000, y: 1600 }), false, "28 of 24");
  await click(dustin, gundrik, "getoff", cart);
  assert.match(said.at(-1), /got off Cart.*their Move/);
  game.combats.length = 0;
});

test("a handcart: the first at the handles leads it at a walk; let go, it stands", async () => {
  reset();
  const f = scene("Market"); canvas.scene = f;
  const hc = token(f, wheeled("Handcart", { w: 1, h: 1, carries: 50 }), 1000, 1000), g = token(f, gundrik, 1000, 1100);
  await click(dustin, gundrik, "hands", hc);
  assert.deepEqual([g.flags.world.malusTeam.hand, g.flags.world.malusTeam.vehicle], [true, hc.id]);
  assert.deepEqual(at(g), [1000, 900], "at the handles, in front");
  assert.deepEqual(V.pacesOf(hc), { walk: 6 });
  await drag(dustin, g, { x: 1500, y: 900 });
  assert.deepEqual([at(hc), at(g)], [[1500, 1000], [1600, 1000]], "the leader's drag pushes it along");
  await click(dustin, gundrik, "handsoff", hc);
  assert.equal(g.flags.world.malusTeam, undefined);
  assert.equal(await drag(dustin, hc, { x: 1800, y: 1000 }), false);
});

test("loading: an item goes from the sheet to the cart's, one line at the table each; its load slows the test", async () => {
  reset();
  const f = game.scenes.find((s) => s.name === "Yard"), cart = f.tokens.find((t) => t.name === "Gundrik's Cart"), bess = f.tokens.find((t) => t.name === "Bess"); canvas.scene = f;
  gundrik.items.length = 0;
  await gundrik.createEmbeddedDocuments("Item", [{ name: "Grain sack", type: "trapping", system: { quantity: { value: 6 }, encumbrance: { value: 5 } } },
    { name: "Hammer", type: "weapon", system: { quantity: { value: 1 }, encumbrance: { value: 1 }, equipped: true } }, { name: "Silver", type: "money", system: { quantity: { value: 9 } } }]);
  const box = ask(gundrik, f, "load");
  assert.deepEqual(box.options.map((o) => [o.name, o.n]), [["Grain sack", 6]], "nothing in hand, no coin");
  await click(dustin, gundrik, "load", cart, { item: box.options[0].id, amount: "4" });
  assert.deepEqual([gundrik.items.find((i) => i.name === "Grain sack").system.quantity.value, cart.actor.items[0].system.quantity.value], [2, 4]);
  assert.match(whispers.at(-1).content, /Gundrik loaded 4 Grain sack/);
  assert.equal(whispers.at(-1).whisper, undefined, "everyone sees it");
  await click(dustin, gundrik, "load", cart, { item: ask(gundrik, f, "load").options[0].id });
  assert.equal(cart.actor.items.length, 1, "stacked");
  assert.deepEqual(V.loadOf(cart), land.loadOf({ goods: 30, people: 0, carries: 25 }));
  assert.equal(V.loadOf(cart).penalty, -2, "20% over: -1 SL for each 10%");
  await click(dustin, gundrik, "hitch", cart, { with: bess.id });
  const share = bess.actor.items.find((i) => i.flags.world?.malusHarness);
  assert.equal(share.system.encumbrance.value, land.shareOf({ own: 10, load: 30, count: 1 }), "a tenth of it all on the horse's sheet");
  await click(dustin, gundrik, "takeout", cart, { item: ask(gundrik, f, "takeout").options[0].id });
  assert.equal(cart.actor.items.length, 0);
  assert.equal(gundrik.items.find((i) => i.name === "Grain sack").system.quantity.value, 6);
});

test("a new map: an owned cart comes with its team in harness and its people on it; indoors it waits outside, and comes back", async () => {
  reset();
  const yard = game.scenes.find((s) => s.name === "Yard"), cart = yard.tokens.find((t) => t.name === "Gundrik's Cart"), a = cart.actor; canvas.scene = yard;
  await click(dustin, gundrik, "getin", cart);
  await click(dustin, gundrik, "reins", cart);
  assert.deepEqual([a.flags.world.malusVehicle.aboard, a.flags.world.malusVehicle.driver], [[gundrik.id], gundrik.id]);
  const f = scene("Ford"), g = token(f, gundrik, 1000, 1000);
  await V.arrive(g);
  const c2 = f.tokens.find((t) => t.actorId === a.id), b2 = f.tokens.find((t) => t.name === "Bess");
  assert.ok(c2 && b2, "both are there");
  assert.equal(b2.flags.world.malusTeam.vehicle, c2.id);
  assert.deepEqual([g.flags.world.malusAboard.craft, c2.flags.world.malusVehicle.driver], [c2.id, g.id]);
  const inn = scene("Inn", { indoor: true }), g3 = token(inn, gundrik, 500, 500);
  await V.arrive(g3);
  assert.deepEqual([a.flags.world.malusVehicle.state, a.flags.world.malusVehicle.place, a.flags.world.malusVehicle.aboard], ["left", "outside Ford", []]);
  assert.match(whispers.at(-1).content, /waits outside Ford/);
  assert.ok(!inn.tokens.some((t) => t.actorId === a.id));
  const lane = scene("Lane"), g4 = token(lane, gundrik, 1000, 1000);
  await V.arrive(g4);
  assert.ok(lane.tokens.some((t) => t.actorId === a.id), "outdoors again, it is there");
  assert.equal(a.flags.world.malusVehicle.state, "with");
  assert.equal(g4.flags.world?.malusAboard, undefined, "he got off to go in, so he is not put back on it");
});

test("left at a place by its owner, brought again; sold, its goods go back and its sheet to the bin", async () => {
  reset();
  const lane = game.scenes.find((s) => s.name === "Lane"), cart = lane.tokens.find((t) => t.name === "Gundrik's Cart"), a = cart.actor, bess = game.actors.find((x) => x.name === "Bess"); canvas.scene = lane;
  await click(dustin, gundrik, "vleave", cart, { place: "stabled at the Hammer" });
  assert.deepEqual([a.flags.world.malusVehicle.state, a.flags.world.malusVehicle.place, cart.hidden, bess.flags.world.malusMount.away], ["left", "stabled at the Hammer", true, true]);
  assert.equal(ask(gundrik, lane, "vbring").label, "Bring Gundrik's Cart");
  await click(dustin, gundrik, "vbring", a);
  assert.deepEqual([a.flags.world.malusVehicle.state, bess.flags.world.malusMount.away, bess.flags.world.malusMount.state], ["with", false, "hitched"]);
  const back = lane.tokens.find((t) => t.actorId === a.id);
  assert.equal(back.hidden, false);
  await a.createEmbeddedDocuments("Item", [{ name: "Rope", type: "trapping", system: { quantity: { value: 1 }, encumbrance: { value: 1 } } }]);
  assert.equal(V.forSale(gundrik, "cart").id, a.id);
  await V.sold(gundrik, a.id);
  assert.ok(gundrik.items.some((i) => i.name === "Rope"));
  assert.match(a.name, /^\(bin\)/);
  assert.equal(bess.flags.world.malusMount.state, "led");
  assert.match(said.at(-1), /is sold.*Rope/);
});

test("bought: the sheet is made with its picture and its one role before Foundry sees it, owned, beside the buyer", async () => {
  reset();
  const src = { name: "Light Wagon", type: "vehicle", img: "x.webp", items: [], flags: {}, prototypeToken: { width: 1, height: 1 }, system: { status: { carries: { value: 30 }, wounds: { value: 0, max: 35 } }, details: {} } };
  game.packs.set("wfrp4e-eis.actors", { getIndex: async () => [{ _id: "e1", name: "Light Wagon", type: "vehicle", system: { details: { price: { gc: 75 } } } }], getDocument: async () => ({ toObject: () => structuredClone(src) }) });
  assert.deepEqual(await V.sheetFor("wagon"), { pack: "wfrp4e-eis.actors", id: "e1", name: "Light Wagon", gc: 75, enc: 30, rarity: "common", from: "Enemy in Shadows Companion" });
  const f = scene("Wainwright's"); game.scenes.active = f; canvas.scene = f;
  token(f, gundrik, 1000, 1000);
  const made = [], create = Actor.create;
  Actor.create = async (d) => { made.push(structuredClone(d)); return create(d); };
  const a = await V.paid({ vehicle: { pack: "wfrp4e-eis.actors", id: "e1", name: "Light Wagon" }, actor: gundrik.id });
  Actor.create = create;
  assert.deepEqual([made[0].items.length, made[0].items[0].type, made[0].name], [1, "vehicleRole", "Gundrik's Light Wagon"]);
  assert.match(made[0].prototypeToken.texture?.src ?? "", /Wagon_Wood_Ashen_A1/);
  assert.ok(a.testUserPermission(dustin));
  const t = f.tokens.find((x) => x.actorId === a.id);
  assert.deepEqual([size(t).sort(), a.system.status.wounds.value], [[2, 3], 35]);
  assert.match(said.at(-1), /Gundrik's Light Wagon is theirs/);
});

test("a vehicle's picture is put back on its body's middle after another module moved it; nobody else's is touched", () => {
  const f = scene("Yard"), v = token(f, wheeled("Light Wagon", { h: 3 }), 1000, 1000), man = token(f, gundrik, 500, 500);
  const drawn = (td, y) => { td.texture = { src: "x.webp", anchorX: 0.5, anchorY: y }; const o = { document: td, mesh: { anchor: { x: 0.5, y: 0.5, set(x, y) { this.x = x; this.y = y; } } } }; td.object = o; return o; };
  const wagon = drawn(v, 0.36), person = drawn(man, 0.4);
  for (const t of [wagon, person]) for (const h of hooks.refreshToken) h(t);
  assert.deepEqual([wagon.mesh.anchor.y, person.mesh.anchor.y], [0.36, 0.5]);
  wagon.mesh.anchor.set(0.5, 0.5);
  for (const h of hooks.updateToken) h(v, { name: "x" }, {});
  assert.equal(wagon.mesh.anchor.y, 0.36);
});

test("cast again: a sheet that wears another kind's piece gets its own; a picture somebody chose stays", async () => {
  const coach = (img) => Object.assign(wheeled("Coach", { h: 3 }), { img });
  const old = coach("assets/fa-free/!Core_Settlements/Vehicles/Carts_and_Wagons/Filled/Cart_Wood_Ashen_Filled_A1_2x3.webp"), own = coach("worlds/malus/my-coach.webp");
  for (const a of [old, own]) { a.toObject = () => structuredClone({ name: a.name, type: a.type, img: a.img, flags: a.flags, system: a.system, prototypeToken: {}, items: [{ type: "vehicleRole" }] }); await V.redress(a); }
  assert.match(old.img, /malus-made\/Coach_/);
  assert.deepEqual([old.prototypeToken.rotation, old.flags.world.malusVehicle.art], [180, "s"]);
  assert.equal(own.img, "worlds/malus/my-coach.webp");
});

test("mending: a pass gives back 1d10 + SL Wounds; a broken one is made whole first; a Fortune reroll starts again", async () => {
  reset();
  const f = game.scenes.active, a = game.actors.find((x) => x.name === "Gundrik's Light Wagon");
  await a.update({ "system.status.wounds.value": 10 });
  globalThis.Roll = class { async evaluate() { this.total = 6; return this; } async toMessage() {} };
  assert.match(await V.mend({ who: "Gundrik", vehicle: "light wagon", ok: false, sl: -2 }) ?? "", /Gundrik|No vehicle/);
  assert.match(await V.mend({ who: "Gundrik", vehicle: "Gundrik's Light Wagon", ok: true, sl: 2 }), /8/);
  assert.equal(a.system.status.wounds.value, 18);
  assert.match(await V.mend({ who: "Gundrik", vehicle: "Gundrik's Light Wagon", ok: true, sl: 4, again: true }), /10/);
  assert.equal(a.system.status.wounds.value, 20, "from the Wounds before the first roll, by the same die");
  await a.update({ "flags.world.malusVehicle.harm": "broken" });
  await V.mend({ who: "Gundrik", vehicle: "Gundrik's Light Wagon", ok: true, sl: 0 });
  assert.deepEqual([a.flags.world.malusVehicle.harm, a.system.status.wounds.value], [null, 20]);
  assert.ok(f);
});

test("a test whose reason only sounds like work on a vehicle says nothing where there is none to mean (#161)", async () => {
  reset();
  // no vehicle is known in the sandbox here: "mending her cloak" is a cloak, and the DM is told nothing about vehicles
  assert.equal(await V.mend({ who: "Gundrik", vehicle: "her cloak", ok: true, sl: 1, space: "tutorial" }), "");
  // the campaign has a wagon and no boat: "pulling the grate loose" and "patching up Miri" are no river boat's
  assert.equal(await V.mend({ who: "Gundrik", op: "pull", vehicle: "grate", ok: true, sl: 1 }), "");
  assert.equal(await V.mend({ who: "Lambert", op: "patch", vehicle: "Miri", ok: true, sl: 1 }), "");
  // where there is a vehicle, a name that finds none is still told: the DM may have misnamed it
  assert.match(await V.mend({ who: "Gundrik", vehicle: "her cloak", ok: true, sl: 1 }), /No vehicle called "her cloak" was found to mend/);
});

test("in harness a horse stays a square wide, whatever the system writes from its sheet; out of it, it has the sheet's size", async () => {
  reset();
  const f = scene("Ford"); canvas.scene = f;
  const wagon = token(f, wheeled("Ford Wagon", { owner: gundrik, sheet: "Light Wagon", w: 2, h: 3 }), 2000, 2000), man = token(f, gundrik, 2200, 2000);
  const [a, b] = ["Bess", "Dolly"].map((n, i) => token(f, horse(n, { owner: gundrik }), 1800 + i * 400, 2000 + i * 200));
  await click(dustin, gundrik, "hitch", wagon, { with: a.id });
  await click(dustin, gundrik, "hitch", wagon, { with: b.id });
  assert.deepEqual([a, b].map(size), [[1, 2], [1, 2]], "its sheet is told it is hitched, and the token keeps its harness's width");
  await b.actor.update({ "system.status.wounds.value": 5 });
  assert.deepEqual(size(b), [1, 2], "wounded, the same");
  await click(dustin, gundrik, "unhitch", wagon, { with: b.id });
  assert.deepEqual(size(b), [2, 2]);
  assert.equal(man.parent, f);
});

test("the DM's own: a cast coach goes with its crew and team; a PC's vehicle is not the DM's to move", async () => {
  reset();
  const f = scene("High road"); canvas.scene = f;
  const coach = token(f, wheeled("Coach", { w: 2, h: 3, carries: 80 }), 2000, 2000), man = token(f, actor("Coachman", { skills: { Drive: 10 } }), 2200, 2000);
  const four = [1, 2, 3, 4].map((n) => token(f, horse(`Coach horse ${n}`), 1500, 1000 + n * 200));
  const t = await V.team(f.id, coach.id, four.map((x) => x.id));
  assert.ok(t.line, t.error);
  assert.deepEqual(new Set(four.map((x) => x.y)).size, 2, "two pairs");
  const r = await globalThis.MalusAboard.crew(f.id, coach.id, [man.id]);
  assert.match(r.line, /Coachman drives/);
  let ran = 0;
  const walk = async () => { ran++; const ok = await coach.move([{ x: coach.x, y: coach.y - 600 }], { method: "api" }); return ok ? "ok: Coach moved" : "ok: nothing"; };
  assert.equal(await V.moveLine(f, { who: "Coach", to: "the bridge" }, walk), "ok: Coach moved");
  await wait(60);
  assert.equal(man.y >= coach.y && man.y < coach.y + 300, true, "the coachman is on it");
  assert.match(await V.moveLine(f, { who: "Coach horse 1", to: "the bridge" }, walk), /in harness to Coach: move the vehicle/);
  assert.equal(ran, 1);
  assert.equal(await V.moveLine(f, { who: "Coachman's dog", to: "x" }, walk), null);
  const yard = game.scenes.find((s) => s.name === "Ambush road"), cart = yard.tokens.find((x) => x.name === "Cart");
  canvas.scene = yard;
  await click(dustin, gundrik, "getin", cart); await click(dustin, gundrik, "reins", cart);
  assert.match(await V.moveLine(yard, { who: "Cart", to: "the gate" }, walk), /^refused: \[Move\].*Rule Zero/);
  assert.equal(await cart.move([{ x: 500, y: 500 }], { method: "api" }), false, "nor a tool's");
  assert.ok(hooks.preMoveToken.length > 2 && dice.length === 0 && rolled.length === 0);
});

test("a coach cast as the Scene Maker casts it: everyone made on its own ground, half a square off the grid; a late step aside is put back", async () => {
  reset();
  const f = scene("Coach yard"); canvas.scene = f;
  const coach = token(f, wheeled("Coach", { w: 2, h: 3, carries: 80 }), 1950, 2250);
  const four = [1, 2, 3, 4].map((n) => token(f, horse(`Draught Horse ${n}`), 1950, 2300));
  const t = await V.team(f.id, coach.id, four.map((x) => x.id));
  assert.match(t.line ?? t.error, /^Coach has 4 in harness\. Coach: walk/);
  assert.deepEqual([coach.x % 100, coach.y % 100], [0, 0], "on the grid's lines");
  const inPlace = () => assert.deepEqual(four.map((h) => [...at(h), ...size(h)]), land.teamPlaces({ box: { x: coach.x, y: coach.y, w: 200, h: 300 }, face: V.faceOf(coach), count: 4 }).map((b) => [b.x, b.y, b.w / 100, b.h / 100]));
  assert.equal(V.faceOf(coach), "n");
  inPlace();
  const crew = ["Coachman", "Guard"].map((n) => token(f, actor(`Yard ${n}`), 1950, 2300));
  assert.match((await globalThis.MalusAboard.crew(f.id, coach.id, crew.map((x) => x.id))).line, /^Aboard Coach: Yard Coachman and Yard Guard \(Yard Coachman drives\)/);
  // the watcher for two tokens on one square planned a step aside before they were seated, and makes it now
  const seats = crew.map((x) => seatOf(x, coach)), aside = { method: "api", malusStack: true };
  await crew[0].move([{ x: coach.x + 400, y: coach.y }], aside);
  await four[2].move([{ x: coach.x - 400, y: coach.y }], aside);
  await wait(60);
  assert.deepEqual(crew.map((x) => seatOf(x, coach)), seats, "back in their seats");
  assert.equal(globalThis.MalusAboard.driver(coach)?.id, crew[0].id, "and the reins where they were");
  assert.equal(said.some((l) => /got off/.test(l)), false);
  inPlace();
  // no room for the four: said, and they stand beside it as they are, out of harness
  const lane = scene("Narrow yard"); canvas.scene = lane;
  lane.dimensions.sceneRect = { x: 0, y: 0, width: 500, height: 500 };
  const stuck = token(lane, wheeled("Coach", { w: 2, h: 3, carries: 80 }), 100, 100), two = [1, 2, 3, 4].map((n) => token(lane, horse(`Nag ${n}`), 100, 100));
  assert.match((await V.team(lane.id, stuck.id, two.map((x) => x.id))).error, /has no room there with 4 animals in front/);
  assert.deepEqual(two.map((x) => [V.harnessOf(x), ...size(x)]), two.map(() => [null, 2, 2]));
});

test("the DM's line for a vehicle: the pace it names, a fight's yards, and as far as its whole length has room", async () => {
  reset();
  const f = scene("Narrow lane"); canvas.scene = f;
  const cart = token(f, wheeled("Cart"), 1000, 3000), man = token(f, actor("Carter", { skills: { Drive: 10 } }), 800, 3000), nag = token(f, horse("Dobbin", { move: 6 }), 1000, 2800);
  await V.team(f.id, cart.id, [nag.id]);
  await globalThis.MalusAboard.crew(f.id, cart.id, [man.id]);
  assert.ok(V.npcDrives(cart));
  assert.deepEqual(new Set(V.partsOf(cart)), new Set([nag.id, man.id]));
  const rt = (y) => ({ path: [{ x: 1100, y: 3100 }, { x: 1100, y }], yards: (3100 - y) / 50, doors: [{ id: "far", c: [1000, 1200, 1200, 1200] }, { id: "near", c: [1000, 2800, 1200, 2800] }] });
  const free = V.planMove(cart, rt(1100), { trot: true });
  assert.deepEqual([free.ok, free.yards, free.short, free.as, free.path.at(-1)], [true, 40, 0, "run", { x: 1100, y: 1100 }]);
  f.walls.push({ c: [0, 1500, 4000, 1500], move: 20 });
  const stopped = V.planMove(cart, rt(1100), {});
  assert.deepEqual([stopped.path.at(-1).y, stopped.short, stopped.doors.map((d) => d.id)], [1800, 14, ["near"]], "its horse stands before the wall");
  assert.match(stopped.notes[0], /Cart has no room that way: a wall/);
  f.walls.length = 0;
  const c = combat(f, [man]);
  const fast = V.planMove(cart, rt(1100), { trot: true });
  assert.deepEqual([fast.yards, fast.short], [18, 22]);
  assert.match(fast.notes[0], /walk 12, trot 18, run 24/);
  assert.match(V.planMove(token(f, wheeled("Chair", { w: 1, h: 1 }), 100, 100), rt(1100), { trot: true }).why, /no trot|going nowhere/);
  await cart.move([{ x: 1000, y: 2100 }], { method: "api" });
  await wait(60);
  assert.match(said.at(-1), /Carter drove Cart 18 yards, a Trot/);
  assert.equal(V.planMove(cart, { path: [{ x: 1100, y: 2200 }, { x: 1100, y: 1900 }], yards: 6 }, { trot: true }).ok, false, "a trot's yards are spent");
  assert.equal(V.planMove(cart, { path: [{ x: 1100, y: 2200 }, { x: 1100, y: 1900 }], yards: 6 }, { run: true }).yards, 6);
  game.combats.splice(game.combats.indexOf(c), 1);
});

// ---------------------------------------------------------------- what the code review found (2026-12-23)
const share = (a) => a.items.find((i) => i.flags.world?.malusHarness);

test("out of harness an animal carries no share of the load; one pulling on another map keeps its own", async () => {
  reset();
  const f = scene("Smithy"); canvas.scene = f;
  const cart = token(f, wheeled("Trade Cart", { owner: gundrik, sheet: "Cart" }), 1000, 1000), mule = token(f, horse("Mule", { owner: gundrik }), 700, 1100);
  token(f, gundrik, 900, 1200);
  await click(dustin, gundrik, "hitch", cart, { with: mule.id });
  assert.ok(share(mule.actor), "in harness it has one");
  await click(dustin, gundrik, "unhitch", cart, { with: mule.id });
  assert.equal(share(mule.actor), undefined, "and out of it, none");
  await click(dustin, gundrik, "hitch", cart, { with: mule.id });
  const next = scene("Further on");
  await V.arrive(token(next, gundrik, 1000, 1000));
  assert.ok(next.tokens.some((t) => t.actorId === mule.actorId), "it came with the cart");
  await cart.delete();
  await wait();
  assert.ok(share(mule.actor), "the old map's cart is gone, the mule still pulls on the new one");
  assert.deepEqual([mule.actor.flags.world.malusMount.state, cart.actor.flags.world.malusVehicle.team], ["hitched", [mule.actorId]]);
  await V.sold(gundrik, cart.actorId);
  assert.deepEqual([share(mule.actor), mule.actor.flags.world.malusMount.state], [undefined, "led"]);
});

test("a PC's horse in the DM's cart is led again when that cart is gone, or stays behind on the last map", async () => {
  reset();
  const f = scene("Toll"); canvas.scene = f;
  const pc = actor("Sable Test", { type: "character", owners: ["u1"], species: "Human" }), cart = token(f, wheeled("Tinker's Cart", { sheet: "Cart" }), 1000, 1000), roan = token(f, horse("Roan", { owner: pc }), 700, 1100);
  token(f, pc, 900, 1200);
  await click(dustin, pc, "hitch", cart, { with: roan.id });
  assert.equal(roan.actor.flags.world.malusMount.state, "hitched");
  const next = scene("The next ford"), there = token(next, pc, 1000, 1000);
  await globalThis.MalusMount.arrive(there);
  assert.deepEqual([roan.actor.flags.world.malusMount.state, share(roan.actor), roan.flags.world.malusTeam], ["led", undefined, undefined]);
  assert.ok(next.tokens.some((t) => t.actorId === roan.actorId), "beside its owner, as any led animal");
  roan.x = 700; roan.y = 1100;
  canvas.scene = f;
  await click(dustin, pc, "hitch", cart, { with: roan.id });
  assert.equal(roan.actor.flags.world.malusMount.state, "hitched");
  await cart.delete();
  await wait();
  assert.deepEqual([roan.actor.flags.world.malusMount.state, roan.flags.world.malusTeam, share(roan.actor)], ["led", undefined, undefined]);
});

test("a button pressed twice moves its goods once", async () => {
  reset();
  const f = scene("Granary"); canvas.scene = f;
  const pc = actor("Hasty Test", { type: "character", owners: ["u1"], items: [{ name: "Anvil", type: "trapping", system: { quantity: { value: 1 }, encumbrance: { value: 6 } } }] });
  const cart = token(f, wheeled("Cart"), 1000, 1000); token(f, pc, 900, 1000);
  const slow = cart.actor.createEmbeddedDocuments;
  cart.actor.createEmbeddedDocuments = async function (...a) { await wait(20); return slow.apply(this, a); };
  const m = { op: "load", animal: cart.id, scene: f.id, item: pc.items[0].id, amount: 1 }, own = await load("vehicle-own.js");
  await Promise.all([own.onAsk(m, { pc }), own.onAsk(m, { pc })]);
  assert.deepEqual([cart.actor.items.length, pc.items.length], [1, 0]);
});

test("a vehicle with no room on a map is offered again, and says so", async () => {
  reset();
  const f = scene("Alley"); canvas.scene = f;
  const pc = actor("Narrow Test", { type: "character", owners: ["u1"] }), a = wheeled("Long Wagon", { owner: pc, sheet: "Heavy Wagon", w: 2, h: 4 });
  f.dimensions.sceneRect = { x: 0, y: 0, width: 300, height: 300 };
  await V.arrive(token(f, pc, 100, 100));
  assert.match(said.at(-1), /found no room beside Narrow/);
  assert.equal(ask(pc, f, "vbring").label, "Bring Long Wagon");
  await click(dustin, pc, "vbring", a);
  assert.match(whispers.at(-1).content, /Long Wagon finds no room beside Narrow here/);
  f.dimensions.sceneRect = { x: 0, y: 0, width: 4000, height: 4000 };
  await click(dustin, pc, "vbring", a);
  assert.ok(f.tokens.some((t) => t.actorId === a.id));
});

test("in harness a Run is twice the Walk, whatever Stride the horse has; a name taken gets a number", async () => {
  reset();
  const f = scene("Heath"); canvas.scene = f;
  const cart = token(f, wheeled("Cart"), 1000, 2000), cob = token(f, horse("Cob", { move: 8, traits: ["Trained (Drive)", "Stride"] }), 1000, 1700);
  await V.team(f.id, cart.id, [cob.id]);
  assert.deepEqual(V.pacesOf(cart), { walk: 16, trot: 24, run: 32 });
  assert.equal(V.runOf(cart), 32);
  const pc = actor("Wealthy Test", { type: "character", owners: ["u1"] }), buy = () => V.paid({ vehicle: { pack: "wfrp4e-eis.actors", id: "e1", name: "Light Wagon" }, actor: pc.id });
  assert.deepEqual([(await buy()).name, (await buy()).name], ["Wealthy's Light Wagon", "Wealthy's Light Wagon 2"]);
  assert.equal(V.forSale(pc, "Wealthy's Light Wagon 2").name, "Wealthy's Light Wagon 2");
  assert.equal(V.forSale(pc, "rocking wagon"), null);
  assert.equal(await V.sheetFor("toy light wagon"), null, "a shop's vehicle goes by its whole name");
});

// ---------------------------------------------------------------- the road
const roadCart = async () => {
  reset();
  for (const a of game.actors.filter((x) => x.type === "vehicle")) game.actors.splice(game.actors.indexOf(a), 1);
  const f = scene("The Bögen road"); game.scenes.active = f; canvas.scene = f;
  const gundrik = actor("Gundrik Gimlisnev", { type: "character", owners: ["u1"], move: 3 }), miri = actor("Miri Starling", { type: "character", owners: ["u2"], move: 5, skills: { Drive: 5 } });
  const cart = token(f, wheeled("Gundrik's Cart", { owner: gundrik, sheet: "Cart" }), 1000, 1000), g = token(f, gundrik, 900, 1200), m = token(f, miri, 1200, 1000);
  const nag = actor("Dobbin", { type: "creature", owners: ["u1"], move: 5, flags: { malusMount: { owner: gundrik.id, state: "hitched" } } }), n = token(f, nag, 1000, 800);
  nag.system.characteristics = { t: { bonus: 4 } };
  await V.team(f.id, cart.id, [n.id]);
  return { f, gundrik, miri, cart, g, m, nag, pcs: [gundrik, miri] };
};
const road = () => globalThis.MalusVehicle.road;

test("a journey: who sets the pace, who rides and who walks, who has the reins; the players' word seats them", async () => {
  const { cart, g, gundrik, miri, pcs } = await roadCart();
  const walking = road().plan("cart", { pcs });
  assert.deepEqual([walking.move, walking.halve], [3, false]);
  assert.match(walking.line, /Gundrik on foot sets the pace at Move 3.*in harness: Dobbin; aboard: nobody; beside it: Gundrik on foot and Miri on foot\. Nobody has had the reins yet/);
  await globalThis.MalusAboard.crew(cart.parent.id, cart.id, []);
  await click(dustin, gundrik, "getin", cart);
  await click(dustin, gundrik, "reins", cart);
  const one = road().plan("Gundrik's Cart", { pcs });
  assert.match(one.line, /By Gundrik's Cart: .*aboard: Gundrik; beside it: Miri on foot\. Gundrik has the reins with no advances in Drive: a Drive Test every Stage\. Load 6 of 25 Enc/);
  const both = road().plan("cart", { pcs, aboard: "all", driver: "Miri" });
  assert.deepEqual([both.move, both.halve], [5, false], "a horse of Move 5 does not halve the Stages");
  assert.match(both.line, /Dobbin sets the pace at Move 5.*aboard: Gundrik and Miri\. Miri has the reins\./);
  assert.deepEqual(road().plan("coach", { pcs }).halve, true, "a public coach's Move 6 does");
  assert.match(road().plan("wagon", { pcs }).error, /no vehicle "wagon" here \(there is Gundrik's Cart\)/);
  assert.match(road().plan("cart", { pcs, aboard: "Lambert" }).error, /nobody called "Lambert"/);
  await game.actors.get(cart.actorId).update({ "flags.world.malusVehicle.state": "left", "flags.world.malusVehicle.place": "at the Bell" });
  assert.match(road().plan("cart", { pcs }).error, /was left at the Bell/);
  assert.ok(miri && g);
});

test("a Stage: no Test for a good road and a skilled driver; a PC's owed for a bad road, rain or no Drive; -6 SL rolls the mishap", async () => {
  const { cart, pcs } = await roadCart();
  const go = (o) => road().stage("cart", { pcs, stage: 2, aboard: "all", ...o });
  assert.match((await go({}))[0], /Nobody has the reins of Gundrik's Cart: ask who drives/);
  assert.match((await go({ driver: "Miri", weather: "Fair" }))[0], /Miri drives Gundrik's Cart: a good road .* no Test/);
  assert.equal(given.length, 0);
  assert.match((await go({ driver: "Miri", road: "bad", weather: "Downpour", difficulty: "Hard" }))[0], /Miri drives .* owes a Hard \(-20\) Drive Test for this Stage \(a bad road, downpour\)/);
  assert.deepEqual([given[0].who, given[0].skill, given[0].difficulty, given[0].asker, given[0].data.stage], ["Miri Starling", "Drive", "Hard", "vehicle_stage", 2]);
  assert.match((await go({ driver: "Gundrik", weather: "Fair" }))[0], /Gundrik drives .* \(no Drive\)/);
  const back = (ok, sl) => handlers.vehicle_stage({ entry: { data: given[0].data }, actor: pcs[1], result: { ok, sl } });
  assert.match(await back(true, 1), /holds: Gundrik's Cart keeps the road/);
  assert.match(await back(false, -2), /Miri failed .*-2 SL\): it costs Gundrik's Cart time, and you say how/);
  V.test.mishaps([{ roll: 63, text: "Damaged" }]);
  assert.match(await back(false, -6), /Vehicle Mishap \(rolled 63\): Damaged\. Gundrik's Cart is Damaged: a walk at most/);
  assert.equal(game.actors.get(cart.actorId).flags.world.malusVehicle.harm, "damaged");
  assert.match((await road().run("cart", { pcs, miles: 2, driver: "Miri" }))[0], /damaged: a walk at most/);
  assert.match((await road().stage("coach", { pcs, road: "bad" }))[0], /its own drivers see to the road/);
});

test("a Run: the driver's Test each mile, 10 harder each time, to the first failure; then each animal's Endurance in the open", async () => {
  const { cart, miri, nag, pcs } = await roadCart(), felt = [];
  nag.addCondition = async (c) => { felt.push(c); };
  await cart.actor.createEmbeddedDocuments("Item", [{ name: "Bricks", type: "trapping", system: { quantity: { value: 1 }, encumbrance: { value: 18 } } }]);
  assert.match((await road().run("cart", { pcs, miles: 3, driver: "Miri", aboard: "all" })).join(" "), /at a Run, 3 miles, 10 miles an hour.*Miri owes the Drive Test for mile 1 of 3: it is in their player's window/);
  const land = (ok, sl) => handlers.vehicle_run({ entry: { data: given.at(-1).data }, actor: miri, result: { ok, sl } });
  assert.match(await land(true, 0), /^Mile 1 of 3 is run\. Miri owes the Drive Test for mile 2 of 3 \(-10\)/);
  assert.equal(given.at(-1).modifier, -10);
  assert.equal(given.at(-1).slBonus, -2, "the same people on it: 30 Enc of 25, though its sheet lists nobody");
  dice.push({ ok: false, sl: -6 });
  V.test.hurts([9]);
  V.test.mishaps([{ roll: 85, text: "Broken" }]);
  V.test.throws([12, 7, 7, 7, 7]);
  const end = await land(false, -7);
  assert.match(end, /Miri failed the Drive Test in mile 2 of 3 \(-7 SL\): the team drops to a Walk/);
  assert.match(end, /Dobbin fails its Endurance: 2 Fatigued and 5 Wounds \(rolled 9, less TB 4\), 7 left/);
  assert.match(end, /Vehicle Mishap \(rolled 85\): Crash\./, "Broken at more than a walk is a Crash");
  assert.match(end, /> Damage: Gundrik's Cart, 12, the crash.*> Damage: Miri Starling, 7, roll, the crash/, "each who rides takes 2d10 (no fight engine here: the line to put it on)");
  assert.deepEqual([felt, given.length], [["fatigued", "fatigued"], 2]);
  assert.match((await road().stage("cart", { pcs }))[0], /crashed and goes nowhere until it is mended/);
  assert.ok(cart);
});

test("hours at a trot by the team's own limits; a handcart only walks", async () => {
  const { pcs, f, gundrik } = await roadCart();
  const trot = await road().pace("cart", { pcs, pace: "trot", hours: 1, aboard: "all", driver: "Miri" });
  assert.match(trot[0], /^Dobbin \(in harness\): trot at 7\.5 mph, 7\.5 miles in 1 h; it keeps a trot 4 h \(TB 4\)\./);
  assert.match((await road().pace("cart", { pcs, pace: "trot", hours: 1, driver: "Miri" }))[0], /trot at 4\.5 mph/, "Gundrik on foot beside it holds it back");
  assert.match((await road().pace("cart", { pcs, pace: "canter", hours: 0.01, driver: "Miri" })).at(-1), /a Run: Miri owes a Drive Test every mile/);
  token(f, wheeled("Handcart", { owner: gundrik, w: 1, h: 1 }), 3000, 3000);
  assert.match(road().plan("handcart", { pcs }).error, /nobody is at the handles of Handcart \(it takes 1\): ask who takes them/, "code never picks who pushes it");
  assert.match((await road().pace("handcart", { pcs, pace: "trot", hours: 1, driver: "Gundrik" }))[0], /a walk is all it does/);
  const plan = road().plan("handcart", { pcs, driver: "Gundrik and Miri", aboard: "all" });
  assert.deepEqual([plan.move, plan.halve], [3, false]);
  assert.match(plan.line, /at the handles: Gundrik and Miri; aboard: nobody/);
  assert.match(road().plan("handcart", { pcs, driver: "Miri" }).line, /at the handles: Miri; aboard: nobody; beside it: Gundrik on foot/);
  assert.match(road().plan("handcart", { pcs, driver: "Miri and Otto" }).error, /nobody called "Otto"/);
});
