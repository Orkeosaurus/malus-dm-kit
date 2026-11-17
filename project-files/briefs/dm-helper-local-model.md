# Build brief: DM Helper local model (chat screen and scribe)

Design thread: "Add a local model to the DM Helper", 2026-11-17 (Fable). Build on Opus.
Status: DRAFT. Written on the recommended answers; decisions marked (PENDING) are not Dustin's
yet. Do not build until this line says READY TO BUILD.

## Goal

A small, free model running on Dustin's own PC does two chores for the DM Helper, so the paid
DM (Claude Code behind the "Talk to the DM" panel) spends fewer turns and forgets less:

1. **Chat screen.** Decide, for each line of Foundry table chat, whether it is meant for the DM
   (send it now) or is table talk (hold it for the next digest). Today a two-word regex does this.
2. **Scribe.** Keep running notes of the story as it is played, and a short story-so-far, so
   nothing is lost when a game ends without the DM's end-of-session write-up.

Claude stays the decision-maker. The local model never speaks to players, never changes
Foundry, never writes `campaign-log.md`, and everything it does has a plain-code fallback.
Everything is campaign-neutral: no scene, actor, player or plot name in code or prompts.

## Decisions

Made earlier (Dustin, 2026-11-17; do not re-ask): the local model is part of the DM Helper and
is the second build (D0, D5 of `briefs/dm-helper-awareness.md`); table chat that isn't for the
DM is held (D6); Foundry chat is the out-of-character channel and is never an in-game action
(his rule of 2026-11-15); build generic; Claude decides.

This thread (PENDING until Dustin answers; recommended option shown):

- **L1 (PENDING). Engine and model.** His KoboldCpp at
  `J:\Claude Projects\ERP\koboldcpp\koboldcpp.exe` (v1.123.1), used in place, with a new plain
  4B-class model file downloaded to J:. Nothing on C:, Ollama untouched, his Roleplay AI
  launcher and the Stheno model untouched. Two candidates are tried and the better one kept.
  His yes covers the two downloads (about 3 GB each).
- **L2 (PENDING). When it runs.** Only during a game. The bridge starts it when someone talks to
  the DM and stops it after 30 minutes with no game. If there is not enough free video memory
  (for example his Roleplay AI is running), it stays off and the fallbacks apply.
- **L3 (PENDING). The screen may overrule the simple rule both ways.** It may hold a question
  that is plainly player-to-player and send a line that is plainly for the DM though it has no
  question mark. Unsure means send. A line that names the DM always goes. Model off or slow:
  today's rule.
- **L4 (PENDING). The story-so-far is for the DM only.** GM-only notes files; the campaign log
  stays the master record and only the DM writes it; players get their recap from the DM.
- **L5 (PENDING). Name notes ("lorebook") are a separate build** after this one.
- Settled from standing rules, not asked: generic; the tutorial gets no scribe notes; private
  whispers are recorded word for word by code (never passed through the model), marked private,
  because the notes are GM-only and are never shown to any player, Dustin included.

## Facts measured on the PC (2026-11-17, 10:05 UTC)

- RTX 5060, 8151 MiB. With Foundry, a Chrome tab, Discord and the desktop open: 3753 MiB used,
  4144 MiB free. The model plus its context must fit in about 3.5 GB. That rules out the Stheno
  8B file (5.7 GB) beside Foundry, apart from it being a roleplay tune.
- KoboldCpp 1.123.1 (`koboldcpp.exe --version` prints it and exits, loading nothing). Dustin's
  `Launch Roleplay AI.bat` uses port 5001 with
  `--usecublas --gpulayers 99 --contextsize 16384 --flashattention --quantkv 1 --skiplauncher`.
- Ollama 0.40.16 is a running service on 127.0.0.1:11434 with only `llama3.2:3b` (C:).
  Free space: C: 14.4 GB, J: 169.1 GB. CPU i7-14700F, 31.8 GB RAM. Bridge Python is 3.10.6.

## How it works today (read from the live code 2026-11-17)

- `Malus DM\panel\bridge.py` (127.0.0.1:30777) runs Claude Code headless per mode (`campaign`
  on claude-sonnet-5-5, `tutorial` on claude-haiku-5-5). `watch.py` holds the pure digest and
  alert code; settings in `watch-config.json`; unit tests in `test_watch.py`.
- The chat seam: `panel.js initChatBridge` posts every table-chat line to `/say` with
  `kind: "chat"`, `chat` (the bare text) and `author`. `DM.say` calls `W.chat_for_dm(line)`
  (regex `\?|\b(dm|gm|claude|tutor)\b`). True: the line goes to the DM as `[OOC chat] ...`, one
  turn. False: it is buffered as a `chat` event and rides in the next digest as
  `Table chat: <who>: <text>`. The DM's instructions say never to answer a held line.
