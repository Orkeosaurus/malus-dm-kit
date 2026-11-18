// Foundry world macro: Soundscape [GAfJb6VBt64M3mRH], script, by Claude
// Copied from the Malus world by tools/export-macros.mjs. Edit it in Foundry; this file is a copy.
// Soundscape (Malus, 2026-11-18). Dustin's hand on the scene music (YouTube, Foundry Tube layer 2).
// Shows the scene's soundscape and what is playing, with:
//   Keep what's playing for this scene  (swap the track in the Foundry Tube window first, layer 2)
//   Use this mood                       (binds the chosen mood to this scene and plays it)
//   Stop / Back to the scene's own / Use the built-in ambience
// Everything goes through soundscape.js in the malus-narrator module (the DM Helper's "soundscape").
// Source: Malus DM\foundry\soundscape-macro.js. The build puts it into Foundry; never pasted by hand.
if (!game.user.isGM) return ui.notifications.warn("Soundscape: GM only");
let mod;
try { mod = await import("/modules/malus-narrator/soundscape.js"); }
catch (e) { return ui.notifications.error("Soundscape: the malus-narrator module isn't installed"); }
const scene = canvas?.scene ?? game.scenes.active;
if (!scene) return ui.notifications.warn("Soundscape: no scene");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const st = await mod.request({ op: "state" }, 8000);
const lib = game.journal.getName("DM Helper")?.getFlag("world", "dmHelperConfig")?.soundscapes ?? {};
const bind = scene.getFlag("world", "soundscape");
const bound = bind ? (bind.mood ? `mood "${bind.mood}" (${lib[bind.mood]?.title ?? "?"})` : `"${bind.title ?? bind.url}"`) : "none: the built-in ambience plays";
const playing = typeof st === "object" && st?.layer2 ? `${st.layer2.title}${st.layer2.playing ? "" : " (stopped)"}` : "nothing";
const fail = typeof st === "object" && st?.failure ? `<p style="color:#b33">Last failure: ${esc(st.failure.why)}</p>` : "";
const options = Object.keys(lib).sort().map((k) => `<option value="${esc(k)}" ${bind?.mood === k ? "selected" : ""}>${esc(k)}: ${esc(lib[k].title)}</option>`).join("");
const content = `<p><b>Scene:</b> ${esc(scene.name)}${scene.active ? "" : " (not the active scene)"}</p>
  <p><b>Its soundscape:</b> ${esc(bound)}</p><p><b>Playing on layer 2:</b> ${esc(playing)}</p>${fail}
  <p><label>Mood <select name="mood" style="width:100%">${options || "<option value=''>no moods yet</option>"}</select></label></p>
  <p style="font-size:12px;opacity:.8">To use your own track: put it on layer 2 in the Foundry Tube window, then click Keep.</p>`;
const pick = await foundry.applications.api.DialogV2.wait({
  window: { title: "Soundscape" }, content, rejectClose: false,
  buttons: [
    { action: "keep", label: "Keep what's playing for this scene", icon: "fas fa-thumbtack" },
    { action: "mood", label: "Use this mood", icon: "fas fa-music", default: true,
      callback: (ev, button) => ({ op: "set", mood: button.form.elements.mood?.value }) },
    { action: "resume", label: "Back to the scene's own", icon: "fas fa-rotate-left" },
    { action: "stop", label: "Stop", icon: "fas fa-stop" },
    { action: "clear", label: "Use the built-in ambience", icon: "fas fa-eraser" },
  ],
});
if (!pick) return;
const args = typeof pick === "object" ? pick : { op: pick };
if (args.op === "set" && !args.mood) return ui.notifications.warn("Soundscape: pick a mood first");
if (["set", "keep", "clear"].includes(args.op)) args.scene = scene.id;
const r = await mod.request(args, 20000);
ui.notifications.info(`Soundscape: ${typeof r === "string" ? r : JSON.stringify(r)}`);
return r;
