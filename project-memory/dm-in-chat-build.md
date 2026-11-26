---
name: dm-in-chat-build
description: Build state of issue #25 (DM in normal chat + what players see) - Build 3 PASSED 2026-11-21 (e804033), live; Build 1 being built from 2026-11-26 (Dustin "work on 25"), first half on the thread branch, bridge/panel half waits for the round-end build
metadata:
  type: project
  modified: 2026-11-26T09:30:00.000Z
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

**Build 1 (2026-11-26, Dustin "work on 25", Opus):** branch claude/project-thread-dsqwt8, NOT on main yet. Done: `story.js` (reply beats -> chat messages; `beats.py` now gives each beat `para`), `voice-queue.js` (per-login queue), `chat-story.js` (GM window posts via SSE `/events` + /state fallback; every login plays; Hush/Skip/voice bar, play button, click banner, sound state -> health `sounds` -> Check Malus), whispers.js box removed (voice via `hearWhisper`), `events.py` hub. Owed: bridge.py (`/events` route, `_deliver` stops server-side voice, story_box/play-beat/follows go, `voiced` list), panel.js (dialogue box out, replay local), dm-kit/CLAUDE.md guide lines, PC test script. The round-end thread (#75) holds bridge.py, panel.js, fight.js, roll_desk.py, dm-kit/CLAUDE.md and messages when its push and PC step are done; it also edits health.js, check_malus.py, narrator.js (pull first). Build 2 after Build 1's PC step.
