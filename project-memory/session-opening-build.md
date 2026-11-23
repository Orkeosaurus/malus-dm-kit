---
name: session-opening-build
description: Session opening (#27) is LIVE - on main, PC step PASSED 2026-11-23 at 904cf07; what it is, what Dustin still owes it (a theme track, one click for the --theme check), the readings I chose
metadata:
  type: project
  modified: 2026-11-23T13:49:00.423Z
---

Thread "start work on all the haiku issues" built #27 from the design [[session-opening-design]] (six answers "recc",
don't re-ask). Brief `project-files/briefs/session-opening.md`; its "Build notes" list every reading and both PC steps.

**Where it is:** on main. PC step 1 (4b17da0) passed the opening itself and failed check 5 (the sandbox DM told a recap
in the chat and wrote no file: the guide said "No recap for the tutorial"). Fix 904cf07 (guide: "Sandbox: when asked,
as a file"; the test card's line is "Write tonight's recap for the Journal, then start a ready check for the session's
start"). **PC step 2 PASSED at 904cf07 on 2026-11-23**: all six checks, exit 0, no approval prompt.

**Still owed, to Dustin, neither holds the build:**
- A theme track: `music-library.json` `opening.tracks` ships EMPTY, so the opening plays in silence until he names one.
- Check 4's track half: `node dm-kit/build-test/session-opening/test-opening.mjs --only 4 --theme <video id>` with the
  Gamemaster window open and one click in it.
- The first real opening plays at the campaign session after the DM's next recap (the campaign had none with a
  `"previously"` on 2026-11-23).

**What it is:** `dm-kit/panel/opening.py` + bridge: when a ready check whose reason says "session" and "start" closes
(not a build test's), the newest recap with a usable `"previously"` (60-120 words) that has not played puts
`"opening": {id, recap, card, theme, speaking}` in /state; after `card_seconds` (5) the words go in the log as role
"opening" (never a DM reply) with the journal line, voiced as one clip; the DM's ready prompt carries the block; its
reply waits for the clip (at most `hold_seconds` 75). `malus-narrator/opening.js` (table GM window only): the Scene
Transitions card for everyone, the theme through score.js (story level, a fight replaces it, the DM's end and a music
fit leave it), ends it when the opening leaves /state. `opening-config.json` `"on"` switches it;
`POST /opening {mode, id?, tell?, tracks?}` replays.

**Readings I chose (tell Dustin if asked; not his decisions):** once per recap across nights (`opening_played`
survives New session; a sandbox reset forgets it); Hush during the card is for what spoke before it; Dustin's score
switch-off still ends the theme; the theme ends itself after 3 min, opening.js after 2 min with no state.

**Seen in the PC step and left:** the test plays its own invented recap, so the sandbox DM tells the table it "doesn't
match my notes" (a test artifact); the sandbox DM's recap retells older sandbox tests (one long conversation).

Related: [[fight-desk-build]], [[gatekeeper-build]], [[build-queue]], [[pc-step]]
