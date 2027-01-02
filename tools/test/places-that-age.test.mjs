// Places that show their age: Scene Maker's `make {age}` (#190, brief project-files/briefs/places-that-age.md, Build 1).
// The engine alone, no Foundry:  node --test tools/test/places-that-age.test.mjs
// PLACES=200 makes the brief's full count (about a minute); the everyday run makes fewer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as AGES from "../../dm-kit/voice/foundry-module/malus-narrator/ages.js";

const require = createRequire(import.meta.url);
const D = require("../../dm-kit/foundry/scene-maker-dungeon.js");
const T = require("../../dm-kit/foundry/scene-maker-themes.json");
const N = Number(process.env.PLACES ?? 24);
const OLD = ["decades", "centuries", "millennia"];
const ASKED = ["Gate", "Great hall", "Locked vault", "Shrine"];
const KINDS = ["dungeon", "crypt", "mine", "sewer"];
const make = (req) => D.make(T, req, AGES);
const say = (m, req) => D.describe(m, m.theme, req);
const sum = (l) => l.reduce((a, b) => a + b, 0), mean = (l) => sum(l) / l.length;

// Walk the made place the way a token does: the floor, with every wall in the way and open or broken doorways free.
// Written apart from the engine's own check, from what Foundry is given (walls) and the picture's floor.
function walk(m) {
  const { nx, ny, cell, floor } = m.mask, free = Uint8Array.from(floor);
  for (const w of m.walls) {
    const [x1, y1, x2, y2] = w.c, len = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(len / (cell / 3)) || 1;
    for (let k = 0; k <= n; k++) { const i = Math.floor((x1 + (x2 - x1) * k / n) / cell), j = Math.floor((y1 + (y2 - y1) * k / n) / cell); if (i >= 0 && j >= 0 && i < nx && j < ny) free[j * nx + i] = 0; }
  }
  const at = ([x, y]) => { const ci = Math.floor(x / cell), cj = Math.floor(y / cell); let best = -1, bd = 1e9;
    for (let j = cj - 4; j <= cj + 4; j++) for (let i = ci - 4; i <= ci + 4; i++) { const d = Math.hypot(i - ci, j - cj); if (i >= 0 && j >= 0 && i < nx && j < ny && free[j * nx + i] && d < bd) { bd = d; best = j * nx + i; } } return best; };
  const seen = new Uint8Array(nx * ny), q = [at(m.way.at)]; seen[q[0]] = 1;
  while (q.length) { const k = q.pop(), i = k % nx, j = (k / nx) | 0;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const kk = b * nx + a; if (a >= 0 && b >= 0 && a < nx && b < ny && free[kk] && !seen[kk]) { seen[kk] = 1; q.push(kk); } } }
  return (p) => seen[at(p)] === 1;
}
const counts = (m) => ({
  floor: m.mask.floor.reduce((a, b) => a + b, 0),
  rotten: m.rotten.length, doors: m.doors.length, falls: m.features.falls.length, floods: m.floods.length, filled: m.plan.filled?.length ?? 0,
  dust: m.dressing.filter((d) => d.kind === "dust").length, webs: m.dressing.filter((d) => d.kind === "web").length,
  growth: m.growth.length + m.dressing.filter((d) => d.kind === "moss").length,
  furniture: m.things.filter((t) => !t.squat && ["bed", "bunk", "table", "longtable", "shelf", "barrel", "barrels", "crates", "rug", "banner"].includes(t.t)).length,
});

const made = {};   // by maker and age: the same places each time
for (const by of ["human", "dwarf"]) for (const age of ["", ...OLD])
  made[`${by} ${age}`] = Array.from({ length: N }, (_, i) => { const req = { place: `Old place ${i}`, kind: KINDS[i % 4], by, state: "abandoned", rooms: ASKED, age }; return { req, m: make(req) }; });
const all = (by, age, f) => made[`${by} ${age}`].map(({ m }) => counts(m)[f]);

