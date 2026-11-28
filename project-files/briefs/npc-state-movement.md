# Build brief: NPCs have a state and really move

Design thread: "Give NPCs a state and real movement", 2026-11-20 (Fable, xhigh effort). Build on
Opus, in the repo (workflow rule 8), then the PC step.
Status: **READY TO BUILD.** Both rounds are answered by Dustin, 2026-11-20 ("recc" to all
sixteen). Two builds; Build 1's PC step needs Foundry open and no player in the game. Spec
issue: #24 on the repo.
Order (Dustin's Q9, and agreed with the usage thread): token placement Build 1
(`token-placement.md`) first, then `fights-by-code.md`, then this. Where this brief says "if
that build is not in", it means the fight engine only; token placement Build 1 is a must.

## Goal

Dustin's playtest notes, 2026-11-20 (three players in the sandbox): "NPCs need a 'state' and a way
for Claude to track what they're currently doing and their next logical actions within the rules
of the game. They need to be actually moved in game, not just teleported."

Every NPC on a map has a state the DM cannot lose: where they are, what they are doing, what they
do next. The DM still decides what an NPC does; code remembers it and works out what the rules
allow. When an NPC moves, its token walks there by a real route, players see it go, and in a
fight it goes no further than the book lets it. Generic: nothing here knows a campaign, an
adventure, a map or a PC.

## What went wrong on 2026-11-20 (read from `dm-kit/sandbox/findings/2026-11-20.md`, #14 to #20)

- The DM put "Toll-keeper's cousin 1" and "2" on the map mid-fight with `manage-actors`. They
  appeared out of nothing, in view.
- It sent them with `move-token` in a straight line. Foundry v14 cuts a scripted move at the first
  wall: both stopped 37% and 36% of the way along their lines, at x = 6465 px. Every later
  `move-token` and `update-document` left them there ("stored the position 6465, 3247 instead of
  5400, 2850", "reading it back shows no change"). They stood at that wall for the rest of the
  fight while the DM's words carried on.
- Nothing told the DM, turn by turn, where each foe stood, whom it could reach or what it had
  said it would do. It kept that in its head, across 61 fight turns.
- The DM's guide still says "Move with `move-token`" and "Place NPC tokens first (`manage-actors`
  place)": raw coordinates, straight lines, no check.

## Decisions (Dustin, 2026-11-20; do not re-ask)

Round 1, "recc" to all nine (09:42 UTC):

- **Q1 What a state holds.** For every NPC on the map: where they are (read off the map by code),
  what they are doing now, what they do next and what would set it off. The DM writes "doing" and
  "next" in a few words. Code keeps them on the token and hands the list back when a conversation
  starts fresh, the map changes or a line changes.
- **Q2 Who picks the next action.** The DM picks, as roleplay. Code never acts for an NPC by
  itself. It remembers, and it works out what the rules allow.
- **Q3 A turn sheet in a fight.** Before each NPC's turn the DM is handed: Wounds, Conditions and
  what they stop, Advantage, who is in reach, how far it can Walk, Run or Charge and which PCs
  that reaches, and any creature trait that binds what it does.
- **Q4 NPC moves are held to the book in a fight** (Core p. 165). Code measures the walked route.
  A move that is too far stops where the yards run out. An NPC leaves a foe's reach only by
  Disengaging or Fleeing, whichever the DM names. No limit outside a fight. This REPLACES the
  line in `token-placement.md` that left "how far a foe may move in a Round" to the DM.
  (Design note: the book's test is being Engaged, p. 159, which is having traded a melee attack
  in the last Round, not standing near. Section 5 uses the book's test.)
- **Q5 How a walk looks.** A route round walls and furniture at a brisk pace, two or three seconds
  across a room. The NPC opens an unlocked door on its way and leaves it open. A locked door
  stops it unless the story gives it a key.
- **Q6 Arriving and leaving.** An NPC who arrives comes in through a door or the map's edge and
  walks to their place. One who leaves walks out and the token is put away, not deleted. A token
  appears on the spot only when the map first opens, where no PC can see it, or when something
  truly appears (a spell, a daemon).
- **Q7 Moving by themselves.** Only three routines, and only when the DM sets one on purpose:
  follow someone, walk a beat between spots, go somewhere at a set hour. No random wandering.
  All stop when a fight starts. Second build.
- **Q8 People who leave the map.** Anyone with a name keeps where they went and what they were
  doing. Crowds and nameless foes are forgotten.
- **Q9 Build order.** Token placement Build 1 first, then this on top of it.

Round 2, "recc" to all seven (09:59 UTC):

- **R2-1 Tripwires.** A "next" whose trigger code can see (a PC comes within so many yards, a PC
  enters a room, a door opens, the NPC is hurt) arms a hidden watch and wakes the DM when it
  happens. Any other trigger stays a note the DM reads.
- **R2-2 A player's token that goes too far in a fight** is never blocked or put back by code.
  The DM is told quietly and settles it in words.
- **R2-3 Groups.** A group that acts together shares one line. A member gets its own line the
  moment it does something different. In a fight every foe has its own turn sheet.
- **R2-4 What the table sees.** In a fight NPCs move one at a time in turn order, each finishing
  before the next starts. Outside a fight a group walks together. No ruler line, and the screen
  never pulls a player's view to the mover.
- **R2-5 Hirelings.** On a map a hireling follows its employer by itself until a player sends it
  somewhere or tells it to wait. In a fight it stops following. Second build.
- **R2-6 A stopgap now.** A short note in the DM's guide until the builds land. DONE by the
  design thread, text only: `dm-kit/CLAUDE.md`, "Using Foundry", the bullet "An NPC that moves
  must really get there". Build 1 takes it out (section 11).
- **R2-7 What ships first.** Build 1: the state and its hand-over, walking moves with doors,
  arriving and leaving, the fight limits, the turn sheet, the tripwires. Build 2: the three
  routines, hirelings following, remembering named people who left the map.

Rules that already stand and bind this build (not asked):

- A state is the DM's own note. No player ever sees it, Dustin included, like watches and
  offstage clocks (2026-11-17).
- The DM never moves, speaks or chooses for a player character. No action here moves a PC's token.
- Map tools never put NPCs on a map by themselves. This build decides how and where an NPC the
  DM named moves, never who is there.
- Words and map agree (2026-11-18).
- A book NPC does what the owned book says they do in that scene. "Doing" and "next" for a
  published character come from the book; the DM improvises only for incidental people.
- No book has a morale rule: foes break as their nature and the book have it (DM guide,
  "Fights"). The turn sheet shows the facts; it never decides that someone runs.
- Allies fighting NPCs get one line or one open roll, not a turn each.
- Usage counts (106 DM turns an hour on 2026-11-20): nothing here may add a tool call to a
  fight turn, and every line handed to the DM is short.

## Out of scope

- Code that chooses what an NPC does (tactics, targets, morale). Q2.
- Attacks, damage, Advantage sums and Conditions from a hit: `fights-by-code.md`.
- Named spots, roles, marks on maps, `check`: `token-placement.md`. This build uses them.
- Turning tokens to face their way (portraits). Mounted movement, vehicles, boats, swimming and
  climbing rates: the DM rules those in words and may `force` the token.
- Showing players anything of a state. A picture or name change when a stranger becomes known:
  `token-art-known.md`.
- Moving or blocking a player's token, for any reason.
- Deleting tokens. A leaver's token is put away (hidden and marked), never deleted.

## Design

### 1. The state record

On each NPC token, flag `flags.world.malusState` (GM-only by nature of token flags; never put in
a tooltip, a name or anything a player's client draws):

    { doing: "serving at the bar", next: "bars the door if a blade is drawn",
      when: { kind: "near", who: "pcs", within: 5 } | "words only",   // R2-1
      watch: "w12",            // the watch this trigger armed, if any
      group: "Bandit",         // tokens cast together share it (R2-3)
      since: <world time>,     // when doing was last set
      turn: { combat, round, moved, how, from: [x, y] },   // this Turn's movement, in a fight
      gone: { at: <world time>, by: "yard gate" } }        // put away after leaving

- Wounds, Conditions, Advantage, Movement and traits are NEVER copied into the flag. They are read
  live from the WFRP4e system each time.
- The place in words ("behind the bar, taproom") is worked out each time from the token's
  position by the token placement engine (`where`), never stored.
- A token with no flag has no state yet. That is allowed (a book scene's own tokens, tokens from
  before this build) and the hand-over says so.
- A group: tokens made by one `cast` entry with `count` over 1 get the same `group`. Setting the
  state of the group name sets every member that still carries it. Setting one member by its own
  name clears its `group`. The hand-over prints members with the same group, doing and next as
  one line ("Bandit 1 to 4: ...").

### 2. How the DM sets and changes a state

All three ride on things the DM already does. None adds a request.

- **At `cast`:** `cast {who: [{name, ..., doing?, next?, when?}]}`.
- **With a move:** `move {..., doing?, next?}` and the `then` part of a `> Move:` line set what
  they do on arrival.
- **A machine-read line in the reply,** for a change with no move:

      > NPC: Marta Holz, doing counting the takings; next goes up to bed at midnight
      > NPC: Bandit, doing lying in wait behind the wall; next rush whoever opens the gate; when the yard gate opens

  Grammar: `> NPC: <token name, name prefix or group>, doing <words>[; next <words>][; when <trigger>]`.
  `doing` alone keeps the old `next`; `next -` clears it.

`> NPC:` and `> Move:` lines hold secrets (a hidden foe's plan). They are never shown and never
spoken: they are cut wherever the DM's reply is put in front of players (the panel today,
Foundry's chat if `dm-in-chat.md` is built), the same way `> Table:` lines are.

### 3. Handing the state back to the DM

The table GM's client (new `malus-narrator/npc.js`) posts the players' scene's roster to the
bridge whenever it changes, at most once every two seconds: for each NPC token that is not put
away, its name, group, place in words, distance to the nearest PC, hidden or not, doing, next,
whether a watch is armed, and who changed it last (the DM's own line or tool, a routine, a
trigger, the GM's hand). New bridge endpoint `POST /roster` (per mode, like `/observe`).

The bridge puts a block in the DM's prompt, after the digest and before the NPC cards:

    [Who is here, from the DM Helper. Yours alone: never read out or shown.]
    - Marta Holz: behind the bar, taproom, 6 yd from Gundrik. Doing: serving. Next: bars the door if a blade is drawn (watched).
    - Bandit 1 to 3 (hidden): behind the yard wall, 14 yd from Miri. Doing: lying in wait. Next: rush whoever opens the gate (watched).
    - Wilma Rook: stable yard. No state yet.

- **The whole list:** on the first prompt of a conversation (so also after a refresh by
  `dm-fresh-conversations.md`), when the players' scene changes, after a `rebuild`, and when
  the DM calls `status` or `where` (both print doing and next beside each token).
- **Changed lines only,** riding with the next prompt: a line that changed by anything other
  than the DM's own hand in its last reply (a trigger fired, a routine moved someone, the GM's
  hand dragged a token to another room, a token was added or put away by someone else).
- **Never more than twelve lines;** nearest to the PCs first, then "(+N more: call status)".
- Tokens with no state are named once per visit to a scene, in one line, so the DM sets them.
- Each line is plain words, built by a pure function with tests. Target: under 160 characters.
- In the campaign's start-of-session reading (`campaign-memory-reading.md`, decision 4) this
  block counts toward the 10 KB share of "Foundry status answers".

### 4. Moving: one action, a real route

Token placement Build 1 gives `move {who, to, force?}`, the pure engine `placement.js` and its
`route`. This build changes and adds:

**The route** (`placement.js`):
- It returns the waypoints, the length in yards along the path, and the doors it passes.
- A closed, unlocked door is passable: the route goes through it and lists it. A locked door is a
  wall, unless the call says `key: true` (the story gives this NPC the key).
- Tokens hostile to the mover block the way. Others can be passed but not stood on.
- `fly: true` for a creature with the Flight trait (Core p. 339: it "ignores all intervening
  terrain, obstacles, or characters"): a straight line over fences, cliffs, furniture, props and
  people, up to its Flight rating in a fight. A wall that also blocks sight (a building's wall,
  a cave's rock) still stops it.
- A creature with the Ethereal trait (Core p. 339, "pass through solid objects") takes the
  straight line through everything.

**The walk** (new code in `scene-maker.js` `move`, used by everything below):
- `TokenDocument#move(waypoints, options)` with `method: "api"`, `showRuler: false`,
  `autoRotate: false`, and walls left ON in `constrainOptions` as a safety net: the route already
  avoids them, so a cut move means a bug and is reported, not hidden.
- Pace through `animation.movementSpeed`: walk 4 grid sizes a second (8 yards), run, charge and
  flee 8. A walk longer than six seconds is sped up to take six.
- The walk is split at each door on the way: walk to the door, set it open (`ds` open, everyone
  sees it and sight updates), walk on. The door stays open; `shut: true` closes it behind.
- The action waits for the movement's `finished` promise, reads the position back, and answers
  with where the token really is, in words, from the token placement engine: "Wilma Rook walked
  14 yd from the bar to the stable door, through the kitchen door (now open). She is by the
  stable door, 6 yd from Miri."
- A hidden token moves hidden. Nothing pans or pings any player's screen.
- A PC's token: refused, "players move their own tokens".
- No route: nothing moves and the answer names what is in the way (which door is locked, "walled
  off", "Gundrik stands in the only way through"). `force: true` puts the token there without a
  walk (a window climbed, a rope used); the answer says it did not walk and the DM tells it.

**Two ways to ask:**

| Way | Use |
|---|---|
| The tool: `move {who, to, how?, key?, shut?, force?, doing?, next?}` | When the DM needs the answer before it speaks: is there a way, where did they end up. Out of a fight mostly. |
| The line: `> Move: <who> to <place>[, walk \| run \| charge \| disengage \| flee \| fly][, with the key][, then <doing words>]` | In a fight, and for any plain move. No tool call. |

- `<place>` in a line is anything `at` takes in words: a spot, a room, an area, a way in, a door
  ("the kitchen door"), another token's name (it stops in reach of that token), `out` or
  `out by <way in>` to leave.
- A line that did what it said sends nothing back. A line that could not (stopped short, no
  route, refused) comes back to the DM as one "[Move]" note with the same words the tool would
  answer, so the DM corrects its story in the next beat.
- **Lines run in the order written, one at a time.** One reader walks a DM reply top to bottom
  and awaits each line before the next: `> Move:`, `> NPC:`, `> Combat:`, and `> Attack:` and
  `> Damage:` from `fights-by-code.md`. So `> Move: Bandit 2 to Gundrik, charge` has finished
  before `> Attack: Bandit 2 on Gundrik` is rolled, and both before `> Combat: next`. The reader
  is `combat.js`'s poller made general (`lines.js`); whichever of the two builds lands second
  joins it. A `> Move:` line runs the Scene Maker's `move` action on the table GM's client, so
  there is one implementation.

### 5. In a fight: the book's limits (Core p. 165)

New pure file `dm-kit/foundry/npc-rules.js` (in the deploy map, loaded by `scene-maker.js`, also
readable by the module through `globalThis.MalusNPC`). Plain data in, plain data out, tested with
`node --test`. It reads nothing itself; the caller hands it the live numbers.

- **Allowance.** Walk = 2 x Movement yards, Run = 4 x Movement (x 1.5 with the Stride trait,
  Core p. 342). Flight N: up to N yards flying. Conditions (Core pp. 167 to 169): Prone, the Move
  only stands them up or crawls half Movement in yards (at 0 Wounds, crawl only); Stunned, half
  movement and no Action; Entangled and Surprised, no Move; Unconscious, nothing; Broken, the
  Move and Action must be used to run away and hide.
- **This Turn's tally.** `malusState.turn` adds up the yards a token has moved since its turn
  began (reset when the tracker reaches it). Two moves in one Turn share the allowance.
- **What a move counts as.** With no `how`, the length decides: up to Walk is a walk, up to Run a
  run. Beyond Run the token walks the route as far as Run reaches and stops there; the answer
  says how many yards short and where it stands.
- **In reach.** Two tokens are in reach when the gap between their edges is one square (2 yards)
  or less and no wall lies between them. A foe is by disposition: hostile against friendly and
  PCs. Neutral tokens are nobody's foe.
- **Engaged, as the book has it (Core p. 159).** Two fighters are Engaged once one has attacked
  the other in melee, and stop being Engaged when a full Round passes with no attack either way.
  Standing beside a foe is not Engaged. The build keeps a record on the Combat (flag
  `world.malusEngaged`: for each pair, the Round of the last melee attack between them). It is
  written wherever a melee attack is resolved: by the fight engine of `fights-by-code.md` through
  one call, `MalusNPC.noteMelee(attacker, target, round)`, which covers `> Attack:` lines and
  players' own rolls; if that build is not in, by this build on the system's opposed-result hook
  (the probe names it). A pair counts as Engaged while the record is from this Round or the last
  one and the two are still in reach. The DM's ruling wins: the word `not engaged` on a line
  (`engaged: false` on the tool) overrides the record for that move.
- **Charge** (`how: "charge"`): the mover must not be Engaged; the target is a token; the token
  stops in reach of it. The answer says whether the +1 Advantage applies (the target was at
  least Movement yards away at the start and within Run). The tally keeps `how: "charge"` and
  the yards, and `MalusNPC.chargedThisTurn(token)` answers it, so the `> Attack:` line of
  `fights-by-code.md` gives the Advantage and nothing counts it twice.
- **Leaving while Engaged** (Core p. 165). A move that starts Engaged with a foe and ends out of
  that foe's reach needs a `how`:
  - `disengage`: allowed when the mover has more Advantage than every foe it is Engaged with.
    Its Advantage then drops to 0, set through the system (one hand on the number), and the move
    is an ordinary one: it may be a walk, a run or a charge at someone else
    (`disengage, charge`). With the Relentless talent (Core p. 142) it keeps Advantage equal to
    its level and may do this with less Advantage than its foes. With equal or less Advantage it
    is refused, with the rule: it must first win an Opposed Dodge/Melee Test as its Action.
  - `disengage, won`: it won that Test. The move goes ahead and Advantage is not touched (the
    won Test already gave +1).
  - `flee`: each foe it is Engaged with first gets +1 Advantage and one free attack, unopposed,
    at +20; a hit gives that foe +1 Advantage more and the fleer a Challenging Cool Test or
    Broken. Only then does the token run, up to its Run, directly away or to the place named,
    "assuming you still can". So the order of lines is the book's order:
    - The free attack comes first. A PC's is the player's own roll and choice, asked for with
      `> Test for <PC>: Attack on <token>, free` (the DM never rolls it). An NPC's is
      `> Attack: <NPC> on <token>, free`. The word `free` belongs to the fight engine: +1
      Advantage to the attacker, then unopposed at +20. If that engine has no `free` word when
      this build starts, this build adds it to both lines.
    - Then `> Move: <token> to <place>, flee`. Code checks that every foe it is Engaged with has
      a free attack on record this Turn. If one has not, nothing moves and the answer names
      whose attack comes first and the line to ask it with. `no free attack` on the line says a
      foe waived it or cannot strike: that foe still gets its +1 Advantage, given by the move.
    - After the blow the fleer moves only as far as the allowance above still gives it (knocked
      Prone: a crawl; Unconscious or Entangled: nowhere), and the answer says why.
  - No `how`: refused, with the options in one line.
- A creature larger than every foe it is Engaged with needs none of this (Core p. 341, Size:
  it "ignores the need to Disengage" and brushes smaller fighters aside). Other talents that
  change it (Step Aside) are the DM's to rule with `not engaged`.
- A Swarm ignores the Engaged rules when it moves (Core p. 342).
- Outside a fight none of this applies: the whole route is walked.
- Off the map's edge or out by a way in during a fight: the token is put away and taken off the
  tracker. A chase after it is `procedures/pursuit.md`, as now.

### 6. The turn sheet

A pure function in `npc-rules.js`, `turnSheet(facts)`, about 300 characters a foe. The fight
engine of `fights-by-code.md` calls it at the "Next: ..." end of its result line and in the
initiative message, for the NPC turns that come before the next PC's turn. If that build is not
in yet, `combat.js` adds it to its own notes the same way.

    Bandit 2: Wounds 9/12, Adv 1. Walk 8, Run 16 yd. Engaged with: nobody. Reaches: Gundrik 6 yd
    (walk, or charge for +1 Adv), Miri 14 (run or charge), Lambert 22 (not this Turn). Plan:
    goes for the smallest; gives up when alone.
    Wolf: Wounds 4/10, PAST HALF. Bestial: flees past half Wounds unless cornered or guarding
    young; defends only with Dodge. Prone: its Move only stands it up. Engaged with: Lambert.
    To leave Lambert: Disengage needs more Advantage (has 0, Lambert 1) or its Action; Fleeing
    gives Lambert +1 Advantage and a free attack at +20 first.

- Distances are route lengths from the engine, not straight lines.
- "Plan" is the token's `next`. Nothing is suggested by code.
- Traits printed, each with its rule in a few words and its page, only when the actor has it
  (read from the actor's trait items): Bestial, Territorial, Stupid, Skittish, Belligerent,
  Hungry, Frenzy, Hatred, Animosity, Afraid, Fear, Terror, Stride, Flight, Ethereal, Swarm,
  Trained, and Size when it is larger than a foe it is Engaged with. The
  short texts live in one table in `npc-rules.js`, in our own words with the Core page; a trait
  not in the table is named only.
- Conditions printed with what they stop this Turn (section 5).
- Allied NPCs (friendly disposition, a hireling) get no sheet: one line or one open roll, as the
  guide has it.

### 7. Arriving and leaving

- **Arriving:** `cast {who: [{..., from: "<way in, door or edge>"}]}` makes the token at that
  entrance and walks it to its place (`at` or its role's spot). A `> Move:` cannot make a token;
  arriving is always `cast`.
- **When `cast` may put a token straight on its spot:** the scene became the players' scene less
  than a minute ago or is being prepared (`go: false`); or no PC token has a clear line of sight
  to the spot (the engine's `unseen`); or the token is cast hidden; or the call says
  `appears: true` (a spell, a daemon, something that truly appears). Otherwise `cast` brings
  them in by the way in it was given, else the nearest way in, and the answer says so: "Wilma
  Rook came in by the yard gate and walked to the bar." The DM's words follow the answer.
- **Leaving:** `to: "out"` (optionally `by`) walks the token to that way in or the nearest edge.
  Then it is put away: hidden, `malusState.gone` set, taken off the combat tracker if on it.
  `where`, `status` and the roster leave put-away tokens out and count them in one line.
- **Coming back:** a `cast` of a name that has a put-away token on that scene brings the same
  token back in (Wounds, Conditions and look kept), by `from` or by the way it left.
- `rebuild` keeps its own rules. A put-away token that was not in the map's start is taken off
  and listed like any token added since.

### 8. Tripwires (R2-1)

`when` takes a small fixed set that maps onto the DM Helper's watches (`dm-helper.js` `watch`,
`watch.js`):

| In a line | Watch |
|---|---|
| `when a PC comes within 5 yards` (or `within 5 yards of <token>`) | `near` on this token (`los` when it says "sees") |
| `when someone enters the cellar` | `area` on that room, area or Region |
| `when the cellar door opens` | `door` |
| `when hurt`, `when below half Wounds`, `when at 0 Wounds` | `vital` on this token's own actor |
| `when <Condition>` (Broken, Prone ...) | `condition` |
| anything else | kept as words: "not watched, yours to notice" in the answer |

- The watch is made by code, marked as owned by the token, `once: true`, with the note
  "<NPC>'s next: <the next words>". It is removed when the state's `next` changes, the token is
  put away or the scene's watches are cleared.
- It trips as watches do today: an alert turn outside a fight (held during one). The alert names
  the NPC and repeats its `next`, so the DM acts on it.
- Unlinked tokens share an actor: a `vital` or `condition` trigger must watch the token's own
  synthetic actor, not the name. Check `watch.js` handles that; fix it there if not.

### 9. Players' tokens in a fight (R2-2)

Players move their own tokens and code never stops them. While a fight runs, `watch.js` adds two
facts to the digest, each once per PC per Turn:

    - Miri (Sable) has moved 22 yd this Turn. Her Walk is 8, Run 16.
    - Miri (Sable) moved out of Bandit 2's reach while Engaged with it (Advantage: Miri 0, Bandit 2 1).

The DM settles them in words by the rules (a Run, a Disengage, a Flee and the foe's free attack
with `> Attack: Bandit 2 on Miri, free`, or "put it back, please"). Nothing is refused, nothing
is moved.

### 10. Groups and what the table sees (R2-3, R2-4)

- In a fight, lines run one at a time (section 4), so NPCs move one after another in turn order.
- Outside a fight, a `move` naming a group walks the members together, each by its own route,
  spread on arrival as token placement does for groups.
- No ruler line is drawn for a walk (`showRuler: false`), and no client's view is panned or
  pinged to the mover (section 4). Players see the token go if their own token can see it.

### 11. The DM's instructions (`dm-kit/CLAUDE.md`, `dm-kit/sandbox/SANDBOX.md`)

Replace what token placement Build 1 wrote about `move` and add, in about 25 lines and no more:

- "Using Foundry": NPCs arrive with `cast ... from`, move with `move` or a `> Move:` line, leave
  with `out`. `manage-actors` (place), `move-token` and `update-document` on a token are the
  last resort after the Scene Maker has refused, and never in a fight. The stopgap note of R2-6
  comes out.
- A short section "NPCs: state and turns": every NPC you put on a map gets `doing` and `next`
  the moment you establish them; change the line when what they do changes; the block "Who is
  here" is your memory of the room, so describe from it. A book NPC's lines come from the book.
- "Combat": place with `cast`, never `manage-actors`. On each NPC turn read its turn sheet,
  choose as that NPC would (its plan, its card, its nature), write `> Move:` then `> Attack:`
  then `> Combat: next`. Say only what the sheet makes possible. A "[Move]" note means the token
  is not where your words put it: correct the words in the next beat.
- The two digest facts about a PC's movement and how to settle them.
- Machine-read lines list: `> Move:` and `> NPC:`, one example each.
- If `haiku-fights-and-help.md` is built: add "NPCs: state and turns" to the fight desk's
  section list in `panel\fight-config.json`.

### 12. The sandbox

`dm-kit/sandbox/test-card.json` gains lines: an NPC walks across the inn and through a door;
someone comes in by the gate and someone leaves; a foe charges; a foe tries to leave a fight.
The hub's people in `start.json` get `doing` and `next`.

## Build 2 (after Build 1 has passed its PC step)

- **Routines** (Q7), on the state as `routine`, set only by the DM:
  `> NPC: <who>, follows <token>` | `beat <spot>, <spot>[, ...]` | `at 23:00 to <spot>[, then <doing>]` | `stop`.
  New `malus-narrator/routines.js` on the table GM's client. Follow: when the followed token has
  stopped for a second, walk to within two yards of it by the route; never onto another scene.
  Beat: walk spot to spot with a pause at each, only while players are on that scene and the
  game is not paused. Timed step: when world time passes the hour (`pass`, or the calendar moved
  by hand), walk there if players are on the scene, else just be there. A fight on the scene
  stops every routine there; the roster then says "routine stopped by the fight" and the DM
  restarts what still makes sense. Routine moves are not digest news, except a timed step (one
  line).
- **Hirelings follow** (R2-5): `wages employ`, and a hireling brought onto a map with the party,
  set `follows <employer's token>`. A `> Move:` or a `doing` for that hireling ends it ("wait
  here"); `follows` starts it again.
- **People who left the map** (Q8): when a token with a name (tied to an NPC card through
  `flags.world.malusLook`, or a linked actor) is put away, its last doing, next, the place and
  the game time go into the "DM Helper" journal (flag `world.dmHelperPeople`; the sandbox twin
  for sandbox scenes). `status` lists them under "Away" with how long ago. A later `cast` of
  that name anywhere answers with the last known line. When a place is reopened after an hour
  or more of game time, each state in the roster shows its age ("set 2 days ago") so the DM
  sets it for the hour. New campaign: `people {op: "clear"}` joins the guide's reset list.

## What it touches

- New: `dm-kit/foundry/npc-rules.js`, `dm-kit/voice/foundry-module/malus-narrator/npc.js`,
  `.../lines.js` (unless `fights-by-code` made it), `tools/test/npc-rules.test.mjs`,
  `tools/test/npc-roster.test.mjs`, `dm-kit/build-test/npc-movement/`. Build 2:
  `.../routines.js` and its test.
- Changed: `dm-kit/foundry/placement.js` (route length, doors, blocking tokens, fly),
  `dm-kit/foundry/scene-maker.js` (`cast` from/doing/next/when and the on-the-spot rule, `move`
  walk and limits, `where`), `dm-kit/foundry/dm-helper.js` (`status` prints doing and next;
  owned watches; Build 2 `people`), `malus-narrator/combat.js` (the reader, the sheet in its
  notes), `watch.js` (roster post is NOT here, only the two PC facts and token-level vitals),
  `narrator.js` (imports), `panel.js` (cut `> Move:` and `> NPC:` lines), `dm-kit/panel/bridge.py`
  and `watch.py` (`/roster`, the block), `test_watch.py` or a new `test_roster.py`,
  `tools/deploy-map.json`, `dm-kit/CLAUDE.md`, `dm-kit/sandbox/SANDBOX.md`,
  `dm-kit/sandbox/test-card.json`, `dm-kit/sandbox/start/start.json`.
- In the Foundry world: nothing but token flags, door states and positions on scenes in play.
  The PC step's test scene is made and removed by its script.
- Other builds in these files: token placement Build 1 (`scene-maker.js`, `placement.js`),
  token art (`cast`), fights by code (`combat.js`, `panel.js`, the guide), DM in chat
  (`panel.js`, `bridge.py`), fresh conversations (`bridge.py`). They run one at a time; the
  coordinator has the order. Pull first and stay out of lines an open build is changing.

## How to check it worked

**A read-only probe first** (PC step, hidden login, a scratch scene; write what it finds into
this brief under "Choices made in the build" before any other code):

- `TokenDocument#move(waypoints, options)` on a gridless scene in v14.370: does it walk the
  waypoints, does `movement.finished` resolve true, what does `constrained` say.
- The 2026-11-20 failure replayed: a plain `update({x, y})` across a wall is cut at the wall.
- Whether `animation.movementSpeed` sets the pace as the API page says, and what every client
  sees when the hidden login starts the move.
- How the WFRP4e system stores Advantage, Movement, Size, the Stride, Flight and Ethereal traits,
  the Relentless talent and each Condition on a token's own actor.
- Which hook or chat-message data says "token A made a melee attack on token B" for an attack a
  player rolls from the sheet (for the Engaged record), if the fight engine is not in yet.

**In the cloud** (`node --test tools/test/*.test.mjs`, the panel tests, `node --check`, JSON
parses), on a made-up inn with a bar, a kitchen door, a locked store room, a yard and three PCs:

- Allowance for Movement 0 to 10, with Stride, with Flight, and under Prone, Stunned, Entangled,
  Surprised, Unconscious and Broken.
- A move of 6, 12 and 22 yards for Movement 4: walk, run, and stopped at 16 with "6 yd short".
  Two moves in one Turn share the allowance.
- Engaged: a pair with a melee attack this Round or last and still in reach is Engaged; one
  that only stands beside a foe is not; the record lapses after a full Round; `not engaged`
  overrides.
- Charge: the +1 Advantage only when the target began at least 4 yards away and within 16;
  refused when Engaged; `chargedThisTurn` true after it and false next Turn.
- Leaving while Engaged: refused with no `how`; `disengage` allowed only with more Advantage and
  sets it to 0 (Relentless 2 keeps 2 and passes with less); `disengage, charge` passes and
  counts as a charge; `disengage, won` leaves Advantage alone; `flee` is refused until every
  Engaged foe has a free attack on record or `no free attack` is written, then gives the waived
  foe its +1 Advantage; a larger creature leaves freely; a fleer at 0 Wounds does not move.
- The route goes through the closed kitchen door and lists it; the locked store room is "locked"
  and nothing moves; `key` passes; a hostile token in a doorway blocks, a neutral one does not.
- A flyer crosses the yard fence and not the inn wall; an Ethereal creature crosses both.
- The turn sheet for a fixture foe is under 320 characters and has every part; a Bestial wolf
  past half Wounds says so; a foe with no traits prints none.
- The `when` grammar: each row of the table in section 8, and an unknown trigger kept as words.
- The roster block: twelve-line cap, groups folded, changed-lines-only, nothing when nothing
  changed, the "no state yet" line once.
- `> Move:` and `> NPC:` lines are cut from shown and spoken text; the reader runs mixed lines
  in order.

**In the PC step** (docs/agents/pc-step.md; players out, world backup first), a script in
`dm-kit/build-test/npc-movement/` on a scene "zz Movement test" opened from `seven-rays-inn`:

- `cast` with `from`: the token is made at the gate and ends at the bar; read back by `where`.
- A `cast` in a PC copy's line of sight with no `from` comes in by a way in; one out of sight is
  placed on the spot; `appears: true` is placed on the spot.
- A walk through a closed door: the door is open afterwards, the token is past it, and the
  movement was not cut. A locked door: nothing moved. A 20-yard walk takes two to four seconds.
- A fight with two Core "Human" foes and the three PC copies: the sheet reaches the bridge
  (`POST /digest` peek); a move beyond Run stops at Run; a charge sets the flag; a foe beside a
  PC copy it has not fought walks away freely; after one melee attack between them the same
  move is refused, `flee` is refused until the free attack is on record, then it runs; a
  planted PC copy is exactly where it was at the end.
- `out`: the token is hidden, marked gone, off the tracker, and not deleted; `cast` again brings
  the same token id back.
- A tripwire: `when a PC comes within 5 yards` makes one watch; moving a PC copy there trips it
  and the bridge receives the alert with the NPC's `next`.
- The roster: the whole list after a scene change, one changed line after the GM's hand drags a
  token to another room, nothing after the DM's own `> NPC:` line.
- With the DM in the loop (the sandbox conversation, about 15 Sonnet turns): a short scene and
  six fight turns. The DM made no `move-token`, `manage-actors` place or `update-document` call;
  every NPC it spoke of moving has a token where `where` says; requests per fight turn in
  `usage.jsonl` (if `dm-fresh-conversations` is in) are no higher than before this build.
- `get-scene-image` of the test scene, looked at: nobody on a wall, the open door open.
- `--cleanup` removes the test scene after Dustin's OK, as in earlier builds.

Finished (workflow rule 5) when the PC step has passed, it is pushed, the reply says what was
checked, and project memory (`npc-state-movement-design.md`) says it is live.

## Facts looked up (so the build does not look again; verify on the PC)

- Foundry v14 API pages (foundryvtt.com/api/v14): constrain options `ignoreWalls` (default
  false), `maxDistance`, `maxCost`, `history`; movement options `method` (default "api"),
  `constrainOptions`, `autoRotate`, `showRuler`, `planned`, `animate`, `animation.movementSpeed`
  (grid sizes per second), `animation.duration`; waypoints `x`, `y` (top-left px), `action`,
  `checkpoint`; a token's movement data has `constrained`, `passed`, `pending`, `finished`
  (a promise, true when it completed), `animation.ended`; hook `moveToken`. The page for
  `findMovementPath` says nothing about gridless scenes, so the route stays our own.
- Core p. 165: a Turn is a Move and an Action; the Movement Table; Charging; Disengaging;
  Fleeing (the foe gains 1 Advantage and a free unopposed attack at +20; if hit, +1 Advantage
  more and a Challenging Cool Test or Broken; then up to Run directly away, "assuming you still
  can"); Running (the Action, Average Athletics, Run + SL yards more). Disengaging: with more
  Advantage, "drop your Advantage to 0" and move away without penalty, "perhaps choosing to
  Charge a new target"; otherwise the Action on an Opposed Dodge/Melee Test, +1 Advantage on a
  win and the Move as normal. p. 159: "Whenever you attack an opponent, or are attacked, in
  melee combat, you count as Engaged ... If you don't attack each other for a full Round, you
  are no longer Engaged." p. 341, Size: a larger creature "ignores the need to Disengage".
  p. 142, Relentless: keeps Advantage equal to its level when Disengaging and may use Advantage
  to Disengage with less than its opponents. pp. 167 to 169: the Conditions above.
  pp. 338 to 343: the traits above. Territorial: fights to the death for its ground and "will
  not normally pursue enemies if they flee this area". Bestial: flees past half Wounds unless
  protecting young, cornered or Territorial, then Frenzy.
- Today's code: `cast` and `placeTokens` in `scene-maker.js` set only `flags.world.sceneMaker.placed`;
  `combat.js` reads `> Combat:` lines from the bridge's `/state` history on the table GM's
  client and answers through `/say` with `kind: "roll"` (one DM turn each); `watch.js` posts
  events to `/observe`; the bridge builds the prompt in `DM._compose` (digest, NPC cards).

## Choices made in the build (Build 1, 2026-11-26, thread "Build NPC state and movement")

Where the build went another way than the design above, and why. The probe's facts go here too once the PC step has
run it (`dm-kit/build-test/npc-movement/probe.mjs`).

- **The rules live in `dm-kit/voice/foundry-module/malus-narrator/npc-rules.js`**, not `dm-kit/foundry/`: npc.js,
  combat.js and the fight engine import it as a module file, and the Scene Maker reaches it through
  `globalThis.MalusNPC.rules`. Same pure code, one copy.
- **No `lines.js` reader.** Since this brief was written, Do lines (#56) gave the bridge a way to cut lines from a
  reply and run them in order on the table GM's window as one chore. `> NPC:` and `> Move:` ride on it
  (`do_lines.py` cuts them with the `> Do:` lines, forms `npc` and `move` in `do.js`, done by `npc.js` `runLine`), so
  they are cut from shown and spoken text by the same code that cuts Do lines, and a failed one comes back to the DM
  the same way (a `[Move]` note in the fail block). Order across the two readers: the bridge marks a reply whose
  chore holds `npc` or `move` lines with `doSeq`; `combat.js` (`> Combat:`) and the fight engine (`> Attack:`) wait
  on `MalusNPC.ran(doSeq)` (60 s at most) before they run that reply's lines.
- **The turn sheets reach the DM on the fight's start note and the fight engine's "Next:" line**, under their own
  head `[Turn sheets, from the DM Helper. Yours alone: ...]`, put last. Those notes sit in the panel's history, so
  `private.js` cuts everything from that head on for every login, GM logins too (whoever plays from the Gamemaster
  window is a player). Allied and neutral NPCs get none.
- **A token-owned tripwire** is a DM Helper watch with `owner: [token ids]` and, for `vital` and `condition`,
  `tokenId`: `watch.js` then matches only that token's own actor (an unlinked token's synthetic actor, or a linked
  token's actor), never every token sharing a stat block by name.
- **The DM's own walks** carry the update option `malusNpc: "dm"`: `watch.js` gives them to the bridge as the DM's own
  doing (left out of the digest, its watches stay armed, as a tool call's), and `npc.js` notes who moved each token
  for the roster's changed-lines rule.
- **`> Move:` arguments to the Scene Maker's `move`:** `{who, to, way?, walk | run | charge | disengage | flee | fly |
  won | noFree: true, key, shut, engaged?: false, doing?, line: true, by: "dm"}`; `way` is the route a line named
  ("out by the back door"). An answer that starts with "ok" is done; anything else goes back to the DM.

- **The walk** (Build 1's second half, on token placement's `move`): the Scene Maker's `move` hands each route to
  `MalusNPC.planMove` before anything moves, so a refusal ("stays where it is: ...") still means no token moved; a
  route past Run comes back cut there, with only the doors before the cut (`alongPath`); the pace goes in as
  `animation.movementSpeed` (`paceSpeed`) and the answer waits for the walk (at most six seconds of walking, `move()`
  itself answers at once). A group's walks run together; a `shut` or an `out` waits for its own walk first. A
  cut-short move is not "ok", so it comes back as a `[Move]` note. `afterMove` keeps the tally, sets Advantage after a
  Disengage, gives a waived free attack's +1 and sets `then`.
- **Fight limits hold for a token on the tracker only.** Anyone else in the room (the innkeeper during a brawl)
  walks as out of a fight.
- **Free attacks on record:** the fight engine's melee hook carries `free`; npc.js keeps `world.malusFree` on the
  Combat ({"attacker>target": the Turn}), and a flee checks it for the fleer's Turn.
- **Going out** walks to the way named, else the nearest of the map's ways in by route, else of its edges (an indoor
  map's edge can be inside a room, so edges come only when the map lists no way in). `force: true` with `out` puts it
  there and away. Put-away tokens are left out of the placement engine's tokens, `where`, `reveal` and the roster.
- **Walking in:** `cast` walks a visible newcomer in when the scene is the players' (`playersScene()`, not only the
  active one), the map has been theirs for a minute (`freshScene`: an activation or a player's view changing to it),
  a PC could see the spot (`clearSight`) and the call has no `appears: true` or `go: false`. A cast of a name that
  went out brings back up to `count` of those tokens (by `label` or `as` when given, numbered ones too), and makes
  new ones for the rest.
- **A state write clears what it drops:** Foundry merges a flag's object into the stored one, so `writeState` writes
  each dropped key as null.
- **The bridge waits longer for walks:** a do chore waits its `wait_seconds` plus 10 s for each `> Move:` line (40 s
  more at most, `do_lines.job_wait`); `combat.js` and the fight engine wait up to 60 s on `ran(doSeq)`.
- **Not in Build 1:** a flyer's straight route over fences and an Ethereal creature's route through walls (the route
  has no `fly` yet: the DM uses `force: true` and says so); `fly` sets only the pace and the Flight allowance.

### What the probe found on the PC (2026-11-26, runs at 3185201 and a0ea6f6, Foundry 14.370, wfrp4e 10.1.2)

- **`TokenDocument#move(waypoints, options)` walks a gridless scene.** Waypoints are the token's top-left in px.
  It returns `true` when the walk completed and `false` when it was stopped; `movement.finished` resolves the same
  way; `movement.state` is "completed" or "stopped"; `movement.constrained` is true when a wall cut it. Three
  waypoints round a wall were all walked (52 yd).
- **Walls stop a token by its centre point:** a 1-square token sent across the wall at x 1500 stopped with its
  top-left at 1449 (centre 1499). A move whose end puts the centre on the wall line is "constrained" by 1 px. So a
  route's end points must sit clear of walls by more than a pixel.
- **A closed door stops `move()`, an open door lets it through.** `constrainOptions: {ignoreWalls: true}` goes
  through a solid wall.
- **A plain `update({x, y})` is cut at the first wall too** (v14 runs it as a movement): the 2026-11-20 failure
  replayed. So `force: true` ("put there without walking") and a "finish by a plain move" fallback do NOT cross
  walls with a plain update; they need `move(..., {constrainOptions: {ignoreWalls: true}})`.
- **Pace: `animation.movementSpeed` is grid sizes a second.** 20 yd (10 squares) took 2.5 s at 4 and 1.25 s at 8;
  the call itself returns in about 20 ms, the walk is awaited by `movement.finished` or the token object's
  `movementAnimationPromise`.
- **A custom option rides through:** `malusNpc` given to `move()` arrives in the `updateToken` hook's options and
  the `moveToken` hook's operation. `measureMovementPath` measures gridless paths in yards (1000 px = 20).
  `CONFIG.Canvas.polygonBackends.move.testCollision` sees the solid wall and the closed door.
- **An unlinked token's own actor:** `updateActor` and `createActiveEffect` fire with `actor.token.id` the token's
  id and `isToken` true; `addCondition("prone")` and `hasCondition` work on it.
- **WFRP4e on an actor:** `system.details.move` holds `{value, walk, run}` with Stride already in (a Boar: 4, 8,
  24); `system.status.advantage.value` (max 10); `system.details.size.value` is a code (tiny, ltl, sml, avg, lrg,
  enor, mnst); traits are items with `system.disabled` (a disabled trait does nothing: the Snake's Swarm, the
  Ghoul's Bestial) and their rating in the specification (Flight 80, Size "Large"); Relentless is a talent with
  `advances.value`. Condition ids: bleeding, poisoned, ablaze, deafened, stunned, entangled, fatigued, blinded,
  broken, prone, surprised, unconscious, grappling, engaged, dead.
- Not yet seen: a hidden token's walk (the first run's step started on the wrong side of a wall; fixed in the probe,
  checked again in the PC test).

### The PC step (Build 1, 2026-11-26/27): PASSED at d7d5cf2

`node dm-kit/build-test/npc-movement/test-movement.mjs`, run 4 at d7d5cf2: every check passed (exit 0, no FAIL),
and the picture shows nobody on a wall. It checked arrivals walking in by a way in, doors opened on the way (and a
locked one held without the key), a `> Move:` line through the bridge's POST /do, the fight limits (Walk, Run, a
charge's Advantage, Disengage, a flee cut at its Run with the free attack on record), going out and coming back by
`cast`, and a token-owned tripwire. Runs 1 to 3 found and fixed: walks read before they had finished (the Scene
Maker now waits on the token's position), leftover test tokens (setup clears them), and the watch ignoring the
Claude login's plant (the test sets `world.dmHelperWatchTest` for it). The test scene "zz Movement test" is kept
until Dustin says to bin it (`--cleanup`). World backups: `Backups\malus-world-change`.

- **Open, not blocking:** the bridge's `> Move:` line, run on Dustin's Gamemaster window, answered "moved 60.3 yards"
  in runs 3 and 4, by the long way round through the yard door. "moved" means `move()` came back stopped and the
  walk was finished by a plain move. The token ended where it should; why the walk stopped, and the long route, are
  worth a look in Build 2.

## Choices made in the build (Build 2, 2026-11-27, thread "NPC state and movement Build 2")

- **Routines live on the state as `routine`**, set only by the DM's `> NPC:` line (`npc-rules.js` `parseRoutine`):
  `follows <token>` (stored as the token's id, a PC found by its first name), `beat <spot>, <spot>[, ...]`,
  `at HH:MM to <place>[, then <doing>]` or `at HH:MM out[ by <way in>]` (stored with `due`, the world time of the
  next such hour), `stop`. A part that cannot be read (one spot, "at dusk") fails the line with why and sets nothing.
  The DM's own `doing` (no routine in the same line) or `> Move:` ends a follow or a beat, never a timed step.
- **`routines.js` on the table GM's window**, a look every half second (clock.js timers): a fight stops every routine
  on its map first (the routine goes, `stopped` keeps its words for the roster, by "fight"); timed steps due on maps
  of the space whose date is up (never mid-swap), also on `updateWorldTime`; then, on the players' map only, with no
  fight there and the game not paused, follows and beats. **Follow and beat walk on the players' map only** (a map
  nobody looks at has nobody to follow) and **follow waits while paused** as a beat does. A follower walks once its
  target has stood still a second and is more than two yards off, to the Scene Maker's `{near: <id>}` (placement now
  takes a token's id there), and not again until the target moves. One walk at a time per token.
- **A timed step is once**: a walk with players on the map, else `force: true`; a walk that fails is put there with
  why. It is spent once it went. Its one digest line goes by `DMHelperWatch.say`:
  `Timed step (23:00): <name> went to <place>; doing <then>.`
- **A failed routine walk is tried again** (review fix): a follow, a beat's spot or a timed step that the Scene
  Maker refuses (a door shut for a moment, no Scene Maker macro yet after F5) goes again 15 s later. A beat's spot
  or a timed step that fails three times running is given up, and the DM's digest says so once.
- **PC step fixes (2026-11-28):** a follow walk that failed keeps no old "walked to here" (it could be where the
  target goes back to, and the follower then never walked again: run 2 and 3's "and back in"); a walk of ours that
  has not answered in 60 s frees its token. The table window's health report carries the routines' last eight walks
  with the Scene Maker's answer to each (`routineWalks`, GET /health).
- **Run 4 (2026-11-28, at b5d8302):** the Gamemaster window reported `npcWalks` but not `routineWalks`, which the same
  push added: after its reload it most likely ran older module files, kept by its browser. So: `routines.js` and the
  health report carry a stamp (`BUILD`, `code` with the page), and the PC test stops before it changes anything when a
  window runs older files than the ones on disk, printing how Foundry serves them (Cache-Control). A reload by
  reload-gm.mjs (reload.js) and the test's own reload of the hidden login first fetch the module's files again past
  the browser's cache (`cache: "reload"`). A follow walk that failed waits out its 15 s only while its target still
  stands where the walk was going; once the target stands still somewhere new it walks at once. The health report
  also lists the routine walks under way and for how long (`routineBusy`).
- **Run 5 (2026-11-28, at 8d05179): PASSED**, every check of `test-routines.mjs` (the follower back in from 18 yd to
  2 yd in 10.9 s; the beat's arrivals 24.6 s and 23.9 s apart; the timed step 2.1 yd from its spot), with
  `test-movement.mjs`'s full pass at 5ba3452 the same night. Both windows ran the files on disk (the stamps matched).
  Foundry serves the module's files with `Cache-Control: no-cache` and an ETag, so a browser asks again on every
  load: a kept old copy is unlikely to have been run 4's cause after all, and what changed the follow back in was
  most likely the retry that no longer waits once its target has moved on. The stamps check stays in the test.
- **A new routine keeps nothing of the old one's** (review fix): Foundry merges a flag update, so `writeState`
  removes the old routine's extra keys with `-=` keys. A hireling told to follow its employer drops any routine of
  its own; a `> Move:` to its employer leaves it following. `follows The Ferryman` finds "The Ferryman". A timed
  step part is `at <time> to|out` (a name with ", at 3 yards" in it is not one).
- **Routine walks are the Scene Maker's `move` with `by: "routine"`**: `watch.js` stamps them by the DM Helper with
  `routine: true` and posts one only when it trips a watch; `watch.py` leaves them out of the digest's lines;
  `roster.py` counts "routine" like "dm" (no news) and "fight" as news.
- **A hireling's following is computed, never stored** (`npc.js` `routineOf`): an employed hireling (the wage ledger,
  by its linked actor, else by name) on a map with its employer's token follows it, unless `stay`. `stay` is set by a
  `> Move:` (not one to its employer) or a `doing` of the DM's outside a fight, and by `stop`; `follows <employer>` clears it. In a fight it only
  waits (no stop note): it follows again after. `wages employ` says so in its answer.
- **`> Move:` lines answer quietly**: the Scene Maker's `move` with `quiet` answers "ok", or "ok: " with only the facts
  the DM must know (Advantage moved, a spot the map lacked), never the walk itself (Build 1 sent every walk's words to
  the DM's next prompt). A PC test asks for the words with `verbose`.
- **People who left** (`flags.world.dmHelperPeople` on the space's helper journal, newest first, 100 at most): a token
  tied to a card (`malusLook.card`) or linked to its own actor; `{key, name, card?, actorId?, scene, place, way,
  doing, next, at}`. `cast` answers `Last known: ...` for the same token or a new one of that card and takes the
  record off. `status` prints "Away" (newest 8); DM Helper `people {op: list | forget {name} | clear}`.
- **Age:** a roster line whose state was set over an hour of game time ago ends `Set 2 days ago.` (`since`).
- **The open note of Build 1:** `walkToken` now waits up to 3 s for a walk of that token still playing on that window
  before `move()`, and notes every walk (`MalusNPC.noteWalk`: what `move()` answered, the movement's state and
  `constrained`, the wait, whether the token is drawn there, whether a plain move finished it). The table window's
  health report carries the last eight (`npcWalks`, GET /health), so the PC test prints why a walk stopped. A likely
  cause of the long way round: the inn map's walls sat 64 px off the picture (token placement Build 1's `shift`), so
  furniture marks and walls disagreed; token placement Build 2 drops that shift.
- **Found and fixed:** Build 1's roster post called `MalusHand.playersScene()` with no arguments, which threw, so no
  "Who is here" block ever reached the bridge live (the PC test read `rosterOf` directly). `npc.js`
  `playersSceneNow()` passes the users and scenes; the bridge has GET /roster to peek at the last post.
- **The PC test** is `dm-kit/build-test/npc-movement/test-routines.mjs`, run after `test-movement.mjs` on the same
  test scene: follow, a beat and a pause, a hireling following and waiting, a fight's stop, a timed step through a
  5-minute pass, out and the last known line, a `> Move:` through the bridge, the walk notes and the roster at the
  bridge.
