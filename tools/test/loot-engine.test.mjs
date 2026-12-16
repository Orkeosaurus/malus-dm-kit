// The condition of looted gear and a foe's purse, the pure part (issue #102; brief project-files/briefs/loot-condition.md):
// malus-narrator/loot-engine.js with the real rows file dm-kit/foundry/loot-rows.json.
// Run: node --test tools/test/loot-engine.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/loot-engine.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DATA = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/loot-rows.json"), "utf8"));
const R = DATA.rows;
const dice = (...list) => { let i = 0; return () => list[Math.min(i++, list.length - 1)]; };

test("the rows file is whole and as Dustin's table has it (12-04, 'recc')", () => {
  assert.deepEqual(E.checkRows(DATA), []);
  const odds = Object.fromEntries(Object.entries(R).map(([k, r]) => [k, [r.sound, r.one]]));
  assert.deepEqual(odds, { kept: [90, 100], vampire: [90, 100], ordinary: [70, 95], chaos: [45, 85], greenskin: [40, 80], skaven: [40, 80], beast: [40, 80], dead: [30, 75] });
  assert.deepEqual(Object.keys(R).filter((k) => R[k].rusty).sort(), ["chaos", "dead", "skaven"]);
  assert.deepEqual(DATA.flaws.most, [["unreliable", 40], ["shoddy", 70], ["ugly", 90], ["bulky", 100]]);
  assert.deepEqual(DATA.flaws.rusty, [["unreliable", 50], ["shoddy", 90], ["ugly", 100]]);
  assert.deepEqual(DATA.purse, { brass: { dice: "2d10", coin: "bp" }, silver: { dice: "1d10", coin: "ss" }, gold: { fixed: 1, coin: "gc" } });
  assert.ok(E.checkRows({ ...DATA, flaws: { ...DATA.flaws, rusty: [["rusted", 100]] } }).some((s) => /no Item Flaw/.test(s)));
});

test("each row's bands at their edges (sound, one Flaw, two Flaws; 00 is 100)", () => {
  for (const [k, r] of Object.entries(R)) {
    assert.equal(E.bandOf(r, r.sound), 0, `${k} ${r.sound}`);
    assert.equal(E.bandOf(r, r.sound + 1), 1, `${k} ${r.sound + 1}`);
    assert.equal(E.bandOf(r, r.one), 1, `${k} ${r.one}`);
    assert.equal(E.bandOf(r, 100), r.one === 100 ? 1 : 2, `${k} 100`);
    assert.equal(E.bandOf(r, 0), E.bandOf(r, 100), `${k} 00`);
    assert.equal(E.bandOf(r, 1), 0);
  }
  assert.equal(E.bandOf(R.ordinary, 96), 2);
  assert.equal(E.bandOf(R.dead, 76), 2);
  assert.equal(E.bandOf(R.kept, 91), 1);
});

test("the Flaw tables, Bulky never on a rusty row", () => {
  const most = E.flawTable(DATA, R.ordinary), rusty = E.flawTable(DATA, R.skaven);
  assert.deepEqual([1, 40, 41, 70, 71, 90, 91, 100, 0].map((d) => E.flawOf(most, d)),
    ["unreliable", "unreliable", "shoddy", "shoddy", "ugly", "ugly", "bulky", "bulky", "bulky"]);
  assert.deepEqual([1, 50, 51, 90, 91, 100].map((d) => E.flawOf(rusty, d)), ["unreliable", "unreliable", "shoddy", "shoddy", "ugly", "ugly"]);
  for (let d = 1; d <= 100; d++) assert.notEqual(E.flawOf(rusty, d), "bulky");
  for (const k of ["chaos", "skaven", "dead"]) assert.equal(E.flawTable(DATA, R[k]), DATA.flaws.rusty);
  for (const k of ["kept", "vampire", "ordinary", "greenskin", "beast"]) assert.equal(E.flawTable(DATA, R[k]), DATA.flaws.most);
});

