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
names each ship's deck (`deckOf`, sail-engine.js). A deck below is opened as a second place.

**2. The ships themselves, from above, for a map (a harbour, a beach).** "i could just have chatgpt generate them", "cant you
talk to chatgpt yourself", "be sure to include that its warhammer man o war". **"Yes, save the ship pictures and move them to B"**
(don't re-ask), `cmsg_01KARzM13gEMfH6PzGapfBBVRLV2QQTixAsoNsWaf8V5xw`. All in his ChatGPT chat "Create Galleon Token Image".
- 30 ships drawn (18 with a sheet; "you still need orc, vampire coast, bretonnian, skaven", 12-27, 12 more). A ship without a sheet is cast on
  the nearest hull's (`like` in ship-token.js), and the answer says whose.
- **Bretonnian warships: "floating wooden castles and use catapults"** (his word, though Sea of Claws gives its galleon cannon).
- **"you also need deck plans for every ship so that they can be a map"** (7:54 PM), an airship's too: all 26 drawn 12-27 8:48 PM, both decks on one
  picture, bow right, plus one sky and one sea. Longship, Greatship, Wargalley, Xebec keep Limithron's. To draw once more, broader (3:2
  picture, each plan three times as long as wide): Cog (request typed 8:50 PM, sent or not unknown), Knarr, Dhow, Gunboat, Steam Barge, Carrack, Buccaneer.
- **NOTHING IS SAVED YET.** Download in his Chrome does not reach `C:\Users\daldr\Downloads` (tried again 8:49 PM): asked him which folder, 3 times.
- **PC went down 8:18 and 8:50 PM ET 12-27**: nothing on the PC, Chrome too, until he has answered the memory card ([[pc-unclean-restarts]]).
- Folder access to Downloads and `ship-maps` on B: given by him 12-27 8:00 PM (this thread only).
- One batch in his Chrome stays under 60 s: type the next request while one is drawn, wait 40 s, Return.
- Airship JOURNEYS with wind and coal: a build of its own.

**Code on branch `claude/project-thread-8stt0v` (eb30627), NOT on main** (it names files that must lie on B: first): `ship-token.js` (29 ships,
true lengths, `facing`; its `wide` numbers are guesses until measured), `deckOf` with a deck per kind, `tools/marks/ship_decks.py` with
`ship-decks.json` (titles, lengths and words are in; the numbers are read off each drawing: `look` rules the pixels over it), guide part
`guide/sailing/ship-maps.md`. `ship-decks.test.mjs` fails until every deck has its numbers.
**Next:** save all, move to B:, `ship-pictures.mjs --take ... --move`, `--cut`, widths into `SHIPS`; decks `look`, numbers, `draw`, `proof`, `write`; push;
`test-ship-pictures.mjs` (step 4 opens every deck), then test-sea-map, test-big-ship, test-boats.
Lengths in yards: Sea of Claws' Size column and the Dwarf book's Length, not the crew column beside it (misread once).

**Not bought, for later:** Limithron's paid packs ($5.99 each, shop.limithron.com): Galley pack (Dwarf and Elf looks), Galleon pack. Free,
CC BY-NC 4.0: 2minutetabletop.com. Sheets exist for Empire, Bretonnia, Norse, Tilea, Araby, Ind, Cathay and Dwarf ships; none for Elves,
Orcs, Chaos, Skaven, Undead.

Related: [[vehicles-b3-build]], [[sailing-build]], [[pc-session-approval]]
