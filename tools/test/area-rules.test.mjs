// Areas, the table of exceptions (area-rules.js, issue #178 Build 1) against the list of the area spells and prayers he
// owns (area-spells.json): a spell whose script does its damage twice over, or asks a question in a window, has a row, and every row is well made.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../../dm-kit/voice/foundry-module/malus-narrator/area-rules.js";

const { spells } = JSON.parse(readFileSync(new URL("./area-spells.json", import.meta.url), "utf8"));
const FIELDS = ["who", "later", "past", "species", "shape", "half", "radius", "length", "self", "none", "on", "land", "effect", "strip", "lasts", "cast", "first", "enter", "gate", "round", "move", "end", "dispelled", "marked",
  "hold", "holds", "follows", "linger", "shift", "crossed", "less", "delay", "answer", "choices", "note"];
const LISTS = ["cast", "first", "enter", "gate", "round", "move", "end", "dispelled"];
const WHO = /^(allies|enemies|others|sided|living|undead|daemonic|unholy|profane|sees|all|not:(beasts|life|light|shadow))$/;
const CONDS = ["ablaze", "bleeding", "blinded", "broken", "deafened", "entangled", "fatigued", "grappling", "poisoned", "prone", "stunned"];
const c = { damage: 14, dice: 6, sl: 3, wp: 45, wpb: 4, sb: 3, ib: 4, fb: 3, other: 4, bought: 1, r: 4 };
const t = { sb: 3, tb: 3, undead: true };

test("every spell whose own script would hurt twice, or open a dialog, has a row", () => {
  assert.ok(spells.length > 100, `${spells.length} spells in the list`);
  const missing = spells.filter((s) => R.needsRow(s) && !R.rowOf(s.name)).map((s) => s.name);
  assert.deepEqual(missing, []);
});

test("nobody is hurt twice: a script that does damage is never put on beside land()'s, or beside an op", () => {
  for (const s of spells.filter((x) => x.ownDamage && ["area", "target"].includes(x.kind))) {
    const row = R.rowOf(s.name) ?? {};
    const ours = JSON.stringify([row.cast, row.enter, row.round, row.first], (k, v) => (typeof v === "function" ? "fn" : v)).match(/"(hit|die)"/);
    if (ours) assert.equal(row.effect, false, `${s.name}: an op does the damage and its script would too`);
    if (s.itemDamage && ours) assert.equal(row.land, false, `${s.name}: an op does the damage and land() would too`);
    if (s.itemDamage && !ours) assert.equal(row.effect, false, `${s.name}: land() does the damage and its script would too`);
  }
});

test("a script that opens a Test's window is never put on as it is", () => {
  for (const s of spells.filter((x) => (x.asksTest || x.asksBox) && ["area", "target"].includes(x.kind))) {
    const row = R.rowOf(s.name);
    assert.ok(row && (row.effect === false || row.strip || row.answer || row.choices || row.none), s.name);
  }
});

test("the rows are for spells that are in the list", () => {
  const have = new Set(spells.map((s) => R.keyOf(s.name)));
  assert.deepEqual(Object.keys(R.ROWS).filter((k) => !have.has(k)), []);
  assert.deepEqual(Object.keys(R.ROWS).filter((k) => k !== R.keyOf(k)), []);
});

test("every row and op is well made, and its numbers work out", () => {
  const op = (o, at) => {
    const kinds = ["hit", "die", "cond", "off", "heal", "corruption", "sys", "test", "push", "effect", "mark", "say", "zero"].filter((k) => k in o);
    assert.equal(kinds.length, 1, `${at}: ${kinds}`);
    if (o.if) assert.match(o.if, WHO, at);
    if (o.cond) { assert.ok(CONDS.includes(o.cond), `${at}: ${o.cond}`); assert.ok(R.amountOf(o.n, c, t) >= 1, at); }
    if (kinds[0] === "hit") assert.ok(R.amountOf(o.hit, c, t) > 0, at);
    if (o.test) { assert.ok(o.test.skill || o.test.characteristic, at); assert.ok(o.test.difficulty, at); assert.ok(o.fail.length || o.pass.length, at); [...o.fail, ...o.pass].forEach((x, i) => { op(x, `${at}.${i}`); assert.ok(!x.test, `${at}: a Test in a Test`); }); }
    if (typeof o.say === "function") assert.equal(typeof o.say(c, t), "string", at);
  };
  for (const [name, row] of Object.entries(R.ROWS)) {
    for (const k of Object.keys(row)) assert.ok(FIELDS.includes(k), `${name}: ${k}`);
    for (const w of [row.who].flat()) if (w) assert.match(w, WHO, name);
    for (const l of LISTS) (row[l] ?? []).forEach((o, i) => op(o, `${name} ${l}.${i}`));
    for (const h of row.hold ?? []) assert.ok(CONDS.includes(h), name);
    if (row.note) assert.match(row.note(c), /[.]$/, name);
    if (typeof row.radius === "function") assert.ok(row.radius(c) > 0, name);
  }
});

test("a spell's key: any apostrophe, any Lore", () => {
  assert.equal(R.keyOf("Great Fires of U’Zhul"), "great fires of u'zhul");
  assert.equal(R.keyOf("Dome (Witchcraft)"), "dome");
  assert.equal(R.speciesFor(R.rowOf("‘Ere We Go!"), {})[0], "orc");
  assert.equal(R.rowOf("The Evil Sun").effect, false);
  assert.equal(R.rowOf("Blast"), null);
});

test("an owed Test finds what comes after it", () => {
  assert.equal(R.opsAt(R.rowOf("Assault of Stone"), "cast.0.fail")[0].hit, 20);
  assert.deepEqual(R.opsAt(R.rowOf("Dome"), "cast.0.fail"), []);
});

test("the three wrong spells, by the book", () => {
  const vortex = R.rowOf("Soul Vortex"), comet = R.rowOf("Twin-tailed Comet"), wall = R.rowOf("Firewall");
  assert.deepEqual([vortex.land, vortex.effect], [false, false]);
  assert.deepEqual(vortex.cast.map((o) => [o.cond ?? "hit", o.if ?? null, o.ignore ?? null]), [["broken", null, null], ["hit", "undead", "all"]]);
  assert.equal(R.amountOf(comet.cast[0].hit, c, t), 20);
  assert.deepEqual([comet.cast[0].ignore, comet.cast[1].cond, comet.land], ["all", "ablaze", false]);
  assert.deepEqual([wall.shape, wall.land, wall.effect, wall.enter.filter((o) => "hit" in o).length], ["wall", false, false, 1]);
});
