// Malus Narrator: the rules clerk (2026-11-18).
// Anyone at the table can ask a rules question, with the panel's "Rules" button or by typing
//   /rules <question>
// in Foundry's chat. The question goes to the bridge's rules clerk (panel\rules_clerk.py: a
// separate Claude on Haiku that can open only the rulebooks), never to the DM, and costs the DM
// no turn. The answer comes back as a chat whisper to the asker only, from "Rules clerk".
// A player's own computer has no bridge: the question goes through the panel's relay to the
// table GM's client, which names the asker from the socket message's sender, never from the text.
// From the gatekeeper (2026-11-21, #35; panel\gate.py): a rules or how-to question typed anywhere at the table may be
// answered here too, and that answer ("public") is posted for everyone, under the asker's name, flagged so the chat
// forward never sends it back to the DM.
import { setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { api } from "./panel.js";
const BRIDGE = "http://127.0.0.1:30777";
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const RX = /^\/rules?\b\s*/i;

let lastAsk = { text: "", t: 0 };
export async function askRules(text) {
  text = String(text ?? "").trim();
  if (!text) { ui.notifications.info("Type a rules question after /rules, for example: /rules how does Fortune work?"); return; }
  if (game.user.name === "Claude") return;
  // Chat Commander and the core chat hook can both see one /rules line: ask once
  if (text === lastAsk.text && Date.now() - lastAsk.t < 2000) return;
  lastAsk = { text, t: Date.now() };
  try {
    const r = await api("/rules", { text, user_id: game.user.id, user: game.user.name });
    if (r?.ok === false) throw new Error(r.error ?? "refused");
    ui.notifications.info("Asked the rules clerk. The answer comes to you alone, in the chat.");
  } catch {
    ui.notifications.warn("The rules clerk isn't reachable: the DM isn't running. Use the Start Malus shortcut.");
  }
}

// ---------- the table GM delivers the answers ----------
export function card(item) {
  const answer = esc(item.answer)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/gm, "$1<i>$2</i>").replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>")
    .replace(/^(.*)$/s, "<p>$1</p>")
    .replace(/(<br>|<p>)(Source:[^<]*)/g, '$1<span class="mrc-source">$2</span>');
  const asked = item.public ? `${esc(item.user)} asked: ` : "";
  return `<div class="malus-rules"><div class="mrc-q"><i class="fas fa-book"></i> ${asked}${esc(item.question)}</div>${answer}</div>`;
}

// The chat message for one answer: a whisper to the asker, or for everyone when the gatekeeper sent the question.
export function rulesMessage(item, to) {
  const flags = { world: { malusDM: true, malusRules: true, ...(item.public ? { kind: "help" } : {}) } };
  if (item.public) return { speaker: { alias: "Rules clerk" }, content: card(item), flags };
  if (!to) return null;
  return { speaker: { alias: "Rules clerk" }, content: card(item), whisper: [to.id], flags };
}

let busy = false;
async function deliver() {
  if (busy || !game.user.isGM || !tableGM()) return;
  busy = true;
  try {
    const r = await fetch(BRIDGE + "/rules-out", { cache: "no-store" });
    const items = r.ok ? (await r.json()).answers ?? [] : [];
    const done = [];
    for (const it of items) {
      const m = rulesMessage(it, game.users.get(it.user_id));
      if (m) await ChatMessage.create(m);                        // none: a private answer whose asker no longer exists
      done.push(it.id);
    }
    if (done.length) await fetch(BRIDGE + "/rules-delivered", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: done }) });
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | rules clerk", e);   // TypeError = bridge not running
  }
  busy = false;
}

export function initRules() {
  // /rules typed in chat: asked on the asker's own client and never posted or sent to the DM
  Hooks.on("chatMessage", (log, message) => {
    if (!RX.test(String(message ?? "").trim())) return;
    askRules(String(message).trim().replace(RX, ""));
    return false;
  });
  const register = (cc) => {
    try {
      cc?.register?.({ name: "/rules", module: "malus-narrator", description: "Ask the rules clerk (only you see the answer)",
        icon: "<i class='fas fa-book'></i>", requiredRole: "NONE",
        callback: (chat, parameters) => { askRules(parameters); return {}; } });
    } catch (e) { console.warn("Malus DM | /rules not registered with Chat Commander", e); }
  };
  if (game.chatCommands) register(game.chatCommands);
  Hooks.on("chatCommandsReady", register);
  setInterval(deliver, 3000);
  const css = document.createElement("style");
  css.textContent = `.malus-rules .mrc-q{font-style:italic;opacity:.8;margin:0 0 4px}.malus-rules p{margin:0 0 4px}
    .malus-rules .mrc-source{display:block;font-size:11px;opacity:.75;margin-top:2px}`;
  document.head.appendChild(css);
  globalThis.MalusRules = { ask: askRules };
  console.log("Malus DM | rules clerk ready");
}
