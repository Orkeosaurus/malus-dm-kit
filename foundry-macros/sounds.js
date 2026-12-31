// Sounds (Malus, 2026-12-30; background sounds #174, Build 1). Dustin's sound board: every layer, map spot, small
// sound and named sound of dm-kit/foundry/sound-beds.json with its level, played in THIS window only, one at a time, so he can
// hear all of it in five minutes and say which file is wrong. It changes nothing in the world and plays whatever the
// "Background sounds" switch says. Everything goes through beds.js in the malus-narrator module (MalusBeds.board).
// Source: foundry-macros/sounds.js. tools\deploy.ps1 puts it into Foundry; never pasted by hand.
if (!game.user.isGM) return ui.notifications.warn("Sounds: GM only");
const B = globalThis.MalusBeds;
if (!B?.board) return ui.notifications.error("Sounds: background sounds are not loaded in this window (press F5)");
let data = {};
try { data = await (await fetch(`worlds/${game.world.id}/dm-helper/sound-beds.json?t=${Date.now()}`, { cache: "no-store" })).json(); }
catch (e) { return ui.notifications.error("Sounds: sound-beds.json did not load"); }
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const opt = (kind, name, e, file) => `<option value="${esc(kind)}|${esc(name)}">${esc(name)}: ${esc(file)}, level ${esc(e.level)}</option>`;
const groups = [
  ["Layers (loops)", Object.entries(data.layers ?? {}).map(([n, e]) => opt("layer", n, e, e.file))],
  ["At a spot on the map (loops)", Object.entries(data.spots ?? {}).map(([n, e]) => opt("spot", n, e, e.file))],
  ["Small sounds the game plays", Object.entries(data.shots ?? {}).map(([n, e]) => opt("shot", n, e, e.files?.[0]))],
  ["Named sounds, only on the DM's word", Object.entries(data.named ?? {}).map(([n, e]) => opt("named", n, e, e.file))],
];
const beds = Object.entries(data.beds ?? {}).map(([n, b]) => `<li><b>${esc(n)}</b> (${esc(b.says)}): ${esc((b.layers ?? []).map((l) => (Array.isArray(l) ? l[0] : l)).join(", ") || "no layer of its own")}</li>`).join("");
let last = "", said = "";
for (;;) {
  const st = B.state();
  const content = `<p><b>Background sounds:</b> ${st.on ? "on" : "off"}. <b>This map now:</b> ${esc(st.words)}.</p>
    ${said ? `<p><b>${esc(said)}</b></p>` : ""}
    <p><label>Sound <select name="what" style="width:100%">${groups.map(([g, o]) => `<optgroup label="${esc(g)}">${o.join("").replace(`value="${esc(last)}"`, `value="${esc(last)}" selected`)}</optgroup>`).join("")}</select></label></p>
    <details><summary>The beds and their layers</summary><ul style="font-size:12px">${beds}</ul></details>
    <p style="font-size:12px;opacity:.8">Plays in this window only, on the Environment slider. A file marked "not on this PC" has not been fetched.</p>`;
  const pick = await foundry.applications.api.DialogV2.wait({
    window: { title: "Sounds" }, content, rejectClose: false,
    buttons: [
      { action: "play", label: "Play", icon: "fas fa-play", default: true, callback: (ev, button) => ({ what: button.form.elements.what?.value }) },
      { action: "stop", label: "Stop", icon: "fas fa-stop" },
      { action: "close", label: "Close", icon: "fas fa-xmark" },
    ],
  });
  if (!pick || pick === "close") { await B.board({ stop: true }); return; }
  if (pick === "stop") { said = await B.board({ stop: true }); continue; }
  last = pick.what ?? "";
  const [kind, name] = last.split("|");
  said = await B.board({ [kind]: name });
}
