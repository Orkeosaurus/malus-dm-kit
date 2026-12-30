// The ready maps that are a ship's deck, each opened and looked at (sailing #132): test-sea-map.mjs has the four free ones do it, and
// test-ship-pictures.mjs Dustin's own (tools/marks/ship-decks.json). A deck is a picture alone, its walls and doors in the catalogue's marks.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { info, check, inPage } from "../fight-engine/fight-lib.mjs";
import { cdp, screenFor, SHOT_CSS, SHOT_CSS_LIST } from "../effects/fx-lib.mjs";
import { J, SM } from "../vehicles/vehicle-lib.mjs";

const mapsOf = (re) => JSON.parse(fs.readFileSync("dm-kit/foundry/map-catalogue.json", "utf8")).maps.filter((m) => re.test(m.id));

// n: the step's number in the lines; re: which maps; ship: whose deck each stands for; below: the deck under it is opened too, as a second
// place. Each is drawn with its walls showing, one screenshot a deck in the temp folder, for a person to look at
export async function lookAtDecks({ n, re, ship, openDeck, below = false }) {
  const { findGamePage } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href), page = (await findGamePage()).page;
  await cdp(page, "Page.bringToFront").catch((e) => info(`could not bring the hidden login to the front (${e.message})`));
  await inPage(screenFor, { on: true, css: SHOT_CSS, list: SHOT_CSS_LIST });
  try {
    for (const { id, source: src, marks, ways_in: ways } of mapsOf(re)) {
      if (!await openDeck(ship, { map: id, place: `zz Sea test ${id}`, key: id })) continue;
      const got = await inPage(async ({ id, src }) => {
        const s = window.__vt.scene(id), tex = await foundry.canvas.loadTexture(src.img).catch(() => null), d = s.dimensions;
        const shown = (s.initialLevel ?? s.levels?.contents?.[0])?.background?.src ?? s.background?.src;
        const eng = globalThis.MalusPlacement, wet = s.flags.world.sceneMaker?.water ?? [];
        const mid = (t) => ({ x: t._source.x + t._source.width * d.size / 2, y: t._source.y + t._source.height * d.size / 2 });
        for (let i = 0; i < 40 && (canvas.scene?.id !== s.id || !canvas.ready); i++) await window.__vt.sleep(250);
        return { shown, here: canvas.scene?.id === s.id, tex: tex && [tex.width, tex.height], dims: [d.sceneX, d.sceneY, d.sceneWidth, d.sceneHeight, d.size, s.grid.type], walls: s.walls.size, doors: s.walls.filter((w) => w.door).length, open: s.walls.filter((w) => w.ds === 1).length,
          tokens: s.tokens.map((t) => ({ name: t.name, deck: MalusVehicle.isDeck(t), at: mid(t), wet: wet.some((p) => eng.inPoly(mid(t), p.map(([x, y]) => ({ x, y })))) })) };
      }, { id, src });
      const lines = marks.walls.reduce((k, w) => k + w.line.length - 1, 0), doors = marks.walls.filter((w) => w.door).length, open = marks.walls.filter((w) => w.open).length;
      check(got.here && got.shown === src.img && J(got.tex) === J([src.width, src.height]) && J(got.dims) === J([0, 0, src.width, src.height, src.grid, 1]), `${n}. ${id}: her picture is shown at its own size, on squares`, got);
      check(got.walls === lines && got.doors === doors && got.open === open, `${n}. ${id}: ${lines} walls, ${doors} of them doors`, got);
      const crew = got.tokens.filter((t) => !t.deck);
      check((!ship || got.tokens.some((t) => t.deck)) && crew.length >= 2 && !crew.some((t) => t.wet), `${n}. ${id}: ${ship ? "her marker at the tiller, " : ""}the party on her deck and nobody overboard`, got.tokens);
      const said = await SM({ action: "check" });
      check(/nothing in a wrong place/.test(said), `${n}. ${id}: nobody on a wall or a gun`, said);
      await inPage(async ({ w, h }) => { canvas.tokens.releaseAll(); canvas.walls.activate(); await canvas.animatePan({ x: w / 2, y: h / 2, scale: Math.min(window.innerWidth / w, window.innerHeight / h) * 0.98, duration: 0 }); await window.__vt.sleep(1500); return true; }, { w: src.width, h: src.height });
      try {
        const file = path.join(os.tmpdir(), `malus-deck-${id}.png`);
        fs.writeFileSync(file, Buffer.from((await cdp(page, "Page.captureScreenshot", { format: "png" })).data, "base64"));
        info(`${n}. look: ${file}`);
      } catch (e) { info(`${n}. ${id}: no screenshot (${e.message})`); }
      await inPage(() => { canvas.tokens.activate(); return true; });
      const down = below && ways.find((w) => w.name === "down below");
      if (!down || !await openDeck(undefined, { map: id, place: `zz Sea test ${id} below`, key: `${id}-below`, at: "down below" })) continue;
      const under = await inPage(({ id }) => { const s = window.__vt.scene(`${id}-below`), S = s.dimensions.size; return s.tokens.map((t) => ({ name: t.name, at: [t._source.x + t._source.width * S / 2, t._source.y + t._source.height * S / 2] })); }, { id });
      // the open deck's water ends where the dark of the lower one begins
      const top = Math.min(...marks.solid.find((q) => q.name === "outside the ship").poly.map((p) => p[1]));
      check(under.length >= 2 && under.every((t) => t.at[1] > top), `${n}. ${id}: a second place of hers starts the party on the deck below`, { top, under });
      const fine = await SM({ action: "check" });
      check(/nothing in a wrong place/.test(fine), `${n}. ${id}: nobody on a wall down there`, fine);
    }
  } finally { await inPage(screenFor, { on: false }).catch(() => null); }
}
