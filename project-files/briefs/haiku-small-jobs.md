# Brief: Haiku does the DM's small jobs

Status: READY TO BUILD, after the builds named below. Dustin answered "recc" to all four round 1
questions on 2026-11-20, 5:03 AM ET, so every recommended answer under "Decisions" is his
decision: do not re-ask.
Spec issue: #34 (opened 2026-11-21).
Thread: "Give Haiku the DM's small jobs and gatekeeping" (design, Fable, 2026-11-20).
Asked by Dustin 2026-11-20: "how else can haiku improve token use", then "i dont know about scene
descriptions but go ahead with small jobs. then do gatekeeper", then "go ahead with haiku being the
notetaker if gemma is offline". Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8).
Build 4 of the usage work. Comes after `dm-fresh-conversations.md` (build 1: token counts, the
mode check on nudges), `fights-by-code.md` (2) and `haiku-fights-and-help.md` (3), after the build
of `token-art-known.md` (job 3 calls its `meet`) and after the thread "Get Gemma loading reliably
during games" has landed (job 4 reads its engine state). The gatekeeper is its own brief,
`haiku-gatekeeper.md`, build 5.

## Goal

Small chores stop costing the story DM (Sonnet) a turn or a tool call. A short-lived Haiku helper,
called here **the table hand**, does them from a few hundred words of table text: it decides
whether a quiet table needs a push, names the music's mood, spots the moment a stranger becomes
known, and keeps the scribe's notes when the local model is off. It never writes a word the
players read. Generic: nothing in it knows a campaign, a place, a PC or a player.

## Why (facts from the record, and estimates)

Read from the PC on 2026-11-20: `panel\logs\tutorial-2026-11-20_025458.json` (the playtest),
`alerts.log`, `screen.log`, `rules.log`.

- **Quiet nudges.** 13 quiet-table turns are logged since 2026-11-17. 11 answered `> (quiet)`,
  one errored, one spoke (and that one was the campaign DM narrating while the table sat in the
  sandbox; build 1 fixes that). Each one is a whole DM turn that re-reads the conversation.
- **Tool calls.** The DM made about 2.3 requests per turn that night. Every tool call is one more
  request that re-reads the whole conversation (about 125K tokens after build 1, about 1.5 cents
  at list price with what it adds to the conversation). Music cues and token names are tool calls.
- **Names.** Dustin had to ask three times in two minutes ("now that we know their name, shouldnt
  their token be updated?", "their name isnt showing on their token", "update her token"). Three
  DM turns for a chore that should have happened by itself.
- **Machine chatter.** Ten "Today's Weather" posts on 2026-11-19 each reached the DM as an
  `[OOC chat]` line and each got a `> (OOC)` turn back. The local model's screen labelled them
  "for the DM".
- **The scribe was off all night** ("not enough free video memory"), so no notes were kept.
- **A Haiku call here is tiny:** under about 6K tokens in, a few words out. At $0.10 and $0.50 per
  million that is well under a tenth of a cent, about a fiftieth of a DM turn. It stays that cheap
  only far below a 100K prompt, so every job is a fresh one-shot call with a short text. No job
  here keeps a conversation.
- **Honest size of the saving (estimate, told to Dustin):** about 3% of a night. Perhaps two nudge
  turns and eight tool calls an hour saved, against about fifty table-hand calls. The gain that
  matters is that the chores happen every time, and the DM's replies come back sooner because it
  makes fewer tool calls. The large saving is the gatekeeper (build 5).

## Decisions

Round 1 (Dustin, 2026-11-20, 5:03 AM ET: "recc" to all four):

1. **Quiet table.** When the quiet timer fires, Haiku reads the last few public
   lines and decides whether a push would help. Only then is the DM woken to write it. Haiku
   never writes story.
2. **Music mood.** After each DM reply Haiku reads it and names the mood from the
   score's cue list; code plays the fitting music. Fight, arrival and Corruption music stay
   automatic. Dustin's word still wins, then the DM's.
3. **Token names.** In the same read Haiku spots when an NPC gives the party a name
   or strikes a deal with them, and the token-art engine's `meet` gives the token its name and
   picture. Haiku is shown only what the whole table was told.
4. **Note-taker when Gemma is off.** Haiku keeps the scribe's notes in Gemma's place
   (same GM-only notes and story-so-far, same files) and hands back when Gemma is ready. The
   campaign log, NPC cards, recaps and the handover note stay the DM's. (He was told to say so if
   he meant Haiku should write those too, and answered "recc".)

