---
scene: foundering
part: 1
place: Wrecked barge on the river
book: wfrp_iflookscouldkill.txt, lines 276-391, pages 7-8
map: ready rapids-wreck
mood: river
---
## What is here

- `the wreck`: the barge on the rocks, breaking up (pp. 7-8); the map draws a small covered boat.
- The river: cold, fast, but shallow here; a person can stand and wade (p. 7).
- `the north bank`, `the south bank`: the map's names for the two banks (the book's river runs north); where the crew heap what they save, and where the employer waits with his chest (p. 8).

## Who is here at the start

- `vadoma`, 1, thrown from the prow into the river as the barge strikes; her thrashing draws the fish (p. 7).
- `Young Stirpike`, 1, hidden, in the river; reaches her in 5 Rounds and swallows her unless stopped (p. 7).
- `reiko`, 1, on the wreck with the crew, steadying it and saving cargo (p. 8).
- `rutger-reuter`, 1, gets to a bank and watches two crewmen carry a heavy chest out of his cabin (p. 8).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Vadoma (If Looks Could Kill)", "count": 1, "at": "the wreck", "hidden": false, "side": "neutral", "card": "vadoma", "as": "Old woman in a black shawl"},
 {"name": "Reiko (If Looks Could Kill)", "count": 1, "at": "the wreck", "hidden": false, "side": "neutral", "card": "reiko", "as": "Barge master"},
 {"name": "Rutger Reuter (If Looks Could Kill)", "count": 1, "at": "the north bank", "hidden": false, "side": "neutral", "card": "rutger-reuter", "as": "Young merchant"},
 {"name": "Young Stirpike (If Looks Could Kill)", "count": 1, "at": "the wreck", "hidden": true, "side": "hostile"}
]}
```

## What happens

1. The barge hits unseen rocks: cargo breaks loose, the crew stagger, the old woman goes overboard (p. 7). Everyone tests to keep their feet (below).
2. The fish comes for her: 5 Rounds to reach and swallow her (p. 7). While it is eating her it cannot bite and defends itself with its tail only (p. 7).
3. It flees at 13 or more Wounds lost, or if attacked with fire (p. 7).
4. The book's advice: do not cripple PCs this early; push Fortune and Resolve; a PC who must spend Fate reaches a bank and lies spent for the rest of the encounter (p. 7).
5. After: the crew have steadied the wreck and are unloading. Two are hurt: Chella (broken forearm) and Ronamo (bruised ribs). PCs may tend them or help unload (p. 8).
6. If the old woman lives she praises the party as ready to face the Beast; from now on the barge master and crew share gossip and what they have with no test (p. 8).
7. The employer makes light of it and means to fetch his foreman to mend the barge; at that the barge breaks up and drifts away. He asks the party to help carry the goods to camp, with a gold coin perhaps in it (p. 8).
8. Asked for pay now, he shows the chest: two padlocks, he holds one key, his partner at camp the other. He allows no forcing or picking of it, whatever is said (p. 8).

## Tests the book names

- Athletics, Challenging (+0), when the barge strikes: pass, stay standing. Fail: down on the deck, then a Toughness test or Stunned. Fail by -2 SL or worse: overboard (p. 7).
- Endurance, Average (+20), on entering the water: fail, Stunned from the cold; a Resolve point ignores it (p. 7).
- Swim, Average (+20), to swim; or to find footing, Athletics, Easy (+40) for Dwarfs, Elves and Humans, Average (+20) for Halflings. Failing, or Stunned: swept off and drowning (Core p. 181) until footing is found, perhaps after the Stunned goes (p. 7).

## What can be found

- `two-keys`: the chest and its two locks.

## Handouts

None.

## Fights

- `Young Stirpike`, 1, about ten feet long, hungry, fighting only for its meal (p. 8). The book's numbers.

## Ways on

- On foot with the salvage: `03-the-misty-road.md`.

## Gaps here

- `stirpike-aquatic`: the fish breathes under water and has its full Movement there; the sheet does not say so.
- `reiko-armour`: 1 off every hit's damage on Reiko, by hand.
