// Tests for the party's own map (bad maps #188), malus-narrator/party-map-engine.js.
// Brief: project-files/briefs/bad-maps.md, "How to check it worked", in the cloud: what may be wrong and what never,
// the same mistakes twice, a visit that puts one right, a drop on a place that is not there.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/party-map-engine.js")).href);
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, "dm-kit/foundry/party-map.json"), "utf8"));

// a made-up land: 400 villages on a grid, two cities, a river and a wood's name
const NAMES = [];
for (let i = 0; i < 400; i++) NAMES.push({ name: `Dorf ${i}`, w: [1000 + (i % 20) * 100, 1000 + Math.floor(i / 20) * 100] });
NAMES.push({ name: "Grosstadt", w: [500, 500] }, { name: "Hafenburg", w: [3500, 500] }, { name: "River Lang", w: [2000, 2000] }, { name: "The Dunkelwald", w: [1500, 1500] });
const BIG = new Set(["grosstadt", "hafenburg"]);
const NEVER = DATA.never;
const MPP = 0.1;
const small = (known = []) => E.smallPlaces(NAMES, { big: BIG, never: NEVER, known: new Set(known.map(E.fold)) });
const at = (g, opts = {}) => E.mistakes(opts.places ?? small(opts.known), { seed: opts.seed ?? "s1", grade: () => g, mpp: MPP, all: NAMES, ...opts });

test("only small places can be wrong: never a city, a river, a wood, or a place the party knows", () => {
  const s = small(["Dorf 7", "dorf 8"]);
  const keys = new Set(s.map((p) => p.key));
  for (const k of ["grosstadt", "hafenburg", "river lang", "dunkelwald", "dorf 7", "dorf 8"]) assert.ok(!keys.has(k), k);
  assert.equal(s.length, 398);
  const r = at("none", { known: ["Dorf 7"] });
  assert.equal(r.wrong.length, 399);            // with no map every small place is off it
  assert.ok(!r.wrong.some((m) => m.key === "dorf 7" || BIG.has(m.key)));
});

test("the names no settlement bears: the data's patterns", () => {
  const rx = NEVER.map((s) => new RegExp(s, "i"));
  const hit = (n) => rx.some((r) => r.test(n));
  for (const n of ["River Reik", "The Reikwald", "Grey Mountains", "Reikwald Forest", "The Old Forest Road", "Hägercryb Hills", "Barony of Böhrn", "The Wasteland"]) assert.ok(hit(n), n);
  for (const n of ["Weissbruck", "Kalegen", "Castle Jettenberg", "Hetzford", "Bruckthin", "Waldenhof"]) assert.ok(!hit(n), n);
});

test("the price sets how many: about 1 in 3, 1 in 8, 1 in 20, none", () => {
  const n = small().length;
  const share = (g) => at(g).wrong.length / n;
  assert.ok(Math.abs(share("scratch") - 1 / 3) < 0.07, String(share("scratch")));
  assert.ok(Math.abs(share("common") - 1 / 8) < 0.05, String(share("common")));
  assert.ok(Math.abs(share("good") - 1 / 20) < 0.035, String(share("good")));
  assert.equal(at("fine").wrong.length, 0);
  assert.equal(at("fine").roads.length, 0);
});

test("the dice are kept with the map: the same mistakes twice, other dice other mistakes", () => {
  assert.deepEqual(at("common"), at("common"));
  const a = at("common").wrong.map((m) => m.key), b = at("common", { seed: "s2" }).wrong.map((m) => m.key);
  assert.notDeepEqual(a, b);
});

test("a better map is wrong in fewer of the same places, never in new ones", () => {
  const order = ["none", "scratch", "common", "good", "fine"].map((g) => new Set(at(g).wrong.map((m) => m.key)));
  for (let i = 1; i < order.length; i++) for (const k of order[i]) assert.ok(order[i - 1].has(k), `${k} wrong on a better map only`);
});

test("a wrong place is missing or drawn some miles off; a moved one lands where the map allows", () => {
  const r = at("scratch");
  const moved = r.wrong.filter((m) => m.kind === "moved");
  assert.ok(moved.length > 10 && moved.length < r.wrong.length * 0.5, String(moved.length));
  for (const m of moved) {
    const miles = Math.hypot(m.to[0] - m.w[0], m.to[1] - m.w[1]) * MPP;
    assert.ok(miles >= 3.9 && miles <= 10.1, String(miles));
  }
  // nowhere allowed: every wrong place is just missing
  assert.ok(at("scratch", { ok: () => false }).wrong.every((m) => m.kind === "missing"));
  // a picture that prints no names cannot show a moved name
  assert.ok(at("scratch", { labels: false }).wrong.every((m) => m.kind === "missing"));
  // no map: nothing is drawn, so nothing is moved and no road is added
  const none = at("none");
  assert.ok(none.wrong.every((m) => m.kind === "missing") && none.roads.length === 0);
});

test("false roads join two printed places a fair walk apart", () => {
  const r = at("scratch");
  assert.ok(r.roads.length > 5, String(r.roads.length));
  for (const road of r.roads) {
    assert.notEqual(E.fold(road.from), E.fold(road.to));
    const far = NAMES.find((n) => n.name === road.to);
    const from = r.wrong.find((m) => m.key === road.key);
    const miles = Math.hypot(far.w[0] - from.w[0], far.w[1] - from.w[1]) * MPP;
    assert.ok(miles >= 3 && miles <= 25, String(miles));
  }
  const line = E.roadLine([0, 0], [100, 0], 0.3);
  assert.deepEqual(line[0], [0, 0]); assert.deepEqual(line.at(-1), [100, 0]);
  assert.ok(line.some(([, y]) => Math.abs(y) > 2));
});

