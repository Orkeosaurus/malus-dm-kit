// Build 2 checks in Foundry (brief briefs/dm-map-maker.md, "How to check it worked", Build 2).
// Makes "Journey: The Reikland" and the town "Bögenhafen (SM test)"; test pins are named "(SM test)".
// cleanup2.js removes only what this run made (pass it the "since" this returns).
const SM = args => game.macros.getName("Scene Maker").execute({ args, ...args });
const T = "(SM test)";
const since = Date.now() - 1000;
const out = { since };
const hadJourney = game.scenes.some(s => s.getFlag("world", "sceneMaker")?.journey);
out.hadJourney = hadJourney;
let s0 = performance.now();
out.show = await SM({ action: "journey", op: "show", map: "reikland", at: "Altdorf" });
out.showMs = Math.round(performance.now() - s0);
const J = game.scenes.find(s => s.getFlag("world", "sceneMaker")?.journey && s.getFlag("world", "sceneMaker")?.map === "reikland");
const f = J?.getFlag("world", "sceneMaker") ?? {};
out.scene = J && { name: J.name, grid: { type: J.grid.type, size: J.grid.size, distance: J.grid.distance, units: J.grid.units }, notes: J.notes.size,
  drawings: J.drawings.size, tiles: J.tiles.size, vision: J.tokenVision, dark: J.environment.darknessLevel, gazetteer: f.gazetteer?.length,
  sample: (f.gazetteer ?? []).slice(0, 12).map(g => g.name) };
await new Promise(r => setTimeout(r, 1500));
const tile = J?.tiles.get(f.marker);
out.marker = tile && { x: tile.x, y: tile.y, w: tile.width, src: tile.texture.src, at: f.at,
  bounds: tile.object?.bounds ? [Math.round(tile.object.bounds.x), Math.round(tile.object.bounds.y), Math.round(tile.object.bounds.width)] : null };
out.move1 = await SM({ action: "journey", op: "move", to: "Bögenhafen" });
out.move2 = await SM({ action: "journey", op: "move", to: "Weissbruck" });
out.move3 = await SM({ action: "journey", op: "move", to: "Altdorf", via: ["Weissbruck"] });
out.unclear = await SM({ action: "journey", op: "move", to: "Alt" });
out.pin = await SM({ action: "journey", op: "pin", name: `Test camp ${T}`, at: "here", note: "A test pin: delete me." });
const pin = (J?.getFlag("world", "sceneMaker")?.pins ?? []).find(p => p.name.endsWith(T));
const note = pin && J.notes.get(pin.note), label = pin && J.drawings.get(pin.label);
out.pinDocs = { note: note && { x: note.x, y: note.y, entry: note.entryId, page: note.pageId, visibleToPlayers: note.entry?.testUserPermission?.(game.users.find(u => !u.isGM), "OBSERVER") },
  label: label && { x: label.x, y: label.y, text: label.text, bounds: label.object?.bounds ? [Math.round(label.object.bounds.x), Math.round(label.object.bounds.y)] : null } };
out.where = await SM({ action: "journey", op: "where" });
s0 = performance.now();
out.town = await SM({ action: "town", place: `Bögenhafen ${T}`, map: "bogenhafen", at: "Town Courts", card: false, mood: null });
out.townMs = Math.round(performance.now() - s0);
const town = game.scenes.getName(`Bögenhafen ${T}`);
out.townScene = town && { notes: town.notes.size, drawings: town.drawings.size, hiddenDrawings: town.drawings.filter(d => d.hidden).length, gazetteer: town.getFlag("world", "sceneMaker").gazetteer.length };
out.townMove = await SM({ action: "town", place: `Bögenhafen ${T}`, op: "move", to: "East and West Gates" });
out.middenland = await SM({ action: "journey", op: "show", map: "middenland", go: false });
out.mdlMove = await SM({ action: "journey", op: "move", map: "middenland", to: "Middenheim" });
out.mdlMove2 = await SM({ action: "journey", op: "move", map: "middenland", to: "Linz" });
out.journal = game.journal.find(j => j.getFlag("world", "sceneMaker")?.journal)?.pages.map(p => p.name);
// back to the journey for a picture
await J?.activate();
return out;
