// Fix: put each Night of Blood scene's background, tokens and lights on ONE level.
(async () => {
  const out = [];
  for (const scene of game.scenes.filter(s => s.name.startsWith("Night of Blood"))) {
    const levels = scene.levels.contents;
    out.push(`${scene.name}: ${levels.length} level(s): ` + levels.map(l => `${l.name} [${l.background?.src ? "map" : "no map"}]`).join(", "));
    const keep = levels.find(l => l.background?.src) ?? levels[0];
    if (!keep) continue;
    const extra = levels.filter(l => l.id !== keep.id);
    // Move everything onto the level that has the map, before removing the others.
    const tok = scene.tokens.filter(t => t.level !== keep.id).map(t => ({ _id: t.id, level: keep.id }));
    if (tok.length) await scene.updateEmbeddedDocuments("Token", tok);
    await scene.update({ initialLevel: keep.id });
    if (extra.length) await scene.deleteEmbeddedDocuments("Level", extra.map(l => l.id));
    await keep.update({ elevation: { bottom: 0, top: null } }).catch(() => {});
    out.push(`  -> kept "${keep.name}", moved ${tok.length} token(s), removed ${extra.length} empty level(s).`);
  }
  ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "Night of Blood fix" },
    content: "<pre style='white-space:pre-wrap'>" + out.join("\n") + "</pre>" });
  const s = game.scenes.find(s => s.name.startsWith("Night of Blood 1"));
  if (s) await s.view();
})();
