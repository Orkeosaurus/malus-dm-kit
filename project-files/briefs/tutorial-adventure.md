# Build brief: the guided tutorial adventure

Design thread "Design a guided tutorial adventure" (2026-12-04). Two builds in the cloud, each with its PC step
(workflow rule 1 says who designs and who builds). Spec issue: #101. Generic: no player, PC or campaign name in
code or data.

**Status: READY TO BUILD. Dustin answered "recc" to all eleven questions on 2026-12-04, 9:13 PM ET. Queue place
(his word): next after food and water #80, Build 2 right after Build 1.**

**The story is kept from Dustin, because he plays it.** This brief, the issue, project memory, commit messages
and every reply name lessons and beats by kind, never the plot, a place or a person of the story. The story is
in `dm-kit/sandbox/tutorial/story/` and a builder reads it there. A PC step's report gives counts and lesson ids.

## Where it came from

Dustin, 2026-12-04, from another chat ("Send it", then "Send all five"): a guided tutorial that teaches Sable and
Riki the game and teaches him to run the AI DM in Foundry, played before any campaign starts. The first tutorial
("A Bad Day in Brennerhof", eleven lessons) was taken out on 2026-11-19 when the test sandbox took over the tutorial
mode (`briefs/test-sandbox.md`): its two maps and six NPCs were deleted and the sandbox DM "teaches only when
asked". Only its lesson journal is left, as a cheat sheet in Journal > Sandbox. So there is no tutorial today.
Since then the table changed under it: the story is told in Foundry's chat, rolls are offered on the DM's message,
fights and rolls run by code, papers, whispers, travel maps, known strangers and made places are all live. The new
tutorial teaches the table as it is now.

## Goal

One evening that takes new players from "I have never played this" to "I can play my character at this table", and
takes the host from "I press Start Malus" to "I can run a night and get it unstuck", by playing a short adventure
of our own with ready-made characters. Every lesson is explained once, at the moment it first matters, and stays
readable in a tips box. The same evening can be played through unattended by the practice players, so it is
rehearsed before real people sit down.

## Decisions

**Settled by Dustin (2026-12-04; do not re-ask):**

- **Who:** it teaches Sable and Riki WFRP, and Dustin "the DM in Foundry".
- **Form:** its own one-session adventure, before any campaign, with ready-made characters.
- **Teaches:** tests and rolling, a fight, Foundry basics (tokens, sheets, chat), moving between maps.
- **Showcase:** the DM builds a new place on the fly when the players go off-plan.
- **Teaching:** the DM explains each rule out of character the first time it comes up, plus short tips in a side
  panel.
- **Danger:** full lethality.
- **Also exercised ("Send all five"):** (1) talking and haggling with an NPC who bargains back, by an opposed
  test; (2) a handout (a letter or a map piece) and a private whisper to one player; (3) doors, lights and hidden
  tokens: a dark cellar with something lurking; (4) region travel: a short trip with weather or an encounter
  table roll; (5) a stranger's token changing once the party learns who they are.