test("every room the DM asked for is there and can be walked to, at every age", () => {
  for (const [key, list] of Object.entries(made)) for (const { req, m } of list) {
    assert.equal(m.error, undefined, `${key} ${req.place}: ${m.error}`);
    const reach = walk(m);
    for (const name of ASKED) assert.ok(m.plan.rooms.some((o) => o.name === name), `${key} ${req.place}: ${name} is gone`);
    for (const s of m.spots) assert.ok(reach(s.at), `${key} ${req.place}: no way to ${s.name}`);
  }
});

test("the years add up: more dust, webs, rot, falls, water and growth, and less furniture, at each age", () => {
  for (const by of ["human", "dwarf"]) for (const [young, old] of [["", "decades"], ["decades", "centuries"], ["centuries", "millennia"]]) {
    const thick = (age, f) => sum(all(by, age, f)) / sum(all(by, age, "floor"));   // on the floor there still is: filled rooms hold none
    for (const f of ["dust", "webs"]) assert.ok(thick(old, f) > thick(young, f), `${by} ${old}: ${f}`);
    assert.ok(mean(all(by, old, "furniture")) < mean(all(by, young, "furniture")), `${by} ${old}: furniture`);
    const rotten = (age) => sum(all(by, age, "rotten")) / (sum(all(by, age, "rotten")) + sum(all(by, age, "doors")));   // of the doors there still are
    assert.ok(rotten(old) >= rotten(young), `${by} ${old}: doors`);
    for (const f of ["falls", "floods", "filled", "growth"]) assert.ok(mean(all(by, old, f)) >= mean(all(by, young, f)), `${by} ${old}: ${f}`);
  }
  for (const f of ["rotten", "falls", "floods", "growth"]) assert.ok(mean(all("human", "centuries", f)) > mean(all("human", "", f)), f);
});

test("centuries: one to three fallen passages and one or two flooded rooms", () => {
  for (const age of ["centuries", "millennia"]) {
    for (const n of all("human", age, "falls")) assert.ok(n <= 3);
    for (const n of all("human", age, "floods")) assert.ok(n >= 1 && n <= 2, `${n} flooded`);
    assert.ok(all("human", age, "falls").filter((n) => n >= 1).length >= N * 0.9, "nearly every place has a fall");
    for (const { m } of made[`human ${age}`]) for (const f of m.features.falls) assert.ok(m.walls.some((w) => w.move && Math.hypot((w.c[0] + w.c[2]) / 2 - f.x * 100, (w.c[1] + w.c[3]) / 2 - f.y * 100) < 2), "a wall across it");
  }
  for (const { m } of made["human centuries"]) for (const f of m.floods) {
    assert.match(f.depth, /^to the (ankle|waist)$/);
    assert.notEqual(f.room, m.plan.rooms[0].name, "the way in stays dry");
  }
});

test("millennia: a third to half the rooms are filled in, never one the DM named; only as many as can go", () => {
  let some = 0;
  for (const { m, req } of made["human millennia"]) {
    const gone = m.plan.filled, n = gone.length + m.plan.rooms.length;
    assert.ok(gone.length <= n / 2, `${req.place}: ${gone.length} of ${n}`);
    for (const o of gone) assert.ok(!ASKED.includes(o.name));
    some += gone.length > 0;
  }
  assert.ok(some > N / 3);
  // with nothing named, the whole third to half goes
  for (let i = 0; i < 12; i++) { const m = make({ place: `Unnamed ${i}`, kind: "crypt", age: "millennia" }), gone = m.plan.filled.length, n = gone + m.plan.rooms.length; assert.ok(gone >= Math.floor(n / 3) && gone <= n / 2, `${gone} of ${n}`); }
  assert.equal(sum(all("human", "centuries", "filled")), 0);
});

