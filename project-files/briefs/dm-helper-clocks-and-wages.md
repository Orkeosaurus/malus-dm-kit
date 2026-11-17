# Build brief: DM Helper offstage clocks and wage ledger

Design thread: "Add offstage clocks and wage ledger", 2026-11-17 (Fable). Build on Opus.
Status: **READY TO BUILD.** Dustin answered "all recommended" to Q1 to Q7 on 2026-11-17, so
every decision below is his. Do not re-ask them.

## Goal

Two more chores move from the DM's head into the DM Helper (the campaign-neutral macro the AI
DM calls with `execute-macro {macroId: "DM Helper", args: {action: ...}}`):

1. **Offstage clocks.** Factions and NPCs act while the party is elsewhere. The DM writes each
   one's plan once; the helper moves it forward as game time passes and tells the DM which
   step was reached and what trace it left, so the DM only has to describe what the party finds.
2. **Wage ledger.** Who is employed by whom, at what rate, paid up to when, what is owed, when
   payday is, and what the rules say when pay is late or the job turns dangerous.

Both are generic: no campaign, place, faction or character name in code. Everything that
belongs to one campaign is data on the "DM Helper" journal and is wiped by one call.

## What the books say (checked in the library text 2026-11-17; quote these, invent nothing)

- **Core Rulebook p. 309, Hirelings.** "paid an amount of coin equal to their Social Status for
  a quick job, or paid triple for a full day's work. The GM may increase or decrease this
  amount according to individual personality and local circumstances."
