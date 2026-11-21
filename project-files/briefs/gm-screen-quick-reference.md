# Brief: the DM reads the GM screen's panels as a quick reference

Status: DESIGNED and BUILT in one thread, 2026-11-19 ("Have the DM use the GM screen"). Small
enough that the coordinator's note let the build stay in the design thread. The build's results
are at the end.

Dustin, 2026-11-19: "dm should use the gm screen". Asked four questions, he answered: it is the
official screen ("1. yes"); the panels are "just a quick reference" (2); made-up NPCs come from the
screen's tables "no not always" (3). Question 4 (players get the screen too) got no answer, so
nothing changes for players.

## Goal

The DM can look up a number on the official WFRP4e GM screen in one short search, the way a GM
at a table glances at the screen, without searching a whole rulebook for it.

## Facts

- The screen is in Malus already: scene "GM Screen", from the Core module (`wfrp4e-core` 8.0.1).
  It is one picture, `modules/wfrp4e-core/art/gm/gm-screen.webp` (10205 x 3319), so the DM could
  never read it. No "GM Screen" add-on module is installed and none is wanted.
- The screen's 32-page booklet ("The Gamemaster's Guide") is `books/wfrp_gmscreen.txt`. The DM
  reads it and cites it already. The panels are not in that text.
- The booklet's roll tables are in the Core module's roll tables and the DM Helper draws from them
  already: `spark` with `kind: "npc"` (Character Trait, Motivation, Quirk, Ambition), `"tavern"`
  and `"job"`. The DM's guide offers `spark` for a flat scene or a quick local. That is "not
  always", so answer 3 needs no change.
- Hirelings (asked the same evening): `place` rolls each one on the Up in Arms roll tables
  Hireling Templates, Physical Quirks, Work Ethic and Personality Quirks (`rollHireling` in
  `dm-kit/foundry/dm-helper.js`). A world copy of a table wins over the module's. No change.
- Panels on the screen, with the Core page each one prints: Common Names of the Old World;
  Master Skill List (118); Difficulty (153); Opposed Tests (153); Success Levels (152); Talents &
  Tests (132); Ranges (297); Advantage (164); Fate (170); Fortune (170); Resilience (171); Resolve
  (171); Hit Locations (159); Assistance (155); Character Trait, Motivation & Quirk Table;
  Psychology (190); Coinage (288); Income (52); Selling (291); Availability (290); Common Items;
  Awarding XP by Performance (264); Gaining XP from Ambitions (41); Completing a Career (48);
  Advancement Costs (47); Movement (164); Travel (262); Conditions and Common Conditions (167);
  Creature Size (341); Weapons & Shields (294); Armour (300).

## Decisions

1. The panels become one text file, `books/wfrp_gmscreen_panels.txt`, beside the booklet's text.
   It is book text, so it stays out of the repo (`dm-kit/books/` is ignored): it lives in the DM's
   `books` folder on the PC and in the project's book library (`wfrp-library/text/`).
2. One section per panel, headed `## <panel title> (Core p. N)`, tables as plain rows, so one
   Grep for the heading finds it.
3. It is read off the picture and then checked, number by number, against the Core text and the
   errata. Where the screen and the errata differ, the file gives the errata's value and says so.
   Its first lines say that it is a quick reference: the book, the errata and Dustin's table
   choices in the DM's guide win over it.
4. The DM's guide gets a few lines under "Rules sources": what the file is, that it is for a
   quick number at the table, how to search it, and that it is never read whole at the start of
   a session. `digests/library-index.md` gets a row.
5. Nothing else changes: NPC and hireling tables as they are, dice open, the rules clerk and the
   players untouched, the "GM Screen" scene left alone and never shown.

## Out of scope

A "GM Screen" add-on module. Hidden rolls. Showing the screen to players. A rule that made-up
NPCs must come from the tables. The rules clerk's library. Any change to the Foundry world.

## What it touches

- `dm-kit/CLAUDE.md` ("Rules sources"), `dm-kit/digests/library-index.md`.
- New, outside the repo: `books/wfrp_gmscreen_panels.txt` on the PC and in the book library.
- New test: `dm-kit/build-test/gm-screen/test-screen.mjs`.

## How to check it worked

1. Cloud: the file's tables compared with the Core text and the errata; differences listed in the
   build results below.
