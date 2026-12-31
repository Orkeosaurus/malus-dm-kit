// Tests for an area as it looks on the map (issue #178 Build 3, brief project-files/briefs/area-of-effect.md):
// malus-narrator/area-looks.js (the burst at its true width, the loop in a ring that stands, a creature's Breath and the rest)
// and what effects.js makes of it (build, and the running part on a mock of Foundry: onLands, onBlow, syncLoops).
//   node --test tools/test/area-looks.test.mjs
// area.js's own side, when it says that a cast landed: area-foundry.test.mjs. In Foundry: dm-kit/build-test/magic/test-areas.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const [K, L, E, D, G, R] = await Promise.all(["area-looks.js", "spell-looks.js", "effects.js", "effects-data.js", "area-engine.js", "area-rules.js"].map((f) => import(MOD(f))));
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, "tools/test", f), "utf8"));
const AREAS = json("area-spells.json").spells, LIST = json("spell-list.json"), SECONDS = json("spell-clips.json").seconds;
const KEYS = new Set(fs.readFileSync(path.join(ROOT, "project-files/briefs/effects-jb2a-free-keys.txt"), "utf8").split(/\r?\n/).filter(Boolean));

const PER = 50;   // px a yard: 2 yards a square of 100 px
const who = (id, x = 0, y = 0, o = {}) => ({ tokenId: id, hidden: false, x, y, w: 100, ...o });
const spell = (o = {}) => ({ name: "Some New Spell", cn: 4, range: "50 yards", target: "AoE (10 yards)", area: true, ...o });
const landing = (o = {}) => K.planLanding({ what: "area", lore: "fire", spell: spell(), prayer: false, god: "", per: PER, caster: who("C"), targets: [], shape: G.circle({ x: 1000, y: 500 }, 5), ...o }, D.DATA);
const shows = (p) => p.px[0] * K.fillOf(p.file);   // how wide it is seen, px
const widest = (plan) => Math.max(...plan.filter((p) => p.part === "area").map(shows));
const near = (a, b, by = 1) => Math.abs(a - b) <= by;

// ---------------------------------------------------------------- the clips
test("every clip an area plays is in the free pack, the probe asks for it, and its edge was measured", () => {
  const drawn = [...K.areaFiles(), ...[...Object.values(L.SETS).flatMap((s) => s.area ?? []), ...Object.values(L.SPELLS).flat()].filter((x) => x.on === "area").map((x) => x.file)];
  for (const f of new Set(drawn)) {
    const flies = ["15ft", "30ft", "60ft"].every((n) => KEYS.has(`${f}.${n}`));
    assert.ok(KEYS.has(f) || KEYS.has(f.replace(/\.\d$/, "")) || flies, f);
    assert.ok(D.databaseNames().includes(f), `the probe asks Sequencer about ${f}`);
    assert.ok(SECONDS[f], `${f} has a length in spell-clips.json`);
  }
  for (const x of [...Object.values(K.AREAS).flat(), ...Object.values(K.LOOPS), ...Object.values(K.SPELL_LOOPS), ...K.HOWL, ...K.BLOOD]) assert.ok(K.fillOf(x.file) > 0.4, x.file);
  for (const [n, pieces] of [...Object.entries(L.SPELLS), ...Object.entries(L.SETS).map(([l, s]) => [l, s.area ?? []])]) for (const x of pieces.filter((y) => y.on === "area" && !y.wide)) assert.ok(K.fillOf(x.file), `${n}: ${x.file}`);
  assert.equal(K.fillOf("jb2a.no.such"), null);
  assert.equal(K.fillOf("jb2a.plant_growth.03.round.4x4.loop.greenyellow"), 0.76, "the longest name wins");
});
test("the names in the tables are spells and prayers the books have, and every Wind has a loop", () => {
  const books = new Set([...LIST.spells, ...LIST.prayers, ...AREAS].map((s) => L.plain(s.name).replace(/^the /, "")));
  for (const n of [...Object.keys(K.AREAS), ...Object.keys(K.SPELL_LOOPS)]) assert.ok(books.has(L.plain(n).replace(/^the /, "")), n);
  assert.deepEqual(Object.keys(D.LORES).filter((l) => !K.LOOPS[l]), []);
  assert.deepEqual(["prayer", "smoke", "fire", "Big Waaagh!", "nobody's", null].map((l) => K.loopLore(l, E.loreKey)), ["prayer", "smoke", "fire", "big waaagh", "dark", D.DATA.ARCANE_DEFAULT]);
});

