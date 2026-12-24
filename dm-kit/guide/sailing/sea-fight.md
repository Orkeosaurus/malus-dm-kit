When: ships with guns meet at sea, a broadside is fired, or a ship's crew is struck in a fight.
# Ships that fight (Sea of Claws)
Warn first: a ship can sink with all hands.
- **Two crews first:** the enemy signs on too, `sail {op: "crew", boat: "<theirs>", crew: "30 Sailor, 3 Officer", party: false}`. Close
  or flee with `{op: "chase"}` (`sea-chase.md`; `reach` in tens of yards by the longest gun): each side's test is a Crew Test, theirs
  rolled at once.
- **Guns, once:** `{op: "guns", boat, set: ["4 Cannon (medium) port", "4 Cannon (medium) starboard", "2 Swivel Gun any"]}`: Ballista,
  Cannon (small, medium, large), Mortar, Swivel Gun, or `{name, range, damage, crew, reload, facing}`. `any` is a turret or a swivel.
  Too much weight on one side slows her unless `ballast: true`. A Gunner needs Ranged (Blackpowder) or (Engineering); a
  ballista anyone may shoot, better by Ranged (Crossbow). Both kinds on one side are two batteries: `with: "Ballista"`.
- **Broadside**, on the captain's order: `{op: "battery", boat, at: "<ship>", yards: 60, side: "port"}`, `side` where the enemy lies from
  the firing ship. In a chase the distance is known, and the hunter bears by the bow, the hunted by the stern, until a
  Manoeuvre test (`{op: "test", kind: "manoeuvre"}`) turns her: then name the side. `shot: "grapeshot"` (cannon) or
  `"small shot"` (swivel) sweeps the deck, `"incendiary"` (mortar) burns her; `gunners: N` if hands are short there.
- One Crew Test; its SL goes to every gun that bears. Range and the target's size are in the Gunner's roll. Code strikes a
  part for each hit and takes the Wounds. Draw the Criticals it names; say how many stood within the yards it gives.
- **Splinters (N):** `{op: "struck", boat, n: N, damage: 9}`: dice say who on deck is hit, the PCs as well (never an absent
  player's); code does the damage.
- **A misfire** bursts the gun and strikes those at it: say before the first shot that guns can burst.
- **Loading:** `{op: "load", boat}` each Round, `rounds: N` at a stretch, `who: "<PC>"` if a player leads it.
- **A Round:** say what the enemy does; ask each player; the chase's step; then shots, loading, and the PCs' own tests. The
  enemy's shots by the same words, `boat: "<theirs>"`.
- **Alongside:** boarding is a fight on a deck map with the party's own foes; how the crews fare around it is one opposed
  Leadership test of the captains a Round, your ruling. `{op: "ram"}`: a ship with a ram takes no harm where her bow strikes.
- **Dwarf steamships** go by their engine, whatever the wind. A monitor, ironclad, dreadnought or submersible has turrets that
  bear any way and a sealed hull: no crew to hit. A sheet from the Dwarfs book says so itself, else `crew {boat, sealed: true}`.
- **Holed or burning:** add the hole's Rating each Round: at half her Toughness she slows, at all of it she sinks; bailing is
  Strength; fire: `table {name: "Fire Intensity"}` at each Round's end. A losing captain strikes the flag first.
