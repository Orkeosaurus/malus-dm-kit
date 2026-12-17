---
name: mounts-facts
description: Book, compendium and WFRP4e 10.1.2 facts for mounts and skycraft (read 2026-12-16), for the mount builds
---

**Books (owned):** Core p.163 mounted combat (rider uses mount's Move, Ride for run/jump; +20 melee on a target
smaller than the mount; -10 to hit a rider on a bigger mount; -20 Dodge without Trick Riding; a mount without Skittish
acts as a combatant; charge uses mount S and Size). Roughrider: direct the mount's Action with no Ride test. Trick
Riding: unmodified Dodge, Move at start of Round. No book gives a time for mounting or dismounting, and none prices
stabling (Core: travel prices exclude fodder). Up in Arms "Expanded Mounted Combat" (optional in the book; ON at this
table since 2026-12-16): Trained (Mount/War/Magic/Shock Cavalry), combined Advantage, Broken mount + Challenging Ride to
calm, thrown riders, 2-yard fall +1 per size step, quadruped hit table (a RollTable in the module), shooting arcs.
**Enemy in Shadows Companion (eis module) "Mounts and Vehicles":** creature sheets for Pony, Donkey, Mule, Draught
Horse, Heavy Draught Horse, Riding Horse, Light Warhorse, Heavy Warhorse, Dog, Ox; prices (warhorses can double or
triple in war); walk/trot/canter = 1/1.5/2 mph per Move point; walk 12 h, trot TB hours, canter TB/2; pushed =
Fatigued + Endurance + Riding Mishap table (Broken Tack, Cast Shoe, Lame, Broken Leg, Being Dragged); cart, coach and
wagon vehicle sheets and rules. Up in Arms sheets: Riding Horse, Destrier, Demigryph Mount. Tribes: War Boar, Giant
Wolf, Giant Spider, Hopping/Giant Squig, Mournfang (which greenskins ride what). Core module: Horse, Pegasus, Griffon
actors; the priced animals are also container ITEMS (carry Enc). Read on the PC 12-17: the EiS Riding Horse sheet is
WS 25, S 30, T 45 (TB 4), I 20, Ag 30, Int 10, WP 10, Fel 20, M 7, W 24, Size Large (2x2 squares), Skittish, Stride,
Trained (Broken, Mount), Weapon (3), no skills; 15 GC, 16 Enc. Its Riding Mishaps results (1-40 Broken Tack, 41-85
Cast Shoe, 86-98 Lame, 99-100 Broken Leg) are bare @UUID links. The Core "Horse" sheet also scales its picture x2
(art spans 4 squares); Dustin found the 2x2 horse "huge" (12-17), no change asked.
**Dwarfs book (wfrp4e-dwarfs):** skycraft are vehicle actors (Gyrocopter 250 GC, Gyrobomber 350, War Balloon 800,
Airships 1000-5000, Exotic); flown only with Sail (Skycraft) advances; take-off/landing always Average (+20); burst 5x
Move on Challenging; coal 8 h (4 with the gun); Flight trait; a Critical drops altitude (improvise); never sold to an
outsider; Sky Pilot = Engineer level 3. Core Flight: shots at a flier +1 range step, flier's own ranged -20.

**WFRP4e 10.1.2 code:** mount on the rider's actor `system.status.mount`; sheet drop refuses a smaller mount; token
HUD horse button (2 tokens controlled) sets it plus token flag `flags.wfrp4e.mount`. The mount token follows ONLY with
that flag, on `game.users.activeGM`'s window viewing that scene (may be the hidden Claude login, not the table GM).
Mount Move copied to rider; +20/-10/-20 Dodge/charge S and Size done; mount at 0 Wounds unmounts. Hit tables: hitloc,
snake, spider; the Up in Arms module adds the key `quadruped` (its initialization.js). Vehicle passengers drawn on the vehicle token.

**Kit already:** token stacking lets rider+mount share; food #80 feeds each PC's mount; travel.md/Stages `mounted`;
pursuit.md uses Ride.
