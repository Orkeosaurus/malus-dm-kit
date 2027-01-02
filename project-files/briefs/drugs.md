# Brief: drugs, craving and a pipe to smoke

Status: **READY.** Dustin took every recommended answer of round 1 on 2027-01-01 10:34 PM ET ("recc"). Don't re-ask.
One build with one PC test, at the END of the queue, after #216's two.
Design thread: "Research drugs and smoking in the game" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #217. The facts and pages: `project-files/research/drugs-and-smoking.md`. DotR-C = Death on the Reik Companion; 2e = the second edition rulebook.

## Goal

A character who takes a drug gets what the book says, for as long as it says, and their player sees it on their own screen. Two drugs can leave a craving. A pipe is only a pipe. It is drunk mode
(#182) again: the DM writes a line on the player's word, and code does the Tests, the sheet and the hours. Generic: any campaign.

## Decisions (round 1)

1. **One build, on drunk mode's pattern,** with the faults in Foundry's own items put right.
2. **Craving, for the two drugs Core calls highly addictive** (Ranald's Delight, Mandrake Root). Each dose: a Difficult (-10) Willpower Test, or a craving. Then each dawn without a dose a Challenging (+0) Willpower
   Test: failed, -10 Intelligence, Willpower and Fellowship that day. Three passed and it is over. It never makes a character do anything. Ours, pieced together from Core p. 191 and 2e p. 206: the rule's text says so.
3. **A player may keep addiction off their own character.** Asked at session zero.
4. **The looks are on that player's own screen alone,** by drunk mode's switch.
5. **Smoking is a curl of smoke over the token,** with no Test, no number and nothing counted: no owned book gives tobacco an effect.
6. **Crimson Shade comes in** (2e p. 122): found in the story, never in a shop.
7. **Four herbs come in** (DotR-C pp. 13-16): Vigwort, Vanera, Schlafenkraut, Trinkwort. Trinkwort counts in the drinking Tests.
8. **Drugs are bought by asking around,** in towns and cities only, on the book's Availability roll.

**Small calls made in writing this up** (the main ones were told to him with the brief, and he took them, "recc", 2027-01-01 10:41 PM ET; his word changes any of them):
- The craving Test comes when the dose wears off, not in the middle of a fight (2e does the same). Somebody who has the craving already is not tested again at each dose.
- A dose stops that day's -10 at once, and the count of three passed Tests starts over.
- **A dose somebody else slipped to a character never starts a craving.**
- **Crimson Shade has its own price, by 2e:** after every dose a Very Hard (-30) Willpower Test or -10 Weapon Skill and Ballistic Skill until the next one. 2e gives no way out, so it ends as a craving does: three passed dawn Tests.
- The same drug again starts its time over and never adds up with itself. Two different drugs both count. Ranald's Delight taken during its bad day puts the bad day off, and it then runs in full.
- The rolled minutes run from the DM's line: chewing is not timed.
- An NPC gets the drug's effects by code and no craving: that is the DM's to play.

## The line

    > Do: take Gundrik, weirdroot
    > Do: take Gundrik and Miri, ranald's delight
    > Do: take Gundrik, moonflower, slipped          somebody else did it to them
    > Do: take Gundrik, schlafenkraut, woken         woken inside its four hours
    > Do: take Gundrik, clear                        a mistake, or a cure the story gives: all of it off
    > Do: take ask                                   session zero: the private question of decision 3, to each player in the game
    > Do: smoke Gundrik                              `smoke Gundrik, out` ends it

- **On the player's word only** (Rule Zero), as `drink` is. `everyone` is refused. `slipped` is for what the story does to them.
- **The sheet's button is the same path.** The player's own press on the item does what the line does, for their own character and nobody else, whoever they have targeted; the DM is told. Every drug on the list has the button, Spit and Moonflower too.
- A dose comes off the sheet if one is there. If not, it still counts and the answer says so: a friend may have shared theirs.
- **The first time a character takes a highly addictive drug** the player gets a private card first: what it does, that the book calls it highly addictive, and three buttons: "Take it", "Take it, but no addiction for my character", "Not after all".
  Nothing happens until they press. The card speaks to the player: nobody in the Old World has a word for addiction (2e p. 201).

## The drugs (new `dm-kit/foundry/drugs.json`, numbers and page, in our own words)

| Drug | On the sheet by code | Tests | Ends |
| --- | --- | --- | --- |
| Weirdroot | +10 to Toughness and Willpower Tests, -10 to Agility, Initiative and Intelligence Tests | | 1d10 x 10 minutes |
| Ranald's Delight | +1 Movement, +10 WS, S, T, Ag | | 3 hours; then -2 Movement, -20 WS, S, T, Ag for a day |
| Mandrake Root | +20 to Cool Tests, half Movement. **No Strength** | in a fight, Willpower (+0) at the start of each of their Turns: passed, a Move or an Action, not both; failed, neither | 1d10 x 10 minutes |
| Spit | nothing | Toughness, Very Hard (-30): failed, lost in a vision | 1d10 minutes |
| Moonflower | passed: +20 to Cool Tests and a Fatigued; failed: Unconscious. Elves: nothing but +30 against the Black Plague | Willpower, Very Hard (-30) | 1d10+5 hours |
| Mad Cap Mushrooms | +10 Strength, +4 Wounds, Frenzy | at the end 1d10 Wounds lost; not a Greenskin: Endurance (+0) or a Minor Infection, by `MalusSick` | 2d10 minutes |
| Crimson Shade | +10 Initiative (2e's +3 on the roll), +5 Strength | when it ends, as in the small calls | 1 hour |
| Vigwort | +10 Initiative | at the end Endurance (+20), or a Fatigued for each level of failure. Immunity (Poison): none | 1d10+4 minutes |
| Vanera | nothing | | 1d10 hours, which count as rest whatever they do; then a Fatigued for an hour |
| Schlafenkraut | asleep; to fight it off, Cool (+0) | Endurance (+0) or 3 Fatigued, when woken inside 4 hours or when they fought it off. Immunity (Poison): no effect | 4 hours |
| Trinkwort | +20 to Consume Alcohol Tests | | 24 hours |

- **The length is code's die, and only the DM is told it.** The player is told when it ends.
- **The state** is a flag on the actor (`world.malusDrugs`): the doses running with their ends, the after-effects, the Test that is out, the craving. Each runs in world time through `pass` as drinking's does: a pass is never stopped, a Test
  lands by its own hour however late it is rolled, a player who is away has theirs when they are back, a Fortune reroll is put right, the dead and the fallen are cleared, a hand on the calendar is caught.
- **One effect for each drug on the sheet, made by code from the list.** The system's own is not used: two of them never end, one gives a Strength the book does not, and one starts its after-effect by itself.
- **Vanera** tells the DM which `rest` word fits the next `pass`; doubled rest is a `> Heal:` line, as the book gives it only to someone who does rest.
- **Trinkwort** is asked for by `drunk.js` when it sets up a Consume Alcohol Test, and the card says "Trinkwort +20".
- **Spit:** failed, the DM's turn is told that this player's character is lost in what they most long for, and for how long. The DM asks that player, in a whisper, what it is, never decides it, and whispers the vision. The turn sheet says they can do
  nothing else meanwhile. Passed: nothing.
- **Mandrake in a fight:** the turn sheet reminds the DM beside Stinking Drunk's line (`npc.js`). Code gives the Test and does not stop a second act, as with drink.

## Craving

- On the sheet as a Psychology trait, "Craving (Mandrake Root)", with its rule in our words. The dawn's -10 is one effect, taken off at the next dawn **before** that dawn's Test, so a bad day never makes the next Test harder.
- A dawn counts when no dose of that drug was taken since the dawn before. Two cravings are two Tests, and the -10 counts once.
- At each landing the player gets a private note: how many of three are passed. The DM gets a line. Neither ever says what the character wants or does.
- **The switch** is each login's (`world.noCraving`), set by the card of `take ask`, by the first-dose card, or by a button on the craving's own note, at any time. Off: no craving Test, and one that is there goes. Never told to the table or the DM whose it
  is; Crimson Shade's price goes with it. Somebody who never answered `take ask` is asked by the first-dose card.

## What the player sees

`drug-view.js`, on that player's own map only, for as long as the drug itself lasts, by the switch that is there today. Its name becomes "Show on my screen when my character is drunk or drugged"; its key stays, so a switch already off stays off.

- **Weirdroot:** the colours drift slowly. **Mandrake Root:** grey, and a slow darkening at the edges. **Ranald's Delight:** brighter and sharper. **Spit**, while lost: the map fades to a haze. The rest: nothing.
- One colour filter on the map's stage, set apart from the sway so both can run. Brightness comes first in it (the trap in memory `spell-looks-design.md`). **No flashing:** nothing changes faster than over two seconds. Chat, sheets and buttons stay as they are.
- It rests and stops when the sway does, and in the Gamemaster window it shows only while its character is the one played there.

**Smoke:** a small loop over the token, seen by all, from the installed effects (`jb2a.smoke...`, as `effects-data.js` names them), low and pale. It ends by the line, when the scene changes, in a fight's first Round, under water and after an hour. No pipe on
the sheet: it plays, and the answer says so once.

## Buying

- **The list is the shop's too.** In a village `stock` for a drug is refused ("towns and cities, by asking around"). Elsewhere it rolls as it does today. `offer` is refused until a roll there has found it. Mad Cap is Exotic: not for sale, by the book's own table.
- Crimson Shade: `find` says it has no price in 4e and is found in the story.
- The four herbs are ordinary goods by the book's Availability, in any place.
- **Five items are made,** in a world folder by a world change file, in our own words and with pictures the system has: the four herbs and Crimson Shade. Not one of them is in a module he owns. `find` reads that folder beside the packs.

## The DM's guide

New part `guide/rules/drugs.md` (the line, what code does, Spit's vision, craving, never acting for a PC) and `guide/people/drugs.md` (the law, who sells, who uses them and how an NPC shows it, Weirdroot's visions: a Hard (-20) Intelligence Test in place of Augury, famously
false). Both come as look-ups on the words and on `[Drugs, from the DM Helper: ...]`. One line in the guide itself. `session-zero.md` part 4 gets two lines: drugs are in the game, and `take ask`. Both `table-rules.md` get a "Drugs" rule that says what is ours.

## Out of scope

Harm from tobacco. What years of a habit do (2e's lasting losses). Cooking, dealing and a trade in drugs. The seventeen other herbs of DotR-C and finding herbs in the wild. Debauch's Friend, Dreamwine and the other potions of Winds of Magic. Black Lotus and Heartkill, which
are poisons. Craving for drink (2e p. 207). Any drug that belongs to an adventure. A look for anybody else watching.

## What it touches

- **Shared, one build at a time:** `dm-helper.js` (`pass`, `due`), a line of `dm-kit/CLAUDE.md`.
- New: `drugs.js`, `drugs-engine.js` (pure), `drug-view.js`, `dm-kit/foundry/drugs.json`, a file in `world-changes/`, the two guide parts.
- Also: `do.js`, `do_lines.py`, `pages.py`, `drunk.js` and `drunk-view.js` (Trinkwort, the switch), `npc.js` (the turn sheet), `shop.js` and `shop-engine.js` (**after #215's Build 1, which changes both**), `effects.js` (the smoke), `dm-kit/foundry/sandbox.js` (the reset),
  `narrator.js`, `fallen.js` and `late-spend.js` as drinking did, `tools/deploy-map.json`, `guide/parts.json`, `dm-kit/sandbox/check.json`, `session-zero.md`, both `table-rules.md`.
- The system's and the modules' own items are never changed: a premium update would undo it.

**To read in Foundry before coding (the PC step's probe, silent, no player in):**
1. What a press on the system's own "take" button calls, in a player's window, and the earliest place to catch it (the effect's `preCreate`, the item's own script, or the button itself).
2. Whether the system's timed effects really end with our clock in Foundry 14: it decides how an effect a player put on by another road is cleaned up.
3. Whether a Willpower or Toughness Test on the bare characteristic can be owed through `giveTest`.
4. What a colour filter on the stage costs in pictures a second, beside the sway, on the biggest map.

## How to check it worked

Cloud: each row of the table, on and off at its hour; Ranald's Delight into its bad day and a second dose inside it; Weirdroot with drink; a pass of ten days over a craving with the player there and away; three passes in all, and a dose that starts the count over; the -10 off before the
dawn's Test; slipped: no craving Test; the switch off in the middle of a craving; Crimson Shade's price with and without the next dose; an Elf and Moonflower; a Goblin and Mad Cap; Immunity (Poison); no dose on the sheet; each refusal; the shop in a village, a town and a city.

PC, sandbox (the sound switches off, as always):
1. A player's window with a foe targeted presses the button on Mandrake Root: the player's own PC has it, the foe does not, Strength is unchanged, half Movement. In a fight the Test comes at the start of their Turn. `pass` two hours: off.
2. Ranald's Delight: the first-dose card, each of its three buttons; `pass` 3 hours, then a day: each phase on the sheet and gone.
3. A forced failed craving Test: the trait and the note. Three dawns passed: gone. The switch: gone at once, and the DM's lines name nobody.
4. Spit, failed: the DM's real turn asks the player, in a whisper, and decides nothing for them.
5. Weirdroot while drunk, in a throwaway player's window: colours and sway together; another player's window shows neither; the switch stops both.
6. `smoke`: every window sees it, and the line ends it. Trinkwort: +20 on a real Consume Alcohol Test.
7. Weirdroot asked for in a village, then in a town: refused, then rolled, then offered.
8. One real DM turn: a player says they chew a root; the DM writes the line and makes nobody act.

**Watch list** (a real table): is a craving Test each dawn too much over a long rest; does the DM push drugs on the party, or preach; does the drifting colour tire the eyes.