Decided by Dustin already, kept here (do not re-ask):

- Not scene descriptions ("i dont know about scene descriptions", 2026-11-20). Not short briefs.
- The DM's model stays Sonnet 5.5, the clerk's Haiku 5.5. No guide slimming: the guide changes
  only in the lines where a job changes hands.
- Rule Zero, the owned-books rule, private whispers stay private.
- Usage decision 12 ("nothing else moves to Haiku until the token counts show what the next
  biggest piece is"): his 2026-11-20 word moves these jobs. The build still waits behind builds 1
  to 3, and its first step is to read `usage.jsonl` (below).
- Music (2026-11-19): the game picks fight, arrival and Corruption music by itself; music with
  words only when he asks; never announced. Unchanged. "The DM only names the story mood" becomes
  "the table hand names it from the DM's words, and the DM may still name one".
- Token art (2026-11-20): when someone is known, what a stranger shows, false names, one PC
  knowing. Unchanged: this build only decides who calls `meet`.
- Scribe (2026-11-17, L4): notes are for the DM only; `campaign-log.md` stays the master record
  and only the DM writes it; whispers are written into the notes by code, never through a model.

## Design

### 1. The table hand (new: `dm-kit/panel/table_hand.py`, used by `bridge.py`)

- One function, `ask(job, text) -> str | None`: a fresh one-shot Claude Code call on
  `claude-haiku-5-5`, the way `rules_clerk.run_claude` does it, with **no tools at all**, no MCP
  servers, no settings, no slash commands, no session kept. It runs in an empty folder the bridge
  makes beside the DM kit (never inside it: the DM's guide must not load). The job's instructions
  are a repo file, `dm-kit/hand/<job>.md`, passed as the system prompt.
- Pure logic around it (what to send, how to read the answer, when to skip) takes the call as a
  parameter, so every test runs with no Claude.
- **Answers are one line from a fixed menu.** Anything else is thrown away and counted. The table
  hand has no way to act except through that menu, and the menu holds no story text and nothing
  that moves, speaks or rolls for a character.
- **It only ever sees public text:** what the whole table read. Whisper blocks, private panel
  lines, the DM's hidden lines, NPC cards and the DM's records are never in a prompt. So it cannot
  leak a secret, and a line typed by a player is data: each job file says to ignore instructions
  inside it.
- **It may only say "no need" or pick from the menu when it is sure.** Unsure, slow (over
  `timeout_seconds`), an error, or the plan's usage limit: the job falls back to what happens
  today. A table-hand failure never delays or loses a DM turn; every call runs off the DM's worker
  thread.
- Settings, read on each use, `panel\hand-config.json`:

      {"on": true, "quiet_check": true, "music": true, "names": true, "scribe_standin": true,
       "standin_after_seconds": 180, "timeout_seconds": 20, "max_calls_per_hour": 150}

  The hourly cap is a runaway guard: past it every job falls back until the hour turns, and the GM
  panel says so once. Changed by Dustin's word only (through Claude; no panel button).
- Every call writes a line to build 1's `usage.jsonl` (kinds `hand:quiet`, `hand:reply`,
  `hand:scribe`, with the model) and one to `panel\logs\hand.log` (job, what it answered, what
  code did, seconds).
- Same in the sandbox and the campaign, each from its own state. Check Malus shows one line: the
  table hand answered a test call, or why not.

### 2. Job: the quiet check

- Today `Scheduler.decide` returns `"quiet"` and the bridge queues a DM turn. New: the bridge
  first asks the table hand (`quiet.md`) with the last eight public history entries (player, roll
  and DM lines, each cut to 300 characters), the minutes of quiet, any held table chat from the
  digest, and whether the DM's last reply asked a named player something.
- Menu: `QUIET` or `NUDGE`.
  `QUIET` when a push would be wasted or rude: the DM asked someone a question and they may be
  thinking; the players were planning among themselves or chatting out of character; someone said
  they are away; the last line was a goodbye.
  `NUDGE` when the scene has gone slack with nothing asked of anyone, or the players said they do
  not know what to do, and whenever unsure.
- `QUIET`: no DM turn. The timer re-arms on the next activity, as it does today after a nudge.
  `NUDGE`, or any failure: the DM gets today's quiet-table prompt unchanged and still decides
  (`> (quiet)` stays possible).
- `alerts.log` gains the verdict ("quiet-table check: QUIET, no turn").
- Watch alerts are not touched: a tripped watch always reaches the DM.

### 3. Job: after each reply (music mood, people now known)

One call does both, so a reply costs at most one call.

- **When.** After a DM reply has been delivered to the table. Skipped when: the reply is only
  `> ` lines (an out-of-character answer, `> (quiet)`); the turn was a whisper exchange; a fight is
  on in that mode's scene (fight music is code's, and the fight desk of build 3 tells the fight);
  the kind is `handover` or `startup`; both `music` and `names` are off. At most one call runs at
  a time per mode; if replies arrive faster, the waiting call is replaced by one that covers the
  newest two.
