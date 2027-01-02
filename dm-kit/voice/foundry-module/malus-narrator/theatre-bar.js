// Malus Narrator: what Theatre Inserts may put on its bar (#227, brief project-files/briefs/fights-without-players.md).
// Theatre (read at 3.3.0) shows a person's words big across the map: on its narrator bar while Narrator Mode is on (Alt+N), or in the
// text box of the insert they speak as. Its createChatMessage hook takes the NEXT message of that user for those words, whatever it is:
// WFRP4e's private note to the Gamemaster about an Infected wound went across the screen, with its link written out as
// "@UUID[Compendium. ...]{Festering Wound}". Foundry hands a whisper to every window, so a player's could show it too. So here, on
// every window:
//   - a whisper, and a post no person typed (made-by.js, chat-kind.js), never reaches that hook;
//   - a line that does reach it has its links by their names: "gain a Festering Wound".
// Theatre's own files stay as they are: its hook is found among Foundry's (Hooks.events) and stood in front of. The chat is untouched.
// Tests: tools/test/theatre-bar.test.mjs; in Foundry: dm-kit/build-test/fights-without-players/test-theatre-bar.mjs.
import { byOf } from "./made-by.js";
import { machinePost } from "./chat-kind.js";

const MODULE = "theatre";
// Is this message kept off the bar? Who it speaks as says nothing here: Theatre has just written "Narrator" there itself
export const offBar = (msg) => (msg?.whisper?.length ?? 0) > 0
  || (byOf(msg) !== "typed" && machinePost({ flags: msg?.flags, type: msg?.type }, null));

// "@UUID[Actor.x]{Kurt}" -> "Kurt"; with no name written, the document's own; "@Condition[Ablaze 2]" -> "Ablaze 2"
const LINK = /@[A-Za-z0-9]+\[([^\]]*)\](?:\{([^}]*)\})?/g, WORDS = /^\p{L}[\p{L} ()'-]*\d*$/u, ID = /^[A-Za-z0-9]{16}$/;
const named = (id) => { try { return globalThis.fromUuidSync?.(id)?.name ?? ""; } catch { return ""; } };
const html = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");   // Theatre reads the content as HTML
export const linksByName = (text, nameOf = named) => String(text ?? "").replace(LINK, (_all, id, label) =>
  label?.trim() || html(nameOf(id)) || (WORDS.test(id) && !ID.test(id) ? id : "something"));

// The message as Theatre gets it: itself, or one that reads the same but for its words
function asShown(msg) {
  const was = String(msg.content ?? ""), now = linksByName(was);
  return now === was ? msg : new Proxy({}, { get: (_t, k) => (k === "content" ? now : msg[k]) });
}
// Theatre's hook among those of this event is the one that reads who is typing. -> how many were found and stood in front of
export function standBefore(events = globalThis.Hooks?.events) {
  let n = 0;
  for (const entry of events?.createChatMessage ?? []) {
    const fn = entry?.fn;
    if (typeof fn !== "function" || !/\busersTyping\b/.test(Function.prototype.toString.call(fn))) continue;
    entry.fn = function (msg, ...rest) {
      try { if (offBar(msg)) return undefined; msg = asShown(msg); } catch (e) { console.warn("Malus DM | Theatre's bar", e); }
      return fn.call(this, msg, ...rest);
    };
    n++;
  }
  return n;
}
export function initTheatreBar() {
  if (!globalThis.game?.modules?.get?.(MODULE)?.active) return;
  const found = standBefore();
  globalThis.MalusTheatreBar = { build: "theatre-bar #227 2027-01-02", found, offBar, linksByName };
  if (!found) console.warn("Malus DM | Theatre Inserts' chat hook was not found: a private note may show on its bar (#227)");
}
