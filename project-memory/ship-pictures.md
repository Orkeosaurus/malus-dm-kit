---
name: ship-pictures
description: Big ships from above and their decks: what is live, what ChatGPT drew, how it works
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
1024x1536, transparent. All 18 with a sheet made and saved 12-27 evening, but NOT in `C:\Users\daldr\Downloads` (looked): asked him where.
- **"you still need orc, vampire coast, bretonnian, skaven"** (12-27 7:51 PM ET): 12 more made, not saved yet: Bretonnian Galleon (again), Buccaneer, Corsair;
  Orc Hulk, Drillakilla, Bigchukka; Doombringer, Warp-raider, Deathburner; Bloody Reaver, Vampire Coast Galleon, Shadewraith.
  Cast by name they take the nearest hull's sheet of the books (`like` in ship-token.js), and the answer says whose.
- **Bretonnian warships: "floating wooden castles and use catapults"** (his word, though Sea of Claws gives its galleon cannon).
- **"you also need deck plans for every ship so that they can be a map"** (7:54 PM), an airship's too: ChatGPT draws both decks on one picture,
  bow right (Bretonnian galleon, airship, Ironclad, Dreadnought done; Monitor sent 8:19 PM, when the PC stopped answering). Longship,
  Greatship, Wargalley, Xebec keep Limithron's. `tools/marks/ship_decks.py` with `ship-decks.json` lays them on water and writes the
  marks as `deck-<ship>`; the numbers are read off each drawing, so it needs the file. Guide part `guide/sailing/ship-maps.md`.
- Folder access to Downloads and `ship-maps` on B: given by him 12-27 8:00 PM (this thread only).
- One batch in his Chrome must stay under about 60 s, or the tool gives up waiting (the drawing goes on).
- Airship JOURNEYS with wind and coal ("add wind and coal", 7:56 PM): asked for as a build of its own, not this one.
- Code CODED on branch `claude/project-thread-8stt0v` (d39b675), NOT on main: it points tokens at files that must lie on B: first.
  `ship-token.js` (29 ships, true lengths, `facing`, turns when dragged). Its `wide` numbers are guesses until measured.
- Next: the last decks, save all, move to B:, measure (`ship-pictures.mjs --take ... --move`, `--cut`), widths into `SHIPS`, marks into
  `ship-decks.json`, push; `test-ship-pictures.mjs`, then test-sea-map, test-big-ship, test-boats (all in `dm-kit/build-test/sailing/`).
- Lengths in yards: Sea of Claws' Size column and the Dwarf book's Length, not the crew column beside it (misread once).

**Not bought, for later:** Limithron's paid packs ($5.99 each, shop.limithron.com): Galley pack (Dwarf and Elf looks), Galleon pack. Free,
CC BY-NC 4.0: 2minutetabletop.com. Sheets exist for Empire, Bretonnia, Norse, Tilea, Araby, Ind, Cathay and Dwarf ships; none for Elves,
Orcs, Chaos, Skaven, Undead.

Related: [[vehicles-b3-build]], [[sailing-build]], [[pc-session-approval]]
