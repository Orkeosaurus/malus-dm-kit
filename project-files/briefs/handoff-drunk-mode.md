# Handoff: drunk mode (#182)

Brief: `drunk-mode.md`. **LIVE, PASSED on the PC 2027-01-01 about 5:48 AM ET**, on `main` (the last of it 1615f9d); #182 closed.
Built on Opus 5.6 (the rule says Fable at medium effort; the thread started on Opus and only Dustin's word changes that).

## Where it is

- `malus-narrator/drunk-engine.js`: the rules, pure. `drunk.js`: the table's window (Tests, sheet, hours, what the DM hears).
  `drunk-view.js`: every login (the sway, the slur, the switch, the note's buttons).
- The line: `_drink` in `dm-kit/panel/do_lines.py`, `form === "drink"` in `do.js`. The hours: `pass` in
  `dm-kit/foundry/dm-helper.js` (slow mail, #183, changes that file next; `do.json` was not touched).
- The DM's page: `dm-kit/guide/rules/drinking.md`, brought by the event `drinking` or a player's words.
- What was settled on the way is at the end of the brief.

## The PC steps, in order

Nobody in the game, Foundry open at its login page, nobody logged in there. About 25 minutes, a guess. Silent; no DM turn.

1. Merge `main` in, the cloud checks again if anything clashed, push to `main`, then `docs/agents/pc-step.md` steps 1 to 3.
   Restart the bridge (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`): there is a new Do line.
2. Both sound switches off, as that page says.
3. `node dm-kit/build-test/drunk-mode/test-drunk.mjs`. It backs the world up, plays two sandbox copies from two headless
   windows and resets the sandbox at the end. Look at the two pictures it names: the map turned a little and nothing of
   the game's own windows with it; the line in the chat slurred but readable. If it stops part-way: the same with `--cleanup`.
4. `node dm-kit/build-test/disease-and-healing/test-sick-b2.mjs`: `pass` still does all it did for the sick.
5. Both sound switches on, unless another test follows.
6. Passed: say so here and in the brief, close #182, tell slow mail's thread (#183). The look owed is on
   `project-files/playtest/sandbox-night.md`.

## If it fails

- The sway is judged by `canvas.stage.rotation`. If Foundry puts the stage back by itself on a pan, `place()` in
  `drunk-view.js` is where it is set again each frame.
- The hangover's Fatigued rests on the system lowering a Condition's number before it deletes it (WFRP4e 10.1.2).

## The PC runs, 2027-01-01

No game file was mended after the first deploy; three slips of the test script were:
1. Stopped in the set-up: the reload of the hidden login to the new code wiped the helpers `ready()` had put in the page.
2. Stopped before step 1: `actor.effects` is a collection and has no `flatMap`.
3. All 7 steps passed. The one FAIL: the `/ooc` line of step 4 went on to the sandbox DM, who answered it.
4. 56 of 56. `test-sick-b2.mjs`: 55 of 55. Over 12 seconds the map swung from -1.3 to +1.3 degrees at the worst degree; the
   game's own windows stood straight, and the slurred line could be read.