// ---------------------------------------------------------------- it lands
test("every area spell and prayer in his books shows its area at its true width, and is over in time", () => {
  let seen = 0;
  for (const s of AREAS) {
    const row = R.rowOf(s.name) ?? {};
    if (row.none || row.self || row.shape === "chain" || row.shape === "line" || row.shape === "wall") continue;
    const x = LIST.spells.find((y) => L.plain(y.name) === L.plain(s.name)), prayer = s.type === "prayer";
    for (const r of [2, 5, 20]) {
      const plan = landing({ lore: prayer ? null : E.loreKey(E.castLore(x?.lore, [])), spell: { ...x, name: s.name, area: true }, prayer, god: prayer ? "sigmar" : "", shape: G.circle({ x: 1000, y: 500 }, r), targets: [who("a"), who("b")] });
      assert.ok(plan.some((p) => p.part === "area"), `${s.name}: nothing on its ground`);
      assert.ok(near(widest(plan), 2 * r * PER, 2), `${s.name}, ${r} yards: ${widest(plan)} px wide`);
      for (const p of plan.filter((q) => q.part === "area")) assert.deepEqual(p.at, { point: { x: 1000, y: 500 } }, s.name);
      assert.ok(Math.min(...plan.map((p) => p.delay)) === 0, `${s.name}: something starts at once`);
      for (const p of plan) {
        const own = (SECONDS[p.file] * 1000) / (p.rate ?? 1);
        assert.ok(!p.ms || p.ms <= own + 50, `${s.name}: ${p.file} runs ${own} ms, asked for ${p.ms}`);
        assert.ok(p.delay + (p.ms ?? own) <= L.LONGEST + 400, `${s.name}: ${p.file} ends at ${Math.round(p.delay + (p.ms ?? own))}`);
      }
    }
    seen++;
  }
  assert.ok(seen > 80, String(seen));
});
test("a missile that takes in an area flies once, to its middle, then its Wind's burst, and a mark on each one struck", () => {
  const plan = landing({ spell: spell({ name: "Blast", missile: true }), targets: [who("a", 900, 500), who("b", 1100, 500), who("h", 1000, 600, { hidden: true })] });
  const shots = plan.filter((p) => p.part === "shot"), areas = plan.filter((p) => p.part === "area"), marks = plan.filter((p) => p.part === "hit");
  assert.deepEqual(shots.map((p) => [p.from, p.to]), [["caster", { point: { x: 1000, y: 500 } }]]);
  assert.deepEqual(areas.map((p) => p.file), L.SETS.fire.area.map((x) => x.file), "the Lore of Fire's own area");
  assert.ok(areas[0].delay > shots[0].delay, "it comes down first");
  assert.deepEqual(marks.map((p) => p.at), ["target:0", "target:1"], "the hidden one has no mark");
});
test("centred on its caster nothing flies; a hidden caster shows nothing, unless it comes from a ring everyone sees", () => {
  const round = { spell: spell({ name: "Blast", missile: true }), shape: G.circle({ x: 0, y: 0 }, 5) };
  assert.equal(landing(round).filter((p) => p.part === "shot").length, 0);
  assert.deepEqual(landing({ caster: who("C", 0, 0, { hidden: true }) }), []);
  assert.ok(landing({ caster: who("C", 0, 0, { hidden: true }), open: true }).length, "the comet");
  const gone = landing({ ...round, shape: G.circle({ x: 900, y: 0 }, 5), caster: { tokenId: null, hidden: false } });
  assert.ok(gone.length && !gone.some((p) => p.part === "shot"), "its caster left the map: it lands, and nothing flies from nowhere");
  assert.deepEqual(landing({ shape: null }), []);
});
test("a prayer marks those it strikes in its god's way, one with no god in the light every prayer has", () => {
  const marks = (god) => landing({ prayer: true, god, spell: spell({ name: "Blazing Sun" }), targets: [who("a", 900, 500)] }).filter((p) => p.part === "hit").map((p) => p.file);
  assert.deepEqual(marks("sigmar"), L.GODS.sigmar.hit.map((x) => x.file));
  assert.deepEqual(marks(""), [D.DATA.PRAYER.hit]);
});
test("a great many struck: no more than 24 marks; a thousand yards: no wider than 200", () => {
  const plan = landing({ spell: spell({ name: "Blast", missile: true }), targets: Array.from({ length: 60 }, (_, i) => who(`t${i}`)) });
  assert.ok(plan.filter((p) => p.part === "hit").length <= 24);
  assert.ok(near(widest(landing({ prayer: true, spell: spell({ name: "Beacon of Righteous Virtue" }), shape: G.circle({ x: 0, y: 0 }, 1000) })), 2 * K.MOST_YARDS * PER, 2));
});
test("a line flies to its end; a wall is a wall on its line; a chain leaps from the one before; arcs go from one to the next", () => {
  const line = landing({ lore: "fire", spell: spell({ name: "Burning Head", missile: true }), shape: G.lineThrough({ x: 0, y: 0 }, { x: 100, y: 0 }, 20, PER), targets: [who("a", 300, 0)] });
  assert.deepEqual(line.find((p) => p.part === "shot").to, { point: { x: 1000, y: 0 } });
  assert.ok(!line.some((p) => p.part === "area") && line.some((p) => p.part === "hit"));
  const wall = landing({ spell: spell({ name: "Firewall" }), wall: true, shape: G.wallAcross({ x: 0, y: 0 }, { x: 500, y: 0 }, 6, PER) });
  assert.equal(wall.length, 1);
  assert.deepEqual(wall[0].at, { point: { x: 500, y: 0 } });
  assert.ok(near(Math.abs(wall[0].turn), 90, 0.1), "across the way it was cast");
  assert.ok(near(wall[0].px[0] * 0.95, 6 * PER, 2) && wall[0].px[1] < 3 * PER);
  const chain = { spell: spell({ name: "Chain Attack", area: false }), what: "leap", shape: null };
  assert.deepEqual(landing({ ...chain, targets: [who("a")] }).filter((p) => p.part === "shot").map((p) => [p.from, p.to]), [["caster", "target:0"]]);
  assert.deepEqual(landing({ ...chain, from: who("a"), targets: [who("b")] }).filter((p) => p.part === "shot").map((p) => [p.from, p.to]), [["from", "target:0"]]);
  assert.deepEqual(landing({ ...chain, targets: [who("a", 0, 0, { hidden: true })] }), []);
  const arcs = landing({ what: "arcs", lore: "heavens", shape: null, targets: [who("a"), who("b"), who("h", 0, 0, { hidden: true })], pairs: [[0, 1], [0, 2]] });
  assert.deepEqual(arcs.map((p) => [p.part, p.from ?? null, p.to ?? p.at]), [["shot", "target:0", "target:1"], ["hit", null, "target:1"]]);
});
test("a vortex that goes over somebody marks them, and draws no second storm", () => {
  for (const [name, lore] of [["Thorsen's Thunderstorm", "heavens"], ["Ashes and Dust", "death"], ["Magma Storm", "fire"]]) {
    const plan = landing({ what: "pass", lore, spell: spell({ name }), shape: null, targets: [who("a"), who("b")] });
    assert.deepEqual([...new Set(plan.map((p) => p.part))], ["hit"], name);
    assert.deepEqual([...new Set(plan.map((p) => p.at))], ["target:0", "target:1"], name);
  }
});

