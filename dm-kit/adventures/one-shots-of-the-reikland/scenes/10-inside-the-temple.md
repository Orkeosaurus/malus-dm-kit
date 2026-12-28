---
scene: inside-the-temple
part: 3
place: Village temple under siege
book: wfrp_oneshotsofthereikland.txt, lines 918-1018, pages 19-20
map: ready old-monastery
mood: temple
---
## What is here

- `chapel`: the nave, packed with survivors; barred doors and windows; lookouts (p. 19).
- `cell 1`: stands for the book's cellar, where the wounded are taken (p. 19).
- `east hall`: use for the priest's office at the rear (p. 20).
- `store room` (the book's area 9): food and healer's stores (p. 20). The temple is also the militia's training hall: spears, shields and hand weapons lie ready; blessed oil makes rough Incendiaries (Core p. 295). No secret way out. Damaging the temple (the altar as a barricade, a statue broken for shot) horrifies everyone (p. 20).
- The pigeon coop: at the rear, outside, among the Beastmen (p. 20).

## Who is here at the start

- `else-frink`, 1, in the chapel; takes the party aside (p. 19).
- `klaus-bahlk`, 1, in cell 1, tending the hurt badly and grumpily; gives way to a better healer (p. 19).
- `old-hob`, 1, in cell 1, dying of a belly wound (p. 19).
- `father-stihlman`, 1, in the chapel; later takes the party to his office (p. 20).
- `Minotaur`, 1, hidden, outside: step 5.

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "chapel", "hidden": false, "side": "friendly", "card": "else-frink", "as": "Militia captain"},
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "chapel", "hidden": false, "side": "friendly", "card": "father-stihlman", "as": "Priest"},
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "cell 1", "hidden": false, "side": "friendly", "card": "klaus-bahlk", "as": "Grumbling temple servant"},
 {"name": "Human (One Shots of the Reikland)", "count": 1, "at": "cell 1", "hidden": false, "side": "friendly", "card": "old-hob", "as": "Villager with a belly wound"}
]}
```

## What happens

1. The captain: praise and her backing if the party saved the family; if not, she understands the choice but warns that the village will not (p. 19).
2. The wounded (tests below). If the family died the villagers refuse the party's help, and the gutted man would rather die. If saved, the farmer has a dislocated knee (Core p. 178); treat it and the family is grateful for life (p. 19).
3. The priest, in his office, lets his worry show: a third of the village is missing; tell nobody what follows for fear of a panic (p. 20).
4. He shows a pigeon note from Father Benjamin Holtz of Auerswald. Patrols lately put the nearest herds a week's ride south. Yet six days ago the council sent the Graf's army north after Beastmen with the same totems as those outside. A PC with military training sees the feint. A pigeon back? The coop is out among them (p. 20).
5. The doors are struck and burst on a great pair of horns. A Minotaur wades into the militia; some run though the captain screams at them (tests below). Being Large it causes Fear 1 in Human-sized folk (p. 20).
6. Beat it and the doors are shut and barred again; the Beastmen draw back, shaken (p. 20).

## Tests the book names

- Charm, Difficult (-10), to be allowed to heal if the family was left; Hard (-20) with the gutted man (p. 19).
- Heal, Easy (+40): seven with cuts, all at once. Heal, Average (+20), each: three with broken limbs (Marley, Jakob, Frya) (p. 19).
- The belly wound: only with Surgery; Heal, Challenging (+0), Extended, 6 SL. He starts with 1 Bleeding and can lose 10 more Wounds; a failed test can add Bleeding and damage (p. 19).
- Leadership, Challenging (+0), to rally the militia; Average (+20) with a show of magic or force, Easy (+40) with a real or well-faked miracle of Sigmar. Intimidate on the militia: Hard (-20) (p. 20).

## What can be found

- `pigeon-note`: the army was drawn off.

## Handouts

None.

## Fights

- `Minotaur`, 1: the Core's own (p. 332).

## Ways on

- `11-sins-of-the-father.md`.

## Gaps here

- `temple-plan`: the ready chapel is not the book's plan; the office and tower are named as above.
