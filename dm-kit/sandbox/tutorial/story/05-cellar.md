---
beat: cellar
place: The Ferry House, cellar
map: tutorial map "cellar" (canal-tavern, cellar floor)
mood: total dark
---
## What is here

- Barrel racks; a stack of small kegs under sailcloth (the brandy); an inner door of heavy planks, locked
  (the store); the river door, barred inside ("the canal door"); the ladder up ("the stair").

## Who is here at the start

- A dog, loose among the racks, hidden.
- Jochen Pfeil, bound in the locked store (no token until the door opens).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Dog", "count": 1, "at": "the cellar", "hidden": true, "side": "hostile", "as": "Dog"}
]}
```

## What happens

1. The dog is heard before it is seen: a low growl from the dark, then eyes at the edge of the lantern
   light. That is the danger signalled. `reveal` it when a PC's light or Night Vision reaches it.
2. It guards the kegs and the store door and attacks whoever comes within reach of them. It can be fought,
   fed (Charm Animal), or walked round (Stealth against its Perception).
3. The store door: Pick Lock, forced, or the key, which Dirk carries.
4. Behind it, Jochen (cast him then, card `jochen-pfeil`, known if Greta named him): 4 Wounds left, one eye
   swollen shut; Heal helps. He names Dirk and says the boat comes when the light goes.

## Tests the book names

- Charm Animal: feed the dog.
- Stealth, opposed, against the dog's Perception.
- Pick Lock, Challenging (+0), the store door.
- Strength, Hard (-20), to force it (loud); a crowbar makes it Challenging (+0).
- Heal, for Jochen.

## What can be found

- The brandy: small kegs under sailcloth, no excise brand.
- Jochen.

## Handouts

None.

## Fights

- The dog (Core "Dog"), if it is fought: round, attack, defend, wounds lessons.

## Ways on

- The boat comes: `06-fight.md` (as Jochen is freed, ten minutes after any loud noise, or at dusk).
- Up the ladder and out.

## Gaps here

- Short form: the store door is only barred, not locked.
