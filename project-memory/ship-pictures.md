---
name: ship-pictures
description: Big ships from above: four deck maps LIVE, 18 ChatGPT ship pictures half done, how both work
metadata:
  type: project
---

Dustin 12-26 9:56 PM ET, thread "Build driven vehicles Build 3 (river boats)": "find ship pictures, base it off man o war" (Games
Workshop's 1993 sea battle game).

**1. Decks to fight on. LIVE 12-27 (main 323bf74, marks mended 67b57b7, 5c6e2d2); test-sea-map 68/0 on the PC.** He typed "yes download the free
ships" (don't re-ask), message `cmsg_01KARzM13gEMfH6PzGapfBBVFSBDNvZnURa7MkJ5xAgdz7`. Limithron's free galleon, galley, tartane, longship lie in
`B:\Malus\FoundryVTT\Data\assets\ship-maps\limithron` (12 pictures, never in the repo). In `map-catalogue.json` as `ship-galleon`, `ship-galley`,
`ship-tartane`, `ship-longship`: a map that is a picture alone, its walls and doors in its marks (`marks.walls`). `sail {op: "board"}`
names the deck nearest to each ship (`deckOf`, sail-engine.js). Decks are drawn side by side: a deck below is opened as a second place.
The marks can only be judged over the full-size picture on the PC; the screenshots are too small.

**2. The ships themselves, from above, for a map (a harbour, a beach).** His idea: "i could just have chatgpt generate them", "cant you
talk to chatgpt yourself", "be sure to include that its warhammer man o war". **"Yes, save the ship pictures and move them to B"**
(don't re-ask), `cmsg_01KARzM13gEMfH6PzGapfBBVRLV2QQTixAsoNsWaf8V5xw`. His ChatGPT chat "Create Galleon Token Image", top-down, bow up,
1024x1536, transparent. 16 of 18 made; skip the chat's first Greatship; the Tilean Caravel came bow DOWN, redo; the Indic Dhow was sent, not
seen; the Cathayan Gem Ship is typed, not sent. None saved. PAUSED 12-26 11:07 PM: the Chrome window kept popping up over his movie; go on
when he says it is over. Lesson: before a long job in his Chrome, tell him the window will come up.
- Code CODED on branch `claude/project-thread-8stt0v` (d39b675), NOT on main: it points tokens at files that must lie on B: first.
  `ship-token.js` (18 ships, true lengths, `facing`, turns when dragged). Its `wide` numbers are guesses until measured.
- Next: finish the pictures, save them, then on the PC `ship-pictures.mjs --take <ships in the order saved> --move`, `--cut`; put the
  printed widths into `SHIPS`; push; `test-ship-pictures.mjs`, then test-sea-map, test-big-ship, test-boats. All in `dm-kit/build-test/sailing/`.
- Lengths in yards: Sea of Claws' Size column and the Dwarf book's Length, not the crew column beside it (misread once).

**Not bought, for later:** Limithron's paid packs ($5.99 each, shop.limithron.com): Galley pack (Dwarf and Elf looks), Galleon pack. Free,
CC BY-NC 4.0: 2minutetabletop.com. Sheets exist for Empire, Bretonnia, Norse, Tilea, Araby, Ind, Cathay and Dwarf ships; none for Elves,
Orcs, Chaos, Skaven, Undead.

Related: [[vehicles-b3-build]], [[sailing-build]], [[pc-session-approval]]