// ---------------------------------------------------------------- the card of a cast that code lands
test("planMagic: the card of one shows its circle and what is at the caster, and leaves the rest to the landing", () => {
  const facts = (o) => ({ key: "m", kind: "cast", caster: { tokenId: "A", hidden: false }, lore: "fire", cast: true, miscast: "", prayed: false, wrath: false, spell: null, god: "", targets: [{ tokenId: "B", hidden: false }], ...o });
  const parts = (o) => E.planMagic(facts(o)).map((p) => p.part);
  assert.deepEqual(parts({ lands: true, spell: spell({ name: "Blast", missile: true }) }), ["circle"]);
  assert.ok(parts({ spell: spell({ name: "Blast", missile: true }) }).includes("shot"), "rolled by hand, with no code to land it: as before");
  assert.deepEqual(parts({ lands: true, lore: "heavens", spell: spell({ name: "Starshine" }) }), ["circle", "own"], "the stars at the one who casts it");
  assert.deepEqual(parts({ lands: true, lore: "shadow", spell: spell({ name: "Push", range: "You", target: "AoE" }) }), ["circle"], "the wave is the spell: it comes at its true width");
  assert.deepEqual(parts({ lands: true, miscast: "minor", spell: spell({ name: "Blast", missile: true }) }), ["circle", "crackle"]);
  assert.deepEqual([...new Set(parts({ lands: true, kind: "prayer", lore: null, cast: false, prayed: true, god: "sigmar" }))], ["light"]);
  assert.deepEqual(parts({ lands: true, kind: "prayer", lore: null, cast: false, prayed: true }), ["light"]);
});

