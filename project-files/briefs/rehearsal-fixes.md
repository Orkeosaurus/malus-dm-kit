# The five things the campaign rehearsal found, fixed

Dustin, 2026-12-26 1:56 PM ET: "Fix the issues the test campaign found". The findings, with their times, are in the
Result of `campaign-rehearsal.md`. Issues #139 (part 1) to #143 (part 5). Build model: Opus 5.6 (Fable's cap). One build, five parts; each part stands alone.

## Goal

A campaign evening goes as the rehearsal should have gone: every question reaches the DM, session zero ends with the
agreement written down before the story starts, the DM's fight stays on the tracker's turn, a silent table is looked at
until somebody acts, and the Rule Zero check stops cutting sentences that belong to the DM.

## Decisions

Code decides what code can see for itself; the Haiku instructions only help. None of these is Dustin's own word: they
are the readings behind his "fix the issues", and the report told him the five in one line each.

### 1. Every question and answer reaches the DM (`gate.py`)
- A request to stop, pause, take a break or end the session goes straight to the DM, before the gate is asked. So does
  "whose turn is it": only the DM knows, and the gate held it. "How do I log off" is still the how-to sheet's.
- TALK (held, the DM hears of it later) is refused for a line that asks something: it goes to the DM. The one exception is a
  line one player says to another ("Dana, you want a coffee?"); "Brakka is down, can we help him?" only tells of one.
- TALK is refused for a player's first line after a reply of the DM's that asked the table or that player something,
  when the line is four words or more. "lol" and "haha nice" stay table talk.
- A question of the DM's stays open for the one it was put to while the DM talks to others: up to four of its replies since that
  player last wrote count, not its newest alone (found in the second evening's first 33 minutes, 20:02:37).
- "Everyone: name the moment you liked best, and tell me ..." asks as a question does, with no question mark (found 12-26
  10:06 PM ET: three closing answers held).
- HELP, CLERK and DO are not touched: those lines are answered. But a line about a Fate point spent to live goes straight to the
  DM: it has no button, a life waits on it, and table help sent a player to a choice that does not exist (third evening,
  23:04:03). The note that offers Fate says so now: no button, type to the DM.
- A line that names the DM leaves the DM's question open: an answer came three seconds after one and was held (22:42:49).

### 2. Session zero is finished before the first scene (new `session_zero.py`)
- The campaign log's "Table agreement" section is the only record of it. It is owed while that section still holds its
  "Not set yet" line, or while Tone, Why the PCs stay together or Covers these players is empty.
- While it is owed and the table is live, a short block goes on top of the DM's prompt: session zero is not finished,
  what is still missing, no scene and no session-start ready check until it is written, ask one question of each player by
  name, ask again what nobody answered, write down what is settled.
- The DM's own session-start ready check is refused by code while it is owed, with the reason (a check after a break is
  not). The Gamemaster's button still gathers the table; when that check closes the DM is sent to session zero, not to
  the opening.
- Only in campaign mode. The sandbox and the tutorial have no session zero.
- Code never writes the agreement: the players' words do, through the DM.

### 3. The DM's turn stays with the tracker (narrator module + bridge)
- Before each reply in a fight the DM is told in one line: the round, whose turn it is, whether a player holds it, and who
  comes next. A hidden foe's turn is told to the DM as hidden, and no reply is faulted in it. It comes from the Gamemaster window's own report (`/hand-state`) and is left out when that is old.
- After each reply in a fight, once its fight lines have run, code reads the reply for a turn it announces ("It is X's
  turn", "X, it's your turn", "Round 3"; "X, what do you do?" only against another player's turn). When that isn't what
  the tracker shows, the DM gets a correcting note a few seconds later, on its own turn, and says it right to the table:
  two notes for one turn at most. Code never moves the tracker to fit the words: skipping a player's turn would be Rule
  Zero.
- A reply that is right when written is not faulted for a turn a player ended since.
- The look runs in the window that is the table (`table.js` tableGM): a Gamemaster's, and the hidden login when nobody sits at
  one, as in the rehearsal.
