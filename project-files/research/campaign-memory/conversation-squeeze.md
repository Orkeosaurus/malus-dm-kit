# How the DM's conversation gets squeezed on a long night

Research for issue #4 (part of the map in issue #3). Read on 2026-11-19. Sources: Claude Code's
official docs, Anthropic's model docs and this repo's code. The docs describe Claude Code
v2.1.328; the PC runs v2.1.325, and every feature below that carries a version note needs
v2.1.304 or earlier. "Squeeze" here is what the docs call compaction. Facts carry a link or a
`file:line`; anything marked **estimate**, **inference** or **my recommendation** is mine.

## Answer

1. The DM's model, `claude-sonnet-5-5`, holds 1M tokens. Claude Code squeezes the conversation
   by itself at about 967K tokens. Nothing in the repo changes that default.
2. **Estimate:** a four-hour night ends at roughly 150K to 450K tokens (middle case about 300K,
   a third of the way). One night alone should not be squeezed; the heaviest case I can build
   reaches about 780K, which is close.
3. The squeeze will still come, on a later night: the 8-hour rule is checked only when the bridge
   starts, so a bridge left running carries the same conversation into the next session. By the
   same estimate it fills on the second to fourth night, in the middle of play.
4. What survives by itself: the system prompt (with Rule Zero), `dm-kit/CLAUDE.md` (read again
   from disk) and up to five recently changed files of at most 5,000 tokens each. Everything
   else (the play so far, table digests, NPC card blocks, scribe notes, tool answers) becomes
   one summary the model writes. `campaign-arc.md` will probably not come back by itself.
5. The bridge does not notice a squeeze today: it ignores the stream's `system` events.
6. Levers that exist: a "Compact Instructions" section in CLAUDE.md, a `PreCompact` hook (its
   output steers the summary; it can also block), a `SessionStart` hook for `compact` (puts up to
   10,000 characters back), a `PostCompact` hook (receives the summary), `/compact <focus>` sent
   as a prompt, `--autocompact` or a setting to move the trigger (100K at the lowest), turning the
   automatic squeeze off, or a fresh conversation with a handover (the bridge already has one).
7. A long conversation costs usage even when it is never squeezed: every request sends all of it.
8. **My recommendation:** measure one real night first; then one conversation per night with a
   handover the bridge controls, with Compact Instructions and a `compact` hook as the safety net.

## Findings

### 1. How the bridge runs the conversation

- The bridge starts one Claude Code process per mode: `claude -p --input-format stream-json
  --output-format stream-json --verbose --permission-mode acceptEdits --allowedTools ... --model
  claude-sonnet-5-5 --append-system-prompt <Rule Zero text>`, with `--resume <session_id>` when
  it has one, in the DM folder (`dm-kit/panel/bridge.py:117`, `:386-396`). The process stays up
  and takes each prompt on stdin; it is started again only when it has died (`bridge.py:720-721`).
- The 8-hour rule (`RESUME_HOURS = 8`, `bridge.py:119`) is applied in `_load`, which runs once,
  when the bridge creates its DM objects (`bridge.py:248`, `:254-264`). Nothing checks it during
  the bridge's life. "Start Malus" starts the bridge only if port 30777 is not already listening
  (`dm-kit/panel/start-malus.ps1:36-40`). So while the bridge keeps running (the PC is not
  restarted), each new night carries on the same conversation, until someone presses the panel's
  "New session" (`POST /new`, `bridge.py:826-838`, `:1312`).
- A new conversation's first prompt carries the scribe's story-so-far (up to 300 words, plus up
  to 40 not-yet-rolled-up bullets) and the list of NPC card names (up to 40)
  (`bridge.py:659-670`, `:687`; `dm-kit/panel/scribe.py:411-433`; `dm-kit/panel/npc_cards.py:23`,
  `:236-241`; `dm-kit/panel/local-config.json:18`).
- Every prompt starts with a clock line; it may carry a table digest of at most 12 lines and at
  most 3 NPC card summaries of at most 600 characters each. A card is handed over again only when
  it changed or 20 prompts have passed (`bridge.py:635-678`; `dm-kit/panel/watch-config.json:7`;
  `npc_cards.py:20-22`, `:213-235`).
- The reader acts on `assistant`, `user` (sandbox only) and `result` events and skips everything
  else (`bridge.py:426-478`). A turn may take 15 minutes before the bridge restarts the DM
  (`bridge.py:725`).
