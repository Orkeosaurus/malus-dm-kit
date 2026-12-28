// The ships' decks (brief project-files/briefs/sailing.md, "A deck for every ship", 2026-12-28): tools/marks/ship_decks.py makes a ready map
// of a drawing by what tools/marks/ship-decks.json says of it. The catalogue holds what it writes, no mark is wrong, and every ship the
// module draws has a deck of hers or one of the four free ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { entryFor, layout, lintMarks, pictureScene } from "../marks/try-marks.mjs";

const P = createRequire(import.meta.url)("../../dm-kit/foundry/placement.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const CAT = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/map-catalogue.json"), "utf8")).maps, SPEC = JSON.parse(readFileSync(path.join(ROOT, "tools/marks/ship-decks.json"), "utf8"));
const E = await import(path.join(MOD, "sail-engine.js")), Ship = await import(path.join(MOD, "ship-token.js"));
const decks = CAT.filter((m) => m.id.startsWith("deck-"));

test("the catalogue has every deck as the tool writes it from ship-decks.json", () => {
  const r = spawnSync("python3", ["-c", "import json,sys; sys.path.insert(0,'tools/marks'); import ship_decks as D; print(json.dumps([D.entry(k,s) for k,s in D.read().items() if s.get('cut')], ensure_ascii=False))"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(decks, JSON.parse(r.stdout), "run: python3 tools/marks/ship_decks.py write");
  assert.deepEqual(decks.map((d) => d.id), Object.keys(SPEC).map((k) => `deck-${k}`), "each was drawn");
});

test("no mark of a deck is wrong, and she can be boarded over either side and entered below", () => {
  for (const d of decks) {
    const e = entryFor(d.id);
    assert.deepEqual(lintMarks(pictureScene(e), e).problems, [], d.id);
    assert.ok(["over the port side", "over the starboard side"].every((n) => e.ways_in.some((w) => w.name === n)), d.id);
    const own = SPEC[d.id.slice(5)];
    if ((own.of ? SPEC[own.of] : own).low) assert.ok(e.ways_in.some((w) => w.name === "down below"), d.id);
  }
});

test("three can come aboard at every way in, the marker has room at the tiller, and each deck is walked from there to all her rooms", () => {
  const bad = [];
  for (const { id } of decks) {
    const e = entryFor(id), sc = pictureScene(e), { map, X, Y, size: S } = layout(sc, e), on = P.prepare({ ...map, grid: { square: true, x: 0, y: 0 } });
    const at = ([x, y]) => ({ x: x + X, y: y + Y }), sq = ([x, y]) => at([(Math.floor(x / S) + 0.5) * S, (Math.floor(y / S) + 0.5) * S]), free = [];
    for (let y = S / 2; y < sc.height; y += S) for (let x = S / 2; x < sc.width; x += S) if (!on.free(at([x, y]), 1).length) free.push([x, y]);
    const near = (p) => free.reduce((a, b) => (Math.hypot(a[0] - p[0], a[1] - p[1]) <= Math.hypot(b[0] - p[0], b[1] - p[1]) ? a : b));
    const way = Object.fromEntries(e.ways_in.map((w) => [w.name, near(w.at)]));
    for (const w of e.ways_in) if (on.nearestFree(at(w.at), 3, 1, { maxSq: 3 }).length < 3) bad.push(`${id}: no room for three at "${w.name}"`);
    const helm = e.marks.spots.filter((s) => s.kind === "tiller");
    if (helm.length !== 1) bad.push(`${id}: ${helm.length} tillers for the ship's marker`);
    else if (on.free(sq(helm[0].at), 1).length) bad.push(`${id}: no room for the marker at "${helm[0].name}": ${on.free(sq(helm[0].at), 1)}`);
    const goes = (a, b, what) => { const r = on.route(at(a), at(b), 1, { throughClosed: true, key: true }); if (!r.ok) bad.push(`${id}: ${what}: ${r.why}`); };
    for (const r of e.marks.rooms) goes(way["down below"], near(r.at), `down below to ${r.name}`);
    for (const s of e.marks.spots.filter((s) => s.kind === "stair" && s.name.startsWith("the foot"))) goes(way["down below"], near(s.at), `down below to ${s.name}`);
    goes(way["over the port side"], way["over the starboard side"], "from side to side");
    for (const s of e.marks.spots.filter((s) => s.kind === "stair" && !s.name.startsWith("the foot"))) goes(way["over the port side"], near(s.at), `over the port side to ${s.name}`);
    if (helm.length && !on.free(sq(helm[0].at), 1).length && helm[0].at[1] < e.marks.solid.find((s) => s.name === "outside the ship").poly[0][1]) goes(way["over the port side"], near(helm[0].at), `over the port side to ${helm[0].name}`);
    if (!on.free(at([S / 2, S / 2]), 1).length) bad.push(`${id}: somebody can stand beside the ship`);
  }
  assert.deepEqual(bad, []);
});

test("every ship drawn from above has a deck in the catalogue, as long as she is", () => {
  const FREE = { Longship: "ship-longship", Greatship: "ship-galleon", Wargalley: "ship-galley", "Arabyan Xebec": "ship-tartane" };
  for (const s of Ship.SHIPS) {
    const id = E.deckOf(s.sheet), e = CAT.find((m) => m.id === id);
    assert.ok(e, `${s.sheet}: ${id} is no map`);
    assert.equal(id, FREE[s.sheet] ?? `deck-${path.basename(s.pic.img, ".webp")}`, s.sheet);
    if (!FREE[s.sheet]) assert.equal(SPEC[id.slice(5)].yards, s.yards, s.sheet);
  }
});
