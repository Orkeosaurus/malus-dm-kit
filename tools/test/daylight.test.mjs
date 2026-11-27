// Daylight on ready maps (thread "Fix Lambert going blind again", 2026-11-27). Lambert, a human with no Night Vision,
// saw nothing in the sandbox inn by day while the dwarf and the elf saw by theirs: the Scene Maker gave indoor maps no
// global light, so only the map's lamps lit them. Now every map above ground gets daylight (dark again past
// DAYLIGHT_MAX), faint light at night too (Dustin: "even if its night a player should be able to see somewhat"), and only
// underground ones stay dark at every hour.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/scene-maker.js"), "utf8");
const CAT = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/map-catalogue.json"), "utf8"));
const maps = Array.isArray(CAT) ? CAT : CAT.maps;
const fn = (name) => new Function(`${SRC.match(new RegExp(`function ${name}\\([^]*?\\n}`))[0]}; return ${name};`)();
const daylit = fn("daylit"), darknessFor = fn("darknessFor");
const MAX = Number(SRC.match(/const DAYLIGHT_MAX = ([\d.]+)/)[1]);
const seesByDay = (rec) => daylit(rec) && darknessFor(rec, "day") <= MAX;

const seesAt = (rec, part) => daylit(rec) && darknessFor(rec, part) <= MAX;
test("an indoor map above ground is lit by day and faintly at night, for everyone", () => {
  const inn = maps.find((m) => m.id === "seven-rays-inn");
  assert.ok(inn.indoor && !inn.underground);
  for (const part of ["day", "dawn", "dusk", "night"]) assert.ok(seesAt(inn, part), part);
  assert.ok(darknessFor(inn, "night") > darknessFor(inn, "day"), "night looks darker");
});

test("outdoors at night a PC with no Night Vision still sees by moon and stars (Core p. 141)", () => {
  const road = maps.find((m) => m.id === "forest-road");
  assert.ok(seesAt(road, "night"));
  assert.ok(MAX < 1, "total darkness stays dark");
});

test("every ready map but the underground ones has daylight", () => {
  const dark = maps.filter((m) => m.kind !== "region" && !seesByDay(m)).map((m) => m.id).sort();
  assert.deepEqual(dark, ["crypt", "cult-temple", "sewers"]);
});

test("a made underground place stays dark; a made outdoor one is lit", () => {
  assert.equal(daylit({ indoor: true, underground: true }), false);
  assert.equal(darknessFor({ underground: true }, "day"), 1);
  assert.ok(seesByDay({ indoor: false, underground: false }));
});

test("open uses daylit for new and reopened places, never indoor alone", () => {
  assert.match(SRC, /if \(daylit\(rec\)\) data\.environment/);
  assert.match(SRC, /if \(flag\.place && daylit\(rec\)\)/);
  assert.doesNotMatch(SRC, /!rec\.indoor\) data\.environment/);
});