test("a visit puts a place right; so does the DM's word", () => {
  const r = at("scratch");
  const miss = r.wrong.find((m) => m.kind === "missing"), moved = r.wrong.find((m) => m.kind === "moved");
  assert.deepEqual(E.seenAt(r.wrong, [miss.w], 20), [miss.key]);
  assert.ok(E.seenAt(r.wrong, [moved.to], 20).includes(moved.key));        // standing where the map shows it: it is not there
  assert.deepEqual(E.seenAt(r.wrong, [[0, 0]], 20), []);
  const after = at("scratch", { known: [miss.name] });
  assert.ok(!after.wrong.some((m) => m.key === miss.key));
  assert.equal(after.wrong.length, r.wrong.length - 1);                   // nothing else changed
});

test("a drop on a place that is only on the party's map", () => {
  const r = at("scratch");
  const moved = r.wrong.find((m) => m.kind === "moved");
  assert.equal(E.falseAt(r.wrong, [moved.to[0] + 5, moved.to[1] - 5], 20)?.name, moved.name);
  assert.equal(E.falseAt(r.wrong, [0, 0], 20), null);
});

test("grades: the best map that shows a spot counts; a better map stays unless replaced", () => {
  const pm = E.clean(null, { seed: "x" });
  assert.equal(pm.base, "common");
  const holds = (id, w) => id === "west" && w[0] < 2000;
  assert.equal(E.gradeAt(pm, [100, 100], holds), "common");
  assert.equal(E.setGrade(pm, { region: "west", grade: "scratch" }).grade, "scratch");
  assert.equal(E.gradeAt(pm, [100, 100], holds), "common");      // a worse map of one region does not spoil the map of everywhere
  E.setGrade(pm, { region: "west", grade: "good" });
  assert.equal(E.gradeAt(pm, [100, 100], holds), "good");
  assert.equal(E.gradeAt(pm, [3000, 100], holds), "common");
  E.setGrade(pm, { region: "west", grade: "scratch", replace: true });
  const up = E.setGrade(pm, { region: "west", grade: "good" });
  assert.equal(up.grade, "good");
  const down = E.setGrade(pm, { region: "west", grade: "scratch" });
  assert.equal(down.grade, "good"); assert.equal(down.kept, true);
  assert.equal(E.setGrade(pm, { region: "west", grade: "none", replace: true }).grade, "none");
  assert.equal(E.setGrade(pm, { grade: "fine" }).grade, "fine");
  assert.ok(E.setGrade(pm, { grade: "shiny" }).error);
  assert.equal(E.gradeOf("Cheap"), "scratch");
  assert.ok(E.proper("good") && E.proper("fine") && !E.proper("common"));
});

test("the DM's words name what is wrong", () => {
  const r = at("common");
  const s = E.sayWrong(r, { dir: () => "north" });
  assert.match(s, /not as drawn: /);
  assert.match(s, /and \d+ more/);
  assert.equal(E.sayWrong({ wrong: [], roads: [] }), "");
  assert.match(E.sayWrong(at("none")), /(399|400) small places not on any map/);
});

test("the data file: cities are named, looks are numbers", () => {
  assert.ok(DATA.big.includes("Altdorf") && DATA.big.includes("Nuln"));
  const L = DATA.look.default;
  for (const k of ["w", "h", "dx", "dy"]) assert.equal(typeof L[k], "number", k);
  assert.ok(Array.isArray(L.layers) && L.layers.every((x) => x.length === 2));
});

test("a moved place stands clear of the true one on a big map (minMiles)", () => {
  const r = E.mistakes(small(), { seed: "s1", grade: () => "scratch", mpp: MPP, all: NAMES, minMiles: 40 });
  const moved = r.wrong.filter((m) => m.kind === "moved");
  assert.ok(moved.length > 0);
  for (const m of moved) assert.ok(Math.hypot(m.to[0] - m.w[0], m.to[1] - m.w[1]) * MPP >= 39.5, `${m.name} is ${m.miles} miles off`);
});

test("the paper over a place: on its point, or on the banner and emblem read off the picture", () => {
  const look = { w: 2.4, h: 1, dx: 0, dy: 0.5, over: 1.2, emblem: 1.1, mottle: 0.45, aspect: 1.5, layers: [[1.4, 0.3], [1, 0.8]] };
  const plain = E.patches({ grade: "scratch" }, [40, 60], look);
  assert.equal(plain.length, 2 + 4);                         // two layers and four small stains
  assert.deepEqual(plain[1].c, [40, 60.75]);                 // dy is in per cent of the width: more of the height
  const read = E.patches({ grade: "scratch", box: { e: [40, 60], b: [41, 61.2, 5] } }, [40, 60], look);
  const banner = read.find((t) => t.id === "b1"), emblem = read.find((t) => t.id === "e1");
  assert.deepEqual(banner.c, [41, 61.2]); assert.equal(banner.w, 6);        // wider than the banner
  assert.deepEqual(emblem.c, [40, 60]);
  assert.ok(read.filter((t) => /m\d$/.test(t.id)).every((t) => Math.abs(t.from[0] - 41) > 3));   // side colours from outside the banner
  const none = E.patches({ grade: "none", box: { e: [40, 60], b: [41, 61.2, 5] } }, [40, 60], look);
  assert.equal(none.length, 2);                              // with no map: one plain patch each, nothing soft
  assert.equal(new Set(read.map((t) => t.id)).size, read.length);
});