// ---------------------------------------------------------------- the loops
const ringRec = (o = {}) => ({ spell: "Some New Spell", lore: "fire", shape: G.circle({ x: 1000, y: 500 }, 5), ...o });
const loop = (rec, lore = "fire") => K.loopFor("r1", rec, { per: PER, lore, filters: D.FILTERS });
test("a ring that stands has one loop in it: under the tokens, faint, just inside its edge, kept by this window alone", () => {
  for (const lore of [...Object.keys(D.LORES), "prayer"]) for (const name of ["Some New Spell", ...Object.keys(K.SPELL_LOOPS)]) {
    const p = loop(ringRec({ spell: name }), lore);
    assert.ok(p.below && p.persist && p.temporary, `${lore} ${name}`);
    assert.ok(p.opacity >= 0.3 && p.opacity <= 0.85, `${lore} ${name}: ${p.opacity}`);
    const wide = p.px[0] * K.fillOf(p.file);
    assert.ok(wide <= 500 && wide > 460, `${lore} ${name}: ${wide}`);
    assert.ok(p.name.startsWith(K.LOOP_PRE));
  }
  for (const [n, o] of [["the comet, till it is down", { waits: "comet" }], ["one as wide as the map", { shape: G.circle({ x: 0, y: 0 }, 1000) }], ["no shape", { shape: null }]]) assert.equal(loop(ringRec(o)), null, n);
});
test("a ring that moves asks for another loop; one that only wrote something down does not; a wall's is a wall", () => {
  assert.equal(loop(ringRec()).name, loop(ringRec({ inside: ["a"], marked: ["b"] })).name);
  assert.notEqual(loop(ringRec()).name, loop(ringRec({ shape: G.circle({ x: 1100, y: 500 }, 5) })).name);
  assert.notEqual(loop(ringRec()).name, loop(ringRec({ shape: G.circle({ x: 1000, y: 500 }, 6) })).name);
  const w = loop(ringRec({ spell: "Firewall", shape: G.wallAcross({ x: 0, y: 0 }, { x: 0, y: 500 }, 8, PER) }));
  assert.match(w.file, /wall_of_fire\.\d+x100\.yellow$/);
  assert.ok(w.persist && w.below && near(Math.abs(w.turn) % 180, 0, 0.1));
});

