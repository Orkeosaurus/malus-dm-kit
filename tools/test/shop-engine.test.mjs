// Tests for shopping and coin (issue #95, 2026-12-15; brief project-files/briefs/shopping.md): the pure engine
// (malus-narrator/shop-engine.js): coin, prices with Qualities, Flaws and a haggle's percent, rarity steps, the book's
// availability table and stock, one stock roll standing for an item in a place, a buyer for a sale, the haggle's words.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
// The real check is the PC step (the brief's "How to check it worked", dm-kit/build-test/shopping/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/shop-engine.js")).href);

// ---------- coin ----------
test("coin is read in the book's and the kit's ways, in brass pennies", () => {
  assert.equal(E.parseCoin("2gc 10ss"), 2 * 240 + 120);
  assert.equal(E.parseCoin("+2gc 10ss"), 600);
  assert.equal(E.parseCoin("3ss"), 36);
  assert.equal(E.parseCoin("-3ss"), null);
  assert.equal(E.parseCoin("2gc10ss"), 600, "written close up");
  assert.equal(E.parseCoin("1gc2ss6bp"), 240 + 24 + 6, "the system's own money string");
  assert.equal(E.parseCoin("2s6d"), 30);
  assert.equal(E.parseCoin("\u2212 1 GC"), null);
  assert.equal(E.parseCoin("3 SS"), 36);
  assert.equal(E.parseCoin("1 GC 4 SS 6 BP"), 240 + 48 + 6);
  assert.equal(E.parseCoin("15d"), 15);
  assert.equal(E.parseCoin("15bp"), 15);
  assert.equal(E.parseCoin("12/-"), 144, "the book's 12/- is twelve shillings");
  assert.equal(E.parseCoin("22/6"), 22 * 12 + 6);
  assert.equal(E.parseCoin("12GC 10/–"), 12 * 240 + 120, "the book's own en dash");
  assert.equal(E.parseCoin("2 crowns"), 480);
  assert.equal(E.parseCoin("5 shillings"), 60);
  assert.equal(E.parseCoin("3 pennies"), 3);
  assert.equal(E.parseCoin(36), 36, "a bare number is brass pennies");
  assert.equal(E.parseCoin("a lot"), null);
  assert.equal(E.parseCoin(""), null);
  assert.equal(E.parseCoin(null), null);
});
test("coin is written the book's way", () => {
  assert.equal(E.coinText(7 * 240), "7 GC");
  assert.equal(E.coinText(6 * 240 + 6 * 12), "6 GC 6/-");
  assert.equal(E.coinText(240 + 18), "1 GC 1/6");
  assert.equal(E.coinText(30), "2/6");
  assert.equal(E.coinText(144), "12/-");
  assert.equal(E.coinText(6), "6d");
  assert.equal(E.coinText(0), "nothing");
  assert.equal(E.parseCoin(E.coinText(271)), 271, "what it writes it reads");
});
test("the system's pay string", () => {
  assert.equal(E.payString(271), "1gc2ss7bp");
  assert.equal(E.payString(0), "0gc0ss0bp");
});

// ---------- rarity and price (Core p. 292) ----------
test("rarity names: the item's own, the system's keys, the book's words", () => {
  assert.equal(E.rarityOf("Scarce"), "scarce");
  assert.equal(E.rarityOf("WFRP4E.Availability.Rare"), "rare");
  assert.equal(E.rarityOf("exotic"), "exotic");
  assert.equal(E.rarityOf("none"), null);
  assert.equal(E.rarityOf(""), null);
  assert.equal(E.sizeOf("Town"), "town");
  assert.equal(E.sizeOf("MARKET.City"), "city");
  assert.equal(E.sizeOf("hamlet"), "village", "a hamlet counts as a village");
  assert.equal(E.sizeOf("farm"), "village", "so does a farm (the DM Helper's place sizes)");
  assert.equal(E.sizeOf("metropolis"), null);
});
test("a Quality doubles the price and is a step rarer; a Flaw halves it and is a step commoner", () => {
  assert.deepEqual(E.craft({ bp: 240, rarity: "common", qualities: 2 }).bp, 960, "the book's spade: Fine and Durable, quadruple");
  assert.equal(E.craft({ bp: 240, rarity: "common", qualities: 2 }).rarity, "rare", "Common to Rare");
  const chain = E.craft({ bp: 4 * 240, rarity: "rare", flaws: 2 });
  assert.equal(chain.bp, 240, "the book's chainmail: Bulky and Unreliable, a quarter");
  assert.equal(chain.rarity, "common", "Rare to Common");
  assert.equal(E.craft({ bp: 100, rarity: "exotic", flaws: 2 }).rarity, "exotic", "Exotic is never made commoner by a Flaw");
  assert.equal(E.craft({ bp: 100, rarity: "exotic", flaws: 2 }).bp, 25, "but its price still halves");
  assert.equal(E.craft({ bp: 100, rarity: "rare", qualities: 3 }).rarity, "exotic", "no rarer than Exotic");
  assert.equal(E.craft({ bp: 100, rarity: "common", flaws: 3 }).rarity, "common", "no commoner than Common");
  assert.equal(E.craft({ bp: 7, rarity: "common", flaws: 1 }).bp, 4, "rounded to the nearest penny");
  assert.match(E.craft({ bp: 240, rarity: "common", qualities: 1 }).note, /Core p\. 292/);
  assert.equal(E.craft({ bp: 240, rarity: "scarce" }).note, "");
});
test("a haggle's percent off, and refusals past the book's 20%", () => {
  assert.equal(E.offPrice(7 * 240, 10), 1512);
  assert.equal(E.offPrice(7 * 240, 20), 1344);
  assert.equal(E.offPrice(5, 10), 5, "rounded to the nearest penny");
  assert.equal(E.offPrice(100, 0), 100);
  assert.equal(E.checkOff(10), null);
  assert.equal(E.checkOff(0), null);
  assert.match(E.checkOff(30), /up to 20%/);
  assert.match(E.checkOff(-10), /up to 20%/);
  assert.match(E.checkOff("lots"), /up to 20%/);
});

