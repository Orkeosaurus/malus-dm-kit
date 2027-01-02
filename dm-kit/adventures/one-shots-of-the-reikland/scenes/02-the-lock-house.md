---
scene: the-lock-house
part: 1
place: Lock keeper's house
book: wfrp_oneshotsofthereikland.txt, lines 157-269, pages 5-6
map: made
mood: quiet interior
---
## What is here

Numbers from the plan in Buildings of the Reikland (p. 10 there). The text puts only the parlour upstairs; the rest of this split is ours. The map has every room on one floor: tell the stairs in words. Ground floor:

- `office` (4): cramped for anyone but a Halfling; creaking boards, green paint peeling like skin (p. 6).
- `cell` (6): a wide door with a barred peephole; inside, her garden tools and potted mushrooms (p. 6).
- `sitting room` (7): whispers in an old tongue, plainly hostile (p. 6).
- `storeroom` (8): her food rots as they watch (p. 7).
- `garden` (9), outside (p. 7); the map draws a room with bedrolls. `hallway` and the stairs: the tomb lies under the stairwell (p. 8).

Upstairs: `parlour` (10), with a comic clock; `bedroom` (11), stinking like a stagnant pond; `kitchen` (12); the watchtower and roof (pp. 5-8).

## Who is here at the start

- `henrietta-garland`, 1, in the parlour, in view: feeds them, pours something strong and tends wounds (p. 5).
- `Unkindness of Ravens`, 1 swarm, on the roof, from step 3: blue fire for eyes; stares; attacks only if attacked, or in the garden (pp. 6-7).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Henrietta Garland (One Shots of the Reikland)", "count": 1, "at": "parlour", "hidden": false, "side": "friendly", "card": "henrietta-garland", "known": true},
 {"name": "Unkindness of Ravens (One Shots of the Reikland)", "count": 1, "at": "garden", "hidden": true, "side": "hostile", "label": "Ravens with burning eyes"}
]}
```

## What happens

1. As she tends them the clock strikes noon. The room darkens, shadows pour from corners, a hateful presence is felt, and it is gone. She is white and shaking. Outside the dead moan and multiply (p. 5).
2. Talk. She has heard barge captains say the canal's builders dug up old graves; she is sure magic is at work, knowing nothing of magic (p. 6).
3. After a while (test below) the moaning stops and cawing starts. The dead stand still, staring at the roof, which is covered in ravens. Destroyed, the ravens re-form in a few minutes and are back when nobody is looking (pp. 6, 9).
4. Later the dead batter the walls again, hundreds now. The book wants the players to see that waiting means death: search the house (p. 6).
5. Each room does its thing when entered: `03-the-rooms.md`. Events to place anywhere (p. 8):
   - Writing in Classical, in mist or blood, on the hallway walls and mirrors by the stairs: threats about drowning the dead and the earth eating the living. She reads a little Classical and will translate, but not the worst (p. 8).
   - Sounds of a fight in the garden. Outside (no ravens): just left of the door, where the stairs meet the wall inside, a tribesman smashes another's head on the stones and shouts his chief's name; the ravens burst from the gore (p. 8).
   - Whoever sleeps dreams of being buried alive under soil, then stone, then a tall wooden house, then half drowned; they wake with a mouth full of canal mud (p. 8).

## Tests the book names

- Perception, Average (+20): the dead are leathery and shrunken, in rough cloth and furs, with oddly worked arms. Lore (History, Theology or Reikland), Difficult (-10): very early Unberogen work (p. 6).
- Perception, Challenging (+0): the change in step 3 (p. 6).
- Any rest: Endurance, Challenging (+0), or fall asleep and dream (p. 6). Dreamers: Initiative, Average (+20): it is this house; +2 SL, the grave is under the stairwell (p. 8).
- Each room's own test: `03-the-rooms.md`.

## What can be found

- `old-tribe-dead`, `graves-rumour`, `moans-stop`, `wall-writing`, `garden-vision`, `buried-dream`.

## Handouts

None.

## Fights

- `Unkindness of Ravens`: the book's numbers; it comes back.

## Ways on

- Under the stairs: `04-the-tomb.md`.

## Gaps here

- `house-plan`: the made map follows the room list, not the book's plan.
