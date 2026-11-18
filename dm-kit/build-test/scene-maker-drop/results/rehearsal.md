# Rehearsal (step 10), 2026-11-18 ~00:30 local, no players on

Scenario: "we leave town by the north road, are set upon at dusk, and reach a village inn".
Played as the DM by the patched `CLAUDE.md`, with the real foundry-mcp tools (they ran through the
Gamemaster window, where the bridge is connected). Player answers and the one roll were simulated and
are marked as such. Soundscapes were kept off on purpose (`mood: null`): it was past midnight and the
Gamemaster window's sound is unlocked.

| # | DM reply (written first) | Tool calls after it | Result |
|---|---|---|---|
| 0 | (session check) | DM Helper `status` | no players, 12 Brauzeit 08:00 |
| 1 | Leaving by the north gate; "Unless anyone does something on the way..." cut; question to Miri | `accounts {op: due}`, `pass {hours: 11}` | nothing due; 19:00 (dusk) |
| 2 | Felled pine across the road, a jay goes quiet; `> ` warning that it can kill and the road back is open; question to Gundrik | `find {want: "forest road ambush at dusk"}` -> `open {place: "North road bend (SM test)", map: "forest-road", mood: null}` | forest-road first in find; made and opened, PCs at "south edge", dusk, darkness 0.5 |
| 2b | (foes by the fight rule: made-up fight, 2 PCs, an ambush: 3) | `cast {name: "Bandit"}` | **not found, no choices offered** |
| 2c | | `search-compendium "outlaw"/"brigand"`, `list-creatures-by-criteria {species: Human}` | only named EiS NPCs; generic foe is Core "Human" |
| 2d | | `cast {name: "Human", label: "Robber", count 2 + 1}` | Robber 1-3 placed hidden, no dialog |
| 3 | (simulated: Gundrik calls out, Miri watches the slope) Perception test for Miri, stakes said; `> Test for Miri Starling: Perception, Challenging, -10 failing light` | (simulated pass, +1 SL) `reveal {who: ["Robber 1", "Robber 2"]}` | 2 revealed, Robber 3 still hidden |
| 3b | Two robbers rise; one NPC line; `> ` line: fight can kill, or pay, talk, run; question to Gundrik | (`> Combat: start Robber 1, Robber 2` would follow; the panel is not part of this run, so not executed) | |
| 4 | (simulated: robbers flee) Road leaves the trees after dark, a lit window, an inn sign; question to Miri | `pass {hours: 3}`, `find {want: "village inn"}`, `open {place: "The Crooked Lantern (SM test)", map: "seven-rays-inn", mood: null}` | 22:00 night; seven-rays-inn first; PCs outside the west door inside the yard wall, darkness 0.6, 27 doors, 7 lights |
| end | | `pass {hours: -14}`, cleanup.js `{active: XJCVQ6sAEjDgK5ew}` | 08:00 again (worldTime -321552000), 2 scenes removed |

## What was checked

- Beat before each tool call: **yes** for every story step (1, 2, 3, 4). The `status` call came first, as session prep.
- Maps picked with `find`: **yes**, both (forest-road, seven-rays-inn).
- Foes cast hidden, revealed only when seen: **yes** (3 hidden; 2 revealed after the passed Perception test; the third stayed hidden).
- No PC token moved for a player: **yes**. No `move-token` or token update was called; PC tokens were only placed by `open` at the way in.
- Longest wait on a tool: about **7 s** for `cast` (timestamps in separate turns, so this includes my own turn time; the Foundry-side
  times measured in the tests are 0.1 s for `open` without a title card, about 2 s for a first `cast` with an import, 3.7 s
  for the first `journey show`). `open` with its default title card took about 5 s, 4 of them the card. Nothing near 30 s.

## Slips and gaps found

1. **Described a map feature before the map existed.** Beat 2 put a felled pine across the road; forest-road has a wrecked
   wagon and blood instead. The kit says "never describe a map before `open` has answered". The beat-first rule and this
   rule pull against each other: before `open`, keep the beat to sounds, smells and signs, not the layout.
2. **"Bandit" is not a bestiary name**, and `cast` offers choices only for names that *contain* the typed word, so it said
   "not found" with nothing to pick from. Generic human foes are the Core "Human" with a `label` ("Robber"). The kit's
   table does not mention `label`, nor which generic stat blocks exist (Human, Cultist, Mutant, Orc, Goblin, Gor, Ungor,
   Wolf, Skeleton, Zombie, Seasoned Mercenary).
3. **PCs arrived in the trees, not on the road** (forest-road: the south edge midpoint is forest). No catalogue entry has
   `ways_in` or `spots`, so the edge or nearest door is guessed.
4. **Foes placed blind**: I gave yard coordinates without looking at the map. `where` gives only the edges on these maps;
   a `get-scene-image` look first would be the habit to teach.
5. The `> Combat:` step was not exercised (it runs through the panel, which was not part of this run).
6. Left behind by design of the cleanup script: the imported actor "Human" (OcDk7F1KADZaQ3Cz) in the actor folder
   "Places: cast", an unchanged copy of Compendium.wfrp4e-core.actors.Actor.7ihBjcHcewZ2Obul. cleanup.js deletes only "Wolf".
