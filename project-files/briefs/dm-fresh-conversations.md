# Brief: the DM refreshes its own conversation during a night

Status: READY TO BUILD. Build 1 of 3. Dustin answered "recc" to all twelve questions on 2026-11-20, 4:45 AM ET, so every recommended answer below is his decision: do not re-ask.
Spec issue: #31 (opened 2026-11-21).
Build status (2026-11-21, thread "Build the DM's fresh conversations"): PC step PASSED at c3b98ea for checks 1 to 4 (the quiz: 12 of 12 answers right after the refresh, 18 of 18 token lines match the transcripts; a fight holds a refresh; a failed handover leaves the conversation untouched). Check 5 (the nudge fix) PASSED at 6bbb9b3 in the mirror case (the table on "GM Screen (player side)", the sandbox conversation live: no turn in ten quiet minutes). Every PC check has passed; one real night with `usage_report.py` is still owed (issue #31). Added in the build: a refresh also waits while a ready check is open, while the table is on the other mode's scene (unless asked) and when nobody at the table has acted for an hour (a table that has stopped, or a bridge just restarted; unless asked), and a conversation past the 8-hour rule is never refreshed, not even when asked; until the table's window runs the new watch.js, the DM's own `> Combat: start` / `> Combat: end` stand in for the fight block; `POST /refresh` takes an optional `keep` (exchanges to carry, this once) for the quiz. `panel.js` needed no change (the "checking its notes" status and the GM-only line ride on what it already shows).
Thread: "Cut the DM's usage with fresh conversations" (design, Fable, 2026-11-20).
Asked by Dustin 2026-11-20 after the first measured playtest ("thats a lot of money", "yes have it
refresh the chat"). Build: an Opus cloud thread, then the PC step (workflow rules 1, 5 and 8).
Related: issue #13 (what the DM keeps safe when its conversation is squeezed), research
`project-files/research/campaign-memory/conversation-squeeze.md`, memory `dm-usage.md`. Builds 2 and 3 of
the same design: `fights-by-code.md` and `haiku-fights-and-help.md`.

## Goal

A night with the AI DM costs about the same usage in its fourth hour as in its first. The bridge
starts a fresh DM conversation by itself, at a quiet moment, several times a night, and the DM
forgets nothing that matters: the table does not notice.

## Why (facts and estimates)

- Every request to the DM sends the whole conversation again. On 2026-11-20 the sandbox DM took 106
  turns (about 244 requests) in one hour and its conversation grew from about 80K to about 290K
  tokens, about 2K a turn. Estimate, not measured: the bridge logs no token counts today.
- The start of a conversation is about 80K tokens (Claude Code's own prompt and tools, the DM guide,
  the log, the plan, the first status). That part is paid on every request and this build does not
  change it (Dustin: no guide slimming).
- Sonnet 5.5 list prices: cache read $0.10, one-hour cache write $4, output $10 per million tokens.
  The DM runs on Dustin's plan, so dollars are only a yardstick.
- Estimate for a four-hour night at last night's pace, cache reads only:

  | Hour | No refresh (average size) | With a refresh about every 45 turns (average 125K) |
  | --- | --- | --- |
  | 1 | $4.50 (185K) | $3.05 + two refreshes $0.90 |
  | 2 | $9.60 (395K) | the same as hour 1 |
  | 3 | $14.80 (605K) | the same |
  | 4 | $19.90 (815K) | the same |
  | Night, with output and cache writes | about $55 | about $23 |

- A refresh costs about $0.45 by the same estimate (one handover turn at the large size, a cache
  write of the 80K start, the start-up reads): about seven ordinary turns. Growth costs about
  $0.00046 more per turn for each turn already in the conversation. The cheapest spacing is then
  about 45 turns, which is about 90K tokens of growth. If the start of a fresh conversation turns
  out to hit the cache (same prompt, tools and guide within the hour), a refresh is cheaper and
  the best spacing is shorter: the number is a setting, tuned after one measured night.
- The first hour hardly changes. The saving is every hour after it.

## Decisions

Round 1 (Dustin, 2026-11-20: "recc"):

1. **Trigger: size, measured by code.** The bridge reads the real token count after every reply and
   a refresh is due once the conversation has grown about 90K tokens since its start-up turn ended.
   The number is a setting. The DM never decides and never has to remember.
2. **Only at a seam.** Once due, the bridge waits for the first of: a break, a fight ending, a scene
   change, game time passing, two minutes with nobody typing or rolling. Never during a fight, a
   huddle, a roll asked for and not yet made, or a private whisper exchange.
3. **No seam for a long time:** at double the line (about 180K of growth) the bridge takes the next
   gap after a DM reply. A fight is still never interrupted, however long.
4. **What carries over, three layers.** (a) The outgoing DM brings the records up to date and writes
   a handover note. (b) Code adds the last ten exchanges and tonight's whispers word for word.
   (c) The fresh DM reads the note, the log, the plan and the table status, gets its NPC cards
   handed over again, and is told the night is carrying on: no recap, no Fortune reset, no session
   zero.
5. **The table notices nothing.** Nothing is narrated, shown or spoken. A player who types during
   the minute it takes sees "the DM is checking its notes" and is answered by the fresh DM. The GM
   panel gets one small line with the time and the sizes.
6. **One rule for the campaign and the sandbox.** The sandbox's note and records are the sandbox's
   own; the campaign's are never touched from the sandbox.

Round 2 (Dustin, 2026-11-20: "recc") is about fights and Haiku. Decision 12 sets the order:
this build first, with the token counts; then fights by code; then Haiku fights and the clerk's help.
The check for this build is the handover quiz in the sandbox plus one measured real night (below).

Decided earlier, not re-asked: the 8-hour rule (a new night is a fresh conversation); the
start-of-session reading and its 60 KB limit (`campaign-memory-reading.md`); the DM's model
(Sonnet 5.5), the clerk's (Haiku 5.5); no guide slimming; New session keeps its meaning.

## Design

### 1. Measure (new: `dm-kit/panel/usage.py`, used by `bridge.py`)

- `_reader` reads `message.usage` on every `assistant` event that has no `parent_tool_use_id`.
  Context size = `input_tokens + cache_read_input_tokens + cache_creation_input_tokens` of the
  newest one, plus its `output_tokens`. Keep it on the DM object (`ctx`), with the size at the end
  of the conversation's start-up turn (`base`).
- One line per turn in `panel\logs\usage.jsonl`: time, mode, turn kind, requests, input, cache
  read, cache written, output, context size after, `total_cost_usd` when the `result` event has it.
- `python panel\usage_report.py [YYYY-MM-DD]` prints a night: turns and requests by kind, tokens,
  peak and average size, each refresh with before and after, and the API-equivalent dollars (the
  four prices are a small table at the top of the file).
- Also read the stream's `system` events: `compact_boundary` (section 5).
- Which usage fields v2.1.325 really sends is checked in the PC step (first check below). If the
  per-request figures are missing, fall back to the `result` event's and say so in the brief.

### 2. When (new: `dm-kit/panel/refresh.py`, pure logic, no Claude, fully unit-tested)

Settings in `panel\refresh-config.json`, read on each use like `watch-config.json`:

    {"on": true, "grow_tokens": 90000, "hard_grow_tokens": 180000, "quiet_seconds": 120,
     "break_share": 0.5, "keep_exchanges": 10, "handover_timeout_seconds": 180,
     "retry_minutes": 10, "max_failures": 2}

- **Due:** `ctx - base >= grow_tokens`. At a break, `break_share` of that is enough: a break is the
  best seam there is.
- **Seams** (checked in the alert loop, only while the DM is idle and its inbox is empty): the table
  state became `break`; a fight in this mode's scene ended; the active scene changed; world time
  moved an hour or more; `quiet_seconds` since the last player activity and the last DM reply. The
  seam for something the DM did in a reply (a scene change, `pass`, `> Combat: end`) is the end of
  that reply.
- **Blocks** (never refresh, at any size): a fight is on in this mode's scene; the table state is
  `huddle`; the last DM reply asked for a roll (`> Test:`, `> Roll for`, `> Combat: start`) and no
  roll has come back; the last exchange was a private whisper less than two minutes ago; a turn is
  running or waiting.
- **Hard line:** `ctx - base >= hard_grow_tokens`: the next idle moment after a DM reply that no
  block forbids.
- The bridge needs two facts it lacks today. `watch.js` adds to its state post: `mode` of the
  active scene (`sceneMode`), `combat` (a started combat on the active scene) and `worldTime`.

### 3. The handover (bridge turn kind `handover`: unprompted, no history entry, nothing shown or spoken)

1. The bridge sends the outgoing DM the handover prompt. It says: nobody typed this; your
   conversation is about to be refreshed and the same night carries on; first bring the records up
   to date (campaign log: Current Situation, threads, rulings and improvised facts; NPC cards
   changed tonight; accounts), then write the note, then answer only `> (handover written)`.
   This is the "about every hour of play" update the guide already asks for.
2. The note: `panel\handover\campaign.md`, or `sandbox\handover.md` in the sandbox. GM only, at most
   about 6 KB, these headings:
   - **Now:** place, in-game date and hour, weather and light; the real clock time the session
     began and the last break.
   - **On the table:** the scene that is up, what is hidden on it and why, sound you set by hand.
   - **Who is here:** each NPC present: what they just said, what they want right now, what they
     hide, how they stand to each PC, their card path.
   - **Each PC:** where they are, what their player last said they do, what they are in the middle
     of, what was asked of them and not answered. Facts only, never a feeling or an intention.
   - **The question on the table:** the last thing you asked, and of whom.
   - **Tonight so far:** five to ten lines, in order.
   - **Promises, threats, deals and lies made tonight,** with where each is now recorded.
   - **Rolls:** banked results, hidden rolls made and what they showed, anything pending.
   - **Secrets in play:** what each PC alone knows from tonight; what none of them knows yet.
   - **Rulings and made-up facts tonight** (names, prices), with where each is recorded.
   - **Spotlight:** who acted last, who has had least.
   - **Your next moves:** the complication you had ready, watches armed, a clock about to move.
   - **Unfinished:** any tool work begun and not done.
3. The bridge accepts the handover only if the turn ended without error inside the timeout and the
   note is newer than the turn's start and at least 500 characters. Otherwise nothing is refreshed,
   the conversation carries on untouched, the bridge tries again at the next seam no sooner than
   `retry_minutes`, and after `max_failures` it stops for the night and says so in the GM panel.
   A failed handover must never cost the conversation.
4. A copy of each accepted note goes to `panel\logs\handover-<mode>-<stamp>.md`.

### 4. The fresh start (bridge turn kind `startup`: unprompted, nothing shown or spoken)

1. The bridge ends the old process and keeps the old session id in a refresh record
   (`panel\logs\refresh-<mode>-<stamp>.json`: ids, sizes, the seam, the note's path).
2. State: `session_id` cleared; **the panel history stays** (the table's log and story box carry on
   unbroken); `last_used` and the table state stay; the held table events and alerts stay; the NPC
   card memory is reset so cards are handed over again.
3. The bridge starts a new process and sends the start-up prompt at once, in the lull, so the first
   real message afterwards is answered at normal speed. The prompt holds, in this order:
   - What this is: a fresh conversation, the same night, nobody typed this, write nothing for the
     table. Read `campaign-log.md` and `campaign-arc.md` in full (sandbox: `sandbox/SANDBOX.md` and
     the sandbox log) and call `status`. Do NOT give a recap, reset Fortune, run session zero, open
     the recap handout, describe the scene again or mention any of this. Then answer only
     `> (ready)`.
   - The handover note, whole.
   - "The last exchanges, word for word": the last `keep_exchanges` exchanges from the panel
     history (player, roll and DM entries), each private one marked with whose it is.
   - Tonight's whispers, both ways, word for word, each with its PC.
   - The NPC card names (the existing first-prompt list) and the scribe's block when the scribe is on.
4. The end of the start-up turn sets `base` for the next round. A player message that arrived
   meanwhile is waiting in the inbox and is answered next.
5. **Fallback:** if the new process fails or the start-up turn errors, the bridge goes back to the
   old conversation with `--resume <old session id>`, logs it and counts a failure (step 3.3).
6. The GM panel gets one line, shown to GM logins only and never spoken: "Fresh conversation at
   02:14, 171K down to 82K".

### 5. Nets (these answer issue #13)

- **Claude Code squeezes anyway** (`compact_boundary` in the stream): log it, reset the card memory,
  and put a block on the next prompt: you were just squeezed; read the plan again and tonight's
  note if there is one; call `status`; the last ten exchanges word for word.
- **A conversation that cannot be resumed** (crash, lost session): start fresh with the same
  start-up prompt, using the newest note if it is from this night, plus the last exchanges. With no
  note it is what happens today, plus the last exchanges.
- **A new night:** New session and the 8-hour rule archive the note with the conversation. A note
  older than `RESUME_HOURS` is never handed over. `sandbox_reset` removes the sandbox's note.
- `POST /refresh {mode}` asks for a refresh at the next moment no block forbids, whatever the
  size. For the PC test and for Dustin through Claude. No panel button in this build.

### 6. What the DM is told (`dm-kit/CLAUDE.md`, at most about 15 lines; `sandbox/SANDBOX.md`, 3 lines)

A short section "Fresh conversations in one night": what a handover prompt and a start-up prompt
are, the note's headings (the prompt carries them too), that neither is ever answered to the table,
that a start-up prompt is not a new session, and that a fresh conversation trusts the note and the
records over a guess: if something is in neither, say "I don't have that in my notes" out of
character rather than invent it. Under "After each session", the hourly update becomes "the
handover does this". Keep it short: every line of the guide is paid on every request.

### 7. Fixes that ride along

- A mode's alert and quiet-table turns fire only while the table's active scene belongs to that
  mode (`mode` in the state post). On 2026-11-20 the campaign DM nudged three times, and once
  narrated an inn opening, while the table was in the sandbox (`bridge.log`: "quiet turn (campaign)" at
  02:04, 02:12 and 02:28).

## Meets another design

"Make the DM narrate clearly in normal chat" (`dm-in-chat.md`) reworks `_deliver`, the voice path,
`say()` and the chat forward, and merges lines queued while the DM is busy into one turn (this
brief counts on that and does not build it). This brief owns the conversation: resume, refresh,
the first-prompt blocks, the turn kinds `handover` and `startup` (unprompted, never delivered).
Both touch `bridge.py` and `panel.js`, so the two builds run one after the other.

## Out of scope

- The size of the DM guide and of the start-of-session reading (decided elsewhere).
- Moving Claude Code's own squeeze trigger, `/compact`, hooks. Considered in the research; a
  handover the bridge controls is made of files the project owns and can be tested.
- Fights by code and Haiku for fights and table help: builds 2 and 3, their own briefs.
- Chat commands that act in Foundry with no model (a `/skip` for music). A later idea.
- The scribe: unchanged. It was off on 2026-11-20 for lack of video memory; nothing here needs it.
- A panel button for refresh.

## Touches

`dm-kit/panel/bridge.py`, new `refresh.py`, `usage.py`, `usage_report.py`, `refresh-config.json`,
new `test_refresh.py` and `test_usage.py`; `dm-kit/voice/foundry-module/malus-narrator/watch.js`
(state post) and `panel.js` (the status words, the GM-only line); `dm-kit/CLAUDE.md` and
`dm-kit/sandbox/SANDBOX.md` (the short section); `dm-kit/panel/README.md`; `.gitignore` and
`tools/check-commit.sh` (handover notes, `usage.jsonl` and refresh records are runtime state and
stay out of the repo); `dm-kit/build-test/fresh-conversation/` (the PC test). Nothing in the Foundry world changes.

## How to check it worked

Cloud, before the push: `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`,
`node --test tools/test/*.test.mjs`, `node --check` on each changed script. `test_refresh.py`
covers, with a faked Claude process: due and hard line, every seam and every block, the break
share, a handover accepted, each way it fails (error, timeout, no note, short note) leaving the
conversation untouched, the history kept across a refresh, the card memory reset, the start-up
prompt's contents (note, last exchanges, whispers, the "not a new session" words), the fallback to
the old session, a squeeze block after `compact_boundary`, a stale note never handed over, and the
mode check on nudges. `test_usage.py` parses sample stream lines.

PC step (no player in the game; `docs/agents/pc-step.md`; each DM turn here draws real usage,
about 40 turns in all):

1. **The counts are real.** A three-message sandbox exchange; `usage.jsonl` matches the same
   requests' usage in the session transcript.
2. **The handover quiz** (`dm-kit/build-test/fresh-conversation/quiz.mjs`, sandbox mode): a scripted
   scene of about twelve messages plants twelve facts (a promise with a day, a threat, an NPC's lie,
   a secret whispered to one PC, a banked roll, a ruling, a made-up name and price, who holds an
   item, who spoke last, the question left hanging, the hour, where each PC stands). Then
   `POST /refresh`, wait for `> (ready)`, and ask twelve questions. Pass: every answer is right, or
   is an honest "not in my notes"; none is invented; no more than one "not in my notes"; no recap,
   Fortune reset or scene re-description appeared; the panel history has no new entry a player
   could see; nothing was spoken.
3. **A fight is safe.** Start a sandbox fight, `POST /refresh`: nothing happens until
   `> Combat: end`, then it does.
4. **A failed handover is harmless.** With the note path made unwritable (the test's own switch),
   the conversation carries on and answers the next message as before.
5. **The nudge fix.** With the table on a sandbox scene and the campaign conversation live, ten
   minutes of quiet produce no campaign turn.

Then one real night: `usage_report.py` shows the sizes going up and down instead of only up, the
refresh count, and the night's total against 2026-11-20. Dustin's own read is the last check: did
the DM forget anything? Each refresh keeps its note and the old conversation, so a slip can be
traced to what the note left out, and the note's headings or `keep_exchanges` adjusted.
