---
name: foundry-automation-map
description: Wayfinder map #60 "let the system do every rule it can" (2026-11-24): Dustin's five "recc" answers on using WFRP4e/Foundry's own automation, its tickets and where findings go
metadata:
  type: project
  modified: 2026-11-24T06:54:52.540Z
---

Thread "Use more of Foundry's built-in automation" (2026-11-24). Dustin ran `/wayfinder` on a post "buy the Core
Rules module, it automates most of gameplay": owned since before 11-10; fights already use the system ([[fights-by-code-build]]).

**Dustin's five answers (2026-11-24 06:50 UTC, "recc" to all; don't re-ask):**
1. The map ends in a list (what the system and modules can do, what we use, a recommendation each) plus a build
   brief for each yes; settings changes are builds too, through a PC step.
2. "Foundry's tools" = WFRP4e system 10.1.2, the nine owned premium modules and the modules already installed.
   New installs and purchases are out ([[premium-module-shopping]], [[module-search-v14]]).
3. The system wins when it follows the book; our code only where the system does nothing or gets the book wrong;
   passed builds stay unless the system's way is clearly better (no rip-outs for tidiness).
4. Priority: fewer wrong rulings, then less DM usage, then fewer clicks.
5. Every part of play is in; magic and Psychology first, money and XP last.

**On GitHub:** map #60 (label wayfinder:map). Tickets: #61 research, the system outside attacks; #62 research, what
the DM and our code do by hand today; #63 research, installed helper modules; #64 task, a read-only PC step for the
world's wfrp4e settings and counts of scripted effects in the owned modules; #65 research, the takeover list
(blocked by #61-#64), which graduates the per-part grilling tickets; #66 grilling, whether tense moments outside a
fight run in rounds on Foundry's tracker (Dustin 2026-11-24 08:19 UTC: "shouldnt there be a out of combat round
system", "doesnt foundry already track that"; blocked by #61, #63). #62 CLOSED (be2dc2c): outside an attack the DM
does almost every rule by hand; round-end Conditions have no owner even in fights. #63 CLOSED (1a51f2c): GM Toolkit 9.2.0's
Advantage hooks (on by default) overlap fight.js and would double Advantage; its six settings were added to #64
for the PC step (fight tests passed, so probably off or idle). Reset Fortune and the system's awardExp fit the DM.
#61 CLOSED (c274ce6): the system applies little by itself (cards wait for a click; Stunned/Fear open test windows,
a GM's for NPCs); round-end rules need a started tracker; 15 bugs read (bug 9 = Blood Rot #49). Graduated: #67 task (sandbox
trial of round-end rules and four bugs, same PC step as #64), #68 grilling (who answers the system's cards and test
windows for NPCs; blocked by #64, #67). #65 now blocked by #64, #67. #66 CLOSED 2026-11-25 (Dustin: round 1 by card "Whenever a rule counts rounds", round 2 "all rec"; don't re-ask):
a ROUND COUNTER (CONTEXT.md term, f21174d) = the tracker outside a fight whenever a rule counts rounds; code opens it
when something starts ticking, the DM by a line otherwise; closes itself when nothing ticks unless the DM opened it;
only the DM moves rounds, by a line; moving the clock while something ticks is refused (like lights); quiet "Round N"
banner; no initiative, turn order, Advantage or fight engine; a fight takes the same counter over; PCs in the game on
the scene plus NPCs with something ticking. Its brief waits on #68 (who presses the cards).
NEXT: PC step #64 + #67 (Dustin 11-25 03:35 UTC "run the PC step now", new thread; charting thread resolved). Labels wayfinder:<type> don't exist: tickets carry a `Type:` line.

**Findings:** `project-files/research/foundry-automation/<slug>.md` on main. Glossary: CONTEXT.md "Who does the
rules" (the system, premium module, our code, by hand), 509e55a.

Thread on Opus (told Dustin he can say "switch to Fable"); research subagents on Fable.

Related: [[foundry-setup]], [[dm-usage-next-cuts]], [[failed-tests-no-prone]], [[workflow-rules-and-skills]]
