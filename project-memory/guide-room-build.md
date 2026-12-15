---
name: guide-room-build
description: Guide room #108 Builds 1 and 2 as built and PASSED (12-14, 12-15): what moved, triggers, cap, PC results, findings
metadata:
  type: project
---

Thread "Build guide room Build 1" (Opus 5.5 medium: Fable cap maxed), 2026-12-14. Dustin's card yes 08:10Z for
main + PC step. **PASSED 12-14 on the PC (main b3b673a, fixes 959b0b6).**

**Size:** guide 148,982 -> 135,272 bytes; cap 144,000 (test_pages.py GUIDE_CAP). Conversation start (the
script's own A/B turn): 88,185 -> 83,035 tokens (-5,150). Last real start before the build: sandbox 97,465 (12-13).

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

**B2 LIVE and PASSED 12-15** (main 09aa405, test fixes 3e12b0e, 0c0701e, 4265d3d; thread "Build guide room Build 2",
Opus 5.5 medium; Dustin's cards: yes 04:57Z, "Pass it, file the slips" 07:28Z). Guide 135,272 -> 127,622; cap
136,000. Start A/B 83,758 -> 80,839 (-2,919); real starts ~89-91K vs 97,465 before B1. 1,354 tests OK. Parts
guide/fights/ tracker, attacks, engaged-advantage, npc-turns, round-end (on "Combat started" AND any prompt while the
DM's fight is on, bridge `_fight_events`: squeeze, fresh conv, restart, hand-started fight), round-counter (counter
lines), desk (desk report). Prompt-top blocks read only for fight_back/desk_report (never squeeze quotes). XP bullet
stayed in Rules. Proof: fight-situations.mjs, then fight-night.mjs (--cap 90 for two whole runs; sandbox fights held
with the DM via POST /fight; hidden login records NPC moves vs Run). Night 2026-12-15_0051 run 1 = whole fight, every
check clean; check 1 now reads the DM's start/end lines (a run can hit 45 turns inside windows.mjs's 30 s wait).
**Filed #110 (not placed):** DM passed a quiet player's turn, moved a PC token itself, narrated a PC walking, chose a
player's Fate option; own-roll check flags rolls the DM set aside; practice.js recorder counts the round counter's
Combat as a fight (watch.js/bridge use isFight, fine). Details: brief "Build 2 as built".
