---
name: dm-in-chat-build
description: Build state of issue #25 (DM in normal chat + what players see) - Build 3 PASSED 2026-11-21 (e804033), live; Build 1 DONE in the cloud 2026-11-26 on the thread branch, push and PC step wait behind round-end (#75) and token placement (#2)
metadata:
  type: project
  modified: 2026-11-26T10:30:00.000Z
---

Thread "start issue 25" (Dustin, 2026-11-21). Design and answers: [[dm-in-chat-design]] (don't re-ask). Rule: builds follow the mattpocock implement skill's steps ([[workflow-rules-and-skills]]).

**Build 3 (what players see): PASSED 2026-11-21 ~20:35 UTC, live.** Commits 463aade, 14e6346, bb95ad7, 2afebed, fbfab64, a5bfdb9, db0c98c, e804033. Five `--dm` runs; each failure was the sandbox DM slipping, and each fix made the code, not the wording, carry it:
- The In view block (`inview.js`, pure, `tools/test/inview.test.mjs`): who the PC sees, then "Ways out in sight", then LAST `- Hidden from <PC> (yours alone): ...` (hidden tokens, "(no line of sight)" for walls, secret doors: view.js marks `secret`). `view.js` reads the map, `look.js` = `/look`, `watch.js` posts `views` and presence `pc` (party.js `playsNameOf`).
- DM Helper `status` / Scene Maker `where` mark a token no PC sees "out of every PC's sight" (they had listed the watchman like anyone in sight).
- `npc_cards.shown()`: an unmet carded NPC's voice tag shows their `seen_as` (else "Stranger") in the story box and log; beats' `say` keeps the real tag so the voice stays the same once met. Bridge `shown_beats()` on every reply and whisper.
- `scene.py` + bridge: `scene_due` mark (SET_SCENE), late joiner JOINED catch-up with that PC's own walls-only block. bridge.log: "scene due", "table lines", "in view", "scene set".
- `scribe.forget()`: the bridge's `/sandbox-reset` moves the scribe's sandbox notes to panel\logs (an earlier run's leak had been handed back as what happened).
- PC test: `node dm-kit/build-test/dm-in-chat/test-in-view.mjs` (code only, no usage), `--dm --fresh` (four sandbox DM turns from clean sandbox files), `--reload-table` (Dustin's word 2026-11-21), `--cleanup`.

**Seen in run 5, no check, not fixed (offer, don't push):** the catch-up gave Lambert Gundrik's letter and hireling as his own; 3d said "a latch rattles" while the token came in at the map edge (the test map has no ways in); some replies end without a question to a named PC.

**PC notes:** the bridge and the hidden Claude login stopped by themselves once on 2026-11-21 (no log line). After the Gamemaster window's reload the Foundry MCP connects through it (DM changes show as [Gamemaster]; known, see [[dm-alerts-design]]).

**Build 1 (2026-11-26, Dustin "work on 25", Opus): DONE in the cloud, NOT on main.** Branch claude/project-thread-dsqwt8, rebased on 4d8a086 (756 panel, 728 node tests). `story.js` (reply beats -> chat messages, `entryClips`; `beats.py` gives each beat `para`), `voice-queue.js` (per-login queue; Skip does nothing while the newest reply is the one read), `chat-story.js` (GM window posts via SSE `/events` + 1.5 s /state fallback; every login plays; voice bar Hush/Skip/on-off/"Hush for everyone" (also /stop-voice), play button, click banner, sound state -> health `sounds` -> Check Malus), whispers.js box removed (voice via `hearWhisper`), `events.py` hub. bridge.py: `_deliver` plays nothing, `voiced`, `unique_clip`; /play-beat, /replay, story_box gone. panel.js dialogue box gone. dm-kit/CLAUDE.md lines rewritten. PC test `dm-kit/build-test/dm-in-chat/test-chat-voice.mjs` (+ `--dm`). Code review done (both axes); known gaps for the report: cast-alias matching not done, voice test and Roll button checked by hand. PC step order agreed 11-26: round-end #75 -> token placement #2 -> this (each pushes only after the one before passes); the PC waited on Dustin's yes to restart the hidden Claude login. Build 2 after Build 1's PC step.
