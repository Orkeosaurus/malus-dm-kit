# Brief: magic and prayers (casting by a line, miscasts, damage and effects applied)

Status: READY TO BUILD. Not built. Dustin answered "recc" to all eight round 1 questions
(2026-12-03, 11:57 PM ET) and "recc" to all three round 2 questions (11:58 PM ET), so every answer
under "Decisions" is his decision: do not re-ask. Spec issue: #93. Decides ticket #71 (the automation map
#60: ranks 8, 9 and 12 in `research/foundry-automation/takeover-list.md`, and #64's armour penalty).
QUEUED, Build 1 only (his round 2 answer 3): at the end of the build queue, after routine blows (#88): the
third of the eight automation builds, after Psychology. **Build 2 is NOT queued** (his round 2 answer 2).
Thread: "Design the open Foundry automation items" (design, Fable, 2026-12-03).
Build: two builds, each an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
Build 1 is an NPC who casts or prays. Build 2 is a player's caster: no player character casts or
prays today, so Build 2 stays written and out of the queue until one does (his round 2 answer 2).
**Both need `tests-by-code.md` Build 1.** What a spell looks like on the map is Effects you can see (#50,
Build 2, live), not this.

## Goal

A spell or a prayer runs by the book from one roll to its last effect with nobody doing sums. An
NPC casts by one line from the DM: real dice in the open, the miscast rolled, the damage and the
spell's effects put on its targets. A player casts from their own sheet, makes their own choices,
and the rest follows: the miscast or the Wrath of the Gods is rolled at once, the damage lands on
targets the player does not own, armour counts against the casting roll, and Sin is kept. The DM
tells the story and applies only what a table result says. Generic: any caster, any lore, any god.

## What the books say

Own words; the page or chapter is the source. This table's optional rules of 2026-11-15 are ON:
Winds of Magic channelling, overcasting and Malignant Influences replace Core's, with the Winds of
Magic miscast tables (`dm-kit/digests/wfrp4e-winds-of-magic-digest.md`).

| Fact | Where |
| --- | --- |
| Casting: a Language (Magick) Test; SL at or over the Casting Number casts. A double that succeeds is a Critical Casting: a Minor Miscast (unless Instinctive Diction) and one of three boons the caster picks. A double that fails is a Minor Miscast | Winds of Magic, revised spellcasting |
| Channelling: an Extended Test that takes the SL off a spell's Casting Number; channelled power cannot overcast; a failed cast after it loses the power and miscasts. Hurt or Surprised while holding power: a Hard (-20) Cool Test or lose it and miscast | Winds of Magic |
| Overcasting: spare SL buys one step from each column of the table, each column once | Winds of Magic |
| Malignant Influences: near a corrupting influence a failed cast or channel is a Minor Miscast and a Minor one becomes Major | Winds of Magic |
| Armour: -1 SL to casting and channelling for each Armour Point on the most armoured location; Metal wizards ignore metal, Beasts wizards ignore leather | Winds of Magic |
| A magic missile's hit location is the casting roll reversed; its Damage adds Willpower Bonus. A touch spell in a fight needs an Opposed Melee (Brawling) Test after the cast | Winds of Magic; Core p. 236 |
| Dispelling: an Opposed Language (Magick) Test against the caster, one a round | Winds of Magic |
| Prayers: a Pray Test. Sin is given by the GM for broken strictures. The Wrath of the Gods comes on a fumbled Pray Test, or when the units die is at or under the Sin total; the table adds +10 for each Sin; Sin then falls by one | Core pp. 217-218 |

## What is already there (so nothing is built twice)

- **The system does the test well** (`research/foundry-automation/system-outside-attacks.md`):
  the cast, channel and pray tests with the Winds of Magic settings, the Casting Number, channelled
  SL, ingredients, the lore attributes (12 of 13 scripted). 437 of 703 spells and 66 of 106 prayers
  in the owned modules have scripted effects; timed ones expire by the game clock.
- **What it leaves to a click**: the miscast and Wrath rolls are links on the card that anyone may
  press and nothing applies; overcasts are buttons for the roller; "Use" opens the card that holds
  Apply Damage and the effect buttons; **Apply Damage works only for a user who owns every target**,
  so a player's damaging spell does nothing to an enemy; Malignant Influence is a tick box; the
  armour penalty is not scripted at all; Sin is a number nobody keeps, and it can fall twice on a
  reroll (bug 12).
- **Today** an NPC's cast is "rolled in the DM's reply" (made up), and spell damage is a number the
  DM types into a `> Damage:` line. No PC casts or prays yet. The guide has no section for either.
- **The fight engine** (`fight.js`): `openTable` rolls a system table in the open; `> Damage:` and
  the after-damage steps (0 Wounds, criticals, `taken.js`, the blood effect). **`> Do: condition`**
  and **`> Do: sheet`** exist. **Effects you can see** already draws the circle, the miscast
  crackle and the prayer's light from the same chat cards, and has `dm-kit/build-test/effects/`
  with a magic test to start from.
- **The world rule for NPCs**: only what a stat block has (World CLI). An NPC casts only a spell on
  its sheet.

## Decisions

### Dustin's answers, round 1 (asked 2026-12-03 11:27 PM ET; "recc" to all eight, 11:57 PM ET; numbered as asked)

4. **A miscast or a Wrath of the Gods roll is made by code at once, in the open**, for an NPC and
   for a PC. The DM applies what the table says with its own lines.
2. **A test a spell forces on a PC stays owed until rolled** (see `tests-by-code.md`).

### Dustin's answers, round 2 (2026-12-03, "recc" to all three, 11:58 PM ET)

2. **Build 2 (a player's caster) is written but stays out of the queue** until someone plays a character
   who can cast or pray. Nobody in the party can today. When one can, tell Dustin it is ready to place.
3. **The queue.** The eight automation builds go at the end of the build queue, after routine blows (#88), in
   this order: tests by code Build 1, Psychology, magic and prayers Build 1, Corruption, disease and healing
   Build 1, disease and healing Build 2, tests by code Build 2, shopping. This brief's Build 1 is third.

### Settled by earlier answers (told, not asked)

- An NPC's roll is code's, in the open; a PC's test and a PC's choices are the player's (#68, Rule
  Zero): code never picks a PC's overcast, boon or target.
- A PC's loss is applied by code (#68): spell damage on a PC needs no click.
- The system's own test and effects are used; our code only presses what nobody presses, and adds
  the one rule nothing scripts (#60 answer 3).
- No new modules.

## How it works

### Build 1: an NPC casts or prays

**The lines** (rules lines like `> Attack:`, read by the same code path):

    > Cast: Cult Magus, Dart on Miri
    > Cast: Cult Magus, Blast on Miri and Gundrik, -10 the smoke, overcast damage, targets
    > Channel: Cult Magus, Blast
    > Pray: Father Dietrich, Blessing of Healing on Lambert

- The caster is a token on the scene. The spell or prayer must be on its sheet: if not, the line is
  refused and the answer lists what the sheet has.
- Code runs the system's own test from the table GM's window, no dialog, in the open, with the
  line's modifier and the armour penalty: -1 SL for each Armour Point on the caster's most armoured
  location, less metal for a caster with Arcane Magic (Metal) and leather for (Beasts). Nothing
  scripts that rule, so code adds it and names it in the answer.
- **Malignant Influence.** `> Do: influence on, the warpstone seam` sets a flag on the scene, and
  `> Do: influence off` clears it. While it is set, code ticks the system's own box on every cast
  and channel there, and the table state names it. A Dark Lore caster's own casting is skipped.
- `overcast <words>`: spare SL is spent on the named columns in the order written, as far as it
  goes, by the Winds of Magic table. Without the word nothing is spent, and the answer says how
  much SL was spare. Channelled power never overcasts.
- A Critical Casting's boon for an NPC: the extra Critical Wound if the spell does damage, else the
  one that stops a dispel. `, boon <name>` in the line picks another.

**What follows the roll, by code.**

1. A miscast or Wrath flagged on the test: the right table is rolled in the open at once
   (`openTable`), and its result is in the answer (decision 4).
2. A successful cast is used: the system's own "Use" step.
3. Damage: for each target, the system's own damage for that test (`applyDamage` with the test and
   the spell, the hit location from the reversed roll), then the fight engine's after-damage
   steps, exactly as after an `> Attack:`.
4. A touch spell in a fight on an unwilling target: the fight engine runs the Opposed Melee
   (Brawling) Test first (a PC defends as against any blow), and the spell lands only on a win.
5. Effects: the spell's scripted effect is put on each target. Where its script asks the target
   for a test, a PC's is given through the test engine (owed, in the player's window) and an
   NPC's is rolled in the open.
6. One answer, in the fight's own style: the roll against the Casting Number, the miscast if any,
   who took what, what effect is on whom and for how long, what is owed. A spell with no script
   (about a third of them) says so: "No scripted effect: apply it by the spell's text."

**What the DM applies.** A miscast or Wrath result (a Condition, damage, a lost voice), and an
unscripted spell's effect, with the lines it has: `> Damage:`, `> Do: condition`, `> Do: sheet`.
The answer names the line where one fits.

**The guide (Build 1).** The guide has no section for magic today and gains only a pointer: three
lines naming `> Cast:`, `> Channel:` and `> Pray:`, that code rolls and applies and the DM must not
do it again, and the look-up. The how-to (the lines' words, overcast and boon, what the DM applies
from a miscast or Wrath result, Malignant Influence) is a part (`guide/magic/npc-casting.md`),
carried by the first cast answer of a conversation. The rules of the game stay in the digests.
The guide (`dm-kit/CLAUDE.md`) is at its cap (`test_pages.py`: 149,000 bytes since guide look-ups #89 Build 2). This build adds
no net bytes to it: the by-hand steps it takes out pay for the few rule lines it adds, and the how-to goes in
a part, `dm-kit/guide/<subject>/<part>.md` (3 KB at most, first line `When: ...`), listed in
`dm-kit/guide/parts.json`. Where code raises the moment the part rides on that prompt (an `event`); where a
helper's answer starts it, on the answer (`tool`, live since #89 Build 2).

### Build 2: a player's caster (NOT queued: his round 2 answer 2)

A player casts, channels and prays from their own sheet, as the system has it, with their own
dialog and their own choices. Code does the rest.

- **The armour penalty and Malignant Influence** (Build 1's rules) reach the player's own dialog:
  when a PC's casting or channelling test opens, code fills the SL modifier with the armour
  penalty and a note ("-2 SL, armour"; nothing when it is 0), and ticks the influence box where
  the scene's flag is set. The player sees both before they roll.
- **The miscast or Wrath roll** is made by code at once in the open, as in Build 1, and told to the
  DM with the roll turn.
- **Choices stay the player's.** Overcasts, a Critical Casting's boon, ingredients and targets are
  the player's clicks on their own card. Code waits for them.
- **Damage and effects on tokens the player does not own.** The player presses the card's own
  Apply Damage and effect buttons. Where the system refuses because they do not own a target, our
  code carries the click to the table GM's window, which applies it (and the fight engine's
  after-damage steps, and a target's test through the test engine). A touch spell in a fight goes
  through the fight engine's Opposed Test first.
- **One turn for the DM.** A PC's cast with targets comes to the DM as one turn with the whole
  result, as a PC's weapon attack does, not as a roll turn and then a damage turn.
- **Held power and a blow.** When a character holding channelled power loses Wounds, the test
  engine gives a Hard (-20) Cool Test (a PC's is owed, an NPC's rolled). A fail empties the power
  and rolls a Minor Miscast in the open.
- **Dispelling.** The card's own Dispel button is the player's. An NPC dispelling a PC's spell is
  the DM's Opposed Test: the `roll` action for the NPC's Language (Magick) against the cast's SL.
- **Sin.** `sin` joins the fields of `> Do: sheet <PC>, sin +1`: the DM gives Sin when a stricture
  is broken and says why. The system counts it into the Wrath check and takes one off after. When
  a reroll makes it fall twice (bug 12), code puts one back and says so.
- **The guide** (Build 2's share): when to give Sin and the Rule Zero line (never choose a PC's
  overcast or target) join Build 1's part.

## Out of scope (do not build)

- Area templates placed or measured by code: the DM names who is in the area, from the map.
- An NPC's dispel as a line of its own.
- Rituals, grimoires, familiars, potions, warpstone and waystones beyond what their own scripts do.
- Writing effects for the unscripted third of the spells.
- What a spell looks like on the map (#50).
- Learning spells, XP and careers.
- New modules.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: new `magic-engine.js` (pure: the line, the
  overcast spend by the table, the armour penalty, the answer) and `magic.js`; `fight.js`
  (`openTable`, the after-damage steps and the touch test, called); `combat.js` or the rules-line
  reader (the three new lines); `do.js` (`influence`, `sin` in the sheet fields); `panel.js` (a
  PC's cast as one turn); `tests.js` (called); `effects.js` (read only: it keeps working).
- `dm-kit/panel/`: wherever `> Attack:` lines are read and counted (`fight_desk.py`, `gate.py`,
  `roll_desk.py`), `do_lines.py`, `do-config.json`, their tests.
- `dm-kit/CLAUDE.md` (three lines; no net bytes), a new guide part and `dm-kit/guide/parts.json`,
  `dm-kit/panel/pages.py` (its event), `dm-kit/table-rules.md`, `dm-kit/players-guide.md` (two lines for a
  caster, Build 2).
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `magic-engine.test.mjs`);
  `dm-kit/build-test/magic/`.
- It shares `fight.js`, `do.js`, `panel.js` and the guide with other builds: one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for the three lines'
grammar and refusals, the overcast spend (each column once, the order written, channelled power
never, the Winds of Magic table's steps), the NPC's boon, the armour penalty (most armoured
location, Metal and Beasts), the answer's wording, Sin put back after a reroll; the panel unit
tests; `node --check`; JSON parses.

The PC step, in the sandbox, after a world backup, with forced dice. The probe finds a caster in
the owned compendia for a sandbox NPC, and gives one sandbox copy of a PC a petty spell and a
blessing for the test (sandbox copies only; a sandbox reset removes them).

### Build 1, PC step

1. **Probe**: a cast run by code with no dialog and its result fields (the miscast flag, the
   overcast data, the damage); what "Use" makes; `applyDamage` with a test and a spell; how a
   scripted spell's effect asks a target for a test; the Wrath flag on a prayer.
2. `> Cast:` a damaging spell at a copy: public dice, the damage on the copy by the system's
   numbers, the hit location from the reversed roll, the fight engine's steps after, one answer.
3. A forced double that fails: the Minor Miscast table is rolled in the open once, and is in the
   answer. A forced double that succeeds: the miscast, and the boon.
4. `overcast damage, targets` with 3 spare SL: spent in that order by the table; with 0 spare:
   nothing, and the answer says so. After `> Channel:`: no overcast.
5. A spell not on the sheet: refused, the sheet's spells listed.
6. A scripted spell with a resist: the copy's test is owed in its player's window; a sandbox
   NPC's is rolled.
7. A touch spell in a fight: the Opposed Test first; on a loss nothing lands.
8. `> Pray:` with forced dice for the Wrath: the Wrath table rolled in the open with +10 a Sin.
9. A sandbox caster in mail: -1 SL for each Armour Point, named in the answer; with Arcane Magic
   (Metal) it is not. `> Do: influence on`: the box is ticked on the next cast there and a forced
   plain fail is a Minor Miscast; `off` clears it.
10. Effects you can see still shows its circle and crackle (its own check passes).
11. The "Sandbox check" macro is green. Nothing reached the campaign.

### Build 2, PC step

1. **Probe**: the cast dialog's fields our code may fill; the Malignant Influence box; where a
   player's Apply Damage click is refused and can be carried.
2. A copy in mail casts: the dialog opens with the armour penalty filled and noted; with Arcane
   Magic (Metal) it is not.
3. With `> Do: influence on` set, the copy's dialog opens with the box ticked.
4. The copy's forced miscast: rolled by code at once, in the roll turn.
5. The copy's damaging spell at a sandbox NPC, from a player login where there is one (else "try
   at the table"): Apply Damage pressed by the player lands, with the player's own overcasts; the
   DM gets one turn.
6. Held power, then a wound: the Hard Cool Test is owed; a forced fail empties it and miscasts.
7. `> Do: sheet <copy>, sin +1`; a prayer with a reroll: Sin falls once.
8. The "Sandbox check" macro is green. Nothing reached the campaign.

Watch list (a real table): the first real player caster; a spell whose script nobody has run.

## Readings told to Dustin, not asked

- An NPC casts only what is on its sheet.
- An NPC's overcasts and boon are the DM's to name in the line, with a plain default.
- A player presses their own overcasts and Apply Damage; code only makes the press work.
- The armour penalty is filled in for the player to see before they roll.
- Sin is given by the DM, in the open, with the reason.