test("Dwarf stone is a step behind, wood is not", () => {
  const th = (age) => make({ place: "Karak", kind: "dungeon", by: "dwarf", age }).theme.age;
  assert.deepEqual([th("decades"), th("centuries"), th("millennia")].map((a) => [a.wood, a.stone]), [[1, 0], [2, 1], [3, 2]]);
  assert.equal(sum(all("dwarf", "centuries", "floods")), 0, "centuries of water do not show in Dwarf stone yet");
  assert.equal(sum(all("dwarf", "millennia", "filled")), 0);
  assert.ok(mean(all("dwarf", "millennia", "floods")) >= 1);
  assert.equal(sum(all("dwarf", "decades", "rotten")), 0, "stone doors stand");
  assert.ok(sum(all("dwarf", "centuries", "rotten")) > 0);
});

test("the same name and age give the same place; an older one is the same place, older", () => {
  for (const age of OLD) { const q = { place: "Twice", kind: "dungeon", age }; assert.equal(JSON.stringify(make(q)), JSON.stringify(make(q)), age); }
  const where = (m) => Object.fromEntries(m.plan.rooms.map((o) => [o.name, [o.cx, o.cy]]));
  const [a, b, c] = OLD.map((age) => make({ place: "Twice", kind: "crypt", age }));
  assert.deepEqual(where(b), where(a));
  for (const [name, at] of Object.entries(where(c))) assert.deepEqual(at, where(a)[name], name);
  const rot = (m) => m.rotten.map((d) => String(d.c));
  for (const d of rot(a)) assert.ok(rot(b).includes(d), "a door rotten after decades is not whole after centuries");
});

test("a rotten door is a gap, never a wall; a door the DM asked to be locked, and a secret one, still stand", () => {
  for (let i = 0; i < 20; i++) {
    const m = make({ place: `Vaults ${i}`, kind: "crypt", age: "millennia", rooms: ["Steps", { name: "Treasury", locked: true }, { name: "Hidden cell", secret: true }, "Chapel"] });
    for (const d of m.rotten) assert.ok(!m.doors.some((e) => String(e.c) === String(d.c)) && !["Treasury", "Hidden cell"].includes(d.room));
    assert.ok(m.doors.some((d) => d.room === "Treasury" && d.ds === 2) && m.doors.some((d) => d.room === "Hidden cell" && d.door === 2));
  }
});

test("chests stand open and empty, and nobody left their loot", () => {
  const m = make({ place: "Hoard", kind: "dungeon", age: "decades", rooms: ["Gate", { name: "Treasury", use: "treasury" }] });
  const chests = m.things.filter((t) => t.t === "chest");
  assert.ok(chests.length && chests.every((t) => t.open));
  assert.ok(!m.things.some((t) => t.t === "loot"));
  assert.match(say(m, { place: "Hoard", rooms: ["Gate"] }), /chests, open and empty/);
});

test("without an age, or with only a few years, a place is as it was before", () => {
  const plain = { place: "Plain", kind: "dungeon", state: "abandoned" }, a = make(plain), b = make({ ...plain, age: 5 });
  for (const k of ["walls", "doors", "things", "dressing", "lights", "spots"]) assert.deepEqual(b[k], a[k], k);
  assert.match(say(b, plain), /Notes:.*only from decades on/);
  assert.equal(make({ place: "Plain", kind: "dungeon" }).theme.state, "in use");
  assert.equal(make({ place: "Plain", kind: "dungeon", age: "centuries" }).theme.state, "abandoned", "an age alone means nobody lives there");
  assert.equal(a.rotten.length + a.floods.length + a.growth.length, 0);
});

test("an age that cannot be drawn is said, never an error", () => {
  const notes = (q) => { const m = make({ place: "Odd", ...q }); assert.equal(m.theme.age, null); return m.theme.notes.join("; "); };
  assert.match(notes({ kind: "dungeon", age: "ancient" }), /decades, centuries, millennia or a number of years/);
  assert.match(notes({ kind: "dungeon", age: "centuries", state: "in use" }), /in use/);
  assert.match(notes({ kind: "village", age: "centuries" }), /ruin/);
  const m = D.make(T, { place: "Odd", kind: "dungeon", age: "centuries" });
  assert.match(m.theme.notes.join("; "), /ages\.js/, "the ladder did not load");
});

