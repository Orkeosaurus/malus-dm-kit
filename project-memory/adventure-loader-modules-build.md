---
name: adventure-loader-modules-build
description: Adventure loader Build 2 (#55, module adventures): PASSED and LIVE 2026-12-04 at 6ad8e0b; first part of the bought module adventure loaded; how a module load differs
metadata:
  type: project
---

Thread "Adventure loader Build 2" (Opus), from Dustin's "work on something" 2026-12-03. Brief section 7 and
"Builds" in project-files/briefs/adventure-loader.md; how-to: docs/agents/load-adventure.md "Loading a module
adventure". Design: [[adventure-loader-design]]; Build 1: [[adventure-loader-build]]; Build 3: [[long-books-by-part-build]].

**LIVE, PC step PASSED 2026-12-04 ~04:30 UTC:** module check 24/24 (each module sheet and scene read back by id and
by name), untouched.mjs compare all PASS, table.mjs 20/20. Pack dm-kit/adventures/enemy-in-shadows, part 1 of 9:
5 scenes, 9 cards, 11 module sheets used as they are, 4 scenes on the module's own map, 1 handout paper, quiz 20/20.
Dustin plays in it: tell him counts only, never names (decision 1).

**How a module load differs (build choices, not his):** pack kind "module" + module id; source = the module's
journal text foundry_<module>.txt (find.py reads journals/pages/links); cast `actor.how "module"` with world
{id, name}, no folder; maps `choice "book scene"`, never prepared; scene head `journal: <J> > <Page>`; handout
`how "module"` + book id + prepared paper; checklist wants every actor/scene link in the pack or notUsed.

**Facts found:** the module's scene had NO publisher tokens, so the pack's cast call places its people. Module
documents in the world carry compendiumSource "Scene.<id>"/"Actor.<id>" (from the module's import), not
"Compendium.<module>...", so untouched.mjs's per-kind "module's N" counts undercount; the per-document checks by id
are the proof. The hidden login lost its World CLI pairing when its browser restarted; `install.mjs enable`
re-paired it, on Dustin's typed "yes" (the PC refused his card tap alone). The DM bridge a PC session starts can
die when that session ends: Start Malus starts one.

Related: [[build-queue]], [[pc-step]], [[world-cli-build]]
