// Malus Narrator: every chat message says how it was made (#103, brief project-files/briefs/held-hit-and-fortune-card.md, B1).
// In the window that creates it, each message gets flags["malus-narrator"].by: "typed" when it came from a line a person
// typed (Foundry's chat box: a plain line, /me, /ooc, /w gm; or this module's own post for such a line: chat-lines.js,
// the Private button), "code" for everything else that window makes (a system card such as WFRP4e's "used a Fortune
// point", a macro's post, another module's). whispers.js reads it: a "code" whisper to the GM is never a player's whisper
// turn. No mark at all (a window not reloaded since the push) is read as today.
// How: Foundry's "chatMessage" hook sees every typed line in its own window. It marks the chat data it is handed, and
// remembers the line for TYPED_MS; "preCreateChatMessage" keeps a mark already there, else matches the message to a line
// typed just now, else writes "code". The pure parts are tested in tools/test/made-by.test.mjs; the glue in the PC step.
// Campaign-neutral: no scene, actor or player name in this file.
export const MOD = "malus-narrator";
export const TYPED_MS = 5000;

export const byOf = (msg) => msg?.flags?.[MOD]?.by ?? null;
// flags for a post this module makes for a line a person typed
export const typedFlags = (more = {}) => ({ ...more, [MOD]: { ...(more?.[MOD] ?? {}), by: "typed" } });

const norm = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&")
  .replace(/\s+/g, " ").trim().toLowerCase();

// The index of the line typed just now that this message's content came from, or -1. typed: [{text, at}]. A message
// comes from a typed line when its words are all in that line ("/w gm I run" made "I run").
export function typedMatch(typed, content, now = Date.now(), ms = TYPED_MS) {
  const c = norm(content);
  if (!c) return -1;
  for (let i = (typed?.length ?? 0) - 1; i >= 0; i--) {
    const t = typed[i];
    if (!t || now - Number(t.at) > ms) continue;
    if (norm(t.text).includes(c)) return i;
  }
  return -1;
}

// The mark a message gets as it is made: the one it carries, "typed" for a line typed just now, else "code".
// -> { by, used }: used is the index of the typed line it took (-1 for none), so one line marks one message.
export function markFor({ flags = null, content = "", typed = [], now = Date.now() } = {}) {
  const has = flags?.[MOD]?.by;
  if (has === "typed" || has === "code") return { by: has, used: -1 };
  const i = typedMatch(typed, content, now);
  return i >= 0 ? { by: "typed", used: i } : { by: "code", used: -1 };
}

// What the bridge gets for a player's whisper to the GM (#103 B2): a card code made in their window (the system's "used a
// Fortune point") is a post no person typed, GM only, for the next digest: never a whisper turn. A typed whisper, and
// one with no mark (a window not reloaded), goes as today.
export function whisperBody(msg, author, text, pc, mode) {
  if (byOf(msg) === "code") return { mode, kind: "chat", machine: true, private: true, chat: text, text,
    speaker: String(msg?.speaker?.alias || author?.name || "the game"), author: author?.name };
  return { mode, kind: "whisper", text, from: `${author?.name} (${pc})`, pc };
}

// ---------------------------------------------------------------- the Foundry glue (every login)
export function initMadeBy() {
  const H = globalThis.Hooks;
  if (!H || initMadeBy.done) return;
  initMadeBy.done = true;
  let typed = [];
  H.on("chatMessage", (log, message, chatData) => {
    const now = Date.now();
    typed = [...typed.filter((t) => now - t.at <= TYPED_MS), { text: String(message ?? ""), at: now }].slice(-10);
    try {   // carried into the message where Foundry builds it from this chat data (the PC step shows whether v14 does)
      if (chatData && typeof chatData === "object") {
        chatData.flags ??= {};
        chatData.flags[MOD] = { ...(chatData.flags[MOD] ?? {}), by: "typed" };
      }
    } catch {}
    // never returns false: the other chat hooks (chat-lines.js, the commands) still run
  });
  H.on("preCreateChatMessage", (doc, data, options, userId) => {
    try {
      if (userId && userId !== globalThis.game?.user?.id) return;
      const now = Date.now();
      const flags = doc?.flags ?? data?.flags ?? null;
      const { by, used } = markFor({ flags, content: doc?.content ?? data?.content ?? "", typed, now });
      if (used >= 0) typed = typed.filter((_, i) => i !== used);
      if (flags?.[MOD]?.by === by) return;
      doc.updateSource({ [`flags.${MOD}.by`]: by });
    } catch (e) { console.warn("Malus DM | made-by mark", e); }
  });
  globalThis.MalusMadeBy = { build: "made-by #103 2026-12-11", byOf, typed: () => [...typed] };
}