test("what a room is told by is in the picture: a hold's kitchen has its hearth, a hideout's common room its fire, squatters or not (#208)", () => {
  for (let seed = 1; seed <= 12; seed++) for (const [role, thing, req] of [["kitchen", "hearth", { by: "dwarf" }], ["kitchen", "hearth", { by: "dwarf", state: "abandoned" }],
    ["kitchen", "hearth", { by: "dwarf", age: 300, now: "skaven" }], ["common room", "firepit", { by: "human", purpose: "hideout" }]]) {
    const m = make({ place: "Told", kind: "dungeon", seed, ...req }), rooms = m.plan.rooms.filter((o) => o.role === role);
    for (const o of rooms) {
      assert.ok(m.things.some((t) => t.t === thing && t.room === o.name), `${o.use}, seed ${seed}, ${JSON.stringify(req)}`);
      assert.ok(o.things.includes(D.PIECES[thing].label), "and the answer names it");
      if (req.by === "dwarf") for (const t of m.things) if (t.t === "hearth" || t.t === "forge") assert.ok(Math.abs(Math.sin(2 * t.th)) < 1e-6, "what is built into a straight wall stays square to it, however old");
    }
    assert.ok(rooms.length, `seed ${seed}: there is a ${role}`);
  }
});

test("squatters keep their traces: bedding and fires stay, their rooms stay dry and are not filled in", () => {
  for (let i = 0; i < 12; i++) {
    const m = make({ place: `Squat ${i}`, kind: "dungeon", by: "human", now: "goblin", age: "millennia", size: "large" });
    assert.ok(m.things.some((t) => t.squat), "traces");
    for (const o of m.plan.rooms) if (o.squatted) assert.ok(!m.floods.some((f) => f.room === o.name), o.name);
    for (const t of m.things) if (t.squat) assert.ok(!t.open);
  }
});

test("the answer tells the DM the age, the rotten doors, the falls, the water and its depth, and what is filled in", () => {
  const req = { place: "Long lost", kind: "crypt", size: "large", age: "millennia" }, m = make(req), text = say(m, req);
  assert.match(text, /abandoned for millennia/);
  for (const d of m.rotten) assert.ok(text.split("\n").find((l) => /^Rotten doors/.test(l)).includes(d.room));
  for (const f of m.features.falls) assert.ok(text.includes(f.what));
  for (const f of m.floods) assert.match(text, new RegExp(`- ${f.room}[^\\n]*flooded ${f.depth}`));
  for (const o of m.plan.filled) assert.ok(text.split("\n").find((l) => /^Filled in/.test(l)).includes(o.name));
  assert.ok(m.rotten.length && m.features.falls.length && m.floods.length && m.plan.filled.length);
  assert.match(say(make({ place: "K", kind: "dungeon", by: "dwarf", age: "centuries" }), { place: "K" }), /Dwarf stone/i);
  // roots and moss are named only when the picture has them: the painter says so
  assert.doesNotMatch(text, /roots|moss/i);
});

// From one side of a closed door to the other by a short way round its end, every door shut.
function wayRound(m) {
  const { nx, ny, cell, floor } = m.mask, free = Uint8Array.from(floor);
  for (const { c: [x1, y1, x2, y2] } of [...m.walls, ...m.doors]) { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (cell / 3)) || 1; for (let k = 0; k <= n; k++) { const i = Math.floor((x1 + (x2 - x1) * k / n) / cell), j = Math.floor((y1 + (y2 - y1) * k / n) / cell); if (i >= 0 && j >= 0 && i < nx && j < ny) free[j * nx + i] = 0; } }
  return m.doors.filter(({ c: [x1, y1, x2, y2] }) => {
    const L = Math.hypot(x2 - x1, y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const side = (s) => { for (let q = 40; q < 110; q += 10) { const k = Math.floor((my + (x2 - x1) / L * q * s) / cell) * nx + Math.floor((mx - (y2 - y1) / L * q * s) / cell); if (free[k]) return k; } return -1; };
    const a = side(1), b = side(-1), seen = new Set([a]), q = [a]; if (a < 0 || b < 0) return false;
    while (q.length) { const k = q.pop(), i = k % nx, j = (k / nx) | 0; if (k === b) return true;
      for (const [p, o] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const kk = o * nx + p; if (free[kk] && !seen.has(kk) && Math.hypot((p + 0.5) * cell - mx, (o + 0.5) * cell - my) < L / 2 + 150) { seen.add(kk); q.push(kk); } } }
    return false;
  });
}
test("nobody walks round a closed door: its ends reach the walls, in the wide Dwarf doorways too", () => {
  for (const kind of ["dungeon", "crypt", "mine"]) for (let seed = 1; seed <= 8; seed++) { const m = make({ place: "Doors", kind, by: "dwarf", seed }); assert.deepEqual(wayRound(m).map((d) => d.c), [], `${kind} ${seed}`); }
});