2. Cloud: `node --check` on the test script; the commit hook passes (no book text in the repo).
3. PC step: `node dm-kit/build-test/gm-screen/test-screen.mjs`. It checks that the file is in the
   DM's `books` folder with every panel heading, then runs one real DM turn in a fresh
   conversation (the DM's model, read-only tools, the campaign conversation untouched) that asks
   for two numbers from the screen. It passes when the DM searched the panels file and gave both
   numbers right.

## Build results (2026-11-19, in the cloud)

- The file has 32 sections, about 25 KB. Read off 23 crops of the picture at full size.
- Compared with the Core text and the errata: the weapons and armour tables row by row; the XP,
  advancement, income, coinage, availability, common items and travel tables; the difficulty,
  range and hit location numbers. The prose panels (Advantage, Psychology, the Conditions) are
  the screen's own summaries and were not compared word for word.
- The screen has five misprints. The file gives the book's value and marks each line
  `[screen: ...]`: Awarding XP (Session, Great and Campaign, Poor are swapped: the book has 125
  and 150); Great Axe (Impale printed for Impact); Longbow (Precise added); Bracers ("Arms, Body"
  for Arms); three prices turned into dates (18-Feb, 02-Jun, 10-Jun for 18/2, 2/6, 10/6).
- One errata change is not on the screen and is noted in the file: Unconscious (Core p. 169).
- The file is in the project's book library and was copied into the DM's `books` folder on the PC
  with the folder tools (a book text, not a repo file).
- The test ran whole in the cloud against the real DM instructions on the DM's model: the DM made
  one Grep on the panels file and answered "5d per mile" and "1 GC 2/6, Scarce", citing Core
  pp. 262, 294 and 290. It called no other tool than Read and Grep.
- `dm-kit/CLAUDE.md` grew by about 1 KB.
- PC step: see the thread's reply for the result.

## The player side (added 2026-11-19, the same thread)

Dustin, after the quick reference passed: "put the dm player side screen in to mimic a real dm
behind it". Read as: when no map is on the table, the players see the painting on the players'
side of the screen, as if they sat across from the DM. He was also offered a strip of the painting
along every player's window at all times (a decision card, 2026-11-19); the scene below is the
recommended option and was built while the card was open. His answer is in project memory
(`gm-screen.md`).

### Facts

- The players' side is `modules/wfrp4e-core/art/other/gm-screen.webp`, 4560 x 1607, in the Core
  module he owns. No scene used it.
- Switching the active scene resets the ambience to the new scene's own (`soundscape.js`,
  `updateScene`), ends a story music cue, and decides which table is in play: a scene with the
  flag `world.tutorial` is the sandbox, every other scene the campaign (`space.js`).

### Decisions

1. One new scene, "GM Screen (player side)", shown in the scene bar as "The table": the painting
   as its background at its own size, gridless, no padding, no tokens, walls, fog or token vision,
   no sound of its own. Made by a world change file; never activated by a build.
2. The DM puts it up with `switch-scene`: when the session opens before the first map, when a
   place is played in words and the map still up no longer shows where the party is, and for a
   break or the end of the night. Never during a fight, never with a token on it, never in the
   sandbox.
3. Straight after the switch the DM plays the mood of the place it is narrating
   (`soundscape`, `op: "play"`), because the switch resets the sound.
4. The Core module's scene "GM Screen" (the rules side) is left as it is and the players are
   never switched to it. Dustin can open it in his own window while the players stay on the
   painting.
5. No code in the players' windows and no change to the narrator module.

### What it touches

- `world-changes/2026-11-20-gm-screen-player-side.json` (one `scene.create`).
- `dm-kit/CLAUDE.md` ("Using Foundry", one bullet; "No dead air", a few words);
  `dm-kit/foundry/doors-and-lights.md` (the list of scenes with no doors or lights).
- Tests: `dm-kit/build-test/gm-screen/test-player-side.mjs`; `dm-turn.mjs` is the DM-turn part
  both tests share.

### How to check it worked

1. Cloud: `node tools/world-change.mjs lint` on the file; `node --check` on the scripts; one
   rehearsal of the DM turn.
2. PC step: `node tools/world-change.mjs run world-changes/2026-11-20-gm-screen-player-side.json`,
   then `node dm-kit/build-test/gm-screen/test-player-side.mjs`. The test reads the scene back,
   loads its picture in a Foundry window and measures it, and asks the DM in a fresh read-only
   turn what it puts on the players' screens for a place played in words. It activates nothing.
3. Dustin's eyes: the first time the DM puts it up in play, or his own click on "The table" in
   the scene bar.

### Build results (2026-11-19, in the cloud)

