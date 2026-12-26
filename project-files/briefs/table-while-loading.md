# A press while a Gamemaster window loads (issue #135)

Thread "Fix lost button presses while the GM window loads", started 2026-12-26 on Dustin's "swarm". Status: **LIVE, PASSED on the
PC 2026-12-26** (main 1e947a5c, test fix c11f885f; Dustin's card "Yes, in its turn").

**PC results** (c11f885f, no Gamemaster window open): `test-table-window.mjs` all passed. The hidden login's reload: the press waited
14.5 s and went through, and the player read both lines. A second Gamemaster window: 15 presses, 9 done by the one and 6 by the other,
each once, no moment without a table, and 0 of 57 world changes missed while it loaded. `test-vehicles.mjs` 95 of 95, `test-fight.mjs`
58 of 58, the sandbox check 215 of 216: the red line is `do-options`, which is red whenever no Gamemaster window is open (known since
2026-12-15). `--his` was not run.

## Goal

A player's button press is never lost while a Gamemaster window opens or reloads. It is done, or the player reads that it
was not.

## What was wrong

"The table's window" is the one that does what only one window may do. About 50 module files each decided it for
themselves: the first Gamemaster login that is active and is not the hidden Claude login. Foundry calls a login active
when it connects; the narrator's scripts run 25 to 30 seconds later. The hidden login had stepped back by then, so nobody
was the table, and a press sent once over the socket went nowhere.

## Decisions (from the issue's two ideas; both are built)

1. **A Gamemaster window counts as the table once its scripts are in, and says so.** Until then the window that was the
   table stays the table. The rule lives in one file, `malus-narrator/table.js`; every other file asks it (`tableGM`,
   `tableUser`), and a node test fails when one keeps a check of its own.
2. **The table passes over in one step, and never in the middle of something.** The new window knocks. The old one answers
   "busy" while it holds what it alone can finish (`busy`: a hit or misfire held for Fortune, a cast or a dispel that waits,
   a Crew Test's sum, the DM's lines being played, a chore, a press being done), so nothing is done twice. Then it answers
   "over". It gives way after 5.5 minutes all the same (the longest hold is 5). With no answer for 5 seconds the new one starts.
3. **The next table goes on from where the last one came to** (`bookmark`: the DM's fight lines, the OOC answers, the
   narrator's clip). Each step forward is told to the other Gamemaster windows, so it holds after an F5 too, when nothing
   can be handed over. `handOver` gives what else the next one must know: the replies in chat, who gained Advantage this Round.
4. **A press is answered, and sent again until it is.** Every 3 seconds, each press done once however often it was sent.
   The player reads nothing when all is well. When it has to wait they read, once, "The Gamemaster's window is still
   loading: your press goes through by itself as soon as it can." (or "has not answered yet"), then "Your press has gone
   through." After 60 seconds: "No Gamemaster window answered: your press did not reach the table. Try it again in a moment."
5. **A window on the old module still works.** A login that never speaks counts as in after 90 seconds, and it is sent a
   press once, as before. A new window says "loading" when asked, so a slow PC is not taken for an old module.
6. **What a part does once at its start** (resume cards, the roster, the sound of the scene, held sums) waits until the
   window is in (`onStart`), and is then done only by the table. A part that never finishes loading holds the window up for
   3 minutes at most.
7. **A window that is not the table keeps up** where it would otherwise go by something old: a session's opening, a
   fight's Wounds, Conditions and Advantage.

Presses that go this way: every button of `mount.js` (mounts, skycraft, vehicles, boats), "End my turn", an owed test's
roll, the sailing and ship buttons, a skycraft's shot, a spend. The others already waited for an answer and said so.

"> Combat:" lines are still played only by a window a Gamemaster sits at, from when `combat.js` runs in it (`hostUser`),
never by the hidden login. A line written while that window loads is lost, as before this build.

## Out of scope

- A vehicle's or boat's button that is refused because it is out of date is still refused without a word
  (`vehicle-own.js`, `boat.js` `onAsk`). The issue names it as a result of the lost press, not as a cause.
- Two tabs of one Gamemaster login both act, as before.
- `round-end.js`, `rounds.js` and `resolve-mark.js` follow Foundry's own active GM, as the WFRP4e system does.
- **Changes a window misses while it loads.** Foundry sends a page the world as it is when the page asks, and a change in
  the moments after that may not reach it. This was so before (a player's change in those seconds), but now the hidden
  login works on through them. The PC test counts them. If the number is not 0, the owed list and the like could be
  read old in the new window until something changes them again. On the PC it was 0 of 57, so there is nothing to ask.

## What it touches

New: `table.js`, `tools/test/table.test.mjs`, `dm-kit/build-test/table-window/`. In about 55 module files the own check became
an import. Also 30 PC test scripts: after they reload the hidden login they now wait until it is in. `player-window.mjs`
has a new option, `before`. No bridge file, no DM guide line, no world change.

It overlaps with sailing's map half (branch `claude/project-thread-p45e80`: `mount.js`, `sail*.js`, `ship*.js`,
`vehicle*.js`, `boat*.js`). That goes to `main` first. After the merge, run the node tests: `boat-sea.js`, new there, must
not bring its own check.

## How to check it worked (PC step)

The push changes most of the module, so the hidden login and his Gamemaster window must both run the new files: the test
reloads the hidden login; for his window, `reload-gm.mjs --check` first (a reload can log him out).

1. With no Gamemaster window open: `node dm-kit/build-test/table-window/test-table-window.mjs` (about 5 minutes). All PASS.
   Note the line that starts "2. MEASURED".
2. The issue's own check, only if Dustin is at the PC with his window open: the same with `--his`, and one F5 from him. This
   is the one exception to "never ask Dustin for F5" (`docs/agents/pc-step.md`): `reload-gm.mjs` rightly refuses while a
   player is in, and here one must be. The build passes without it: check 1 does the same with a second window of our own.
3. `node dm-kit/build-test/vehicles/test-vehicles.mjs`, the test that found it: all PASS.
4. `node dm-kit/build-test/fight-engine/test-fight.mjs` and `node dm-kit/build-test/sandbox/test-check.mjs`: all PASS (the
   fights and the start-up of every part go by the new rule).

A stand-in Foundry to rehearse the test in the cloud: `/mnt/project-files/table-window-rehearsal/` (`run.sh`, `--his`).
With the old rule put back, part 2 fails there as it did on the PC: no press is taken while the window loads.
