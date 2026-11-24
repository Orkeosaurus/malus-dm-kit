---
scene: the-bar-room
part: 1
place: The Hooded Man, ground floor
book: nightofblood_cubicle7.txt, lines 226-326, pages 6-7
map: ready coaching-inn
mood: tavern
---
## What is here

- The `taproom` is the bar room: fire in the hearth, bar at the back (p. 6).
- The kitchen beside it (no spot: the map's north-west room): very low worktops (for the
  halfling cook), the bucket of bloody water, an unlocked door to the yard (p. 7).
- The front door: bolted, curtains drawn (p. 6). Its stable block: the yard map.

## Who is here at the start

- `otto`, 1, at the front door, in view once he opens; startled, lets them into the bar room, then tries to be rid of them (p. 6).
- `hans-jinkerst`, 1, by the fire in the taproom, in view, in his stolen road warden's coat; questions the newcomers (p. 6).
- `fagor`, 1, by the book's rule below in the cellar or else in the bar; comes up from the cellar with a thump while they are there, mops behind the bar, then takes mop and bucket to the kitchen (pp. 5-6).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Otto (Night of Blood)", "count": 1, "at": "taproom", "hidden": false, "side": "neutral", "card": "otto", "as": "Fat innkeeper"},
 {"name": "Hans Jinkerst (Night of Blood)", "count": 1, "at": "taproom", "hidden": false, "side": "neutral", "card": "hans-jinkerst", "as": "Road warden"},
 {"name": "Fagor (Night of Blood)", "count": 1, "at": "taproom", "hidden": true, "side": "neutral", "card": "fagor", "as": "Pop-eyed man"}
]}
```

## What happens

1. Cheerful noise until a knock; then silence, chairs, bottles, and after a minute Otto unbolts
   the door (p. 6).
2. Otto says the inn is full (a coach party went up to bed) and is rude. If they insist, he gives
   in sourly; drinks come in dirty tankards (p. 6).
3. Fagor mops (above), gone in a few minutes unless someone looks (p. 6).
4. Otto goes to the kitchen grumbling about feeding them, really to round up the others while
   Hans keeps the guests busy (p. 6).
5. Hans quizzes them as a road warden who suspects bandits. The ferry? Bandits hit it and took
   the ferryman, hence the barred inn. He hints they are in league, then accepts any sensible
   story (pp. 6-7).
6. Told of the stables mutant, Hans is surprised (he thought them all indoors) and fakes
   horror at the body: the landlord said the boy ran off (p. 7). Told of the body or Grat, Otto
   looks badly shaken, changes the subject, looks to Hans (p. 7).
7. Sure they are nobody official, Hans goes to the kitchen. From the bar one can hear him and
   Otto: drug the guests, give them to Tzeentch later. Hans hands Otto the kurts phial (p. 7).
8. Hearing someone creep to the kitchen, Hans comes out and shuts its door; passing him needs a
   good excuse (p. 7).
9. Otto brings hot stew, two doses of kurts in every bowl (p. 7). See "Kurts" below.

**Kurts** (p. 7): one dose, Fatigued; two, Unconscious. The book gives both "half an hour" and
"2d10 + Toughness Bonus minutes" to take hold; it lasts 1d10 hours.

## Tests the book names

- Perception, Average (+20), by someone placed to see: the bloodstain low on Hans's back; he
  blames bandits and lets nobody look (p. 4). The same test watching him leave (p. 7).
- Perception, Very Hard (-30): taste something odd in the stew; Acute Sense (Taste) passes it
  without a roll (p. 7).
- Lore (Herbs), Challenging (+0), or Lore (Poison), Easy (+40): name the taste as kurts (p. 7).
- Endurance, Challenging (+0): shortens the kurts by 1 hour, 1 more per SL, never under 1 hour
  (p. 7).

## What can be found

- `hans-bloodstain`: the stain where the coat's owner was stabbed.
- `fagor-mopping`: the mopping, the mop and the bucket.
- `kitchen-talk`: the plan, overheard at the bar.
- `stew-taste`: the drug in the stew.
- `kurts-phial`: the phial Hans gives Otto.
- On Hans: dagger, sword, mail shirt, 26 shillings (p. 5).

## Handouts

None.

## Fights

- None set; any fight, the book's numbers.

## Ways on

- Up to bed: `06-upstairs.md`. Down to the cellar: `07-cellar-and-shrine.md`.

## Gaps here

- `hans-corruption`: not on his sheet yet.
