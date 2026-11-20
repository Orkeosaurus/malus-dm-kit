---
name: handouts-design
description: Design "handouts the DM hands over, and players hold, read and pass" (2026-11-20) - handouts already existed; round 1 DECIDED ("recc" to all six), round 2 asked; brief project-files/briefs/handouts.md, three builds, NOT built
metadata:
  type: project
  modified: 2026-11-20T10:33:39.823Z
---

Thread "Give players handouts from the DM" (design, Fable, 2026-11-20). Dustin picked "player handouts" from a coordinator idea list ("work on 1 and 2"; idea 1, the recap, is the thread "Add a 'previously on' session recap", brief `session-opening.md`, its recap field is `previously`).

**Handouts ALREADY EXIST** (built 2026-11-17; recaps are handouts since 11-18): the DM writes `dm-kit/handouts/<id>.json`, `bridge.py` serves it, `malus-narrator/handouts.js` makes a journal only the named players can open and pops it up. One campaign handout: `miri-wanted-poster`. So this design improves them. Brief: `project-files/briefs/handouts.md`.

**Round 1: DECIDED (Dustin, 2026-11-20 10:33 UTC / 5:33 AM ET, "recc" to all six; don't re-ask).**
1. A catalogue of every owned module's handout art, made by code; the book's own handout is given unchanged, the DM writes its own only when the book has none.
2. Papers are prepared hidden (no journal exists until handed over) and handed over by a line in the DM's reply (`> Handout for <PC>: <id>`, `> Handout shown to <who>: <id>`, `> Handout gone: <id>, <how>`), so they appear with the words and cost no tool call in play.
3. Each paper has one holder (a PC or nobody) and its readers; a reader's player can always reopen it; a paper that is gone says "no longer in your hands".
4. The holder's player gets "Show to..." and "Give to..." buttons; no DM turn; the DM is told in its digest.
5. Reading by the book (Core p. 142): only a PC with Read/Write reads, and only languages they know; others see script. Polyglot does it (span `polyglot-journal`); the other choice ("everyone reads everything") was turned down.
6. A paper can carry a private note per PC ("What <PC> noticed") that only that player sees.

**Round 2: ASKED 2026-11-20 10:34 UTC, answer pending when this was written** (7 fold other PCs' papers on the Gamemaster window like whispers; 8 private chat line with Open plus `/papers`; 9 more looks: scrap, printed bill, ledger, book page, seals, no generated art; 10 map handouts cut from owned region maps, kept on the PC only; 11 any paper pinned on a battle map; 12 "Read it to me" button, voice on that player's computer only; 13 three builds in order). Left out unless he says otherwise: a paper as an item on the sheet; players writing their own papers.

**Facts found (PC, 2026-11-20):**
- Book handout art: `modules/wfrp4e-eis/assets/handouts/handout-1..11.webp` + `purple-hand.webp`; `modules/wfrp4e-middenheim/assets/handouts/` has `gotthards-note`, `guild-license`, `nikse-letter`, `rudolf-wanted`. Core and Sea of Claws have no handouts folder; WoM, Up in Arms, Dwarfs, Tribes, Zoo not looked at.
- Polyglot 2.10.4 (verified v14): WFRP4e literacy = the talent named by its setting "Read/Write Talent"; journal text in `<span class="polyglot-journal" data-language="x">` is scrambled for a viewer who is not GM, not owner and not literate in x. `common-tongue.js` already adds the common and native tongue to a literate PC's written languages.
- Fonts on the PC: the WFRP4e system ships Caslon Antique, Adobe Caslon, Lusitana (print); Polyglot ships Olde English; no handwriting font, so a handwritten look needs open-licence fonts added to the module.
- Gundrik has Read/Write; Miri and Lambert not checked (the build checks).
- Today a handout pops up within 4 s of the file being written, mid-turn, before the DM's reply is delivered; and the Gamemaster window can open every handout.

Related: [[table-extras-design]], [[private-whispers]], [[dm-in-chat-design]], [[campaign-memory-design]]