- `DM._compose` builds each prompt: the clock line (campaign), alert lines, the digest, then
  the message. `self.state["session_id"]` is None until the first reply of a new conversation.
  A conversation is resumed for 8 hours (`RESUME_HOURS`); "New" archives it to `panel\logs`.
- History entries (`DM.add`) hold table-facing text only: `player`, `roll`, `dm`, `note`,
  `error`. Whisper blocks are cut out of DM replies by `_take_whispers` and queued through
  `add_whisper`; a player's whisper reaches the DM as a `raw` prompt (`WHISPER_PROMPT`) and is in
  history only when sent from the panel itself (`private: true`).
- The DM's memory between conversations is `campaign-log.md` and `campaign-arc.md`, read at
  session start and updated by the DM "after each session". If the players just stop, that
  update never happens and the night survives only in `panel\logs` and the action log.

## What to build

### 1. `panel\local_model.py`: the engine, behind one small interface

No bridge, Foundry or Claude imports, so it can be tested alone.

- `ask(messages, max_tokens, temperature, timeout) -> str | None` posts to an OpenAI-style
  `/v1/chat/completions` URL from the config. None on any error or timeout; never raises.
  Because only this URL is used, any OpenAI-compatible server works (KoboldCpp, Ollama's
  `http://127.0.0.1:11434/v1/chat/completions`, llama-server) by changing the config.
- **Process manager** (when `manage_process` is true):
  - `ensure()` is called when someone talks to the DM. If the server already answers on the
    configured port, use it. Otherwise check free video memory with
    `nvidia-smi --query-gpu=memory.free --format=csv,noheader,nounits`; below
    `min_free_vram_mb`, do not launch, set state `unavailable` with the reason, and do not
    check again for 5 minutes. Otherwise launch KoboldCpp hidden (creation flag 0x08000000),
    output to `logs\local-model.log`, and poll until it answers (state `starting`, then
    `ready`). Launching never blocks a player's message: until `ready`, callers get None.
  - Write `panel\local-model.pid` (pid and exe path). On bridge start, a live process matching
    the pid file is adopted as the bridge's own. The bridge only ever stops a process it
    started; it never touches anything on port 5001.
  - `idle_stop_minutes` after the last message to any DM, and once the scribe has nothing
    pending (section 3), stop the process (`taskkill /T /F /PID`, as the bridge does for
    Claude) and delete the pid file. State `off`.
- Thinking must be off for both candidates (Qwen 3.5 small models have it off by default;
  Gemma 4 thinks only when the system prompt starts with its think token). Strip any
  `<think>...</think>` block from answers anyway.
- **Config** `panel\local-config.json`, created with defaults and read on each use, same
  pattern as `watch-config.json` (bad values fall back to defaults):

  | key | default | meaning |
  |---|---|---|
  | `enabled` | true | the panel's switch; false = every fallback, no process |
  | `url` | `http://127.0.0.1:5002/v1/chat/completions` | the model server |
  | `model_name` | "" | sent as `model` (Ollama needs it; KoboldCpp ignores it) |
  | `manage_process` | true | false = never start or stop anything, just use `url` |
  | `exe` | `J:\Claude Projects\ERP\koboldcpp\koboldcpp.exe` | |
  | `model_file` | set by the build to the winning file | |
  | `port` | 5002 | never 5001, which is his Roleplay AI |
  | `launch_args` | set by the build | e.g. context size, GPU layers, `--skiplauncher`, `--quiet` |
  | `min_free_vram_mb` | set by the build (model need plus 300) | launch guard |
  | `idle_stop_minutes` | 30 | |
  | `screen_chat` | true | use the model for the chat screen |
  | `screen_timeout_seconds` | 3 | then the simple rule decides |
  | `scribe` | true | keep notes |
  | `scribe_modes` | ["campaign"] | the tutorial gets none |
  | `scribe_chunk_chars` | 3000 | new text needed before a notes pass |
  | `scribe_idle_minutes` | 10 | or this long with something pending |
  | `story_block_words` | 300 | size of the block given to a new conversation |