// ---------------------------------------------------------------- creatures and guns
const blow = (o) => K.planBlow({ kind: "breath", per: PER, from: who("D", 500, 500), to: { x: 1000, y: 500 }, r: 2, type: "Fire", targets: [], ...o }, D.DATA);
// where the picture of a turned clip lies on the map: its near end, its far end, how wide it is there
function lies(p, [x0, x1, y0, y1]) {
  const a = ((p.turn ?? 0) * Math.PI) / 180, [w, h] = p.px, at = (x, y) => { const dx = (x - 0.5) * w, dy = (y - 0.5) * h; return { x: p.at.point.x + Math.cos(a) * dx - Math.sin(a) * dy, y: p.at.point.y + Math.sin(a) * dx + Math.cos(a) * dy }; };
  return { start: at(x0, (y0 + y1) / 2), end: at(x1, (y0 + y1) / 2), wide: (y1 - y0) * h };
}
test("a Breath runs from its creature's edge to the far side of the spot, turned to it, a cone or a line by its type", () => {
  for (const type of ["Fire", "Cold", "Poison", "Smoke", "Corrosion", "Electricity"]) for (const [x, y] of [[1000, 500], [500, 100], [150, 900], [560, 500]]) {
    const b = K.BREATHS[K.breathOf(type)], p = blow({ type, to: { x, y } }).find((q) => q.part === "breath"), got = lies(p, b.box), d = Math.hypot(x - 500, y - 500), u = [(x - 500) / d, (y - 500) / d];
    const start = Math.min(50, d);
    assert.ok(near(got.start.x, 500 + u[0] * start, 3) && near(got.start.y, 500 + u[1] * start, 3), `${type} to ${x},${y} starts at ${JSON.stringify(got.start)}`);
    assert.ok(near(got.end.x, x + u[0] * 100, 3) && near(got.end.y, y + u[1] * 100, 3), `${type} to ${x},${y} ends at ${JSON.stringify(got.end)}`);
    assert.ok(b.line ? got.wide <= 202 : got.wide >= 190 && got.wide <= 602, `${type}: ${got.wide} wide`);
    if (b.line) assert.ok(blow({ type }).some((q) => q.part === "area" && near(shows(q), 200, 2)), `${type}: the spot itself at its true width`);
  }
});
test("a Breath's type is read from its own word; one nobody wrote is a pale breath; none runs past its clip", () => {
  assert.deepEqual(["Fire", "Warpfire", "Cold", "Corrosive", "Electricity", "Poison", "Noxious Gas", "Smoke", "", null, "Moonbeams"].map(K.breathOf), ["fire", "warp", "cold", "corrosion", "electricity", "poison", "poison", "smoke", "smoke", "smoke", "smoke"]);
  for (const b of [...Object.values(K.BREATHS), K.VOMIT]) for (const x of [b.x, b.end].filter(Boolean)) assert.ok((x.skip ?? 0) + (x.ms ?? 0) * (x.rate ?? 1) <= SECONDS[x.file] * 1000 + 50, x.file);
});
test("a Vomit, a Howl's ring, Corrosive Blood and a Whirlwind each take in what the book says", () => {
  assert.equal(blow({ kind: "vomit" }).filter((p) => p.part === "breath").length, 1);
  const howl = blow({ kind: "howl", r: 10, to: undefined });
  assert.ok(howl.every((p) => p.at.point.x === 500 && p.at.point.y === 500) && near(widest(howl), 1000, 2));
  assert.ok(near(widest(blow({ kind: "howl", r: 500 })), 4000, 4), "no further than 40 yards");
  assert.ok(near(widest(blow({ kind: "blood", r: 2 })), 300, 2), "2 yards from its skin");
  const [sweep, second] = blow({ kind: "whirlwind", targets: [who("a", 600, 500), who("b", 500, 650)] }), k = sweep.px[0] / 800;
  assert.ok(near(k * K.SWEEP.r, 150), "as far as the furthest of them");
  assert.ok(near(sweep.at.point.x + (290 - 400) * k, 500, 1.5), "its circle is round the one who turns");
  assert.ok(second.turn === 180 && near((sweep.at.point.x + second.at.point.x) / 2, 500, 1.5) && near((sweep.at.point.y + second.at.point.y) / 2, 500, 1.5), "a second closes it from the other side");
});
test("a Spread is one shot of the gun: a flash, a shake, a bullet to each one seen, a few that hit nobody", () => {
  const plan = blow({ kind: "spread", targets: [who("a", 900, 500), who("b", 900, 600), who("h", 900, 400, { hidden: true })] }), count = (part) => plan.filter((p) => p.part === part).length;
  assert.deepEqual([count("flash"), count("smoke"), count("shake")], [1, 1, 1]);
  const shots = plan.filter((p) => p.part === "shot");
  assert.deepEqual(shots.filter((p) => typeof p.to === "string").map((p) => p.to), ["target:0", "target:1"]);
  assert.equal(shots.filter((p) => p.to.point).length, 3);
  assert.deepEqual(blow({ kind: "spread", targets: [] }), []);
});
test("the ground shows through a clip that is all but black; no other burst is thinned", () => {
  const area = (lore) => K.planLanding({ what: "area", lore, spell: { name: "Any", cn: 4, area: true }, shape: { kind: "circle", at: { x: 0, y: 0 }, r: 5 }, per: 50, caster: who("C", 0, 900), targets: [] }, D.DATA).filter((p) => p.part === "area");
  assert.ok(area("heavens")[0].opacity < 0.8 && area("dark")[0].opacity < 0.9);
  assert.ok(area("fire").every((p) => p.opacity === undefined));
});
test("a hidden creature's area shows nothing; a kind nobody knows shows nothing", () => {
  for (const kind of ["breath", "vomit", "howl", "spread", "whirlwind", "blood"]) assert.deepEqual(blow({ kind, from: who("D", 0, 0, { hidden: true }), targets: [who("a")] }), [], kind);
  assert.deepEqual(blow({ kind: "sneeze" }), []);
  assert.deepEqual(blow({ to: null }), []);
});
test("planFor: one hit by an area shows only what it does to them: the breath was shown for all of them at once", () => {
  const info = (o) => ({ attacker: { tokenId: "A" }, defender: { tokenId: "B" }, item: { name: "Blunderbuss", type: "weapon", group: "blackpowder", ranged: true }, winner: "attacker", defence: "", wounds: 4, crits: [], area: true, ...o });
  assert.deepEqual(E.planFor(info()).map((p) => p.part), ["impact", "blood"]);
  assert.deepEqual(E.planFor(info({ winner: "defender", wounds: 0, defence: "dodge" })), []);
  assert.deepEqual(E.planFor(info({ item: { name: "Bomb", type: "weapon", group: "explosives", ranged: true } })).map((p) => p.part), ["impact", "blood"]);
});

