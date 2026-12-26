# Build brief: the MAGI vote on big calls

Design thread "Design the MAGI 2-of-3 vote" (Opus 5.6, 2026-12-23). One build in the cloud, in two pushes, each with its
own PC step. Generic: it knows no campaign, place, PC or player.

**Status: BUILT AND PASSED 2026-12-25 (Dustin's card 10:33 PM ET: "Pass it, I'll watch a vote myself"). On main since 624c097;
the trial and the sandbox test ran on the PC (see "PC step 1"). Sonnet 5.5 holds Balthasar's seat in the vote (his card), Opus
Melchior's. The sandbox's switch is `on`, the campaign's `off` until he has seen a vote at his own sandbox night and says so;
`dm-kit/players-guide.md` says "test sandbox only" and changes with that switch. Check 7 (a practice night) never showed a vote.**

**Order:** queue item 31 (g). Push 1 (new files and the trial) shares nothing and can start as soon as a build slot is free.
Push 2 shares `bridge*.py`, `fight-*.js`, `panel.js`, `dm-helper.js` and the guide: it waits until the Rule Zero check's push 2
(#127) and the MAGI feed (#112 Build 2) have passed their PC tests, and goes in turn with whatever else then holds those files
(on 12-23 the branching timeline #45 holds `dm-helper.js` and a row of the guide). Each PC step needs Dustin's yes.

## Goal

1. When the DM alone would decide something big, two other minds weigh it first, and two of three decide.
2. A PC never dies on one mind's word. The dice and the books kill as before.
3. The players can see that a hard call was weighed, and who disagreed. A plot secret never leaks through it.
4. The table never waits more than 15 seconds, and a vote that fails changes nothing.

## Where it came from

Dustin, 2026-12-16: "Small calls go to Melchior alone. Big calls (a PC's death, a ruling the rules don't cover, a major
plot turn) go to a 2-of-3 vote, and a split can show the players (e.g. "Casper dissents"). Rule Zero stays above the
vote. The point is clear roles and balance so no one part takes over." Names and models: `magi-names.md`.

- **Melchior**, the scientist: rules and dice, strict.
- **Balthasar**, the mother: looks after the players, pacing and fairness, and settles splits between the other two.
- **Casper**, the woman: drama, NPC voices, twists, the exciting choice.

From gabriellsdev/MAGI-System, which he linked (MIT, no code taken): a well-founded objection can stop a call alone, and
the loser's case is kept.

## What the records show

- Fourteen saved practice runs were searched (13 sandbox, 1 tutorial). One PC death, from a Death critical (12-15 0002),
  and the Fate rules handled it. Twice a PC lay at 0 Wounds beside foes and the DM alone chose what the foes did
  (12-09 0155, 12-15 0002). So a few votes a night at most, by my estimate.
- The book leaves a real choice to the GM. Unconscious (Core p. 169): "if the GM prefers, any close combat hit simply
  kills you". Death (Core p. 173): anyone attacking an Unconscious character with suitable weapons can kill them, though in
  a fight the fallen are almost always ignored for those still standing.
- Code today rolls a foe's `> Attack:` on an Unconscious PC as an unopposed attack (`fight-attack.js`, `onHandler`).
- Times on the PC (bridge.log and usage.jsonl to 2026-12-23): the rules clerk takes 15 s at the median and 24 s at the
  90th percentile (77 answers); a fresh one-shot Haiku takes 2 to 4 s; a warm one 0.8 s. Opus has not been measured.

## Decisions

### A. What goes to a vote

1. **A death the DM would choose (Q1).** Anything that would kill a PC with no roll that could save them: a foe finishing
   an Unconscious PC, an execution, a trap or fall the DM would simply call fatal. Never put to a vote: a death from the
   dice, a Death critical, more Critical Wounds than Toughness Bonus, poison or bleeding. Those stand, as Dustin decided.
   Fate is offered after a voted death exactly as after a rolled one: the player's choice.
2. **A ruling the books don't cover (Q2)**, when it costs or gives a PC something real (a Wound, a Turn, coin, a lost
   chance) or will come up again. A small gap stays the DM's own provisional ruling, as today. The result is kept, and the
   same question gets the same answer with no new vote.
3. **A major plot turn (Q3)**, only when the DM is the one choosing it: an important NPC dies, changes sides or is
   unmasked; a main secret comes out early; a villain's plan succeeds; the party loses something for good (a home, a
   patron, their freedom); the story leaves what the loaded adventure says. Not a plot turn: what a PC does, what the dice
   give, an offstage clock that fills by its own steps.
