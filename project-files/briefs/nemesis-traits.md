# Brief: nemesis traits for Orc and Goblin leaders

Status: BUILD 1 LIVE, PC step PASSED 2026-12-16 at 631e719 (49 checks, `dm-kit/build-test/nemesis/test-nemesis.mjs`); BUILD 2 LIVE, PC step PASSED 2026-12-16 at f8df89f (34 checks, `dm-kit/build-test/nemesis/test-fortune.mjs`): `> Do: luck <leader>, reroll | sl | act`; Fortune is counted by session, so nothing is reset; a held hit is let go by the end of the DM's one reply (the luck line must be in it), 5 minutes with no reply. Departures in Build 1: the rolls are kept in the record on the GM-only DM Helper journal, not in the action log; a token is the leader by his name, his card or a linked sheet (a shared stat block is not him); code holds no book list (the DM gives Skarsnik's or Gorfang's as `traits:`). Was: READY TO BUILD. Dustin answered "recc" to all seven round 1 questions
(2026-12-04, 4:49 AM ET), so every answer under "Decisions" is his decision: do not re-ask.
Spec issue: #98. Queued at the end of the build queue (decision 7), after the rolled character
for recurring NPCs (#96).
Thread: "Give greenskin leaders nemesis traits" (design, Fable, 2026-12-04).
Asked by Dustin 2026-12-04: "theres a nemesis system in tribes and tribulations", then "make sure
the dm uses that for important greenskin leaders".
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9). Two builds, below.
A stopgap is live since 586e875 (2026-12-04): `dm-kit/digests/tables-index.md` and
`dm-kit/digests/wfrp4e-tribes-digest.md` tell the DM to roll the traits by hand and keep the three
effects on the NPC card; it took his answers 1 to 3 in on the same day. Build 1 replaces that text.

## Goal

Tribes and Tribulations has a rule for making an Orc or Goblin chieftain a nemesis: three traits
(Cunning, Brutality, Ambition) rolled on three d10 tables, each with an effect in play. Today the DM
can roll those tables, but nothing makes it do so, nothing keeps the result, and the three effects
are not tracked. This build makes the roll a habit code carries: every important greenskin leader
gets traits when the DM makes them, code keeps them hidden beside the leader, and code keeps the
count for the three effects (the asset, the Luck, the week free of Animosity).

Generic: nothing in the code knows a campaign, a tribe, a place or a PC. Book rules only: no trait,
effect or number the book does not give.

## What the books say

- **Tribes and Tribulations, journal "Orc and Goblin Nemeses", page "Predictable Foes?"** (text:
  `books/foundry_wfrp4e-tribes.txt`). Roll 1d10 on each of the three columns of the Nemesis Traits
  table for a particular Orc or Goblin chieftain. "A Cunning Trait should provide him with an asset
  to be used. Achieving an important step towards an Ambition Trait should provide a single level
  of the Luck Talent. A satisfying application of his Brutality Trait means his forces are immune
  to the effects of Animosity for a week." Combined Traits: a particularly successful or eccentric
  chieftain may have several; the GM may keep rolling for, or choosing, traits. The book lists the
  traits of two of its own: Skarsnik (Cunning: Preferred Enemy, Bodyguard, Fortifier, Vassals,
  Council, Scapegoats, Sly; Brutality: Sadistic, Besieger, Horror; Ambition: Consolidation,
  Alliance, Legacy) and Gorfang Rotgut (Cunning: Preferred Enemy, Fortifier; Brutality: Sadistic,
  Besieger, Horror; Ambition: Complacency, Revenge).
- **Tribes, page "Orc and Goblin Animosity".** When the Characters contrive a squabble, the group's
  leader makes a Challenging (+0) Leadership Test; on a fail, roll on the Orc and Goblin Animosity
  table. Not with clear danger at hand, a Hated or feared Character near, or a Black Orc leading.
- **Core p. 140, Luck.** Max: Fellowship Bonus. Maximum Fortune points equal Fate plus the times
  Luck was taken. An NPC has no Fate, so its Fortune is its Luck.
