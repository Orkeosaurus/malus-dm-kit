---
name: gather-table-design
description: Gather the table (2026-11-23) - players' lines typed close together reach the DM as one turn; Dustin's six answers ("recc", DECIDED); spec #57 PASSED and LIVE 2026-11-25 (gather-table-build)
metadata:
  type: project
  modified: 2026-11-23T09:39:38.026Z
---

Thread "Cut the DM's usage with code" (Fable design, 2026-11-23). Dustin picked idea 5 of
[[usage-ideas-2026-11-23]]: "work on 5".

**DECIDED: Dustin answered "recc" to all six on 2026-11-23, 4:38 AM ET. Don't re-ask:**
1. The DM waits for the others only while another player is actually typing, 15 seconds at most; if
   nobody else is typing it answers at once, as now (playing alone never waits).
2. While it waits: the sender's own line shows at once, and the DM's status line says who it waits for
   ("waiting for Sable to finish typing").
3. It never waits in a fight, for a private whisper or for a roll result.
4. Lines typed while the DM is already answering go to it together as one turn: decided in the chat
   design (#25 Build 1, [[dm-in-chat-design]]) but not built; build that small piece NOW with this, and
   leave the rest of the chat rework where it is in the queue.
5. One reply answers each player by name, a little longer when it answers two or three, up to about
   200 words.
6. On in sandbox and campaign alike after its Foundry test; one setting for the wait length, 0 = no waiting.

**Facts found:** today every typed line is its own inbox item and its own turn (`bridge.py` `say()` ->
`_queue` -> `_worker`); the DM answered in 2 to 10 s in the 2026-11-20 playtest, so it was nearly always
idle when the next line came (96 player lines, 119 replies). Remote players reach the bridge through the
table GM's window (`panel.js` `api()` over the module socket), so a typing signal can go the same way.
How many turns it saves needs the line times in `panel\logs\tutorial-*.json` / `state*.json` on the PC:
step 0 of the PC step. No estimate was given to him beyond "three lines are often three turns".

Build: [[gather-table-build]]. Related: [[reply-lines-design]], [[dm-in-chat-design]], [[gatekeeper-build]], [[rolls-nudges-alerts-haiku-design]], [[build-queue]]