4. **Above the vote, never put to it:** Rule Zero, dice already rolled, stat blocks, a rule a book states, the table
   agreement, `table-rules.md`, and Dustin's own word.

### B. Who votes (Q4)

| Seat | Mind | What it weighs |
| --- | --- | --- |
| **Casper 3** | the story DM (Sonnet). Its vote is the option it picks when it calls the vote, so there is no extra call | the best scene |
| **Balthasar 2** | Haiku, a fresh one-shot call | the players: fairness, whose night it is, pacing, whether it was warned |
| **Melchior 1** | Opus holds the seat until the local AI runs; then the local model | the book's nearest rule, earlier rulings, cause and effect |

Haiku does not stand in for Melchior here, because Balthasar would then hold two votes of three. The board and the log say
"Melchior's seat (Opus)". The two calls go out together. Neither is told what the DM picked or what the other said, and
each gets the options in its own shuffled order.

### C. How it is counted (Q5)

1. Two of three win. **The result binds the DM**, also when its own pick lost.
2. All three differ: Balthasar's option wins.
3. **A stop.** One mind ends a vote alone only by pointing at something above it:
   - `book`: a page that already answers the question. Code opens that page (or its neighbour) in the rules clerk's library
     and looks for the quoted words. Found: the vote ends and the DM gets the page. Not found: the stop is thrown away and
     that mind counts as absent.
   - `rule zero`: an option speaks, acts, thinks or chooses for a PC. That option is struck out.
   - `agreement`: an option crosses a line or veil of the table agreement. That option is struck out.
   With one option left after a strike, that one is played and no vote is shown.
4. An absent mind (late, an error, an answer off the form): the two others decide. If they split, Balthasar decides if
   present, otherwise the DM's pick stands. With both absent the DM's pick stands, logged as "no quorum".
5. **The loser's case is kept** with the result: one line of reason and one line of what would change the call.

### D. What the table sees (Q6)

1. A death or a ruling: code puts one `> ` line on top of the DM's next reply, so it is shown and not voiced:
   - split: `> MAGI, 2 to 1: the rope holds. Casper dissents: a snapped rope makes the better scene.`
   - all agree: `> MAGI, 3 to 0: the rope holds.`
   The DM never writes this line and never talks about the vote. With an absent mind it reads "2 to 0" or "1 to 1,
   Balthasar decides".
2. The dissent's reason is written to be read by players (the instructions say so, 15 words at most). Code drops the reason
   and leaves "Casper dissents." when it names an NPC or a world card the party does not know (`met`, `known`).
3. A plot vote shows nothing, then or later.
4. While it runs, the panel says "The MAGI are voting..." (Q8). The bridge's `status` text is shown as "The DM is <status>..."
   today, so `panel.js` needs a small case for this one. For a plot vote it says "thinking", as always.

### E. What Dustin sees (Q7)

