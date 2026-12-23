---
name: world-cards-build
description: World cards #114 Build 1: PASSED 12-19; what was built, the PC runs and fixes, the test script, what is owed
---

Thread "Build world cards Build 1" (2026-12-19, ran on Opus 5.5, not Fable: told him). Brief
`project-files/briefs/world-cards.md`, design [[world-cards-design]].

**State: LIVE, PC step PASSED 2026-12-19 ~20:30Z** (main 07c52c7 build, d1721f0 review fixes, then PC fixes to
a8ff345; brief line 12907be). #114 stays OPEN for Builds 2 and 3 (not started). PC freed ~20:30Z: guide room B4
thread told first (Dustin's card 20:22Z "Right after world cards"); it tells practice players Build 4 after.
Thread resolved on Dustin's "ok", 2026-12-19 7:24 PM ET.

**PC runs:** 1 at 41cf76a stopped at the test's own street lookup (fixed: names from sandbox start.json). 2 at
763ffcd: the whole evening, refresh, scribe passed; quiz 9/10 (Q5: the DM answered "what does it hide" from the
summary, which carries no Secrets by the brief). Fix: summary ends "More on the card: <sections left out>" (Secrets,
Players know), brief's block spec updated. 3 (`--quiz-only`): the DM named the Secrets and path but said "not in my
notes" unread; fix: guide part "never not-in-my-notes while the card is unread", quiz says reading is fine. 4 at
a8ff345: 10/10, 1,694 unit tests OK.
Side fixes: restart-bridge.mjs starts the bridge through Windows (41cf76a, per pc-step.md's 12-19 rule; proved);
the test's seeded ford ruling had given Fatigued on a failure (against his rule) and the sandbox DM logged it as a
question for him: settled in sandbox-log (a8ff345), told him. A cloud edit to sandbox-log met the DM's own line:
reverted, PC synced, made again on top (CLAUDE.md's way).

**What it is:** `dm-kit/panel/world_cards.py` (cards, Recall, scene file, SceneWatch). Folders `world\`, `scenes\`
(campaign) and `sandbox\world\`, `sandbox\scenes\`; sandbox start cards in `sandbox\start\world\`. Blocks
`[world <slug>]` and `[note scene]` (notes.py). Bridge: `_world_block` on every non-desk prompt, a place brings its
people via NPC recall `brought`, reminder from `scene_watch.due`, fresh start carries tonight's summaries (6 KB) +
cards the kept exchanges name; handover heading "This scene so far". Scribe: summaries head its pass, covered passes
skip the model, rollup from summaries. Check Malus "World cards" row; usage report counts. Switch `world_cards` in
watch-config (default on). Guide +1 line (Records row), parts records/world-cards.md and scenes.md.

**Test:** `node dm-kit/build-test/world-cards/test-world-cards.mjs` (~13 sandbox DM turns + up to 15 min scribe
wait); `--peek-only` checks 0-2, no DM turn; `--quiz-only` checks 0-2 + fresh conversation (keep 0) + quiz + Check
Malus row, ~4 DM turns. Seeded wc-* cards move to panel\logs\world-cards-test-<stamp>. The sandbox DM's own cards
from run 2 (lantern-men, horse-charm) stay in sandbox\world\ as sandbox play.
