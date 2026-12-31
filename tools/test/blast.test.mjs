// Tests for scatter and Blast by code (2026-12-20, issues #120 and #121, found by the #79 fight test; thread "Fix
// scatter and Blast fight rules"): blast-engine.js (the rules and the geometry) and fight.js's glue (the line, the
// card, the harm), on a mock of the few Foundry globals they read. Run anywhere with Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/fight-rules/test-fight-rules.mjs --only t in the PC step (WFRP4e 10.1.2).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const B = await import(MOD("blast-engine.js"));
const F = await import(MOD("fight.js"));

// ---------- the weapon ----------
const weapon = (name, group, { blast = null, raw = null, damage = "+12", Damage = 12, special = "" } = {}) => ({
  name, type: "weapon",
  system: { weaponGroup: { value: group }, damage: { value: damage }, Damage, special: { value: special },
    ...(blast != null ? { properties: { qualities: blast ? { blast: { value: blast } } : {} } } : {}),
    ...(raw ? { qualities: { value: raw } } : {}) },
});
test("isThrown: the Throwing group, and Explosives by Dustin's answer 2; nothing else scatters", () => {
  assert.equal(B.isThrown(weapon("Throwing Axe", "throwing")), true);
  assert.equal(B.isThrown(weapon("Bomb", "explosives")), true);
  assert.equal(B.isThrown(weapon("Incendiary", "Explosives")), true, "the group's case does not matter");
  assert.equal(B.isThrown(weapon("Blunderbuss", "blackpowder")), false, "a gun's shot does not scatter");
  assert.equal(B.isThrown(weapon("Bow", "bow")), false);
  assert.equal(B.isThrown({ name: "Bite", type: "trait", system: {} }), false);
  assert.equal(B.isThrown(null), false);
});

test("blastRating: the system's properties first (a trained user's, ammunition's +1 added), the item's own list only without them", () => {
  assert.equal(B.blastRating(weapon("Bomb", "explosives", { blast: 5 })), 5);
  assert.equal(B.blastRating(weapon("Bomb", "explosives", { blast: 0 })), 0, "an untrained user's weapon: the system drops its Qualities, and so does this");
  assert.equal(B.blastRating(weapon("Bomb", "explosives", { raw: [{ name: "blast", value: 5 }] })), 5, "no properties: the item's list");
  assert.equal(B.blastRating(weapon("Bomb", "explosives", { raw: [{ name: "impact" }, { name: "dangerous" }] })), 0);
  assert.equal(B.blastRating(weapon("Sword", "basic")), 0);
  assert.equal(B.blastRating(null), 0);
  const untrained = weapon("Bomb", "explosives", { blast: 0 });
  untrained.system.properties.unusedQualities = { blast: { value: 5 }, impact: {} };
  assert.deepEqual([B.blastRating(untrained), B.unusedBlast(untrained)], [0, 5], "the Blast the system took off an untrained user's weapon, to be told");
  assert.equal(B.unusedBlast(weapon("Bomb", "explosives", { blast: 5 })), 0);
});

test("isIncendiary and hasDamage: an Incendiary gives Ablaze and has no Damage of its own", () => {
  assert.equal(B.isIncendiary(weapon("Incendiary", "explosives")), true);
  assert.equal(B.isIncendiary(weapon("Fire Pot", "explosives", { special: "Every affected target gains 1+SL Ablaze Conditions." })), true, "by its own words");
  assert.equal(B.isIncendiary(weapon("Bomb", "explosives")), false);
  assert.equal(B.hasDamage(weapon("Bomb", "explosives")), true);
  for (const d of ["", "0", "+0", "Special", "-", "–"]) assert.equal(B.hasDamage(weapon("Incendiary", "explosives", { damage: d })), false, `"${d}"`);
  assert.equal(B.hasDamage(weapon("Throwing Knife", "throwing", { damage: "SB+0" })), true);
});

test("ablazeOnly: an Incendiary with no Damage of its own harms the one it hits by its Ablaze alone (Core p. 295)", () => {
  assert.equal(B.ablazeOnly(weapon("Incendiary", "explosives", { damage: "0", Damage: 0 })), true, "the Core item: Damage 0");
  assert.equal(B.ablazeOnly(weapon("Incendiary", "explosives", { damage: "Special" })), true);
  assert.equal(B.ablazeOnly(weapon("Incendiary", "explosives", { damage: "+8" })), false, "one with a Damage number of its own hits with it");
  assert.equal(B.ablazeOnly(weapon("Bomb", "explosives")), false);
  assert.equal(B.ablazeOnly(null), false);
});

test("fireFacts, fireWords: what an Incendiary's hit is said to do wherever a damage number would stand", () => {
  const inc = { item: weapon("Incendiary", "explosives", { damage: "0", Damage: 0 }), result: { SL: "+3", damage: 3 } };
  assert.deepEqual(B.fireFacts(inc), { ablaze: 4, weapon: "Incendiary" });
  assert.equal(B.fireWords(B.fireFacts(inc)), "4 Ablaze from the Incendiary, which does no damage of its own");
  assert.deepEqual(B.fireFacts({ item: weapon("Bomb", "explosives"), result: { SL: 3 } }), {});
  assert.equal(B.fireWords({ damage: 12 }), "", "any other hit: its damage number stands");
  assert.deepEqual([B.fireFacts(null), B.fireWords(null)], [{}, ""]);
  assert.equal(B.fireFacts(inc, { noSL: true }).ablaze, 1, "a hit only the bonus for a group made is at +0 SL (Core p. 162)");
  assert.equal(B.fireWords({ ablaze: 2, weapon: "Fire Pot", loc: "Head", crit: true }), "2 Ablaze from the Fire Pot, which does no damage of its own, and a Critical to the head");
});

test("ablazeOf: 1+SL on a hit (never below 1), 1 after a scatter (no SL, Dustin's answer 4)", () => {
  assert.equal(B.ablazeOf({ sl: 3 }), 4);
  assert.equal(B.ablazeOf({ sl: 0 }), 1);
  assert.equal(B.ablazeOf({ sl: -2 }), 1);
  assert.equal(B.ablazeOf({ sl: 3, scattered: true }), 1);
  assert.equal(B.ablazeOf(), 1);
});

