# Handoff: holy days (#191)

Brief: `holy-days.md`. **On `main` and PASSED in Foundry 2027-01-01 (2e166d7), on Dustin's yes** (card, 4:37 AM ET). Built on Opus 5.6 (the rule
says Fable at medium effort; the thread started on Opus and only Dustin's word changes a thread's model).

## What it does

- 27 dated days, each in our own words with book and page: `tools/timeline/holy-days.json`. To change the list, edit that
  file, run `python3 tools/timeline/build-timeline.py --holy`, then `node tools/timeline/lint.mjs` (a line that does not fit is named).
- The world timeline's own route tells the DM (`holyLine`, `holyLines` in `world-engine.js`): once from three days off, once on
  the day, once if a `pass` ends the day after. Those a `pass` went over two days back or more are only named, in one line.
- What a line says is as of the day the `pass` ends on, because that is when the DM reads it.
- A day that belongs to one town is told within so many miles of it: Middenheim's own within 12, our choice. With no place on
  the travel maps, only the days kept everywhere are told.
- Graf Boris's birthday in Middenheim hangs on the Graf himself (`needs`): it stops when he is gone from the world.

## Settled on the way

- `dm-kit/panel/pages.py` and `guide/parts.json` are touched too, though the brief does not list them: without the trigger the
  guide part would not come with the line.
- The Core page numbers in `research/holy-days.md` were one too low. They are right now, there and in the list.
- Middenheim p. 104 gives Sigmar's day there as the 18th in its text and the 28th in its table. The list uses the 28th, as Core does.
- The DM's own notes named a night by a date the books do not give; the books' date stands there now, with the choice left to the DM.

## The PC steps, in order

Nobody in the game, Foundry open at its login page. About 15 minutes, a guess. Silent.

1. Merge `main` in, the cloud checks again if anything clashed, push to `main`, then `docs/agents/pc-step.md` steps 1 to 3
   (the timeline is a deployed file: `timeline.json`).
2. Both sound switches off, as that page says. The bridge started again, because `pages.py` is part of it:
   `node dm-kit/build-test/resume-rule/restart-bridge.mjs`.
3. `node dm-kit/build-test/holy-days/test-holy-days.mjs`. It resets the sandbox first and last, and plays two or three DM turns. Read the
   DM's answer it prints: somebody there brings the day up, and nobody says what a player's character believes.
   If it stops part-way: the same with `--cleanup`.
4. `node dm-kit/build-test/world-timeline/test-world.mjs --no-dm`: the world timeline still does all it did.
5. Both sound switches on, unless another test follows.
6. Passed: say so here and in the brief, close #191, and the look owed is on `project-files/playtest/sandbox-night.md`.

## First PC run, 2027-01-01 5:23 AM ET

Every line came as it should (17 of 19 checks; the world timeline's own test 35 of 35). The two that failed were about the DM's
turn: the day was in its prompt, but nobody spoke of it. The sandbox had just been reset, so that turn was the sandbox's opening
(how to play, where everyone stands), and the player's token stood outside the walls with nobody near. The test now spends the opening
on the eve of the day and sits the player beside the innkeeper, as an evening at an inn would go.

## Second PC run, 2027-01-01

The same two failed: beside the innkeeper, two turns on the day, and nobody spoke of it. The guide part that says how had come once in
that conversation, turns before, and comes only once. So the engine now says it with the lines themselves, in one line of its own
(`HOLY_PLAY` in `world-engine.js`): in the next scene with people, one of them brings the day up unasked. This is more than the brief
asked for ("the guide part says how"); the part stays, with the rest of it.

## Third PC run, 2027-01-01: PASSED

All 20 checks, and the world timeline's own 35. In her first words of the day the innkeeper spoke of Mitterfruhl, unasked, and nobody
said what the player's character believes. It is one turn with the new line: it shows that it works, not how often the DM will do it. That
is the look owed on the sandbox night's page.
