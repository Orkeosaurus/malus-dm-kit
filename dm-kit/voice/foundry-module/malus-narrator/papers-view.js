// Malus Narrator: what a window decides about a paper (issue #28 Build 1; brief project-files/briefs/handouts.md).
// Pure: no Foundry here, so tools/test/papers-view.test.mjs can run it. handouts.js uses it.
//   - who still has to be told: a reader whose paper went up to them again since the window last told them;
//   - the "where it is" line each viewer sees on the open paper;
//   - the cover on a Gamemaster window (never the hidden Claude login) for a paper not for the PC played there;
//   - the private "You receive" line.
// Build 2 (parts G to J): the paper's language and who can read it (Core p. 142, through Polyglot), the writing put in
// Polyglot's journal spans, the Show and Give buttons' rules, /papers and the DM Helper's status line.
const lc = (s) => String(s ?? "").trim().toLowerCase();
export const first = (s) => String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim().split(/\s+/)[0] ?? "";
const same = (a, b) => !!first(a) && lc(first(a)) === lc(first(b));

// The readers who must be told now: a DM's line has put the paper up to them (t) since the window last told them
// (told: {pc: t}). An old file's "for" names (t 0) are shown the old way (shownTo), not here.
export const toTell = (readers, told) => (readers ?? []).filter((r) => r?.t && (told ?? {})[r.pc] !== r.t);

// The line at the top of the open paper, for the viewer playing viewerPC (a first name, or null). None for a paper
// that never had a holder (a bill on a wall) or one that is not a paper (a recap, an old file with no holder).
export function whereLine(paper, viewerPC) {
  if (!paper) return null;
  if (paper.holder) return same(paper.holder, viewerPC) ? "In your hands" : `In ${first(paper.holder)}'s hands`;
  if (paper.gone && paper.held) return `No longer in the party's hands: ${paper.gone}`;
  return null;
}

// The cover on a GM login: the text over a paper this window must not show by itself, or null.
//   gm: the viewer is a GM login; claude: it is the hidden Claude login (it works, it plays nobody);
//   gmPC: the PC played from this window (a name, or null); readers: the paper's reader names;
//   party: every PC of the party (names); all: a paper for everyone (a recap); notPaper: "People you've met" and the like.
export function coverText({ gm, claude, gmPC, readers, party, all, notPaper }) {
  if (!gm || claude || all || notPaper) return null;
  const names = (readers ?? []).map(first).filter(Boolean);
  if (gmPC && names.some((n) => same(n, gmPC))) return null;
  const pcs = (party ?? []).map(first).filter(Boolean);
  if (pcs.length && pcs.every((p) => names.some((n) => same(n, p)))) return null;      // the whole party has read it
  const list = [...new Set(names)];
  if (!list.length) return "Not handed to anyone yet.";
  return `For ${list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list.at(-1) : list[0]} only.`;
}

// The private chat line a reader gets when a paper goes up to them.
//   how: "handed by the DM", "shown by the DM", "given by Miri", "shown by Miri".
export function receiveText(how, title) {
  const by = /^(given|shown) by (?!the DM)(.+)$/i.exec(String(how ?? "").trim());
  if (by) return `${first(by[2])} ${/^given/i.test(by[1]) ? "gives" : "shows"} you: ${title}`;
  return `${/handed|given/i.test(how ?? "") ? "You receive" : "You are shown"}: ${title}`;
}

// ---------- Build 2, part G: reading by the book ----------
const plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

