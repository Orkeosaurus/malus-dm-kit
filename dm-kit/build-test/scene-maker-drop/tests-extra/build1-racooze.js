// build1.js with the winter test on forest-pond (frog-pond is not in the catalogue); otherwise unchanged. Added by the installer.
// Build 1 checks in Foundry (brief briefs/dm-map-maker.md, "How to check it worked", steps 1-6 and 8).
// Everything it makes is named "(SM test)" and removed at the end, except where noted. Calendar is put back.
const SM = args => game.macros.getName("Scene Maker").execute({ args, ...args });
const T = "(SM test)";
const out = {}; const t0 = performance.now(); const time0 = game.time.worldTime;
const ms = () => Math.round(performance.now() - t0);
out.find1 = await SM({ action: "find", want: "roadside inn" });
out.find2 = await SM({ action: "find", want: "forest clearing" });
out.find3 = await SM({ action: "find", want: "dwarf hold throne room" });
let s0 = performance.now();
out.open = await SM({ action: "open", place: `Test clearing ${T}`, map: "forest-clearing", card: false, mood: null });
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
// an indoor map with doors: party at the door, outside
out.inn = await SM({ action: "open", place: `Test inn ${T}`, map: "coaching-inn", card: false, mood: null });
const inn = game.scenes.getName(`Test inn ${T}`);
out.innWalls = inn?.walls.size; out.innDoors = inn?.walls.filter(w => w.door).length;
// night art and winter art: move the calendar, then put it back
await game.time.advance(((22 - (CALENDARIA.api.timestampToDate(game.time.worldTime).hour)) + 24) % 24 * 3600);
out.night = await SM({ action: "open", place: `Test night road ${T}`, map: "forest-road", go: false });
out.nightSource = game.scenes.getName(`Test night road ${T}`)?.getFlag("world", "sceneMaker")?.source;
out.winter = await SM({ action: "open", place: `Test winter ${T}`, map: "forest-pond", season: "winter", go: false });
out.winterSource = game.scenes.getName(`Test winter ${T}`)?.getFlag("world", "sceneMaker")?.source;
await game.time.advance(time0 - game.time.worldTime);
out.calendarBack = game.time.worldTime === time0;
out.places = await SM({ action: "places" });
out.totalMs = ms();
return out;
