# A press while a Gamemaster window loads (issue #135)

Thread "Fix lost button presses while the GM window loads", started 2026-12-26 on Dustin's "swarm". Status: **coded on
branch `claude/project-thread-yo1kmr`, cloud checks green, rehearsed on a stand-in Foundry; PC test owed** (in its turn:
after the MAGI vote's practice night and sailing's map half, on Dustin's yes).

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
2. **The table passes over in one step.** The old window answers the new one's "in" with "over"; only then does the new
   one start. It hands on what the next one must know: which replies are in chat already, who gained Advantage this
   Round. With no answer the new one starts after 1.5 seconds.
3. **A press is answered, and sent again until it is.** Every 3 seconds, each press done once however often it was sent.
   The player reads nothing when all is well. When it has to wait they read, once, "The Gamemaster's window is still
   loading: your press goes through by itself as soon as it can.", then "Your press has gone through." After 60 seconds:
   "No Gamemaster window answered: your press did not reach the table. Try it again in a moment."
4. **A window on the old module still works.** A login that never speaks counts as in after 90 seconds, and it is sent a
   press once, as before.
5. **What a part does once at its start** (resume cards, the roster, the sound of the scene, held sums) waits until the
   window is in (`onStart`), and is then done only by the table.
6. **A window that is not the table keeps up** where it would otherwise go by something old when the table comes back to
   it: the narrator's clip, the chat replies, a session's opening, a fight's Wounds, Conditions and Advantage.
7. **A hit held for a player's answer** is answered by the window that holds it, though another has become the table.

Presses that go this way: every button of `mount.js` (mounts, skycraft, vehicles, boats), "End my turn", an owed test's
roll, the sailing and ship buttons, a skycraft's shot, a spend. The others already waited for an answer and said so.

## Out of scope

- A vehicle's or boat's button that is refused because it is out of date is still refused without a word
  (`vehicle-own.js`, `boat.js` `onAsk`). The issue names it as a result of the lost press, not as a cause.
- `round-end.js`, `rounds.js` and `resolve-mark.js` follow Foundry's own active GM, as the WFRP4e system does.
- **Changes a window misses while it loads.** Foundry sends a page the world as it is when the page asks, and a change in
  the moments after that may not reach it. This was so before (a player's change in those seconds), but now the hidden
  login works on through them. The PC test counts them. If the number is not 0, the owed list and the like could be
  read old in the new window until something changes them again: that is a question for Dustin, not fixed here.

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
2. With his window open, and Dustin at the PC for one F5: the same with `--his`. All PASS. This is the issue's own check.
3. `node dm-kit/build-test/vehicles/test-vehicles.mjs`, the test that found it: all PASS.
4. `node dm-kit/build-test/fight-engine/test-fight.mjs` and `node dm-kit/build-test/sandbox/test-check.mjs`: all PASS (the
   fights and the start-up of every part go by the new rule).

A stand-in Foundry to rehearse the test in the cloud: `/mnt/project-files/table-window-rehearsal/` (`run.sh`, `--his`).
With the old rule put back, part 2 fails there as it did on the PC: no press is taken while the window loads.
