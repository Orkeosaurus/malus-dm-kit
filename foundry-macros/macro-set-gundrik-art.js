const portrait = "worlds/malus/assets/characters/gundrik-portrait.webp";
const token = "worlds/malus/assets/characters/gundrik-token.webp";
const actor = game.actors.find(a => a.name.toLowerCase().includes("gundrik"));
if (!actor) return ui.notifications.error("No actor named Gundrik found.");
await actor.update({ img: portrait, "prototypeToken.texture.src": token });
let n = 0;
for (const scene of game.scenes) {
  const updates = scene.tokens.filter(t => t.actorId === actor.id)
    .map(t => ({ _id: t.id, "texture.src": token }));
  if (updates.length) { await scene.updateEmbeddedDocuments("Token", updates); n += updates.length; }
}
ui.notifications.info(`Gundrik's art set: portrait, prototype token and ${n} placed token(s).`);
