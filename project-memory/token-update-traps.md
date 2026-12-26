---
name: token-update-traps
description: Foundry 14 + WFRP4e 10.1.2 token and sheet update traps; read before code that moves tokens
metadata:
  type: reference
---

Learned in the six PC runs of driven vehicles Build 1 (12-24, [[vehicles-b1-build]]). All proved on the PC.

- **A covered window sees tokens late.** The Gamemaster window behind another window draws no walk to its end: `td.x`, `td.width`
  and `token.center` stay one move behind. Read `td._source`. Vehicle, mount and skycraft code does; `fight-table.js` `catchUp`
  sets late tokens down before an NPC's attack (the system measures a shot between drawn centers). **Still reading the drawn
  place: `fight-blast.js`, `do.js`, `scene-maker.js` `tokenMid` (a move's start).** `npc.js` (reach, Engaged) reads the stored
  one since #133, where this was one of four causes ([[turn-sheet-engaged-build]]).
- **Foundry's `testCollision` answers one way only** (#133): a wall on whose line the walk starts is left out, one it touches
  at its end counts. For "is a wall between these two", ask from each side to just past the middle (`npc.js` `wallBetween`).
- **The system writes a sheet's size back to its tokens at every update of the sheet** (`checkSize`), so any status or flag on a
  horse makes its token 2 squares wide again.
- **Foundry 14 judges a change of size as a movement:** x, y, elevation, width and height are filled in before `preUpdateToken`
  sees them. To keep a size, return `false` from `preMoveToken` when x and y are unchanged (`vehicle.js` `onPreMove`). The
  cloud's mock (`tools/test/small-foundry.mjs`) does the same now.
- **The Isometric Perspective module (14.0.6) sets every token picture's anchor back to 0.5, 0.5**, on flat maps too, whenever a
  token is made, changed or drawn. A picture that must sit off its middle needs its own `refreshToken` hook after theirs
  (`vehicle.js` `pinPicture`).
- **Changing a character's advances opens the system's Experience dialog** and hangs in a window nobody watches: pass
  `skipExperienceChecks: true`.
- **A Condition coming off fires `updateActiveEffect` first** (written down to 0, then deleted), so code that acts on "Broken was
  updated" acts as it ends (#131 B2: a calmed horse bolted again). Act only when `conditionValue` went up (`vehicle-wreck.js` `grew`).
- **`createEmbeddedDocuments` can hand documents back in another order** than asked: find them by name or type, not by place.
- **New options for each token move:** Foundry writes the move on the options object once, so one object used for two moves of a
  token throws "Cannot redefine property" (#131 B3).
- **A linked sheet is one body for every token of it:** the DM's two skiffs shared their Wounds. What the DM may cast twice is unlinked.
- **A Critical's item changes the sheet by its own effect** (Sea of Claws' "Mast Shattered" sets the sail's Move to 0), and the table's
  row is random: a test takes such items off before its next step.
- **A Gamemaster window coming in takes the table over at once, 25-30 s before it is ready** (12-25): presses in between are lost, and
  a switch set in the login that was the table stays on there. Start a PC test with the windows settled; put switches back in both.
- **`ChatMessage.create` writes the dice down as text in the very `rolls` list it was given** (#132 B3: a ship's hands never bailed a
  drop, since code read `d.total` after the card). Give it a copy: `rolls: [...dice]`. The mocks do it too (`tools/test/chat-dice.mjs`).
- **A test that reloads the hidden login only by one module's build name runs old code of another**: `vehicle-lib.mjs` `LOADED` checks
  vehicles, boats, sailing and fights since 12-26.
- An NPC with no advances in Drive rolls a Drive Test for its Turn's driving too, so a PC test's set dice need one more.
- A sheet put in the Build bin keeps its flags under `buildBin`: find a binned one by its id.
- The Encumbrance penalty on a vehicle is a plain number (28 for -28).

**For PC tests:** reload the Gamemaster window AFTER the deploy (`reload-gm.mjs --if-stale`, then `--check`); it needs one
click from Dustin before sound works again. A narrator file's BUILD string goes up with every fix, or `--check` cannot tell.

Related: [[pc-step]], [[token-stacking-build]], [[fight-desk-start-build]], [[engaged-status-build]]