- The change file passes `lint`. The DM-turn rehearsal on the DM's model answered: a title card,
  then `switch-scene` to "GM Screen (player side)" ("It is not 'GM Screen', the rules side. I put
  no token on it"), then `soundscape` `op: "play"` "straight after the switch because a scene
  switch resets the sound".
- PC step, first try (b794381): the rehearsal refused the scene before anything was written.
  Foundry v14 keeps a scene's background and background colour on its level, not on the scene.
  Fixed at eba3dd0: the background is set through `levels` in the `scene.create` data.
- PC step, second try (eba3dd0), 2026-11-19 10:27 PM ET: the scene was made (world backup
  `Backups\malus-world-change\malus-20261120-032710`) and both of the file's checks passed. The
  test passed every check but one: the picture loads at 4560 x 1607, one level, gridless, no
  padding, nothing on it, "The table" in the scene bar, a campaign scene, no sound of its own, not
  active; and the DM's real turn answered title card, `switch-scene` to "GM Screen (player side)",
  then `soundscape` `op: "play"`. The failed check was the fog setting: v14 has `fog.mode` in
  place of `fog.exploration`, so the file's `fog` field was ignored and fog kept its default.
  That setting does nothing here, because fog of war only works with token vision and the scene
  has token vision off. The test now checks token vision and only reports the fog setting; the
  change file stays as it ran.
- For the next scene made by a change file: background and colour go in `levels`; leave
  `fog.exploration` out.

## The updated GM screen (added 2026-11-21, thread "Use the updated GM screen as quick reference")

Dustin, 2026-11-20: "and an updated gm screen", with his Drive folder; 2026-11-21: "recc" to make
it the DM's quick reference after a check against his optional rules and owned books.

### Facts

- The updated screen is a fan-made PDF (`updated-WFRP4-GM-screen-v1.pdf`, February 2024, six
  pages, in Dustin's Drive): injuries, healing, Corruption, every Condition, Psychology, Size,
  magic, weapon, armour and item Qualities and Flaws, and about 120 Creature Traits, some from
  books Dustin does not own. It has no prices, XP, weapon or armour tables.
- Its text is book text, so it stays out of the repo like the official screen's panels.

### Decisions (the reading taken; Dustin can say otherwise)

- Merge, don't replace: its panels go into the same file, `books/wfrp_gmscreen_panels.txt`, so
  the DM's instructions, the test and the clerk's habit keep one name. The official screen's
  tables stay.
- Set to this table's optional rules: Up in Arms criticals, Bleeding and Shields; Winds of Magic
  casting, Channelling, Overcasting and Malignant Influences; no Group Advantage (its panel and
  Advantage spends are left out).
- Only owned books: entries from books Dustin doesn't own are left out and listed in the file's
  last section, "Left out of this file". Owned module traits whose Foundry text holds only
  journals (Enemy in Shadows, Burrow, Mark of Khorne) are pointed at `search-compendium`.
- Where a screen differs from the book, the entry gives the book's text and a `[screen: ...]` or
  `[updated screen: ...]` line says what the screen printed. The fan screen's 3 x WP Channelling
  cap is its own house rule and is not used.
- Each entry starts its line with its name and book page, so the DM greps one entry
  (`grep -n -A6 "^Bleeding" books/wfrp_gmscreen_panels.txt`) instead of reading the file.

### What it touches

- The DM's books folder on the PC (`J:\warhammer fantasy roleplay\Malus DM\books\`), off the
  repo: `wfrp_gmscreen_panels.txt`, 24.6 KB to 73.9 KB, 32 to 48 panels. Copy in the project
  library `wfrp-library/text/`; the 2026-11-19 version in `wfrp-library/text/old/`.
- `dm-kit/CLAUDE.md` ("Rules sources", the GM screen bullet), `dm-kit/digests/library-index.md`
  (its row), `dm-kit/build-test/gm-screen/test-screen.mjs` (48 headings, seven key entries, no
  Group Advantage panel, and a new DM-turn question on Up in Arms criticals and Bleeding).

### How to check it worked

1. Cloud: the test against a copy of the new file.
2. PC step: `node dm-kit/build-test/gm-screen/test-screen.mjs` in the clone. It checks the file
   in the DM's books folder and runs one real read-only DM turn on the DM's model: an orc already
   on 0 Wounds hit for 3 more Wounds (+30 to the Critical Damage roll), and a PC awake on 0 Wounds
   with two Bleeding (a Challenging (+0) Endurance Test at the end of the turn or Unconscious).

### Build results (2026-11-21)

- Checked against the Core Rulebook, the errata, Up in Arms, the Death on the Reik, Empire in
  Ruins, Power Behind the Throne and Horned Rat Companions, Empire in Ruins, and the Winds of
  Magic, Sea of Claws and Imperial Zoo module texts on the PC. The misprints found are listed in
  the file's header (both screens).
- Cloud run of the test against the new file: every check passed; the DM's real turn made one
  Grep on the file and answered +30 and the Challenging (+0) Endurance Test or Unconscious, with
  the 10% per Bleeding death chance once unconscious.
- The new file was copied to the DM's books folder on the PC on 2026-11-21 (no game running;
  the bridge's log was 14 hours quiet).
- PC step PASSED, 2026-11-20 about 10:35 PM ET (03:35 UTC on the 21st), at eb879fd (memory mirror b381db2 on top):
  game off; sync merged it (yellow only because Foundry was closed, so a macro deploy waits for the
  next sync with Foundry up; this build has no macro); deploy check clean; `test-screen.mjs` every
  check passed, exit 0. The DM's real turn on the DM's model made one Grep on the file and
  answered +30 to the Critical Damage roll, and a Challenging (+0) Endurance Test at the end of
  the turn or Unconscious, with the 10% per Bleeding death chance once unconscious.
