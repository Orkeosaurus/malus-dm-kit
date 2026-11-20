---
name: token-art-known-findings
description: What already exists for the stranger-to-known token swap (2026-11-20): the met switch on NPC cards, how cast names tokens, and the token pictures in the installed modules
metadata:
  type: project
  modified: 2026-11-20T07:19:09.275Z
---

Looked up 2026-11-20 for [[token-art-known-design]], so nobody has to look again. Verify against the code before building.

- "Known" already has one switch: the NPC card's `met: true` (dm-kit/npcs/README.md). The bridge serves met cards
  at /people; malus-narrator/people.js builds "People you've met" from them every 10 s on the table GM's client.
  The page shows the actor's picture only when the card says `portrait: true`.
- Scene Maker `cast` (dm-kit/foundry/scene-maker.js) names a token from `label`, else the actor's prototype. It
  never sets a picture and never reads the cards. Improvised people are the Core "Human" cast with a label,
  unlinked, so a token ties to a card by a token flag, not by its actor.
- Sandbox people (dm-kit/sandbox/start/start.json `hub.people`) are `base: "Human"` with a name and a role.
- Module art that fits the art rule: `Data/modules/wfrp4e-core/tokens/` has about 130 round token pictures,
  about 75 of them people by trade (artisan, pedlar, guard, villager, townsman, watchman, priest, noble ...) and
  `unknown.webp`; bigger versions in `tokens/popout/`. wfrp4e-eis, wfrp4e-middenheim and wfrp4e-up-in-arms keep
  art under `assets/` (not listed yet). Woodcuts exist only for Gundrik, Miri, Lambert, Ulli
  (worlds/malus/assets/characters/).
- The PC folder C:\Users\daldr\AppData\Local\FoundryVTT can be listed from a cloud thread with the folder tools
  (granted without a prompt) to see module art; no Foundry session needed.
