---
name: private-whispers
description: Players could read each other's private messages to the DM (2026-11-20 playtest); cause, fix c282e08, the /w gm workaround, and what is still to test on the PC
metadata:
  type: project
  modified: 2026-11-20T07:37:25.920Z
---

**Dustin, 2026-11-20 mid-playtest:** "players are able to see private messages sent to the dm. fix that" (thread "Keep private messages to the DM private").

**Cause:** the Talk to the DM panel's **Private** button made bridge.py put the message into the one panel history every login reads (players on their own computers through the Gamemaster window's relay, "Dustin (Player)" straight from the bridge). Every panel showed it as "(privately) ...". The "The DM sent <PC> a private note." line showed to everyone too. Second gap: an answer to a whisper with no `[whisper <PC>]` block went to the whole table, aloud.

**Not leaks:** `/w gm` in Foundry chat and the purple box's "Reply privately" (Foundry whispers to GM logins, forwarded by whispers.js, never in the panel log). That is the workaround to give if this comes back.

**Fix, pushed to main 2026-11-20 at c282e08:** malus-narrator/private.js filters the history per login (sender sees own; GM logins see others folded with Show; others get a placeholder); panel.js filters in each panel and in the GM window's relay; bridge.py stores the sender (`by`, `who`), marks the note `secret`, never shows a whisper's answer early, and sends a block-less answer to the whisperer alone. Brief: project-files/briefs/private-whispers.md. Foundry test: `node dm-kit/build-test/private-whispers/test-private-whispers.mjs --send` (after a bridge restart and Dustin's F5 of the Gamemaster window).

**Status: PASSED in Foundry 2026-11-20 (~09:50 UTC)** at c282e08 (PC merge 22b8587): bridge restarted on it (conversation kept), 189 PC tests, `test-private-whispers.mjs --send` all checks passed on the rerun (Riki, Sable and Dustin (Player) get no one else's secret entry; a fresh Dustin (Player) panel shows none). The first run's only fail was the test's own join-step race, fixed in 0e5ac7a (test-common-tongue.mjs has the same race, not fixed). The sandbox conversation holds the test whisper. Later hardening, not done: the relay's and whispers.js's socket messages go to every window (only devtools could read them); Foundry v13+ `User#query` could target one user.

Related: [[dm-voice]], [[table-access]], [[pc-step]]
