---
name: dm-in-chat-build
description: Build state of issue #25 (DM in normal chat + what players see) - Build 3 PASSED 2026-11-21 (e804033); Build 1 PASSED and LIVE 2026-11-26 (0d75bd5); Build 2 PASSED and LIVE 2026-11-27 (5e3fb1a)
metadata:
  type: project
  modified: 2026-11-26T22:40:00.000Z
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

**Build 1 (2026-11-26, Dustin "work on 25", Opus): PASSED its PC step at 0d75bd5 (22:30 UTC), LIVE.** test-chat-voice.mjs all PASS, `--dm` too. Owed by hand: the pre-session voice test and a `> Test:` Roll button in a real turn. Files: story.js, voice-queue.js, chat-story.js, events.py; bridge `_deliver` plays nothing. Gaps: cast-alias matching not done.
**Build 2 (11-26/27): PASSED its PC step and LIVE on main (code 62aebb0, test fixes to 5e3fb1a).** test-chat-lines.mjs checks 1-5 PASS at 5e3fb1a, `--dm` check 6 PASS at 1174879, test-chat-voice.mjs (B1) PASS at beb5cc2. chat-route.js (pure: plain line = PC, /me /em /emote = act, /ic, (brackets) = ooc, /begin, /new), chat-lines.js (posts under the PC, flag world.malusLine, the forwarder skips it; dry run stops in panel send()), world setting `playThrough` chat|panel (the way back), panel strip, Roll buttons on the newest DM story message (story.js newestStory), guides rewritten. Facts from the PC step: a reply with a tool call is two dm entries (early beat + `follows`), one turn; a /w gm typed in chat stays out of history by design (whispers.js forward, no in_log); the gatekeeper sends a player's first line after the DM asked them by name, (brackets) included. Owed by hand: Polyglot language line, one real sitting on chat before the old panel path is removed.
