// Removes ONLY what tests/build2.js made: journey and town scenes the Scene Maker made since args.since,
// test pins' pages "(SM test)", and the "Places you've been" journal if it is then empty and was made by the run.
// Puts args.active back as the active scene.
const since = Number(args?.since ?? Date.now());
if (args?.active) await game.scenes.get(args.active)?.activate();
const scenes = game.scenes.filter(s => { const f = s.getFlag("world", "sceneMaker"); return (f?.journey || f?.town) && f.made >= since; });
await Scene.deleteDocuments(scenes.map(s => s.id));
const j = game.journal.find(x => x.getFlag("world", "sceneMaker")?.journal);
let pages = 0, journal = false;
if (j) {
  const test = j.pages.filter(p => /\(SM test\)$/.test(p.name));
  pages = test.length;
  if (test.length) await j.deleteEmbeddedDocuments("JournalEntryPage", test.map(p => p.id));
  if (!j.pages.size && (j._stats?.createdTime ?? 0) >= since) { await j.delete(); journal = true; }
}
// a pin left on a journey scene made before the run
for (const s of game.scenes.filter(s => s.getFlag("world", "sceneMaker")?.journey)) {
  const f = s.getFlag("world", "sceneMaker"), test = (f.pins ?? []).filter(p => /\(SM test\)$/.test(p.name));
  if (!test.length) continue;
  await s.deleteEmbeddedDocuments("Note", test.map(p => p.note).filter(id => s.notes.get(id)));
  await s.deleteEmbeddedDocuments("Drawing", test.map(p => p.label).filter(id => s.drawings.get(id)));
  await s.update({ "flags.world.sceneMaker.pins": f.pins.filter(p => !test.includes(p)) });
}
return { scenes: scenes.map(s => s.name), pages, journal, active: game.scenes.active?.name ?? null };
