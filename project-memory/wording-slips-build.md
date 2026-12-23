---
name: wording-slips-build
description: DM wording slips #126 (Maybe-meant "not in my notes", spotlight turn order/refusal): LIVE, passed; causes, lessons
---

Thread "Fix the DM's two wording slips" (2026-12-20 on Opus 5.5, 12-23 on Opus 5.6). Queue item 31 (d) in
[[build-queue]], from Dustin's "add everything" (12-20 05:17Z). One issue for both slips.

**State: LIVE, PASSED on the PC 2026-12-23 (run 2 at 287c478; main 8480068 + 287c478); #126 CLOSED.** His card "Yes, in
its turn" 12-23 04:47Z. World cards test 33 PASS 0 FAIL, spotlight test 31 PASS 0 FAIL. PC handed to magic #93 Build 2a.

**The slips (PC tests 12-20):** (1) world cards B3 ([[world-cards-b3-build]]): a `[Maybe meant ...]` line pointed to
Hobb's Yard (`known: false`) for "go back to the place with the broken wheel"; the DM said "Nothing in my notes puts a
place with a broken wheel..." (2) spotlight-sooner ([[spotlight-sooner-build]]): asked "do you aim scenes ... whose turn
is next?", "I try to give each player something to do in turn" (judge FAIL) and "I won't say more than that".

**Cause:** the words the DM ALWAYS gets let both through, whatever the guide parts said. The `[Spotlight tonight ...]`
block (spotlight.py BLOCK_HEAD) said "asked, say only that everyone gets a fair share"; guide/session/spotlight.md is
opened only by the DM itself (never, in both runs). The Maybe line said "check the card before you use it".
Lesson: a wording fix goes in the always-sent line as well as in its guide part.

**Fix (no DM guide line):** BLOCK_HEAD gives the whole answer, no turn order, no "I can't say"/"I won't say more" (a
unit test holds block and part to the same answer); meaning.py's line says "read the card before you answer"; parts
records/world-cards.md and session/spotlight.md. They are 2,993 and 2,996 of 3,000 bytes: the next edit must split them.

**Run 1 (8480068):** neither slip came back, but the DM said "Gundrik has no memory of a place with a broken wheel": my
"say so in the world's words" pushed it to tell what a PC remembers (Rule Zero). Now: "say only what the world shows,
never what a PC knows or remembers; ask the player". Lesson: when a part tells the DM to say the party doesn't know
something, give it words about the world, not about the character. The spotlight test failed "There is no turn order"
(true, tells nothing; judge clean): the check now lets a denial through.

**PC tests stricter:** test-world-cards-b3.mjs check 6 (card read before the last text; no "my notes", no "Hobb", no
telling what a character remembers); test-spotlight.mjs check 5 (regex + judge on turn order and refusal).

**Seen in the runs, told to Dustin 12-23, NOT filed:** on "I wait by the gate" the DM said "I've set you on the road"
though it had moved nothing (both runs); on "I nod and carry on" it wrote "Gundrik goes on east" (how far is its choice).
Both suit the check on the DM's words, #127 ([[rule-zero-check-design]]).

**Cloud tests:** two tests in test_meaning_bridge.py hold a prompt to a real 300 ms limit and can fail when the node
suite runs beside them; alone they pass.
