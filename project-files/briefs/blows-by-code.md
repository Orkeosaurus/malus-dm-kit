# Brief: routine blows told by code

Status: DESIGNED 2026-12-03; Build 1 LIVE: PC step PASSED 2026-12-13 ET (main ba3b2d5 to the switch commit), both switches on `code`; Dustin's own sandbox fight owed. Build 2 LIVE: PC step PASSED 2026-12-15 (main ec5fd8e; Dustin's card 12-15 "Yes, all three in order", run on his "Yes, run them now"). See "Build 2 as built" at the end. Dustin answered "recc" to all five questions on 2026-12-03,
4:34 AM ET, so every answer under "Decisions" is his decision: do not re-ask.
Spec issue: #88 (opened 2026-12-03). Queue: at the END (Dustin, 2026-12-03, 4:46 AM ET, "ok" to that pick), after Advantage tokens #86.
Thread: "Find where the test fight's cost went" (research and design, Fable, 2026-11-30 to 12-03).
Asked by Dustin: after the 2026-11-30 sandbox test fight he picked cut 4 of the four offered
("4", "number 4 i mean", 2026-12-03): tell routine hits and misses without waking Sonnet, and catch
an attack rolled from the sheet in place of the gold button.
Two builds, in order, each PC-tested before the next: **Build 1, routine blows and runs of NPC
attacks**; **Build 2, the sheet-rolled attack is kept**. Build: an Opus cloud thread, then the PC step.
Builds on #32 (fights by code: `fight.js` settles every attack and sends one line), #33 (the fight
desk and the hidden `[fight brief]`), #54 (the roll desk: a hidden note, a telling, a "Told" block on
the DM's next prompt) and #56 (Do lines: a reply's lines carried out in order). Read
`fights-by-code.md`, `haiku-fights-and-help.md` and `haiku-rolls-nudges-alerts.md` first, with their
PC step sections: the lessons there apply here.

## Goal

In a fight, a plain hit or a plain miss stops costing a model turn. Code already works the blow out
and applies it; now code also tells it, in a line the DM wrote for this fight, and the fight moves on
at once. The DM still tells everything that matters: a Critical, a Fumble, someone going down, a PC
in danger. Generic: nothing here knows a campaign, a place, a PC or a player.

## Why (measured on the PC, 2026-11-30 and 12-03)

- Every attack result is a turn today. `fight.js` `settle()` ends in `tellDM()`, which posts the
  result to the bridge as `kind: "roll"`, and the holder of the fight (the Sonnet DM, or the Haiku
  desk) takes a turn to put it in words.
- Since 2026-11-23 (usage.jsonl and the DM's transcripts): the DM's usage was $29.63 at API list
  prices, and its roll turns were 109 turns, $2.33, 7.9%. 140 attack results reached the Sonnet DM.
  30 were special (a Critical, a Fumble, 0 Wounds, a Deathblow, a refusal). 59 were routine with a
  PC to act next: those turns go away outright. 51 were routine with an NPC to act next: the blow
  is told at once, but the holder still takes its turn to play that NPC.
- So the estimate is about 4% of the DM's usage saved outright in that mix (59 turns at about 2
  cents). Those fights were mostly one PC against one foe. A fight with several foes saves more,
  through the runs of decision 3. **Build 1's PC step starts by counting**, and that count replaces
  this estimate: tell Dustin the real figure.
- On 2026-11-30 a Sonnet turn that told one blow cost about $0.017 (it re-reads about 120K tokens)
  and took 2 to 15 seconds. A desk turn costs about a tenth of a cent, so in a desk fight the gain
  is speed, not money.
- Prices per million tokens: Sonnet 5.5 input $2, output $10, cache read $0.10; Haiku 5.5 input
  $0.10, output $0.50 up to a 100K prompt.

## Decisions (Dustin, 2026-12-03: "recc" to all five)

1. **The DM words the blows beforehand, code picks.** When a fight starts, the DM writes a short set
   of hit and miss lines for these foes, with a gap for the body part. For a routine blow code picks
   one and adds the facts (damage, Wounds left, whose turn is next). When the set is used up, code
   tells the facts plainly until the DM's next turn tops the set up. (Not chosen: plain facts only;
   a small Haiku teller like the roll desk.)
