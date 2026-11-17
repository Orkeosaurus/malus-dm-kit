# Build brief: DM Helper awareness (digest, watches, alerts)

Design thread: "Alert the DM when something happens", 2026-11-17 (Fable). Build on Opus.
Status: READY TO BUILD. All decisions below are Dustin's.

## Goal

The AI DM (Claude Code behind the "Talk to the DM" panel) only learns what happened on the
Foundry table when someone types. Players move tokens, open doors and lose Wounds in between,
and the DM either doesn't know or spends tool calls finding out. Give the DM Helper eyes:

1. **Digest.** Every message that reaches the DM carries a short, exact list of what changed
   on the table since the DM last spoke. Plain code, no model, no extra turn.
2. **Status.** One DM Helper call returns the whole table in about 20 lines, replacing
   several foundry-mcp calls.
3. **Watches and alerts.** The DM sets tripwires for itself ("tell me when a PC enters the
   cellar"). When one trips, the DM gets a turn without anyone typing, and may speak.

Everything is campaign-neutral: no scene, actor or plot name in the code.

## Decisions made (Dustin, 2026-11-17; do not re-ask)

- **D0.** This is part of the DM Helper ("it will be dm helper"), not a separate tool.
- **D1.** The DM may speak unprompted, but only for (a) watches the DM set itself and
  (b) a PC reaching 0 Wounds. Everything else is learned quietly through the digest.
- **D2.** A player moving their own token, or opening a door, IS their character doing it.
  The DM describes what the character perceives. Rule Zero is untouched: the DM never adds
  intent, speech, feeling or a decision for the PC.
- **D3.** Quiet-table nudge: one nudge after 5 minutes with no typing and no player
  activity. Once per lull. Never while the game is paused.
- **D4.** Alert limits: events within a few seconds are bundled into one alert; at most one
  alert turn per 30 seconds; an "Alerts: on/off" switch in the panel.
- **D5.** The local model (Ollama) is the SECOND build, not this one.
- **D6.** Hold back table chat that isn't for the DM (Dustin chose "Hold jokes, send
  questions" on the card). Chat containing "?" or the word DM, GM, Claude or tutor goes to the
  DM at once as today; every other line is held and rides in the next digest, costing no
  turn. Build it behind a config flag (`hold_table_chat`), default ON.
- Settled by standing rules, not asked: tripwires are invisible to every player including
  Dustin (he plays Gundrik); nothing about a watch is shown in the panel log, chat or story box.

## How it works today (verified by reading the code 2026-11-17)

- `Malus DM\panel\bridge.py` (127.0.0.1:30777) keeps Claude Code headless per mode
  (`campaign` on claude-sonnet-5-5, `tutorial` on claude-haiku-5-5). `POST /say` appends to
  history and queues one turn; `DM._worker` writes the prompt to Claude's stdin. There is no
  way to give the DM context without spending a turn.
- The panel is `panel.js` in the malus-narrator module. Live copy:
  `C:\Users\daldr\AppData\Local\FoundryVTT\Data\modules\malus-narrator\`; source copy:
  `J:\warhammer fantasy roleplay\Malus DM\voice\foundry-module\malus-narrator\`. Keep both
  identical. `narrator.js` loads `panel.js`, `handouts.js`, `log.js` by dynamic import in its
  ready hook, so a new file needs no `module.json` change.
- "Table GM" = the active GM login that is not the user named "Claude"
  (`game.users.find(u => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM`).
  Voice, log and chat forwarding all run only there. Do the same.
- `panel.js initChatBridge` forwards EVERY non-roll, non-whisper chat line to `/say` as
  `[OOC chat] Name: text` = one DM turn per line. Mode is chosen by the scene flag
  `world.tutorial` of the scene the author is viewing. Reuse that mode rule.
- `combat.js` tells the DM about combat through `/say` with `kind: "roll"`. Player tests reach
  the DM through the `wfrp4e:rollTest` hook. Do not duplicate tests or combat turns in the digest.
- foundry-mcp (Ninjo) tool calls run through the table GM login, so the DM's own changes look
  like the GM user's. Dustin plays Gundrik from the login "Dustin (Player)"; Sable and Riki
  have their own player logins.
- `log.js` already hooks nearly every document change and shows the v14 quirks: on
  `updateToken`, use `token._source.x/y` for the real position and `opts.movement[token.id].origin`
  for where the move began. Leave `log.js` unchanged.
- DM Helper: the macro "DM Helper" is a loader for
  `Data\worlds\malus\dm-helper\dm-helper.js` (source `Malus DM\foundry\dm-helper.js`). Its
  memory is the GM-only journal "DM Helper": flag `world.dmHelperConfig` on the journal,
  flag `world.dmHelper` on each page.

## What to build

### 1. `watch.js` in the malus-narrator module (the eyes)

Loaded from `narrator.js` like `log.js`. Runs only on the table GM client. Registers its own
hooks and turns each relevant change into a small JSON event, sent to the bridge in batches
(`POST /observe`, about once a second while there is something to send).

Events to emit (whitelist; ignore everything else, e.g. playlists, flags, drawings, folders):

| Event | From | Fields |
|---|---|---|
| move | updateToken x/y | token name, actor id, isPC, scene, from, to (yards), distance, location label before and after |
| door | updateWall `ds` | door label, scene, state (open, closed, locked) |
| vital | updateActor on characters | Wounds, Fortune, Fate, Resolve, Resilience, Corruption, old and new |
| condition | create/delete ActiveEffect on a character or its token actor | name, added or removed |
| item | create/delete Item on a character | name, gained or lost |
| scene | a player's viewed scene changes, or the active scene switches | who, scene name |
| presence | userConnected, pauseGame | who, in or out; paused or unpaused |
| chat | only if D6 is on: a held table-chat line | author, text |

Every event carries `t`, `by` (user name), `gm` (true if a GM login made it), `mode`
(tutorial or campaign, by the `world.tutorial` scene flag).

Rules:
- Ignore everything done by the user named "Claude" (other threads build scenes through it).
- **Location label**, used in events and in `status`: names of the Regions the token centre is
  inside; else the nearest map Note within 10 yards ("near 'Stable'"); else coordinates in
  yards. Scale 2 yards per 100 px. Maps are gridless.
- **Door label**: wall flag `world.dmHelperName` if set, else "door at (x,y)".
- "PC" = an actor of type `character` owned by at least one non-GM user.
- Evaluate watches here (the browser has the geometry) and tag the event with
  `alert: {id, note}` when one trips. See section 3.
- Expose `globalThis.DMHelperWatch = { where(token), doorLabel(wall), inject(event), test }`
  so `dm-helper.js` can share the labels and tests can inject events.

### 2. Bridge: buffer, digest, alerts (`bridge.py`)

- `POST /observe {events: [...]}` appends to a per-mode buffer. No turn.
- **Whose change is it?** Drop events with `gm: true` that arrive while that mode's DM is
  busy, or within 2 seconds after its turn ends: those are the DM's own tool calls. GM-login
  events while the DM is idle are Dustin's hand as GM: keep them, worded "the GM moved ...".
  Player-login events are always kept.
- **Digest.** In `_worker`, just before a prompt is sent, coalesce the buffer and prepend it,
  then clear it. Coalescing: one line per token for movement (start label to end label, total
  distance; drop net moves under 1 yard); a door's final state (note "opened and closed again"
  if it ended where it began); vitals as first-old to last-new; conditions and items netted
  out. At most 12 lines, then "(+N smaller changes; call status)". Format:

  ```
  [Table since your last reply, from the DM Helper. Facts, not typed by anyone.]
  - Gundrik (Dustin) walked 34 yd: Market square -> near "Chandlery door".
  - Door "chandlery front": opened by Dustin.
  - Miri: Wounds 12 -> 9.
  ```

  Put the pure functions (coalesce, render, the alert scheduler) in a new `panel\watch.py`
  with no Foundry or Claude dependency, so they can be unit-tested anywhere.
- **Alerts.** An event tagged `alert` (or a PC's Wounds reaching 0, or the quiet timer)
  schedules an alert turn for its mode:
  - wait 3 seconds to bundle anything else that happens;
  - never more than one alert turn per 30 seconds per mode; later ones wait, merged;
  - if the DM is busy or a player message is already queued, do not add a turn: the alert
    lines ride at the top of the next prompt instead, marked as alerts;
  - only while a session is live: the mode has a `session_id` and at least one DM reply in
    its history, the game is not paused, and alerts are switched on;
  - the prompt goes in as `raw`, with NO history entry (so nothing shows in the panel):

    ```
    [DM Helper alert. Nobody typed this.]
    - Watch "cellar" tripped: Gundrik entered "Cellar". Your note: describe the smell, the ghoul is still hidden.
    [Table since your last reply ...]
    If nothing here is worth saying to the table, reply with only: > (quiet)
    ```
  - a reply whose text is only `> (quiet)` is dropped: no history entry, no voice, no story box.
    Any other reply is a normal DM reply.
- **Quiet nudge (D3).** Fires once when, for 5 minutes, there has been no `/say` and no
  player-login event, the DM is idle, the session is live and the game is unpaused. It re-arms
  only after the next player message or player event. Prompt: say nobody has typed or moved
  for 5 minutes; stir the scene if it would help (the DM's "Think ahead and keep it lively"
  section), otherwise `> (quiet)`.
- **0 Wounds (D1b).** A PC's Wounds going from above 0 to 0, kept by the ownership rule above
  (so not when the DM itself applied the damage mid-turn), is an alert.
- **Config** `panel\watch-config.json` (create with defaults, read on each use):
  `alerts_on` true, `bundle_seconds` 3, `min_gap_seconds` 30, `quiet_minutes` 5 (0 = off),
  `zero_wounds_alert` true, `digest_max_lines` 12, `hold_table_chat` per D6.
- `POST /alerts {on: bool}` flips `alerts_on`; `GET /state` reports it. Digest keeps working
  when alerts are off.
- `panel\logs\alerts.log`: one line per alert turn (time, mode, what tripped, whether the DM
  spoke or answered quiet). This is how false alarms get tuned later.
- **D6, if on:** move the decision into the bridge. `panel.js` keeps forwarding chat, but
  with `kind: "chat"`; the bridge sends it on at once if it matches `?` or `\b(dm|gm|claude|tutor)\b`
  (case-insensitive), else buffers it as a `chat` event. Held lines appear in the digest as
  `Table chat: Sable: lol`. The `> (OOC)` reply path is unchanged.

### 3. Watches (DM Helper actions, `dm-helper.js`)

Stored on the "DM Helper" journal as flag `world.dmHelperWatches` (an array). `watch.js` reads
it at ready and again whenever the journal updates. New action `watch`:

- `{action: "watch", op: "add", kind: ..., note: "<what the DM wants to remember when it fires>", ...}`
  returns the new id. Common fields: `scene` (default: the scene the players are on), `who`
  ("pcs" default, "anyone", or a token name), `once` (default true: fires once, then is kept
  as spent), `cooldown` minutes for `once: false` (default 5).
- Kinds:
  - `area`: a token centre enters a Region. Give `region: "<name of an existing Region>"`, or
    `rect: {x, y, w, h}` in yards with a `name`, and the helper creates a Region that players
    cannot see. Fire on entering, not on every step inside.
  - `door`: `door: "<label or wall id>"`, `on: "open"` (default) or `"any"`.
  - `near`: `token: "<name>"`, `within: <yards>`. `los: true` also requires an unblocked
    line of sight between the two tokens. Works for hidden tokens (that is the main use).
  - `vital`: `actor` (name or "pcs"), `field` (wounds, fortune, corruption ...), `atOrBelow`
    or `atOrAbove`.
  - `condition`: `actor`, `name`; fires when gained.
  - `item`: `actor` or "pcs", `name`; fires when gained (or `lost: true`).
- `{op: "list"}` (armed and spent, with ids), `{op: "remove", id}`, `{op: "clear", scene?}`.
- `{action: "name-door", door: "<wall id>", name: "..."}` sets `world.dmHelperName` on a wall.
- New-campaign reset already documented in the DM kit gains `watch {op: "clear"}`.

### 4. `status` action (`dm-helper.js`)

`{action: "status", scene?}` returns plain lines, about 20: scene name, date and time, who is
logged in and which scene each views; each PC token with location label, Wounds x/y,
conditions, Fortune; each other token with location label, distance to the nearest PC,
hidden or not, Wounds, conditions (cap at 15, nearest first); doors that are open or locked,
by label; combat round, whose turn and the order; armed watches for the scene.

### 5. Panel (`panel.js`)

An "Alerts: on/off" toggle in the title bar next to "Story box: on/off", GM login only,
calling `POST /alerts`. Nothing else visible changes. Check that an unprompted DM reply shows
in the log and story box like any other reply, for every player.

### 6. DM instructions (`Malus DM\CLAUDE.md`, and `tutorial\TUTORIAL.md` only if needed)

Add a section "DM Helper: eyes on the table" next to the existing DM Helper section. Write it
for a Sonnet-class reader, generic, short. It must say:
- what the `[Table since your last reply ...]` block is, and that it is fact;
- D2 in the DM's terms: a PC's token moved by its player is the PC moving; describe what they
  perceive there; Rule Zero still forbids intent, speech, feeling or choice for the PC;
- when to set watches: while preparing a scene (ties into "Think ahead"), for rooms with a
  secret, hidden creatures, trapped or important doors; write the `note` as a message to its
  future self; remove watches when a scene is done;
- what an alert is, that nobody typed it, that players must never be told a watch exists, and
  to answer only `> (quiet)` when nothing is worth saying;
- the quiet nudge and what to do with it;
- to call `status` at session start (replacing step 3 of "Before each session") and whenever
  unsure where people are, instead of several foundry-mcp reads;
- that the action log stays for looking back, not for keeping up.
Rewrite the "action log" section's first use-case accordingly. Keep Rule Zero, the
books-only rule and every other standing rule intact.

## Out of scope (do not build)

- Anything with Ollama or a local model: chat screening by model, the rolling story-so-far,
  "lorebook" style notes handed to the DM when a name comes up. That is the second build and
  gets its own brief. Leave one seam only: the bridge's chat screen is a single function.
  Moving Ollama's models to G: needs Dustin's own written OK in the build thread. Dustin also
  has KoboldCpp with a Llama 3 8B roleplay model at `J:\Claude Projects\ERP` (port 5001); which
  runtime and model the second build uses is not decided.
- Offstage enemy tracker, hireling wage ledger (separate DM Helper ideas).
- Changing `log.js`, the voice, whispers, handouts or the combat lines.
- Any campaign-specific watch, region or door name shipped in code.

## What it touches (back all of these up first, rule 4)

- World backup of `Data\worlds\malus` (as earlier builds did, e.g. `Backups\pre-watch-2026-11-17`).
- `panel\bridge.py` (+ new `watch.py`, `watch-config.json`), `.pre-watch.bak` copies.
- Module: `narrator.js` (one import line), new `watch.js`, `panel.js`; both live and source copies.
- `foundry\dm-helper.js` and the running copy in `Data\worlds\malus\dm-helper\`.
- `Malus DM\CLAUDE.md` (`CLAUDE.md.pre-watch.bak`).
- Do not start if a session with players is under way (check the newest `Data\malus-log`
  file for recent player activity and ask Dustin if unsure). The bridge must be restarted
  (Start Malus) and the GM client reloaded (F5) for the change to load; say so in the reply.

## How to check it worked (rule 5: tested for real)

1. Unit tests for `watch.py` (run with the PC's Python 3.10): coalescing (30 small moves
   become one line; open then close nets out; Wounds 12 -> 9 -> 7 reads 12 -> 7), the busy
   rule (GM events during a DM turn are dropped, player events kept), bundling, the 30 second
   gap, the quiet timer (fires once, re-arms only on player activity, never when paused),
   `> (quiet)` detection, D6 screening both ways.
2. In Foundry, on a tutorial scene with the tutorial copies only: add an `area`, a `door` and
   a `near` watch through the DM Helper macro; `watch list` shows them; `status` output is
   correct against the scene.
3. Real events: move "Gundrik (Tutorial)" into the area and open the door. `watch.js` has a
   test switch (`DMHelperWatch.test = true`, never left on) that treats the "Claude" login as
   a player so this can be done without Dustin. Confirm in `alerts.log` and `bridge.log` that
   one bundled alert turn fired, that the tutor's reply reached the panel, and that a second
   trip inside 30 seconds did not spend a second turn.
4. Confirm the digest: make several moves with no watch, then send one panel message, and
   check the prompt the bridge sent (log the composed prompt at debug level) has the block.
5. Confirm silence: nothing about watches appears in the panel log, Foundry chat or story
   box; `Alerts: off` stops alert turns but not the digest; no alert fires with the game
   paused or before a session has begun.
6. Clean up test watches, test regions and the test switch. Say in the reply what was checked
   and what was not (e.g. a real second player login).

## After the build

- Project memory: update `dm-alerts-design.md` with what was built and any v14 API surprises.
- DM kit: the new CLAUDE.md section is the DM-facing record; sync the copy in project files.
- Tell Dustin: press New in the panel so the DM reads the new instructions.
