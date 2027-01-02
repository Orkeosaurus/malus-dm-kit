---
scene: the-lock-in
part: 2
place: Coaching inn under siege, ground floor
book: wfrp_oneshotsofthereikland.txt, lines 574-665, pages 13-14
map: ready coaching-inn
mood: tavern
---
## What is here

- `taproom` (the book's 8): the brawl (p. 14).
- The snug (9), for richer guests: use `hall` (p. 13).
- `back yard` (5, the rear courtyard): a beehive (p. 13).
- `stable` and the coach house (16) off the inner courtyard: horses, and a caged bear in a caravan (p. 14).

## Who is here at the start

- `albert-blofeld`, 1, anywhere (p. 13).
- `hansel-fleischer`, 1, the porter (p. 13).
- `sebastien-lang`, 1, in the back yard, leading prayers (p. 13).
- `gunther-hollendaz`, `hilde`, `old-hamish`, 1 each, in the snug with about five more of the better-off (p. 13).
- `ludi`, `harald`, 1 each, in the taproom (p. 14).
- `maria-bauer`, 1, among the guests; her horse is in the stable (p. 14).
- `Grumbles the Bear`, 1, hidden, caged in the coach house (p. 14).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Cultist of the Pouncing Pegasus (One Shots of the Reikland)", "count": 1, "at": "back yard", "hidden": false, "side": "neutral", "card": "sebastien-lang", "as": "Coachman"},
 {"name": "Cultist of the Pouncing Pegasus (One Shots of the Reikland)", "count": 1, "at": "taproom", "hidden": false, "side": "neutral", "card": "harald", "as": "Proud guest"},
 {"name": "Cultist of the Pouncing Pegasus (One Shots of the Reikland)", "count": 1, "at": "taproom", "hidden": false, "side": "neutral", "card": "maria-bauer", "as": "Traveller"},
 {"name": "Grumbles the Bear (One Shots of the Reikland)", "count": 1, "at": "stable", "hidden": true, "side": "hostile", "label": "Huge angry bear"}
]}
```

## What happens

1. The porter (anywhere). A merchant heard the old porter wish him a stubbed toe, got one, and calls him a witch: he keeps demanding the man be handed to the mob. The porter is harmless and scared (p. 13).
2. The bees (back yard). The coachman calls people out to pray in the mob's sight. Rocks fly; one tips the hive; the bees attack all (test below). Treating stings: tests below (p. 13).
3. The vote (snug). PCs of Silver standing or better may be asked in. Each speaks on why they should live, then all vote; the loser goes out to the witch hunter. PCs speak too (Public Speaking, Core p. 120, sways the eight or so). The clothier pleads rank, the singer offers ballads, the old soldier rambles. Whoever goes, the mob is not satisfied, and under "persuasion" the victim names everyone in the snug (p. 13).
4. The bear (coach house). Rowdies break through that gate. In the uproar the bear, bound for the Imperial Zoo, gets loose, tears into the mob and drives them out, so the gates can be shut. Hungry and fears fire: kill it or drive it out, by wit or Beast magic. The horses panic (tests below) (p. 14).
5. The grudge (taproom). The Dwarf drinks and tells family tales. One names a Reikland lord; a guest claims him as kin; that lord is in the Dwarf's Book of Grudges. A comic fist fight with stools and stew ends in a handshake and a debt of one pouch of tobacco; a torn sleeve shows an eye on the guest's arm (p. 14).

## Tests the book names

- Athletics, Dodge or Endurance, Average (+20), against the bees: 1 Wound per SL failed by (p. 13).
- Perception, Challenging (+0), while stings are treated: odd tattoos on the coachman's arms. Then Lore (Magick or Religion) or Secret Signs (Forbidden Cults) (the book says Hard, prints -10): signs of the Ruinous Powers (p. 13).
- Animal Care, Hard (-20): calm the horses. Perception, Difficult (-10), while with them: one has a forked tongue. Remembering its stall and asking the stable hands gives its owner (p. 14).

## What can be found

- `coachman-tattoos`, `forked-tongue-horse`, `eye-on-the-arm`: one cultist each.
- `porter-is-harmless`: nothing behind the stubbed toe.

## Handouts

None.

## Fights

- `Grumbles the Bear`, 1: the book's numbers; double damage and Terror 2 against Average size, triple and Terror 3 against Small (p. 16).

## Ways on

- `07-the-amulet.md`.

## Gaps here

- `inn-plan`
