---
name: area-pictures-build
description: Areas #178 Build 3 (pictures the size of the area): state, how it works, its PC test
metadata:
  type: project
---

Spec #178, brief `project-files/briefs/area-of-effect.md` (its "Built" notes under Build 3 have the detail). Thread
`cmsg_01KARzM13gEMfH6PzGapfBBV7W4YBT4M7pC68ir7bHvunW`, on Opus 5.6.

**State: CLOUD-DONE 12-31 on branch claude/project-thread-jlegg2 (a2a1a52), NOT on main, not tested in Foundry.** 3347 node tests
pass. His look is a video: `/mnt/project-files/area-of-effect/areas-true-size.mp4` (77 looks, 1:55). HIS LOOK IS DONE and HIS YES FOR
THE PC TEST IS IN (card, 12-31 2:14 AM ET, "Yes, test when its turn comes"; don't re-ask).

**How it works:** new `malus-narrator/area-looks.js` (data and pure functions) takes the look from `spell-looks.js` and sizes it: how
much of its frame each clip fills is measured (`FILL`, by `project-files/spell-looks/measure.py`), so ring and picture end at the
same place. area.js says when a cast lands (hook `malusAreaLands`). A ring that stays has one faint loop, kept by each window for
itself, never written into the world; a new ring's loop waits 2.5 s for its burst.
**The contract with Build 2** (branch claude/project-thread-blioii): it calls `malusAreaBlow {kind, sceneId, from, to, r, type,
targets, item}` once a blow and sets `area: true` in `malusFightSettled` for each one hit. Corrosive Blood's `r` counts from the
creature's skin. A ring of smoke keeps `lore: "smoke"` in its record. Either build can go to main first.

**Found, READ in Sequencer 4.3.0's code, not yet measured:** `duration` counts in the clip's own time, so every sped-up piece was gone
early (the caster's circle after 1.5 s of its 3). `build()` in effects.js now gives time x speed, so the live spell looks (#180)
will last as in the video he approved. Part 8m of test-magic.mjs measures it; if it says otherwise, take that line back.

**PC test (silent, no player in, about 40 minutes):** `node dm-kit/build-test/effects/probe.mjs`; `test-magic.mjs --only looks,areas`;
`dm-kit/build-test/magic/test-areas.mjs`; `dm-kit/build-test/effects-video/film.mjs --areas --sheet --only area-blast-fire,
area-ring-heavens,area-firewall-8,area-breath-fire,area-breath-corrosion,area-whirlwind,area-own-dome`.
**Redraw the video (cloud):** `plan.mjs --areas`, `ground.py`, `render.py`, `reel.mjs --areas` in `project-files/spell-looks/`.

Related: [[area-of-effect-build]], [[spell-looks-design]], [[effects-video]], [[build-queue]]
