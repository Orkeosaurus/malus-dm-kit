---
name: ship-pictures
description: "Big ships from above and their decks: LIVE, what ChatGPT drew, how it works"
metadata:
  type: project
---

Dustin 12-26 9:56 PM ET, thread "Build driven vehicles Build 3 (river boats)": "find ship pictures, base it off man o war" (Games
Workshop's 1993 sea battle game). **ALL LIVE, PASSED in Foundry 12-30 3 AM ET (724ffbf to 4452a67).**

**1. Limithron's free decks. LIVE 12-27 (323bf74).** He typed "yes download the free ships" (don't re-ask), message
`cmsg_01KARzM13gEMfH6PzGapfBBVFSBDNvZnURa7MkJ5xAgdz7`. Galleon, galley, tartane, longship in
`B:\Malus\FoundryVTT\Data\assets\ship-maps\limithron` (never in the repo); `ship-galleon`, `ship-galley`, `ship-tartane`, `ship-longship` in
`map-catalogue.json`. `sail {op: "board"}` names each ship's deck (`deckOf`, sail-engine.js). A deck below is a second place.

**2. The ships from above, for a map (a harbour, a beach), and a deck map for each.** "i could just have chatgpt generate them",
"cant you talk to chatgpt yourself", "be sure to include that its warhammer man o war". **"Yes, save the ship pictures and move them to B"**
(don't re-ask), `cmsg_01KARzM13gEMfH6PzGapfBBVRLV2QQTixAsoNsWaf8V5xw`. All in his ChatGPT chat "Create Galleon Token Image".
- 29 ships in use (18 with a sheet; "you still need orc, vampire coast, bretonnian, skaven"). A ship without a sheet is cast on the
  nearest hull's (`like` in ship-token.js), and the answer says whose.
- **Bretonnian warships: "floating wooden castles and use catapults"** (his word, though Sea of Claws gives its galleon cannon).
- **"you also need deck plans for every ship so that they can be a map"**, an airship's too: 26 drawings, 27 deck maps, both decks on one
  picture, bow right, plus one sky and one sea. Longship, Greatship, Wargalley, Xebec keep Limithron's. Eleven small ones are drawn longer
  than true (`drawn` in ship-decks.json) so people fit.
- On B: under `Data\assets\ship-maps`: `malus-man-o-war\<ship>.webp` (sheet `raw\_sheet.jpg`), `malus-decks\<ship>.webp` (marks over each in
  `proofs\`, with the test's screenshots). His Chrome saves to the root of `I:\`, not Downloads.
- One batch in his Chrome stays under 60 s. Chrome jobs pop up over what he watches: warn first.

**Code:** `ship-token.js`, `tools/marks/ship_decks.py` with `ship-decks.json` (walls, doors, ways in; `seam` = a bent line between two plans),
guide part `guide/sailing/ship-maps.md`, `dm-kit/build-test/sailing/ship-pictures.mjs` (`--find`, `--move`, `--cut`, `--decks`; hidden Edge with
`--disable-gpu`, or a game on the same card stops it), `test-ship-pictures.mjs`.
**Learned:** the stacking code (`stack.js`) moves a token off others with `malusStack`: any hook that reads a move must leave that alone.
A gale can ask three Crew Tests in a row: a test waits for the last line since the call, not since the last roll.
**Left, small:** on some decks a person starts on a hatch or grating; boilers and turrets of small steam ships are closed only in a strip on
purpose. His own look: sandbox-night.md, stop 4.
Lengths in yards: Sea of Claws' Size column and the Dwarf book's Length, not the crew column beside it (misread once).

**Not bought, for later:** Limithron's paid packs ($5.99 each, shop.limithron.com): Galley pack (Dwarf and Elf looks), Galleon pack. Free,
CC BY-NC 4.0: 2minutetabletop.com. No Sea of Claws sheets for Elves, Orcs, Chaos, Skaven, Undead.

Related: [[vehicles-b3-build]], [[sailing-build]], [[airship-journeys-build]]
