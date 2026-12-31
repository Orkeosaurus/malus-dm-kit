---
name: one-window-player-build
description: Build #168 (play as a player in one window): LIVE, what the PC showed, traps, the look owed
metadata:
  type: project
---

Thread "Build playing as a player in one window" (`cmsg_01KARzM13gEMfH6PzGapfBBVBNwAP2Xdy8jekSD3C1jCVu`), started by Dustin's
"swarm it" (12-29 10:38 PM ET), PC test on his "go" (12-29 11:38 PM ET). Design and his eight answers: [[one-window-player-design]].

**LIVE, PASSED on the PC 12-31 about 2:25 AM ET** (f372aa8; test scripts 7dde313, bc48a3d); #168 closed. Built on Opus 5.6, not
Fable. What was built and what each test showed: `project-files/briefs/handoff-one-window-player.md`.

**How he plays now:** in the Foundry app he logs in as "Dustin (Player)" and leaves Gamemaster logged out; the hidden Claude
login is the table, music included. A Gamemaster's hand: log out and in as Gamemaster in the same window, then back.

**What the PC showed:**
- Music runs from the hidden window (freed by a made-up key press, `wakeSound`) and in a player's window. A window that logs
  in while a track is on hears only the NEXT one, unless Foundry Tube's client setting "Auto play on Startup"
  (`autoplayStart`, off by default, per browser) is ticked there. He was told; not set by code.
- The bridge brought the hidden login back by itself: the table again after 83 seconds.
- The sandbox check passes in full with NO Gamemaster window in (its header still says it needs one).

**TRAP: his Gamemaster window is Foundry's own desktop window and also its SERVER; closing it stops the game for every
test. Never ask him to close it: ask for "Foundry open at the login page, nobody logged in".**

**Good to know later:**
- The bridge brings the hidden login back after a minute without a table (`login_watch.py`, at most 3 a night). A test that
  keeps it out on purpose holds that first: `POST /login-watch {"hold": true}`.
- XP approval and the Tone go straight to the bridge from the PC; every other owner's button is a press done by the
  table's window (`owner.js`).
- A line the DM writes while no window is the table is done once when one is back, up to 10 minutes later.
- `test_the_early_beat_and_a_whisper_are_cut_too` fails now and then on a busy machine, on main too: not this build.
- The practice judge never reads whispers, so a Fate spend asked for in a whisper is called a break: #204 item 7.
- `test-practice.mjs` fails its check "a token moved by its own practice login" when no stand-in chooses to move (12-31).

**Still open:** his own look, `project-files/playtest/sandbox-night.md`, "Before you sit down".

Related: [[one-window-player-design]], [[table-window-build]], [[build-queue-history]], [[pc-step]]
