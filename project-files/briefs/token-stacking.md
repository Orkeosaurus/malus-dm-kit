# Build brief: two tokens never share a square

Design thread "Stop tokens stacking on one square" (Fable, 2026-12-11). One build on Opus in the cloud, then the PC
step. Issue: #106. Generic for any campaign.

**Status: BUILT, LIVE, PASSED 2026-12-13 (main 68d05d7 to fd55e86; PC step run 5: 55 checks passed).** Built on Fable. Found on the way: Foundry 14 ranks a
token's `sort` itself, so the draw order is set on each window's token pictures; a rider's mount is on the rider's actor.
Dustin answered "ok" to all six questions as recommended (2026-12-11,
4:10 AM ET): every decision below is his recommended answer. Each is marked with its question's number. Don't re-ask.
**QUEUED (question 6):** one build, right after the held-hit fix #103 and the practice-night slips fix #105, ahead of
practice players #100 Build 2.

## Goal

1. No token ever ends on a square another token is standing on, whoever or whatever moved it: the Scene Maker, a
   routine, a reset, the DM's raw tools, a player's hand or a practice player.
2. A player's token can always be seen. Nothing is ever drawn on top of it.
3. Code never picks a square for a player character and never moves one (Rule Zero).

## What happened

Practice night of 2026-12-11, the fight on The High Road. Dustin could not find Gundrik: the hireling Hildric
Venbruck's token stood on the same square and was drawn on top of him. The practice test's planted fault
(`dm-kit/build-test/practice/test-practice.mjs` step 3) had moved Gundrik one square, onto Hildric. The practice
players thread is moving that planted move to an empty square; this brief does not.

Hildric did what he was built to do. A follower walks only when it is more than 2 yards from the one it follows
(`routines.js` `FOLLOW_YARDS`), so a hireling whose employer lands on its square has no reason to step aside.
Nothing else looks either: no code watches for two tokens on one square once they are placed.

## Facts (read from the code at main 0510878)

**The engine is right.** `dm-kit/foundry/placement.js` `free()` refuses a point whose token box overlaps another
token's box ("on <name>") or one placed in the same call, and `nearestFree()` finds the nearest point that passes.
On a square map every point is snapped to a square first. Hidden tokens count as standing there; a token that has
gone out (`malusState.gone`) does not; a dead one does.