// The Polyglot language a paper is written in: {key, label} or null for no reading rule. want: the file's "language"
// (a name or Polyglot key; "plain" means none); languages: Polyglot's {key: {label}}; common: the common tongue's key;
// recap: the paper is a recap (folder "Recaps"), plain unless it names a language. A name Polyglot does not list is
// kept as written (unknown: true): nobody's sheet has it, so only the GM reads it.
export function languageKey(want, { languages = {}, common = "", recap = false } = {}) {
  const w = String(want ?? "").trim();
  if (/^plain$/i.test(w) || (!w && recap)) return null;
  const name = w || common;
  if (!name) return null;
  const hit = Object.keys(languages).find((k) => k === name) ?? Object.keys(languages).find((k) => plain(k) === plain(name))
    ?? Object.keys(languages).find((k) => plain(languages[k]?.label) === plain(name));
  if (hit) return { key: hit, label: String(languages[hit]?.label || hit[0].toUpperCase() + hit.slice(1)) };
  return { key: plain(name), label: name[0].toUpperCase() + name.slice(1), unknown: true };
}

// May this viewer read writing in that language? GM logins read everything (as Polyglot has it); a player reads it when
// their PC is literate in it (literate: Polyglot's literate set for that viewer). No language: no rule.
export function canRead({ gm, key, literate }) {
  if (gm || !key) return true;
  return !!literate && (typeof literate.has === "function" ? literate.has(key) : [].concat(literate).includes(key));
}

export const unreadText = (label) => `You can't read this. Someone who reads ${label} could.`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1<i>$2</i>");
// One run of text in Polyglot's journal span (a span cannot hold a paragraph), or plain when key is empty.
export const spanned = (t, key) => key ? `<span class="polyglot-journal" data-language="${esc(key)}">${inline(t)}</span>` : inline(t);
// A paper's writing as HTML: a blank line starts a paragraph, a line break stays one, *italic*, **bold**; each line its
// own span in the paper's language, so Polyglot shows script to a viewer who cannot read it.
export const writing = (text, key) => String(text ?? "").split(/\n{2,}/).map((p) =>
  `<p>${p.split("\n").map((l) => spanned(l, key)).join("<br>")}</p>`).join("");

// ---------- Build 2, part H: what one reader noticed ----------
export const noteName = (pc) => `What ${first(pc)} noticed`;
// On a Gamemaster login, another PC's note is folded like a covered paper (the PC played there sees their own).
export const noteFolded = ({ gm, claude, gmPC, notePC }) => !!gm && !claude && !(gmPC && same(gmPC, notePC));

// ---------- Build 2, part I: Show to... and Give to... ----------
// The buttons are drawn for the viewer whose PC holds the paper (not gone), never on the hidden Claude login.
export const canPass = ({ claude, viewerPC, holder, gone }) => !claude && !!holder && !gone && same(holder, viewerPC);
// Whom the holder may show or give it to: the other PCs of the party (first names, once each).
export const passTargets = (party, holder) => [...new Set((party ?? []).map(first).filter(Boolean))].filter((n) => !same(n, holder));
export const giveAsk = (pc) => `Give it to ${first(pc)}? You will no longer hold it.`;

// ---------- Build 2, part J: /papers and the DM Helper's status ----------
// papers: [{id, title, holder, gone, readers, sandbox}] from the journals' flags. The viewer's PC's papers: the ones in
// their hands, and the ones they have read before; only the table the viewer is at (sandbox or not).
export function papersOf(papers, viewerPC, sandbox = false) {
  const mine = (papers ?? []).filter((p) => !!p.sandbox === !!sandbox);
  const held = mine.filter((p) => p.holder && !p.gone && same(p.holder, viewerPC));
  const read = mine.filter((p) => !held.includes(p) && (p.readers ?? []).some((r) => same(r, viewerPC)));
  return { held, read };
}

// One line for status: who holds which papers now, or null when nobody holds any.
export function statusLine(papers, sandbox = false) {
  const by = new Map();
  for (const p of (papers ?? []).filter((x) => !!x.sandbox === !!sandbox && x.holder && !x.gone)) {
    const k = first(p.holder);
    by.set(k, [...(by.get(k) ?? []), p.title]);
  }
  if (!by.size) return null;
  return "Papers: " + [...by].map(([pc, ts]) => `${pc} holds ${ts.length}: ${ts.map((t) => `"${t}"`).join(", ")}`).join("; ") + ".";
}

