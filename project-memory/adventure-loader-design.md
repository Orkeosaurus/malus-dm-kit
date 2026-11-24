---
name: adventure-loader-design
description: Adventure loader design (2026-11-23): Dustin's thirteen "recc" decisions in short, brief READY, spec #55, NOT built
metadata:
  type: project
  modified: 2026-11-23T09:19:51.045Z
---

Thread "Design the adventure loader" (Fable). Dustin, 2026-11-23: "start adventure loader". **Brief READY:
`project-files/briefs/adventure-loader.md` on main (3ea8caf), spec issue #55, NOT built.** The brief holds
the whole design; read it before building. It and the issue hold no story details (he plays Gundrik).

**Decided ("recc" to both rounds, 1:06 AM and 4:18 AM ET, 2026-11-23; don't re-ask):**
1. A load is a cloud thread on his word "load <adventure>"; it writes an "adventure pack"
   (`dm-kit/adventures/<slug>/`) plus world changes; the PC step puts it in; never the DM at the table.
2. 4e text books first, Foundry module adventures second, the 2e books later.
3. The first load is Night of Blood, into the campaign, as Build 1's proof.
4. Long books: an outline of the whole, full prep a part or two ahead; Check Malus yellow when the next
   part is not loaded; he says "load the next part".
5. A ready map only when it has every feature the events need, else the Scene Maker builds the book's
   layout; maps made ahead in the adventure's own folder.
6. Loaded maps stay empty; the DM puts a place's people in with one `cast` call on arrival.
7. A load adds only extra routes to a clue the book already has (marked ours); campaign ties live in a
   file a load never touches.
8. He sees counts and gaps by kind (a missing book's title, never a story name); machines check (every
   sheet number against the book, a fresh-context recheck, a 20-question quiz with only the pack).
9. A card for everyone with a speaking part or a stat block, not met, nothing about the PCs.
10. Any number of adventures may sit loaded; only a started one is in the reading.
11. A gap only he can settle = a decision card naming the missing book: buy, nearest owned creature for
    that one case, or "can't be run as written" (the default until he answers).
12. Build 1's load half starts on his word (no shared file); its table half goes next after the builds
    now on the PC, because session one needs Night of Blood back. COORDINATOR: place it so.
13. A finished adventure keeps its maps, sheets and cards; clearing out only on his word, into the bin.

Design thread resolved 2026-11-24 on his word ("ok"). The build starts on "start 55".

**Settled, told to him:** he never reviews a load's output (replies and memory give counts only); actors
only from a stat block; nothing GM-only in a Foundry journal; book text out of the repo.

**Builds:** 1 = tools, pack format, table side, Night of Blood (first proves a printed stat block goes on
a sheet through World CLI with no dialog; if not, back to design); 2 = module adventures (after #28 B1);
3 = long books by part. Facts: [[adventure-loader-facts]]. Related: [[build-queue]], [[night-of-blood]]
