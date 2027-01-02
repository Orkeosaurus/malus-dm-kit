---
scene: the-inn-at-dusk
part: 1
place: The Three Feathers
book: foundry_wfrp4e-rnhd.txt, lines 61-155, pages 4-7
map: book scene "The Three Feathers"
mood: tavern
journal: A Rough Night at The Three Feathers > Events
---
## What is here

A riverside inn a day from anywhere, two floors, behind a ten-foot wall that runs down to the water; forest outside (The Inn). The module's own scene, its walls and doors set. Never show players its picture whole: a corner lists who sleeps where.

- Below: bar-room, dormitory, kitchens, staff quarters, a store over a cellar. Three tables matter: table a, table b, table c.
- Above: rooms 1 to 10 are doubles, 11 to 20 singles; a narrow stair, a big linen cupboard on its landing.
- Rooms 1 to 7 are the noblewoman's, the corridor shut off; room 4, kept empty on her orders, is her champion's later. Her guards slip down for drinks (The Adventure).
- The party: room 8 for a double, 12 to 17 or 20 for singles. A room held for guests not yet come can be had: move that group (The Adventure).
- In the yard: stables with a smithy, an eight-seat outhouse with no dividers, a landing stage (The Inn).

Prices, supper and breakfast included: single 10/-, double 15/-, dormitory 1/-; one more on the floor pays half the room again (The Inn).

## Who is here at the start

9:00 p.m.:

- `hans-orf`, 1, in the bar-room, in view: the landlord, run off his feet; ten minutes until he can see to the party (The Adventure). `Servants, Cleaners, and Similar`, 4, about the inn.
- `maria-ulrike-von-liebwitz`, 1, at table b, closing a deal with the Halfling; then goes up with her guards.
- `seedling-thorncobble`, 1, at table b with cards.
- `bruno-franke`, 1, at table a, bare-chested, arm-wrestling a guard.
- `Bodyguards and Men-At-Arms`, 6, and `Handmaids and Servants`, 6: drinking, hauling trunks.
- `gustaf-rechtshandler`, `eliza`, `hans-erpresser`: upstairs with the household.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Hans Orf", "count": 1, "at": [28, 55], "hidden": false, "side": "neutral", "card": "hans-orf", "as": "Landlord"},
 {"name": "Maria-Ulrike von Liebwitz", "count": 1, "at": [23, 61], "hidden": false, "side": "neutral", "card": "maria-ulrike-von-liebwitz", "as": "Noblewoman"},
 {"name": "Mercinellin 'Seedling' Thorncobble", "count": 1, "at": [23, 61], "hidden": false, "side": "neutral", "card": "seedling-thorncobble", "as": "Grinning Halfling with cards"},
 {"name": "Bruno Franke", "count": 1, "at": [27, 62], "hidden": false, "side": "neutral", "card": "bruno-franke", "as": "Huge arm-wrestler"},
 {"name": "Bodyguards and Men-At-Arms", "count": 2, "at": [27, 62], "hidden": false, "side": "neutral", "label": "Liveried guard"},
 {"name": "Servants, Cleaners, and Similar", "count": 2, "at": [25, 59], "hidden": false, "side": "neutral", "label": "Inn servant"}
]}
```

## What happens

The night runs to the Events page's clock; the party can throw anything off, and the DM decides what follows.

1. 9:00. The champion beats all comers and takes any challenge at 2/- or more (rules: Appendix II > Arm Wrestling). The Halfling plays Scarlet Empress at 1/- a game (same appendix) and tells anyone she has just been hired for a party in Ubersreik.

## Tests the book names

- Charm, Average (+20), or a few drinks: guards and servants talk. Then Gossip, Opposed by Cool: their mistress goes to Kemperbad on a law matter; at +4 SL, it is over a death at a party of her aunt, the Countess of Nuln.
- Lore (the Empire), Average (+20) (Courtiers may roll on bare Int): the aunt's parties, wildest in Nuln's Black Powder Week; at +4 SL the gossip: Baron Otto von Dammenblatz was found dead in the punch, and his son Eberhardt accuses the gravin of poison or witchcraft. Her people say he drowned drunk.

## What can be found

- `trial-gossip`, `party-death-gossip`.

## Handouts

None.

## Fights

None.

## Ways on

- `02-the-guests-arrive.md`.

## Gaps here

None.
