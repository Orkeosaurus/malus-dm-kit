// Malus Narrator: speech and emote bubbles over the PCs' tokens (thread "Add ready checks and emotes, fix roll
// claiming", 2026-11-20; brief project-files/briefs/ready-check-bubbles-rolls.md part B; Dustin's answers: all
// recommended). Dustin: "If I perform an action or say something, it's hard to convey that to everyone else I'm in a
// call with. Maybe a way to hang a text/emote box above our characters."
// Players speak and act in Foundry's normal chat (thread "Make the DM narrate clearly in normal chat"): a plain line
// in character, /me an action. Foundry's own chat bubbles draw those over the speaker's token. This file adds three
// things, in every window, for what a player character says or does:
//   - a line spoken as the PC (the actor, not a selected token) still gets its bubble over that PC's token on the
//     scene this window is looking at (Foundry draws one only when the message names a token);
//   - a bubble shows about the first 150 characters, cut at a word (the chat keeps the whole line);
//   - when that PC has no token on this window's scene, a small "<PC>: <line>" fades in at the bottom of the screen.
// Each viewer's own "Enable Chat Bubbles" setting (Configure Settings > Core) still decides; whispers, rolls,
// out-of-character lines and NPC lines get nothing extra (NPC bubbles are only cut to length).
// A line spoken in a language this window's player does not know (Polyglot scrambles it in the chat) shows only that
// something was said, in the bubble and at the bottom of the screen alike (#185). A drunk character's line reads slurred
// there as it does in the chat (#182): the words come from drunk-view.js, by each window's own switch.
// Test: tools/test/bubbles.test.mjs; in Foundry dm-kit/build-test/bubbles/test-bubbles.mjs.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { isPC } from "./party.js";

export const MAX = 150;
const STYLE = { OOC: 1, IC: 2, EMOTE: 3 };   // CONST.CHAT_MESSAGE_STYLES in Foundry 12 to 14

// ---------- pure parts (tested in tools/test/bubbles.test.mjs) ----------
export const plain = (html) => String(html ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, " ").trim();

// A bubble's text: the whole line when short, else cut at the last word before `max`, with "…".
export function cutBubble(text, max = MAX) {
  const t = plain(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.-]+$/, "") + "…";
}

// "say", "emote" or null for a chat message, as plain data: {style, whisper, rolls, authorName, pc}.
export function bubbleKind(m) {
  if (!m || m.authorName === "Claude" || m.whisper?.length || m.rolls || !m.pc) return null;
  if (m.style === STYLE.EMOTE) return "emote";
  if (m.style === STYLE.IC) return "say";
  return null;
}

// ---------- a line in another language (#185) ----------
// What a window shows outside the chat for a line its player does not understand. It names no language: whether the
// chat names one is Polyglot's own setting.
export const UNKNOWN = "(says something in a language you don't know)";
const langOf = (msg) => { try { return msg?.getFlag?.("polyglot", "language") ?? msg?.flags?.polyglot?.language ?? ""; } catch { return ""; } };

// Does this window's user understand the message's language? Polyglot's own answer, the one its chat goes by. No
// language on it, a Gamemaster, or no Polyglot: yes, the chat shows it plain too. An answer that fails: no.
export function understood(msg, g = globalThis.game) {
  const lang = langOf(msg);
  const pg = g?.polyglot;
  if (!lang || !pg || g.user?.isGM) return true;
  try {
    if (typeof pg.isLanguageknownOrUnderstood === "function") return !!pg.isLanguageknownOrUnderstood(lang);
    return !!pg.knownLanguages?.has?.(lang);
  } catch (e) { console.warn("Malus DM | could not ask Polyglot about a language", e); return false; }
}

// The message a bubble over this token is drawn from: Foundry hands the bubble only the text, so the last few messages
// are searched for the same words by the same speaker.
function messageOf(token, message) {
  const t = plain(message);
  const last = (game.messages?.contents ?? []).slice(-10).reverse();
  return last.find((m) => (m.speaker?.token ? m.speaker.token === token?.id : !!m.speaker?.actor && m.speaker.actor === token?.actor?.id)
    && plain(m.content) === t) ?? null;
}

// ---------- a drunk character's line (#182) ----------
// The words as this window's chat draws them: slurred, or as typed when the speaker is sober or the switch is off.
const asDrawn = (msg, text) => { try { return globalThis.MalusDrunk?.drawnText?.(msg, text) ?? text; } catch (e) { console.warn("Malus DM | a drunk line's bubble", e); return text; } };
const escaped = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");     // plain words, for a bubble that takes HTML

