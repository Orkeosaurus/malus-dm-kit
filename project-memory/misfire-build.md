---
name: misfire-build
description: Misfires by code #119: PASSED 12-20, what it does, Dustin's answers, PC test and WFRP4e facts learned
metadata:
  type: project
  modified: 2026-12-20T05:45:00Z
---

Thread "Fix weapon misfires in fights" (Dustin 12-20 02:45Z "start 119 122 124 125"). **DONE, PASSED 12-20 (PC pass 2
at bd8f9db: --only mt 77 PASS 0 FAIL, 8 GAPs all #120/#121; pass 1 at 83f9d81: table rules 37/37, part r all PASS).
LIVE on main 83f9d81 + bd8f9db, on his card "Yes, run it now" 05:16Z. #119 CLOSED. PC free from ~05:30Z 12-20;
the #122 two-weapon thread told (next on the PC).** Thread resolved on his "ok" 12-20 06:22Z.

**Dustin 12-20 04:02Z "recc" to both (don't re-ask):** 1 the gun comes off the sheet (one from a stack); 2 a PC holding
Fortune gets 30 s (DEAR_MS) to reroll the shot before it lands. Stated, not asked: primary arm from the sheet, TB and
that arm's armour off, crits/0 Wounds/Fate as any hit, NPCs the same.

What it does (fight.js): onFailedShot waits (PC with Fortune), then markLanded at once, then applyMisfire (spellHarm on
`actor.mainArmLoc`, then one weapon off; a self-ammo weapon such as a Bomb was spent by the throw, so none more), then
the Oops! still rolls; a stray shot that finds an Engaged bystander is no Fumble (his answer 6), so no misfire; a target
gone during the wait gets `misfireAloneLine`. Options note moment "misfire". No guide line: the fight_start pack
(tracker, attacks, engaged-advantage, npc-turns, round-end) is at 8,186 of 8,192 bytes (test_pages.py). Not covered: a
shot at no target never reaches the engine, so it never misfires.

**LESSON (PC pass 2):** a fix commit that leaves a module's BUILD string the same leaves the hidden login on the old
file (the test reloads only when BUILD changes; shopping #95 hit it too). Change BUILD, or the PC step runs
`node dm-kit/panel/claude-login.mjs` first.

**WFRP4e 10.1.2 facts:** a failed ranged attack gets "OPPOSED.FailedRanged" and no opposed handler. `test.reroll()`
makes a NEW message with `context.previousMessage` = the old id and deletes `preData.roll` (a test sets the die by
wrapping `t.rollDices`, then `t.useFortune("reroll")`, which does not await). A weapon's `quantity` is how many are
carried. A ranged weapon with no ammunition group is its own ammo (`preData.ammoId` = the weapon; handleAmmo spends one
per throw). Equipping a third weapon throws "You can't equip any more weapons". Effect script 07tvKnPT8ICtv2us deletes
a misfire unless the roll is 100.

Related: [[future-fight-rules-test]], [[build-queue]], [[fights-by-code-build]], [[pc-step]]
