# Brief: weapon ranges on the map

Status: BUILT and LIVE, PASSED on the PC 2026-12-05 (8d30e4d; tests 566c0d7; Range Finder 1.0.3 on). Earlier: READY TO BUILD. Dustin answered "recc" to all five round 1 questions (2026-11-28, 1:57 AM ET:
"okay do it recc") and to all four round 2 questions (1:59 AM ET: "recc"), so every answer under
"Decisions" is his decision: do not re-ask. Spec issue: #81.
**Recheck before building (2026-11-28):** minutes after this brief was finished Dustin asked for square grids
back on the maps (design thread "Put square grids back on maps", still open). This brief was written for
gridless maps at 2 yards per 100 px. Read that thread's decision first and go over these again:
- The band gap ("What is already there", part C, checks 3 and 5). On a square grid Foundry measures in whole
  squares, so the distance may always be a whole number of yards and the gap may never be hit. The fix is
  harmless there and still needed on any map left gridless (and for elevation); prove which on the PC.
- Measuring. The system measures centre to centre along the grid, by the world's diagonal rule; the piece's
  `distance` must stay the same call as the system's, whatever the grid.
- The rings (decisions 2 and 8, check 8). On a square grid Range Finder shades whole squares band by band
  in place of drawing rings; "thin outlines, no fill" then means the outline of each band's squares. If the
  yards per square change, the labels and check 8's "yards x 50" change with them.
- The test scene (PC checks): build it on the grid the maps will have, and keep one gridless scene if any
  map stays gridless.
