---
scene: the-tarn
part: 1
place: Tarn in the swamp
book: wfrp_iflookscouldkill.txt, lines 941-1090, pages 18-21
map: ready forest-pond
mood: swamp
---
## What is here

- `pond`: a wide muddy tarn; the sickly birches thin out round its banks (p. 18). Mist.
- By the water: two dropped packs and three staffs (pp. 19, 21).

## Who is here at the start

- `hans-strahnig`, `gurdt`, `frederick-hynckel`, 1 each, in view, floundering through the mud from the water toward the party in blind panic. Already hurt: 10, 8 and 5 Wounds left (p. 19).
- `The Beast of the Ortschlamm`, 1, in view behind them: about 20 feet long, eight legs, old and shaky, sagging pale-green hide, broken teeth, clouded eyes (p. 19).

## Put them in

```json
{"action": "cast", "who": [
 {"name": "Hans Strahnig (If Looks Could Kill)", "count": 1, "at": "pond", "hidden": false, "side": "neutral", "card": "hans-strahnig", "as": "Scarred man in green and brown"},
 {"name": "Gurdt (If Looks Could Kill)", "count": 1, "at": "pond", "hidden": false, "side": "neutral", "card": "gurdt", "as": "Lean man in muddy furs"},
 {"name": "Frederick Hynckel (If Looks Could Kill)", "count": 1, "at": "pond", "hidden": false, "side": "neutral", "card": "frederick-hynckel", "as": "Big sweating man"},
 {"name": "The Beast of the Ortschlamm (If Looks Could Kill)", "count": 1, "at": "pond", "hidden": false, "side": "hostile", "label": "Huge eight-legged lizard"}
]}
```

## What happens

1. The three run at the party, the Beast after them (p. 18). They are fleeing, but rally and fight beside the party if it attacks the Beast; any of them at 3 Wounds or fewer breaks for the village (p. 20).
2. The Beast fights hard. By its Bestial trait it may flee from fire or at 22 Wounds or fewer (p. 20). It can be killed, caught or driven off.
3. From the book's reference page (p. 29): Bite and Tail cost 1 Advantage each, and a Stomp +4 from its size, when it has Advantage to spare. Its Action can be Intimidate 75 against Cool: Fear 1 on 4 SL or more. Gaze: spend all Advantage (1 at least), Ballistic Skill against Initiative with +1 SL per Advantage spent; the loser takes 1 Stunned per 2 SL, and at 6 SL turns to stone for good. Size: attacks are Damaging and Impact, damage doubled on Average and tripled on Small targets, who all get +10 to hit it; after a hit that does not kill it may step into that foe's space and attack another (Core p. 160); Terror 2 to Average, 3 to Small. Each wound it deals: Endurance, Easy (+40), or a Festering Wound (Core p. 187), and Poisoned, shaken off with Endurance, Challenging (+0), at each Round's end. Stride: it runs 24 yards a Round with no test. It only Dodges; it may reverse the dice on Willpower tests; poison does nothing to it.
4. While the centre stone stands it will not stay dead: the clock "The Beast rises again" (p. 20).
5. Afterward: `10-the-eel-fishers.md`.

## Tests the book names

- Trade (Poisoner), Hard (-20), on the carcass: 2 doses of poison, 1 more per SL; fail by over -2 SL and the maker takes it. Perception, Easy (+40), to taste it and vomit (Stunned 1 Round). Swallowed: 2 Poisoned, Endurance, Difficult (-10), or stone for good. 10 GC a dose, Exotic (pp. 20-21).

## What can be found

- `four-toes-not-three`: the Beast's feet and its own prints round the tarn have four long-nailed toes; plain to anyone who compares them with the trail (p. 21).

## Handouts

None.

## Fights

- `The Beast of the Ortschlamm`, 1: the book's numbers (p. 19).
- The three men: one shared block (p. 19).

## Ways on

- The carcass: 10 GC alive, 4 GC dead, if a buyer is found; skin and bones 3 GC from a museum or college, organs 2 GC from an apothecary; steaks 10 shillings each from one chef in Ubersreik who takes 20 at most (150 cuts). It must be moved, unseen by the authorities (p. 20).
- `10-the-eel-fishers.md`.

## Gaps here

- `sheets-not-matched`: run all four from their blocks until the sheets are made.
- The apothecary and the chef are from the Starter Set's Ubersreik guide, which is not in the DM's library as text: use only what is here.
