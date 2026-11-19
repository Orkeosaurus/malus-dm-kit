// Malus Narrator: the bug command (2026-11-19, brief test-sandbox.md, "The bug command").
// Anyone at the table can report something that went wrong, in the sandbox or the campaign, with the
// panel's "Bug" button or by typing
//   /bug <what went wrong>
// in Foundry's chat. The report goes to the bridge (POST /bug), never to the DM, and costs no turn.
// The bridge saves it in the DM kit's sandbox\findings\<date>.md with the time, the scene and what the
// action log says; the reporter gets a private "Bug saved (#n)" line in the chat.
// A player's own computer has no bridge: the report goes through the panel's relay to the table GM's
// client, which names the reporter from the socket message's sender, never from the text.
import { api } from "./panel.js";
import { pcNameOf } from "./party.js";
const RX = /^\/bug\b\s*/i;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let last = { text: "", t: 0 };
export async function reportBug(text) {
  text = String(text ?? "").trim();
  if (!text) { ui.notifications.info("Say what went wrong after /bug, for example: /bug the door to the cellar won't open"); return; }
  if (game.user.name === "Claude") return;
  if (text === last.text && Date.now() - last.t < 2000) return;    // Chat Commander and the core hook can both see one line
  last = { text, t: Date.now() };
  try {
    const r = await api("/bug", { text, user: game.user.name, pc: pcNameOf(game.user), scene: canvas?.scene?.name ?? null });
    if (r?.ok === false) throw new Error(r.error ?? "refused");
    await ChatMessage.create({
      whisper: [game.user.id], speaker: { alias: "Bug report" },
      content: `<p><b>Bug saved (#${r?.n ?? "?"})</b>: ${esc(text)}</p><p style="opacity:.7">Thank you. It went to the findings file, not to the DM.</p>`,
      flags: { world: { malusDM: true, malusBug: r?.n ?? true } },
    });
    ui.notifications.info(`Bug saved (#${r?.n ?? "?"}).`);
  } catch {
    ui.notifications.warn("The bug wasn't saved: the DM bridge isn't reachable. Use the Start Malus shortcut, or write it down.");
  }
}

export function initBug() {
  Hooks.on("chatMessage", (log, message) => {
    if (!RX.test(String(message ?? "").trim())) return;
    reportBug(String(message).trim().replace(RX, ""));
    return false;
  });
  const register = (cc) => {
    try {
      cc?.register?.({ name: "/bug", module: "malus-narrator", description: "Report something that went wrong (saved for fixing; the DM is not interrupted)",
        icon: "<i class='fas fa-bug'></i>", requiredRole: "NONE",
        callback: (chat, parameters) => { reportBug(parameters); return {}; } });
    } catch (e) { console.warn("Malus DM | /bug not registered with Chat Commander", e); }
  };
  if (game.chatCommands) register(game.chatCommands);
  Hooks.on("chatCommandsReady", register);
  globalThis.MalusBug = { report: reportBug };
  console.log("Malus DM | bug command ready");
}