None of Dustin's nine answers depends on the grid. If the grid decision makes one of them impossible, ask
him; do not guess.
Thread: "Show weapon ranges on the map" (design, Fable at high effort, 2026-11-27 and 28).
Asked by Dustin 2026-11-27: "how do players know how far their weapon can fire", then "could ranges be
shown".
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9). Queue: last, after food and
water (#80); it needs none of the queued builds and touches none of the shared files.

## Goal

A player who wants to know "can I hit them from here?" clicks a ruler button beside a ranged or thrown
weapon. Rings appear around their own token for the five range bands, each labelled with its yards and its
modifier, and every token they can see gets a small tag with its distance and the modifier a shot at it
would get. What the map shows and what Foundry adds to the roll are always the same number. Generic:
nothing in the code knows a campaign, a place, a PC or a player.

## What the books say

| Fact | Where |
| --- | --- |
| "A weapon's range is its medium range in yards." Point Blank = Range ÷ 10, Short = Range ÷ 2, Long = Range x 2, Extreme = Range x 3 | Core p. 297 |
| Point Blank +40 (Easy). Short Range, "less than half weapon range", +20 (Average). Long Range, "up to double weapon range", −10 (Difficult). Extreme, "up to three times weapon range", −30 (Very Hard) | Core p. 161, Combat Difficulty |
| Sniper: no penalty at Long range, half the penalty at Extreme | Core p. 145 |
| Past three times the range the book gives no band: the shot cannot be made | Core p. 161, 297 (no entry) |

Long is −10. An earlier chat answer said −20; it was wrong.

## What is already there (so nothing is built twice)

Read 2026-11-27 and 28 from the files on the PC.

**WFRP4e 10.1.2 (`systems/wfrp4e/wfrp4e.js`):**

- Every owned ranged weapon has `item.system.range.bands`: `{pb, short, normal, long, extreme}`, each
  `{range: [from, to], modifier, label}` in whole yards (`computeRangeBands`, about line 37155, run from
  `computeOwned`). For a Range of 24: `pb [0, 3]`, `short [4, 12]`, `normal [13, 24]`, `long [25, 48]`,
  `extreme [49, 72]`, with modifiers 40, 20, 0, −10, −30. The Range it starts from already holds a thrown
  weapon's Strength Bonus formula and the ammunition's change (`applyAmmoMods(computeWeaponFormula("range"),
  "range")`). A melee weapon has no bands. An Entangling weapon with no ammunition (a whip) has bands whose
  modifiers are all 0.
- With a target, the weapon dialog measures token centre to token centre
  (`canvas.grid.measurePath([token.center, target.center]).distance`) and adds the band's modifier itself
  (`WeaponDialog._computeRangeModifiers`, about line 21460; world setting `wfrp4e.rangeAutoCalculation`,
  default on). When the shooter is Engaged it adds only a penalty, never a bonus.
- The sheet's Combat tab lists equipped ranged weapons in `templates/sheets/partials/ranged-weapons.hbs`: one
  `div.list-row[data-uuid]` per weapon inside `.weapon-list`, its range as
  `<a class="small" data-action="combatDropdown" data-property="range">`. The sheets are V2 applications:
  `ActorSheetWFRP4eCharacter`, `ActorSheetWFRP4eNPC` and `ActorSheetWFRP4eCreature` all extend
  `StandardWFRP4eActorSheet`.

**The gap (the bug decision 6 fixes).** The bands are whole yards and the test is
`distance >= from && distance <= to`. On a gridless map Foundry 14 gives the distance as a fraction and
never rounds it (`common/grid/gridless.mjs`, `_measurePath`: `Math.hypot(...) / size * distance`). So a
shot at 3.5, 12.4, 24.5 or 48.5 yards with that Range 24 weapon falls between two bands, matches none and
gets no modifier at all, where the book gives +20, 0, −10 and −30. Every map of ours is gridless. Read
from the code; not yet seen on the PC (check 5 below sees it first, then sees it gone).

**Past Extreme.** Past three times the Range no band matches either, so Foundry rolls the shot with no
penalty. `dm-kit/digests/foundry-auto-modifiers.md` already tells the DM so ("the shot isn't possible;
don't call for it").

**Modules (vetted 2026-11-27 on foundryvtt.com; verdicts in project memory `weapon-ranges-modules.md`):**

- **Range Finder 1.0.3** (roi007leaf, GPLv3, free, Foundry 14 only, verified 14; first release October
  2026; the author says some of its system adapters are AI-written). Rings with labels round the token for
  a picked item, a tag over every visible token (`45 ft · –2`, `✓`, `✗`), click to pin, hold Alt to
  preview, Shift+click to show everyone in the player's colour, Esc clears, the sheet fades while a range
  shows, a list in the token's right-click HUD. On gridless maps it draws rings. It has **no WFRP4e
  support**: its fallback reads `system.range.value` as one plain ring, which gives no bands and nothing at
  all for a thrown weapon (a formula). It has a public hook for another module to add a system:
  `Hooks.once('rangeFinder.registerAdapters', api => api.registerAdapter('wfrp4e', adapter))`, called
  during `setup`. Manifest: `https://github.com/roi007leaf/range-finder/releases/latest/download/module.json`;
  the 1.0.3 zip: `https://github.com/roi007leaf/range-finder/releases/download/1.0.3/module.zip`.
- Nothing else fits: Instant Range and Hover Distance (both v14) show only a distance on hover; Combat
  Distances, Combat Range Overlay, Token Aura Ring, Grid-Aware Auras, Token Auras and Lyinggod's Token
  Range Bands stop at Foundry 13 or earlier. No WFRP4e range module exists.

## Decisions

Dustin's, all nine as recommended. Do not re-ask.

1. **Range Finder, with our own WFRP4e piece.** Install Range Finder and add a small piece in the narrator
   module that teaches it WFRP4e. It is a month old, so it is tried in the sandbox first. If it misbehaves,
   the rings are drawn by our own code instead (see "If Range Finder fails").
2. **All five rings**, each labelled with its yards and its modifier, a tag over each token in view such as
   "18 yd · +20", and a ✗ on anything past Extreme range.
3. **A ruler button** beside each ranged or thrown weapon on the sheet, and in the token's right-click
   menu. Click to show, click again or press Esc to clear. Nothing pops up by itself.
4. **Only the player who asked sees the rings**, for their own character. Shift+click shows the whole
   table. The GM login can show any token's, NPCs included.
5. **Weapons only in this build.** Spells get one plain ring in a later build, once a character has magic.
6. **The gaps between the bands are fixed in this build**, so the rings, the tags and the roll always
   agree.
7. **A shot past Extreme range gets a plain warning** to the player that the target is out of reach. The
   roll is not blocked: Dustin and the DM keep the last word.
8. **Thin outlines with labels, no colour fill**, so the map art stays clear. Each player can switch to
   filled bands in their own settings. The rings are plain circles that ignore walls. Tags show only on
   tokens that player can see.
9. **Last in the build queue**, after food and water (#80).

## How it works

Four parts. Parts B to E are files in the narrator module (`dm-kit/voice/foundry-module/malus-narrator/`),
imported from `narrator.js` like `common-tongue.js`, running in every window. Suggested names:
`ranges-engine.js` (pure, no Foundry call, tested with node) and `ranges.js` (the Foundry side).

### A. Range Finder goes in, pinned

- Pin version 1.0.3 and the SHA-256 of its zip in a small pin file, as `tools/world-cli/pin.json` does.
  The build thread downloads that zip in the cloud first and reads all of it before anything is installed
  (it is young and partly AI-written): it must make no network call of its own and run no code from text.
  It uses a socket (`module.range-finder`) only to share a range. Write what was read in the build's
  memory file.
- A small installer under `tools/` in the shape of `tools/world-cli/install.mjs` (stages `check`, `files`,
  `enable`, `remove`): `files` downloads the pinned zip, checks the hash and unpacks it into
  `Data\modules\range-finder`; Foundry then needs a restart before it sees a new module (Dustin closes
  Foundry and presses Start Malus, as the World CLI install did); `enable` takes a world backup and turns
  the module on through the hidden Claude login (a module switch is the "script on the hidden login" route
  of the repo `CLAUDE.md`); `remove` turns it off and moves the folder aside (never a delete). Every stage
  refuses while a player is in the game. It is not on the allow-list: each stage asks Dustin once.
- No automatic update: a newer Range Finder goes in only through a new pin, after the same read.
- World settings stay at their defaults: sharing on, for every player (decision 4); tags not limited to
  combatants.

### B. The WFRP4e piece (the adapter)

Registered on `rangeFinder.registerAdapters`. With Range Finder off or missing the hook never fires and
nothing else in the narrator module changes: no error, no button.

An adapter is `{ id, specFor(ctx), cellMeasure(spec, unit), distance(source, target, spec), rows,
listItems(actor), rangeLabel?(spec, units) }`. Read `scripts/adapters/generic.mjs`,
`scripts/adapters/daggerheart.mjs` (nested bands measured the system's way) and `scripts/core/spec.mjs` in
the pinned zip. A spec is `{ kind, bands, overlays, note, itemName }`; a band is
`{ min, max, penalty, tone, label, mark? }` with `max > min`, `tone` one of `base`, `increment`, `reach`,
`penalty-zone`, `boost`. Range Finder puts a distance in the first band whose `max` it does not pass (the
first band includes its `min`, later ones do not), which is the same rule part C gives the system.

- **`specFor({actor, token, item})`**: for an owned weapon with `item.system.range.bands`, five bands from
  the system's own numbers, never worked out again here: `max` = each band's `range[1]`, `min` = the band
  before's `range[1]` (0 for the first), `penalty` = its `modifier`. So ammunition, a thrown weapon's
  Strength Bonus and anything else the system puts in the Range are already right, and a change of
  ammunition on the sheet moves the rings (Range Finder rebuilds on `updateItem`). Labels in plain words
  and yards: "Point Blank · 3 yd · +40", "Short · 12 yd · +20", "24 yd", "Long · 48 yd · −10",
  "Extreme · 72 yd · −30". `kind: 'increments'`. Anything else (melee weapons, spells, trappings): the
  "none" spec, so no button.
- **What the tag says must be what the dialog adds.** The engine has one pure function that, given the
  bands, a distance and what the system would look at, returns the modifier the system will add, and the
  bands' penalties come from it. It follows `_computeRangeModifiers`: a whip's bands are all 0; an Engaged
  shooter gets only the penalties (a bonus band shows 0). Sniper and any other talent or effect that
  changes the roll through a script of its own is NOT folded into the ring: the dialog shows what those add.
  Sniper is not in the system's file (its script is in the Core module's talent, not read in the design);
  the build reads `_computeRangeModifiers` and that script at 10.1.2 and writes down what it found.
- **`distance(source, target)`**: token centre to token centre by `canvas.grid.measurePath`, exactly as the
  system measures. Not edge to edge.
- **`rows`**: one row definition for the sheet: hook `renderStandardWFRP4eActorSheet` (the V2 render hook
  fires for each class in the chain, so it covers characters, NPCs and creatures; prove the name on the
  PC), selector `.weapon-list .list-row[data-uuid]`, `resolve` = the actor's own item with that uuid, the
  button placed beside the range. Only equipped ranged weapons are listed there; an unequipped one is
  reached from the token's right-click list.
- **`listItems(actor)`**: every owned weapon with bands, group `attacks`, for the token HUD list. Range
  Finder shows that list only to an owner of the token, which is decision 4: a player their own character
  (and a sandbox copy, whose owners follow the real PC: `copy-owners.js`), the GM login any token.
- **Yards only.** On a scene whose units are not yards (the travel maps are in miles, the GM screen scenes
  have none) the adapter gives the "none" spec with a note ("Ranges show on maps measured in yards"), so
  no ring is ever drawn in miles.
- Units text on labels and tags: "yd".

### C. The gap fix

One wrap in every window, marked so it is put on once (as `common-tongue.js` wraps Polyglot): after the
system's `computeRangeBands` returns, make the bands meet. Each band's `range[0]` becomes the `range[1]` of
the band before it (`pb` stays at 0). The dialog walks the bands in order and takes the first match, so a
distance right on an edge keeps the nearer band, as today, and a fraction above an edge now falls in the
next band out. Nothing else in the system reads `range[0]` except the sheet's range dropdown, which will
read "3 yds - 12 yds" where it read "4 yds - 12 yds". The whole-yard edges themselves stay the system's
(Range ÷ 10 and ÷ 2 rounded up).

The class is the weapon item's data model (`CONFIG.Item.dataModels.weapon`, to be proved on the PC). If
the wrap cannot be put on (the system changed), the piece says so once in the console and on Check Malus,
and the rings still follow whatever the system's bands are.

Past `extreme.range[1]` still nothing matches. That is part D.

### D. The warning past Extreme

When a player's own attack with a ranged or thrown weapon has a target farther than the weapon's Extreme
range, that player gets one plain warning on their own screen: "Bandit is 80 yd away. Your Short Bow
reaches 72 yd at most: the shot cannot reach." (`ui.notifications.warn`, and the same line in the weapon
dialog when it is open.) Nothing is blocked and nothing is added to the roll. It covers both ways a PC
attacks: the roll from the sheet or the Token Action HUD (the weapon dialog), and the gold "Attack on ..."
button. It also runs on the GM login for an NPC's shot rolled by hand. The build picks the hook; it must
not change `fight.js`'s results or lines. If only a change inside `fight.js` can reach the gold button,
stop and say so in the thread before making it.

### E. The look

Range Finder's look settings are per browser. At first load in each browser, once, the narrator module
sets Band style to outline only, and remembers that it did (a client setting of its own), so a player who
later picks filled bands keeps them. Labels on, "Dim behind walls" left off, the sheet fades while a range
shows (Range Finder's default).

### If Range Finder fails

It fails if, on the PC, it throws on load with WFRP4e, breaks a sheet, shows a hidden token or a token the
player cannot see, slows the map, or its adapter hook is gone. Then: `remove` it, and the same
`ranges-engine.js` feeds a small drawing piece of our own in the narrator module. Same nine decisions,
drawn on each player's own screen only (plain PIXI rings and text on `canvas.interface`, no document, so no
permission is needed), tags only on tokens that are `visible` on that screen. Sharing with the table
(Shift+click) is then left for a later build. Tell Dustin in the thread which way it went. Parts C and D
do not depend on Range Finder and stay either way.

## Out of scope

- Spells, prayers and blackpowder area weapons' blast shapes (decision 5). Melee reach and weapon Length.
- Line of sight, cover, size, shooting into a fight: the rings are distance only. The DM and the system
  judge the rest as today.
- Blocking any roll (decision 7).
- Rings that come up by themselves on a turn or when a dialog opens (decision 3).
- NPC ranges for players: a player sees only their own character's.
- Telling the DM about ranges in its turns, and any change to `dm-kit/CLAUDE.md`, `fight.js`'s results,
  `bridge.py` or `panel.js`.
- Range Finder's own code: never edited in place. A fault goes to its issue tracker or to our fallback.
- The hidden Claude login needs no rings; the piece may load there but shows nothing to anyone.

## What it touches

- New: `dm-kit/voice/foundry-module/malus-narrator/ranges-engine.js`, `ranges.js`; one import line in
  `narrator.js`.
- New: the installer and its pin under `tools/`; `tools/test/ranges.test.mjs`;
  `dm-kit/build-test/ranges/test-ranges.mjs`.
- `rules-clerk/how-to.md`: three or four lines under attacking, so Table help can answer "how far can I
  shoot": the ruler button beside a ranged weapon on the Combat tab or in the token's right-click menu,
  what the rings and tags mean, Esc to clear, Shift+click to show everyone.
- `dm-kit/digests/foundry-auto-modifiers.md`: the "Range bands" and "Beyond extreme range" lines, brought
  up to date (the gap is closed; the player is warned past Extreme, the shot is still not possible).
- Check Malus (`dm-kit/panel/check_malus.py`, `check-config.json`): one line, Range Finder on at the pinned
  version and the band wrap in place. Small; if another build has those two files open, leave the line for
  after it.
- The world: one module switched on, after a backup. No actor, item, scene or journal changes outside the
  test's own sandbox-flagged documents.
- Shared files (`bridge.py`, `panel.js`, `combat.js`, `scene-maker.js`, `dm-helper.js`, `do.json`,
  `dm-kit/CLAUDE.md`): none.

## How to check it worked

**In the cloud, before the push** (`node --test tools/test/*.test.mjs`, `node --check` on each new file):

1. The engine turns the system's bands for Range 24, 100, 6 (a thrown weapon at Strength Bonus 3, x 2) and
   1 into five bands that meet, with the right penalties and labels; a melee weapon and a spell give none.
2. For every tenth of a yard from 0 to past Extreme, the engine's modifier equals what
   `_computeRangeModifiers` would add after the fix (a copy of its loop in the test), Engaged and not, whip
   and not; past Extreme it says "out of reach".
3. The fix: bands made to meet leave no distance between 0 and Extreme without a band, and an edge
   distance keeps the nearer band.
4. A scene in miles gives no rings and the note.

**On the PC, in the sandbox, no player in the game** (`node dm-kit/build-test/ranges/test-ranges.mjs`,
which makes its own "zz Ranges test" scene, gridless at 2 yards per 100 px, with sandbox-flagged test
actors holding a bow, a thrown weapon and a pistol from the Core compendium, and bins them with
`--cleanup`):

5. Before the fix is loaded (or with it switched off by the test), a weapon dialog for a target at Range
   + 0.5 yd shows no range modifier: the gap is real. With the fix, the same shot shows −10, and shots at
   a fraction above each of the four edges show +20, 0, −10, −30.
6. Range Finder is on at 1.0.3, the console has no new error on load in the GM window and in a fresh
   headless player browser, and the adapter in use is ours.
7. A character sheet's Combat tab shows the ruler button on each equipped ranged weapon and on no melee
   weapon; the token HUD list holds the thrown weapon too.
8. Pinning the bow draws five rings whose radii in pixels are the bands' yards x 50, labelled as in part B.
9. Tags: for targets placed in each band and past Extreme, the tag's modifier equals the modifier in the
   weapon dialog opened on that target, and the last one is ✗. An Engaged shooter's tags show 0 where the
   band is a bonus.
10. A hidden token and a token behind a wall the player cannot see get no tag in the player browser.
11. Changing the bow's ammunition to one that changes the range moves the rings.
12. The player browser pins a range and the GM window draws nothing; after Shift+click the GM window
    draws it; Esc clears it on both.
13. A shot at a target past Extreme gives the warning on the shooter's screen, by the sheet and by the gold
    button, and the roll still goes through.
14. On a travel map (miles) the token HUD list offers no ring.
15. First load in a fresh browser sets outline only; after the test sets filled bands and reloads, filled
    stays.
16. A picture of the test scene with the bow pinned (`node tools/world-change.mjs picture "zz Ranges test"`
    if the rings show in it, else a screenshot from the test's own page): look at it and send it to Dustin.
    It is a test scene, so it may go to him.
17. The fight tests that already exist still pass (`dm-kit/build-test/fight-engine/`), since the fix
    changes a number the system adds to ranged attacks.

Not testable without a person: how the rings read on a real map at the table. Ask Dustin to pin a range
once at the next sandbox night and say whether outline only is right.

## Readings told to Dustin, not asked

- The rings sit on the system's own whole-yard edges (Range ÷ 10 and ÷ 2 rounded up), not the book's exact
  fractions, because those are the numbers the roll uses.
- On the edge exactly, the nearer band wins ("up to").
- An Engaged shooter's tags show no bonus, as the system gives none.
- Sniper is not drawn into the rings; the roll's own dialog shows what it adds.
- No rings on maps measured in miles.
- An unequipped ranged weapon has no button on the Combat tab (the system does not list it there); the
  token's right-click list has it.
- The warning past Extreme also shows on the GM login for an NPC's shot rolled by hand.
