# Brief: a PC who falls to Chaos becomes the DM's NPC

Status: BUILD 1 BUILT AND PASSED in Foundry 2026-12-13 (main e27f334 to a606a2a; PC test
`dm-kit/build-test/fallen/test-fall.mjs`, 37 checks on sandbox copies; not tested: Character Creation on a
real player login, check 11). BUILD 2 (the hook) BUILT AND PASSED in Foundry 2026-12-17 (main 5d3eb50; the same PC test, 64
checks with check 9, on sandbox copies and a sandbox hireling; campaign unchanged; check 11 still not tested). Build 2's
readings: only a hireling on the wage ledger is taken over; a fallen caught alive is marked with `fallen {op: "caught"}`;
in the sandbox a taken-over hireling is proved as a sheet change only. Before that: READY TO BUILD. Dustin answered "recc" to all seven round 1 questions (2026-11-27, 11:08 PM
ET) and to all eight round 2 questions (2026-11-28, 2:06 AM ET), so every answer under "Decisions" is
his decision: do not re-ask. Queued at the end of the build queue, after #81 (Dustin, 2026-11-28, 2:10 AM ET: "q it"). Spec issue: #82.
Thread: "Turn fully corrupted PCs into NPCs" (design, Fable, 2026-11-27).
Asked by Dustin 2026-11-27: "test corrupted players becoming a corrupted npc. could be a plot hook.
Rules say a fully corrupted player then makes a new player character."
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9). Two builds, below.

## Goal

When a player character gains one mutation too many, the book takes the character away from its
player: it becomes an NPC the DM runs, and the player makes a new character. This build makes that
moment exact and safe in Foundry, and turns the fallen character into a plot hook that can come back:
an NPC sheet, an NPC card, a place it went, and a hidden clock.

Generic: nothing in the code knows a campaign, a place, a PC or a player. It works for any character
of any species in any adventure.

The standing rule holds throughout: **the DM never speaks, acts, thinks or chooses for a player
character.** So the brief fixes the one moment the character stops being a player character
(decision 2), and code refuses the handover before it.

## What the books say

All books in `/mnt/project-files/wfrp-library/text/` were searched on 2026-11-27.

| Fact | Where |
| --- | --- |
| "Should you survive long enough to gain more mutations than your Toughness Bonus, or more mental corruptions than your Willpower Bonus, you have fallen to Chaos, your soul completely lost to the uncaring Chaos Gods. At this point, it's time to create a new character. Your current one is now damned, becoming an NPC controlled by the GM, meaning you may well see the wretched creature again..." | Core p. 183, "Corruption Limits" |
| More Corruption points than Willpower Bonus + Toughness Bonus: a Challenging (+0) Endurance Test at once. Passed: held off, test again at the next point gained. Failed: lose Corruption points equal to Willpower Bonus, then body or mind by d100 (Elf always mind; Halfling 01-10 body; Human 01-50 body; Dwarf 01-05 body), then the table | Core p. 183 |
| Physical Corruption Table (20 results; 96-00 is "GM's Choice: a Mutation or Creature Trait") and Mental Corruption Table (20 results) | Core pp. 184-185 |
| "I Deny You!: You may choose not to develop a rolled mutation. Because you do not mutate, you do not lose any Corruption points." Costs one permanent Resilience point | Core p. 171 |
| "remind the Players they can use Resilience points to avoid Mutation" | Enemy in Shadows, "Options: How Much Corruption?" |
| "Mutation is effectively a death sentence if discovered"; an obvious mutation brings the Watch and Witch Hunters | Core p. 184 |
| Five ways to bring a player's new character in (hired help, a friend in need, all in this together, reinforcements, wait until the next adventure) | GM Screen booklet p. 9 |
| Henchmen have full sheets and "make marvellous PC replacements instead of creating a new character" | Core p. 309 |
| A character RETIRED on a long-term Ambition becomes an NPC and gives half its earned XP to the next one | Core p. 41 |
| A dwarf's DEATH gives the next character half the XP earned in play, less 25 per open Grudge | Dwarf Player's Guide, "Unresolved Grudges" |
| Mutant stat block: Corruption (Minor), Mutation, Weapon+7 | Core p. 333 |
| A Mutant or Beastman with too many mutations becomes a Chaos Spawn (a Mutant or Gor with 2d10 more mutations, Bestial, Corruption (Major), Fear 2, Frenzy) | Death on the Reik Companion p. 97 |

