---
scene: the-bait
part: 1
place: The Three Feathers
book: warhammerfantasyroleplayfourtheditionroughnightsandharddays.txt, lines 644-680, pages 15-15
map: ready timber-inn
mood: tavern
---
## What is here

- `room 1`: the noblewoman's. `room 4`: the dead champion's, dark, with a chimney and a window.

## Who is here at the start

1:20 a.m.:

- `maria-ulrike-von-liebwitz`, 1, in room 1, still dressed.
- `Bodyguards and Men-at-Arms`, 4, escorting the party.
- `eliza`, 1, hidden: on the roof by 2:00.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Dominique Herveaux (Rough Nights and Hard Days)", "count": 1, "at": "room 4", "hidden": true, "side": "hostile", "card": "eliza", "as": "Figure from the chimney"},
 {"name": "Bodyguards and Men-at-Arms (Rough Nights and Hard Days)", "count": 2, "at": "upstairs", "hidden": false, "side": "neutral", "label": "Liveried guard"}
]}
```

## What happens

1. 1:20. Four guards bring the party, and the new champion, to room 1. She sends the guards out (p. 15).
2. She is sorry for the locking up: it calmed everyone. She thinks them innocent, since no killer leaves their own dagger. They have until dawn to find who did it. She is sure the rival house she is going to court against is behind it; if so, its agent will try for her new champion too, and this time all of them will be waiting (p. 15).
3. Her plan: the guard stays on the party's room for show; the party spends the night in room 4, one weapon or item each returned and no more, in case they run. No light (p. 15).
4. They wait in the dark (test below) (p. 15).
5. 2:00. A soft scraping in the chimney (tests below). Any sign that the party is up and it stops. Stillness, and someone climbs down into the room: Night Vision knows one of the household's servants. Nearly blind in the dark, she creeps for the bed by memory. Attacked, she flees by window or chimney; the two guards outside enter as soon as they hear trouble (p. 15).
6. Caught, she is bound and gagged until morning (p. 15).

## Tests the book names

- Endurance, Average (+20): fail and fall asleep before 2:00 (p. 15).
- Perception, Hard (-20), awake: the scraping. Asleep: Perception, Very Hard (-30), to wake with a start and Fatigued; sleepers are Unconscious and Prone in Round 1 and Surprised in the Round they wake (p. 15).

## What can be found

- `noblewomans-theory`, `chimney-visitor`.

## Handouts

None.

## Fights

- `eliza`, 1, the book's numbers (p. 18). Her dagger carries Heartkill: the first Wound it deals has the poison's effects, and there is enough on it for three strikes (p. 18).

## Ways on

- `08-dawn.md`.

## Gaps here

- `guards-armour`: 3 off every hit's damage on the guards, by hand.
- `agent-etiquette`: not on the sheet.
