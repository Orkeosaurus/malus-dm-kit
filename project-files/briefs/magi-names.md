# Build brief: the AI parts get the MAGI's names

Status: READY, 2026-12-16. One build. Design thread "Rename the AI parts after the MAGI" (on Opus 5.5, not
Fable; told him). Dustin's six answers: "recc" to all (2026-12-16, 1:05 AM ET). Placed by Dustin (answer 6): the
next free build slot. Build on Fable at medium effort (workflow rule 1), following the implement skill's steps
(rule 9). The 2-of-3 vote is NOT this build: see "The vote (a later build)" at the end.

## Build 1 as built (2026-12-16, thread "Build MAGI names Build 1", on Opus 5.5)

**PC step PASSED 2026-12-16 at a05d9c3** (build 8de5062, test script a05d9c3:
`node dm-kit/build-test/magi-names/test-magi.mjs`, all checks passed; panel tests 1490 OK on the PC). The page read
"MELCHIOR 1 off: Balthasar standing in · BALTHASAR 2 ready · CASPER 3 ready." with KoboldCpp gone; check-last.json
kept no MAGI row and no names; the usage report on the real usage.jsonl printed the MAGI, By mind, Melchior and
practice lines, adding up to the night's total within a cent. Seen, not this build's: Check Malus's own table-hand
ping is counted as one campaign Haiku call in the usage report. **Slips fix PASSED 2026-12-19** (c59c061, Dustin's "fix the
slips" 12-17): that ping is now a "Check Malus" line of its own; the Action log row reads "Last written N ago,
although the Gamemaster is on"; the Gamemaster row "it last checked in N ago"; the Do lines row cuts at a word with
"...". test-magi.mjs all passed on the PC with check 5c; panel tests 1699 OK. Readings the build made, the brief's
words otherwise:
- The names and the MAGI row are on the Check Malus page only. `check-last.json` keeps the rows as they were (no
  MAGI row, no mind's name): the DM reads it at a session's start and tells the table a red row (decision 3).
- "MELCHIOR 1 off: Balthasar standing in" only when the stand-in can happen (table_hand.standin_due's switches on,
  the bridge up, the table hand not in trouble); else "MELCHIOR 1 off". With the bridge down Balthasar and Casper
  are off.
- A sign-in warning (running out within 3 days) leaves Casper ready; only signed out is trouble.
- The usage report never named a model, so it gets a "MAGI:" line under each mode, a "By mind" line at the end,
  the Melchior line and "Outside the MAGI: practice". A line that made no call (no model) is no mind's.

## Goal

The kit's three AI minds get the names of Evangelion's MAGI, so Dustin can see at a glance which mind did
what, which is running, and which is standing in for which. The names come with temperaments that a later build
(the vote) writes into the minds' instructions. This build changes names only: no job moves, and the DM plays
exactly as before.

## Where it came from

Dustin, 2026-12-16 (from another chat, sent to this project with his Allow): "Rename the AI systems after
Evangelion's MAGI: Melchior 1, Balthasar 2, Casper 3. The local AI is Melchior 1." With it, a design idea that
also ties to Rush's Hemispheres:

- Melchior, the scientist (Apollo, reason): rules and dice, quick calls the code doesn't settle. Strict.
- Casper, the woman (Dionysus, drive): drama, NPC voices, twists, the exciting choice.
- Balthasar, the mother (Cygnus, balance): looks after the players, pacing and fairness, and settles splits
  between the other two.

Small calls go to Melchior alone; big calls (a PC's death, a ruling the rules don't cover, a major plot turn)
go to a 2-of-3 vote, and a split can show the players ("Casper dissents"). Rule Zero stays above the vote.
"Please suggest which current systems become Balthasar and Casper, and treat the vote as its own later build."

## The three minds (one name per model)

| Name | Model | Its jobs today | Moving in later (already decided elsewhere) |
| --- | --- | --- | --- |
| **MELCHIOR 1**, the scientist | the local model on the PC (today Gemma 4 E4B; the big model of #104 once its trial passes) | the chat screen and the scribe's notes (`local_model.py`, `scribe.py`). It cannot start today: the KoboldCpp folder is gone, and the #104 trial is on hold | #104 B3 roll tellings, nudges, watches; B4 the night's notes and the handover note; B5 the table hand's one-line jobs and the rules clerk's quote-the-page answers |
| **BALTHASAR 2**, the mother | Haiku 5.5 | the gatekeeper (`gate.py`), the table hand (`table_hand.py`: Table help, quiet check, music mood, meet, tastes), the rules clerk (`rules_clerk.py`), the roll desk (`roll_desk.py`, sandbox), the fight desk (`fight_desk.py`, sandbox), the scribe's stand-in when Melchior is off | keeps the gate (B5 may keep it on Haiku for speed), the fight desk (#104 keeps fights on Claude), and stands in for every Melchior job when the local model is off, busy, slow or unsure (#104 decision 8) |
| **CASPER 3**, the woman | Sonnet 5.5 (`bridge.py` `DM_MODEL`) | the story DM: scenes, NPC voices, twists, rulings, fight briefs, whispers, records, recaps, the handover note | gives the big calls to the vote (later build); gives the handover note to Melchior (#104 B4) |

A job takes the name of the mind that runs it and changes name when it moves. Outside the MAGI: the practice
stand-ins (Haiku playing PCs: the MAGI never play a PC, Rule Zero) and the practice judge (Sonnet, a test tool).
Code (blows, tests, Fear, food, the DM Helper) is code, not a mind, and keeps its names.

Mismatches, told to Dustin: Balthasar does rules-and-dice work today (the clerk, the roll desk) until #104 moves it
to Melchior; Casper still makes rulings until the vote build takes the big ones.

## Decisions (Dustin, 2026-12-16 1:05 AM ET, "recc" to all six; don't re-ask)

1. Names follow the model (above).
2. Practice stand-ins and the practice judge stay outside the MAGI.
3. Names show on Dustin's side only: a MAGI board in Check Malus, the usage report. Players keep "The DM",
   "Rules clerk", "Table help" until the vote build decides what a split shows.
4. No behaviour change: no new line in the DM's guide (`dm-kit/CLAUDE.md`), the desks' heads, the clerk's
   CLAUDE.md or `gate.md`. The vote build writes the temperaments.
5. The vote is filed now as its own spec issue, unqueued, with his words; designed when he places it.
6. This build goes in the next free build slot.

## How it works

### A. Check Malus: the MAGI board (`check_malus.py`)

- A first row, "MAGI", built from rows Check Malus already makes (no new calls):
  `MELCHIOR 1 off: Balthasar standing in · BALTHASAR 2 ready · CASPER 3 ready`, each one of ready, off,
  standing in, or trouble.
  - MELCHIOR 1 from `check_local`: ready = running; anything else = off, and the line says Balthasar stands in.
  - BALTHASAR 2 from `check_hand`, `check_gate`, `check_rules`, `check_rolls`, `check_fight`: the worst of them
    (a switched-off job is not trouble).
  - CASPER 3 from `check_claude` and `check_bridge`: signed in and the bridge up = ready.
- Each existing row's title gets its mind in front: "Melchior 1: scribe (local model)", "Balthasar 2: table hand
  (small chores)", "Balthasar 2: gatekeeper (sorts typed lines)", "Balthasar 2: rules clerk", the desks the same,
  "Casper 3: Claude sign-in". Row ids (`"local"`, `"hand"`, ...) stay, so `check-last.json` readers don't break.
- Generic: no campaign, PC or player in any of it.

### B. The usage report (`usage_report.py`)

- Its tables say "Casper 3 (Sonnet)" and "Balthasar 2 (Haiku)" where they say the model today; a line under
  them says Melchior's work costs no Claude usage. `usage.jsonl` is unchanged: each line already carries its
  model, and the report maps model to name in one table (`MINDS`), so a model change later is one line.

### C. The glossary and the docs

- `CONTEXT.md`: a "The MAGI" section: each name, its model, its temperament in one line, its files, and
  "_Avoid_: the AI, the bot, the helpers" for the minds. Also "Standing in" (a mind doing another's job when
  that one is off).
- `dm-kit/panel/README.md`: one short table, name to files.
- Briefs and memory use the names from now on; old briefs are not rewritten.

### D. What does not change

The chat speakers ("The DM", "The DM (Sandbox)", "Rules clerk", "Table help", "DM Helper"); every instruction
file a model reads; file and module names; switches and config keys (`"haiku"`/`"sonnet"` values in
`roll-config.json`, `fight-config.json` stay, since the PC's configs and Dustin's words use them).

## The MAGI board (artifact "MAGI system", made 2026-12-16)

Dustin, 2026-12-16 1:05 to 1:07 AM ET: "also create an overlay that shows the MAGI and what theyre doing", "no dont
put it in the game", "i mean an overlay here on claude", "design an artifact for it", "base it off that video" (YouTube
"HACK:MAGI / Re:WORK" by UNKNOWNMAER; the thread could not watch it, so the look is a homage to the MAGI screen:
black, signal orange, teal for ready, red for off, Balthasar at the apex above Casper and Melchior).

- Artifact: https://claude.ai/artifact/63wUeypEtrhqdon9qabcJQ (private to Dustin; source kept in
  `project-files/magi/magi-system.html`; republish from that file). Capabilities: `desktop` (permissions
  `full-access`, `overlay`) and `db`.
- On the PC it is installed as an app from the Claude desktop app ("Install as app"), then "Connect to the PC".
  Every 2 s it runs, read-only: `curl.exe` on the bridge's `GET /state?mode=campaign|tutorial&since=999999` and
  `GET /gate`; when `panel\logs\usage.jsonl` changes, PowerShell `Get-Content -Tail 80` of it; and it reads
  `panel\logs\magi.json` if the bridge writes one (Build 2). Window: frameless, pinned on top (Unpin button).
- It mirrors what it shows to its own database (`magi/now`: states, job words, times; no names typed by players,
  no text of any line), so the same artifact opened in the Claude project or on a phone shows the MAGI live while
  the PC app runs, and "PC last seen" when it doesn't.
- What it can tell today with no repo change: Casper's thinking live (`busy`, `status`), Melchior's engine state
  (`local`), the gatekeeper warm or not, and each mind's last jobs from `usage.jsonl` (kind and model; practice
  players and code left out). Not yet: what Balthasar and Melchior are doing this second (Build 2).
- "Sample run" plays made-up jobs, marked as such while it plays.
- Redrawn 2026-12-16 from Dustin's two pictures of the MAGI screen ("make it actually look like the magi system"):
  blue blocks, Balthasar on top, 提訴 and 決議, the CODE readout, the 情報 box, the access code and question lines.
- States (his words "discussion", "approval", "opposite", "reservation"; what each means is my pick, told him): a job's
  verdict flashes on its block for 8 s: 承認 APPROVAL done, 否定 OPPOSITE failed or refused, 保留 RESERVATION held for
  later (the gate's TALK), 審議 DISCUSSION a job passed from one MAGI to another (the gate's DM, a roll or fight handed
  back) or two at work at once (審議中 under MAGI). The vote (#113) uses the same four words for real votes.
- Numbers ("ill let you decide on what the numbers mean"): CODE = MAGI jobs tonight (a night from 06:00), FILE =
  MAGI_CMP or MAGI_SBX, EXTENTION = Casper's conversation size in thousands of tokens, EX_MODE = ON in an emergency,
  PRIORITY = AAA or EMERGENCY, ONLINE = how many of the three are up, question = the latest job.
- Emergencies (his "could it show emergencies"): red frame, 緊急, a striped banner with the reason, an alarm (Settings
  can turn it off) and a Windows notice, when Foundry answers but the bridge doesn't for 10 s, Casper thinks over 5
  minutes, `claude auth status` says signed out, Check Malus has a FAIL under 6 hours old, or the repo sync is red.
  Build 2's feed may add game emergencies (`"emergencies": ["..."]` in magi.json).
- Music ("could it play evangelion music"): a Music button loops tracks the viewer picks from their own files; no
  soundtrack is in the page.
- Alarm sound ("could it be the exact beep from the show", then "i dont have it"): the built-in alert is three bursts
  of three sharp pips made in Web Audio, in the style of the show, not its real sound. Settings has Test, "Use a
  sound file" (a clip of his own, kept in the app's IndexedDB on that computer, never uploaded, played up to 12 s)
  and "Back to the built-in alert". gabriellsdev/MAGI-System (the repo he linked) has no audio files either.
- Sample copy (his "Make a sample magi I can send to sable without it actually needing to connect to his pc", 12-16):
  artifact "MAGI system (sample)", made by `project-files/magi/make-demo.py` from the real board into
  `magi-demo.html` (rerun it after a change to the board). No permissions, no PC code, no shared status; made-up jobs
  loop and an "Emergency drill" button shows the red screen and alarm. The real board is untouched.

## Build 2: the bridge's MAGI feed (proposed 2026-12-16; Dustin's "swarm it" 2026-12-23)

The bridge writes `panel\logs\magi.json` (atomic replace, at most twice a second, only on change):
`{"t": <epoch s>, "minds": {"melchior"|"balthasar"|"casper": {"state": "working|ready|idle|off|approval|opposite|
reservation|discussion", "doing": "<a few words>", "standin": "<mind or null>"}}, "recent": [{"t", "mind", "job", "mode",
"v": "<verdict>", "w": "<the other mind in a discussion>"}], "emergencies": ["<text>"]}`. "doing" is set when a job
starts and cleared when it ends: Casper's turns by kind, the gate's verdict, the table hand's jobs, the roll and fight
desks, the rules clerk's answers, the scribe's passes (Melchior or Balthasar standing in). Words only, never a line's
text, a whisper or a brief; a player's name only where the job is theirs ("telling Miri's roll"). Shares `bridge.py`
(one build at a time on it). The board already reads the file; nothing else changes.

### Build 2 as built (2026-12-23, thread "Build the MAGI board's live feed", on Opus 5.6)

LIVE, PC step PASSED 2026-12-23 on the first run (tested at 54dc2add; code on main at 28ff36fa; Dustin's card "Yes, in
its turn"). Seen on the PC: every check of `test-magi-feed.mjs`, the shortest gap between two writes 0.5 s and the longest
silence 5.1 s, 171 private texts and no word of them in the feed, 1,966 unit tests, no error in `bridge.log`. The board's
page was updated the same day. The sample was left alone: its loop shows nothing the change touches.

Code: `dm-kit/panel/magi.py` (the words, the finished jobs, the file; no bridge in it), `dm-kit/panel/bridge_magi.py` (reads the bridge twice a second, on a thread of its own),
a few lines in `table_hand.py`, `rules_clerk.py`, `local_model.py` and `bridge_rolls.py` that say which job is under
way. Nothing in the DM's guide, no desk's head, no world change. Tests: `test_magi.py`, `tools/test/magi-board.test.mjs`;
both read `dm-kit/panel/tests/magi-lines.json`, so the feed and the page's own reading of `usage.jsonl` cannot part.

Readings the build made (mine, not Dustin's):
- **Sign of life.** The board drops a feed older than 15 s, so an unchanged file is written again every 5 s.
- **`state` is working, ready, idle or off.** The four verdict words stay in `recent`: the board makes its 8-second flash
  from there by itself, and shows discussion when two minds work at once.
- **"doing" is never empty:** a resting mind says so ("Gatekeeper warm", "Waiting for the table").
- **What is private looks like anything else.** Dustin plays too, so the board never tells that somebody whispered. A roll
  names its PC, whose card the table saw anyway, also when the result is for that player alone.
- **Casper's words are the turn's kind until he uses a tool,** then the tool's ("checking Foundry"), as the page showed
  before. With both tables at work the campaign shows.
- **The hidden turns show** (a tripped watch, a quiet table, a handover note, a fresh start) as those words alone.
- **Several jobs at once for Balthasar:** the shortest shows first (the gate, then a desk, the clerk, the table hand).
- **Standing in** is said only when Balthasar has the notes for real (`table_hand.standin_due`), not whenever Melchior is
  off. With a feed the page takes the feed's word for it.
- **Emergencies from the bridge: one kind,** a DM's turn that failed and is still the last thing in its conversation, for
  10 minutes ("Campaign: The DM has stopped: ...", its line for the table, #137). The page finds the others itself.
  Game events (a PC at 0 Wounds) are not in it: they are play, not trouble, and it would need Dustin's word.
- **The rules clerk and the local model** write no line in `usage.jsonl`; their last jobs are kept in memory and are gone
  after a bridge restart.
- **A DM's turn that timed out or died** leaves no line in `usage.jsonl`, so it is no job in `recent`: the emergency tells.
- **One new field in `usage.jsonl`:** `did` (tell, back or bad) on the roll desk's lines, as its nudges and watches have,
  so a roll handed to the DM reads as discussion and a failed telling as opposite.
- **The page changed after all** (small): three jobs had old or no words ("Table help" for the table hand's music and
  names), a failed DM turn or nudge showed as done, and a mind's name stood in small letters in "Standing in for".

**PC step:** restart the bridge, then `node dm-kit/build-test/magi-feed/test-magi-feed.mjs` (1 to 6 minutes: one table
hand call, one rules clerk question, one fresh sandbox conversation with two rolls). Then the page is published again
from `project-files/magi/magi-system.html`, and the sample from `magi-demo.html`.

## Out of scope

- The 2-of-3 vote, the temperaments in instructions, anything players see: the vote build.
- Moving any job between minds: #104's builds.
- Renaming files, modules, switches or chat speakers.
- Getting Gemma (or any local model) running again: #104 Build 1, which replaces KoboldCpp with llama-server.

## What it touches

`dm-kit/panel/check_malus.py`, `dm-kit/panel/test_check_malus.py`, `dm-kit/panel/usage_report.py`,
`dm-kit/panel/test_usage.py`, `dm-kit/panel/README.md`, `CONTEXT.md`. Not the guide, `bridge.py`, `panel.js` or
any shared file in `build-queue.md`'s rule. Shares `check_malus.py` with any build that adds a Check Malus row:
it goes after such a build, never beside it.

## How to check it worked

- Cloud: `test_check_malus.py` cases for the board: local ready / off / missing config; a Haiku row in warn; a
  switched-off gate; Claude signed out (CASPER 3 trouble). `test_usage.py`: the report names both minds and still
  prices by model. The panel suite and the node tests pass.
- PC step: Check Malus run once with the DM up: the MAGI row shows MELCHIOR 1 off (Balthasar standing in) while
  the local model is down, BALTHASAR 2 and CASPER 3 ready; the usage report run on the real `usage.jsonl` prints
  the names. No Foundry change, no world change, no DM turn.

## Readings I chose (mine, not Dustin's)

- Code file names stay; the glossary maps names to files.
- "Logs split by name" (as I put it to him) is done by the report, not by new fields in the logs: the logs already
  carry the model.
- Melchior's number and order follow the anime: MELCHIOR-1, BALTHASAR-2, CASPER-3, written "Melchior 1" in text.

## The vote (a later build, designed 2026-12-23)

**Designed: `magi-vote.md` is the brief, READY.** What follows is what its design round started from.

Filed as spec #113 (needs-triage, not queued) with his words above. What the design round starts from, all standing rules, not new
decisions: Rule Zero is above the vote (his words); dice, stat blocks and the books are above it too (DM rules: "rules,
stat blocks and dice stay by the book, code never invents"); what the DM makes up is still logged. Open for that
round: which calls are "big", what each mind sees, what a split shows the players and when, cost and wait per
vote, and whether Balthasar's vote needs a bigger model than Haiku. An idea to weigh there, from the open-source
gabriellsdev/MAGI-System that Dustin linked 12-16 (MIT; three LLM agents debate software decisions, no Claude support,
its offline mode gives canned answers): it does not count 2-of-3 blindly, a strong enough objection from one mind
can carry, and the loser's case is kept as a "minority report" with what would reverse the call. #104 Build 6 (the local model talks from
Sonnet's brief) stays as decided and gated; its own design round looks at it under the MAGI roles.