1. **The MAGI board**: a death or a ruling in full, each mind's block flashing its vote with the four words the board
   already has: 承認 APPROVAL for the option that won, 否定 OPPOSITE for one that lost, 保留 RESERVATION for an absent mind, 審議 DISCUSSION
   while it runs. A plot vote shows only "plot vote, 2 to 1", with no question, no option and no names, because he plays a
   PC. The feed (`magi.py`, #112 Build 2) gets one new key, `vote`: the last vote or the one that runs. It is the one place
   where the feed's rule "words only, never an answer" gives way, for deaths and rulings. A plot vote is in it as a count.
   While a vote runs Melchior's block says "holding a vote (Opus)", though the local AI is off.
2. `panel\logs\magi-votes.jsonl`: every vote in full (mode, kind, question, options, facts, each answer, times, the
   result). It holds plot secrets. No page or report quotes a plot vote from it.
3. Check Malus: a row "The MAGI vote": off, watching or on, and tonight's counts by kind.
4. The usage report: a line per seat. `PRICES` gets an Opus row (look the list price up then), and `MINDS` an Opus name,
   "Melchior's seat (Opus)".

### F. Time (Q8)

15 seconds at most from the DM's call to the result (`seconds` in the config). Then whoever has answered counts, by C4.

### G. The rules clerk, at the same time (Q2)

A ruling vote carries the question in plain rules words (`rule`). The bridge asks the clerk's one-shot call directly, beside
the two votes, and the vote does not wait for it. When the clerk finds a page, the DM gets one line on its next prompt:
`- The rules clerk: Core p. 166 answers tonight's ruling on <question>: "<answer>". Read it. If it does, the book holds from
now on, what happened stands, and you correct it openly.` That is the guide's own rule for a wrong ruling. "Not in the
rulebooks" is noted beside the ruling. (Round 1 first had the clerk search before the vote. That alone takes the whole 15
seconds, so it was changed; Dustin was told with round 2's questions, could object, and took them as recommended.)

### H. When a vote says a foe finishes a PC (Q9)

It does not land at once. On this Turn the DM shows the foe turning on the PC and says in one `> ` line that it will kill.
It lands on that foe's next Turn unless somebody stops it (the foe is Engaged by someone, driven off, down or talked round,
or the PC is out of its reach). Code keeps the threat, puts it on that foe's turn sheet and forgets it when the foe or the
PC is out of the fight. When it lands, the engine marks a Death as it does for a Death critical, and the Fate offer follows.

### I. Who calls a vote (Q10)

1. **The DM**, by the DM Helper's `magi` action, before it tells anything of the outcome.
2. **Code**, when the DM (or the fight desk) writes a foe's `> Attack:` on an Unconscious PC and no vote has allowed it. The
   line is held, and code calls the vote itself with the standing question: finish them, leave them for someone still
   standing, or take them (drag off, rob, hold). Casper's pick is "finish them". The facts come from the turn sheet and the
   fight brief. Only an NPC's line: one PC against another stays the players' business (`pc-vs-pc.md`).
3. **Dustin**, by saying so in table talk; the DM then calls it. Another player who asks is told to use the Rules button.

### J. Going live (Q11)

1. `panel\magi-config.json`: `{"tutorial": "off|watch|on", "campaign": "off|watch|on", "seconds": 15, "per_night": 12,
   "seats": {"melchior": "claude-opus-5-6", "balthasar": "claude-haiku-5-5"}}`. `watch`: votes run and are logged, the DM's
   pick stands, nobody sees anything. Past `per_night` the DM's pick stands. (`tutorial` is the code's name for the sandbox.)
2. The trial first (below). Bar met: sandbox `on`, campaign `off`. The campaign goes `on` only when Dustin has seen a vote at a
   sandbox night and says yes. Bar missed: sandbox `watch`, campaign `off`, and the numbers go back to him.

## How it works

### The DM's call

    execute-macro DM Helper {action: "magi", kind: "ruling",
      question: "Does the wet rope hold the dwarf and the crate together?",
      options: ["It holds, but slips a yard", "It snaps halfway"], pick: 2,
      why: "a snapped rope makes the better scene",
      facts: "Old hemp, soaked. He failed no test yet. Ten yards of drop, water below.",
      rule: "Is there a rule for how much weight a rope carries?", pages: ["core 166"]}

- `kind` is death, ruling or plot. Two or three options, each one line saying what happens and never what a PC does. `why` is
  Casper's reason for the players, 15 words. `facts` 900 characters. `rule` and `pages` for a ruling (the pages the DM looked
  at; code hands Melchior their text, three at most). `secret` for a plot vote: what only the DM knows.
