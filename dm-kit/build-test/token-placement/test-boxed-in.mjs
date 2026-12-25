// Nobody is boxed in by furniture (issue #134, 2026-12-25): the real test in Foundry, for the PC step.
//
//   node dm-kit/build-test/token-placement/test-boxed-in.mjs             every check; its scene goes to the Build bin when all pass
//   node dm-kit/build-test/token-placement/test-boxed-in.mjs --keep      the scene stays for a look
//   node dm-kit/build-test/token-placement/test-boxed-in.mjs --cleanup   bins a scene that was kept
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login, no player in the game, the push deployed
// (placement.js, map-catalogue.json). Run it from the clone's top folder. It backs the world up first, plays no music,
// and works in the sandbox only, on "zz Boxed-in test", a fresh copy of the inn the hub is made from (seven-rays-inn):
//   1  a bandit put in three corners round the west bedroom's bed, where he was "walled off", walks out to the yard
//   2  a smith walks out of the smithy over its ramp, which was marked as furniture
//   3  a horse of two squares is still refused at the inn's doors, and is told they are too narrow, not that a wall is in the way
//   4  three people cast into that bedroom each walk out again
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { info, fail, failures, finish, inPage, table, j } from "../foundry-automation/lib.mjs";

const T = "zz Boxed-in test", KEEP = process.argv.includes("--keep"), BY = "boxed-in test (#134)";
const check = (ok, what, got) => (ok ? console.log(`PASS ${what}`) : fail(what, got));
const SM = (args) => inPage(async (args) => String(await game.macros.getName("Scene Maker").execute({ args })), { space: "sandbox", place: T, ...args }, 180000);

// the test scene into the Build bin, its tokens taken off first (builds bin, never delete)
const bin = () => inPage(async ({ T, by }) => {
  const s = game.scenes.find((x) => x.name === T && x.getFlag("world", "placementTest") && !x.getFlag("world", "buildBin"));
  if (!s) return `no scene "${T}"`;
  if (s.active) return `"${T}" is the active scene: activate another and run --cleanup`;
  if (s.tokens.size) await s.deleteEmbeddedDocuments("Token", s.tokens.map((t) => t.id));
  const f = game.folders.find((x) => x.type === "Scene" && x.name === "Build bin") ?? await Folder.create({ name: "Build bin", type: "Scene" });
  await s.update({ name: `(bin) ${T}`, folder: f.id, navigation: false, "flags.world.buildBin": { name: T, folder: s.folder?.id ?? null, by, at: new Date().toISOString().slice(0, 10) } });
  return `binned "${T}"`;
}, { T, by: BY });

await table();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before anything changes", bk);
} catch (e) { fail("0. world backup", e.message); finish("test"); }
if (process.argv.includes("--cleanup")) { info(await bin()); finish("clean-up"); }

const live = await inPage(async () => {
  const get = async (f) => { const r = await fetch(`worlds/${game.world.id}/dm-helper/${f}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? r.text() : ""; };
  const [engine, maps] = await Promise.all([get("placement.js"), get("map-catalogue.json")]);
  delete globalThis.MalusPlacement;                    // the Scene Maker keeps its engine for a minute: take the new one
  return { engine: engine.includes("inNook"), maps: maps.includes("the closed inner gate") };
});
check(live.engine && live.maps, "0. the new placement.js and map-catalogue.json are deployed", live);
if (!live.engine || !live.maps) finish("test");

info(await bin());                                      // a scene an earlier run kept
const opened = await SM({ action: "open", map: "seven-rays-inn", time: "day", season: "spring", go: false, card: false, mood: null });
const map = await inPage(async (T) => {
  const s = game.scenes.find((x) => x.name === T && !x.getFlag("world", "buildBin"));
  if (!s) return null;
  await s.update({ "flags.world.placementTest": true, navigation: false });
  return { yard: s.dimensions.size / (s.grid.distance || 2), left: s.dimensions.sceneX, top: s.dimensions.sceneY };
}, T);
if (!map) { fail("0. the test scene was not made", opened); finish("test"); }
const at = (x, y) => [Math.round(x / map.yard * 10) / 10, Math.round(y / map.yard * 10) / 10];     // picture pixels to the map's yards
const where = (name) => inPage(({ T, name }) => {
  const s = game.scenes.find((x) => x.name === T && !x.getFlag("world", "buildBin")), t = s?.tokens.find((x) => x.name === name), S = s?.dimensions.size;
  return t ? { x: Math.round(t.x + t.width * S / 2 - s.dimensions.sceneX), y: Math.round(t.y + t.height * S / 2 - s.dimensions.sceneY) } : null;
}, { T, name });
const cast = (name, label, spot, more = {}) => SM({ action: "cast", who: [{ name, label, at: spot, hidden: false, side: "neutral", ...more }] });
const walk = (who, to = "yard") => SM({ action: "move", who, to, open: true });
const walked = (said) => /(walked|moved)[^\n]* yards to/.test(said);
const outside = (p) => !!p && p.x > 2950;               // the inn's yard side (the inn itself ends at about 2,850)

// the first is where the Test Bandit stood when he was refused (#133's thread, picture pixels)
const CORNERS = [["the corner by the bedroom's door", 1344, 960], ["the corner by the bedside table", 1344, 1216], ["the corner by the wardrobe", 1728, 1216]];
for (const [i, [what, x, y]] of CORNERS.entries()) {
  const name = `zz Bandit ${i + 1}`, put = await cast("Human", name, at(x, y)), from = await where(name);
  check(!!from && Math.hypot(from.x - x, from.y - y) < 64, `1. a bandit stands in ${what}`, { put, from });
  const said = await walk(name), to = await where(name);
  check(walked(said) && outside(to), `1. he walks out of ${what} to the yard`, { said, to });
}

const smith = await cast("Human", "zz Smith", at(5056, 2496)), s0 = await where("zz Smith");
const smithOut = await walk("zz Smith", "yard by the inn door"), s1 = await where("zz Smith");
check(!!s0 && walked(smithOut) && !!s1 && s1.x < 4000, "2. the smith walks out of the smithy to the inn door", { smith, s0, smithOut, s1 });

await cast("Horse", "zz Horse", "yard");
const h0 = await where("zz Horse"), horse = await walk("zz Horse", "west bedroom"), h1 = await where("zz Horse");
check(/stays where it is: the way is too narrow for it/.test(horse) && j(h0) === j(h1), "3. a horse is refused at the inn's doors, and told why", { horse, h0, h1 });

const three = await cast("Human", "zz Guest", "west bedroom", { count: 3 });
info(`4. ${three.replace(/\n/g, " | ")}`);
for (const n of [1, 2, 3]) {
  const said = await walk(`zz Guest ${n}`), to = await where(`zz Guest ${n}`);
  check(walked(said) && outside(to), `4. guest ${n} of three walks out of the west bedroom`, { said, to });
}
const clean = await SM({ action: "check" });
check(/nothing in a wrong place/.test(clean), "5. nobody ended in a wrong place", clean);

if (KEEP || failures()) info(`the scene "${T}" stays for a look: node tools/world-change.mjs picture "${T}"; then this script with --cleanup`);
else info(await bin());
finish("test");
