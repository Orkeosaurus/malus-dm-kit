// Spells that move somebody in one jump, on a mocked Foundry (issue #214 Build 2): an NPC's line and a player's click end
// in a token moved by code; nobody else's PC goes without their own player's click. The table of spells on its own:
// hop-engine.test.mjs. The real thing: dm-kit/build-test/hops/test-hops.mjs in the PC step.
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "./summon-table.mjs";
import { raising, cast, passed, failed, last, PC, castCard, flagOn, PX } from "./summon-table.mjs";

const H = () => globalThis.MalusHop;
const calm = async (ms = 5) => { await new Promise((r) => setTimeout(r, ms)); await H().chain; await H().chain; };
const line = async (w, text, r = {}) => { A.NEXT.push(cast(r)); await w.M.line(text, "tutorial"); await calm(); return last(); };
const buttons = (id = "uR") => { A.asPlayer(id); try { return globalThis.MalusMagic.offers(); } finally { A.asTable(); } };
const press = async (id, re) => { A.asPlayer(id); try { const b = globalThis.MalusMagic.offers().find((x) => re.test(x.label)); assert.ok(b, `a button ${re}`); const r = await b.run(); await calm(); return r; } finally { A.asTable(); } };
const card = async (w, item, r = {}) => { const m = castCard(w.lambert, item, { SL: "+3", ...r }); await PC.onCard(m); await calm(); return m; };
const send = async (m, q) => { const r = await PC.onOp({ op: "apply", id: m.id, from: "uR", ...q }); await calm(); return r; };
const told = () => H().lines.map((l) => l.text).join("\n");
const mid = (t) => ({ x: t.x + 50, y: t.y + 50 }), yd = (t) => [Math.round((t.x + 50) / PX), Math.round((t.y + 50) / PX)];
const put = (t, x, y) => Object.assign(t, A.at(x, y));

// a table with a Scene Maker that finds the square asked for, or the next free one to the east
async function table(o = {}) {
  const w = await raising(o), base = game.macros.getName("Scene Maker").execute;
  const spots = (a) => {
    const c = (v) => Math.floor(v / 100) * 100 + 50, out = [], ignore = a.ignore ?? [];
    for (let x = c(a.at.x); out.length < a.n && x < 20000; x += 100) {
      const p = { x, y: c(a.at.y) };
      if (![...w.scene.tokens].some((t) => !ignore.includes(t.id) && p.x >= t.x && p.x < t.x + 100 && p.y >= t.y && p.y < t.y + 100)) out.push(p);
    }
    return JSON.stringify({ points: out });
  };
  game.macros = { getName: (x) => (x === "Scene Maker" ? { execute: async (q) => (q.args.op === "spots" ? spots(q.args) : base(q)) } : null) };
  const hop = (a, name, more = {}) => w.learn(a, name, { range: "You", target: "You", lore: "shadow", cn: 5, ...more });
  return { ...w, hop };
}

test("an NPC's Teleport names its place: moved by code in one jump, as far that way as it reaches; no place, no roll", async () => {
  const w = await table();
  w.hop(w.magus, "Teleport");
  const no = await line(w, "> Cast: Cult Magus, Teleport");
  assert.match(no, /moves them in one jump, and code does it: say where, "> Cast: Cult Magus, Teleport to <a token or a place of the map>"\. Nothing was rolled/);
  assert.equal(A.SETUPS.length, 0);
  const said = await line(w, "> Cast: Cult Magus, Teleport to the well");
  assert.match(said, /The jump: Cult Magus is \d yards off now, moved by code\./);
  assert.match(said, /The place named was out of its 4 yards: they came out as far that way as it reaches\./);
  assert.match(said, /no yards of the Round used, no free attack for leaving a fight/);
  assert.doesNotMatch(said, /No scripted effect|No target was named/);
  assert.ok(yd(w.tok("tC"))[0] > 10 && yd(w.tok("tC"))[0] <= 15, "a few yards towards the well");
});