- **Core pp. 170-171, Fortune.** Reroll a failed Test; or add +1 SL to a Test after it is rolled;
  or at the start of a Round choose when to act. All Fortune comes back at the start of a session.
  "The GM may also want to apply Fate and Resilience to noteworthy NPCs, like a necromantic
  nemesis" (p. 170): allowed, not required.
- **Core p. 164.** Subduing a party nemesis may give +2 Advantage. Already the DM's by hand.

## The tables in the world (read on the PC, 2026-12-04, game off)

Three world roll tables, folder "Tribes & Tribulations", each 1d10, wfrp4e key
`orc-goblin-nemesis-traits` with a column flag:

| Table | id | column | results |
| --- | --- | --- | --- |
| Orc and Goblin Nemesis Traits — Cunning | `sJFVjKvzS2D5yclJ` | `cunning` | 1-3 Unimaginative, 4 Preferred Enemy, 5 Bodyguard, 6 Fortifier, 7 Vassals, 8 Council, 9 Scapegoats, 10 Sly |
| Orc and Goblin Nemesis Traits — Brutality | `12nZfDxGRQrNl1tS` | `brutality` | 1-3 Thuggish, 4 Sadistic, 5 Challenger, 6 Raider, 7 Besieger, 8 Pillager, 9 Boaster, 10 Horror |
| Orc and Goblin Nemesis Traits — Ambition | `UcuymHRGIe9gvckb` | `ambition` | 1-3 Waaagh!, 4 Consolidation, 5 Alliance, 6 Revenge, 7 Complacency, 8 Independence, 9 Legacy, 10 Blasphemy |

- Each table has 8 results; 1-3 is one result of weight 3 (the plain leader).
- A result's `name` is empty. The whole entry is HTML in `description`, the trait's name first:
  `<p><b>Name:</b> text</p>`. Code takes the name from the bold part and never matches on the rest
  (the stored text has spelling slips).
- The three tables were duplicated from one another, so **they share the same 8 result ids**. Key
  a result by table id plus result id, never by result id alone. Find the tables by their wfrp4e
  key and column flag, with the name as the fallback; the ids above are this world's.
- "Orc and Goblin Animosity": id `pKedC3EkqX9TMwpX`, key `orc-goblin-animosity`, 6 results (Jibes,
  Brawl, Bullying, Scapegoat, Mutiny, Fight), names in `<strong>Name.</strong>`.
- The entries' text is the book's: it stays in the world. Nothing in the repo copies it. Code reads
  it from the table when the DM asks to see a trait.

## What is already there (so nothing is built twice)

- **The `table` action** (GM guide reread, #87, live): `table {name: "Orc and Goblin Nemesis
  Traits", all: true}` draws one from each column and changes nothing. `rollOn`, `tableCatalog`,
  `resultText` in `dm-kit/foundry/dm-helper.js` already read these tables, the empty-name results
  included (`tools/test/dm-helper-table.test.mjs` has a Brutality case).
- **Offstage clocks** (`offstage`, `dmHelperClocks` on the DM Helper journal): hidden plans with
  steps, traces, paces, `found`, `setback`. `reach()` runs when a step is reached; `pass` and the
  digest report it. This is where an Ambition runs.
- **NPC cards** (`dm-kit/npcs/<slug>.md`, `panel/npc_cards.py`, `panel/notes.py`): the DM's lasting
  record of a named NPC, handed to the DM when a prompt names them. `notes.py set_meta` already
  sets frontmatter lines by code (`meet`).
- **NPC state** (#24): doing, next and tripwires on the token; `people` remembers named people who
  left a map. Traits are not a token's state (a leader has traits before he has a token, and on
  every map), so they do not go on the token.
- **The stopgap** (586e875): the two digests' text. Build 1 rewrites it to name the action.
- **Tests by code #90 Build 1** (queued): the `roll` action rolls an NPC's test that is not an
  attack; Fortune is reset by code at session start. Build 2 here plugs into both.
- **Roll quirks for recurring NPCs** (design thread of 2026-12-04, brief
  `project-files/briefs/npc-quirks.md` when written): code rolls a character for an NPC who gets a
  card. The seam agreed between the two threads is under "The card and the other roller".

## Decisions

### Dustin's answers, round 1 (asked 2026-12-04 4:35 AM ET; "recc" to all seven, 4:49 AM ET)

1. **Who gets traits:** every Orc, Goblin or Hobgoblin leader, of any kind, that the DM
   names and means to keep as a foe: a tribe's chief, warlord or head shaman. A nameless boss met in
   one fight gets none. Ogres and Trolls get none.
2. **How many:** one roll on each of the three columns. A Warlord gets a second roll on
   each. More than that only where a book lists them.
3. **Book leaders:** Skarsnik and Gorfang keep the book's lists. Any other leader a book
   names gets the traits the book's own text supports, picked by the DM, and a roll on each column
   the book is silent on.
4. **Who sees them:** rolled by code when the leader is made, hidden from every player,
   Dustin included. The party learns them in play.
5. **Ambition and Luck:** the Ambition runs as a hidden offstage clock of 3 or 4 steps,
   each with a trace the party can find and stop. Each step that completes gives +1 Luck, up to the
   talent's own maximum (Fellowship Bonus). Each Luck is one Fortune point a session, spent in the
   open.
6. **No Fate points** for a greenskin nemesis. A leader killed stays dead; the tribe's
   next boss rolls fresh traits.
7. **Two builds, both at the end of the queue.** Build 1: traits, the record, the asset,
   the Ambition clock, the Luck count, the Animosity-free week, the guide. Build 2: the leader's
   Fortune spent by code in fights and tests; it needs tests by code #90 Build 1 first. (The
   question said "#90 and Psychology #91"; #91 leaves Animosity to the DM, so only #90 Build 1 is
   needed. He was told so before he answered.) The stopgap text stays until Build 1.

