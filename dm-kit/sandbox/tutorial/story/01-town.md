---
beat: town
place: Hasselbach, the market
map: tutorial map "town" (a made village)
mood: mid-morning, late spring, dry
---
## What is here

- A village market with stalls; Greta's ale stall; a well.
- The way in, where the party arrives.

## Who is here at the start

- Greta Maurer at her ale stall (known by name: it is on her notice).
- Three to five market folk, by the words only, no tokens unless one speaks.
- A figure in a hooded riding cloak by the well, watching the stall (a stranger, not met).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Human", "count": 1, "at": "the village square", "hidden": false, "side": "neutral", "card": "greta-maurer", "known": true},
 {"name": "Human", "count": 1, "at": "the village square", "hidden": false, "side": "neutral", "card": "ilse-ackermann", "as": "Hooded rider"}
]}
```

## What happens

1. Greta asks who has her notice, and waits. She tells it straight: her drayman, the Ferry House, three
   weeks unpaid, a day's work. She does not know Old Henrik is dead.
2. A first test, whichever comes first from what the players do (see Tests).
3. The bargain: 3 shillings each, paid on return, and the loan of one lantern with a flask of oil ("the
   cellar there is black as a boot"). A PC who bargains: opposed Haggle against her. Each SL won by adds
   1 shilling each, to 6 at most; won by 3 or more, a second lantern. She wins: 3 stands, said cheerfully.
   She never goes below 3 or takes the lantern back. Who carries a lantern: ask, never assign.
4. The paper: Greta hands Jochen's delivery letter to the PC who takes it (`handout delivery-letter`).
5. The secret: while the others talk, whisper to the player who has typed least: their character alone
   sees the hooded rider count the party, and under the cloak a sword of the pattern road wardens carry.
6. If a PC goes to the rider: no name; she asks what Greta wants with a crew and rides out ahead on the
   road. Pressed well (opposed Charm or Intuition against her, or a plain honest answer): she says who she
   is, `meet` her at once. Otherwise she stays a stranger until the dray or the Ferry House.

## Tests the book names

- Gossip among the market folk, Average (+20): Jochen is steady and never late; the Ferry House "has been
  odd since the old man took ill".
- Perception at the stall, Average (+20): the hooded rider has not looked away from Greta once.
- Haggle, opposed, against Greta (the bargain).
- Charm or Intuition, opposed, against the rider (who she is).

## What can be found

- One lantern and a flask of oil, lent; a second lantern if the bargain went well.

## Handouts

- `handout delivery-letter`: text, to the PC who takes it.

## Fights

None.

## Ways on

- The road north on the travel map: `02-road.md`.

## Gaps here

- The made village's spot names are not known before it is made: if "the village square" is not one,
  `spot` the stall first, then cast.
- Short form: Greta gives the letter with the offer, and the bargain is one roll.
