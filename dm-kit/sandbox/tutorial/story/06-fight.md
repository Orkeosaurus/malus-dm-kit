---
beat: fight
place: The Ferry House, cellar
map: tutorial map "cellar"
mood: dusk outside, the cellar dark
---
## What is here

- The cellar as before; the boat at the river door.

## Who is here at the start

- Dirk and his crew, outside the river door. Numbers by players at the table: one player, Dirk alone; two,
  Dirk and one; three, Dirk and two; four, Dirk and three. Cast the extra ones with label "Smuggler".
- The dog, if alive and not befriended, fights beside them.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Human", "count": 1, "at": "the canal walk", "hidden": true, "side": "hostile", "card": "dirk", "as": "Smuggler with a lantern"},
 {"name": "Human", "count": 2, "at": "the canal walk", "hidden": true, "side": "hostile", "label": "Smuggler"}
]}
```

## What happens

1. Signalled first: oars and low voices outside, a lantern's light under the river door, the bar lifted
   from outside with a blade. The party has two rounds to choose: hide, go up the ladder, bar the door
   again, talk, or stand. Set the second entry's count by the table first.
2. Dirk talks first if he is not attacked: he wants the kegs and offers to leave Jochen. He fights if the
   party will not let the brandy go or if anyone names the road wardens.
3. When half of them are down, or Dirk is, roll the rest's Cool in the open: on a fail they run for the boat.
4. Any smuggler who yields is a prisoner. Dirk has the store key and 14 shillings of Greta's money.
5. The Sergeant, if known and told, comes in by the river door at the fight's end, never before, and takes
   the prisoners. She fights nobody for the party.

## Tests the book names

- Cool, for each smuggler left, when half are down or Dirk is.

## What can be found

- On Dirk: the store key, 14 shillings of Greta's money.

## Handouts

None.

## Fights

- Dirk and his crew, Core "Human" with hand weapons. Ways out, always real: up the ladder and out; let the
  brandy go; surrender (robbed, left in the store, the Sergeant finds them at dusk). Deaths stand. A PC at
  0 Wounds: the fate lesson.

## Ways on

- The end: `07-end.md`.

## Gaps here

- Short form: never cut. With little time left, Dirk talks and takes the offer that is made.
