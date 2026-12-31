---
name: one-window-player-design
description: Play as a player in one window (the owner's seat): what was found, the eight questions asked 12-28, brief state
metadata:
  type: project
---

Thread "Design playing as a player in one window" (design, Fable high, cloud only), outage item 10 ([[outage-work-plan]]).
Dustin's idea of 2026-11-20, filed then as "play as a player without two Foundry instances". Brief
`project-files/briefs/one-window-player.md`: **READY 12-29**, spec #168 (ready-for-agent). LIVE, PASSED 12-31, the open points below settled there: [[one-window-player-build]].

**DECIDED: "recc" to all eight (typed in the thread, 2026-12-29 10:36 PM ET; asked 12-28 3:15 AM ET). Don't re-ask:**
1. He logs in only as "Dustin (Player)"; the hidden Claude login runs the table. (Not a "player's eyes" filter in the
   Gamemaster window: it hides the map only; chat, journals, sidebar would spoil the kept stories.)
2. The one window is the Foundry app's own (Start Malus opens it, he picks "Dustin (Player)" on the join screen); the
   Chrome shortcut stays as a spare. (Not Chrome only with Foundry windowless.)
3. His player login gets the owner's buttons: Ready?, Tone, Practice night, Start tutorial, tastes quiz, tutorial hand-out.
4. The XP card comes to his player login when no person's Gamemaster window is in.
5. The owner sees the machine's health lines, never story secrets (a line that quotes the DM or the world shows as a count).
6. A Gamemaster's hand mid-session = log into Gamemaster in the same window (~40 s each way); no GM power on the player login.
7. The bridge restarts the hidden login by itself if it dies mid-game, and tells the table.
8. One build, at the END; coded in the cloud after the outage list, PC test behind the ones waiting.

**Found in the code (12-28):**
- `table.js` (#135) already makes the hidden login the table when no person's Gamemaster login is in; the 12-26 PC tests
  passed that way (fight, vehicles, sandbox check but `do-options`).
- "The table's own logins" already exist (`hand.js` `owner`, `bridge_say.py` `is_owner`, `gate.py` owners): a GM login, a
  player of the PC named by the setting "PC played from the GM login" (Gundrik since 11-17: so "Dustin (Player)" is one),
  or an id in `hand-config.json` `gate.owners`. The design reuses it as "the owner's seat"; no new setting.
- Only a person's Gamemaster window does these today: `> Combat:` lines (`combat.js` `hostUser`), the XP card and
  approval (`awards.js`, `awards.py`), Tone, the Ready?/Tone/Practice night/Start tutorial buttons, the tastes quiz,
  tutorial hand-out (`pick.js`), practice-night sound, "secret" GM-only lines, music (Foundry Tube is driven in the
  table's window and its sound needs one click after a load).

**Looked up:** no Foundry GM login can see as a player; module Player Perspective 1.4.2 (v14 verified, NOT vetted) swaps
map fog and token sight only. Foundry v13+ on Windows can run windowless (`node main.js --dataPath=...`, Node 24+ for v14).

**Open points for the PC (in the brief):** does Foundry Tube play from the headless hidden window (the build probes this
first; if not, the choice goes back to Dustin); is the gmPlays setting still Gundrik; does a practice night still need
his Gamemaster window after #135 (memory of 12-16 says yes; not rechecked).

**I got one thing wrong and corrected it in the thread:** practice nights do NOT yet run without his Gamemaster window.

Related: [[table-access]], [[table-window-build]], [[foundry-claude-gm-login]], [[practice-player-build]], [[build-queue]]
