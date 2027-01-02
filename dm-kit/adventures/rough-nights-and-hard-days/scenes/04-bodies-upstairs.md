---
scene: bodies-upstairs
part: 1
place: The Three Feathers
book: warhammerfantasyroleplayfourtheditionroughnightsandharddays.txt, lines 536-598, pages 13-14
map: ready timber-inn
mood: tavern
---
## What is here

- `room 3`: the lawyer's. `room 10`: the couple's. `room 11`: the scholars'. `the linen room`. `room 8` or wherever the party sleeps. `upstairs`: the passages.

## Who is here at the start

10:45 p.m.:

- `gustaf-rechtshandler`, 1, in room 3.
- `Allrella, Elphoise and Helga`, 3: one at his door, two in room 11.
- `friedrich-von-pfeifraucher`, `hanna-lastkahn`, 1 each, in room 10.
- `hans-erpresser`, 1, in the dormitory.
- `ursula-kopfgeld`, 1, in the taproom until 11:15.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Gustaf Rechtshandler (Rough Nights and Hard Days)", "count": 1, "at": "room 3", "hidden": true, "side": "neutral", "card": "gustaf-rechtshandler", "as": "Lawyer in a silk gown"},
 {"name": "Allrella, Elphoise and Helga (Rough Nights and Hard Days)", "count": 2, "at": "room 11", "hidden": true, "side": "neutral", "label": "Travelling scholar"},
 {"name": "Hanna Lastkahn (Rough Nights and Hard Days)", "count": 1, "at": "room 10", "hidden": true, "side": "neutral", "card": "hanna-lastkahn", "as": "Young wife"},
 {"name": "Handmaids and Servants (Rough Nights and Hard Days)", "count": 1, "at": "the back bedroom", "hidden": true, "side": "neutral", "card": "hans-erpresser", "as": "Liveried servant"}
]}
```

## What happens

1. 10:45. A scholar knocks at the lawyer's door, a few quiet words, and is let in. A minute on: raised voices (test below), then sudden silence (p. 13).
2. 10:50. The lawyer peers out. Seen, he says he heard a noise, shuts the door and tries again in five minutes. Once the guards have gone for their drink he drags the body out. If the party's room is empty he leaves it there, by pure chance; if not, in the linen cupboard (p. 13).
3. 11:00. The "husband" comes down, worried. He offers a PC 5 shillings to fetch one named servant from the dormitory to his room; with no PC about he pays a boatman. He goes back up (p. 13).
4. 11:05. The servant goes up and is let in at once. One thump (test below): the servant is dead. The killer checks the passage and gets rid of the body just as the lawyer did (p. 13).
5. 11:15. A servant asks the party to the lawyer's room. He says the travellers in the scholars' room have been blackmailing him, and puts up 20 GC to be rid of them. Their door is unlocked: the two are waiting for their friend and not yet worried. Attacked, they are Surprised. After 3 Rounds of fighting, neighbours come to look (p. 14).
6. Meanwhile the rider goes "to see to her horse"; in truth she is scouting the robed men's room (p. 14).

## Tests the book names

- Perception, Challenging (+0), Average (+20) at the door: the lawyer says he will not give in to blackmail; the other says he has no choice (p. 13).
- Perception, Challenging (+0), Average (+20) at the door or next door: the thump (p. 13).

## What can be found

- `blackmail-overheard`, `body-in-the-cupboard`, `cult-tattoo`, `lawyers-offer`, `message-for-the-servant`, `the-thump`.

## Handouts

None.

## Fights

- `Allrella, Elphoise and Helga`: the two left, at the book's numbers (p. 21), if the party takes the lawyer's coin.

## Ways on

- `05-the-door-comes-down.md`.

## Gaps here

- `room-numbers`: the book puts both the couple and the scholars in its room 10; the notes give the scholars room 11.
- `lawyer-etiquette-guilder`, `lawyer-etiquette-scholar`: not on his sheet.
