---
name: spell-looks-design
description: Spell effects by Wind and by spell (#180): LIVE, PASSED 12-30; how to change a look, traps
metadata:
  type: project
---

**His words, 12-30 about 4:31 AM ET:** "winds of magic having different spell effects for different spells"; "the different spell
effects are a bit samey"; "and then when youre done create a video trailer for them for my approval". Issue #180.
Thread `cmsg_01KARzM13gEMfH6PzGapfBBVNibo2KbiToym7Syrg88Dbz` (on Opus 5.6).

**State: LIVE, PASSED on the PC 12-30 about 10:40 PM ET** (main 86289bc0, fixes e78b6ebe and 3f9d824b): test-magic 509 of 509, every
animation known to Sequencer, 27 looks filmed in Foundry match the video he approved (card 12-30 9:22 PM ET, "Good, test it when its
turn comes"), about 177 pictures a second with 19 pieces at once. #180 closed. Nothing owed but his own look at a sandbox night.
Brief `project-files/briefs/spell-looks.md`.

**ROUND 1, "recc" to all six, 12-30 4:34 AM ET (don't re-ask):** 1 a set for each Wind by kind of spell, plus about 60 known spells
hand-picked (86 done); 2 the free JB2A pack recoloured by code, nothing bought; 3 bigger with the Casting Number, petty small, none over
about 4 s; 4 necromancy, daemonology, witchcraft, Chaos gods, Waaagh!, Great Maw get their own; 5 prayers one look a god, a miscast in
its Wind's colour; 6 the video, shown to him before the PC test.
**ChatGPT (his idea):** the pack first; the 12 with nothing fitting (6 spells, 6 gods) each have a prompt he can paste:
`/mnt/project-files/spell-looks/chatgpt-prompts.md`. A picture he sends back is a small later change.

**How it works:** data in `malus-narrator/spell-looks.js` (`SPELLS` by name, `SETS` by Wind and kind, `GODS`, `MISCASTS`, `CURSES`,
`HELPS` for areas that help). Changing a look is a line there. A new book's spell gets its Wind's set by itself.
**For #178 Build 3:** size the looks' `area` pieces from this table, don't make a second one; a missile that takes in an area (Blast)
has no `area` piece yet.

**Traps found on the PC:**
- PIXI 7.4.3 mixes the second of two colour settings in wrongly unless brightness comes first ("saturate, then brightness" left
  Banishment's white rings blue, and 40 looks). `filterFor` in effects.js orders them; never hue AND saturate in one look.
  Sequencer keeps only one ColorMatrix a piece. `colour-probe.mjs` measures it in Foundry.
- A job at load that asks `tableGM()` must wait in `onStart`: a window is not the table until its parts are in (#135), and one
  run on a timer is silently dropped. The clean-up of a flame a crash left was lost that way from 12-26 to 12-30.
- `film.mjs --sheet` writes stills in rows beside the clips: how a PC step compares looks when files can't reach the cloud.
- `test-magic.mjs --only prayers,left` runs parts alone.

**Redraw the video (cloud, no PC):** `project-files/spell-looks/`: `plan.mjs` (what the game would play), `render.py` (draws each over the
real map; `--only id,id` for a few, 20 minutes for all 245), `reel.mjs` (the full reel, or `--trailer`). The pack's files, names, clips and
backgrounds: `/mnt/project-files/spell-looks/`. Foundry's own film looks the same.

Related: [[effects-design]], [[effects-build-2]], [[effects-video]], [[area-of-effect-survey]], [[table-window-build]], [[build-queue]]