- **A foe has one Action a Round, and code holds to it** (third evening: both foes struck twice in round 2). A deadly Critical
  stopped a run and dropped its "> Combat: next", so the tracker stood still on a foe that had struck; the DM's next answer went to
  one player alone, and its fight lines were played in front of the reply after it. Now: a foe's second `> Attack:` in a Round is
  refused with why, late ones too, unless it is free, a Deathblow still open on somebody new, a second strike, or ends with
  `, extra` (a rule gives it one more). A `> Cast:` after an attack is not refused, only told on the tracker line;
  the tracker line on the DM's prompt says when a foe's Action is made; and lines of a reply that never reached the table are
  not played with the next one's (`fight-chain.js` secondAction, `tracker.py`, `bridge_turns.py`).
- An answer to a private line with no `[whisper]` block still goes to that player alone, but its fight lines are the table's and are
  played at once, and the DM is told that nobody else read its words. When it spends a Fate point the whole answer is the
  table's: everyone saw the death. Outside a fight a PC's own attack test stays private with the rest (`bridge_whispers.py`).
- "Next: X's turn" on an attack result was read from the tracker already (`fight-rules.js` nextIndex): nothing to change.
- The guide gets no new line: its fight parts are at their size limit, and the tracker line says it on every prompt.

### 4. A silent table is looked at again (`watch.py`, `bridge_eyes.py`)
- After a QUIET answer (the table hand's or the roll desk's), or a nudge the DM answered with "> (quiet)", the check
  comes back every `quiet_minutes` (5), until a nudge goes out or somebody acts; twelve looks a silence at most.
- In a fight nobody is asked whether it is quiet: the nudge names the player whose turn the tracker is on, or tells the
  DM that a foe's turn is its own to play. During the fight desk's fight it goes to the desk.
- The check is told how long it has really been, and that it looked before. After 10 minutes with a question of the DM's
  unanswered, and no table chat meanwhile, code sends the nudge itself, with the question in it.
- With nobody logged in who plays, there is no nudge; the silence counts from when somebody is back.
- One nudge a silence, as before. The two nudges code sends want a line to the table; the usual one may still be left.

### 5. The Rule Zero check keeps what is the DM's to say (`rule_zero.py`, its two instruction files)
- Kept: who is already in melee with whom; a reminder that a player owes a test or a choice; a list of what each player
  still has to decide.
- Cut: a bodily act of a player character that their player never said.
- Code settles the plain forms before anybody is asked (`_still_open()`): "is in melee with", "still owes her Climb test",
  "still has to choose", "decides whether", "it is up to Marten", "For Marten: the lamp". A deed next to one of them
  ("swings at the goblin and is in melee with it") is still read, and so is closing to melee or a choice told.
- The other forms ("has the big one in front of him", "Marten picks a foe" in a list of what is left) and the bodily act
  (a jaw that sets) are an example in both instruction files. The first file may now be 6,500 characters, 500 more.
- Made-up cases in the case file, none in the story's words: five where nothing may go, four that must, one doubtful. The held
  slips stay held.
