# Build brief: a player's character cannot be moved past its combat move

Thread "Stop PCs moving past their combat move" (Fable, 2026-12-17), design and build in one thread. One build in
the cloud, then the PC step. Issue: #115. Generic for any campaign.

**Status: LIVE, PC STEP PASSED 2026-12-17** (run 2 at 45f32c3, all 44 checks; run 1 at 866f411 failed two, see
Facts: a late undo, and Stunned cut twice). Main 7bf06c2 to 71197d1. Owed: Dustin's look at a real mouse drag and the
ruler's colours at a sandbox night; a mounted PC rides with mounts #111 Build 2's PC test. Dustin's words, 2026-12-17 3:37 AM ET: "could you make it a change so
that a player cant move their character when theyve gone as far as they can in combat". Four questions were put to
him the same hour, each with a recommendation (Q1 to Q4 below). **Answered 4:26 AM ET:** he chose "Yes, test it now"
on the card that said the build goes onto the PC with the four recommended answers. They stand; don't re-ask.

## Goal

1. In a fight, a player cannot move their own character's token farther than the book allows for the Turn.
2. The player is told at once, in their own window, how many yards are left.
3. Code never picks where a player character stops and never moves one (Rule Zero; the same line the taken-square
   rule #106 drew: a move that breaks the rule is refused whole, and the player drags again).

## The rule (Core p. 165, "Moving During Combat")

"The Movement Table shows how many yards you can normally move in a single Turn, either Walking or Running, without
having to make an Athletics Test to sprint. Doing this will use your Move for your Turn." Walk is 2 x Movement, Run
4 x Movement. So a Turn's move ends at the **Run** distance. "Running": the Action may be spent on a sprint, an
Average (+20) Athletics Test, for Run + SL yards more.

The code that holds NPCs to this already exists: `npc-rules.js` `allowance()` (Walk, Run, Stride, Flight, and what
Conditions stop: Unconscious, Surprised and Entangled no Move, Stunned half, Prone or 0 Wounds a crawl of half
Movement) and `measureMove()`. The Scene Maker's `> Move:` cuts an NPC's walk at it. A PC had only a digest line
for the DM ("has moved N yd this Turn ... settle it in words", `npc.js` `pcMoved`). This build uses the same
`allowance()` for a PC, so PCs and NPCs are held to one rule.

## Facts (read on the PC 2026-12-17: Foundry 14.370 `resources/app/client`, WFRP4e 10.1.2 `wfrp4e.js`)

- **Foundry records a fighter's path itself.** While a combat is started, every move of a token that is on the
  tracker is added to the token's `_movementHistory` (`TokenDocument#_shouldRecordMovementHistory`), each waypoint
  with its cost. `preMoveToken(document, movement, operation)` gets `movement.history.recorded.cost`,
  `movement.passed.cost` and `movement.pending.cost`, in the scene's distance units (yards). An undo (Ctrl+Z,
  `revertRecordedMovement`, method `"undo"`) takes the path back out of the history.
- **Foundry clears EVERY fighter's history at EVERY turn start** (`Combat#_clearMovementHistoryOnStartTurn`, "the
  default implementation clears the movement histories of all Combatants", a protected method meant to be
  overridden; WFRP4e does not). Left alone, a PC could move its Run at every step of the tracker.
- **WFRP4e's ruler already shows the limit**: `TokenRulerWFRP` paints the path green to Walk, yellow to Run and red
  past it, from `actor.system.movementDistance` (walk `[walk, run]`, climb and swim half, crawl half Movement, fly
  the Flight rating). It warns on Prone, Engaged and Stunned and marks Surprised, Entangled and Unconscious
  immobile, but stops nothing.
