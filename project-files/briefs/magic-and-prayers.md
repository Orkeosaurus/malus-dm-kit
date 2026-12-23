# Brief: magic and prayers (casting by a line, miscasts, damage and effects applied)

Status: Build 1 LIVE, PC step PASSED 2026-12-15 (main e0e3c17 to bc7b829: `test-magic-lines.mjs` all 32 checks, effects `test-magic.mjs` all, panel tests; the sandbox check's one red line, do-options, predates it and needs the Gamemaster window open). Build 2 step 2a LIVE, PC step PASSED 2026-12-23 (thread "Build magic Build 2 (a player's caster)"; main 58188e2 to 4d5d077; run 3: `test-pc-casting.mjs` 54/54, `test-magic-lines.mjs` 32/32, `tests-by-code/test-tests.mjs` 62/62; effects `test-magic.mjs` 420/420 on run 2's second go): `magic-pc.js`, guide part `guide/magic/pc-casting.md`, Do lines `casting`/`praying`/`interrupt`/`vent`. See "Step 2a as built". Step 2b LIVE, PC step PASSED 2026-12-23 (main 64ba0f8f, test fix 2f9d7bd1; run 2: `test-pc-praying.mjs` 64/64, `test-pc-casting.mjs` 54/54, `test-magic-lines.mjs` 32/32; sandbox check 202 green, its one red line do-options needs a player in the game; effects `test-magic.mjs` not run again): `magic-dispel.js`, guide parts `guide/magic/sin.md` and `dispel.md`. See "Step 2b as built". #93 is done. Was: READY TO BUILD. Dustin answered "recc" to all eight round 1 questions
(2026-12-03, 11:57 PM ET) and "recc" to all three round 2 questions (11:58 PM ET), so every answer
under "Decisions" is his decision: do not re-ask. Spec issue: #93. Decides ticket #71 (the automation map
#60: ranks 8, 9 and 12 in `research/foundry-automation/takeover-list.md`, and #64's armour penalty).
QUEUED, both builds. Build 1 (his round 2 answer 3): at the end of the build queue, after routine blows
(#88): the third of the automation builds, after Psychology. **Build 2 is QUEUED right after Build 1**
(Dustin, 2026-12-04, 4:48 AM ET: "player spellcasting needs to be added 100% as well as npc spells"; this
replaces his round 2 answer 2, which held it back until a PC could cast or pray).
Threads: "Design the open Foundry automation items" (design, Fable, 2026-12-03); "Queue player spellcasting
build" (design, Fable, 2026-12-04: Build 2 checked against the books and filled in, see "Build 2").
Build: two builds, each an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
Build 1 is an NPC who casts or prays. Build 2 is a player's caster, in two steps that are each pushed and
PC-tested before the next: **2a, a player's spells**; **2b, a player's prayers, Sin and dispelling**. No
player character casts or prays today, so Build 2 is proved on sandbox copies.
**Both need `tests-by-code.md` Build 1.** What a spell looks like on the map is Effects you can see (#50,
Build 2, live), not this.
**Nothing is open.** The three questions of 2026-12-04 were answered "recc" the same day (9:12 PM ET): see
"Dustin's answers, 2026-12-04".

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
| A failed Test may be rerolled with Fortune, once, and the reroll stands; a Dark Deal is a reroll too. A success cannot be rerolled | Core pp. 171, 182 |
| A caster who holds power and does something other than cast with it is interrupted. At the start of their turn they may spend their Action to let the power go safely | Winds of Magic, Channelling Test |
| A critical Channelling Test (a passed double) adds Willpower Bonus SL and brings a Minor Miscast unless the caster has Aethyric Attunement; a failed double is a Minor Miscast | Winds of Magic |
| A spell can be in effect only once: it must end or be dispelled before the same caster casts it again. Bonuses and penalties from spells do not add up: the best and the worst count. The caster must be able to speak (a hindered voice is one step harder) and to see the target. The same holds for a Blessing or a Miracle | Winds of Magic, Spellcasting Limitations; Core pp. 217, 236 |
| A caster gains +1 Advantage when casting at a target that already had a spell of the same Lore cast on it that Round | Winds of Magic, Advantage and Magic |
| A spell not memorised is cast from a grimoire with both hands free and its Casting Number doubled | Winds of Magic, Grimoire |
| A lasting spell is dispelled by an Extended Language (Magick) Test up to its Casting Number, an Action a roll; +1 SL on a caster's own spell | Winds of Magic, Dispelling Persistent Spells |
| Places change casting: Low saturation -1 SL, Heavy +1 SL to the dominant Lore, Extreme +2 and +1 to the others; a dampening waystone -2 SL to casting, +2 SL to dispelling; unfit dress -1 SL at the GM's word | Winds of Magic, saturation and waystones; Repelling the Winds |
| Sin: 1 to 3 for one breach, by its weight, with no upper limit to the total; only the Blessed (Bless or Invoke) are watched. A pious deed and a passed Pray Test may take Sin off, at the GM's word; otherwise only the Wrath does | Core pp. 217-218 |
| A Blessing: one extra of Range (+6 yards), Targets (+1) or Duration (+6 Rounds) for each +2 SL. A Miracle's own text says what its SL buys | Core p. 220, pp. 221-228 |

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

2. ~~Build 2 (a player's caster) is written but stays out of the queue until someone plays a character
   who can cast or pray.~~ **Replaced 2026-12-04** (below).
3. **The queue.** The eight automation builds go at the end of the build queue, after routine blows (#88), in
   this order: tests by code Build 1, Psychology, magic and prayers Build 1, Corruption, disease and healing
   Build 1, disease and healing Build 2, tests by code Build 2, shopping. This brief's Build 1 is third.
   (Since 2026-12-04 this brief's Build 2 is fourth, before Corruption: below.)

### Dustin, 2026-12-04, 4:48 AM ET (in another chat, passed on by the coordinator)

- "player spellcasting needs to be added 100% as well as npc spells". **Build 2 is queued right after
  Build 1**, whether or not a PC can cast or pray yet. "100%" is read as: every rule of casting,
  channelling, miscasts, dispelling, praying and Sin that the books give a player's character is in Build
  2, or is named under "Out of scope" with the reason.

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

### Build 2: a player's caster (QUEUED 2026-12-04, right after Build 1)

A player casts, channels and prays from their own sheet, as the system has it, with their own
dialog and their own choices. Code does the rest. Two steps, each pushed and PC-tested before the
next. Everything here that also fits an NPC's `> Cast:`, `> Channel:` or `> Pray:` (the standing
modifiers, the spell already in effect, the Advantage for the same Lore, the dispel) is added to
Build 1's lines in the same step.

#### Step 2a: a player's spells

**Before the roll: what code fills in.** When a PC's casting or channelling dialog opens, in the
player's own window:

- **The armour penalty** (Build 1's rule) goes in the SL modifier with a note ("-2 SL, armour";
  nothing when it is 0).
- **Malignant Influence**: the box is ticked where the scene's flag is set.
- **A standing modifier** (below) is added with its reason.
- The player sees all of it before they roll and cannot take it out: code sets it again when the
  roll is made. What the player adds of their own stays.
- **A spell already in effect.** Where the caster's earlier casting of the same spell left a
  scripted effect that is still on a token on the scene, the dialog does not open and the player is
  told who it is on and that it must end or be dispelled first. A spell with no script cannot be
  seen by code: the DM rules that one.
- **A spell not memorised** is cast from a grimoire: the Casting Number is doubled. The probe finds
  whether the system doubles it; where it does not, code does, with a note in the dialog.
- **In a fight** the dialog's "Channel until success" box is off and cannot be ticked: one
  Channelling Test an Action. Outside a fight it is the player's.

**A standing modifier** is how a place, a miscast or the Wrath of the Gods reaches a roll the DM
does not start:

    > Do: casting Lambert, -10, 6 rounds, Cloying Tongue
    > Do: casting Lambert, none, 4 rounds, Speak in Tongues
    > Do: casting here, -1 SL, the Winds are thin
    > Do: casting here, +1 SL Ghyran, the old grove
    > Do: praying Sister Anna, -10, 5 rounds, Heed My Lessons
    > Do: casting Lambert, off

- Who: a character (a PC or an NPC token) or `here` (the scene, as `influence` is).
- What: a Difficulty change in tens (a hindered voice is `-10`), an SL change (`-1 SL`), or `none`
  (no cast, channel or prayer at all: the dialog does not open and says why). A Lore or a Wind
  after an SL change keeps it to that Lore. `casting` counts for Casting and Channelling Tests,
  `praying` for Pray Tests.
- How long: `N rounds`, `N minutes`, `N hours`, `N days`, or nothing (until `off`). On a character
  it is put on the sheet as an effect with that time, so the player sees it and the system's own
  clock ends it (the probe proves rounds count down in a fight; if they do not, the fight's round
  end takes them off). On `here` it is a flag on the scene, until `off`.
- Several add up, as the book's modifiers do, inside the book's limits (Core p. 153). The table
  state names each one that stands.
- An NPC's `> Cast:`, `> Channel:` and `> Pray:` count them the same way and name them in the answer.

**The miscast, and Fortune.** A miscast is rolled by code in the open, as in Build 1 (decision 4),
on the table the card's label names, after an ingredient has done its work.

- After a **successful** roll (a Critical Casting, a critical Channelling Test) it is rolled at
  once: nothing can reroll a success.
- After a **failed** roll the player may reroll (Fortune or a Dark Deal), so the fight engine's own
  hold is used (`fight.js` `holdFor`, `REROLL_MS`, `DEAR_MS`): 15 seconds when the player holds
  Fortune, 30 seconds for a Major Miscast, Fortune or not. The table sees one line ("A Minor
  Miscast is coming: Lambert may reroll") and the player has a "take it now" button. A reroll
  inside the wait is the roll that counts, and the first roll's miscast is never rolled. The reroll
  stands: its own miscast is rolled at once.
- The same hold comes before any miscast that follows a PC's failed roll (the Cool Test for held
  power, below).
- The result is told to the DM in the cast's one turn. The DM applies it with its lines, among them
  the standing modifier above.

**Choices stay the player's.** Targets (set with Foundry's own targeting before the cast), an
ingredient, overcasts, a Critical Casting's boon, whether to cast at all. Code never picks one.

**What follows the roll.**

- A cast that needs nothing chosen (targets set, no spare SL, no boon to pick) is used and applied
  by code at once, as an NPC's is in Build 1: "Use", the damage, the effects, the fight engine's
  steps after damage, a target's test through the test engine.
- A cast with something to choose waits for the player: they press the card's own overcast buttons
  and the boon, then one gold button in their pending list ("Dart: apply to the Goblin") that does
  the rest. Until it is pressed the cast is owed like an owed test: the button stays, the table
  state says "Lambert's Dart is cast, not yet applied", nothing times out.
- **Damage and effects on tokens the player does not own.** Where the system refuses the card's
  own Apply Damage or an effect button because the player does not own a target, our code carries
  the click to the table GM's window, which applies it. Another PC is a target like any other
  (`pc-vs-pc.md`): the damage lands by code and a resist is that player's owed test.
- A touch spell on a target in a fight, or on one who is unwilling: the fight engine's Opposed
  Melee (Brawling) Test first, the PC's side rolled by the player. It lands only on a win.
- A cast with no target set, for a spell that needs one: nothing is applied and the button asks
  for a target first.

**One turn for the DM.** A PC's cast comes to the DM as one turn with the whole result, as a PC's
weapon attack does, not as a roll turn and then a damage turn: the spell, the roll against the
Casting Number with what was filled in ("-2 SL armour, Malignant Influence"), the miscast if any,
the player's overcasts and boon, who took what, what effect is on whom and for how long, what is
owed. A spell with no script says "No scripted effect: apply it by the spell's text."

**Held power.**

- The table state names it: "Lambert holds 4 SL of Aqshy".
- **Hurt or Surprised.** When a character holding power loses Wounds or gains Surprised, the test
  engine gives a Hard (-20) Cool Test (a PC's is owed, an NPC's rolled). A fail empties the power
  and rolls a Minor Miscast in the open, after the hold above.
- **Any other distraction** is the DM's call: `> Do: interrupt Lambert, the roof comes down` gives
  the same test. It is also the line for a caster who holds power and spends their turn on
  something else.
- **Letting it go.** `> Do: vent Lambert`, on the player's word, at the start of their turn and for
  their Action: the power is emptied, no test, no miscast. The DM never vents a PC's power by its
  own choice (Rule Zero).
- A cast empties the power, as the system does.

**The guide and the players' guide (2a).** A new part, `guide/magic/pc-casting.md` ("When: a PC
casts or channels"), carried by the first PC cast turn of a conversation: what code has already
done and must not be done again, the three lines above (`casting`, `interrupt`, `vent`), what the
DM applies from a miscast, where to look a spell up, and the Rule Zero line (never choose a PC's
target, overcast, boon, dispel or vent; never narrate a spell as cast before its turn arrives).
The guide itself gains no net bytes. `players-guide.md`, "Magic": about eight lines on targeting
first, casting from the sheet, what is filled in, the miscast and the reroll wait, the gold apply
button, and venting.

##### Step 2a as built (2026-12-23)

What the PC test settled, for step 2b to build on (WFRP4e 10.1.2):

- The numbers code adds are shown in the player's dialog and added when they submit it. A cast's target number is worked
  out as the dialog closes (`preData.target`), so a -10 goes on that as well as on `testModifier`; a prayer's is
  worked out the same way (read for step 2b, 2026-12-23). Only a channel adds `testModifier` when it is rolled.
- The system sets a cast's targets aside on every roll, so a reroll and a +1 SL lose them: `magic-pc.js` keeps them in
  its flag on the card.
- A Fortune reroll makes a new card and keeps the numbers; a +1 SL rolls the same card again. Code hears both: the later
  result stands in place of the earlier one, unless code had applied it.
- The system offers a Fortune reroll only on a Test that failed, so only those wait before a miscast.
- The system doubles an unmemorised spell's Casting Number itself: code only says so.
- `> Do: owed drop <PC>, <spell>` lets go of a cast that will not be applied; without the spell it is about tests only.
- Two faults of the overcasting, found by reading the system for step 2b and fixed with it (no PC casts yet, so no table
  met them): an overcast bought after Total Power was taken for a new roll, and the tens die added again each time; and
  Fortune's +1 SL counted from the SL an overcast had left, and spent a second ingredient. A player's card drawn again by
  the Gamemaster window also hid its roll from the players.

#### Step 2b: a player's prayers, Sin and dispelling

**Prayers.** A PC prays from their sheet. Everything in 2a holds for a Blessing or a Miracle where
it fits: the standing modifier (`praying`), the prayer already in effect, the carried clicks, the
gold apply button, one turn for the DM. Armour, Malignant Influence and channelling have no part
in a prayer. The prayer's extras for SL are the player's clicks on their own card.

**The Wrath of the Gods** is rolled by code in the open, at +10 a Sin, with the same hold as a
miscast: at once after a passed Pray Test whose units die is at or under Sin, after the wait when
the test failed (30 seconds, Fortune or not). The DM applies the result with its lines, among them
`> Do: praying`, and gives any Penance in the story.

**Sin.**

- `sin` joins the fields of `> Do: sheet <PC>, sin +1` (also `-1`, or a number): the DM gives Sin
  when a stricture is broken, 1 to 3 by the weight of the breach, in the open, with the reason.
  `sin -1` is also how a pious deed and a passed Pray Test take Sin off, at the DM's word.
- The player sees their Sin on their sheet. The table state names a PC's Sin when it is over 0.
- **Sin falls by one for a prayer that brought the Wrath, once.** The system takes one off on every
  roll of the test, a reroll and an edit included (bug 12), and it would check the reroll against
  the lowered number. So code puts the system's point back as soon as it is taken, and takes one
  off itself after the Wrath table is rolled. A first roll whose Wrath was rerolled away costs no
  Sin.
- Sin is for the Blessed (the Bless or Invoke Talent). The line works on any character, since the
  book lets the GM turn the Wrath on anyone who insults a god.

**Dispelling.**

- **A PC is offered the dispel.** When an NPC's cast reaches its Casting Number, each PC who has
  Language (Magick), is not Surprised, Stunned or Unconscious, has not dispelled this Round, and is
  a target of the spell or within their Willpower in yards of one they can see, gets two buttons in
  their pending list: "Dispel Blast (Language (Magick) against +3 SL)" and "Let it come". The
  spell's use, damage and effects wait for the answer as a blow waits for a PC's defence: code
  never answers for the player, the table state names who is waited for, and the DM may prompt.
  "Dispel" rolls the system's own Dispel
  for that PC: if they win nothing lands, and if they lose the cast goes on at the SL the system
  leaves it. A cast made Unstoppable by its boon offers nothing.
- **An NPC dispels by a plain default.** An NPC that has Language (Magick), is not Surprised,
  Stunned or Unconscious and is a target of a spell (a PC's or another NPC's) dispels at its first
  chance each Round: code rolls the system's Dispel for it in the open before the spell is used,
  and the result is in the cast's one turn. `> Do: dispel <name>, off` (and `on`) is the DM's
  switch for an NPC that would not, or should not. This replaces the older plan of a `roll`
  action after the fact, which came too late to stop the spell.
- A PC's own card keeps the system's Dispel button for anything the offer does not cover.
- **A lasting spell** is dispelled by an Extended Language (Magick) Test up to its Casting Number:
  `> Test for Lambert: Language (Magick), extended 4, the web` once tests by code Build 2 is live
  (+1 SL on the caster's own spell is written in the line). Until then the DM asks for the test
  each Round and adds up the SL itself. When it is done the DM takes the effect off with the line
  it has.

**Advantage for the same Lore.** Code keeps, for the Round, which tokens had a spell of which Lore
cast on them. A caster (a PC or an NPC) whose spell has such a token among its targets gains +1
Advantage as they cast: it counts in that test and stays on the caster afterwards, by the
Advantage rules in force. The answer names it. Outside a fight there are no Rounds and nothing is
kept.

**The guide and the players' guide (2b).** A new part, `guide/magic/sin.md` ("When: a PC prays, or
one of the Blessed breaks a stricture"): where a god's Strictures are (the god's page in Core
chapter 7, by the guide's look-up, once for a Blessed PC and then kept in the campaign's notes),
the 1 to 3 scale with the book's Myrmidia example in our own words, his answers 1 and 2 of
2026-12-04 (one warning before Sin; Petty Concerns), how Sin comes off, how a Wrath result is applied and what a Penance is. `pc-casting.md`
gains the dispel offer and `> Do: dispel`. `players-guide.md`: about six lines on praying, Sin on
the sheet, and the two dispel buttons.

##### Step 2b as built (PASSED on the PC 2026-12-23)

Where it is: `magic-pc.js` (prayers, Sin), `magic-dispel.js` (new: dispelling, the Round's record), `magic-engine.js` ("Build
2b": the pure rules), `magic.js` (an NPC's cast split where it may wait), `do.js` and `do_lines.py` (`sheet ..., sin`,
`dispel`), the guide parts `guide/magic/sin.md` and `dispel.md`. Tests: `tools/test/magic-pray*.test.mjs`,
`magic-dispel.test.mjs`; the PC step's `dm-kit/build-test/magic/test-pc-praying.mjs`.

What differs from the text above, and why (the system's own code read on the PC, WFRP4e 10.1.2):

- **The dispel is judged by our code, not by the system's Dispel.** The system answers a dispel by rolling the cast's
  card again with its SL less: there a double or a Fortune +1 SL of the cast's survives any dispel, the targets are lost
  and a second ingredient is spent. So the player rolls Language (Magick) from their gold button, the table's window weighs
  the two by the book (the higher SL, a tie to the higher skill; lost, the cast goes on at the SL left and fails if that
  is short of its Casting Number), and sets the card. The system's own Dispel on a card with an offer open counts as the
  offer's; on any other card it stays the system's.
- **The system's Sin is never taken** (rather than taken and put back): the Wrath is out of its sight while it finishes
  a player's prayer card, and code takes the one point after the table is rolled.
- **An offer ends without the player only when they have left the game** (a minute after). A reload of the Gamemaster
  window goes on waiting. A dispel that falls short waits 15 seconds for Fortune when a reroll or +1 SL could still count.
- An NPC dispels only an unwanted spell: the line's `willing` or `unwilling`, else its side against the caster's.
- A Petty spell is of no Lore, so it brings no same-Lore Advantage. An Arcane spell counts as its caster's Lore.
- **What a player bought is given back when a dispel comes after it** (an NPC targeted only as they press apply): the spell
  waits for them again, with the SL that is left. (Found in the code review, with the five that follow.)
- One dispel a Round holds with two spells waiting: the second has only "let it come" till the next Round.
- A dispel waiting for its Fortune when the Gamemaster window reloads counts as it was rolled; a player who left
  meanwhile has their minute again.
- A Fortune reroll spent after the Wrath was rolled brings no second Wrath and no second Sin.
- The Round's record has a player's spell from when it is cast, not from when it is applied.
- Two guide parts, not one: `sin.md` when a PC prays or nears a stricture, `dispel.md` when a dispel waits or came.

## Out of scope (do not build)

- Area templates placed or measured by code: the DM names who is in the area, from the map. A
  player's own template from the card is the system's.
- Range and line of sight measured by code: the player and the DM judge them from the map.
- An NPC's dispel as a rules line of its own (Build 2 gives NPCs a default and a switch).
- Rituals, familiars, potions, warpstone, power stones, enchanted staffs and waystones beyond what
  their own scripts and a standing modifier do. A random vortex's path is the DM's, by the Winds of
  Magic tables.
- Writing effects for the unscripted third of the spells and prayers (his answer 3 of 2026-12-04: left to the DM's hand, and a
  spell or prayer a PC learns that has no script gets a small build of its own then).
- "Bonuses from spells do not add up" worked out by code: it is told in the guide part, and the DM
  takes off the lesser effect.
- Perceiving the Winds (Second Sight, Magical Sense): a test line, or the unseen `notice` roll of
  tests by code Build 2.
- Buying ingredients (shopping, #95) and gathering them (an Endeavour).
- The optional rules not switched on at this table (Core's "The Swirling Winds" and "Preach It,
  Sister!"): the DM sets a Pray Test's Difficulty as it sets any test's.
- What a spell looks like on the map (#50).
- Learning and memorising spells, XP and careers (`xp-by-the-book.md`).
- New modules.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: new `magic-engine.js` (pure: the line, the
  overcast spend by the table, the armour penalty, the answer) and `magic.js`; `fight.js`
  (`openTable`, the after-damage steps and the touch test, called); `combat.js` or the rules-line
  reader (the three new lines); `do.js` (`influence` in Build 1; `casting`, `praying`,
  `interrupt`, `vent`, `dispel` and `sin` in the sheet fields in Build 2); `panel.js` (a PC's cast
  as one turn; the gold apply, "take it now" and dispel buttons in the pending list); `tests.js`
  (called); `effects.js` (read only: it keeps working).
- Build 2 also: the hooks that fill a player's dialog (in `magic.js`, running in each player's
  window); the table state (`party.js` or where the `[Table state ...]` block is made: held power,
  standing modifiers, Sin, a cast not yet applied, who is waited for); `round-end.js` (read: a
  Round's end clears the same-Lore record and, if the probe needs it, ends a modifier in rounds).
- `dm-kit/panel/`: wherever `> Attack:` lines are read and counted (`fight_desk.py`, `gate.py`,
  `roll_desk.py`), `do_lines.py`, `do-config.json`, their tests.
- `dm-kit/CLAUDE.md` (three lines; no net bytes), guide parts (`guide/magic/npc-casting.md` in
  Build 1; `pc-casting.md` in 2a; `sin.md` in 2b; 3 KB each at most) and `dm-kit/guide/parts.json`,
  `dm-kit/panel/pages.py` (their events), `dm-kit/table-rules.md`, `dm-kit/players-guide.md`
  ("Magic": about fourteen lines over Build 2's two steps).
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `magic-engine.test.mjs`);
  `dm-kit/build-test/magic/`.
- It shares `fight.js`, `do.js`, `panel.js` and the guide with other builds: one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for the three lines'
grammar and refusals, the overcast spend (each column once, the order written, channelled power
never, the Winds of Magic table's steps), the NPC's boon, the armour penalty (most armoured
location, Metal and Beasts), the answer's wording; the panel unit tests; `node --check`; JSON
parses. Build 2 adds tests for: the standing modifier's grammar, its sum and its refusals; what
is filled into a dialog; when a miscast or the Wrath waits and for how long (a success never, a
failed roll with and without Fortune, a Major Miscast, a reroll that counts); when a cast is
applied at once and when it waits for the button; held power's interrupt and vent; Sin's count
over a roll, a reroll and an edit; who is offered a dispel and which NPC dispels by default; the
same-Lore Advantage over a Round.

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

Each step is its own PC step, on sandbox copies only, from a player login where there is one (else
"try at the table" is written beside the check and told to Dustin).

**Step 2a.**

1. **Probe**: the cast and channel dialogs' fields our code may fill and set again at the roll; the
   Malignant Influence box and the "Channel until success" box; whether an unmemorised spell's
   Casting Number is doubled by the system; an effect made by code with a time in rounds, minutes
   and hours, and what ends it; where a player's Apply Damage and effect clicks are refused and can
   be carried; where held power is kept.
2. A copy in mail casts: the dialog opens with the armour penalty filled and noted, and unticking
   it changes nothing; with Arcane Magic (Metal) it is not there.
3. With `> Do: influence on` set, the copy's dialog opens with the box ticked.
4. `> Do: casting <copy>, -10, 2 rounds, test`: in the dialog with its reason, on the sheet, gone
   after two Rounds. `casting here, -1 SL`: in the dialog until `off`. `none`: the dialog does not
   open and says why. An NPC's `> Cast:` counts the same ones.
5. A forced failed double with Fortune on the copy: one line to the table, the wait, a reroll
   inside it counts and the first miscast is never rolled. The same with no reroll: the miscast is
   rolled once when the wait ends. A forced Critical Casting: rolled at once.
6. The copy's damaging spell at a sandbox NPC with nothing to choose: applied at once, the fight
   engine's steps after, one turn for the DM with every number. With spare SL: it waits, the
   player's overcasts count, the gold button applies it, and the table state names it meanwhile.
7. A scripted lasting spell cast twice: the second dialog does not open and names who it is on.
8. Held power: the table state names it; a wound gives the owed Hard Cool Test and a forced fail
   empties it and miscasts; `> Do: interrupt` gives the same test; `> Do: vent` empties it with no
   test. In a fight "Channel until success" cannot be ticked.
9. A touch spell at a sandbox NPC in a fight: the Opposed Test first; on a loss nothing lands.
10. Effects you can see still passes its own check. The "Sandbox check" macro is green. Nothing
    reached the campaign.

**Step 2b.**

1. **Probe**: the prayer dialog and card; when the system takes Sin off; the Dispel button's own
   function and what it leaves of the cast's SL; how far apart two tokens are and whether one sees
   the other.
2. The copy prays a Blessing at another copy: the carried click lands, one turn for the DM.
3. `> Do: sheet <copy>, sin +2`: on the sheet and in the table state. A passed prayer with a
   forced units die of 1: the Wrath is rolled at once at +20, and Sin is 1 after. A failed one with
   a reroll that brings no Wrath: no Wrath roll, Sin still 2. An edit of the test changes nothing.
4. `> Do: praying <copy>, none, 2 rounds, test`: the prayer dialog does not open.
5. A sandbox NPC's `> Cast:` at the copy (given Language (Magick) for the test): the two buttons,
   the spell waits; "Dispel" with a forced win stops it; "Let it come" lets it land; a second
   spell the same Round offers nothing.
6. The copy casts at a sandbox NPC that has Language (Magick): the NPC's dispel is rolled in the
   open before the spell is used; with `> Do: dispel <npc>, off` it is not.
7. Two casts of one Lore at one token in a Round: the second caster gains +1 Advantage and the
   answer names it; in the next Round it does not.
8. The "Sandbox check" macro is green. Nothing reached the campaign.

Watch list (a real table): the first real player caster and the first real Blessed; a spell whose
script nobody has run; a dispel offer in a crowded Round.

## Readings told to Dustin, not asked

- An NPC casts only what is on its sheet.
- An NPC's overcasts and boon are the DM's to name in the line, with a plain default.
- A player presses their own overcasts and Apply Damage; code only makes the press work.
- The armour penalty is filled in for the player to see before they roll.
- Sin is given by the DM, in the open, with the reason.

Added 2026-12-04, with Build 2's fill-in (each follows the book or an earlier decision of his):

- A PC's miscast or Wrath after a failed roll waits for a reroll, by the fight engine's own times;
  after a success it is rolled at once (decision 4, and fights by code's Fortune hold).
- A cast with nothing left to choose is applied by code; one with a choice waits for the player's
  one gold button and never times out (decision 2's owed rule).
- A place, a miscast or a Wrath result reaches a player's roll as a standing modifier the DM sets
  with one line.
- A caster who can dispel is asked, and code never answers for them. An NPC caster dispels by
  default, since an NPC's choice is the DM's and the DM is not in the turn.
- Sin falls once for a prayer that brought the Wrath; the system's double count is undone.
- Unvented power, a spell already in effect, a grimoire's doubled number and the Advantage for the
  same Lore are kept by code, by the Winds of Magic text.

## Dustin's answers, 2026-12-04 ("recc" to all three, 9:12 PM ET, thread "Queue player spellcasting build")

His decisions: do not re-ask. None changes code. 1 and 2 are lines of `guide/magic/sin.md` (step 2b).

1. **A warning before Sin.** The DM warns once, plainly, the first time each stricture is about to
   be broken; after that Sin lands without a warning. (Core p. 217, a kind GM's warning; it is this
   table's "fair warning, once" rule.)
2. **Core's option "Petty Concerns" (p. 220) is ON.** Leaning on the same Blessing again and again
   in one scene, or on one target or one injury, brings 1 Sin, after one warning. It joins the
   optional rules in `dm-kit/table-rules.md` and the players' guide when step 2b is built.
3. **The spells and prayers with no script stay by hand.** About a third of those in the owned
   modules have no scripted effect: the answer says so and the DM applies the spell's text with its
   lines. When a PC learns a spell or a prayer that has no script, a small build scripts that one:
   tell Dustin then. Nobody scripts all 300 now.
