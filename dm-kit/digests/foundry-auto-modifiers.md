# What Foundry adds to a test by itself (for `> Test:` lines)

Measured 2026-11-18 on WFRP4e system 10.1.2 / Foundry v14 (14.370), on the Tutorial copies and a scratch NPC. Each case was rolled both ways a player rolls: (a) from the sheet, in the test dialog with its defaults, and (b) with the panel's gold `> Test:` button. **Both ways gave the same target in every case.** Book values are from the Core Rulebook: p.161 (Combat Difficulty), p.162 (Outnumbering, Combining Difficulties), pp.167-169 (Conditions), p.299 (Critical Deflection).

A `> Test:` line carries the difficulty and only what Foundry does **not** add. Anything in list A that you also write in the line counts twice.

## A. Foundry adds it by itself. Never put it in a `> Test:` line

On the character who rolls:
- **Fatigued, Stunned, Poisoned:** -10 per Condition on every test.
- **Prone:** -20 on tests involving movement (Dodge, Athletics, melee, WS). Perception is not affected.
- **Entangled:** -10 per Condition on movement tests.
- **Broken:** -10 on every test except running and hiding (Athletics is left alone).
- **Blinded:** -10 on tests needing sight (Dodge, Athletics, attacks). Not on Perception: see C.
- **Advantage:** +10 per point on every test, as long as the sheet holds the Advantage.
- **Armour penalties**, from the armour item: Plate Helm -20 Perception; mail and plate worn together -30 Stealth.
- **Encumbrance over the limit:** the sheet loses Ag and Move (12 carried against a limit of 6 gave Ag -20, Move -2). This does not work for Gundrik, Miri and Lambert yet: see C.
- **Off-hand weapon** -20; **shooting after moving** -10, only inside a started combat. Both read from WFRP4e's code, not measured.

