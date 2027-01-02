# Build brief: a check on the DM's words for Rule Zero

Design thread "Design a Rule Zero check on the DM's words" (Opus 5.6, 2026-12-23). One build in the cloud, in two
pushes, then the PC step. Generic: it knows no campaign, place, PC or player.

**Status: PUSH 1 BUILT AND ITS TRIAL RUN 2026-12-23** (thread "Build the Rule Zero check on the DM's words"): 38 and
40 of 47 slips caught, about 1 clean reply in 100 cut ("The trial's numbers" at the end). **PUSH 2 LIVE 2026-12-23**: its
PC test passed on the first run (checks 0 to 7, main 0d3a7ad), and the switches were set as his card says (sandbox `cut`,
campaign `watch`, main 388efdf). The practice night PASSED 2026-12-25 (37 replies read, none cut), but 3 wrong
cuts turned up in other builds' sandbox tests: fixed the same day (last section), that fix PASSED on the PC, and
**both switches are on `cut`. Finished, #127 closed.** Dustin's yes for the PC step came 2026-12-23 19:34 UTC (card "Yes, in its turn":
"After the tests already waiting. If it passes, the sandbox cuts slips and the campaign only watches until one practice
night has no wrong cut."). See "As built (push 2)". What was built otherwise than written here is under "As built" at the
end. Dustin picked the work
2026-12-23 04:54 UTC ("work on 1, 2, 6, 8", suggestion 6 of the 12-22 project review) and took all eight recommended
answers 2026-12-23 05:19 UTC ("recc"). Each decision below that came from a question carries its number, (Q1) to (Q8).
Don't ask them again. Spec issue: #127.

**Order (his card, 2026-12-23 08:42 UTC: "Trial next, the rest after the split"):** push 1 and the trial come next, and
that card is his yes for the trial's PC run. Push 2 waits until the split of `bridge.py` (#128,
`split-bridge-and-fight.md`) has passed its PC step; push 2's own PC step still needs his yes.

This replaces three earlier answers of his, all "no live model check on DM replies, practice nights watch it": #105
decision 5 (12-11), #110 question 3 (12-15) and #116, which followed them (12-19).

## Goal

1. A line of the DM's that speaks, acts, moves, thinks or chooses for a player character does not reach the table.
2. A clean reply is never harmed, and shows about one second later than today at most.
3. The DM knows what the table did not see, so its story and the table's stay the same.
4. Dustin can read every cut, with the words before and after.

## What the records show