- Found by the PC test of 12-26 and fixed: a list of what is left to settle ("Marten picks tonight or the morning, Ysolde says
  who goes first, ...") was cut; so was the reason told with a PC's XP ("- **Ysolde, +80.** She guarded the stair."), which is
  now no story to the check; and a right cut came only now and then, because the first of the three readers named the kind of
  slip for them all. Now the kind most of them gave counts, and on a tie one that code does not drop by itself.
- The second round on the PC (969eaa58): the practice nights caught 40 of 47 slips and cut 6 of 558 clean replies (the bar is
  1 in 100, so 5). Now settled by code: "is fighting the smuggler" (how things stand), a test called "one" ("Marten has one left
  that he owes"), "has a skill to pick", "she has to walk there first", "silent and unmoving", "so he knows it is there", and
  the way up that a passed Climb gave. And one more slip code sees for itself (`Facts.gesture()`): a turn of the head or a jaw
  that sets, when nothing that player said or did, no failed die, no blow and no line of code's came since the last reply.
- The third round (5af02889, then 1af17611): the first evening passes in every reading, all three wrong cuts gone and both right
  ones made. The practice nights: 39 of 47 slips caught, 6 of 557 clean replies cut, again one more than the bar allows. Four
  of the six are other replies than the round before, so chance decides which side of the bar one run lands on (the runs of
  12-23 went 2 to 7 of 498). Left at that: more rules did not move the number.
- The slip "missed" at 01:42:17 is doubtful: read again, the player's own line almost says it (a hand on the thing, and "slow
  down"), and all three readers call it given each time. It counts neither way, and nothing was tuned on it.
- Found by the second evening (12-26 9:54 PM ET; 30 replies read, 5 sentences cut, 4 of them wrong) and fixed:
  - The check now gets the game's own record (`campaign-log.md`, the sandbox's own log there). What it says a PC has, owes or
    hopes for in nearly the same words is never cut; what comes near it goes to the second look, which reads the nearest four
    lines, old lines of that player's too. The first look reads no more than before.
  - What somebody else does to a PC without harm ("He slaps Marten on the back") comes to them, unless a die of theirs is to come.
  - "Marten strains at the hedge a second time", right after a rerolled test, tells that reroll.
- `rule-zero.log` now keeps a reply's line breaks. Without them `--evening` had read other sentences than the check did that
  night, so its first three runs count for nothing; it now puts the breaks of that evening back from the kept transcript.

### 6. Smaller things of the third evening
- A private note waits 30 seconds for its voice, not 90; three came late for a clip that was never made.
- The free voice service sent no sound for 74 of 171 clips that evening, and for none in the first 176 of the day. Each is asked
  for again twice, after 1.5 and 4 seconds (`voice.py`). Whether that is enough shows in the next long evening.
- A Gamemaster login whose character is played from a login of its own is no second player of it (the spotlight counted it).
- The spotlight tally says that the DM Helper keeps it for the next night: the DM had written it into the campaign log.

### 7. What the fourth evening showed (it met the bar; these are new: issues #145, #146, #147)
- **When the table stops, the fight stops** (worst: a run written before the DM closed the session played on for two minutes and
  killed a PC). The bridge keeps when a player last asked to stop (`gate.py` stops_play: "stop here for tonight" however it was typed, "I need a break" out of character or to the DM by name) or the DM called a break (`> Table: break`), and says it in `/state` as `stopAt`. The fight engine drops
  what is left of any reply begun before that; an attack under way is settled first. The DM hears once for each such reply which lines were not
  played, and is never told to write them again unless play goes on (`fight-run.js`, `fight-table.js` halted, `blows-engine.js`
  stopNote). A bare "Stop!", a character's words in quotes and "can I stop him there?" stop nothing. A whispered stop holds for
  every reply begun before the DM was given the whisper.
- **XP said to be with Dustin is really there.** A reply that says so, in a mode where his OK is asked, on a night with no
  `> Do: xp` line, gets a fix turn that asks for the lines (`awards.py` says_waiting, `bridge_do.py` _xp_unwritten). That turn has
  words of its own (`awards.py` OWED): it quotes the DM's sentence and takes neither "> (quiet)" nor a denial for an answer. In the
  PC tests a failed line's usual words let the DM answer just that (the lines came five minutes later), and then a way out for a
  night that earned none was taken at once, for a sentence the test had planted.
- **A gold button is read only from a sentence that asks for the test** (`offers.js` asksTest): a rule told about the foes'
  Willpower had all three players roll.
- **A melee attack rolled at no target** goes to the one foe in the PC's reach when nobody is Engaged yet. Otherwise the DM hears
  who is near and how far, and the player that the attack had no target (`fight-attack.js`, `blows-engine.js`, `panel.js`).
- **"..., so she ends her turn and ..."** in a longer line is the player's word that the turn is over, unless it asks, denies it
  or puts it off (`hands-engine.js` endsTurn).
- The note after End my turn no longer says "play it" of a foe whose Action is made (`hands-engine.js` endedNote).
- **A walk that ends at the mover's Walk or Run was made**: it stops no run and asks for no fix turn; the DM hears where it ended
  (`fight-run.js`, `do_lines.py` SHORT_WALK). When that foe's attack comes next the run still stops, for it lacks the reach.

- **A stopped fight stays on the tracker** for next time, with its round and turns: in the PC test the DM ended it. The prompt that
  carries a player's word to stop says so, and `closing.md` (`tracker.py` STOPPING).
- **After a stop the quiet timer plays nothing on.** Its nudge for a silent fight told the DM to play the foe's turn five minutes
  after the stop (the DM did not). Until a later reply plays a fight line, a break is called, a new conversation begins or
  `session_gap_hours` pass, the stop stands: the nudge asks only for what `closing.md` still owes, once a silence
  (`bridge_eyes.py` _table_stopped, `watch.py` STOPPED_NUDGE).

**Result of part 7** (PC, in the test sandbox, 2026-12-27 to 2026-12-30): all three passed and are closed. The stop and the nudge after
it: `test-fixes.mjs` number 6, with a Gamemaster window as the table. The small slips: `test-blows.mjs`, 38 of 38. The XP request:
`test-fixes.mjs --xp`, 9 of 9; the DM read `xp.md` and wrote the line three seconds after it was asked. It wrote one for the only player who
had spoken, so look at a real table whether everybody present gets theirs.

## Out of scope
- The tracker moving on by itself, and "End my turn" for another player's PC.
- The guide's missing line on the free attack at someone who leaves a melee (a rule, not one of the five).
- The practice check `late-lines`' false alarm (noted in the rehearsal's Result).

