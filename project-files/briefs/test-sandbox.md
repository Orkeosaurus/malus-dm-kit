# Build brief: the test sandbox (takes over the tutorial)

Design thread: "Build a test sandbox for the game", 2026-11-19 (Fable). Build on Opus, on the PC.
Status: **READY TO BUILD.** Both rounds are answered by Dustin, 2026-11-19. Build only when no
player is in the game (he and Sable were playing the tutorial while this was written).
Issues (opened 2026-11-21): build 2, the run-through, is #36; three gaps found after build 1 are #37.
Build 2 (#36): built in the cloud 2026-11-27 (thread "Build the sandbox check"); its PC step is owed. What was made and how to test it: `handoff-sandbox-check.md`.

## Goal

Give Dustin and his players a place inside the Malus world where they can play and try
everything the game and the DM tools can do, hard, without a teaching script in the way and
without anything reaching the campaign.

In Dustin's words: "create a vertical slice sandbox that we can play in that contains a little
bit of everything that we can do in the game to test it", because "the tutorial instructions are
getting in the way of stress testing".

The shape he chose: it is **not a new mode**. "it's just an alternate series of maps." The
sandbox **takes over the tutorial**: the same panel mode, the same "(Tutorial)" copies of the
player characters, new maps, and the lesson script comes out of the DM's instructions.

Two builds:

1. **The playable sandbox:** its own state, the maps, the DM's sandbox instructions, test orders,
   the test card, the bug command.
2. **The automatic run-through:** a "Test everything" macro that fires every DM tool once on the
   sandbox with nobody playing and shows a green and red page.

## Decisions (Dustin, 2026-11-19; his words in quotes; do not re-ask)

Round 1:

- **Q1 What it is:** "no. it's just an alternate series of maps. it's not a 'third mode'."
  Read as (he was told this reading): the tutorial mode becomes the sandbox. No third
  conversation, no third set of characters.
- **Q2 Who they play:** "the tutorial versions of our characters. delete the original tutorial
  map." No spare test characters.
- **Q3 How a test night runs:** "okay" to: no script. A small hub and a "test card" journal that
  lists every feature with one line on how to try it. They play freely, or say "run the chase
  test" and the DM sets up a five-minute scene for that one thing.
- **Q4 Test orders:** "ok" to: the DM obeys plain out-of-character orders from any player ("put
  six orcs on the ridge", "set my Wounds to 2", "give Miri 3 Corruption", "skip to payday", "make
  it night and raining", "reset"). An order is what puts foes on a sandbox map, and a fight can
  be any size asked for. The DM still never speaks for a PC and still uses only owned books.
- **Q5 What carries over:** "yes" to: nothing reaches the campaign. The sandbox has its own
  date, clocks, wages, ledger, NPC cards, recaps and notes; the campaign log and calendar are
  left alone. The sandbox keeps its state between nights until someone says "reset".
- **Q6 Catching problems:** "ok" to a bug command that saves a report with the time, the scene
  and what the action log says. Then: "add instructions that clearly show in game this command."
- **Q7 Automatic run-through:** "yes", as a second, smaller build.

Round 2 ("recommended" to all six, 2026-11-19 04:56 UTC):

- **R2-1 What is deleted:** both tutorial scenes ("Tutorial 1: Brennerhof market" and "Tutorial
  2: The chandlery cellar"), their six NPCs and the three horses, after a world backup. The
  lesson journal "Tutorial: A Bad Day in Brennerhof" stays as a rules cheat sheet.
- **R2-2 Teaching:** the eleven lessons leave the DM's instructions. The DM explains a rule only
  when asked.
- **R2-3 Lambert and sheets:** add a "Lambert (Tutorial)" copy. Test orders may change a copy's
  sheet ("give Lambert the Dart spell", "give Miri a horse and a shield"). "Reset" makes the
  copies match the real sheets again.
- **R2-4 Maps:** six fixed maps kept between nights (see "The maps"), anything else on request.
  He was asked for "a village hub from the ready maps" and "the inn's inside, from the ready
  maps". The catalogue has no ready village map, so the hub is the ready roadside inn (its
  inside is part of that map) and the village is a made map. He was told this when the brief
  was handed over; check the design thread for an objection.
- **R2-5 The test card:** the list under "The test card".
- **R2-6 Stocked start:** the sandbox begins with a few slow things already running (see "The
  stocked start"). "Reset" returns to that start.

Settled from standing rules, not asked:

- Generic: no player, PC or campaign name in code. The copies are made from whoever the party
  is (`party.js`), not from a list of names.
- Maps are gridless at 2 yards per 100 px, pre-made art first, drawn only as a fallback.
- The hub's few standing people (innkeeper, smith, pedlar, one person for hire) are on the map
  because the sandbox's own premise puts them there, as the tutorial's NPCs were. Everyone else
  arrives by the story or by a test order. Stat blocks come unchanged from the owned books.
- The sandbox DM runs on the same model as the campaign DM (`DM_MODEL`), so a test shows what the
  campaign would do. `TUTORIAL_MODEL` goes away.
- No recap, card, clock or note from the sandbox is canon.

## How it works today (read from the repo, 2026-11-19)

- **Mode by scene.** `panel.js` picks the mode from the scene a client is looking at:
  `flags.world.tutorial` on the scene means mode `tutorial`, else `campaign`. `watch.js`
  (`sceneMode`), `combat.js` and the OOC chat relay follow the same flag.
- **Two conversations.** `bridge.py` keeps `STATE_FILES` (`state.json`, `state-tutorial.json`),
  one `DM` object per mode, `TUTORIAL_PROMPT` and `CAMPAIGN_PROMPT`, and `TUTORIAL_MODEL`.
- **Copies.** The "Tutorial setup" macro (`foundry-macros/tutorial-setup.js`) deletes and rebuilds
  the tutorial: copies of Gundrik and Miri (names hard-coded, flags `world.tutorialCopy` and
  `world.tutorialOf`), six NPCs, two scenes, an Item Piles shop, the lesson journal.
- **What the tutorial mode does NOT get today** (each is a campaign-only branch):
  - NPC card recall (`bridge.py` `_npc_block`: campaign only; one `NPCS` over `npcs\`).
  - The clock line on prompts (`CLOCK_LINE`: campaign only).
  - Scribe notes (`local-config.json` `scribe_modes: ["campaign"]`; the files are already per mode).
  - Private whispers (`panel.js`: the Private button is off in the tutorial; `whispers.js` posts
    `mode: "campaign"` always).
  - The options note under failed rolls (`options.js`: off on tutorial scenes and copies).
  - Upkeep lines (`watch.js` and `upkeep.js` push `mode: "campaign"`).
  - Scene Maker PCs (`scene-maker.js` leaves tutorial copies out of the PCs it places).
  - Recaps, handouts and "People you've met" (one `handouts\`, one `npcs\`, one journal each).
- **What is world-wide and would leak:**
  - The DM Helper keeps everything on ONE journal, "DM Helper": flags `dmHelperConfig`,
    `dmHelperWatches`, `dmHelperClocks`, `dmHelperLedger`, `dmHelperAccounts`, `dmHelperTime`,
    the geo flag, and one page per place rolled. Player journals "Party ledger", "Places you
    know" and "Party notes" are single too.
  - The calendar is the world's (Calendaria). `pass` moves it for everyone, and `upkeep.js` runs
    the day engine when it moves.
  - The Scene Maker keeps "Places", "Places: cast", "Journeys and towns" and "Places you've been".
  - Files in the DM kit: `npcs\`, `handouts\`, `campaign-log.md`, `panel\whispers.json`.

## What to build (build 1)

### 1. One rule for "which table is this": the space

Add one shared idea, used by the DM Helper, the Scene Maker, the module files and the bridge:

    space = "sandbox" when the scene in question has flags.world.tutorial, else "campaign"

- The mode key stays `tutorial` inside the code and the flags stay `world.tutorial`,
  `world.tutorialCopy`, `world.tutorialOf` (renaming them buys nothing). Only what people read
  changes to "Sandbox".
- For a macro call from the DM, the scene in question is the active scene (the one the players
  are on). An explicit `space: "sandbox" | "campaign"` argument wins (the run-through uses it).
- Every scene the tools create while the space is sandbox gets `flags.world.tutorial: true`, so
  the panel stays on the sandbox conversation when the party moves to a made place. This is what
  makes it "just an alternate series of maps".
- A tool in one space refuses to touch the other space's scenes, actors and records, and says so.

### 2. The sandbox gets everything the campaign mode has, with its own store

Lift each campaign-only branch listed above, and give each world-wide store a sandbox twin:

| Thing | Campaign (unchanged) | Sandbox |
|---|---|---|
| DM Helper memory (config, watches, clocks, ledger, accounts, time, geo, places) | journal "DM Helper" | journal "DM Helper (Sandbox)", GM only |
| Player journals from the helper | "Party ledger", "Places you know", "Party notes" | the same names with " (Sandbox)", in a journal folder "Sandbox" |
| Scene Maker places and cast | "Places", "Places: cast", "Journeys and towns", "Places you've been" | "Sandbox places", "Sandbox cast", a sandbox Journey scene with its own marker, "Places you've been (Sandbox)" |
| PCs the tools mean | the real PCs | the "(Tutorial)" copies of the players who are logged in |
| NPC cards and "People you've met" | `npcs\`, journal "People you've met" | `sandbox\npcs\`, "People you've met (Sandbox)" |
| Handouts and recaps | `handouts\`, folders "Handouts", "Recaps" | `sandbox\handouts\`, folders "Sandbox handouts", "Sandbox recaps" |
| The DM's own record | `campaign-log.md`, `campaign-arc.md` | `sandbox\sandbox-log.md` (no arc) |
| Scribe notes | as now | on: add `tutorial` to `scribe_modes` |
| Whispers, options note, clock line, upkeep lines, NPC card block | campaign | by the space of the scene or actor |

Shared on purpose: the rules clerk, `table-rules.md`, `voice\cast.json`, the mood library, the
ready-map catalogue, the "Table agreement" in the campaign log (the sandbox DM reads it and
honours it; it never writes that file).

### 3. The sandbox's own date

Dustin chose a separate date. The calendar, the weather roll at each new day and light by the
hour all read the world's one clock, so the sandbox must really own it while it is played:

- When the **active** scene changes from a campaign scene to a sandbox scene, the table GM's
  client (the same "one GM writes" rule as `log.js`) first stores the campaign's world time on the
  "DM Helper" journal (`dmHelperParked: {t, at}`), then sets the world time to the sandbox's
  saved time (first time: the stocked start's date).
- When it changes back, it saves the sandbox's time on "DM Helper (Sandbox)", restores the
  campaign's time exactly and clears the parked value.
- Both jumps are silent: `upkeep.js` runs no day engine for them, and no digest line is made.
- Self-heal: at world load, if a parked campaign time exists and the active scene is not a
  sandbox scene, restore it. "Check Malus" gets a line: red when a campaign time is parked while
  a campaign scene is active.
- If the weather module rerolls on the jump, save and restore its current weather the same way.
- **If this cannot be made safe in testing, stop and report** rather than ship it: the fallback is
  a date kept only inside the sandbox helper, with the calendar showing the campaign's date.
  That is a worse test and would be Dustin's call.

### 4. The copies, reset and the setup macro

A new managed macro "Sandbox setup" replaces "Tutorial setup" (retire the old one the way the
repo CLAUDE.md says: out of `macros.json`, deploy, then delete it in Foundry).

- **Copies:** one "<PC> (Tutorial)" copy per PC in the party, found through `party.js` (a
  character owned by a player login, or named in "PC played from the GM login"), plus Lambert
  (R2-3). Each copy keeps its real sheet's owner. No practice XP, no extra purse: a copy is the
  real sheet as it stands.
- **`reset` (any player may order it; the DM runs it):** copies match the real sheets again
  (items, XP, Wounds, Fortune, Corruption, conditions); every token that is not a PC or one of
  the hub's standing people leaves the six fixed maps; doors, lights and hidden tokens on them
  go back to their start; the sandbox helper journal, cards, handouts, recaps and
  `sandbox-log.md` go back to the stocked start; the sandbox date goes back to its start. Places
  made on request are kept (the same name gives the same map) with their tokens removed.
- **Rebuild (the macro, run by a build or the main Claude, never in play):** deletes and
  recreates everything flagged as the sandbox's, as the tutorial macro does today.
- Reset and rebuild never touch a real PC, a campaign scene, or anything not flagged as the
  sandbox's. Each prints what it changed.

### 5. The maps (R2-4)

Delete the two tutorial scenes with their NPCs and horses (R2-1) after the world backup. Move
the map image files (`Data\worlds\malus\maps\tutorial-v3`) into that backup folder; take the
`tutorial-v3` entry out of `tools/deploy-map.json` and the wall data out of `foundry-assets/`;
`git rm` the tutorial build scripts in `dm-kit\foundry\` (`build-tutorial.js`,
`draw-tutorial-*.py`, `fa-fetch-tutorial.py`, `tutorial-dress.js`). Git holds them all.

Six fixed maps, all flagged as sandbox scenes, in a scene folder "Sandbox":

1. **The hub:** the ready map `seven-rays-inn` (a walled roadside inn: taproom, kitchen, stable
   yard, smithy), copied under an invented, plain name. The catalogue has no ready village map,
   so the inn is the hub and its inside comes with it. It gets: the innkeeper, the smith, a
   pedlar whose token is an Item Piles merchant (as Hedda was), one person for hire from the DM
   Helper's `place` roll, a notice board (a prop with a handout behind it), one locked door, one
   dark cellar or store room, horses in the stalls.
2. **The village street:** `make` kind `village`, land reikland. For chases, crowds and a town
   map with pins.
3. **The cave:** `make` kind `cave`, natural.
4. **The old hold:** `make` kind `dungeon`, `by: "dwarf"`, `now: "goblin"` (traces only).
5. **The high road:** `make` kind `pass` or `hills`: a road, cliffs, boulders, long grass. For
   ambushes, climbing and bows at range.
6. **The Journey map:** the Reikland region map with the sandbox's own party marker.

Names of places are invented and plain, with nothing taken from a book the players may later
play. Look at each made map with `get-scene-image` before it is kept; make it again under
another name if it came out poor.

### 6. The stocked start (R2-6)

So slow systems can be tried on the first night, the start state holds:

- one hireling employed by the first PC, payday two days off;
- two offstage clocks (one on dice pace, one with dated steps), each with traces to find;
- one debt and one promise in the ledger, one of them dated inside the week;
- three NPC cards (two met, one not yet), so "People you've met" has pages;
- one handout on the notice board and one visible threat clock;
- a few watches on the hub (the cellar door, the hidden token).

It is written as data (`sandbox\start\*.json` and the card files), not buried in code, so reset
and the run-through read the same thing. All of it is generic and invented; none of it names the
campaign's people.

### 7. The DM's instructions

- `dm-kit\sandbox\SANDBOX.md` replaces `tutorial\TUTORIAL.md` (`git rm` the old file). The
  bridge's `TUTORIAL_PROMPT` becomes a sandbox prompt that points at it and keeps Rule Zero in
  full. Aim for under 8 KB. It says:
  - This is the test sandbox. Run it exactly as the campaign guide (`CLAUDE.md`) says, so that
    a test shows the real thing. The differences are only the ones below.
  - **No plot and no routine:** never read `campaign-arc.md`; never write `campaign-log.md`,
    `npcs\`, or `handouts\`; your record is `sandbox\sandbox-log.md`. No session zero. The
    before-session and after-session routines run only when someone asks to test them.
  - **Test orders (any player):** an out-of-character instruction about the state of the game is
    an order. Do it at once with the tools, answer in one `> ` line with what was done, and carry
    on. An order may place any foe from the owned bestiaries in any number, change any sandbox
    actor or copy, move the sandbox date, set weather, light and time of day, start or end a
    fight, or reset. An order never touches a real PC, a campaign scene or record, a world
    setting, a module, or the optional rules; say so and offer the nearest thing that is allowed.
  - **Run a named test:** read `sandbox\tests.md`, set up that one test, say in one `> ` line
    what to do and what should happen, then play it.
  - **Say what failed:** when a tool errors, a call does nothing or you cannot do what was asked,
    say so plainly in a `> ` line and do not cover it with narration. Here a failure found is the
    point.
  - **The bug command:** at the start of each sitting say once that the Bug button or `/bug` saves
    a report. Never argue with a report.
  - **Teach only when asked** (R2-2).
  - **Deaths and XP are real until reset.** "Restore <PC>" is an order like any other.
  - Rule Zero, owned books only, the Table agreement and truthfulness hold without change.
- `dm-kit\sandbox\tests.md`: one short entry per test card line (what to set up, the calls, what
  to check). Read on demand, never loaded whole.
- `dm-kit\CLAUDE.md`: the section "The tutorial is separate" becomes "The sandbox is separate"
  (same meaning: in the campaign, ignore all of it). No other change to the campaign guide.
  **Another thread ("Fix DM rebuilding the tutorial map") is changing how the DM improvises
  tokens and rebuilds maps: pull first and re-read the guide before editing.**
- Panel words: "Talk to the DM: Sandbox", "Let's begin the sandbox.", the OOC name "The DM
  (Sandbox)". `README.md` and the repo `CLAUDE.md` say "sandbox" where they say "tutorial".

### 8. The test card (R2-5)

A journal "Sandbox test card" every player can open, in the "Sandbox" folder. First line: how to
report a bug. Then one page per group; each line is a thing to try, the words to say, and what
should happen. The DM marks a line "tried <date>" when it runs that test and "bug" when a report
is filed during it (kept in `sandbox\sandbox-log.md`, shown on the card), so "what's left to
test?" has an answer.

- **Places:** a ready map; a made dungeon, cave, village, camp and ground with cliffs; props;
  doors (open, locked, forced); lights put out and relit; hidden tokens revealed; carried light
  in the dark; the Journey map and a town map with pins.
- **Rolls:** gold Roll buttons and difficulty; opposed and extended tests; world dice given to a
  player; Fortune and Resolve; a Dark Deal; whispers and hidden rolls; the options note under a
  failed roll.
- **Fights:** melee, bows, shields, criticals, Bleeding, outnumbering, Surprise, Fear,
  surrender and flight, mounted, death and Fate, the combat banners and turn cards.
- **Magic and the dark:** a spell, channelling, a miscast, a miracle, Corruption up to the
  mutation test, an infected wound.
- **People:** NPC cards and "People you've met"; NPC voices; a line in a language one PC lacks;
  finding and hiring a hireling; payday, danger pay, late pay; shopping and haggling.
- **Time and travel:** passing time; an offstage clock's trace found; a threat clock; the daily
  travel check and travel Stages; weather and its effects on a scene; a chase; downtime and
  income; a pub game.
- **Records:** the party ledger; a handout for one PC and for all; a recap; "Places you know";
  XP and an advance; the scribe's notes.
- **Table:** the rules clerk; OOC chat; a huddle and a break; an alert from a watch; the quiet
  nudge; a scene soundscape; YouTube music; the narrator voice; a title card.
- **Not set up yet** (listed so nobody reports them): the ElevenLabs voice and Suno music.

### 9. The bug command

Works in every mode, sandbox and campaign, and never costs a DM turn.

- **In the game, clearly** (Dustin's instruction): a **Bug** button on the Talk to the DM panel
  next to Rules, with a hover line "Report something that went wrong"; `/bug <text>` in Foundry
  chat (as `/rules`); the first line of the test card; the DM says it once at the start of each
  sandbox sitting. The reporter gets a private "Bug saved (#12)" line.
- **What is saved:** `dm-kit\sandbox\findings\<real date>.md`, one entry per report: number, local
  time, who and which PC, mode, scene, the text, the name of the newest action log file with the
  line count at that moment, and up to ten of its latest fact lines (tests, doors, tokens,
  combat; never chat lines, whispers or the DM's replies).
- **Tool errors:** in sandbox mode the bridge adds an entry by itself when a DM tool call comes
  back as an error (the tool, the error's first line). Code does this, not the DM's memory.
- The folder is ordinary markdown inside the DM kit, so the sync job commits it and a cloud
  thread can read it. Check `tools/check-commit.sh` lets it through; a finding never holds book
  text or a key.
- A thread that fixes a finding marks it in the file (`fixed <date>, <commit>`).

## What to build (build 2): the automatic run-through

A managed GM macro "Sandbox check" plus a bridge part, in the pattern of "Check Malus".

- Refuses while any player who is not a GM is logged in, or while the active scene is a campaign
  scene with players on it. Runs in the sandbox space only (`space: "sandbox"` on every call).
- Resets the sandbox, then fires each tool once and checks the result, not just the absence of
  an error: every DM Helper action, every Scene Maker action (one ready map, one made place of
  each kind family), the DM Tools actions, doors, lights and token hiding on the hub, a handout
  round trip to a journal, a whisper round trip, the people journal, a recap file, the soundscape
  and YouTube macros' status, the bridge's own endpoints, the bug command, and the date parking
  both ways.
- One optional step, off by default because it spends a DM turn: send the sandbox DM one line
  and check that a reply comes back.
- Resets again at the end, and proves the campaign was not touched: the campaign helper journal,
  the campaign date and the real PCs are compared before and after.
- Shows a green and red page like Check Malus and writes `panel\logs\sandbox-check-last.json`.
  A red line is written to the findings file too.

## Out of scope

- Any new game feature, rule or tool. The sandbox shows what exists; what is missing becomes a
  finding.
- A separate Foundry world, a third panel mode, spare test characters.
- Changing the campaign guide beyond the one section named above, or any optional rule.
- New drawn art where a pre-made piece exists.
- Fixing what the sandbox finds. Findings go to their own threads.

## What it touches, and the order to build in

Only with no player in the game (workflow rule 4). Before anything: `git status` clean and
commit what is there, create `%LOCALAPPDATA%\MalusRepoSync\PAUSE`, back up the world to
`Backups\pre-sandbox-<date>`. Delete the PAUSE file when done.

1. **Bridge** (`dm-kit\panel\bridge.py`, `npc_cards.py`, `local-config.json`, tests beside them):
   the space for cards, handouts, whispers, clock line and scribe; the sandbox prompt; one model;
   `/bug`; tool-error findings.
2. **DM Helper** (`dm-kit\foundry\dm-helper.js`): the space picks the journal and the player
   journals; `reset`; the PCs it means.
3. **Scene Maker** (`scene-maker.js`, `scene-maker-dungeon.js` if needed): the space picks
   folders, the Journey scene, the PCs placed, and flags new scenes.
4. **Narrator module** (`panel.js`, `watch.js`, `upkeep.js`, `whispers.js`, `options.js`,
   `handouts.js`, `people.js`): mode-aware throughout; the date parking; the Bug button and `/bug`.
5. **Macros** (`foundry-macros/`, `macros.json`): "Sandbox setup" in, "Tutorial setup" retired.
6. **The Foundry world:** the tutorial scenes and NPCs out, the six maps, copies, stocked start,
   test card in.
7. **DM kit documents:** `sandbox\SANDBOX.md`, `sandbox\tests.md`, the stocked start files, the
   one section of `CLAUDE.md`; `tutorial\` and the tutorial scripts removed.
8. **Repo:** `tools/deploy-map.json`, `foundry-assets/`, `README.md`, `CLAUDE.md`, Check Malus.
9. Build 2 after build 1 has been played once.

Search the code for `tutorial` and for `"campaign"` before calling step 1 to 4 done: every hit
is either made space-aware or left on purpose with a comment saying why.

## How to check it worked (for real, on the PC, no game running)

Build 1:

1. **Nothing leaks.** Record the campaign's date, the "DM Helper" journal's flags, the real PCs'
   sheets, `campaign-log.md`, `npcs\` and `handouts\`. In the sandbox: pass a week, tick a clock,
   pay a wage, add a ledger entry, write a card, a handout and a recap, wound and reward a copy,
   make a place. Switch back to a campaign scene. Every recorded thing is unchanged, the date
   is the campaign's own, and no upkeep line reached the campaign DM.
2. **The date survives a crash.** With a sandbox scene active, close Foundry without leaving.
   Start it again and activate a campaign scene: the campaign's date is back. Check Malus is
   green.
3. **The panel follows the maps.** On the hub the header says Sandbox. Make a new place from the
   sandbox: the panel stays on the sandbox conversation there. On a campaign scene it is the
   campaign's.
4. **The campaign is blind to it.** From a campaign scene, `status`, `places`, `accounts list`
   and "People you've met" show nothing of the sandbox, and the reverse.
5. **Test orders.** As a player login: "put six goblins by the gate", "set my Wounds to 2", "skip
   to payday", "make it night and raining", "reset". Each is done, answered in one `> ` line, and
   reset returns the stocked start and sheets that match the real ones.
6. **A named test.** "run the chase test": the DM sets it up from `sandbox\tests.md` and it plays.
7. **Each formerly campaign-only feature works in the sandbox:** a private whisper both ways, the
   options note under a failed roll, an NPC card handed to the DM, scribe notes written, a recap
   in "Sandbox recaps", a handout to one copy's player.
8. **The bug command.** The button, `/bug` and a forced tool error each add an entry to
   `sandbox\findings\<date>.md` with the right time, scene and reporter; the reporter sees "Bug
   saved"; the DM got no turn; in a campaign scene the button works too. The sync job commits
   the file.
9. **The old tutorial is gone** from Foundry (scenes, NPCs, macro), the lesson journal is still
   readable, `tools\deploy.ps1 -Check` is clean, and the panel tests pass.
10. **A short real sitting:** ten minutes on the hub with the voice on: a fight, a shop visit and
    a move to a made place, with a player login beside the GM window.

Build 2: the run-through is green on a fresh sandbox; break one thing on purpose (rename a
macro) and it goes red on that line only; the before-and-after comparison of the campaign passes.

The reply that closes each build says what was checked. Lasting facts then go to project memory.
