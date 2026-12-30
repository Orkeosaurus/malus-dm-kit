// The big ships drawn from above, on a map (sailing, "The big ships' pictures", 2026-12-27; brief project-files/briefs/sailing.md): the
// real test in Foundry, for the PC step. First their pictures lie on B: (ship-pictures.mjs --find --move, --cut, --decks). Run it from the
// clone's top folder with Foundry up, no player in the game and no music, the push deployed (tools/deploy.ps1: scene-maker.js) and every GM
// window reloaded (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/sailing/test-ship-pictures.mjs            every ship cast on open water, one turned and dragged, and every deck
//   node dm-kit/build-test/sailing/test-ship-pictures.mjs --only 4 --decks "airship|orc-.*"    those decks alone (all: about 6 minutes)
//   node dm-kit/build-test/sailing/test-ship-pictures.mjs --keep     leaves the water and the ships as they end
//   node dm-kit/build-test/sailing/test-ship-pictures.mjs --cleanup  bins the scenes (nothing deleted)
//   then, as they stood before: test-sea-map.mjs, test-big-ship.mjs, ../vehicles/test-boats.mjs and the Sandbox check
// It backs the world up first and works in the sandbox only. Prints PASS / FAIL / INFO lines; exits 1 on a FAIL. Its screenshots in the
// temp folder (malus-ships-*.png, malus-deck-*.png) are for a person: is every ship whole, as long as she should be, and does her bow point
// the way it says; does every wall and door of a deck lie on the one in the picture?
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { fail, info, check, inPage } from "../fight-engine/fight-lib.mjs";
import { cdp, screenFor, SHOT_CSS, SHOT_CSS_LIST } from "../effects/fx-lib.mjs";
import { lookAtDecks } from "./decks-lib.mjs";
import { onTheWater } from "../vehicles/boat-lib.mjs";
import { argv, begin, clearDigest, end, J, MODULE, quiet, S, V, waitFor } from "../vehicles/vehicle-lib.mjs";

const BY = "the big ships' pictures test (#132)", KEY = "ships", DECK = "shipdeck", PLACE = "zz Ship pictures deck", COLS = 160, ROWS = 100;
const { SHIPS } = await import(pathToFileURL(path.join(MODULE, "ship-token.js")).href);
const { deckOf } = await import(pathToFileURL(path.join(MODULE, "sail-engine.js")).href);
const ONLY = argv.includes("--only") ? String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number) : null;
const DECKS = new RegExp(`^deck-(?:${argv.includes("--decks") ? argv[argv.indexOf("--decks") + 1] : ".*"})$`);
const nameOf = (s) => `zz Test ${s.sheet}`, FACES = { n: "north", e: "east", s: "south", w: "west" };
// the longest lies along the water, the others beside each other with a square between, row under row -> [{s, face, c, r, w, h}]
const lying = [];
{
  let c = 1, r = 1, row = 0;
  for (const s of [...SHIPS].sort((a, b) => b.l - a.l)) {
    const face = s.l > 40 ? "e" : "n", z = V.sizeFor(s, face);
    if (c + z.width + 1 > COLS) { c = 1; r += row + 1; row = 0; }
    lying.push({ s, face, c, r, w: z.width, h: z.height });
    c += z.width + 1; row = Math.max(row, z.height);
  }
}

