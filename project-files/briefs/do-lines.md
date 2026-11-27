# Brief: the DM's small changes as lines that code carries out ("Do lines")

Status: READY TO BUILD, not queued (Dustin or the coordinator places it). Dustin answered "recc" to
all six questions on 2026-11-23, 4:29 AM ET, so every recommended answer under "Decisions" is his
decision: do not re-ask.
Spec issue: #56 (opened 2026-11-23).
Thread: "Cut DM usage with changes by code" (design, Fable, 2026-11-23).
Asked by Dustin 2026-11-23: "are there any features that could be switched to pure code instead of
ai", then, of the survey's first idea, "ok get started on that".
Two builds, in order, each PC-tested before the next: **Build 1, Do lines and the table's state**;
**Build 2, notes for the records**. Build: an Opus cloud thread, then the PC step.
Builds on #34 (the table hand: the chore queue from the bridge to `hand.js`), #32 (fights by code:
`> Attack:` and `> Damage:` lines) and #31 (fresh conversations: the start-up prompt). Read
`haiku-small-jobs.md` and `haiku-gatekeeper.md` first, with the gatekeeper's "First PC step"
section: its lessons about the background Gamemaster window apply here.

## Goal

When the story DM (Sonnet) changes something small in Foundry, it stops calling a tool for it. It
writes the change as one short line in its reply, and code makes the change after the reply. The
DM still decides every change; code only does the doing. Nothing looks different at the table.
Generic: nothing here knows a campaign, a place, a PC or a player.

## Why

- Every tool call inside a DM turn is one more request, and every request re-reads the whole
  conversation (about 90K to 230K tokens). A line in the reply costs no request.
- From `usage.jsonl` on the PC, 16 to 23 November 2026 (read by the usage-cuts thread, not re-read
  for this brief because tests were running on the PC): 186 player turns took 312 requests, about
  1.7 a turn. The extra requests are tool rounds: about 40% of the player turns' requests, so
  roughly a quarter of all the DM's tokens (the design thread's arithmetic, not a count).
- In that week the DM made about 800 tool calls: `execute-macro` 315 (DM Helper `status` 91, Scene
  Maker `where` 24), Read 101, Edit 76, Write 16, `get-character` 31, `update-token` 30,
  `toggle-token-condition` 21, `wfrp4e-update-actor` 18, `update-document` 18, `move-token` 15.
