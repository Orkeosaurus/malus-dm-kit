---
scene: last-orders
part: 1
place: The Three Feathers
book: foundry_wfrp4e-rnhd.txt, lines 179-197, pages 7-7
map: book scene "The Three Feathers"
mood: tavern
journal: A Rough Night at The Three Feathers > Events
---
## What is here

- The bar-room, tables a, b and c, the bar, and the stair up (see `01-the-inn-at-dusk.md`).

## Who is here at the start

10:00 p.m.; all but the lawyer and the two servants are on the map already, so move them:

- `bruno-franke`, 1: sent to bed; back in ten minutes.
- `ursula-kopfgeld`, 1, in the bar-room, in view.
- `friedrich-von-pfeifraucher`, 1: comes down for wine.
- `hans-erpresser`, 1, on his way to the dormitory.
- `gustaf-rechtshandler`, 1, in room 3; down at 10:40.
- `eliza`, 1, among the servants.
- `glimbrin-oddsocks`, `seedling-thorncobble`: at cards.
- `Boatman`, 2, at table a.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Gustaf Rechtshandler", "count": 1, "at": [25, 75], "hidden": true, "side": "neutral", "card": "gustaf-rechtshandler", "as": "Lawyer in a silk gown"},
 {"name": "Handmaids and Servants", "count": 1, "at": [22, 49], "hidden": true, "side": "neutral", "card": "hans-erpresser", "as": "Liveried servant"}
]}
```

Put in hidden: show each at their time.

## What happens

1. 10:00. A servant orders the noble household to bed for a dawn start; they go off, slowly, to their dormitory beds.
2. The "husband" fetches a bottle. On his way back a servant of the household stops him; a low, heated exchange; he goes up angry, the servant to the dormitory. Lip Reading gives only that the servant threatens to tell someone something.
3. 10:10. The champion sneaks back, checks that none of his own people remain, orders ale without end and joins the boatmen at table a. The rider lays down ten shillings. He goes easy, nearly loses, then uses all he has; a long dead-even strain, and he wins. After that they drink and talk, and he takes no more challenges tonight.
4. A fresh tray comes. One mug, meant for him, is laced with Heartkill (the Core's poison, linked on the page). The module wants someone else to drink it: a bystander or a PC. When that person drops: test below.
5. 10:15. One of the robed "initiates" wants word from the landlord as soon as a boat ties up tonight (Lip Reading). When he has gone the rider pays the landlord for what he was told (Lip Reading), then goes back to the champion's table.
6. 10:25. A servant fetches the champion again: his mistress found his bed empty. He goes up, sheepish.
7. 10:40. The lawyer comes down in nightshirt and silk gown for a brandy. As he walks in, one scholar rises and goes upstairs. He takes the glass to room 3; the remaining pair follow a little after.

## Tests the book names

- Perception, Average (+20), when the drugged drinker passes out: one of the noble household's staff looks alarmed and slips out. Chased, she is lost in the dark yard.

## What can be found

- `servant-threat`, `drugged-ale`, `worried-servant`, `boat-expected`, `rider-asks`.

## Handouts

None.

## Fights

None meant.

## Ways on

- `04-bodies-upstairs.md`.

## Gaps here

None.
