---
name: handouts-design
description: Design "handouts the DM hands over, and players hold, read and pass" (2026-11-20) - handouts already existed; BOTH rounds DECIDED ("recc" to all 13), brief READY TO BUILD, spec issue #28, three builds, NOT built
metadata:
  type: project
  modified: 2026-11-20T10:36:38.688Z
---

Thread "Give players handouts from the DM" (design, Fable, 2026-11-20). Brief: `project-files/briefs/handouts.md`, **READY TO BUILD, NOT built** (spec issue #28, main 08851eb). Facts found: [[handouts-facts]].

**Handouts ALREADY EXISTED** (built 2026-11-17), so this improves them. Old files with `for`/`show`, recaps and "People you've met" keep working.

**Round 1: DECIDED (Dustin, 2026-11-20 5:33 AM ET, "recc" to all six; don't re-ask).**
1. A catalogue of every owned module's handout art; the book's own handout is given unchanged, the DM writes its own only when the book has none.
2. Papers are prepared hidden (no journal until handed over) and handed over by a line in the DM's reply: `> Handout for <PC>: <id>`, `> Handout shown to <who>: <id>`, `> Handout gone: <id>, <how>`.
3. Each paper has one holder (a PC or nobody) and its readers; a reader's player can always reopen it; a gone paper says so.
4. The holder's player gets "Show to..." and "Give to..." buttons; no DM turn; the DM is told in its digest.
5. Reading by the book (Core p. 142): Read/Write and the paper's language, through Polyglot; others see script.
6. A paper can carry a private note per PC that only that player sees.

**Round 2: DECIDED (Dustin, 2026-11-20 5:33 AM ET, a second "recc" 19 s after the questions; don't re-ask).**
7. On the Gamemaster window another PC's paper never pops up and opens covered (Show button).
8. A private chat line with Open when a player gets a paper; `/papers` lists what their PC holds and has read.
9. More looks: scrap, printed bill, ledger page, book page, wax seals; no generated art; two free handwriting fonts.
10. Map handouts cut from an owned region map, ink-sketch look; the picture stays on the PC, never in the repo.
11. Any paper can be pinned on a map; whoever clicks reads it.
12. "Read it to me" button: voice on that player's computer only, writer's voice if cast; never by itself.
13. Build order: Build 1 (book handouts, prepared papers, hand-over line, holder/readers, GM window cover), Build 2 (reading, notes, Show/Give, `/papers`), Build 3 (looks, maps, pins, reading aloud); they join the build queue BEHIND what was already waiting.

Left out, told to him, no objection: a paper as an item on the sheet; players writing their own papers. Shares `bridge.py` and `dm-kit/CLAUDE.md` with other READY briefs. Thread "Add a 'previously on' session recap" (#27) owns the recap part.

Related: [[table-extras-design]], [[private-whispers]], [[dm-in-chat-design]], [[campaign-memory-design]]
