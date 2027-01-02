---
scene: the-inn-at-dusk
part: 1
place: The Three Feathers
book: warhammerfantasyroleplayfourtheditionroughnightsandharddays.txt, lines 284-470, pages 7-10
map: ready timber-inn
mood: tavern
---
## What is here

A riverside inn a day from anywhere, behind a ten-foot wall that runs down to the water; forest outside (p. 7). The ready inn has 14 numbered rooms, the book 20, so the notes use these:

- `the taproom`: the book's barroom. `the tables` (table a), `the west booth` (b), `the middle booth` (c).
- `room 1` to `room 7`: the noblewoman's wing, sealed off, whose guards slip away for a drink. `room 4` is empty on her orders (p. 9).
- `room 8`: the party's, if they take a double; singles are in the other wing. A room held for guests not yet come can be had: move that group (p. 9).
- `room 9`, `room 10`, `room 11`, `room 12`: guests who arrive below.
- `the back bedroom`: stands for the ground-floor dormitory. `the linen room`: the landing cupboard (p. 8).
- In words: stables with a smithy, an eight-seat outhouse with no partitions, a jetty (p. 8).

Prices, supper and breakfast included: single 10/-, double 15/-, dormitory 1/-; an extra sleeper on a floor pays half the room again (p. 8).

## Who is here at the start

9:00 p.m. (p. 10):

- `hans-orf`, 1, in the taproom, in view: the landlord, run off his feet; ten minutes until he can see to the party (p. 9).
- `maria-ulrike-von-liebwitz`, 1, in the west booth, closing a deal with the Halfling; then goes up with her guards.
- `seedling-thorncobble`, 1, in the west booth with cards.
- `bruno-franke`, 1, at the tables, bare-chested, arm-wrestling a guard.
- `Bodyguards and Men-at-Arms`, 6, and `Handmaids and Servants`, 6: drinking, hauling trunks.
- `gustaf-rechtshandler`, `eliza`, `hans-erpresser`: upstairs with the household.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Hans Orf (Rough Nights and Hard Days)", "count": 1, "at": "behind the bar", "hidden": false, "side": "neutral", "card": "hans-orf", "as": "Landlord"},
 {"name": "Maria-Ulrike von Liebwitz (Rough Nights and Hard Days)", "count": 1, "at": "the west booth", "hidden": false, "side": "neutral", "card": "maria-ulrike-von-liebwitz", "as": "Noblewoman"},
 {"name": "Seedling Thorncobble (Rough Nights and Hard Days)", "count": 1, "at": "the west booth", "hidden": false, "side": "neutral", "card": "seedling-thorncobble", "as": "Grinning Halfling with cards"},
 {"name": "Bruno Franke (Rough Nights and Hard Days)", "count": 1, "at": "the tables", "hidden": false, "side": "neutral", "card": "bruno-franke", "as": "Huge arm-wrestler"},
 {"name": "Bodyguards and Men-at-Arms (Rough Nights and Hard Days)", "count": 2, "at": "the tables", "hidden": false, "side": "neutral", "label": "Liveried guard"}
]}
```

## What happens

The whole night runs to the book's clock; anything can be thrown off by the party, and the DM decides what follows (p. 6).

1. 9:00. The champion beats all comers and takes any challenge at 2/- or more (arm-wrestling: Appendix 2, p. 91 on). The Halfling plays Scarlet Empress at 1/- a game (same appendix) and tells anyone she has just been hired for a party in Ubersreik (p. 10).

## Tests the book names

- Charm, Average (+20), or a few drinks: guards and servants talk. Then Gossip, Opposed by Cool: their mistress goes to Kemperbad on a law matter; at +4 SL, it is over a death at a party of her aunt, the Countess of Nuln (p. 10).
- Lore (the Empire), Average (+20) (Courtiers may roll on bare Int): the aunt's parties, wildest in Nuln's Black Powder Week; at +4 SL the gossip: Baron Otto von Dammenblatz was found dead in the punch, and his son Eberhardt accuses the gravin of poison or witchcraft. Her people say he drowned drunk (p. 10).

## What can be found

- `trial-gossip`, `party-death-gossip`.

## Handouts

None.

## Fights

None.

## Ways on

- `02-the-guests-arrive.md`.

## Gaps here

- `inn-plan`.
- `champion-armour`: 5 off each hit on Bruno, by hand, only when he wears his plate.
- `guards-armour`: 3 off each hit on the guards, by hand.
- `gravin-etiquette`, `seedling-sing`.