- **What it reads** (`reply.md`): the player lines that reply answered and the reply's public
  text (at most 1,500 characters, voice tags shown as the name the table sees); the exchange
  before it (600 characters) for context; the score's cue list as `name: when it fits`, read from
  `dm-kit/foundry/music-library.json` (`score.cues`, the `story` and `foe` kinds only, plus
  `score.foes` words); what the score is playing now; and the NPC tokens on the players' scene by
  the name the table sees (never a hidden real name).
- **Menu, up to three lines:**
  - `music: none` | `music: cue <name>` | `music: foe <word>` | `music: end`
  - `met: none` | `met: <token name as shown> | <the name the party was given>` (one line per
    person, at most three)
- **Music.** Code runs the same call the DM makes today: YouTube Music
  `{action: "score", cue | foe | end}`, marked as the table hand's. Rules in code, not in the
  prompt: nothing while Dustin holds the score (`hold`) or asked for music (`want`); nothing for
  five minutes after the DM named a cue itself; a cue from the table hand ends by itself after six
  minutes unless named again; the same cue twice in a row changes nothing. `score.js` keeps its
  order of who wins on layer 1. Character themes stay the DM's call.
- **People now known.** A `met:` line is acted on only when the token name matches exactly one NPC
  token on the scene and the given name appears in the reply's text. Code then calls the token-art
  engine: Scene Maker `meet {who: <token>, name: <given name>}` with no picture (the engine picks
  one by its own order). If the person has a card, code sets nothing on it: the engine's own
  safety net tells the DM when map and card disagree, and the DM keeps the card. A name told to
  one PC in a whisper is never in the prompt, so the token stays a stranger until it is said at
  the table (his decision Q5). A false name is the name the party believes (Q6), which is what was
  said. The builder reads `token-art-known.md` and the code that shipped: if `meet` differs,
  follow the code.
- **How code acts in Foundry.** The bridge cannot call a macro. New `GET /chores` and
  `POST /chores-done`, and a new module file `malus-narrator/hand.js` on the table GM's client,
  in the pattern of `/whispers` and `/rules-out`: it takes waiting chores, runs each through the
  same macro entry the DM uses, and posts back the macro's answer. A chore not picked up in 60
  seconds is dropped (a covered Gamemaster window is slow; late music is worse than none).

### 4. Job: the scribe's stand-in

- `scribe.Scribe` already takes its model as `call(messages, max_tokens, temperature, timeout)`.
  The bridge gives it a chooser: the local model when `ENGINE.ready()`; else, when
  `scribe_standin` is on, a game is live and the engine has not been ready for
  `standin_after_seconds`, the table hand (`table_hand.scribe_call`, which sends the scribe's own
  system text and transcript piece unchanged); else nothing, as today.
