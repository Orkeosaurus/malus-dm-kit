// Tests for the travel maps' engine, malus-narrator/travel-geo.js (thread "Build region-map travel", 2026-11-20).
// Brief: project-files/briefs/region-travel.md, "How to check it worked", in the cloud. Three made-up maps: a world
// sheet, a province tied to it by five towns, a town at one point (plus a second province and a cut of the sheet).
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const G = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/travel-geo.js")).href);

// the truth the ties were "read" from: a province 6000 x 4500 world px, a little turned, as hand-drawn maps are
const TRUE = [60, -5, 8000, 4, 45, 5000];
const wiggle = [[12, -18], [-20, 9], [15, 14], [-8, -16], [19, 3], [-14, 20]];
const TOWNS = [["Aldorf", [20, 30]], ["Bergen", [80, 25]], ["Corvin", [50, 55]], ["Dunholm", [15, 85]], ["Eckwald", [85, 80]], ["Feldmark", [60, 10]]];
const ties = TOWNS.slice(0, 5).map(([name, here], i) => {
  const w = G.toWorld(TRUE, here);
  return { name, here, world: [w[0] + wiggle[i][0], w[1] + wiggle[i][1]] };
});
const SHEETS = {
  sheet: { width: 20000, height: 15000, miles_per_px: 0.05 },
  overview: { id: "old-world", title: "The Old World" },
  cuts: [{ id: "south", title: "The South", rect: [0, 6000, 20000, 9000] }],
};
const province2Ties = [["Gant", [10, 10]], ["Holt", [90, 15]], ["Ister", [50, 50]], ["Jarl", [15, 90]], ["Kemp", [85, 85]]]
  .map(([name, here]) => ({ name, here, world: G.toWorld([30, 0, 1000, 0, 30, 1000], here) }));
const CAT = [
  { id: "province", title: "The Province", kind: "region", fit: { ties } },
  { id: "north", title: "The North March", kind: "region", fit: { ties: province2Ties } },
  { id: "aldorf", title: "Aldorf", kind: "town", fit: { at: G.toWorld(TRUE, [20, 30]), reach_miles: 3 } },
  { id: "loose", title: "A Barony", kind: "region" },
];
const { maps, mpp, errors } = G.chain(CAT, SHEETS);
const byId = (id) => maps.find((m) => m.id === id);
const widthPx = 6000;

test("five ties fit: each tie town within 1%, a sixth town within 3%", () => {
  const r = G.fitAffine(ties);
  assert.ok(!r.error, r.error);
  for (const x of r.misses) assert.ok(x.pct <= 1, `${x.name} misses by ${x.pct}%`);
  const [name, here] = TOWNS[5];
  const got = G.toWorld(r.m, here), want = G.toWorld(TRUE, here);
  assert.ok(G.dist(got, want) / widthPx * 100 <= 3, `${name} lands ${G.dist(got, want)} px off`);
});

test("four ties in a line are refused with a plain reason; three are too few", () => {
  const line = [0, 1, 2, 3].map((i) => ({ name: `T${i}`, here: [10 + 20 * i, 20 + 10 * i], world: [100 * i, 50 * i] }));
  assert.match(G.fitAffine(line).error, /in a line/);
  assert.match(G.fitAffine(ties.slice(0, 3)).error, /at least 4/);
});

test("world to map and back is the same point; a cut's fit is exact", () => {
  const m = byId("province").m;
  for (const p of [[0, 0], [37.5, 62.25], [100, 100]]) {
    const back = G.toMap(m, G.toWorld(m, p));
    assert.ok(Math.abs(back[0] - p[0]) < 1e-9 && Math.abs(back[1] - p[1]) < 1e-9);
  }
  const cut = byId("south");
  assert.deepEqual(G.toWorld(cut.m, [0, 0]), [0, 6000]);
  assert.deepEqual(G.toWorld(cut.m, [50, 100]), [10000, 15000]);
  assert.deepEqual(errors, []);
  assert.ok(!byId("loose"), "a map with no fit stays off the chain");
});