test("a piece's roll: sound, one Flaw, two never the same, a Flaw it has rolled again", async () => {
  assert.deepEqual(await E.rollPiece(DATA, R.greenskin, dice(20)), { kept: 20, n: 0, flaws: [], rolls: [20] });
  assert.deepEqual(await E.rollPiece(DATA, R.greenskin, dice(60, 55)), { kept: 60, n: 1, flaws: ["shoddy"], rolls: [60, 55] });
  const two = await E.rollPiece(DATA, R.greenskin, dice(95, 10, 30, 75));
  assert.deepEqual(two.flaws, ["unreliable", "ugly"]);
  assert.deepEqual(two.rolls, [95, 10, 30, 75]);
  const have = await E.rollPiece(DATA, R.ordinary, dice(80, 50, 20), ["shoddy"]);
  assert.deepEqual(have.flaws, ["unreliable"]);
  // a rusty row: 95 then 99 is Ugly, never Bulky
  assert.deepEqual((await E.rollPiece(DATA, R.chaos, dice(60, 99))).flaws, ["ugly"]);
});

test("the row from the call, the sheet, Status, else ordinary", () => {
  assert.equal(E.pickRow(DATA, { owner: "Chaos", names: ["Goblin 2"] }).key, "chaos");
  assert.match(E.pickRow(DATA, { owner: "tomb kings" }).error, /no row/);
  assert.deepEqual(E.pickRow(DATA, { species: "Goblin", names: ["Goblin 2"] }).why, "species Goblin");
  assert.equal(E.pickRow(DATA, { names: ["Orc Boss"] }).key, "greenskin");
  assert.equal(E.pickRow(DATA, { names: ["Skeleton 3"], traits: ["Undead", "Construct"] }).key, "dead");
  assert.equal(E.pickRow(DATA, { names: ["Wight"], traits: ["Undead"] }).key, "dead", "any Undead sheet: the mindless dead's row (by the trait)");
  assert.equal(E.pickRow(DATA, { names: ["Countess Ilse"], species: "Human", traits: ["Undead", "Vampiric"] }).key, "vampire", "a vampire by the Vampiric trait, before Undead");
  assert.equal(E.pickRow(DATA, { names: ["Norscan trader"] }).key, "ordinary", "a Norscan is no Chaos follower by name");
  assert.equal(E.pickRow(DATA, { names: ["Bone thing"], traits: ["Undead"] }).why, "the Undead trait");
  assert.equal(E.pickRow(DATA, { names: ["Vampire"], traits: ["Undead"] }).key, "vampire");
  assert.equal(E.pickRow(DATA, { names: ["Clanrat"] }).key, "skaven");
  assert.equal(E.pickRow(DATA, { names: ["Gor 1"] }).key, "beast");
  assert.equal(E.pickRow(DATA, { names: ["Gorse cutter"] }).key, "ordinary", "a word inside another word does not count");
  assert.equal(E.pickRow(DATA, { names: ["Cultist 3"], status: { tier: "Silver", standing: 1 } }).key, "chaos");
  assert.equal(E.pickRow(DATA, { species: "Dwarf", names: ["Sentry"] }).key, "kept");
  assert.deepEqual(E.pickRow(DATA, { names: ["Bandit 1"], status: { tier: "Silver", standing: 2 } }).why, "Status Silver 2");
  assert.equal(E.pickRow(DATA, { names: ["Bandit 1"], status: { tier: "Gold", standing: 1 } }).key, "kept");
  assert.equal(E.pickRow(DATA, { names: ["Bandit 1"], status: { tier: "Brass", standing: 3 } }).key, "ordinary");
  const fb = E.pickRow(DATA, { names: ["Bear"] });
  assert.equal(fb.key, "ordinary");
  assert.match(fb.why, /fallback/);
  assert.equal(E.wordsOf(R.chaos, "Nurgle"), "rusted, rotten");
  assert.equal(E.wordsOf(R.chaos, "khorne"), "blood-crusted, rust-pitted");
  assert.equal(E.wordsOf(R.chaos, "tzeentch"), "foul, ill-kept");
  assert.equal(E.wordsOf(R.chaos), "foul, ill-kept");
});

test("Status as 10.1.2 may keep it", () => {
  assert.deepEqual(E.statusFrom({ value: "Silver 3" }), { tier: "Silver", standing: 3 });
  assert.deepEqual(E.statusFrom({ tier: "b", standing: 2 }), { tier: "Brass", standing: 2 });
  assert.deepEqual(E.statusFrom({ value: "gold 1" }), { tier: "Gold", standing: 1 });
  assert.equal(E.statusFrom({ value: "" }), null);
  // 10.1.2 keeps a hand-set Status in value with standing "" and tier 0 (PC step, run 3): the number is value's
  assert.deepEqual(E.statusFrom({ value: "Brass 2", standing: "", tier: 0, modifier: 0 }), { tier: "Brass", standing: 2 });
  assert.deepEqual(E.statusFrom({ value: "Silver 3", standing: 0, tier: 0 }), { tier: "Silver", standing: 3 });
  assert.equal(E.statusFrom(null), null);
});

