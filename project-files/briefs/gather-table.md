# Brief: gather the table before the DM answers

Status: READY TO BUILD, not queued (Dustin or the coordinator places it). Dustin answered "recc" to
all six questions on 2026-11-23, 4:38 AM ET, so every recommended answer under "Decisions" is his
decision: do not re-ask.
Spec issue: #57 (opened 2026-11-23).
Thread: "Cut the DM's usage with code" (design, Fable, 2026-11-23).
Asked by Dustin 2026-11-23: "work on 5", the fifth of six usage ideas offered after "think outside
the box": lines the players type close together reach the DM as one turn.
One build: an Opus cloud thread, then the PC step.
Builds on #35 (the gatekeeper sorts every typed line first) and takes one decided piece out of the
chat design (#25 Build 1): "lines that arrive while the DM is busy go to it together". Read
`dm-in-chat.md` ("Lines that arrive while the DM is busy") and `haiku-gatekeeper.md` with its "First
PC step" section first.

## Goal

When two or three players type within a few seconds of each other, the story DM (Sonnet) answers
them in one turn, not one turn each. It waits only while another player is really typing, and never
long. Playing alone, nothing changes. Generic: nothing here knows a campaign, a PC or a player.

## Why

- Every line a player types is its own inbox item and its own DM turn (`bridge.py` `say()` to
  `_queue` to `_worker`), and every turn re-reads the whole conversation (about 90K to 230K tokens).
- In the three-player sandbox playtest of 2026-11-20 the DM answered in 2 to 10 seconds, so it was
  nearly always idle when the next line came: 96 player lines got 119 replies. Merging only what
  queues while the DM is busy (the piece decided in #25) would catch little of that; the short wait
  is what turns three lines into one turn.
- It also answers a complaint from that night: replies crossed each other because each line was
  answered alone.
- Nobody has counted how often lines from different players fall within 15 seconds of each other.
  No estimate was given to Dustin. **The PC step starts by counting**, from the line times in the
  panel's saved conversations.

## Decisions (Dustin, 2026-11-23: "recc" to all six)

1. **How long the DM waits:** only while another player is actually typing, and 15 seconds at
   most. If nobody else is typing it answers at once, as now. Playing alone never has a wait.
2. **What the players see while it waits:** the sender's own line shows at once, and the DM's
   status line says who it is waiting for ("waiting for Sable to finish typing").
3. **It never waits** in a fight, for a private whisper or for a roll result. Those go straight to
   the DM as now.
4. **Lines typed while the DM is already answering** go to it together as one turn. Decided in the
   chat design (#25 Build 1) and not built: build that piece now, here, and leave the rest of the
   chat rework where it is in the queue.
5. **One reply answers each player by name,** a little longer when it answers two or three, up to
   about 200 words.
6. **On in the sandbox and the campaign alike** after its Foundry test, with one setting for the
   wait length. 0 turns the waiting off.

Kept: Rule Zero (one player's line never becomes another PC's action); private whispers stay
private and stay a turn of their own; the gatekeeper still sorts every typed line first; no guide
slimming; the DM's model stays Sonnet 5.5.

## Design

### 1. The typing signal

- Each player's window says when its player is typing a line for the table, through the same road
  a typed line takes (`panel.js` `api()`: straight to the bridge on the PC, else over the module
  socket through the table GM's window): `POST /typing {mode, on, pc}`; over the relay the table
  GM's window puts the socket's sender in `user_id`, never what the body says, as it does for
  `/say`. A socket message wakes a background Gamemaster window; no timer there is relied on
  (#35's lesson).
- "Typing" is: a keystroke in the box within the last 4 seconds and at least two characters in it.
  The window sends `on: true` when that starts and again every 2 seconds while it lasts, and
  `on: false` when the line is sent, the box is emptied, or 6 seconds pass with no keystroke. Text
  left sitting in a box is not typing.
- Which boxes: the panel's typing box, and Foundry's own chat box for a line that would reach the
  DM. Not counted: the panel's Private mode, a chat line that starts with `/w`, `/rules`, `/bug`,
  `/map`, `/look` or `/r`, and a login that plays no PC in this mode. New `malus-narrator/typing.js`
  holds the pure parts (when to send what) and the two listeners; `panel.js` calls it.
- The bridge keeps, per mode, who is typing and when they last said so. Someone counts as typing
  for 6 seconds after their last `on: true`. Nothing of what they type is sent, only that they are.

### 2. The hold (decisions 1 to 3)

A new pure module `panel/gather.py`; the bridge calls it wherever a typed line is about to go to
the DM (`_queue("player", ...)` from `say()` and from `_gate_to_dm`, and the put in `_chat_to_dm`).
The gatekeeper has already had the line, and the line is already in the panel's log as typed.

- **Straight through, no hold:** the wait is 0; a fight is on (`_fight_on()`); the fight desk has
  the fight; the DM is busy or something is already queued (section 3 merges those); nobody else
  is typing after a grace of 0.8 seconds. A whisper and a roll result are never held (they do not
  come this way).
- **Held:** otherwise the line waits in that mode's hold. Lines that come while it is open join
  it, in the order typed.
- **Let go**, as one turn, at the first of: nobody at the table is typing any more (the sender
  writing a second line counts as typing); 15 seconds since the hold's first line (`wait_seconds`);
  every player at the table who plays a PC in this mode has a line in the hold; a fight starts; a
  roll result or any other turn for the DM is about to start (it takes the held lines with it, so
  nothing is answered out of order).
- The clock starts when the line was typed, so the gatekeeper's second is inside the 15, not on
  top of it.
- An alert or quiet-table turn is not started while a hold is open, and neither is a refresh
  (`refresh.blocks` gains "lines held"). The quiet timer already started over when the line came.
- A private whisper that comes while a hold is open goes to the DM at once, alone; the hold
  carries on.
- The hold is checked by the bridge's twice-a-second tick and on every `/typing` and `/say`, so
  letting go never waits on a timer in a browser.

### 3. Together while the DM is busy (decision 4)

- When the worker takes a line from the inbox it also takes every other line already waiting
  there that may ride along, in order, up to `max_lines` (8): players' lines (also `[OOC chat]`
  lines for the DM), roll results and fight result lines. Never merged: a private whisper (its
  answer must stay private), an alert, a quiet-table nudge, a handover or start-up turn, a `fix`
  turn (`do-lines.md`), and the "Combat started" message (it carries every PC's view and sets the
  scene mark). Those keep their place in the order.
- While the fight desk has a fight its messages are handled one at a time, as today (see
  "Readings I chose").
- This is the #25 Build 1 piece, word for word: "together, in one turn, named, in order: player
  lines, roll results and fight results. A private whisper stays a turn of its own. Alert and
  quiet turns are unchanged." #25 Build 1 finds it built.

### 4. The prompt

- One line alone is today's prompt, unchanged.
- Several lines:

      [These came in together, in this order. Nobody waited for an answer in between. Answer them in one reply.]
      [As <PC>, played by <player>] I check the notice board.
      [As <PC>] I ask the innkeeper about rooms.
      [Roll made in Foundry] <PC> rolled Perception: 23 against 30, +1 SL, Success.

  Each line keeps the head it has today. The digest, alerts riding along, the NPC card block and
  the scene mark come once, as for a single line. Each sender's "In view" block rides once per PC
  (the newest), and the card block is built from all the lines.
- The huddle and break notes (`back_to_play`) are added once.
- The panel's log, the scribe's feed and the gate's watch log keep one entry per line, as typed:
  nothing about the merge shows at the table.

### 5. What the table sees (decision 2)

- `GET /state` gains `waiting: {for: [player names], since}` while a hold is open, and the status
  line reads "waiting for <name> to finish typing" (two names joined with "and"; more: "the
  others"). It is not shown as "The DM is thinking". `panel.js` draws it where the busy line is.
- The sender's line appears in the log the moment it is sent, as now.
- GM logins see the same line. Nothing is posted in chat and nothing is spoken.

### 6. The guide (`dm-kit/CLAUDE.md`, about eight lines)

- Under "Sharing the spotlight": a prompt may carry several lines that came in together, each with
  its speaker, in the order typed. Answer them in one reply: every PC who spoke or acted gets their
  answer by name, in the order that keeps the scene clear, and nobody is skipped. One player's
  line is never another PC's action (Rule Zero). End on one question, as ever.
- Under "Your voice", "Talk in beats": a reply that answers two or three players may run to about
  200 words (decision 5); one that answers one player keeps to 80 to 150.
- "Rules: how we resolve things": several roll results in one prompt are each told, in order.
- The fight desk's guide is cut from "Your voice", so it gains the length rule; the desk's
  messages are not merged, so nothing else changes for it.

### 7. Settings, logs

- `panel\gather-config.json`, read on each use, changed on Dustin's word only, no panel button:
  `{"wait_seconds": 15, "grace_seconds": 0.8, "typing_fresh_seconds": 6, "merge_busy": true,
  "max_lines": 8}`. `wait_seconds: 0` is decision 6's "off" for the waiting; lines that queue
  while the DM is busy still go together. `merge_busy: false` is for tests only.
  `breath_seconds` 1 (0 to 5; #234, 2027-01-02): in a fight, a roll or a table event waits that long before it gets a turn, so news of one second is one turn.
- `POST /gather {mode, set: {wait_seconds}, seconds}` is the PC test's own switch for a while,
  never written to a file. `GET /gather`: the settings, who is typing, the hold now, counts.
- Each turn's line in `usage.jsonl` gains `lines` (how many typed lines and rolls it answered) and
  `held_ms` (how long the first of them waited). `usage_report.py` gains "Lines per DM turn": the
  night's lines, turns, the turns saved (lines minus turns) and the longest and median wait.
  `panel\logs\gather.log`: one JSON line per hold (who was waited for, why it was let go, how
  long). Check Malus gains a line "Gather" (the wait setting, the last hold).

## Readings I chose (not Dustin's decisions; tell him if asked)

- **A hold also ends when everyone at the table has typed a line**, and when a roll or any other
  turn is about to start. Both only shorten the wait.
- **The sender typing a second line counts as typing**, so a thought split over two lines is one
  turn. Still 15 seconds at most from the first line.
- **In a fight nothing is held, but what queues while the DM is busy still goes together**: that
  is the chat design's own wording (fight results included).
- **The fight desk's messages are not merged in this build.** Its hand-back answers one message,
  and its turns are cheap. A later step once this has run a night.
- **Foundry's chat box counts for typing** only for lines that would reach the DM, so this keeps
  working when #25 Build 1 moves play into the chat.
- The numbers 0.8, 4 and 6 seconds and 8 lines; the names `gather.py`, `typing.js`, "hold".

### Readings the build chose (2026-11-25, not Dustin's decisions; tell him if asked)

- A line on its way through the gatekeeper counts as typing until it comes out (30 s at most), so a hold
  waits for it however long Haiku takes.
- A GM login counts at the table only once it has typed in the last 10 minutes: the table's window is open
  all night. Player logins count while logged in (hand.js says who is).
- The busy merge steps over a whisper only; anything else that may not ride (an alert, a nudge, a handover,
  a ready check's word, "Combat started") ends it. A ready check's word lets the held lines go first.
- The one typing sees "waiting for you to finish typing" in their own window; the others see their name.
- In Foundry's chat box plain lines and /ic, /ooc, /emote, /me count as typing; every other slash command
  does not. A sent line sends no "off": the line itself tells the bridge, so an "off" racing it over the relay
  can never let a hold go a moment early.
- `POST /gather {set: {fight: true}}` is the PC test's stand-in for a fight (check 5).

## Meets other builds

- Shared files (`bridge.py`, `panel.js`, `dm-kit/CLAUDE.md`): one build at a time
  (`project-memory/build-queue.md`). On 2026-11-23 session opening (#27), fight effects (#50), the
  GM window's self-reload and lights that burn (#51) hold changes to some of these on branches,
  waiting for PC steps. Start from `main` after they land, or agree the order with the coordinator.
- The chat design (#25 Builds 1 and 2) reworks `say()`, `_deliver` and the panel. It owns the
  routing of typed lines; this brief owns the hold and the merge. Whichever is built second keeps
  the other's tests green. The typing signal must then listen to the chat box (section 1 already
  says so) and the status line moves to the strip.
- Rolls, nudges and watches on Haiku (#54): its roll desk takes a briefed roll before it reaches
  the queue, and its own wait for several PCs' rolls is separate. A roll that does reach the DM
  merges as section 3 says.
- Do lines (#56): a `fix` turn is never merged and never held.
- The gatekeeper (#35): unchanged; the hold starts after its verdict, on the line's own clock.
- Fresh conversations (#31): no refresh while a hold is open.

## Out of scope

- Any wait when nobody else is typing. A "send now" button. Holding rolls. Merging for the fight
  desk. Grouping enemy turns in a fight (explained to Dustin, not asked for).
- Moving play into Foundry's chat (#25). A panel button for the setting.

## Touches

`dm-kit/panel/bridge.py`, new `gather.py`, `gather-config.json`, `test_gather.py`, `refresh.py` (the
"lines held" block), `usage.py` and `usage_report.py`, `check_malus.py`; `malus-narrator/panel.js`
(the typing calls, the waiting line), new `typing.js`, `module.json` if it lists files;
`tools/test/typing.test.mjs`; `dm-kit/CLAUDE.md` (section 6); `dm-kit/build-test/gather/` (the
count and the PC test). Nothing in the Foundry world changes, so no world change file. The
Gamemaster window and each player's window need F5 after the push (module code).

## How to check it worked

Cloud: the Python and node tests, `node --check`, a parse of each changed JSON file.
`test_gather.py` with a faked clock: a line with nobody typing goes at once; with someone typing it
is held and let go when they stop, when they send, at 15 seconds, and when everyone has a line in;
a stale "typing" older than 6 seconds counts for nothing; the sender's own second line holds; no
hold in a fight, with the desk on, with the wait at 0; a whisper during a hold goes alone and the
hold carries on; a roll during a hold takes the held lines with it; the busy merge takes players'
lines, rolls and fight lines in order and leaves a whisper, an alert, a nudge and "Combat started"
alone; the merged prompt has its head once, each line's own head, one view per PC; one line alone
is byte for byte today's prompt; no alert, nudge or refresh starts during a hold; the usage line
carries `lines` and `held_ms`. `typing.test.mjs`: when `on` and `off` are sent for keystrokes,
sends, an emptied box, Private mode and the skipped slash commands.

PC step (sandbox, no player in the game; `docs/agents/pc-step.md`):

0. **The count.** `dm-kit/build-test/gather/count-lines.mjs` reads the saved conversations
   (`panel\logs\tutorial-*.json`, `session-*.json`, `state*.json`: role, text, t): how many player
   lines came within 5, 10 and 15 seconds of another player's line, and how many DM turns that
   would have been. Write the table into "What the count found" below and tell Dustin the figure.
1. Two stand-in players through the hidden login and a second test login (or the test's own
   `/typing` and `/say` calls with two user ids): B is typing when A sends; A's line shows at once,
   the status line names B, and when B sends, the DM answers both in one turn (`usage.jsonl`:
   one turn, `lines: 2`).
2. B types and never sends: A's line goes after 15 seconds, no sooner than 14.
3. Nobody else typing: A's line goes at once (`held_ms` under 1500).
4. Three lines sent while the DM is answering another: one turn answers all three, in order, and
   a whisper sent among them is answered alone and privately.
5. A fight on: nothing is held. A roll during a hold: one turn with the roll and the held lines.
6. The reply to a merged prompt answers each PC by name and acts for none of them. Read by the
   tester from the reply text, no judge call: at most three such turns.
7. The wait set to 0 with `POST /gather`: no hold, and the busy merge still works.
8. A real player window on another computer is not needed for the PC step; Dustin's first
   sandbox night with Sable or Riki at the table is the real test of the typing signal over the
   relay. Read `gather.log` and "Lines per DM turn" in `usage_report.py` after it.

Keep the model turns of a run under fifteen, start from a fresh sandbox conversation, and after a
fix re-run only the checks it touched (`--only N`).

A build is finished when its PC step has passed (workflow rule 5).

## What the count found

PC step, 2026-11-25 (commit c3f5aef), 25 saved conversations in `panel\` and `panel\logs\`. A line's time is
when the bridge took it in; "with gathering" is an upper bound (the real hold waits only while the other player
is typing).

Sandbox: 16 conversations with players' lines, 8 of them with two or more players.

| Within | Players' lines | Within that of another player's line | DM turns now | With gathering (at most) | Turns saved |
| --- | --- | --- | --- | --- | --- |
| 5 s | 444 | 20 | 444 | 426 | 18 |
| 10 s | 444 | 44 | 444 | 405 | 39 |
| 15 s | 444 | 68 | 444 | 386 | 58 |

Campaign: 6 conversations with players' lines, 2 with two or more players; no line came within 15 s of another
player's (101 lines, 0 turns saved).

So far about one turn in eight at most (58 of 444) in the sandbox, where two or three players were at the table;
most nights so far were one player. The real figure comes from a night with Sable or Riki: `gather.log` and
"lines per DM turn" in `usage_report.py`.