Where the books are silent:

- No book gives XP to the character that replaces a fallen one. The two half-XP rules above are for
  retiring and for a dwarf's death.
- No book says what a fallen character does next. That is the GM's.
- No book says whether a later drop in Toughness or Willpower Bonus makes a character fall. The rule
  speaks of gaining a mutation (see "Readings told to Dustin, not asked").

## What is already there (so nothing is built twice)

Read from the WFRP4e 10.1.2 public source and this repo on 2026-11-27. Nothing was run in Foundry.

- **The system knows nothing of the limit.** No code counts mutations.
- A mutation is an item of type `mutation` with `system.mutationType.value` "physical" or "mental"
  (`src/model/item/mutation.js`), so code can count each kind on a sheet.
- Corruption over the limit: the system opens the Endurance "mutate" test in the window whose update
  changed the number (`model/actor/character.js` `checkCorruption`). A failed one takes Willpower
  Bonus points off and whispers the GM a link to the table; **the mutation is not rolled and nothing
  goes on the sheet** (`system/rolls/test-wfrp4e.js` `handleMutationResult`). Open ticket #70 covers
  the whole of exposure and mutation; this brief takes one piece of it (decision 13).
- Our `> Do: sheet <actor>, corruption <N>` passes `skipCorruption`, so the system's test does not
  open in the Gamemaster window; the answer tells the DM to call the Endurance test (do.js 264-268).
- DM Helper `due` lists "Corruption N of M (OVER ...)" per PC, and a `vital` watch can trip on
  Corruption. Neither knows mutations.
- The DM guide ("Corruption (Core pp. 182-185)") stops at "on a fail the PC mutates". It has no line
  for the limit. The rules digest and the GM screen panel each have one line.
- A PC's death in the guide: the last moment is the player's; dice and deaths stand; the player
  chooses how the new character comes in (GM Screen booklet p. 9).
- **Who is a PC.** `party.js` `isPC`: a `character` actor owned by a player login, or the one named in
  "PC played from the GM login". But several files ask only `type === "character"`: fight.js
  `isPCActor`, looks.js, hand.js, common-tongue.js `isPlayerCharacter`, health.js `pcsNoPlayer`,
  dm-helper.js (540, 746, 1279, 1825). A character sheet with no owner is still a PC to those.
- **The buttons a player presses for their own PC**: the fight's "Take it" / "Deflect it" card
  (fight.js `offer`, panel.js). The fall's card is the same kind of thing.
- **NPC cards** (`dm-kit/npcs/`, README there): `status: alive | dead | gone`, `met`, `actor`, and the
  `## Players know` part is the only text that reaches players. The DM writes one with a
  `[card <slug>]` block.
