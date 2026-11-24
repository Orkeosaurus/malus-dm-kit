---
name: session-opening-build
description: Session opening (#27) is LIVE - PC step PASSED 2026-11-23 at 904cf07; theme = the Barry Lyndon Sarabande, proven with sound, Dustin 11-24 "yes" to the piece and its level; thread closed; the minimized-window finding (#52); the readings Claude chose
metadata:
  type: project
  modified: 2026-11-24T06:03:35.304Z
---

Thread "Build the spoken session opening" built #27 from [[session-opening-design]] (six answers "recc", don't
re-ask). Brief `project-files/briefs/session-opening.md`: its "Build notes" hold every reading, PC step and run.
Thread closed 2026-11-24 on Dustin's "yes".

**State:** on main, PC step PASSED at 904cf07 (2026-11-23, six checks, exit 0). Issue #27 stays open for its last
check: his read at the second real session. The first real opening plays at the session after the campaign DM's
next recap.

**Theme:** "Barry Lyndon - Sarabande (Main Title)" (`Intg4dmkZa4`) in `music-library.json` `opening.tracks`, volume
28. Claude's pick on his "pick one"; he heard it in Foundry ("i hear it") and said "yes" to the piece and its level
on 11-24 (don't re-ask). As the opening's theme it plays in no cue and not in the "foundry" shuffle (code keeps it
out). Changing it is one line. Every theme check passed in Foundry at 4b76eac across two runs, never in one clean
run (the window got covered, #52). Test:
`node dm-kit/build-test/session-opening/test-opening.mjs --only 4 --sound` (Foundry window in front);
`--only 0 --keep` only prints what that window is doing.

**Issue #52 (open, not fixed here):** with the Foundry app minimized or covered and silent, the Gamemaster
window's timers run about once a minute; one whole 30-second opening was missed (no card, theme or clip). The
panel's poll, the narrator and health.js run on timers there. Told Dustin: keep the app visible on session night;
recommended fixing #52 before the first real session.

**What it is:** `dm-kit/panel/opening.py` + bridge: when a ready check whose reason says "session" and "start"
closes, the newest recap with a usable `"previously"` (60-120 words) that has not played goes in /state as
`"opening"`; card 5 s, then the words as role "opening", voiced as one clip; the DM's reply waits for it (at most
75 s). `malus-narrator/opening.js` (table GM window only) shows the card and runs the theme through score.js.
`opening-config.json` `"on"` switches it; `POST /opening {mode, id?, tell?, tracks?}` replays.

**Readings Claude chose (not Dustin's decisions):** once per recap across nights (a sandbox reset forgets it);
Hush during the card is for what spoke before it; his score switch-off still ends the theme; the theme ends itself
after 3 min, opening.js after 2 min with no state.

Related: [[fight-desk-build]], [[gatekeeper-build]], [[build-queue]], [[pc-step]]
