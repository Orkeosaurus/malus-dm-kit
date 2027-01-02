---
scene: the-cellar
part: 4
place: Cheesemonger's shop
book: wfrp_oneshotsofthereikland.txt, lines 1363-1443, pages 27-28
map: ready shop
mood: cellar or dungeon
---
## What is here

- `down in the cellar`: dark, cool, reeking. Shelves the length of the room; every cheese labelled, numbered and sorted, some with notes naming the customer they are kept for. A small desk of shipping papers by the way in (p. 27).
- `the cellar passage`: the far end, under a dirty street grating. A shrine: two paintings, a small wooden altar, a life-sized bust of the late wife, Klara, cut from rock-hard cheese, and more of his verse (p. 28).
- Behind the altar: a hole a grown Human can crawl through, into the sewers (p. 28).

## Who is here at the start

- `squitshank`, 1, hidden, beyond the hole. He wears an amulet that gives him the dead wife's voice; the sewer makes it echo as if from far away (p. 28).
- `Clanrat`, 5, and `Rat Ogre`, 1: not here until step 5.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Squitshank (One Shots of the Reikland)", "count": 1, "at": "the cellar passage", "hidden": true, "side": "hostile", "card": "squitshank", "as": "Voice behind the wall"}
]}
```

## What happens

1. Those with Second Sight (Core p. 144) feel something is off (test below) (p. 27).
2. The bust (test below): gnawed away behind; the head is close to falling. The gnawer knows the owner will notice soon and must then be removed (p. 28).
3. Quiet visitors at the shrine are taken for the owner. The voice asks, as his wife, whether the Watch captain liked the cheese she chose (p. 28).
4. Kept talking (test below, or magic), the voice gives itself away: it names who should be sold the special cheese next, names that match the reserved notes, then says Morr calls and promises tomorrow night. The reek of cheese hides the party's scent (p. 28).
5. If the party goes into the sewers (they get lost, come up easily, and need a bath) or shows it is not the owner: he pulls back, decides the owner's use is over, and returns with five guards and a great beast to kill everyone and wreck the building. He forgets the amulet, so he shouts in the wife's voice throughout. The owner, or the Watch, may come to see why (p. 28).
6. If he is never alerted (p. 28): the authorities would blame the cheesemonger and ignore talk of rats. The owner is hard to convince but can be, with tact or damning proof. No peace until the creature is dealt with.

The amulet (p. 29): made of rare metals, hung on a chain of brass, a pinhole to a warpstone core. One drop of blood in the hole gives the wearer the voice of whoever bled. Each use: Minor Corruption (Core p. 182).

## Tests the book names

- Perception, Hard (-20), by one with Second Sight who studies the shelves: a few cheeses hold finely ground warpstone, folded in to hide it even from Wizards. Eating one: Major Corruption (Core p. 183) (p. 27).
- Perception, Easy (+40): the back of the bust (p. 28).
- Entertain (Acting), Difficult (-10): pass for the owner's voice (p. 28).

## What can be found

- `reserved-notes`, `tainted-cheese`, `gnawed-bust`, `voice-at-the-shrine`, `voice-names-targets`.

## Handouts

None.

## Fights

- `squitshank`, the book's numbers (p. 29); `Clanrat`, 5, the Core's own; `Rat Ogre`, 1, the Core's own.

```json
{"action": "cast", "who": [
 {"name": "Clanrat (One Shots of the Reikland)", "count": 5, "at": "the cellar passage", "hidden": false, "side": "hostile", "label": "Ratman guard"},
 {"name": "Rat Ogre (One Shots of the Reikland)", "count": 1, "at": "the cellar passage", "hidden": false, "side": "hostile", "label": "Huge rat-beast"}
]}
```

## Ways on

- The end. Experience: the part plan.

## Gaps here

- `shop-plan`: the shrine and the hole are not on the ready map.
