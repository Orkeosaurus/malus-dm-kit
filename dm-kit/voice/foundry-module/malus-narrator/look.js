// Malus Narrator: /look for players (issue #25, Build 3, 2026-11-21; brief project-files/briefs/dm-in-chat.md).
//   /look   what your character can see from where their token stands: the names the tokens show, how far and
//           which way, the doors and the named ways out
// On that player's screen only, as /map and /rules work: a card in the chat that only they (and the GM screens,
// which see every whisper) get. No model, no DM turn, nothing is sent to the DM. Never a hidden token, never a real
// name the token does not show, never anyone out of view (inview.js lookCard; view.js reads the map).
import * as V from "./inview.js";
import { sightOf, viewOf, loadCatalogue } from "./view.js";
import { currentPC } from "./panel.js";

const RX = /^\/look\b/i;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let lastAsk = 0;

export async function look() {
  if (game.user.name === "Claude" && !globalThis.MalusLook?.testing) return null;   // the hidden login, except in the build test
  if (Date.now() - lastAsk < 1500) return null;          // Chat Commander and the core hook both see one /look
  lastAsk = Date.now();
  const actor = currentPC();
  if (!actor) { ui.notifications.warn("This login has no character to look with."); return null; }
  const sight = sightOf(actor);
  // a player's own eyes only: off the map their token is on, the walls-only test could show what their screen hides
  if (!game.user.isGM && !sight.seen) {
    ui.notifications.info("Look at the map your character's token is on first (/map back), then /look.");
    return null;
  }
  await loadCatalogue();
  const v = viewOf(sight, null, { forPlayer: true });
  if (!v) { ui.notifications.info("There is nothing to look at on this map."); return null; }
  const card = V.lookCard(v);
  await ChatMessage.create({
    speaker: { alias: card.title }, whisper: [game.user.id],
    content: `<div class="malus-look"><ul>${card.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`,
    flags: { world: { malusDM: true, malusLookCard: true } },
  });
  return card;
}

export function initLook() {
  Hooks.on("chatMessage", (log, message) => {
    if (!RX.test(String(message ?? "").trim())) return;
    look().catch((e) => console.error("Malus DM | /look", e));
    return false;
  });
  const register = (cc) => {
    try {
      cc?.register?.({ name: "/look", module: "malus-narrator", description: "What your character can see (only you)",
        icon: "<i class='fas fa-eye'></i>", requiredRole: "NONE",
        callback: () => { look().catch(() => {}); return {}; } });
    } catch (e) { console.warn("Malus DM | /look not registered with Chat Commander", e); }
  };
  if (game.chatCommands) register(game.chatCommands);
  Hooks.on("chatCommandsReady", register);
  const css = document.createElement("style");
  css.textContent = ".malus-look ul{margin:0;padding-left:16px}.malus-look li{margin:0 0 2px}";
  document.head.appendChild(css);
  globalThis.MalusLook = { look, testing: false };
  console.log("Malus DM | /look ready");
}