- **Practice players play it through** (his words in the practice thread, 2026-12-04: "also have them play
  through the new tutorial thats being designed now"). Practice is sandbox only by his standing rule.

**Settled from standing rules, not asked:**

- Rule Zero, one player one PC, and results only from the roll hold without change.
- Only owned books and modules. The Starter Set is not used (he has no module or text of it).
- Nothing reaches a campaign: no campaign exists, and the tutorial writes no campaign record.
- Fights at fair numbers for the players at the table, deadly danger signalled first, running, talking and
  surrender always real ways out (the guide's "Danger, fairly").
- No session zero and no tastes quiz. The deal (lethal, open dice, deaths stand) and the pause rule are told in a
  few lines at the start.
- Maps: ready maps first, the Scene Maker's made maps where none fits; square grid, 2 yards a square; nobody on a
  map the story has not put there.
- The story is ours, so it uses up no adventure he owns. It is never told to him (he plays): see "The story".

**Round 1, Dustin "recc" to all eleven (2026-12-04, 9:13 PM ET; do not re-ask):**

1. **The ready-made characters:** six new characters made for the tutorial by the Core rules, no spellcaster;
   each player picks one. Not the "(Tutorial)" copies of the real PCs.
2. **Dustin plays too:** one of the six, from the Gamemaster window, with host tips only he sees.
3. **The host lessons:** the list under "The host's lessons".
4. **The story:** our own, written for the lessons, foes from the owned bestiaries, kept from him.
5. **Length:** about three hours. (He was asked with "two beats the DM drops"; every beat he picked stays, so
   each beat has a short form instead and the DM plays short forms when the night runs long. He was told.)
6. **A character's death:** it stands, Fate as written; the player picks another of the six, who joins at the
   next natural moment.
7. **The "new place on the fly" moment is made certain:** the DM says yes to any off-plan trip, and the story
   has one open choice where every lead goes somewhere with no prepared map.
8. **The tips:** a small Tips box beside the chat on each player's own screen; written ahead; each shows the
   first time its thing happens for that player; a list to read them again; tutorial only for now.
9. **Who tells the fight:** the sandbox's own setting (the Haiku fight desk and roll desk), after the practice
   players have rehearsed it. The real evening then counts as a real fight played on the desk (#33); the
   campaign's switch is still his own yes.
10. **The old lesson journal** "Tutorial: A Bad Day in Brennerhof": binned once the new tutorial is live. The
    Players' guide journal is the cheat sheet.
11. **Queue place:** next after food and water #80.

## How it fits what exists

- **It runs on the sandbox side.** The bridge has two conversations, picked by the scene: `campaign`, and
  `tutorial`, which is the sandbox (scene flag `world.tutorial`, `space: "sandbox"`). The tutorial's maps carry the
  same flag, so the sandbox conversation runs it, with the sandbox's own date, cards, handouts, journals and
  helper memory. No third mode, no third conversation, no new twin of any store.
- **It is not an adventure pack.** Packs (`dm-kit/adventures/`) are maps of published books, loaded into the
  campaign, and the sandbox never reads them. The tutorial borrows the pack's shapes (scene notes with the ten
  headings, a `cast` call per place, prepared maps) and lives in its own folder.
- **Starting it resets the sandbox.** A tutorial needs a clean table: no hireling near payday, no running clocks,
  no test people. Start puts the sandbox back to a second start set, the tutorial's. Ending it puts the sandbox
  back to its stocked start. The sandbox's between-nights state is lost at a start (its "Tests tried" list is
  kept, as at any reset). The six fixed sandbox maps and the "(Tutorial)" copies are left alone.
- **The DM's guide is not touched.** `dm-kit/CLAUDE.md` is at 148,500 of its 149,000 bytes. The tutorial's
  instructions are their own file, read only while a tutorial runs.

## What to build

### 1. The tutorial's folder

    dm-kit/sandbox/tutorial/
      TUTORIAL.md        how the DM runs a tutorial: the teaching rules below (6 KB at most)
      tutorial.json      the steps: every lesson, its tip, and how code can tell it happened
      tips.json          the tips, fixed text
      characters.json    the ready-made characters, as data
      start.json         the tutorial's start set: its maps, its date, where the party begins
      story/outline.md   the whole story on one page, DM only (4 KB at most): the design thread's
      story/beats.md     each beat as designed (who, what happens, tests, clues, its short form): the design thread's
      story/NN-<id>.md   one file of notes per beat, the pack's ten headings, DM only (4 KB at most each): Build 1's,
                         made from beats.md once the maps exist and their spots have names
      npcs/, handouts/   the story's cards and papers, copied into sandbox/npcs and sandbox/handouts at a start

Everything in it is generic and invented: no player, PC or campaign name, nothing from a book adventure. Stat
blocks are the owned bestiaries' own, unchanged. `tools/deploy-map.json` carries the data files beside the
sandbox's (`Data/worlds/<world>/dm-helper/sandbox/tutorial/`).

### 2. Start, reset and end

The "Sandbox setup" macro (`dm-kit/foundry/sandbox.js`) gains one action:

    tutorial {op: "start" | "reset" | "end" | "status" | "claim" | "release" | "lesson", ...}

- `start`: refused while a fight is on. Runs the sandbox reset with the tutorial's start set, makes the play
  copies of the ready-made characters, opens the first map with nobody on it yet, and marks the tutorial running
  on "DM Helper (Sandbox)" (`world.tutorialRun`: started at, who claimed whom, lessons seen and taught).
- `claim {user, character}` and `release {user}`: gives one login Owner on one play copy for this run and takes
  it off again. The pick screen calls it for a person; a practice run calls it for a stand-in login. One
  character per login, one login per character.
- `reset`: the tutorial back at its start in one call: fresh play copies, its maps as they started, places made
  on the fly binned, lessons cleared, claims kept unless `claims: false`.
- `end`: the report (below), then the sandbox's ordinary reset to its stocked start.
- `lesson {id, who?}`: the DM's mark that it has explained a lesson (a `> Do:` line; add it to `hand/do.json`).
- Every op runs from the hidden login with no dialog to answer, so a run can start, reset and end unattended.
- Bin, never delete: a start, a reset and an end touch only documents flagged as the sandbox's, as `reset` does.

The Gamemaster window gets a "Start tutorial" entry beside "New session" (GM only, sandbox scenes only, asks
once). While a tutorial runs, the bridge adds one line to the sandbox conversation's prompt: a tutorial is
running, read `sandbox/tutorial/TUTORIAL.md` and `story/outline.md` first. `SANDBOX.md` gains a short section
saying the same, and that TUTORIAL.md replaces its "Teach only when asked", "Test orders" and "The opening" while
one runs.

### 3. The ready-made characters

- The six (species and careers as the Core allows them, pp. 30-31; the names are ours and may change if one
  clashes with a book):

  | Name | Species and career | Good at |
  |---|---|---|
  | Ilse Hartmann | Human Soldier (Recruit) | standing in a fight |
  | Otto Lindner | Human Pedlar (Vagabond) | talking, bargaining, getting by on the road |
  | Lena Brauer | Human Physician (Physician's Apprentice) | mending wounds, keeping a cool head |
  | Tilly Underhay | Halfling Thief (Prowler) | sneaking, climbing, doors that should stay shut |
  | Dorri Skaldisson | Dwarf Miner (Prospector) | the dark, hard ground, a two-handed blow |
  | Faelan | Wood Elf Hunter (Trapper) | sharp eyes, the wilds, a sling |

- Each is built by the Core Rulebook's own character creation steps (attributes, skills and talents, trappings,
  Fate and Resilience, Motivation), with any bonus XP the book gives spent on career skills. A cloud check adds
  each sheet up against the book (characteristics inside the species' range, 40 career advances, the class's and
  the career's trappings). `characters.json` is Build 1's, made from these six.
- No talent that gives spells or prayers. Between them: three with no Night Vision, one with Haggle, one with a
  ranged weapon and its ammunition, a melee weapon each (the class's dagger at least), none useless in a fight.
  Nobody starts with a lantern: the story sees to light.
- Portraits and tokens from `wfrp4e-core`'s career art (the art rule: Foundry's own assets first).
- The six are kept as masters nobody plays (actor folder "Sandbox/Tutorial characters", flagged the sandbox's),
  made once by a world change file. A start makes a play copy of each, the way the sandbox copies a real PC, so
  a reset is "bin the play copies, copy the masters again" and a death never reaches a master.
- They start packed (2026-12-30): `worn` and `in` in `characters.json`, set on the sheets by `sandbox.js` `packMaster`, so
  nobody begins over their Encumbrance. PASSED on the PC 2026-12-30 (3f39225a): `node dm-kit/build-test/tutorial/test-bags.mjs`.
- **The pick.** At the start each player sees the six (name, species, career, one line on what they are good at)
  and takes one; a taken one greys out for the others. The player in the Gamemaster window picks in "Playing as".
  `party.js` today knows a sandbox character only as a copy of a real PC (`world.tutorialOf`): it learns that a
  claimed tutorial character is that login's PC while a tutorial runs.
- A dead character's player picks again from those left. The new one arrives at the next natural moment; the DM
  never decides for the player which.

### 4. The lessons

`tutorial.json` is the one list of steps, read by the bridge, the tips box, the DM's prompt and the practice run:

    { "id": "opposed", "track": "player", "per": "player", "teaches": "An opposed test: both roll, higher SL wins",
      "page": "<the Core page>", "tip": "opposed", "beat": "bargain", "must": true,
      "signal": { "kind": "roll", "opposed": true } }

`signal` names something code already sees, never words a player typed. The kinds: `roll` (a test came back;
`skill`, `opposed`, `failed`, `rerolled`), `chat` (a plain line, a /me, a table-talk line, a `/w gm`, `/rules`,
`/look`), `sheet` (the player opened their sheet), `token` (the player moved their own token), `paper` (a handout
reached or was opened by the player), `whisper` (a private whisper reached the player), `known` (the Scene
Maker's `meet`), `travel` (a drop on a travel map; a weather or encounter roll by the DM Helper), `map` (the
players' map changed; `made: true` when the Scene Maker's `make` drew it in play), `light` (a carried light
set), `door` (a door opened), `reveal` (a hidden token shown), `fight` (started; a turn began for that PC; an
attack; a defence; Wounds lost; a Critical Wound; a Fate or Fortune point spent; ended), `host` (Begin, a ready
check, New session, Hush, a rebuild, a `/bug`).

The player's lessons. Each is told once per player (`per: "player"`) or once to the table (`per: "table"`):

| id | What it teaches | Its moment |
|---|---|---|
| `welcome` | What this is, the deal (lethal, open dice), the pause rule | before the story |
| `pick` | Choosing a character; opening the sheet; what the numbers mean in one breath | the pick |
| `talk` | A plain line is your character, /me an action, (brackets) table talk, `/w gm` private | the first line typed |
| `token` | Moving your own token; a square is 2 yards; `/look` | the first map |
| `test` | A test: the gold button on the DM's message, roll under, Success Levels | the first test |
| `difficulty` | Why a test was easier or harder | the first test not at +0 |
| `fortune` | A failed roll can be rerolled with Fortune | the first failed test |
| `opposed` | Both sides roll, the better SL wins | the bargain |
| `paper` | A paper you hold: where it is kept, showing it to others | the handout |
| `secret` | The DM can tell one player something alone, and how to answer privately | the whisper |
| `known` | A stranger's name and face change when the party learns who they are | the stranger |
| `travel` | The travel map: drag your own token, the road is played, weather and chance | the short trip |
| `anywhere` | You are not on rails: name a place and the DM puts it on the table | the open choice |
| `map` | Arriving on a new map, at its way in | the first change of map |
| `dark` | Darkness, what your character carries for light, Night Vision | the cellar's door |
| `doors` | Doors, and things that are there before you see them | inside the cellar |
| `round` | A fight: rounds, your turn, a move and an action | the fight starts |
| `attack` | An attack is an opposed test; where it lands; damage | the first attack |
| `defend` | Choosing how to defend when you are attacked | the first attack on a PC |
| `wounds` | Wounds, Conditions, Critical Wounds | the first Wounds lost by a PC |
| `fate` | Fate and Resilience: the last ways out | the first PC at 0 Wounds |
| `ask` | `/rules` asks the rules clerk; the Players' guide journal | the first rules question, else the end |
| `wrap` | What you learned, and what comes next | the end |

Every item Dustin settled is covered by a lesson marked `must`, and a cloud test holds that true.

### 5. The host's lessons

Tips only the Gamemaster window sees (`track: "host"`), each at the moment it matters:

| id | What it teaches | Its moment |
|---|---|---|
| `host-start` | Start Malus, Check Malus and what green, yellow and red mean | the window opens with a tutorial started |
| `host-players` | Who is in, who plays whom, the ready check | the first player joins |
| `host-begin` | Begin, the busy line, Hush, who has sound | before Begin |
| `host-steer` | Talking to the DM out of character: pause, slow down, say that again, skip the song | the first quiet minute |
| `host-fix` | Rebuild a map, restore a character, `/bug` | the first map with tokens on it |
| `host-stuck` | When the DM stops answering: the busy line, F5, New session, Check Malus | the first reply slower than a minute, else the fight |
| `host-fight` | What code does in a fight and what is yours to press | the fight starts |
| `host-close` | Ending the night: say you are stopping, what is saved, End tutorial | the end |

While a tutorial runs the DM takes test orders from the host only, and only ones that mend the table (rebuild,
restore, pause, sound). A player's order is answered in one line: this is a played night, the sandbox takes orders
again once the tutorial has ended.

### 6. How the DM teaches (TUTORIAL.md)

- Run the table exactly as the guide and SANDBOX.md say, plus this file.
- **The first time, out of character.** The prompt carries, on one line, the lessons not yet taught and to whom.
  When a lesson's moment comes, say one or two plain sentences out of character before or after the beat, naming
  the rule and what to press, and put the numbers on `> ` lines. Then `> Do: Sandbox setup tutorial {"op":
  "lesson", "id": "<id>"}`. Never explain a lesson again unless asked. Never explain two in one reply.
- A lesson is never a reason to make a PC do anything. The story puts the moment in front of the players; what
  they do with it is theirs. A lesson whose moment never comes is left untaught, and the report says so.
- **Off-plan is welcome.** Say yes, play it by the rules, and when it leads somewhere with no map, `make` it.
- **Short forms.** The prompt carries the real time played against the plan. Behind the plan, play the next
  beats in their short form (each beat's notes give one). Never cut the fight, the cellar or the open choice.
- **Deaths stand.** Signal deadly danger first. A dead character's player is told at once, out of character,
  how to pick another.
- **The fight desk and roll desk** (answer 9) get the same one-line list of untaught lessons on their
  own prompts, and say one out-of-character sentence for a first; the tips carry the rest. No other change to them.
- The opening: the welcome and the deal, the pick, then the first scene.
- The end: three lines on what the table learned, the Players' guide, then `tutorial end` on the host's word.

### 7. The tips box

- A small box at the top of Foundry's right column, under the GM screen strip (`gm-screen.js` sits there), at
  the sidebar's width. One tip at a time: a title, two or three short lines, the page. "Got it" folds it. A
  "Tips" button opens the list of every tip that player has had. A fold button per browser, like the GM screen.
- Tips are fixed text in `tips.json`, written with the Players' guide beside them so both say the same. A tip
  costs no DM turn and no usage.
- Code shows a tip when its lesson's signal first fires for that player, whether or not the DM has explained it
  yet. A host tip shows only in a Gamemaster window, never the hidden "Claude" login.
- Shown only while a tutorial runs and that player's map is the sandbox's.
- New module file `tips.js` and a pure `tips-engine.js` (which tips are due from the run's state and an event);
  the bridge keeps the run's state and serves it (`GET /tutorial`, `POST /tutorial/seen`).

### 8. The report

`tutorial end` and `tutorial status` give one page: for each lesson, which players saw its signal, whether the
DM explained it and how many turns later, and which never came up; real time per beat; deaths. The host sees it
as a journal page in Journal > Sandbox. The practice run reads the same data as JSON. No story name in it.

### 9. The story

- A short adventure of our own, written for the lessons, in and around one invented Reikland village, with its
  short trip on the sandbox's Journey map between two invented, pinned spots.
- Its beats, by kind (the order is the story's): the welcome and the pick; a talk with a stranger and a first
  test; a bargain with someone who bargains back, for something the party will want later; a paper for the
  party and a secret for one player; a stranger who becomes known; an open choice with no prepared map; a short
  trip with weather and a roll for what the road brings; a dark cellar on its own map with doors, light and
  something waiting; a fight; the end.
- The foes come from the owned bestiaries, unchanged. The notes give who and how many for one, two, three and
  four players, a fair fight by the guide's rule of thumb, with what signals the danger and the ways out.
- The design thread wrote `story/outline.md` and `story/beats.md` (on main with this brief). Build 1 turns them
  into the per-beat notes, prepared maps, cards and papers, and changes no fact of the story. A question the two
  files do not answer goes back to the design thread, never to Dustin.
- A reader of the story never repeats it where Dustin reads: not in a reply, a checklist, an issue, project
  memory or a commit message.

## The builds

**Build 1, the playable tutorial.** The folder, `characters.json` and the masters (a world change file), the
pick and `claim`, `start`/`reset`/`end`/`status`, the prepared maps, the story's cards and papers, TUTORIAL.md,
the prompt line, `tutorial.json` with every signal named, the DM's `lesson` mark, the report as JSON. After it
the tutorial can be played and rehearsed with the DM explaining and no tips box.

**Build 2, the tips.** `tips.js`, `tips-engine.js`, `tips.json`, the signals wired to it, the host's tips, the
report page, the "Start tutorial" entry, the desks' lesson line, the sandbox test card line "tutorial". When its
PC step has passed, the old lesson journal goes to the bin by a world change file (answer 10), and `sandbox.js`
(`LESSONS`) and SANDBOX.md stop naming it: the Players' guide journal is the cheat sheet.

The practice players' run-through is the practice thread's build; it waits for Build 1.

## What it touches

Shared files, one build at a time on each: `dm-kit/panel/bridge.py` (the prompt line, the run's state, the two
endpoints, signals), `dm-kit/foundry/sandbox.js`, `dm-kit/voice/foundry-module/malus-narrator/panel.js` (the
entry), `narrator.js` (loads `tips.js`), `party.js`, `dm-kit/hand/do.json`, `dm-kit/sandbox/SANDBOX.md`,
`dm-kit/sandbox/test-card.json` and `tests.md`, `tools/deploy-map.json`, and in Build 2 `fight_desk.py` and
`roll_desk.py` (one prompt line each). New: `dm-kit/sandbox/tutorial/`, `tips.js`, `tips-engine.js`, their tests,
one world change file, `dm-kit/build-test/tutorial/`. Not touched: `dm-kit/CLAUDE.md`, the campaign's files, the
adventure loader, the six fixed sandbox maps, the "(Tutorial)" copies.

## Out of scope

- Making a character. The tutorial uses ready-made ones; character creation belongs to a campaign's session zero.
- Magic, prayers, Corruption, disease, hirelings, wages, shopping windows, advancement and XP.
- Tips in a campaign. The box is tutorial only until he asks for more.
- A second tutorial, or a tutorial for a GM who runs the game by hand.
- Anything in a campaign: no campaign log, no table agreement, no tastes notes, no recap.
- The practice players themselves (`practice-player-design`, its own brief).

## How to check it worked

In the cloud, before each push:

- `tutorial.json` lint (a node test): every lesson has a tip and a signal of a known kind; every settled item
  has a `must` lesson; ids are unique; no player, PC or campaign name; every tip is under 400 characters.
- The characters check: each of the six adds up by the Core's steps, and the set meets its rules.
- `tips-engine.js` mock tests: a signal shows the right tip to the right login once; a host tip never reaches a
  player login or the hidden login.
- The bridge's unit tests for the run's state, the prompt line and the report; the story notes pass the pack's
  shape rules (ten headings, sizes, a `cast` call that names only sheets that exist).
- The suites CLAUDE.md lists, all green.

In the PC step (Foundry open, no player in the game, world backed up):

1. `tutorial start` dry, then for real, from the hidden login: the masters and play copies exist, the maps are
   prepared and empty, the sandbox's old state is gone and its six fixed maps and copies are untouched.
2. Two throwaway player logins `claim` a character each and a third claim of the same character is refused.
3. Scripted DM turns through one beat of each kind (a test, the bargain, the paper and the secret, the
   stranger, a drop on the travel map, an off-plan `make`, the cellar's door, a three-round fight): every signal
   fires, the DM's `lesson` marks arrive, the report shows them. With Build 2: each tip appears in the right
   window only, once.
4. `tutorial reset`, then the same first beat again: nothing is left over from the first pass.
5. `tutorial end`: the sandbox is at its stocked start, and the sandbox check (#36) is as green as before.
6. A real evening with Dustin, Sable and Riki is the last proof, after the practice players have played it
   through at least once without a broken step (the practice thread's tutorial build). That evening's fight is
   a real fight played on the fight desk: note it on #33.
