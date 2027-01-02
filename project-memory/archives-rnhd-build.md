---
name: archives-rnhd-build
description: Archives of the Empire I-III and Rough Nights modules (1-2): what is on main, what is off, what the PC still owes
---

Dustin 2027-01-02 12:30 AM ET: "I got all the Archives and installed as module also Rough Nights so go ahead and add
them to the game". Import done on the PC by thread "Add the Archives and Rough Nights modules"; repo half = thread
"Teach the DM the Archives books" (branch `claude/project-thread-qevl2v`).

**In the world (1-2):** wfrp4e-archives1, -archives2, -archives3, wfrp4e-rnhd all ON; WFRP4e still 10.1.2. New: 31
journals, 10 scenes, 36 tables, 103 actors, 23 folders. Two scroll tables of Archives II share ids with Winds of
Magic; the world's copies were kept.

**On main (e9755d5, cloud checks passed, no PC step yet):** digests `wfrp4e-archives-1/2/3-digest.md`; library-index.md
(four module rows, what is OFF); one guide line (guide 123,160 of 128,000); rules-manifest.json (three Archives
entries, rules pages only); compendium-index.json with the eight new packs (never commit compendium-details.json);
the six Archives I handout pictures described after a look at each; `premium-module.mjs` (e968b23) answers
warhammer-lib's "Resolve Duplicates" window itself (class `document-resolver`; world's copy kept, named under `sameId`
in the report; `--reimport` takes the module's own). That window was the import's hang. NOT proved on the PC.

**OFF, my cautious default, NOT Dustin's decision (told to him 1-2, his word awaited):** Ogre player characters, star
signs at character creation, commissioning/crafting magical items, the Theatre of War, psychological disorders and
Recuperation, Enterprises, Suits of Steel, Gnome characters (Rough Nights appendix). In use: new careers, weapons,
cults, miracles, Lore of Hedgecraft, gifted animals, magical items as treasure, Ogre hirelings, lore, maps.
The module itself adds a Star Sign step to character creation and a Mass Combat option on scenes; not tried.

**Book text and pictures (cloud copies, never git):** /mnt/project-files/wfrp-library/text/foundry_wfrp4e-archives1/2/3.txt,
-rnhd.txt; loader-index/ (compendium-index, compendium-details, probe); handout-pictures/ (six). Rough Nights' story is
kept from Dustin (he plays it); its PACK is thread "Finish the three adventure packs", leave it.

**Still owed, all need a place in the PC line:**
- Token pictures for the new actors (13, 15, 22, 103): `node tools/premium-module.mjs --dry-run` gives the `looks`
  report (actor and token path); then contact sheets staged with the folder tools, then `named`, `pictures`, `tagged`
  in token-pictures.json (brief token-art-known.md).
- Rebuild the clerk's library on the PC from the new manifest (`rules-clerk/build-rules-library.py`, `--check` first).
- Proof of the Resolve Duplicates answer (next module import, or `--reimport` of Archives II).
- The reload warning "WFRP4eActiveEffectModel must define a changes field", seen once in the hidden login: not traced.
- The kit's tests in Foundry after the import; the modules' own features.

Folder access notes: `C:\Users\daldr\FoundryMCP` cannot be granted (a link); ask for `J:\Malus\FoundryMCP\...`.

Related: [[wfrp-book-library]], [[premium-module-shopping]], [[armies-and-brigands-design]], [[adventure-packs-outage-build]]
