---
name: one-window-player-build
description: Build #168 (play as a player in one window): state, PC steps, readings chosen
metadata:
  type: project
---

Thread "Build playing as a player in one window" (`cmsg_01KARzM13gEMfH6PzGapfBBVBNwAP2Xdy8jekSD3C1jCVu`), started by Dustin's
"swarm it" (12-29 10:38 PM ET). Design and his eight answers: [[one-window-player-design]].

**State 12-30: CLOUD-DONE on branch `claude/project-thread-rsefyx` (main of 12-30 merged in), NOT on main, nothing run in
Foundry.** Built on Opus 5.6, not Fable. Everything a PC step needs is in the repo on that branch:
`project-files/briefs/handoff-one-window-player.md`.

**PC steps, at the END of the PC line, no Gamemaster window and no player in. His yes is in ("go", typed in the thread
12-29 11:38 PM ET, to a message that named the 45 minutes and the muted music test first; don't re-ask):**
1. Music test alone first (`dm-kit/build-test/owners-seat/probe-music.mjs`, 4 min, muted; can go on main by itself). If the
   hidden window can't play the music: STOP, the choice is Dustin's (brief, "Open points").
2. Merge, deploy, `test-owners-seat.mjs` (15 min), then `--practice` (15 min).
3. Old tests again: table window, fight, sandbox check, practice.
After the pass: his look goes on `project-files/playtest/sandbox-night.md`, close #168.

**Good to know later:**
- The bridge now brings the hidden login back by itself after a minute without a table (`login_watch.py`, at most 3 a
  night). A test that keeps it out on purpose holds that first: `POST /login-watch {"hold": true}`.
- XP approval and the Tone go straight to the bridge from the PC; every other owner's button is a press done by the
  table's window (`owner.js`).
- A line the DM writes while no window is the table is done once when one is back, up to 10 minutes later.
- Merges cleanly with the other waiting branches (tried 12-30).
- `test_the_early_beat_and_a_whisper_are_cut_too` fails now and then on a busy machine, on main too: not this build.

Related: [[one-window-player-design]], [[table-window-build]], [[build-queue]], [[pc-step]]
