---
name: players-guide
description: Players' guide to the DM (2026-11-28) - dm-kit/players-guide.md, and the "Players' guide" Foundry journal kept from it by code (LIVE: PC step PASSED 11-28 at a9e9ea9)
metadata:
  type: project
---

Thread "Write a players' guide to the DM" (2026-11-28, from Dustin's list of nine asks). The guide is
`dm-kit/players-guide.md` (first push 71935ab); a copy for reading in project files
`players-guide/players-guide.md`. Generic (no PC, player or plot names), written from what was live
on 2026-11-28: chat lines and commands, rolling, fights by code, papers and journals, maps, table
rules, core rules checked against the Core text (Fortune p. 171 has THREE uses, incl. choosing when
to act at a round's start; the DM kit's price words list only two).

**Journal (Dustin "yes" 11-28):** "Players' guide" in the Journal tab, folder Handouts, Observer for all,
one page per "## " part. malus-narrator `guide-engine.js` (markdown to HTML, page plan) + `guide.js`
(table GM's window, else the active GM, fetches worlds/malus/dm-helper/players-guide.md every minute;
only changed pages written; hand edit put back; empty file never empties it). deploy-map copies the
file. Edit the REPO FILE, never the journal. The engine knows only ###, paragraphs, "- " lists, tables,
bold, italic, code: no links, numbered lists or quotes (the cloud test refuses them). Page keys leave
out the part number, so renumbering keeps pages. Tests: tools/test/guide.test.mjs; PC test
`node dm-kit/build-test/players-guide/test-guide.mjs`. Pushed 8b2fba6, 1830bf9; PC step PASSED 11-28 at a9e9ea9 (all checks, first run; 12 pages, players Dustin (Player), Riki, Sable can open it). Thread closed on his "ok" 11-28.

Gap found while writing: Core p. 160 lets a defender oppose a shot at point blank range; fight.js
offers Defend buttons against a shot only with a shield. Told Dustin; not filed.

Keep the guide in step when a player-facing feature changes (e.g. the square grid, #83, when built;
Advantage tokens #86).

Related: [[table-access]], [[dm-in-chat-design]], [[square-grid-design]], [[handouts-design]]
