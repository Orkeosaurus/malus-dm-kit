---
name: area-pictures-build
description: Areas #178 Build 3 (pictures the size of the area): LIVE, how it works, what the PC showed
metadata:
  type: project
---

Spec #178, brief `project-files/briefs/area-of-effect.md` (its "Built" notes under Build 3 have the detail). Thread
`cmsg_01KARzM13gEMfH6PzGapfBBV7W4YBT4M7pC68ir7bHvunW`, on Opus 5.6.

**LIVE, PASSED on the PC 12-31 about 2:55 AM ET** (main 236be76, first run; his yes on a card 12-31 2:14 AM ET, after the video
`/mnt/project-files/area-of-effect/areas-true-size.mp4`, 77 looks). Probe 14 of 14, magic effects 533, area spells 76, seven looks filmed
in Foundry: as in the video. #178 stays open for Build 2 ([[area-creatures-guns-build]]).
**The fire stays solid (his card 12-31 9:08 PM ET, "Keep it and close the thread"; don't re-ask):** the fire Blast and the fire breath hide
the people under them for a second or two, as in the video. If he ever wants them see-through: the burst is one entry in `THROUGH`, area-looks.js; the breath needs an opacity that `planBlow` hands on.

**How it works:** `malus-narrator/area-looks.js` (data and pure functions) takes the look from `spell-looks.js` and sizes it: how
much of its frame each clip fills is measured (`FILL`, by `project-files/spell-looks/measure.py`), so ring and picture end at the
same place. area.js says when a cast lands (hook `malusAreaLands`). A ring that stays has one faint loop, kept by each window for
itself, never written into the world; a new ring's loop waits 2.5 s for its burst.
**The contract with Build 2** (branch claude/project-thread-blioii): it calls `malusAreaBlow {kind, sceneId, from, to, r, type,
targets, item}` once a blow and sets `area: true` in `malusFightSettled` for each one hit. Corrosive Blood's `r` counts from the
creature's skin. A ring of smoke keeps `lore: "smoke"` in its record. The two clash only in area.js and sandbox-night.md.

**Trap, measured on the PC:** Sequencer's `duration` counts in the clip's own time, so until 12-31 every sped-up piece was gone early (the
caster's circle after 1.5 s of its 3). `build()` in effects.js now gives time x speed plus the start: the live spell looks (#180) last as
in their video.
**PC trap:** after `node dm-kit/panel/claude-login.mjs`, game-on said "unknown"; `node tools/start-foundry.mjs` brought the login back.

**PC test (silent, no player in, it took about 15 minutes):** `node dm-kit/build-test/effects/probe.mjs`; `test-magic.mjs`;
`dm-kit/build-test/magic/test-areas.mjs`; `dm-kit/build-test/effects-video/film.mjs --areas --sheet --only <ids>`.
**Redraw the video (cloud):** `plan.mjs --areas`, `ground.py`, `render.py`, `reel.mjs --areas` in `project-files/spell-looks/`.
**Owed:** his look at a sandbox night (`project-files/playtest/sandbox-night.md`).

Related: [[area-of-effect-build]], [[spell-looks-design]], [[effects-video]], [[build-queue]]
