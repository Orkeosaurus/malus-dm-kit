---
scene: the-barroom
part: 1
place: The Coach and Horses
book: foundry_wfrp4e-eis.txt, lines 3473-3613, pages 146-147
map: book scene "The Coach and Horses"
mood: tavern
journal: Chapter 1 - Wanted: Bold Adventurers > Approaching The Inn
---
## What is here

- Bright and warm, cooking smells, a seat by the fire; a crow's beam above the bar.
- Rooms: the module says three are taken, then names four (lady and maid, guard, gambler,
  student); two are free, or the dormitory with the coachmen.
- Most doors are kept locked.

## Who is here at the start

- `gustav-fondleburger`, 1, coming from the bar, in view; chatters at them without pause.
- `herpin-stiggerwurt`, 1, behind the bar, in view; pours, never serves tables.
- `Blackie`, 1, on the beam above the bar, in view; repeats Gustav's words jumbled.
- `isolde-von-strudeldorf`, 1, at a table, in view; a cold stare, picks at her food.
- `marie-schutz`, 1, at Isolde's table, in view; drinks, glowering.
- `janna-elleiner`, 1, at Isolde's table, in view; staring at nothing.
- `ernst-heidlemann`, 1, alone at a table, in view; reading all evening.
- `phillipe-descartes`, 1, leaning on the bar, in view; studies them, looks away when caught.
- `gunnar`, 1, and `hultz`, 1, at a table, in view; drinking, laughing, singing.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Gustav Fondleburger", "count": 1, "hidden": false, "side": "neutral", "card": "gustav-fondleburger", "as": "Innkeeper"},
 {"name": "Herpin Stiggerwurt", "count": 1, "hidden": false, "side": "neutral", "card": "herpin-stiggerwurt", "as": "Barman"},
 {"name": "Blackie", "count": 1, "hidden": false, "side": "neutral", "label": "Crow"},
 {"name": "Isolde von Strudeldorf", "count": 1, "hidden": false, "side": "neutral", "card": "isolde-von-strudeldorf", "as": "Noblewoman"},
 {"name": "Marie Schutz", "count": 1, "hidden": false, "side": "neutral", "card": "marie-schutz", "as": "Bodyguard"},
 {"name": "Janna Elleiner", "count": 1, "hidden": false, "side": "neutral", "card": "janna-elleiner", "as": "Maid"},
 {"name": "Ernst Heidlemann", "count": 1, "hidden": false, "side": "neutral", "card": "ernst-heidlemann", "as": "Student"},
 {"name": "Phillipe Descartes", "count": 1, "hidden": false, "side": "neutral", "card": "phillipe-descartes", "as": "Foppish gentleman"},
 {"name": "Gunnar", "count": 1, "hidden": false, "side": "neutral", "card": "gunnar", "as": "Coachman"},
 {"name": "Hultz", "count": 1, "hidden": false, "side": "neutral", "card": "hultz", "as": "Coachman"}
]}
```

## What happens

1. Gustav seats them by the fire and talks: health, destination, rooms, food, weather, roads,
   above all his noble guest. Threats anger him; the uncivil are thrown out (The Landlord).
2. Nobody else speaks unless spoken to, except the gambler (scene 3).
3. Isolde will not talk to riff-raff: Janna tells them, meekly, to go away, with Marie's glare
   behind her. If they keep on, the three go up to their rooms (The Noblewoman).
4. Ernst is startled when approached, answers vaguely, wants to be left to study for his
   university entrance (The Apprentice).
5. The coachmen will take them as far as the next Ratchett Lines inn, the Inn of the Seven
   Spokes, about fifty miles; the coach is nearly full: 4/- each on the roof, double inside, paid in advance and drunk at
   once. Haggling lowers it (below). They reel off to bed late (The Coachmen).
6. A poster here, or at another inn on the way: `wanted-poster`.
7. Rumours, any time: the part file's list.

## Tests the book names

- Haggle, opposed, with the coachmen: a win gets 3/3/- each (so printed; likely 3/-); a win by 6 SL gets 2/-.
- Gossip: may earn a rumour (Rumours).
- Anything else (robbing a guest, guarding the lady): the rules and their natures.

## What can be found

None.

## Handouts

- `wanted-poster`: here or at another inn; its gist is in the part file.

## Fights

- None set.

## Ways on

- Cards with the gambler: `03-the-card-game.md`. Bed, then the morning: `04-the-morning.md`.

## Gaps here

None.