// ---------- availability (Core pp. 290-291) ----------
test("the book's table: Common in stock, Scarce 30/60/90, Rare 15/30/45, Exotic not in stock", () => {
  const T = E.BOOK_TABLE;
  assert.equal(E.chanceOf(T, "village", "scarce").chance, 30);
  assert.equal(E.chanceOf(T, "town", "scarce").chance, 60);
  assert.equal(E.chanceOf(T, "city", "scarce").chance, 90);
  assert.equal(E.chanceOf(T, "village", "rare").chance, 15);
  assert.equal(E.chanceOf(T, "town", "rare").chance, 30);
  assert.equal(E.chanceOf(T, "city", "rare").chance, 45);
  assert.equal(E.chanceOf(T, "town", "common").auto, "in");
  assert.equal(E.chanceOf(T, "city", "exotic").auto, "out");
  assert.equal(E.chanceOf(T, "town", "scarce", 10).chance, 70, "+10 for a diligent shopper or a fitting career");
  assert.equal(E.chanceOf(T, "town", "scarce", 20).chance, 80);
});
test("stock by the book's rule of thumb: a village one, a town 1d10, a city the GM's; Common doubled, Rare halved up", () => {
  const T = E.BOOK_TABLE;
  assert.equal(E.chanceOf(T, "village", "scarce").stock, "1");
  assert.equal(E.chanceOf(T, "village", "common").stock, "2");
  assert.equal(E.chanceOf(T, "village", "rare").stock, "1");
  assert.equal(E.chanceOf(T, "town", "scarce").stock, "1d10");
  assert.equal(E.chanceOf(T, "town", "common").stock, "2d10");
  assert.equal(E.chanceOf(T, "town", "rare").stock, "ceil(1d10/2)");
  assert.equal(E.chanceOf(T, "city", "scarce").stock, null, "a city: as many as the GM deems");
});
test("the mod is the book's +10 or +20 only", () => {
  assert.equal(E.checkMod(0), null);
  assert.equal(E.checkMod(10), null);
  assert.equal(E.checkMod(20), null);
  assert.match(E.checkMod(15), /\+10 or \+20/);
  assert.match(E.checkMod(-10), /\+10 or \+20/);
});
test("the system's own table is read when it is whole, else null", () => {
  const sys = {
    "MARKET.Village": { "WFRP4E.Availability.Common": { test: 100, stock: "2" }, "WFRP4E.Availability.Scarce": { test: 30, stock: "1" },
      "WFRP4E.Availability.Rare": { test: 15, stock: "1" }, "WFRP4E.Availability.Exotic": { test: 0, stock: "0" } },
    "MARKET.Town": { "WFRP4E.Availability.Common": { test: 100, stock: "2d10" }, "WFRP4E.Availability.Scarce": { test: 60, stock: "1d10" },
      "WFRP4E.Availability.Rare": { test: 30, stock: "1d5" }, "WFRP4E.Availability.Exotic": { test: 0, stock: "0" } },
    "MARKET.City": { "WFRP4E.Availability.Common": { test: 100, stock: "∞" }, "WFRP4E.Availability.Scarce": { test: 90, stock: "∞" },
      "WFRP4E.Availability.Rare": { test: 45, stock: "∞" }, "WFRP4E.Availability.Exotic": { test: 0, stock: "0" } },
  };
  const t = E.tableFrom(sys);
  assert.equal(E.chanceOf(t, "town", "rare").stock, "1d5", "the system's own stock die");
  assert.equal(E.chanceOf(t, "city", "scarce").stock, null, "∞ is the GM's");
  assert.equal(E.chanceOf(t, "town", "scarce").chance, 60);
  const loc = { "MARKET.Village": "Dorf", "MARKET.Town": "Stadt", "MARKET.City": "Großstadt" };
  assert.ok(E.tableFrom(sys, (k) => loc[k] ?? k), "localized names still read by their keys");
  assert.equal(E.tableFrom({ "MARKET.Town": sys["MARKET.Town"] }), null, "a part of a table is not used");
  assert.equal(E.tableFrom(null), null);
});
test("a stock roll's answer", () => {
  const r = E.stockResult({ item: "Crossbow", rarity: "scarce", size: "town", chance: 60, roll: 34, stock: 2 });
  assert.equal(r.inStock, true);
  assert.equal(r.text, "Crossbow, Scarce, in a town: 60%, rolled 34. In stock: 2.");
  const f = E.stockResult({ item: "Crossbow", rarity: "scarce", size: "town", chance: 70, mod: 10, why: "Gundrik is a Fence", roll: 81 });
  assert.equal(f.inStock, false);
  assert.match(f.text, /^Crossbow, Scarce, in a town: 60% \+10 \(Gundrik is a Fence\) = 70%, rolled 81\. Not in stock/);
  assert.match(f.text, /again next week/, "a town: try again next week (Core p. 291)");
  const v = E.stockResult({ item: "Crossbow", rarity: "scarce", size: "village", chance: 30, roll: 81 });
  assert.match(v.text, /another settlement/, "a village: only in another settlement");
  const c = E.stockResult({ item: "Crossbow", rarity: "scarce", size: "city", chance: 90, roll: 5, stock: null });
  assert.match(c.text, /In stock: as many as you rule/);
  const com = E.stockResult({ item: "Rope", rarity: "common", size: "village", auto: "in", stock: 2 });
  assert.match(com.text, /^Rope, Common: in stock in a village, no roll \(Core p\. 290\)\. In stock: 2\./);
  const ex = E.stockResult({ item: "Hochland Long Rifle", rarity: "exotic", size: "city", auto: "out" });
  assert.equal(ex.inStock, false);
  assert.match(ex.text, /not in stock .*only if you say so, or by commission/);
});
test("one stock roll stands: the same day always; a week in a town or city; a village's fail until another settlement", () => {
  const rec = (o) => ({ day: 100, size: "town", inStock: false, ...o });
  assert.equal(E.stands(rec({}), 100), true, "the same day");
  assert.equal(E.stands(rec({}), 106), true, "a town: a fail stands for a week");
  assert.equal(E.stands(rec({}), 107), false, "a town: next week, try again");
  assert.equal(E.stands(rec({ inStock: true }), 106), true);
  assert.equal(E.stands(rec({ inStock: true }), 107), false);
  assert.equal(E.stands(rec({ size: "village" }), 400), true, "a village's fail stands");
  assert.equal(E.stands(rec({ size: "village", inStock: true }), 107), false, "a village's pass for a week, like a town's");
  assert.equal(E.stands(null, 100), false);
  assert.equal(E.stockKey("The Red Moon", "Crossbow", "scarce"), E.stockKey(" the red moon ", "CROSSBOW", "Scarce"));
  assert.notEqual(E.stockKey("Ubersreik", "Crossbow", "scarce"), E.stockKey("Ubersreik", "Crossbow", "rare"), "a better one is another roll");
});

