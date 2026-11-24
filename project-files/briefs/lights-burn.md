# Brief: lights that burn down

Status: BUILT, PC step PASSED 2026-11-23 at 6dffe6b (52 checks, thread "start 51"); live. The PC step's book search
replaced decision 2's 15 yards with the Dwarf Bundle's 20 (see decision 2). Not tested: the In view block from a
player's own screen (needs a player login).
Was: READY TO BUILD. Dustin answered "recc" to all seven round 1 questions (2026-11-23,
12:59 AM ET) and to all five round 2 questions (1:02 AM ET), so every answer under "Decisions" is
his decision: do not re-ask. Spec issue: #51.
Thread: "Design lights that burn down" (design, Fable, 2026-11-23).
Asked by Dustin 2026-11-23: "start lights that burn" (idea 11 of the list offered 2026-11-21:
"Torches and lanterns run on the game clock and go dark when spent, where the books give a burn
time").
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).

## Goal

A light someone carries has a length of time in it. It burns while the game clock moves, the
flame gutters on the map when it is nearly spent, and at the end it goes dark on the map by itself
and the DM tells it. Fuel is the real thing on the character's sheet: a flask of oil, a candle, a
torch. Generic: nothing in the code knows a campaign, a place, a PC or a player.

## What the books say

All 19 books in `/mnt/project-files/wfrp-library/text/` were searched on 2026-11-23.

| Fact | Where |
| --- | --- |
| Lamp Oil: "enough fuel for 4 hours of standard use, or 8 hours of low flame equivalent to a candle" | Core p. 309 |
| "One vial of oil keeps a lantern burning for 4 hours at full brightness, or 8 hours with the strength of a candle. Make sure you keep note of how many vials of oil the Characters take and how much they consume." | Horned Rat Companion p. 98 |
| Candle lights 10 yards; Lantern 20; Storm Lantern 20, or 30 "when targeted" in a 90 degree arc, or "darkened altogether", and its shutters keep wind off the flame; Davrich Lamp "the light of a candle" | Core p. 309 (prices p. 308) |
| Light (petty spell): lasts Willpower minutes, "roughly equivalent to a torch", may be raised to a lantern's light or lowered to a candle's on an Average (+20) Channelling Test | Core p. 241 |
| Night Vision: +20 yards per level to "the effective illumination distance of any light sources" | Core p. 141 |
| Close combat in darkness Hard (-20); shooting in darkness Very Hard (-30) | Core p. 161 |
| Match 1 round, candle 2 hours, lamp 4 hours, torch 1 hour, lantern 4 hours, camp fire "varies" | 2e Core p. 117 (older edition) |

Where the 4e books are silent:

- A candle has no burn time.
- There is no torch in the 4e trappings list at all: no price, no distance, no time. Torches are
  named only in the Light spell. (The PC step's search of the Foundry-only modules, 2026-11-23, found
  one in the Dwarf Bundle: see decision 2.)
- Camp fires, hearths, braziers and lamps fixed to a wall have no time.
- Nothing says when wind, rain or water puts a flame out (only the storm lantern's shutters are
  mentioned), what is needed to strike a light, or how long searching a room takes.

Not searched: the full text of the Foundry-only modules (Enemy in Shadows, Winds of Magic, the
Dwarf bundle, Tribes and Tribulations, Sea of Claws, Imperial Zoo) is on the PC only. Their
digests in `dm-kit/digests/` say nothing about lights. The build's PC step searches them (see
"How to check it worked", step 1) before anything goes live; a book number found there replaces a
table rule below, and the thread tells Dustin.

## What is already there (so nothing is built twice)

- **The DM can already set a carried light.** Scene Maker `light {who, source, aimed?}`
  (`dm-kit/foundry/scene-maker.js`, `CARRIED` and `carriedLight`) puts a candle (10 yards),
  lantern (20), storm lantern (20, or 30 aimed), torch (20) or Davrich lamp (10) on a token.
  It keeps no time, reads no sheet, and the light does not follow the carrier to the next map
  (a new map's token comes from the actor's prototype).