test("the resting map: town, province, then the sheet", () => {
  const town = byId("aldorf").at;
  const inTown = [town, [town[0] + 20, town[1] - 15], [town[0] - 25, town[1] + 10]];
  assert.equal(G.restingMap(maps, inTown).id, "aldorf");
  const outside = [...inTown.slice(0, 2), G.toWorld(TRUE, [60, 60])];
  assert.equal(G.restingMap(maps, outside).id, "province");
  const offProvince = [...inTown.slice(0, 2), [3000, 12000]];
  assert.equal(G.restingMap(maps, offProvince).id, "south");
  const farNorth = [...inTown.slice(0, 2), [19000, 500]];
  assert.equal(G.restingMap(maps, farNorth).id, "old-world");
});

test("the leg map: two provinces give the wider map, one province gives that province", () => {
  const a = G.toWorld(TRUE, [30, 40]), b = G.toWorld(TRUE, [70, 70]);
  assert.equal(G.legMap(maps, a, b).id, "province");
  const c = G.toWorld(byId("north").m, [50, 50]);
  assert.equal(G.legMap(maps, a, c).id, "old-world");
});

test("an official map beats a cut of a similar span, not a much wider one", () => {
  const cutWide = { id: "cut", title: "Cut", kind: "cut", official: false, m: G.rectTransform([0, 0, 10000, 8000]), span: 500 };
  const official = { id: "off", title: "Official", kind: "region", official: true, m: G.rectTransform([0, 0, 12000, 9000]), span: 600 };
  assert.equal(G.restingMap([cutWide, official], [[5000, 4000]]).id, "off");
  const huge = { ...official, id: "huge", span: 2000 };
  assert.equal(G.restingMap([cutWide, huge], [[5000, 4000]]).id, "cut");
});

test("a drop 21 miles south-west of a town words as that, pinned name first, printed marked not pinned", () => {
  const altdorf = [10000, 5000];
  const p = [altdorf[0] - 21 / mpp / Math.SQRT2, altdorf[1] + 21 / mpp / Math.SQRT2];
  const names = [{ name: "Altdorf", w: altdorf, known: true }, { name: "Kleindorf", w: [p[0] + 30, p[1] - 30], known: false },
    { name: "Altdorf", w: [altdorf[0] + 5, altdorf[1]], known: false }];
  const r = G.placeWords(p, names, { mpp, reach: 50 });
  assert.equal(r.at?.name, "Kleindorf");
  assert.equal(r.at.known, false);
  assert.match(r.words, /^at Kleindorf \(printed on the map, not pinned\)$/);
  const far = G.placeWords(p, names.filter((x) => x.name !== "Kleindorf"), { mpp, reach: 20 });
  assert.equal(far.words, "about 21 miles south-west of Altdorf");
  const both = G.placeWords(p, [names[0], { name: "Moor Hill", w: [p[0] + 60, p[1]], known: false }], { mpp, reach: 20 });
  assert.match(both.words, /^about 21 miles south-west of Altdorf \(nearest printed name: Moor Hill \(not pinned\), about 3 miles east\)$/);
  assert.equal(G.compass(altdorf, p), "south-west");
  assert.equal(G.sayMiles(G.dist(altdorf, p) * mpp), "about 21 miles");
});

test("a drop far from the others is flagged; one beside them is not", () => {
  const others = [[5000, 5000], [5030, 4990]];
  const gap = 5 / mpp;          // five miles
  assert.equal(G.apart([5010, 5040], others, gap), false);
  assert.equal(G.apart([9000, 5000], others, gap), true);
  assert.equal(G.apart([9000, 5000], [], gap), false, "nobody else on the map: nothing to be apart from");
  assert.deepEqual(G.groups([[0, 0], [9000, 0], [10, 10]], gap).map((g) => g.length), [2, 1]);
});