- A turn drops to one request only when every tool call in it has become a line or a fact handed
  over beforehand. Nobody has counted how many turns that is, so the estimate told to Dustin (5 to
  10% of the DM's usage for Build 1) is a guess. **Build 1's PC step starts by counting**, and that
  count replaces the estimate.
- The pattern is proven here: `> Table:`, `> Combat:`, `> Test:`, `> Attack:`, `> Damage:` lines and
  the `[whisper]` and `[fight brief]` blocks are all read by code from the DM's reply.

## Decisions (Dustin, 2026-11-23: "recc" to all six)

1. **What moves to code first:** the small changes where the DM needs no answer back. Conditions;
   hiding or showing a token that is already on the map; doors; lights; Fortune, Corruption and XP
   on a sheet; the party ledger; watches; music cues; title cards; a token's name changing when
   the party learns it. Opening or making maps, placing people, moving time and every look-up stay
   as they are.
2. **A change that fails** (a misspelt token name): the DM gets a silent turn straight away to put
   it right, so the words and the map never disagree for long. (Not chosen: wait for the DM's next
   reply.)
3. **Code refuses what his rules already forbid.** It never moves or hides a player's token, never
   deletes anything, and never lowers Wounds outside the fight rules.
4. **NPC cards, handouts and notes in the campaign log** are a second build, after the first has
   passed. The DM jots a short note in its reply, code files it on the card or in the log at once,
   and the DM tidies the cards at its hourly update.
5. **Code hands the DM the table's state at set moments**, in the first build: at session start,
   after a refresh, and when a new map goes up. This is the small form of the "status in the
   prompt" idea the usage-cuts thread offered him.
6. **On in the sandbox and the campaign alike** once its Foundry test has passed, with one switch
   to turn it off. (His usual sandbox-first rule was for Haiku taking over the telling; here Sonnet
   still writes every word and decides every change.)

Kept: Rule Zero; the owned-books rule; words and map agree; no guide slimming (the guide gains one
short section and loses no rule); the DM's model stays Sonnet 5.5; the sandbox stays separate from
the campaign; "ask before deleting anything in Foundry".

## Design, Build 1: Do lines and the table's state

### 1. The line

`> Do: <form> ...`, one change per line, anywhere in a reply (inside a `[whisper]` block too). The
line is never shown, spoken, posted in chat or kept in the panel's history.

Short forms, for the plain Foundry changes:

| Line | What code does |
|---|---|
| `> Do: condition <token>, <Condition>[ <N>]` | gives the Condition (N levels, default 1) |
| `> Do: condition <token>, <Condition>, off` | takes it off |
| `> Do: hide <token>` and `> Do: show <token>` | an NPC's token that is already on the map |
| `> Do: door <label or wall id>, open \| closed \| locked` | sets the door |
| `> Do: light <light id>, off \| on` | puts a light on the map out, or lights it again |
| `> Do: sheet <actor>, <fortune \| fate \| resolve \| resilience \| corruption> <N>` | sets that value |
| `> Do: xp <actor>, +<N>, <reason>` | adds XP: the total and the log entry in one update |

The macro form, for changes that already go through one of the kit's macros. It takes the same
arguments the DM writes today for `execute-macro`, so the guide teaches no new vocabulary:

`> Do: <macro> <action> {<the other args as JSON>}`

    > Do: DM Helper accounts {"op": "add", "kind": "debt", "text": "12 shillings owed to Otto", "who": "Otto", "amount": "12 SS"}
    > Do: Scene Maker meet {"who": "Hooded man", "name": "Rolf Brandt"}
    > Do: YouTube Music score {"cue": "dread"}
    > Do: DM Tools card {"title": "The Hooded Man", "text": "Night, 12 Brauzeit"}

Only the pairs in the registry run (`dm-kit/hand/do.json`, one entry per macro action with the ops
it allows). Build 1's registry, Dustin's list first:

- DM Helper: `accounts` (add, close, edit, give), `watch` (add), `name-door`.
- Scene Maker: `meet` (also `known: false`), `reveal`, `light` (the light a PC carries).
- YouTube Music: `score` (cue, foe, end, next), `theme`.
- DM Tools: `card`.
- The same kind of change, added by the design thread (see "Readings I chose"): DM Tools `narrate`,
  `fx`, `clock` (add, tick, set), `show`, `say`; DM Helper `soundscape` (set, play, resume, stop),
  `geo` (add), `wages` (employ, paid, late, left, raise), `offstage` (found, advance, setback,
  pause, resume); Scene Maker `disguise`, `journey` (pin, arrive), `dress` (douse, light only).

Never a line, whatever the registry says: an op named `remove`, `clear`, `forget`, `reset`,
`delete` or `rebuild`; anything that places, moves or makes (`open`, `make`, `cast`, `build`, `town`,
`journey show | set | halt | bring | route`, `dress` props, `place`, `hire`); `pass` (its clock, wage
and due lines are needed in the same reply); every look-up (`status`, `where`, `find`, `faces`,
`who-has`, `due`, `list` ops, `travel`, `spark`, `sheet-check`). Those stay tool calls.

Names: `<token>` is the name the token shows in `status` or `where` ("Bandit 2"). Code matches it
as `> Combat:` lines do (case, "the", bold and quotes ignored) and it must be exactly one token on
the scene that mode's players are on; none or several is a failure that lists the candidates.
`<actor>` is an actor's name the same way. A Condition is matched against the system's own list.

### 2. What the bridge does with a reply

- A new pure module `panel/do_lines.py`: `take(text) -> (rest, [lines])` cuts every `> Do:` line,
  `parse(line, registry) -> {form, args} | {error}` checks its shape and the registry, and the
  refusals of section 4 that need no Foundry are made here.
- The cut happens first, before whispers are taken, at both places a reply's text is prepared for
  the table: `_early_beat` and the `result` branch that ends in `_deliver` (today `_keep_private`,
  `_take_whispers`, `_take_table`). A piece of text is cut once: the early beat marks what it has
  delivered, as it does now. A reply that is only Do lines and `> (quiet)` shows nothing.
- Lines run for the DM and for the fight desk alike, and on alert and quiet turns. A handover or
  start-up turn's lines do not run (nothing in those turns may touch the table).
- The lines of one piece of text go to `hand.js` as **one** chore of a new kind `do`, in order:
  `{kind: "do", args: {lines: [{n, form, args, text}], by: "dm" | "desk"}}`. `hand.js` runs them one
  after another and answers with a result per line. The chore queue's one-minute rule ("late music
  is worse than none") does not fit a change: a `do` chore lives 5 minutes, and `Chores.done` keeps
  its whole answer (today answers are cut to 500 characters).
- No answer 20 seconds after `hand.js` took the chore, or `hand.js` not asking for chores at all
  (the table's Gamemaster window closed or not on this mode's scene): every line of it has failed,
  with that reason.

### 3. What runs in Foundry

New `malus-narrator/do.js` (pure parts exported and tested with mocks, as `fight.js` does), called
from `hand.js` `runChore` on the table GM's window (else the Claude login, as today).

- `condition`: the WFRP4e system's own way to add and remove a Condition on the actor
  (`actor.addCondition`, `removeCondition`, `hasCondition`, as `fight.js` already uses for Prone,
  dead and Surprised; confirm the level argument with a read-only probe at the 10.1.2 tag before
  writing it). This ends a known fault: foundry-mcp's `toggle-token-condition` answers "still
  missing ... after setting it" for a WFRP4e Condition that did go on. It is five of the sandbox's
  tool-error findings (2026-11-20 and 11-23), and in #50's PC step it cost one Oops! turn six
  requests and had the DM tell the table about "a known quirk" (found by the thread "Build the
  Haiku usage cuts", stopgap in the guide at 55db0a8).
- `hide`, `show`: the Scene Maker's `reveal {who, hidden}`, so numbering and the token-looks rules
  stay in one place.
- `door`: the wall's door state, found by the DM Helper's door label (`doorName` in
  `dm-helper.js`) or by wall id.
- `light`: the ambient light's `hidden`.
- `sheet`: one update of `system.status.<field>.value`.
- `xp`: read `details.experience`, then set `total` and `log` (old log plus `{amount, reason,
  spent, total, type: "total"}`) in one update. The guide warns that the total on its own opens a
  reason box in the Gamemaster's browser and hangs; code never does that.
- The macro form: the same macro entry the DM's `execute-macro` uses, with `space: "sandbox"` added
  for a sandbox line, as the other chores do.
- Each result is `ok`, `ok: <an id or a fact the DM needs>` (an `accounts` or `watch` id),
  `failed: <why>` or `refused: <why>`. A macro answer that starts as its failures do today (`GM
  only`, `FAILED`, `no `, `needs `...) counts as failed; the builder lists the patterns from the
  macros' own code.

### 4. What code refuses (decision 3)

Checked before anything is changed, in `do_lines.py` where the line alone shows it and in `do.js`
where Foundry must be asked:

- `hide` or `show` on a token whose actor is a player character (also its sandbox copy). No form
  moves any token at all.
- Anything about Wounds. `sheet` takes its five fields only; `> Damage:` stays the only way Wounds
  go down.
- Any change to a characteristic, a skill, a talent, an item or a stat block.
- Any delete, and the ops named in section 1.
- A target outside the line's own space: a sandbox line touches only sandbox scenes and the sandbox
  copies, a campaign line never touches them (`space.js`).
- Anything while the line's mode is not the table's mode (the players are on the other space's
  scene): failed, not queued for later.

A refusal is reported like a failure, with the rule in a few words ("that is a player's token:
their player moves and hides it").

### 5. A failed line (decision 2)

- The failures of one reply go to the DM together in one prompt:

      [DM Helper: a change you asked for did not happen. Nobody typed this, and nobody at the table saw the line.]
      - "> Do: hide Bandti 2": no token of that name on "Old Toll Inn" (NPC tokens: Bandit 1, Bandit 2, Innkeeper).
      Put it right now with a corrected line, or with the tool if you need its answer. Say something to the
      table only if your last reply told them something that is not so; otherwise answer only "> (quiet)".

- If the DM is idle and nothing is queued, that prompt is a turn of its own, at once: a new turn
  kind `fix`, handled like `alert` (no history entry, not shown as the DM thinking, `> (quiet)`
  shows nothing, logged in `usage.jsonl` as kind `fix`). It does not wait for the Alerts switch, the
  alert gap or the quiet timer: it is a correction, not a push.
- If the DM is busy or a message is already queued, the block rides on top of that next prompt and
  there is no extra turn.
- No loops: a line written in a `fix` turn that fails again gets no second `fix` turn. Its block
  rides on the next prompt and GM logins get one panel line ("A change the DM asked for did not
  happen: ...", `secret`).
- While the fight desk has the fight, a failed line (the desk's own, or one from the DM's reply
  that started the fight) rides on the desk's next prompt. The desk has no `fix` turn.
- A line that worked says nothing to the DM, except an id or fact marked `ok: ...`, which rides as
  one line in the DM Helper's block of the next prompt (`- Your line "accounts add ...": id a7.`).

### 6. The table's state at set moments (decision 5)

- A new chore kind `state`: `hand.js` runs the DM Helper's `status` (with `space: "sandbox"` for the
  sandbox) and answers with its text (the 500-character cut lifted here too).
- The bridge asks for it and waits up to 4 seconds while it builds:
  1. a session's first prompt: the first prompt of a new conversation, or the first after
     `session_gap_hours` (4) with no turn in that mode;
  2. the start-up prompt of a fresh conversation (`refresh.startup_prompt`, both `why`s);
  3. the first prompt after the map the players are on has changed (the signal that sets the
     scene mark, `scene.py`).
- It rides as its own block, after the digest:
  `[Table state, from the DM Helper's status, read just now. Facts, not typed by anyone. Yours alone.]`
  and then the status text unchanged.
- With the block there, `refresh.READING` drops "and call the DM Helper's `status`". With no answer
  in 4 seconds the prompt goes without the block and the wording stays as today.
- Never on other prompts: the digest and the In view block are the DM's eyes between these
  moments, and a status on every prompt would grow the conversation faster than the calls it saves.

### 7. Switches, logs, limits

- `panel\do-config.json`, read on each use, changed on Dustin's word only, no panel button:
  `{"lines": "on", "state": "on", "wait_seconds": 20, "state_wait_seconds": 4, "session_gap_hours": 4}`.
- `lines: "off"`: Do lines are still cut from what the table sees, none runs, and each fails with
  "Do lines are switched off: use the tool". While it is off, a conversation's first prompt says so
  in one line. `state: "off"`: no state block; the guide's fallback is to call `status`.
- `GET /do` (the switches, the last results, counts). `POST /do {mode, lines: [...]}` runs lines
  with no DM turn and answers their results (the PC test). `POST /do {mode, set, seconds}` is the PC
  test's own switch for a while, never written to a file, as the gate's.
- `panel\logs\do.log`, one JSON line per line run: time, mode, by, the line, form, result,
  milliseconds. `usage_report.py` gains "Changes by code": lines run, failed and refused, `fix`
  turns and their cost, state blocks handed over, beside the night's tool calls by name and the
  requests per player turn, so before and after can be read off one report. Check Malus gains a
  line "Do lines" (the switches, the last failure).

### 8. The guide (`dm-kit/CLAUDE.md`)

- One new section, "Changes by a line (code makes them)", placed before "Using Foundry": about 30
  lines. What a Do line is; the short forms and the macro form with the registry's list; write the
  line in the reply that tells it; a change whose answer the next sentence needs stays a tool call;
  the tool to fall back on for each form when a line is refused or lines are off; what a "did not
  happen" prompt is and how to answer it; never mention a line or a failed change to the table.
- Where the guide tells the DM to call a tool for one of these changes, the sentence points at the
  line instead: "Rules: how we resolve things" (Conditions, Fortune and the other sheet values),
  "After each session" (XP), "Doors, lights and hidden things", "Open accounts", the `meet` rule
  under "NPC cards", "Watches" (`add`), the score's "call it yourself only when" bullets, the DM
  Tools table. Wording only: no rule is dropped or weakened, and the guide's size ends within a few
  lines of where it started plus the new section.
- Two lines under "Rules: how we resolve things" were written at 55db0a8 as a stopgap for
  `toggle-token-condition`: the Oops! rule ("a Condition it gives with `toggle-token-condition`")
  and "A Condition set on a token ... answers 'still missing' ...". Once the Condition line
  replaces the tool, the first names `> Do: condition` and the second keeps only "never add its
  penalty again by hand"; the quirk's wording moves to the new section's fallback line for the tool.
- `dm-kit/build-test/fight-engine/play-fight.mjs` check 5a fails any Condition tool call except
  one for a Condition an Oops! line named. With this build it reads the DM's `> Do: condition`
  lines the same way: a Condition line is allowed only for what an Oops! (or another rule's line)
  gave, and a Condition tool call is a failure outright.
- "Before each session" step 3, the start-up bullet under "Fresh conversations" and "Status.": a
  prompt that carries a `[Table state ...]` block has given you `status`; do not call it again.
- "No dead air" keeps "write the story beat and one question first, then call the tools" for the
  calls that remain.
- The fight desk: add the new section's heading to `fight-config.json` `sections`, so the desk
  writes lines too; `desk-start.mjs` must still show its start under 30K tokens.
- `sandbox/SANDBOX.md` is at its 8 KB test cap: no line there.

## Design, Build 2: notes for the records

Starts after Build 1's PC step has passed and its count shows what the record calls cost (Edit 76,
Write 16 and the Reads before them, in the week counted).

### 9. The blocks

Cut from the reply first, like Do lines, and never shown, spoken or kept in the panel's history:

    [note <NPC name or card slug>]
    Promised the party beds for two nights. Why: Miri paid in advance.
    [/note]

- `[note <card>]`: code appends the lines, with the game date and the real clock, under a heading
  `## Notes from play (to file)` at the end of that card (`npcs\<slug>.md`; the sandbox's cards for
  a sandbox line). `npc_cards.py` adds that section's newest lines to the card's summary, so the
  next prompt that names the NPC carries them.
- `[note log]`: appended under `## To file (notes from play)` at the end of `campaign-log.md`
  (the sandbox: `sandbox\sandbox-log.md`, under "Notes"). `[note ruling]`: appended under "Rulings
  and improvised facts".
- `[card <slug>]` ... `[/card]`: a whole new card in the template's form. Code writes it only when
  no card of that slug exists; an existing card is a failure ("use a note").
- `[handout <id>]` ... `[/handout]`: the handout's JSON, written to `handouts\<id>.json` after it
  parses. This is only the route; `handouts/README.md` and the handouts brief (#28) own the fields.
- When a `meet` line or the table hand's `meet` chore succeeds on a token tied to a card, code sets
  the card lines the Scene Maker's answer names (`met: true`, `token:`, `seen_as:`) itself. The
  token-looks safety net (`looks.py`) stays for what code cannot see.
- Files are written whole to a temporary file and moved into place. A failure (no such card, JSON
  that does not parse) goes the way of section 5.

### 10. The tidy-up

- The handover prompt's records line (`refresh.RECORDS`) and "After each session" gain: fold each
  changed card's "Notes from play (to file)" into its proper sections and empty it, and file the
  log's "To file" lines where they belong. This is the hourly update Dustin was told about; cards
  are rougher between tidy-ups, and nothing is lost if one is missed.
- The guide's "NPC cards" and "Rulings" paragraphs point at the blocks; "Update the card straight
  after a scene" becomes "note it in the reply that changes it". Reading a card before voicing an
  NPC stays.

## Readings I chose (not Dustin's decisions; tell him if asked)

- **The registry goes a little past his list.** He approved the principle (small changes with no
  answer needed) and named examples. The extra entries in section 1 are the same kind: on-screen
  captions and weather effects beside title cards, the scene's sound beside music cues, the wage
  ledger and the travel map's pins beside the party ledger. Each is one entry in `do.json`; drop
  any he does not want.
- **Moving time stays a call**, because `pass` answers with clock steps, wages and due lines the DM
  must use in the same reply. He agreed to this in decision 1's last sentence.
- **"Straight away" for a failed line** means a turn of its own when the DM is idle, and the top
  of the next prompt when one is already on its way.
- **The fight desk writes lines too**, since its guide is cut from the DM's by heading.
- **The state block rides only at the three moments**, never on every prompt.
- One chore per reply, lines in order; a `do` chore lives 5 minutes; the names "Do line", `fix`,
  `do.json`, `do.js`, `do_lines.py`.
- Build 2's notes are appended, never merged by code: code does not rewrite what the DM wrote.

## Readings the build chose (Build 1, 2026-11-25; not Dustin's decisions, tell him if asked)

- **A macro line's result** is read from the macro's own answer (`do.js` `macroResult`): a known failure on its
  first or last line is "failed: ...", else "ok". `add` and `employ` give back the id (`ok: accounts added as a7`),
  and `meet` gives back the card lines still owed (`ok: Card ... must say: met: true, token: ...`), because a line
  hides the Scene Maker's answer that told the DM which picture key the token got. Build 2 writes those lines itself.
- **The state block says not to call `status`** (its head ends "it is `status`, so don't call it in this turn"):
  `sandbox/SANDBOX.md` says "at the start of a sitting ... call `status`" and is at its 8 KB cap, so the prompt says
  it instead of that file.
- **Lines switched off are fixable**: the fix turn is where the DM makes the change with the tool. Only "the players
  are on the other space's scene" and "no window is taking changes" ride on the next prompt with no fix turn.
- **The fight desk gets four pieces of the new section** (what a line is with its table, names, a change that did
  not happen, never mention it), not the whole section: its start was 28,610 tokens at its pass (014f45c) against the
  30K target, and the desk is shown only the tools its guide names, so the section's fallback line names no tool the
  desk did not already have ("the tool its own section names").
- **The dead mark stays a tool call** in "Dead NPCs" (`toggle-token-condition` "dead"): the probe shows whether
  "dead" is in the system's Condition list before a line is promised for it.
- **The count reads Claude Code's own transcripts** of the DM's folder, not `usage.jsonl`: the usage log starts on
  2026-11-20 and keeps no call arguments, so it cannot tell a Condition from the dead mark or a hidden token from a
  move. A call counts as covered as `do-lib.mjs` `classify` judges it (tested in `tools/test/do-count.test.mjs`).
- **`usage_report.py` leaves out the PC test's own lines** (`POST /do`, turn "test") and its state asks.
- **Check 9 reads the desk's guide and do.log** and runs `desk-start.mjs`; it does not force a desk fight with an
  Oops! (test-desk.mjs costs 2 to 3 million tokens). A plain PC name in a sandbox line finds its "(Tutorial)" copy.
- **The fight desk's guide was trimmed to make room (after the first PC step, 24,684 tokens against 24K).** It gets
  the Do intro and only the `condition` and `hide` rows of the table (a blank line now stands between the intro and
  the table in the DM's guide, so the two cut apart); no "token by the name" bullet; no "PC against PC" (the desk's
  HEAD.md hands a PC attacking a PC back to the DM, so the desk never runs one); and of "Narrator voice" only the
  bullets for spoken prose, `> ` lines, tables and the voice tags (not the opening paragraph, `cast.json` or
  ElevenLabs, which are about files the desk never writes). About 3,900 characters fewer than at 18ccb31.
- **`score {"end": true}` with no score music playing is ok**: what the line wanted already holds.
- **Lines back on are said once (after the second PC step).** A DM told that lines are off (a conversation's first
  prompt, or a line refused as switched off) gets `[Do lines are on again ...]` on its first prompt after they are
  on; in that run the DM went on using the tools after the test's hold was lifted.
- **`meet` by the tool is not a miss.** The test allows it: the card the DM writes in the same reply needs the
  picture key the answer gives ("a tool call still, when the next sentence needs its answer").
- **A door the DM had to search for goes by the tool, a known exception** (11-25, taken on the recc while
  Dustin was away). On "lock the door nearest to me" the DM finds the door with `list-canvas-elements` and locks it
  by `set-door-state`, in PC steps 4 and 5 alike, even after 48c991e told it a look-up still means a line. The
  test allows it; a door named by its label still should go by line.
- **SANDBOX.md's test orders say "by Do line or tool"** (they said "with the tools", and in the third PC step's
  fresh sandbox conversation the DM used a tool for every change but one). The file is at 8,191 of its 8,192 bytes.
  In that run the tool's own "Fatigued off" stacked a second level, the slip a line avoids.
- **A fix turn may speak** when the DM's last reply told the table something untrue; the test checks only that
  no line and no failure block reach the panel's history.

## Readings the build chose (Build 2, 2026-11-26; not Dustin's decisions, tell him if asked)

- **Its own module, `panel/notes.py`**, not more of `do_lines.py` (the round end's Build 2 was changing that file):
  the blocks are cut and filed by the bridge on this PC, no Foundry chore. A failure is routed as a failed Do line
  is (`_do_route`: a fix turn when the DM is idle, else on the next prompt), logged in `do.log` with forms `note`,
  `card`, `handout`.
- **Blocks are cut before Do lines**, so a `> Do:` line written inside a note is filed, never run. A block left open
  at the reply's end is cut to the end (half a note is never shown), and the early beat waits while one is open.
- **The game date** comes from `watch.js`'s state post (`date`, Calendaria's own wording plus "IC"); without it a
  note carries the real clock only. A note is one bullet: `- <YYYY-MM-DD HH:MM>, <game date>: <first line>`, later
  lines under it.
- **A note names its card by slug, name or alias**; two cards with one alias is a failure that asks for the slug.
- **The sandbox has no "Rulings" section**, so a sandbox ruling goes under "Notes" marked "Ruling:".
- **A handout block** must parse and have a `title` (or a `book`); with handouts Build 1 (#28) a paper written in
  play has no `"for"` and is handed over by its `> Handout for` line in the same reply, which runs after the block is
  filed. An existing handout is replaced. A `[card]` must read as a card (`npc_cards.parse`).
- **meet sets only the lines its answer names as "not yet"** (looks.js says which); "No card yet" is left to the DM,
  who now makes the card with a `[card]` block. The helper's own meet (a name said at the table) does it too, and
  the DM's next prompt says what code set. A meet chore's answer is no longer cut to 500 characters.
- **"Players know" stays the DM's Edit**: it is what the players' journal shows, and a note only reaches it at the
  tidy-up. So do "Next up" and the recap.
- **The switch** is `"notes"` in `panel/do-config.json` (on unless "off"), read by `notes.py`, so `do_lines.py` is
  untouched; off, blocks are still cut and the fix turn says to use the file tools.
- **The summary** carries the two newest unfiled notes ("Noted in play, to file: ...") within its 600 characters.

- PC step, Build 2: PASSED 2026-11-26 at 409d1a7 (checks 1 to 5; run 1 found two test faults, fixed in 4eb97bc;
  run 2 found the handover never named the cards code had noted, so the DM folded none: the handover prompt now
  lists each card with notes to fold, `notes.waiting`). Follow-up: check 4 passes on an emptied section; the DM
  dropped the test note ("PC step: ...") rather than folding it into another section. A truer check 4 uses a
  note that reads like play and looks for its gist elsewhere on the card: BUILT 2026-11-26 (Dustin "stronger
  check"), check 4 files a herring promise and wants "herring" outside the notes section; PASSED 2026-11-27 on the
  PC (the DM moved the promise under the card's debt bullet and emptied the notes).

## Meets other builds

- Shared files (`bridge.py`, `hand.js`, `dm-kit/CLAUDE.md`, `fight-config.json`): one build at a
  time (`project-memory/build-queue.md`). On 2026-11-23 session opening (#27), fight effects (#50),
  the GM window's self-reload and lights that burn (#51) hold changes to some of these on branches,
  waiting for PC steps. Start from `main` after they land, or agree the order with the coordinator.
- Rolls, nudges and watches on Haiku (#54): its roll desk has no tools and hands back "anything
  that needs a change in Foundry". Unchanged here. Letting that desk write Do lines is a later
  question, answered from its own log.
- NPC state and movement (#24) owns `> Move:` and every token move. Token placement (#2) owns
  where `cast` puts people. Neither is a Do line.
- Handouts (#28) owns the handout's fields; Build 2 only files the JSON.
- The usage-cuts thread offered "status in the prompt" and "show the DM only the tools its guide
  uses". Decision 5 is the first, in its small form. The second is still open and gets easier after
  this build, because the DM needs fewer tools; it is not part of this brief.
- Fresh conversations (#31): a failed line's block and an `ok:` fact are in the prefix that
  survives a refresh, as the squeeze block is.

## Out of scope

- Maps, placing or moving people, moving time, look-ups, deletes, any change to a stat block.
- Tools for the roll desk. Trimming the DM's tool list. A panel button for the switch.
- The survey's other ideas (enemy turns grouped in a fight, a cheaper hourly refresh): explained to
  Dustin, not asked for.

## Touches

Build 1: `dm-kit/panel/bridge.py`, new `do_lines.py`, `do-config.json`, `test_do_lines.py`,
`table_hand.py` (`Chores`: the `do` and `state` kinds' age and answer size), `refresh.py`
(`READING`, the start-up prompt's block), `usage.py` and `usage_report.py` (kind `fix`, "Changes by
code"), `check_malus.py`; new `dm-kit/hand/do.json`; `malus-narrator/hand.js`, new `do.js`;
`tools/test/do.test.mjs`; `dm-kit/CLAUDE.md` (section 8); `dm-kit/panel/fight-config.json`;
`dm-kit/build-test/fight-engine/play-fight.mjs` (check 5a);
`dm-kit/build-test/do-lines/` (the count, the probe, the PC test). Build 2: `bridge.py`,
`do_lines.py` (the blocks), `npc_cards.py` (the summary), `refresh.py` (`RECORDS`), `looks.py` only
if its lines change, `dm-kit/CLAUDE.md`, their tests. Nothing in the Foundry world changes at
build time, so no world change file. The Gamemaster window needs F5 after the push (module code).

## How to check it worked

Cloud, both builds: the Python and node tests, `node --check`, a parse of each changed JSON file.
`test_do_lines.py`: every form parses; bold, backticks and odd spacing are tolerated; a line inside
a whisper block is cut from the whisper; nothing of a line reaches `_deliver`, the early beat, the
history or the voice; the registry refuses an unknown pair and every forbidden op; the refusals of
section 4 that need no Foundry; a chore that is never taken, and one taken and never answered,
fail every line; failures bundle into one `fix` prompt, ride instead when a message is queued, and
never loop; an `ok:` fact reaches the next prompt and survives a refresh; with `lines` off nothing
runs and the DM is told; the state block appears at the three moments only and its absence leaves
today's wording. `do.test.mjs` with Foundry mocks: each form's update, name matching (one, none,
several), a PC's token refused, the other space refused, the XP update in one call.

PC step, Build 1 (sandbox, no player in the game; `docs/agents/pc-step.md`; a world backup first). The scripts:
`dm-kit/build-test/do-lines/count-calls.mjs` (0), `probe.mjs` (1), `test-do.mjs` (2 to 9, `--only N`), and
`dm-kit/build-test/fight-engine/play-fight.mjs` for check 5a's Condition lines:

0. **The count.** `dm-kit/build-test/do-lines/count-calls.mjs` reads `usage.jsonl` since
   2026-11-16: tool calls by name and macro action; how many the registry covers; how many turns
   had only covered calls (those turns become one request) and the tokens of their extra
   requests. Write the table into "What the count found" below and tell Dustin the real figure.
1. The probe (read only): the Condition calls and the door, light and sheet fields exist as
   section 3 says, at the installed WFRP4e version.
2. `POST /do` with each form once on a sandbox scene, checked in Foundry through the hidden login:
   a Condition on and off, hide and show, a door, a light, each sheet value, XP with its log entry,
   an account added and closed, a watch added, `meet`, a title card, a score cue. Everything is put
   back.
3. The refusals: a PC's token, Wounds, a delete op, a campaign scene from a sandbox line.
4. A misspelt token name: the `fix` turn fires within seconds, the DM puts it right, and nothing
   about it is in the panel's history, the chat or the voice.
5. The DM in the loop, from a fresh sandbox conversation, at most eight scripted player lines that
   call for changes (a foe slips out of sight, a door is barred, a debt is agreed, a name is
   learned): the DM writes lines, makes no tool call for a change the registry covers, and the map
   shows each change. Requests per turn from `usage.jsonl` against the count's figure.
6. The state block: on the session's first prompt, on a forced refresh's start-up prompt
   (`POST /refresh`) and after a scene switch, with no `status` call by the DM in those turns (its
   transcript).
7. `lines` held off with `POST /do {set}`: no line runs, the DM is told and uses the tools.
8. A Do line inside a whisper block: the whisper arrives without it, and the change is made.
9. A fight on the desk (sandbox switch `haiku`): the desk's lines run; `desk-start.mjs` under 30K.

Checks 2 to 4, 7 and 8 need no judge and almost no model turns. Keep the model turns of a run
under twenty, start from a fresh sandbox conversation, and after a fix re-run only the checks it
touched (`--only N`): a full test-desk run cost 2 to 3 million tokens of Dustin's plan.

PC step, Build 2: each block once through `POST /do` (a note on a card, a log note, a ruling, a
new card, a card that exists refused, a handout that parses and one that does not); the card's
summary on the next prompt carries the note; `meet` sets the card's lines; a forced refresh folds
the notes; then five scripted sandbox lines with the DM in the loop and no Edit or Write call for
what the blocks cover.

A build is finished when its PC step has passed (workflow rule 5). Then one real night's
`usage_report.py` shows the requests per player turn beside the count's figure.

## What the count found

Build 1's PC step, 2026-11-25, `count-calls.mjs` on the PC (read only, from the DM's Claude Code transcripts).
In plain words: a Do line covers about one in ten of the DM's tool calls, and over nine days it would have saved
about 11 requests (1.63 requests a turn becomes at most 1.62). The saving is small; the biggest single call it
leaves is the DM Helper's `status` (93), which the table-state block now hands over at set moments.

### The count (2026-11-17 to 2026-11-25, the DM's transcripts)

- DM turns: 710, requests: 1159 (1.63 a turn)
- tool calls: 591; a Do line covers 60 (10%)
- turns with tool calls: 245; with only covered calls: 12 (23 requests, so 11 extra request(s) a line saves); with some covered: 32 more
- the extra requests' tokens: 1.79M (input 22, cache read 1.78M, cache write 5K, output 2K), about 163K each
- requests a turn with lines: at most 1.62 (from 1.63); covered calls in turns with other calls save the call, and sometimes a request too

| Call | Count | A line covers it |
|---|---|---|
| macro DM Helper status | 93 |  |
| Read | 81 |  |
| Edit | 43 |  |
| ToolSearch | 24 |  |
| Grep | 23 |  |
| macro Scene Maker where | 23 |  |
| get-character | 20 |  |
| macro YouTube Music score | 18 | yes |
| Bash | 14 |  |
| Write | 13 |  |
| toggle-token-condition (as > Do: condition) | 12 | yes |
| update-document | 11 |  |
| macro YouTube Music next | 10 |  |
| Glob | 9 |  |
| get-current-scene | 9 |  |
| wfrp4e-update-actor | 9 |  |
| get-document | 9 |  |
| macro Scene Maker cast | 9 |  |
| move-token | 9 |  |
| macro DM Helper travel | 8 |  |
| macro YouTube Music volume | 8 |  |
| macro Sandbox setup status | 8 |  |
| macro DM Helper accounts add | 7 | yes |
| update-token (as > Do: hide) | 7 | yes |
| macro YouTube Music search | 6 |  |
| list-scenes | 5 |  |
| update-token (as > Do: show) | 5 | yes |
| macro DM Helper pass | 5 |  |
| macro YouTube Music play | 5 |  |
| macro Scene Maker meet | 5 | yes |
| roll-dice | 4 |  |
| macro YouTube Music status | 4 |  |
| PowerShell | 4 |  |
| manage-actors (as > Do: xp) | 3 | yes |
| macro DM Helper accounts list | 3 |  |
| get-token-details | 3 |  |
| manage-effects | 3 |  |
| macro YouTube Music resume | 3 |  |
| search-character-items | 3 |  |
| macro | 3 |  |
| get-world-info | 2 |  |
| manage-actors (as > Do: sheet) | 2 | yes |
| list-documents | 2 |  |
| list-combats | 2 |  |
| macro DM Helper place | 2 |  |
| macro DM Helper accounts due | 2 |  |
| macro DM Helper accounts close | 2 | yes |
| ping-canvas | 2 |  |
| macro YouTube Music stop | 2 |  |
| switch-scene | 2 |  |
| assign-actor-ownership | 2 |  |
| list-canvas-elements | 2 |  |
| macro Scene Maker reveal | 2 | yes |
| macro DM Tools narrate | 1 | yes |
| update-token hidden+name | 1 |  |
| macro DM Helper who-has | 1 |  |
| macro DM Helper pages write | 1 |  |
| get-world-time | 1 |  |
| list-characters | 1 |  |
| list-chat-messages | 1 |  |
| get-canvas-view | 1 |  |
| macro DM Helper soundscape | 1 |  |
| macro DM Helper soundscape play | 1 | yes |
| macro YouTube Music loop | 1 |  |
| macro YouTube Music pause | 1 |  |
| list-users | 1 |  |
| list-actor-ownership | 1 |  |
| update-token sight | 1 |  |
| macro DM Helper wages left | 1 | yes |
| delete-tokens | 1 |  |
| macro Sandbox setup reset | 1 |  |
| macro DM Tools fx | 1 | yes |
| macro DM Helper accounts give | 1 | yes |
| set-door-state (as > Do: door) | 1 | yes |
| update-token x+y | 1 |  |
| change-combat-turn | 1 |  |
| get-scene-image | 1 |  |
