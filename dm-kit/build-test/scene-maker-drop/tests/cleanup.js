// Removes ONLY what the Scene Maker tests made: scenes named "(SM test)" or "(SM sweep)", and the actors the
// test imported into "Places: cast" (Wolf). Puts the previously active scene back.
const before = game.scenes.find(s => s.active && !/\(SM (test|sweep)\)/.test(s.name));
const scenes = game.scenes.filter(s => /\(SM (test|sweep)\)$/.test(s.name) && s.getFlag("world", "sceneMaker")?.place);
const keepActive = args?.active ?? null;
if (keepActive) await game.scenes.get(keepActive)?.activate();
await Scene.deleteDocuments(scenes.map(s => s.id));
const actors = game.actors.filter(a => a.folder?.name === "Places: cast" && ["Wolf"].includes(a.name) && a.getFlag("world", "sceneMaker"));
await Actor.deleteDocuments(actors.map(a => a.id));
return { scenes: scenes.length, actors: actors.length, active: game.scenes.active?.name ?? null };
