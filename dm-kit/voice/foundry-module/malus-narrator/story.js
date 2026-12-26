// Malus Narrator: one DM reply as the chat messages the table reads (issue #25, Build 1, brief
// project-files/briefs/dm-in-chat.md, "Build 1: the DM speaks in chat, and each listener plays the voice").
// The bridge cuts a reply into beats (dm-kit/panel/beats.py: speaker, text, say, para, rules); here a paragraph of
// narration becomes one message from the DM, each tagged NPC line ({Otto} "...") its own message under the NPC's name,
// and "> " lines sit small under their paragraph. Machine lines (> Combat:, > Table:, > Fight:, > Attack:, > Damage:, > Heal:,
// > Do:, > Desk:, and magic's > Cast:, > Channel:, > Pray:, #93) are never shown, and "> (OOC)" answers keep their own route (panel.js posts them). Each message names
// the voice clips of its beats (<clip>-b<n>.mp3 in Data\malus-narrator), which every listener plays (voice-queue.js).
// Pure, no Foundry: chat-story.js posts and plays. Test: tools/test/story.test.mjs.

const MACHINE = /^\s*\**\s*(?:Combat|Table|Fight|Attack|Damage|Heal|Cast|Channel|Pray|Do|Desk)\s*\**\s*:/i;
const OOC = /^\s*\(OOC\)/i;

const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1<i>$2</i>")
  .replace(/\{([^{}\/]{1,60})(?:\/[a-z]*)?\}/gi, "<b>$1</b>");
const rulesHtml = (lines) => lines.map((l) => `<div class="mdm-chat-rules">${inline(l)}</div>`).join("");
const shownRules = (rules) => String(rules ?? "").split("\n").map((l) => l.trim())
  .filter((l) => l && !MACHINE.test(l) && !OOC.test(l));
// the name the DM wrote in the voice tag ({Udo Brenner/m} "..."), which finds the NPC's token
const tagName = (say) => /^\s*\{([^{}\/]{1,60})/.exec(String(say ?? ""))?.[1]?.trim() ?? null;

export const dmName = (mode) => (mode === "tutorial" ? "The DM (Sandbox)" : "The DM");

// does beat i of this entry have a clip? entry.voiced, when the bridge gives it, lists them; else every beat with words
const voicedTest = (entry) => {
  const voiced = Array.isArray(entry.voiced) ? new Set(entry.voiced) : null;
  return (b, i) => (voiced ? voiced.has(i) : !!String(b?.say ?? "").trim());
};

// the clip files of a /state history entry, in Data (malus-narrator/...): a DM reply's voiced beats, an opening's one clip
export function entryClips(e) {
  if (!e?.clip) return [];
  if (!Array.isArray(e.beats)) return [`malus-narrator/${e.clip}.mp3`];
  const has = voicedTest(e);
  return e.beats.flatMap((b, i) => (has(b, i) ? [`malus-narrator/${e.clip}-b${i}.mp3`] : []));
}

// [{part, speaker: null | {name, real}, html, clips}] for a DM history entry; nothing for any other entry, nor for the
// gatekeeper's help answers (kind "help"), which are no story.
export function storyMessages(entry) {
  if (!entry || entry.role !== "dm" || entry.kind === "help" || !Array.isArray(entry.beats)) return [];
  const has = voicedTest(entry);
  const out = [];
  let cur = null;
  entry.beats.forEach((b, i) => {
    const text = String(b?.text ?? "").trim();
    const rules = shownRules(b?.rules);
    const clip = has(b, i) ? `${entry.clip}-b${i}` : null;
    const npc = !!b?.speaker;
    const joins = cur && !npc && !cur.npc && !cur.closed && b.para !== undefined && b.para === cur.para;
    if (!text) {                                   // rules lines alone: under the message before them
      if (!cur) out.push(cur = { para: b?.para, npc: false, texts: [], rules: [], clips: [] });
      cur.rules.push(...rules);
      if (clip) cur.clips.push(clip);
      return;
    }
    if (!joins) {
      cur = { para: b?.para, npc, speaker: npc ? { name: String(b.speaker), real: tagName(b.say) ?? String(b.speaker) } : null,
        texts: [], rules: [], clips: [] };
      out.push(cur);
    }
    cur.texts.push(text);
    cur.rules.push(...rules);
    if (clip) cur.clips.push(clip);
    if (npc || rules.length) cur.closed = true;     // an NPC's line, or a paragraph's rules, end the message
  });
  return out.filter((m) => m.texts.length || m.rules.length).map((m, part) => ({
    part, speaker: m.speaker ?? null, clips: m.clips,
    html: (m.texts.length ? `<p>${inline(m.texts.join(" "))}</p>` : "") + rulesHtml(m.rules),
  }));
}

// flags.world for one of those messages: what it is, so nothing forwards it back to the DM, and what to play
export const storyFlags = (entry, msg, { mode, index }) => ({
  malusDM: { kind: "story", mode, reply: index, clip: entry.clip, part: msg.part, clips: msg.clips },
});

// The token an NPC's line is spoken by, on the players' scenes ([{id, tokens: [{id, name, actorName}]}], the scene they
// look at first): one whose shown name is the speaker's, else one whose name or actor's name is the name the DM wrote.
// alias is the token's shown name (a stranger stays "Hooded man"). null: no token, the line goes under the name alone.
export function speakerToken(scenes, speaker) {
  const eq = (a, b) => !!a && !!b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  for (const test of [(t) => eq(t.name, speaker?.name), (t) => eq(t.name, speaker?.real) || eq(t.actorName, speaker?.real)]) {
    for (const s of scenes ?? []) {
      const t = (s.tokens ?? []).find(test);
      if (t) return { scene: s.id, token: t.id, alias: t.name };
    }
  }
  return null;
}

// The DM replies, and the lines that the DM has stopped (dm-stopped.js, #137), of a /state history (starting at index `since`) still to post: not posted yet (by clip), and on the
// first read after the window loads (fresh) only those of the last two minutes, so a reload never posts old ones again.
// nowSec in the bridge's seconds.
export const FRESH_S = 120;
export function toPost(history, since, posted, nowSec, { fresh = true } = {}) {
  return (history ?? []).map((entry, i) => ({ entry, index: since + i }))
    .filter(({ entry: e }) => (e?.role === "dm" || e?.stop) && e.clip && !posted.has(e.clip) && (!fresh || nowSec - (e.t ?? 0) <= FRESH_S));
}

// The message the Roll buttons go on (Build 2): the newest DM story message of this conversation (mode), by its time.
// messages: any iterable of chat messages ({id, timestamp, flags}). The id, or null.
export function newestStory(messages, mode) {
  let best = null;
  for (const m of messages ?? []) {
    const f = m?.flags?.world?.malusDM;
    if (f?.kind !== "story" || f.mode !== mode) continue;
    if (!best || (m.timestamp ?? 0) >= (best.timestamp ?? 0)) best = m;
  }
  return best?.id ?? null;
}
