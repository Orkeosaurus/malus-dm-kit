---
name: ruins-age-build
description: Ruins that show their age (#190): state, who lives in an old hold, readings, the PC step, what #189 reuses
metadata:
  type: project
---

Thread "Build ruins that show their age" (`cmsg_01KARzM13gEMfH6PzGapfBBV2UeJ1SyJBKnnEY9pP2Lfce`), branch
`claude/project-thread-3o0ifg`. Built on Opus 5.6, not Fable. Brief `project-files/briefs/places-that-age.md`, "Build 1 as built".
Design and his answers: [[ideas-design]].

**LIVE, PASSED 1-1 about 6:43 AM ET, third PC run** (cb82e796, pictures mended in 3df909b9 and 02deda14; his card "Yes, at its turn in the line"),
#190 closed. The scripted checks passed each time; only LOOKING at the pictures found the faults (art never loaded, a shut passage that looked open,
statues drowned). Also closed a gap beside wide Dwarf doors, older than this build: a map already made keeps it until made again.
#208 (a small kitchen without its hearth, hard-edged dust, plain stones in filled rooms): LIVE, PASSED, closed 1-1 ([[small-bugs-jan2-build]]).

**To look at pictures without the PC:** the packs' art can't be fetched in the cloud; stand-in art drawn after what the PC saw showed every
fault just as well. The full-size look at 2 or 3 maps on the PC is the real test.

**What it is:** Scene Maker's `make {age}` ("decades", "centuries", "millennia" or years) for abandoned places below ground and for
ruins. The DM's how-to: `dm-kit/guide/maps/old-places.md`. What each age does is one row each in the `"ages"` block of
`scene-maker-themes.json`: to make ruins look older or younger, change numbers there.

**WHO LIVES IN AN OLD DWARF HOLD (Dustin 1-1, 4:38 AM ET, after the picture; don't re-ask):** not only Orcs, Skaven or Goblins too; "it depends on
the location in the world", "and also on a table", "a table code rolls". So when the DM does not say (`now`), code rolls a d100 on the list
for its mountain range (`"holds"` in the themes file); `where` names the range or place, else it is where the party is. Twelve lost
holds the books name have their own people. Signs only, never tokens. His books have no such table: WHO is theirs, HOW OFTEN is ours
(nobody 20 to 45 in 100), his to change. Trolls are left out: they have no signs of their own yet.

**Readings of the brief (his to change):** a fallen passage never cuts a room off, so where a place has too few the maker adds a choked
one that "once led on"; a filled-in room is not on the map at all; Dwarf and Tomb King doors are stone ("fallen", not rotten); a ruin
gets no floods, at millennia a third to half of its shells are only mounds.

**For battlefields (#189, starts when this PASSED):** the ladder is `malus-narrator/ages.js` (`rungOfDays`, `rungOf`, `younger`), pure, a
year is 400 days. Don't make a second one.

**The packs hold no vines, no broken door and no open chest** (roots only as a texture): vines left out, the other two drawn by code.

**PC step:** `node dm-kit/panel/claude-login.mjs` after the deploy (the window keeps the old module), then
`node dm-kit/build-test/places-that-age/test-ages.mjs --art`, then without it, look at `shots/ages.jpg`, then `--cleanup`.
Owed after it: his look at a sandbox night (`project-files/playtest/sandbox-night.md`).
Pictures for him, in the maker's own plain textures: `/mnt/project-files/places-that-age/ages.jpg` and `who-lives-there.jpg`.

Related: [[build-queue]], [[dungeon-maker-design]]