test("halt at 0.4 lands on the leg; past the end is refused; miles count from the start", () => {
  const leg = { from: [1000, 1000], to: [3000, 1000] };
  const h = G.haltPoint(leg, { part: 0.4 });
  assert.deepEqual(h.w, [1800, 1000]);
  assert.ok(G.project(h.w, leg.from, leg.to).off < 1e-9);
  assert.match(G.haltPoint(leg, { part: 1.3 }).error, /past the leg's end/);
  assert.deepEqual(G.haltPoint(leg, { miles: 50, mpp }).w, [2000, 1000]);
  assert.match(G.haltPoint(leg, { miles: 150, mpp }).error, /past the leg's end/);
});

test("a new place two token widths from a visited pin adds no pin; thirty away does", () => {
  const token = 60, gap = 3 * token;
  const pins = [{ name: "Inn", w: [5000, 5000], visited: true }, { name: "Rumour", w: [9000, 9000], visited: false }];
  assert.equal(G.pinNeeded(pins, [5000 + 2 * token, 5000], gap), false);
  assert.equal(G.pinNeeded(pins, [5000 + 30 * token, 5000], gap), true);
  assert.equal(G.pinNeeded(pins, [9000 + 10, 9000], gap), true, "a heard-of pin does not stop a visited one");
});

test("/map, /map out, /map in, /map reik, /map back and an unknown name", () => {
  const extra = [...maps, { id: "reikland", title: "The Reikland", kind: "region", official: true, m: G.rectTransform([7000, 4000, 8000, 6000]), span: 400 }];
  const pts = [G.toWorld(TRUE, [30, 40]), G.toWorld(TRUE, [32, 41])];
  const go = (t, current) => G.chooseMap(G.parseMapCommand(t), { maps: extra, pts, current });
  assert.equal(go("/map").id, "province");
  assert.equal(go("/map out", "province").id, "reikland");
  assert.equal(go("/map out", "reikland").id, "south");
  assert.equal(go("/map out", "south").id, "old-world");
  assert.match(go("/map out", "old-world").error, /widest/);
  assert.equal(go("/map in", "old-world").id, "south");
  assert.match(go("/map in", "province").error, /closest/);
  assert.equal(go("/map out").id, "reikland", "out from no travel map starts at the resting map");
  assert.equal(go("/map reik").id, "reikland");
  assert.equal(go("/map Old World").id, "old-world");
  assert.equal(go("/MAP back").back, true);
  assert.match(go("/map Lustria").error, /no map called "Lustria"/);
  assert.ok(go("/map the").choices?.length > 1 || go("/map the").error);
  assert.equal(G.isMapCommand("/map"), true);
  assert.equal(G.isMapCommand("/mapping"), false);
  assert.match(G.chooseMap({ op: "rest" }, { maps: extra, pts: [] }).error, /isn't set yet/);
});

test("clip and park keep legs and tokens on a map", () => {
  assert.deepEqual(G.clip([-50, 50], [150, 50], [0, 0, 100, 100]), [[0, 50], [100, 50]]);
  assert.equal(G.clip([-50, -50], [-10, -10], [0, 0, 100, 100]), null);
  assert.deepEqual(G.park([150, -20], [0, 0, 100, 100]), [100, 0]);
  const f = G.fan(3, 60);
  assert.equal(f.length, 3);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(G.dist(f[i], f[j]) >= 60, "fanned tokens do not overlap");
});

// ---------- the warp: hand-drawn maps bend ----------
// a map whose drawing bends: the affine TRUE plus a smooth wave of up to 300 world px (5% of its width)
const bent = ([u, v]) => { const w = G.toWorld(TRUE, [u, v]); return [w[0] + 300 * Math.sin(u / 100 * Math.PI) * Math.cos(v / 120 * Math.PI), w[1] + 220 * Math.sin(v / 100 * Math.PI)]; };
const GRID = [];
for (const u of [8, 30, 52, 74, 94]) for (const v of [10, 35, 62, 90]) GRID.push([u + (v % 7), v + (u % 5)]);
const bentTies = GRID.map((here, i) => ({ name: `B${i}`, here, world: bent(here) }));

test("a bent map: the warp puts every tie town on its town, and the towns between the ties land closer", () => {
  const r = G.fitTies(bentTies);
  assert.ok(!r.error, r.error);
  assert.ok(r.warp, "a warp was made");
  for (const x of r.misses) assert.ok(x.pct <= 0.5, `${x.name} misses by ${x.pct}% through the warp`);
  assert.ok(r.affine.worstPct > 1.5, `the affine fit alone misses by ${r.affine.worstPct}%`);
  assert.ok(r.loo.rmsPct < r.looPlainPct, `left one out: warp ${r.loo.rmsPct}% against ${r.looPlainPct}% for the affine fit alone`);
  let warped = 0, plain = 0;
  for (const p of [[20, 20], [45, 50], [65, 75], [85, 40], [35, 80]]) {
    warped += G.dist(G.toWorld(r, p), bent(p));
    plain += G.dist(G.toWorld(r.m, p), bent(p));
  }
  assert.ok(warped < plain * 0.6, `between the ties: ${Math.round(warped)} px off through the warp, ${Math.round(plain)} without`);
});

test("through the warp, world to map and back is the same point, and a map holds what it shows", () => {
  const r = G.fitTies(bentTies);
  for (const p of [[0, 0], [12.5, 87.5], [50, 50], [100, 100], [-3, 104]]) {
    const back = G.toMap(r, G.toWorld(r, p));
    assert.ok(Math.hypot(back[0] - p[0], back[1] - p[1]) < 1e-4, `${p} came back as ${back}`);
  }
  const map = { id: "bent", kind: "region", m: r.m, warp: r.warp, span: 300, official: true };
  assert.ok(G.holds(map, bent([97, 97])), "a point the bent map shows near its corner");
  assert.ok(!G.holds(map, G.toWorld(TRUE, [140, 50])), "a point well off the map");
  assert.ok(G.toMap(map, [0, 0]), "a far point still answers");
});

test("ties that contradict each other never fold the map; fewer than five ties stay affine", () => {
  // two towns drawn side by side whose world points are swapped: an exact warp would turn the map inside out there
  const bad = [...bentTies.slice(0, 10), { name: "X", here: [40, 40], world: bent([46, 40]) }, { name: "Y", here: [46, 40], world: bent([40, 40]) }];
  const r = G.fitTies(bad);
  assert.ok(!r.error, r.error);
  for (let u = 0; u <= 100; u += 2) for (let v = 0; v <= 100; v += 2) {
    const a = G.toWorld(r, [u, v]), b = G.toWorld(r, [u + 0.5, v]), c = G.toWorld(r, [u, v + 0.5]);
    const det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    assert.ok(det > 0, `the map folds at ${u}%, ${v}%`);
  }
  const four = G.fitTies(bentTies.slice(0, 4));
  assert.equal(four.warp, null);
  assert.deepEqual(four.m, G.fitAffine(bentTies.slice(0, 4)).m);
  assert.equal(G.fitTies(bentTies, { warp: false }).warp, null);
});

test("the chain carries each tied map's warp, and toWorld takes a map, its m, or a scene's travel flag", () => {
  const { maps: ms } = G.chain([{ id: "bent", title: "Bent", kind: "region", fit: { ties: bentTies } }], SHEETS);
  const b = ms.find((m) => m.id === "bent");
  assert.ok(b.warp?.n?.length === bentTies.length);
  const flag = { map: "bent", m: b.m, warp: b.warp, mpp: 0.05 };
  assert.deepEqual(G.toWorld(flag, [33, 44]), G.toWorld(b, [33, 44]));
  assert.notDeepEqual(G.toWorld(b.m, [33, 44]), G.toWorld(b, [33, 44]));
  const { maps: plainMaps } = G.chain([{ id: "bent", title: "Bent", kind: "region", fit: { ties: bentTies, warp: false } }], SHEETS);
  assert.equal(plainMaps.find((m) => m.id === "bent").warp, null);
});

test("a map tied through another map lands where that map puts its towns; an anchored map keeps its own scale, north up", () => {
  const inner = [[10, 10], [90, 12], [50, 50], [12, 88], [88, 90], [30, 70]].map((here, i) => ({ name: `V${i}`, here, there: [20 + here[0] * 0.4, 30 + here[1] * 0.3] }));
  const cat = [
    { id: "child", title: "Child", kind: "region", fit: { via: "bent", ties: inner } },   // listed before the map it is tied through
    { id: "bent", title: "Bent", kind: "region", fit: { ties: bentTies } },
    { id: "anch", title: "Anchored", kind: "region", fit: { anchor: { name: "Aldorf", here: [40, 60], world: [9000, 6000], size: [2000, 1000] }, miles_across: 100 } },
    { id: "orphan", title: "Orphan", kind: "region", fit: { via: "nowhere", ties: inner } },
  ];
  const { maps: ms, errors: errs } = G.chain(cat, SHEETS);
  const bentMap = ms.find((m) => m.id === "bent"), child = ms.find((m) => m.id === "child");
  assert.ok(child, "the child map is in the chain");
  for (const t of inner) assert.ok(G.dist(G.toWorld(child, t.here), G.toWorld(bentMap, t.there)) < 20, `${t.name} lands where the bent map puts it`);
  const a = ms.find((m) => m.id === "anch");
  assert.deepEqual(G.toWorld(a, [40, 60]).map(Math.round), [9000, 6000]);
  assert.equal(Math.round(G.worldSize(a)[0] * SHEETS.sheet.miles_per_px), 100);
  assert.equal(Math.round(G.worldSize(a)[1] * SHEETS.sheet.miles_per_px), 50);
  assert.ok(errs.some((e) => /^orphan: .*"nowhere"/.test(e)), errs.join("; "));
  assert.ok(!ms.some((m) => m.id === "orphan"));
});

test("a point just past a map's edge is not on it, so the resting map is a wider one", () => {
  const prov = byId("province");
  const justOff = G.toWorld(prov, [-1, 50]), justIn = G.toWorld(prov, [1, 50]);
  assert.ok(!G.holds(prov, justOff), "1% past the west edge");
  assert.ok(G.holds(prov, justIn), "1% inside it");
  const rest = G.restingMap(maps.filter((m) => m.kind !== "town"), [justIn, justOff]);
  assert.ok(rest && rest.id !== "province", `rests on ${rest?.id}`);
});

// ---------- Build 2 (2026-11-20): routes, the trail's dots, miles by a map's own scale, words by a given measure ----------
test("a routed leg: its path runs through the towns passed, halts and projections follow the path", () => {
  const leg = { from: [0, 0], to: [200, 0], via: [[100, 100]] };
  assert.deepEqual(G.pathOf(leg), [[0, 0], [100, 100], [200, 0]]);
  assert.deepEqual(G.pathOf({ from: [0, 0], to: [5, 5] }), [[0, 0], [5, 5]]);
  const L = G.pathLength(G.pathOf(leg));
  assert.ok(Math.abs(L - 2 * Math.hypot(100, 100)) < 1e-9);
  const mid = G.alongPath(G.pathOf(leg), 0.5);
  assert.deepEqual(mid.w.map((v) => Math.round(v)), [100, 100]);
  const q = G.alongPath(G.pathOf(leg), 0.75);
  assert.equal(q.i, 1);
  assert.deepEqual(q.w.map((v) => Math.round(v)), [150, 50]);
  // halt by miles along the path, by a given miles measure (here 1 mile = 10 px)
  const mi = (a, b) => G.dist(a, b) / 10;
  const h = G.haltPoint(leg, { miles: 21.2132, milesFn: mi });
  assert.equal(h.i, 1);
  assert.ok(G.dist(h.w, [150, 50]) < 0.01, JSON.stringify(h));
  assert.match(G.haltPoint(leg, { miles: 40, milesFn: mi }).error, /past the leg's end \(the leg is about 28 miles\)/);
  // the leg cut at a halt keeps the via points it passed
  assert.deepEqual(G.haltedLeg(leg, [150, 50], 1).via, [[100, 100]]);
  assert.deepEqual(G.haltedLeg(leg, [50, 50], 0).via, []);
  // a place on the second stretch projects onto it; one past the end has raw above 1; one off the path is far off
  const pr = G.projectPath([150, 52], G.pathOf(leg));
  assert.equal(pr.i, 1);
  assert.ok(Math.abs(pr.t - 0.75) < 0.01 && pr.off < 2, JSON.stringify(pr));
  assert.ok(G.projectPath([260, -60], G.pathOf(leg)).raw > 1);
  assert.ok(G.projectPath([-30, -30], G.pathOf(leg)).raw < 0);
  assert.ok(G.projectPath([100, -50], G.pathOf(leg)).off > 50);
  // the old straight leg still halts as before
  assert.deepEqual(G.haltPoint({ from: [0, 0], to: [100, 0] }, { part: 0.4 }).w, [40, 0]);
});

test("the trail's dots: evenly along the parts inside the map, at most the cap, nothing for a leg off the map", () => {
  const rect = [0, 0, 1000, 1000];
  const parts = G.clipPath([[-500, 500], [500, 500], [500, 1500]], rect);
  assert.equal(parts.length, 2);
  assert.deepEqual(parts[0].map((p) => p.map(Math.round)), [[0, 500], [500, 500]]);
  assert.deepEqual(parts[1].map((p) => p.map(Math.round)), [[500, 500], [500, 1000]]);
  const d = G.dotsOn(parts, 100, 40);
  assert.equal(d.length, 11);                         // 1000 px of path inside, a dot every 100
  assert.deepEqual(d[0], [0, 500]);
  assert.deepEqual(d[d.length - 1].map(Math.round), [500, 1000]);
  for (let i = 1; i < d.length; i++) assert.ok(Math.abs(G.dist(d[i - 1], d[i]) - 100) < 1e-6);
  assert.equal(G.dotsOn(parts, 1, 40).length, 40);     // capped
  assert.equal(G.dotsOn(G.clipPath([[2000, 2000], [3000, 2500]], rect), 50).length, 0);
  assert.equal(G.dotsOn(parts, 100, 1).length, 1);
});

test("miles by a map's own scale: the closest map with a printed scale that holds both ends wins, else the sheet", () => {
  // the province's picture shows 400 miles across and 250 down by its own bar; the sheet (0.05 a px) makes it 300
  const cat = CAT.map((e) => (e.id === "province" ? { ...e, fit: { ...e.fit, miles_across: 400, size: [8000, 5000] } } : e));
  const ch = G.chain(cat, SHEETS);
  const prov = ch.maps.find((m) => m.id === "province");
  assert.deepEqual(prov.own, { across: 400, down: 250 });
  assert.equal(ch.maps.find((m) => m.id === "north").own, null);
  assert.deepEqual(G.ownOf({ miles_across: 149, anchor: { size: [6840, 3960] } }), { across: 149, down: 149 * 3960 / 6840 });
  assert.deepEqual(G.ownOf({ miles_across: 140.7, miles_down: 217.4 }), { across: 140.7, down: 217.4 });
  assert.equal(G.ownOf({ size: [10, 10] }), null);
  // two towns of the province, a quarter of its width apart (on its own picture): 100 of its own miles
  const a = G.toWorld(prov, [20, 50]), b = G.toWorld(prov, [45, 50]);
  const r = G.milesBetween(ch.maps, ch.mpp, a, b);
  assert.equal(r.by, "province");
  assert.ok(Math.abs(r.miles - 100) < 0.01, r.miles);
  assert.ok(Math.abs(G.mppOver(ch.maps, ch.mpp, a, b) * G.dist(a, b) - 100) < 0.01);
  // a stretch with one end off the province: the sheet's miles
  const far = [19000, 14000];
  const s = G.milesBetween(ch.maps, ch.mpp, a, far);
  assert.equal(s.by, "sheet");
  assert.ok(Math.abs(s.miles - G.dist(a, far) * 0.05) < 1e-9);
  assert.equal(G.mppOver(ch.maps, ch.mpp, a, far), 0.05);
  // words take the measure: placeWords and shortPlace through milesFn
  const mi = G.milesFn(ch.maps, ch.mpp);
  const names = [{ name: "Aldorf", w: a, known: true }];
  assert.match(G.placeWords(b, names, { mpp: ch.mpp, miles: mi }).words, /^about 100 miles east of Aldorf$/);
  assert.equal(G.shortPlace(b, names, { mpp: ch.mpp, miles: mi }), "about 100 miles east of Aldorf");
  // a town map's own words (yards), by say
  const yards = (p, q) => `about ${Math.round(G.dist(p, q) * 2 / 10) * 10} yards`;
  assert.equal(G.placeWords([0, 0], [{ name: "the Market", w: [150, 0], known: false }], { reach: 20, say: yards }).words,
    "about 300 yards west of the Market (printed on the map, not pinned)");
});

test("a town's way in comes from its fit, else the middle of its map", () => {
  const ch = G.chain([...CAT, { id: "bergen", title: "Bergen", kind: "town", fit: { at: [9000, 6000], enter: [10, 90] } }], SHEETS);
  assert.deepEqual(ch.maps.find((m) => m.id === "bergen").enter, [10, 90]);
  assert.deepEqual(ch.maps.find((m) => m.id === "aldorf").enter, [50, 50]);
});

test("a crop of a tied map is exact: its corners and middle land where the bigger map puts them, through its warp", () => {
  const cat = [...CAT, { id: "crop", title: "The Crop", kind: "region", fit: { crop: { of: "province", rect: [20, 30, 60, 70] } } },
    { id: "bad", title: "Bad", kind: "region", fit: { crop: { of: "nowhere", rect: [0, 0, 10, 10] } } }];
  const ch = G.chain(cat, SHEETS), prov = ch.maps.find((m) => m.id === "province"), crop = ch.maps.find((m) => m.id === "crop");
  assert.ok(crop && crop.warp === prov.warp);
  for (const [here, there] of [[[0, 0], [20, 30]], [[100, 100], [60, 70]], [[50, 50], [40, 50]], [[25, 75], [30, 60]]]) {
    const a = G.toWorld(crop, here), b = G.toWorld(prov, there);
    assert.ok(G.dist(a, b) < 1e-6, `${here} -> ${a} vs ${b}`);
    assert.ok(G.dist(G.toMap(crop, a), here) < 1e-3);
  }
  assert.match(ch.errors.join(" "), /bad: .*nowhere/);
});

test("a map drawn as another (the same survey at another scale) goes through that map's fit, and its towns are named", () => {
  const prov = byId("province");
  // a second picture of the province's middle, the same drawing enlarged twice: its towns sit as the province's do
  const A = (u, v) => [20 + u * 0.5, 25 + v * 0.5];
  const on = { id: "survey", title: "The Survey", kind: "region", fit: { on: "province", ties: [["Corvin", [60, 60]], ["P", [10, 15]], ["Q", [90, 20]], ["R", [15, 85]], ["S", [80, 90]]]
    .map(([name, here]) => ({ name, here, there: A(...here) })) } };
  const ch = G.chain([...CAT, on], SHEETS), m = ch.maps.find((x) => x.id === "survey");
  assert.deepEqual(ch.errors, []);
  assert.equal(m.warp, ch.maps.find((x) => x.id === "province").warp);
  for (const here of [[0, 0], [50, 50], [100, 100], [33, 71]]) assert.ok(G.dist(G.toWorld(m, here), G.toWorld(prov, A(...here))) < 1e-6);
  const t = G.tiesOf(on, ch.maps);
  assert.equal(t.ties.length, 5);
  assert.ok(G.dist(t.ties[0].world, G.toWorld(prov, A(60, 60))) < 1e-6);
  assert.match(G.onFit({ on: "nowhere", ties: [] }, ch.maps).error, /nowhere/);
});

test("a map's hole (an inset at another scale) holds no point, and the map beside it does", () => {
  const cat = CAT.map((e) => (e.id === "province" ? { ...e, fit: { ...e.fit, holes: [[0, 0, 40, 30], ["bad"]] } } : e));
  const ch = G.chain(cat, SHEETS);
  const prov = ch.maps.find((m) => m.id === "province");
  assert.deepEqual(prov.holes, [[0, 0, 40, 30]]);                       // a malformed box is dropped
  const inHole = G.toWorld(prov, [20, 15]), beside = G.toWorld(prov, [60, 60]);
  assert.equal(G.inHole(prov, [20, 15]), true);
  assert.equal(G.inHole(prov, [60, 60]), false);
  assert.equal(G.holds(prov, inHole), false);
  assert.equal(G.holds(prov, beside), true);
  assert.notEqual(G.restingMap(ch.maps, [inHole])?.id, "province");      // a wider map shows it
  assert.equal(G.restingMap(ch.maps, [beside])?.id, "province");
  assert.equal(ch.maps.find((m) => m.id === "north").holes, undefined);
});

test("the real catalogue's holes are boxes on their picture, and no tie town, anchor or crop sits in one", async () => {
  const fs = await import("node:fs");
  const maps = JSON.parse(fs.readFileSync(path.join(ROOT, "dm-kit/foundry/map-catalogue.json"), "utf8")).maps;
  const byId = new Map(maps.map((e) => [e.id, e]));
  let n = 0;
  for (const e of maps.filter((x) => x.fit?.holes)) {
    for (const h of e.fit.holes) {
      n++;
      assert.ok(h.length === 4 && h.every((x) => typeof x === "number" && x >= 0 && x <= 100) && h[0] < h[2] && h[1] < h[3], `${e.id}: hole ${JSON.stringify(h)}`);
    }
    const map = { holes: e.fit.holes };
    for (const t of e.fit.ties ?? []) assert.equal(G.inHole(map, t.here), false, `${e.id}: the tie ${t.name} sits in a hole`);
    if (e.fit.anchor) assert.equal(G.inHole(map, e.fit.anchor.here), false, `${e.id}: its anchor sits in a hole`);
  }
  assert.ok(n > 0);
  // a crop shows that part of its map's picture enlarged, holes and all: none may take in one
  for (const e of maps.filter((x) => x.fit?.crop)) {
    const [l, t, r, b] = e.fit.crop.rect;
    for (const h of byId.get(e.fit.crop.of)?.fit?.holes ?? []) assert.ok(h[2] <= l || h[0] >= r || h[3] <= t || h[1] >= b, `${e.id}: its crop takes in ${e.fit.crop.of}'s hole ${JSON.stringify(h)}`);
  }
});
