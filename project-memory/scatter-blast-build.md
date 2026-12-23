---
name: scatter-blast-build
description: Scatter #120 + Blast/Incendiary #121 build: state, branch, choices, questions put to Dustin, PC test
metadata:
  type: project
  modified: 2026-12-20T06:05:00Z
---

Thread "Fix scatter and Blast fight rules" (Dustin 12-20 05:17Z "add everything": #120+#121 one thread, after the
fight fixes #119/#122/#124/#125). **CODED 12-20 on branch claude/project-thread-sbgk6u (b78e25d), NOT on main.**
Merge + PC step (`test-fight-rules.mjs --only t`, t1-t8) only in its turn after #125's, with his yes. #125 PASSED
~06:05Z 12-20 and freed the PC. **His card "Yes, run it now" 06:22Z: ON MAIN 20bde80 (rebased; 2030/2030 node,
panel OK); PC step started ~06:25Z (RC cse_011nMT7uj29xFs7K4bzBKf5i): `--only mt` + test-table-rules.mjs.**
Pass 1: m 63/63, table rules 37/37, t7 Ablaze + t8 untrained PASS; 6 FAILs all one test-side cause: a skill item
made with no `modifier.value` totals NaN in 10.1.2, so trained throws had target null. Fixed in the test (74c2d36:
the helper gives modifier/advances/advanced/grouped, set-up stops on a NaN total). **Pass 2 at 74c2d36: part t 37
PASS 0 FAIL 0 GAP. PASSED 12-20 ~06:50Z; LIVE on main 20bde80 + 74c2d36; #120 CLOSED; PC free.** Open: card
"Stop an Incendiary's hit from also doing SL damage?" (recc "Only Ablaze, by the book": Core p. 295 Damage
"Special***", the footnote gives only 1+SL Ablaze; the system's Core item is Damage 0, so its hit did 0+SL = 3).
#121 stays open until his answer. **The recommended fix is CODED on branch sbgk6u at c1e0354 (on top of main 7d3d583),
NOT on main:** ablazeOnly(item) = Incendiary with no Damage number; settle skips applyDamage (the card and flag say
why, and the guard still refuses), the line says "does no damage of its own", a double is still a Critical (Core
p. 159), and the held-hit note/hold count its Ablaze. t7 checks that the struck one's Wounds are unchanged. If he
says yes: rebase, push to main, PC `--only t` (in its turn after #118's, or now if the PC is free), close #121. If
"Keep the SL damage": drop c1e0354 and close #121. The scattered Bomb's own card shows no scatter table (the system scatters only
group "throwing"); code's own Scatter card covers it. #125's tip: the hidden
Claude login keeps the old narrator module after a sync until `node dm-kit/panel/claude-login.mjs` (no player in);
check the test's build line passes. A trial
rebase over main 1819a81 (with #122, #124, #125) had only 2 trivial fight.js conflicts (the import line: keep both;
BUILD: put scatter/Blast first, keep the rest) and then 2030/2030 node tests passed.

**Asked Dustin 12-20 05:22Z, recommended answers coded, no reply yet:** 1. no defence against a Blast (p. 297 "All
Characters within"); a defence that beat the throw spares only its maker; 2. no marker/item on the map, the effect
plays at the real landing spot.

**Changed after code review (tell him; his 05:22Z message said otherwise):** a token behind a movement-blocking wall
is NOT hit by code, it is named and left to the DM (book silent; "code never invents"). A wall still stops a
scattering weapon short. Landing point not snapped to a square (a snap broke the half-distance cap). One Blast per
throw (a `blasted` set keyed by the attack message). Untrained thrower: the system drops Qualities (Core p. 294), so
no Blast; the line says why (`unusedBlast`), and an Incendiary's 1+SL Ablaze still reaches the one struck. Dice go on
the cards as Rolls (Dice So Nice). A failed hit-location die falls back to applyDamage's own "roll", never "body".

Built: blast-engine.js (pure), fight.js scatterShot/blastAt/scatterText/blastText/scatterHoldLine, misfireWait kind
"scatter" (PC with Fortune waits 30 s), options "scatter" moment, effects.js `landed` -> {point}. PCs caught go
through spellHarm (as misfires): no held-hit wait, nothing to reroll. Only Ablaze is given as a Condition. No guide
line (fight_start pack full). Test part t: thrower trained in Ranged (Throwing)/(Explosives); force entries take
`scatter: [d10, 2d10]` and `blastLoc`. Memory mirror to the repo not yet run (do it at merge).

Related: [[future-fight-rules-test]], [[misfire-build]], [[build-queue]], [[pc-step]]
