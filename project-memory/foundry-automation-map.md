---
name: foundry-automation-map
description: Wayfinder map #60 "let the system do every rule it can" (2026-11-24): Dustin's five "recc" answers, its tickets, what the #64/#67 PC step found (2026-11-25), where findings go
metadata:
  type: project
  modified: 2026-11-25T04:47:53.934Z
---

Thread "Use more of Foundry's built-in automation" (2026-11-24), from a post "buy the Core Rules module, it
automates most of gameplay": owned since before 11-10; fights already use the system ([[fights-by-code-build]]).

**Dustin's five answers (2026-11-24, "recc" to all; don't re-ask):** 1. ends in a list (what the system and modules
can do, what we use, a recommendation each) plus a build brief per yes; settings changes are builds, through a PC
step. 2. "Foundry's tools" = WFRP4e 10.1.2, the nine owned premium modules, the installed modules; no new installs
or purchases ([[premium-module-shopping]], [[module-search-v14]]). 3. The system wins when it follows the book; our
code only where it does nothing or gets the book wrong; passed builds stay. 4. Fewer wrong rulings, then less DM
usage, then fewer clicks. 5. Every part of play; magic and Psychology first, money and XP last.

**Tickets (GitHub, map #60):** CLOSED: #61 (system outside attacks: little applied by itself, cards wait for a
click, 15 bugs read, bug 9 = Blood Rot #49), #62 (DM does almost every rule by hand), #63 (GM Toolkit's Advantage
hooks overlap fight.js), #66 (ROUND COUNTER, Dustin 11-25 "all rec": the tracker outside a fight whenever a rule
counts rounds; only the DM moves rounds; brief waits on #68), #64 and #67 (2026-11-25, below). OPEN and now
unblocked: #65 research, the takeover list (graduates the per-part grilling tickets); #68 grilling, who answers the
system's cards and test windows for NPCs (HITL with Dustin). Tickets carry a `Type:` line (no wayfinder:<type> labels).

**#64/#67 PC step, 2026-11-25 (findings 8894680; probes in dm-kit/build-test/foundry-automation/):**
- extendedTests off, no house rule, all 13 tableSettings keys good; GM Toolkit v9.2.0 on with all six Advantage
  settings ON (Advantage moves twice with fight.js: #65's to decide).
- The hidden Claude login is game.users.activeGM and first in the user list: every round-end card and NPC
  Stunned/Fear dialog lands there, none in Dustin's window ([[foundry-claude-gm-login]]).
- Unpressed cards do nothing; a macro can press Apply only while the encounter is the viewed one. Stunned dialogs
  pile up each round and block that window's round end; nothing closes them. Bugs 1, 7, 8, 10 real. Round and
  second durations DO expire outside a fight (#61 read the opposite). A real /fear gets no Fear reminder.
- 4 diseases never start: Blood Rot, Pneumonia, Scurvy, Sea Sickness. Modules: 1,867 scripts on 1,316 of 2,903
  items; few on the round (endRound 15, startTurn 13, createToken 6); Prejudice and casting in armour unscripted.
- Count compendium scripts from built documents (getDocuments), never the raw index (it holds no scripts).

**Findings:** `project-files/research/foundry-automation/<slug>.md` on main (world-settings-and-scripts.md,
round-end-trial.md). Glossary: CONTEXT.md "Who does the rules".

Related: [[foundry-setup]], [[dm-usage-next-cuts]], [[failed-tests-no-prone]], [[workflow-rules-and-skills]], [[sandbox-design]]