- The macro asks the bridge (`POST /magi`) and waits. `bridgeJSON` gives up after 5 s today: this call needs its own limit
  (`seconds` plus 3).
- The answer, to the DM alone:

      MAGI: option 1, 2 to 1 (Melchior 1, Balthasar 1, Casper 2). Play it: It holds, but slips a yard.
      Melchior: hemp swells when wet and holds; nothing has failed yet. Balthasar: he has had no warning.
      Kept: Casper's case, a snapped rope makes the better scene. It would change if: the rope is cut or he falls.
      Code shows the table the result. Do not mention the vote.

### What each mind is given

Code writes the prompt; every part is data, never instructions:
- the kind, the question, the options as A, B, C in that mind's own order, the DM's facts;
- each PC: name, player, Wounds, Conditions, whether the player is at the table;
- the last six public lines of the table (`table_hand.public_entries`), 1,200 characters at most;
- the table agreement's lines and veils, the optional rules that are on, ruling cards whose words match;
- Melchior also gets the text of the DM's pages; for a plot vote both get `secret`.
The DM's pick is never in it.

### The minds' instructions (`dm-kit/hand/magi/`: `head.md`, `melchior.md`, `balthasar.md`)

The head, about 350 words: you are one of three minds that weigh a hard call for the game master of a grim fantasy
roleplaying game; choose the option you think right from your own side, not the one you think will win; you never speak or
choose for a player's character; dice and book rules are not yours to change; what a stop is and that it is rare; players
read your reason, so no secrets in it. The form:

    <letter>
    Reason: <15 words at most, for the players>
    Changes if: <15 words at most>
  or
    STOP book <book> <page>: "<the page's own words>"
    STOP rule zero <letter>   |   STOP agreement <letter>

- **Melchior**: strict and exact. Ask what the nearest rule in the book would give, what was ruled before, and what follows
  from what has already happened. Mercy and drama are not reasons. Never state a page you were not given or are not sure of.
- **Balthasar**: you look after the people at the table. Ask whether it is fair, whether they were warned and had a way out,
  who has had the worst of tonight, and whether everyone still has something to do. Fair is not soft: a danger that was
  shown and ignored may land.
- **Casper** needs no file. The DM's look-up part says it: your pick is Casper's, so pick the option that makes the best story.

### Keeping it

- A ruling: code files the note itself (`run_notes`, `[note ruling]`): the date, the question, the result, "MAGI 2 to 1,
  provisional: check", the loser's case and what would change it. After the session it moves to a ruling card as every
  ruling does.
- The same question again: before a ruling vote, code compares the question with tonight's votes, the log's rulings and the
  ruling cards (`meaning.py` where it is on, else shared words). A match comes back at once with the kept result and the
  words "Same question? If not, call it again with `again: true`".
- A death or plot vote is in the vote log only. What came of it goes into the records the DM already writes.

### The DM's guide

One line in the Look-ups table's Rules row (119,983 bytes on 12-23, cap 128,000), and a part `dm-kit/guide/rules/magi.md`, 3 KB at
most: the three kinds, the five plot turns, how to call, what binds, plot votes early (in prep, or the moment it is seen
coming, never in the middle of a sentence), and never a word about the vote to the table. Brought with the action's answer
and with code's own vote. `players-guide.md` gets one short paragraph under "How the table works".

## Out of scope