// ---------- selling (Core p. 291) ----------
test("a buyer: half the listed price; each halving of the asking price a step easier", () => {
  assert.equal(E.buyerRarity("exotic", 0), "exotic");
  assert.equal(E.buyerRarity("exotic", 2), "scarce", "the book's Hochland Longrifle: two halvings, Exotic to Scarce");
  assert.equal(E.buyerRarity("scarce", 3), "common");
  assert.equal(E.halvingsOf("half"), 1);
  assert.equal(E.halvingsOf("quarter"), 2);
  assert.equal(E.halvingsOf("eighth"), 3);
  assert.equal(E.halvingsOf(""), 0);
  assert.equal(E.halvingsOf(undefined), 0);
  assert.equal(E.halvingsOf("base"), 0);
  assert.equal(E.halvingsOf("12GC 10/-", 50 * 240), 2, "the book's example: 50 GC base, 12 GC 10/- asked");
  assert.equal(E.halvingsOf("50GC", 50 * 240), 0);
  assert.equal(E.halvingsOf("30GC", 50 * 240), 0, "less than a half is no step");
  assert.equal(E.halvingsOf("nonsense", 100), null);
  assert.equal(E.halvingsOf("2"), 2, "a bare number counts halvings");
  assert.equal(E.halvingsOf("4"), 4);
  assert.equal(E.halvingsOf("40", 100), null, "never read as 40 pennies");
  const b = E.buyerAsk(100 * 240, 2);
  assert.equal(b.base, 50 * 240);
  assert.equal(b.asking, 12 * 240 + 120);
});

