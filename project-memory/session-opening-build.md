---
name: session-opening-build
description: Session opening (#27) BUILT and code-reviewed in the cloud, on branch claude/project-thread-69hdb2 rebased on main 2026-11-23; NOT on main; PC step waits for #33's; the readings I chose
metadata:
  type: project
  modified: 2026-11-22T00:18:13.703Z
---

Thread "start work on all the haiku issues" (coordinator's relay, 2026-11-21: build #27 while Dustin's PC is offline;
"Do not merge anything that would go live untested on the PC"). Design [[session-opening-design]] (six answers "recc",
don't re-ask). Brief `project-files/briefs/session-opening.md`; its "Build notes" list every reading.

**Where it is:** branch `claude/project-thread-69hdb2`, rebased 2026-11-23 onto main a189b8d (#35 PASSED; #33 on main,
its PC step re-running after fixes): 5b99b76 (the build), d14e1c4 (review fixes), 601795f (a test flake fixed). NOT on
main. The thread "Build the Haiku usage cuts" runs #33's PC step and asked us to hold ours until it says #33 passed (one
PC step at a time). Then: rebase on main, push to main, PC step at once. Cloud checks at 601795f all pass.

**What it is:** `dm-kit/panel/opening.py` + bridge: when a ready check whose reason says "session" and "start" closes
(not a build test's), the newest recap with a usable `"previously"` (60-120 words) that has not played puts
`"opening": {id, recap, card, theme, speaking}` in /state; after `card_seconds` (5) the words go in the log as role
"opening" (never a DM reply) with the journal line, voiced as one clip; the DM's ready prompt carries the block; its
reply waits for the clip (at most `hold_seconds` 75). `malus-narrator/opening.js` (table GM window only): the Scene
Transitions card for everyone, the theme through score.js (story level, a fight replaces it, the DM's end and a music
fit leave it), ends it when the opening leaves /state. `music-library.json` `opening.tracks` ships EMPTY (silence)
until Dustin names a track. `opening-config.json` `"on"` switches it; `POST /opening {mode, id?, tell?, tracks?}`
replays.

**Readings I chose (tell Dustin if asked; not his decisions):** once per recap across nights (`opening_played`
survives New session; a sandbox reset forgets it); Hush during the card is for what spoke before it; Dustin's score
switch-off still ends the theme; the theme ends itself after 3 min, opening.js after 2 min with no state; the guide
came out 22 bytes shorter (steps 2-3 lost two repeated sentences).

**PC step:** `node dm-kit/build-test/session-opening/test-opening.mjs` (six checks, about 15 min, sandbox only, a
bridge restart and F5 first); `--theme <video id>` for check 4's track half needs the Gamemaster window open and one
click. Owed after the PC steps of #32, #35, #33.

Related: [[fight-desk-build]], [[gatekeeper-build]], [[fights-by-code-build]], [[build-queue]], [[pc-step]]
