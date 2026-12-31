---
name: spell-looks-design
description: Spell effects by Wind and by spell (#180): his answers, state, how to redraw the video
metadata:
  type: project
---

**His words, 12-30 about 4:31 AM ET:** "winds of magic having different spell effects for different spells"; "the different spell
effects are a bit samey"; "and then when youre done create a video trailer for them for my approval". Issue #180.
Thread `cmsg_01KARzM13gEMfH6PzGapfBBVNibo2KbiToym7Syrg88Dbz` (on Opus 5.6).

**State 12-30: CLOUD-DONE on branch claude/project-thread-9ad250, NOT on main, code reviewed. HE APPROVED THE LOOKS AND ITS ONE PC TEST**
(card 12-30 9:22 PM ET, "Good, test it when its turn comes"; don't re-ask either): silent, no player in, told him it comes after the
three area builds #178 (the coordinator's place: same effects.js and effects-data.js; #174 Build 2 too). But #178 Build 3 reads this
build's table, so it needs this on main first, or starts from this branch: put to the coordinator 12-30. Merge it as ONE
squashed commit: early commits of the branch held the books' Casting Numbers in `tools/test/spell-list.json`, taken out since.
Brief `project-files/briefs/spell-looks.md` (its PC check list too).

**ROUND 1, "recc" to all six, 12-30 4:34 AM ET (don't re-ask):** 1 a set for each Wind by kind of spell, plus about 60 known spells
hand-picked (86 done); 2 the free JB2A pack recoloured by code, nothing bought; 3 bigger with the Casting Number, petty small, none over
about 4 s; 4 necromancy, daemonology, witchcraft, Chaos gods, Waaagh!, Great Maw get their own; 5 prayers one look a god, a miscast in
its Wind's colour; 6 the video: a title for each Wind, spells named, silent, shown to him BEFORE the PC test, his word on it is his look.
**ChatGPT (his idea):** the pack first; the 12 with nothing fitting (6 spells, 6 gods) are listed in the video, each with a prompt he can
paste: `/mnt/project-files/spell-looks/chatgpt-prompts.md`. A picture he sends back is a small later change.

**How it works:** data in `malus-narrator/spell-looks.js` (`SPELLS` by name, `SETS` by Wind and kind, `GODS`, `MISCASTS`, `CURSES`,
`HELPS` for areas that help). Changing a look is a line there. A new book's spell gets its Wind's set by itself.
**For #178 Build 3:** size the looks' `area` pieces from this table, don't make a second one; a missile that takes in an area (Blast)
has no `area` piece yet.

**Redraw the video (cloud, no PC):** `project-files/spell-looks/`: `plan.mjs` (what the game would play), `render.py` (draws each over the
real map; `--only id,id` for a few, 20 minutes for all 245), `reel.mjs` (the full reel, or `--trailer`). The pack's files, names, clips and
backgrounds: `/mnt/project-files/spell-looks/`. It is a drawing of what Foundry should do, not a recording: Sequencer's delay, speed, tint
and size calls are proved only in the PC test.

Related: [[effects-design]], [[effects-build-2]], [[effects-video]], [[area-of-effect-survey]], [[build-queue]]
