---
scene: the-cheese-shop
part: 4
place: Cheesemonger's shop
book: wfrp_oneshotsofthereikland.txt, lines 1298-1384, pages 26-27
map: ready shop
mood: market street
---
## What is here

- `the shop`: the counter and samples. A trapdoor at the rear leads below (p. 27).
- Upstairs, in words: the owner's plain flat (empty in shop hours), then the widow's floor, then the artist's (pp. 26-27).
- `the street`: busy and well patrolled (p. 26).

## Who is here at the start

- `herbert-harzert`, 1, behind the counter, in view. Kind to customers, no time for chat; those not buying are asked to go, and he will call the Watch on shady folk (p. 26).
- `lise-duschen`, 1, upstairs, at home all day; glad of new faces and their gossip (p. 26).
- `gustav-klosch`, 1, upstairs: lanky, worn out, slow to open the door. He takes callers for debt collectors and begs (p. 27).

Shop assistants, the owner's young relations, are also here.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "behind the counter", "hidden": false, "side": "neutral", "card": "herbert-harzert", "as": "Cheesemonger"}
]}
```

## What happens

1. In the shop: an assistant murmurs that a cheese is nearly out and offers to fetch more from below. The owner cuts her off far too sharply and goes himself (test below). Make the overreaction plain (p. 26).
2. Breaking in (p. 26). The flat: lonely, unwashed dishes, portraits of a pretty young woman, books of love poetry and his own gloomy verse, in which love is an ageing hard cheese. Nothing incriminating.
3. The widow (p. 26): gossips freely about the whole street, but turns guarded when asked about the owner, whom she is fond of (tests below). What is useful in her flood of talk:
   - She used to hear him weep for his late wife through her floor. Four months back the weeping ended. He still turns her down.
   - Three months ago a dock gang robbed the shop. A week later all were dead of the Bloody Flux; nothing was found in their den but a set of cheese knives. He got his money back.
   - He sings to his cheese: a week ago, after closing, a passer-by heard him singing in the cellar.
4. The artist (p. 27): sees the owner only to pay rent, now weeks late (test below). Lose: he has slept badly for four months. Win: nightmares drive his new work, which nobody buys. He will show it: the fell moon, red eyes in the dark, being eaten by swarms of vermin. Each painting counts as a creature with Minor Corruption and Fear 1 (Core p. 339). Once worth gold, they go for pennies.

## Tests the book names

- Perception, Hard (-20): overhear the exchange at the counter (p. 26).
- Break-ins, as Opposed Tests of stealth or larceny: the shop, Hard (-20) by day, Difficult (-10) by night; after a full day watching the patrols, Difficult (-10) by day, Challenging (+0) by night. The flat: Challenging (+0) by day, Hard (-20) by night, when he wakes easily (p. 26).
- Charm, Hard (-20): the widow believes no harm is meant to him (p. 26).
- Charm or Gossip, Average (+20): one of her three facts per SL (p. 26).
- Charm, Opposed by the artist's Cool: see step 4 (p. 27).

## What can be found

- `counter-overreaction`, `weeping-stopped`, `dead-burglars`, `sings-in-cellar`, `four-months-of-nightmares`.

## Handouts

None.

## Fights

None.

## Ways on

- `14-the-cellar.md`, by stealth at night, or by persuading or frightening the owner (p. 27).

## Gaps here

- `shop-plan`: the ready shop is not the book's plan; upper floors in words.
