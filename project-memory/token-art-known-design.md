---
name: token-art-known-design
description: Dustin's standing rule (2026-11-20) that an NPC's token icon changes the moment they stop being a stranger; his answers to both rounds, the design in short, brief and build status
metadata:
  type: project
  modified: 2026-11-20T07:19:03.060Z
---

**Standing rule (Dustin, 2026-11-20 07:14 UTC, mid-playtest):** "characters should have their token icon updated
the second they are not strangers anymore".
**Why (my reading, he didn't name a token):** the sandbox's known people (Marta, Udo, Wilma) are all the Core
"Human" renamed, so they look like any passer-by.
**How to apply:** design thread "Update token art when strangers become known" (Fable). Brief READY TO BUILD:
project-files/briefs/token-art-known.md. Build 1 BUILT in the cloud and pushed 2026-11-20, PC step next:
[[token-art-known-build]]. What existed before: [[token-art-known-findings]].

**Round 1: "recc" to all seven (2026-11-20 07:18 UTC). Don't re-ask:**
1. Stranger picture = the plain one for what the eye can tell (villager, dwarf, guard in uniform); a hidden face
   (hooded, masked, dark) wears a masked picture. (Changed 2026-11-21: "dont do question marks", the Core
   "unknown" token is never used, see [[no-question-marks]].)
2. Stranger token name = a plain description ("Hooded man", "Innkeeper"), never the real name.
3. Known = the party gets a name to call them by OR has real dealings (a deal, a hire, fighting beside them),
   whichever first; a passer-by who swaps a word stays a stranger. Same moment as "People you've met" (`met: true`).
4. Known picture, in order: own art from a book he owns; else a module token fitting their trade (Wilma the
   pedlar, Udo the artisan); a woodcut only when he asks, for someone who matters.
5. Only one PC knows: stranger on the map until that PC shares it at the table.
6. The token shows what the party BELIEVES: a false name until found out, then it changes again; a known person
   in disguise is a stranger again until recognised.
7. Any NPC who can have a name, friend or foe. Crowds, beasts, nameless foes stay plain. PC tokens never touched.

**Round 2: "recc" to all six (2026-11-20 07:35 UTC). Don't re-ask:** (1) unmet people on book maps wear the
stranger look from the moment the map opens or they are cast; known-on-sight people start known; (2) one pass
over already-met people after a backup, nobody in the game, with a list for him, old looks kept; (3) the same
picture in "People you've met" by itself (card line `portrait:` retired); (4) the DM picks by trade, species, sex
from a once-made list of module token pictures, no doubles on one map when another fits, "give X a different
picture" sticks everywhere; (5) quiet change, no popup or sound; (6) every player sees an NPC's name on pointing
at the token, PC tokens unchanged.

**Design in short (the brief has it all):** one pure engine answers name and picture for any token; the card is
the record (`met`, `name`, new `seen_as`, `seen_token`, `token`); a token flag `world.malusLook` ties a token to a
card; Scene Maker `cast` (card, as, picture, face, known), new `meet`, `disguise`, `faces`, sweep; bridge
`GET /looks`; module `looks.js` dresses tokens within 5 s on the table GM's client; picture list
`dm-kit/foundry/token-pictures.json` (generic pictures only, never a named person's face; never picked from the
secret `role`); a prompt line when map and card disagree. Build 2: named-people list for all owned packs.

Related: [[table-extras-design]], [[map-rebuild-design]], [[token-placement-design]], [[party-characters-and-art]]