- **The guide already says who decides.** "Underground places are dark at every hour. Before
  anyone walks in, ask each player what their character carries for light, then `light` it. Never
  pick a light for a PC." (`dm-kit/CLAUDE.md`).
- **Game time moves two ways.** The DM Helper's `pass {days, hours, minutes}` moves it and answers
  with what happened (offstage clock steps, wage lines). A hand on the calendar is caught by
  `upkeep.js` on the table GM's window and its lines reach the DM in the next digest. Fights do
  not move the clock.
- **Map fires are the DM's.** `dress {op: "douse" | "light"}` and Ninjo's `update-canvas-elements`
  put a hearth, campfire, brazier or table candle out and light it again.
- **The DM is told what each player's screen shows.** The "In view" block (`inview.js`, `view.js`)
  is made from the sender's own Foundry screen, so when a light dies the block already stops
  listing what fell into the dark.
- **Two spaces share one world clock.** The campaign and the sandbox each have their own date
  (`space.js`); the clock belongs to the space of the active scene and "jumps" between them.

## Decisions

Round 1. Dustin, 2026-11-23, 12:59 AM ET: "recc" to all seven.

1. **Candles and torches burn by the 2e Core's numbers, as a labelled table rule:** a candle 2
   hours, a torch 1 hour (2e Core p. 117). 4e gives neither a time. (Other choices: they never
   burn out; numbers of Dustin's own.)
2. **A torch lights 15 yards, a labelled table rule.** 4e has no number; the Light spell (Core
   p. 241) puts a torch between a candle (10) and a lantern (20). The tool's 20 yards today is
   changed. **Replaced by a book number, 2026-11-23 (the PC step's search, as this brief says):**
   the Dwarf Bundle has a Torch item at 20 yards, and its Lighting table (Steel and Fire) and its
   underground lighting table (Adventuring Underground) give "Lantern/Torch" 20 yards. A torch
   lights 20, and the Light spell, "roughly equivalent to a torch", lights 20 too (10 as a
   candle's).
3. **Only carried lights burn down:** a PC's, a hireling's, an NPC's the DM has given one. Fires,
   hearths and lamps that are part of a map stay as now, lit and doused by the DM from the story.
4. **Fuel is what is on the sheet.** A PC or a hireling can only light what their sheet holds, and
   a fresh candle, a fresh torch or a lantern refill takes one off the sheet, with a chat line
   saying so. It acts only after the player has said their character lights it. (Other choice: the
   tool only keeps time and the DM asks the player to cross it off.)
5. **The DM moves time by feel in a dark place.** Lights burn only when the game clock moves. The
   DM passes time as the party searches, rests, picks a lock or fights, and is shown every burning
   light and its time left on each turn. No fixed "minutes per room" table. (Other choices: a
   fixed table rule; real time while a light is lit.)
6. **Low, then out.** With about 15 minutes left the flame flickers and shrinks on the map and the
   DM says so in the story. At zero the light goes dark on the map at once and the DM tells it.
   Players get a chat line with a light's time when it is lit or refilled, and no meter after
   that.
7. **The Light spell and other timed magic lights are included.** The DM sets the light with its
   minutes and it ends by itself.

Round 2. Dustin, 2026-11-23, 1:02 AM ET: "recc" to all five.

8. **A lantern that has never been lit starts with one fill in it,** 4 hours. Every refill after
   that is a Lamp Oil off the sheet. Several careers start with a lantern and no oil. (Not chosen:
   it starts empty.)
9. **A Davrich lamp burns 8 hours a flask.** A reading, not a line in the book: its light is "the
   light of a candle" and a flask lasts 8 hours at "low flame equivalent to a candle" (Core
   p. 309). The tool's answers and the guide call it a reading.
10. **The DM asks before a long stretch.** Before it passes an hour or more, the DM asks who keeps
    a light burning, and never puts one out for a player. (Not chosen: the DM says nothing.)
11. **Wind, rain and water are the DM's judgement.** No dice rule. A flame that goes out keeps the
    fuel it had left.
12. **A light can be set down or dropped.** It stays on the map where it lies, keeps burning down
    and can be picked up again. Same build. (Not chosen: left out, handled in words.)

Settled earlier, not asked:

- The DM never picks a light for a PC and never lights, douses or refills one for a player
  (standing rule, 2026-11-14: the DM never acts for a player character).
- The tool is generic and campaign-neutral (design rule, 2026-11-17).
- Nothing is drawn or painted: the flame, its flicker and its dying use Foundry's own light
  animations (art rule, 2026-11-15).
- Only owned books; a number from no 4e book is labelled a table rule in the tool's answers and
  the guide (standing rule, 2026-11-17; the late-pay rule of 2026-11-17 set the pattern).
- The DM hears of a light running low or out the quiet way: in the `pass` answer when it moved the
  time, in the digest when a hand did. No alert turn (awareness decision D1, 2026-11-17).

## The burn table

| Source | Lights (yards) | Burns | Uses up | From |
| --- | --- | --- | --- | --- |
| Candle | 10 | 2 hours | one candle | Core p. 309; time is a table rule (2e Core p. 117) |
| Torch | 20 | 1 hour | one torch | the Dwarf Bundle (Steel and Fire: Lighting) for the distance; time a table rule (2e Core p. 117) |
| Lantern | 20; turned low 10 | 4 hours a flask; turned low 8 | Lamp Oil | Core p. 309 |
| Storm Lantern | 20; aimed 30 in a 90 degree arc; shut: none | as a lantern, shut or not | Lamp Oil | Core p. 309 |
| Davrich Lamp | 10 | 8 hours a flask (a reading, decision 9) | Lamp Oil | Core p. 309 |
| Light spell | 20, a torch's; 10 if the caster made it a candle's | the minutes the DM gives (the caster's Willpower) | nothing | Core p. 241 |

A light's time is kept in seconds of fuel. Turning a lantern low halves the rate it burns, so
two hours of oil at a normal flame is four hours turned low, and back again. A lantern, storm
lantern or Davrich lamp the tool has never seen lit holds one full flask (decision 8); after that
its reservoir holds what is left, and a refill tops it up to a full 4 hours from one Lamp Oil.
The part of a flask that does not fit is lost, and the refill's answer says how much.

## How it works

**One state per carried light.** For a token linked to its actor (a PC, a hireling with its own
sheet) the state lives on the actor, so it follows the carrier from map to map; for an unlinked
NPC token it lives on the token. It holds the source, whether it is lit, the fuel left, how it is
set (normal, low, aimed, shut) and, while lit, the game time at which it runs out. Nothing ticks:
a lit light is spent when the world time reaches its end time, so every way of moving the clock
(the helper's `pass`, a hand on the calendar, a calendar clock running in real time) burns it the
same, once. A carrier has one lit light at a time, and what is left in each thing they have
used (a half-burnt candle, a torch put out early, a lantern's reservoir) is remembered beside it.

**A pure engine, tested with node.** `lights-engine.js` in the Malus Narrator module: the burn
table, lighting, putting out, refilling, turning low, the end time, "low" (15 minutes left, or a
quarter of the light's full time when that is less), and the lines for the DM. No Foundry call in
it. A second file (`lights.js`) reads and writes Foundry: the actor or token state, the token's
light, the sheet's items, the chat line, and one hook on the table GM's window for world time
moving and for a carrier's token being placed on a map.

**The DM's verb stays `light`.** Scene Maker `light` keeps its name and gains the rest:

| Call | Does |
| --- | --- |
| `light {who, source}` | Lights it. For a PC or hireling the sheet must hold the thing (a lantern and, if its reservoir is dry, a Lamp Oil; a candle; a torch). A fresh candle or torch, or a refill, comes off the sheet. Answers with the time it has. |
| `light {who, source: "none"}` | Puts it out. The fuel left is kept, and the same candle, torch or lantern lights again with that time. |
| `light {who, low: true \| false}` | Turns a lantern's flame low or back up (Core p. 309). |
| `light {who, aimed: true \| false}`, `light {who, shut: true \| false}` | A storm lantern's shutters: aimed, or dark while still burning. |
| `light {who, refill: true}` | Tops a lantern up from the carrier's Lamp Oil (`from: "<another PC>"` when that player has said they hand theirs over). |
| `light {who, source: "spell", minutes, as?: "candle" \| "lantern"}` | A Light spell or other timed magic light: no fuel, ends by itself. |
| `light {who, down: true}` | Sets the light down, or drops it, where the carrier stands. It becomes a light on the map with the same state and keeps burning down (decision 12). |
| `light {who, pick: true}` | Picks up a set-down light within reach (2 yards); it is carried again with the time it has left. |
| `light {op: "list"}` | Every carried and set-down light on the map: who or where, what, lit or out, time left. |

The exact argument names are the build's to settle; the table is what the DM must be able to do.
An NPC with no such items on a sheet is given a light without the sheet check (the DM has
established it in the story), and it burns down the same.

**A light set down.** It is a Foundry light on the map at the carrier's spot, flagged as a
set-down carried light, with the same state as it had in the hand. The engine settles it with the
rest: low, then out, wherever the party is. It is not part of a map's kept start, so `rebuild`
leaves it where it lies, as it leaves the players' tokens. The tool moves the light only: whose
sheet holds the lantern is the players' business, as any handed-over item is. Whether a dropped
lantern breaks or spills is the DM's judgement (no owned book has a rule); the DM puts it out
with the same call if it does.

**What the table sees.**

- Lighting, refilling: one chat line to everyone, for example "Lambert lights a lantern: about
  4 hours of oil. 1 Lamp Oil used, 2 left."
- Low: the token's light changes to a weaker, guttering animation and loses a quarter of its
  reach. No words from the tool; the DM says it in the story.
- Out: the token's light goes to nothing. Foundry darkens every screen that depended on it.
- No meter, bar or countdown anywhere a player can see.

**What the DM is told.**

- `pass` answers with a line for each light that turned low or ran out during the move, with the
  game time it happened, in date order with the clock and wage lines: "Lambert's lantern ran dry
  at 14:20, 25 minutes before now; the token is dark." A hand on the calendar sends the same
  lines to the next digest.
- Every turn that carries an "In view" block also carries one short line of the lit carried
  lights on that map and their time left ("Lights: Lambert lantern 3 h 10 min; Gundrik candle
  40 min, low"), so the DM remembers to move the time. `status` and `light {op: "list"}` say the
  same on request.
- Going back in time gives a still-burning light its time back and relights nothing that was
  spent (the helper's rule: going back undoes nothing).
- A `pass` of an hour or more made while a carried light is lit says so in its first line ("Lit
  through this: Lambert's lantern"), so a DM that forgot to ask (decision 10) sees it and can put
  it right with the player.

**The two spaces.** A light's end time is in its own space's date. The engine settles lights only
for the space the world clock belongs to, and never while `space.js` is jumping between the two
dates (the same guard `upkeep.js` uses).

**The guide.** `dm-kit/CLAUDE.md` gains a short section and the `light` row is rewritten: what
burns and for how long, each number's page, "table rule" or "reading"; that the DM passes time by
feel in a dark place; that it never lights, douses, refills, sets down or picks up for a player;
that before it passes an hour or more it asks who keeps a light burning (decision 10); that wind,
rain and water are its own judgement from the story and the weather, and a flame put out keeps its
fuel (decision 11); that a light going low or out is told in the story the turn the tool reports
it; that the darkness modifiers are Core p. 161.

## Out of scope

- Fires, hearths, braziers and lamps that are part of a map: no clock (decision 3).
- Any dice rule or automation for wind, rain or water putting a flame out (decision 11), for a
  dropped lantern breaking, or for what it takes to strike a light. The DM judges from the story.
- Moving a lantern, candle or torch from one sheet to another. Players hand items over
  themselves.
- Night Vision's extra 20 yards per level (Core p. 141). Foundry gives a light one reach for every
  viewer; the DM keeps saying in words what the dwarf or elf sees beyond the others.
- Prices and shopping. A torch has no 4e price; the DM prices one from similar items, as Core
  p. 308 tells the GM to.
- Any meter or countdown for players.
- A "minutes per room" table (decision 5).
- Changing how the WFRP4e system or Foundry handles vision.

## What it touches

| File | Change |
| --- | --- |
| `dm-kit/voice/foundry-module/malus-narrator/lights-engine.js` (new) | the pure engine and its lines |
| `dm-kit/voice/foundry-module/malus-narrator/lights.js` (new), `module.json` | Foundry side: state, token light, sheet items, chat line, the two hooks |
| `tools/test/lights.test.mjs` (new) | the engine's tests |
| `dm-kit/foundry/scene-maker.js` | `light` hands over to the new code; the `CARRIED` table goes; `rebuild` leaves a set-down light where it lies |
| `dm-kit/foundry/dm-helper.js` | `pass` and `tick` add the light lines; `status` lists carried lights |
| `dm-kit/voice/foundry-module/malus-narrator/inview.js`, `view.js`, `tools/test/inview.test.mjs` | the "Lights:" line |
| `dm-kit/CLAUDE.md` | the `light` row and the new section |
| `dm-kit/sandbox/test-card.json`, `dm-kit/sandbox/tests.md` | one line for the sandbox night: light a lantern, pass four hours |

`scene-maker.js` and `dm-kit/CLAUDE.md` are shared files: one build at a time on them
(`project-memory/build-queue.md`). Dustin queued this build on 2026-11-23 ("queue it"); he named
no place, so it is last in the queue, after the world timeline (#30).

## How to check it worked

In the cloud, before the push:

- `node --test tools/test/*.test.mjs`: the engine's tests (each source's time; low flame doubles
  what is left; put out and relit keeps the time; low at 15 minutes or a quarter; a move that
  crosses the end reports the right game time; a move back relights nothing; a spell needs no
  fuel; a never-lit lantern holds one fill; a set-down light burns down and is picked up with the
  time it has left; a light of the other space is left alone) and the "Lights:" line in `inview.test.mjs`.
- `node --check` on each changed script; the Python suite untouched and passing.

In the PC step (Foundry open, no player in the game, a world backup first):

1. Search the Foundry-only modules' journals and item packs for burn times and for a "Torch"
   item, and report what was found. A book number replaces the table rule before going on.
2. In the sandbox, on a dark made place: light a lantern on a PC copy whose sheet holds a lantern
   and two Lamp Oil. Both Lamp Oil are still there (decision 8: a lantern never lit holds its first fill;
   the refill in check 5 takes one. Corrected by the build, 2026-11-23: this line said one was gone), the
   chat line shows, the token lights 20 yards.
3. `pass` 3 hours 50 minutes: the answer says the lantern is low; the token's light is the
   guttering one.
4. `pass` 20 minutes: the answer says when it ran dry; the token is dark; the "In view" block of
   that PC no longer lists what the light showed.
5. Refill, turn low, `pass` 7 hours: still lit, low after 7 h 45 min, out at 8 hours.
6. A PC with no candle on the sheet: `light ... candle` is refused with a plain line. A PC whose
   sheet holds a lantern and no Lamp Oil lights it once (the first fill) and is refused a refill.
7. Move the party to another map: the lit lantern is on the new token with its time unchanged.
8. Move the calendar by hand past a light's end: the line is in the next digest
   (`POST /digest {mode, clear: false}`).
9. Light a campaign-side token's lantern, switch to a sandbox scene and back: its time is
   unchanged.
10. Set a lit torch down, walk the token away, `pass` 30 minutes: the torch still lights its spot
    and has 30 minutes less. `rebuild` the map: the torch is still there. Pick it up: the token
    carries it with the time it has left. `pass` an hour: the first line names the light that was
    lit through it, and the torch is out.
11. Clean up: every test light out, items put back, the sandbox reset, the campaign compared equal.

## Readings told to Dustin, not asked

- An NPC or a nameless hireling with no such items on a sheet is given a light without the sheet
  check; the DM has established it in the story.
- A lantern holds one flask. A refill before it is dry tops it up and loses the part of the
  flask that does not fit; the tool's answer says how much.
- Low is 15 minutes left, or a quarter of the light's full time when that is less (a Light spell
  of 30 minutes gutters for its last 7).
- A fight does not move the clock, so no light burns down in one unless the DM passes time.
- "queue it" (Dustin, 2026-11-23, 1:07 AM ET) named no place, so the build is last in the queue;
  it shares `scene-maker.js` and `dm-kit/CLAUDE.md` with queued builds.
