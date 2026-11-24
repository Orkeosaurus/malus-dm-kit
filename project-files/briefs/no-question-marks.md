# Build note: no question-mark tokens (issue #42)

A small follow-up to token art Build 1 (`token-art-known.md`, spec #22). Thread "Replace question-mark NPC
tokens", 2026-11-21, built on Opus in the cloud, then the PC step.

## The decision (Dustin, 2026-11-21, don't re-ask)

Asked on #42 whether a hireling or lone stranger with no NPC card should get a plain picture instead of the
Core question-mark silhouette, Dustin first answered "yes if their name is known by the players", then changed it
a minute later: "actually forget it. dont do question marks." and "just use token images".

So: **no NPC token ever wears a question mark.** The name rule is dropped. This replaces question 1 of the token
art design where it said the Core "unknown" token is for a hidden face.

Read as (the thread's reading, told to Dustin in the thread):

- Every person on a map who wears a silhouette and is tied to no card gets a real token picture from the list
  (`dm-kit/foundry/token-pictures.json`, the Core tokens) straight away: hirelings, lone `as` strangers, crowds
  and nameless foes cast from the Core "Human". The picture fits the label's trade words ("Bandit" the outlaw,
  "Guard" the guard), species and sex; with no trade word, a plain one. A crowd gets different pictures while
  enough fit. Their names are left as they are, and they stay tied to nobody (no card, no `meet`).
- A hidden face (`face: "hidden"`, `seen_token: unknown`, a disguise with a hidden face) wears one of the
  **masked** pictures (outlaw, thief, riverwoman: hood, mask or hat pulled low), never the question mark. A dwarf,
  elf or halfling has no masked picture: a plain one of their own.
- A hireling (own linked actor) looks the same on every map: the pick is seeded by the actor, and the actor's
  prototype token (and its portrait, when that is a silhouette too) gets the same picture. The DM Helper's
  `hire` makes a new hireling's actor with a picture for the profile (Porter: stevedore; Scribe: scholar or lawyer;
  Seasoned Mercenary: cavalryman or soldier; Lawyer: advisor or lawyer; Doktor: physician), by sex.
- Beasts and monsters are never given a person's picture; players' tokens are never touched.

Silhouettes are the list's `blank`: `systems/wfrp4e/tokens/unknown.png`, `modules/wfrp4e-core/tokens/unknown.webp`
(both a black head with a question mark, looked at 2026-11-21) and Foundry's mystery man.

## What changed

- `looks-engine.js`: the list's silhouettes are never a picture (dropped from the index, `resolve` refuses
  them, `isBlank`); `maskedPick` for a hidden face; `personSpecies` and `plainLook` for people tied to no card;
  `planScene` adds "plain" rows (picture only, old picture in `change.plain.was`), and with cards `null` (bridge
  down) does only those; `faces` shows "masked".
- `looks.js`: the sync and `dressScene` dress the plain rows bridge or not (old picture kept in
  `flags.world.malusPlain`), give a linked actor its picture (`plainActor`), leave plain rows out of the bridge's
  safety-net report; `castPlain` (cast) and `plainFor` (hire); the sweep counts them.
- `scene-maker.js` `cast`: a person tied to no card whose actor wears a silhouette is made with a plain picture,
  one each, and the answer names the pictures.
- `dm-helper.js` `hire`: the new actor gets a token picture (and portrait) for the profile; the answer names it.
- `token-pictures.json`: the `unknown` entry is gone; `masked: true` on outlaw, thief, riverwoman; trades added:
  advisor lawyer/advocate/notary, lawyer scribe, cavalryman mercenary/sellsword.
- Tests: `tools/test/looks.test.mjs` (44 pass); `dm-kit/build-test/token-looks/test-looks.mjs` gains the "(no ?)"
  checks.

First PC step (2026-11-24, at 93e0271): 6 checks failed, fixed in the cloud:
- Marta, Udo and Wilma (sandbox inn) wore the question mark, tied to no card (the sandbox's sync did not tie by
  itself), so the new sync gave them strangers' plain pictures. Now a card's own person (own actor or name) who wears a
  silhouette, or a plain picture the sync gave them (`flags.world.malusPlain`), is tied to the card even before a
  sweep and wears the card's picture. One in a real picture still waits for the sweep, as before.
- A card change reached the map late: Dustin's Gamemaster window (the table GM) was minimized and silent, and the
  browser ran its 3-second sync timer up to a minute apart. `MalusLooks.nudge()` asks the table GM's sync to run now
  over the module's socket (a socket message wakes a throttled window); the test nudges after each card it writes.
  At the table the window plays sound, so it is not throttled that hard.
- The crowd check compared names by position; cast lists them in any order.

Out of scope: the DM kit's `CLAUDE.md` (nothing in it names the question mark; "crowds keep plain tokens" still
holds), Build 2 of token art (#22), pictures for beasts.

## The PC step

The narrator module is a link, so the new sync runs as soon as a GM window loads it, and it then gives every
person on every map of both spaces who wears a silhouette a plain picture. So:

1. Steps 1 and 2 of `docs/agents/pc-step.md` (nobody in the game, take the push in), then the deploy check of step 3
   (deploy if it drifts: `dm-helper.js`, `scene-maker.js`, `token-pictures.json`).
2. `node dm-kit/build-test/token-looks/test-looks.mjs --backup`: the world backup (World CLI's copy), before any GM
   window reloads. Only then `node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale` (the rest of step 3).
3. Restart the DM bridge if it is not running (`GET /looks`).
4. `node dm-kit/build-test/token-looks/test-looks.mjs --sandbox` (it takes a second backup before its own reload).
   Every check passes, the "(no ?)" ones included; the last INFO lines list what the sync dressed by map (the list
   for Dustin) and any beast left in a silhouette.
5. Look at `node tools/world-change.mjs picture "zz Looks test 2"` (the crowd, the hireling) if a picture is wanted.
6. `node dm-kit/build-test/token-looks/test-looks.mjs --cleanup` bins the test's scenes and actors (the hireling
   the DM Helper built included) and moves its cards out.

How to check it worked: the checks above, then on the table a crowd, a bandit and a hireling show faces, not
question marks.
