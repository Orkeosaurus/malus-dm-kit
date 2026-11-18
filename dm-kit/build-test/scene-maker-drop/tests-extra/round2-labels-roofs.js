// Round 2 checks (added by the installer): readable pin labels on a journey and a town map; roofs without seams.
// Everything is named "(SM test)" or is a journey made by this run; cleanup.js and cleanup2.js remove them.
const SM = args => game.macros.getName("Scene Maker").execute({ args, ...args });
const T = "(SM test)"; const out = { since: Date.now() - 1000 };
let s0 = performance.now();
out.journey = await SM({ action: "journey", op: "show", map: "reikland", at: "Altdorf", go: false });
out.pin = await SM({ action: "journey", op: "pin", map: "reikland", name: `Label test ${T}`, at: "Altdorf", note: "A test pin." });
out.town = await SM({ action: "town", place: `Bögenhafen ${T}`, map: "bogenhafen", at: "Town Courts", go: false, mood: null });
out.townPin = await SM({ action: "town", op: "pin", place: `Bögenhafen ${T}`, name: `Courts ${T}`, at: "Town Courts", note: "A test pin." });
out.mapsMs = Math.round(performance.now() - s0);
s0 = performance.now();
out.room = await SM({ action: "build", place: `Roof test inn ${T}`, kind: "room", rooms: ["taproom", "cellar"] });
out.yard = await SM({ action: "build", place: `Roof test yard ${T}`, kind: "yard", buildings: ["Stables", "Smithy", "Coach house"] });
out.buildMs = Math.round(performance.now() - s0);
const J = game.scenes.find(s => s.getFlag("world", "sceneMaker")?.journey && s.getFlag("world", "sceneMaker")?.map === "reikland");
const lab = J.drawings.find(d => d.text === `Label test ${T}`);
out.label = lab && { x: lab.x, y: lab.y, w: lab.shape.width, h: lab.shape.height, fill: [lab.fillType, lab.fillColor, lab.fillAlpha], text: [lab.textColor, lab.fontSize, lab.fontFamily], stroke: [lab.strokeColor, lab.strokeWidth] };
const room = game.scenes.getName(`Roof test inn ${T}`);
out.roofs = room.tiles.filter(t => t.elevation >= 10).map(t => [t.x, t.y, t.width, t.height]);
return out;
