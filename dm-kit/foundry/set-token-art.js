// Give Ulli and Gundrik token pictures. Each step is separate so one failure doesn't stop the rest.
const art = { "55zmnXcEERIRz3wK": "modules/wfrp4e-core/tokens/coachman.webp",
              "fMVNybaCDUCG6HQU": "modules/wfrp4e-core/tokens/fence.webp" };
const report = [];
for (const [id, src] of Object.entries(art)) {
  const actor = game.actors.get(id);
  // Tokens already on maps
  for (const s of game.scenes) {
    for (const t of s.tokens.filter(t => t.actorId === id)) {
      try { await t.update({ texture: { src } }, { animate: false }); report.push(`ok: ${actor?.name} token on ${s.name}`); }
      catch (e) { report.push(`FAILED: ${actor?.name} token on ${s.name}: ${e.message}`); }
    }
  }
  // Prototype, so future tokens get it too
  try { await actor.update({ prototypeToken: { texture: { src } } }); report.push(`ok: ${actor.name} prototype`); }
  catch (e) { report.push(`FAILED: ${actor?.name} prototype: ${e.message}`); }
}
ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "Token art" }, content: report.join("<br>") });