- `preMoveToken` runs on the window that started the move and can only refuse it (found in #106). The movement
  methods are `api`, `config`, `hud`, `dragging`, `keyboard`, `paste`, `undo`.
- Foundry can cut a drag at a cost (`constrainOptions.maxCost`), but it drops whole waypoints and would choose the
  PC's stopping square. Not used (Goal 3).
- A token that is not on the tracker gets no history (a mount its rider's player owns, for one).
- **Foundry's own cost of a move cannot be the count** (found in the build's review, same source): a window that
  has not drawn the map prices a move at nothing (`token.mjs`, `if ( this.rendered ) ... else waypoint.cost = 0`),
  and Foundry prices a climbed or crawled yard double (`config.mjs`, `costMultiplier: 2`) on top of the system's
  own halving. The distance of each leg is always measured.
- **A refused pre-move does not refuse an undo** (PC step 1, 2026-12-17): `preMoveToken` returning false only takes
  the place out of the update; an undo's rewritten `_movementHistory` still goes through, so the yards would come
  back with the token left standing. A late undo is refused in `preUpdateToken` (`options.isUndo`), whole.
- **The WFRP4e system halves a Stunned actor's Movement itself** (its Stunned effect, "Half Movement",
  `move.value /= 2`). `npc.js` `actorFacts` read that halved value and `allowance()` halved again: a Stunned fighter,
  NPC or PC, got a quarter (PC step 1: Move 3, 3 yd for 6). `actorFacts` now reads the Movement before that cut.
- A Turn starts only on a step FORWARD of the tracker (`combat.mjs` `#triggerTurnEvents`); a turn set back clears
  no path.

## Decisions

**A. What is held.** A move of a player character's token, or of a mount a PC is riding, when all of these hold:
a fight is running on that map (`isFight`, not the round counter outside a fight), the PC is on its tracker, the
map is a battle map (`stack.js` `battleMap`: never a travel map, a town map or the GM screen), and the move is
made by a player's login (any method: a drag, the arrow keys, a practice stand-in's move). A fallen PC is the
DM's NPC and is not held here.

**B. The Gamemaster's hand (Q2, recommended).** A Gamemaster window is never held, with one exception: the PC
played from that window (`party.js` `gmPC`, Gundrik today) is held there when it is moved by hand (a drag or the
arrow keys). The hidden Claude login is never held (code and build tests move tokens there; #110's guard already
refuses the DM's tools on a PC token).

**C. The limit.** `allowance()` of the mover: Run yards; a crawl when Prone or at 0 Wounds; half when Stunned;
nothing when Unconscious, Surprised or Entangled. By the movement action the player has picked, as the system's
ruler does: climb and swim half (swim whole for Amphibious), crawl half Movement, fly the Flight rating. Plus any
yards the DM gave this Round (decision F). **Yards are weighed by length and movement action, never by Foundry's
cost:** each leg of the Round's path takes the share of the Round its own action gives it (8 yd walked of a Run
of 16 is half the Round, and so is 4 yd climbed); a displacement (a shove by an effect) takes none. Difficult
ground has no rule in this kit and is not counted. **A mounted PC (Q3, recommended)** is held to the mount's allowance,
whichever of the two tokens its player drags.

**D. The count is the Round's (Q1, recommended).** A fighter's path is cleared only when its OWN Turn starts
(the override of `_clearMovementHistoryOnStartTurn`, for fights only). So the yards a PC moves off its Turn (a
shove, a step back) come out of the same allowance, and a new one starts with its next Turn. The count is
Foundry's own history: it survives a reload, every window reads the same number, and an undo gives the yards
back. With the override the system's ruler shows the whole Round's path and its red part is the part that is
refused. Before a PC's first Turn of a fight the count runs from the fight's start. NPCs' paths are kept the same
way; nothing reads them but the ruler. When the round counter is taken over by a fight, every path is cleared
once, so the fight's count starts from nothing. **An undo stays what it was:** a player's undo is good only for
a move made since the tracker last stepped (as when Foundry cleared every path at every step); later it is refused
with "<PC>'s move stands: the fight has moved on since it was made." A Gamemaster's undo is never refused.

**E. At the limit.** The whole move is refused (Goal 3) and only that player sees one line:
"That is too far: <PC> has 6 yd of movement left this Round (10 of 16 yd moved)." or "<PC> can move no farther
this Round (16 of 16 yd moved)." or "<PC> cannot move this Turn (Entangled)." The DM is told nothing: it is no
event in the story.

