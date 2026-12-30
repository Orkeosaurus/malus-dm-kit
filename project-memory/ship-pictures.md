---
name: ship-pictures
description: "Big ships from above and their decks: what is live, what ChatGPT drew, how it works"
metadata:
  type: project
---

Dustin 12-26 9:56 PM ET, thread "Build driven vehicles Build 3 (river boats)": "find ship pictures, base it off man o war" (Games
Workshop's 1993 sea battle game).

**1. Decks to fight on. LIVE 12-27 (main 323bf74, marks mended 67b57b7, 5c6e2d2); test-sea-map 68/0 on the PC.** He typed "yes download the free
ships" (don't re-ask), message `cmsg_01KARzM13gEMfH6PzGapfBBVFSBDNvZnURa7MkJ5xAgdz7`. Limithron's free galleon, galley, tartane, longship lie in
`B:\Malus\FoundryVTT\Data\assets\ship-maps\limithron` (12 pictures, never in the repo). In `map-catalogue.json` as `ship-galleon`, `ship-galley`,
`ship-tartane`, `ship-longship`: a map that is a picture alone, its walls and doors in its marks (`marks.walls`). `sail {op: "board"}`
names each ship's deck (`deckOf`, sail-engine.js). A deck below is opened as a second place.

**2. The ships themselves, from above, for a map (a harbour, a beach), and a deck map for each.** "i could just have chatgpt generate them",
"cant you talk to chatgpt yourself", "be sure to include that its warhammer man o war". **"Yes, save the ship pictures and move them to B"**
(don't re-ask), `cmsg_01KARzM13gEMfH6PzGapfBBVRLV2QQTixAsoNsWaf8V5xw`. All in his ChatGPT chat "Create Galleon Token Image".
- ALL DRAWN 12-27: 29 ships in use (18 with a sheet; "you still need orc, vampire coast, bretonnian, skaven"). A ship without a sheet is cast
  on the nearest hull's (`like` in ship-token.js), and the answer says whose.
- **Bretonnian warships: "floating wooden castles and use catapults"** (his word, though Sea of Claws gives its galleon cannon).
- **"you also need deck plans for every ship so that they can be a map"**, an airship's too: 26 drawings, 27 deck maps, both decks on one
  picture, bow right, plus one sky and one sea. Longship, Greatship, Wargalley, Xebec keep Limithron's. Eleven small ones are drawn longer
  than true (`drawn` in ship-decks.json) so people fit.
- **SAVED OR NOT IS UNKNOWN.** 57 files were saved by a button on the ChatGPT page 12-27 9:50 PM ET (`malus-ship-<ship>.png`,
  `malus-deck-<ship>.png`, `malus-deck-_sea.png`, `_sky.png`). His Chrome's downloads do not land in `C:\Users\daldr\Downloads`; where they go is
  unknown (asked 4 times). `ship-pictures.mjs --find` looks for them. Not found: draw them out of the chat once more (the page's
  cut-out copies died with the PC at 9:55 PM; the shadewraith needs its dark haze cleaned again).
- PC down 12-27 8:18, 8:50 and 9:55 PM ET, five minutes after the save: a file may be full of zero bytes ([[pc-unclean-restarts]]).
  `--find` tells a whole picture from a spoilt one. Power back 12-29 10:20 PM ET.
- One batch in his Chrome stays under 60 s. Chrome jobs pop up over what he watches: warn first.
- Airship JOURNEYS with wind and coal: a build of its own.

**Code on branch `claude/project-thread-8stt0v` (main of 12-29 merged in), all cloud tests pass, NOT on main** (it names files that must lie on B: first):
`ship-token.js` (29 ships, true lengths, widths measured), `deckOf` with a deck per kind, `tools/marks/ship_decks.py` with `ship-decks.json` (every
deck's walls, doors, ways in), guide part `guide/sailing/ship-maps.md`.
**Next, one PC step (~40 min), in its place in [[build-queue]] (before the airship builds; the thread before tells this one):** push to main; `node dm-kit/build-test/sailing/ship-pictures.mjs --find`, `--find --move`, `--cut`,
`--decks` (sheet `malus-man-o-war\raw\_sheet.jpg` and `malus-decks\proofs\` to be looked at); then `test-ship-pictures.mjs` (step 4 opens every
deck), test-sea-map, test-big-ship, test-boats.
Lengths in yards: Sea of Claws' Size column and the Dwarf book's Length, not the crew column beside it (misread once).

**Not bought, for later:** Limithron's paid packs ($5.99 each, shop.limithron.com): Galley pack (Dwarf and Elf looks), Galleon pack. Free,
CC BY-NC 4.0: 2minutetabletop.com. No Sea of Claws sheets for Elves, Orcs, Chaos, Skaven, Undead.

Related: [[vehicles-b3-build]], [[sailing-build]], [[pc-session-approval]]