- The DM's own instructions already put the lasting state outside the conversation: the campaign
  log is updated "when the players stop, or ~every hour of play" and kept under about 300 lines
  (`dm-kit/CLAUDE.md:377-400`), NPC cards are updated straight after a scene
  (`dm-kit/CLAUDE.md:850-853`), accounts, watches, clocks and wages live in Foundry
  (`dm-kit/CLAUDE.md:921-939`, `:1041-1060`), and the scribe writes the night's notes to
  `panel\scribe\notes\<date>.md` (`dm-kit/CLAUDE.md:1075-1090`).
- The DM folder's Claude Code settings hold one hook today (a `Stop` hook for the voice) and no
  compaction setting (`dm-kit/.claude/settings.json`). The bridge sets two environment variables
  for the DM, neither about context (`bridge.py:124`).

### 2. How much the DM's model can hold

- Claude Sonnet 5.5 (`claude-sonnet-5-5`) has a 1M-token context window and 128K tokens of
  output per request. 1M is the default, with no header and no extra price for long requests
  ([models overview](https://platform.claude.com/docs/en/about-claude/models/overview),
  [context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows#context-window-sizes-by-model)).
- Claude Code runs Sonnet 5 and later with the 1M window by default, with no `[1m]` suffix
  ([model config, extended context](https://code.claude.com/docs/en/model-config#extended-context)).
- Everything counts toward the window: system prompt, tool definitions, every message and tool
  result, the model's output and its thinking. On Sonnet 4.6 and later the thinking of earlier
  turns stays in the window too
  ([context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows#the-context-window-with-thinking)).
- A bigger window is not free quality: "As token count grows, accuracy and recall degrade"
  (context rot). The page gives no numbers
  ([context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows#how-the-context-window-works)).
- Characters per token: Claude 4.7 and later use a tokenizer that makes about 30% more tokens
  for the same text ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)), and
  the models overview puts 1M tokens at about 2.5M characters
  ([models overview](https://platform.claude.com/docs/en/about-claude/models/overview)). The
  usual "4 characters per token" is therefore the low end. The estimates below give both: 4
  (low) and 2.5 (high).

### 3. When Claude Code squeezes

- With no window set, a model that runs with a native 1M window is compacted "before the window
  fills, at about 967K tokens by default"
  ([model config, default thresholds](https://code.claude.com/docs/en/model-config#default-auto-compact-thresholds)).
- The trigger can be moved: `/autocompact <tokens>`, the `autoCompactWindow` setting, the
  `--autocompact <tokens>` flag for one launch (v2.1.221 or later), or the
  `CLAUDE_CODE_AUTO_COMPACT_WINDOW` environment variable, which wins over the others. The lowest
  value is 100,000 and the value is capped at the model's window
  ([model config, set the window](https://code.claude.com/docs/en/model-config#set-the-auto-compact-window),
  [settings reference](https://code.claude.com/docs/en/settings-reference#autocompactwindow),
  [CLI reference](https://code.claude.com/docs/en/cli-reference#cli-flags)).
- `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` (1 to 100) makes it trigger at a lower share of that window;
  it cannot raise it ([environment variables](https://code.claude.com/docs/en/env-vars#variables)).
- `CLAUDE_CODE_DISABLE_1M_CONTEXT=1` holds a 1M model to a 200K window; it then compacts at the
  200K boundary
  ([model config, turn off 1M](https://code.claude.com/docs/en/model-config#turn-off-1m-context)).
- `autoCompactEnabled: false` or `DISABLE_AUTO_COMPACT=1` turns the automatic squeeze off; the
  manual `/compact` still works. `DISABLE_COMPACT=1` turns both off. With it off, a full window
  ends in the "prompt is too long" error instead
  ([settings reference](https://code.claude.com/docs/en/settings-reference#autocompactenabled),
  [environment variables](https://code.claude.com/docs/en/env-vars#variables),
  [model config](https://code.claude.com/docs/en/model-config#turn-off-1m-context)).
- Idle compaction is a second trigger: a conversation of 200,000 tokens or more, left idle for
  about an hour on the one-hour prompt cache, is compacted before the cache expires. Its listed
  conditions name the interactive terminal, the VS Code panel and the desktop app; a `-p` run is
  not in the list. It is turned off with `idleCompaction: false`, and its size threshold is
  `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`
  ([settings reference, idleCompaction](https://code.claude.com/docs/en/settings-reference#idlecompaction)).
  **Inference:** by that list it does not apply to the bridge's process.
- To write the summary Claude Code sends one extra request holding the whole conversation and a
  summarising instruction. With a warm cache it is cheap and "spends most of its time generating
  the summary"; after the cache has expired the whole history is processed again at full price
  ([prompt caching, compacting](https://code.claude.com/docs/en/prompt-caching#compacting-the-conversation)).
  No page says how long that takes for a conversation near 1M tokens.
- If one big file or tool answer refills the window right after each summary, Claude Code stops
  with "Autocompact is thrashing" instead of looping
  ([troubleshooting](https://code.claude.com/docs/en/troubleshooting#auto-compaction-stops-with-a-thrashing-error)).
- A stream-json run reports a squeeze: a `system` message with subtype `compact_boundary`
  (carrying `trigger`, manual or auto, and `pre_tokens`), and a `status` message with
  `"compacting"` while it runs
  ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop#automatic-compaction),
  [SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript#sdkcompactboundarymessage)).
  The bridge skips both today (`bridge.py:440-452`).

### 4. What survives a squeeze

From the table that owns this,
[what survives compaction](https://code.claude.com/docs/en/context-window#what-survives-compaction):

| Thing | After the squeeze |
| --- | --- |
| System prompt (with `--append-system-prompt` text) | Still applies |
| Project-root CLAUDE.md and unscoped rules | Read again from disk and put back |
| Auto memory (`MEMORY.md`) | Read again from disk and put back |
| Files Claude read or edited | Up to five are read again, most recently modified first. One over 5,000 tokens comes back as a path only, without its text |
| Nested CLAUDE.md files, rules with `paths:` | Gone until their trigger file is touched again |
| Context that hooks added earlier | Summarised with the rest |
| `SessionStart` hooks that match `compact` | Run, and their output is added to the new context |
| The conversation itself | Replaced by a summary |

- The summary "keeps your requests and key code snippets, but detailed instructions from early
  in the conversation may be lost"
  ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works#when-context-fills-up)).
  The SDK page words it as "keeping your most recent exchanges and key decisions intact"
  ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop#automatic-compaction)).
  Neither says how many recent messages stay word for word.
- After a squeeze, a resumed session loads the last summary, the messages that squeeze left
  unsummarised and everything since; the summarised messages are not loaded again
  ([sessions](https://code.claude.com/docs/en/sessions#what-a-resumed-session-restores)).
- Nothing leaves the disk: hooks are handed the `transcript_path` of the session's `.jsonl`
  ([hooks reference, PreCompact](https://code.claude.com/docs/en/hooks#precompact-input)), and
  trimming that file after a compaction is opt-in (`CLAUDE_CODE_TRANSCRIPT_LOCAL_GC`,
  [environment variables](https://code.claude.com/docs/en/env-vars#variables)). The bridge keeps
  its own history too (`bridge.py:266-285`).
- An edit to CLAUDE.md made mid-conversation is not seen until `/clear`, `/compact` or a
  restart, so a squeeze also picks up a changed `dm-kit/CLAUDE.md`
  ([prompt caching](https://code.claude.com/docs/en/prompt-caching#editing-claude-md-mid-session)).

### 5. What that means for the DM (inference from sections 1 and 4)

- Rule Zero and the whole of `dm-kit/CLAUDE.md` come back. It is the CLAUDE.md of the folder
  the DM starts in (`bridge.py:396`), which loads at launch, not on demand
  ([memory](https://code.claude.com/docs/en/memory#how-claude-md-files-load)).
- `campaign-arc.md` (16,089 characters, about 4,000 to 6,400 tokens) sits at or over the
  5,000-token line, and it is rarely the most recently changed file: NPC cards, handouts and the
  campaign log are edited during play and take the five places first. Expect the DM to hold only
  what the summary kept of the arc, until it reads the file again.
- `campaign-log.md` is small today (5,945 characters). At its 300-line cap it would be about
  18,000 characters, 4,500 to 7,200 tokens, so it too may come back as a path only.
- The table digests, NPC card blocks and scribe notes were part of user messages, so they are
  summarised away. The bridge's card memory does not know: it will not hand a card over again
  until 20 prompts have passed (`npc_cards.py:22`, `:225-228`), so for a while the DM may voice
  an NPC from the summary alone. CLAUDE.md's rule to read a card "you haven't been handed in
  this conversation" (`dm-kit/CLAUDE.md:841`) only helps if the DM can tell.
- Things that live only in the conversation are the ones at risk: the initiative order the DM
  is told to keep track of (`dm-kit/CLAUDE.md:509`), the session's start time for breaks
  (`dm-kit/CLAUDE.md:368`, `:209`), who has had the spotlight, what was said but not yet written
  to a card, the log or the accounts.
- What is already safe: everything in Foundry (Wounds, conditions, accounts, watches, offstage
  clocks, wages, the calendar), the NPC card files, the campaign log as last written, the scribe
  notes and the action log. `status` gives the table back in one call (`dm-kit/CLAUDE.md:1034-1039`).

### 6. How close a typical night comes (estimate)

Nobody has measured a real night yet; these figures come from file sizes and assumptions.
Tokens are given low (4 characters per token) to high (2.5).

At the start of a conversation:

| Piece | Characters | Tokens |
| --- | --- | --- |
| Claude Code's own system prompt, tool definitions, MCP tool names | not in the repo | 10K to 20K (assumption; the docs' small example shows about 5K, [context window](https://code.claude.com/docs/en/context-window#what-the-timeline-shows)) |
| `dm-kit/CLAUDE.md` | 110,078 | 27.5K to 44K |
| Scribe block and card names on the first prompt | up to about 6,000 | up to 1.5K to 2.4K |
| `campaign-log.md` (read in full, `dm-kit/CLAUDE.md:343`) | 5,945 today; about 18,000 at 300 lines | 1.5K to 2.4K today; 4.5K to 7.2K at the cap |
| `campaign-arc.md` | 16,089 | 4K to 6.4K |
| The pre-session check, world info, scene, `status`, recap (`dm-kit/CLAUDE.md:348-375`) | about 10,000 (assumption) | 2.5K to 4K |
| **Start of the night** | | **about 50K to 85K** |

Each turn (one prompt, the DM's tool calls, its reply):

- Prompt: about 300 to 1,000 characters; up to about 3,500 with a full digest and three cards.
- Reply: 80 to 150 words by the DM's own rule (`dm-kit/CLAUDE.md:53-56`), about 1,000
  characters with its `> ` lines.
- Tool calls: assumed one to three a turn at 1,000 to 2,000 characters each with the answer.
- Thinking stays in the window (section 2). Claude Code's default effort for Sonnet 5.5 is
  `medium` ([model config](https://code.claude.com/docs/en/model-config#adjust-effort-level));
  how many tokens that is per turn is not known.
- Together: about 1,200 to 3,500 tokens a turn (assumption).

| Night | Prompts in 4 hours | Tokens a turn | End of the night | Share of 967K |
| --- | --- | --- | --- | --- |
| Light (one prompt every 3 minutes) | 80 | 1.2K | about 150K | 16% |
| Middle (every 2 minutes) | 120 | 2K | about 300K | 31% |
| Heavy (every 72 seconds, many tool calls) | 200 | 3.5K | about 780K | 81% |

Prompts are player messages, each roll made in Foundry, whispers, chat lines sent on, alert
turns and quiet nudges (`bridge.py:746-792`, `:635-657`, `:337`). Single large reads move the figure:
`digests/wfrp4e-rules-digest.md` read whole is 8K to 13K tokens, and scene images or long JSON
answers from Foundry are not counted here.

Reading: one night on a fresh conversation should stay under the trigger; only the heavy case
gets near. A conversation carried over (section 1) adds a night each time, so by the middle
figure it reaches 967K during the third or fourth night, and by the heavy figure during the
second. Every night also passes 200K, the size where the docs' own idle compaction starts to
treat a conversation as long.

### 7. The cost of a long conversation

- Claude Code sends the full conversation with every request, and each batch of tool results is
  another request. Cached, that history is read at the cached rate, "so a one-line question in a
  session that has been open all day still draws usage for the whole conversation"
  ([costs](https://code.claude.com/docs/en/costs#why-usage-climbs-in-a-long-session)).
- Sonnet 5.5 list prices: input $2, cache read $0.10, 5-minute cache write $2.50, 1-hour cache
  write $4, output $10, each per million tokens
  ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)). **Estimate:** at 300K
  tokens of context each request reads about $0.03 of cache at list price, a turn with two tool
  calls is three requests, and one cache miss rewrites the lot for $0.75 to $1.20. On a
  subscription this draws plan usage instead of dollars; the DM's model was chosen for that limit
  (`project-memory/MEMORY.md:20`).
- A `-p` run is in the "main conversation" bucket: one-hour cache on a subscription within plan
  usage, five minutes on usage credits or an API key
  ([prompt caching, TTL](https://code.claude.com/docs/en/prompt-caching#which-ttl-each-request-gets)).
  On the five-minute cache every lull longer than five minutes is a miss.
- A squeeze throws the conversation's cache away; the next request builds a new, much shorter
  one ([prompt caching, compacting](https://code.claude.com/docs/en/prompt-caching#compacting-the-conversation)).

## Options for steering it

Each can be used alone; most combine. Hooks and settings for the DM go in
`dm-kit/.claude/settings.json`; a `-p` run loads project hooks and CLAUDE.md as an interactive
session does ([headless](https://code.claude.com/docs/en/headless#start-faster-with-bare-mode)).

**A. Leave it as it is.** The squeeze comes at about 967K, at whatever moment that falls, with a
summary nobody steered.
- For: nothing to build; one night rarely gets there.
- Against: with the bridge left running it comes on a later night, possibly mid-fight; the DM
  loses the arc file's text and the card blocks without the bridge knowing; cost per request
  grows all the way up to that point.

**B. A "Compact Instructions" section in `dm-kit/CLAUDE.md`.** The docs' named way to "control
what's preserved during compaction"
([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works#when-context-fills-up),
[costs](https://code.claude.com/docs/en/costs#manage-context-proactively)). The summariser reads
CLAUDE.md like any context and "matches on intent", so the heading is free-form
([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop#automatic-compaction)). It
could name what a DM summary must keep: where each PC is, the scene, the fight's order, the
hour the session began, promises and lies not yet on a card, what each player last said they do.
- For: a few lines of text; works for automatic and manual squeezes alike.
- Against: an instruction to a model, not a guarantee; adds to an already large CLAUDE.md.

**C. A `SessionStart` hook that matches `compact`.** It runs after every squeeze and its
standard output is added to the new context
([hooks guide](https://code.claude.com/docs/en/hooks-guide#re-inject-context-after-compaction),
[hooks reference](https://code.claude.com/docs/en/hooks#sessionstart)). It could print a fixed
note ("you were just squeezed: read campaign-arc.md and tonight's scribe notes again, call
`status`") or live facts from a script (the bridge's state, the tail of tonight's notes).
- For: certain, not a request to a model; can carry facts the summary cannot know.
- Against: capped at 10,000 characters; over that Claude gets a file path and a 2,000-character
  preview ([hooks reference, JSON output](https://code.claude.com/docs/en/hooks#json-output)),
  so it cannot carry `campaign-arc.md` itself, only tell the DM to read it; needs a script on
  the PC; the DM then spends a turn's tool calls re-reading.

**D. A `PreCompact` hook.** It runs before a squeeze, with `trigger` manual or auto. Its
standard output (up to 10,000 characters) becomes "instructions for the compaction summary".
Exit code 2 blocks the squeeze: a proactive one is skipped and the conversation goes on
unsqueezed; one that was recovering from a too-long error fails the request
([hooks reference, PreCompact](https://code.claude.com/docs/en/hooks#precompact)).
- For: summary instructions can be built at that moment (for example, name the PCs and the
  scene from the bridge's state); it can copy the transcript aside first; with a lower trigger
  (option G) it can hold a squeeze off while a fight is on.
- Against: blocking near the real limit only postpones an error; the docs do not say when a
  blocked squeeze is tried again; another script to keep.

**E. Tell the bridge a squeeze happened.** Either read the stream's `compact_boundary` message
in `_reader` (section 3), or use a `PostCompact` hook, which receives the summary as
`compact_summary` and cannot change it
([hooks reference, PostCompact](https://code.claude.com/docs/en/hooks#postcompact)). The bridge
could then forget which cards it handed over, put a "you were just squeezed" block on the next
prompt the way it puts the scribe block on a new conversation (`bridge.py:659-670`), and save
the summary to its logs.
- For: fixes the card problem in section 5; makes squeezes visible in the logs; the stream
  route needs no hook.
- Against: bridge code and tests; does nothing for the summary's quality by itself.

**F. Squeeze on purpose at a lull: `/compact <focus>`.** `/compact` takes focus instructions
([commands](https://code.claude.com/docs/en/commands#all-commands)). In SDK sessions it is sent
as a prompt string, and `compact` is among the commands the `system/init` message lists
([SDK skills and commands](https://code.claude.com/docs/en/agent-sdk/skills#dispatch-commands-by-name)).
The bridge could send it at a break (`> Table: break`, `dm-kit/CLAUDE.md:215-216`) or after the
hourly log update.
- For: the moment and the focus are chosen; done while the cache is warm it is cheap
  ([prompt caching](https://code.claude.com/docs/en/prompt-caching#compacting-the-conversation)).
- Against: with a 1M window it throws detail away long before it has to; it is a big request
  each time; the bridge would need a turn kind whose result is not read out, because a result
  with no assistant text is delivered to the table as the DM's words today
  (`bridge.py:452-455`, `:473-474`); whether the command works over the CLI's stream-json input on
  v2.1.325 needs one test on the PC.

**G. Move the trigger.** `--autocompact <tokens>` in the bridge's command, `autoCompactWindow`
in the DM's settings, or `CLAUDE_CODE_AUTO_COMPACT_WINDOW` in `DM_ENV` (section 3).
- For: a smaller conversation costs less on every request and stays clear of context rot; one
  number to change.
- Against: at 200K to 300K the middle night is squeezed once or twice, each at a moment nobody
  chose, unless D or F times it; each squeeze loses the arc text and the card blocks again
  (section 5), so it wants C and E with it. Raising it is not possible: 967K is already near
  the cap.

**H. Turn the automatic squeeze off.** `autoCompactEnabled: false` or `DISABLE_AUTO_COMPACT=1`.
- For: the DM is never squeezed behind the table's back.
- Against: a full window then ends in an error mid-game; only safe together with a rule that
  ends conversations on purpose (option I), and then the default at 967K is the better net.

**I. A fresh conversation on purpose, with a handover.** The bridge already does this:
"New session" archives the history and starts clean, and the first prompt carries the scribe's
notes and the card names (`bridge.py:826-838`, `:659-670`, `:687`). The DM's start-of-session
steps then read the log and the arc in full and call `status` (`dm-kit/CLAUDE.md:342-375`). The
8-hour rule could be checked when a prompt arrives instead of only at bridge start, so each
night begins clean without a button.
- For: the handover is made of files the project controls (campaign log, NPC cards, scribe
  notes), not a model's summary; every night starts small and cheap; the arc and log are read
  whole again; it is the behaviour `dm-kit/panel/README.md:10` already describes.
- Against: it is only as good as what was written down, so the after-session update must have
  happened (the scribe is a small local model, "a memory aid, not canon",
  `dm-kit/CLAUDE.md:1076-1077`); used in the middle of a night it would set off the
  start-of-session steps (Fortune reset, recap, `dm-kit/CLAUDE.md:365-375`) unless the handover
  prompt says the night is carrying on; a new conversation costs one uncached read of CLAUDE.md
  and the files.

**J. Keep the conversation smaller.** The hourly campaign-log update is already a rule
(`dm-kit/CLAUDE.md:377`). Further: a shorter `dm-kit/CLAUDE.md` (the docs aim for under 200
lines and suggest moving detailed workflows to files loaded on demand; it has 1,251,
[memory](https://code.claude.com/docs/en/memory#write-effective-instructions),
[costs](https://code.claude.com/docs/en/costs#move-instructions-from-claude-md-to-skills)), and
short tool answers.
- For: lowers the cost of every request and of every squeeze; the fixed part is paid on each
  one.
- Against: instructions moved out of CLAUDE.md are only followed when the DM opens them; that
  is a large change with its own playtest, and a separate question from this ticket.

**My recommendation** (the decisions are Dustin's):

1. Measure before building: have the bridge log the token figures from the stream for one real
   night (see the first open point). The estimate in section 6 has a fivefold spread.
2. Make I the normal path: one conversation per night, by checking the 8-hour rule (or a
   shorter one) when a prompt arrives. It uses the memory the project already keeps in files.
3. Keep the default 967K trigger as the net, and make the net safe with B, C and E: a Compact
   Instructions section, a `compact` hook that sends the DM back to the arc, the notes and
   `status`, and a bridge that hands cards over again after a `compact_boundary`.
4. Leave F, G and H until the measurement shows a night really gets near the trigger or the
   usage per night is too high.

## Open points

- **Real numbers.** Nobody has measured a night. The stream's `result` message carries `usage`
  and `modelUsage` (with `contextWindow`), and `compact_boundary` carries `pre_tokens`
  ([SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript#sdkresultmessage)); the
  docs call `usage` "per-turn in streaming-input sessions" but do not say which single field is
  the current context size. A `SessionStart` hook on `resume` is handed `context_tokens`
  ([hooks reference](https://code.claude.com/docs/en/hooks#sessionstart-input)). One logged
  night settles section 6.
- **The fixed overhead** of Claude Code's own system prompt and tool definitions for the DM is
  not in any doc; `/context` shows it in an interactive session
  ([context window](https://code.claude.com/docs/en/context-window#check-your-own-session)).
- **What the summary keeps word for word.** The docs say "most recent exchanges" and "the
  messages that compaction left unsummarised" without a count, and do not publish the
  summarising prompt.
- **How well Compact Instructions are followed.** The docs present the section as the way to
  steer, with no promise. Needs a playtest on a copied conversation.
- **How long a squeeze near 1M tokens takes** while the players wait. Not documented. The
  bridge's 15-minute turn limit (`bridge.py:725`) includes it.
- **Whether idle compaction can touch a `-p` run.** The listed conditions leave it out; no page
  says so in as many words. A `compact_boundary` with trigger `auto` far below the window would
  show it.
- **`/compact` and `/context` over the CLI's stream-json input.** Documented for the Agent SDK,
  which runs the same Claude Code process; the headless page's list of commands for `-p` does
  not name `/compact` ([headless](https://code.claude.com/docs/en/headless#create-a-commit)).
  Check the `slash_commands` list in the DM's `system/init` event on the PC.
- **"Project root" for a folder that is not a git repo.** The survival table says project-root
  CLAUDE.md is put back; the DM folder has no `.git` above it. The memory page treats the
  launch folder's CLAUDE.md as loaded at launch, so it should count; not stated outright.
- **Tool-result clearing.** The costs page mentions Claude Code "clearing old tool results from
  context" as a second way it rewrites a conversation
  ([costs](https://code.claude.com/docs/en/costs#prompt-cache-statistics)); no page says when it
  happens or whether it applies to a `-p` run.
- **When a blocked squeeze is retried** after a `PreCompact` hook exits 2: not stated.
- **Quality at 300K and more.** The context-rot warning has no figures for this model or this
  kind of work. Only play shows whether the DM gets vaguer late in a long conversation.
- **Version gap.** The docs follow v2.1.328; the PC has v2.1.325. The changelog for 2.1.326 to
  2.1.328 lists compaction fixes, among them "automatic compaction reusing the session's earlier
  system prompt instead of rebuilding it the way `/compact` does" (2.1.328) and a squeeze right
  after a reply cut at the output limit losing that reply's tool call (2.1.327)
  ([changelog](https://code.claude.com/docs/en/changelog)).
- **Which cache the DM is on.** One hour within plan usage, five minutes once usage credits are
  drawn (section 7). Which applies on a given night is not visible from the repo.

## Sources

Claude Code docs (code.claude.com/docs/en): context-window, how-claude-code-works, model-config,
settings-reference, env-vars, hooks, hooks-guide, memory, cli-reference, headless, sessions,
commands, prompt-caching, costs, best-practices, troubleshooting, changelog, agent-sdk/agent-loop,
agent-sdk/skills, agent-sdk/typescript. Anthropic docs (platform.claude.com/docs/en):
about-claude/models/overview, build-with-claude/context-windows, about-claude/pricing. Repo:
`dm-kit/panel/bridge.py`, `npc_cards.py`, `scribe.py`, `watch.py`, `start-malus.ps1`,
`watch-config.json`, `local-config.json`, `dm-kit/.claude/settings.json`, `dm-kit/CLAUDE.md`,
`dm-kit/campaign-log.md`, `dm-kit/campaign-arc.md`, `project-memory/MEMORY.md`.
