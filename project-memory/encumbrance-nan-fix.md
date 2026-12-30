---
name: encumbrance-nan-fix
description: NaN Encumbrance on four sheets: cause and fix, LIVE 12-30; three tutorial sheets start over their limit
metadata:
  type: project
---

Thread "Build the Book of Grudges" (Opus 5.6), on Dustin's "fix that" (12-27) and "go" (12-29). **LIVE, on the PC 12-30 12:30 AM ET**
(main 57e28889): the 11 items changed and read back, all 15 character sheets and the three sandbox copies show a real load. Two
checks of the test script failed on its own wording ("5" against WFRP4e's "5.00"; the numbers were right); mended after, not run again.

**Cause:** WFRP4e 10.1.2 has no default Encumbrance on an item, and one item without it makes the whole load NaN. Its character
creation makes such items for starting trappings that are no compendium entry ("1d10 Matches", "Opinions").

**The fix:**
- `world-changes/2026-12-27-encumbrance-nan.json`: by the Core, a worn Backpack 1, Book 1, the rest 0 (a slung Sling Bag counts as
  worn). Gundrik's stolen goods have no number in the book: counted 0, told to him.
- `malus-narrator/weight.js`: fills the number in on any new item or new character. `sandbox.js` makes the tutorial's Pedlar with one.

**Loads now:** Gundrik 1.02 of 8, Lambert 2.13 of 6, Miri 3.18 of 5, Otto Lindner 9.09 of 5.

**Found, asked of him 12-30, not started:** three ready-made tutorial characters start over their limit (Otto 9.09 of 5, Tilly 6.04
of 3, Faelan 6.09 of 6), because nothing is packed in their bags or marked worn. By the Core what is in a bag does not count and
worn things count one less. The fix would be in `dm-kit/sandbox/tutorial/characters.json`, `sandbox.js` and a world change file.

Related: [[book-of-grudges-build]], [[tutorial-adventure-design]], [[pc-step]]
