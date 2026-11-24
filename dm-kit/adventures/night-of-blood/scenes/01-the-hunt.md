---
scene: the-hunt
part: 1
place: Road in the storm
book: nightofblood_cubicle7.txt, lines 61-134, pages 3-4
map: made
mood: rain and storm
---
## What is here

- A road through the forest, the storm lashing it (p. 3). On the river instead: play it in words,
  or `find` a river map. The made map has no storm of its own: DM Tools `fx` thunderstorm on it
  when it opens.
- The trees along it, where the band moves unseen until it attacks (p. 3).

## Who is here at the start

- `Bull-headed Beastman`, 1, in the trees, hidden, hunting a stag with the band; comes for the party once the kill is made and it has noticed them, bellowing and charging heedlessly (pp. 3-4).
- `Dog-headed Beastman`, 1, with the band, hidden; long canine legs give it Movement 6 (p. 4).
- `Eyestalked Mutant`, 1, with the band, hidden (p. 4).
- `Tentacled Mutant`, 1, with the band, hidden (p. 4).
- `Furred Mutant`, 2, with the band, hidden (p. 4).

Two of the four mutants carry daggers and two carry clubs (p. 4); the sheets' Weapon +7 already
covers their attacks.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Bull-headed Beastman (Night of Blood)", "count": 1, "hidden": true, "as": "Bull-headed beastman"},
 {"name": "Dog-headed Beastman (Night of Blood)", "count": 1, "hidden": true, "as": "Dog-headed beastman"},
 {"name": "Eyestalked Mutant (Night of Blood)", "count": 1, "hidden": true, "as": "Mutant"},
 {"name": "Tentacled Mutant (Night of Blood)", "count": 1, "hidden": true, "as": "Mutant"},
 {"name": "Furred Mutant (Night of Blood)", "count": 2, "hidden": true, "as": "Mutant"}
]}
```

## What happens

1. Between thunderclaps, a strangled baying, far off at first, then clearly coming nearer
   (p. 3).
2. If the party halts: in about half an hour the cries veer straight at them and close fast, then
   cut off as the band drags down its stag. Only the storm is heard after that; before long the
   band learns the party is there (p. 3).
3. The book calls pressing on the sensible choice here (p. 3); the next scene follows that road.
   If the party stays, they catch movement in the dark round them; the band studies them a while,
   rings them where it can, and rushes in (p. 3).
4. Unless the party moves on, more attacks like this come through the night (p. 3).
5. If both beastmen are killed or subdued, the mutants run unless they pass a Willpower test
   (p. 3).

## Tests the book names

- Willpower, Challenging (+0), for the mutants once both beastmen are down or subdued: a fail and
  they flee (p. 3).
- Drive, Ride or Sail (whichever fits), Challenging (+0), to get away when the party retreats: a
  fail means they must fight (p. 3).

## What can be found

None.

## Handouts

None.

## Fights

- The whole band (the two beastmen with the four mutants), at the book's numbers (pp. 3-4). The
  bull-headed one swings a sword, is subject to Frenzy and keeps fighting till killed or downed
  (p. 3).
- Each sheet carries that creature's own marks from the book: scaly skin and horns, long legs,
  eyestalks, tentacles, fur (pp. 3-4).

## Ways on

- Moving on: `02-moving-on.md`, then the inn.

## Gaps here

- `furred-armour`: the furred mutants' Armour 1 is not on their sheets yet.
