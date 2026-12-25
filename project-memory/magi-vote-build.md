---
name: magi-vote-build
description: The MAGI vote (#113) as built: branch, state, PC steps owed, readings, traps for its test
---

Thread "Build the MAGI 2-of-3 vote" (Opus 5.6, 12-24), on Dustin's "Swarm it at 6" (05:31Z). Design and his answers:
[[magi-vote-design]]. Brief `project-files/briefs/magi-vote.md`, "As built" at its end has every reading.

**State 12-24 ~07:00Z: BOTH PUSHES CODED on branch `claude/project-thread-vt5xi6`, merged with main, NOT on main.** Reviewed
on two axes and fixed; panel 2,178 and node 2,500 tests pass. His yes for the two PC steps was asked on a card at 05:33Z
("Run the MAGI vote's two PC tests when their turn comes?"): no answer yet.

**Owed, in order:**
1. `node dm-kit/build-test/magi-vote/trial.mjs` (12 min, ~216 calls, no Foundry): picks Opus's effort and Balthasar's model.
2. Push to main, then `node dm-kit/build-test/magi-vote/test-magi-vote.mjs` (15 min, 6 to 8 sandbox DM turns), then `--night`.
3. Bar met: `magi-config.json` sandbox `on`, campaign stays `off` until he has seen a vote at a sandbox night and says yes.
4. Republish the board and its sample from the repo ([[magi-board]]) when the feed's `vote` key is live. Close #113.

**Readings he has not been told one by one (in the brief):** a vote that fails kills nobody, the blow is rolled as written;
no vote when the foe is Engaged with somebody standing or can't act (code refuses the line); a DM's own call about a foe and
an Unconscious PC is sent back to the `> Attack:` line; a whisper's vote stays private; kept rulings go by the
conversation, its log and the cards.

**Unproven until the PC step:** whether Foundry's MCP lets a macro run 18 s (check 5). Fallback: the brief's "Traps".
The `claude` CLI in the cloud is not signed in, so no trial there.

**Test traps:** the panel suite in 3 parts on copies of the tree takes 25 s, but beside the node suite at high concurrency
old timing tests fail (test_refresh, test_opening, test_do_lines, test_meaning_bridge): run the two one after the other.
