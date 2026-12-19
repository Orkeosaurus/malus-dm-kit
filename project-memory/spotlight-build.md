---
name: spotlight-build
description: Practice players #100 Build 2 (spotlight moments at the real table) as built, PASSED 2026-12-13; read before Build 3 or a spotlight fault
metadata:
  type: project
---

Thread "Build practice players Build 2" (Fable medium, 2026-12-13). Design: [[practice-player-design]] (decisions 8-10),
brief practice-players.md section 10. **PASSED 12-13, PC pass 3**, main 97a9d56 to dcac1e7. No model call.

**What it does:** each player at the table gets one moment a session of a kind they love. Code (panel/spotlight.py,
class Sheet; wired in bridge.py) picks the kind from their tastes note (love marks first, never "less", least recently
had), puts a `[Spotlight tonight ...]` block on a conversation's first prompt (after the notes block), takes the DM's
hidden `> Table: spotlight <player>[, <kind>]` mark, reminds privately on a player's prompt at 90 min and once more
45 min later (45 and 30 since 12-19, [[spotlight-sooner-build]]) (never in a fight), sooner for a quiet player (under half an even share of the last 30 min's lines, at
least 6 lines at the table, no moment yet), names a late joiner once, and answers `> Table: spotlight tally`. A
player missed tonight comes first next time. Sheets: dm-kit/players/spotlight-<mode>.json (practice night:
players/practice/). Settings in tastes-config.json (spotlight, remind_minutes, again_minutes, quiet_share,
quiet_window). DM how-to: dm-kit/guide/session/spotlight.md; closing.md step 5; prep.md. Logs, GET /tastes and Check
Malus hold counts only, never a name or kind. PC test: dm-kit/build-test/practice/test-spotlight.mjs (three made-up
players on the unbinned Tutorial copies, checks follow the sheet).

**PC step:** pass 1 six fails (five test faults: binned copies picked, DM gave a moment by itself so fixed counts
were wrong; one real: asked "was that for me?" the DM said "I can't say how I aim scenes"). Pass 2 one fail: the DM
said whose beat it was and who had least. Fix: the block itself now says never to tell that; asked, say only that
everyone gets a fair share. Pass 3 all passed, judge found nothing told.

**My readings (told to Dustin 12-13):** no code closing prompt exists, so the DM asks for the tally in its closing
reply; a "night" ends after session_gap_hours with nothing happening; a mark naming nobody comes back to the DM once;
asked outright, the DM now says it does not aim scenes at one player (keeps decision 9, players never learn of it).
**Seen, not fixed:** the sandbox DM marks moments quickly (three given in four turns), so a "moment" may be thin;
watch at a real session. The swarm's "merge to main after pass" can't be done: the PC only runs main, so a build is
pushed to main (Dustin's card) and tested at once.
