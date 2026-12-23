---
name: scatter-blast-build
description: Scatter #120 + Blast/Incendiary #121 build: state, choices, what was asked of Dustin, PC test
metadata:
  type: project
  modified: 2026-12-23T05:00:00Z
---

Thread "Fix scatter and Blast fight rules" (Dustin 12-20 05:17Z "add everything"). **PASSED 12-20 ~06:50Z, LIVE on main
20bde80 + test fix 74c2d36** (his card "Yes, run it now"): part t 37/37, misfires 63/63, table rules 37/37. #120 CLOSED.

**#121 CLOSED: "Only Ablaze, by the book"** (his card 12-20 08:03Z, don't re-ask): an Incendiary's Damage is "Special"
(Core p. 295), the system's Core item is Damage 0, so its hit did 0+SL. Now no damage, only 1+SL Ablaze; a double is
still a Critical (Core p. 159). **PASSED 12-23 first run, LIVE on main c646cbe** (`--only tmdr` 116/116, table rules
37/37). The thrower gains no Advantage from it: unopposed, only wounding gives +1 (Core p. 164), and Ablaze is no wound
yet. PC handed to the #110 check gaps thread ~05:55Z 12-23.
The review found, all fixed: strikeBlast gives every one the throw struck its Ablaze, nobody twice (a
second target, or a +1 SL that beats the shield after the Blast went off); a hit only the group bonus made is +0 SL (1
Ablaze); options.js rebuilt the held hit field by field and dropped a new fact (now `heldFacts`, tested); held-hit
note, button, nemesis hold, failure line, walls/hidden/error lines say Ablaze, not damage.

**Asked Dustin 12-20 05:22Z, recommended answers coded, no reply:** 1. no defence against a Blast (p. 297 "All
Characters within"); a defence that beat the throw spares only its maker; 2. no marker on the map, the effect plays at
the real landing spot.

**Choices:** a token behind a movement-blocking wall, or hidden, is named and left to the DM (book silent; he was told).
A wall stops a scattering weapon short. The landing point is not snapped to a square (a snap broke the half-distance
cap). One Blast per throw. Untrained thrower: no Qualities (Core p. 294), so no Blast, the line says why; an
Incendiary's Ablaze still reaches the one struck. Dice go on the cards as Rolls. A failed location die = applyDamage's
own "roll", never "body". Only Ablaze is given as a Condition. PCs caught get no held-hit wait (nothing to reroll).

Built: blast-engine.js (pure), fight.js scatterShot/strikeBlast/blastAt/scatterText/blastText, misfireWait kind
"scatter" (a PC with Fortune waits 30 s), options "scatter" moment, effects.js `landed` -> {point}. No guide line
(fight_start pack full). Test part t: force entries `scatter: [d10, 2d10]`, `blastLoc`. A skill item made with no
`modifier.value` totals NaN in 10.1.2 (the test helper gives every number). The scattered Bomb's own card shows no
scatter table (the system scatters only group "throwing"); code's Scatter card covers it. After a sync the hidden
Claude login keeps the old module until `node dm-kit/panel/claude-login.mjs` (no player in); BUILD changed.

Related: [[future-fight-rules-test]], [[misfire-build]], [[build-queue]], [[pc-step]]