### Settled by earlier answers (told, not asked)

- A Cunning asset comes only from the books Dustin owns (stat blocks unchanged), and never changes
  a book fight. A fight the DM makes up is still sized by feel, with no formula (2026-11-17).
- The DM picks what an NPC does; code remembers and counts (NPC state #24, round 1 answer 2). Code
  never spends a leader's Fortune or calls an act of Brutality by itself.
- Nothing of the record reaches a player: no journal, no chat line, no player's window.
- NPCs only from a stat block (World CLI); nothing here makes an actor.

## How it works

The names below are a proposal: the build may rename them. The behaviour is the brief.

### Build 1

**The record.** One list per space on that space's DM Helper journal (flag
`world.dmHelperNemeses`; the sandbox's own journal keeps its own). One entry per leader:

- `id`, `name`, `aliases` (the tribe's or the forces' names the DM gives: "the Broken Tooth", so a
  line that names his boyz finds him), `card` (slug, when he has one), `actor` (name, when one is
  tied), `source` (book and page, or "improvised <date>"), `made` (game day), `status` (alive, dead,
  gone).
- `traits`: for each column a list of `{name, note, table, result, roll, how}`; `how` is `rolled`
  or `book`. `note` holds the DM's words in brackets ("Dwarfs" for Preferred Enemy).
- `assets`: `{trait, text, source}`, one for each Cunning trait.
- `clock`: the id of the offstage clock that runs the Ambition.
- `luck`: the level; `luckLog`: which step gave each.
- `calmUntil`: the last game day his forces are free of Animosity; `calmLog`: day and the act.
- `known`: the trait names the party has learned.

**The action**, a new DM Helper action called like the others:

    nemesis {op: "make", name, aliases?, card?, actor?, source?, rolls?, traits?}

- Rolls 1d10 on each column's world table with Foundry's dice (`rollOn`), hidden: nothing goes to
  chat, the action log has it. `rolls: 2` rolls twice a column (decision 2); a second roll that
  gives the same trait is rolled again.
- `traits: {cunning: ["Preferred Enemy (Dwarfs)", "Fortifier"], ...}` sets a column from a book
  (decision 3): each name must be one on that column's table (the bracket part is kept as the
  note), else the call is refused naming the column's traits. A column not given is rolled.
- Refuses a second `make` for a name or alias it has, and a `card` whose frontmatter already has a
  `rolled:` line other than `nemesis` (see below).
