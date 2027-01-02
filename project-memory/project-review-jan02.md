---
name: project-review-jan02
description: Whole-project review of 2027-01-02 (Fable 5.2): doc URL, 12 ranked findings, picks
metadata:
  type: project
---

Thread "Review the whole project" (Fable 5.2, high), on Dustin's "create a holistic review of the project using fable 5.2"
(1-2 12:31 AM ET). The review is a Claude Doc: https://claude.ai/artifact/MW5qbbkkxRB1LeFqkfQZnx. Suggestions only:
NOTHING is decided until he picks. Earlier reviews: [[project-review-dec22]], [[project-review-pass3]]; the doc's table
"Earlier review items, 1 to 29" gives each one's state on 1-2.

Ranked findings (main 721f4f1; evidence is in the doc):
1. The PC's Claude Code sign-in ends about 1-6 (Check Malus 12-26: 11 more days; it ended once, 12-11, 662 failed tries).
   Check Malus warns only from 3 days, and only Start Malus and the player shortcut run it: the sign-in start and PC steps
   pass `-NoCheck` (last run 12-26). He signs in (`claude auth login`); build: warn from 10 days, the sync job looks daily;
   his option: `claude setup-token` (one-year key for the bridge; PC steps still need the normal sign-in).
2. The DM has a shell: `bridge_reader.py` starts it with `--permission-mode acceptEdits` and no deny list, while the fight
   desk, rules clerk and table hand use `dontAsk`. usage.jsonl: 77 shell calls in 63 turns (Bash 73, PowerShell 4), 8 logged
   an error, 69 none. acceptEdits lets rm, mv, cp, sed run inside dm-kit unasked (Claude Code docs). 147 Foundry tools
   offered (14 delete), 33 used. One build: `dontAsk`, no shell (he agreed 11-19), fewer tools, code and guide read-only.
3. All three players sat at the table once (11-20, 65 minutes); 2,913 commits since. First step: a ten-minute join test.
4. Sandbox and campaign are two machines: Haiku desks tell fights, rolls, nudges, watches in the sandbox, the Sonnet DM in
   the campaign; MAGI vote on / off. Campaign mode: 230 DM turns ever. Fight desk: 46 fights, ended 8. Decide the desks,
   name a "night one" switch set, rehearse it; new builds land off in the campaign until his tick.
5. No runner for the 161 PC test scripts (`test-*.mjs` in dm-kit/build-test): a nightly run (needs his standing yes).
6. No copy of the world off the PC as of 12-26 (OneDrive asleep). 7. Swarm and game share the plan (69% on 1-2, reset
   Tuesday 7 PM ET): a reserve before a planned night. 8. Practice nights are nearly all fights: 18 of 35 scenarios never
   played, tutorial never clean; 4 nights, 22 runs, 10 clean, 24 issues; 68 slips in 487 DM turns; a non-fight night, and
   one night on Sonnet 5.6 as a measurement. 9. 49 owed looks: what is not ticked stays off on night one. 10. Records over
   their limits (MEMORY.md 16 KB, build-queue.md 25 KB, 275 branches: 245 merged, 30 not). 11. Held: Foundry 14.371,
   WFRP4e 10.2.1, Windows 10 extended updates (to 2027-10-12). 12. Small: the wait at the table is not measured; 104 of
   521 Do lines fail; the local model still tries to start; about 140 old `.bak` files in the DM's folder on the PC.

Not reopened (his decisions): no feature freeze, DM on Sonnet, active hours, WFRP4e hold, his yes before each PC test.

For a later review: read-only folder access to `J:\warhammer fantasy roleplay` (preapproved) reaches `Malus DM\panel\logs`;
stage the files, never commit them. `usage.jsonl` lines carry `tools` (tool names per DM turn); its `total_cost_usd` is
cumulative per process, never sum it: use `usage_report.py --all`. Count again before hand-off: a second pass here found
six stale figures. In a Claude Doc, an insert at the "end" of a heading's section lands after the pending blocks that
follow it: check the outline's order at the end.

**Picks:** his "swarm it" (1-2 3:27 AM ET), read by the coordinator as a go on what can be built. Started: finding 2 ([[dm-access-build]]), 5 ([[nightly-tests-build]], #229), 1 with 12's code parts ([[sign-in-warning-build]]). Finding 10 tidied by this thread 1-2: queue note cut from 27,078 to about 17,000 bytes, index from 17,120 to 10,617 (finished builds now in [[live-builds]]), branches listed, none deleted without his yes. Open: 4 and 7 need his answers; 8 needs PC time after the line, and the 50 extra practice scenes of 12-28 (branch claude/project-thread-51n3cs, never placed) fit it; 3, 6, 9, 11 are his own.
