---
name: dm-clerk-design
description: The DM asks a clerk for rules and lore (#58): Dustin's eight "recc" answers 12-29, brief READY, at the END
metadata:
  type: project
---

Thread "Design a rules and lore clerk for the DM" (Fable, 2026-12-28/29, outage plan item 11, cloud only).
**Brief READY: `project-files/briefs/dm-clerk.md`, spec #58 (ready-for-agent). Nothing built.**

**DECIDED: "Recc to all eight" (card tap, 2026-12-29 10:35 PM ET). Don't re-ask:**
1. A second clerk only for the DM; the players' rules clerk and its 11-17 book list untouched.
2. Rules shelf = every 4e rule page he owns (GM chapter, bestiary, GM screen booklet, errata, module rules, table
   rules). Lore shelf = the books' setting chapters first, then the novels as colour; 2e lore only. NEVER an
   adventure's pages (the adventure loader keeps those) and never the campaign's own records.
3. Build the all-books page library and word search NOW (the part of on-hold #104 Build 2 that needs no local
   model or new drive); code finds pages, Haiku reads them with no tools. Study pass and local model stay on hold.
4. Back comes: 120 words, the page, the deciding sentence quoted; code checks quote and numbers against the page
   and flags a mismatch; the DM can ask for the page; the DM rules. Lore marks each point (book) or (novel).
5. Clerk first for any book or novel look-up; the DM may still read a page itself. GM screen quick reference,
   `table`, search-compendium unchanged.
6. 20 s at most; late = the DM gets the found pages' names and reads one itself.
7. He plays a PC: the MAGI board shows rules questions in full, lore questions as a count only. Rules gaps on
   Check Malus.
8. The PC count of past look-ups is the build's step 0 (read-only); UNDER 2% of the DM's usage he is TOLD BEFORE
   ANY CODE and may drop it; else END of the queue, proof = ~45 written questions with known pages + a practice
   night, then on in sandbox and campaign with an off switch.

**Told to him (guesses, nothing measured):** saving 2 to 6% of the DM's usage; about 5 s an answer. And the limit:
the DM's rule slips were rules it thought it knew ([[rules-index-eval]]), so a clerk does not stop those.

**Facts found (main a672b23):** the DM has Read, Grep, Glob, Edit, Write and the Foundry MCP, no Bash and no
subagents (`bridge_reader.py`), so the door is a DM Helper action that asks the bridge. The usage line counts tools
by name only; which Reads were books is only in Claude Code's transcripts on the PC (the count reads those). The
players' clerk: 15 s median, 24 s at the 90th. A tool-less one-shot Haiku: 2 to 4 s. A macro waited 15 s inside
Foundry's MCP (vote test); 20 s is not proven. fastembed is already on the PC (#114 B3). Guide 121,530 of 128,000.

**Builds (my placing, in the brief):** B1 count + library + rules shelf + the `ask` action; B2 the novels. Named
in the brief as later and HIS to place, not asked: the players' clerk on the same search (#104 decision 9 already
says so; 15 to 24 s down to about 5). When #104 comes off hold its Build 2 starts from this library.

Related: [[table-extras-design]], [[rules-button-design]], [[local-dm-offload-design]], [[guide-lookups-design]],
[[dm-usage-next-cuts]], [[magi-vote-design]], [[build-queue]]
