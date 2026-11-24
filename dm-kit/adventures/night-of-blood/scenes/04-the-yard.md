---
scene: the-yard
part: 1
place: The Hooded Man
book: nightofblood_cubicle7.txt, lines 152-255, pages 4-6
map: made
mood: rain and storm
---
## What is here

- The wooden wall, twelve feet high, all round the inn. The main gate is shut, locked and barred on
  the inside; the smaller gate toward the ferry stands open (p. 5). On the made map the fence round
  the yard is that wall and the gaps where paths cross it are its gates: say which is which, and
  keep the main gate shut.
- `the inn`: its main door is bolted, curtains drawn (p. 6; the inside is the next maps). The made
  map draws it small, as the north-west building, and has no storm: DM Tools `fx` thunderstorm.
- `stables`: restless horses inside; a hayloft above; in the hayloft a ladder up to a trapdoor
  onto the roof (pp. 5-6).
- `coach house`: its door locked (Challenging (+0), SL 2 to open); inside, a coach of the Cartak
  Lines of Altdorf (p. 6).

## Who is here at the start

- `grat`, 1, in the stables' hayloft, hidden, eating a dead stable boy; does not hear anyone coming, but knows the moment the stable door opens, climbs up through the roof and lies low behind the ridge (pp. 5-6). If he is not found, he goes back to eating until Otto fetches him for the ceremony (p. 6).
- `Horse`, 6, in the stables, hidden, terrified of Grat; they bolt into the yard the moment the door opens (p. 5).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Grat (Night of Blood)", "count": 1, "at": "stables", "hidden": true, "card": "grat", "as": "Spider-legged mutant"},
 {"name": "Horse (Night of Blood)", "count": 6, "at": "stables", "hidden": true, "as": "Horse"}
]}
```

## What happens

1. Near the stables: neighing and kicking from inside (p. 5).
2. The stable door opens: the six horses stampede for the yard. A character with the right skill
   can stop them; anyone else may be run down by the lead horse (p. 5). Once out, the horses go
   back in only if calmed and led (p. 5).
3. Grat goes up through the roof trapdoor and lies low on the far side of the ridge (p. 6).
4. Up in the hayloft: the soaked body of a stable boy, killed by one sword stroke to the head, with Grat's
   tooth marks on his right arm. Rain drips through the trapdoor; the ladder under it is wet and
   bloody (p. 6).
5. Opening the trapdoor lets in the downpour. The roof is slick (p. 6).
6. If found on the roof, Grat fights to the death; his suckers keep him from falling (p. 6).
7. The coach in the coach house came before the attack; its passengers and crew were drugged and
   are now dead or bound below the inn (p. 6).

## Tests the book names

- Animal Training (Horse), Average (+20), or Charm Animal, Challenging (+0): keeps the horses in
  (p. 5).
- Dodge, Average (+20): jump clear of the lead horse. Anyone trampled takes 1d10+4 Damage on
  a leg, less Toughness Bonus and Armour Points (p. 5).
- Charm Animal, Hard (-20): calm the horses and lead them back inside (p. 5).
- Athletics, Challenging (+0), on the roof or slip; a second Challenging (+0) Athletics test lets
  one who slipped grab the trapdoor's edge instead of sliding off for a 5-yard fall (p. 6).
- Perception, Challenging (+0): spot Grat on the roof (p. 6).
- The coach house lock: Challenging (+0), SL 2 (p. 6).

## What can be found

- `stable-boy`: the corpse in the hayloft, the bloody ladder and Grat himself.

## Handouts

None.

## Fights

- Grat alone, on the roof, to the death (p. 6), at the book's numbers.

## Ways on

- Knock at the inn: `05-the-bar-room.md`.
- Later, from upstairs, the horses can be heard if Grat is still here (p. 7).
- At dawn: `09-the-road-wardens.md`.

## Gaps here

None.
