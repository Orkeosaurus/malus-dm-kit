---
name: session-opening-build
description: Session opening (#27) is LIVE - PC step PASSED 2026-11-23 at 904cf07; theme = the Barry Lyndon Sarabande (Claude's pick; Dustin 11-24 "yes" to the piece and its level), proven with sound; the minimized-window finding (#52); the readings I chose
metadata:
  type: project
  modified: 2026-11-24T06:03:12.857Z
---

Thread "Build the spoken session opening" built #27 from [[session-opening-design]] (six answers "recc", don't
re-ask). Brief `project-files/briefs/session-opening.md`; its "Build notes" list every reading and PC step.

**Where it is:** on main. PC step 1 (4b17da0) passed the opening itself and failed check 5 (the sandbox DM told a recap
in the chat and wrote no file: the guide said "No recap for the tutorial"). Fix 904cf07 (guide: "Sandbox: when asked,
as a file"; the test card's line is "Write tonight's recap for the Journal, then start a ready check for the session's
start"). **PC step 2 PASSED at 904cf07 on 2026-11-23**: all six checks, exit 0, no approval prompt.

**The theme (2026-11-23):** asked to name a track, Dustin said "got any ideas", then "pick one" and "dont have to be in
the playlist". Claude's pick, from his playlist: "Barry Lyndon - Sarabande (Main Title)" (`Intg4dmkZa4`), in
`music-library.json` `opening.tracks` (main, 2146b67). Offered, not picked: Tristram Village, Shostakovich Waltz
No. 2, Dead Man theme; outside it the Darkest Dungeon and Vermintide 2 themes. As the
opening's theme it plays in no cue and not in the "foundry" shuffle (code keeps it out; its tags stay). Changing it is
one line.

**Its PC steps (2026-11-23/24):** PROVEN WITH SOUND. Dustin said "go" then "i hear it"; every check of the theme passed
in Foundry at 4b76eac (starts with the card, dips under the narrator, ends with the opening), in two runs, never in
one clean run: the Foundry window got covered again and ran slow (#52). Dustin 11-24: "yes" to the piece and
its level (volume 28) and to closing the thread; don't re-ask. Test: `node dm-kit/build-test/session-opening/test-opening.mjs --only 4 --sound`
(Foundry window in front); `--only 0 --keep` only prints what that window is doing.

**Found on the way (issue #52, open, my comment of 2026-11-23):** with the Foundry app minimized and silent, the
Gamemaster window's timers run about once a minute: one whole 30-second opening was missed (no card, no theme, no
clip). The panel's poll, the narrator and health.js all run on timers there. Not fixed in this thread.

**Also:** the first real opening plays at the session after the campaign DM's next recap (none yet on 2026-11-23).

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