// ---------------------------------------------------------------- what Sequencer is told
class Seq {
  constructor() { this.sections = []; Seq.all.push(this); }
  effect() { const s = { calls: [] }; this.sections.push(s); const px = new Proxy({}, { get: (_, n) => (...a) => { s.calls.push([n, ...a]); return px; } }); return px; }
  canvasPan() { return this.effect(); }
  async play() { this.played = true; }
}
Seq.all = [];
const told = (s, n) => s.calls.filter((c) => c[0] === n).map((c) => c.slice(1));
test("build: an area's size in px, its turn the other way round, its opacity; a sped-up piece is given its time in the clip's own", () => {
  const seq = E.build([{ part: "breath", file: "x", at: { point: { x: 5, y: 6 } }, px: [300, 200], turn: 30, delay: 0, rate: 2, ms: 1500, skip: 1000 }, { part: "loop", file: "y", at: { point: { x: 1, y: 2 } }, px: [50, 50], opacity: 0.4, fadeIn: 900, persist: true, temporary: true, below: true, name: "n" }],
    { Sequence: Seq, users: ["u"] });
  const [a, b] = seq.sections;
  assert.deepEqual([told(a, "atLocation"), told(a, "size"), told(a, "rotate")], [[[{ x: 5, y: 6 }]], [[{ width: 300, height: 200 }]], [[-30]]]);
  assert.deepEqual([told(a, "startTime"), told(a, "duration"), told(a, "playbackRate")], [[[1000]], [[4000]], [[2]]], "1.5 seconds at twice the pace, from the clip's first second on");
  assert.deepEqual([told(b, "atLocation"), told(b, "attachTo"), told(b, "persist"), told(b, "temporary"), told(b, "name"), told(b, "opacity"), told(b, "fadeIn"), told(b, "belowTokens")], [[[{ x: 1, y: 2 }]], [], [[]], [[]], [["n"]], [[0.4]], [[900]], [[]]]);
});
test("build: what lies under the tokens lies at the height of the lowest there, or of the one it is on; the rest above them all", () => {
  const up = (n) => ({ center: { x: 50, y: 50 }, w: 100, mesh: { elevation: n } }), spot = { point: { x: 5, y: 6 } };
  const heights = (plan, tokens) => { E.build(plan, { Sequence: Seq, users: ["u"], tokens }); return Seq.all.at(-1).sections.map((s) => told(s, "elevation")[0]?.[0] ?? null); };
  const cloud = { part: "area", file: "x", at: spot, px: [300, 300], below: true };
  assert.deepEqual(heights([cloud, { ...cloud, below: false }, { part: "hit", file: "y", at: "target:0", below: true }, { part: "circle", file: "z", at: "caster", below: true }], { caster: up(10), "target:0": up(0) }), [0, 10, 0, 10], "a caster in the air");
  assert.deepEqual(heights([{ ...cloud, z: 0 }], { caster: up(10) }), [0], "nobody there: the area's own height");
  assert.deepEqual(heights([{ ...cloud, z: 0 }], {}), [null], "nobody drawn: Sequencer's own choice");
});