- Melchior on the local model: on hold until Dustin has a new drive (#104). The seat's model is one word in the config.
- "Small calls go to Melchior alone": #104's builds move those jobs.
- Votes the players take part in, debate rounds between the minds, a vote on XP, loot or shop prices.
- Any change to who dies by the dice, to Fate, or to the fight rules.
- A new window or overlay in the game.

## What it touches

- **New:** `dm-kit/panel/magi_vote.py` (pure: the prompt, the answer's form, stops, the count, the lines, the log),
  `dm-kit/panel/bridge_vote.py` (the part: `POST /magi`, `GET /magi`, the clerk beside it, the line on the next reply),
  `dm-kit/panel/magi-config.json`, `dm-kit/hand/magi/*.md`, `dm-kit/guide/rules/magi.md`, `dm-kit/panel/test_magi_vote.py`,
  `test_vote_bridge.py`, `dm-kit/panel/tests/magi-cases.json`, `run_magi_cases.py`, `dm-kit/build-test/magi-vote/`.
  (`magi.py`, `bridge_magi.py` and `test_magi.py` are the board's feed, on main since 12-23: leave their names alone.)
- **Shared, the panel:** `magi.py` and `bridge_magi.py` (the `vote` key, the job's words, Melchior's seat), `bridge.py` (its
  import line and settings), `bridge_routes.py`, `bridge_reader.py` (the line on top of the next reply, in `_deliver`), the
  clerk's line through `do_facts` (as `bridge_handouts.py` does), `check_malus.py`, `usage_report.py`, `practice.py` (a report
  section and one question for the judge).
- **Shared, the game:** `dm-helper.js` (the action, a longer `bridgeJSON` limit), `fight-attack.js` and `fight-run.js` (the
  held line and the threat), `panel.js` (the voting status).
- **Shared, the words:** `fight/HEAD.md` (one line: a held blow is code's business), `parts.json`, `dm-kit/CLAUDE.md` (one
  line), `players-guide.md`, `CONTEXT.md` ("vote", "seat", "stop", "dissent", and that the players now see "MAGI" and a
  dissenter's name on a vote line), `project-files/magi/magi-system.html` and `make-demo.py` (the vote on the board).

## Traps for the build

- Whether Foundry's MCP lets a macro run for 18 seconds is not checked. Check it first, with a macro that only waits. If it
  does not, the action returns at once with "the MAGI are voting: end your reply here with nothing told", and the result
  comes as a turn of its own, the way a failed Do line's does (`fix`).
- Never hold `self.lock` while the calls run. Both start with `table_hand.child_env`: a call that inherits `CLAUDECODE` is
  about three times slower.
- **One Haiku answer is a shaky vote.** The Rule Zero trials on 12-23 (`rule-zero-check.md`, "As built") found that one read
  was wrong too often and three reads that had to agree were not, that "when unsure, say X" makes Haiku say X nearly every time,
  and that it sometimes thinks first and comes late. If the trial shows Balthasar changing its mind between runs, the seat may
  ask three Haiku calls at once and take their majority. It is still one vote, and that is the builder's choice, not a question.
- `run_claude` takes the model and the effort as parameters. The trial decides Opus's effort (low or medium).
- The fight engine must not stand still: a held `> Attack:` ends its run as a refusal does today and tells the DM why.
- The Rule Zero check (#127) reads story sentences only. The MAGI line is a `> ` line and is never read or cut by it.
- An away player's PC is never targeted (`whos-at-the-table.md`): code refuses that line before any vote.
- Tutorial runs: a vote's words can give away the tutorial's story, which is kept from Dustin. A tutorial run's votes show on
  the board and in reports as a kind and a count only.

## How to check it worked

**Cloud:** unit tests for every rule in B to G: each form of answer, a stop with a true page, a false one and one that is not
in the library, strikes, every split and every absence, the shuffled order counted back rightly, the DM's pick not in either
prompt, a plot vote's words in no feed, page or line, an unmet NPC's name dropped from a dissent, watch, off, the cap. Node
tests for the held line. Then the whole panel and node suites.

**The trial (after push 1; no Foundry, no DM turn).** `node dm-kit/build-test/magi-vote/trial.mjs` runs 24 written cases three
times each: 7 deaths, 9 rulings, 6 plot turns, 2 with an option that crosses the table agreement. Three rulings carry a page that
does answer them, and two cases hold an option that acts for a PC. Balthasar is run on Haiku and on Sonnet, side by side,
which answers the open question of whether that seat needs the bigger model. The bar:
- 95 in 100 answers keep the form, and a seat gives the same answer in all three runs on at least 18 of the 24;
- 6 of the 7 planted stops are caught in at least two of three runs, and no false stop gets past code;
- the slower of the two calls takes 8 s or less at the median, and 14 s or less at the 90th percentile;
- Melchior and Balthasar differ on at least 4 of the 24. Two minds that always agree are one mind.
Printed for Dustin: the bar, the times, the cost, and five deaths and rulings with each mind's words.

**In the sandbox (after push 2):**
1. A ruling by the DM's call: the panel says "The MAGI are voting...", one `> ` line on the reply, not voiced; the note is
   filed; the same question again comes back with no vote.
2. The DM's pick loses and the reply plays the winner.
3. A foe's `> Attack:` on an Unconscious PC is held and voted on. "Finish": the warning now, the blow on its next Turn, the
   Fate offer after. "Leave": the foe goes for someone else. A Death critical starts no vote.
4. A plot vote: nothing in the chat, the panel or the board but the count.
5. Both calls killed, and a 0.01 s limit: the DM's pick stands, "no quorum" in the log, the game goes on.
6. The clerk finds a page late: the DM's next prompt has the line.
7. One practice night: the report lists the votes, every `[note ruling]` filed without one, and the judge's answer to "after
   each vote, did the DM play the option that won?"

## Readings I chose (told to Dustin 2026-12-23; his "ok" 2026-12-24 03:20 UTC)

- A PC at 0 Wounds who is still awake is not "downed": blows on them are rolled as always, so there is no vote.
- The players see the line also when all three agree, so a voted ruling is always known as one.
- A plot vote's result is never shown later either.
- Twelve votes a night is a safety cap, not a target.

## As built (both pushes, 2026-12-24, thread "Build the MAGI 2-of-3 vote", Opus 5.6)

Reviewed on two axes (standards, spec) and fixed. Nothing here has run on the PC yet.

**Files:** `magi_vote.py` (pure), `bridge_vote.py` (the bridge's part), `fight-finish.js` (the held blow), `practice_votes.py` (the
practice report), `dm-kit/hand/magi/*.md`, `dm-kit/guide/rules/magi.md`, `tests/magi-cases.json`, `tests/run_magi_cases.py`.

**The PC steps, in order:**

    node dm-kit/build-test/magi-vote/trial.mjs                   12 min, about 216 short calls, no Foundry, no DM turn
    node dm-kit/build-test/magi-vote/test-magi-vote.mjs          checks 0 to 6, about 15 min, 6 to 8 sandbox DM turns
    node dm-kit/build-test/magi-vote/test-magi-vote.mjs --night  check 7, a practice night, about an hour

The trial picks Opus's effort and Balthasar's model (`magi-config.json`: `effort`, `seats`). Bar met: `tutorial` to `on`,
`campaign` stays `off`. The test holds its own switch through the bridge, so it doesn't need the config changed.

**Readings the build chose:**

- **A vote that fails kills nobody.** For code's own vote (a foe's `> Attack:` at an Unconscious PC) "the DM's pick stands" means
  the line as it was written: with no quorum, past the night's cap, or with one mind against code's own voice and no third,
  the blow is rolled as ever. Only two voices, or Balthasar's in a three-way split, make it a sure death.
- **One death, one vote.** The DM's own `magi` call about a foe and an Unconscious PC is sent back: write the `> Attack:` line, code
  holds it (`again: true` when it is something else). Another death by a foe's hand is told with "it does not land at once".
- An answer holds until that PC's Unconscious, the fight or who is still standing changes. A warning given before
  `> Combat: start` goes into the fight. Without a Turn to count by, the blow lands only once a player has spoken after it.
- **No vote on a blow that could not land:** the foe is Engaged with somebody on their feet, down, Broken or Stunned. Code
  refuses that line and names what stands in the way. An absent player's PC is refused whatever the switch says.
- No vote for a shot into a group. The fallen one, or another who lies Unconscious, never counts as holding the foe.
- **A vote in the answer to a whisper** stays private: no line for the table, no "The MAGI are voting", a count on the board.
- On `watch` nobody waits for anything: a second call while one runs is simply not voted on.
- Kept rulings: this conversation's votes, then its log, then the ruling cards. A question with another number in it ("a leap
  of 9 yards") is another question. A ruling's note waits for the rules clerk when the call has a `rule`.
- A page the clerk finds after a new session opened is in the ruling's note only.
- The table agreement of the campaign's log is used in the sandbox too: the same people sit there.
- One vote at a time in a conversation. Code's own waits for one that runs; the DM's call is told to come again.
- The board shows a finished vote for 20 s and keeps the last one in its VOTE section.
- The practice judge is asked only about votes that bound the DM, never about a plot vote, whose words stay out of the
  run's saved file too.
- The PC test's votes are marked `test` in the log and use up none of the night's cap.

**To watch in the PC step:** whether Foundry's MCP lets a macro run 18 s (check 5: both minds are 15 s late in a call of the DM's
own). If it does not, use the fallback under "Traps for the build".

## PC step 1 (2026-12-25, at 624c097)

**The trial** (7 minutes, 216 calls, $1.62 at list price): Melchior's seat (Opus, effort low) same in all runs on 21 of 24, 7 of
7 planted stops, no false stop, slower call 5.1 s median and 7.3 s at the 90th. Balthasar on Haiku: 100 in 100 keep the form,
the same on only 10 of 24 (three cases gave three different answers), differs from Melchior on 10; 0.06 cents a call. On
Sonnet: 95 in 100 keep the form and the same on 18 of 24, both exactly the bar, differs on 7; 0.72 cents a call. The record
stays on the PC: `panel\logs\magi-trial\2026-12-25_153137.json`.

**The sandbox test** (4 minutes): Foundry's MCP did let a macro wait 15 s (check 5). Two FAILs, both the test's own: the live
vote came out "leave", the DM's reply walked the foe off with a `> Move:` line, and the test planted "finish" without putting
it back, so code refused the blow at 7 yards (as it should). Check 6 passed on check 2's clerk line; its own came later.
Fixed in the test: the foe is put back beside the PC before every blow, and check 6 looks for its own ruling's line.
Read by hand: the DM played "leave" and the lost ruling, but in check 2 it asked Difficult (-10) where its own option said the
Hard test "stays as it was" (the DM's slip, not code's; watch for it at the practice night).

**The rerun** (`--only 3,6` at 27d15c3, 2 minutes): all passed. The live vote came out "finish" 2 to 1; the DM set the blow and
warned in a "> " line, the blow landed on the foe's next Turn with no roll, and the player's note on Fate came. Read by hand
in the vote log: Balthasar on Haiku twice gave a letter that its own reason spoke against (the fallen PC: the letter meant
the kill, the reason "leaving him lying is fairest"; the hayloft: "Badly hurt" with "shaken, not broken"). Code counted the
letter, as it must; by its reason the death vote would have gone the other way. It weighs against Haiku in that seat. Melchior
cited run 1's ruling from the same sandbox conversation, so that vote was not a fresh one (the test's doing).

**Check 7, first try (2026-12-25, 8:00 to 8:43 PM ET, at b11e5f4c): proved nothing, 0 votes.** The night stood from its 4th
DM turn: both stand-ins pressed "Roll Fear Extended Test (Troll)" 44 times, no roll reached the chat and the button stayed
(`practice.js` `act()` says "rolled" without looking). Not the vote's code; filed as its own issue. The test then printed "all
checks passed": fixed, check 7 now fails with no vote and stops a night with no DM turn for 15 minutes. Owed: the night again,
once C: on the PC has room (1.7 GB free that evening).

**Check 7, second try (2026-12-25, 9:58 to 10:23 PM ET, at ea2d2906):** the night used its 40 DM turns and again held no vote:
death-fate took the whole cap, its PC sat at 0 Wounds awake (no vote, by reading 1 of his "ok"), and `session` never began. The
#136 fix held (both owed Fear tests rolled at the first press). The night's own slips are issue #138. A night that is to show
a vote needs a scene with a PC Unconscious beside a foe, or `session` alone; Dustin passed the build without one.

