// Foundry world macro: Ambience [cZWSeqkc0kAuYSmZ], script, by Claude
// Copied from the Malus world by tools/export-macros.mjs. Edit it in Foundry; this file is a copy.
// Ambience switcher: pick the scene's ambience (only one plays at a time) and
// layer tension or combat music over it. Made by Malus DM\foundry\build-ambience.js.
const ours = game.playlists.filter(p => p.getFlag("world", "malusAmbience"));
const kind = p => p.getFlag("world", "malusAmbience").kind;
async function play(p) {
  for (const o of ours) {
    if (o !== p && kind(o) === kind(p) && o.playing) await o.stopAll();
  }
  if (!p.playing) await p.playAll();
}
const buttons = ours.map(p => ({ action: p.id, label: (p.playing ? "■ " : "") + p.name.replace(/^\w+: /, ""),
  callback: () => p.playing ? p.stopAll() : play(p) }));
buttons.push({ action: "stop", label: "Silence", callback: () => Promise.all(ours.filter(p => p.playing).map(p => p.stopAll())) });
foundry.applications.api.DialogV2.wait({
  window: { title: "Ambience" }, rejectClose: false,
  content: "<p>Ambience plays one at a time. Standoff or Combat plays on top. Click a playing one (■) to stop it.</p>",
  buttons,
});