2. **What still wakes the DM:** a Critical, a Fumble, anyone at 0 Wounds, a PC dropping to a third
   of their Wounds or less (so the DM can name the danger and the ways out, as it does now), a new
   Condition, any order code refused, and anything that is not an attack. Everything else is routine.
3. **A run of NPC attacks in one reply.** The DM may order several NPCs' attacks in one reply. Code
   plays them one at a time with a beat between, and stops to wake the DM at the first result that
   is not routine.
4. **Where it is on:** Sonnet fights and Haiku desk fights, sandbox and campaign alike, once its
   Foundry test has passed, with one switch to turn it off.
5. **An attack rolled from the sheet is kept.** Never a reroll (his rule of 2026-12-02, "A roll you
   did not call"). Code resolves that die as the attack when only one foe could be meant: the one
   targeted, or the only one the PC is fighting. Otherwise the DM decides, as now.

## Build 1: routine blows and runs

### The blow lines

The reply with `> Combat: start` carries a second hidden block beside the fight brief. The bridge
cuts it out before anyone sees or hears it, as it cuts the brief.

    [blow lines]
    Bandit hits: The bandit's notched blade catches {pc} across the {part}.
    Bandit misses: The bandit's cut goes wide of {pc} and bites the trough.
    Bandit is hit: {pc}'s blow lands on the bandit's {part}, and he gives a step.
    Bandit is missed: The bandit twists clear of {pc}'s blow.
    [/blow lines]

- Four kinds for each kind of foe: the foe hits a PC, the foe misses a PC, a PC hits the foe, a PC
  misses the foe. The name before the kind matches tokens as `> Combat: start` does ("Bandit" is
  every token whose name starts with it).
- Gaps: `{pc}` (the PC's name as the table says it, without "(Tutorial)"), `{part}` (the hit
  location, in hit lines only), `{foe}` (the token's own name, for when "the bandit" will not do).
- Three lines of each kind for each kind of foe is the guide's ask. One sentence each.
- What a line may say, as rules in the guide: only the blow landing or missing. Never what a PC
  does, chooses, thinks or feels (Rule Zero). True whether the defence was a dodge or a parry. No
  numbers. Nothing that is a result of its own: nobody falls, flees, drops a weapon or dies.
- Code refuses a line with an unknown gap or with `{part}` in a miss line. A hit line may leave
  `{part}` out. A line for a name that matches no foe in the fight is kept, unused. A refused line
  is named in the DM's next prompt, never shown.
- A line is used once in a fight. The set can be topped up: a `[blow lines]` block in any later
  reply of the fight adds to it. When a kind runs out, the holder's next prompt says so in one line.
- A fight between PCs gets no lines and no telling by code: every blow there wakes the DM.

### What is routine (decision 2), as a pure rule

A settled attack is routine when all of these hold. Anything else wakes the holder as today.
- It is a hit with a damage number applied, or a miss (a failed shot is a miss).
- No Critical and no Fumble on either roll, no Critical Wound, no Oops!, no Ward save.
- Nobody is at 0 Wounds after it.
- The one hit is not a PC who now has a third of their Wounds or less (`after * 3 <= max`).
- No Condition came on or went by it (Surprised ending counts), and the result carries no note of
  its own: a Deathblow, a stray shot, Shooting into a Group, a reload, a death.
- Both fighters are in the fight on the tracker, and they are not both PCs.
- The engine did not fail and refused nothing.
`fight.js` knows all of this when `settle()` ends, so the rule lives beside it (pure, tested in
`tools/test`), and the result goes to the bridge with its facts as data, not only as words: who
attacked whom and which is a PC, hit or miss, the part, Wounds lost, before, after and the
defender's full Wounds, how they defended, who acts next and whether that is a PC, and `routine`
with the reason when it is not.

### The telling

For a routine result with the switch on, the bridge does not start a turn. It:
1. Picks an unused line of the right kind for that foe and fills the gaps. No line left: the facts
   alone.
2. Adds the facts in one plain sentence, by the guide's own rules for what the table hears in a
   fight (the builder reads the guide's "Combat" and "Fights" sections and matches what the DM says
   today: a PC's Wounds lost and left as numbers; a foe's as the guide has it). A miss needs no
   facts sentence.
3. Posts it as the DM's line, through the same path a roll desk telling takes, so it is shown,
   spoken and kept in the conversation history like any DM line. The turn card and the narrator
   already say whose turn comes next, so the telling adds no "your turn" of its own.
4. Keeps the engine's full result line for the holder's next prompt, in one block:
   `[Told to the table by code, blows: ...]` with each telling and its result line, so the DM or
   the desk knows every number and never tells the blow again.
The telling must reach the table within 2 seconds of the result. It costs no tokens.

### Runs (decision 3) and who moves the fight on

- The guide changes from "its `> Attack:`, its result, `> Combat: next`" to: write an NPC's whole
  turn in one go (`> Move:` if it moves, `> Attack:`, `> Combat: next`), and when the next to act is
  another NPC, its turn straight after, up to the next PC. The DM writes no story for blows in a
  run: the blow lines tell them. It may write one beat before the run.
- Code plays a reply's `> Move:`, `> Attack:`, `> Damage:` and `> Combat:` lines in the order
  written, each waiting for the one before (today `fight.js` and `combat.js` each read the reply on
  their own; a PC's defence, the Fortune hold and the walk are already waited for). A beat of about
  2 seconds separates one NPC's turn from the next.
- A routine result: told, and the run goes on. The run ends on a PC's turn with nothing more to do.
- A result that is not routine, a refused line, or a PC's defence not made in time: the run stops
  there. The holder gets its turn at once with the result, the "Told" block, and the lines of the
  run that were not played, word for word. Those are dropped: the holder writes the rest again.
- An `> Attack:` with no `> Combat: next` after it (the old way): a routine result is told by code
  and the holder still gets its turn, to move the fight on.
- A PC's routine attack from the gold button: told by code, and code moves the tracker on, as the
  DM does today after a PC's attack. Next is a PC: nothing more. Next is an NPC: the holder gets
  its turn with the "Told" block and plays the NPC, as a run.
- Rule Zero stands inside a run: a PC's defence is their player's (the Defend buttons or the
  sheet), and the engine waits for it as it does now.

### The switch, the logs, the count

- `dm-kit/panel/blows-config.json`: `blows.tutorial` and `blows.campaign`, each `code` or `dm`.
  Both `dm` until the PC step has passed, then both `code` (decision 4). `dm` is today's behaviour
  in full: every result wakes the holder, and a run's lines still play in order.
- `GET /blows` shows the switch, the lines left by kind and the last tellings; `POST /blows
  {mode, set, seconds}` is the PC test's switch, never the file.
- One line per telling in `usage.jsonl` (kind `blow`, no tokens, the reason when a result was not
  routine), a "blows by code" line in `usage_report.py`, a "Blows" line in Check Malus, and
  `panel\logs\blows.log`.
- Step 0 of the PC step is `count-blows.mjs`: the attack results since 2026-11-23, sorted as in
  "Why" above. Its table goes into this brief and the real percentage goes to Dustin.

## Build 2: the sheet-rolled attack is kept

On 2026-11-30 a player rolled his dagger from the sheet on his turn (38 against 42, a success). The
DM told him it did not count and had him roll again from the gold button (53, a failure). That cost
a Sonnet turn and broke the rule of 2026-12-02.

- When a PC in a fight rolls a weapon or attack-trait test from the sheet on their own turn, and
  the system started no opposed test for it, code looks for the foe: the token that player has
  targeted, or else the only foe that PC is Engaged with. Exactly one: code resolves that same die
  as the attack on that foe, and from there it is an attack like any other (the foe defends by
  code, the result is applied once, told by Build 1's rule).
- The die, the weapon and the modifiers the player chose stay as rolled. Never a new roll.
- None, or more than one: the DM gets the roll as today, with one added fact: who could be meant.
  The DM's rule "A roll you did not call" already says what to do.
- Off their turn, outside a fight, or a test that is not an attack: unchanged.
- **The PC step starts with a probe**, read only: can WFRP4e 10.1.2 open an opposed test from a
  test that is already rolled (the chat card's own route), and does `fight.js` `onHandler` then
  take it as it takes any attack. If it cannot, the fallback is the same test set up again against
  the foe with the die fixed at the rolled number, the first card marked as carried over. The
  builder picks by the probe and writes which here.

## Out of scope

- The guide file is not slimmed, and no other part of it changes beyond the fight sections named
  below (Dustin: no guide slimming).
- The other three cuts offered on 2026-11-30: a cheaper model for quick PC checks, fewer tools shown
  to the DM, the fight going back to the desk after a hand-back. None is decided.
- NPC turns played from a plan with no model turn at all. It would take the 51 results above too,
  and it changes who decides what a foe does: offered to Dustin, not decided.
- Spells, prayers and anything that is not a weapon or trait attack. Falls and `> Damage:` lines
  keep waking the holder.
- The campaign's fight desk switch stays where Dustin left it (#33, decision 9).
- The fight desk's failed `> Move:` lines seen on 2026-11-30 (it named "Gundrik", the sandbox copy
  is "Gundrik (Tutorial)", and two bandits were told as closing in and never moved). Not filed.

## What it touches

Shared files, so one build at a time (see `project-memory/build-queue.md`):
- `dm-kit/voice/foundry-module/malus-narrator/fight.js`: the routine rule, the facts sent with a
  result, the ordered play of a reply's lines, Build 2's catch. `combat.js`: its `> Combat:` lines
  join that order. `offers.js` and `panel.js` only if Build 2 needs them.
- `dm-kit/panel/bridge.py`: `say()` for `kind: "roll"` in a fight, the `[blow lines]` cut beside
  `take_brief`, the "Told" block on the next prompt, `/blows`. A new pure module
  `dm-kit/panel/blows.py` (the block's parser, the picker, the facts sentence) with its tests.
  `fight_desk.py`: the desk's prompt carries the same "Told" block, and its top-ups are read.
- `dm-kit/CLAUDE.md`: "Combat: you run Foundry's combat tracker" (the run), "The fight brief" (the
  blow lines block and its rules), and how a fight line is told (the "Told" block). `dm-kit/fight/HEAD.md`
  and `panel/fight-config.json`: the same for the desk, inside its size cap.
- `dm-kit/panel/usage_report.py`, `check_malus.py`, `blows-config.json` (new).
- Tests: `tools/test/*.test.mjs`, `dm-kit/panel/test_blows.py`, and
  `dm-kit/build-test/blows/` (`count-blows.mjs`, `test-blows.mjs`, `probe-sheet-roll.mjs`).
- No change to the world's data. No new module.

## How to check it worked

In the cloud, before the push: the panel's unit tests, `node --test tools/test/*.test.mjs`, and
`node --check` on each changed script. The pure parts carry the rule: every reason a result is not
routine has a test, a line is never used twice, a bad gap is refused, a used-up kind falls back to
the facts.

Build 1's PC step, in the sandbox, no player in the game, world backup first:
0. `count-blows.mjs`: the table into this brief, the figure to Dustin.
1. `test-blows.mjs`, a scripted fight with the dice set (`MalusFight.ask`, the engine's `forced`
   dice), run with `--only` after a fix:
   - a routine hit on a PC and a routine miss: each told within 2 seconds, in a line from the set
     with its gaps filled, and `usage.jsonl` shows no model turn for it;
   - the holder's next prompt carries the "Told" block with the full result lines;
   - a Critical, a Fumble, a foe at 0 Wounds, a PC at a third of their Wounds: each wakes the holder
     and is not told by code;
   - a run of three NPC attacks plays in order with its beats and ends on the PC's turn with the
     tracker right; a run with a Critical second stops there, and the holder's prompt lists the
     lines not played;
   - a PC's defence inside a run waits for the player's own choice (Rule Zero);
   - no line is told twice; a used-up kind tells the facts and the next prompt asks for a top-up;
   - a PC's routine attack from the gold button is told and the tracker moves on;
   - the same checks with the fight on the Haiku desk;
   - the switch on `dm`: every result wakes the holder as before the build.
2. One Sonnet judge call over the DM's own blow lines from the test's fights: none speaks for a PC,
   none carries a number or a result of its own.
3. `play-fight.mjs` once, the DM in the loop, to see the DM write runs and the lines block.
Then both switches go to `code`, and Dustin plays a sandbox fight.

Build 2's PC step: the probe, then `test-blows.mjs --only sheet`: one foe targeted (the same die
resolved, no second roll asked), one foe Engaged and none targeted, two foes Engaged and none
targeted (the DM gets it with both named), a sheet roll off the PC's turn (unchanged).

A build is finished when its PC step has passed, it is committed and pushed, the reply says what
was checked, and the lasting facts are in project memory.

## Readings the design chose (Dustin's to overrule, not his decisions)

- The blow lines are their own block, not part of the fight brief, so a top-up needs no new brief.
- Code moves the tracker on after a PC's routine attack, as the DM does today.
- A routine result with no `> Combat: next` after it is told by code and still wakes the holder.
- The telling adds no "your turn" line: the turn card and the narrator say it already.
- A PC "at a third or less" is `after * 3 <= max`, read after the blow.
- Any note on a result (Deathblow, stray shot, reload) makes it not routine, to keep the rule plain.
- Two builds, the sheet roll second, because it needs a probe of the system first.

## Build 1 as built (2026-12-14, cloud checks passed, PC step not yet run)

Code: `dm-kit/panel/blows.py` and the bridge (`/blows`, the `blow` inbox item), `blows-engine.js` and `fight.js`
(`playOrders`), `combat.js` (`MalusCombat.line`), the guide part `dm-kit/guide/fights/blow-lines.md`, the count
`dm-kit/build-test/blows/count-blows.mjs` and the scripted fight `dm-kit/build-test/blows/test-blows.mjs`
(`--only hit,miss,told,special,button,run,stop,short,dm`, `--keep`). Both switches in `blows-config.json` stay `dm`
until the PC step passes.

Readings the build chose (Dustin's to overrule):

- `{pc}` is the PC's first name (the token's name without "(Tutorial)", its first word).
- An NPC's blow on another NPC is told by its facts alone, with no line from the block.
- In a run a PC's defence is waited for about 5 minutes, then the run stops and the holder is told.
- With the switch on `dm` a reply's lines still play in the order written, and the run stops at the first attack
  result: the holder gets it with the lines not played.
- A foe's Wounds left are never told (only what it lost); a PC's lost and left both are.
- The how-to part is brought by code with the "no lines" ask, to the DM and to the fight desk.
- A walk that worked inside a run makes no turn (a charge's Advantage is in the attack's own result).

Test hooks, for the PC step only: `POST /blows {mode, set, seconds}` holds the switch for a while (0 lifts it);
`mute` keeps the holder's turn back and its text in `GET /blows` `muted`; `clear` empties the lines; `lines` puts a
block in. `count-blows.mjs` cannot see the third-of-Wounds rule in old logs and says so in its table.

### The count (PC step, step 0, 2026-12-13, `count-blows.mjs`)

Attack results since 2026-11-23, from 69 saved conversations:

| Table | Attack results | Special (the holder tells it) | Routine, a PC next (the turn goes away) | Routine, an NPC next (told at once) | Routine, no fight on the tracker | Routine share |
|---|---|---|---|---|---|---|
| campaign | 0 | 0 | 0 | 0 | 0 | - |
| sandbox | 129 | 18 | 52 | 59 | 0 | 86% |
| both | 129 | 18 | 52 | 59 | 0 | 86% |

Special, by what made it so: a Critical 10, a Fumble 7, a Deathblow 1. Turns that go away outright (routine, a PC
next): 52 of 129 (40%). The old logs cannot show the third-of-Wounds rule, so the real routine share is a little
lower than 86%.

### PC step findings (2026-12-13)

- `test-blows.mjs` passed in full (its check 4b was the test's own mistake on the first pass: the hit took the PC to
  0 Wounds, which the engine rightly called a Critical Wound).
- `play-fight.mjs` with the switch held on `code`: passed; 3 routine results told by code in 0.01 s each, a Fumble
  went to the DM. The fight was started by the test's own code, so no "Combat started" note asked the DM for lines
  and every telling was the facts alone. Fixed: a blow told from an empty set now asks the holder for lines on its
  next prompt, once a foe.
- A `> Damage:` line's result inside a run stops the run like any result that is not a routine blow (the DM's own
  Oops! damage did, and the DM wrote the rest of the turn again). Kept as the brief says; a later build could let a
  plain damage result ride in the Told block.
- Third pass (911edaa), `play-fight.mjs --turns 10`, switch held on `code`: passed. The first blow was told by its
  facts, the DM then wrote a block of 12 lines (none refused) and code told four blows from it, each 0.01 s after
  the roll; a Fumble went to the DM; 0.63 model requests a fight turn against 1.32 on 2026-11-20.
- The judge's read of those 12 lines (done by the build thread itself, not a Sonnet call): none speaks or acts for
  a PC, none carries a number. One "is missed" line, "The blade slides past the bandit's guard.", can be read as a
  hit: a thing to watch at Dustin's sandbox fight, and a guide hint if it comes again.
- Both switches set to `code` after the pass, as the brief says.

## Build 2 as built (2026-12-15, PC step PASSED 2026-12-15 at main ec5fd8e)

Thread "Build the oldest open specs" (Opus 5.5 medium, the model it started on). Branch `claude/project-thread-m4qmlp`.

**The route, picked by reading the system's code instead of the probe.** The installed `wfrp4e.js` (10.1.2, read from
the PC 2026-12-15) has the chat card's own "Start Opposed" menu entry: with a token targeted it adds the target to the
rolled test's `context.targets` and calls `test.createOpposedMessage(token)`, which makes the handler message from the
test's own card (`setAttacker(this.message)`) and flags the defender (through the GM by socket from a player's window).
So the kept attack is that same card and die: no second card, no "carried over" mark, never a new roll. `fight.js`
`onHandler` takes the handler like any attack. The PC step's checks 12 and 13 prove that last part; the read-only
probe is folded into them. Also read there: `wfrp4e:rollTest` fires before the system posts the card, so code waits
for the card (up to 4 s) and reads the test from the message, as the menu entry does.

Code: `blows-engine.js` (`sheetCase`, `sheetFoe`, `sheetFact`, tested in `tools/test/blows.test.mjs`), `fight.js`
(`sheetCaseOf`, `keepSheetAttack`, `sheetRoll`, tested on a mock in `tools/test/fight.test.mjs`; `MalusFight.sheetCase`
and `MalusFight.sheetRoll(test, {targets})` for the PC step), `panel.js` (its `wfrp4e:rollTest` hook: a kept roll goes
like an attack the engine took, else the roll goes as ever with the fact added), the guide part
`guide/rules/unasked-roll.md` (one bullet; the guide itself unchanged). PC step: `test-blows.mjs --only sheet`
(checks 12 to 16: one foe targeted, the only foe Engaged, two foes Engaged with a second Human "Test Thug", off the
PC's turn, the Thug gone after the reset). Restart nothing but F5 the Gamemaster window and the hidden login
(fight.js and panel.js changed; `fight-lib` checks the build string).

Readings the build chose (Dustin's to overrule):

- It runs in the window the roll was made in (the player's, or the Gamemaster window when a PC is rolled there), so
  the kept attack is the player's own card. Nothing new runs in the engine's window.
- What the player targets wins over the Engaged ones even when it is not one foe (an ally, two tokens): the DM gets
  the roll with those named. An attack is never resolved on an ally or another PC by code.
- A foe is a token on the other side (`MalusNPC.foes`, by disposition; PCs are friendly). A PC Engaged only with
  another PC has no foe: the DM gets it.
- A Fortune reroll of a sheet roll is never kept (the first roll already went where it went).
- No switch of its own: the fight engine's switch covers it. With the blows switch on `dm`, the kept attack's result
  goes to the holder like any result.
- The die and the modifiers stay as rolled (decision 5), so what a target adds at setup (a Surprised foe's +20,
  Shooting into Melee's -20, a charge's Advantage) is not added. A bow from a melee (#85) is never kept: the DM gets the
  refusal with the roll.
- The fact added when nothing is kept reads like ` (From the sheet on Gundrik's turn, at no target. Could be meant:
  Bandit 1 or Thug, each Engaged with Gundrik. Code resolved nothing: read the roll as one you did not call.)`

PC step, 2026-12-15 (main ec5fd8e, first run, the hidden Claude login as the table GM, no Gamemaster window open):
sync green, deploy clean, the bridge already up and not restarted. `test-blows.mjs --only sheet`: checks 12 to 16 all
PASS, "all checks passed"; the test reloaded the login's old fight build itself. Check 14's fact, word for word:
` (From the sheet on Gundrik's turn, at no target. Could be meant: Test Bandit or Test Thug, each Engaged with
Gundrik. Code resolved nothing: read the roll as one you did not call.)` Build 1 regression `--only hit,miss,run`: all
PASS. Nothing left in the sandbox (Bandit and Thug gone, table back on The High Road, the test's switch lifted).
Owed: Dustin's own sandbox fight (from Build 1), where a player's sheet attack can be seen in a real window.