- **NPC movement** (#24): an NPC leaves by a door or the map's edge, its token is put away, and Build 2
  remembers named people who left ("Last known:", `people {op: list | forget | clear}`).
- **Offstage clocks** (DM Helper `offstage`): hidden, a goal and ordered steps each with a trace, pace
  "dice" by default (a hidden d10 each game day, a step on 8+). The guide says steps come only from
  an owned book or Dustin's plan (decision 11 makes one exception).
- **The system's Character Creation button** (Actors tab, `CharGenWfrp4e.start()`) works on a player
  login: where the player may not create actors, a logged-in GM makes the actor for them by socket
  (`apps/chargen/char-gen.js` 120-126, 367-386).
- **The sandbox**: players play flagged copies ("<PC> (Tutorial)", `world.tutorialCopy`); a reset puts
  copies, cards and the sandbox DM Helper journal back; a build deletes only sandbox-flagged
  documents. `dm-kit/sandbox/SANDBOX.md` is at its 8 KB limit.

## Decisions

Dustin's answers. Each line is the recommendation he said "recc" to.

Round 1 (2026-11-27):

1. **Two separate counts.** Body mutations against Toughness Bonus, mind ones against Willpower Bonus.
   A character falls when either count is MORE than its Bonus.
2. **The exact moment.** The character stops being the player's when the mutation that breaks the
   limit goes on the sheet. Before that the DM states the cost in one line and waits, so the player
   can spend Resilience to refuse it ("I Deny You!"). If they don't, the player describes the last
   moment, as with a death. From the DM's next reply the character is an NPC. Until then the DM never
   touches it.
3. **In a fight** the same, at once. The fallen takes its next turn as an NPC.
4. **What the fallen does first** is the DM's roleplay, from the mutations and how the character got
   there, leaning toward getting away, since a mutant is killed on sight. The party may stop or
   attack it by the normal rules. If it dies there, there is no hook.
5. **The table is told openly**, in one out-of-character line. The characters know only what they
   saw, which matters for a fall of the mind that shows nothing.
6. **The new character** is a normal new character with nothing carried over, or the player takes
   over a hireling the party already has (Core p. 309). No XP from the old one.
7. **No way back.** The fallen is never cured and never returns to its player. It can be met,
   bargained with, fought or killed.

Round 2 (2026-11-28):

8. **The sheet.** The player's sheet is kept exactly as it was, moved to a "Fallen" folder with the
   player's access taken off. The NPC the DM plays is a new NPC sheet made from it. Nothing is
   deleted; a wrong call is undone by giving the sheet back.
9. **What it carries.** Everything on its sheet, party goods it was holding included.
10. **What it knows.** The DM may use everything the character learned in play. What a player only
    said out of character does not count.
11. **The clock.** Every fallen who gets away gets one hidden clock with a goal and three to five
    steps, each with a trace. Steps come from the character's own story and from owned books for any
    cult or god (the one exception to "steps only from a book or Dustin's plan"). It does not cross
    the party's path until the player's new character is in play.
12. **Getting worse offstage.** It stays as it fell unless a clock step gives a reason, and then only
    by the book's mutation tables. No automatic growth.
13. **Mutations on the sheet.** This build does that one piece of #70: the player presses to roll the
    mutation, then "I Deny You!" or "Take it". Code refuses a handover unless the limit is truly
    broken on the sheet.
14. **Making the new character.** The player uses Foundry's Character Creation button on their own
    login. The DM answers rules questions and never builds it for them.
15. **The sandbox test.** Both kinds: lines in the automatic Sandbox check, and one test card line a
    player can run for real.

Settled by earlier rules, not asked: fair warning (full lethality, 2026-11-12); dice stand; the new
character comes in the way the player chooses; clocks and cards are hidden from every player, Dustin
and the old player included; an NPC leaves by walking out and is remembered (#24); builds bin and
never delete; DM tools are generic; PC against PC is allowed, so the party may attack the fallen.

## How it works

Words: a character is **near** the limit by its counts, **falling** from the moment its player takes
the mutation that breaks the limit, and **fallen** once the handover is done.

### 1. The counts

A pure function over a sheet gives: body count, mind count, Toughness Bonus, Willpower Bonus, how
many more of each kind it can take, and whether a limit is broken.

- Body = items of type `mutation` with type "physical", plus any item flagged `world.mutation:
  "physical"` (a Creature Trait given by the Physical table's "GM's Choice"). Mind = type "mental".
- A mutation item with no type is not guessed: it is reported to the DM to sort.
- The Bonuses are the sheet's own, as Foundry shows them at that moment, the new mutation's own
  change included (Fearful Concern takes 10 off Willpower and can itself break the mind limit).
- DM Helper `due` and `status` show the counts for every PC with one mutation or more:
  "Mutations: body 2 of 4, mind 1 of 4". A new DM Helper action lists them for all PCs.

### 2. Fair warning

- After every mutation a PC takes, code whispers that player (the usual private note) how many more
  of each kind the character can take before it is lost, and tells the DM the same.
- The DM guide says: when a character is one mutation from a limit, say so plainly in a whisper
  before any scene with a corrupting influence, and name "I Deny You!" (Core p. 171).
- `session-zero.md` gets one line on the limit beside its Resilience line.

### 3. The mutation card (decision 13)

When a PC has failed the Endurance test at the Corruption limit, a card goes to that PC's player. It
is the player's from start to end: no GM login and no DM line can press it.

- **How it starts.** Two ways in, one card. (a) The system's own test failed in the player's window
  (the number moved by the player's click: a Resist card, a Dark Deal): code sees the failed "mutate"
  test and posts the card by itself. (b) The DM set the number by a line and called the Endurance
  test: after the fail the DM writes `> Do: mutate <PC>`. A mutation from another cause (a spell, a
  place) is `> Do: mutate <PC>, other`: the same card, no Corruption points lost.
- **Roll.** One button, "Roll the mutation". Code rolls body or mind for the character's species
  (Core p. 183), then the table the world's settings name for that kind, in the open like any roll.
  A species the book's split does not list: the DM names it (`> Do: mutate <PC>, body` or `mind`).
- **The choice.** The card shows the result, what it does, and the counts after it. If it would
  break a limit it says so in plain words: "This is the fifth of the body. <Name> would fall to
  Chaos and be lost to you (Core p. 183)." Two buttons: "I Deny You! (one Resilience, for good; Core
  p. 171)", shown only with Resilience 1 or more, and "Take it". No timer. The card survives a reload.
- **I Deny You!** Resilience down by one for good. No mutation. No Corruption points lost: if the
  system already took them, code gives them back.
- **Take it.** The mutation goes on the sheet with its effects. Willpower Bonus Corruption points
  come off if this came from the Corruption test and the system has not already taken them. The
  warning of part 2 follows. If a limit is now broken, the character is **falling**: the sheet is
  flagged, and the DM is told at once, as a tripped watch is, with the facts for its one open line.
- The DM's part, in the guide: state the cost in one `> ` line when the card goes up and wait. Never
  press, never hurry, never choose. When the player takes it: tell the table in one out-of-character
  line (decision 5), ask the player for the last moment and stop. "Pass" is fine: then describe only
  what the others see.

### 4. The handover (decisions 2, 3, 8, 9)

In the reply after the player's last moment the DM writes `> Do: fall <PC>`. That line is the moment.

Code refuses the line, with the reason, unless all of these hold: the actor is a PC in this space;
it is flagged falling by its own player's press; a recount of the sheet still shows a limit broken.
A sandbox line touches only sandbox copies and a campaign line never touches a copy (the rule do.js
already has). There is no way to hand over a character that is not over the limit.

What the line does, in this order, reporting each step:

1. **The NPC sheet.** A new actor of type `npc` in an Actors folder "Fallen", made from the sheet:
   name, picture and token picture, species and details, every characteristic at the same total,
   Move, Wounds as they stand, Corruption, and every item (careers, skills, talents, traits,
   mutations, spells, prayers, psychology, injuries, criticals, diseases, trappings, weapons, armour,
   money), plus conditions and effects. Fate, Fortune, Resilience and Resolve are not carried: an NPC
   has them only where an owned book gives them. Its token is linked, so it is one person on every
   map. Code then compares the two sheets (each characteristic, Wounds, each skill total) and
   reports any difference instead of hiding it.
2. **The old sheet.** Moved to the "Fallen" folder, renamed "<Name> (before the fall)", every
   player's access set to none, the players who had it remembered on a flag, and any login's
   assigned character that pointed at it cleared. If "PC played from the GM login" named it, that
   setting is cleared. It is never changed again.
3. **Tokens.** Every token of the character in this space now points at the NPC sheet, in place:
   same spot, same Wounds and Conditions. Its old player no longer sees through it. In a running
   fight the combatant stays where it is in the order and its next turn is an NPC's turn (the turn
   sheet of #24).
4. **What hangs on the character.** Code does not settle these; it lists them in its answer for the
   DM: hirelings it employs in the wage ledger, open accounts (debts, promises) in its name, handouts
   it holds, a light it carries, watches set on it. Goods and handouts go with it (decision 9).
5. **Reminders.** Until an NPC card names this actor, and until it has a clock or is marked dead or
   caught, `due` and `status` carry "Fallen: <Name> has no card" / "no clock".

One shared test, `isFallen(actor)`, joins `party.js`, and every place that today asks only
`type === "character"` (listed above) asks through `isPC` or excludes the fallen, so the old sheet in
its folder is nobody's PC anywhere: no fight turn, no "PC has no player" warning, no whisper target.

**Undo, for a mistake only.** A DM Helper action for Dustin's out-of-character word puts it back:
the old sheet gets its name, folder, players and assigned character again, tokens point back, the
NPC sheet is binned. The DM never uses it in the story (decision 7).

### 5. The fallen as an NPC (decisions 4, 10)

The guide's new section, "A PC falls to Chaos", tells the DM:

- From the handover it is yours, like any NPC. What it does first comes from its mutations and how
  it got there. It usually tries to get away: a mutant is killed on sight (Core p. 184). Move it by
  the NPC movement rules; when it leaves, it is remembered where it went.
- The party may stop it, talk to it or attack it by the normal rules. Dice stand. If it dies, set
  the card to `status: dead` and make no clock.
- Write its card in the same reply or the next: `met: true`, `actor:` the NPC sheet, `source:
  "fallen PC, <date>, Core p. 183"`. Wants: its Motivation and its Ambitions or Grudges, twisted.
  Knows: what the character learned in play, from the campaign log (decision 10). "Feels about each
  PC" is now yours to write, from what happened at the table; it still never says what a PC feels.
  "Players know": only what the party saw of the fall.
- Never play it as its old player would want, and never ask the old player what it does.

### 6. The clock (decisions 11, 12; Build 2)

- `offstage add` takes two new fields: `fallen: "<NPC name>"` ties the clock to the fallen and clears
  its reminder; `lastWaitsFor: "<player login>"` holds the LAST step until that player owns a new PC.
  While held, `offstage list` says "waiting for <player>'s new character". `source` is "fallen PC
  (Core p. 183)".
- The guide: a goal and three to five steps, each with a trace the party could find. Steps come from
  the character's own story (Motivation, Ambitions or Grudges, debts, promises, people it knew,
  places it kept things) and, for any cult or god, only from owned books. Which power has it is read
  from its mutations and how its Corruption was earned. The last step is the one where it crosses
  the party's path. Pace is the usual hidden die; pause or slow it as the story needs.
- A step may say it changes. Then, and only then, `> Do: mutate <the fallen>, body | mind` rolls the
  book table and puts the result on the NPC sheet, with no card and no limit: it is already lost.
  A Chaos Spawn (Death on the Reik Companion p. 97) only as a step written from that page.

### 7. The new character (decisions 6, 14; Build 2 for the hireling)

- The player presses Character Creation on their own login, with a Gamemaster window open. Code
  notices a player who had no PC and now owns a character: it sets it as their assigned character
  if that is empty, tells the DM in the digest, and runs the sheet check on it.
- Taking over a hireling instead: a DM Helper action on Dustin's or the player's out-of-character
  word turns the hireling's NPC sheet into a character sheet owned by that player, by the same
  copy-and-compare as part 4, the hireling's wage line closed. Its Fate and Resilience: see
  "Readings".
- While a player has no character nothing may break: a test "for everyone" skips them, whispers
  reach them by login, the session opening and who's-at-the-table name them as a player without a
  character.
- The DM brings the new character in at the next sensible moment, the way the player chooses (the
  guide's rule for a death already says this; the new section points at it).

## The two builds

**Build 1: the fall.** Parts 1 to 5, the guide text, session zero's line, the sandbox pieces, and the
"no character" checks of part 7 with the Character Creation notice. After it the rule works end to
end; the DM makes the clock with today's `offstage add`.

**Build 2: the hook.** Part 6 (the two clock fields, the fallen's own `mutate`), the hireling
takeover of part 7, and the "no clock" reminder.

## Out of scope

- The rest of ticket #70: exposure cards, the fight-end Corruption list, Dark Whispers, a tainted
  thing carried. Only the mutation roll and its card are taken from it.
- NPCs' own Corruption and limits. Only a fallen PC's later mutations (part 6).
- Any cure, redemption or return to the player (decision 7).
- XP for the new character (decision 6).
- Code that writes the card or the clock by itself. The DM writes both; code only reminds.
- Building a Chaos Spawn stat block.
- A change to how exposure is called or who rolls the Endurance test.

## What it touches

Shared files, so this build runs alone, not beside another build in them (CLAUDE.md, "A build stays
out of the files another running build is changing").

- New in the narrator module: `fallen-engine.js` (pure: counts, species split, the refusals,
  sheet-to-sheet mapping and comparison) and `fallen.js` (the card, the handover, the notice of a new
  character). Timers from `clock.js`. `module.json`.
- `do.js` and `dm-kit/panel/do_lines.py`: the lines `mutate` and `fall`.
- `party.js` (`isFallen`), and the `type === "character"` places: fight.js, looks.js, hand.js,
  common-tongue.js, health.js, combat.js, dm-helper.js.
- `dm-kit/foundry/dm-helper.js`: the counts in `due` and `status`, a `fallen` action (list, undo;
  Build 2: takeover), the reminders, Build 2's two `offstage` fields.
- `dm-kit/CLAUDE.md`: the Corruption section's new lines, the section "A PC falls to Chaos", the Do
  line table, the fight brief's list of things that bring a fight back to the DM ("a PC about to
  fall"). `dm-kit/session-zero.md`: one line. `dm-kit/npcs/README.md`: the `source` wording.
- The sandbox: `sandbox.js` (a reset undoes a fall on a copy and removes the sandbox "Fallen"
  folder's sheets), `dm-kit/sandbox/check.json`, `test-card.json`, `tests.md`. `SANDBOX.md` is at its
  8 KB limit: add nothing to it, or trim as much as is added.
- Tests: `tools/test/fallen.test.mjs`, the do-line tests, `dm-kit/panel` tests for the new lines,
  and `tools/test/sandbox-check.test.mjs` (every new DM Helper action needs a check line).
- A build-test script for the PC step: `dm-kit/build-test/fallen/test-fall.mjs`.
- The world: an Actors folder "Fallen" (made on first use), and in the sandbox its flagged twin.
  No world change file is needed: nothing one-off is changed in the world.

## How to check it worked

### In the cloud, before the push

- `node --test tools/test/*.test.mjs`: the counts (each species split, an untyped mutation, a
  mutation that lowers its own Bonus, a "GM's Choice" trait), every refusal of `fall`, the sheet
  mapping, the clock's held last step.
- The panel's Python tests for the two new lines; `node --check` on each changed script.

### The PC step, on sandbox copies only

Before anything: a world backup, and the campaign's actors, journals and DM Helper journal recorded
for a before-and-after comparison (the Sandbox check already does this).

The script uses a test switch that lets the hidden login press the card **for a sandbox-flagged copy
only**. On a real PC the switch does nothing, and the script proves that first.

1. On a real PC and on a copy that is not over a limit, `> Do: fall` is refused with its reason, and
   nothing on the sheet changes. The test switch does not let the hidden login press a real PC's card.
2. A copy is given mutations to one under its body limit (a test order may change a copy's sheet).
   `due` shows "body N of N". The warning whisper names one more.
3. Corruption goes over the limit, the Endurance test fails, `> Do: mutate <copy>` posts the card.
   Roll: body or mind by the copy's species, then the table. The card names the fall.
4. "I Deny You!": Resilience one lower, no mutation, Corruption unchanged. Again, then "Take it": the
   mutation is on the sheet, Corruption is lower by Willpower Bonus, the copy is flagged falling, the
   DM's digest has the line.
5. `> Do: fall <copy>`: the NPC sheet exists in the sandbox "Fallen" folder and its characteristics,
   Wounds and skill totals match the copy's (the comparison is empty); the copy is renamed, in the
   folder, with no player owner and nobody's assigned character; the token on the hub points at the
   NPC sheet in the same spot; the answer lists a wage line and an open account planted on the copy.
6. The same during a sandbox fight: the combatant stays in the order and its next turn brings an NPC
   turn sheet, not a "Your turn" card for the player.
7. The old sheet is nobody's PC: `status` lists one PC fewer, `/health` has no "PC has no player"
   line for it, a test "for everyone" does not name it.
8. A `[card]` block naming the NPC sheet clears "has no card"; the fallen walks out by a door and
   `people {op: "list"}` has it with its last known place.
9. Build 2: `offstage add` with `fallen` and `lastWaitsFor`; days pass until the step before the last
   is reached and the list says it is waiting; a new character owned by that login lets the last
   step come. `> Do: mutate <the fallen>, body` adds one mutation with no card.
10. Undo puts the copy back as it was; a sandbox reset after a second fall does the same and leaves
    no NPC sheet, card or clock behind. The campaign is the same before and after.
11. A player login (not the hidden one) runs Character Creation to the end with the Gamemaster
    window open: the new sheet is theirs, is their assigned character, and the DM's digest says so.
    This step needs a real player login; if none is at hand, say it was not tested.

### In the sandbox, by a player

- The automatic Sandbox check gains lines for: the counts listing, the refusal of an early `fall`, a
  fall on a copy through the test switch, the undo. Green, and the campaign unchanged.
- The test card gains one line, and `tests.md` its entry:
  try "Fall to Chaos"; say "Corrupt me until I fall"; expect "The DM warns you, a card lets you roll
  the mutation and choose I Deny You! or Take it, you tell your last moment, and your character
  becomes the DM's. Then say 'skip ahead' until its clock leaves a trace. A reset gives it back."
- Dustin plays it once on his own copy. Things only he can judge: that the warning came in time,
  that the DM never acted for the character before the handover, that the card was clear, and that
  the fallen felt like the same person afterwards.

## Readings told to Dustin, not asked

- **The limit is checked when a mutation is taken**, with the Bonuses as the sheet shows them then.
  A later drop in Toughness or Willpower Bonus (an injury, a disease, a spell) does not make a
  character fall by itself; `due` shows the counts, and the next mutation decides. The book's words
  are "gain more mutations than".
- **A hireling taken over** (Build 2) gets Fate and Resilience as a new character of its species
  would at creation (the Attributes table, Core p. 33), the extra points placed by the player. The book says only
  that henchmen make good replacements.
- **A species the body-or-mind table does not list** is the DM's call, by a word on the line.
- **The fallen keeps the old character's name** on its NPC sheet and card. The kept sheet is renamed
  so two sheets never answer to one name.
