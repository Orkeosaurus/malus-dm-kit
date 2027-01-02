---
name: practice-more-scenes-build
description: The 50 extra practice scenes (outage plan item 3): on a branch, PC step owed; read before testing
metadata:
  type: project
---

Thread "Write the missing practice scenes" (Fable, 2026-12-28 UTC; outage plan item 3, [[outage-work-plan]]).

**State: CODED on branch `claude/project-thread-51n3cs` (c432214), NOT on main; PC step owed. It had no place in the PC line until 1-2: now at the END of the queue, after the nightly tests #229 (coordinator 1-2 4:10 AM ET; [[build-queue]]). On 1-2 the branch was about 750 commits behind main: take main in first, a trial merge shows clashes.**
Handoff with everything: `project-files/briefs/handoff-practice-scenes.md` (on the branch).

- 50 new scenarios in `dm-kit/practice/scenarios/` (84 now); `not-practiced.json` down from 76 to 26, each a real
  reason (sound, a player's own panel or sheet presses, days of healing, GM-only, not set up).
- Code: a scenario's own `say` wins over the card's (lint refuses a "(stage direction)" opening); must-sees
  `MUST_SEE_DM` and `dm:<words>` are looked for in the DM's replies only; `alert`, `spend-note`, `npc-roll`, `clerk`.
- PC test: `node dm-kit/build-test/practice/test-more-scenes.mjs` (six scenes, ~70 DM turns, est. 30-40 min, $2-3).
- Cloud checks all green 12-28 (panel 2,392, node 2,913).
- My readings, not his decisions: spells, prayers, mounts and the nudge stay unpractised (a stand-in cannot press
  them); plain-word must-sees are weak on purpose and the first PC run will show which to tighten; new scenes
  play first on the next nights (least-run first), about four nights at the 150 cap.

Related: [[practice-scenes-build]], [[practice-player-design]].