// ---------- the scatter (Core p. 163) ----------
// the thrower 8 yards west of the target, on a scene of 50 px a yard (100 px squares of 2 yards)
const from = { x: 50, y: 450 }, to = { x: 450, y: 450 };
const land = (d10, rolled, more = {}) => B.scatterLanding({ d10, rolled, from, to, pxPerYard: 50, ...more });
test("scatterLanding: the diagram from the thrower's side (top row past the target, Dustin's answer 3), 2d10 yards", () => {
  const two = land(2, 3);
  assert.deepEqual(two.at, { x: 600, y: 450 }, "2: straight past the target, away from the thrower");
  assert.deepEqual([two.yards, two.apart, two.half, two.capped, two.feet], [3, 8, 4, false, null]);
  assert.match(two.words, /straight past the target, away from the thrower/);
  assert.deepEqual(land(7, 2).at, { x: 350, y: 450 }, "7: back towards the thrower");
  assert.deepEqual(land(4, 2).at, { x: 450, y: 350 }, "4: the thrower faces east, so their left is north (up the map)");
  assert.deepEqual(land(5, 2).at, { x: 450, y: 550 }, "5: their right is south");
  assert.deepEqual(land(3, 2).at, { x: 521, y: 521 }, "3: past and to the right, on the diagonal");
  assert.deepEqual(land(1, 2).at, { x: 521, y: 379 });
  assert.deepEqual(land(6, 2).at, { x: 379, y: 379 });
  assert.deepEqual(land(8, 2).at, { x: 379, y: 521 });
  // the same throw from the north: the diagram turns with the thrower
  const south = B.scatterLanding({ d10: 3, rolled: 2, from: { x: 450, y: 50 }, to, pxPerYard: 50 });
  assert.deepEqual(south.at, { x: 379, y: 521 }, "thrown southwards: past is south, their right is west");
});

test("scatterLanding: no more than half the distance to the target; 9 at the thrower's feet, 10 at the target's", () => {
  const far = land(2, 12);
  assert.deepEqual([far.rolled, far.yards, far.capped], [12, 4, true], "8 yards apart: 4 at most");
  assert.deepEqual(far.at, { x: 650, y: 450 });
  const nine = land(9, 15);
  assert.deepEqual([nine.feet, nine.yards, nine.at], ["thrower", 0, { x: 50, y: 450 }]);
  assert.equal(nine.rolled, null, "no 2d10 for a 9 or a 10");
  const ten = land(10, 15);
  assert.deepEqual([ten.feet, ten.yards, ten.at], ["target", 0, { x: 450, y: 450 }]);
  const odd = B.scatterLanding({ d10: 3, rolled: 3, from: { x: 0, y: 0 }, to: { x: 300, y: 400 }, pxPerYard: 50 });
  assert.equal(odd.apart, 10);
  assert.equal(odd.yards, 3);
});

test("scatterLanding: a thrower with no token: map-up for the diagram, nothing to cap by, a 9 lands at the target's feet", () => {
  const up = B.scatterLanding({ d10: 2, rolled: 12, from: null, to, pxPerYard: 50 });
  assert.deepEqual([up.at, up.yards, up.capped, up.half], [{ x: 450, y: -150 }, 12, false, null]);
  const nine = B.scatterLanding({ d10: 9, rolled: 4, from: null, to, pxPerYard: 50 });
  assert.equal(nine.feet, "target");
  assert.match(nine.words, /no token/);
  const same = B.scatterLanding({ d10: 2, rolled: 2, from: to, to, pxPerYard: 50 });
  assert.deepEqual([same.at, same.yards], [{ x: 450, y: 450 }, 0], "thrower on the target's spot: half of 0 yards");
});

test("backOff, keepInside: a wall stops it short, it stays on the map", () => {
  assert.deepEqual(B.backOff({ x: 0, y: 0 }, { x: 100, y: 0 }, 25), { x: 75, y: 0 });
  assert.deepEqual(B.backOff({ x: 0, y: 0 }, { x: 10, y: 0 }, 25), { x: 0, y: 0 }, "never back past where it started");
  assert.deepEqual(B.backOff({ x: 5, y: 5 }, { x: 5, y: 5 }, 25), { x: 5, y: 5 });
  const rect = { x: 100, y: 100, width: 1000, height: 800 };
  assert.deepEqual(B.keepInside({ x: 50, y: 1200 }, rect, 50), { x: 150, y: 850 });
  assert.deepEqual(B.keepInside({ x: 500, y: 500 }, rect, 50), { x: 500, y: 500 });
  assert.deepEqual(B.keepInside({ x: -5, y: -5 }, null, 50), { x: -5, y: -5 }, "no scene size known: left as it is");
});

// ---------- the Blast (Core p. 297) ----------
const T = (id, col, row, more = {}) => ({ id, name: more.name ?? id, x: col * 100, y: row * 100, w: 1, h: 1, size: 100, elevation: 0, ...more });
test("caught: everyone within the rating, measured to the nearest square they stand on, nearest first", () => {
  const point = { x: 250, y: 150 };   // the centre of the square at column 2, row 1
  const toks = [T("post", 2, 1), T("stander", 3, 1), T("stander2", 2, 0), T("thrower", 0, 1), T("far", 5, 1), T("diag", 4, 3)];
  const c = B.caught({ point, rating: 5, tokens: toks, pxPerYard: 50 });
  assert.deepEqual(c.hit.map((x) => [x.id, x.yards]), [["post", 0], ["stander", 2], ["stander2", 2], ["thrower", 4]], "diag is 5.7 yards off, far 6");
  assert.deepEqual(c.sheltered, []);
  const four = B.caught({ point, rating: 4, tokens: toks, pxPerYard: 50 });
  assert.deepEqual(four.hit.map((x) => x.id), ["post", "stander", "stander2", "thrower"], "4 yards: two squares away is in, exactly");
  assert.deepEqual(B.caught({ point, rating: 3.9, tokens: toks, pxPerYard: 50 }).hit.map((x) => x.id), ["post", "stander", "stander2"]);
  assert.equal(B.caught({ point, rating: 6, tokens: toks, pxPerYard: 50 }).hit.find((x) => x.id === "far").yards, 6);
  assert.equal(B.caught({ point, rating: 0, tokens: toks }).hit.length, 0, "no rating: nobody");
  assert.equal(B.caught({ point: null, rating: 5, tokens: toks }).hit.length, 0);
});