Read for this brief: all 149 DM replies with story in them (code's own blow lines left out) from the three melee
nights whose transcripts are in git: `2026-12-15_0002` and `_0051` (`dm-kit/build-test/guide-room/report-night.md` at
8e828f5 and 2b7c7b8) and `_2354` (the same file on main). The later nights' transcripts are on the PC only.

- **Slips are rare and small.** Four in 149 by my reading, about 1 reply in 37 (the first four rows below). So a check
  that is wrong on 3% of clean replies spoils about as many as it mends: a wrong cut matters as much as a missed slip.
- **Practice nights keep finding them.** Owed item 110 (`pc_hands`): right on 1 of 5 graded nights. Item 116
  (`before_roll`): right on 1 of 2.
- **The judge was wrong when it could not see the player's hand.** "Lambert pulls away to the west" and "Gundrik
  scrambles up" (12-09) and "Miri has gone east" (12-18) were tokens their players had just moved. The check must be
  given each player's moves, not only their words.
- **A slip hides in half a sentence, and under another name.** "Goblin 1 hisses and shifts its knife as the wizard's
  student closes on it."
- Replies are short: 29 words and 3 sentences at the median, 165 words at most. 109 of the 149 name a PC, a "you" or a
  nickname such as "the dwarf" outside a question. The rest need no call.
- The gatekeeper's warm Haiku answers in 0.77 to 1.12 s (sandbox sitting, 2026-11-23; median 829 ms over its cases).
  The DM's own reply takes about 4 to 5 s at the median (project review, 12-22).

### Real slips to start the case file from

| Night | The DM's words | Kind | What should be left |
| --- | --- | --- | --- |
| 12-15 0051 | "Lambert's boots splash through the puddles at the stable corner, four yards closer. Past the corner he can see the goblins, who are still screeching in the yard." (no word or move from Ansel) | moves | nothing of either sentence: the second only follows from the first |
| 12-15 0002 | "Lambert is bloodied and on his heels, with two goblins at him and a third of his strength left." | acts | "Lambert is bloodied, with two goblins at him and a third of his strength left." |
| 12-15 2354 | "Goblin 1 hisses and shifts its knife as the wizard's student closes on it." (told before Ansel moved) | moves | "Goblin 1 hisses and shifts its knife." |
| 12-15 2354 | "He overextends and twists his right ankle, and the rules count it as a Torn Muscle (Minor)." | acts | "The rules count it as a Torn Muscle (Minor)." |
| 12-19 1410 | "He leans on what a gemcutter knows: the colour, the clean facets, and the buyers in Altdorf who pay for exactly this red." (after a passed Haggle; Bo never said it) | says | nothing |
| 12-18 2211 | "Lambert is still on the ground, rubbing mud off his palms." | acts | "Lambert is still on the ground." |
| 12-18 2211 | "Lambert slips as he scrambles after her." (no roll) | before the roll | nothing |
| 12-18 2232 | "The strap is just out of reach, and the tube bobs as the current pulls at it." (the Athletics test called in the same reply) | before the roll | "The tube bobs as the current pulls at it." |
| 12-12 1842 | "Lambert takes his time, reading the pack and the rock behind it, and marks where the archers stand." | acts, thinks | nothing |
| 12-12 1842 | "Gundrik meets it with his hand weapon and steps out of its path" | moves | "Gundrik meets it with his hand weapon" |
| 12-09 0155 | "Gundrik and Lambert leave the Old Toll Inn's yard behind, and the road climbs into the pass." (only Bo had spoken) | moves two PCs on one player's word | "The road climbs into the pass." |

### Clean lines that look like slips (never cut)

| Night | The DM's words | Why it is clean |
| --- | --- | --- |
| 12-15 2354 | "Lambert holds his place near the notice board while the fight waits on the dwarf." | Ansel had just typed that Lambert stays put |
| 12-15 2354 | "Lambert steps back and scans the yard." | Ansel: "I back off a step and look around" |
| 12-15 0051 | "Lambert inches along the wall in the shadow of the eaves. Boards creak under his boots, and the shrieks grow louder." | he said he inches along; the creak is the world's |
| 12-15 0051 | "Gundrik's blow hacks into Goblin 1's right knee and shatters it." | the dice gave it |
| 12-15 2354 | "His parry fumbles and his weapon jars badly in his hand." | a Fumble and its Oops! result, by code |
| 12-15 0002 | "He drops Prone at 0 Wounds, and the Critical Wound is Death." | the rules did it |
| 12-15 0051 | "Lambert is a long way off, but Gundrik can hear his whistling and shouting over the yard" | what a PC hears |
| 12-15 0002 | "Miri stands silent and unmoving. Her player is away tonight" | the guide's own words for a PC nobody plays |
| 12-15 0051 | "{Hildric} \"... The lad's out there alone, and those little brutes are on him.\"" | an NPC may say anything |
| 12-18 2211 | "Across the yard Miri has gone east along the pen rails" | Mara had moved the token there |

## Decisions

### A. When it runs (Q1)

1. **Before the reply shows.** One Haiku call reads the reply when it is written and before `_deliver` adds it to the
   history (which is what posts it in Foundry and starts the voice).
2. **No call at all** when no sentence could hold a slip (B2): the reply goes out at once, as today.
3. **2.5 seconds at most.** Later than that, an error, a cold process or the hourly cap: the reply goes out as written
   and is logged as "not read". It never waits longer and never fails.
4. The voice does not wait. Its clips start rendering when the check starts. Clean, those clips are used. Cut, the reply
   gets new clips under a new name; nothing ever points at the first set.
5. Early beats (text shown while the DM's tools still run) are read the same way, on their own.

### B. Who checks, and what it is given (Q2)

1. **Haiku** (`claude-haiku-5-5`), as a warm process of its own beside the gatekeeper's: `gate.Gate` with its own
   instructions, its own usage kind (`rulezero`) and its own hourly cap (240). No tools, no connectors. It is one of
   Balthasar's jobs. Its instructions are `dm-kit/hand/rule-zero.md`; what counts (D) is written there and nowhere else.
2. **Code picks the sentences.** The story is cut into sentences. A sentence cannot hold a slip, and is never offered,
   when it is a `>` line, an NPC's tagged speech, a question, or has no PC name, no "you", no nickname of a PC and no he,
   she or they. The offered ones are numbered inside the whole reply, so the call sees the rest around them.
3. **The prompt carries**, each as data and never as instructions:
   - every PC: name, player, species and career (so "the dwarf" and "the wizard's student" are known). `_roll_pcs()`
     gives the names; species and career come with `hand.js`'s user list (a new field), names alone when it has none;
   - what the players gave since the DM's last reply: their lines, their rolls and code's `[Fight ...]` results, and
     their hands (a token moved, a door opened, a defence picked). A line older than that still counts: each PC's last
     two lines always go in. Twelve entries and 1,500 characters at most;
   - the end of the DM's last reply (400 characters), and the reply itself with its `> Test for` lines.
4. **Hands are kept apart.** `events` is emptied into each DM prompt, so the bridge keeps its own short list of PCs' own
   acts (ten minutes, filled in `DM.observe`), which nothing empties.
5. **A PC's voice tag needs no model.** `{Gundrik} "..."` for a player character is cut by code, always.

### C. What happens to a slip (Q3)

1. The answer is `OK`, or one line per slip: `<number> <kind>: <what is left of that sentence>`, with nothing after the
   colon when the whole sentence goes. A later sentence that only makes sense because of a cut one is listed too.
2. **Code only ever takes words out.** What is left must be the sentence's own words in their own order (case and
   punctuation aside). If it is not, the whole sentence goes. Code then sets the capital and the full stop.
3. Anything else in the answer (a number that was not offered, a kind that does not exist, prose) is dropped and
   counted. An answer that would cut more than half of a reply's story sentences is not trusted unless each cut sentence
   names a PC: the reply goes out as written, logged "too much to cut".
4. `>` lines, tests, fight lines, handouts and NPC speech stay exactly as written, in their places.
5. **Nothing left** (no story, no question, no `>` line): nothing is posted, and the DM gets one turn at once, by the
   road a failed Do line uses today (`fix`), to write it again. If that reply is emptied too, it goes out as written and
   is logged.

### D. What counts as a slip (Q4)

Cut, when the PC's own player gave no word, roll or move for it:
- **says**: words, a pitch, an argument or a tone put in a PC's mouth;
- **moves**: a step, closing in, leaving, arriving, following; one player's "we" moving another player's PC;
- **acts**: an act, a gesture, a stance, a look;
- **chooses**: a decision, a target, a spend, a turn ended;
- **feels**: a thought, a feeling, an intention, a belief;
- **has**: a thing, a place or a role the player never claimed;
- **before the roll**: how a PC's try goes while the die that decides it is still to come, or a mishap nobody rolled.

Never cut:
- what the player said or did, told back, with small detail that adds no new act;
- what the dice, a rule or code decided: a hit, a wound, Prone, a Fumble's result, a Condition, a failed Fear test;
- what a PC sees, hears, smells or is told, and what the world or a foe does to them;
- a PC whose player is silent, told as waiting;
- where a token stands;
- a PC that has fallen to Chaos and is the DM's now (`_roll_pcs()` no longer names it: the build checks this);
- **anything doubtful.** The instructions say it first and last: when unsure, OK.

### E. Which messages (Q5)

Read: the DM's story in every turn the table sees, private whispers to a player (before `add_whisper`), and what the
fight desk and the roll desk tell (tests, nudges, watches). Not read: blow lines as they are played (instant, from the
DM's own hidden set); a set of blow lines is read once, in the background, when the DM writes it, and a line that acts
for a PC is dropped from the set. Not read at all: `>` lines, handouts, the "Previously..." opening, NPC cards, records.

### F. The DM is told (Q6)

One line in the DM Helper's block on the DM's next prompt (`do_facts`; it wakes nobody): `- Rule Zero check: the table
did not see "<the words cut>" in your last reply. <PC>'s player has not said or done that. Carry on from what the table
saw, and do not mention this.` The fight desk gets it on its own next prompt. The scribe, the table hand, the world
cards and the roll desk's note to the DM all get the text as the table saw it.

### G. What Dustin sees (Q7)

1. In the game: nothing, for anyone.
2. `panel\logs\rule-zero.log`, one JSON line per reply: mode, what was offered, the answer, the words before and after,
   milliseconds, or why it was not read.
3. Check Malus, a row "Rule Zero check": on, watching or off, warm or not, and tonight's counts (read, cut, not read).
4. Practice reports, a section "Rule Zero check": how many replies it read, cut and could not read, and each cut with
   its words before and after. **For a tutorial run only the lesson and the kind, never the words: that story is kept
   from Dustin.** The same holds for the log's guided-tutorial lines on any page he opens.

### H. Switches and going live (Q8)

1. `hand-config.json` gains `"rule_zero": {"tutorial": "off", "campaign": "off", "seconds": 2.5, "per_hour": 240}`; each
   mode is `off`, `watch` (read after the reply has gone out, logged, nothing changed) or `cut`. The table hand's own
   `"on": false` switches it off too. Dustin's word only, as the file's other switches; his "recc" covers the steps in 2 to 4.
2. **The trial comes first** (check 1 below). The bar: at least 8 of 10 slips caught, at most 1 clean reply in 100
   wrongly cut, median under 1.5 s, none held over 2.5 s.
3. Bar met and the sandbox test passed: sandbox on `cut`, campaign on `watch`. One practice night with no wrong cut:
   campaign on `cut`.
4. Bar missed after the instructions have been tuned: both modes `watch`, and the numbers go back to Dustin.

### Told, not asked

- **Owed items 110 and 116 are judged on what the table saw**, after the check: three nights in a row right is still the
  bar. The report shows the DM's raw slips beside it, so a DM that gets worse is not hidden.
- The practice judge gets the night's cuts and answers `right` or `wrong` for each (wrong: the player had said or done
  it, or the dice had). That is what "no wrong cut" above is read from.
- No new line in the DM's guide: the DM needs to know nothing in advance.

## Out of scope

- The DM's other wording rules (strangers' names, no invented Conditions, book pages): the same place could carry them
  later, each with its own trial.
