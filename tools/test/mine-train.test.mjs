// The mine train (issue #214 Build 2): a Mining Carriage's numbers by the Dwarfs book, carts hooked on, a Critical that
// derails it, a Move refused until "> Do: rails" says it was lifted back. sky-engine.js, sky.js, do.js on a small Foundry.
import { test } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, load } from "./small-foundry.mjs";

const E = await load("sky-engine.js"), S = await load("sky.js"), D = await load("do.js");
const sc = scene("The deep road", { where: "indoor" });
globalThis.game.scenes.active = sc;
const carriage = (name = "Mining Carriage") => { const a = actor(name, { type: "vehicle", vehicle: { type: "water", move: 3 }, status: { wounds: { value: 0, max: 0 }, carries: { max: 0 } } }); a.system.characteristics = { t: { initial: 0 } }; return a; };
const env = { scene: sc, mode: "campaign", actors: globalThis.game.actors, isPlayerToken: (t) => t.actor?.type === "character" };

test("the book's numbers, and what each cart hooked on changes", () => {
  assert.deepEqual(E.mineTrainSheet(), { t: 55, wounds: 60, move: 6, carries: 200, type: "land", carts: 0 });
  assert.deepEqual(E.mineTrainSheet({ carts: 2 }), { t: 55, wounds: 60, move: 4, carries: 400, type: "land", carts: 2 });
  assert.equal(E.mineTrainSheet({ carts: 9 }).move, 1, "never slower than Move 1");
  assert.equal(E.mineTrainSheet({ carts: -3 }).carts, 0);
  assert.deepEqual([E.isMineTrain(["Mining Carriage"]), E.isMineTrain("the mining carriage / Old Grumbler"), E.isMineTrain(["Cart"]), E.isMineTrain(["Gyrocopter"])], [true, true, false, false]);
});

test("a Mining Carriage's sheet gets the book's numbers and starts whole; another vehicle's sheet is left alone", async () => {
  const a = carriage();
  assert.equal(await S.whole(a), true);
  assert.deepEqual([a.system.characteristics.t.initial, a.system.status.wounds, a.system.details.move.value, a.system.status.carries.max, a.system.vehicleType], [55, { value: 60, max: 60 }, 6, 200, "land"]);
  a.system.status.wounds.value = 21;
  assert.equal(await S.whole(a), false, "nothing to set a second time, and one that was hit stays hit");
  assert.equal(a.system.status.wounds.value, 21);
  const cart = actor("Cart", { type: "vehicle", vehicle: { type: "land", move: 4 }, status: { wounds: { value: 0, max: 30 } } });
  await S.whole(cart);
  assert.deepEqual([cart.system.details.move.value, cart.system.status.wounds.value], [4, 30]);
});

test("carts on the cast, a Critical derails it, a Move is refused until the DM's line puts it back", async () => {
  const a = carriage("Mining Carriage"), td = token(sc, a, 1000, 1000);
  await S.whole(a);
  assert.equal(await S.carts(sc.id, td.id, 2), "Mining Carriage pulls 2 carts: Carries 400, Move 4.");
  assert.deepEqual([a.system.details.move.value, a.system.status.carries.max, td.flags.world.malusRails.carts], [4, 400, 2]);
  const wagon = token(sc, actor("Wagon", { type: "vehicle", vehicle: { type: "land" } }), 1400, 1000);
  assert.match(await S.carts(sc.id, wagon.id, 1), /takes no carts/);
  assert.equal(await S.derail(wagon), "");
  assert.equal(S.railsStatus(sc), "");
  assert.match(await S.derail(td), /Mining Carriage is off its rails \(derailed\): it does not move until it is lifted back.*"> Do: rails Mining Carriage"/);
  assert.equal(S.derailed(td), true);
  assert.match(S.railsStatus(sc), /Mining Carriage is derailed, off the rails until "> Do: rails <carriage>"/);
  assert.match(await S.moveLine(sc, { who: "Mining Carriage", to: "the gate", how: {} }, async () => "ok"), /^refused: \[Move\] Mining Carriage is derailed: it goes nowhere until it is lifted back/);
  assert.match(await D.runLine({ form: "rails", args: { token: "Wagon" } }, env), /^failed: Wagon is no Mining Carriage/);
  assert.equal(await D.runLine({ form: "rails", args: { token: "Mining Carriage" } }, env), "ok: Mining Carriage is back on its rails and may move again");
  assert.equal(S.derailed(td), false);
  assert.equal(await D.runLine({ form: "rails", args: { token: "Mining Carriage" } }, env), "ok: Mining Carriage stands on its rails already: nothing changed");
  assert.doesNotMatch(String(await S.moveLine(sc, { who: "Mining Carriage", to: "the gate", how: {} }, async () => "ok")), /derailed/);
});