const T = await begin({ by: BY, D: [2, ROWS - 2], H: [4, ROWS - 2], scenes: [{ key: KEY, name: "zz Ship pictures water", cols: COLS, rows: ROWS, more: { sceneMaker: { water: [[[0, 0], [COLS * S, 0], [COLS * S, (ROWS - 4) * S], [0, (ROWS - 4) * S]]] } } }] });
const { onWater, step, failures, cast, openDeck, marker } = onTheWater({ T, KEY, DECK, PLACE, only: ONLY, everyone: () => [T.D.token, T.H.token] });
// how she lies by the map's own record, and how this window draws her
const see = (name) => onWater(async ({ key, name }) => {
  const t = window.__vt.tok(window.__vt.scene(key), name), tex = t && await foundry.canvas.loadTexture(t.texture.src).catch(() => null), m = canvas.tokens.get(t?.id)?.mesh;
  return t && { id: t.id, box: [t._source.x, t._source.y, t._source.width, t._source.height].map((n) => Math.round(n * 100) / 100), face: MalusShips.faceOf(t), turn: t.rotation, src: t.texture.src, tex: tex && [tex.width, tex.height], sheet: t.actor?.name, ship: MalusShips.isShip(t),
    drawn: m && { w: Math.round(m.width), h: Math.round(m.height), x: Math.round(m.x), y: Math.round(m.y) }, wounds: Number(t.actor?.system?.status?.wounds?.value) };
}, { name });
const settled = async (name, right) => { let l = null; await waitFor(async () => { l = await see(name); return !!l && right(l); }, 12000, 500); return l; };
const middle = (l) => [l.box[0] + l.box[2] * S / 2, l.box[1] + l.box[3] * S / 2];
const { findGamePage } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href), page = (await findGamePage()).page;
const shot = async (what, [x, y, w, h]) => {
  await inPage(async ({ x, y, w, h }) => { canvas.tokens.releaseAll(); await canvas.animatePan({ x: x + w / 2, y: y + h / 2, scale: Math.min(window.innerWidth / w, window.innerHeight / h) * 0.96, duration: 0 }); await window.__vt.sleep(1500); return true; }, { x, y, w, h });
  try {
    const file = path.join(os.tmpdir(), `malus-ships-${what}.png`);
    fs.writeFileSync(file, Buffer.from((await cdp(page, "Page.captureScreenshot", { format: "png" })).data, "base64"));
    info(`look: ${file}`);
  } catch (e) { info(`${what}: no screenshot (${e.message})`); }
};
const HAND = "Wolfship", hers = lying.find((x) => x.s.sheet === HAND);