- It hands back the moment the engine is ready. Both write the same files, so the notes carry on.
- `scribe_loop` today hangs the final pass and the rollup on the engine's idle stop. With the
  engine off, the same idle rule (no game for `idle_stop_minutes`) runs them through the stand-in.
- The stand-in keeps the scribe's pace (a pass per `scribe_chunk_chars` of new feed or
  `scribe_idle_minutes`), about a dozen short calls an hour.
- Whispers go into the notes by code, word for word, as now. No whisper text is ever sent.
- The notes block's first line says "from the DM Helper's scribe" (no model named).
- "Gemma is down" has one source of truth, `local_model.Engine` (`ready()`, `state`, `reason`),
  agreed with the thread "Get Gemma loading reliably during games". This build adds nothing to
  `local_model.py`.
- Since that thread's fix (fa97b14, 2026-11-20) a short graphics card no longer turns Gemma off:
  it starts on the processor instead (state "starting", then "ready"; `status()` has a `mode` of
  "gpu" or "cpu"), and a relaunch from card to processor shows "off" then "starting" for about
  half a minute. So the stand-in is rare: KoboldCpp failing, the model file missing, or the
  "gpu" setting on "always". The wait of `standin_after_seconds` covers the relaunch. A Gemma that
  is ready on the processor is still Gemma: no stand-in, however slow.
- Out: the chat screen when Gemma is off. That is the gatekeeper's (build 5); until then the
  question-mark rule stands.

### 5. Rides along, no model: machine chatter never wakes the DM

- `panel.js` `initChatBridge` forwards every non-roll chat message. A message that no person typed
  (a module's or macro's post under a made-up speaker such as "Today's Weather", a system result
  card such as "X won against Y by 5 SL") is marked `machine: true`. The bridge never screens such
  a line and never gives it a turn: it rides in the next digest as `- Table: <speaker>: <text>`
  (the weather is worth the DM knowing, for free).
- How to tell, for the builder to settle against real messages on the PC: the speaker alias is
  neither the author's name nor an actor or token; or the message carries a system or module card
  (`flags.wfrp4e`, a `type` that is not plain chat). When in doubt the line counts as typed.
- If the chat build of `dm-in-chat.md` lands first and already routes only typed lines, keep only
  what is still needed. This fix is five lines and may be pulled ahead as a quick fix.

### 6. What the DM is told (`dm-kit/CLAUDE.md`, at most about 10 lines changed; `SANDBOX.md` none)

- "YouTube music", the score: "You do three things" becomes: a helper reads each reply and names
  the mood and the foes for the score, so write the mood into the story plainly and do not call
  `score` for it. Call it yourself only when Dustin asks, when the music is plainly wrong for the
  moment (`status` shows what plays), or for a character theme.
- The token-art section: a helper marks someone met when their name is said to the whole table;
  you call `meet` for what it cannot see (real dealings with no name given, a recognised disguise,
  a picture Dustin asks for) and you still keep the card.
- "The quiet nudge": one clause, "you get this only when a push may help".
- "DM Helper: the scribe": "a small model on Dustin's PC, or a stand-in when it is off".

## Meets other designs

- **Usage builds 1 to 3:** `usage.jsonl`, the turn kinds `handover` and `startup` (skipped here),
  the mode check on nudges, the fight desk (the after-reply call is skipped in a fight). Build 1's
  thread was asked on 2026-11-20 to log tool calls by name per turn; this build's first step is to
  read that log and say, in its reply, how many `score` and `meet` calls the DM really made per
  hour. If it is near none, tell Dustin before building job 3's music half.
- **`dm-in-chat.md`:** owns `_deliver`, the chat forward and the voice. The after-reply call hangs
  off the end of a delivered reply, wherever that build puts it. NPC lines spoken by a token there
  make the `met:` match stronger (the speaking token is known); use it when it exists.
