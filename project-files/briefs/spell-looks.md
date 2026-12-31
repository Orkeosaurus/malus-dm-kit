# Brief: spell effects that differ by Wind and by spell

Status: **LIVE, PASSED on the PC 2026-12-30** (main 86289bc0, fixes e78b6ebe and 3f9d824b). Dustin answered all six questions on 2026-12-30 (4:34 AM ET, "recc" to every one). Every answer under
"Decisions" is his: do not re-ask.
Spec issue: #180.
Asked for by Dustin, 2026-12-30: "winds of magic having different spell effects for different spells", "the different spell
effects are a bit samey", "and then when youre done create a video trailer for them for my approval".
Thread: "Vary spell effects by Wind and spell" (look, design, build and video, on Opus 5.6).
Builds: one, coded in the cloud on branch `claude/project-thread-9ad250`, then the video, then his word on the video, then
its PC step (workflow rules 1, 5, 8 and 9).
Place in the queue: its PC test and its merge come after the three area of effect builds (#178), whose Build 3 changes
`effects.js` and `effects-data.js` too. That order is the coordinator's, not his.

## Goal

A spell looks like itself. Two spells of one Wind no longer play the same two animations, a missile flies, and a spell of
Tzeentch does not look like one of Nurgle. Generic: any caster, any spell in any book, any map.

## What is there now (read in the code, 2026-12-30)

A cast plays a circle under the caster (3 s) and one mark on each target, both picked by the Lore alone (`LORES` in
`effects-data.js`, `planMagic` in `effects.js`). `planMagic` is not told the spell's name, kind or Casting Number. So each
Wind has its own colour, but all of its 47 to 51 spells look alike and nothing flies. Death and Shadows share a circle, Life
and dark magic too. Witchcraft, necromancy, daemonology, the Chaos gods, both Waaagh! lores and the Great Maw all fall to
one "dark" look. Every god's prayer is the same gold light. A miscast is blue whatever the Wind.

His modules hold 356 different spells and 106 prayers.

## Decisions (Dustin's, "recc" to all six)

1. **A set for each Wind by kind of spell** (a missile that flies, a ward, a touch, a curse or a blessing, an area), plus the
   well-known spells picked by hand (the comet falls for Comet of Casandora, lightning jumps for T'Essla's Arc). About 60 were
   promised; the table has 86.
2. **The free JB2A pack, recoloured by code.** Nothing is bought.
3. **Bigger spells look bigger**, by Casting Number. Petty magic is small. No spell shows for longer than about 4 seconds.
4. **Their own looks** for necromancy, daemonology, witchcraft, each Chaos god, the greenskins' Waaagh! and the Great Maw.
5. **Prayers: one small look a god.** A miscast crackles in its Wind's colour.
6. **The video:** a title for each Wind, then its spells with their names on screen, silent. He sees it BEFORE the PC test,
   and his word on it counts as his look.

**ChatGPT art (his idea, 4:34 AM):** the pack comes first. A spell or a god with nothing fitting is listed in the video with
a prompt he can paste; a still picture he sends back is faded, spun or grown by our code. Such art is a later, small change.

Still standing from #50: ready-made animations only, the colours are the books', nothing shows at a hidden token, no shake
and no sound for a spell, a fight never waits for an effect, only Ablaze stays on a token, never above walls or lighting.

## The design

- **New file `malus-narrator/spell-looks.js`**: data and pure look-ups, no Foundry in it. A list of pieces for each spell by
  name (`SPELLS`), for each Wind by kind (`SETS`), for each god (`GODS`), and for a miscast (`MISCASTS`). Its header says what a
  piece may carry. The table was picked by eye from the pack's own files.
- **The order of looking up:** the spell's name, else its Wind and kind, else the Wind's one mark as before. A spell from a
  book he buys later gets its Wind's set at once, with no change here.
- **The kind** comes from the spell's own data: magic missile, area, target "You" (a ward when its name says armour, shield,
  cloak and so on), range Touch. Nothing in the system's data tells a curse from a blessing, so the curses are a list of
  names in the file; one it does not know is a curse when its effect gives a Test to resist it. Nor does it tell an area that
  helps from one that harms: the 23 that help are a list too (`HELPS`), and mark each person with a blessing. A ritual, which
  has neither range nor target, shows on the one who works it.
