When: ships with guns meet at sea, a broadside is fired, or a ship's crew is struck in a fight.
# Ships that fight (Sea of Claws)
Warn before the first shot: a ship can sink with all hands.
- **Two crews first:** the enemy signs on too, `sail {op: "crew", boat: "<theirs>", crew: "30 Sailor, 3 Officer", party: false}`. Close
  or flee with `{op: "chase"}` (`sea-chase.md`; `reach` in tens of yards by the longest gun): each side's test is a Crew Test, theirs
  rolled at once.
- **Guns, once:** `{op: "guns", boat, set: ["4 Cannon (medium) port", "4 Cannon (medium) starboard", "2 Swivel Gun any"]}`: Ballista,
  Cannon (small, medium, large), Mortar, Swivel Gun, or `{name, range, damage, crew, reload, facing}`. `any` is a turret or a swivel.
  Too much weight on one side slows her unless `ballast: true`.
- **Broadside**, when the captain orders it: `{op: "battery", boat, at: "<ship>", yards: 60, side: "port"}`, `side` being the side of the firing
  ship the enemy lies on. In a chase the distance is known, and the hunter bears by the bow, the hunted by the stern, until a
  Manoeuvre test (`{op: "test", kind: "manoeuvre"}`) turns her: then name the side. `shot: "grapeshot"` or `"small shot"` sweeps the
  deck, `"incendiary"` from a mortar burns her; `gunners: N` if hands are short at the guns.
- One Crew Test; its SL goes to every gun that bears. Range and the target's size count on the Gunner's roll by code: add
  nothing. Every hit strikes a part of its own; code takes the Wounds off her sheet. Draw the Critical Hits it names.
- **Splinters (N):** `{op: "struck", boat, n: N, damage: 9}`: dice say who on deck is hit, a player's character as well; code does the
  damage. A fallen PC goes as in any fight.
- **A misfire** bursts the gun and strikes everyone at it. Say before the first shot that guns can burst.
- **Loading:** `{op: "load", boat}` each Round, `rounds: N` at a stretch, `who: "<PC>"` when a player leads it.
- **The order of a Round:** say what the enemy does; ask each player; the chase's step; then shots, loading, and what the PCs do on
  deck by ordinary tests. The enemy's shots by the same words, `boat: "<theirs>"`.
- **Alongside:** boarding is an ordinary fight on a deck map with the party's own foes; how the two crews fare around them is one
  opposed test of the captains (Leadership), your ruling, told each Round. A ram: `{op: "ram"}`; a ship fitted with one takes no
  harm where her bow strikes.
- **Dwarf steamships** (monitor, ironclad, dreadnought): turrets bear any way, and the hull is sealed: no crew to hit or sweep.
  Her sheet imported from the Dwarfs book says so by itself, else `{op: "crew", boat, sealed: true}`.
- **Holed or burning:** add the hole's Rating each Round, at half her Toughness she slows, at all of it she sinks; bailing is a
  Strength test; fire: `table {name: "Fire Intensity"}` at each Round's end. A losing captain strikes the flag before that.
