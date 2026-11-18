// STAND-IN for build1.js's clearing steps while the Racooze maps are switched off (added by the installer):
// the same calls, on the Enemy in Shadows "open-road" map under the same place name, so build3 can dress it.
const SM = args => game.macros.getName("Scene Maker").execute({ args, ...args });
const T = "(SM test)";
const out = {}; const t0 = performance.now();
let s0 = performance.now();
out.open = await SM({ action: "open", place: `Test clearing ${T}`, map: "open-road", card: false, mood: null });
out.openMs = Math.round(performance.now() - s0);
const sc = game.scenes.getName(`Test clearing ${T}`);
out.grid = sc && { type: sc.grid.type, distance: sc.grid.distance, units: sc.grid.units, size: sc.grid.size, vision: sc.tokenVision, dark: sc.environment.darknessLevel, notes: sc.notes.size };
await new Promise(r => setTimeout(r, 1500));   // let the canvas draw
out.tokens = sc?.tokens.map(t => ({ name: t.name, x: t.x, y: t.y, w: t.width, hidden: t.hidden, centre: t.object?.center ? [Math.round(t.object.center.x), Math.round(t.object.center.y)] : null, sight: t.sight?.enabled }));
out.reopen = await SM({ action: "open", place: `test clearing ${T}`, card: false });
out.count = game.scenes.filter(s => s.name === `Test clearing ${T}`).length;
out.cast = await SM({ action: "cast", place: `Test clearing ${T}`, who: [{ name: "Wolf", count: 3, at: "north" }, { name: "Wolfe" }] });
const wolf = game.actors.find(a => a.folder?.name === "Places: cast" && a.name === "Wolf");
if (wolf) {
  const src = await fromUuid(wolf.getFlag("world", "sceneMaker")?.source);
  out.statsSame = JSON.stringify(wolf.system.characteristics) === JSON.stringify(src.system.characteristics)
    && wolf.items.size === src.items.size && wolf.system.status?.wounds?.max === src.system.status?.wounds?.max;
}
out.reveal = await SM({ action: "reveal", place: `Test clearing ${T}`, who: "Wolf 1" });
out.where = await SM({ action: "where", place: `Test clearing ${T}` });
out.totalMs = Math.round(performance.now() - t0);
return out;