test("every passage that is shut is drawn as a heap from wall to wall, and no open one is", () => {
  for (const age of ["", ...OLD]) for (const { m } of made[`human ${age}`]) {
    for (const f of m.features.falls) assert.ok(m.heaps.some((h) => Math.hypot(h.x - f.x * 100, h.y - f.y * 100) < 1 && h.w >= f.w * 100), "a fall without its heap");
    assert.ok(m.heaps.length >= m.features.falls.length + Math.min(1, m.plan.filled?.length ?? 0), "the way to a filled room is shut too");
    for (const h of m.heaps) assert.ok(h.w >= 90 && m.rotten.every((d) => Math.hypot((d.c[0] + d.c[2]) / 2 - h.x, (d.c[1] + d.c[3]) / 2 - h.y) > 60), JSON.stringify(h));
  }
});

test("the painter asks for the packs' art, and only for a place that needs it", () => {
  const files = (m) => [...D.textureNames(m.theme), ...D.artNames(m)].flat().join(" ");
  const old = files(make({ place: "Art", kind: "dungeon", age: "centuries" })), plain = files(make({ place: "Art", kind: "dungeon", state: "abandoned" }));
  for (const want of [/Roots/, /Stone_Mossy/, /Water_Still/, /Splinters|Debris_Pile_Wood/]) { assert.match(old, want); assert.doesNotMatch(plain, want); }
});

test("a ruin: walls come down with the years, trees grow in the shells, and at millennia some are only mounds", () => {
  const at = (age, by) => Array.from({ length: N }, (_, i) => make({ place: `Ruin ${i}`, kind: "ruin", age, by, rooms: ["Old keep"] }));
  const standing = (l) => mean(l.map((m) => m.ruins.length)), inside = (l) => mean(l.map((m) => m.saplings));
  const [plain, d, c, m] = ["", ...OLD].map((a) => at(a));
  assert.ok(standing(plain) > standing(d) && standing(d) > standing(c) && standing(c) > standing(m), [plain, d, c, m].map(standing).join(" "));
  assert.ok(inside(c) > 0 && inside(m) > inside(c));
  for (const [i, x] of m.entries()) {
    const shells = x.plan.rooms.length, mounds = x.plan.rooms.filter((o) => o.mound);
    assert.ok(mounds.length >= Math.floor(shells / 3) && mounds.length <= shells / 2, `${i}: ${mounds.length} of ${shells}`);
    assert.ok(!mounds.some((o) => o.name === "Old keep"));
    assert.equal(x.walls.length >= x.ruins.length, true);
    assert.match(say(x, { place: "R", rooms: ["Old keep"] }), /abandoned for millennia/);
    assert.match(say(x, { place: "R" }), /only a mound/);
  }
  for (const k of ["walls", "ruins", "trees", "things"]) assert.deepEqual(make({ place: "Ruin 1", kind: "ruin", age: 5 })[k], make({ place: "Ruin 1", kind: "ruin" })[k], k);
  assert.ok(standing(at("millennia", "dwarf")) > standing(m), "Dwarf walls stand longer");
  // wood goes by the true age, in a ruin too
  const piles = (l) => l.filter((x) => x.things.some((t) => t.t === "woodpile")).length;
  assert.ok(piles(plain) > piles(c), `${piles(plain)} ${piles(c)}`);
  for (const x of [...m, ...at("millennia", "dwarf")]) { assert.equal(piles([x]), 0); assert.doesNotMatch(say(x, { place: "R" }), /woodpile/); }
  // an age makes it a place nobody lives in, and the answer names only what shows
  const lived = make({ place: "Ruin 1", kind: "ruin", age: "centuries", state: "in use" });
  assert.match(say(lived, { place: "R" }), /abandoned for centuries/);
  const dwarf = say(make({ place: "Ruin 1", kind: "ruin", by: "dwarf", age: "decades" }), { place: "R" });
  assert.match(dwarf, /Dwarf stone: it looks years old/); assert.doesNotMatch(dwarf, /fallen stone/);
});

