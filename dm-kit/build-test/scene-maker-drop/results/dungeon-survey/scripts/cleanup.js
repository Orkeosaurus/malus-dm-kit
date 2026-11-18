const sleep = ms => new Promise(r => setTimeout(r, ms));
const back = game.scenes.get("XJCVQ6sAEjDgK5ew");
if (back && canvas.scene?.id !== back.id) await back.view();
document.getElementById("sm-probe-hide")?.remove();
const scenes = game.scenes.filter(s => /\(SM test\)$/.test(s.name) && s.getFlag("world", "smProbe"));
const names = scenes.map(s => `${s.name}: ${s.walls.size} walls, ${s.tiles.size} tiles, ${s.drawings.size} drawings, ${s.tokens.size} tokens`);
let t = performance.now();
await Scene.deleteDocuments(scenes.map(s => s.id));
const sceneDelMs = Math.round(performance.now() - t);
const actors = game.actors.filter(a => a.name === "Probe torchbearer (SM test)" && a.getFlag("world", "smProbe"));
await Actor.deleteDocuments(actors.map(a => a.id));
const macros = game.macros.filter(m => m.name === "SM probe (throwaway)");
await Macro.deleteDocuments(macros.map(m => m.id));
const active = game.users.filter(u => u.active).map(u => u.name);
return { deletedScenes: names, sceneDelMs, deletedActors: actors.length, deletedMacros: macros.length, viewing: canvas.scene?.name,
  leftover: { scenes: game.scenes.filter(s => /SM test/.test(s.name)).length, actors: game.actors.filter(a => /SM test/.test(a.name)).length, macros: game.macros.filter(m => /SM probe/.test(m.name)).length },
  activeUsers: active, activeScene: game.scenes.active?.name };
