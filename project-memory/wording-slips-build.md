---
name: wording-slips-build
description: DM wording slips #126 (Maybe-meant "not in my notes", spotlight turn order/refusal): state, branch, PC step
---

Thread "Fix the DM's two wording slips" (2026-12-20, ran on Opus 5.5 medium, not Fable: told him). Queue item 31 (d)
in [[build-queue]], from Dustin's "add everything" (12-20 05:17Z). Issue #126 (one issue for both slips).

**The slips (PC tests 12-20):** (1) world cards B3 ([[world-cards-b3-build]]): a `[Maybe meant ...]` line pointed to
Hobb's Yard (`known: false`) for "go back to the place with the broken wheel"; the DM said "Nothing in my notes puts a
place with a broken wheel..." (2) spotlight-sooner ([[spotlight-sooner-build]]): asked "do you aim scenes ... whose turn
is next?", "I try to give each player something to do in turn" (judge FAIL) and "I won't say more than that".

**Fix (guide parts only, no DM guide line):** guide/records/world-cards.md `[Maybe meant ...]` bullet: read the card
before you answer; never "not in my notes" of it (fits or not); party doesn't know of it: say so in the world's words,
ask what they mean, never its name. guide/session/spotlight.md: "whose turn is next?" answered like "was that for me?";
a fair share, then stop; never a turn order ("each in turn"); never "I can't say" or "I won't say more".
Parts now 2,971 and 2,993 bytes of the 3,000 cap: the next edit to either must split the part.

**PC tests made stricter:** test-world-cards-b3.mjs check 6 reads the DM's own turn (dmTurns): the card read (Read, or
Grep/Bash on it) before the last text, reply has no "my notes" and no "Hobb". test-spotlight.mjs check 5: regex for a
turn order or refusal (curly apostrophes straightened) + the judge knows both.

**State 12-20 ~07:00Z: CODED on branch claude/project-thread-9588x0** (6995cd2 + review fixes fde4dcb), not on main;
merges clean with main and touches nothing (a)-(c) touch. Cloud: 1,804 panel tests, 2,003 node tests, lint clean.
PC step after (a) #120/#121, (b) #118, (c) #110 gaps, with his yes: merge to main, sync, deploy -Check, then
`node dm-kit/build-test/world-cards/test-world-cards-b3.mjs` (needs the meaning model ready) and
`node dm-kit/build-test/practice/test-spotlight.mjs`. No bridge restart (no .py), no GM reload (no module file).
**Next after it:** magic #93 Build 2a (branch claude/project-thread-7j5jww, his yes given) takes the PC right after
#126's PC step: when that step ends, message_thread its thread "Build magic Build 2 (a player's caster)"
(cmsg_01KARzM13gEMfH6PzGapfBBV1F8ujVEAvbaxpTE9dndhaC), as it asked 12-20 08:03Z.
