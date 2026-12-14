# Brief: Advantage tokens on the map

Status: BUILT, PASSED in Foundry 2026-12-14 (main fa4171c to 98e4aa0; the PC test
`dm-kit/build-test/advantage/test-advantage.mjs`, 56 checks, third run). Was READY TO BUILD. Dustin answered "recc" to all five round 1 questions (2026-11-28, 5:25 AM
ET), so every answer under "Decisions" is his decision: do not re-ask. Queued at the END of the build queue,
after #85 (his choice on a card, 2026-11-28, 5:27 AM ET). Spec issue: #86.
Thread: "Add Advantage tokens on the map" (design, Fable, 2026-11-28).
Asked by Dustin 2026-11-28: "what is advantage exactly but also i want advantage tokens".
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9). One build.

## Goal

Advantage decides a great deal in a fight (+10 a point), and nobody at the table can see who holds
how much. The book says to track it "with tokens — be these coins, cards, chits, counters, or
specially designed Advantage tokens". This build puts those tokens on the map: every fighter's
Advantage shows as chips over its token, in every window, and follows the number on the sheet. It
also closes the two holes around the number: the DM gets a line to hand a point out, and a player's
window can no longer type one in.

Generic: nothing in the code knows a campaign, a place, a PC or a player.

## What the books say (Core Rulebook p. 164, and p. 165 for leaving a fight)

- **What it is.** "Advantage represents your momentum in combat." It "is recorded with tokens".
- **Benefit.** "Each Advantage you secure adds +10 to any appropriate combat Test or Psychology
  Test."
- **Gaining, +1 each:** attacking a Surprised enemy; Charging; Assess ("If you use one of your
  Skills to secure a tactical advantage"); Victory (defeating an important NPC, +2 for a party
  nemesis); Winning an Opposed Test in combat; Outmanoeuvre (wounding an opponent without an Opposed
  Test). "The GM is encouraged to hand out Advantage tokens as suits the circumstances."
- **Losing.** "If you lose an Opposed Test during combat, suffer any Conditions, or lose any Wounds,
  you automatically lose all Advantage. Further, should the combat end, all Advantage you've gained
  is lost. Lastly, if you have accrued no Advantage for the Round, or end the Round outnumbered, you
  lose 1 point."
- **Spending.** With more Advantage than your opponents you may drop to 0 and Disengage (p. 165).
  Some Talents and Traits gain, spend or move it.
- **Option: Limiting Advantage.** A cap at the Initiative Bonus, or at "a pre-arranged limit, such
  as 2, 4, or more. 10 also works well".
- **Group Advantage** (Up in Arms) is OFF at this table (Dustin, 2026-11-15): Advantage is each
  character's own.

## What is already there (so nothing is built twice)

**Who moves the number today.**

