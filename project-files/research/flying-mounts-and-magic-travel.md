# Flying mounts, magical travel and trains: what the books have and what the game does

Looked up 2027-01-01 (ET) for Dustin's "are there trains", "what about magical travel", "flying mounts" (thread "Survey flying
mounts and magical travel"). In our own words. **Read only: nothing was built, and nothing here was run in Foundry.** The code
parts are from reading main at 464287f. Books: every owned text in the library (Empire at War vols 2 to 4 are missing from it).

## Flying mounts

**A ridden Pegasus or Griffon does fly.** A PC riding any mount with the Flight trait has Fly, Height and Land on their panel
(`sky.js`, `sky-engine.js`): no test, a height they type (10 yards by default, 1000 at most). The pair goes up together, is out
of reach of the ground, is shot at one range band further, and shoots at -20. Landing on somebody and dismounting in the air are
refused. The DM flies an NPC's with `> Move: Griffon to here, 20 yards up`.
Proved on a mock only (`tools/test/sky-foundry.test.mjs`): the PC test flew gyrocopters, never a ridden animal.

Gaps, most to least important:

1. **Speed.** `move-limit-engine.js` `reachOf()` counts the Flight rating only when Foundry's movement action is "fly".
   `sky.js` never sets it, and WFRP4e offers it only to a token whose OWN actor has Flight, so never to the rider's. In a fight
   an airborne mount is probably held to its ground Run: a Pegasus 48 yards, not 100; a Griffon on Move 6, not 80.
2. **Falling.** `mount-fight.js` `thrown()` drops the rider 2 yards, +1 a size step, from any height, and leaves their token up
   there. Nothing brings down a mount that dies or can no longer fly.
3. **Bolting.** A Broken mount in the air bolts on foot, round the walls.
4. **The must-fly rule** (Core, Flight, p. 339: starts its turn flying, must Fly, or it drops) is neither tracked nor told to the DM.
5. **Ride.** Tests ask for plain Ride, which takes an exact "Ride" or else the first "Ride (...)" on the sheet, so somebody with
   Ride (Horse) and Ride (Griffon) may roll the wrong one.
6. **Journeys.** Travel by air is for the Dwarf craft only; a flying mount travels by road as a horse. The books' pace: below.
7. **Getting one.** The shop cannot sell one (no item, no price in any book), and no DM line makes one a PC's. The mount code
   also does not look in the Imperial Zoo's sheets (Great Eagle, Dark Pegasus, its own Griffon and Wyvern).
8. **Flying with no mount.** The Flight spell really gives the trait, but Fly and Land show only for a rider.

| Sheet | Move | Flight | Size | From |
| --- | --- | --- | --- | --- |
| Pegasus | 8 | 100 | Large | Core |
| Hippogryph | 7 | 120 | Large | Core |
| Griffon | 6 | 80 | Enormous | Core, Zoo |
| Wyvern | 4 | 90 | Enormous | Core, Zoo |
| Manticore | | 80 | Enormous | Core |
| Demigryph | 7 | none, ground only | Large | Core, Up in Arms |

How they are come by: a Pegasus is reared from a foal, a Hippogryph from a chick and is never safe, a Griffon from a stolen egg
(Core, Zoo); a Demigryph is broken, not bought, a day and a night in the saddle (Up in Arms). No prices. No flying-combat rules
past the Flight trait.

## Magical travel

**Nothing in the books takes a party from town to town.** What there is:

| Spell | Lore | How far |
| --- | --- | --- |
| Teleport | Arcane, CN 5 | Willpower Bonus yards, the same again per +2 SL |
| Shadowstep | Shadow, CN 8 | Willpower yards; foes Engaged as the caster goes or appears are Surprised |
| Grey Wings | Shadow, CN 6 (Winds of Magic) | 100 yards, +100 per +2 SL, you or another, through solid things |
| Bridge of Shadows | Shadow, CN 6 (Winds of Magic) | a group, Willpower yards through the air |
| Earthpool | Life, CN 8 | Willpower yards, up again at the next Round's start, not through stone |
| The Hand of Gork | Big Waaagh, CN 9 (Tribes) | moves 1d10 targets |
| Skitterleap | Skaven, CN 6 (Horned Rat Companion p. 44) | Willpower yards; in the PDF only, no Foundry item found |
| Flight | Arcane, CN 8 | flies for Willpower Bonus Rounds |
| Spiral Stair | Life | a stair up, Willpower yards |
| Transformation of Kadon | Beasts, CN 14 | the caster becomes a flying beast |
| Shadowsteed, Summon Mount | Shadow, Beasts | a steed; LIVE by code since #176 |

Lore with no rules: the Worldroots under Athel Loren (Wood Elves, forest spirits, Beastmen shamans), the Old Ones' gates
(fallen). Winds of Magic's "Magic Portals" are rifts that draw magic, not doors.

**In the game now:** the cast is by code (roll, CN, miscast, overcast, dispel), and Teleport and Shadowstep have a picture, but
none of the hop spells has an effect by code. Nobody is moved: the player drags their own token, and a wall or the combat
move limit may refuse the drag. The distance, Surprised and Earthpool's delay are by hand.

## Trains

**The Dwarfs have one**: the Mining Carriage (Dwarfs), a steam engine on laid rails. 150 GC, Exotic, crew 1, Move 6,
Toughness 55, 60 Wounds, carries 200, +100 and -1 Move for each cart hooked on. A Critical derails it. It works the main shafts
of the great holds and a few good stretches of the Underway, where riding one for a Stage of a delve costs a Challenging (+0)
Drive Test and skips that Stage's encounter. No book has passenger trains, or any human railway.
Also: the Underway itself (on foot, the delve rules), Karak Norn's steam lifts, Middenheim's chair lifts (1/- a head).

**In the game now:** people can be aboard a mining carriage and it can be hit (`briefs/driven-vehicles.md`), nothing more.
`dm-kit/procedures/delve.md` does not tell the DM about the ride. Its pack sheet has a stand-in ship picture, is typed as a
water vehicle, and reads 8 Wounds and Toughness 20 raw, against the book's 60 and 55.

## How fast a flying mount travels (the second look, his "for 4, do more book research")

- **4e core p. 262:** Movement is miles an hour, 6 hours a day before Endurance Tests. Nothing separate for flying. Enemy in Shadows:
  1, 1.5 and 2 miles an hour per point at a walk, a trot and a canter, "along a road".
- **2e core pp. 138-139** has the only rule for it: a flier has its own Flying Movement, used as Movement is, and a table turns
  Movement into miles an hour (Move 6: 5.5, Move 8: 7; half that through rough country; 8 hours a day). A 2e riding horse is Move 8.
- **The two scales side by side:** two fliers stand in both editions in his adventure books (not named here: he plays those). Both
  have Flight 100 in 4e, as a Pegasus has; their 2e Flying Movement is 6 and 8. So about a horse's pace. His 2e books have no
  Pegasus or Griffon.
- **Dwarfs:** the gyrocopter's Move 20, which the game flies at 20 miles an hour (#148).
- **Looked at and not chosen:** the Flight rating read as a Run in Core's Movement Table (p. 165) makes Flight 100 a Move of 25.
  That is arithmetic; no book says it.
- The word search covered every text in the library: fliers by name near miles, leagues, hours, days, speed and messages.

## Questions put to Dustin

Round 1, 2027-01-01: eight questions. "4: skip this. recc for everything else", then the second look and his card, "Its Move, in a
straight line". All answers: `project-files/briefs/flying-and-hops.md`.
