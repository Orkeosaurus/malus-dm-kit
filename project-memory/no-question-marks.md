---
name: no-question-marks
description: Dustin's rule (2026-11-21) that no NPC token ever wears the question-mark silhouette; how it was read and built (#42), and PASSED and live 2026-11-24 at 20e5767
metadata:
  type: project
---

**Rule (Dustin, 2026-11-21, on issue #42; don't re-ask):** first "yes if their name is known by the players", then a
minute later "actually forget it. dont do question marks." and "just use token images". The name rule is dropped.
**Why:** hirelings and lone strangers with no NPC card wore the Core question-mark silhouette (Build 1 left them).
**How to apply:** no NPC token wears `systems/wfrp4e/tokens/unknown.png`, `modules/wfrp4e-core/tokens/unknown.webp`
(both a black head with a "?") or Foundry's mystery man (the list's `blank`). Read (told to Dustin, not asked):
hirelings, lone `as` strangers, crowds and nameless foes get a plain Core token picture by label trade, species and
sex, at once; names unchanged, tied to no card. A hidden face wears a masked picture (outlaw, thief, riverwoman).
A hireling's own actor gets the same picture (prototype and portrait); DM Helper `hire` picks one by profile.
Beasts and monsters are never given a person's picture; PC tokens never touched.

**Build (thread "Replace question-mark NPC tokens"): PASSED and LIVE 2026-11-24 at 20e5767** (722affe, e9e6535,
20e5767 on main; #42 closed; PR #46 closed, the rule is straight to main). PC step 1 at 93e0271 failed 6: carded
sandbox people (Marta, Udo, Wilma) got strangers' plain pictures; card changes late because the Gamemaster window was
minimized and silent (the browser runs its 3 s sync timer about once a minute; a socket message still wakes it);
crowd order in the test. Fix: a card's own person (own actor or name) in a silhouette or a `malusPlain` picture ties
to the card even before a sweep; `MalusLooks.nudge()` wakes the table GM's sync over the module socket; the test
nudges after each card write. Fact found: the sandbox's live switch (`malusLooksLive` on "DM Helper (Sandbox)") is
OFF (campaign ON), so the sandbox ties a carded person in a real picture only after a sweep. Note:
project-files/briefs/no-question-marks.md. Code: looks-engine.js (`isBlank`, `maskedPick`, `personSpecies`,
`plainLook`, planScene "plain" rows, cards null = bridge down), looks.js (sync dresses plain rows bridge or not, old
picture in `flags.world.malusPlain`, `plainActor`, `castPlain`, `plainFor`), Scene Maker `cast`, DM Helper `hire`,
token-pictures.json (no `unknown` entry; `masked`; trades: advisor lawyer, lawyer scribe, cavalryman mercenary).
PC step: world backup first (the sync dresses every map of both spaces on load), then
`test-looks.mjs --sandbox` ("(no ?)" checks), then `--cleanup`.

**Extended (Dustin, 2026-12-11, watching a practice night where goblins wore question marks):** "have the dm pick
portraits for enemies as well as npcs". Enemies/monsters in a silhouette get a picture of their kind too (Foundry and
module art first). BUILT 3f389b2 (plainLook: its actor's real picture, else the list's kind picture), seen working
on the PC 12-11 (Forest Goblins and Goblin archer wore modules/wfrp4e-core/tokens/goblin.webp). A creature whose
kind has no picture in token-pictures.json (kinds / named like) still keeps its silhouette: add kinds as they show up.

Related: [[token-art-known-design]], [[token-art-known-build]]
