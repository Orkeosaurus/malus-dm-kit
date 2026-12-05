---
beat: house
place: The Ferry House
map: tutorial map "house" (canal-tavern, ground floor)
mood: afternoon, shutters closed
---
## What is here

- A waterside tavern: shutters closed, door on the latch; the bar (the counter) with an empty key hook
  behind it; a trapdoor behind the bar; the river door round the back; a stable with Greta's dray horse.

## Who is here at the start

- Ruprecht Stamm, behind the bar, alone.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Human", "count": 1, "at": "the counter", "hidden": false, "side": "neutral", "card": "ruprecht-stamm", "as": "Nervous young landlord"}
]}
```

## What happens

1. Ruprecht says Jochen came, unloaded, was paid and left. Every part is a lie told badly: an opposed
   Intuition against his Charm shows it, and so does the horse in the stable.
2. Pressed (Intimidate, Charm, or the letter put in front of him), he breaks in stages: Henrik is dead; he
   owes "river men"; they have Jochen below; their boat comes at dusk. He will not go down.
3. The key is not on its hook: the smugglers took it. He can point out the trapdoor and the river door.
4. Before anyone goes down: ask each player what their character carries for light. Whoever holds Greta's
   lantern lights it only on their word.

## Tests the book names

- Intuition, opposed, against Ruprecht's Charm: he is lying.
- Intimidate or Charm to press him.
- At the river door: Strength, or a crowbar, to force it (loud).

## What can be found

- Greta's dray horse, in the stable.

## Handouts

None.

## Fights

None.

## Ways on

- Down the trapdoor (a ladder, lands in the lit end of the cellar, noisy): `05-cellar.md`, way in "foot of
  the stair".
- Round the back by the river door (barred from inside, forced, loud): `05-cellar.md`, way in "the canal
  door".

## Gaps here

- Short form: Ruprecht breaks at the first push.