// ---------------------------------------------------------------- the running part
function table({ on = true, mine = true, tokens = {}, regions = [], role = 4 } = {}) {
  const hooks = {}, sent = [], ended = [], running = [], messages = new Map(), settings = { fightEffects: on, effectsMine: mine, effectsShake: true, "permissions-effect-create": 0 };
  const me = { id: "gm", name: "GM", isGM: true, active: true, isSelf: true, role, flags: {}, async setFlag() {} }, player = { id: "p1", name: "Player", isGM: false, active: true, role: 1, flags: {} };
  const users = Object.assign([me, player], { get: (id) => [me, player].find((u) => u.id === id), activeGM: me });
  globalThis.game = { user: me, users, messages, modules: new Map([["sequencer", { active: true }]]), settings: { get: (m, k) => settings[k], register: () => {} }, socket: { on: () => {}, emit: (ch, m) => sent.push(m) } };
  const docs = new Map(Object.entries(tokens).map(([id, t]) => [id, { id, x: 0, y: 0, width: 1, height: 1, hidden: false, object: { center: { x: (t.x ?? 0) + 50, y: (t.y ?? 0) + 50 }, w: 100, id }, ...t }]));
  const scene = { id: "s1", tokens: { get: (id) => docs.get(id) }, regions, grid: { size: 100, distance: 2 } };
  globalThis.canvas = { scene };
  Seq.all = [];
  globalThis.Sequence = Seq;
  globalThis.Sequencer = { EffectManager: { getEffects: () => running.map((name) => ({ data: { name } })), endEffects: async (q, push) => { ended.push([q.name, push]); running.splice(0, running.length, ...running.filter((n) => n !== q.name)); } } };
  globalThis.Hooks = { on: (n, f) => ((hooks[n] ??= []).push(f)), off: () => {}, callAll: (n, ...a) => (hooks[n] ?? []).forEach((f) => f(...a)) };
  globalThis.MalusEffects = undefined;
  return { settings, hooks, sent, ended, running, messages, scene, users };
}
const fireball = { name: "Blast", type: "spell", system: { lore: { value: "fire" }, cn: { value: 4 }, magicMissile: { value: true }, range: { value: "50 yards" }, target: { value: "AoE (10 yards)", aoe: true } }, effects: [] };
const landed = (o = {}) => ({ what: "area", sceneId: "s1", cardId: null, caster: "c", item: fireball, actor: null, shape: G.circle({ x: 1000, y: 500 }, 5), targets: ["a"], ...o });
test("onLands: the landing goes to every screen, at its true width; with effects off, or on another map, nothing", async () => {
  const w = table({ tokens: { c: {}, a: { x: 900, y: 450 } } });
  const r = await E.onLands(landed());
  assert.equal(r.here, "played");
  assert.ok(near(widest(r.plan), 500, 2));
  const msg = w.sent.at(-1).effectsShow;
  assert.deepEqual([msg.sceneId, msg.users, msg.refs.caster, msg.refs["target:0"]], ["s1", ["gm", "p1"], { token: "c" }, { token: "a" }]);
  w.settings.fightEffects = false;
  assert.match((await E.onLands(landed())).skipped, /off/);
  w.settings.fightEffects = true;
  assert.match((await E.onLands(landed({ sceneId: "s2" }))).skipped, /another scene/);
});
test("onLands: what one cast does in turn plays in turn, and a whispered card's landing only to those who may read it", async () => {
  const w = table({ tokens: { c: {}, a: { x: 900 }, b: { x: 1200 } } });
  w.messages.set("m9", { id: "m9", whisper: ["gm"], blind: false });
  const chain = { ...fireball, name: "Chain Attack", system: { ...fireball.system, target: { value: "1", aoe: false } } };
  const [one, two] = await Promise.all([E.onLands(landed({ what: "leap", cardId: "m9", item: chain, shape: null })), E.onLands(landed({ what: "leap", cardId: "m9", item: chain, shape: null, from: "a", targets: ["b"] }))]);
  assert.ok(Math.min(...two.plan.map((p) => p.delay)) >= Math.min(...one.plan.map((p) => p.delay)) + 800, "the second leap waits for the first");
  assert.equal(one.secret, true);
  assert.deepEqual(w.sent.at(-1).effectsShow.users, ["gm"]);
});
test("a card code lands: its circle first, the landing after it however soon it comes, and nothing twice", async () => {
  const w = table({ tokens: { c: { actor: null }, a: { x: 900, y: 450 } } });
  globalThis.MalusMagic = { areas: { lands: (t) => !!t } };
  E.initEffects();
  globalThis.MalusEffects.plays = [];
  const card = { id: "k1", type: "test", rolls: [], system: { test: {}, testData: { preData: { rollClass: "CastTest", itemData: fireball }, result: { castOutcome: "success" }, context: { speaker: { scene: "s1", token: "c" }, _targets: [{ token: "a", scene: "s1" }] } } } };
  w.messages.set("k1", card);
  Hooks.callAll("createChatMessage", card);
  const r = await E.onLands(landed({ cardId: "k1" }));
  const [first, second] = globalThis.MalusEffects.plays;
  assert.deepEqual(first.plan.map((p) => p.part), ["sound", "circle"], "the cast sounds once, with its circle (#174)");
  assert.equal(second, r);
  assert.ok(!r.plan.some((p) => p.part === "sound"));
  assert.ok(Math.min(...r.plan.map((p) => p.delay)) > L.AFTER - 200, `the shot leaves the circle ${Math.min(...r.plan.map((p) => p.delay))} ms after it began`);
  delete globalThis.MalusMagic;
});
test("onBlow: a creature's area to every screen, the shake only to those who have it on", () => {
  const w = table({ tokens: { d: {}, a: { x: 600 } } });
  w.users[1].flags = { "malus-narrator": { effects: { off: false, noShake: true } } };
  const r = E.onBlow({ kind: "spread", sceneId: "s1", from: "d", targets: ["a"], item: "Blunderbuss" });
  assert.equal(r.here, "played");
  assert.deepEqual([w.sent.at(-1).effectsShow.users, w.sent.at(-1).effectsShow.shake], [["gm", "p1"], ["gm"]]);
  assert.match(E.onBlow({ kind: "howl", sceneId: "s1", from: "nobody", r: 10 }).skipped, /nothing/);
});
test("a new ring's loop waits for its burst, however often the ring is changed meanwhile; Sequencer starting afresh starts it again", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1e12 });
  const regions = [], w = table({ regions });
  E.initEffects();
  const made = { ...region("new1", ringRec()), parent: { id: "s1" } };
  regions.push(made);
  Hooks.callAll("createRegion", made);
  Hooks.callAll("updateRegion", made);
  assert.deepEqual(E.syncLoops(), { start: [], end: [] }, "held");
  t.mock.timers.tick(2600);
  const r = E.syncLoops();
  assert.equal(r.start.length, 1);
  assert.deepEqual(E.syncLoops().start, [], "started once, though Sequencer does not list it yet");
  Hooks.callAll("sequencerEffectManagerReady");
  assert.deepEqual(E.syncLoops().start, r.start, "Sequencer began anew and has lost it");
  w.running.push(...r.start);
  Hooks.callAll("sequencerEffectManagerReady");
  assert.deepEqual(E.syncLoops(), { start: [], end: [] }, "it still has it: no second one");
});
const region = (id, rec) => ({ id, flags: { "malus-narrator": { area: JSON.stringify(rec) } } });
test("syncLoops: each window starts a ring's loop once for its own user, moves it with the ring, and ends it with the ring or a switch", () => {
  const regions = [region("r1", ringRec())], w = table({ regions });
  let r = E.syncLoops();
  assert.equal(r.start.length, 1);
  assert.deepEqual(told(Seq.all.at(-1).sections[0], "forUsers"), [[["gm"]]]);
  assert.equal(w.sent.length, 0, "nothing goes to the others: each keeps its own");
  w.running.push(...r.start);
  assert.deepEqual(E.syncLoops(), { start: [], end: [] }, "once");
  const first = r.start[0];
  regions[0] = region("r1", ringRec({ shape: G.circle({ x: 1300, y: 500 }, 5) }));
  r = E.syncLoops();
  assert.deepEqual([r.start.length, r.end], [1, [first]]);
  assert.deepEqual(w.ended.at(-1), [first, false], "ended here alone");
  w.running.push(...r.start);
  w.settings.effectsMine = false;
  assert.equal(E.syncLoops().end.length, 1, "this screen's own switch");
  w.settings.effectsMine = true;
  w.scene.id = "s3";
  assert.equal(E.syncLoops().start.length, 1);
  regions.length = 0;
  assert.equal(E.syncLoops().end.length, 1, "the ring is gone");
});
test("every blow the fight's own code sends (fight-area.js areaBlow, #178 Build 2) has a picture", () => {
  // as it sends them: a Breath's type in its own words, a Howl and a Spread with no point, the blood's yards from its skin
  const hit = [who("A", 900, 500), who("B", 1000, 600)];
  for (const o of [{ type: "fire" }, { type: "cold" }, { type: "corrosion" }, { type: "electricity" }, { type: "poison" }, { type: "smoke" }, { type: null }, { kind: "vomit", type: null }, { kind: "howl", to: undefined, r: 40, type: null },
    { kind: "spread", r: undefined, type: null }, { kind: "whirlwind", to: undefined, r: undefined, type: null }, { kind: "blood", to: undefined, type: null }]) assert.ok(blow({ targets: hit, ...o }).length > 0, JSON.stringify(o));
});