test("Shadowstep Surprises the enemies it leaves; a spot somebody stands on gives the nearest free square", async () => {
  const w = await table();
  w.hop(w.magus, "Shadowstep");
  put(w.tok("tL"), 12, 10);                                  // Lambert beside the Magus
  const said = await line(w, "> Cast: Cult Magus, Shadowstep to Goblin");
  assert.match(said, /The jump: Cult Magus is 1\d yards off now/);
  assert.match(said, /Lambert is Surprised \(the spell's own words\): code put it on\./);
  assert.ok(w.lambert.conds.surprised);
  assert.notDeepEqual(yd(w.tok("tC")), yd(w.tok("tG")), "not on the Goblin's square");
});

test("Earthpool in a fight: under the ground and hidden until the Round ends, then up at the place; underground or past a wall it is refused", async () => {
  const w = await table({ fight: true });
  w.hop(w.magus, "Earthpool", { lore: "life" });
  A.WALLS.push(16 * PX);
  assert.match(await line(w, "> Cast: Cult Magus, Earthpool to the well"), /a wall between: it goes through earth and water, not stone\. Nothing was rolled/);
  A.WALLS.length = 0;
  const said = await line(w, "> Cast: Cult Magus, Earthpool to the well");
  assert.match(said, /The jump: Cult Magus sank into the ground and is off the map until the next Round starts/);
  assert.equal(w.tok("tC").hidden, true);
  assert.deepEqual(yd(w.tok("tC")), [10, 10]);
  assert.match(globalThis.MalusMagic.statusLine(w.scene), /Cult Magus is under the ground until the Round ends \(Earthpool\)/);
  w.ends(2);
  await calm(20);
  assert.equal(w.tok("tC").hidden, false);
  assert.equal(yd(w.tok("tC"))[0], 21);
  assert.match(told(), /Moved by code: move nobody for it again\.\] Cult Magus's Earthpool: up out of the ground\. Cult Magus is 1\d yards off now/);
  assert.equal(H().records(w.scene).length, 0);
  w.scene.flags.world = { sceneMaker: { underground: true } };
  assert.match(await line(w, "> Cast: Cult Magus, Earthpool to the well"), /this map is underground, all stone\. Nothing was rolled/);
});

test("an enemy's Grey Wings on a PC: their own Dodge Test, and failed, their own button moves them; nobody else's does", async () => {
  const w = await table({ fight: true });
  w.hop(w.magus, "Grey Wings", { range: "Willpower yards", target: "1" });
  const said = await line(w, "> Cast: Cult Magus, Grey Wings on Lambert to Skeleton");
  assert.match(said, /The jump: Lambert owes an Easy \(\+40\) Dodge Test to avoid it: their player rolls it, and a line follows\./);
  assert.deepEqual(yd(w.tok("tL")), [40, 10]);
  const given = A.GIVEN.at(-1);
  assert.deepEqual([given.who, given.skill, given.difficulty, given.asker], ["Lambert Georgroch", "Dodge", "easy", "hop-dodge"]);
  assert.equal(buttons().filter((b) => /Grey Wings/.test(b.label)).length, 0, "no button before the Test");
  const words = await A.HANDLERS["hop-dodge"]({ entry: { data: given.data }, result: failed() });
  assert.match(words, /Lambert did not avoid Cult Magus's Grey Wings: their player has the button "You are carried off"/);
  assert.deepEqual(yd(w.tok("tL")), [40, 10], "still not moved");
  assert.equal(buttons("uS").filter((b) => /Grey Wings/.test(b.label)).length, 0, "another player has no button for him");
  assert.deepEqual(await PC.onOp({ op: "hop", do: "go", sceneId: "s1", rec: H().records(w.scene)[0].id, tok: "tL", from: "uS" }), { text: "That is not your character." });
  await press("uR", /^Grey Wings: you are carried off$/);
  assert.equal(yd(w.tok("tL"))[0] > 79, true);
  assert.match(told(), /Lambert's player pressed "You are carried off" \(Cult Magus's Grey Wings\)\. Lambert is \d+ yards off now, moved by code/);
  assert.equal(H().records(w.scene).length, 0);
});

test("a PC who passes the Dodge stays; an NPC's is rolled at once; a friend NPC goes", async () => {
  const w = await table();
  w.hop(w.magus, "Grey Wings", { range: "Willpower yards", target: "1" });
  await line(w, "> Cast: Cult Magus, Grey Wings on Lambert to Skeleton");
  assert.match(await A.HANDLERS["hop-dodge"]({ entry: { data: A.GIVEN.at(-1).data }, result: passed() }), /Lambert avoided Cult Magus's Grey Wings and stays where they are/);
  assert.equal(H().records(w.scene).length, 0);
  const said = await line(w, "> Cast: Cult Magus, Grey Wings on Goblin to Skeleton");
  assert.match(said, /The jump: Goblin is \d+ yards off now, moved by code\./);
  assert.ok(yd(w.tok("tG"))[1] >= 79);
  assert.match(await line(w, "> Cast: Cult Magus, Grey Wings on Skeleton to the well"), /Skeleton is 9\d yards off, and it reaches 40\. Nothing was rolled/);
});

test("a player's Teleport: the button, a click out of range or on somebody refused, a good one moves their own PC", async () => {
  const w = await table();
  const m = await card(w, w.hop(w.lambert, "Teleport"));
  assert.deepEqual(flagOn(m).waits, ["point"]);
  assert.deepEqual(buttons().map((b) => b.label), ["Teleport: click where you appear"]);
  assert.match(buttons()[0].title, /Up to 4 yards, through walls and anything else/);
  const at = mid(w.tok("tL"));
  assert.match((await send(m, { point: { x: at.x - 20 * PX, y: at.y } })).text, /Teleport: out of range: 20 of 4 yards\./);
  assert.match((await send(m, { point: mid(w.tok("tA")) })).text, /Teleport: somebody stands there\./);
  assert.deepEqual(yd(w.tok("tL")), [40, 10]);
  const r = await send(m, { point: { x: at.x - 4 * PX, y: at.y } });
  assert.equal(r.applied, true);
  assert.match(last(), /The jump: Lambert is [34] yards off now, moved by code\./);
  assert.equal(flagOn(m).state, "applied");
  assert.ok(yd(w.tok("tL"))[0] < 40);
});

test("a player's Bridge of Shadows in a fight: another PC in it goes only on their own Go along, and all land when the Round ends", async () => {
  const w = await table({ fight: true });
  put(w.tok("tA"), 41, 10);
  const m = await card(w, w.hop(w.lambert, "Bridge of Shadows", { range: "Willpower yards", target: "AoE (Willpower Bonus yards)" }));
  assert.deepEqual(buttons().map((b) => b.label), ["Bridge of Shadows: click the area, then where they land"]);
  const at = mid(w.tok("tL")), to = { x: at.x, y: at.y + 20 * PX };
  assert.match((await send(m, { area: { x: at.x + 60 * PX, y: at.y }, point: to })).text, /its area is 60 yards off, and it reaches 45/);
  await send(m, { area: at, point: to });
  assert.match(last(), /The jump: Lambert lands when this Round ends: code moves them then\. Sister Anna goes only if their player presses "Go along"/);
  assert.match(globalThis.MalusMagic.statusLine(w.scene), /Lambert's Bridge of Shadows waits for Sister Anna \(their own button\); Lambert will land until the Round ends/);
  assert.equal((await press("uS", /^Bridge of Shadows: go along with Lambert$/)).text, "Sister Anna goes along when the Round ends.");
  assert.deepEqual([yd(w.tok("tL")), yd(w.tok("tA"))], [[40, 10], [41, 10]]);
  w.ends(2);
  await calm(20);
  assert.equal(yd(w.tok("tL"))[1], 31);
  assert.equal(yd(w.tok("tA"))[1], 31);
  assert.notEqual(yd(w.tok("tA"))[0], yd(w.tok("tL"))[0]);
  assert.match(told(), /Lambert's Bridge of Shadows: the Round ended and they land\. Sister Anna is 2\d yards off now, moved by code\. Lambert is 2\d yards off now/);
});

test("a Go along nobody pressed lapses: that PC stays", async () => {
  const w = await table({ fight: true });
  put(w.tok("tA"), 41, 10);
  const m = await card(w, w.hop(w.lambert, "Bridge of Shadows", { range: "Willpower yards", target: "AoE (Willpower Bonus yards)" }));
  const at = mid(w.tok("tL"));
  await send(m, { area: at, point: { x: at.x, y: at.y + 20 * PX } });
  w.ends(2);
  await calm(20);
  assert.equal(yd(w.tok("tL"))[1], 31);
  assert.deepEqual(yd(w.tok("tA")), [41, 10]);
  assert.equal(buttons("uS").length, 0);
});

test("The Hand of Gork: its 1d10 says how many; a PC it has hold of gets the button, with no Test", async () => {
  const w = await table({ fight: true });
  w.hop(w.magus, "The Hand of Gork", { lore: "big waaagh", range: "Willpower yards", target: "Special" });
  w.goblin.modifyAdvantage = async (n) => { w.goblin.adv = (w.goblin.adv ?? 0) + n; };
  put(w.tok("tL"), 30, 10);
  A.DICE.push(1);
  const said = await line(w, "> Cast: Cult Magus, The Hand of Gork on Goblin, Orc to Lambert");
  assert.match(said, /The jump: Goblin is \d+ yards off now, moved by code\./);
  assert.match(said, /Goblin landed beside an enemy: \+1 Advantage each, given by code\./);
  assert.match(said, /Its 1d10 came to 1: it left Orc where they stood\./);
  assert.equal(w.goblin.adv, 1);
  assert.deepEqual(yd(w.tok("tO")), [23, 10]);
  A.DICE.push(7);
  const two = await line(w, "> Cast: Cult Magus, The Hand of Gork on Lambert to the well");
  assert.match(two, /Lambert is carried off: their player has a button that moves them/);
  assert.deepEqual(yd(w.tok("tL")), [30, 10]);
  await press("uR", /^The Hand of Gork: you are carried off$/);
  assert.equal(yd(w.tok("tL"))[0], 21);
});

test("a map with no yards: the answer gives the distance, and nobody is moved", async () => {
  const w = await table();
  w.scene.grid.units = "mi";
  w.hop(w.magus, "Teleport");
  const said = await line(w, "> Cast: Cult Magus, Teleport");
  assert.match(said, /The jump: Teleport carries them up to 4 yards: this map has no yards to count, so where they come out is yours to tell\./);
  assert.deepEqual(yd(w.tok("tC")), [10, 10]);
  const m = await card(w, w.hop(w.lambert, "Teleport"));
  assert.equal(flagOn(m).state, "applied");
  assert.match(last(), /this map has no yards to count/);
});
