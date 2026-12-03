# Brief: the GM guide reread, and every roll table within the DM's reach

Status: READY TO BUILD. Dustin answered "recc" to all fourteen questions (2026-11-28, 5:25 AM ET),
then asked for the expansion modules' tables as well ("review the expansion modules tables as
well", 5:27 AM ET), and answered the three questions that came out of them: "recc. except 16 write
them." (5:49 AM ET). So every answer under "Decisions" is his decision: do not re-ask. Queued next
after the square grid build, #83 (decision 14). Spec issue: #87.
Thread: "Review the core GM guide and tables" (design, Fable, 2026-11-28).
Asked by Dustin 2026-11-28: "is the DM using the provided tables to generate content", "review the
gm guide in the core rulebook", then "the big thing is for the DM to reread the gm guide" and "the
gatekeeper should also".
The review itself (every piece of both texts, covered or missing, and every table):
https://claude.ai/artifact/FXpBdBzZywkR9zQiuzoByz
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9). One build.
Built 2026-12-03 (thread "Build the GM guide reread"): the world's 226 table names, read from its files that day, are
`dm-kit/build-test/gm-guide-reread/world-tables.json`; the PC step is `test-gm-guide-reread.mjs` beside it.

## Goal

The DM follows most of the Core GM chapter already (the GM craft build of 2026-11-17). A second
read of the chapter, and a first full read of the GM Screen's 32-page "Gamemaster's Guide" booklet,
found 18 pieces of advice and rule the DM does not have, and 7 it has in part. And of the world's
226 roll tables the DM's tools can roll 24: its helper draws only tables wired in by name, so over
a hundred tables that a book rule calls for are skipped or made up.

This build carries the reread into the DM's own instructions, in few words, at the places where
the DM already acts, and gives it one helper action that draws any roll table by name with an index
that says when to roll which. The small Haiku desks copy the lines they need.

Generic: nothing added names a campaign, a place, a PC or a player. "A Dwarf PC who keeps Grudges",
never a name.

## What the books say