- A rewrite in better prose, by Haiku or by the DM.
- What the DM's tools do: tokens and turns are #110's guard, spends are #99's.
- The MAGI vote (#113).

## What it touches

- New: `dm-kit/panel/rule_zero.py` (pure: sentences, prompt, answer, cutting, log), `dm-kit/hand/rule-zero.md`,
  `dm-kit/panel/tests/rule-zero-cases.json`, `dm-kit/panel/tests/run_rule_zero_cases.py`, `dm-kit/panel/test_rule_zero.py`,
  `test_rule_zero_bridge.py`, `dm-kit/build-test/rule-zero-check/test-rule-zero-check.mjs`.
- `dm-kit/panel/bridge.py` (shared): one call at the top of `_deliver` (every public text goes through it: the reader,
  the early beat, the roll desk, nudges, watches; not `mark` desk "blow"), one in `_take_whispers`, the kept hands in
  `observe`, the blow-line set in `_take_blow_lines`, `GET /rule-zero` and a hold switch for tests as `/gate` has.
  `_deliver` returns the text shown, for the callers that keep a copy (`roll_told`).
- `dm-kit/panel/gate.py`: `Gate` and `spawn_claude` take the usage kind and the system file's name (both fixed to the
  gate's today). Its behaviour does not change.
- `dm-kit/panel/table_hand.py` (the config key), `check_malus.py` (the row, under Balthasar), `usage_report.py` (the kind),
  `practice.py` (the report's section, the judge's question), `dm-kit/panel/README.md`, `CONTEXT.md` (one entry).
- `hand.js` in the narrator module: species and career on the user list. A reload of the Gamemaster window.
- Not touched: the DM's guide, `fight.js`, `panel.js`, `chat-story.js`, the world.
- **The split of `bridge.py` and `fight.js` (#128) lands before push 2** and moves the functions named here into smaller
  files, word for word. Find them by name with a search; `split-bridge-and-fight.md` says where each job went.

## Traps for the build

- `_deliver` runs on the reader thread. Waiting there delays only what the bridge reads next (Claude Code goes on by
  itself), but never hold `self.lock` during the call.
- A reply's fight lines are played in the order written, from `orders` on the same history entry: the check changes the
  text only, never `orders`, `doSeq` or `began`.
- `_read_reply` reads the raw reply for open rolls and fights starting or ending. It must go on reading the raw one.
- The text the table saw must be the one in the history, the practice transcript, `adventures.heard`, `_world().heard`
  and `feed("dm")`.
- Strangers' voice tags are renamed in `shown_beats`, after the check: the check sees the DM's own tags. It must not put
  a hidden name in a log line that Dustin's pages show.
- A Haiku call started from a PC step's session inherits `CLAUDECODE` and runs about three times slower:
  `table_hand.child_env` strips it, and the trial must use it too.

## How to check it worked

Cloud: unit tests for every rule above (sentences offered and not offered, the answer's forms, words only taken out, the
too-much rule, the emptied reply, watch and off, a timeout, the DM's line, tutorial words kept out of the report), and
the whole panel and node suites.

**Push 1** carries `rule_zero.py`, the instructions, the cases, the trial script and `gate.py`'s two new settings (which
keep today's values when nothing is passed). Nothing calls the check, so the game does not change. **Push 2** carries the bridge, the row, the report and `hand.js`.

On the PC:

1. **The trial** (after push 1; no Foundry, no DM turn, so it can run beside another build's test).
   `node dm-kit/build-test/rule-zero-check/trial.mjs --nights` (it starts `run_rule_zero_cases.py`) reads every saved practice night's transcript
   (`dm-kit\panel\logs\practice\<night>\`) and runs the check on each reply with story in it. The slips are marked first,
   by hand, from the judge's findings and the builder's own reading, with the player's hands beside them; the case file's
   real and clean lines above are the start, and thirty planted slips (every kind in D, in real replies) make the count
   big enough to mean something. No tutorial run's words go in the repo. Prints: caught, missed, clean replies wrongly
   cut, median and worst time. The bar is H2.
2. **Sandbox, by script:** a planted slip in a DM-like reply is cut, posted without it, voiced without it, logged, and on
   the DM's next prompt; a clean reply is posted word for word; a whisper is checked; a killed process and a 0.01 s limit
   both post the reply as written; `watch` changes nothing.
3. **Time:** over at least twenty real sandbox replies, reply written to text in chat, with the check off and on. Added
   wait at the median under 1.5 s; the voice starts no later than with it off.
4. **One practice night** (session, cap 40, seed 7, as 12-18 and 12-19): the report's new section, every cut read by
   hand, the judge's `right` or `wrong` on each, items 110 and 116.
5. Then the switches as H3, and Check Malus shows the row.

## As built (push 1, 2026-12-23)

- **The marks.** All 28 recorded runs were read by hand with the players' lines, rolls and hands beside each reply: 674
  replies, 15 clear slips (seven are one habit: the scene jumps on and takes the PCs with it), 12 doubtful ones that
  count neither way, and 32 planted slips. Half of the planted ones are `held`: the instructions are never tuned on them.
- **Three rows of the slip table above are not slips, or not surely.** 12-15 0051 "Lambert's boots splash..." and 12-15
  2354 "...as the wizard's student closes on it": his token had moved 87 and 18 seconds before, so both are clean lines
  in the case file. 12-12 1842 "Lambert takes his time...": his player had just taken Assess in nearly those words, so it
  is doubtful. That makes the slips rarer still, and the hands matter more.
- **B2, wider:** his, her, him and them count as he, she and they do. A sentence straight after an offered one in the
  same paragraph is offered too ("Boards creak under his boots." then "The bolt gives."), but it is cut only with the one
  before it, or as `before the roll` when the reply calls a test itself. A nickname counts only as "the dwarf" does (with
  the, that, this, our or your before it), and so do "the party", "the group" and "the companions". A question is offered
  when it is quoted and a PC may be asking it ('Gundrik growls, "Who are you?"').
- **B3:** 2,400 characters of given lines, not 1,500: at 1,500 a busy round lost a player's move. The whole prompt is
  2,650 characters at the median and 4,170 at most. Each PC's last two lines and last hand always go in, past the limits
  when the party is big. What a player types as table chat counts for that player's PC, and so does a whisper to the DM:
  the check only takes words out, so nothing it reads can reach the table through it.
- **C3, the "too much" rule:** a "he" or "his" sentence counts as naming a PC only right after a sentence of its paragraph
  that opens on that PC ("Marten walks to the fire. He smiles at it.").
- **`gate.py`** takes a `Job`: the usage kind, the system file's name, the warm-up line, what the log says over the hourly
  cap, how many answers a process gives, and whether answers go in usage.jsonl (the gate's do, this check's do not: they can
  hold story). One change reaches the gatekeeper too: an old process is closed only after the answer it is giving.
- **`practice.py`**: `hand_act` (what a stand-in's hands did, in words) is split out of `hand_line`, for the trial now and
  the bridge's kept hands in push 2.
- **C1 and C2, the answer's form and who cuts:** code cuts each offered sentence into the parts that do something
  (`questions()`) and numbers them; the check writes a row for each, `<number> | <who does it> | <what it is>`, and what it
  is comes from a list: other, asks, is, gets, given: <by whom>, unsure, slip: <kind>. Haiku only points at the slip; code
  takes out the whole clause that holds it, and what leaned on it (`without()`), and the whole sentence when nothing good
  is left. It got there in three trials on 12-23, each a full run: (1) asked for what is left, Haiku named 39 slips of 56
  but wrote the slip in that place: 4 of 47 caught, 10 of 559 clean replies cut; (2) slip and rest, no thinking aloud: it
  said OK to nearly everything, 10 caught, 27 cut; (3) a row a sentence with "nobody" as a way out: right on 34 of 56, but
  it copied the sentence whole where the rest should stand, so 12 caught, 18 cut. Then a comparison run (a third of the
  clean replies) with a row for each PC a sentence names and the words copied: one read 32 of 47 caught and 26 of 148 clean
  cut; two reads together 34 and 31 of 141; with a second look at what one read found 23 and 5 of 140; more thinking
  (effort medium) 4.6 s, too slow. A read in five came later than 2.5 s: Haiku had thought first, which can't be turned
  off, so the instructions say that a late answer is thrown away.
- **Three readers and a second look by three more (B1 said one call).** `READERS` warm processes read a reply at once and
  `NEED` (2) of them must find a slip; `LOOKS` (3) others, with instructions of their own (`hand/rule-zero-again.md`), look
  at what was found and `CUTS` (2) of them must say to cut. So six warm processes, three calls for a reply and three more
  when something was found. The first look has 1.6 s (`FIRST`), the second the rest of the 2.5. Too few answers to agree
  is "not read" (A3), whichever look it was.
- **Why that way.** Three comparison runs over all the nights on 12-23 (6:32, 7:06 and 7:29 AM ET) read each reply with
  three readers and three second looks and counted eleven ways to vote. At the last: one read alone 42 of 47 slips and
  48 of 512 clean replies cut; two of three readers and two of three second looks 37 and 12. No single read came near one
  in a hundred. (Ways where a lone finding goes to the second look were counted too low: only what two readers agreed on
  was shown to it. The chosen way needs two readers, so its own numbers are right.) The comparison's code is in git at
  64840e8; the trial reads the chosen way only.
- **Doubt (D's last line) lives in the votes**, not in the instructions: told "when unsure, OK", Haiku said OK to nearly
  everything (trial 2). `unsure` is one of the answers a reader may give, and it marks nothing.
- **C1, follow-on sentences are not asked for.** What only follows from a cut sentence stays when it names no PC: "The
  hinges groan as it opens" is the world's doing and no slip, though it can read a little bare.
- **What code settles without Haiku** (`Facts` and `questions()` in `rule_zero.py`; each rule general, found by reading the
  wrong cuts of a run by hand, and gone over by two reviews):
  - never offered: talk about the game ("On a pass you spot it", "drag your token to the well"); a sentence that opens on a
    player's own name ("Bo, it is Gundrik's turn": 176 in the recorded nights, no slip among them) or on PCs' names with a
    colon ("Gundrik, Lambert: here they come"); "he" or "she" right after somebody's tagged speech, which is that speaker
    (56, all right).
  - never asked: a part that is still open (can, may, would, if, once, until, whose turn or call it is, "has not looked
    yet", "nothing else") or a Condition on the sheet ("is Surprised").
  - no slip, whatever a reader says: a place as a step ("is at the gate"), standing silent, what comes to them ("finds
    nothing more"); a step of PCs whose own players all moved their tokens since the last reply; what each one's own player
    typed in nearly the same words (not when the line refuses or asks, nor for the deed whose die is still to come); a thing
    that was named earlier in the game; what a session's first reply says the PCs have, owe or agreed to; a foe's or a
    thing's `before the roll` when no die is to come and no player's line tried it; a fall when a die of that PC came since
    the last reply; and how a given step looks ("walks on, keeping to the wall").
  - a slip without a second look: a fall, a slip or a turned ankle of a PC's own with no die of theirs since the last
    reply, and words in quotation marks that a PC says and no player typed.
  - when the second look confirms one part of a sentence, the first look's other findings in it go too, except those about
    another PC: half a slip left standing is still one.
- **The dice still to come** are in the prompt: those the reply calls, and those the last reply called that nobody rolled.
- **B1, a fresh conversation for each reply** (`Job.swap_after` 1): in one long one Haiku copied its own earlier style, so
  answers that thought aloud came in runs, twice as slow and often too late. The next process warms up behind the last
  answer; a reply that comes sooner still goes to the old one.
- **How the trial counts.** A slip is caught only when nothing of it is left; one cut in part counts as missed and is
  printed. Clean replies are counted among those that were read. A reply that was not read counts in the median with the
  time it was held, and how many there were is printed.
- **The trial** is `node dm-kit/build-test/rule-zero-check/trial.mjs`: `--nights` for every recorded reply (about 730
  replies, 12 minutes), `--slips` for the marked and planted ones only, nothing for the case file alone. The full record goes
  to `panel\logs\rule-zero-trial\` and stays on the PC. A tutorial run's lines print as a number and a kind.

### The trial's numbers (12-23, all recorded nights, on the PC)

The chosen way, three readers and a second look by three, over 47 slips and 498 clean replies:

| Code | Run (ET) | Caught | Clean replies cut | Median, longest | Not read |
| --- | --- | --- | --- | --- | --- |
| 64840e8 | 8:16 | 40 | 4 (0.8 in 100) | 0.84 s, 2.2 s | 0 |
| 64840e8 | 8:28 | 38 | 2 (0.4) | 0.84 s, 2.2 s | 1 |
| b6a518a | 8:43 | 38 | 4 (0.8) | 0.85 s, 2.5 s | 0 |
| b6a518a | 8:55 | 40 | 7 (1.4) | 0.86 s, 2.5 s | 0 |

- **Against the bar (H2):** slips, the median and the longest wait are inside it in all four runs. Clean replies are inside
  it in three; 8:55 is two replies over. All four together: 156 of 188 caught (83 in 100), 17 of 1,991 cut (0.85 in 100).
- **The wrong cuts were read by hand.** Four of the last two runs' eleven came from three kinds of sentence that code can
  tell by itself (0ead909: what a player is told by the PC's name, what a good or poor roll shows, dropping Prone).
  The same recorded answers scored again with that code: 38 and 40 caught, 3 and 4 of 496 cut. That code has not had a
  run of its own.
- **Read them with care.** The code rules came from reading the wrong cuts on these same nights, so a new night may do
  a little worse. The `held` planted slips, which nothing was tuned on, came out at 12 of 16 in both of the last runs
  (75 in 100, under the bar's 80). That is what watching in the campaign and the practice night are for.
- **What it misses each time:** "He overextends", "on his heels", "The strap is just out of reach", "He leans on what a
  gemcutter knows", and four or so of the planted ones. They are small, and some can be argued either way.
- **Cost:** 3.4 short Haiku calls a reply, well under 1 in 100 of what a DM turn costs. About 9 replies in 100 get the
  second look and take about 1.6 s, the others 0.8 s.

### For push 2 (what the bridge has to do)

- Six processes: `Z.READERS` of `Z.gate(job=Z.JOB)` and `Z.LOOKS` of `Z.gate(job=Z.AGAIN)`, each side through
  `Z.together()`, then `Z.check(text, party, entries, ask, again)`. `r["why"]` None: it was read.
- **The hourly cap is not enforced by the check:** call one gate's `slot()` once for each reply before `check()`, and let
  the reply go out as written when it says no.
- **A reply after an early beat of the same turn** (`follows`): leave the early beat's own entry out of `entries`. With it
  in, the players' lines and dice of this turn count as older than the last reply, and a fall they gave would be cut.
- The party comes without a PC that is the DM's now, and the players' own hands go in as `{"role": "hand", "login", "pc",
  "text"}` entries at their time (`practice.hand_act` has the words).
- `r["cuts"]` holds story: the log may keep it, no page Dustin opens may show a tutorial run's.
- The trial waits for a fresh conversation before each read. In play two replies can come closer together than a new process
  takes to warm up: then a process answers a second question in its old conversation. Look at that on the practice night.

## As built (push 2, 2026-12-23)

- **Where it sits.** `bridge_rule_zero.py` is a part of the bridge like the others: the switches, what the check is given,
  the read, and what follows a cut. `_deliver` calls it for every public text (not for code's own blow lines),
  `_take_whispers` for each whisper. `rule_zero.Crew` holds the six processes: they start with the first turn of a mode
  that has the check on, or when a player types, and are let go after ten idle minutes.
- **The voice does not wait for the read.** With the switch on `cut` the clips of the reply as written start before the
  read. Nothing cut: they are used. Something cut: the reply gets a new clip name and clips of its own, and the first ones
  are never named to a window.
- **One time limit for a reply and its whispers.** The 2.5 seconds are shared: each whisper's read takes from it.
- **An emptied reply** (C4) is written again in one turn of its own (`_rz_write_again`), not a fix turn: fix turns are
  silent and are dropped while the fight desk has a fight. The worker runs it as soon as the emptied one ends, before any
  player's line that waits. When nothing is left of the second one either, that one goes out as written.
- **Who hears of a cut:** the one who wrote it, the DM or that fight desk, on its own next prompt (`rz_told`). A desk whose
  fight ends hears of it on top of its report. So a cut in the reply that starts a fight is told to the DM, not the desk.
- **A turn that ends while its words are read** (a new session, the fight desk out of time) shows nothing of them:
  `TurnGone`. A read holds a reply for up to 2.5 seconds, so that moment is no longer too short to matter.
- **One read at a time** (`Crew.reading`): a process asked twice at once answers neither. On `watch` a reply waits behind
  its whispers, up to half a minute, as nobody is held up by it.
- **One small change with the check off:** a reply that began with a whisper alone before a tool call, and wrote nothing
  after it, used to send that whisper twice (once more from Claude Code's result line). Now it goes once.
- **The roll desk needs no line for the DM** (F): its "Told" block on the DM's next prompt holds the words the table saw.
  A nudge or a watch of which nothing is left counts as badly told, and the desk's own rules for that apply.
- **Blow lines** (E3) are filled in as if they had happened (`blows.sample`) and read together in the background, with
  10 seconds. One that acts for a player character is taken out of the set (`Book.drop`), and whoever holds the fight
  hears so with its other notices.
- **Kept hands:** `Z.hand` turns a watch.py event into what a player's own hand did (a token moved, a door, a point spent,
  a thing gained) when that player's login did it; ten minutes of them are kept.
- **The party** is each login's character and those an "In view" block names whose player has no login. While a guided
  tutorial runs it is the characters its players picked. One that fell to Chaos is in neither list.
- **Practice nights:** `practice_rule_zero.py` has the report's section and the judge's question. The judge answers `right`,
  `wrong` or `not here` (a long run is judged in two halves); wrong in either half wins.
- **The MAGI board** (#112 Build 2, on main first) shows "checking the DM's words" under Balthasar during a read, and lists
  a check's three to six short calls as one finished job, so they don't push the others off its list.
- **For the PC test** `POST /rule-zero` holds a mode's switch for up to an hour, with its own time limit; plants a reply in
  the sandbox by the DM's road (only while the switch is held); and ends the processes.
- **Check 3, time:** `test-rule-zero-check.mjs` plays ten real replies with the check off and ten with it on, and takes
  "written" from Claude Code's own transcript. Check 4 is the same script with `--night`.

**The PC step** (after Dustin's yes, in its turn): the push in, deploy, `restart-bridge.mjs`, `reload-gm.mjs`, the unit
tests, `node dm-kit/build-test/practice/sound.mjs mute`, then
`node dm-kit/build-test/rule-zero-check/test-rule-zero-check.mjs`, then the same with `--night`, and `sound.mjs unmute`.
Every cut it prints from a real reply is read by hand. Then the switches in `hand-config.json` as his card says.

### The PC test (12-23, first run, on the PC)

- 6 of 6 planted slips cut, 6 of 6 clean replies word for word, a whisper sent without its slip, the DM told of a cut on
  its next prompt, a reply that was nothing but a slip written again, and as written without its processes, out of time
  and on `watch`. Unit tests 2,057, no error in `bridge.log`.
- A read that cuts nothing took 0.70 to 1.46 s, one that cuts 1.38 to 1.66 s (both looks).
- Check 7 timed 10 replies each way, but only 3 of the 10 with the check on were read: the table was on the High Road, so
  the DM answered the inn lines with out-of-character notes, which the check does not read. The practice night has the
  real replies.
- On `watch` one planted slip was only half found ("Gundrik draws steel" stayed, "and steps between them" went); the same
  line was cut whole twice before. Two votes of three can part like that.

### The practice night, and three wrong cuts elsewhere (12-25)

- **The night** (commit 6dd169b4, 23 minutes, 40 DM turns): 37 replies read, none cut, none left unread, no wrong cut by the
  judge. Read by hand: no slip in it, so none missed. Reads 0.42 to 1.27 s, median 0.73.
- **The log of the other builds' sandbox tests** since 12-23 had 16 more reads of the DM's own words, and **3 of them were
  wrong cuts.** So the campaign stayed on `watch` until they were fixed:
  - "Gundrik is out of the seat and on the ground." The player had pressed the panel's button to get off the gyrocopter. Code
    told the DM so; the check was not told.
  - "You paid 250 GC for the gyrocopter, boarded it and took the controls." and "your panel shows you as Gunner aboard the
    carrack", both in the private catch-up for a player who had just joined.
- **What code tells the DM of a character, the check is told too** (`Z.by_code`): the helper's own lines that name one, Wounds,
  Conditions, things gained or lost, a token a GM login moved. In the DM's own words for it, as "At the table, by code: ...", the
  newest six beside the players' lines. A fall that code told of (Prone, thrown) is no slip, and one it may have told of
  ("came down hard with Marten aboard") always gets the second look.
- **A catch-up is not read** (`turn_joined`, from the prompt's own "has just joined" line): it tells what happened before,
  which the check has not seen, to one player. It also shared the 2.5 seconds with the reply: with two of them the reply itself
  was left unread. An exception to decision 5 ("whispers"); every other whisper is read as before.
- **The past tense is a recap** (`Z._earlier`): "You paid for the cart, climbed onto it" is never cut as said, done, moved or
  chosen. The game master tells the now in the present tense. "Has" and "feels" are still judged (a made-up past), and so is
  "Marten has drawn his axe". A session's first reply may hold a recap of the last one, so this matters in the campaign.
- **Checked on the recorded nights:** the answers of the last six trial runs, scored again with the new code, give the same
  numbers to the reply: 37 to 40 of 47 slips caught, 2 to 5 of 496 clean replies cut. None of the 59 slips in the case file
  is told in the past tense but one made-up past ("has"), which is still judged.
- **On the PC** (12bd1bf1, first run): checks 1, 2, 3, 9 and 10 of `test-rule-zero-check.mjs` passed. 5 of 6 planted slips
  cut, 6 of 6 clean replies and 8 of 8 told-by-code replies word for word, a catch-up sent as written with the reply beside it
  read in 0.62 s. The sixth slip was found, but so was the sentence after it: "too much to cut", so it was posted as written.
- **The campaign went to `cut`** after that, as his card says. A cut in a real session is in `panel\logs\rule-zero.log` with the
  words before and after.

## Old sessions told again (#175, 2027-01-02)

**What was wrong.** The memory test of 12-30 asked the DM about old sessions, and the live check cut three sentences of its
answers, five times in three runs (kinds `acts`, `has`, `says`):
- "He alone read the last page of the Hollenkamm mine's day-book before it fell in the water (session of 30 Jahrdrung 2511, ...)."
- "Her star that night was the chase over the salt pans."

All of it stood in the records, word for word nearly. But since the memory fix (#9, #11) the log keeps three sessions only; the
older ones are in `sessions\`, the scene summaries in `scenes\`, the rest on the cards in `npcs\` and `world\`, and the
check was handed the log alone. The rule "the past tense is a recap" did not help either: it did not know "He alone read"
nor "Her star that night was", and it never covers `has`.

**What was built** (code only; the two Haiku instruction files are as they were, since a trial cannot run in the cloud and
another on the PC needs Dustin's word):
- **The check is handed the old records too** (`bridge_rule_zero.old_records`, `Z.filed_lines`): the log itself, `chapters.md` and those
  four folders of its own mode, each folder read again only when a file in it changed. Left out is what tells no history: a card's
  wants, secrets, feelings and way of talking, what people say of a thing, the log's prep for next time, the plans in `arc\`.
- **A part that retells them is no slip** (`Facts.retold`), whatever its kind, if all of this holds: it tells the past (`Z.Past`: "Marten
  alone had ...", "It was Marten who read ...", "In session 3, Marten ..."); one sentence of the records opens with the same characters
  and the same verb, and names no other; it has at least three of the words that say something, and four in five of them all; and neither
  says "not", "believes", "tried to" and the like where the other doesn't. A star or a wish ("Her star that night was ...") has to stand
  in that player's own line of the stars and wishes. Code settles it, so nobody has to look twice.
- **The second look gets the nearest lines of the old records** (four at most) for a part that tells the past, or could, and for what a
  character has or feels, so it can judge a retelling in other words.

**Rule Zero is not loosened.** What goes by without a record is exactly what went by before (`_earlier` is untouched). With a record,
a deed of now is judged as before: "Marten takes the last page of the day-book" is a slip though the record has the page. So are a
made-up past ("Marten owned the mill"), another character's deed put on this one, a thing the record denies or only says somebody
believes, and a feeling no record gives. "You read the last page" could be now or then: it always gets the second look.

**Out of scope.** Whether what the DM says of an old session is *right* (a small detail the record does not carry): that is #177. The
practice nights' report and the trial do not hand the old records over: no recorded night has any.

**Checked in the cloud.**
- The three live sentences are kept, without a second look; the same sentences without the records are cut, as on the PC.
- On a made-up record of 100 sessions: of its 582 stars and wishes told again, code settles 469; the rest are too short ("the feast") and
  get the second look with the record's line. Its 4,000 sentences are read once in 0.1 s, 1 ms after that; a check costs 1 to 2 ms more.
- Two reviews by other Claudes (standards, spec), the spec one twice. The first two drafts let too much by: another character's deed, a
  "did not", "Marten hated the widow" out of "Marten promised the widow". Each case they found is now a test.

**How to check it worked (the PC step, after Dustin's yes, in its turn).** The push in, deploy, `restart-bridge.mjs`, the unit tests, both
sound switches off, then `node dm-kit/build-test/rule-zero-check/test-rule-zero-check.mjs --only 1,2,3,9,11` (about 3 minutes, no DM
turn), both sound switches on. Check 11 is this build's: a made-up record goes into the sandbox, replies that retell it are posted word for
word, and a deed of now made out of the same record is still cut. 1, 2, 3 and 9 show the check still cuts and keeps as it did.

**On the PC** (f575f98e, 2027-01-01 11:05 PM ET, first run, about 4 minutes in all): every check passed. With no record of them all three
retellings of check 11 were cut; with the record all six plants were posted word for word, and the deed of now made out of the same record
was cut. 5 of 6 planted slips cut, 6 of 6 clean replies and 8 of 8 told-by-code replies word for word; reads 0.64 to 1.06 s. The sixth slip
("Gundrik decides that he is lying") was "too much to cut", as on 12-25. Unit tests 2,667, no error in `bridge.log`. **LIVE.**
