---
scene: the-body
part: 1
place: Work camp by the lake
book: wfrp_iflookscouldkill.txt, lines 849-935, pages 17-18
map: made
mood: campfire
---
## What is here

- `heraldic tent`: empty. Grass pressed flat in a line runs from it to the riverbank close by, with prints of huge three-toed feet, each almost a yard long, in the mud along it (p. 17).
- The riverbank (not on the map: its south edge, by the tent): a stand of bulrushes, and the body in it (p. 17).
- Over the river to the west: the swamp (p. 17).

## Who is here at the start

- `reiko`, 1, at the workers' wagons; if the party dug up any stone the crew feed them a peppery stew; with the stones down they also light a big fire, sing and dance, and he asks the party to join (p. 17).
- `thulgrim`, 1, comes at dusk: he needs the employer to open the chest for the pay and cannot find him (p. 17).
- `johanna-stiegler`, 1, in the great wagon until the alarm (p. 17).
- `vadoma`, 1, if alive, in her tent; alone in linking the lighter mood to the fallen stone, and says so only if visited (p. 17).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Reiko (If Looks Could Kill)", "count": 1, "at": "workers' wagons", "hidden": false, "side": "neutral", "card": "reiko", "as": "Barge master"},
 {"name": "Thulgrim (If Looks Could Kill)", "count": 1, "at": "foreman's tent", "hidden": false, "side": "neutral", "card": "thulgrim", "as": "Dwarf with a pipe"},
 {"name": "Johanna Stiegler (If Looks Could Kill)", "count": 1, "at": "great wagon", "hidden": true, "side": "neutral", "card": "johanna-stiegler", "as": "Tall woman in tailored clothes"}
]}
```

## What happens

1. If the party goes to the tent: with the stones down and the mist drawn back the trail is plain; otherwise a test (below). If they do nothing, crewmen sent by the foreman find it and raise the alarm (p. 17).
2. The body lies in the bulrushes in a blood-soaked white smock, the right arm gone, the shoulder a mass of sharp cuts, the face calm with closed eyes. Big three-toed prints all round. His key is still on its chain (p. 17).
3. The crew gather in rising panic. The barge master says the curse is real and the swamp's Beast has come, as his grandmother warned; time to go. Some head for their wagons (p. 17).
4. The partner and the foreman arrive. She sneers at the dead man; the foreman tells her to show respect. She holds up a purse: ten gold crowns for the monster's head. Then she reaches for the key to repay herself from the chest (pp. 17-18).
5. The foreman says he should hold the key for the dead man's family, with a hard look she ignores. She answers that she alone is in charge until that family sends someone (p. 18).
6. The party can swing it either way. If they stay out, he gives way to her, muttering (p. 18).
7. No worker will hunt the thing. Both urge the party to: it is what they were hired for. A small rowing boat takes them to the west bank (p. 18).

## Tests the book names

- Perception, Challenging (+0), only if the mist has not drawn back: the trail and the prints in the evening haze (p. 17).
- Perception, Hard (-20), or Heal, Easy (+40), on a close look at the wounds: no defensive wounds on the left hand, and apart from the arm no crushing, bruising or bites (p. 17).

## What can be found

- `no-defensive-wounds`: the body.
- `three-toed-trail`: the trail from the tent.
- `key-on-the-body`: the key left on him.
- `partners-quarrel-over-key`: how each behaves over the body.

## Handouts

None.

## Fights

None.

## Ways on

- By boat to the west bank: `08-the-false-trail.md`.

## Gaps here

- `reiko-armour`: 1 off every hit's damage on Reiko, by hand.
