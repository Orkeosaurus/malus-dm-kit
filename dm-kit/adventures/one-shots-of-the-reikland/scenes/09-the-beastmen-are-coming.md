---
scene: the-beastmen-are-coming
part: 3
place: Village street by the temple
book: wfrp_oneshotsofthereikland.txt, lines 855-909, pages 18-18
map: made
mood: village
---
## What is here

- `tavern`: The Crooked Crook, timber; the party wakes in its upper rooms (p. 18).
- The street between (`square`, by the well), and `temple`: stone, stout doors, iron bars on the windows, right across the street (p. 18). The map gives both the same roof: tell the stone and the bell tower.
- A smell like wet dog and a slaughterhouse; smoke; a crude horn and howls (p. 18).

## Who is here at the start

- `father-stihlman`, 1, at the temple doors, in view, hurrying villagers in (p. 18).
- `else-frink`, 1, in the street with the militia, in view: a line outside the temple that lets villagers through and cuts down the first Beastmen (p. 18).
- `artur-tanner`, 1, in the street: limping, helped along by his wife Lise and grown daughter Artya, shouting at them to leave him (p. 18).
- `Ungor`, running at that family: two, plus one per PC, or plus two per PC if the party was slow to leave the inn (p. 18). The call below has 5, for three PCs who were quick: set its count to this party's number.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "temple", "hidden": false, "side": "friendly", "card": "father-stihlman", "as": "Priest at the temple doors"},
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "temple", "hidden": false, "side": "friendly", "card": "else-frink", "as": "Militia captain"},
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "square", "hidden": false, "side": "friendly", "card": "artur-tanner", "as": "Limping farmer"},
 {"name": "Ungor (One Shots of the Reikland)", "count": 5, "at": "the road", "hidden": false, "side": "hostile", "label": "Small horned beastman"}
]}
```

## What happens

1. Early morning: bells and shouts that Beastmen are coming and all should get to the temple. Time to dress fast and grab gear (p. 18).
2. The militia captain calls on the party to save the family. One Round for shooting before the beasts close. They throw javelins badly, then use them as spears. Hurt one badly and they turn on the party (p. 18).
3. More Beastmen every Round until the party, urged by militia and those inside, falls back into the temple (p. 18).
4. If the party does not help: black looks, nobody else goes, and the last thing seen as the doors shut is the family going down under the spears (p. 18).
5. Doors shut. Beastmen wrench at the window bars; the militia stab through them until the wave slackens (p. 18).

Keeping it on track (p. 18): the adventure needs the party inside the temple. Holding the tavern: point out timber against stone, the smoke, everyone else running across. If they insist, they defend it alone, hear the leader's demand later without understanding it, and at last see the beadle pushed out to him. Fighting on in the street: pile on Beastmen (the outnumbered lose Advantage each turn), give a couple of chances to run, then eight Minotaurs (Core p. 332). Anyone who spends Fate is dragged inside by a militiaman.

## Tests the book names

None.

## What can be found

None.

## Handouts

None.

## Fights

- `Ungor`: the Core's own, the count above, more each Round.
- `Minotaur`, 8, only as the book's last resort above.

## Ways on

- `10-inside-the-temple.md`.

## Gaps here

- `temple-plan`: the made street follows the text, not the book's plan.
