---
name: tavern-visits-design
description: Generating taverns the party visits, pub games by code: his words, no book tables, card skipped 1-2
---

Thread "Generate taverns and pub games" (was "Build taverns from the new tables"), design, 2027-01-02. Owning a
business went to its own thread: [[tavern-enterprise-design]].

**Dustin's words:** 3:28 AM ET "we now have tables for building taverns work on that"; 3:34 AM, after eight questions on
owning one, "well there should be new tables for generating taverns". Two readings, NOT settled: he expects the new
modules to hold such tables, or he wants such tables to exist (made by us). Don't assume either.

**Checked 1-2 (cloud, book texts):** Archives I, II, III and Rough Nights brought 38 roll tables (3 + 26 + 5 + 4; the
world counted 36 new, two scroll tables shared ids). None makes an inn, and no journal page of theirs holds an inn
table. Not checked: the world's own table list on the PC (`world-change.mjs read table.list`), in case another
module of his has one.

**What his books do have for an inn to visit:**
- Enemy in Shadows, "The Coach and Horses": "a typical Imperial coaching inn... a model for any others"; 12 numbered
  parts (wall, porter, courtyard, barroom, stables, smithy, stores, brewhouse, common room, bedrooms, servants, road
  wardens), staff (landlord, barman, ostlers, cooks, servants, porter, smith), prices (soup 3d, stew or pie 6d,
  dormitory 15d, 10d without a bed); coaching inns stand about 30 miles apart; the coaching houses.
- Core price list: ale 3d a pint, meal at an inn 1/-, common room 10d a night, and the rest of that table.
- Buildings of the Reikland: a Coaching Inn (The Pouncing Pegasus) and a Tavern, with plans.
- GM Screen booklet: "You Find Yourself in a Tavern" (50 events; the DM Helper rolls it, `spark {kind: "tavern"}`),
  and "We Don't Serve Your Kind" (a place has a Status; p. 15, not a Foundry table).
- Rough Nights Appendix II: 15 pub games, each with the provinces where it is played, and a Fast Pub Games option.
- In the kit already: `find {want: "roadside inn at night"}` (ready inn maps), `place` (who is for hire), tavern
  soundscape and spot sounds, token pictures for innkeeper and tavern keeper, world cards for places, `shop bill`.
- **Pub games are ALREADY in the kit, by hand:** `dm-kit/procedures/pub-games.md` (look-up part "a quiet evening at an
  inn or in camp, a wager"): the DM reads the game's Play lines and runs the tests. Nothing scores a game by code.
  "Tavern games" was offered 12-30 and not picked; don't build it by code unasked.

**Card 1-2 3:36 AM ET (still up, `cmsg_01KARzM13gEMfH6PzGapfBBVJJT3UyCqqpEnqQhP2BqSA4`):** build from what the books
have (recc) / you saw the tables, say where / write our own tables. He pressed SKIP in the project chat: no pick.
The coordinator: leave it up, don't ask again for now.

**Prepared for when he picks (not asked yet; each with its recc):** 1 kind and size follow the settlement (lonely road =
coaching inn on the book's model, village = alehouse, town or city = tavern or inn), the DM may overrule; 2 name and
keeper are the DM's to make up and log (or our tables, if he picks those); 3 staff by the model inn, tokens only for
who the DM has brought into the story (maps rule); 4 prices from the Core list and the model inn, moved by #215;
5 the house's Status off unless the DM calls a scene for it; 6 the games on offer are the ones the appendix places
in that province; 7 one world card per inn, so a return finds the same house; 8 pub games by code: the fast option
(one Opposed test) first, the full game on the players' ask, stakes as ordinary coin, the NPC's side rolled openly.

Related: [[archives-rnhd-build]], [[world-roll-tables]], [[dm-making-it-up]], [[economics-survey]]
