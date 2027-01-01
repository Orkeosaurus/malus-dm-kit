# Handoff: slow mail (#183)

Brief: `slow-mail.md`. **Coded, checked and reviewed in the cloud 2027-01-01, on branch `claude/project-thread-rdkva8`, not
on `main`.** Its PC test needs Dustin's own yes and its turn in the line (`project-memory/build-queue.md`: after drunk mode, #182).
The branch stands on drunk mode's (`claude/project-thread-d7bscr`), so it never goes to `main` before drunk mode has passed.
Built on Opus 5.6 (the rule says Fable at medium effort; the thread started on Opus and only Dustin's word changes that).

## Where it is

- `malus-narrator/mail-engine.js`: the rules, pure. `mail-data.js`: each way's speed and the books' own times, the one place for both.
  `mail.js`: the DM's `mail` action, the letters that come as time passes, the status line.
- `malus-narrator/letters.js`: each player's own window (`/letter`, the form, Send). `handouts.js` and `papers-view.js`: the table's side
  of it, the broken seal, "Write a letter" in the papers window. `panel.js`: the "Papers" button. `travel.js`: `whereIs`.
- `dm-kit/foundry/dm-helper.js`: `mail`, and the letters in `pass`, `tick` and `status`. The list: `flags.world.dmHelperMail` on each
  space's DM Helper journal. `hand/do.json`: the five ops a line runs; `do.js` hands the DM the day back.
- The bridge: `handouts.py` (letters, `asked`, `broken`), `bridge_handouts.py` (`/handout-letter`, `/handout-mail`).
- The DM's page: `dm-kit/guide/papers/mail.md`, brought by the event `mail`, by the `mail` action or by a player's words.
- What was settled on the way is at the end of the brief.

## The PC steps, in order

Nobody in the game, Foundry open at its login page, nobody logged in there. About 25 minutes, a guess. Silent; no DM turn.

1. Merge `main` in, the cloud checks again if anything clashed, push to `main`, then `docs/agents/pc-step.md` steps 1 to 3.
   Restart the bridge (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`): new routes and a new Do line.
2. Both sound switches off, as that page says.
3. `node dm-kit/build-test/slow-mail/test-mail.mjs`. It backs the world up, plays two sandbox copies from two headless
   windows and resets the sandbox at the end. Look at the three pictures it names: the form, the letter with its Send button,
   the answer with its seal in two halves. If it stops part-way: the same with `--cleanup`.
4. `node dm-kit/build-test/disease-and-healing/test-sick-b2.mjs`: `pass` still does all it did for the sick.
5. Both sound switches on, unless another test follows.
6. Passed: say so here and in the brief, close #183. The look owed is on `project-files/playtest/sandbox-night.md`.

## If it fails

- The form is a DialogV2 (`.mdm-letter`), its buttons found by `data-action`; Foundry 14 may name the "yes" of a confirm otherwise.
- Send sits in the bar `handouts.js` draws (`.mdm-paper-pass`): `letters.js` must be loaded after it (`narrator.js`).
- The days come from the travel maps' miles: "no place called" in step 3 means the sandbox's maps do not print that town.
