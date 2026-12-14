---
name: guide-room-build
description: Guide room #108 Build 1 as built and PASSED 2026-12-14: what moved, triggers, cap, PC results, what B2 inherits
metadata:
  type: project
---

Thread "Build guide room Build 1" (Opus 5.5 medium: Fable cap maxed), 2026-12-14. Dustin's card yes 08:10Z for
main + PC step. **PASSED 12-14 on the PC (main b3b673a, fixes 959b0b6).**

**Size:** guide 148,982 -> 135,272 bytes; cap 144,000 (test_pages.py GUIDE_CAP). Conversation start (the
script's own A/B turn): 88,185 -> 83,035 tokens (-5,150). Last real start before the build: sandbox 97,465 (12-13);
no real start after yet.

**Moved word for word, stub left:** Deathblow, Shooting into Melee, Leaping and falling, A roll you did not call,
PC against PC, Assistance, Darkness, rest of Corruption exposure (into exposure.md), A change that did not happen;
whole sections "The roll brief"+Quiet nudges (guide/rolls/) and the scribe (guide/helper/scribe.md) come only
while on. 75 date stamps to docs/guide-history.md (Dustin's name kept). Round's end said once. Other "twice-said"
pairs were not word-for-word and stayed.

**Triggers (pages.py):** events deathblow, shot_melee, fall, unasked_roll (bridge's own, from roll fields),
failed_change, roll_desk_on, roll_desk_nudges, scribe. Words (players' [As PC] lines + whispers, whole word,
endings + possessive, {pc} = another PC) on shooting-melee, leap-fall, pc-vs-pc, assistance, darkness, and
exposure.md (mutant, warpstone, daemon, beastman/men, cultist: added after the PC DM skipped the Endurance test
for searching a mutant's body, a miss that predates the build). usage.jsonl parts_brought: {"file","by":"words"}.
Desks: configs take `part:guide/...` whole; nothing_lost.py shows 0 sentences lost for fight desk, roll desk,
practice judge.

**PC proof:** `node dm-kit/build-test/guide-room/situations.mjs` (12 situations + start A/B; --only a-l, --no-turn).
All passed (run 1: 9/12, two checks too strict, fixed; rerun g, h, l passed). Rule Zero clean. 1,336 panel tests.

**B2 (not started):** fight how-to on "Combat started", passes only after a whole practice-night fight.
