# Build brief: spend reminders (Fortune, Resolve, Resilience and Fate, said at the moment they help)

Design thread "Remind players to spend Fortune and Resolve" (Fable, 2026-12-04). Two builds, each on Opus in the
cloud, then the PC step. Spec issue: #99. Generic for any campaign.

**Status: Build 1 LIVE, PASSED its PC step 2026-12-06 (8baaf36, 23cae12). Build 2 LIVE, PASSED its PC step
2026-12-14 on the first run (main a1830ec, 4c04200; `dm-kit/build-test/spend-reminders/test-timed.mjs`, with
test-spend, test-psychology, test-counter, test-fight and test-round-end as regressions, all passing). Owed: his
look at a sandbox night.** Dustin answered "recc" to all four questions (2026-12-04, 9:15 PM ET), so
every answer under "Decisions" is his decision: do not re-ask.
**QUEUED (his answer 3):** Build 1 right after food and water (#80). Four designs got that same answer on
2026-12-04, so they run in the order his answers came: weapon ranges (#81, already building), the tutorial
adventure (#101) Builds 1 and 2, then this Build 1, then XP by the book (#97), all ahead of Fallen to Chaos (#82).
Build 2 after Psychology (#91), which it needs. The queue's own file (`project-memory/build-queue.md`) is the order.

## Where it came from

An idea offered to Dustin in another chat on 2026-12-04, which he sent on ("Send that one"): "Fortune and Resolve
nudges. New players forget they can spend a Fortune point to reroll a failed test, or Resolve to shrug off a deadly
hit. When a roll fails in a way that matters, the DM quietly reminds that player what they could spend, then lets
them choose."

**One rules correction, told to him.** Resolve does not shrug off a deadly hit. Avoiding death is Fate (Core p. 170).
The reminders say each pool as the book does (the table below).

## What the books say

Core Rulebook. Own words; the page is the source.

| Fact | Where |
| --- | --- |
| Fortune (pool up to Fate, back every session): reroll a failed Test; add +1 SL to a Test after it is rolled; at the start of a Round, choose when to act in it, whatever the Initiative order | p. 170 |
| Fate (spent for good, to avoid death): Die Another Day (alive, out of the encounter) or How Did That Miss? (the damage is avoided, the character carries on) | p. 170 |
| Resolve (pool up to Resilience, back through Motivation): immune to Psychology until the end of the next round; ignore all modifiers from all Critical Wounds until the start of the next round; remove one Condition, and removing Prone regains 1 Wound | p. 171 |
| Resilience (spent for good): I Deny You! (refuse a rolled mutation); I Will Not Fail! (choose the number of a Test instead of rolling, win an Opposed Test by at least 1 SL, allowed on a Test already failed) | p. 171 |
| An Unconscious removed with Resolve comes back at the round's end if its cause is still there | p. 169 |
| Luck: maximum Fortune is Fate plus the times Luck was taken | p. 140 |

## What is already there (so nothing is built twice)

- **The options note** (`malus-narrator/options.js`, video findings answer 9, 2026-11-18, live in the campaign and
  the sandbox). When a player's own PC fails a test, that player's window whispers them a note: every pool the PC
  holds above zero, each with the same price words every time. World switch "Options note under failed rolls"; each
  player can mute theirs. It never offers a Dark Deal. The hook is `wfrp4e:rollTest`, which runs in the roller's
  window only.
- **The hold before a hit lands** (`fight.js` `holdFor`, fights by code). A hit on a PC waits 15 seconds when the PC
  holds Fortune, and 30 seconds when it brings a Critical or would take the PC to 0 Wounds. The player's panel shows
  "take it now" and, for a Critical on armour, "Deflect it". A reroll inside the wait is the result that counts. The
  reroll is named only in the button's hover text.
- **The DM's rule** (guide, "Fortune, Resolve and Resilience"): when a failed roll would cost a PC dearly, state the
  cost in one `> ` line and wait; never list what they hold (the note does), never spend for them; near the night's
  end say who still holds Fortune. A PC's Death result reaches the DM as "Fate can save them (the player's choice)".
- **Spending.** Fortune and a Dark Deal are the system's own right-click on the roll's card. Resolve, Resilience and
  Fate are told to the DM, who changes the sheet (`> Do: sheet <PC>, resolve -1`).
- **Not the same thing:** the quiet-table nudges of Haiku rolls (#54) push a silent table along; Fortune's reset at a
  session's start is tests by code (#90); "I Deny You!" has its own card in Fallen to Chaos (#82). None is changed.

**What is missing, and is this build:**

1. The note says the same words under every failed roll, trivial or deadly, so it becomes wallpaper. It never says
   what a spend would do here.
2. Resolve's moments are mostly not failed rolls (a Condition lands, a Critical Wound lands, a Fear takes hold), so
   nothing reminds anyone of Resolve when it helps.
3. A defence that passed but still lost the exchange gets no note. A hit held for 30 seconds says nothing of
   Resilience.
4. Fortune's third use is never said anywhere.
5. Spending Resolve costs a DM turn. Spending Fortune needs a right-click new players do not find.
6. At a death, the two Fate options are the DM's to recite.

## Goal

At each moment a point could change what is happening to a player's character, that player, and nobody else, sees a
short private note made by code: what the character holds, and what each spend would do right here, in the book's
words. The note carries a button where code can do the spend safely. It costs no DM turn and no model call. It
never advises, never spends, and never runs out into a spend: the choice is the player's (Rule Zero).

## Decisions

**Dustin's answers (asked 2026-12-04, 4:45 AM and 6:17 AM ET; "recc" to all four, 9:15 PM ET):**

1. **How often.** An ordinary failed roll gets one short line; the full note comes only at the moments
   that matter (the table under "How it works"). Each player sets their own level: "All reminders" (default), "Only
   when it matters", "Off".
2. **Buttons.** The Resolve reminder carries a button ("Spend 1 Resolve: drop one Stunned"). The
   player's own click takes the point and removes the Condition; the table sees one line; the DM is told as a fact
   with no turn. Fate and Resilience never get a button.
3. **The queue.** Build 1 right after food and water (#80): see "QUEUED" above. Build 2 after Psychology (#91),
   which it needs.
4. **A longer wait on a held hit, on the player's word.** The held hit's buttons gain "Give me a
   moment", which stretches that one hit's wait to 2 minutes from the click, once. Thirty seconds is short for a new
   player to read four options, and a Resilience spend has to reach the DM before the hit lands. Without the click
   the waits stay 15 and 30 seconds.

**Settled from his standing rules and told to him (no objection with his "recc"):**

5. **Code writes every reminder**, in the player's own window, as a whisper to that player alone. No DM turn, no
   Haiku call. This keeps the 11-18 decision (an options note from Foundry) and the idea's "quietly".
6. **Facts, never advice.** A note says what is held and what a spend does. It never says "you should", never ranks
   the choices, and ends "Your choice. None of it is needed."
7. **Never a Dark Deal** on any note (11-18: a Dark Deal stays a rare whisper from the DM).
8. **Fate and Resilience stay a conversation with the DM.** They are burned for good and the guide makes each a big
   described moment. The note names them only where they apply and says "tell the DM".
9. **Only the PC's own player.** A note is made only in the window of the player whose PC it is, and a button works
   only for that player (checked again at the click). A PC whose player is not in the game gets no note and nothing
   is ever spent for it. The PC played from the GM login is its player's in that window (`party.js`).
10. **Fortune's two buttons call the system's own right-click actions** ("Reroll", "+1 SL"). Told to him as an
    addition to answer 2, with the DM's `> Do: options` line; he let both stand.
11. **Live in the campaign and the sandbox at once**, once the PC step has passed, as the options note is today. It
    replaces no DM narration, so nothing needs a played trial first. Two world switches: the note, and its buttons.

## How it works

### Build 1: the notes, the levels, the buttons that need no new rule

**The moments.**

| # | Moment | How code knows | All reminders | Only when it matters |
| --- | --- | --- | --- | --- |
| 1 | The PC fails an ordinary test | `wfrp4e:rollTest` in the roller's window (today's hook) | short note | nothing |
| 2 | A hit on the PC is held | the engine's hit offer reaching the player's window | full note | full note |
| 3 | A Condition lands on the PC, or one grows | the effect's create or update, for the book's twelve (`round-end-engine.js` `BOOK_CONDITIONS`) | full note | full note |
| 4 | A Critical Wound lands on the PC | the engine's crit, and a critical item made on the PC | full note | full note |
| 5 | The PC fails a Fear, Terror or other Psychology test | the kinds `round-end.js` already tells apart; Psychology (#91) once built | full note | full note |
| 6 | The PC would die | the engine's Death result; the round end's death; the DM's `deadly` | full note | full note |
| 7 | The DM marks a failure as costly | `> Do: options <PC>` in the DM's reply | full note | full note |
| 8 | The first fight of a session starts | the fight's start, once a session a player | one line | nothing |

A failed defence that the fight engine is resolving (`fight.js` `engineTakes`) gets no short note: if the hit is
held, moment 2 covers it, whatever the defence rolled.

**What a line says.** Only pools above zero, and only a use that can do something at this moment. A note with no
line is not sent.

- **Fortune, under a failed test:** "Reroll: you pass on 43 or less" (the test's own target, inside the 01-05 and
  96-00 rule), and "+1 SL". Each only while the system would still allow it on that roll.
- **Fortune, on a held hit:** the reroll of the defence when that roll failed (the book rerolls a failed Test only),
  and what +1 SL on the defence would do, worked out by the system's own rule for who wins: "turns this hit aside"
  or "takes 1 off the damage". Outside a held hit code never says what an SL is worth: the DM does.
- **Fortune, moment 8:** "At the start of any round you may spend one to act when you choose. Tell the DM." The DM
  moves the turn with `> Combat: turn <PC>` and takes the point with `> Do: sheet`.
- **Resolve:** at a Condition, "drop one Stunned" (Prone: "and regain 1 Wound"; Unconscious: "it comes back at the
  round's end if its cause is still there"). At a Critical Wound that carries a penalty, "ignore every Critical
  Wound's penalties until the start of next round". At a Psychology test or a Broken, "immune to Psychology until the
  end of next round".
- **Resilience:** only at moments 2 (when the hit brings a Critical or 0 Wounds), 5, 6 and 7: "I Will Not Fail!: you
  choose this roll's number, and in an Opposed Test you win by at least 1 SL. Burned for good. Tell the DM."
- **Fate:** only at moment 6, and at moment 7 when the DM wrote `deadly`: "Die Another Day: alive, out of this
  encounter. How Did That Miss?: it never landed, you carry on. Burned for good. Tell the DM which."

The short note is one line: "Failed, 62 against 43. Fortune 2: [Reroll] (you pass on 43 or less) [+1 SL]." With no
Fortune it is not sent. A full note opens with the moment in plain words ("A hit is about to land on Miri: 9 damage
before armour and Toughness, to the head, a Critical. It lands in 30 seconds or when you take it.") and then the
lines.

**One note, not five.** Moments for one PC inside two seconds make one note (a Critical that brings Bleeding and
Prone: one note, three lines). A Condition that grows while its note's button is still live changes that note's
words; no second note.

**The buttons** (world switch "Spend buttons on the options note", on; off leaves the words):

- **Fortune: Reroll, +1 SL.** They run the system's own action for that roll's card in the player's window, so the
  sheet, the card and the fight engine's hold behave exactly as with the right-click. A button the system would
  refuse is not drawn.
- **Resolve: "Spend 1 Resolve: drop one <Condition>".** In the player's window: check the point and the Condition
  are still there; take 1 Resolve; remove one level by the system's own call (what the system adds when the last one
  comes off, such as Fatigued after Stunned, is the system's and stays); Prone gives 1 Wound back, never above the
  maximum. Then one small out-of-character line for the table ("Miri spends a Resolve point: one Stunned drops."),
  marked so the chat forward does not send it to the DM, and one fact that rides on the DM's next prompt by the
  watch's `say` route: `[Spend, from the DM Helper: Miri spent 1 Resolve (1 left) and dropped one Stunned (none
  left). Done by code: change nothing.]`. For Unconscious the fact adds that it comes back at the round's end if its
  cause is still there (the DM's to apply).
- A button reads the sheet when it is drawn and again when it is pressed. Spent, or no longer possible, it greys to
  "no longer available". Notes are chat messages with flags, so buttons survive a reload. A second click does
  nothing.
- The two timed Resolve uses have no button in Build 1: their lines end "Tell the DM", as today.

**The DM's line.** `> Do: options <PC>` shows that player the full note for the PC's last failed test (moment 7);
`> Do: options <PC>, deadly` adds Fate. It goes in the same reply as the cost line, so it costs no turn. Its answer
names what was shown, or says the PC holds nothing (then the DM need not wait for a spend). The Haiku roll desk
never writes it: a dear failure stays with the story DM (#54 answer 2).

**The longer wait (answer 4).** The held hit's offer gains "Give me a moment". The engine moves that hit's deadline
to 2 minutes from the click, once per hit, and the other buttons show the new time. The hit still lands by itself.

**The player's level.** A client setting "My reminders": All reminders, Only when it matters, Off. A login that had
"Mute my options note" on starts at Off; the old setting is then hidden.

**Where the code lives.** A new pure file, `options-engine.js` (no Foundry): from plain data (the moment, the pools,
the test, the hit, the level) it returns the note's lines and buttons. `options.js` keeps the hooks, the settings,
the whisper and the clicks. The engine and GM windows reach a player's window over the module's socket with one
message (which PC, which moment, its facts); the player's window reads its own sheet and writes the note.

### Build 2: the two timed Resolve uses, by a button (needs Psychology #91)

- **"Spend 1 Resolve: immune to Psychology until the end of next round."** Takes the point and puts a marked effect
  on the PC. While it is on, a Fear or Terror that starts skips this PC (its line says so), the round end opens no
  Fear test for them, and Fear's -1 SL and its no-closer rule are off. The round end's pass takes it off at the end
  of the next round and says so in its line. It counts as something that ticks, so the round counter opens outside
  a fight. Frenzy, Animosity and Hatred are told to the DM as a fact to play.
- **"Spend 1 Resolve: ignore Critical Wound penalties until the start of next round."** Takes the point, switches
  off what the PC's Critical Wound items add to tests, and puts it back at the next round's start. Whatever a wound
  says only in words is named in the DM's fact, for the DM to waive.
- Each gets the table's line and the DM's fact, as in Build 1.

**Build 2 as built (2026-12-14), what the system showed (WFRP4e 10.1.2, warhammer-lib 3.5.1, read from source):**
- A disabled effect runs no script (`getScripts` skips it unless `runIfDisabled`) and Foundry applies none of its
  changes. The system's Fear item keeps its -1 SL (a dialog script), its name and its round-end test ("Roll to
  remove Fear", an endRound script run in the owner's window) in one effect, so switching that effect off stops all
  three; switching it back on at the round's end runs no immediate script again. A Critical Wound's penalties are
  its item's effects (dialog scripts and changes); its free text (`modifier`) is words only.
- "Switches off what the PC's Critical Wound items add to tests" reads as: an effect of the wound that only modifies
  (changes, or scripts on a test's dialog, a roll or the sheet's numbers) goes off; one that also does something else
  (a script at a round's end, on damage, a button) stays on. The DM's fact names every wound the PC has, for what it
  says only in words. "Immunity to Psychology" is not in the system's code: the trait's effect comes from the core
  module's compendium, so the PC step's probe prints it; Psychology (#91) already treats the trait as immune by name,
  and a PC with it gets no immunity button.
- The mark (`resolve-mark.js`) is an ActiveEffect on the PC with `flags["malus-narrator"].resolveMark`: the use, the
  last round it covers, which item effects code switched off, the encounter whose rounds it counts by. No status and
  no duration, so nothing of Foundry's ends it by itself. Spent in round N: "psych" covers N and N+1 and ends with the
  pass's finish after round N+1 (after the system's own round-end scripts ran); "crit" covers N and ends at the pass's
  start after round N. With no encounter yet, N is 1 (the round counter opens at round 1 because the mark ticks) and
  the first encounter whose round ends with the PC on takes it; a fight that ends and hands the PC to the round
  counter hands the mark too. Another encounter's rounds never end it.
- The buttons show only where rounds are counted for the PC (an encounter they are in or on their map, or the
  players' map); elsewhere the line keeps "Tell the DM". A psych spend drops the PC's owed Fear and Terror tests. A
  Broken brings the immunity button beside "drop one Broken" (the brief: "At a Psychology test or a Broken").
- A Critical Wound or Fear that lands while a mark of its kind runs is switched off too (the active GM's window).
  A mark the DM deletes by hand puts back what it switched off. An encounter deleted with no other taking the PC on
  ends the mark after 5 seconds and tells the DM.
- No DM guide change (the guide is 18 bytes under its cap): the fact on the DM's prompt and the round end's line
  say all the DM needs.
- The PC step (838a1d8, 2026-12-14) read the core module: 79 of its 80 Critical Wounds have an effect the button
  switches off; 10 keep an effect on because it does more than modify (Concussive Blow, Badly Cut Toe, Torn Thigh,
  Cleft Hand, Gaping Chest Wound, Bleeding Hand, Gaping Arm Wound, Arterial Damage, Major Chest Wound, Damaged
  Artery). Of those, Concussive Blow, Cleft Hand and Bleeding Hand carry a roll-window penalty in the same effect,
  so that penalty stayed on during the spend. The core module's "Immunity to Psychology" trait has no effects: it
  works by its name alone, as Psychology (#91) reads it.
- Fix #107 (2026-12-19, thread "Fix wound spend leaving roll penalties"): an effect that stays on now has its
  modifying scripts held while the spend runs (every script on a test's dialog, a roll or the sheet's numbers; never
  an immediate one). Holding renames the script's trigger `malusHeld:<trigger>`: WFRP4e 10.1.2 and warhammer-lib
  3.5.1 gather every script by its trigger's name (getScripts, the roll dialog), a scriptData update runs no
  immediate script, and the sheet's buttons count manual scripts only, so the wound's button, damage and other
  scripts keep working. The mark's end gives the names back. A held name left with no mark is given back by the next
  spend on that PC, by a wound that lands with one, and in the active GM's window when the game loads. The DM's fact
  names those wounds apart: "Code switched off only the modifiers of X (the rest still works)". PC step:
  test-timed.mjs step 1b.

## Out of scope

Any advice or odds beyond a test's own target; a Dark Deal on a note; a button for Fate or Resilience; spending for
a player who is away; "I Deny You!" (Fallen to Chaos #82 has its card); Fortune's reset (#90); the quiet-table
nudges (#54); the 15 and 30 second waits themselves; NPCs' Fate or Fortune; awarding Resolve for a Motivation (the
DM's, at the session's close); a count of who spent what; the tutorial adventure's own lesson on spending (its
design thread; it can lean on these notes).

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: `options.js` (rewritten), new `options-engine.js`; `fight.js` (the
  hit offer's facts for the note, "Give me a moment", the Death result's message; **shared**); `panel.js` (draws the
  new offer button; **shared**); `round-end.js` (the death and the failed Fear it already sees, as messages; Build 2:
  the effect's end); `do.js` (the `options` form); `watch.js` (read only: its `say`); `party.js` (read only).
- `dm-kit/panel/`: `do_lines.py` and `do-config.json` (the `options` form), their tests.
- `dm-kit/CLAUDE.md`: the "Fortune, Resolve and Resilience" point about a dear cost is reworded to name
  `> Do: options`, and the Do table gains its row. **The guide is 385 bytes under its cap**: the rewording pays for
  the row, and `test_pages.py` must pass. **Shared.**
- `dm-kit/players-guide.md` (the "After a failed roll" and "Spending" points, Fortune's third use),
  `rules-clerk/how-to.md` (the same, short), `CONTEXT.md` (terms: **Options note**, **Short note**, **Full note**).
- `dm-kit/sandbox/check.json` and `tests.md`; `tools/test/options.test.mjs` (new), more in `fight.test.mjs` and
  `do.test.mjs`; `dm-kit/build-test/spend-reminders/` (the PC step's script).
- Build 2 also: the files Psychology (#91) makes, and `round-end-engine.js`.

## How to check it worked

**The build's first step reads the system (10.1.2) and writes down what it finds, before any code:**

1. When the system allows a Fortune reroll and a +1 SL on a card (a failed test only, once each), and the call the
   right-click makes.
2. Whether a +1 SL on a defence inside the hold changes the opposed result the engine then applies. If not, the
   engine works the result out again.
3. The system's tie rule in an Opposed Test, for "turns this hit aside".
4. That a player's window may take its own PC's Resolve, remove a Condition level and give a Wound back.
5. Build 2: how the system applies a Critical Wound's modifiers, and what "Immunity to Psychology" switches off.

**In the cloud** (`node --test tools/test/*.test.mjs`, the panel's unit tests, `node --check` on each script):

6. `options-engine.js`: each moment at each level gives the lines above and no others; a pool at zero gives no
   line; nothing held gives no note; the reroll's number at targets 3, 43 and 99; +1 SL "turns this hit aside" at a
   loss by 1 SL with the tie in the defender's favour and "takes 1 off the damage" otherwise; a passed defence that
   lost offers no reroll; Fate only at moments 6 and 7 `deadly`; Resilience never at 1, 3, 4 or 8; no Dark Deal in
   any output; three moments inside two seconds make one note; the old mute becomes Off.
7. `holdFor` with the wait asked for: 2 minutes from the click, once.
8. `> Do: options Miri` and `, deadly` parse; a bad form is refused with the right words; the guide is under its cap.

**The PC step** (sandbox copies, a player's window open beside the hidden login, a world backup first):

9. A copy fails a test: the short note, in that player's window only. Reroll by the button: Fortune one lower, the
   new result on the card, the roll desk or DM told once.
10. A foe's hit is held on a copy holding Fortune: the full note names the hit and what +1 SL would do. "Give me a
    moment" moves the wait to 2 minutes; the hit lands when taken.
11. A copy is given Stunned and Prone: one note, two buttons. Each click takes 1 Resolve and one level; Prone gives
    a Wound back; the table's line shows; the DM's next prompt carries the fact; no DM turn was spent.
12. A copy at Resolve 0 gets no Resolve line. A second login clicking another's button changes nothing.
13. A Critical Wound's Death result on a copy with Fate: the note names both Fate options; nothing is spent.
14. `> Do: options <copy>` in a DM reply shows the full note; with nothing held the answer says so.
15. Level "Only when it matters": no short note, the full notes still come. "Off": none.
16. The fight engine's own tests and the round end's still pass in Foundry (`test-fight.mjs`, `test-round-end.mjs`).

Build 2's PC step: each timed button takes the point, the effect ends at the right round, a Fear started meanwhile
skips that copy, and the wound's modifier is back at the next round's start.

## Readings I chose (mine, not Dustin's)

- "In a way that matters" is the eight moments above. Outside a fight code cannot tell a costly failure from a
  cheap one, so the DM marks it with `> Do: options`.
- Resilience is named only where a test is at hand and the cost is real, so nobody is nudged to burn a permanent
  point on an ordinary roll. Today's note names it under every failed roll.
- With no Fortune the short note is silent: Resolve does nothing for a failed roll.
- Fortune's third use is said once a session, at the first fight, and not every round.
