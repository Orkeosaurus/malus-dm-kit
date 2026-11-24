---
scene: cellar-and-shrine
part: 1
place: The Hooded Man, cellar
book: nightofblood_cubicle7.txt, lines 307-354, pages 7-8
map: made
mood: cellar or dungeon
---
## What is here

- `beer cellar`: barrels of beer, bottles of wine and spirits; a trail of blood across the floor to a
  loose flagstone. Under it, steps down to the shrine. The slab is down when the party first
  comes, and up during the ceremony (p. 7). On the made map that slab is the secret door, and the shrine
  lies north of the cellar on the same level: the steps down are words.
- `hidden shrine`: in the centre, a two-foot magical image of Tzeentch carved from greenish
  stone; to anyone looking, the stone itself won't hold still. Lines on the floor round it
  never settle, the god's sign one moment, an eight-sided figure the next (p. 8). A locked wooden box by the wall; behind a
  loose stone, a pouch (p. 8). The foot of the stairs from the slab.

## Who is here at the start

- `wilhem`, 1, in the hidden shrine, hidden, waiting at the foot of the stairs (or in the ceremony once it has begun) (p. 8).
- `fagor`, 1, by the book's rule below in the cellar or else in the bar; the bar room's call places him (p. 5).

Also in the shrine, with no sheet: five living prisoners (the true landlord and his wife, a pair
of servants, a coachman), tied up tight and still drugged; in one corner the heaped bodies of a coachman, three
artisans who rode the coach, and the halfling cook (p. 7).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Wilhem (Night of Blood)", "count": 1, "at": "hidden shrine", "hidden": true, "card": "wilhem", "as": "Skull-faced mutant"}
]}
```

## What happens

1. The blood trail leads straight to the slab, unless Fagor has mopped it too: the DM decides
   that by how much help the players need (p. 7).
2. Anyone who looks at the statue and its pattern risks Corruption (test below) (p. 8).
3. The statue can be smashed (T 5, W 5). Unless it is wrecked within a single Round, the
   shrine's guardian comes to protect it. With the Daemon destroyed, the statue breaks easily and
   the floor lines fade away (p. 8). The Daemon: see `08-the-ceremony.md`.

## Tests the book names

- Perception, Challenging (+0): find the closed slab without the trail (p. 7).
- Cool, Challenging (+0), on watching the statue and pattern: a fail gives 1 Corruption point
  (p. 8).
- The box's lock: Difficult (-10), SL 3 (p. 8).
- Perception, Average (+20): find the loose stone (p. 8).

## What can be found

- `cellar-trail`: the blood leading to the slab.
- `the-statue`: the statue and its moving pattern.
- In the box: 10 GC 29/15, as the book prints it (p. 8).
- Behind the stone: a Potion of Strength. Drunk: +20 Strength for 2d10 Rounds, then 1d10 minus
  Toughness Bonus Poisoned Conditions (Average) (p. 8).

## Handouts

None.

## Fights

- Wilhem, at the book's numbers; the Daemon if the statue is attacked and not destroyed at once
  (p. 8).

## Ways on

- Up to the bar room: `05-the-bar-room.md`.
- The ceremony, if it is under way: `08-the-ceremony.md`.

## Gaps here

- `wilhem-fear`: not on his sheet yet.