- **An Arcane spell** (no Lore of its own), and a ritual of "Any Lore" or of several, takes the caster's Wind; hand-picked ones are turned to its hue.
- **A god** is the one the prayer names. A blessing names several: then it is the caster's own, from "Bless (Sigmar)".
- **Timing:** the circle first, the rest from 0.8 s, by a start time on each piece (Sequencer's `delay`), all over in 4.3 s.
- **An area piece** plays once in the middle of the targets (round the caster when the range is "You"), about four or five squares wide. #178 Build 3 gives it the true
  spot and width: it should read the look's `area` pieces from this table and size them, not make a second table. Until then an
  area spell cast with nobody named shows its circle alone (there is no spot to play it at), unless it is round the caster.
  A missile that also takes in an area (Blast and its like) has no `area` piece: Build 3 decides what its ground shows.
- **People stay in sight:** a cloud, a pool of dark or a wall of fire on the ground lies under the tokens standing in it.
  Only what is over in a moment (a fireball, a falling rock, the Bad Moon) may cover them.
- **An area grows half as much** with the Casting Number as other pieces do: it is wide already.
- `magicFacts` (or the caster's own item when the card carries no spell) hands over name, Casting Number, kind and god.
  `planMagic` turns the look into pieces, `build` learns: a start time, a playing speed, a tint, a falling start, the middle of
  the targets. `LORES` gains the eleven lores it had no colour for.

## Out of scope

- The true size and place of an area (#178 Build 3). Sounds (#174 Build 2). Weapons, shots, Ablaze, Terror, the DM's ten named
  effects. New art, unless he sends a picture. Rituals with no target show their circle and look at the caster only.

## What it touches

- New: `spell-looks.js`, `tools/test/spell-looks.test.mjs`, `tools/test/spell-clips.json` (how long each clip runs),
  `project-files/spell-looks/` (the video's maker).
- Changed: `effects.js`, `effects-data.js`, their tests, `dm-kit/build-test/effects/` (probe and magic test),
  `dm-kit/build-test/effects-video/shots.mjs`, the owed look in `project-files/playtest/sandbox-night.md`. No guide line is
  needed: the DM does nothing new.
- **For #178 Build 3 and #174 Build 2:** both change `effects.js` and `effects-data.js`. This build keeps its data in its own
  file so that a merge stays small.

## How to check it worked

**In the cloud:** every animation name is in the free pack's list; every look is over in 4.3 s and no clip is asked to run
longer than it is; every lore the system has finds a look; no two spells of a Wind's hand-picked list are alike; the plan and
the sequence for each kind, god and miscast; a hidden caster or target; every look is in the video's list. Then every look
rendered over the real map and looked at.

**On the PC, after his word on the video, no player in, silent:**
1. The probe: Sequencer knows every name, and `delay`, `playbackRate`, `tint`, `scaleIn` and the `hue` of its ColorMatrix filter do
   what the table expects (they were written from the documentation, not read in the module).
2. The magic test: a cast of each lore, seven hand-picked spells (8l: one for each thing a look can do), a prayer, a miscast.
   What Sequencer made of each hand-picked one (delay, speed, tint, size, fall) is printed: read it beside the plan.
3. Screenshots of a turned colour (gold chains, crimson strands, white light) against the video's.
4. No console error; the frame rate of an area spell on the biggest sandbox map, and of the look with the most pieces (Storm of
   Shemtek at six people: 19 at once): `film.mjs --map biggest --only crowd,spell-fire-magma-storm`.

**First PC run (2026-12-30, 9:53 to 10:05 PM ET, main 86289bc0):** the probe passed (229 names, every new call taken), test-magic
505 PASS and 4 FAIL, 18 of 18 comparison shots, 177 pictures a second with 19 pieces at once on The Old Toll Inn. The four:
- 8d, twice: the test's own mistake. It asked the card alone for the prayer's god; the game reads the prayer itself too, and
  showed An Invitation in Ranald's gold glint. The test now asks as `magicPlan` does.
- 8j, twice: **an older fault, since #135 (2026-12-26).** The load's clean-up of a flame a crash left ran while the window was still
  loading, when it is not yet the table, and was dropped; nothing ran it again. It now waits for `onStart`. A node test plays the load.

**Second PC run (2026-12-30, 10:10 PM ET, main e78b6ebe):** test-magic 509 PASS, 0 FAIL; the 18 comparison shots beside the video:
17 as drawn, Banishment's white rings light blue and its glow cream. **Cause (`colour-probe.mjs`):** PIXI 7.4.3 multiplies a second
colour setting into the first with the result written over what it still reads, and Sequencer applies them in the order written, so
"saturate, then brightness" keeps some colour. 40 looks had it, and the old white and grey circles. `filterFor` in effects.js puts
brightness first; a node test works every look's sum out as PIXI does. Hue and saturate together would still go wrong: no look has
both. Sequencer keeps one ColorMatrix a piece, so two filters are no way round it.

**Third PC run (2026-12-30, 10:27 to 10:40 PM ET, main 3f9d824b): PASSED.** colour-probe 3 of 3 (red, green and blue the same in the
filter on the sprite), test-magic 509 PASS, 0 FAIL (its console check too); twelve more shots, the white, grey and green looks among
them, all as in the approved video (Shallya's light blue mark and Feather of Lead's gold rune are in it too).
Film: `J:\warhammer fantasy roleplay\Malus effects video\2026-12-30_2233`.
