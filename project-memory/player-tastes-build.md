---
name: player-tastes-build
description: Player tastes #77 BUILT and PASSED its PC step 2026-12-04 (c75a101, 665c538, 7b2e07d): quiz popup, My tastes, one private note per player in dm-kit/players/, nightly Haiku read; what the first PC step caught
metadata:
  type: project
---

Thread "Build player tastes" (2026-12-04). Brief `project-files/briefs/player-tastes.md` (its "Build notes" hold the details). Design: [[player-tastes-design]]. Queue: [[build-queue]].

**Live:** `> Table: quiz` / `/quiz` (GM) opens "What do you enjoy?" for each login that plays a PC; `> Table: tastes check` / `/quiz check` asks "Is this still right?"; `/tastes` or the panel's "My tastes" button opens a player's own note. Notes: `dm-kit/players/<slug>.md` (never in the campaign log). The bridge reads each ended night once (6 h after, 3 tries) with Haiku (`hand:tastes`); a new DM conversation's first prompt gets the `[What each player enjoys ...]` block; guide part `guide/session/tastes.md`. Check Malus: "Player notes" line.

**PC step:** run 1 (665c538) failed two privacy checks: a player window on the PC itself reached the bridge directly, skipping the relay. Fix 7b2e07d: a non-GM login's `/tastes` always goes through the GM window. Run 2 ALL PASSED, incl. the DM refusing to say what another player enjoys.

**Cost:** one read of a small night about 2,200 input tokens, 100-400 output, under $0.001, 4 s.

**Notes:** old feed nights (before this build) have no `who`, so they are marked read with 0 players. Test notes were moved aside to the PC's temp folder (malus-tastes-test-*), never deleted. Never quote a player's note in threads, briefs, issues or memory.

**Owed:** Dustin's own look (open /tastes himself); the quiz at the campaign's session zero.
