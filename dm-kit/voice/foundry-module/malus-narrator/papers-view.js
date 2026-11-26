// Malus Narrator: what a window decides about a paper (issue #28 Build 1; brief project-files/briefs/handouts.md).
// Pure: no Foundry here, so tools/test/papers-view.test.mjs can run it. handouts.js uses it.
//   - who still has to be told: a reader whose paper went up to them again since the window last told them;
//   - the "where it is" line each viewer sees on the open paper;
//   - the cover on a Gamemaster window (never the hidden Claude login) for a paper not for the PC played there;
//   - the private "You receive" line.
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
export const receiveText = (how, title) => `${/handed/i.test(how ?? "") ? "You receive" : "You are shown"}: ${title}`;

