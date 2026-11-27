---
name: token-art-known-build
description: Token looks Build 1 (strangers vs known people on the map): what was built, facts found while building, the picture list, PC step state
metadata:
  type: project
  modified: 2026-11-20T09:58:18.024Z
---

Build 1 of [[token-art-known-design]] was written in the cloud 2026-11-20 (thread "Update token art when strangers
become known"). **PC step PASSED 2026-11-20 at c518a1f** (every check of `test-looks.mjs --sandbox`; sweep run in
both spaces after a world backup; test scenes/actor/cards binned by `--cleanup`). The second run failed 6 checks:
the module's 2-second card cache missed a card written just before a cast (cast now reads fresh), a stranger with
its card not loaded was seeded by token id (now by f.card), the journal picture now = what the known token wears.
Open follow-up for Dustin: uncarded casts (hirelings Ermenrich and Halpern, a lone `as` stranger) keep the Core
silhouette. Each Foundry run needs F5 in Dustin's Gamemaster window (the table GM runs the sync). Code: module `looks-engine.js`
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

Build 2 PASSED 2026-11-26 at dac7aff (contains f5ceaba; 41/41, `--cleanup` done, sweep dry 0 to change). Section 4b casts Core Kastor Erichson, expects "Stranger". 195 generic pictures, 235 `named` entries in 9 modules; named = Stranger or book label (`seen_as`), creatures by kind (`like`); readings in the brief. Packs were read in the cloud with npm `classic-level` on staged LevelDB copies (never committed).

**GitHub issue #42 (2026-11-21):** the uncarded-cast follow-up. Answered 2026-11-21, PASSED and live 2026-11-24 at 20e5767 (#42 closed): see [[no-question-marks]]. Build 2 stays on #22.

PC-step note: `git ls-remote` lists only branch tips; check a commit with `git log` / `merge-base --is-ancestor`.

Creature fix 2026-11-26 (65af36a, Dustin: "daemons were using a normal human token"): a creature never wears a person's picture (engine isCreature/kindPicture, token-pictures.json `kinds`). PC step PASSED at e197d0d 2026-11-27 (test-looks all pass, looks.test 60/60 on the PC, sweep dry 0). The daemon he saw: the NPC movement test's Core Human labelled "zz Daemon", dressed as a person by the old sync; now guardian-daemon.webp. WoM has `lord-of-change.webp` if a second daemon picture is wanted. On the PC, run sync-to-repo.ps1 from PowerShell, not Git Bash.
