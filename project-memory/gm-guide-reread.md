---
name: gm-guide-reread
description: GM guide reread (Core ch. 9 + GM Screen booklet), the tables index, sea voyage and delve procedures - all seventeen answers given 2026-11-28, spec #87, LIVE 2026-12-03, PC step PASSED (5c22048..0ccc848)
metadata:
  type: project
  modified: 2026-11-28T10:52:01.193Z
---

Thread "Review the core GM guide and tables" (design, Fable, 2026-11-28). Dustin: "the big thing is for the DM
to reread the gm guide", "the gatekeeper should also", "review the expansion modules tables as well".
Report (Claude Doc): https://claude.ai/artifact/FXpBdBzZywkR9zQiuzoByz
Brief: `project-files/briefs/gm-guide-reread.md`. Spec #87. BUILT 2026-12-03 (thread "Build the GM guide reread"), pushed 5c22048, fixes 0b5344c, 8b6472f, 0ccc848. PC step PASSED 2026-12-03: 979 unit tests, `dm-kit/build-test/gm-guide-reread/test-gm-guide-reread.mjs` world all PASS, DM turns a-h pass (turn g last run: its first turn rightly stops on light and the Navigation Test before Stage 1, so the test no longer asks for the encounter roll). Waaagh! and Gut Magic miscast tables are rolled by the system itself (system config keys waaagh-miscast, gutmiscast): the index lists them under "never draw". Two DM habits seen in rehearsal, left to Dustin: once narrating a cut tendon before the damage roll; once moving both PCs into a tunnel when only one player spoke.

**What was built:** DM Helper `table {name, roll?, mod?, from?, all?} | {find}` (reads any world or pack table, changes nothing); `dm-kit/digests/tables-index.md` (159 names, every one checked against the world's 226 read from its files 2026-12-03: `dm-kit/build-test/gm-guide-reread/world-tables.json`); "The GM guide in brief" in dm-kit/CLAUDE.md (+4,093 bytes); `procedures/delve.md` (exactly 4 KB) and `sea-voyage.md`; roll desk + fight desk copy 4 bullets each (SECTIONS and their config JSONs). World quirk: the three Underground Tunnel Conditions tables share wfrp4e key `rogue-idol` with the Rogue Idol table, so names beat keys.

**"The GM guide" is two texts:** Core chapter 9 (pp. 258-264) and the 32-page booklet of the GM Screen
(`books/wfrp_gmscreen.txt`). 18 pieces missing from the DM, 7 in part.

**Dustin's answers, "recc" to all fourteen (2026-11-28 5:25 AM ET; don't re-ask):**
1 a short "GM guide in brief" section in dm-kit/CLAUDE.md plus single lines where the DM acts; 2 a tables index
and one DM Helper action (`table`) drawing any table by name; 3 gatekeeper unchanged, roll desk, nudge and fight
desk copy the new lines; 4 party Ambition in session zero, Ambition XP each session (50/500, Core p. 41), a
Dwarf's Grudges by the Dwarf book (25, Blood Grudge 50); 5 Fate/Resilience where a published adventure lists
one, else the DM proposes at an adventure's end and Dustin decides; 6 Doomings show in the world, plainly at 0
Fate; 7 Status in play (a place's Status, a contact per tier, NPCs react to a change); 8 cost of living by hand
weekly, unpaid = -1 Standing, no code; 9 players may add small scenery, never what a book fixes; 10 NPCs strip
Advantage the booklet's ways, a made-up rabble of ten or more may be Swarms, book fights as written; 11 Heroic
Death ON; 12 Ruinous Motivations ON (player's choice, a whisper); 13 Transitional Status OFF; 14 queued next
after the square grid build #83.

**15 to 17, "recc. except 16 write them." (2026-11-28 5:49 AM ET; don't re-ask):** 15 PCs keep the Core
mutation tables, the Enemy in Shadows expanded ones only for mutant NPCs; 16 the build WRITES a sea voyage
procedure (Sea of Claws) and a delve procedure (Dwarf book), text only, `procedures/sea-voyage.md` and
`delve.md` (he chose this over "index lines only"); 17 potion spoilage only for potions brewed in play.

**Kept as he ruled (not gaps):** change a rule, change the plot, "truthfully believe", a cultist in the family,
push Fortune, Group Advantage, pull no punches.

**Finding:** the DM has `execute-macro`, not the chat box, so the Sea of Claws digest's `/table <key>` advice
cannot be followed; the build replaces it.

Related: [[world-roll-tables]], [[build-queue]], [[dm-gm-craft-design]], [[gm-craft-research]], [[gm-screen]]