"The GM guide" is two texts. Core Rulebook chapter 9 (pp. 258-264), and the booklet that comes with
the GM Screen (`books/wfrp_gmscreen.txt`, page numbers below are the booklet's own).

**Core Rulebook**
- **Ambitions, p. 41.** A short-term Ambition achieved earns 50 XP and the player picks a new one at
  the session's end; a long-term one earns 500 XP, and the player picks a new one or retires the
  character. Party Ambitions the same: 50 or 500 XP to each member. Choosing a group Ambition is
  part of starting a campaign (p. 260).
- **Keeping up appearances, p. 51, and cost of living, p. 289.** Spending about half your Status in
  coin a day keeps up appearances (Silver 4: 2 shillings a day; Brass 2: a pfennig a day). One who
  does not loses 1 Standing a week, down to Brass 0, and gains it back at 1 a week once paying.
- **Helpless, p. 162, and p. 259.** A melee Test against a Helpless target succeeds automatically,
  and a fighter who refuses to defend counts as Helpless.
- **The chapter's craft, pp. 258-259.** Wrap up a scene that is not working; lighten a heavy game
  now and then; know which scenes are quick and which are the big ones; keep a few descriptive
  words ready for each place.
- **Backgrounds, p. 260.** Tie the adventure to the characters' pasts.
- **Fate and Resilience, p. 264.** Rare awards: a Fate point may follow a long adventure or an
  important campaign's end, a Resilience point an act of great personal meaning. Published
  adventures list theirs.

**The Gamemaster's Guide booklet**
- **Principles, pp. 1-3.** Among those the DM lacks: the easy way out is unclean and the right
  thing costs; no boon is permanent; every gain has a cost; celebrate the players' wins with them;
  every NPC has a Motivation and at least one Ambition. A player may be asked to add a detail to a
  scene (the chandelier example, p. 3).
- **Themes, pp. 4-6.** Five conflicts that run through the Old World (rich against poor, order
  against Chaos, town against country, us against them, cult against cult) and the End Times, each
  with sample hooks.
- **Advantage, pp. 7-8.** Ten or more fighters: make a rabble into Swarms (Core p. 342). Ways to
  take Advantage off a fighter who is building it: shoot them (a ranged hit builds none), fire,
  bleeding and poison, fall back, use barriers and ground. A creature without the Weapon trait
  attacks only with its own special attacks.
- **Heroic Death (option), p. 9.** Those who saw a character die well gain +20 to Psychology Tests
  in a like situation.
- **Doomings, p. 10.** When a character has no Fate left, their Dooming may show up in the world,
  in word and in fact; players read their own Dooming.
- **Between adventures, pp. 10-11.** Ask whether the character's Career still fits what they do.
- **Motivations, pp. 11-13.** A Motivation may change at a session's start: after sessions it was
  not played, on a Career change, or when an Ambition is done. A change played well earns 1 Resolve.
- **Ruinous Motivations (option), p. 14.** Following a Motivation in a way that seems to serve the
  Ruinous Powers earns an extra Resolve point for a Corruption point. Always the player's choice.
- **Status, pp. 14-15.** Cost of living is there to keep characters hungry for work. One who
  changes Status is a snob to old friends and an upstart to new peers. In any place keep a contact
  for each Status tier. A place has a Status too: one tier apart from the visitor gives Prejudice,
  two gives Animosity, a missing Etiquette counts one step further, three steps gives Hatred; for
  scenes that matter, not every shop. Transitional Status (option): not used here (decision 13).
- **NPCs, pp. 16-18.** A name list, two or three details, a manner of speech, a career, a drive,
  and a problem or secret the characters could help with or use.

**The Dwarf book (module `wfrp4e-dwarfs`, journal pages "Grudges", "Grudges in WFRP")**
- A Dwarf may keep Grudges in place of Ambitions, never both. Three to start, at most one a Blood
  Grudge. A satisfied Grudge earns 25 XP, a Blood Grudge 50 XP. A Grudge added later costs 1
  starting Fortune at the next session. Animosity toward a Grudge's perpetrator, Hatred for a Blood
  Grudge. Party Grudges only for a party of mostly Dwarfs.
- Between adventures, after Events, roll 1d10 on the Reckoning Table (up to 2 either way if the
  last adventure turned on grudges); it lasts to the end of the next adventure.

**The expansion modules' own rules that call for a table** are listed with the tables index,
below, so they sit in one place.

## What is already there (so nothing is built twice)

- **The GM craft build (2026-11-17)** put most of Core chapter 9 into `dm-kit/CLAUDE.md`:
  "Running the table", "Think ahead and keep it lively", "Before each session", "After each
  session" (XP by the p. 264 table, the Motivation Check-In, stars and wishes), session zero,
  `procedures/`. Its research with a covered and missing list: `dm-kit/digests/how-to-be-a-good-dm.md`.
- **The DM Helper** (`dm-kit/foundry/dm-helper.js`) draws book tables by exact name:
  `bookTable(packId, name)` and `draw(packId, name)` (the world copy wins), `tableBy(key, names)`
  (wfrp4e key, then name), `rollOn(t, forced)` (a player's die fed in as `roll:`). Its actions roll
  24 tables: `travel` (Travel Table; the Enemy in Shadows Weather Table by season and the Positive,
  Coincidental and Harmful Encounters), `downtime` (Events Table), `spark` (You Find Yourself In A
  Tavern, I Need A Job!, Job Generator, Character Trait, Motivation, Quirk and Ambition), `place`
  and `hire` (Hireling Templates, Physical Quirks, Work Ethic, Personality Quirks).
- **The system rolls 14 itself** by its table settings and its own code: Hit Location, the four
  Up in Arms Critical Wounds tables, the two Winds of Magic miscast tables, Grimoire Miscast,
  Oops!, Wrath of the Gods, Physical Mutation, Mental Corruption, Species, Dooming.
- **The module digests** (`dm-kit/digests/wfrp4e-*-digest.md`) name most expansion tables. The Sea
  of Claws digest tells the DM to roll with `/table <key>`: a chat command, which the DM cannot
  type (it has `execute-macro`, not the chat box).
- **The small helpers.** The gatekeeper (`dm-kit/hand/gate.md`, 3 KB) only sorts a player's line
  to DM, HELP, CLERK, DO or TALK: craft advice gives it nothing to do. The roll desk, its nudge and
  the fight desk copy parts of `dm-kit/CLAUDE.md` by line start: `SECTIONS` in
  `dm-kit/panel/roll_desk.py` and `dm-kit/panel/fight_desk.py`.
- **Not in Foundry, but in the DM's books folder as text:** the Status table (booklet p. 15), the
  Gazetteer of Reikland and the Trade Rumour table (`books/WFRP_Death_on_the_Reik_Companion.txt`,
  pp. 75-78), the Gazetteer of the Duchy of Middenheim (`books/WFRP_Power_Behind_the_Throne_Companion.txt`).

## Decisions

1 to 14 are Dustin's ("recc", 2026-11-28).

1. **Carry the reread into the DM's guide:** a short "GM guide in brief" section, plus single lines
   where the DM already acts.
2. **Tables:** a "when this happens, roll this" index, and one DM Helper action that draws any world
   table by name.
3. **Helpers:** the gatekeeper's sorting stays as it is; the roll desk, the nudge and the fight desk
   copy the new lines they can use.
4. **Ambitions:** a party Ambition is set in session zero; Ambition XP is paid after each session
   (50 short-term, 500 long-term, Core p. 41); a Dwarf who keeps Grudges is paid as the Dwarf book
   has them (25, or 50 for a Blood Grudge).
5. **Fate and Resilience awards (Core p. 264):** the DM gives one where a published adventure lists
   it. Otherwise, at an adventure's end, it proposes one to Dustin and he decides.
6. **Doomings:** the DM lets a PC's Dooming show in the world, lightly at first and plainly once
   that PC has 0 Fate.
7. **Status in play:** a place's Status gives Prejudice or Animosity in scenes that matter, prep
   names a contact for each Status tier, and NPCs react when a PC's Status changes.
8. **Cost of living, by hand:** once a week of game time the DM says what keeping up appearances
   cost each PC; a PC who does not pay loses 1 Standing. No code.
9. **Players may add small scenery** when they ask for it. Never anything a book fixes.
10. **Fights:** NPCs use the booklet's ways to take Advantage away, and a made-up rabble of ten or
    more may be run as Swarms. Book fights stay as written.
11. **Heroic Death: ON.**
12. **Ruinous Motivations: ON.** Always the player's choice, offered in a whisper.
13. **Transitional Status: OFF.**
14. **Queue:** next after the square grid build (#83).

15 to 17 are Dustin's too ("recc. except 16 write them.", 2026-11-28).

15. **Mutation tables for PCs:** the system's table setting stays on the Core tables. The DM draws
    the Enemy in Shadows expanded tables, by Power, only for a mutant NPC it makes.
16. **A sea voyage procedure and a delve procedure are written now** (he chose this over the
    recommended "index lines only"): two files in `dm-kit/procedures/`, by the books as written.
17. **Potion spoilage (Winds of Magic):** only for a potion brewed in play by the Winds of Magic
    brewing rules, where the brewer's SL and the season are known. A potion bought or found works
    as written.

## How it works

### 1. "The GM guide in brief" in `dm-kit/CLAUDE.md`

A new section after "Think ahead and keep it lively", about 25 lines, each a bullet with a bold
lead so a desk can copy one by its line start. In the DM's own words, no book text. Its bullets:

- **Themes.** When improvising or dressing a scene, lean on one of the five (rich against poor,
  order against Chaos, town against country, us against them, cult against cult); the booklet's
  hooks are in `books/wfrp_gmscreen.txt` pp. 4-6.
- **The easy way is unclean.** The quick way out costs something later (a debt, a lie, a taint);
  the right thing costs effort or coin now. Say both prices. The choice is the players'.
- **Give with one hand, take with the other.** A win brings a cost or a new trouble, and a boon
  can be lost again, always from a cause in the story, never by fiat.
- **A win gets its moment.** After a fight won or a hard success, a beat to enjoy it before the
  next trouble.
- **Close a flat scene.** When a scene has stopped giving anyone anything, end it in a line and cut
  to what matters.
- **Light after heavy.** After horror or grief, something lighter when the fiction allows.
- **Set pieces.** "Next up" marks the one or two big scenes; the rest stay quick. It also holds
  three sense words for each place the party will likely reach.
- **Every NPC has a reason.** A named NPC gets a Motivation and one Ambition (`spark`, kind `npc`,
  rolls both), and where it fits a problem or secret the PCs could solve or use.
- **Ties.** Offer a player a tie between their PC and the adventure at hand, or between two PCs
  (draw "How Do I Know You Again?" for one to offer). An offer only: Rule Zero.
- **Scenery from the players.** A player who asks whether a small thing is there may be asked to
  say why it is. Scenery only; nothing a book or the map fixes, no person, no exit, no treasure.
- **Doomings.** Know each PC's Dooming (the sheet). Let it echo in the world now and then; once
  that PC has 0 Fate, plainly. What it means is the player's to say.
- **Status.** The one-line rule for a place's Status against the visitor's (above), for scenes
  that matter. An NPC who knew a PC at another Status reacts to the change.
- **Options on at this table** point at `table-rules.md` (below).

Limit: the whole build adds at most 4 KB to `dm-kit/CLAUDE.md` (it is 198 KB). Where a new line
restates one already there, the old line is tightened instead.

### 2. Single lines where the DM already acts

- **`session-zero.md`, part 5 or 6:** the group picks a party Ambition, short-term and long-term
  (Core p. 41; a party of mostly Dwarfs may pick Party Grudges). Logged under "Table agreement".
- **"After each session", step 2 (XP):** ask each player whether an Ambition was achieved tonight:
  50 XP short-term, 500 long-term, the party's the same to each member; the player picks the next
  one. A Dwarf who keeps Grudges: 25 XP for one satisfied, 50 for a Blood Grudge, and a Grudge added
  tonight costs 1 starting Fortune next session. Paid with the same `> Do: xp` line.
- **"After each session", step 3 (Check-In):** a player may change the Motivation at the next
  session's start (unplayed for some sessions, a new Career, an Ambition done); played well, 1
  Resolve.
- **"After each session", closing notes:** at an adventure's end, a Fate or Resilience award by
  decision 5. The proposal goes to Dustin out of character, as a card, never announced as given.
- **`procedures/between-adventures.md`:** step 3 in a Dwarf hold rolls "Karak Events" in place of
  the Events Table; after Events, with a Dwarf in the party, the "Reckoning Table" (the helper's
  `table`); step 7 also asks whether the Career still fits what the PC does (booklet pp. 10-11).
- **`procedures/whos-at-the-table.md`, a new PC:** offer a tie from "How Do I Know You Again?"; a
  PC with the Doomed talent has a Dooming on the sheet.
- **`procedures/travel.md`:** a mount pushed past its day that fails its Endurance Test rolls
  "Riding Mishaps"; a Drive Test failed by 6 SL or more rolls "Vehicle Mishaps" (Enemy in Shadows).
- **"Think ahead", the "Next up" prep list:** for a place the party will stay in, one contact for
  each Status tier (Brass, Silver, Gold), from NPCs who already have a card first.
- **Cost of living:** one line in "Calendar and time" or "Open accounts": when a week of game time
  has passed in a settlement, say what keeping up appearances cost each PC (half their Status a
  day, Core p. 289). The player pays from the sheet or says they do not. Unpaid, the DM tells
  the player their Standing falls by 1 and the player changes the sheet; the DM never takes coin
  off a PC's sheet, as now. Not while travelling or in the wild.
- **"Party size and hirelings" > "Fights", by the fight brief:** four bullets. Foes with shooters
  aim at whoever is building Advantage, and foes use fire, falling back and the ground to break
  it (book fights still run as written). A made-up rabble of ten or more may be Swarms (Core p.
  342). A creature with no Weapon trait attacks only with its own traits (Bite, Tail, Tentacles).
  A fighter who will not defend is Helpless: a melee Test against them succeeds (Core p. 162).

### 3. The tables index, `dm-kit/digests/tables-index.md`

A new file the DM reads on demand; `dm-kit/CLAUDE.md` gets a pointer of two or three lines in "DM
Helper: let code do the dice". One line a trigger: when, the table's exact name, who rolls, the
book. Tables Foundry rolls by itself are listed once under "never draw these". Content:

**Already rolled by a helper action (say which action):** the 24 above.

**Core and booklet, drawn with `table`:** a new PC or a session zero tie: "How Do I Know You
Again?". A PC is Stinking Drunk (Core p. 121): "Stinking Drunk", the player's die.

**Enemy in Shadows:** "Riding Mishaps", "Vehicle Mishaps" (travel, above). The DM makes a mutant
(journal "Creating Mutants": one mutation as a rule, rarely more than four): "Expanded Physical
Mutations - <Power>" or "Expanded Mental Mutations - <Power>" (Khorne, Nurgle, Slaanesh, Tzeentch,
Undivided), with "Beast Head - <Power>", "Demonic Mien - <Power>" and "Fixations" when a result
calls for one. A sick NPC or PC with the Delirium symptom: "Delirium". A hit on a four-legged
creature: "Hit Location - Quadruped". Only inside the Enemy in Shadows adventure: "Optional
Encounters (Schaffenfest)", "(Minor Sewer)", "(Major Sewer)".

**Dwarf book:** "Karak Events", "Reckoning Table" (above). An underground journey (a delve;
`procedures/delve.md` has the steps): at each Stage's start 1d10 on "Underground Tunnel Conditions
(Ungdrin Ankor)", "(Dwarfen Frontier)" or "(Dread Warrens)" by where the party is; each Stage 1d10
and on 8 or more "Delving Encounters Table". A fight or a blast underground: the "Instability
Risk: ..." table for the act, +10 in a Weathered tunnel, +20 in a Flimsy one. A Dwarf NPC needs a
name or a home: "Dwarf Forenames (Male)" or "(Female)", "Place of Origin", "Distinguishing
Features - Dwarf". Tied to one thing: "Runic Flaws Table" (a flawed rune's first use), "Rogue Idol
Reaction Table" (its shaman dies), "Artillery Misfires", "Torpedo Misfires".

**Tribes and Tribulations:** the players set Orcs or Goblins squabbling and the leader fails a
Challenging Leadership Test: "Orc and Goblin Animosity" (not with clear danger at hand, a Hated or
feared character near, or a Black Orc leading). An Orc or Goblin boss who will come back: "Orc and
Goblin Nemesis Traits - Brutality", "- Cunning", "- Ambition", one roll each. A greenskin shaman
miscasts: "Waaagh! Miscast Table", +2 for each Orc or Hobgoblin and each two Goblins within its
Willpower Bonus in yards. An Ogre butcher miscasts: "Gut Magic Miscast Table", +20 on a Major one.

**Winds of Magic:** the party finds a scroll: "Scroll - Lore" then "Scroll - Max CN", and the DM
picks the spell of that Lore at or under the number. A grimoire no book describes: the six "Random
Grimoire - ..." tables, once each. Augury: "Symbols", and "Symbols (Reversed)" on a failed Test,
by the Augury table's count. A Trade (Alchemy) fumble: "Brewing Disasters", 1d10 plus the degrees
of failure (+3 for High Alchemy). A Storm of Magic: "Magical Flux" each Round. A region is
corrupted: "Chaotic Corruption Effects" or "Necromantic Corruption Effects", twice. Colour for a
wizard: "Arcane Marks of <Wind>", "Familiar Personality - <Wind>". Potion spoilage: "Potion
Spoilage Effects - <Volatility>" (a potion brewed in play only, decision 17). Tied to one spell,
item or creature:
"Vortex Movement Table - Map Based" or "- Abstract", "Bewilder Actions", "Beast Unbroken Actions",
"Crystal Maze", "Sensory Loss", "Cursed Knuckleduster Diseases", "Random Caster", "Spell Syphon".

**Sea of Claws:** a voyage (`procedures/sea-voyage.md` has the steps; journal "Extended Voyages"): keep a running Manann's
Mood for the ship; each day the four "Sea of Claws Weather - ..." tables and "Wind Direction";
every 1d10 days at sea "Shipboard Events", the Mood added to the roll; within 2d10 hours of docking
"Port Stay Events" (2d10, 1 up or down by the Mood); a failed day's Navigation may call for "Course
Change"; a voyage nobody wants to play out: "Quick Voyage" (1d10, less 1 a week at sea, plus the
Mood's tens digit and the SL of a Hard Going Crew Test). A cargo to buy: "Available Cargo -
<Season>". Damage to a boat: "Hit Location - Rowing Boat", "- Sailing Boat" or "- Boat with Oars
and Sails", then "Critical Hits - Hull", "- Rigging", "- Oars", "- Fixtures" or "- Cargo"; a fire
aboard: "Fire Intensity" at each turn's end; a steam engine fails: "Steam Malfunction". One
miracle: "Manann's Mood Made Meaningless?".

**Up in Arms:** a structure takes a critical: "Structure Critical Damage". A Salvo weapon
misfires: "Salvo Misfire".

**Middenheim:** a Middenball match: "Athletics - Middenball" then "Brutality - Middenball" each
Team Phase, "Middenball Random Events" at each turn's end (`procedures/pub-games.md` points here).

**For making characters (a player's, at creation):** the Dwarf career tables by hold, the Dwarf
eye, hair, origin and feature tables, the Middenheim, Seafarer and Norse career tables.

**Never draw these, Foundry rolls them:** the 14 above.

**In the books, not in Foundry (grep the file):** the three gazetteers and tables named under
"What is already there", with file and page.

The build checks each name against the list read from the world on 2026-11-28
(`project-memory/world-roll-tables.md` and the thread's report); a name the world does not have
does not go in.

### 4. The DM Helper's `table` action

`execute-macro {macroId: "DM Helper", args: {action: "table", ...}}`. A tool call, not a `> Do:`
line: the DM needs the answer before it speaks.

- `{name: "<table name>"}` draws once and answers in plain lines: the table, the die and total,
  the result's text. `{find: "<words>"}` lists the tables whose names hold the words and draws
  nothing.
- **Looking up:** world tables by exact name first (case, dash and apostrophe styles ignored:
  the world has "Available Cargo – Autumn" with an en dash, "Nemesis Traits — Brutality" with an
  em dash and a curly apostrophe in "Manann’s Mood"), then by wfrp4e
  key, then the RollTable compendium packs, so a module bought later needs no new code. One name,
  two tables (today "Hit Location - Quadruped", "Eye Colour - Dwarf", "Hair Colour - Dwarf"): the
  answer lists both with their dice and source and draws nothing until `from: "<module word>"`
  picks one.
- **A set:** a name that is the start of several ("Random Grimoire", "Sea of Claws Weather",
  "Orc and Goblin Nemesis Traits", "Scroll") lists them; with `all: true` it draws one from each.
- **The die:** the table's own formula. `roll: N` feeds a die a player rolled (as `travel` and
  `downtime` do). `mod: N` is added (Manann's Mood, a Flimsy tunnel's +20, degrees of failure). A
  total past either end of the table takes the nearest result. A formula that needs a number from
  a sheet (Wrath of the Gods) is refused with a line saying to give `roll:`.
- **A result that is another table** is drawn too, three deep at most. A result that is an item
  or actor answers with its name, kind and pack.
- **It changes nothing:** no chat card, no result marked drawn, no document made. The DM tells the
  result in its own words, or keeps it (a spoiled potion is the GM's secret by the book).
- The existing actions keep their own draws; `table` reuses `bookTable`, `tableBy` and `rollOn`
  where it can. The `default:` help line gains it.

Whose die: a roll about a PC's own luck that the book does not keep secret goes to that player
(`> Roll for <PC>: 1d100, <what>`, then `roll:`), as weather and Events do now. The world's own
rolls and the GM's secrets are the helper's.

### 5. The small helpers copy what they can use

- `dm-kit/panel/roll_desk.py` `SECTIONS` gains the line starts of at most four bullets of the new
  section (the easy way, give and take, a win gets its moment, Doomings); the nudge shares that
  list. `dm-kit/panel/fight_desk.py` `SECTIONS` gains the four fight bullets.
- Limit: each desk's copied text grows by at most 1 KB. A test holds it.
- `dm-kit/hand/gate.md`, `quiet.md`, `reply.md` and `rules-clerk/CLAUDE.md` are not changed.

### 6. `dm-kit/table-rules.md`

Gains, each with its page and date: Heroic Death ON; Ruinous Motivations ON (the DM offers it in a
whisper when a PC's act fits, the player says yes or no, then 1 Resolve and 1 Corruption by the
usual lines); Transitional Status OFF; cost of living by hand, weekly; players may add small
scenery; potion spoilage for potions brewed in play only (the DM notes the brewer, the brewing SL
and the season in the potion's description when it is made, and rolls in secret when it is drunk);
mutations: Core tables for PCs, the expanded tables for the DM's mutant NPCs.

### 7. Small repairs found on the way

- `dm-kit/digests/wfrp4e-sea-of-claws-digest.md`: "Roll any of them with `/table <key>`" becomes
  the helper's `table` by name.
- `dm-kit/digests/library-index.md` gains one line for the tables index.

### 8. Two new procedures (decision 16)

Each is a file like `procedures/travel.md`: the book's own steps in order, in the DM's words, the
tests named, each table drawn with the helper's `table`, 4 KB at most. Each gets a row in the
table under "Procedures: read the file first" in `dm-kit/CLAUDE.md`, and `procedures/travel.md`
gains one line sending underground Stages to the delve file and sea legs to the voyage file. Both
are generic: no route, ship or port is written in; the books' own route and distance tables are
pointed at, not copied.

**`procedures/delve.md`** (Dwarf book, journal "Adventuring Underground"; `books/foundry_wfrp4e-dwarfs.txt`).
1. **Stages.** One a day's travel (8 hours on the move, about 13 miles); the book lists Stages for
   known routes. One Challenging Navigation Test at the start, +2 SL with a decent map, cuts one
   Stage (never below 1). A journey partly above ground runs those Stages by `travel.md`.
2. **Each Stage, in this order:**
   - **Tunnel Conditions.** By where the party is, 1d10 on "Underground Tunnel Conditions (Ungdrin
     Ankor)", "(Dwarfen Frontier)" or "(Dread Warrens)". The file gives each result's rule in a
     line: Patrolled (+10 to Make Camp, Recuperate allowed, two Encounters drawn and the players
     pick), Maintained (Recuperate allowed), Deserted (+1 SL to hearing, -1 SL to Cool), Crumbling
     (each PC a Challenging Athletics Test; on a fail the player picks Fatigued or +2 Instability,
     and each rise is an Instability roll), Occupied (each an Average Stealth (Underground) Test;
     any fail starts a pursuit at Distance 2, +1 for each PC who passed: `procedures/pursuit.md`).
     Each also names the Visibility and Integrity a fight there starts with.
   - **One Delving Endeavour each:** Find Water, Keep Watch, Make Camp, Map the Route, Recuperate,
     with the book's test for each. A failed test gives Fatigued, which stays until the delve ends
     or a Make Camp succeeds. Ask each player by name (Rule Zero), as on the road.
   - **Encounter.** 1d10; on 8 or more, 2d20 on "Delving Encounters Table". These seldom force a
     fight; a fight still needs a reason in the story.
   - **Narrate, then `pass` the day.** Lights burn down as they do now ("Lights that burn down").
3. **A fight underground.** Space (Rathole, Underpass, Grand Cavern: who must crawl, no Dodge
   without Enclosed Fighter, -20 with long weapons); Visibility (Pitch Black, Distant Light,
   Illuminated; the lone torchbearer's -10 and the +20 to shoot them); Integrity (Rock Solid,
   Weathered, Flimsy). An act that risks a collapse draws the "Instability Risk: ..." table for that
   act, +10 Weathered, +20 Flimsy; the file gives the three results (Decrease Integrity, Minor
   Collapse, Cave-In) and the two ways a Fate point gets a PC out of a cave-in.
4. **Arrival,** as `travel.md` step 3.

**`procedures/sea-voyage.md`** (Sea of Claws, journals "Seafaring", "Sailing Larger Vessels" and
"Extended Voyages"; `books/foundry_wfrp4e-soc.txt`; the digest names the rest). Two ways, as on
the road.
- **A voyage nobody wants to play out** (the book's "Very Quick Long Voyages"): the distance and the
  ship's speed give its length (18 miles a day for each point of the ship's Move, half that if she
  cannot sail through the night); work out Manann's Mood; one Hard Going Crew Test; then "Quick
  Voyage" with `mod:` the Mood's tens digit plus the Test's SL, less 1 for each week at sea. Say
  what it cost in crew, cargo and damage, then `pass` the days.
- **A voyage that matters:**
  1. **Before sailing.** Distance (the book's table of voyage distances), the ship's Move, crew,
     provisions. Manann's Mood starts from the book's list (a sacrifice, a priest aboard, the day
     of sailing, bananas in the cargo); each item counts once. A large hired crew has Morale,
     starting at 75 and reckoned again each week; a ship crewed mostly by the PCs does not.
  2. **Each day at sea.** Weather: the four "Sea of Claws Weather - ..." tables and "Wind
     Direction" (`table` with `all: true`), told with their rules. One Navigation Test, read on
     the book's Bearings table; "Course Change" when it says so. Progress: a Boat Handling Test,
     or a Crew Test on a large ship, each SL a tenth more or less distance. Then anything the crew
     did today that moves Manann's Mood.
  3. **Every 1d10 days at sea** (the count is the DM's secret and carries over a stay in port):
     "Shipboard Events" with `mod:` Manann's Mood.
  4. **Every 8 days at sea:** one Endeavour each from the book's list (Opportune Trade, Mapmaking,
     Train Crew, Ship Maintenance and the Core ones the book allows).
  5. **Docking.** Within 2d10 hours, "Port Stay Events" (2d10, 1 up if the Mood is above 0, 1 down
     if below).
  6. Damage, fire and a failing engine: the tables index's lines.
- **Where the numbers live:** one line in the campaign log's "Current Situation" (the ship,
  Manann's Mood, Morale, days to the next event, miles left), rewritten each day at sea, so a
  fresh conversation picks the voyage up. No code keeps them.

## Out of scope

- Advantage tokens on the map (its own thread, "Add Advantage tokens on the map").
- Any code for cost of living, Status, Ambitions or Doomings; they are run by hand.
- Any change to how fights are rolled or to `fight.js`, `combat.js` or the fight desk's prompt
  beyond the four copied bullets.
- Any code for a voyage or a delve (the helper keeps no Mood, Morale or Stage count), a maritime
  trade procedure, a boat-fight procedure, Middenball beyond its index line.
- The gatekeeper's and the rules clerk's prompts.
- Importing or typing book tables into Foundry (the Status table, the gazetteers). They stay text
  in the books folder, which is not in this repo.
- The seven pieces of book advice Dustin has already ruled against (below).

## What it touches

Shared files, so one build at a time: `dm-kit/CLAUDE.md`, `dm-kit/foundry/dm-helper.js`.
Also: `dm-kit/session-zero.md`, `dm-kit/table-rules.md`, `dm-kit/procedures/between-adventures.md`,
`travel.md`, `whos-at-the-table.md`, `pub-games.md`; new `dm-kit/procedures/delve.md` and
`sea-voyage.md`; new `dm-kit/digests/tables-index.md`;
`dm-kit/digests/wfrp4e-sea-of-claws-digest.md`, `library-index.md`; `dm-kit/panel/roll_desk.py`,
`fight_desk.py` and their tests; new `tools/test/dm-helper-table.test.mjs`; new
`dm-kit/build-test/gm-guide-reread/`. `dm-kit/hand/do.json` is not touched. No world change file:
the build changes nothing in the world.

## How to check it worked

### In the cloud, before the push

- `node --test tools/test/dm-helper-table.test.mjs` on the Foundry mock the other helper tests use
  (`tools/test/dm-helper-records.test.mjs`): a draw by name; a fed `roll:`; `mod:` past the top and
  the bottom of a table; a name with two tables asks for `from`; a set lists, and draws all with
  `all: true`; a result that is a table is followed; a table only in a pack is found; nothing is
  written (no `update`, `create` or chat call on the mock).
- `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`: every `SECTIONS` entry of both
  desks is found in `dm-kit/CLAUDE.md`, and each desk's copied text grew by no more than 1 KB.
- A size check in the build's notes: `dm-kit/CLAUDE.md` grew by no more than 4 KB, and each new
  procedure file is 4 KB or less.
- `node --check dm-kit/foundry/dm-helper.js`; the full `node --test tools/test/*.test.mjs`.
- Every table name in `tables-index.md` is in the 2026-11-28 list of world tables.

### The PC step

`dm-kit/build-test/gm-guide-reread/`, run on the hidden login with the game off, changing nothing:

- Every table name in `tables-index.md` resolves in the live world with `table {find}`.
- One draw from each module's pack by name; "Random Grimoire" with `all: true` gives six lines;
  "Hit Location - Quadruped" asks for `from`; "Shipboard Events" with `roll: 1, mod: -200` gives the table's
  lowest result; a compendium-only table ("Dark Whispers") is found.
- Whether Foundry picks the Waaagh! and Gut Magic miscast tables by itself for those casters; the
  index line for them is worded by what is found.
- Real DM turns in the sandbox, read-only, one each: asked what the party's free week in a Dwarf
  hold brings, it rolls Karak Events and the Reckoning; a rider's mount fails its Endurance Test
  and it draws a Riding Mishap; asked to make a mutant of Nurgle, it draws from the expanded Nurgle
  table; a session's end prompts the Ambition question; a week in town prompts the cost of living
  line and the DM does not touch a sheet; a PC is offered a Ruinous Motivation in a whisper and
  nothing is changed without the player's yes.
- Two more real DM turns, read-only: told the party starts a three-Stage delve on the Dwarfen
  Frontier, it opens `procedures/delve.md`, draws Tunnel Conditions for that region, asks each
  player for an Endeavour and rolls the Encounter check; told the party's ship has been two days
  at sea, it opens `procedures/sea-voyage.md`, draws the day's weather and wind, calls for the
  Navigation Test and keeps the count to the next event to itself.
- The roll desk and fight desk prompts built on the PC hold the new bullets.

## Readings told to Dustin, not asked

- **Seven pieces of book advice stay as he ruled, and are not built:** change a slow rule (Core p.
  258); change the plot on the hoof (p. 261); tell a player what their PC "truthfully believes"
  (booklet p. 3; Rule Zero); make a cultist a PC's relative (p. 260; an offer only); push players to
  spend Fortune (p. 259); Group Advantage (booklet p. 7; OFF); "pull no punches" with no thought
  for fairness (booklet pp. 1-2; full lethality with fair warning stands).
- **The gatekeeper gets no guide text.** It only sorts lines; the desks that write to players get
  the lines instead (decision 3).
- **The booklet's three ready NPCs** (pp. 17-18) are left in the book; the DM may use them as any
  book NPC.
- **Tracking Advantage with tokens** (booklet p. 7) is the Advantage tokens thread's.
- **Of the 170 expansion tables:** 14 are rolled by the DM's tools, 7 by Foundry, 26 are for making
  characters, 102 are called for by a rule in play and get an index line and the `table` action,
  21 belong to one spell, item, creature or adventure.