test("as written: an Item Quality or Item Flaw on the sheet; a weapon's own Qualities don't count", () => {
  assert.equal(E.writtenWhy({ qualities: ["fine"], flaws: [] }), "Fine on the sheet");
  assert.equal(E.writtenWhy({ qualities: ["impale"], flaws: ["reload"] }), "");
  assert.equal(E.writtenWhy({ qualities: ["durable"], flaws: ["shoddy"] }), "Durable and Shoddy on the sheet");
  assert.deepEqual(E.keysOf({ value: [{ name: "Fine" }, "shoddy", { name: "" }] }), ["fine", "shoddy"]);
});

test("the fight's damage in the book's words", () => {
  assert.equal(E.damageNumber("+SB+4"), 4);
  assert.equal(E.damageNumber("+8"), 8);
  assert.equal(E.damageNumber("SB + 1"), 1);
  assert.equal(E.damageNumber("SB"), null);
  assert.equal(E.damageText({ type: "weapon", damage: 1, dmg: 4 }), "1 Damage lost in the fight (Core p. 296)");
  assert.match(E.damageText({ type: "weapon", damage: 4, dmg: 4 }), /counts as an Improvised Weapon/);
  assert.match(E.damageText({ type: "weapon", damage: 5, dmg: 4 }), /useless/);
  assert.equal(E.damageText({ type: "armour", ap: { body: 1, lArm: 1 }, apDamage: { body: 1 } }), "1 AP lost at the body in the fight: useless there (Core p. 299)");
  assert.equal(E.damageText({ type: "armour", ap: { body: 2 }, apDamage: { body: 1 } }), "1 AP lost at the body in the fight");
  assert.equal(E.damageText({ type: "weapon", damage: 0 }), "");
});

test("the call's damage and carried words", () => {
  assert.deepEqual(E.carriedList("Spear, Shield"), ["Spear", "Shield"]);
  assert.deepEqual(E.carriedList(["Spear"]), ["Spear"]);
  assert.deepEqual(E.carriedList(undefined), []);
  assert.deepEqual(E.damageList({ "Hand Weapon": 1, "Leather Jerkin": { body: 2, "left arm": 1 } }),
    [{ name: "Hand Weapon", n: 1 }, { name: "Leather Jerkin", loc: { body: 2, lArm: 1 } }]);
  assert.match(E.damageList({ "Leather Jerkin": { belly: 1 } }).error, /no location/);
  assert.match(E.damageList({ Spear: -1 }).error, /a number|whole number/);
  assert.match(E.damageList("Spear 1").error, /damage is/);
});

