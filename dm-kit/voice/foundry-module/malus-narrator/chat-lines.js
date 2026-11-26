// Malus Narrator: players type to the DM in Foundry's normal chat (issue #25, Build 2, brief
// project-files/briefs/dm-in-chat.md, "Build 2: players type in chat; rolls on the chat message; the panel becomes a
// strip"). What a typed line is comes from chat-route.js. On the typist's own window:
//   - a character's line (a plain line, /me) is posted in chat under that character (its token's speech bubble comes
//     from bubbles.js, its language from Polyglot), flagged world.malusLine so the table GM's out-of-character forwarder
//     (panel.js) leaves it alone, and goes to the DM at once as "[As <PC>, played by <player>] ..." through the panel's
//     send(), with what the character can see (view.js) and the language when it is not the common tongue;
//   - a line wholly in (brackets) is posted out of character, so the forwarder screens it as table talk (/ooc);
//   - /begin and /new press the panel's Begin and New session.
// The Malus Narrator setting "Play through" (chat, or the old panel) switches all of this off, back to Build 1: the
// panel's log and typing box, and the chat as the out-of-character channel. Until a real session has run on chat.
// The routing itself is pure and tested (tools/test/chat-route.test.mjs); this file is the Foundry glue.
import { route, asLine } from "./chat-route.js";
import { commonTongue } from "./common-tongue.js";

const MOD = "malus-narrator";
export const THROUGH = "playThrough";

export function registerChatSettings() {
  game.settings.register(MOD, THROUGH, {
    name: "Play through",
    hint: "Where the players talk to the DM. Foundry's chat: a plain line is your character, /me an action, (brackets) or /ooc table talk, /w gm private, and the Talk to the DM panel is a small strip. The old panel: type in the panel; the chat is for table talk. For every login; the windows reload.",
    scope: "world", config: true, type: String, default: "chat",
    choices: { chat: "Foundry's chat", panel: "The old panel" },
    requiresReload: true,
  });
}

export function playsThroughChat() {
  try { return game.settings.get(MOD, THROUGH) !== "panel"; } catch { return true; }
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const STYLE = (k) => globalThis.CONST?.CHAT_MESSAGE_STYLES?.[k] ?? { OOC: 1, IC: 2, EMOTE: 3 }[k];

// the language a message went out in (Polyglot's flag), by its name, or "" for the common tongue or no Polyglot
function languageOf(msg) {
  try {
    const key = msg?.getFlag?.("polyglot", "language") ?? msg?.flags?.polyglot?.language;
    if (!key || key === commonTongue()) return "";
    const label = game.polyglot?.provider?.languages?.[key]?.label;
    return String(label || key).replace(/^./, (c) => c.toUpperCase());
  } catch { return ""; }
}

// panel: {pc(): the actor this login plays here, send(text, kind, more), begin(), newSession(), mode()}
export function initChatLines(panel) {
  // for the PC step's test (dm-kit/build-test/dm-in-chat/test-chat-lines.mjs): which way this window plays, and a dry
  // run that records the line the DM would get instead of sending it (no DM turn)
  const T = globalThis.MalusChatLines = { build: "dm-in-chat B2 2026-11-26", through: playsThroughChat() ? "chat" : "panel",
    dryRun: false, sent: [], dry(on = true) { T.dryRun = !!on; T.sent = []; return T.dryRun; } };
  if (!playsThroughChat() || game.user.name === "Claude") return;

  async function speak(r, actor) {
    const speaker = ChatMessage.getSpeaker({ actor });
    const content = r.kind === "act" ? `${esc(speaker.alias ?? actor.name)} ${esc(r.text)}` : esc(r.text).replace(/\n/g, "<br>");
    const msg = await ChatMessage.create({ speaker, style: STYLE(r.kind === "act" ? "EMOTE" : "IC"), content,
      flags: { world: { malusLine: { pc: actor.name, kind: r.kind, mode: panel.mode() } } } });
    const more = { act: r.kind === "act", language: languageOf(msg) };
    if (T.dryRun) { T.sent.push({ line: asLine({ who: actor.name, player: game.user.name, gm: game.user.isGM, text: r.text, ...more }),
      mode: panel.mode(), message: msg?.id ?? null }); return; }
    await panel.send(r.text, "player", more);
  }

  async function aside(r) {   // (brackets): out of character, as /ooc would post it; the forwarder screens it
    await ChatMessage.create({ speaker: { alias: game.user.name }, style: STYLE("OOC"), content: `(${esc(r.text)})` });
  }

  Hooks.on("chatMessage", (log, message) => {
    let r = null;
    try { r = route(message, { pc: panel.pc()?.name ?? "" }); } catch (e) { console.warn("Malus DM | chat line", e); }
    if (!r) return;                                    // Foundry's, or another command's
    const actor = panel.pc();
    const run = r.kind === "begin" ? panel.begin() : r.kind === "new" ? panel.newSession()
      : r.kind === "ooc" ? aside(r) : speak(r, actor);
    Promise.resolve(run).catch((e) => { console.warn("Malus DM | chat line", e); ui.notifications?.warn("That line didn't reach the DM. Try again."); });
    return false;
  });
  const css = document.createElement("style");
  css.textContent = `.mdm-chat-preset{display:flex;flex-direction:column;gap:3px;margin-top:4px}
    .mdm-chat-preset button{background:#6b4a12;color:#ffe9b0;border:1px solid #c9a24a;font-weight:bold;line-height:24px;font-size:13px;text-align:left}`;
  document.head.appendChild(css);
  console.log("Malus DM | chat lines ready (players type to the DM in the chat)");
}
