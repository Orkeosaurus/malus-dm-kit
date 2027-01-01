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


// ---------- Build 3, part K: looks ----------
export const PRINTED = new Set(["bill", "page", "broadsheet"]);
// The hand a paper is written in: "neat" or "rough" for a letter or a note (a letter neat, a note rough by default);
// none for print and the old looks (chronicle, broadsheet), which keep their own faces.
export function handOf(style, hand) {
  const s = String(style ?? "letter").trim().toLowerCase(), h = String(hand ?? "").trim().toLowerCase();
  if (s !== "letter" && s !== "note") return null;
  return h === "neat" || h === "rough" ? h : s === "note" ? "rough" : "neat";
}
// A wax seal: {wax: red | black | green, icon: a Foundry icon path} or null. A colour alone gets Foundry's castle.
export const SEAL_ICON = "icons/svg/castle.svg";
export function sealOf(seal) {
  const s = String(seal ?? "").trim();
  if (!s) return null;
  if (/^(red|black|green)$/i.test(s)) return { wax: s.toLowerCase(), icon: SEAL_ICON };
  if (/^(icons|systems|modules|worlds)\/\S+\.(svg|webp|png)$/i.test(s)) return { wax: "red", icon: s };
  return null;
}

// ---------- Build 3, part L: a map handout cut from a travel map ----------
// The square to cut from the map's picture (pixels): centred on u ([x, y] per cent), half as wide as hx per cent of the
// picture's width (the paper's "miles"), kept inside the picture and no smaller than 64 pixels.
export function mapBox({ u, hx, imgW, imgH }) {
  const half = Math.max(32, Math.min(Math.abs(Number(hx) || 0) / 100 * imgW, imgW / 2, imgH / 2));
  const side = Math.round(half * 2);
  const cx = Number(u?.[0]) / 100 * imgW, cy = Number(u?.[1]) / 100 * imgH;
  const sx = Math.round(Math.min(Math.max(cx - half, 0), imgW - side)), sy = Math.round(Math.min(Math.max(cy - half, 0), imgH - side));
  return { sx, sy, side };
}
// Where a mark at u (per cent of the picture) falls on the cut piece drawn out pixels wide, or null when outside it.
export function markAt(u, box, { imgW, imgH, out }) {
  const x = (Number(u?.[0]) / 100 * imgW - box.sx) / box.side * out, y = (Number(u?.[1]) / 100 * imgH - box.sy) / box.side * out;
  return x >= 0 && y >= 0 && x <= out && y <= out ? [Math.round(x), Math.round(y)] : null;
}
// The picture's file for a paper and its rev, under the world's own folder (never the DM kit's).
export const mapFile = (id, rev) => `${String(id).replace(/[^\w-]/g, "-")}-${String(rev ?? "0").replace(/[^\w-]/g, "")}.webp`;

// ---------- Build 3, part M: a paper pinned on a map ----------
// The Scene Maker's where answer: its named ways in and spots with their yards, {name (lower case): [x, y]}.
export function spotsOf(whereText) {
  const out = {};
  for (const line of String(whereText ?? "").split("\n")) {
    const m = /^(Ways in|Spots):\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    for (const hit of m[2].matchAll(/([^,;]+?)\s*\[(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\]/g)) {
      out[lc(hit[1])] = [Number(hit[2]), Number(hit[3])];
    }
  }
  return out;
}
// The pin's point on the scene (canvas pixels): at is [x, y] yards from the map's top-left or a spot's name.
// d: {sceneX, sceneY, size, distance} (grid size in pixels and yards per grid square).
export function pinPoint(at, d, spots = {}) {
  const per = (Number(d?.size) || 100) / (Number(d?.distance) || 2);       // pixels per yard
  let yd = Array.isArray(at) ? at.map(Number) : null;
  if (!yd) {
    const k = lc(at), keys = Object.keys(spots);
    const hit = keys.find((n) => n === k) ?? keys.find((n) => n.startsWith(k)) ?? keys.find((n) => n.includes(k));
    if (!hit) return { error: `no spot or way in called "${at}" on that map (${keys.join(", ") || "it has none named"})` };
    yd = spots[hit];
  }
  if (yd.length !== 2 || yd.some((v) => !Number.isFinite(v))) return { error: "the pin needs [x, y] yards" };
  return { x: Math.round((Number(d?.sceneX) || 0) + yd[0] * per), y: Math.round((Number(d?.sceneY) || 0) + yd[1] * per) };
}
export const pinnedLine = (paper) => (paper?.pinned && !paper.holder ? `Pinned up on "${paper.pinScene ?? "the map"}" for anyone to see` : null);

// ---------- Build 3, part N: Read it to me ----------
// The button is drawn for a viewer who can read a text paper: never on a covered or scrambled paper, a picture or a
// map, a recap or a paper for everyone, and never on the hidden Claude login.
export const canHear = ({ claude, hasText, all, covered, readable }) => !claude && !!hasText && !all && !covered && !!readable;

// ---------- slow mail (#183): a player's own letter, and a seal broken on the way ----------
// The Send button is drawn for the PC who holds a letter the DM has not been told about yet (letter: the paper's flag,
// {to, at, asked}).
export const canSend = ({ claude, viewerPC, holder, gone, letter }) => !!letter && !letter.asked && canPass({ claude, viewerPC, holder, gone });
// What anyone holding a paper sees without reading it: its "seen" line, and a seal somebody broke before it came.
export const seenText = (h) => [String(h?.seen ?? "").trim(), h?.broken ? "The seal is broken." : ""].filter(Boolean).join(" ");
// The languages a PC can write in, the common tongue first: [{key, label}]. literate: Polyglot's literate set for the PC, or null
// without Polyglot (no rule then: null). An empty list: this PC cannot write, and someone must set it down for them (Core p. 142).
export function writesIn({ literate, languages = {}, common = "" }) {
  if (!literate) return null;
  const keys = [...literate].filter((k) => languages[k]).sort((a, b) => (b === common) - (a === common) || plain(languages[a]?.label).localeCompare(plain(languages[b]?.label)));
  return keys.map((key) => ({ key, label: String(languages[key]?.label || key) }));
}