// ---------- who lives in an old hold now ----------
const H = T.holds, holds = (n, req) => Array.from({ length: n }, (_, i) => make({ place: `Hold ${i}`, kind: "dungeon", by: "dwarf", size: "small", age: "millennia", ...req }).theme.tenants);
const share = (list, who) => list.filter((t) => t.who === who).length / list.length;

test("who lives there: every list adds up to 100 and names only makers that have their own signs", () => {
  for (const [name, row] of [...Object.entries(H.ranges), ...Object.entries(H.lost), ["elsewhere", H.elsewhere]]) {
    assert.equal(sum(Object.values(row.who)), 100, name);
    for (const who of Object.keys(row.who)) assert.ok(who === "nobody" || (T.makers[who] && T.squat.looks[who]), `${name}: ${who}`);
    assert.ok(row.from || (row.says && H.ranges[row.in]), `${name}: no book, or no range`);
  }
});

test("who lives there: an old Dwarf place rolls it by where it is; the same place gives the same people", () => {
  const vaults = holds(60, { where: "in the Vaults" }), badlands = holds(60, { where: "the Badlands" });
  for (const [list, name, row] of [[vaults, "the Vaults", H.ranges["the Vaults"]], [badlands, "the Badlands", H.ranges["the Badlands"]]])
    for (const t of list) { assert.equal(t.name, name); assert.ok(row.who[t.who], t.who); const [, a, b] = t.bands.find(([w]) => w === t.who); assert.ok(t.d >= a && t.d <= b); }
  assert.ok(share(vaults, "skaven") > share(badlands, "skaven") && share(badlands, "orc") > share(vaults, "orc"), "the mountains make no difference");
  assert.deepEqual(holds(5, { where: "the Vaults" }), vaults.slice(0, 5));
});

test("who lives there: the range is read from words, from a point on the world sheet, or from where the party is", () => {
  const where = (req) => holds(1, req)[0].name;
  assert.equal(where({ where: "World's Edge Mountains" }), "the Worlds Edge Mountains");
  assert.equal(where({ where: "the southern World’s Edge Mountains" }), "the southern Worlds Edge Mountains");
  const at = { "Karak Ungor": "the northern Worlds Edge Mountains", "Karak Kadrin": "the northern Worlds Edge Mountains", "Karak Varn": "the Worlds Edge Mountains", "Karaz-a-Karak": "the Worlds Edge Mountains",
    "Karak Azul": "the southern Worlds Edge Mountains", "Karak Norn": "the Grey Mountains", Ubersreik: "the Grey Mountains", Helmgart: "the Grey Mountains", "Kraka Drak": "Norsca", "Black Fire Pass": "the Black Mountains", "Barak Varr": "the Border Princes", Altdorf: "the rest of the Old World" };
  const P = require("../../dm-kit/foundry/timeline.json").places;
  for (const [name, range] of Object.entries(at)) {
    assert.equal(where({ where: "a place on the map", sheet: { where: P[name].at, party: null } }), range, name);
    assert.equal(where({ sheet: { where: null, party: P[name].at } }), range, `party at ${name}`);
  }
  assert.equal(where({ where: "the Grey Mountains", sheet: { where: null, party: P["Karak Azul"].at } }), "the Grey Mountains", "the DM's word comes first");
  assert.equal(where({}), "the rest of the Old World");
  const lost = { place: "An old hold", kind: "dungeon", by: "dwarf", age: 3000, where: "Nowhere in particular" }, m = make(lost);
  assert.match(say(m, lost), /no "Nowhere in particular" among the ranges, or as one place on the travel maps, so who lives here was rolled for the rest of the Old World$/m);
  assert.equal(where({ where: "the vaults under Altdorf", sheet: { where: null, party: P.Altdorf.at } }), "the rest of the Old World", "not every vault is the Vaults");
});

