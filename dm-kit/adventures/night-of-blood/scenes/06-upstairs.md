---
scene: upstairs
part: 1
place: The Hooded Man, upstairs
book: nightofblood_cubicle7.txt, lines 270-297, page 7
map: ready coaching-inn
mood: quiet interior
---
## What is here

- The hallway: damp bare boards. A close look shows a carpet was here (threads still caught on
  the tacks); it was taken up and the floor mopped to hide blood (p. 7).
- The common room the party is given: filthy, the bedding soiled; its door locks from outside
  (Challenging (+0), SL 2) and it has a window on the yard (pp. 7-8).
- Four bedrooms, every door locked (Challenging (+0), SL 3): the landlord's and two others empty
  and ordinary; in the fourth, two bloodstained beds (p. 7).
- The map: its `where` gives the ground floor's ways in and spots (taproom, stable yard), none
  of them on this floor; the stairs and rooms have none. Cast Otto `at: {near: "<a PC's token>"}`.

## Who is here at the start

- `otto`, 1, coming up with the party, in view; shows them to the common room, then leaves as fast as he can and locks them in (p. 7).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Otto (Night of Blood)", "count": 1, "hidden": false, "side": "neutral", "card": "otto", "as": "Fat innkeeper"}
]}
```

## What happens

1. Once the meal is over, but before the drug has worked, Otto offers the common room upstairs,
   saying the coach party has the other rooms (p. 7).
2. Complaints about the room get only that it is the best he has. He leaves in a hurry; the key
   turning in the lock is easy to hear (p. 7).
3. From the common room the horses can be heard, if Grat is still in the stables (p. 7).
4. The bloody bedroom: its two sleepers were stabbed and dragged out of bed; the smears lead out
   of the door and stop at the threshold (p. 7).
5. Later the window and the door matter: see `08-the-ceremony.md`.

## Tests the book names

- The common room lock: Challenging (+0), SL 2 (p. 7).
- Each bedroom lock: Challenging (+0), SL 3 (p. 7).

## What can be found

- `hallway-carpet`: the missing carpet and the scrubbed floor.
- `bloody-bedroom`: the two bloodstained beds and the drag marks.

## Handouts

None.

## Fights

None set here; see the ceremony for Fagor at the door.

## Ways on

- The ceremony begins soon after: `08-the-ceremony.md`.
- Down to the bar and the cellar: `05-the-bar-room.md`, `07-cellar-and-shrine.md`.

## Gaps here

None.
