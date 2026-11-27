---
name: roll-desk-build-2
description: Haiku roll desk #54 Build 2 (quiet nudges + tripped watches): PASSED 3f6d0cb 11-26, nudge follow-up PASSED 4d78f5b 11-27, sandbox only
metadata:
  type: project
---

Thread "Build Haiku rolls Build 2", started 2026-11-26 on Dustin's "work on something else as well". Design and his eight
"recc" answers: [[rolls-nudges-alerts-haiku-design]]; Build 1: [[roll-desk-build]]; brief
`project-files/briefs/haiku-rolls-nudges-alerts.md` sections 8-10, "Readings Build 2 chose" and its status line.

**PASSED 2026-11-26 at 3f6d0cb** (pushes 01c2014, ac6ecf6, 2634f08, 3f6d0cb; four PC steps of
`node dm-kit/build-test/roll-desk/test-nudges.mjs`). Live in the SANDBOX only; campaign nudges/watches stay `sonnet`
until Dustin plays it and says yes (decision 7). Not resolved: ask Dustin first ([[thread-resolve-rule]]).

What the PC steps taught (all fixed): nudge.md's own example invented a satchel (desk copied it); a push's "Not ..."
part leaked as "nobody says who sent the cart" (code now refuses 3 words of it: `kept_back`, `gives_away`); the watch
desk handed back after an OOC line and pulled NPCs in from the exchanges (now: note only); an ASK named a second PC
(code refuses); QUIET whenever a question hung on one PC (now QUIET only when players talk it over in table chat).

Follow-up on Dustin's word (11-27 "Fix it now"): the DM's question stays with its PC, an unanswered PC is not asked
again (`unanswered`, code refuses), a push when the question went unanswered. PASSED 4d78f5b 2026-11-27 (fifth PC step;
first PUSH seen). Minor, not failed: a push may end on the PC with most to do; desk drifts slightly from exact wording.
Separate bug found (not #54), sent to the coordinator 11-26: scribe.py note_pass holds Scribe.lock through its local
model call, so bridge.feed's Scribe.append (a player's /say) can wait minutes.