## What it touches
`dm-kit/panel/`: `gate.py`, `bridge_gate.py`, `session_zero.py` (new), `bridge_prompt.py`, `bridge_opening.py`, `ready.py`,
`watch.py`, `bridge_eyes.py`, `bridge_nudges.py`, `bridge_turns.py`, `bridge_whispers.py`, `bridge_tastes.py`, `blows.py`, `table_hand.py`, `bridge_say.py`, `bridge_do.py`, `awards.py`, `do_lines.py`, `bridge_routes.py`, `rule_zero.py`, their tests and case files.
`dm-kit/hand/`: `gate.md`, `quiet.md`, `rule-zero.md`, `rule-zero-again.md`.
Narrator module: `hand.js`, `hands.js`, `combat.js`, `fight.js`, `fight-table.js`, `fight-chain.js`, `fight-run.js`, `fight-lines.js`, `fight-words.js`,
`options-engine.js`, `fight-attack.js`, `blows-engine.js`, `hands-engine.js`, `offers.js`, `panel.js`, and `turn-check.js` (new). Voice: `voice.py`. Bridge:
`tracker.py` (new).
`dm-kit/guide/`: the session zero part. Nothing new in the guide itself.

## How to check it
1. Cloud: the panel, timeline and adventure Python tests, the node tests and lint, `node --check`, the JSON files.
2. PC, no Foundry, the real Haiku: `gate/test-gate.mjs --only 1` (the gate's case file), `rule-zero-check/trial.mjs` (its case
   file), `trial.mjs --evening`: every reply the check read in the rehearsals, read again three times each (the wrong cuts
   must be gone and the two right ones still made; it prints times and counts, no word of the story), and once `trial.mjs
   --nights`: every recorded practice night, against the bar of rule-zero-check.md.
3. PC, in Foundry on the test sandbox: `rehearsal-fixes/test-fixes.mjs`. A reply that names the wrong turn gets its note at
   once and the DM corrects it, a right one none; a silent fight's nudge names the player it waits for; a hidden foe's turn
   is never told; a foe whose Action is made attacks again and is refused; a player asks to stop and what is left of the reply is dropped (`--stop` runs that alone); a reply that says the XP is with Dustin gets its lines (`--xp`). `blows/test-blows.mjs --only run,stop,short,sheet`. That a silent table is looked at again needs somebody logged in who plays: step 4 shows it.
4. PC: a second rehearsal (`campaign-rehearsal/rehearse.mjs --run`, about two hours, everything put back). Passed when the
   agreement is written before the first scene, no question was held, no turn drift stands longer than one reply, no
   silence is longer than the ten minutes after which code puts the DM's question again, and no cut of the Rule Zero check is wrong.