// ---------- haggling (Core p. 291, Dealmaker p. 135) ----------
test("a haggle won: 10% off; Dealmaker 20%; a win by 6 or more up to 20% at the DM's call", () => {
  const w = E.haggle({ pc: "Gundrik", sl: 3, vs: 0 });
  assert.equal(w.winner, "pc");
  assert.equal(w.off, 10);
  assert.equal(w.text, "Gundrik wins by 3: 10% off (Core p. 291). Offer it with off: 10.");
  const d = E.haggle({ pc: "Gundrik", sl: 1, vs: 0, dealmaker: true });
  assert.equal(d.off, 20);
  assert.match(d.text, /Dealmaker: 20% off \(Core pp\. 135, 291\)\. Offer it with off: 20\./);
  const a = E.haggle({ pc: "Gundrik", sl: 6, vs: 0 });
  assert.equal(a.off, 10);
  assert.equal(a.upTo, 20);
  assert.match(a.text, /^Gundrik wins by 6, a very large win: 10% off, up to 20% at your call/);
  assert.equal(E.haggle({ pc: "Gundrik", sl: 6, vs: 2 }).upTo, undefined, "a win by 4 is 10%");
});
test("a haggle lost, tied or a sale", () => {
  const l = E.haggle({ pc: "Gundrik", sl: -1, vs: 1, trader: "the armourer" });
  assert.equal(l.winner, "trader");
  assert.equal(l.off, 0);
  assert.match(l.text, /^The armourer wins by 2: the listed price, and the trader is wary \(Core p\. 291\)\.$/);
  const t1 = E.haggle({ pc: "Gundrik", sl: 2, vs: 2, skill: 45, vsSkill: 40 });
  assert.equal(t1.winner, "pc", "equal SL: the higher Haggle wins (Core p. 153)");
  assert.match(t1.text, /^Equal SL; Gundrik's Haggle 45 beats 40: /);
  const t2 = E.haggle({ pc: "Gundrik", sl: 2, vs: 2, skill: 40, vsSkill: 40 });
  assert.equal(t2.winner, "tie");
  assert.match(t2.text, /stalemate .* or both roll again, and say which/);
  const t3 = E.haggle({ pc: "Gundrik", sl: 2, vs: 2 });
  assert.equal(t3.winner, "tie", "no skills known: the DM compares them");
  const s = E.haggle({ pc: "Gundrik", sl: 2, vs: 0, selling: true });
  assert.equal(s.off, 10);
  assert.match(s.text, /10% more \(Core p\. 291\)\. Sell it with price: <the price plus 10%>\./);
  assert.match(E.haggle({ pc: "Gundrik", sl: "x", vs: 0 }).error, /sl/);
});

// ---------- the answers ----------
test("find's line for one item", () => {
  const line = E.itemLine({ name: "Crossbow", bp: 7 * 240, rarity: "scarce", enc: 2, qualities: ["Damaging"], flaws: ["Reload 2"], pack: "Core Rulebook", qty: 1 });
  assert.equal(line, "Crossbow: 7 GC, Scarce, Enc 2; Damaging; Reload 2 (Core Rulebook)");
  assert.equal(E.itemLine({ name: "Bolt", bp: 60, rarity: "common", enc: 0, qty: 12, pack: "Core Rulebook" }), "Bolt (12): 5/-, Common, Enc 0 (Core Rulebook)");
});

// ---------------------------------------------------------------- fares (driven vehicles #131; Core p. 262)
test("a fare by the book: per mile, per town district, per 20 yards; for as many as pay; what it is not is said", () => {
  assert.deepEqual(E.fare({ by: "coach", miles: 20 }), { bp: 40, what: "20 miles inside a coach" });
  assert.deepEqual(E.fare({ by: "coach top", miles: 20, people: 3 }), { bp: 60, what: "20 miles on top of a coach for 3" });
  assert.equal(E.fare({ by: "barge cabin", miles: 10 }).bp, 50);
  assert.equal(E.fare({ by: "Barge deck", miles: 10 }).bp, 20);
  assert.deepEqual(E.fare({ by: "cab", districts: 2 }), { bp: 6, what: "2 town districts in a cab" });
  assert.deepEqual(E.fare({ by: "ferry", yards: 50 }), { bp: 3, what: "a ferry over 50 yards" });
  assert.match(E.fare({ by: "cab", miles: 2 }).error, /districts/);
  assert.match(E.fare({ by: "balloon", miles: 2 }).error, /coach, coach top, barge cabin, barge deck, cab, ferry/);
  assert.match(E.fare({ by: "coach" }).error, /miles/);
});
