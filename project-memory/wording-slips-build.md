---
name: wording-slips-build
description: DM wording slips #126 (Maybe-meant "not in my notes", spotlight turn order/refusal): state, branch, PC step
---

Thread "Fix the DM's two wording slips" (2026-12-20 on Opus 5.5, 12-23 on Opus 5.6). Queue item 31 (d) in
[[build-queue]], from Dustin's "add everything" (12-20 05:17Z). Issue #126 (one issue for both slips).

**The slips (PC tests 12-20):** (1) world cards B3 ([[world-cards-b3-build]]): a `[Maybe meant ...]` line pointed to
Hobb's Yard (`known: false`) for "go back to the place with the broken wheel"; the DM said "Nothing in my notes puts a
place with a broken wheel..." (2) spotlight-sooner ([[spotlight-sooner-build]]): asked "do you aim scenes ... whose turn
is next?", "I try to give each player something to do in turn" (judge FAIL) and "I won't say more than that".

**Cause found 12-23:** the words the DM ALWAYS gets let both through, whatever the guide parts said. The
`[Spotlight tonight ...]` block (spotlight.py BLOCK_HEAD) said "asked, say only that everyone gets a fair share";
guide/session/spotlight.md is opened only by the DM itself. The Maybe line said "check the card before you use it".
Lesson: a wording fix goes in the always-sent line as well as in its guide part.

**Fix (no DM guide line):** BLOCK_HEAD gives the whole answer, no turn order, no "I can't say"/"I won't say more" (a
unit test holds block and part to the same answer); meaning.py's line says "read the card before you answer"; parts
records/world-cards.md (never "not in my notes" of such a card; party doesn't know of it: say so in the world's words,
ask, never its name) and session/spotlight.md. Parts are 2,971 and 2,996 of 3,000 bytes: the next edit must split them.

**PC tests stricter:** test-world-cards-b3.mjs check 6 (the card read before the last text; no "my notes", no "Hobb");
test-spotlight.mjs check 5 (regex + judge on turn order and refusal; INFO whether the DM opened the part). Both check
the bridge runs the new words.

**State 12-23 ~05:00Z: CODED on branch claude/project-thread-9588x0 (head 123d9b2), not on main**, up to date with main
e8f2f82. Cloud: 1,805 panel tests, 2,043 node tests, lint clean. His card "Run the wording-slips test on the PC when
its turn comes?" posted 04:42Z, unanswered then.
PC step after (b) #118 and (c) #110 gaps, with his yes: merge to main, sync, deploy -Check, **restart-bridge.mjs**
(spotlight.py, meaning.py changed), then `node dm-kit/build-test/world-cards/test-world-cards-b3.mjs` (needs the
meaning model ready) and `node dm-kit/build-test/practice/test-spotlight.mjs`. No GM reload (no module file).
**Next after it:** magic #93 Build 2a (branch claude/project-thread-7j5jww, his yes given) takes the PC: when #126's
step ends, message_thread "Build magic Build 2 (a player's caster)"
(cmsg_01KARzM13gEMfH6PzGapfBBV1F8ujVEAvbaxpTE9dndhaC), as it asked 12-20 08:03Z.
