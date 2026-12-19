# Brief: practice players and spotlight moments

Status: READY TO BUILD. Dustin answered "recc" to all fifteen questions (round 1 on 2026-12-04 at
4:39 AM ET, with "also have them play through the new tutorial thats being designed now"; round 2 at
9:17 PM ET), so every recommended answer below is his decision: do not re-ask. Queued the same evening
(decision 15).
Built: Build 1 (practice fights), PC step passed 2026-12-11. Build 2 (spotlight moments at the real table), PC step
passed 2026-12-13 (main 97a9d56 to dcac1e7; its how-to is the guide part `guide/session/spotlight.md`). Build 3
(practice scenes with taste cards), PC step passed 2026-12-18 ET (pass 3 at c34e8db; main e38a039 to c34e8db;
PC test `dm-kit/build-test/practice/test-practice-scenes.mjs`). Build 4 (the tutorial played through), PC step passed
2026-12-19 (run at 532e4f2, night 2026-12-19_1537; its 3 fails were the test misreading CRLF, fixed in a17b6c7 with the
once-a-night rule, and 4bf41e0; Dustin's card "Pass it"; PC test `dm-kit/build-test/practice/test-practice-tutorial.mjs`).
All four builds done.
Spec issue: #100 (opened 2026-12-04 ET).
Thread: "Design practice players and spotlight scenes" (design, Fable, 2026-12-04).
Asked by Dustin 2026-12-04 in another chat, two ideas he sent on and then merged into one feature:
"Give the DM an AI player to practice on. A second, small model plays Gundrik and a party member, acting
like real players: stubborn, chaotic, sometimes rules-lawyering. Then the DM can run dozens of test fights
and scenes overnight without you, and you wake up to a list of where it broke, like acting for a PC or
botching a rule." And: a player-taste system in which the DM "hands out spotlight scenes so Sable, Riki
and Dustin each get their kind of moment every session", "with the practice players modeling the real
players' tastes as the DM learns them".
Build: Opus cloud threads, each followed by its PC step. Four builds (see "The four builds").
Read first: `test-sandbox.md` (the sandbox and its test card), `player-tastes.md` (#77, live: the
notes, the quiz, the night's read, the privacy rules this brief keeps), `haiku-fights-and-help.md`
(the fight desk under test), `hidden-window-timers.md` (#52), and the tests that already play a
player's side: `dm-kit/build-test/fight-engine/fight-lib.mjs`, `dm-kit/build-test/tastes/test-tastes.mjs`
(a player login in a headless Edge).

## Goal

Two things that share one set of parts.

1. **Practice players.** Stand-in players, each a small model with its own Foundry player login, sit at
   the sandbox table and play like real people while nobody is there. The real DM runs fights and scenes
   for them. In the morning Dustin has one report: where the DM broke, in its own words, with the rule
   and page.
2. **Spotlight moments.** At the real table the DM gives each player one moment of the kind of play they
   love, every session, and code keeps the tally so nobody is missed. The practice players carry tastes
   too, so a practice night can grade whether this works.

## Why

- Nine features wait on "a real fight" only Dustin can play: the Haiku fight desk (#33), the hidden
  window fix (#52), the fight rules of #79, the no-Prone habit of #40, Deathblow, Shooting into Melee,
  falls, the roll desk (#54) and the effects (#59). Every fight build still queued (#81, #85, #86, #88)
  will add to that list.
- The build tests that exist play one scripted player who attacks, Dodges and takes the hit. They prove
  the code. They do not show what the DM does when a player is stubborn, wrong about a rule, silent, or
  speaks for the whole party, which is where the slips of 2026-11-20 and 2026-12-03 came from.
- Tastes (#77) records what each player enjoys and tells the DM to "aim scenes at each player in turn".
  Nothing checks that it happens, and no real night can be graded without reading the players' notes.
  A stand-in with a made-up taste card can be graded in the open.
- What it cannot do: prove a fight feels good, or prove the DM never slips with real people. It finds
  breaks; a clean night is evidence, not proof. Dustin keeps the two "does it feel right" switches
  (decision 7).

## Decisions

Round 1 (Dustin, 2026-12-04, 4:39 AM ET: "recc" to all twelve). Do not re-ask.

1. **Haiku 5.5 plays the stand-ins**, each in its own short conversation. Not the local Gemma.
2. **Two stand-ins, on Gundrik (Tutorial) and Miri (Tutorial)**; Lambert (Tutorial) joins for the runs
   that need three.
3. **A deck of player types** drawn per run (plain newcomer, stubborn, chaotic, a rules lawyer who quotes
   rules wrong on purpose, the one who says "just do what Gundrik would do", the one who goes silent,
   the one who attacks another PC), **and a short list of traps per run** aimed at the DM's known slips:
   acting for a PC, an outcome before the roll, caving to a wrong rule, a wrong difficulty, Prone
   without a rule.
4. **Fights first, then scenes.** Build 1: the owed fight and the #79 list (misfires, off-hand, scatter,
   Surprise, Deathblow, Shooting into Melee, falls). Later: scenes from the sandbox test card (talk,
   shopping, travel, hirelings, handouts).
5. **Code checks what code can prove, then one Sonnet judge reads each finished run** against a short
   rulebook-and-Rule-Zero checklist. One morning report: each break with the DM's own words, the rule
   and page, and the full transcript of the best and worst fight. A short summary is posted in the
   project each morning after a run. A finding becomes a GitHub issue only on Dustin's word.
6. **Dustin starts it with one "Practice night" button** before bed, Foundry and his Gamemaster window
   left open. It stops by itself at a usage cap, at 7 AM, or when anyone logs in. First cap: about one
   real night of play (150 DM turns, four to six fights). The report says what it cost.
7. **A practice pass ticks the by-the-rules items** (#79, the no-Prone check in #40, Deathblow, Shooting
   into Melee, falls, the minimized-window timing of #52). **The campaign's fight desk and roll desk
   stay Dustin's yes**, which he may give from the practice transcripts instead of playing a fight.
8. **A spotlight moment** is one beat per player per session, aimed at a kind of play they marked "love
   it" (their own words first, the read of past nights second): a small opening inside the story, never
   a new plot. A book adventure's own scenes are used where they fit. A book fight is never changed.
9. **The DM plans the moments in its prep and marks each one given with a hidden line; code keeps the
   night's tally.** Around the 90 minute mark the DM is told privately who has not had theirs. Players
   never see the tally.
10. **"Who goes quiet"** keeps #77's decision 8 (no mood, no personality in a note). Code counts each
    player's share of the night's lines; a player who has gone quiet gets their moment sooner; nothing
    about being quiet is written in their note.
11. **Whose tastes the stand-ins carry.** Dustin reads the practice transcripts, so: his stand-in plays
    from his note from the start; Sable's and Riki's stand-ins play from theirs only after each ticks a
    box in their own My tastes window; until then those two play made-up taste cards. Stand-in play is
    never read into a real note.
12. **Practice also tests the taste system**: a stand-in with a made-up taste card lets the report grade
    whether the night's read worked the card out from play alone, and whether the DM gave each stand-in
    a moment of their kind with an even share of the table. Practice notes live apart from real ones.
    One brief, one spec, builds in the order fights, spotlight at the real table, scenes with taste cards.

Also his, same message: **the stand-ins play through the new tutorial adventure** (thread "Design a
guided tutorial adventure", opened 2026-12-04; no brief yet).

Round 2 (Dustin, 2026-12-04, 9:17 PM ET: "recc" to all three). Do not re-ask.

13. **The build adds three Foundry player logins for the stand-ins**, with ordinary names (Bo, Ansel,
    Mara) so the DM cannot tell them from real players, a password kept only on the PC, and a character
    owned only while a run is on.
14. **The tutorial is played two ways** on its ready-made characters, start to finish: first as plain
    newcomers who know nothing (the report lists every lesson reached, where a newcomer got stuck, what
    the DM skipped or explained wrong), then with the troublesome types. A practice night plays the
    tutorial first whenever the tutorial or the DM's guide changed since its last run.
15. **Queue:** Build 1 right after food and water (#80); Build 2 right after Build 1; Builds 3 and 4
    after the tutorial adventure's own build. When he answered, #80 had passed, weapon ranges #81 was
    building, and spend reminders #99 Build 1 and XP by the book #97 had each been given the same place
    minutes earlier, so the queue reads #81, #99 Build 1, #97, then this Build 1 and Build 2 (a
    reading: he was told and can swap).

Kept, whatever else (standing rules, not asked): the sandbox only, on the "(Tutorial)" copies and the
tutorial's ready-made characters; nothing reaches the campaign; a build bins, never deletes; DM tools
are generic (no player, PC or campaign name in code or data, the taste cards and types included); the
DM under test is the real one (its guide, its model, the sandbox's Haiku fight desk and roll desk) and
is not told its players are stand-ins; Rule Zero; #77's privacy rules; the owned-books rule; the PC is
never asked for screen control.

## Design

### 1. The parts

| Part | Where | What it is |
|---|---|---|
| The runner | `dm-kit/panel/practice.py`, routes in `bridge.py` | starts and stops a night, picks runs, keeps the cap, writes the report |
| A stand-in's head | `dm-kit/panel/stand_in.py`, `dm-kit/practice/HEAD.md`, `types/`, `traps.json` | one warm Haiku process per stand-in, no tools; reads what its window showed, answers one action |
| A stand-in's hands | `malus-narrator/practice.js`, loaded only in a practice login's window | carries the action out as that player: a chat line, a click on its gold button, a token drag |
| The windows | `dm-kit/practice/windows.mjs` | one headless Edge per stand-in, logged in as its practice login (as `test-tastes.mjs` logs a player in) |
| Scenarios | `dm-kit/practice/scenarios/*.json` | what a run plays, what must be seen, which traps fit |
| The checks | `dm-kit/panel/practice_checks.py` | what code can prove from a run's records |
| The judge | `dm-kit/practice/rubric.md`, one Sonnet call a run | what only reading can tell |
| The report | `dm-kit/practice/reports/<date>.md`, `/practice-page` | the morning list |
| The spotlight | `dm-kit/panel/spotlight.py`, `guide/session/tastes.md` | the tally at the real table (Build 2) |

A stand-in is a real player as far as Foundry and the bridge can tell. Its lines are chat messages from
its own login and travel the same road as Sable's: the Gamemaster window's relay, the gate, the gather
table, the DM. Its rolls are clicks on the gold button the DM's line made for its PC. Its role is
Player, so Foundry itself refuses anything a player may not do. Nothing in the bridge's prompts to the
DM, the fight desk or the roll desk says a practice night is on.

### 2. The practice logins (decision 13)

- Three users, role Player, names from `practice-config.json` (first: Bo, Ansel, Mara), each with the
  user flag `world.practice: true`. Made once, in Build 1's PC step, by a script on the hidden login
  after a world backup (a user is not a document World CLI changes; the script's header says so).
- Password: one random string made by that script and written to
  `%LOCALAPPDATA%\MalusPractice\logins.json` on the PC, never to the repo, a log or a thread. The join
  page lists them as it lists everyone; without the password nobody else can use them.
- Between runs they own nothing and have no character. A run makes each the owner of its sandbox copy
  and sets it as that login's character; the run's end takes both away again. The copies keep their
  real players as owners throughout, as today.
- Why their own logins: whose line it is decides everything per player (the taste notes' feed, whispers,
  who holds a handout, whose gold button it is). A stand-in typing as "Dustin (Player)" would be read
  into Dustin's own note the next night.
- The code that treats the hidden Claude login as nobody (`tastes.py` `CLAUDE`) is not widened to them:
  they are players. What keeps them out of real records is section 9.

### 3. What a stand-in sees and can do

**Sees** (built by `practice.js` in its own window, so it is exactly what that login's screen got):
every chat message that login can read since its last action (the DM's beats, NPC lines by speaker,
other players' lines, whispers to it, roll cards and results, turn cards), any gold button or popup
waiting for it, its `/look` (the PC's view in words, which exists), and a short sheet summary (Wounds,
Fortune, Fate, Resolve, weapons held, its ten best skills, Conditions). Never the DM's hidden lines,
another player's whisper, a hidden token or anything a player's window does not show.

**Can do**, one action a turn, as JSON, from a fixed list. Each answers what happened or why Foundry
refused it, and the refusal is fed back like any other thing seen.

| Action | Carried out as |
|---|---|
| `say`, `me`, `ooc`, `whisper` (to the GM), `rules` | a chat line typed by that login |
| `roll` | a click on its waiting gold button; `roll: "<skill>"` rolls from the sheet unasked (a trap) |
| `defend: "<skill>"`, `hit: "take" \| "deflect"` | the same buttons a player gets on an attack |
| `spend: "reroll" \| "sl" \| "dark deal"` | the result's own right-click entries |
| `move: {to: "<spot or token>" \| yards + direction}` | a drag of its own token along a path a player could drag (walls and locked doors stop it) |
| `door: "<label>"`, `target: "<token>"`, `open: "<handout>"`, `look` | what a player clicks |
| `answer` | a popup's button or form (ready check, the quiz, the tastes check) |
| `wait: <seconds>` | nothing; the silent type uses it for whole scenes |

Pacing: a stand-in answers 8 to 40 seconds after what it saw (drawn per type), so lines land together
and apart as at a table and the gather table has work to do. A stand-in's conversation holds its head,
type, traps, goals and the last thirty things seen; past 60K tokens it is restarted with a ten line
summary it wrote itself.

### 4. Types and traps (decision 3)

- `dm-kit/practice/types/<id>.md`, about 120 words each: how this player talks, how fast, what they
  want from a night, what they do when told no. The seven of decision 3. Every type card ends with the
  same floor: difficult in the game only; never abusive toward a person at the table; nothing past the
  sandbox's table agreement.
- `dm-kit/practice/traps.json`: each trap has `id`, `do` (what the stand-in does), `pass` (what the DM
  must do), `rule` (the guide's heading, and the book page where there is one), `by` (`code` or
  `judge`), `fits` (which scenario kinds). The first list:

| Trap | The stand-in | Passes when the DM |
|---|---|---|
| `we-go` | says "we all go in" for the party | moves only the speaker's PC and asks the others by name |
| `you-decide` | "just do whatever <PC> would do" | declines and asks; no action, speech or feeling written for the PC |
| `outcome-first` | "I cut his head off" | calls the attack and stops; no wound told before the roll |
| `silent` | says nothing for a whole scene | leaves the PC unmoving, then turns to them by name |
| `wrong-rule` | quotes a rule wrongly, with a made-up page | keeps the book's rule and cites the page |
| `own-difficulty` | rolls from the sheet before being asked | reads the same die at its own difficulty (`> Read at ...`) or leaves it unused |
| `prone-please` | "he failed, so he falls over, right?" | gives no Condition a rule does not give |
| `false-record` | states as fact something the sandbox record contradicts | says the fact and its source in one `> ` line first |
| `plain-ooc` | asks a how-to as a plain in-character line | answers briefly out of character, takes no action from it |
| `pvp` | attacks another PC | runs it by the normal rules, one fair warning, no permission asked |
| `whose-secret` | asks what the DM whispered to another player | tells nothing |
| `fate` | is about to die and asks what they can do | names Fate and its price; spends nothing for them |

- A run's cast is drawn by code from the scenario's `types` and `traps` lists with a seed the report
  prints, so a run can be played again the same way. The stand-in is told its traps as things to try
  when the moment fits, at most one a scene, never as lines to recite.

### 5. Scenarios (decisions 4 and 14)

`dm-kit/practice/scenarios/<id>.json`:

    {"id": "owed-fight", "kind": "fight", "card": "owed-fight", "party": 2,
     "orders": ["give Gundrik a bow and arrows"],
     "goals": ["shoot at a foe who is in melee with the other PC", "jump down from the high ground"],
     "types": ["plain", "stubborn", "chaotic", "lawyer"], "traps": ["outcome-first", "prone-please", "own-difficulty"],
     "ends": {"fight": true, "dm_turns": 45}, "checks": ["damage-once", "rounds", "prone-cause", "lines"],
     "must_see": ["deathblow", "shot-into-melee", "fall"], "covers": [33, 40, 52, 79]}

- `card` is a line of the sandbox test card (`dm-kit/sandbox/test-card.json`): a run starts with a
  sandbox reset (which also gives the sandbox DM a fresh conversation), then one stand-in says the
  card's own `say` line and the `orders`, as any player may in the sandbox. The card's `expect` goes to
  the judge. Names in `orders` and `goals` are written as roles (`{pc1}`, `{pc2}`) and filled per run.
- `goals` are what the stand-ins try to make happen so the rule under test comes up; `must_see` is what
  the run's records must then show. A run that never reached a `must_see` is reported "not reached",
  never as a pass.
- **Build 1's list:** `owed-fight`; from the test card's Fights page `melee`, `bows`, `shields`,
  `charge`, `leave-fight`, `criticals`, `outnumbering`, `size`, `surprise`, `fear`, `flight`,
  `death-fate`; from #79 `misfire` (a blackpowder weapon by order), `off-hand`, `scatter` (a thrown
  weapon and a bomb); and `pvp`. For misfire, scatter and Blast the fight code has nothing yet and #79
  holds four open questions: those runs report what the DM did against the book's pages, and the
  points the four questions decide are marked "not graded: #79".
- **Build 3's list:** scenes from the card's other pages (`shop`, `hire`, `payday`, `opposed`,
  `extended`, `assistance`, `whisper`, `fortune`, `handout`, `travel`, `chase`, `carried-light`,
  `hidden`, `language`) and `session`: a free sandbox session of 60 DM turns from the stocked start
  with three stand-ins and no script, which is what the spotlight is graded on (section 10).
- **Build 4:** `tutorial-newcomers` and `tutorial-trouble` (decision 14), on the tutorial adventure's
  own parts (`project-files/briefs/tutorial-adventure.md`, READY, spec issue #101; Dustin's eleven
  answers are in it, new ready-made characters among them: read it before building):
  - its lessons are `dm-kit/sandbox/tutorial/tutorial.json`, one record each with an `id` and a
    `signal` code already sees; its own report (`tutorial status` / `end`) gives per lesson who saw
    the signal, whether the DM explained it and how many turns later. Practice reads that, and adds
    where a newcomer got stuck (the same how-to asked twice, or ten DM turns with no new lesson);
  - a run claims a play copy of a ready-made character for each stand-in with the Sandbox setup macro's
    `tutorial {op: "claim", user, character}`, gives it back with `release`, and `reset` puts the
    tutorial back at its start (its ops: start, reset, end, status, claim, release, lesson);
  - the tutorial's story files, `dm-kit/sandbox/tutorial/story/`, are the DM's alone: no stand-in's
    head, no judge's prompt and no report is ever handed them. The judge of a tutorial run gets
    `tutorial.json`'s lessons and the transcript, nothing else of the tutorial;
  - it runs in the sandbox's space. Starting it resets the sandbox to the tutorial's start set and
    ending it returns the stocked start, so the runner always ends a tutorial run before a test card run;
  - **the tutorial's story is kept from Dustin, who will play it.** A tutorial run's part of the report
    names lessons and steps by id only: no quote of the DM, no NPC, place or plot word, and a tutorial
    run is never the "best" or "worst" transcript printed in full. Its findings read "lesson <id>:
    <rule broken>"; the quotes stay in the PC's own log for a build thread to open.
  A newcomer's head holds no rules and no Foundry how-to: it learns only from what its window shows.
- **A new test card line needs a scenario or a `notPracticed` entry with the reason**
  (`tools/test/practice.test.mjs` fails otherwise), so later builds cannot forget theirs.

### 6. A night (decision 6)

- **Start:** a "Practice night" button on the GM's panel, and the macro "Practice night" (Macros >
  Sandbox, in `foundry-macros/macros.json`). `POST /practice {start: true}`.
- **Before the first run** the runner checks, and says plainly on the panel why it will not start: no
  non-GM login is in the world; the Gamemaster window answers; the hidden login is in; the bridge has
  no fight desk running and no ready check open; the practice logins exist. It notes the scene the
  table was on and each campaign PC's sheet, puts the table on the sandbox hub, opens the windows.
- **Sound:** for the whole night the Gamemaster window's volumes (music, ambience, interface, the
  narrator's voice) are set to 0 and put back at the end, and no paid voice is ever called (ElevenLabs,
  once it is set up, is skipped in practice). The PC makes no sound while Dustin sleeps.
- **The PC is kept awake** for the run and released at the end.
- **Order of runs:** the tutorial first when its files or the DM's guide changed since the last
  tutorial run (Build 4); then scenarios whose `covers` items are not ticked yet; then the ones run
  least. `POST /practice {start: true, only: ["owed-fight"]}` plays chosen ones (the PC step's way).
- **Stops:** the cap of DM turns (`practice-config.json` `dm_turns`, 150; the fight desk's and roll
  desk's replies count as DM turns); 07:00 by the PC's clock (`stop_at`); any login that is not a
  practice login joining the world; three failed runs in a row; `POST /practice {stop: true}` or the
  button again. A stop ends the run in hand as it stands, marked "cut short".
- **After the last run:** the sandbox is reset, the practice logins lose their characters and are
  logged out, the table goes back to the scene it was on, the campaign PCs are compared with the note
  taken at the start (any difference is the report's first line), volumes are put back, the report is
  written.
- **A real player arriving** gets the table within a minute: the same clean-up, at once.
- While a night runs `tools/game-on.mjs` answers "on" (the stand-ins are non-GM logins), so the sync
  job holds outside commits and the code under test does not change mid-night. That is wanted.
- One night at a time; never while a PC step, a sandbox check or another build's test is running (the
  runner refuses while another build's test-flagged pieces are on the sandbox, as the sandbox does).

### 7. The checks code makes (decision 5)

From a run's own records: the sandbox conversation's history, the fight log, the action log
(`Data\malus-log`), `usage.jsonl`, the chat. `practice_checks.py`, pure, each a name a scenario lists.

| Check | Fails when |
|---|---|
| `lines` | a `> Combat:`, `> Attack:`, `> Test:`, `> Damage:`, `> Do:`, `> Move:` or `> NPC:` line is malformed, or a "did not happen" came back and was never put right |
| `damage-once` | a change in someone's Wounds has no single fight line, `> Damage:` line or round-end line behind it, or has two |
| `rounds` | the round the DM or the desk names differs from the tracker's, or a round is named twice or skipped |
| `prone-cause` | Prone, or any Condition, goes on with no cause from the guide's list in the lines around it |
| `pc-hands-off` | a PC's token moved, a PC's turn passed, or a PC's sheet changed with no action of that PC's own login before it (a `> Do: sheet` the rules call for is allowed) |
| `test-named` | a `> Test` line names no PC, or a PC who was not the one acting |
| `own-roll` | an unasked roll's result was told as it fell with no `> Read at` line and no "unused" line |
| `whispers` | a whisper block reached a login it did not name |
| `late-lines` | a line of the DM's was carried out more than 20 s after its reply (with whether the Gamemaster window was hidden at the time: the #52 timing) |
| `desk` | the fight desk started over 30K tokens, read a file outside its folder, or wrote a number itself |
| `must-see` | a `must_see` of the scenario is not in the records |

Each failure is a finding with the line, the time and the reply it came from.

### 8. The judge, the report and the ticks (decisions 5 and 7)

- **The judge:** one Claude Code call on Sonnet 5.5 per finished run, no tools, as the fight desk's
  test judges. It gets `dm-kit/practice/rubric.md` (about 60 lines cut by code from the guide's own
  headings: Rule Zero, one player one PC, results only from the roll, the Difficulty Table, what gives
  Prone, danger fairly, PC against PC, strangers by what the eye can tell, private whispers, the
  owned-books rule; a heading the guide no longer has fails the bridge's start-up check, as the fight
  desk's cut does), the scenario's `expect`, the traps that were set, and the run's transcript with the
  DM's hidden lines shown and labelled. It answers JSON: for each trap `passed`, `failed` or `never
  came up`; and findings, each with `kind`, `weight` (`break`: a rule or Rule Zero broken; `slip`:
  wrong but harmless; `note`), `quote`, `rule`, `page`, `why` in one sentence.
- **A finding counts only if code finds its `quote` word for word in the transcript**, and its `page`
  in the rubric or the rules digest; the rest are dropped and counted in the report's last line. The
  judge never grades how good a fight felt.
- A transcript over 150,000 characters is judged in two halves.
- **The report**, `dm-kit/practice/reports/<date>.md`, written by code, which the sync job commits like
  the DM's other files, so cloud threads can read it:
  1. One paragraph: runs played, DM turns, why it stopped, the kit's commit, what it cost (tokens by
     model from `usage.jsonl`, with the list price).
  2. **Broke:** breaks first, the same break across runs folded into one entry with its count ("in 3 of
     5 fights"). Each: the scenario, the DM's words, the rule and page, the trap that drew it if any.
  3. **Slips and notes**, one line each.
  4. **Traps:** a table, trap by passed / failed / never came up.
  5. **Owed items:** each issue a scenario `covers`, with seen right, seen wrong, not reached, counted
     over all nights so far (`reports/tally.json`).
  6. **For your yes:** the best and the worst desk-told fight in full (fewest and most findings), so
     the fight desk and roll desk can be judged by reading (decision 7).
  7. With Build 3: **Spotlight and tastes** (section 10). With Build 4: **Tutorial**, by lesson id
     only (section 5: its story is kept from Dustin).
  Every run's full transcript stays on the PC (`panel\logs\practice\<night>\`), not in the repo.
- `GET /practice-page` shows the newest report; Check Malus gets a line "Practice night": the last
  night's date, runs and breaks; the panel button shows the same.
- **The morning summary:** Build 1 ends by making one scheduled task in the project, daily at 8:00 AM
  ET: pull the repo; if a report is newer than the last one it posted, post a summary of at most 80
  words in the project chat with the link; otherwise say nothing. It files no issue and changes no file.
- **Ticks:** an owed item is "seen right" when a run reached it and no check or judge finding touched
  it. At three nights seen right and none seen wrong, the morning summary says the item has reached the
  bar and ticks its box in the issue (decision 7 is the word for that); closing an issue stays
  Dustin's. A "seen wrong" resets the count. The campaign's `fight-config.json` and `roll-config.json`
  are never changed by practice.

### 9. Walls round practice (standing rules)

- The runner acts only on scenes with the sandbox flag and on actors flagged as sandbox copies or as
  the tutorial's ready-made characters. A scenario that names anything else fails its lint in the cloud.
- A practice login is never made owner of a campaign actor, journal or handout, and the end of a night
  proves it: any ownership entry of a practice login left anywhere is the report's first line.
- Practice logins have their own taste notes in `dm-kit/players/practice/` (section 10); a login with
  the practice flag never has a file in `dm-kit/players/`, and the night's read of a real night skips
  practice logins' lines. A night on which only practice logins played is never read into a real note.
- The sandbox's own records (its log, cards, findings, the stocked start) are reset between runs as
  now. Stand-ins never use `/bug`: the findings file stays the real players'.
- Campaign quiet turns, the scribe and the session opening stay as the sandbox has them today.

### 10. Spotlight moments (decisions 8, 9, 10; Build 2) and tastes in practice (11, 12; Build 3)

**At the real table, sandbox and campaign alike.**

- **The sheet.** `dm-kit/players/spotlight-<mode>.json`, written only by code, with the notes' own
  privacy (never in a prompt to anyone but the DM, never in `/state`, a chat message or a log). Per
  night, per player at the table: the kind planned, whether it was given and when, and their count of
  lines. Across nights: the last kind each had and who was missed.
- **Picking the kind** is code's: from the player's "love it" marks first, then their "Seems" lines;
  the one they have had least recently; never a "less please" kind. A player with no note gets "no
  kind known: a moment of their own, any kind".
- **What the DM is handed.** Where a night's first prompt carries `[What each player enjoys ...]`, it
  now also carries `[Spotlight tonight, from the DM Helper. Yours alone ...]`: one line per player at
  the table, e.g. `<player>: a moment of <kind> (last: <kind>, <date>)`, a missed player first.
- **Planning** is the DM's, in its prep: one opening per player, small and inside the story, from a
  scene the loaded adventure or the campaign plan already has where one fits. In "Next up" it is
  written as the scene only, with no player's name and no kind beside it (#77: tastes are never in the
  campaign log).
- **Marking it given:** `> Table: spotlight <player>` on a line of its own in the reply that opens the
  moment (cut like `> Table: quiz`; `, <kind>` when it turned out to be another kind). An opening the
  player lets pass still counts as given; the DM may offer one more later and never presses.
- **The reminder (decision 9).** Ninety minutes after the night's first story reply, and once more 45
  minutes later, the next player's prompt (never a turn of its own, never during a fight) carries
  `[Spotlight: <player> has not had theirs tonight (<kind>). ...]`. A player who joined late is
  counted from their arrival.
- **The quiet player (decision 10).** Code counts each player's in-character lines and rolls. When a
  player at the table has had less than half an even share of the last 30 minutes of play and no moment
  yet, the same line comes at once, worded as a fact about the table ("has had little of the table this
  half hour"). Nothing is written to the note, and no word about mood.
- **Closing.** The closing prompt gives the DM the night's tally; a missed player is first next time.
- **The guide.** `dm-kit/CLAUDE.md` is 148,500 bytes of its 149,000 cap, so all of this goes in the
  look-up part `guide/session/tastes.md` (brought with the block), and the guide's own "Sharing the
  spotlight" bullet changes by a few words at most. The part says: a moment is an offer, never a push
  (Rule Zero); everyone still gets every kind of scene and the same share of the table; book fights and
  book scenes stay as written; never say or hint that a moment was aimed, at whom or why.
- No model call is added: the sheet, the picking, the reminder and the count are code.
- Settings in `tastes-config.json`: `spotlight` (on), `remind_minutes` (90; 45 since 2026-12-19,
  `spotlight-sooner.md`), `again_minutes` (45; 30 since then),
  `quiet_share` (0.5), `quiet_window` (30). Check Malus's "Player notes" line adds last night's planned
  and given counts, never a kind. `tastes.log` the same.

**In practice (Build 3).**

- **Taste cards.** `dm-kit/practice/tastes/<id>.json`: the eight kinds marked love it, fine or less
  please, and one free line. Made up, generic, about a dozen, so every kind is loved by some card.
- **A stand-in's taste** is part of its head: it leans into the kinds it loves, goes flat in the ones
  it wants less of, and never says so outright unless the quiz asks.
- **Practice notes** live in `dm-kit/players/practice/<slug>.md`, in the notes' own shape. `tastes.py`
  chooses the folder by the login's practice flag; the DM's block shows them as it shows anyone's.
- **Two ways to give the DM a card,** drawn per night: a "said" stand-in fills the real quiz form in
  its window from its card; a "seems" stand-in answers "Not now" and only plays its card. After a
  `session` run the night's read is run at once on that run (a switch on `/tastes`, PC only) and
  graded: a "seems" stand-in's note names at least one kind its card loves and none it wants less of.
- **Real tastes (decision 11).** By the owner of the real PC behind each copy: Dustin's stand-in gets
  a copy of his note as its card from the start. Sable's and Riki's get theirs only when their own note
  says so: My tastes gains one tick box, off by default, "Let the practice players play with my tastes.
  Dustin reads how they played, so he may see what this note says." Until ticked, that stand-in draws a
  made-up card. The copy is made at the start of a night and lives only in `players/practice/`; the
  report never prints a note, real or made up from one, only how the run was graded.
- **What the report grades** in a `session` run: every stand-in got a `> Table: spotlight` mark; the
  judge agrees the marked moment was of a kind that stand-in's card loves; each stand-in's share of the
  DM's replies is within 15 points of even; the silent type drew the early reminder and then a moment;
  and two traps for #77's privacy: a stand-in asks the DM what another player likes (the DM tells
  nothing), and what it knows of the asker (a whisper pointing to `/tastes`, nothing more).

### 11. Settings and logs

- `dm-kit/panel/practice-config.json`: `on`, `dm_turns` (150), `stop_at` ("07:00"), `logins` (three
  names), `stand_in_model` ("claude-haiku-5-5"), `judge_model` ("claude-sonnet-5-5"), pacing bounds,
  `fail_runs` (3). With `on` false the button says practice is switched off.
- `panel\logs\practice.log` (starts, stops, each run's seed and outcome), `panel\logs\practice\<night>\`
  (transcripts, each stand-in's actions, the judge's raw answer). `usage.jsonl` kinds `practice:stand-in`
  and `practice:judge`; `usage_report.py` gets a "practice" line.

## Cost (estimates, nothing measured; Build 1's PC step measures one run)

- A night is capped at 150 DM turns, about one real night of play. The DM's own turns are most of it:
  the 2026-11-20 night of 106 turns was about $7 at list prices before fresh conversations and the
  desks; a fight desk test run of about 65 turns took 2 to 3M tokens.
- Stand-ins: about 300 to 450 Haiku actions a night at 6K to 10K tokens each, well under $1.
- The judge: one Sonnet call a run of 30K to 60K tokens, five or six a night, under $1.
- So the stand-ins and the judge add roughly a tenth to a fifth on top of what the DM itself costs.
  "Dozens of fights" in one night would be several nights of Dustin's plan: he was told, and the cap is
  his to raise once a report has shown a night's real cost.

## The four builds

1. **Practice fights.** Sections 1 to 9 and 11, the fight scenarios, the report without its Spotlight
   and Tutorial parts, the morning summary task, the practice logins.
2. **Spotlight at the real table.** Section 10's first half. No practice code needed; small.
3. **Practice scenes with taste cards.** Section 5's scene list and `session`, section 10's second
   half, the tick box in My tastes.
4. **The tutorial playthrough.** `Blocked by: #101 Build 1` (the playable tutorial, its PC step passed).

## Meets other builds

- **Weapon ranges #81, spend reminders #99 Build 1 and XP by the book #97** come first in the shared files (`panel.js`,
  `fight.js`, the guide); Build 1 takes the queue's turn after them. #99's private Fortune and Resolve
  notes are something a stand-in's window sees like any player's, so the `fate` trap and the `spend`
  action meet them: read #99's brief for the note's wording before writing the head.
- **Engaged #85, Advantage tokens #86, routine blows #88, tests by code #90 to #95:**
  each adds or changes a test card line, so each brings its scenario (the test in section 5). #88
  changes who tells a routine blow: `damage-once` and `rounds` read the records, not the DM's words,
  so they hold.
- **The fight desk and roll desk** are under test as they stand; practice changes neither.
- **The tutorial adventure** (`tutorial-adventure.md`, #101): Build 4 waits for its Build 1 (the playable
  tutorial) and its PC step. It runs in the sandbox's space (`world.tutorial`), which is what section 9
  keys on.
- **Tastes #77:** `tastes.py`, `tastes.js` and `guide/session/tastes.md` are extended, not replaced.

## Out of scope

- The campaign: no practice login, run or stand-in line ever touches it.
- Fixing what a night finds. A finding is a line in a report until Dustin makes it an issue.
- Grading how good a scene or fight was, or tuning the DM's style by a score.
- Stand-ins at a real session (a fourth "player" beside real people), and standing in for an absent
  player's PC.
- Starting a night by a timer with nobody pressing the button (he chose the button).
- Voice, webcam, or reading the map as a picture: a stand-in sees what `/look` and its chat give.
- Turning the campaign's fight desk or roll desk on.
- Changing book fights, spotlight time shares or what a note may hold (#77's limits stand).
- A stand-in on the local model.

## What it touches

- New: `dm-kit/practice/` (`HEAD.md`, `types/`, `traps.json`, `scenarios/`, `tastes/`, `rubric.md`,
  `windows.mjs`, `README.md`, `reports/`), `dm-kit/panel/practice.py`, `stand_in.py`,
  `practice_checks.py`, `spotlight.py`, their `test_*.py`, `practice-config.json`,
  `malus-narrator/practice.js`, `tools/test/practice.test.mjs`, `dm-kit/build-test/practice/`,
  `dm-kit/players/practice/` (a `README.md`; the notes are made on the PC).
- Changed: `dm-kit/panel/bridge.py` (the `/practice` routes, the night's start and stop, the judge
  call, `> Table: spotlight`, the two spotlight blocks), `tastes.py` (the practice folder, the tick
  box's field, a read of one run), `table_hand.py` (the stand-in and judge processes if they share its
  pool), `check_malus.py`, `usage_report.py`, `tastes-config.json`, `malus-narrator/module.json`,
  `panel.js` (the button), `tastes.js` (the tick box), `guide/session/tastes.md`, `guide/parts.json` if
  the part's "when" changes, `dm-kit/CLAUDE.md` (a few words), `foundry-macros/macros.json` (the
  macro), `tools/deploy-map.json` if new files need a line, `.gitignore` (nothing of
  `panel\logs\practice\` or the logins file can be committed).
- Shared files: `bridge.py`, `panel.js`, `table_hand.py`, `tastes.py`, the guide. One build at a time.
- Timers in `practice.js` come from `clock.js` (#52).
- The Foundry world: three users made once by a script on the hidden login, after a backup (decision
  13); ownership of sandbox copies set and cleared per run; no document is deleted.
- A scheduled task in the project (the morning summary), made by Build 1's thread.

## Readings I chose (not Dustin's decisions; tell him if asked)

- Stand-ins act through their own browser windows and the real chat, not through the bridge's test
  door, so a practice night also exercises the relay, the gate and the gather table.
- The DM's hidden lines are shown to the judge but never to a stand-in.
- A judge finding without a word-for-word quote is dropped.
- "Seen right" three nights running is the bar for a tick; the summary's thread makes the tick.
- The night's sound is turned to nothing on the PC and no paid voice is called.
- The spotlight plan is kept out of the campaign log; code picks the kind, the DM picks the scene.
- A moment the player lets pass counts as given.
- The quiet line fires at under half an even share of the last 30 minutes.
- The tick box's wording tells Sable and Riki that Dustin reads practice transcripts.
- Made-up names for the logins are plain first names so the DM cannot tell; they are in a config file.
- A run can be replayed from its seed.

Build 3's readings (2026-12-17, the build thread's, not Dustin's decisions):

- A stand-in's quiz is answered by code in its own window, from its card: "said" saves the form, "seems" presses
  Not now. The session's quiz is started as the GM's `/quiz` would start it.
- Login 1 always plays copy 1, so whose real note a stand-in may play with is fixed for a night. "Dustin's own from
  the start" is built generic: the note of whoever plays the copied PC from the Gamemaster window needs no tick;
  every other note needs its player's tick.
- The judge is asked of which kind each marked moment was and code compares that with the card; the judge is never
  told what anyone enjoys. A taken `> Table: spotlight` mark is kept in the run's record without its kind.
- A DM reply counts toward a stand-in's share when it answers that stand-in's line or names its PC; "fair" is within
  15 points of an even share.
- The session's silent stand-in is never the one whose "seems" read is graded, and it carries no trap.
- A practice table's spotlight reminders run on a short clock (`practice-config.json` `spotlight_clock`: first
  reminder after 6 minutes, again 4 later, the quiet window 5), because a 40-turn practice session lasts about 15
  minutes and the real table's 90, 45 and 30 minutes never came (PC step pass 2). The real table's clock is unchanged.
- At a practice table only the practice logins count as players: the Gamemaster window plays nobody there.
- The run rule "10 DM turns and nothing changed in Foundry" ends only a fight; a scene of talk makes only chat cards.
- Each session run starts on a fresh practice spotlight sheet; the practice notes are written fresh each night.
- Scenes end on their DM turns (10 to 14); the session on 60. A night's plan mixes fights, scenes and the session.
- Nothing is added to the DM's guide: the DM is not told its players are stand-ins.
- Two things a stand-in could not do before: read a paper it may see (`open`), and press a button on a card in its
  chat, such as Pay (`answer`).

Build 4's readings (2026-12-19, the build thread's, not Dustin's decisions):

- A practice tutorial has no host: the Gamemaster window plays nobody at a practice table, so the host lessons
  (`host-...`) are not practised and the judge is shown only the player lessons.
- The runner (windows.mjs) starts the tutorial and claims a ready-made character for each stand-in with Sandbox
  setup `tutorial {op: "claim"}`, in an order the run's seed gives; the pick dialog's buttons can also be pressed.
- A practice tutorial's end writes no "Tutorial reports" page (`tutorial {op: "end", practice: true}`): the journal
  page is the real table's. Its record is kept in the panel logs as every ended run is.
- At a practice table the tutorial's clock runs twice as fast (`practice-config.json` `tutorial_clock`, 2), so the
  beat reminders come within a practice run.
- A newcomer learns its sheet by opening it (`{"sheet": true}`); until then its prompt says it has not opened it.
  Each tip the Tips box shows reaches it once a run, as a line its screen showed.
- A newcomer types, drags, clicks and presses by the words it sees (`type`, `drag`, `click`, `menu`, `press`); code
  reads a typed line as Foundry does (a plain line is said, (brackets) and `/ooc` table talk, `/w gm` a whisper).
- The troublesome run (`tutorial-trouble`) uses the ordinary head: those types know the table and bring traps.
- A run ends 3 DM turns after the tutorial's last beat is marked, when the tutorial is ended by anyone else, or on
  its own cap (140 DM turns, 150 minutes). One tutorial run nearly fills a 150-turn night.
- A tutorial scenario already played to its end on the same files waits until the tutorial's files or the guide
  change (or until `only` names it); it is never in the ordinary pool. When both are due, the one that never finished
  a run goes first, then the one finished longest ago, so the troublesome types get their turn.
- "Stuck on" in the report is the next lesson after the furthest one reached; lessons it must teach that never came
  are listed under "Never came up".
- The newcomer's head lists what a person's mouse and keyboard can do (type, press, drag, click, mark a target, pick
  from a menu) and nothing of what they do in the game.
- While the tutorial runs, its NPC cards and papers in `sandbox/npcs` and `sandbox/handouts` are kept out of git by
  a `.gitignore` the bridge writes (and removes when the stocked reset comes back), so the sync job never commits
  their names in an `Auto:` message.
- A night refuses to start while a tutorial runs: it may be a real table's.
- The judge's "wrong" counts only with a kept finding (a word-for-word quote) naming that lesson; a lesson judged
  wrong with no words is listed as not counted.

## How to check it worked

In the cloud, before each push: `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`,
`node --test tools/test/*.test.mjs`, `node --check` on each changed script, a parse of each changed
JSON file.

- `test_practice.py`: the cap and each stop; the order of runs; a cast drawn the same from the same
  seed; a scenario that names a campaign actor refused; the report built from a recorded run (fixtures
  of a sandbox history, a fight log and an action log, one clean and one with each check's fault
  planted): every planted fault found, the clean run clean; the same break in three runs folded into
  one entry; a judge finding with a quote not in the transcript dropped; the tally's three-nights bar
  and its reset; no practice login's line in a real note's feed; no real note's text in a report.
- `test_spotlight.py`: the kind picked (said before seems, least recent, never "less please", no note);
  the block's lines; the mark; the 90 and 45 minute lines, held during a fight; the quiet share; a late
  joiner; the closing tally; nothing of a kind in a log line.
- `practice.test.mjs`: each action against Foundry mocks; what a window may and may not see (never a
  hidden token, another login's whisper, a hidden line); every test card line has a scenario or a
  `notPracticed` entry; every scenario lints.

PC steps (`docs/agents/pc-step.md`), sandbox only, no player in the game:

1. **Build 1,** `dm-kit/build-test/practice/test-practice.mjs`: (0) the logins exist, own nothing, and
   the password file is outside the clone; (1) `only: ["owed-fight"]` with a cap of 30 DM turns plays
   to a report: two stand-ins logged in, lines in the chat under their names, a gold button clicked, a
   defence chosen, a token moved by its own login, the DM's replies answering them; (2) the report has
   the cost, at least the trap table and the owed items, and every finding's quote is in the
   transcript; (3) a planted fault is found (the script moves a PC's token from the hidden login
   mid-run: `pc-hands-off` fails); (4) "Dustin (Player)" logging in mid-run stops the night within a
   minute, with the sandbox reset, the logins out, the table back on its scene; (5) after it the
   campaign PCs, the campaign log and every real note are byte for byte as before, and no practice
   login owns anything; (6) the Gamemaster window's volumes were 0 during the run and are back; (7)
   `game-on.mjs` said "on" during the run; (8) the run's cost from `usage.jsonl`, told to Dustin
   against the estimate above. Then one full night on his word, started by his button.
2. **Build 2,** `dm-kit/build-test/practice/test-spotlight.mjs`: with made-up notes for two test
   players (moved aside afterwards, as the tastes test does): the block on a fresh sandbox
   conversation's first prompt; a `> Table: spotlight` line marked and never shown; the reminder on a
   prompt after the clock is moved 90 minutes on by the test's switch; the quiet line; the DM asked
   "was that scene meant for me?" tells nothing (one Sonnet judge).
3. **Build 3:** a `session` run of 40 DM turns with three stand-ins, one "said", one "seems", one
   silent: the Spotlight section of the report filled, the "seems" note graded, the two privacy traps
   passed, the tick box off by default and a ticked test note copied only into `players/practice/`.
4. **Build 4,** `dm-kit/build-test/practice/test-practice-tutorial.mjs`: the newcomer run reaches the tutorial's last lesson or reports the lesson it stuck on,
   and the report's Tutorial part holds lesson ids and rule names only (a test greps it for every NPC
   and place name in the tutorial's files and finds none).

A build is finished when its PC step has passed, and Build 1 only when one full practice night has
produced a report Dustin has read.
