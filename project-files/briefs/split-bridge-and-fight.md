# Build brief: bridge.py and fight.js split by job

Thread "Split bridge.py and fight.js by job" (Opus 5.6, 2026-12-23). Suggestion 8 of the project review; Dustin picked it
at 11:54 PM ET on 12-22 ("work on 1, 2, 6, 8").

**Status: LIVE, PASSED its PC step 2026-12-23 on the first run** (main 79f96af8 to 247b30f3; spec #128 closed), on
Dustin's "Yes, in its turn" (card, 12-23 08:42 UTC). "As built" says what differs from the plan, "PC step" what was run.
The scripts that moved the code are gone from `split-bridge-and-fight/`: no branch holds an edit to the old files any
more. They are in git at 247b30f3, for anyone who needs them (steps under "What to build").

## PC step (12-23, 08:44 to 09:35 UTC, at 247b30f3)

No game on, deploy check clean, bridge restarted 08:44:47 UTC, world backup
`J:\Malus Backups\malus-world-change\malus-20261223-084615`. Dustin's Gamemaster window was not open, so nothing was
tested in it; its next load brings the new files.

| Check | Result |
| --- | --- |
| Restart, unit tests, in-play | all PASS; 1,832 of 1,832; 8 PASS |
| Engaged, fight, table rules, fight rules | 104, 58, 37, 171 PASS, 0 FAIL |
| Effects without shots, held hit 3,5,6, magic lines, blows | 98, 15, 32, 75 PASS, 0 FAIL |
| Ready check, gather 1,2, rolls 3, fresh conversation (fight) | 18, 12, 12, 8 PASS, 0 FAIL |
| Sandbox check `green --dm` | 203 of 204 lines green. Red: do-options, which needs a player's or the Gamemaster window (red without one on 12-15 too, green with it on 12-17) |
| Fight desk 1 | 7 PASS, 1 FAIL: it starts at 39K tokens, limit 30K. Every desk since 11-30 did (37,630 on 12-19): filed as #130 |
| `bridge.log` since the restart | no NameError, AttributeError, ImportError or Traceback |

Check Malus's row "The DM (bridge)": ok, "Running and answering" (about 09:23 UTC, read with `check_malus.py`, not the page).

## As built (12-23)

- Cut from main at 9b181cb, with magic 2a, the Incendiary fix and the skycraft fix in: bridge.py as planned (541 pieces,
  the same code), fight.js 302 pieces. Panel tests 1,832 of 1,832 (also on 3.10), node tests 2,099 of 2,099, the code
  checker clean, 114 requests to both bridges with the same answers.
- Two code reviews found no change in behaviour. Their small points are in: `playing` lives in `RUN` from the start
  (fight-table.js), so no part's top level uses another part; five descriptions in the bridge's map say all a part holds;
  each part's imports stand in the repo's order; five comments that pointed "above" name the file; a guard that nobody in
  `panel\` imports a part.
- **`fight-lib.mjs` fetches the module's files past the browser's cache before it reloads the hidden login.** `BUILD` is
  in fight.js alone, so with a plain reload a test could have run an old `fight-settle.js` under a new `BUILD`.
- The two patches are applied and gone; `in-play.mjs` watches `bridge_prompt.py` too, which asks for the cards.

## Goal

`dm-kit/panel/bridge.py` (7,515 lines) and `malus-narrator/fight.js` (2,940 lines) become one file for each job, so a
build reads and changes the 100 to 700 lines it is about, and two builds on different jobs no longer wait for each
other. Not one line of code behaves differently: the table, the DM and the players notice nothing.

## Decisions (technical, made in this thread; none needs Dustin)

1. **The code is moved by a script, not by hand.** `split_bridge.py` and `split_fight.mjs` cut the file as it stands on
   the day, so a build that lands before this one costs nothing. `same_code.py` and `split_fight.mjs --same` then prove
   that every function, setting and comment is the old one. A name the scripts do not know stops them (`UNASSIGNED`):
   give it a part in the script's `PARTS` table and run again. A name that has gone is passed over, and said.
2. **`bridge.py` and `fight.js` stay the front doors.** Both hand on every name they had. No test, tool, macro or other
   module changes its import. Nobody outside imports a part.
3. **The parts lie flat beside the old file** (`bridge_<job>.py`, `fight-<job>.js`), no subfolder: `restart-bridge.mjs`
   looks for newer files only in `panel\` itself, and `reload-gm.mjs` finds the narrator's by itself.
4. **In a bridge part every bridge name is written `B.<name>`** (`import bridge as B`), the part's own names too. The
   tests swap some 65 names on `bridge`, and `main()` sets ENGINE, HAND, GATE and others while it runs; a copied name would
   miss both. The DM's 220 methods go into `...Part` classes that `class DM` is made of; they keep calling each other
   through `self`.
5. **One line in `bridge.py` must stay above the part imports:** `sys.modules["bridge"] = sys.modules[__name__]`. The
   bridge runs as `python bridge.py`; without the line the parts load the file a second time, with a second DM in it.
6. **fight.js changes in a few small places**, listed as `EDITS` in the script: `playing` becomes `RUN.playing`
   (two parts write it, and an import cannot be written), and `F.build` is set in fight.js.
7. **Two tests stand guard afterwards**: `test_bridge_parts.py` (a name without its `B.`, a `B.` name that is not
   there, a method in two parts, a second bridge in one process) and `fight-parts.test.mjs` (every part loads first,
   nobody outside imports one). They matter because the bridge catches most errors and only logs them (105 places): a
   lost name would not stop anything, it would quietly drop a feature at the table.
8. **One commit for each file, one PC step for both.** If one half fails, `git revert` of its commit takes it out and
   the other stays.

## The parts

Line counts from the trial on main of 12-23.

| bridge.py's parts | What it holds | Lines |
| --- | --- | --- |
| `bridge.py` | settings, paths, shared state, the DM's core (16 methods), `main()`, the map and the rules of the parts | 811 |
| `bridge_routes.py` | every address the panel, the players' windows and the PC tests ask; the long API text from the old top | 676 |
| `bridge_say.py` | a typed line in, held for the table, sent on; who is at the table | 381 |
| `bridge_gate.py` | the gatekeeper | 289 |
| `bridge_turns.py` | the DM's turns, one at a time | 272 |
| `bridge_prompt.py` | what stands around the players' words in a prompt | 541 |
| `bridge_reader.py` | Claude Code started, its stream read, the reply shown | 507 |
| `bridge_do.py` | Do lines, XP awards, notes and world cards out of a reply | 417 |
| `bridge_refresh.py` | a fresh conversation, the handover note | 302 |
| `bridge_eyes.py` | Foundry's events, alerts, the quiet timer, the scribe's rounds | 308 |
| `bridge_opening.py` | the ready check and the session opening | 227 |
| `bridge_fight.py` | the fight desk | 300 |
| `bridge_blows.py` | routine blows by code | 171 |
| `bridge_rolls.py` | the roll desk | 566 |
| `bridge_nudges.py` | the roll desk's quiet nudges and watches | 235 |
| `bridge_whispers.py` | private whispers | 164 |
| `bridge_handouts.py` | the players' papers | 362 |
| `bridge_tastes.py` | player tastes and spotlight moments | 428 |
| `bridge_records.py` | nemeses, rolled characters, guide parts, world cards, the Tone line, adventures | 344 |
| `bridge_sandbox.py` | the sandbox reset, findings, the tutorial run, the sandbox check | 349 |
| `bridge_practice.py` | practice nights | 262 |

| fight.js's parts | What it holds | Lines |
| --- | --- | --- |
| `fight.js` | `BUILD`, `initFight`, the map, every name others import | 143 |
| `fight-lines.js` | the DM's lines read (pure) | 145 |
| `fight-rules.js` | the rules' sums (pure) | 211 |
| `fight-words.js` | what the DM is told (pure) | 251 |
| `fight-table.js` | what every part shares: scene, sheets, records, the line to the bridge | 232 |
| `fight-harm.js` | Wounds, Critical Wounds, Advantage, named damage put on a sheet | 259 |
| `fight-odds.js` | what a roll counts before it is made | 268 |
| `fight-attack.js` | an attack begins, and its defence | 336 |
| `fight-chain.js` | Deathblow and the second weapon | 86 |
| `fight-luck.js` | Fortune around a hit | 117 |
| `fight-settle.js` | an attack ends | 403 |
| `fight-blast.js` | misfire, scatter, Blast | 199 |
| `fight-run.js` | a reply's lines played in order | 157 |
| `fight-rounds.js` | Advantage at a Round's end | 74 |
| `fight-offers.js` | the players' Defend and Hit buttons, the guard on Apply Damage | 131 |
| `fight-test.js` | the PC tests' channel | 112 |

## When

- **fight.js waits for two branches**: the Incendiary fix (#121, `sbgk6u`) and magic 2a (#93, `7j5jww`). They are the
  only branches that change either file (every branch on GitHub checked, 12-23). The script was tried on main with both
  merged in: it works. Merging them clashes only on the `BUILD` line and one import line, before the split.
- **bridge.py waits for nobody.** No waiting branch touches it. If the PC is free earlier, its half may go first, alone.
- **Before** magic 2b (#93), MAGI names Build 2 (#112) and the Rule Zero check on the DM's words (#127,
  `rule-zero-check.md`): each is expected to change one of the two files. No function is renamed. The ones #127 hooks
  will be in `bridge_reader.py` (`_deliver`), `bridge_whispers.py` (`_take_whispers`), `bridge_eyes.py` (`observe`),
  `bridge_blows.py` (`_take_blow_lines`) and `bridge_routes.py` (its address). If Dustin puts it first, run the script's
  report again after it lands.
- Skycraft (#118) is already on main (its last fix took a job out of fight.js, and the script
  still ran); the check gaps (#110) and wording slips (#126) touch neither file. Their PC tests
  come first only because they are ahead in the queue.
- No other build may be changing either file while this one runs.

## What to build

In a cloud clone (Python 3.12 or newer for the script), from its top folder. `S` is `project-files/briefs/split-bridge-and-fight`.

**Commit 1, bridge.py**

1. `git pull --rebase origin main`, `git config core.hooksPath tools/git-hooks`, `npm ci --prefix tools/lint`.
2. `cp dm-kit/panel/bridge.py /tmp/old-bridge.py`, then `python3 $S/split_bridge.py` (says what goes where), then the
   same with `--write`.
3. `python3 $S/same_code.py /tmp/old-bridge.py` prints `PASS`.
4. `git mv $S/test_bridge_parts.py dm-kit/panel/` and `git apply -3 $S/bridge-readers.patch` (below).
5. The panel tests, all green. Commit. (Done 12-23, with the patch.)

**Commit 2, fight.js**

1. `cp dm-kit/voice/foundry-module/malus-narrator/fight.js /tmp/old-fight.js`, then `node $S/split_fight.mjs`, then the
   same with `--write`.
2. `node $S/split_fight.mjs --same /tmp/old-fight.js` prints `PASS`. After that, and not before, change the `BUILD`
   text in fight.js: without a new `BUILD` the PC tests keep the hidden login on the old code.
3. `git mv $S/fight-parts.test.mjs tools/test/` and `git apply -3 $S/fight-readers.patch`.
4. The code checker, the node tests and the panel tests, all green. Commit, push both. (Done 12-23.)

**What the two patches change.** A few checks read the old files' own text, so they need the part's name:

| File | Now reads |
| --- | --- |
| `dm-kit/build-test/resume-rule/restart-bridge.mjs` | `bridge.py` and all its parts. **Without this every PC step's bridge restart prints a FAIL.** |
| `dm-kit/build-test/npc-cards/in-play.mjs` | `bridge_records.py` |
| `dm-kit/panel/test_nemeses_bridge.py` | `bridge_turns.py` and `bridge_fight.py` |
| `dm-kit/panel/test_pages.py` (one test for each half) | `bridge_prompt.py`; `fight-words.js` |
| `tools/test/sandbox-check.test.mjs` | `bridge_routes.py` |
| `dm-kit/panel/README.md` | one sentence: where the parts are listed |

If a patch no longer applies, make its edit by hand. If another test fails, look first whether it reads a file's text.

**Afterwards.** The shared-files rule in project memory (`build-queue.md`) names the parts in place of the two files:
two builds may run at once when they change different parts and neither changes `bridge.py`, `bridge_routes.py`,
`fight.js` or `fight-table.js`. (Done 12-23; the scripts folder is deleted too.)

**A branch that missed the split** crosses like this (tried with the two waiting branches: no conflicts; the scripts:
`git checkout 247b30f3 -- project-files/briefs/split-bridge-and-fight`): merge the commit just before the split into it; run the script there with `--write`; `git diff <the split's commit> -- <the split
files> > /tmp/mine.patch`; then on a fresh branch from main, `git apply -3 /tmp/mine.patch`, and its other files as usual.

## Out of scope

- Any change in what the code does, any rename, any clean-up, however tempting. Those are later builds, on small files.
- `panel.js`, `combat.js`, `scene-maker.js`, `dm-helper.js` and other long files.
- Comments elsewhere that say "bridge.py X" or "fight.js X": the maps at the top of the two files answer them.
- The DM's guide: nothing in it changes.

## What it touches

`dm-kit/panel/` (bridge.py, 20 new files, two tests, a new test, the README), `malus-narrator/` (fight.js, 15 new
files), the two PC scripts and two node tests above. No macro, no world data, no setting, no module.json, no guide line,
nothing on the PC's allow-list. The narrator module's folder on the PC is a link, so its new files need no deploy.

## How to check it worked

**In the cloud**, before the push (what the trial gave, 12-23):

- `same_code.py`: PASS, 541 functions, methods and settings. `split_fight.mjs --same`: PASS, 296 declarations.
- Panel tests 1,811 of 1,811, on Python 3.13 and on 3.10, which is what the PC runs. Run them as one process for each
  clone: two runs at once in one folder share a state file and fail at random, with the old bridge too.
- Node tests 2,053 of 2,053; the code checker clean. The steps above were followed as written in a fresh clone, the
  commit hook on; a revert of both commits gave main back with no difference.
- Both bridges started for real side by side and asked the same 114 things: the same answers, the same log.

**The PC step** (`docs/agents/pc-step.md`; no player in the game; a world backup first, in `J:\Malus Backups\`):

1. Steps 1 to 3 as always, with `reload-gm.mjs --if-stale`. Then
   `node dm-kit/build-test/resume-rule/restart-bridge.mjs`: all PASS.
2. `python -m unittest discover -s dm-kit/panel -p "test_*.py"`: all OK.
3. `node dm-kit/build-test/npc-cards/in-play.mjs`, and Check Malus green on the bridge.
4. `node dm-kit/build-test/sandbox/test-check.mjs green --dm`: every endpoint, Do lines, papers, whispers (one DM turn).
5. The fight scripts that spend no DM turn, each with the same count as its last pass:
   `fight-engine/test-fight.mjs`, `fight-engine/test-table-rules.mjs`, `fight-rules/test-fight-rules.mjs`,
   `engaged/test-engaged.mjs`, `effects/test-effects.mjs --no-shots`, `held-hit/test-held-hit.mjs --only 3,5,6`,
   `magic/test-magic-lines.mjs`, `blows/test-blows.mjs`.
6. The bridge's desks, one check each: `ready-check/test-ready-check.mjs` (no DM turn), then with a few sandbox DM turns
   `gather/test-gather.mjs --only 1,2`, `roll-desk/test-rolls.mjs --only 3`, `fight-desk/test-desk.mjs --only 1`,
   `fresh-conversation/test-fresh.mjs --only fight`.
7. `panel\logs\bridge.log` since the restart has no `NameError`, `AttributeError` or `ImportError`.

A failure that the last pass of the same script did not have is the split's until shown otherwise. **Going back:**
`git revert` of that half's commit, push, the PC step's sync, `restart-bridge.mjs` or a reload.

Not run for this build: a practice night. The next one that runs for another reason is its long test.
