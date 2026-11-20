---
name: token-art-known-build
description: Token looks Build 1 (strangers vs known people on the map): what was built, facts found while building, the picture list, PC step state
metadata:
  type: project
  modified: 2026-11-20T09:58:18.024Z
---

Build 1 of [[token-art-known-design]] was written in the cloud 2026-11-20 (thread "Update token art when strangers
become known") and pushed to main the same day; PC step (Foundry test) right after. Code: module `looks-engine.js`
(pure) + `looks.js` (sync, meet, disguise, faces, sweep), bridge `GET /looks`, `POST /looks-report`, `panel/looks.py`
(the safety-net lines), Scene Maker `cast`/`meet`/`disguise`/`faces`/`where`, Foundry test
`dm-kit/build-test/token-looks/test-looks.mjs` (`--sandbox`, `--reset`, `--sweep dry|run`, `--cleanup`).

**Facts found (don't re-check):**
- The Core "Human" (and Dwarf, Halfling, High Elf, Wood Elf) actors wear `systems/wfrp4e/tokens/unknown.png`, a
  question-mark silhouette, gender "Varies". So a stranger whose actor wears a silhouette gets a plain picture from
  the list (list field `blank`); the silhouette is only for a hidden face (Q1). Uncarded crowds/bandits cast from
  the Core Human still wear the silhouette (not changed: Q7 "crowds keep plain tokens").
- Core `tokens/brigand.webp` is Black Bella's face; `sergeant.webp` is the same picture as `cavalryman.webp`. Both
  left out of the list. Named people left out: Black Bella, Dieter Kasegeier, Kastor Erichson, Pol Dankels, Stellemar.
- Core people tokens: 73 tagged in `dm-kit/foundry/token-pictures.json` (looked at on contact sheets staged from
  the PC with folder tools, never committed). No innkeeper or male human smith picture exists: `townsman` (a woman
  with an apron and rabbits) carries innkeeper/cook, `stevedore` carries smith. Plain: villager, townsman, servant,
  stevedore, spy; for other species the least telling: engineer (dwarf), envoy, scout (elf), messenger (halfling).
- Gundrik's token is `fence.webp`, Ulli's `coachman.webp`: the players' own pictures are kept off NPCs while any
  other picture fits (engine `shun`).
- Sandbox cards: Marta `townsman`, Udo `stevedore` (set `met: true`: the party has his name and letter), Wilma `pedlar`.

Build 2 (later): named-people lists for all owned packs; other modules' tokens via `tools/premium-module.mjs`.