- **Core p. 309, Sample Hirelings table** (quick job / day / week):
  Local Scout 5d / 15d / 10 SS. Seasoned Mercenary 3 SS / 9 SS / 3 GC 12 SS. Lawyer 3 SS /
  9 SS / 3 GC 12 SS. Porter 1 SS / 3 SS / 1 GC 4 SS. Scribe 2 SS / 6 SS / 2 GC 8 SS. Doktor
  5 SS / 15 SS / 5 GC. (A week is 8 days: every weekly figure is 8 day rates except the
  Doktor's, which is printed as 5 GC. Use the table as printed.) These are the same six
  profiles the helper already rolls from Up in Arms.
- **Core p. 309, danger.** "If the job at hand is unexpectedly dangerous, Hirelings will expect
  double the normal pay unless a Leadership Test is passed. Leadership Tests may also be
  required when Hirelings are assigned complex, independent tasks, or if they have good reason
  to flee from an encounter."
- **Core p. 126, Leadership (Fel), basic skill.** Opposed by the targets' Cool when there is no
  natural hierarchy or the order is particularly challenging.
- **Core p. 309, Henchmen.** Permanent party members with full sheets, attached to one player,
  earning half that player's XP. Not wages. Out of scope here.
- **Up in Arms p. 111, late pay.** "If their wages are delayed or less than agreed ... they are
  well within their rights to leave and find more reliable employers. If they feel particularly
  slighted by their employer's inability to pay on time, many servants feel justified in
  absconding with valuable items as compensation!" **There is no dice roll for this in any
  owned book.** Also p. 112: a party that does not honour contracts finds hirelings demanding
  payment in advance, and merchants raising prices.
- **Up in Arms p. 116, Work Ethic results with a pay hook:** 41-55 "Demands double pay if
  expected to work on" Marktag and Festag. 56-60 con artist who demands money up front and
  will not be around when a job needs doing. 61-72 "demands 10% more than a Hireling of their
  sort usually charges." Personality 56-60 Miserly: "Does not care too much about receiving a
  good wage". Personality 20-25: compulsion to commit petty theft. Template 70-85: Reformed
  Rogue (criminal past).
- **Imperial week** (Calendaria "Imperial (Warhammer)" on the PC): Wellentag, Aubentag,
  Marktag, Backertag, Bezahltag, Konistag, Angestag, Festag (rest day). Bezahltag is payday.
  The intercalary festival days are not weekdays.

## Decisions made (Dustin, 2026-11-17; do not re-ask)

- **Q1 Pay rates.** asking wages switch to Core p. 309 (the table for the six
  sample profiles, the Status formula for anyone else). Today's `wage()` rolls a week's
  Earning (Core p. 51), which is far cheaper than the book's hireling rate.
- **Q2 Payday.** every Bezahltag, pay counted per day worked.
- **Q3 Late pay.** a table rule built from the book's Leadership Test (below),
  labelled everywhere as Dustin's table rule, not a book rule.
- **Q4 Employer.** one employer PC per hireling (who struck the deal); their
  Leadership is tested, their player gets the pay request first; any PC may pay.
- **Q5 Paying.** the helper posts the WFRP4e system's own pay request card to
  the payer's player; the player clicks; the ledger records it. The DM and the helper never
  take coin off a PC's sheet themselves.
- **Q6 What a clock is.** a named faction or NPC, a goal, and ordered steps,
  each with the trace it leaves. Steps are written by the DM from the owned adventure or
  Dustin's campaign plan.
- **Q7 Pace.** fixed dates where the book gives a timeline; otherwise a hidden
  1d10 per game day, a step on 8+ (a table rule, not a book rule: about one step every three
  days; the Core travel check fires on an 8 only), speed adjustable per clock; the DM can set
  a clock back, pause or stop it.
- **Settled by earlier decisions, not asked:** hidden from every player including Dustin
  (he plays a PC); the DM learns of a step or a due wage quietly through the digest and
  `status`, never by an unprompted alert turn (awareness brief D1); campaign-neutral;
  step text comes only from owned books or Dustin's plan (books-only rule); the DM never
  rolls, pays or decides for a PC (Rule Zero).

## How it works today (read from the live PC files 2026-11-17, 10:06 UTC)

- Live helper `Data\worlds\malus\dm-helper\dm-helper.js` = source
  `J:\warhammer fantasy roleplay\Malus DM\foundry\dm-helper.js` (30,014 bytes, identical).
  The copy `/mnt/project-files/dm-helper.js` is OLDER; start from the PC file.
- Memory is the GM-only journal "DM Helper": flags `world.dmHelperConfig`,
  `world.dmHelperWatches`; one page per place with flag `world.dmHelper` (the rolled hirelings:
  name, profile, status, wage, template, templateId, physical, work, personality, actorId).
- `hire` builds the actor in Actors > Hirelings. Nothing records employment or pay; the DM
  kit says to note "job, wage, paid-up-to date" in `campaign-log.md` by hand.
- `status` reads date and time from `globalThis.CALENDARIA.api` (`getCurrentDateTime`,
  `formatDate`); Calendaria also has `getCurrentWeekday()` (index, name, isRestDay),
  `timestampToDate`, `dateToTimestamp`, `addDays`, `daysBetween`, and fires
  `calendaria.dayChange` and `calendaria.dateTimeChange`.
- The DM moves time with foundry-mcp `advance-world-time {seconds}` (CLAUDE.md "Calendar and
  time"). Nothing listens to time passing.
- The digest: `watch.js` (malus-narrator, table GM client only) pushes events to the bridge;
  `panel\watch.py` `coalesce` knows the kinds move, door, vital, condition, item, view,
  activeScene, presence, pause, chat. GM-login events made while the DM is busy are dropped
  (`keep_event`). `DMHelperWatch.inject` exists only for tests (`by: "test"`).
- WFRP4e system 10.1.2 pay request: `PayMessageModel.createPayMessage(amount, {product,
  player}, mergeChatData)` makes a chat message of type `pay`, whispered to `player`, with
  `system.payString`, `system.player`, `system.paidBy` (who has paid). Money strings look like
  `"3gc12ss"`. `game.wfrp4e.market.parseMoneyTransactionString` and `amountToString` exist.
  Avoid `handlePayCommand` with a target: for an actor with no active player it removes the
  coin directly, which this design forbids.
- foundry-mcp strips some argument names (`actor`, `token` did not pass in the awareness
  build). Check each new argument name passes; do not use those two.
- The Global Progress Clocks module and the "DM Tools" macro action `clock` already give a
  countdown players can see. That stays as it is and is a different thing.

## What to build

### 1. Passing time: `pass` and the day engine (`dm-helper.js`, new `upkeep.js`)

- New action `pass {days?, hours?, minutes?}`: advances world time itself
  (`game.time.advance`), then answers in one result: the new date and time, every clock step
  reached, and every wage event, in date order. This replaces `advance-world-time` in the
  DM's instructions, so the DM learns what happened in the same call.
- The engine works in whole game days. Journal flag `world.dmHelperTime` keeps the last day
  processed. Each day is processed exactly once, whoever moved the clock.
- New module file `upkeep.js` in malus-narrator (loaded from `narrator.js` like `watch.js`,
  table GM client only): on a world time change that was not made by `pass`, it runs the
  same engine (through the macro, `{action: "tick"}`) and sends the resulting lines into the
  digest. This covers Dustin moving the calendar by hand as GM. A `pass` call must not
  produce the same lines a second time in the digest.
- Time moved backwards: nothing is undone; the last-day marker is reset; the result says so.
- A jump of more than 400 days is refused with a plain message (a typo guard).
- No calendar module: fall back to `worldTime / 86400` days, an 8-day week counted from the
  hire date, and dates printed as "day N".

### 2. Offstage clocks: action `offstage`

Stored as flag `world.dmHelperClocks` on the journal. (Named `offstage`, not `clock`, so it
is not confused with the visible countdown in DM Tools.)

- `{op: "add", name, goal, source, steps, pace?, speed?, every?}` returns the new id (`c1`...).
  - `source` is required text: the owned book and page, or "campaign plan". The helper stores
    it and shows it in `list`. This keeps the books-only rule in front of the DM.
  - `steps`: an ordered list. Each step has `text` (what they do) and `trace` (what the party
    could find afterwards). For dated steps add `on` (a calendar date) or `inDays` (days
    after the clock starts). A clock with no steps but `size: N` is a bare countdown.
  - `pace`: `"dice"` (default) rolls 1d10 for each game day and takes one step on `speed`'s
    faces: `"slow"` 10, `"steady"` 8+ (default), `"fast"` 6+. `"dates"` follows the steps'
    dates. `"every"` takes a step each `every` days. `"manual"` moves only when the DM says.
    At most one step a day except in `dates` mode.
- `{op: "list"}`: each clock in two or three lines: id, name, goal, source, pace, steps done
  with their dates, the next step, paused or finished, and **traces not yet found**.
- `{op: "advance", id, by?}`, `{op: "setback", id, by?}` (the party interfered: un-does the
  latest steps that have not left a found trace, or just delays the next one with
  `days: N`), `{op: "pause", id}`, `{op: "resume", id}`, `{op: "found", id, step}` (the party
  has seen that trace), `{op: "edit", id, steps}` (replace the steps not yet reached),
  `{op: "remove", id}`, `{op: "clear"}`.
- Line when a step is reached (in `pass` results and in the digest):
  `Offstage "<name>" (c1): step 3 of 5 on <date>: <text> Trace: <trace>` and, on the last
  step, `This was its last step: the clock is finished.` A bare countdown says
  `segment 3 of 6`.
- The rolls are made in code and shown nowhere. Nothing is posted to chat.

### 3. Wage ledger: action `wages`

Stored as flag `world.dmHelperLedger`. Money is kept in brass pennies (1 GC = 20 SS = 240 BP)
and printed as GC / SS / BP.

- **Rates (Q1).** Replace `wage()`: the six sample profiles use the Core p. 309 table as
  printed; anyone else uses Status coin for a quick job, three times that for a day, eight
  days for a week. Work Ethic 61-72 adds 10% to the asking wage. `place` and `hire` output
  and the journal page now say e.g. "asks 9 SS a day or 3 GC 12 SS a week (Core p. 309)".
  Store the Work Ethic, Personality and Template result ids when rolling so the ledger can
  recognise the pay hooks; recognise already-rolled records by their text.
- `{op: "employ", who, place?, employer, job, wage?, per?: "day" | "week", advance?}`: `who`
  is a hireling already rolled by `place` (name or number) or any NPC actor name; `employer`
  is a PC's name; `wage` is the figure agreed in play (after any haggling; default the asking
  wage). Starts the clock from the current game day. Answers with the terms, the next payday,
  and any pay hook from their quirks (double pay on Marktag and Festag; con artist wanting
  money up front), marked as for the DM only.
- **Payday (Q2).** The weekday named in config `payday` (default "Bezahltag"; if the active
  calendar has no weekday of that name, every week-length days from hire). On payday the
  amount owed is days worked since last paid, times the day rate, plus any doubled days,
  less any advance.
- Lines from the day engine:
  - the day before: `Wages: payday tomorrow. <Hireling> (h1, employer <PC>) will be owed <amount>.`
  - on the day: `Wages: <Hireling> (h1) is owed <amount> today, <date> (<n> days at <rate>).`
  - each day after, while unpaid: counted, and reported once per missed payday (below).
- `{op: "request", id, payer?, amount?}`: posts the system pay request card (Q5) to the
  player of `payer` (default the employer), labelled "Wages: <Hireling>, <n> days". `upkeep.js`
  watches that message; when the player pays, it records the payment and the digest gets
  `Wages: <PC> paid <Hireling> <amount>. Paid up to <date>.` If no player of that PC is
  online, say so and post nothing.
- `{op: "paid", id, amount?, by?}`: record a payment made some other way (coin handed over
  in play, payment in kind the DM accepted).
- **Danger pay (Core p. 309, book rule).** `{op: "danger", id | all: true}` answers with the
  rule and tells the DM to ask the employer's player for a Leadership Test (the DM sets the
  difficulty; opposed by the hireling's Cool if the DM judges the order particularly
  challenging). `{op: "danger", id, passed: false, days?: 1}` doubles those days' pay.