- The answer, a few lines: the traits by column (names only), then what is still to do, each as
  the call that does it: an asset for each Cunning trait, the Ambition's clock, the card. The
  guide part `guide/helper/nemesis.md` rides on this answer (`tool: ["DM Helper/nemesis"]`).

Other ops:

- `list`: one line a leader: name, traits, Luck, the calm date if it runs, what is still to do.
- `get {name}`: the full record, with each trait's own text read from the world table now.
- `asset {name, trait, asset, source}`: notes the asset. "Unimaginative" asks for none (see
  "Readings"). An asset is people, a place, a thing or knowledge; where it has numbers they are a
  stat block's from an owned book.
- `brutal {name, what}`: a satisfying use of the Brutality trait. Sets `calmUntil` to today plus
  one week of the world's calendar less a day (`weekdayNames().length`: 8 days in the Imperial
  calendar), so the week runs from the day of the act; a new act while one runs starts the week
  again. Answers with the date it ends.
- `known {name, trait}`: the party has learned this trait (`off: true` takes it back).
- `luck {name, set: N}`: for the odd case (a step undone by the story). Refused above the maximum.
- `end {name, status: "dead" | "gone", why}`: keeps the record, pauses his clock and says so. A
  successor is a new `make`.
- `forget {name}`, `clear`: a mistake, and a new campaign (named with the other new-campaign steps
  in `guide/helper/rare-actions.md`).

**The Ambition's clock.** `offstage add` takes `nemesis: "<name>"`, which ties the clock to the
leader (and is refused when he has one running). The DM writes the steps as for any clock: what he
does and the trace it leaves, from the owned book where it has a plan for him, else from the trait
and the scene. Three or four steps (decision 5); more are refused for a tied clock. When a step of a
tied clock is reached (`reach()`, by `pass` or `advance`), code adds 1 to `luck` up to the maximum
and the step's line says so: "Luck now 2 of 2". At the maximum the step still happens and the line
says the Luck stays. `setback` takes no Luck back by itself (`luck set` is there for that).
The maximum is the tied actor's Fellowship Bonus; with no actor tied it is 2 (the Core Orc and
Goblin both have Fellowship 20) until one is.

**The week free of Animosity.** While `calmUntil` runs for a living leader:

- The `table` action, asked for "Orc and Goblin Animosity", adds one line before its result:
  whose forces are free of it and until when, so the DM does not roll it for them. It still draws
  (the group in front of the party may be another tribe's).
- The day it ends, `pass` and the digest carry one line: his forces can squabble again.
- `status` gets one line while any leader is alive: "Nemeses: <name> (Luck 1; no Animosity until
  <date>)". Names and numbers only; no traits there.

**The DM is handed the traits when the leader matters.** The record's short line (traits, assets,
Luck, the calm date, what the party knows) reaches the DM:

- with his card's summary, whenever a prompt names him or one of his aliases (the bridge keeps a
  copy the helper posts after each change, as it does for adventures: `tellBridge`). No card: the
  line comes alone, with a nudge to write the card.
- on his turn sheet in a fight (one line: the trait names, Luck and Fortune left).
- in `guide/session/prep.md`: one line telling the DM to call `nemesis list` when a greenskin
  leader is in "Next up".

Nothing else carries it: not every prompt, not the digest.

**The card and the other roller** (agreed with the thread "Roll quirks for recurring NPCs",
2026-12-04). When the leader has a card, code writes two things on it through the bridge:

- the frontmatter line `rolled: nemesis`;
- one line under a `## Rolled` section: "Nemesis traits (Tribes): Cunning <names>; Brutality
  <names>; Ambition <names>". The changing numbers are not on the card; the record is the truth.

`## Rolled` is shared: each build writes only its own line there and leaves the other's. A card
with any `rolled:` line is never rolled by the other build; the quirks build never rolls for a
greenskin at all. A nemesis gets no Motivation or Ambition from `spark`: its Ambition trait is that.
Both builds need one route by which the helper has the bridge set a frontmatter line and write a
line under `## Rolled` (`panel/notes.py`, beside `set_meta`). Whichever builds first makes it; the
second reuses it. `## Rolled` is the DM's alone and never part of "Players know".

**What the DM is told (the guide).** The guide is at its cap, so:

