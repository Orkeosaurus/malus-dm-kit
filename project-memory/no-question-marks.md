---
name: no-question-marks
description: Dustin's rule (2026-11-21) that no NPC token ever wears the question-mark silhouette; how it was read and built (#42), and its PC step state
metadata:
  type: project
---

**Rule (Dustin, 2026-11-21, on issue #42; don't re-ask):** first "yes if their name is known by the players", then a
minute later "actually forget it. dont do question marks." and "just use token images". The name rule is dropped.
**Why:** hirelings and lone strangers with no NPC card wore the Core question-mark silhouette (Build 1 left them).
**How to apply:** no NPC token wears `systems/wfrp4e/tokens/unknown.png`, `modules/wfrp4e-core/tokens/unknown.webp`
(both a black head with a "?") or Foundry's mystery man (the list's `blank`). Read (told to Dustin, not asked):
hirelings, lone `as` strangers, crowds and nameless foes get a plain Core token picture by label trade, species and
sex, at once; names unchanged, tied to no card. A hidden face wears a masked picture (outlaw, thief, riverwoman).
A hireling's own actor gets the same picture (prototype and portrait); DM Helper `hire` picks one by profile.
Beasts and monsters are never given a person's picture; PC tokens never touched.

**Build (thread "Replace question-mark NPC tokens", 2026-11-21):** Dustin said "start" 2026-11-24 04:37 UTC. Rebased onto
main 2026-11-24 as 1e9ce76 on branch claude/project-thread-ehol1w (PR #46 shows it; Dustin's rule is straight to main),
all cloud checks pass; held off main (main goes live by itself) until its PC slot: after the session opening sound
test and the adventure loader's sheet C rerun (coordinator, 2026-11-24; the loader thread was asked to message this
thread when done). When this PC step is done, message the thread "Show the GM screen beside the map"
(cmsg_01KARzM13gEMfH6PzGapfBBV69t4nFCcqztcWr2HxLLNxh): it is next on the PC. Note:
project-files/briefs/no-question-marks.md. Code: looks-engine.js (`isBlank`, `maskedPick`, `personSpecies`,
`plainLook`, planScene "plain" rows, cards null = bridge down), looks.js (sync dresses plain rows bridge or not, old
picture in `flags.world.malusPlain`, `plainActor`, `castPlain`, `plainFor`), Scene Maker `cast`, DM Helper `hire`,
token-pictures.json (no `unknown` entry; `masked`; trades: advisor lawyer, lawyer scribe, cavalryman mercenary).
PC step: world backup first (the sync dresses every map of both spaces on load), then
`test-looks.mjs --sandbox` ("(no ?)" checks), then `--cleanup`.

Related: [[token-art-known-design]], [[token-art-known-build]]
