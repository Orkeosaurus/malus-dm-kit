---
name: roll-offers-ready-bubbles
description: Thread "Add ready checks and emotes, fix roll claiming" (2026-11-20) - roll offers PASSED 9c6265a; ready check 503b911 and bubbles 2572db9 built, Foundry tests owed
metadata:
  type: project
  modified: 2026-11-20T09:35:40.900Z
---

From Dustin's playtest notes of 2026-11-20 (sandbox night). Brief: `project-files/briefs/ready-check-bubbles-rolls.md`.

**Part C, roll offers: BUILT, pushed 9c6265a (2026-11-20), PC step test `node dm-kit/build-test/roll-offers/test-roll-offers.mjs`.**
Bug confirmed by reading panel.js: an unnamed `> Test:` line gave every player the gold button, and any PC's roll of it took the button from the one asked. Now `malus-narrator/offers.js` (pure, no DOM; thread "Make the DM narrate clearly in normal chat" will call it from a chat card): a line is for the PCs it names (one, a list, or "for everyone"); an unnamed line goes to the one PC named in its paragraph, else open to all; a roll clears only the roller's share; the GM login may roll a named offer from that PC's sheet with the DM's settings. DM guide: always `> Test for <who>:`. Also: panel messages reach the campaign DM as `[As <PC>, played by <player>]` (sandbox already did), asked by that other thread.

**Part A, ready check: BUILT 503b911.** Dustin answered "recc" to all 8 questions (09:44 UTC). ready.js popup, ready.py and bridge POST /ready; the DM line is `> Table: ready check[: why]`. The PC step passed everything except the expected list. Cause: the Gamemaster window had loaded before the push, and only the table GM window (tableWindow(), else the Claude login) sends `expect`. Dustin pressed F5 at 10:01 UTC. A rerun of `node dm-kit/build-test/ready-check/test-ready-check.mjs` is OWED. LESSON: a GM window opened before a push runs old module code until F5. Auto mode on the PC refuses `game.socket.emit("reload")` unless Dustin says so in his own words.

**Part B, bubbles: BUILT 2572db9.** Players talk in Foundry's normal chat (chat-design thread). bubbles.js: on createChatMessage, a PC's in-character line or /me emote with no token gets Foundry's bubble over the PC's token, or a fading line at the bottom when the PC has no token there; every bubble is cut to 150 characters. Unit tests and the deploy check passed on the PC. The Foundry test `node dm-kit/build-test/bubbles/test-bubbles.mjs` (CDP 9340) is OWED; the PC session hit its usage limit.

Thread still open: ask Dustin before resolving it.

Related: [[dm-play-setup]], [[table-extras-design]], [[private-whispers]], [[dm-in-chat-design]]