test("the purse: each tier times the level, money on the sheet kept, no Status none, a book's none, coin: given or false", () => {
  assert.deepEqual(E.pursePlan(DATA, { status: { tier: "Brass", standing: 2 } }), { kind: "roll", tier: "Brass", standing: 2, coin: "bp", formula: "4d10" });
  assert.deepEqual(E.pursePlan(DATA, { status: { tier: "Silver", standing: 3 } }), { kind: "roll", tier: "Silver", standing: 3, coin: "ss", formula: "3d10" });
  assert.deepEqual(E.pursePlan(DATA, { status: { tier: "Gold", standing: 2 } }), { kind: "roll", tier: "Gold", standing: 2, coin: "gc", formula: null, fixed: 2 });
  assert.equal(E.pursePlan(DATA, { money: 30, status: { tier: "Brass", standing: 2 } }).kind, "kept");
  assert.match(E.pursePlan(DATA, { money: 30 }).text, /2\/6 on the sheet/);
  assert.equal(E.pursePlan(DATA, {}).text, "No purse: no Status on the sheet.");
  assert.equal(E.pursePlan(DATA, { book: "a book's own sheet (Enemy in Shadows)", status: { tier: "Silver", standing: 1 } }).kind, "none");
  assert.equal(E.pursePlan(DATA, { asis: true, status: { tier: "Silver", standing: 1 } }).kind, "roll", "asis is for the gear only");
  for (const k of ["greenskin", "beast", "dead"]) {
    const p = E.pursePlan(DATA, { row: R[k], status: { tier: "Brass", standing: 2 } });
    assert.equal(p.kind, "none", `${k}: carries none, Status or not (money answer 1)`);
    assert.match(p.text, new RegExp(`^No purse: ${R[k].label} carry none`));
    assert.equal(E.pursePlan(DATA, { row: R[k], coin: "3bp" }).kind, "given", `${k}: the DM's coin: still goes on`);
    assert.equal(E.pursePlan(DATA, { row: R[k], money: 5 }).kind, "kept", `${k}: money on the sheet stays`);
  }
  assert.equal(E.pursePlan(DATA, { row: R.chaos, status: { tier: "Brass", standing: 1 } }).kind, "roll", "a cultist with a Status has a purse");
  assert.equal(E.pursePlan(DATA, { status: { tier: "Brass", standing: 0 } }).kind, "none");
  const given = E.pursePlan(DATA, { coin: "8ss 4bp", status: { tier: "Brass", standing: 2 } });
  assert.deepEqual(given.parts, { gc: 0, ss: 8, bp: 4 });
  assert.equal(given.text, "Purse by your word: 8 silver shillings and 4 brass pennies.");
  assert.equal(E.pursePlan(DATA, { coin: false, status: { tier: "Brass", standing: 2 } }).kind, "off");
  assert.match(E.pursePlan(DATA, { coin: "a few coins" }).error, /no money/);
  assert.deepEqual(E.coinParts("12/6"), { gc: 0, ss: 12, bp: 6 });
  assert.deepEqual(E.coinParts("2 crowns"), { gc: 2, ss: 0, bp: 0 });
  assert.equal(E.partsBp({ gc: 1, ss: 2, bp: 3 }), 267);
  assert.equal(E.purseRolled({ tier: "Brass", standing: 2, coin: "bp", formula: "4d10" }, 14).text, "Purse: 14 brass pennies (Brass 2).");
  assert.equal(E.purseRolled({ tier: "Gold", standing: 1, coin: "gc", formula: null }, 1).text, "Purse: 1 gold crown (Gold 1).");
});

test("the answer line", () => {
  const spear = E.pieceText({ name: "Spear", type: "weapon" }, { flaws: ["shoddy"], rolls: [60, 55] }, "crude, scavenged, chipped");
  assert.equal(spear, "Spear, Shoddy (crude, scavenged, chipped; rolled 60, 55)");
  const shield = E.pieceText({ name: "Shield", type: "weapon" }, { flaws: [], rolls: [20] }, "");
  const jerkin = E.pieceText({ name: "Leather Jerkin", type: "armour", ap: { body: 1 }, apDamage: { body: 1 } }, { flaws: [], rolls: [33] }, "");
  assert.equal(jerkin, "Leather Jerkin, sound (rolled 33); 1 AP lost at the body in the fight: useless there (Core p. 299)");
  assert.equal(E.pieceText({ name: "Sword", type: "weapon", qualities: ["fine"] }, { written: "Fine on the sheet" }, ""), "Sword, as written (Fine on the sheet)");
  const line = E.bodyLine({ name: "Goblin 2", row: R.greenskin, why: "species Goblin", pieces: [spear, shield, jerkin],
    notRolled: ["the Weapon trait: name what it carried with carried:"], purse: "No purse: no Status on the sheet.",
    pile: "The body is a pile: each player opens it and takes what their PC takes." });
  assert.match(line, /^Goblin 2 \(greenskins: species Goblin\): Spear, Shoddy/);
  assert.match(line, /Not rolled: the Weapon trait/);
  assert.match(line, /No purse: no Status on the sheet\. The body is a pile: .*takes\.$/);
  assert.match(E.bodyLine({ name: "Bear", row: R.ordinary, why: "x", pieces: [] }), /carried no weapon or armour/);
  assert.match(E.bodyLine({ name: "Mutant 2", row: R.beast, why: "x", pieces: [], tainted: ["Amulet"] }), /Tainted by your word: Amulet; touching it is a Minor exposure \(Core p\. 182\)/);
});