- `dm-kit/CLAUDE.md`, "Every NPC has a reason": one clause, "a named Orc or Goblin leader you mean
  to keep gets `nemesis` first", and the Look-ups row for the DM Helper names the part. No net
  bytes: the build trims to pay for it.
- A part, `dm-kit/guide/helper/nemesis.md` (3 KB at most, first line `When: ...`), carried by the
  `nemesis` answer: who gets traits (decision 1) and when (as he is made, before the party meets
  him); a Warlord's second roll; a book leader's traits; that the traits are the GM's secret and how
  the party learns them (what his forces do, captives, rumours; then `known` and the card's
  "Players know"); what makes an asset for each Cunning trait, in our words; how to write the
  Ambition's clock; what counts as a satisfying use of Brutality (an act that fits the trait and
  that his forces see or hear of) and that `brutal` is called in the reply that tells it; that he is
  a nemesis for Core p. 164; that he has no Fate (decision 6); `end` when he dies.
- `dm-kit/digests/tables-index.md` and `wfrp4e-tribes-digest.md`: the stopgap text becomes two
  lines that name the action. `dm-kit/npcs/README.md` and `_template.md`: the `rolled:` line and
  the `## Rolled` section.

### Build 2 (after tests by code #90 Build 1)

**The leader's Fortune.** A living leader has as many Fortune points a session as his Luck. Code
refills them when #90's session-start reset runs, and the DM's line of that prompt names them.

- **Only the DM spends one**, after the roll is seen, as that leader would: `> Do: luck <leader>,
  reroll` or `> Do: luck <leader>, sl` on his latest test (an `> Attack:` of his, his defence, or
  his `roll`), or `> Do: luck <leader>, act` at the start of a Round (code counts it; the DM moves
  him with `> Combat: turn`). Code rerolls or adds the SL through the system's own test, and the
  table sees it: the new roll in the open and one chat line that he spent Fortune.
- **A lost defence.** When a leader with Fortune left loses a defence, code holds the hit, as it
  does for a PC, and the DM's next prompt says so with what it would cost. A `luck` line spends;
  any other reply lets the hit land as rolled. Nothing is held when he has none left.
- The turn sheet's line says how many are left. A spend with none left is refused.
- The guide part gains the three lines and the rule for when: the leader's own nature decides,
  never the wish to save him or the fight ("dice and deaths stand").

The probe at the start of Build 2's PC step reads how WFRP4e 10.1.2 rerolls and adds SL to an NPC's
test from code (the system's context-menu options are a character's); if it cannot, the build comes
back to the design thread before it works round it.

## Out of scope (do not build)

- Rivals who remember how they were beaten, or any nemesis rule for foes who are not Orcs or
  Goblins. Dustin has not asked for it.
- Fate or Resilience for an NPC.
- Any new trait, effect, bonus or number: the book's three effects and no more. No modifier to a
  test from a trait.
- Making actors, templates, forts or tribes by code. The asset is noted; the DM brings it into
  play with the tools it has (`cast`, `make`, `dress`).