- **Late pay (Q3, Dustin's table rule; say so in the output).** When a payday ends unpaid:
  - the output tells the DM to ask the employer's player for a Leadership Test: Challenging
    (+0) at the first missed payday, one step harder at each further one (Difficult -10,
    Hard -20, Very Hard -30). One step easier if at least half of what is owed has been
    paid, or if the hireling is Miserly (Personality 56-60).
  - `{op: "late", id, sl: <the player's SL>}` records the result and answers:
    pass: stays, and grumbles (play it from their rolled personality);
    fail: leaves at the next safe moment (Up in Arms p. 111);
    fail by -4 SL or worse, or any fail by a hireling with a thieving quirk (Personality
    20-25, Reformed Rogue, con artist): leaves and takes valuables as compensation (Up in
    Arms p. 111). What they take is the DM's call from what they carry or can reach, about
    the value owed; taking from a PC's person or pack still needs the usual opposed test.
  - the helper never rolls this test: it is the player's roll, in Foundry, in the open.
  - paying in full clears the count.
- `{op: "list"}`: each hireling in one or two lines: employer, job, rate, paid up to, owed
  now, next payday, missed paydays, quirk hooks. `{op: "raise", id, wage}`,
  `{op: "dismiss", id}` (shows final pay owed), `{op: "left", id, note?}` (left, died or
  absconded; keeps the record as history), `{op: "clear"}`.

### 4. `status` and the digest

- `status` gains two lines: `Offstage clocks: 3 running (c1 "<name>" 2/5, ...); 1 trace not
  yet found.` and `Hirelings: <name> (h1, employer <PC>) owed <amount>, payday in 2 days.`
  Both say "none" when empty.
- `watch.js`: add a small public way to send a ready-made line (for `upkeep.js`), stamped
  `mode: "campaign"`, never `tutorial`.
- `watch.py`: new event kind `upkeep`: the line is printed as given, ahead of ordinary
  changes, never dropped by the busy rule, exact duplicates printed once.

### 5. DM instructions (`Malus DM\CLAUDE.md`), generic, for a Sonnet-class reader

- "Think ahead": rewrite the **Offstage clocks** bullet: give each faction or NPC that acts
  offstage a clock (three to six running is plenty), steps and traces from the owned book or
  the campaign plan only, book timelines as dated steps; never read a clock out; let the
  party find traces and mark them found; set a clock back or stop it when the party's actions
  would really hinder it. "Next up" in the campaign log lists clocks by name only.
- "Calendar and time": use `pass` to move time; what its answer contains.
- "Party size and hirelings" and the DM Helper table: the Core p. 309 rates; `employ` when a
  deal is struck; the hireling asks for pay in character on payday; `request` to let the
  player pay; never take coin off a sheet; danger pay rule; the late-pay table rule, named as
  Dustin's table rule; hirelings act and speak as NPCs, the employer's choices are the
  player's. Replace the two "the helper doesn't track pay yet" passages.
- Before each session: `status` now shows clocks and wages. After each session: review the
  clocks. New-campaign reset gains `offstage {op: "clear"}` and `wages {op: "clear"}`.
- `campaign-log.md`: "Companions and hirelings" keeps who they are and why they were hired;
  pay figures live in the helper.
- Keep Rule Zero, the books-only rule and every other standing rule word for word.

## Out of scope (do not build)

- Henchmen and their XP (Core p. 309). Food and lodging for hirelings (the DM rules it in
  play from Core prices). Reputation effects of not paying (Up in Arms p. 112: DM's call).
- Showing an offstage clock to players, or linking one to Global Progress Clocks.
- Any alert turn for clocks or wages. Any local-model work. The tutorial.
- Any campaign's clocks or hirelings shipped in code or created by the build (test data
  only, removed afterwards).

## What it touches (back all of these up first, rule 4)

- `Malus DM\foundry\dm-helper.js` and the running copy in `Data\worlds\malus\dm-helper\`.
- malus-narrator, live and source copies kept identical: `narrator.js` (one import line),
  new `upkeep.js`, `watch.js` (small addition).
- `Malus DM\panel\watch.py` and its tests. `bridge.py` only if the new kind needs it.
- `Malus DM\CLAUDE.md`, `campaign-log.md` (one section's wording).
- World backup of `Data\worlds\malus` before the first write.
- Other threads edited these files today (module files changed at 10:00 UTC). Re-read each
  file just before editing, keep their changes, and do not restart the bridge or reload the
  GM client while a rehearsal or a session with players is under way. Check the newest
  `Data\malus-log` file for player activity first.

## How to check it worked (rule 5: tested for real, and say what was checked)

1. `watch.py` unit tests for the `upkeep` kind (printed as given, kept while the DM is busy,
   duplicates once, ordering).
2. Engine, without moving the real calendar: `tick` takes a test range of days and forced
   die rolls. Check: a dice clock steps only on the forced faces and once a day; a dated
   clock steps on its dates across a long jump, in order; `every` and `manual`; pause,
   setback, found, finish; a backwards jump undoes nothing.
3. Wages on test data only (the test hireling "Ulli Kolmbaumer (helper test, safe to
   delete)" and the tutorial PC copies; never a real PC's coin): the six table rates; +10%;
   double days on Marktag and Festag; payday-eve, payday and missed-payday lines on the right
   weekdays; `late` outcomes for a pass, a fail, a -4 fail and a thieving quirk; `danger`;
   `paid` clears the count; `dismiss` shows final pay.
4. The pay request card appears for the right player with the right amount and label, and
   recording works when `system.paidBy` changes. Say plainly if a real player's click was
   not tested.
5. One real `pass` across a day boundary on the live calendar, then put the time back and
   confirm the date is exactly what it was. The `pass` answer has the lines; the digest does
   not repeat them. Then move time by hand as GM and confirm the lines arrive in the next
   prompt's digest instead.
6. Nothing about clocks or wages is visible to a player login except the pay request card.
7. Remove test clocks, ledger entries and chat cards. State what was and was not checked.

## After the build

- Project memory: a `dm-helper-clocks-and-wages` file with what was built and any surprises.
- Sync the changed files to project files; replace the stale `/mnt/project-files/dm-helper.js`.
- Tell Dustin to press "New session" in the panel so the DM reads the new instructions.