// ---------- in Foundry ----------
const styleOf = (msg) => msg.style ?? msg.type;      // v12+ style; older worlds wrote it as type
let lineBox = null;

function showLine(who, text, kind) {
  if (!lineBox) {
    const css = document.createElement("style");
    css.textContent = `#malus-lines{position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:90;display:flex;flex-direction:column;
      align-items:center;gap:4px;pointer-events:none;max-width:60vw}
      #malus-lines div{background:#1d1a16e6;color:#eadfc8;border:1px solid #7a6440;border-radius:14px;padding:3px 12px;font-size:14px;
      font-family:var(--font-body, serif);transition:opacity .8s;box-shadow:0 2px 10px #0008}
      #malus-lines div b{color:#f1d79a}#malus-lines div.emote{font-style:italic}`;
    document.head.appendChild(css);
    lineBox = document.createElement("div");
    lineBox.id = "malus-lines";
    document.body.appendChild(lineBox);
  }
  const d = document.createElement("div");
  d.className = kind === "emote" ? "emote" : "";
  d.innerHTML = kind === "emote" ? `<b></b> <span></span>` : `<b></b>: <span></span>`;
  d.querySelector("b").textContent = who;
  d.querySelector("span").textContent = cutBubble(text);
  lineBox.appendChild(d);
  while (lineBox.children.length > 3) lineBox.firstChild.remove();
  setTimeout(() => { d.style.opacity = "0"; }, 7000);
  setTimeout(() => d.remove(), 8000);
  return d;
}

// What this window does with one chat message. Returns what it did, for the build test.
export function handle(msg) {
  try {
    const sp = msg?.speaker ?? {};
    const actor = sp.actor ? game.actors.get(sp.actor) : null;
    const kind = bubbleKind({ style: styleOf(msg), whisper: msg.whisper, rolls: msg.isRoll || msg.rolls?.length > 0,
      authorName: msg.author?.name ?? msg.user?.name, pc: !!actor && isPC(actor) });
    if (!kind) return "none";
    let on = true;
    try { on = game.settings.get("core", "chatBubbles") !== false; } catch {}
    if (!on) return "off";
    const text = understood(msg) ? msg.content : UNKNOWN;
    const here = canvas?.scene?.id;
    if (sp.token && sp.scene === here && canvas.tokens?.get(sp.token)) return "core";     // Foundry draws this one
    const tok = actor.getActiveTokens?.(true)?.find?.((t) => t.scene?.id === here || t.document?.parent?.id === here)
      ?? actor.getActiveTokens?.()?.[0];
    if (tok && canvas.hud?.bubbles) {
      let pan = false;
      try { pan = !!game.settings.get("core", "chatBubblesPan"); } catch {}
      canvas.hud.bubbles.say(tok, text, { cssClasses: kind === "emote" ? ["emote"] : [], pan });
      return "bubble";
    }
    showLine(sp.alias || actor.name.split(/\s+/)[0], text === UNKNOWN ? text : asDrawn(msg, plain(text)), kind);
    return "line";
  } catch (e) { console.warn("Malus DM | bubble failed", e); return "error"; }
}

// every bubble, Foundry's own included, shows a short line, and never one in a language this window's player does not
// know: the chat keeps the whole of it
export function cutBubbles() {
  const C = foundry?.canvas?.animation?.ChatBubbles ?? globalThis.ChatBubbles;
  const proto = C?.prototype;
  if (!proto?.say || proto._malusCut) return !!proto?._malusCut;
  const orig = proto.say;
  proto.say = function (token, message, options) {
    const from = messageOf(token, message);
    if (from && !understood(from)) return orig.call(this, token, UNKNOWN, options);
    const t = plain(message), words = from ? asDrawn(from, t) : t;
    return orig.call(this, token, words !== t || t.length > MAX ? escaped(cutBubble(words)) : message, options);
  };
  proto._malusCut = true;
  return true;
}

export function initBubbles() {
  const cut = cutBubbles();
  Hooks.on("createChatMessage", (msg) => { handle(msg); });
  globalThis.MalusBubbles = { build: "bubbles 2027-01-01", cut, handle, showLine };
  console.log(`Malus DM | bubbles ready${cut ? "" : " (Foundry's ChatBubbles not found: bubbles are not cut to length)"}`);
}
