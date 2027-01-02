---
scene: the-bait
part: 1
place: The Three Feathers
book: foundry_wfrp4e-rnhd.txt, lines 242-250, pages 7-7
map: book scene "The Three Feathers"
mood: tavern
journal: A Rough Night at The Three Feathers > Events
---
## What is here

- Room 1: the noblewoman's. Room 4: the dead champion's, dark, with a chimney and a window.

## Who is here at the start

1:20 a.m.:

- `maria-ulrike-von-liebwitz`, 1, in room 1, still dressed.
- `Bodyguards and Men-At-Arms`, 4, escorting the party.
- `eliza`, 1, hidden: on the roof by 2:00.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Dominique Herveaux", "count": 1, "at": [18, 75], "hidden": true, "side": "hostile", "card": "eliza", "as": "Figure from the chimney"},
 {"name": "Bodyguards and Men-At-Arms", "count": 2, "at": [22, 75], "hidden": false, "side": "neutral", "label": "Liveried guard"}
]}
```

## What happens

1. 1:20. Four guards bring the party, and the new champion, to room 1. She sends the guards out.
2. She is sorry for the locking up: it calmed everyone. She thinks them innocent, since no killer leaves their own dagger. They have until dawn to find who did it. She is sure the rival house she is going to court against is behind it; if so, its agent will try for her new champion too, and this time all of them will be waiting.
3. Her plan: the guard stays on the party's room for show; the party spends the night in room 4, one weapon or item each returned and no more, in case they run. No light.
4. They wait in the dark (test below).
5. 2:00. A soft scraping in the chimney (tests below). Any sign that the party is up and it stops. Stillness, and someone climbs down into the room: Night Vision knows one of the household's servants. Nearly blind in the dark, she creeps for the bed by memory. Attacked, she flees by window or chimney; the two guards outside enter as soon as they hear trouble.
6. Caught, she is bound and gagged until morning.

## Tests the book names

- Endurance, Average (+20): fail and fall asleep before 2:00.
- Perception, Hard (-20), awake: the scraping. Asleep: Perception, Very Hard (-30), to wake with a start and Fatigued; sleepers are Unconscious and Prone in Round 1 and Surprised in the Round they wake.

## What can be found

- `noblewomans-theory`, `chimney-visitor`.

## Handouts

None.

## Fights

- `eliza`, 1, on the module's sheet. Her dagger carries Heartkill: the first Wound it deals has the poison's effects, and there is enough on it for three strikes (the printed book, p. 18; the dagger is on her sheet).

## Ways on

- `08-dawn.md`.

## Gaps here

None.
