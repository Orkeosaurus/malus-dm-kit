---
scene: the-ceremony
part: 1
place: The Hooded Man, cellar
book: nightofblood_cubicle7.txt, lines 335-418, pages 8-9
map: made
mood: cellar or dungeon
---
## What is here

- The `hidden shrine`, statue and pattern (`07-cellar-and-shrine.md`); the slab in the
  `beer cellar` is up (p. 7).
- Upstairs, the common room's window and door (`06-upstairs.md`).

## Who is here at the start

- `hans-jinkerst`, 1, in the hidden shrine, hidden, leading the rite and killing two prisoners in it (p. 8).
- `otto`, 1, in the hidden shrine, hidden, chanting; earlier he fetched Grat from the stables (p. 8).
- `grat`, 1, in the hidden shrine, hidden, chanting, if he is alive (pp. 5, 8).
- `wilhem`, 1, in the hidden shrine, hidden, in the rite (p. 8).
- `fagor`, 1, first at the common room door upstairs, listening; then back down to chant, or hiding in the inn (p. 8).
- `Horror`, 1, not yet here: the statue becomes it unless the rite is stopped (p. 8).
- `Blue Horror`, 2, not yet here: they come when the Horror splits (p. 9).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Hans Jinkerst (Night of Blood)", "count": 1, "at": "hidden shrine", "hidden": true, "card": "hans-jinkerst", "as": "Road warden"},
 {"name": "Otto (Night of Blood)", "count": 1, "at": "hidden shrine", "hidden": true, "card": "otto", "as": "Fat innkeeper"},
 {"name": "Grat (Night of Blood)", "count": 1, "at": "hidden shrine", "hidden": true, "card": "grat", "as": "Spider-legged mutant"},
 {"name": "Wilhem (Night of Blood)", "count": 1, "at": "hidden shrine", "hidden": true, "card": "wilhem", "as": "Skull-faced mutant"},
 {"name": "Fagor (Night of Blood)", "count": 1, "at": "beer cellar", "hidden": true, "card": "fagor", "as": "Pop-eyed man"}
]}
```

## What happens

1. Soon after the party is locked in, the kurts starts to bite (p. 8).
2. Half an hour after it should have worked (the mutants know the time), Otto goes out to the
   stables and comes back with a mutant, Grat if he lives. Anyone at the common room window sees
   it (p. 8).
3. Hans and the mutants gather below for the rite that draws on the statue's power to call a
   Daemon. Soon thin, jarring chanting drifts through the whole inn. It goes on for half an hour; in
   that time Hans sacrifices two people as the rite demands (p. 8).
4. As it starts, Fagor creeps up and listens at the party's door. If he thinks they are awake, or
   their door is open, he goes back down and warns the rest; they shut the slab and carry on.
   Given a chance he lurks in the inn to strike anyone alone from behind. If all
   seems quiet he goes down and joins in (p. 8).
5. Unless the party steps in, the statue becomes the Daemon. Describe it from the book (p. 8) in
   your own words: a Horror of Tzeentch, shapeless and pink and blue, all faces and claws.
6. Hans never learned the binding, so the Daemon turns on him and the mutants first, means to kill
   all it sees, and chases anyone who runs once it has torn apart those close (p. 8).
7. It bites and rakes with its claws. In the shrine it ignores its Unstable trait (p. 9).
8. Split: a Critical Wound, or losing all its Wounds, splits it into two smaller Blue Horrors;
   cast them where it stood (p. 9).

## Tests the book names

- Perception, Average (+20), for a character not drugged: hear Fagor come to the door (p. 8).
- Cool, Challenging (+0): the Daemon causes Fear 2; without +2 SL or better, a character cannot
  go near it (p. 8).

## What can be found

- `chanting`: the chant heard through the inn.
- `grat-fetched`: Otto bringing a mutant from the stables, seen from the window.

## Handouts

None.

## Fights

- The cult and any mutants left alive; the Horror, then two Blue Horrors; all at the book's
  numbers (pp. 8-9).
- The Horror (p. 8): WS 50, T 35, W 15; Corruption (Moderate), Daemonic 8+, Fear 2, Split,
  Unstable (ignored in the shrine), claws Weapon +8.
- Each Blue Horror (p. 9): WS 30, T 30, W 12; Corruption (Moderate), Daemonic 9+, Fear 1,
  Unstable, claws Weapon +6.

## Ways on

- Dawn and the patrol: `09-the-road-wardens.md`.

## Gaps here

None.