test("who lives there: a lost hold the books name has the people the books give it", () => {
  for (const [name, row] of Object.entries(H.lost)) {
    for (const req of [{ where: name }, { place: `${name}, the gate` }]) { const [t] = holds(1, req); assert.equal(t.name, name); assert.ok(row.who[t.who], `${name}: ${t.who}`); }
  }
  const from = (req) => holds(1, req)[0].name;
  assert.equal(from({ place: "Karak Ungor's gate" }), "Karak Ungor");
  assert.equal(from({ place: "The north gate of Karak Azgal" }), "Karak Azgal");
  assert.equal(from({ where: "two days south of Karak Ungor" }), "the northern Worlds Edge Mountains", "near it is not in it");
  assert.equal(from({ place: "The watchtower near Karak Varn", where: "the Badlands" }), "the Badlands");
  assert.equal(from({ place: "The Black Crag mine", where: "the Grey Mountains" }), "the Grey Mountains", "only a hold's own name counts in a place's name");
  const req = { place: "Under the Red Eye", kind: "dungeon", by: "dwarf", age: "millennia", where: "Red Eye Mountain" }, m = make(req);
  assert.equal(m.theme.squat.by, "goblin");
  assert.match(say(m, req), /Who lives here now: Karak Ungor \(the books: Night Goblins/);
});

test("who lives there: the roll shows in the answer and as signs, and is the same place as with `now`", () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const req = { place: `Hall ${i}`, kind: KINDS[i % 4], by: "dwarf", age: OLD[i % 3], where: "the Grey Mountains" }, m = make(req), { who } = m.theme.tenants, words = say(m, req);
    seen.add(who);
    assert.match(words, new RegExp(`Who lives here now: the table for the Grey Mountains, rolled \\d+: ${who} \\(nobody 1-35, skaven 36-60`));
    assert.equal(m.theme.squat?.by ?? "nobody", who);
    assert.equal(m.things.some((t) => t.squat), who !== "nobody", `${req.place}: ${who}`);
    const told = make({ ...req, now: who });   // what a remake asks for
    for (const k of ["walls", "doors", "things", "lights", "dressing", "floods"]) assert.deepEqual(told[k], m[k], `${req.place}: ${k}`);
    assert.equal(told.theme.tenants, null);
  }
  assert.ok(seen.has("nobody") && seen.has("skaven") && seen.size >= 4, [...seen].join());
});

test("who lives there: nothing is rolled when the DM says it, with no age, for other builders, or for a ruin in the open", () => {
  const none = (req) => { const r = { place: "A place", kind: "dungeon", by: "dwarf", age: "centuries", ...req }, m = make(r); assert.equal(m.theme.tenants ?? null, null, JSON.stringify(req)); return m; };
  assert.equal(none({ now: "orc" }).theme.squat.by, "orc");
  for (const now of ["nobody", "none"]) { const m = none({ now }); assert.equal(m.theme.squat, null); assert.equal(m.theme.notes.length, 0); }
  for (const req of [{ age: undefined }, { age: undefined, state: "abandoned" }, { age: 2 }, { by: "human" }, { by: "skaven" }, { state: "in use" }, { kind: "ruin" }]) none(req);
});