Added only when the player has the enemy's token **targeted** (Foundry reads the roller's own targets; with no target it adds none of these):
- Melee against a **Prone** target +20; against a **Blinded** target +10.
- **Size** (Core pp. 162, 341; the code read again 2026-11-28): melee against a larger target +10. Shooting at a Large target +20, Enormous +40, Small -10 (measured); Monstrous +60, Little -20, Tiny -30 (from the code). A hit that only the size modifier made counts +0 SL, as the errata says. The system also gives the +10 to a smaller shooter whose target is larger but no bigger than Average (a Halfling shooting a Human), where the book's shooting table gives 0: leave it to Foundry.
- **Mounted** (Core p. 163, from the code): a rider's melee attack on a target smaller than the mount +20; a melee attack on a rider whose mount is larger than the attacker -10.
- **Range bands**, from the weapon: point blank +40, short +20, normal 0, long -10, extreme -30, measured token centre to centre. The bands meet with no gap (since 2026-12-05, #81: a shot at 24.5 yards with a Range 24 bow is Long, -10; it used to get nothing). An Engaged shooter gets only the penalties, never a bonus. Players can see the bands and each target's modifier on the map (the ruler button beside a ranged weapon).
- **Fear:** -1 SL on tests against the source of the Fear.
- Shooting at a target that carries the Engaged status: -20. Since 2026-12-13 (#85) code keeps that status from the fight's record (a melee attack this Round or last, still in reach, neither down), so the system gives this -20 itself; code takes it back when the target is Engaged only with the shooter (a Pistol at its own opponent), and gives it itself when the status is switched off (A2). To be measured in the #85 PC step.
- **An Engaged shooter:** a ranged weapon without Pistol is refused by the system (a red error in place of a roll, p. 161); a Pistol fires with range penalties only. An `> Attack:` or `> Test for <PC>: Attack on` line for such a shot comes back refused before any roll.

On the defender's roll against a larger attacker: -2 SL per Size step when it defends with a Melee skill (not with Dodge), from the code (p. 341). After the roll, in Foundry's opposed result (an attack on a targeted token, and the defender rolls): a larger attacker's weapon gains Damaging (one size step), or Impact plus a damage multiplier (two steps or more). The higher SL wins; on equal SL the higher target number wins; a full tie goes to the defender, so the attack misses (Core p. 153 leaves it to the GM: a stalemate). **Critical Deflection:** after a critical hit to an armoured location, the chat card shows a "Critical Deflection" link. The defender's owner clicks it and picks the armour piece, which loses 1 AP. Then don't apply the Critical Wound (p.299). Both read from the code, not rolled.

## A2. Code adds it in a fight (fights by code, 2026-11-21). Never put it in the line either

For an `> Attack:` line and a PC's `Attack on <token>` button (`malus-narrator/fight.js`), before the roll:
- **Surprised target:** +1 Advantage to the attacker (p. 164) and no defence (p. 157); +20 to a melee attack only, the system's own (its Surprised Condition, counted once; none on a shot, #123). Surprise ends after the first attack on them, hit or miss, melee or shot, and at the Round's end (both by code).
- **Stunned target, melee:** +1 Advantage to the attacker before rolling (p. 169).
- **`charge`:** +1 Advantage (p. 164). **`free`** (a free attack on a foe leaving melee): +1 Advantage, +20, no defence (p. 165). If it hits, code gives the one who fled a Challenging (+0) Cool Test: a fail is 1 Broken, and 1 more for each SL below 0. A PC's Test is their player's, owed in their window.
- **A Blackpowder weapon aimed at someone,** hit or miss: code gives them an Average (+20) Cool Test, and a fail is 1 Broken (p. 297). With Unshakable only a wound calls for it (p. 147). A stray shot's victim was not aimed at and tests nothing.
- **Outnumbering** in melee (p. 162; since 2026-12-17, #85 Build 2): +20 at 2 to 1, +40 at 3 to 1, counted from who is Engaged with whom (the attacker counts itself when it joins; the down do not count), on an NPC's line, a PC's button and a PC's sheet roll at a target; the card's list says "Outnumbering 2 to 1". The words `outnumbering 2 to 1`, `outnumbering 3 to 1` or `not outnumbered` on the line are the DM's ruling and replace the count (`+20 outnumbering 2 to 1` is read the same way, once). Ending a Round outnumbered: -1 Advantage, by code.
- The target itself: the button and the line target the named token, so everything above that needs a target applies.
- **A Pistol shot at the foe the shooter is Engaged with** (p. 161, since #85): no -20, and the target may defend with a Melee skill (an NPC's is rolled by code, a PC gets the Defend buttons for the weapons in hand; Dodge too only when the shot is at Point Blank, below).
- **Shooting into Melee** (ON, Dustin 2026-11-27, p. 162): a shot at a target Engaged with someone else -20, once (a PC's sheet roll at a target too; the system's own when the target carries the Engaged status, else code's). A miss the -20 alone made hits one of the others: code rolls which, and that hit. **`group`** in its place (Shooting into a Group): no -20, +20 for 3-6, +40 for 7-12, +60 for 13 or more, and code rolls first which of them the shot is at.

After the roll code applies the opposed result once and rolls what it calls for: a Critical Wound on a successful double (the attacker's, or a defender's with a weapon) and at 0 Wounds (with the system's modifier), Oops! on a fumble (rolled and told, not applied: a Wound it costs is a `> Damage:` line), Advantage (won or lost, wounding unopposed, all lost on lost Wounds, -1 at a round's end with none gained), Prone at 0 Wounds, and a **Deathblow** (ON, Dustin 2026-11-27, p. 160) said in the line with how many are left. **Critical Deflection** is the PC's own "Deflect it" button in the panel while the hit is held. A shot is defended with a shield of 2 or more (Shield, p. 298); one from Point Blank by any melee defence or Dodge (p. 160), and by an Engaged shooter by any melee defence (p. 161); any other shot is not defended.

## B. Only in the dialog, so the gold button misses it

The button runs the same calculation as the dialog. With `skipDialog`, warhammer-lib's `_setupTest` calls the dialog's `bypass()`, which runs the same `getData()` pass: defaults, then your fields, then the effect scripts, then WFRP4e's own field maths. So nothing in A is lost. What the button can never do is what the player ticks or picks in the open dialog:
- **Talent bonuses**, listed but unticked: Night Vision (Perception in low light), Acute Sense (Perception with that sense), Rover (rural Stealth), Step Aside (Dodge), and the like. Each one, ticked, gives +1 Success Bonus (+1 SL, but only on a success). Dealmaker ticks itself on Haggle but adds nothing to the roll.
- **Conditions Foundry can't judge:** Deafened on hearing tests, and Blinded on Perception, are listed but unticked; ticked, each gives -10. Fear with no target is listed but unticked.
- **Choices:** a called shot (pick a hit location: -20 and that location; the button always rolls the location), Charging (+1 Advantage: on an attack line write `charge` instead), dual wielding, and any modifier the player types in.

## C. Foundry never adds it. Always put it in the `> Test:` line with its reason

- **Stunned target** on a test that is not an attack line or button: a melee attacker gains +1 Advantage before rolling: `+10 target Stunned` (p.169). (Attacks: A2.)
- **Deafened target**, attacked from the flank or rear: `+10 target Deafened, from behind` (p.168).
- **Attacking an Engaged opponent in the sides or rear:** `+20 from the side` (p.161).
- **Darkness:** close combat `-20 darkness`, shooting `-30 darkness`; fog, mist or shadow `-20` (p.161). Scene darkness changes nothing in Foundry.
- **Deafened** on a hearing test `-10 Deafened`; **Blinded** on a sight Perception test `-10 Blinded`.
- **A talent that applies:** `+1 SL Night Vision` (it then also counts on a fail; close enough). Or ask the player to roll from the sheet and tick it.
- **Fear** when the PC has nothing targeted: `-1 SL Fear (<source>)`.
- **Terrain, cover, weather, crowds, aiming**, as p.161 lists them: mud, heavy rain or difficult terrain -10; soft cover -10, medium cover -20, hard cover -30; extreme weather -20; deep snow or water -30; a long weapon in an enclosed space -20; aiming +20; shooting into groups +20 to +60 (in a fight: `group` on the line, A2).
- **Range, size and target Conditions when the player has nothing targeted.** You can't see their targets. For attacks, ask the player to target the enemy's token and then leave these to Foundry; if they don't, put them in the line.
- **Size outside an attack:** an Opposed Strength Test (a grapple, a shove, a door held shut) against a creature 2 or more Size steps larger is lost with no roll; against one 1 step larger only a Critical (a double that succeeds) contests it (p. 341). Foundry does none of this: rule it, and say so.
- **Beyond extreme range** (over 3 times the weapon's range): Foundry lets the shot be rolled with no penalty, and the shooter's own screen gets a plain warning that it cannot reach (nothing is blocked). The shot isn't possible; don't call for it.
- **Encumbrance for Gundrik, Miri and Lambert:** some trappings on their sheets have no weight, so Foundry can't count their load and adds no penalty at all. `sheet-check` names those items.

## Foundry adds too much: code puts it right (since 2026-12-30, #156 and #157). Never write a correction

On every roll, a PC's and an NPC's, from the sheet, a button or a line, as the last step before the dice:
- **Different Conditions** do not stack: only the highest penalty counts; the same Condition taken several times does stack (p. 167). Fatigued and Prone on a Dodge is -20, not -30.
- **The limit** (Combining Difficulties, p. 162): penalties together stop at -30 and bonuses together at +60, the test's Difficulty among them, and the two sides are then added (-30 and +20 is -10). **Advantage goes on top**, +10 each (Dustin, 2026-12-29).

The card's list of modifiers and the roll's line to you name what was put back or taken off. A `+10 Conditions don't stack` or a `-20 bonus cap` in your line would count twice.
