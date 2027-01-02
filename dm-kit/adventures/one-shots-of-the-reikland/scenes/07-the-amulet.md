---
scene: the-amulet
part: 2
place: Coaching inn under siege, upstairs
book: wfrp_oneshotsofthereikland.txt, lines 676-732, pages 15-15
map: ready coaching-inn
mood: tavern
---
## What is here

- Upstairs: guest rooms, and the small suite the road wardens use, the barracks. Use `east dormitory` for it (p. 15; Buildings of the Reikland p. 7).
- The cultists' own rooms, with their cult gear (p. 15).
- The timber-clad watchtower outside the main house, and the roof (p. 15): words.

## Who is here at the start

- `helga-schauer`, 1, guarding the locked-up amulet in the barracks (p. 15). The book says "one of the Helgas".
- `harald`, 1, held, once his eye was seen (p. 15).
- `felda-gretsch`, `joli-gretsch`, 1 each: ask the party to come to the front and offer the witch hunter a deal: that one heretic for everyone else (p. 15).
- `sebastien-lang`, `maria-bauer`: if not exposed, they denounce him loudly, then move (p. 15).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "east dormitory", "hidden": false, "side": "friendly", "card": "helga-schauer", "as": "Inn guard with a crossbow"}
]}
```

## What happens

1. Unless the party speaks up, only the man with the eye is known, and the inn takes heart: hand him over and live (p. 15).
2. The other two are sure he will name them under questioning. They need their gear and his warpstone amulet, a vague carved figure, now locked in the barracks (p. 15).
3. While the party is at the front with the innkeepers: the coachman goes out by a window and over the roof to force the barracks from the outer side (test below); the woman distracts the guard inside. Stopped from outside: she kills the guard and goes for it herself. If the party runs in: she stalls them with talk or steel while he takes it. One way or another at least one gets away with it (p. 15).
4. Whoever holds it opens their soul to it. Its magic kills bystanders and mob alike; winds carry every living cultist to the watchtower top; pink lightning jumps from the holder into the crowd below (p. 15).
5. On the roof they cast Manifest Lesser Daemon (Core p. 256) to call a Disc to carry them off (p. 15).
6. Only the witch hunter will climb the tower. Alone he dies; the cultists finish, fly, and everyone present is exposed to Moderate Corruption (p. 15).
7. If the party stops them: his grudging respect, and the inn need not burn after all (p. 15). Then `08-the-pyre.md`.

## Tests the book names

- Perception, Difficult (-10), for PCs outside: the climber on the roof in the dark (p. 15).

## What can be found

- `amulet-is-wanted`: what the cultists are after.

## Handouts

None.

## Fights

- Up to three cultists at the book's numbers (one shared block), and the `Disc of Tzeentch` if the casting succeeds (p. 16).

## Ways on

- `08-the-pyre.md`.

## Gaps here

- `inn-plan`: the tower top is words.