**F. More yards, and a fresh count: one Do line.**
`> Do: yards <PC>, sprint <SL>` adds Run + SL (code reads Run off the sheet, the DM gives the SL of the Athletics
Test), `> Do: yards <PC>, +<N>` adds N (a spell, a shove the DM rules), `> Do: yards <PC>, again` starts the
count again (a put-back, a move the DM rules did not happen). Extra yards last until that PC's next Turn starts.
Refused outside a fight and for a token that is not a PC's. The word is `yards` because the `> Move:` line's form
is already `move`.

**G. What does not change.** NPCs (the Scene Maker already holds them). The digest lines for the DM: a PC out of
a foe's reach while Engaged, and "has moved N yd" (now only reachable by Dustin's own hand; `npc.js` `pcMoved`
adds the yards the DM gave, so a sprint is not told as "past their Run"). The taken-square
refusal (#106) and the #110 guard run beside this one; any of the three can refuse a move.

**H. Queue (Q4, recommended).** Coded now on `claude/project-thread-nakcc3`; the PC step takes the next free
slot, on Dustin's yes.

## Out of scope

- Leaving a foe's reach while Engaged (Disengage, Flee): still the DM's to settle from the digest line.
- Mounted fights (#111 Build 2 owns them); here a ridden mount only lends its allowance.
- Stopping a drag at the last square in reach (it would pick the PC's square).
- Telling the DM or the practice report about a refusal.
- Vehicles.

## What it touches

- New `dm-kit/voice/foundry-module/malus-narrator/move-limit-engine.js` (pure) and `move-limit.js` (the glue:
  the override, `preMoveToken`, the Do line's work, `globalThis.MalusMoveLimit`), started from `narrator.js`.
- `do.js` (form `yards`), `panel/do_lines.py` (the line's parser), `practice.js` (a stand-in's refused move says
  why), `npc.js` (`pcMoved`: the yards the DM gave).
- The guide: one row in the Do lines table. `guide/fights/npc-turns.md`: the PC bullet. `dm-kit/players-guide.md`:
  one line.
- Tests: `tools/test/move-limit.test.mjs`, `panel/test_do_lines.py`; PC test
  `dm-kit/build-test/move-limit/test-move-limit.mjs`.

## How to check it worked

In the cloud: the node tests and the panel tests pass; `node --check` on each changed script.

In the PC step (hidden Claude login, a binned test scene, world backup first, no music), `test-move-limit.mjs`:

1. The override is in: after a tracker step a PC's history from the step before is still there, and it is
   cleared when the PC's own Turn starts.
2. In a player's window (a practice or test player login), in a fight: a move inside Run goes through; a second
   that would pass Run is refused, the token has not moved, and the line names the yards left; a move of exactly
   what is left goes through; one more square is refused with "can move no farther".
3. Off its Turn the same PC is still held to what is left; when its Turn comes round the full allowance is back.
4. An undo gives the yards back; once the tracker has stepped on, a player's undo is refused.
5. `> Do: yards <PC>, sprint -2` lets it go Run - 2 farther; `, +4`; `, again` gives a fresh count; each refused
   outside a fight and for an NPC.
6. Stunned halves it; Entangled refuses any move with the Condition named; Prone holds it to the crawl.
7. Out of a fight the same player moves any distance, and the Do line is refused.
8. A Gamemaster's window: the hidden login is never held; the table's window is asked (`MalusMoveLimit.ask`, as
   #110's test asks its guard) and holds only the PC played from it, by a drag, never a tool's move.

Proved by the unit tests only (`tools/test/move-limit.test.mjs`): a travel map is never held; a mounted PC is held
to the mount's Run (its real test rides with mounts #111's PC test, whose Build 1 is still waiting for its own).

Not provable by the test: a real mouse drag and the ruler's colours (green to Walk, yellow to Run, red past it,
now over the whole Round's path) in a player's window and in Dustin's own Gamemaster window: his look at the next
sandbox night.
