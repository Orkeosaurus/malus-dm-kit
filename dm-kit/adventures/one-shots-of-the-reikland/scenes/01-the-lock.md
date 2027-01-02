---
scene: the-lock
part: 1
place: Canal lock in the fog
book: wfrp_oneshotsofthereikland.txt, lines 114-207, pages 4-5
map: made
mood: river
---
## What is here

- The Hartsklein Lock on the Weissbruck canal, on a cold foggy morning: the lock chamber and its gates, the party's barge, the towpath (pp. 4-5). The gates and the barge are told in words. On the map the water crosses the north half (its middle is at [50, 22] yards), a road bridge goes over it, and the house is on the south bank, its door to the west.
- `lock keeper's house`: two storeys and a small watchtower, iron bars on the windows, a door she can bar (p. 5). Inside: `02-the-lock-house.md`.

## Who is here at the start

- `henrietta-garland`, 1, by the gates, in view: chatters, hands helpful travellers a vegetable pie, floods the lock and waves the barge off (p. 5).
- `Zombie`, 8, hidden under the water. The book's number is one for each PC at least, with more climbing out every Round, enough to swamp the party in time (p. 5). Cast as many as there are PCs and add from the rest each Round.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Henrietta Garland (One Shots of the Reikland)", "count": 1, "at": "lock keeper's house", "hidden": false, "side": "friendly", "card": "henrietta-garland", "as": "Old Halfling lock keeper"},
 {"name": "Zombie (One Shots of the Reikland)", "count": 8, "at": [50, 22], "hidden": true, "side": "hostile", "label": "Weed-draped corpse"}
]}
```

## What happens

1. Goodbyes. Riverfolk PCs may have worked the gates with her. The barge leaves and the fog swallows her house (p. 5).
2. The barge jolts: its prow is lightly damaged against lock gates, though the next lock is miles off. Her voice ahead, angry, then baffled: she just waved them off the other way, and here they are on the wrong side (p. 5).
3. A gurgling moan; corpses in weeds and mud haul themselves out of the canal at the barge and up the walls (p. 5). In the fog and confusion the slow dead will likely Surprise the party (Core p. 169).
4. Hiding below deck: the dead start tearing the barge apart (p. 5).
5. She shouts for the party to come to the house and holds the door a Round or two before slamming it in fear (p. 5).
6. Running anywhere else: a few moments in the fog and they are back where they began, as the barge was (p. 5).
7. Once they are inside she bars the door. The bars keep the dead out, though glass flies everywhere (p. 5). Go to `02-the-lock-house.md`.

Why (pp. 4, 9): the canal's digging came close to an ancient chieftain's tomb, which lies right under her house. The lock's rising and falling water has at last flooded it. His curse has cut the lock and house off from the living world and filled the place with rage and death.

## Tests the book names

- Swim, Challenging (+0), every Round in the water: fail, Entangled as a corpse takes hold. The book warns this can soon kill (p. 5).

## What can be found

- `looped-canal`: every way out leads back.

## Handouts

None.

## Fights

- `Zombie`: the Core's own (p. 328), numbers as the bestiary has them; the count above. The book means this as a rout into the house, not a fight to win (p. 5).

## Ways on

- Into the house: `02-the-lock-house.md`.

## Gaps here

None.
