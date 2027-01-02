---
name: adventure-packs-outage-build
description: Three adventure packs, all in the world and checked 1-2; what the DM does by hand; next-load traps
metadata:
  type: project
---

Outage item 7. First thread 12-28 wrote the packs; thread "Finish the three adventure packs" (on Opus 5.6) finished them.
**Stories kept from Dustin: counts and file names only, never a person, place or event of these books.** In Foundry the
folders "Adventures", "Places" and the modules' own show names from them: he is told not to browse them.

**DONE 1-2 about 4:10 AM ET: LIVE, PC test PASSED (main d79501e).** Packs in `dm-kit/adventures/`, each table test passed:
- `if-looks-could-kill`: whole book, 12 scenes, 10 sheets (every number checked), 3 maps.
- `one-shots-of-the-reikland`: all five parts, 18 scenes, 20 sheets, 9 maps.
- `rough-nights-and-hard-days`: part 1 of 5, 8 scenes, rebuilt as `kind: "module"` on the module he bought: its own 27
  sheets and its own map, none of them changed (compare passed). Our 21 sheets and older map of 1-1 are in the Build bin.
  Parts 2 to 5 load on his "load the next part" (`next-part.mjs`), each about a cloud hour and a short PC step (a guess).
Worlds before it: `J:\Malus Backups\malus-world-builds\malus-20270102-041126-before-adventure-packs`.

**The rooms in Rough Nights go by the module's map, not its text** (the text puts two parties in one room). That map's
picture lists who sleeps where in a corner: walls hide it from tokens, but never show the whole picture to players.

**By hand at the table (gaps, each says what the DM does):** Armour, Etiquette and Spellcaster open a question when put on a
sheet, so they are not on a few sheets; one trait is in no module he owns; one optional Size. Nothing needs Dustin.

**Isometric Perspective (found here, seen on the live canvas):** the module's world switch
(`isometric-perspective.worldIsometricFlag`, on) makes every drawn tile's anchor its middle, on flat maps too. So a tile whose
anchor is its corner is drawn half its size up and left. Our Scene Maker now gives a copied map's tiles by their middle
(`tilesByMiddle`), right either way. Three bought maps are still off (38 tiles, one visible, 37 hidden ones a DM reveals); no
scene is isometric. His card 1-2: switch it off or not. After a change: `tiles.mjs "<scene id>"` on h9ZlLGfW0lZKIG4k,
QcGj1gJ11g6rSAnd, 483HQCjKxqWong3U (in `dm-kit/build-test/adventure-loader/`; the switch itself: `flat-maps.mjs` there).
World CLI's `picture` draws by the stored anchor, not as the canvas does: judge tiles with tiles.mjs.

**Loader, for the next load:** `extra.instead` in cast.json reads a slip of print as what it is; people may share a sheet
(`actorName`). **Never run match.mjs again on `night-of-blood`:** its `extra` carries items the finder now reads itself, so
they would double. Lint again AFTER report.mjs has sealed a pack: before that an edited scene note is let off its 4,096 bytes.
`tools/adventure/compendium-details.json` is never committed. An NPC's armour item is worn as soon as it is on the sheet, so
an Armour trait beside it counts twice. `rooms.mjs <scene id>` prints a module scene's rooms, doors and pins in yards. Two
World CLI reads side by side can drop the hidden login: one at a time.
