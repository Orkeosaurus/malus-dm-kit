// RERUN of build3.js (added by the installer): break: true can't be passed (reserved word), so in_break: true;
// the clearing was already dressed by the failed run, so its dress call is timed on a fresh copy instead.
// Build 3 checks in Foundry: dress the test clearing, build a room and a yard (all named "(SM test)";
// cleanup.js removes them). Run with no players on. Returns what it made for a get-scene-image look.
const SM = args => game.macros.getName("Scene Maker").execute({ args, ...args });
const T = "(SM test)";
const out = {};
if (!game.scenes.getName(`Test clearing ${T}`)) await SM({ action: "open", place: `Test clearing ${T}`, map: "forest-clearing", go: false });
const c = game.scenes.getName(`Test clearing ${T}`);
out.clearing = c && { id: c.id, tiles: c.tiles.size, lights: c.lights.size, walls: c.walls.size,
  fire: (() => { const t = c.tiles.find(t => t.flags?.world?.sceneMaker?.prop === "campfire"); return t && { x: t.x, y: t.y, w: t.width, level: t.level ?? null, video: t.video, bounds: t.object?.bounds ? [Math.round(t.object.bounds.x), Math.round(t.object.bounds.y)] : null }; })() };
// the same dress call, timed, on a fresh copy so the clearing (dressed once by the failed build3 run) is not dressed twice
await SM({ action: "open", place: `Dress timing ${T}`, map: "open-road", go: false });
let s0 = performance.now();
out.dressTiming = await SM({ action: "dress", place: `Dress timing ${T}`, props: [{ kind: "camp", at: "centre" }, { kind: "cart", at: "west", rot: 90 }, { kind: "barricade", count: 4, at: "north" }, { kind: "stall", count: 2, at: "south" }] });
out.dressMs = Math.round(performance.now() - s0);
out.douse = await SM({ action: "dress", place: `Test clearing ${T}`, op: "douse", kind: "camp" });
out.light = await SM({ action: "dress", place: `Test clearing ${T}`, op: "light", kind: "camp" });
s0 = performance.now();
out.room = await SM({ action: "build", place: `Test built inn ${T}`, kind: "room", rooms: ["taproom", "cellar"], in_break: true });
out.roomMs = Math.round(performance.now() - s0);
out.yard = await SM({ action: "build", place: `Test yard ${T}`, kind: "yard", buildings: ["Stables", "Smithy", "Coach house"], props: [{ kind: "well" }, { kind: "cart", at: "west", rot: 90 }, { kind: "hay", count: 2, at: [8, 6] }], in_break: true });
for (const n of [`Test built inn ${T}`, `Test yard ${T}`]) {
  const s = game.scenes.getName(n);
  out[n] = s && { id: s.id, tiles: s.tiles.size, walls: s.walls.size, doors: s.walls.filter(w => w.door).length, lights: s.lights.size,
    drawings: s.drawings.size, levels: s.levels?.size ?? null, missingLevel: s.tiles.filter(t => !t.level).length };
}
out.openRoom = await SM({ action: "open", place: `Test built inn ${T}`, card: false, mood: null });
return out;
