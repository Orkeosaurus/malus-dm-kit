---
name: roll-offers-ready-bubbles
description: Thread "Add ready checks and emotes, fix roll claiming" (2026-11-20) - roll offers fixed (offers.js), ready check and token bubbles designed, waiting on Dustin's 8 answers
metadata:
  type: project
  modified: 2026-11-20T09:35:40.900Z
---

From Dustin's playtest notes of 2026-11-20 (sandbox night). Brief: `project-files/briefs/ready-check-bubbles-rolls.md`.

**Part C, roll offers: BUILT, pushed 9c6265a (2026-11-20), PC step test `node dm-kit/build-test/roll-offers/test-roll-offers.mjs`.**
Bug confirmed by reading panel.js: an unnamed `> Test:` line gave every player the gold button, and any PC's roll of it took the button from the one asked. Now `malus-narrator/offers.js` (pure, no DOM; thread "Make the DM narrate clearly in normal chat" will call it from a chat card): a line is for the PCs it names (one, a list, or "for everyone"); an unnamed line goes to the one PC named in its paragraph, else open to all; a roll clears only the roller's share; the GM login may roll a named offer from that PC's sheet with the DM's settings. DM guide: always `> Test for <who>:`. Also: panel messages reach the campaign DM as `[As <PC>, played by <player>]` (sandbox already did), asked by that other thread.

**Part A, ready check, and Part B, bubbles over tokens: DESIGNED, 8 questions sent to Dustin 2026-11-20, NOT answered, NOT built.** Recommended: ready check built into Malus Narrator + bridge (`> Table: ready check[: why]`, popup with Ready / Give me a minute, one soft chime, 2-minute nudge, GM "Start anyway"; its own dialog, works with the panel closed). No installed module does it; four exist on the package list (ready-check, fvtt-ready-check, mg-ready-check, afk-ready-check), none vetted for v14. Bubbles: Foundry's own chat bubbles; WAIT for Dustin's answer to the chat-input design in thread "Make the DM narrate clearly in normal chat" (if players type in Foundry chat, core bubbles already do it).

Related: [[dm-play-setup]], [[table-extras-design]], [[private-whispers]]
