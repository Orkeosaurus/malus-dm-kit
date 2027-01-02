# Talk to the DM panel

Play Malus from inside Foundry: type (or press Win+H and speak) in Foundry's chat, and the DM
answers in the chat and out loud through the narrator voice (issue #25, Builds 1 and 2).

- **Start:** double-click "Start Malus" on the desktop. It saves a dated copy of the world to
  `J:\Malus Backups\malus-world` (keeps the last 10, and the last one of each of the last 10 days), starts the DM in the
  background, and opens Foundry on the Malus world.
- **Begin** asks the DM to open the session. **New session** archives the conversation to
  `panel\logs` and starts fresh (ask the DM to update the campaign log first).
  Reopening within 8 hours carries on the same conversation. After a longer gap the next
  message starts a fresh one (the old one is archived to `panel\logs`), even when the DM was
  left running since the last game.
- **Typing in the chat (Build 2, `chat-lines.js`, `chat-route.js`):** a plain line is your
  character speaking or acting, posted under the character and sent to the DM at once as
  `[As <PC>, played by <player>] ...` (with "in <tongue>" for a Polyglot language other than
  Reikspiel); `/me` is an action; `/ooc` or a line wholly in (brackets) is table talk, screened
  by the table GM's window as before; `/w gm` is private; `/begin` and `/new` are the buttons.
  A login with no character in play keeps the chat as table talk.
- **The strip:** played through chat, the panel is a strip with the busy line, Begin, New
  session, Hush, Replay, Map and ("Playing as", in the sandbox) the picker; the Gamemaster login
  adds Alerts, Scribe, Hush for everyone and who has sound. The game's owner has Ready?, Tone and, in the sandbox,
  Practice night and Start tutorial: at a Gamemaster window, or at their player login while none is open (the owner's
  seat, #168), with one line there on how the machine does. The DM's gold Roll buttons
  and the fight's Defend and Hit buttons sit on its newest chat message, for the player they name.
  Any test rolled from a sheet is sent to the DM automatically.
- **The old panel:** the Malus Narrator setting "Play through: the old panel" brings back the
  log, the typing box (Send, Private, Rules, Bug) and the roll row, with the chat as table talk,
  until a real session has run on chat.
- **The DM speaks in Foundry's chat (issue #25, Build 1):** each reply is posted at once by the
  Gamemaster window: narration from "The DM" ("The DM (Sandbox)"), each NPC line by that NPC's
  token on the players' scene (its portrait and speech bubble), else under its name, and dice and
  rules lines small under their paragraph (`chat-story.js`, `story.js`). The bridge tells the
  window of a reply over `GET /events`, so a covered or minimised window posts it within 2 s.
- **The voice plays on each computer by itself**, from its own queue (`voice-queue.js`): replies in
  order, each to its end. The bar beside the chat has Hush (stop and drop my queue), Skip (jump to
  the newest reply) and "DM voice: on/off"; the Gamemaster login also has "Hush for everyone". The
  small play button on any DM message plays it again on that computer only. A window whose sound
  waits for a click says "Click anywhere to hear the DM"; Check Malus names any login still waiting.
  The last 1000 clips are kept (`voice.py` `FOUNDRY_KEEP`).
- "–" hides the panel; the "Talk to the DM" button brings it back. Drag the title bar to move
  it, drag the corner to resize.
- **Handouts (papers, issue #28):** when the DM hands over a letter, poster or map with a `> Handout ...`
  line, it appears in the Journal tab's Handouts folder and pops open for the players it's for, with a
  private "You receive" line in their chat. A paper the DM has only prepared is nowhere in Foundry yet.
  `handouts.py` keeps who holds and has read each one (`handouts\papers.json`). See `handouts\README.md`.
  Reading follows the book (Read/Write and the paper's language, through Polyglot); the holder's player can
  "Show to..." or "Give to..." another PC (`POST /handout-move`), and `/papers` lists a player's papers.
- **The session opening (issue #27):** when the ready check for the session's start closes, a
  title card ("Session 4", "Previously: ...") goes up for everyone and the narrator reads last
  session's "Previously..." in one clip, the words in the log with a line to the recap in the
  Journal, the opening theme (music-library.json, `opening`) under both. The DM's reply waits for
  the clip to end. Each recap plays once, also across nights (a sandbox reset forgets it);
  `opening-config.json` switches it (`"on"`), and `POST /opening` plays it again (`opening.py`,
  `opening.js`).

- **Scribe (DM Helper local model, GM only):** a small free model on this PC keeps the DM's
  notes of the story and screens Foundry chat (is a line for the DM, or table talk?). It starts by
  itself when someone talks to the DM and stops after 30 minutes with no game. It runs on the
  graphics card only (Dustin, 2026-11-20: "no dont put it on the cpu"), when 3.85 GB of the card
  is free; when it isn't (the Gamemaster window and a player window on this PC can fill the 8 GB
  card by themselves) it stays off, tries again after 5 minutes, and the plain rules apply.
  Setting `gpu` in `local-config.json` is `always` for that. Two others exist but are not used:
  `auto` (the processor when the card is short, and off the card when Foundry fills it to under
  500 MB free) and `never` (the processor only). Measured on the processor 2026-11-20: a notes
  pass about 30 s, a chat-screen call about 0.6 s, or about 6 s right after a notes pass. It uses
  KoboldCpp on port 5002 and never touches port 5001. KoboldCpp unpacks itself (about 1 GB) on
  every start; it does that in `Malus DM\local-model\koboldcpp-tmp`, and the bridge deletes the
  unpack folders nothing uses when it starts and after each stop (2026-11-20: forced stops had left
  ten of them in C:'s temp folder and filled C:). A folder goes only when it is over two minutes old
  and its `python3NN.dll` deletes: Windows refuses that while a server runs from it.
  The model is Gemma 4 E4B (`Malus DM\local-model\gemma-4-E4B-it-Q4_K_M.gguf`, picked in a
  trial on 2026-11-17; it needs about 3.5 GB of video memory on the card, or 5 GB of memory on
  the processor).
  "Scribe: on/off" in the panel's title bar switches it; its tooltip says whether it is running
  and where.
  Notes (GM only, never shown to players): `panel\scribe\notes\<date>.md` and
  `panel\scribe\story-so-far.md`. Settings: `panel\local-config.json`. Its chat calls are
  listed in `panel\logs\screen.log`, worth a look after a real session.

- **Rules** (beside Private): the next message goes to the rules clerk instead of the DM. It
  looks the rule up in the rulebooks (`J:\warhammer fantasy roleplay\Malus Rules`, Haiku, the
  rulebooks only) and answers you alone, as a chat whisper from "Rules clerk", with the page.
  `/rules <question>` in Foundry's chat does the same. The DM isn't told and loses no time.
  Questions and answers: `panel\logs\rules.log`.
- **Check Malus** (desktop shortcut; Start Malus runs it too): checks Foundry, the DM, the
  voice (one short test line, never during a game), the backup, disk space, a Windows restart that waits, the
  rules clerk and the rest, and opens a page with a green tick or a red cross and a plain-words fix for each.
  Its first row is the MAGI (below): each mind ready, off, standing in or in trouble, read off the
  rows under it, which carry the mind's name in front (on the page only: `check-last.json`, which the
  DM reads at a session's start, keeps the plain names and no MAGI row).
  It changes nothing. Page: `panel\logs\check-report.html`; settings: `panel\check-config.json`.
  After a sign-in to Windows it runs by itself and opens its page only when a row is red.
- **Claude's sign-in (since 2027-01-02):** the DM runs on Claude Code's sign-in on this PC, which ends some weeks
  after each `claude auth login`. Check Malus's row warns from 10 days before (`claude_warn_days`), and the repo sync
  looks once a day (`panel\sign_in_look.py`): under 10 days its status says so and a one-row warning page opens once
  a day, never while a player is in the game. The fix is always the same: Command Prompt, `claude auth login`.
- **People you've met** (Journal > Handouts): the DM's NPC cards (`npcs\`), only the part the
  players have learned, for every NPC the party has met. It updates by itself.
- **Scene music:** a scene can carry a YouTube ambience track (layer 2 of Foundry Tube) that
  starts by itself when the scene is activated; the built-in ambience plays when it can't. The
  "Soundscape" macro shows what plays and keeps your own pick for the scene: put a track on
  layer 2 in the Foundry Tube window, then click "Keep what's playing for this scene".

- **Fresh conversations (GM only, since 2026-11-20):** on a long night the DM's conversation grows,
  and every request re-reads all of it. Once it has grown by `grow_tokens` (90K) since it started,
  the bridge waits for a quiet moment (a break, a fight's end, a scene change, game time passing,
  two quiet minutes; never in a fight, a huddle, a ready check, an open roll or a whisper), has
  the DM update its records and write a handover note (`panel\handover\campaign.md`; sandbox
  `sandbox\handover.md`), then starts a fresh conversation from that note and the last ten
  exchanges. Nothing is shown or spoken; the panel status says "checking its notes" meanwhile, and
  GM logins get one line ("Fresh conversation at 02:14, 171K down to 82K"). A failed handover
  changes nothing; after two in a row it stops for the night and says so. Settings:
  `panel\refresh-config.json` (`"on": false` switches it off). Records: `panel\logs\refresh-*.json`
  and `handover-*.md`.
- **Token counts:** every DM turn's real counts go to `panel\logs\usage.jsonl` (with the tools and
  macros it called). `python panel\usage_report.py` prints the latest night (06:00 to 06:00):
  turns, sizes by hour, refreshes, tools and an API-equivalent price as a yardstick;
  `usage_report.py 2026-11-20` a given night, `--all` everything. The table hand's calls and the fight
  desk's turns get their own lines under each conversation; Check Malus's own test call to the table
  hand is a "Check Malus" line of its own, not play.
  Since 2027-01-02 it also gives the wait at the table (from a player's line to the DM's first words, from
  `panel\logs\waits.jsonl`) and the failed `> Do:` lines by kind, most first.
- **Table hand (GM only, since 2026-11-21, brief `project-files/briefs/haiku-small-jobs.md`):** small
  chores that cost the DM a whole turn go to a fresh Haiku call instead (about 1,700 tokens each, no
  tools, no connectors, public table text only, one fixed menu of answers). Four of them:
  - **Quiet table:** before the five-minute nudge it reads the last few public lines and answers
    QUIET (they are thinking, planning, away) or NUDGE; only NUDGE wakes the DM.
  - **Music:** after each DM reply it names a mood from the score's cues, a foe coming into the
    story, or the moment's end. The score's own rules still decide (`score.js`): never while you
    hold the score or asked for music, never within five minutes of the DM naming music, its cue
    lasts six minutes, and it never touches a fight's music or a theme.
  - **Names:** when the reply tells the party the name of someone on the map (a token they can
    see and read), that token changes to the known person (the Scene Maker's `meet`). A name said
    in a whisper changes nothing.
  - **Scribe stand-in:** when the local model has been off for three minutes, it writes the
    scribe's notes instead, and hands back as soon as the local model is ready. It never screens
    chat and never writes scene descriptions.
  `hand.js` in the narrator module runs the music and name chores in the Gamemaster window. Chat
  posts no person typed (a module's "Today's Weather", a system result card) never wake the DM:
  they ride in the next digest as `Table: <speaker>: <text>`. When a call fails or is slow, the
  chore goes back to the DM, as before. Settings: `panel\hand-config.json` (`"on": false`
  switches it all off; one switch per chore; at most 150 calls an hour). Log:
  `panel\logs\hand.log`; Check Malus makes one test call.
- **Gatekeeper (since 2026-11-21, brief `project-files/briefs/haiku-gatekeeper.md`, issue #35):** every
  line a player types, in the panel or the chat, is sorted before it reaches the DM. Story goes to the DM;
  a how-to question is answered in the chat by "Table help" from `rules-clerk\how-to.md`; a plain rules
  question goes to the rules clerk, whose answer is posted for everyone; a table request (next song,
  louder, quieter, a kind of music, the score back on, stop; a player's own purse, Wounds or Fortune)
  is done by `hand.js`; chatter in the chat waits for the digest. The DM gets one digest line for each
  line kept from it. Lines that name the DM, speech, `/me`, "I <verb>" and the answer to a question the
  DM put to a player by name skip it, so the story never waits for it. One warm Haiku process answers
  (`gate.py`; a fresh one every 40 verdicts, at most 150 verdicts an hour of its own); slower than 4 s,
  an error or unsure: the DM (table chat it cannot sort goes by the old question-mark rule). A line a
  helper could not answer in the end (the post failed, nobody in the Gamemaster window took it) goes
  to the DM too, so no line is left unanswered. Music for
  everyone only from your logins (GM logins and the player of the PC played from the GM window; more
  by id in `hand-config.json` `gate.owners`); others are told where their own volume slider is.
  Switches in `hand-config.json` `"gate"`: sandbox `on`, campaign `on` (Dustin, 2026-11-23, after a ten-line
  sandbox sitting); `watch` labels every line in `panel\logs\gate.log` and changes nothing.
  `python panel\gate_report.py` reads what it did. The request list is `dm-kit\hand\requests.json`, its instructions
  `dm-kit\hand\gate.md`. Check Malus says whether it is warm.
- **Rule Zero check (built 2026-12-23, brief `project-files/briefs/rule-zero-check.md`, issue #127):** what the
  DM, the fight desk and the roll desk write, whispers too, is read before the table sees it, and a line that
  speaks, acts, moves, thinks or chooses for a player character, or tells how a try goes before its roll, is cut.
  Warm Haiku processes read (`rule_zero.py`: three at once, two must find it; three more look again, two must
  say cut), and code does the cutting: it only ever takes words out. They are given what the players said,
  rolled and did with their own tokens just before, and what code told the DM of a character (a craft boarded or
  left by a panel button, Wounds, a Condition). Two things are never cut: the private catch-up for a player who
  joins (it is not read) and what is told in the past tense ("You paid for the cart"), a recap. It holds a reply about a second, 2.5 at most, and then the
  reply goes out as written. The DM reads on its next prompt what the table did not see; a reply of which
  nothing is left it writes again, once. A line that acts for a character on a fight's hidden blow lines
  leaves the set. Switches in `hand-config.json` `"rule_zero"`, one for the sandbox and one for the campaign:
  `off`, `watch` (reads beside the reply, logs it, changes nothing) or `cut`; `per_hour` caps the replies it reads.
  Both on `cut`: the campaign since 2026-12-25, after a practice night with no wrong cut (Dustin's card, 2026-12-23).
  Every read is in `panel\logs\rule-zero.log` with its words (a guided tutorial's too, so read that one after
  you have played it); Check Malus says whether it is on and warm and tonight's counts, and a practice night's
  report lists each cut with the judge's word on it.
- **Old facts check (built 2027-01-02, brief `project-files/briefs/old-facts-check.md`, issue #177):** a player asks about
  an earlier session. Code searches the mode's record files (`old_records.py`) and puts the lines that speak of it on the
  DM's prompt. Three warm Haikus (`old_facts.py`; two must agree) then hold the DM's answer against the records before the
  table sees it: a name, a day, a sum, who did or saw it, a hint at a secret, "not in my notes" where a file has it. A slip
  sends the answer back to the DM, once; what is still wrong is cut. It holds such an answer five seconds at most, and then
  the answer goes out as written. Switches in `hand-config.json` `"old_facts"`, one for the sandbox and one for the campaign:
  `off`, `search` (the lines alone) or `on`. Every read is in `panel\logs\old-facts.log` with its words (story: read it after
  you have played it); Check Malus says whether it is on and tonight's counts.
- **Fight desk (since 2026-11-21, brief `project-files/briefs/haiku-fights-and-help.md`, issue #33):** a
  fight the DM opens with `> Combat: start` and a fight brief goes to a Haiku "fight desk" for its blows:
  a third conversation of its own, in `J:\warhammer fantasy roleplay\Malus Fight` (the bridge makes it at
  start: its `CLAUDE.md` is `dm-kit\fight\HEAD.md` plus the fight sections cut word for word from the
  DM's guide). It starts a fight under 30K tokens (issue #130): `fight-config.json` also lists what it leaves out
  of those sections (`leave_out`) and the rare rules code brings it with their moment, once a fight (`look_ups`),
  and it is shown two Foundry tools, `execute-macro` and `toggle-token-condition`. A cloud test
  (`test_fight_desk.py`) says when a longer guide would take it past the limit.
  It takes the next message after the brief, tells the fight in the DM's voice through
  Foundry, and gives the fight back with a report when it ends (`> Combat: end`), or at once when it
  stops being only a fight (a parley or surrender, a prisoner, a newcomer, a chase, a PC about to die
  or burn Fate, a PC attacking a PC): then the DM answers that same message. An error, a slow turn
  (6 min) or a desk past 100K hands the fight back too, with the exchanges word for word; no message is
  ever lost, and the table cannot tell. The DM's own conversation never sees the desk's turns, only the
  report. A fight between PCs, or with no brief, stays with the DM. Each fight's record is
  `panel\logs\fight-<mode>-<time>.md`; its tokens are in the usage report. Switches in
  `panel\fight-config.json`: sandbox `haiku`, campaign `sonnet` (the DM tells every fight) until you
  have played with it; a guide heading it cannot find switches it off for the night (Check Malus
  says so). `GET /fight?mode=tutorial` shows the desk. For the PC test,
  `POST /fight {"mode": "tutorial", "set": "sonnet", "seconds": 600}` holds a switch for a while (never
  written to the file) and `POST /fight {"mode": "tutorial", "kill": true}` ends the desk's process
  mid-fight, so the DM takes the fight back.

- **The MAGI vote (built 2026-12-24, brief `project-files/briefs/magi-vote.md`, issue #113):** a death the DM alone
  would decide, a ruling the books don't cover or a major plot turn goes to a vote. The DM's own pick is one voice; Haiku
  and Opus (`magi_vote.py`, one fresh call each, out together) are the two others; two of three win and bind the DM. The
  DM calls it with the DM Helper's `magi` action, and a foe's blow at an Unconscious character calls it by itself (the
  narrator module's `fight-finish.js`): a killing blow then lands only on that foe's next Turn, after a warning. It takes 15
  seconds at most, and then the DM's own pick stands (a foe's blow is then rolled as it was written). Players see one line for a death or a ruling. **A plot vote is a
  secret:** its words are in `panel\logs\magi-votes.jsonl` alone, so don't read that file if you play. Switches in
  `magi-config.json`, one for the sandbox (`tutorial`) and one for the campaign: `off`, `watch` (votes run and are logged,
  the DM's pick stands, nobody sees anything) or `on`; `per_night` caps the votes. Check Malus has a row for it.

**The MAGI (since 2026-12-16, spec #112, brief `project-files/briefs/magi-names.md`):** the three AI minds, named
by the model that runs them, on your side only (Check Malus, `usage_report.py`); players still see "The DM",
"Rules clerk" and "Table help". The one place players read the names is the line of a vote (above). A job takes the name of the mind that runs it. Words: `CONTEXT.md`, "The MAGI".

| Mind | Model | Its files here |
| --- | --- | --- |
| Melchior 1 | the local model (Gemma 4 E4B) | `local_model.py`, `scribe.py`, `local-config.json` |
| Melchior's seat in a vote | Opus 5.6, until the local model runs | `magi_vote.py`, `magi-config.json`, `..\hand\magi\` |
| Balthasar 2 | Haiku 5.5 | `gate.py`, `rule_zero.py`, `old_facts.py`, `table_hand.py` (and the scribe's stand-in), `rules_clerk.py`, `roll_desk.py`, `fight_desk.py` |
| Casper 3 | Sonnet 5.5 | `bridge.py` (`DM_MODEL`), the DM's guide `..\CLAUDE.md` |

The bridge keeps `panel\logs\magi.json` for your "MAGI system" board: what each mind is doing now, its last jobs and
a failed DM turn, in a few words each. It never holds a typed line, an answer, a roll's result or who whispered. The one
exception is the last vote on a death or a ruling, in full (a plot vote is only a count there).
It is written when something changes (at most twice a second) and every 5 seconds as a sign of life; the board drops one
older than 15 seconds and then guesses from the bridge's own state. Code: `magi.py` (words, file), `bridge_magi.py`.

How it works: `bridge.py` runs on 127.0.0.1:30777 and keeps Claude Code running headless in
the Malus DM folder on your Claude subscription (no API key). Its code is split by job into the
`bridge_*.py` files beside it; the list, and how the parts fit together, is at the top of
`bridge.py`. The panel code is `panel.js` in the malus-narrator module
(`voice\foundry-module\malus-narrator`, the folder Foundry loads, so an edit is live after F5 in
Foundry; no copy step).
DM turns load one MCP server only, foundry-mcp (from `%USERPROFILE%\.claude.json`): the bridge starts
Claude Code with `ENABLE_CLAUDEAI_MCP_SERVERS=false`, so a DM that reads what players type never gets
your claude.ai account connectors (Gmail, Google Drive, Microsoft 365, Claude Docs). Since 2026-11-18.

Problems: `panel\logs\bridge.log` and `claude-stderr.log`. If the DM says you're signed out,
run `claude auth login` once in a Command Prompt.