- `GET /state` gains `local: {state, reason}`. `POST /local {on: bool}` flips `enabled` (off
  also stops the bridge's own process at once).

### 2. Chat screen (the seam in `DM.say`)

Replace the single call to `W.chat_for_dm` with `screen(line, recent)` returning
`(send: bool, how: str)`. Keep `W.chat_for_dm` unchanged: it is the fallback rule. Order:

1. `hold_table_chat` off: send (as today).
2. The line names the DM (`\b(dm|gm|claude|tutor)\b`): send. No model call.
3. `screen_chat` on and the model `ready`: ask it. `DM` or `UNSURE`: send. `TABLE`: hold.
   Anything else, an error or a timeout: step 4.
4. The simple rule: a "?" sends, anything else holds.

The model call: temperature 0, a few tokens out, one word back. Give it the line, its author,
up to the six most recent table-chat lines of the last five minutes (held or sent), and the
last 300 characters of the DM's latest reply, so "yes" after a DM question is understood. The
instructions define the labels in generic terms and carry a handful of examples:

- `DM`: a question about the rules or the state of the game; a request to the game master
  (undo, fix, repeat, wait, recap, "I misclicked"); an answer to something the game master
  just asked; an in-game action or speech typed in the chat box by mistake.
- `TABLE`: players talking to each other, jokes, reactions, real-life talk, thinking aloud,
  a question put to another player by name.
- `UNSURE`: cannot tell.

Do not depend on JSON or grammar support: parse the first word, case-insensitive.

When the model holds a line that the simple rule would have sent (it has a "?"), the held chat
event gets `screened: true` and the digest renders it as
`Table chat: <who>: <text> (held: read as player-to-player)`. That mark is the DM's safety net
(section 5). One line per decision goes to `logs\screen.log`: time, mode, how it was decided
(`named`, `model`, `rule`), the label, milliseconds, and the first 80 characters. That log is
how wrong calls get found and the examples tuned.

### 3. Scribe (`panel\scribe.py` pure parts, a worker thread in the bridge)

**The feed.** The bridge appends one JSON line per item to `panel\scribe\feed-<mode>.jsonl`,
for modes in `scribe_modes` only, whether or not the model is running:

| kind | from | text |
|---|---|---|
| `player` | `DM.say`, kind player | the message as sent to the DM |
| `roll` | `DM.say`, kind roll | the roll line |
| `dm` | the reply stored by `_reader` | table-facing text; `> (OOC)` lines kept, marked ooc |
| `ooc` | chat lines sent on to the DM | `<who>: <text>` |
| `facts` | `_compose` | only the digest's vital, condition and item lines |
| `whisper_in`, `whisper_out` | `DM.say` kind whisper; `add_whisper` | who, which PC, the text |

Not fed: held table chat, movement, doors, alert and quiet prompts, errors. `scribe\state.json`
keeps a pointer to the last feed line already noted, so a bridge restart or a night with the
model off loses nothing: the scribe catches up the next time the model is ready.

**A notes pass** runs in one background worker (never more than one model call at a time; the
chat screen has priority) when the un-noted feed text reaches `scribe_chunk_chars`, or
something is pending and nothing new has arrived for `scribe_idle_minutes`, or "New" is
pressed, or the model is about to be stopped for idleness. At most about 6000 characters go
into one pass; more pending means more passes.

- The prompt gives the last 15 bullets already written (for names and continuity) and the new
  transcript, and asks for 3 to 8 short past-tense bullets: who did what, where, what was
  learned, what was promised or owed, what changed hands, and each new NPC with a few words on
  who they are. Only what the text says; names spelled as in the text; no guesses about what
  anyone thinks or plans; out-of-character talk ignored except a rules ruling by the game
  master, noted as `Ruling: ...`. Temperature about 0.2.
- The result is appended to `panel\scribe\notes\<session date>.md` under a time heading
  (`### 21:40 to 21:55`). After the model's bullets, code appends the chunk's `facts` lines
  unchanged as `- [table] ...`, and each whisper word for word (cut at 300 characters) as
  `- (private, <PC> to the DM) "..."` or `- (private, the DM to <PC>) "..."`. Whisper items
  are never put in the model's transcript.
- The session date is the local date of the first feed item after a gap of 6 hours or more, so
  a game that runs past midnight stays in one file.
- A pass whose answer is empty, over 1500 characters, or not a bullet list is retried once,
  then the chunk is written as `(not summarised; see the feed)` and the pointer moves on.

**The rollup.** Just before the bridge stops the model for idleness, and for any earlier
session date that has bullets but no rollup, the model condenses that date's bullets into one
entry in `panel\scribe\story-so-far.md`: a heading with the session date, one paragraph of at
most 150 words, and up to five loose ends. Bullets too long for the context are condensed in
halves first. An entry for a date is replaced if play went on after it was written. Private
lines are left out of the rollup. When the file passes about 2000 words, the oldest entries
are moved unchanged to `story-archive.md` and replaced by one "Earlier" paragraph.

**Handing it to the DM.** On the first prompt of a new conversation in a scribed mode
(`session_id` is None), `_compose` adds, after the clock line and before alerts and digest:

```
[Scribe's notes, from the DM Helper's local model. A memory aid, not canon: campaign-log.md
wins, and the action log is the record. Never read this out.]
<the newest story-so-far entries, newest last, up to story_block_words>
<if the latest session date has notes but no rollup yet: its bullets, up to 40 lines>
Full notes: panel\scribe\notes\<date>.md and panel\scribe\story-so-far.md
```

Nothing is added when there are no notes. The block goes in the prompt only, not in the panel
history. Resumed conversations get nothing: the DM already has its own context.

### 4. Panel (`panel.js`, both copies)

One GM-only toggle next to "Alerts" in the title bar: "Scribe: on/off", calling `POST /local`.
Its tooltip shows the state from `/state` (`ready`, `starting`, `off`, or `unavailable` with
the reason, e.g. "not enough free video memory"). Nothing changes for players.

### 5. DM instructions (`Malus DM\CLAUDE.md`; keep Rule Zero and every standing rule intact)

- "Out-of-character chat": a held line marked `(held: read as player-to-player)` is the one
  kind of held line the DM may answer, briefly on a `> (OOC)` line, and only if it is plainly
  a question to the DM after all. Add one sentence: when an `[OOC chat]` line is plainly a
  player trying to act or speak in the game, answer `> (OOC)` that in-game actions go in the
  Talk to the DM panel; it is still not an action (the 2026-11-15 rule stands).
- New short section "DM Helper: the scribe", written for a Sonnet-class reader: what the
  `[Scribe's notes ...]` block is; that a small local model wrote it, so a detail that matters
  is checked against the campaign log or the action log before it is relied on; that it is
  never read aloud and never mentioned to players; where the files are; that `(private, ...)`
  lines are secrets between one player and the DM.
- "Before each session", step 1: if the newest scribe entry is later than the last "Session
  log" paragraph in `campaign-log.md`, the last write-up was missed: write it now from the
  notes, then carry on.
- "After each session": read that night's `panel\scribe\notes\<date>.md` when writing the
  update, instead of rebuilding the night from memory. The DM still writes the campaign log.
- "The action log": one line saying the scribe's notes are the quick way to look back and the
  action log the exact one.

### 6. `panel\README.md`

A short paragraph: what the local model does, that it starts and stops by itself, the Scribe
switch, and where the notes and `local-config.json` are.

## Choosing the model (do this first; it decides `model_file` and `launch_args`)

1. Candidates: **Gemma 4 E4B** (Google, April 2026, Apache 2.0) and **Qwen 3.5 4B** (Alibaba,
   March 2026; confirm its licence). Take a 4-bit GGUF (Q4_K_M or the publisher's equivalent)
   from the maker's own Hugging Face repo, or from unsloth or bartowski, and check the file's
   SHA-256 against the repo page. Save to `J:\warhammer fantasy roleplay\Malus DM\local-model\`.
   Confirm KoboldCpp 1.123.1 loads each; do not update or replace his KoboldCpp.
2. With Foundry open on a scene, load each on port 5002 and read `nvidia-smi`. Start at 8192
   context; if total use passes 7.6 GB, step down (6144, 4096, `--quantkv 1`, fewer GPU
   layers). Record tokens per second.
3. Run both on the two fixed tests under "How to check it worked" (screen cases, scribe
   transcripts). Keep the one with no missed must-send line and the fewer unsupported scribe
   bullets; on a tie, the one using less video memory.
4. If neither passes, try `llama3.2:3b` through Ollama's URL as a last resort for the chat
   screen only, turn `scribe` off, and say so plainly. Do not move Ollama's models.
5. Leave the losing file where it is and tell Dustin its path and size (deleting was blocked
   by permissions once; it is his to remove).

## Out of scope (do not build)

- Name notes / lorebook (L5), offstage clocks, the hireling wage ledger.
- Any player-facing story journal or recap written by the local model (L4).
- The local model answering players, writing `campaign-log.md`, calling Foundry, or choosing
  anything about the game.
- Changing `watch.js`, `log.js`, voice, whispers delivery, handouts, combat lines, the alert
  rules, `start-malus.ps1`, his `Launch Roleplay AI.bat`, SillyTavern, Stheno, or Ollama's
  setup. Updating KoboldCpp.
- Any campaign, player or character name in code, prompts or test cases.

## What it touches (back all of these up first, rule 4)

- `panel\bridge.py` (`.pre-local.bak`): the seam in `DM.say`, feed taps, the first-prompt
  block in `_compose`, `/local`, `/state`, the idle stop in the existing half-second loop.
- `panel\watch.py` and `test_watch.py` (`.pre-local.bak`): the `screened` mark on held chat.
- New: `panel\local_model.py`, `panel\scribe.py`, `panel\test_scribe.py`,
  `panel\local-config.json`, `panel\scribe\`, `panel\tests\screen-cases.json`,
  `Malus DM\local-model\`.
- `panel.js`, live copy and source copy, kept identical (`.pre-local.bak`).
- `Malus DM\CLAUDE.md` (`CLAUDE.md.pre-local.bak`), `panel\README.md`.
- No world data changes, so no world backup is needed beyond Start Malus's own.
- Do not start while a session with players is under way (check the newest
  `Data\malus-log` file for recent player activity; ask Dustin if unsure). The bridge must be
  restarted and the GM client reloaded (F5) for the change to load; say so in the reply.

## How to check it worked (rule 5: tested for real, on the PC)

1. **Unit tests** (`test_scribe.py`, PC Python 3.10, model replaced by a fake): the screen
   order (named line never asks the model; `TABLE` holds; `DM` and `UNSURE` send; garbage,
   None and timeout give exactly today's `chat_for_dm` answer); `enabled` false behaves as
   today; feed and pointer survive a restart; chunking; whispers never appear in a model
   prompt and appear word for word in the notes; the session-date rule across midnight; the
   rollup replaces an entry for the same date; the first-prompt block appears only when
   `session_id` is None and only in scribed modes; the launch guard refuses below
   `min_free_vram_mb`. `test_watch.py` still passes.
2. **Screen cases.** `tests\screen-cases.json`: at least 40 generic chat lines with the
   expected label and, where needed, the preceding chat or DM line. At least 12 must-send
   lines without a question mark or the DM's name (a misclick, "can I get advantage for
   that", "what did the note say again", an answer to a DM question, an action typed in
   chat), at least 12 must-hold lines with a question mark (questions to another player by
   name, "lol what?", "anyone want pizza?"), the rest ordinary. Pass: no must-send line held;
   at least 80% of must-hold lines held; median under 1 second and none over 3 seconds with
   Foundry open.
3. **Scribe transcripts.** Feed the archived `panel\logs\tutorial-2026-11-15_043923.json` and
   `session-2026-11-13_001516.json` through the notes pass and the rollup (test output to a
   scratch folder, not `panel\scribe`). Read every bullet against the transcript. Pass: no
   bullet names a person, place, item or outcome that is not in the transcript; no bullet
   gives a player character a thought or intention; names spelled as in the text.
4. **Live, tutorial scene, tutorial copies only** (the awareness build's test switch lets the
   "Claude" login act as a player): temporarily add `tutorial` to `scribe_modes`. Type a
   table-talk question in Foundry chat and confirm it is held and shows in the next digest
   with the mark; type a DM-directed line with no question mark and confirm one DM turn;
   check `screen.log`. Play six or more exchanges, confirm a notes file appears, press New,
   and confirm the next first prompt carries the block (`debug_log_prompts`). Send a test
   whisper and confirm it is in the notes word for word and absent from the model's prompt
   (log the scribe prompts at debug level).
5. **Lifecycle.** With the bridge fresh: no KoboldCpp process until the first message; ready
   within a minute; set `idle_stop_minutes` to 2 and confirm it writes the rollup, stops, and
   frees the video memory; the next message starts it again. Do not run his Roleplay AI to
   test the guard: set `min_free_vram_mb` above the free amount instead, and confirm state
   `unavailable`, the tooltip reason, and that chat falls back to the rule.
   Confirm nothing was ever started or stopped on port 5001.
6. **Table feel.** With the model loaded and a notes pass running, pan and zoom the Foundry
   map and move a token. Report any stutter and the video memory total.
7. Clean up: remove `tutorial` from `scribe_modes`, test notes, the test switch and any debug
   flags. Say in the reply what was checked and what was not (for example a real night of
   play with three people talking).

## After the build

- Project memory: update `local-model-design.md` with the model kept, its measured video
  memory and speed, the launch line, and anything that surprised.
- DM kit: the new CLAUDE.md section is the DM-facing record; sync the copy in project files.
- Tell Dustin: press New in the panel so the DM reads the new instructions; where the losing
  model file is; and that `screen.log` after the first real session is worth a look.