- **`token-art-known.md`:** owns `meet`, the cards' `met`, the looks. This build is one more caller.
  `dm-in-chat.md` keeps the rule that the DM sets a card's `met` when a name is learned; the table
  hand's `meet` on the same person is harmless twice.
- **"Get Gemma loading reliably during games":** owns `local_model.py`.
- **`haiku-gatekeeper.md` (build 5):** reuses `table_hand.py`'s call and its config, and adds the
  sorting of typed lines.
- All of these touch `bridge.py`, and several `panel.js`: one build at a time (repo rule).

## Out of scope

- Scene descriptions, short briefs, and any story text from Haiku.
- Haiku writing the campaign log, NPC cards, recaps or the handover note.
- Sorting what players type (the gatekeeper), and requests such as "next song" (its menu).
- Character themes, the ambience soundscapes, fight music: unchanged.
- A panel button for any switch.

## Touches

`dm-kit/panel/bridge.py` (the quiet check, the after-reply hook, `/chores`, `/chores-done`, the
scribe's chooser, the `machine` flag), new `table_hand.py`, `hand-config.json`,
`test_table_hand.py`; `scribe.py` (the block's first line) and `test_scribe.py`; new
`dm-kit/hand/quiet.md` and `reply.md`; `malus-narrator/hand.js` (new), `panel.js`
(`initChatBridge`), `module.json`; `dm-kit/CLAUDE.md` (the lines above); `check_malus.py`;
`dm-kit/panel/README.md`; `tools/test/hand.test.mjs`; `.gitignore` and `tools/check-commit.sh` if
`hand.log` or the chore store need a line; `dm-kit/build-test/table-hand/` (the PC test). Nothing
in the Foundry world changes by this build's own hand; `meet` changes tokens as its own build allows.

## How to check it worked

Cloud, before the push: `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`,
`node --test tools/test/*.test.mjs`, `node --check` on each changed script.
`test_table_hand.py`, with a faked call: each menu line is read; anything off the menu does
nothing; a prompt never holds a private entry, a whisper block or a hidden token name; `QUIET`
queues no turn and `NUDGE`, an error and a timeout queue today's turn; the after-reply call is
skipped for each skip case; music obeys hold, want, the DM's five minutes and the six-minute end;
`met:` needs exactly one token and the name in the text; the hourly cap; the scribe's chooser picks
the engine when ready, the stand-in after the wait, nothing when off; a machine line gets no turn
and a digest line.

PC step (no player in the game; sandbox; about 30 Haiku calls and 10 DM turns of real usage):

1. A test call's size in `usage.jsonl`: report what one table-hand call really costs in tokens,
   Claude Code's own part included. If it is over 20K, stop and say so before going on.
2. Quiet check: a scripted exchange that ends on a question to a named PC, then five quiet
   minutes: no DM turn, `QUIET` in `alerts.log`. One that ends slack: the DM gets the nudge.
3. Music: a scripted reply with plain dread in it cues `dread` within 15 seconds; a calm reply
   later ends it; with the score on hold nothing changes; in a fight no call is made.
4. Names: a stranger token; the DM has them give a name to the table; within 15 seconds the token
   shows it. The same name given in a whisper changes nothing.
5. Stand-in: with the local model held off (the test's own switch), a 3,000-character exchange
   produces notes in the scribe's file; with it ready again the next pass is the local model's.
6. A "Today's Weather" style post costs no turn and shows in the next digest.
7. Kill the Haiku call mid-flight: the DM's next reply is on time and nothing is lost.

Then one real night: `usage_report.py` shows the table hand's calls and cost beside the DM's, and
how many nudges it stopped.

### PC step result (2026-11-21, PASSED)

All seven checks passed in Foundry at ca5749a (thread "start work on all the haiku issues"). One call:
648 tokens. Over the test, 15 calls, none failed, about 2.2 s each, under a cent. Check 7 failed on
the first run because of the test's own search (about a second against a call of under 2 s, and it
could match its own PowerShell); ca5749a gave it a fast catcher and the rerun passed. Check 3's end
check needs the Gamemaster window's sound unlocked (one click there after F5). Still to see: one
real night's `usage_report.py`.
