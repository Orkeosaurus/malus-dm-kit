---
name: token-art-known-design
description: Dustin's standing rule (2026-11-20) that an NPC's token icon changes the moment they stop being a stranger; the design thread, his answers, brief and build status
metadata:
  type: project
  modified: 2026-11-20T07:17:32.260Z
---

**Standing rule (Dustin, project chat, 2026-11-20 07:14 UTC, mid-playtest):** "characters should have their token
icon updated the second they are not strangers anymore". An NPC the party now knows must not keep a generic or
mystery token picture; the swap happens at once, in play.

**Why:** in the sandbox the three people the party already knows (Marta Holz, Udo Brenner, Wilma Rook) are all
the Core "Human" with a new name, so their tokens look the same as any passer-by. (My reading of what he saw;
he has not said which token.)

**How to apply:** design thread "Update token art when strangers become known" (Fable, 2026-11-20). Grilling in
rounds with recommended answers, then a brief at project-files/briefs/token-art-known.md, then an Opus build.
Nothing built yet. Don't change the Foundry world for this without a backup and never while players are in.

**Found in the code and on the PC (2026-11-20), so nobody has to look again:**
- "Known" already has one switch: the NPC card's `met: true` (dm-kit/npcs/README.md). The bridge serves met cards
  at /people and malus-narrator/people.js builds "People you've met" from them every 10 s on the table GM's
  client. The token swap should hang on the same switch so map and journal agree.
- Scene Maker `cast` (dm-kit/foundry/scene-maker.js) names a token from `label`, else the actor's prototype; it
  never sets a picture and never reads the cards. Improvised people are the Core "Human" cast with a label,
  unlinked, so the link from a token to a card has to be a token flag, not the actor.
- Module art that fits the art rule: `modules/wfrp4e-core/tokens/` has about 130 round token pictures, about 75 of
  them people by trade (artisan, pedlar, guard, villager, townsman, watchman, priest, noble ...) plus
  `unknown.webp`, a blank stranger; bigger versions in `tokens/popout/`. EiS, Middenheim and Up in Arms keep
  their art under `assets/` (not listed yet). Woodcut art exists only for Gundrik, Miri, Lambert and Ulli
  (worlds/malus/assets/characters/).

**Dustin's answers:** round 1 asked 2026-11-20 (seven questions); answers go here when he replies.

Related: [[table-extras-design]], [[map-rebuild-design]], [[token-placement-design]], [[party-characters-and-art]]
