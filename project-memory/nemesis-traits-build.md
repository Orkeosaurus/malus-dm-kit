---
name: nemesis-traits-build
description: Nemesis traits #98 Build 1: LIVE, PC step PASSED 2026-12-16 (main 51750e8 to 631e719); what it holds, departures from the brief, what Build 2 needs to know
---

Thread "Build nemesis traits Build 1" (Fable medium). **Build 1 LIVE: PC step PASSED 2026-12-16 at 631e719, pass 4
(49 PASS, 0 FAIL; `node dm-kit/build-test/nemesis/test-nemesis.mjs`, sandbox only, no DM turn, resets the sandbox).**
Main 51750e8, 1f02310, 6be25b1, f154c40, 631e719. Dustin's yes to the PC test: decision card, 12-16 1:35 AM ET.
#98 stays open for Build 2 (Fortune spent by the DM's line in fights and tests; needs #90 B1, which is live).

**What it holds:** `malus-narrator/nemesis-engine.js` (pure rules) and `nemesis.js` (the DM Helper's `nemesis`
action: make, list, get, asset, brutal, known, luck, card, end, forget, clear; `globalThis.MalusNemesis`); record =
flag `world.dmHelperNemeses` on the space's DM Helper journal; dm-helper.js hooks (`offstage add` with `nemesis:`
takes 3 or 4 steps, a step gives Luck in `pass`/`advance`, the calm week's end in `pass`, the `status` line, the
Animosity draw's line); `panel/nemeses.py` + bridge `GET/POST /nemeses` (state-nemeses.json): the leader's line
rides after the NPC cards when a prompt names him or an alias; npc.js turn sheet line; do.json `nemesis` ops
brutal, known, asset; the sandbox build and the stocked reset tell the bridge; guide part
`guide/helper/nemesis.md`; the two digests' stopgap text replaced; sandbox check.json line `dh-nemesis`. The card
marker goes through #96's `POST /rolled`.

**Departures from the brief, told to Dustin 12-16:**
- The rolls are kept in the record on the GM-only DM Helper journal, not in the action log.
- A token is the leader by his own name, his card (`flags.world.malusLook.card`) or a LINKED sheet; an unlinked
  token of a shared stat block is not him (pass 1 showed the base sheet's name would mark every Orc).
- Code holds no book list: for Skarsnik and Gorfang the DM gives the book's list as `traits:`.
- An asset for Unimaginative is refused outright.

**Facts proved on the PC:** the three tables carry `flags.wfrp4e.column` (cunning, brutality, ambition), 8 entries
each; `make`'s `actor` is a WORLD actor's name (a cast token's own name is not one: use the base sheet, "Orc");
Foundry reads a die as `ceil((1 - u) * faces)`, so a test sets `CONFIG.Dice.randomUniform` to `1 - (n - 0.5) / faces`;
moving days posts the calendar's weather line to chat (a "nothing in chat" check must skip it).

**Limits:** `forget`/`clear` leave the card's `rolled: nemesis` line (their answers say so). With NPC cards
switched off the leader's line is not handed. Luck shows on the turn sheet; spending it by line is Build 2.

Related: [[nemesis-traits-design]], [[npc-quirks-build]], [[build-queue]]