try {
  await quiet(true);
  await clearDigest();
  await cdp(page, "Page.bringToFront").catch((e) => info(`could not bring the hidden login to the front (${e.message})`));
  await inPage(screenFor, { on: true, css: SHOT_CSS, list: SHOT_CSS_LIST });

  await step(1, "every ship of the books, cast by her name", async () => {
    for (const x of lying) {
      const name = nameOf(x.s);
      await cast({ name: x.s.sheet, as: name, at: { x: (x.c + x.w / 2) * S, y: (x.r + x.h / 2) * S }, facing: FACES[x.face] });
      const l = await settled(name, (l) => l.ship && !!l.tex);
      if (!l) { fail(`1. ${x.s.sheet} is on the water`); continue; }
      check(l.ship && J(l.box) === J([x.c * S, x.r * S, x.w, x.h]) && l.face === x.face, `1. ${x.s.sheet}: ${x.s.yards} yards, ${x.w} by ${x.h} squares, bow to the ${FACES[x.face]}, where she was put`, l);
      const wide = l.tex ? l.tex[0] / l.tex[1] : 0, is = x.s.pic.at[0] / x.s.pic.at[1];
      check(l.src === x.s.pic.img && Math.abs(wide - is) < 0.02, `1. ${x.s.sheet}: her own picture, of the shape ship-token.js gives (${is.toFixed(3)} wide to 1 long)`, { src: l.src, tex: l.tex, wide });
      info(`   drawn ${J(l.drawn)}, turned ${l.turn}`);
    }
    const foot = Math.max(...lying.map((x) => x.r + x.h)) + 1;
    await shot("all", [0, 0, COLS * S, foot * S]);
    for (const row of new Set(lying.map((x) => x.r))) { const of = lying.filter((x) => x.r === row), h = Math.max(...of.map((x) => x.h)); await shot(`row-${row}`, [0, (row - 1) * S, (Math.max(...of.map((x) => x.c + x.w)) + 1) * S, (h + 2) * S]); }
  });

  await step(2, "moved by a hand she turns the way she went, about her middle; her sheet's news leaves her size alone", async () => {
    const name = nameOf(hers.s);
    // the others are gone from the water for this: she would be set aside off the squares of one only hidden
    await onWater(async ({ key, name }) => { const s = window.__vt.scene(key); await s.updateEmbeddedDocuments("Token", s.tokens.filter((t) => MalusShips.isShip(t) && t.name !== name).map((t) => ({ _id: t.id, hidden: true, "flags.world.malusState.gone": true }))); return true; }, { name });
    await onWater(async ({ key, name, x, y }) => { const t = window.__vt.tok(window.__vt.scene(key), name); await MalusShips.lay(t, { ...MalusShips.berth(MalusShips.specOf(t.actor), { x, y }, { S: 100, bounds: { x: 0, y: 0, w: t.parent.dimensions.sceneWidth, h: t.parent.dimensions.sceneHeight } }) }, 100); return true; }, { name, x: 50 * S, y: 36 * S });
    let l0 = await settled(name, (l) => l.face === "n");
    for (const [face, dx, dy] of [["e", 20, 0], ["s", 0, 4], ["w", -20, 0], ["n", 0, -4]]) {
      const want = [middle(l0)[0] + dx * S, middle(l0)[1] + dy * S], z = V.sizeFor(hers.s, face);
      await onWater(async ({ key, id, x, y }) => { await window.__vt.scene(key).tokens.get(id).move([{ x, y }], { method: "dragging", animate: false }); return true; }, { id: l0.id, x: l0.box[0] + dx * S, y: l0.box[1] + dy * S });
      const l1 = await settled(name, (l) => l.face === face && l.box[2] === z.width), m = middle(l1);
      check(l1.face === face && l1.box[2] === z.width && l1.box[3] === z.height && l1.turn === V.artFor(hers.s, face, hers.s.pic).rotation && Math.abs(m[0] - want[0]) <= S && Math.abs(m[1] - want[1]) <= S, `2. dragged ${FACES[face]} she lies ${z.width} by ${z.height}, her bow to the ${FACES[face]}, her middle where she was let go`, { from: l0, to: l1, want });
      await shot(`hand-${face}`, [(m[0] - 20 * S), (m[1] - 18 * S), 40 * S, 36 * S]);
      l0 = l1;
    }
    await onWater(async ({ key, id }) => { const a = window.__vt.scene(key).tokens.get(id).actor; await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.value) - 5 }); await window.__vt.sleep(2500); return true; }, { id: l0.id });
    const hurt = await see(name);
    check(J(hurt.box) === J(l0.box) && hurt.wounds === l0.wounds - 5, "2. a hole in her hull leaves her as long as she was", { was: l0, now: hurt });
  });

  await step(3, "on her own deck her marker is her badge, one square and upright", async () => {
    const o = await openDeck(nameOf(hers.s), { map: deckOf(HAND) }), m = o && await marker(HAND);
    if (!m) { fail("3. her marker is on the deck", o); return; }
    const got = await inPage(({ key, id }) => { const t = window.__vt.scene(key).tokens.get(id); return { src: t.texture.src, turn: t._source.rotation, size: [t._source.width, t._source.height], scale: [t.texture.scaleX, t.texture.scaleY], ship: MalusShips.isShip(t) }; }, { key: DECK, id: m.id });
    check(!got.ship && got.src !== hers.s.pic.img && /wfrp4e/.test(got.src) && got.turn === 0 && J(got.size) === "[1,1]" && J(got.scale) === "[1,1]", "3. the Wolfship's marker at her helm wears the book's round badge", got);
  });

  await step(4, "every ship's own deck, the open one and the one below", async () => { await lookAtDecks({ n: 4, re: DECKS, openDeck, below: true }); });

  await step(5, "nothing of the ships' code failed in the table's window", async () => { const bad = await failures(/ship|boat/i); check(!bad.length, "5. nothing threw there", bad); });
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 900));
} finally {
  await inPage(screenFor, { on: false }).catch(() => null);
  if (!argv.includes("--keep")) {
    const gone = await inPage(async ({ by, names }) => { const out = []; for (const a of game.actors.filter((x) => x.type === "vehicle" && names.includes(x.name) && x.getFlag("world", "sandbox") && !x.getFlag("world", "buildBin"))) out.push(await window.__vt.binActor(a, by)); return out; }, { by: BY, names: SHIPS.map(nameOf) }).catch((e) => [e.message]);
    info(`the ships' sheets put in the bin: ${gone.length}`);
  }
  await end({ by: BY, ...T, reset: false });
}