- Rolling the Orc and Goblin Animosity rule by code (the leader's Leadership Test, then the table).
  It stays the DM's `roll` and `table`; this build only says when a leader's forces are free of it.
- The Luck talent as an item on the sheet (see "Readings").
- A nemesis in the sandbox's fixed start, or a line on the Sandbox test card. A later ask.
- Skarsnik, Gorfang or any book leader made or placed by the build. The record is made when the
  DM brings one into a campaign.

## What it touches

Build 1:
- `dm-kit/foundry/dm-helper.js`: the `nemesis` action; `offstage add` (`nemesis:`), `reach()`;
  `tableAction` (the Animosity line); `runDays`/`pass` (the day a calm week ends); `status`.
- `dm-kit/panel/`: the bridge's copy of the record and the line beside a card's summary
  (`npc_cards.py`, `bridge.py`); the card route (`notes.py`), shared with the quirks build.
- `dm-kit/voice/foundry-module/malus-narrator/npc.js`, `npc-rules.js`: the turn sheet's line.
- `dm-kit/hand/do.json`: `nemesis` ops a line may run (`brutal`, `known`, `asset`).
- `dm-kit/CLAUDE.md` (no net bytes), `dm-kit/guide/helper/nemesis.md` (new), `guide/parts.json`,
  `guide/session/prep.md`, `guide/helper/rare-actions.md`, the two digests, `npcs/README.md`,
  `npcs/_template.md`.
- `tools/test/`: tests for the pure parts. `dm-kit/build-test/nemesis/`: the PC step's script.
- It shares `dm-helper.js`, `bridge.py`, `do.json` and `dm-kit/CLAUDE.md` with other builds: one
  at a time (the build queue).

Build 2: `fight.js` (the hold and the reroll), #90's engine files and its session-start reset,
`do.js` and `do.json` (`luck`), the turn sheet, the guide part.

## How to check it worked

### In the cloud, before the push

`node --test tools/test/*.test.mjs` with new tests on a mocked world: the three tables found by key
and column; a trait's name taken from `<b>Name:</b>`; one result a column; `rolls: 2` never gives
the same trait twice; `traits:` from a book accepted and a wrong name refused; a second `make`
refused; a card with another `rolled:` line refused; a tied clock's step gives Luck and stops at
the maximum; a fifth step refused; `brutal` gives 8 days on an 8-day week and starts again on a
second act; the Animosity line appears only while a week runs; `end` pauses the clock. The panel
unit tests (`test_pages.py` holds the guide's cap and the part's size), `node --check` on each
changed script, a parse of each changed JSON file.

### The PC step, Build 1

All in the sandbox, after a world backup, with set dice where a roll decides
(`node dm-kit/build-test/nemesis/test-nemesis.mjs`), and `--cleanup` bins what it made:

1. **Probe.** The three tables and the Animosity table are found by key and column in the live
   world, each with its 8 (or 6) results and a name that parses.
2. `make` for a test leader tied to a sandbox copy of a Tribes Orc: three traits, nothing in chat,
   the action log has the rolls; a player's login sees no journal, flag or message of it.
3. `make` with `rolls: 2`: six traits, no trait twice.
4. `make` with Gorfang's book list: stored as given, nothing rolled; one wrong name is refused.
5. `asset`, then `list`: nothing "still to do" for that trait.
6. A tied clock of three steps; `pass` to its first step: the line says Luck 1; to its third: Luck
   stays at the maximum (2).
7. `brutal`: the answer's date is 8 days on; `table` on the Animosity table carries the line; a
   `pass` of 8 days brings the "can squabble again" line and the `table` line is gone.
8. A test card for the leader gains `rolled: nemesis` and its `## Rolled` line; the card's summary
   at the bridge carries the record's line; a prompt naming an alias brings it too.
9. A fight started with the leader's token: his turn sheet has the line.
10. `end`: the clock is paused, `status` no longer lists him.
11. Nothing reached the campaign: its DM Helper journal has no `dmHelperNemeses` after the run, and
    the sandbox reset clears the sandbox's.

### The PC step, Build 2

Set dice, sandbox copies: a failed `> Attack:` of the leader's, then `> Do: luck ..., reroll`: a
second roll in the open, one Fortune fewer, the chat line; `sl` turns a miss by one SL into a hit
and the hit lands once; a lost defence is held, a `luck` line rerolls it, and another reply lets
the first hit land once; a spend with none left is refused; the session-start reset refills them.

## Readings told to Dustin, not asked

- "A week" is one week of the Imperial calendar, 8 days, counted from the day of the act. A new
  act starts it again.
- A Cunning trait's asset is built only from owned books and never changes a book fight.
- "Unimaginative" (the plain Cunning result) brings no asset: the trait is that his only plan is a
  frontal charge, so there is nothing to hold. The DM may still name one.
- The Luck is kept by code beside the leader, not as a talent item on his sheet: an NPC's sheet in
  WFRP4e has no Fortune for it to feed, and the count has to follow him from map to map.
- With no sheet tied yet, his Luck stops at 2 (Fellowship 20 for the Core Orc and Goblin).
- A leader with traits is a "nemesis" for Core p. 164 (+2 Advantage for subduing him), which stays
  the DM's by hand.