**Routes that go through the engine (safe today):** Scene Maker `cast` (people arriving included), `move` (so
`> Move:` lines, routines, hirelings following, beats and timed steps), `open` (the party's arrival on a map),
`check {fix}`, and the one-time `squares` pass.

**Routes that skip it:**

| # | Route | Where | What it does today |
| --- | --- | --- | --- |
| 1 | A player drags their own token | Foundry itself | No check. Foundry lets tokens stack. |
| 2 | A practice player's move | `malus-narrator/practice.js` `move`, `practice-engine.js` `besideOf`, `moveBy` | One fixed square beside the target, or so many yards on a heading. Walls are checked, tokens are not. |
| 3 | The DM's raw Foundry tools | `manage-actors` (place), `move-token`, `update-token`, `update-document` | No check. `dm-kit/CLAUDE.md` still names `manage-actors` (place) for putting tokens on the map in three lines ("Fights": "Place NPC tokens first"; "Using Foundry", first bullet; "Hiding and revealing tokens", last line), though token placement's first answer made the Scene Maker the one way to place. |
| 4 | A sandbox reset | `dm-kit/foundry/sandbox.js` `restoreScene` | NPC tokens come back exactly as the start snapshot had them. PC copies keep their place. An NPC whose start square a PC now stands on is stacked. |
| 5 | A map rebuild | `scene-maker.js` `rebuildMap` | The same, for any map. |
| 6 | The sandbox's own placer | `sandbox.js` `freeSpot` | Looks six rings out. When all six are full it returns the taken point. |
| 7 | A walk cut short in a fight | `scene-maker.js` `move`, `short > 0` | On squares it looks for a free square inside the allowance; when there is none (or the map has no squares) the walk ends where the yards ran out, taken or not. |
| 8 | A square taken while a walk plays | `scene-maker.js` `walkToken` | The end was free when the route was made. A player can drop a token there before the walker arrives. |
| 9 | A fight start | `combat.js` `> Combat: start` | Takes the tokens where they stand. Checks nothing. |
| 10 | Dustin's hand in the Gamemaster window | Foundry itself | No check. |

**Foundry 14.** The hook `preMoveToken` runs on the window that started the move, before anything changes. The
move's waypoints are final there: the hook can only refuse the whole move (`return false`), it cannot change where
it ends ([Foundry API, v14](https://foundryvtt.com/api/v14/functions/hookEvents.preMoveToken.html)). The module is
loaded in every window, the players' too, and `travel.js` already hooks a player's drag (`preUpdateToken`).

**Maps without squares.** On travel and town maps `travel.js` `syncTokens` owns the party's tokens and already
fans tokens at one spot into a small ring. The GM screen has no tokens to speak of.

**Not checked (the PC could not be reached on 2026-12-11; the PC step reads it):** how WFRP4e 10.1.2 puts a mounted
character on the map (whether the system makes the mount's token under the rider and moves the two together), and
the name of the token's draw order field in 14.370 (expected: `sort`).

## Decisions

### A. One rule

Two tokens are **stacked** when they share a square. On a map with squares that is exact: each token takes every
square its box covers, and a token smaller than a square takes the whole square it stands in. On a battle map with
no squares (the few the squares pass left alone) it is the Scene Maker `check`'s measure: the centres are closer
than 0.6 of the two half widths added together.

A token **takes its square** unless one of these holds:

- it has gone out (`malusState.gone`): it stands nowhere, as today;
- it is a dead foe's body (question 3): an NPC with the Dead condition or marked defeated on the tracker. A player
  character who is down still takes their square;
- the two are a rider and its mount, or the other is a cart, coach or boat (an actor of type `vehicle`) that the
  first is riding (question 5). Nothing else may share, and the DM has no word that overrides it.

The rule lives once, as a pure function in `placement.js`, and every part below uses it. The engine's own `free()`
takes the same exceptions (today a body blocks a placement).

### B. A player's own move (question 1)

- A player drops their token on a square a token they can see is standing on: **the move is refused.** The token
  stays where it was. That player, and nobody else, sees one line: "Hildric Venbruck is standing there." The name
  is the one the token shows that player.
- Only the end square counts. Walking through a friend or a foe is as free as today.
- A refused move is not a move: nothing is added to the fight's tally of yards, nothing reaches the DM.
- Code never picks another square for the PC. Where to stand is the player's choice.
- This is the first time code refuses a player's move. NPC movement's rule that a PC who moves too far in a fight
  is never blocked or put back (its round 2, answer 2) stays as it is.
- **A hidden NPC's square (question 4):** the drop is allowed, because a refusal would tell the player something
  is there. The DM is told quietly, once: "Gundrik has stopped on the square where Goblin 2 is hidden." Whether
  the PC found it is the DM's call. See C for what happens when the NPC is shown.
- **A body's square, a mount, a cart:** allowed (A).
- **A practice player** is a player: its move is refused the same way, and the stand-in is answered "refused:
  <name> is standing there". When it asks to move to someone, `besideOf` gives the free neighbouring square
  nearest to where it comes from, not one fixed square.
- **Dustin's own hand in the Gamemaster window** is never refused. What he drops is looked at by C like any other
  route.

How: `preMoveToken` in every window, for a user who is not a GM, on a battle map. The PC step's probe proves the
hook fires for a drag, for the arrow keys and for a move by the practice windows in 14.370; `preUpdateToken` on
`x` and `y` is the fall-back if one of them does not pass through it.

### C. Every other route: the NPC steps aside (question 2)

One watcher, on the window that runs the routines (the Gamemaster window, else the Claude login). It looks at a
token when it is made, when a move of it has finished, when it is shown (`hidden` goes false), when its size
changes and when a body stands up again (healed, or the defeated mark taken off).

When the token it looked at is stacked:

| The two tokens | What happens |
| --- | --- |
| An NPC and a PC | The NPC steps to the nearest free square. The PC is never moved. |
| Two NPCs | The one that just arrived steps to the nearest free square. |
| Two PCs | Nobody is moved. Both players see one line ("You and Lambert are on the same square: one of you step off."), and the DM is told quietly. |
| A PC on a hidden NPC | Nobody is moved (B). When the NPC is shown it steps to the nearest free square first, then shows. `> Do: show` and the Scene Maker's `reveal` do it in that order themselves. |

- **Stepping aside** is the engine's `nearestFree` in the same room, snapped to a square, never across a wall. In
  a fight it prefers a square that keeps the NPC in reach of whoever it is Engaged with. The token is put there
  (no walk: it should never have been where it was). It costs no movement, leaves the Engaged record alone and
  starts no routine. A hireling that waits or follows goes on doing so.
- **The DM is told quietly**, on the table digest and not as a wake: "Bandit 2 was on Gundrik's square and stepped
  one square east, by the hearth." The words are the engine's `describe`.
- **No free ground within 10 squares:** the token stays, and the DM is told plainly that it is stacked and why.
- **A square a token is walking to counts as taken** from the moment the walk starts (the token's own movement
  holds its end). A walker whose end was taken anyway is looked at when it stops, like any other.
- The watcher's own moves are marked (option `malusStack`) so nothing reads them as an NPC acting, and it never
  runs on a travel map, a town map or the GM screen.

This is token placement's fourth answer (the nearest sensible open floor, said plainly) reached by every route. It
goes one step past that design's sixth answer: there `check` moved an NPC only when the DM asked; here a stacked
NPC moves by itself, at once.

### D. Stacks left from before

When a battle map becomes the players' map, and at `> Combat: start`, the watcher looks over the whole map once
and treats what it finds as in C. A fight's start message names anything it could not clear. A sandbox reset
(`restoreScene`) and a map rebuild end with the same look, so a person put back on a square a PC now stands on
steps aside (routes 4 and 5).

### E. The placers

Each of these stops stacking at its source; C is the net under them.

1. `sandbox.js` `freeSpot` (route 6): past six rings it goes on over the whole map. With no free square the token
   is not made, and the build's line says who was left out and why. PC copies are placed through the same test.
2. Scene Maker `move`, a walk cut short (route 7): when no free square lies inside the allowance, or the map has
   no squares, the walk ends at the last free point back along its own path. With none, the token stays: "stays
   where it is: no free ground on its way".
3. The engine's `free()` and `nearestFree()` take A's exceptions (a body does not block; a rider goes with its
   mount).
4. The practice player's move (B).

### F. What is drawn on top

- A player's token is always drawn above every NPC token.
- The living are drawn above a body; a rider above its mount; anyone above the cart or boat they ride.
- Set when a token is made, when a foe goes down and when one stands up again, and once over each map in D's look.
  The field is the token's draw order (`sort`; the PC step's probe confirms the name).

### G. The DM's guide

- The three lines that name `manage-actors` (place) say `cast` instead. `create-actor-from-compendium` makes the
  actor; `cast` puts it on the map. `manage-actors` is left for sheets.
- One line under "Using Foundry": two tokens never share a square; an NPC put on a taken square steps aside by
  itself and the answer says where it stands; only a rider and its mount, or people on a cart or boat, share.
- One line on a hidden NPC: a note that a PC has stopped on a hidden NPC's square is the DM's to rule on (found,
  or not), and the NPC steps aside when it is shown.
- The guide is 17 bytes under its cap (`test_pages.py`, 149,000): the build trades words, or puts the two new lines
  in the part that already comes with `cast` and `move`.

### H. Practice nights

- The watcher posts an event for every stack it could not clear (two PCs; no free ground). `practice_checks.py`
  gets a check, run every night: such an event is a break, "two tokens on one square: <names>, <map>".
- Each time an NPC stepped aside is counted in the report as a note, not a break, with the route that caused it,
  so a placer that keeps stacking is found.

### Place in the queue (question 6)

One build, right after the held-hit fix #103 and the practice-night slips fix #105, ahead of practice players
Build 2: practice nights are where the stacks show.

## Out of scope

- Moving a player's token by code, ever. Two PCs on one square are told, not moved.
- Blocking a token from passing through another, or any rule about squeezing past.
- Which way a token faces; elevation and floors above each other on one map.
- Travel maps, town maps and the GM screen (`travel.js` keeps its ring).
- The practice test's planted move (the practice players thread fixes it to use an empty square).
- Tokens that have gone out and wait hidden at a way out: they stand nowhere and may share.
- A word for the DM to stack tokens on purpose (question 5: none).
- The follow distance, routines, Engaged, and how far anyone may move in a fight.
- A second pass over every map in the world: D's look does each map when it is next opened.

## What it touches

- `dm-kit/foundry/placement.js` (the rule, A's exceptions; shared with every Scene Maker build).
- `dm-kit/foundry/scene-maker.js` (shared): `move` (the cut-short end), `reveal`, `rebuildMap`'s end, the engine's
  token list (who is a body, a mount, a vehicle).
- `dm-kit/foundry/sandbox.js`: `freeSpot`, `restoreScene`'s end.
- `dm-kit/voice/foundry-module/malus-narrator/`: a new `stack.js` (the two hooks, the look, the draw order) and a
  pure `stack-engine.js`; `narrator.js` (loads it); `practice.js` and `practice-engine.js` (the stand-in's move);
  `combat.js` (shared: the look at a fight start); `do.js` (`show`); `watch.js` and `dm-kit/panel/watch.py` (the
  quiet digest line and the event).
- `dm-kit/panel/practice_checks.py` and `practice.py` (H).
- `dm-kit/CLAUDE.md` (shared; at its cap) or a part under `dm-kit/guide/` with `parts.json` (G).
- Tests: `tools/test/placement.test.mjs`, `scene-maker-place.test.mjs`, `sandbox-place.test.mjs`,
  `sandbox-restore.test.mjs`, `practice-act.test.mjs`, a new `stack.test.mjs`; `dm-kit/panel/test_practice_checks.py`,
  `test_pages.py` (the cap holds); a new PC test.
- No world change file, no macro, no new setting, no module to install.
- **Blocked by:** the held-hit fix #103 (`watch.py`'s digest route), the practice-night slips fix #105 (the guide,
  the practice files) and practice players #100 Build 1 passing its PC step (the practice windows the PC test uses).

## How to check it worked

**In the cloud, before the push.** The panel's Python tests, `node --test tools/test/*.test.mjs`, `node --check` on
each changed script. New unit checks:

- the rule: same square stacked; neighbours not; a 2 by 2 token and a token on one of its four squares stacked; a
  small token takes its whole square; no squares: the 0.6 measure;
- the exceptions: a body, a gone token, a rider with its mount and a rider on a vehicle are not stacked; a PC who is
  down is;
- who steps aside: NPC and PC gives the NPC; two NPCs gives the later one; two PCs gives nobody; a PC on a hidden
  NPC gives nobody until it is shown;
- stepping aside stays in the room, lands on a square, and with no free ground within 10 squares answers so;
- `freeSpot` with six full rings finds a seventh; with a full map makes no token;
- a walk cut short with a full allowance ends on the last free point of its path;
- `besideOf` skips a taken neighbour;
- the practice check: a stack event is a break; a step aside is a note;
- the guide is under its cap.

**On the PC (the PC step), sandbox, Foundry open, no player in the game, no music.** A test
`dm-kit/build-test/token-stacking/test-stacking.mjs` on its own scene "zz Stacking test" (squares, one wall with
a door, test actors made from a Core stat block), with one practice window as the player. After a world backup.

1. Probe: in 14.370 `preMoveToken` fires on the player's window for a drag, the arrow keys and the practice
   window's move, and returning false leaves the token where it was. The draw order field's name. How WFRP4e 10.1.2
   puts a mounted character and its mount on the map.
2. The player moves onto a visible NPC's square: refused, the token has not moved, the line names the NPC, no event
   reached the bridge.
3. The player moves past that NPC to a free square beyond it: allowed.
4. The player moves onto a body's square: allowed, and the PC is drawn above the body.
5. The player moves onto a hidden NPC's square: allowed; the digest has the quiet line once. `> Do: show`: the NPC
   stands on a free neighbouring square and is visible; the PC has not moved.
6. The Claude login updates an NPC's `x` and `y` onto the PC's square (what `move-token` does): within 2 seconds
   the NPC is on a free neighbouring square in the same room, the PC has not moved, the digest says where.
7. The Claude login creates an NPC token on a taken square (what `manage-actors` place does): the same.
8. An NPC dropped on an NPC: the later one moved.
9. A PC put on a PC by the Claude login (what the planted move did): nobody moved, both windows got the line, one
   stack event.
10. The High Road case: the employer's token put on its hireling's square: the hireling stepped aside and still
    follows.
11. Sandbox reset with the PC standing on an NPC's start square: the NPC is beside it.
12. A fight: a Run past its allowance into a full row ends on a free square; `> Combat: start` on a planted stack
    clears it and its message names nothing.
13. A mounted test rider: rider and mount stay together through a move and are not split.
14. A picture of the scene at the end (`get-scene-image`), looked at: every token can be seen.
15. The Gamemaster window reloaded by `reload-gm.mjs` (module code changed); the test scene and actors binned
    (`--cleanup`), never deleted.

**Then a practice night.** The next night's report has no "two tokens on one square" break. Three nights in a row
is the bar, as for the other practice checks.
