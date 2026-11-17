// Night of Blood: give each map pin an icon that matches the place.
const I = "icons/svg/";
const icons = {
  "The hunters' stag": "bones", "Ferry": "anchor", "Stables": "pawprint",
  "Coach house": "door-closed", "Bar room": "tankard", "Kitchen": "fire",
  "Common room (locked in)": "door-locked-outline", "Bloody bedroom": "blood",
  "Servants' quarters": "house", "Loose slab": "padlock", "Statue of Tzeentch": "statue"
};
const report = [];
for (const s of game.scenes.filter(s => s.name.startsWith("Night of Blood"))) {
  const upd = s.notes.filter(n => icons[n.text]).map(n => ({
    _id: n.id, texture: { src: `${I}${icons[n.text]}.svg`, tint: "#e8d9b0" }, iconSize: 48
  }));
  try { if (upd.length) await s.updateEmbeddedDocuments("Note", upd); report.push(`ok: ${s.name}: ${upd.length} pin(s)`); }
  catch (e) { report.push(`FAILED: ${s.name}: ${e.message}`); }
}
ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "Pin icons" }, content: report.join("<br>") });