- `malus-narrator/fight.js` (fights by code, #32): +1 to the winner of an Opposed Test and all lost
  by the loser, +1 for wounding with no Opposed Test, +1 for a charge, a free attack or a Stunned
  target in melee, 1 lost at a Round's end by whoever gained none (`advantageMoves`,
  `decayAtRoundEnd`), all lost on a Condition gained or Wounds lost in a fight (`advantageLoss`,
  round end #75). `noteAdvantage` watches every actor update on the table GM and counts any raise
  as "gained this Round".
- `npc.js` (NPC movement, #24): a Disengage sets the mover's Advantage, a Flee gives each foe +1.
- The system: every combatant's Advantage is set to 0 when a combat is deleted. Its roll dialog adds
  +10 a point by itself (`autoFillAdvantage` on).
- GM Toolkit's six Advantage settings are off (round end #75), so nothing moves it twice.
- **By hand, with no tool named:** the DM's +1 for an Assess or a Victory (`dm-kit/CLAUDE.md`:
  "Yours by hand"; `research/foundry-automation/by-hand-today.md` item 8). The `> Do: sheet` line
  takes only fortune, fate, resolve, resilience and corruption. The -1 for ending a Round
  outnumbered goes to code in the Engaged build (#85 Build 2), not here.

**What shows it today.** Read from the installed code on 2026-11-28 (`systems/wfrp4e/wfrp4e.js`
10.1.2 and the modules' files), not from the running world: the PC step's probe confirms each line.

- The sheet's combat tab has the number in a box (`system.status.advantage.value`).
- A change floats over the token in every window: "+N" in blue (0x6666FF) going up, "-N" going
  down (`_onUpdate`, `options.deltaAdv`). This stays.
- A new actor's token bar 2 is `status.advantage` (0 to the cap of 10), and bars show on
  "owner hover" by default. So a player sees an Advantage bar on their own token while the mouse is
  on it, and nobody sees a foe's. The token HUD shows bar 2's value in a box that writes the actor.
- The roll dialog has an Advantage box; changing it writes the actor
  (`_onAdvantageChanged`: a bare `actor.update`). A keybinding does the same through that box.
- The combat tracker shows Advantage only as the two Group Advantage pools, which are off.
- Carousel Combat Tracker 5.0.5 is on in Malus. Its WFRP4e default puts Wounds and Advantage on
  each portrait (`defaultAttributesConfig`), shown by its own `attributeVisibility` setting. Whether
  a player sees a foe's number there was not read. It is left as it is.
- GM Toolkit's Token HUD extensions are off.
- Our own turn-order banner (`combat.js drawBanner`) shows the Round, whose turn it is and the
  portraits, with no Advantage.
- The system ships `systems/wfrp4e/icons/conditions/momentum.png` (chevrons, black line on a clear
  ground, 512 px): its own picture for momentum in a fight.

No installed module draws Advantage on the map, and none was found that does for Foundry 14 and
WFRP4e 10.

## Decisions

Dustin, 2026-11-28, 5:25 AM ET: "recc" to all five, each as recommended.

1. **The look:** one chip for each point, in a row over the token (look A of the three in
   `/mnt/project-files/advantage-tokens/advantage-looks.png`). Drawn by our own code with the
   system's momentum icon, so nothing is added to the world's data.
2. **Who sees them:** everyone sees the chips of every fighter they can see, foes included. A token
   a window does not show has no chips there.
3. **Who hands them out:** code and the DM only. The DM gets a line to give or take. A number typed
   in a player's window is not written.
4. **The cap** stays the system's 10.
5. **The banner:** each fighter's count also shows beside its portrait on the turn-order banner.

## How it works

### 1. The chips (decisions 1, 2 and 4)

A new file pair in the narrator module, loaded in every window: `advantage-engine.js` (pure) and
`advantage.js` (Foundry).

- **What is drawn.** For a token whose actor's `system.status.advantage.value` is `n`:
  - `n` = 0: nothing.
  - `n` = 1 to 5: `n` chips in one row, centred over the token's top edge, half on the token and
    half above it, so they sit clear of the status icons inside the token and of the bars.
  - `n` = 6 or more: one chip with the number beside it. (The cap is 10; the code takes any number.)
- **A chip** is a blue disc (the system's own Advantage blue, 0x6666FF, darker at the edge) with a
  pale gold rim and the momentum icon in white on it. Its width is three tenths of a grid square,
  whatever the token's size, so a big creature's chips read the same as a small one's. On a
  gridless scene use the scene's grid size as the system has it (the square grid build #83 changes
  what battle maps are; this code reads the scene and assumes nothing).
- **Where it lives.** A container added to the token's own display object, so it shows exactly when
  and where that window shows the token, moves with it, and is gone when the token is hidden from
  that window, out of sight or deleted. No document is created or changed: no Active Effect, no
  flag, no Sequencer effect, no tile. Each window draws from the number it already has.
- **When it is redrawn.** When a token is drawn or refreshed, and when an actor's Advantage changes
  (a linked actor: all its tokens on the canvas; an unlinked token: that one). The probe names the
  hooks Foundry 14.370 fires for each case, a token's own actor delta included.
- **The change you can see.** A chip that arrives grows in over a quarter of a second; one that
  leaves fades out. The final picture is drawn first and the movement is laid over it, so a window
  that is covered or minimised (its timers barely run, see `hidden-window-clock`) is still right
  when it is next looked at. Any timer comes from `clock.js`. No sound. The system's floating
  "+1" stays.
- **Outside a fight** Advantage is 0 (the system clears it when a fight ends), so nothing shows. The
  chips show whatever the number is; they do not ask whether a fight is on.
- **A world setting** `malus-narrator.advantageChips`, "Advantage chips on the map", default on. Off:
  no chips, no count on the banner; parts 2 and 3 still work.

`advantage-engine.js` holds what can be tested without Foundry: `chipLayout(n, tokenW, grid)` to
positions and a label, and `handEdit(change, options, user)` for part 3.

### 2. The DM's line (decision 3)

A new Do line, in `do_lines.py`, `do.js` and the DM's table of lines:

    > Do: advantage <token>, +1
    > Do: advantage <token>, -1
    > Do: advantage <token>, 0

- `+N` and `-N` change it, a bare number sets it. It never goes below 0; the system holds the cap.
- It runs the system's own `modifyAdvantage` or `setAdvantage` on the token's actor, in the table
  GM's window as every Do line does. A raise counts as "gained this Round" (`noteAdvantage` sees
  it), so the point is not taken back at that Round's end.
- Any token of the players' map may be named, a PC's too: a point the rules give a PC for an Assess
  is a rule's result, as a Condition is. The space rule of every Do line holds (a sandbox line
  touches the sandbox only).
- Refused when no fight is running on that map ("Advantage is only held in a fight") and when the
  token is not in it.
- The answer is a fact the DM can use: `ok: Gundrik has 2`.
- The DM's guide says when: +1 for an Assess that worked, +1 for defeating an important NPC, +2 for
  a nemesis, and "as suits the circumstances" (p. 164). Attacks, round ends, Conditions and Wounds
  stay code's: never a line for those.

### 3. A player's window cannot type it in (decision 3)

- Every change the rules make goes through the system's `setAdvantage` (which `modifyAdvantage`
  calls): `fight.js`, `npc.js`, `panel.js`, the new line, and the system's and the modules' own item
  scripts (the 16 calls in the system's built-in scripts all do; the probe counts the owned
  modules'). A hand's edit does not: the sheet's box, the token HUD's bar box and the roll dialog's
  Advantage box each send a bare `actor.update`.
- So: `advantage.js` wraps `setAdvantage` once, in every window, to pass an update option that says
  "a rule did this". In a window whose user is not a Gamemaster, an actor update that changes
  `system.status.advantage.value` without that option has the change taken out before it is sent
  (`preUpdateActor`), and that player sees one notice: "Advantage is handed out by the rules and
  the DM." Nothing is written, so nothing flickers on the map.
- A Gamemaster's window is not stopped: Dustin's own hand on a sheet stands, as a ruling does.
- If the probe finds a module script that writes Advantage by a bare update from a player's window,
  that script is named in the brief and let through by its own mark; the build does not guess.

### 4. The banner (decision 5)

`combat.js drawBanner`: each portrait of a fighter that window may see gets its count in a small
blue disc at the corner when it is above 0. "Someone unseen" gets none. The banner is redrawn when a
fighter's Advantage changes.

### 5. What the DM is told

`dm-kit/CLAUDE.md`, the Advantage bullet and the Do line table: the chips are on the map for
everyone, so the DM can speak of Advantage openly and need not read numbers out; the line of part 2
replaces "Yours by hand"; a player cannot change their own. No new fact reaches the DM's prompt:
the fight line and the turn sheets already carry Advantage.

## Out of scope

- Any change to when Advantage is gained or lost. `fight.js`, the round end and the NPC rules keep
  their logic; the chips only show the number.
- The -1 for ending a Round outnumbered: the Engaged build, #85 Build 2.
- Group Advantage, and the pools it would need.
- A button for a player to ask for an Assess. They say what their character does; the DM rules.
- The Carousel tracker's own numbers, the system's token bar and its floating text: left as they
  are. No token or prototype token in the world is changed.
- Clicking chips to change the number, for anyone.
- A new module.

## What it touches

- New: `malus-narrator/advantage-engine.js`, `advantage.js`; a build-test folder
  `dm-kit/build-test/advantage/`; `tools/test/advantage.test.mjs`.
- Shared files, so the build runs alone in them: `malus-narrator/narrator.js` or whichever file
  loads the module's parts (one import), `combat.js` (the banner), `do.js`,
  `dm-kit/panel/do_lines.py` and its tests, `dm-kit/CLAUDE.md` (the Advantage bullet near "Yours by
  hand" and the Do line table; check `panel/fight-config.json` still cuts the right pieces for the
  fight desk), `dm-kit/digests/foundry-auto-modifiers.md` if it names who gives the Assess point.
- `fight.js`, `npc.js`, `panel.js`: no change expected, since their calls already go through
  `setAdvantage` or `modifyAdvantage`. The build greps for any bare update of
  `system.status.advantage.value` in the module and routes it through the system's call.
- The sandbox: `dm-kit/sandbox/tests.md` and `check.json` (a check line for the new Do line).
  `SANDBOX.md` is at its 8 KB limit: add nothing to it, or trim as much as is added.
- The world: one setting. No world change file.

## How to check it worked

### In the cloud, before the push

- `node --test tools/test/*.test.mjs`: the layout (0 none; 1 to 5 a centred row that stays the same
  width on a large token; 6 and 10 one chip with the number), `handEdit` (a player's bare change is
  taken out and other keys of the same update are kept; a marked change passes; a Gamemaster's
  passes; an update that does not touch Advantage is not looked at), the Do line's parts in `do.js`.
- The panel's Python tests for the line's shapes and refusals; `node --check` on each changed
  script.

### The PC step

A world backup first. Sandbox copies and a "zz" test scene only, the quiet way, no player in the
game. Two windows: the hidden login and the player test login.

Probe first (read only except on a scratch NPC):

1. Which hooks fire in Foundry 14.370 when a linked actor's and an unlinked token's Advantage
   changes, and that a container added to a token survives a refresh and a redraw.
2. A custom update option set in one window reaches `preUpdateActor` there and `updateActor` in the
   other window.
3. The sheet's box, the token HUD's box and the roll dialog's box each send a bare update; the
   system's `modifyAdvantage` goes through `setAdvantage`.
4. Scripts in the owned modules that write Advantage: how many, and whether any does so by a bare
   update (count from built documents, never the raw index).
5. What the Carousel tracker shows a player for a foe.
6. The live value of `advantagemax`, and the bar settings of the three PCs' tokens.

Then the test, each a check with its number in the output:

- An attack won in a scripted fight puts one chip on the winner in both windows within a second; the
  loser's chips go. Three wins show three chips; a sixth point shows one chip with "6".
- The player test login sees a foe's chips; a hidden foe's token shows none there, and shows them
  once revealed.
- A Round's end takes one chip from a fighter who gained none. A Condition or lost Wounds takes all.
  The fight's end leaves no chip on any token.
- A large creature's chips are the same size as a man's. A token moved, and the scene reloaded
  (`reload-gm.mjs`), still shows the right chips.
- `> Do: advantage` with `+1`, `-1` and a number, its answer, and its refusals (no fight, a token not
  in it, the other space). The point it gave is still there after the Round's end.
- In the player window: a number typed on the sheet, in the token HUD and in a roll's Advantage box
  is not written, and the notice shows once. In a Gamemaster window the same edit stands.
- A charge from the panel's attack button still gives its +1 from a player's window (code's own
  change is not stopped), and a cancelled roll still takes it back.
- The banner shows the same counts as the chips, and none for "Someone unseen".
- With the setting off: no chips, no counts; the line and the stop still work.
- A screenshot of the map from the player window goes into the build's reply, so Dustin sees the
  look before a real fight.

A build is finished when this has passed on the PC and the reply says what was checked. A real fight
with players is the future fight test's (#79): add an "Advantage chips" look there.

## Readings told to Dustin, not asked

- What Advantage is, by the book (p. 164), in the thread on 2026-11-28.
- Group Advantage stays off, as he chose on 2026-11-15.
- Chosen in the design, not told: six or more chips become one chip with the number; chips are the
  same size on every token; a Gamemaster's hand edit stands; the line is refused outside a fight; no
  sound; the system's bar, floating text and the Carousel tracker are left alone.
