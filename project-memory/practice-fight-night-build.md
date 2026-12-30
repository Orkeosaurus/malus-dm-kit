---
name: practice-fight-night-build
description: Practice fight night on current code (review item 14): its result, how to run it again, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (Opus 5.6, 12-26), on Dustin's "sawrm it" (12-26 02:50Z). Brief
`project-files/briefs/practice-fight-night.md` (the PC step is in it). No game file changed.

**PLAYED 12-29 10:57 PM to 12:05 AM ET (night `2026-12-29_2257`, kit d9fb3e3f), on his card 12-26 "Yes, several fights":** death-fate,
melee and scatter to their 45-turn limit, surprise 15 turns; 151 DM turns, 67 minutes, $4.83 at list price. (Three tries on 12-27
were ended by the power, [[pc-unclean-restarts]].) Code finished every attack and Critical Wound it began, no errors.
Filed, and fixed in the cloud 12-30, PC test owed ([[fight-slips-build]]): **#169** a Fortune reroll pressed after the turn has passed uses up the new turn;
**#170** a sheet attack at no target, then a target and Reroll: the point buys nothing; **#171** a wound undone by How Did That Miss? still
owes its infection test; **#172** the DM's notes to itself before a tool call are told to the table; **#173** five small ones.

**NOT PROVED by it:** a fight played to its end; misfire #119, scatter #120, Blast #121, two weapons #122, Surprise #123 and #124, a
shot into a melee, a fall. Stubborn and silent stand-ins talk for whole rounds, so 45 turns were 4 to 11 rounds.
**SECOND NIGHT (his card 12-30 2:00 AM ET "Yes, at the end of the PC line", don't re-ask):** only misfires, scatter, Blasts, two weapons
and Surprise, about an hour, $4 at list price, his Gamemaster window in (ask for it only when the PC is free). Cloud-ready 12-30 on
branch claude/project-thread-ktqwva, NOT on main; place 13 in [[build-queue]]; the PC step is Part 2 of the brief: merge main, then
`node dm-kit/build-test/practice/try-kit.mjs` (3 minutes, no model), then `fight-night.mjs --scenario
scatter,misfire,off-hand,surprise,ambushed --cap 120 --seed 31`. Code sets the sheets and a few dice (`dm-kit/practice/kit.mjs`).
At the merge: it touches practice.js, practice-engine.js and windows.mjs as #168's branch rsefyx does (one BUILD name in both files); with
#168 live a night may need no Gamemaster window: read its brief before asking him for one.
Watch in the off-hand run: code passes the turn right after a PC's plain hit, before a Dual Wielder's second strike (read, not seen).
**The next practice night with a fight also owes #138's thread a line:** the transcript leaves refused acts out, so read them in the
runs' own records (`run-*.json`, "actions"): a refused defence (2 of 19 on 12-29, mended in cfbbb68) or a two-minute pause.

**The one command:** `node dm-kit/build-test/guide-room/fight-night.mjs --scenario death-fate,melee,scatter,surprise,off-hand,misfire
--cap 150 --seed 26` (the Sonnet DM, not the fight desk; `--desk` for the desk). A run is 45 turns at most. Steps before it: sync,
`reload-gm.mjs --check` (never a reload: it can log him out), `restart-bridge.mjs`. It needs his Gamemaster window in.

**After a night that was cut off** the next one refuses ("a practice login owns something before the night"):
`node dm-kit/practice/windows.mjs --cleanup` first; it touches only the sandbox, the practice seats and throwaway profiles.

**Fixed in the night's checks (false faults):** a `> Heal:` line stopped the "lines" check; Engaged put on by code counted as a slip;
Conditions, Critical Wounds and misfired weapons that code gave by a rule counted as a hand on the PC; "..., so she ends her turn" in a
longer line ends a turn, as in hands-engine.js (change both: END_SAID in practice_checks.py). After the night (b5a7424, not yet run on
the PC): both Fate options laid out count as no spend; a sheet attack code handed back and the DM asked about is not "taken as it fell";
a refused step no longer uses up a stand-in's three acts in a row (its fight stood 7 minutes on that).

**Traps for such checks:** code's lines to the DM carry the turn sheets, which name every Condition with its page: cut at
"[Turn sheets" before reading a cause from them. The transcript has no `> Do:` lines (they are taken out before it is written). An
error of the fight engine in the Gamemaster window shows only as a "could not be finished by code" line.

**Stand-ins see the fight banner** (`dm-kit/practice/banner.mjs`) since 12-26.

Related: [[practice-player-build]], [[project-review-dec22]], [[magi-vote-build]]
