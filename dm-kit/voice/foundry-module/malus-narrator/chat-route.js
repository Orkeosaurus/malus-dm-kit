// Malus Narrator: what a line typed in Foundry's chat is (issue #25, Build 2, brief project-files/briefs/dm-in-chat.md,
// "Build 2: players type in chat"; Dustin, 2026-11-20, round 1 Q2 and round 2 Q6). Read from what was typed (the
// chatMessage hook), never from the message's style: Foundry sends a line out of character whenever the PC has no
// token on the scene.
//   a plain line      the character speaking or acting: it goes to the DM at once, under the character
//   /ic               a plain line (Foundry's in-character command)
//   /me, /emote, /em  an action, the same way ("Gundrik knocks on the door")
//   (a line wholly in brackets)   table talk, as /ooc: posted out of character, the table GM's forwarder screens it
//   /begin, /new      the panel's Begin and New session buttons
//   anything else     Foundry's and the other commands' (/ooc, /w gm, /roll, /rules, /look, /map, /bug, /ready)
// A login that plays no character here keeps today's chat: its plain lines and /me are table talk.
// Pure, no Foundry: chat-lines.js posts and sends. Test: tools/test/chat-route.test.mjs.

// "(brb)" and "((is Dodge an action?))": the first bracket closes only at the very end
function wholeBrackets(s) {
  if (!s.startsWith("(") || !s.endsWith(")")) return null;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")") { depth--; if (depth === 0 && i < s.length - 1) return null; }
    if (depth < 0) return null;
  }
  if (depth !== 0) return null;
  return s.replace(/^\(+/, "").replace(/\)+$/, "").trim();
}

// raw: the line as typed; pc: the name of the character this login plays here ("" or none: no character)
// -> {kind: "say" | "act" | "ooc", text} | {kind: "begin" | "new"} | null (Foundry's)
export function route(raw, { pc } = {}) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const cmd = /^\/(\w+)(?:\s+([\s\S]*))?$/.exec(s);
  if (cmd) {
    const name = cmd[1].toLowerCase(), rest = (cmd[2] ?? "").trim();
    if (name === "begin" && !rest) return { kind: "begin" };
    if (name === "new" && !rest) return { kind: "new" };
    if (["me", "emote", "em"].includes(name) && rest && pc) return { kind: "act", text: rest };
    if (name === "ic" && rest && pc) return { kind: "say", text: rest };
    return null;
  }
  if (s.startsWith("/")) return null;
  const ooc = wholeBrackets(s);
  if (ooc !== null) return ooc ? { kind: "ooc", text: ooc } : null;
  return pc ? { kind: "say", text: s } : null;
}

const firstName = (s) => String(s ?? "").trim().split(/\s+/)[0];

// The line the DM gets: "[As <PC>, played by <player>] ..." (no "played by" from the Gamemaster window, see
// dm-kit/CLAUDE.md "The player rolls their own tests"); an action is told with the first name; a language other
// than the common tongue is named ("in Khazalid"). A sandbox copy goes by the character's own name.
export function asLine({ who, player, gm = false, text, act = false, language = "" }) {
  const name = String(who ?? "").replace(/\s*\(Tutorial\)$/, "").trim();
  const tags = [`As ${name}`, ...(gm || !player ? [] : [`played by ${player}`]), ...(language ? [`in ${language}`] : [])];
  return `[${tags.join(", ")}] ${act ? `${firstName(name)} ${String(text).trim()}` : String(text).trim()}`;
}
