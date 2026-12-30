---
name: encumbrance-nan-fix
description: NaN Encumbrance on four sheets, and the tutorial characters' packed bags: cause, fixes, both LIVE and PASSED 12-30
metadata:
  type: project
---

Thread "Build the Book of Grudges" (Opus 5.6), on Dustin's "fix that" (12-27) and "go" (12-29). **LIVE, on the PC 12-30 12:30 AM ET**
(main 57e28889): the 11 items changed and read back, all 15 character sheets and the three sandbox copies show a real load.

**Cause:** WFRP4e 10.1.2 has no default Encumbrance on an item, and one item without it makes the whole load NaN. Its character
creation makes such items for starting trappings that are no compendium entry ("1d10 Matches", "Opinions").

**The fix:**
- `world-changes/2026-12-27-encumbrance-nan.json`: by the Core, a worn Backpack 1, Book 1, the rest 0 (a slung Sling Bag counts as
  worn). Gundrik's stolen goods have no number in the book: counted 0, told to him.
- `malus-narrator/weight.js`: fills the number in on any new item or new character. `sandbox.js` makes the tutorial's Pedlar with one.

**Loads on 12-30:** Gundrik 1.02 of 8, Lambert 2.13 of 6, Miri 3.18 of 5.

**Packed bags: LIVE, PASSED 12-30 8:04 AM ET** (main 3f39225a; his "yes" 12-30 2:03 AM ET, which also covers resolving the thread).
Three of the six ready-made tutorial characters started over their limit, because nothing was packed or marked worn. Now
`characters.json` has `worn` and `in` per item and `sandbox.js` `packMaster` sets them on a new master, and once on the six already
made (flag `tutorialPacked`). `tools/tutorial/check.mjs` adds the load up by the book. All six are under their limit (Anke 2 of 7,
Dorri 2 of 9, Faelan 2 of 6, Lena 0 of 4, Otto 3 of 5, Tilly 2 of 3); Anke and Tilly start with their armour on. World backup before it:
`J:\Malus Backups\malus-world-change\malus-20261230-130401`. PC test: `node dm-kit/build-test/tutorial/test-bags.mjs` (`--look` reads only).

**Learned:** worn is `system.equipped.value` on every kind of item in 10.1.2 (`worn` is null on all, armour and bags too). On the PC
`dm-kit` is a link, so a script there that imports `../../../tools/...` crashes: use `import(pathToFileURL(path.resolve("tools/..")).href)`;
`tools/test/lint.test.mjs` refuses the other form.

Related: [[book-of-grudges-build]], [[tutorial-adventure-design]], [[pc-step]]