test("caught: a large token by its nearest square, height counts, a wall that stops movement shelters", () => {
  const point = { x: 50, y: 50 };
  const ogre = T("ogre", 3, 0, { w: 2, h: 2 });   // squares 3-4 by 0-1: the nearest centre (350, 50) is 6 yards off
  assert.deepEqual(B.caught({ point, rating: 6, tokens: [ogre], pxPerYard: 50 }).hit.map((x) => [x.id, x.yards]), [["ogre", 6]]);
  assert.equal(B.caught({ point, rating: 5.9, tokens: [ogre], pxPerYard: 50 }).hit.length, 0);
  const flyer = T("flyer", 0, 0, { elevation: 4 });
  assert.equal(B.caught({ point, rating: 3, tokens: [flyer], pxPerYard: 50 }).hit.length, 0, "4 yards up, out of a 3-yard Blast");
  assert.equal(B.caught({ point, rating: 4, tokens: [flyer], pxPerYard: 50 }).hit[0].yards, 4);
  assert.equal(B.caught({ point, rating: 3, tokens: [flyer], pxPerYard: 50, elevation: 4 }).hit.length, 1, "a Blast up there with them");
  const rat = T("rat", 1, 0, { w: 0.5, h: 0.5 });   // a token smaller than a square stands on its own centre
  assert.equal(B.caught({ point, rating: 3, tokens: [rat], pxPerYard: 50 }).hit[0].yards, 1.6, "its centre (125, 25), not its square's (150, 50)");
  const seen = [];
  const walls = B.caught({ point, rating: 5, tokens: [T("a", 1, 0), T("b", 0, 1)], pxPerYard: 50,
    blocked: (p, c) => { seen.push(c); return c.x === 150; } });
  assert.deepEqual([walls.hit.map((x) => x.id), walls.sheltered.map((x) => x.id)], [["b"], ["a"]]);
  assert.deepEqual(seen, [{ x: 150, y: 50 }, { x: 50, y: 150 }], "the wall is looked for to each token's centre");
  const oops = B.caught({ point, rating: 5, tokens: [T("a", 1, 0)], pxPerYard: 50, blocked: () => { throw new Error("no canvas"); } });
  assert.equal(oops.hit.length, 1, "a wall check that fails is no wall");
});

// ---------- the DM's line (fight.js) ----------
const sc = { weapon: "Throwing Axe", target: "Bandit", d10: 2, rolled: 6, yards: 4, apart: 8, half: 4, capped: true, feet: null,
  words: "straight past the target, away from the thrower", near: [] };
test("scatterText: the dice, the cap and where it landed, as the DM is told it", () => {
  assert.equal(F.scatterText(sc), "The Throwing Axe scattered (Core p. 163; 1d10 = 2, 2d10 = 6 yards, no more than half the 8 yards to Bandit: 4): it landed 4 yards from Bandit, straight past the target, away from the thrower.");
  assert.equal(F.scatterText({ ...sc, capped: false, rolled: 3, yards: 3 }), "The Throwing Axe scattered (Core p. 163; 1d10 = 2, 2d10 = 3 yards): it landed 3 yards from Bandit, straight past the target, away from the thrower.");
  assert.match(F.scatterText({ ...sc, d10: 9, feet: "thrower" }), /\(Core p\. 163; 1d10 = 9\): it landed at the thrower's feet\.$/);
  assert.match(F.scatterText({ ...sc, d10: 10, feet: "target" }), /it landed at Bandit's feet\.$/);
  assert.match(F.scatterText({ ...sc, wall: true, near: ["Stander", "Post", "Cart"] }), /away from the thrower, stopped short by a wall\. It came down next to Stander, Post and Cart\.$/);
  assert.match(F.scatterText({ weapon: "Bomb", target: "Bandit", error: "no scene" }), /could not work out where \(no scene\): roll 1d10 on the diagram and 2d10 yards, no more than half the distance to Bandit/);
  assert.equal(F.scatterText(null), "");
});

const bl = { weapon: "Bomb", rating: 5, where: "where it landed", scattered: true, sl: 0, amount: 12, damage: true, incendiary: false, ablaze: 0,
  hit: [{ name: "Stander", yards: 2, amount: 12, loc: "body", lost: 9, before: 12, after: 3, ward: false, crits: [], notes: [] },
    { name: "Test Thrower", pc: true, yards: 4.5, amount: 12, loc: "head", lost: 12, before: 12, after: 0, ward: false, crits: [],
      notes: ["Test Thrower is at 0 Wounds: Prone (Core p. 172)."] }],
  sheltered: [], hidden: [] };
test("blastText: the rule, each one caught with their harm, the thrower too; nobody, walls and hidden tokens said", () => {
  const l = F.blastText(bl);
  assert.match(l, /^Blast 5 \(Core p\. 297\): everyone within 5 yards of where it landed is caught, with no test to avoid it: 12 damage each \(the weapon's Damage, no SL, after a scatter\) on a hit location rolled for each\./);
  assert.match(l, /Stander, 2 yards off: 12 damage to the body, 9 after armour and Toughness\. Stander Wounds 12 -> 3\./);
  assert.match(l, /Test Thrower \(a PC\), 4\.5 yards off: 12 damage to the head, 12 after armour and Toughness\. Test Thrower Wounds 12 -> 0\. Test Thrower is at 0 Wounds: Prone/);
  assert.doesNotMatch(l, /Nobody else/);
  const hit = F.blastText({ ...bl, scattered: false, sl: 2, amount: 14, where: "Post", hit: [{ name: "Post", struck: true }] });
  assert.match(hit, /within 5 yards of Post is caught, with no test to avoid it: 14 damage each \(the weapon's Damage \+ 2 SL\)/);
  assert.match(hit, /Nobody else was within it\.$/, "the one struck took the attack's own hit, told above");
  const fire = F.blastText({ weapon: "Incendiary", rating: 4, where: "Post", scattered: false, sl: 2, amount: 0, damage: false, incendiary: true, ablaze: 3,
    hit: [{ name: "Post", struck: true, ablaze: 3 }, { name: "Stander", yards: 2, ablaze: 3 }], sheltered: ["Behind"], hidden: ["Lurker"] });
  assert.match(fire, /no damage of its own, and 3 Ablaze each \(Core p\. 295, 1\+SL\)\. Post, the one it struck, also gets 3 Ablaze\. Stander, 2 yards off: 3 Ablaze\./);
  assert.match(fire, /Within it but behind a wall, not hit by code: Behind\. The book does not say whether a wall stops a Blast: your call; if it reaches them, give each their Ablaze with "> Do: condition <name>, Ablaze 3"\. Hidden tokens within it, not hit by code: Lurker\. If they are really there, give each their Ablaze with "> Do: condition <name>, Ablaze 3"\.$/);
  const parried = F.blastText({ ...bl, scattered: false, where: "Post", hit: [{ name: "Post", struck: true, defended: true }, bl.hit[0]] });
  assert.match(parried, /It went off at Post's feet, but their defence beat the throw: they are spared\. Stander, 2 yards off/);
  const warded = F.blastText({ ...bl, hit: [{ ...bl.hit[0], ward: true }] });
  assert.match(warded, /Stander, 2 yards off: 12 damage to the body, but a Ward saved it\.$/);
  const failed = F.blastText({ ...bl, hit: [{ name: "Stander", yards: 2, amount: 12, error: "no permission" }] });
  assert.match(failed, /Stander, 2 yards off: code could not apply its 12 damage \(no permission\): name it with a "> Damage:" line\./);
  assert.match(F.blastText({ ...bl, error: "boom", incendiary: true, ablaze: 1 }), /but code could not work it out \(boom\): name their harm with "> Damage:" lines and give each their Ablaze with "> Do: condition <name>, Ablaze 1" \(the weapon's Damage, no SL, after a scatter\)\. Done already, not again: /);
  assert.match(F.blastText({ ...bl, hit: [{ ...bl.hit[0], loc: "roll" }] }), /Stander, 2 yards off: 12 damage to a hit location the system rolled, 9 after armour/, "its die failed: the system's own roll");
  assert.equal(F.blastText(null), "");
});

test("blastText with no Blast: an untrained thrower's weapon lost it (Core p. 294), said so; an Incendiary still burns the one struck", () => {
  const none = { weapon: "Bomb", rating: 0, unused: 5, where: "Post", scattered: false, sl: 2, amount: 14, damage: true, incendiary: false, ablaze: 0, hit: [], sheltered: [], hidden: [] };
  assert.equal(F.blastText(none), "The Bomb's Blast 5 does not work: its thrower is not trained in its skill, and an untrained user's weapon has no Qualities (Core p. 294). Nobody else is caught.");
  assert.match(F.blastText({ ...none, scattered: true }), /Nobody is caught\.$/);
  const inc = { ...none, weapon: "Incendiary", unused: 4, incendiary: true, damage: false, ablaze: 3, hit: [{ name: "Post", struck: true, ablaze: 3 }] };
  assert.match(F.blastText(inc), /The Incendiary's Blast 4 does not work: .* Nobody else is caught\. Post, the one it struck, also gets 3 Ablaze\.$/);
  assert.equal(F.blastText({ ...inc, unused: 0 }), "Post, the one it struck, also gets 3 Ablaze.", "an Incendiary with no Blast of its own");
  assert.equal(F.blastText({ ...none, unused: 0 }), "", "nothing to say");
});

test("resultLine: a missed throw says where it landed, then its Blast, before the Oops! and the Round", () => {
  const f = { attacker: "Test Thrower", defender: "Post", weapon: "Bomb", ranged: true, failedShot: true, winner: "defender",
    atk: { roll: 76, target: 40, sl: -4 }, crits: [], oops: [], notes: [], advantage: {}, scatter: { ...sc, weapon: "Bomb", target: "Post" }, blast: bl };
  const l = F.resultLine(f);
  assert.match(l, /Test Thrower shot at Post \(Bomb\): 76 against 40 \(-4 SL\)\. Miss: the shot failed\. The Bomb scattered \(Core p\. 163; .*: it landed 4 yards from Post, straight past.*\. Blast 5 \(Core p\. 297\)/);
  assert.ok(l.indexOf("Blast 5") < l.indexOf("No fight on the combat tracker"));
  assert.doesNotMatch(F.resultLine({ ...f, scatter: null, blast: null }), /scatter|Blast/, "a miss that does not scatter says nothing of it");
});

test("resultLine: an Incendiary's hit does no damage of its own, its Ablaze is its harm; a Critical still counts (Core p. 159)", () => {
  const f = { attacker: "Test Thrower", defender: "Post", weapon: "Incendiary", ranged: true, winner: "attacker", unopposed: "no defence against a shot without a shield",
    atk: { roll: 5, target: 40, sl: 3 }, hit: { loc: "body", ablazeOnly: true, before: 12, after: 12 }, crits: [], oops: [], notes: [], advantage: {},
    blast: { weapon: "Incendiary", rating: 4, unused: 0, where: "Post", scattered: false, sl: 3, amount: 0, damage: false, incendiary: true, ablaze: 4,
      hit: [{ name: "Post", struck: true, ablazeOnly: true, ablaze: 4 }], sheltered: [], hidden: [] } };
  const l = F.resultLine(f);
  assert.match(l, /Hit, body: the Incendiary does no damage of its own \(Core p\. 295: its Damage is Special, only its Ablaze\)\. Blast 4 \(Core p\. 297\)/);
  assert.match(l, /Post, the one it struck, gets 4 Ablaze\./, "no 'also': its Ablaze is all it took");
  assert.doesNotMatch(l, /Wounds 12 -> 12|after armour and Toughness\. /, "no Wounds line when none were lost");
  const crit = F.resultLine({ ...f, atk: { ...f.atk, roll: 11, crit: true }, hit: { ...f.hit, after: 9 },
    crits: [{ on: "Post", loc: "body", roll: 40, modifier: 0, name: "Winded", wounds: "3", text: "" }] });
  assert.match(crit, /Critical Wound to Post's body, rolled 40: Winded \(3 Wounds\)\..* Post Wounds 12 -> 9\./, "a Critical's Wounds are told");
  assert.match(F.resultLine({ ...f, held: true }), /The time for Fortune on this hit has passed/, "a held hit that landed: Fortune's time is over");
});

test("blastText: what code left to the DM is named as the weapon does it, an Incendiary's as Ablaze, never as damage", () => {
  const inc = { ...bl, weapon: "Incendiary", rating: 4, scattered: false, sl: 3, amount: 0, damage: false, incendiary: true, ablaze: 4, hit: [{ name: "Post", struck: true, ablazeOnly: true, ablaze: 4 }] };
  const wall = F.blastText({ ...inc, sheltered: ["Ann"], hidden: ["Bob"] });
  assert.match(wall, /not hit by code: Ann\..* your call; if it reaches them, give each their Ablaze with "> Do: condition <name>, Ablaze 4"\./);
  assert.match(wall, /not hit by code: Bob\. If they are really there, give each their Ablaze/);
  assert.doesNotMatch(wall, /> Damage:/);
  const err = F.blastText({ ...inc, error: "boom" });
  assert.match(err, /could not work it out \(boom\): give each their Ablaze with "> Do: condition <name>, Ablaze 4"\. Done already, not again: Post, the one it struck, gets 4 Ablaze\.$/);
  assert.match(F.blastText({ ...bl, sheltered: ["Ann"] }), /if it reaches them, name their harm with "> Damage:" lines\./, "a Bomb's is damage");
});

test("scatterHoldLine: the DM is told a PC's missed Bomb waits on their player, and to tell nothing yet", () => {
  const l = F.scatterHoldLine({ pc: "Hero", player: "Pat", weapon: "Bomb", seconds: 30 });
  assert.match(l, /^\[Fight, from the DM Helper\.\] Hero's Bomb missed and will scatter and go off where it lands, and it waits on Pat \(they may spend Fortune to reroll the throw; up to 30 seconds\)\./);
  assert.match(l, /apply nothing \(no "> Damage:"\), do not tell where it lands/);
});

// ---------- the glue on a mock scene ----------
const applied = (n) => `<b>Damage Applied</b><span class = 'applied-breakdown'>:  ${n} </span>`;
function scene({ tokens = [], type = 1, rect = { x: 0, y: 0, width: 1000, height: 1000 } } = {}) {
  const s = { id: "s1", grid: { size: 100, distance: 2, type }, dimensions: { sceneRect: rect } };
  const list = tokens.map((t) => Object.assign(t, { parent: s }));
  s.tokens = Object.assign(list, { get: (id) => list.find((t) => t.id === id) ?? null });
  return s;
}
function tok(id, col, row, { type = "npc", lose = 5, wounds = 12, hidden = false, dead = false, ablazeErr = null } = {}) {
  const calls = [], conditions = [];
  const actor = { id: `a-${id}`, type, name: id, uuid: `Actor.${id}`, getFlag: () => null, hasCondition: (k) => (k === "dead" ? dead : false),
    system: { status: { wounds: { value: wounds, max: wounds }, advantage: { value: 0 }, fortune: { value: 0 } }, details: { hitLocationTable: { value: "hitloc" } } },
    async addCondition(k, n) { if (ablazeErr) throw new Error(ablazeErr); conditions.push([k, n]); },
    async applyDamage(n, o) { calls.push({ n, loc: o.loc, item: o.sourceItem?.name }); this.system.status.wounds.value -= lose; return applied(lose); } };
  return { id, name: id, x: col * 100, y: row * 100, width: 1, height: 1, hidden, actor, calls, conditions };
}
function table({ dice = [], locs = [] } = {}) {
  const posted = [], rolled = [];
  globalThis.ChatMessage = { create: async (d) => { posted.push(d); return d; } };
  globalThis.Roll = class { constructor(f) { this.f = f; }
    async evaluate() { const v = dice.shift(); rolled.push(this.f); return Array.isArray(v) ? { total: v[0] + v[1], dice: [{ total: v[0] }, { total: v[1] }] } : { total: v, dice: [{ total: v }] }; } };
  globalThis.game = { wfrp4e: { config: { DAMAGE_TYPE: { NORMAL: 0 } },
    tables: { rollTable: async (key, { lookup }) => ({ result: locs.shift() ?? "body", description: "Somewhere", roll: lookup, key }),
      scatterResult: ({ roll, dist }) => `<div class="diagram">${roll} ${dist}</div>` } },
    scenes: { active: null, get: () => null }, messages: { get: () => null }, users: Object.assign([], { get: () => null }) };
  return { posted, rolled };
}
const bomb = () => weapon("Bomb", "explosives", { blast: 5 });
const attack = (item, { scatter = null, loc = null, sl = 0, damage = null } = {}) => ({ item, actor: { name: "Thrower" }, context: { speaker: { alias: "Thrower" } },
  preData: { options: { ...(scatter ? { malusScatter: scatter } : {}), ...(loc != null ? { malusBlastLoc: loc } : {}) } },
  result: { SL: sl, ...(damage != null ? { damage } : {}) } });

test("scatterShot: rolls 1d10 and 2d10 in the open, caps and lands it on a square, posts the card with the system's diagram", async () => {
  const thrower = tok("thrower", 0, 4), target = tok("target", 4, 4), by = tok("by", 7, 4), hid = tok("hid", 6, 5, { hidden: true });
  const s = scene({ tokens: [thrower, target, by, hid] });
  const { posted, rolled } = table({ dice: [[2, 11]] });
  const out = await F.scatterShot(attack(bomb()), target, "thrower", { scene: s });
  assert.deepEqual(rolled, ["1d10 + 2d10"], "its own dice, rolled by code");
  assert.deepEqual([out.d10, out.rolled, out.yards, out.capped, out.at], [2, 11, 4, true, { x: 650, y: 450 }], "8 yards to the target: 4 past it");
  assert.deepEqual(out.near, ["by"], "the one beside it is named; a hidden token is not");
  assert.equal(posted.length, 1);
  assert.equal(posted[0].content, `<p><b>Scatter</b> (Core p. 163): Thrower's Bomb missed target. 1d10 = 2: straight past the target, away from the thrower; 2d10 = 11 yards, no more than half the distance to the target: 4.</p><div class="diagram">2 4</div>`);
  assert.equal(posted[0].rolls?.length, 1, "the Roll goes on the card: the table sees the dice (Dice So Nice too)");
  // the PC step's scripted fight sets the dice on the test; an edge of the map keeps it on the map
  const edge = await F.scatterShot(attack(bomb(), { scatter: [2, 20] }), tok("t2", 9, 4), null, { scene: scene({ tokens: [tok("t2", 9, 4)] }) });
  assert.deepEqual([edge.yards, edge.capped, edge.at], [20, false, { x: 950, y: 50 }], "no thrower's token: map-up and no cap, but it stays on the map");
  // where the dice put it, never snapped to a square (a snap would break the cap: 2 yards on the diagonal is no square)
  const { posted: p2 } = table();
  const g = await F.scatterShot(attack(bomb(), { scatter: [3, 2] }), tok("t3", 4, 4), "th", { scene: scene({ tokens: [tok("th", 0, 4), tok("t3", 4, 4)] }) });
  assert.deepEqual([g.at, g.yards], [{ x: 521, y: 521 }, 2]);
  assert.equal(p2[0].rolls, undefined, "dice set by the test: no Roll to show");
});

test("scatterShot: a wall that stops movement stops it short, on the near side; a failure is an error, never a throw", async () => {
  const s = scene({ tokens: [tok("thrower", 0, 4), tok("target", 4, 4)] });
  table();
  globalThis.canvas = { scene: { id: "s1" } };
  const asked = [];
  globalThis.CONFIG = { Canvas: { polygonBackends: { move: { testCollision: (a, b, o) => { asked.push(o.mode); return o.mode === "closest" ? { x: 600, y: 450 } : true; } } } } };
  const w = await F.scatterShot(attack(bomb(), { scatter: [2, 4] }), s.tokens.get("target"), "thrower", { scene: s });
  assert.equal(w.wall, true);
  assert.deepEqual(w.at, { x: 575, y: 450 }, "the wall at 600: a quarter square back, never snapped across it");
  assert.deepEqual(asked, ["closest"]);
  globalThis.canvas = { scene: { id: "other" } };
  const off = await F.scatterShot(attack(bomb(), { scatter: [2, 4] }), s.tokens.get("target"), "thrower", { scene: s });
  assert.equal(off.wall, undefined, "a window without that scene drawn sees no walls");
  delete globalThis.canvas; delete globalThis.CONFIG;
  globalThis.Roll = class { async evaluate() { throw new Error("no dice"); } };
  const bad = await F.scatterShot(attack(bomb()), s.tokens.get("target"), "thrower", { scene: s });
  assert.equal(bad.error, "no dice");
  assert.equal(bad.weapon, "Bomb");
});

test("blastAt after a scatter: the weapon's Damage, no SL, on everyone within, the thrower too, each on a location rolled in the open", async () => {
  const thrower = tok("thrower", 0, 1, { type: "character" }), post = tok("post", 2, 1), stander = tok("stander", 3, 1), far = tok("far", 6, 1),
    dead = tok("dead", 2, 2, { dead: true }), hid = tok("hid", 1, 1, { hidden: true });
  const s = scene({ tokens: [thrower, post, stander, far, dead, hid] });
  const { posted, rolled } = table({ dice: [17, 52, 88], locs: ["head", "lArm"] });
  const b = await F.blastAt(s, { x: 250, y: 150 }, { test: attack(bomb(), { sl: 3, damage: 15 }), rating: 4, scattered: true });
  assert.deepEqual([b.amount, b.sl, b.scattered, b.damage, b.incendiary], [12, 0, true, true, false], "Damage +12, no SL after a scatter (answer 4)");
  assert.deepEqual(b.hit.map((v) => [v.name, v.yards, v.loc, v.lost, v.before, v.after]),
    [["post", 0, "head", 5, 12, 7], ["stander", 2, "left arm", 5, 12, 7], ["thrower", 4, "body", 5, 12, 7]]);
  assert.equal(b.hit[2].pc, true, "the thrower is within it: hit like anyone");
  assert.deepEqual([post.calls, far.calls, dead.calls, hid.calls], [[{ n: 12, loc: "head", item: "Bomb" }], [], [], []], "the system's own applyDamage, with the weapon");
  assert.deepEqual(b.hidden, ["hid"], "a hidden token within it is named, not hit");
  assert.equal(rolled.filter((f) => f === "1d100").length, 3, "a hit location for each one hit");
  assert.ok(posted.some((p) => /<b>Blast<\/b>: hit location for post, 1d100 = 17/.test(p.content)), "rolled in the open");
  assert.match(F.blastText(b), /within 4 yards of where it landed/);
});

test("blastAt on a hit: the one struck is not hit twice, the rest take the attack's own damage; a defence spares only its maker", async () => {
  const post = tok("post", 2, 1), stander = tok("stander", 3, 1);
  const s = scene({ tokens: [post, stander] });
  table();
  const b = await F.blastAt(s, { x: 250, y: 150 }, { test: attack(bomb(), { sl: 2, damage: 15, loc: 50 }), rating: 5, struck: { id: "post", defended: false }, where: "post" });
  assert.equal(b.amount, 15, "the system's damage for the roll: Damage + SL and Impact's die");
  assert.deepEqual(post.calls, [], "its own hit is the attack's, applied once");
  assert.deepEqual(stander.calls.map((c) => c.n), [15]);
  assert.deepEqual(b.hit.map((v) => v.name), ["stander"], "no line for the one struck when it has nothing more to say");
  const p2 = tok("post", 2, 1), s2b = tok("stander", 3, 1);
  const parried = await F.blastAt(scene({ tokens: [p2, s2b] }), { x: 250, y: 150 }, { test: attack(bomb(), { sl: 1, damage: 14, loc: 50 }), rating: 5, struck: { id: "post", defended: true } });
  assert.deepEqual(parried.hit.map((v) => [v.name, !!v.defended]), [["post", true], ["stander", false]]);
  assert.deepEqual(p2.calls, [], "a defence that beat the throw spares the one who made it");
  assert.equal(s2b.calls.length, 1, "the rest are still caught");
  const noDmg = await F.blastAt(scene({ tokens: [tok("x", 2, 1)] }), { x: 250, y: 150 }, { test: attack(bomb(), { sl: 1, loc: 50 }), rating: 5 });
  assert.equal(noDmg.amount, 13, "no damage on the test: the weapon's Damage + SL");
});

test("a PC whose player is not in the game takes no part: a Blast spares them and says so, unless they are on the tracker (#203)", async () => {
  const setup = (active, on = false) => {
    const miri = tok("Miri", 3, 1, { type: "character" }), foe = tok("foe", 2, 1);
    miri.actor.id = "miri"; miri.actor.testUserPermission = (u) => u.id === "p1";
    const s = scene({ tokens: [miri, foe] });
    table();
    game.users.push({ id: "p1", isGM: false, active });
    game.actors = Object.assign([miri.actor], { get: () => null });
    game.combats = [{ started: true, scene: s, combatants: on ? [{ tokenId: "Miri" }] : [{ tokenId: "foe" }], turns: [] }];
    return { s, miri, go: () => F.blastAt(s, { x: 250, y: 150 }, { test: attack(bomb(), { sl: 1, damage: 13 }), rating: 5 }) };
  };
  const out = setup(false), b = await out.go();
  assert.deepEqual([b.hit.map((v) => v.name), b.away, out.miri.calls], [["foe"], ["Miri"], []]);
  assert.match(F.blastText(b), /Within it, but not hit, for their player is not in the game and they take no part: Miri\. Tell no harm to them\.$/);
  assert.deepEqual((await setup(true).go()).hit.map((v) => v.name).sort(), ["Miri", "foe"]);
  assert.deepEqual((await setup(false, true).go()).hit.map((v) => v.name).sort(), ["Miri", "foe"], "the DM put them in the fight by name");
});

test("a Blast is measured from where its tokens stand, not from where a covered window last drew them (#196)", async () => {
  // the night of 12-30: the one struck had walked up beside two others, and the table's window still drew it eight squares off
  const drawnAt = (t, col, row) => Object.assign(t, { _source: { x: t.x, y: t.y, width: 1, height: 1 }, x: col * 100, y: row * 100 });
  const post = drawnAt(tok("post", 2, 1), 10, 9), near = tok("near", 3, 1), late = drawnAt(tok("late", 1, 1), 9, 8), far = tok("far", 10, 9);
  const s = scene({ tokens: [post, near, late, far] });
  table();
  const A = { ...attack(bomb(), { sl: 2, damage: 15, loc: 50 }), context: { messageId: "stands", speaker: { alias: "Thrower" } }, result: { SL: 2, damage: 15, outcome: "success" } };
  const b = await F.strikeBlast({ A, scene: s, struck: post, won: true });
  assert.deepEqual(b.hit.map((v) => [v.name, v.yards]), [["late", 2], ["near", 2]]);
  assert.deepEqual([near.calls.length, late.calls.length, far.calls.length], [1, 1, 0]);
  assert.deepEqual(F.centreOf(post), { x: 250, y: 150 });
});

test("blastAt with an Incendiary: no damage of its own, 1+SL Ablaze on everyone it reaches, the one struck too; 1 after a scatter", async () => {
  const post = tok("post", 2, 1), stander = tok("stander", 3, 1), far = tok("far", 5, 1);
  const s = scene({ tokens: [post, stander, far] });
  const { rolled } = table();
  const inc = weapon("Incendiary", "explosives", { blast: 4, damage: "Special", Damage: 0 });
  const b = await F.blastAt(s, { x: 250, y: 150 }, { test: attack(inc, { sl: 2, damage: 2 }), rating: 4, struck: { id: "post", defended: false }, where: "post" });
  assert.deepEqual([b.incendiary, b.damage, b.amount, b.ablaze], [true, false, 0, 3]);
  assert.deepEqual([post.conditions, stander.conditions, far.conditions], [[["ablaze", 3]], [["ablaze", 3]], []]);
  assert.deepEqual([post.calls, stander.calls], [[], []], "no damage applied");
  assert.equal(rolled.length, 0, "no hit location without damage");
  assert.match(F.blastText(b), /no damage of its own, and 3 Ablaze each \(Core p\. 295, 1\+SL\)\. post, the one it struck, gets 3 Ablaze\. stander, 2 yards off: 3 Ablaze\.$/);
  assert.equal(b.hit[0].ablazeOnly, true, "the one struck took nothing but its Ablaze");
  const st2 = tok("stander", 3, 1);
  const sc2 = await F.blastAt(scene({ tokens: [st2] }), { x: 250, y: 150 }, { test: attack(inc, { sl: 4 }), rating: 4, scattered: true });
  assert.deepEqual(st2.conditions, [["ablaze", 1]]);
  assert.equal(sc2.ablaze, 1);
  const st3 = tok("stander", 3, 1, { ablazeErr: "no permission" });
  const e = await F.blastAt(scene({ tokens: [st3] }), { x: 250, y: 150 }, { test: attack(inc, { sl: 0 }), rating: 4 });
  assert.deepEqual([e.hit[0].ablaze, e.hit[0].ablazeFailed], [0, 1], "a Condition the system refused is not claimed");
  assert.match(F.blastText(e), /stander, 2 yards off: 1 Ablaze, but giving it failed \("> Do: condition stander, Ablaze 1"\)\.$/);
  const st4 = tok("stander", 3, 1);
  st4.actor.addCondition = async () => "No Effect Found";   // the system's answer for some refusals
  const e4 = await F.blastAt(scene({ tokens: [st4] }), { x: 250, y: 150 }, { test: attack(inc, { sl: 0 }), rating: 4 });
  assert.equal(e4.hit[0].ablazeFailed, 1);
});

test("blastAt with no Blast (an untrained thrower's, Core p. 294): nobody else is hit; an Incendiary still burns the one struck", async () => {
  const post = tok("post", 2, 1), stander = tok("stander", 3, 1);
  table();
  const b = await F.blastAt(scene({ tokens: [post, stander] }), { x: 250, y: 150 }, { test: attack(bomb(), { sl: 2, damage: 14 }), rating: 0, unused: 5, struck: { id: "post", defended: false }, where: "post" });
  assert.deepEqual([b.hit, stander.calls, post.calls], [[], [], []]);
  assert.match(F.blastText(b), /^The Bomb's Blast 5 does not work: its thrower is not trained in its skill/);
  const p2 = tok("post", 2, 1), s2 = tok("stander", 3, 1);
  const inc = weapon("Incendiary", "explosives", { blast: 0, damage: "Special", Damage: 0 });
  const i = await F.blastAt(scene({ tokens: [p2, s2] }), { x: 250, y: 150 }, { test: attack(inc, { sl: 2 }), rating: 0, unused: 4, struck: { id: "post", defended: false }, where: "post" });
  assert.deepEqual([p2.conditions, s2.conditions], [[["ablaze", 3]], []], "every affected target: the one struck (p. 295's 1+SL is no Quality)");
  assert.match(F.blastText(i), /Nobody else is caught\. post, the one it struck, gets 3 Ablaze\.$/);
});

test("strikeBlast: once a throw, but every one the throw struck gets an Incendiary's Ablaze, nobody twice (#121)", async () => {
  table();
  const inc = weapon("Incendiary", "explosives", { blast: 4, damage: "0", Damage: 0 });
  const throwOf = (id, o = {}, item = inc) => ({ ...attack(item, { sl: 2, damage: 2, ...o }), context: { messageId: id, speaker: { alias: "Thrower" } }, result: { SL: o.sl ?? 2, damage: o.damage ?? 2, outcome: "success" } });
  // two targets, one near the first and one far from it
  const post = tok("post", 2, 1), near = tok("near", 3, 1), far = tok("far", 8, 1), s = scene({ tokens: [post, near, far] });
  const A = throwOf("two");
  assert.equal((await F.strikeBlast({ A, scene: s, struck: post, won: true })).rating, 4);
  const second = await F.strikeBlast({ A, scene: s, struck: far, won: true }), third = await F.strikeBlast({ A, scene: s, struck: near, won: true });
  assert.deepEqual([post, near, far].map((t) => t.conditions), [[["ablaze", 3]], [["ablaze", 3]], [["ablaze", 3]]]);
  assert.equal(F.blastText(second), "far, the one it struck, gets 3 Ablaze.", "no second Blast");
  assert.equal(F.blastText(third), "near, struck too, already has the Ablaze from this throw's Blast: no second.");
  // a shield beat the throw, then the thrower's +1 SL beats the shield: the Blast is over, the one struck burns now
  const p2 = tok("post", 2, 1), n2 = tok("near", 3, 1), s2 = scene({ tokens: [p2, n2] }), B2 = throwOf("spend");
  const spared = await F.strikeBlast({ A: B2, scene: s2, struck: p2, won: false });
  assert.match(F.blastText(spared), /their defence beat the throw: they are spared/);
  assert.deepEqual([p2.conditions, n2.conditions], [[], [["ablaze", 3]]]);
  assert.equal(await F.strikeBlast({ A: B2, scene: s2, struck: p2, won: false }), null, "defended still: nothing new");
  B2.result = { SL: 3, damage: 3, outcome: "success" };
  assert.equal(F.blastText(await F.strikeBlast({ A: B2, scene: s2, struck: p2, won: true })), "post, the one it struck, gets 4 Ablaze.");
  assert.deepEqual([p2.conditions, n2.conditions], [[["ablaze", 4]], [["ablaze", 3]]]);
  // a Bomb's second target took the attack's own damage: no second Blast; a failed throw, a plain weapon: none at all
  const bomb = weapon("Bomb", "explosives", { blast: 5 }), C = throwOf("bomb", { sl: 1, damage: 13 }, bomb);
  const s3 = scene({ tokens: [tok("post", 2, 1), tok("far", 8, 1)] });
  assert.equal((await F.strikeBlast({ A: C, scene: s3, struck: s3.tokens[0], won: true })).amount, 13);
  assert.equal(await F.strikeBlast({ A: C, scene: s3, struck: s3.tokens[1], won: true }), null);
  assert.equal(await F.strikeBlast({ A: { ...throwOf("miss"), result: { SL: -2, outcome: "failure" } }, scene: s3, struck: s3.tokens[0], won: false }), null);
  assert.equal(await F.strikeBlast({ A: throwOf("axe", {}, weapon("Throwing Axe", "throwing", { blast: 0 })), scene: s3, struck: s3.tokens[0], won: true }), null);
});

test("strikeBlast on a hit only the bonus for a group made: +0 SL (Core p. 162), 1 Ablaze, and a Bomb's damage without the SL", async () => {
  table({ dice: [40], locs: ["body"] });
  const at = (item, id, damage) => ({ ...attack(item, { sl: 4, damage }), context: { messageId: id, speaker: { alias: "Thrower" } }, result: { SL: 4, damage, outcome: "success" } });
  const p = tok("post", 2, 1), s = scene({ tokens: [p] });
  const b = await F.strikeBlast({ A: at(weapon("Incendiary", "explosives", { blast: 4, damage: "0", Damage: 0 }), "g1", 4), scene: s, struck: p, won: true, noSL: true });
  assert.deepEqual([b.sl, b.ablaze, p.conditions], [0, 1, [["ablaze", 1]]]);
  const p2 = tok("post", 2, 1), n = tok("near", 3, 1), s2 = scene({ tokens: [p2, n] });
  const c = await F.strikeBlast({ A: at(weapon("Bomb", "explosives", { blast: 5 }), "g2", 16), scene: s2, struck: p2, won: true, noSL: true });
  assert.deepEqual([c.sl, c.amount, n.calls.map((x) => x.n)], [0, 12, [12]]);
});

test("blastAt: a token behind a wall that stops movement is left to the DM, not hit; a failed hit-location die is the system's own roll", async () => {
  const near = tok("near", 3, 1), behind = tok("behind", 1, 1);
  const s = scene({ tokens: [near, behind] });
  const { posted } = table({ dice: [40], locs: ["nonsense"] });
  globalThis.canvas = { scene: { id: "s1" } };
  globalThis.CONFIG = { Canvas: { polygonBackends: { move: { testCollision: (a, b) => (b.x < a.x ? true : null) } } } };   // a wall to the west
  const b = await F.blastAt(s, { x: 250, y: 150 }, { test: attack(bomb(), { damage: 12 }), rating: 5 });
  delete globalThis.canvas; delete globalThis.CONFIG;
  assert.deepEqual([b.hit.map((v) => v.name), b.sheltered, behind.calls], [["near"], ["behind"], []]);
  assert.match(F.blastText(b), /Within it but behind a wall, not hit by code: behind\. The book does not say whether a wall stops a Blast: your call/);
  assert.deepEqual(near.calls, [{ n: 12, loc: "roll", item: "Bomb" }], "no location for its die on the table: the system rolls one, never a guessed body");
  assert.match(F.blastText(b), /near, 2 yards off: 12 damage to a hit location the system rolled/);
  assert.equal(posted.filter((p) => /hit location for/.test(p.content)).length, 0, "no card for a die that found nothing");
  const ok = tok("ok", 3, 1);
  const { posted: p2 } = table({ dice: [17], locs: ["head"] });
  await F.blastAt(scene({ tokens: [ok] }), { x: 250, y: 150 }, { test: attack(bomb(), { damage: 12 }), rating: 5 });
  const card = p2.find((p) => /hit location for ok/.test(p.content));
  assert.equal(card?.rolls?.length, 1, "the 1d100 goes on its card, seen by the table");
});

test("blastAt never throws: a broken scene is an error the line names", async () => {
  table();
  const b = await F.blastAt({ id: "s1", grid: { size: 100, distance: 2 }, tokens: null, get dimensions() { throw new Error("x"); } }, { x: 0, y: 0 }, { test: attack(bomb()), rating: 5 });
  assert.equal(b.error, undefined, "no tokens: nobody caught, no error");
  assert.deepEqual(b.hit, []);
  const bad = await F.blastAt({ id: "s1", grid: { size: 100, distance: 2 }, tokens: { [Symbol.iterator]() { throw new Error("broken"); } } }, { x: 0, y: 0 }, { test: attack(bomb()), rating: 5 });
  assert.equal(bad.error, "broken");
});

test("misfireWait as a scatter: a PC's missed Bomb waits for their Fortune, the DM is told it will scatter, their note says so", async () => {
  const holds = [], told = [];
  globalThis.DMHelperWatch = { hold: (h) => holds.push(h) };
  globalThis.fromUuidSync = () => null;
  globalThis.game = { socket: { emit: (ch, m) => told.push(m) }, users: Object.assign([], { get: () => null }) };
  const pc = { type: "character", name: "Hero", uuid: "Actor.g", getFlag: () => null, system: { status: { fortune: { value: 2 } } } };
  const waiting = F.misfireWait("b1", { actor: pc, item: { name: "Bomb" }, context: {} }, { rating: 5 }, { ms: 5000, kind: "scatter" });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(holds[0].id, "scatter:b1");
  assert.match(holds[0].line, /Hero's Bomb missed and will scatter/);
  const note = told.find((m) => m.optionsMoment)?.optionsMoment;
  assert.deepEqual([note.kind, note.messageId, note.weapon, note.rating], ["scatter", "b1", "Bomb", 5]);
  assert.equal(F.misfireRerolled({ type: "test", system: { test: { context: { previousMessage: "b1" } } } }), true, "a reroll of the throw replaces it");
  assert.equal(await waiting, "rerolled");
  assert.equal(await F.misfireWait("b2", { actor: { ...pc, type: "npc" }, item: { name: "Bomb" } }, { rating: 5 }, { kind: "scatter" }), "now", "an NPC's lands at once");
  delete globalThis.DMHelperWatch; delete globalThis.fromUuidSync;
});
