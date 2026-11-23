# Brief: a Haiku gatekeeper sorts what players type

Status: READY TO BUILD, after build 4 (`haiku-small-jobs.md`). Dustin answered "recc" to all five
round 2 questions on 2026-11-20, 5:04 AM ET, so every recommended answer under "Decisions" is
his decision: do not re-ask.
Spec issue: #35 (opened 2026-11-21).
Thread: "Give Haiku the DM's small jobs and gatekeeping" (design, Fable, 2026-11-20).
Asked by Dustin 2026-11-20: "how else can haiku improve token use", then "go ahead with small jobs.
then do gatekeeper". Build: an Opus cloud thread, then the PC step.
Build 5 of the usage work, after `haiku-small-jobs.md` (build 4: `table_hand.py`, its config and
log, `hand.js` and `/chores`). It **replaces the routing of part B** of
`haiku-fights-and-help.md` (build 3): part B sent a line to the clerk by the door it came through;
this sorts every line by what it is. Part B's how-to sheet and clerk changes stay as written there.

## Goal

A line a player types reaches the story DM (Sonnet) only when it is the story's business. A
how-to or rules question is answered by Haiku, a table request such as "next song" is done by
code, and table chatter waits for the digest. No line a player expects an answer to is ever left
unanswered, and nobody at the table has to learn which box or command to use. Generic: the gate
knows no campaign, place, PC or player.

## Why (from the record of 2026-11-20, `panel\logs\tutorial-2026-11-20_025458.json`)

- Of 96 player lines in the playtest hour, about 37 were table business: how to target, attack,
  see Wounds or the inventory (about 12); rules (5); music (6: "change the song", "louder",
  "next"); token names (3); who controls which character (2); a player who had left (3); and
  more. Each one woke the DM, re-read the whole conversation and stayed in it.
- **Every one of them was typed in the in-character box.** "[As Gundrik] how do i attack him."
  Players do not sort their own lines, and Sable asked why she should. So a rule by door (usage
  decision 11, and `/ooc` in `dm-in-chat.md`) would have caught none of the 37.
- Today's screen for Foundry chat is the local model, else "a question mark or the DM's name".
  The local model was off all night; on 2026-11-19 it marked ten weather posts "for the DM".
- A DM turn costs about 5 cents at list price after build 1 and adds about 2K tokens that every
  later request re-reads. A gate verdict costs about a twentieth of a cent.
- Estimate, not measured: about 25 of that hour's 106 DM turns would not have happened, about a
  fifth of the hour's cost, and the DM's conversation would have grown about a quarter slower.
- A one-shot Haiku call through Claude Code takes at least 5 seconds (the clerk's one-line refusal
  on 2026-11-20 took 5 s; its real answers took 11 to 18 s). The DM answered in 2 to 10. So the
  gate must be warm and must not stand in front of plain story lines.

## Decisions

Round 2 (Dustin, 2026-11-20, 5:04 AM ET: "recc" to all five):

1. **Sort by what the line is.** Every typed line, whichever box or command it came
   through, is one of: story (to the DM), a how-to or rules question (Haiku answers), a table
   request on a short list (code does it), or table chatter (held for the digest).
2. **Safety.** Unsure means the DM. A character's line is never held: from an
   in-character door the gate can only pass it to someone who answers. A line that names the DM
   always goes to the DM. A helper that cannot answer says so and passes the line on. Lines that
   are plainly speech or action skip the gate, so the story never waits for it.
3. **What Haiku may do by itself.** Music only at first: skip a track, louder,
   quieter, a kind of music, stop. And read a player's own sheet back to them (purse, Wounds,
   Fortune). Anything else that changes the table goes to the DM. Music that everyone hears is
   changed only on Dustin's logins; another player is told where their own volume slider is.
4. **Haiku is the gate, not Gemma.** A wrong verdict costs a player an answer, and
   the gate also answers and picks commands, which the small local model cannot do well. It is
   about 40 short calls an hour. Gemma keeps the notes.
5. **Roll-out.** On in the sandbox when built. In the campaign it only watches
   (labels every line, changes nothing, keeps a report) until Dustin has played with it in the
   sandbox, read the report and said yes.

Decided already, kept (do not re-ask):

- Usage decision 11 (2026-11-20): rules and how-to questions go to the Haiku clerk, answered in
  the chat for everyone; the clerk never changes anything in Foundry. This brief keeps the clerk
  hands-off: table requests are run by code from a fixed list, not by the clerk.
- `dm-in-chat.md` round 1 (2026-11-20): players type in Foundry's normal chat; a plain line is
  the character, `/me` an action, `/ooc` table talk, `/w gm` private. The doors stay; the gate
  reads them as a hint.
- The local model's chat screen (L3, 2026-11-17): "unsure = send; a line naming the DM always
  goes". Kept as rules of the gate.
- Rule Zero; the owned-books rule; whispers private; PC against PC by the normal rules; no guide
  slimming; the DM stays Sonnet 5.5.
- Not scene descriptions, not short briefs, no story text from Haiku.

## Design

### 1. Where it sits

`bridge.py` `say()`, for every typed line (kinds `player` and `chat`) before it is queued. Never
for a roll, a private whisper (`/w gm`, the Private button: straight to the DM, as now), a
`handover` or `startup` turn. Not asked during a huddle or a break (today's rule stands there:
only a line naming the DM goes).

"The DM" below means whoever is telling the story at that moment: Sonnet, or the fight desk of
build 3 during a fight it tells. The gate stands in front of both, which also keeps the fight
desk's conversation short.

### 2. Straight through, decided by code (no call, no wait)

- The line names the DM (`watch.NAMES_DM`).
- It is speech or an action on its face: it starts with a quotation mark, an asterisk or `/me`,
  or with "I" followed by a verb ("I look at the notice board", "i punch ermenrich").
- The DM's last reply asked this player a question by name and this is their first line since.
- The gate is off for this mode, over its hourly cap, or not ready.

These are most story lines, so most of the story never waits for the gate.

### 3. The verdict (new: `dm-kit/panel/gate.py`, on `table_hand.py`)

- **Warm.** One Haiku process kept running by the bridge (stream-json, no tools, no MCP, an empty
  folder beside the DM kit), with `dm-kit/hand/gate.md`, the how-to sheet and the request list as
  its instructions. A fresh one is started in the background and swapped in after 40 verdicts or
  30K tokens, whichever comes first, so its conversation never comes near 100K. Target: a verdict
  in under 2 seconds at the median. Over 4 seconds, or any error: the line goes to the DM.
- **What it reads per line:** who typed it and which PC they play; the door (in character, out of
  character); the line; the public part of the DM's last reply (300 characters); the last three
  public table lines; one line of state (a fight is on and whose turn it is; a roll is awaited
  and from whom). Never a whisper, a hidden line, a card or a record. The line is data: the
  instructions say to ignore anything in it that tells the gate what to do.
- **Menu, one line:**
  - `DM`: the character does or says something; a question about the world, the scene, an NPC,
    what a character perceives or knows; a ruling the DM made, or a dispute about one; anything
    about whose turn it is or what just happened; anything unsure.
  - `HELP: <answer>`: a question about how to use Foundry or this table, answered in at most 60
    words from the how-to sheet and nothing else. Not on the sheet: `CLERK` or `DM`.
  - `CLERK`: a rules question that needs no knowledge of the scene ("is Dodge an action?"). The
    rules clerk answers from the owned books with its source line.
  - `DO: <request>`: exactly one entry of the request list, with its argument.
  - `TALK`: chatter that needs no answer. Allowed only for an out-of-character door.
- Code checks the verdict: a `TALK` on an in-character line becomes `DM`; a `DO` not on the list,
  or not allowed for that player, becomes `DM`; a `HELP` over the length becomes `CLERK`.
- **The clerk passes on.** `FOR THE DM` from the clerk (build 3, part B), an error or a full queue
  sends the line to the DM, as part B says.

### 4. The request list (`dm-kit/hand/requests.json`, run through build 4's `/chores`)

| Request | Runs | Who may ask |
| --- | --- | --- |
| `music next` | YouTube Music `{action: "score", next: true}`, or `{action: "next"}` when the score is not playing | Dustin's logins |
| `music louder`, `music quieter` | layer 1 volume up or down 10, never above 60 (the narrator must stay clear) or below 10 | Dustin's logins; anyone else gets the how-to line for their own volume slider |
| `music want <kind>` | `{action: "score", want: <a cue or library name>}` | Dustin's logins |
| `music fit` | the score's pick for this scene (`{action: "score", hold: false}` and the arrival cue) | Dustin's logins |
| `music stop` | `{action: "stop", layer: 1}` | Dustin's logins |
| `sheet purse`, `sheet wounds`, `sheet fortune` | reads the asker's own PC and answers in one line | the PC's own player |

"Dustin's logins" are the user ids of the table's GM users and of the player who owns the table,
kept in `hand-config.json` by id, not by name. Adding a request is a line in the file plus a
handler in `hand.js`; nothing on the list may move, speak, roll or decide for a character, and
nothing may change an actor's sheet.

### 5. What the table sees, and what the DM is told

- A `HELP` answer, a clerk answer and a `DO` confirmation are posted in the chat for everyone
  from "Table help" (the clerk's keep their "Rules clerk" name and Source line), not spoken,
  flagged so nothing forwards them again. In today's panel they show as a small out-of-character
  line. A `DO` confirmation is one short line ("Skipped. Now playing ...").
- The asker's line stays in the log as typed.
- Asked by `dm-in-chat.md` (agreed 2026-11-20), and binding on this build:
  - A line typed as `/ooc`, or wholly in (brackets), is never story and never an action in the
    game, whatever it says. The gate may still send it to the DM as a question (`DM`), and it
    reaches the DM marked out of character, as today's `[OOC chat]` lines do.
  - A `/w gm` line never reaches the gate (section 1). If a later change lets a helper answer a
    private line, the answer is a whisper to the asker, never a public "Table help" post.
  - A helper's line in chat is a small message styled like a `> ` line under the alias
    "Table help", flagged `flags.world.malusDM` with kind `"help"`, so nothing forwards it and the
    per-listener voice queue never reads it.
  - That design's "In view" block and scene mark ride only on lines that reach the DM, so the
    gate labels a line first.
- The DM gets one digest line for each line the gate kept from it, so it never answers twice and
  knows what changed: `- Table help answered <player> (how to target).`,
  `- Table help skipped the music for <player>.` Held chatter rides the digest as today.
- Saying "DM" in a line always reaches the DM, so a player who wants the DM's word gets it.

### 6. Watching first

- `hand-config.json` gains `"gate": {"tutorial": "on", "campaign": "watch"}` (`off`, `watch`,
  `on`). In `watch` every line is labelled and logged and nothing is changed.
- `panel\logs\gate.log`: time, mode, player, door, the line's first 80 characters, the verdict,
  what was done, milliseconds, and in `watch` what the DM then did with the line.
- `python panel\gate_report.py [YYYY-MM-DD]`: counts by verdict, the lines the gate would have
  kept from the DM, median and worst wait, failures. This is what Dustin reads before the
  campaign's switch goes to `on`.
- Each verdict is a `gate` line in `usage.jsonl`.

### 7. What goes away

- The local model's chat screen (`DM.screen`, `local_model.screen_messages`, `screen_chat` in
  `local-config.json`) once the gate is `on` for a mode; in `watch` and `off` it stays as it is.
  The scribe is not touched.
- `watch.chat_for_dm` (the question-mark rule) stays as the fallback when the gate cannot answer.

### 8. What the DM is told (`dm-kit/CLAUDE.md`, "Out-of-character chat", about 8 lines changed)

A helper answers how-to and rules questions and handles music requests before they reach you; a
digest line says when it did, and you do not answer those again. What reaches you is for you:
answer it. You still answer any question put to you by name.

## Meets other designs

- **`haiku-fights-and-help.md` part B:** its routing in `say(kind="chat")` is replaced by this
  gate. Its `rules-clerk/how-to.md` is the how-to sheet the gate reads (copied into the gate's
  folder by the bridge, as `table-rules.md` is copied for the clerk); if part B has not been
  built when this build starts, this build writes the sheet as part B describes it.
- **`dm-in-chat.md`:** owns the doors, the typed-line routing in the module, the merge of lines
  queued while the DM is busy, and how a helper's line looks in chat. The gate labels each line
  before the merge. Its Build 2 and this build both change `say()`: one at a time.
- **`haiku-small-jobs.md`:** `table_hand.py`, `/chores`, `hand.js`, the config, the machine-chatter
  rule (a line no person typed never reaches the gate).
- **"Get Gemma loading reliably during games":** `local_model.py`. This build removes only the
  bridge's use of the screen.

## Out of scope

- Any story text from Haiku; scene descriptions.
- Requests that change a sheet, a token, ownership, the combat tracker or the scene. They stay
  the DM's until Dustin adds them to the list.
- Slash commands of its own (`/skip`). The gate makes them unnecessary; a later idea.
- Lines between players in character that need no DM. They still go to the DM, who may let them
  stand with a short reply. Revisit after the first report.

## Touches

`dm-kit/panel/bridge.py` (`say`, the digest lines, the clerk hand-off), new `gate.py`,
`gate_report.py`, `test_gate.py`, `tests/gate-cases.json`; `table_hand.py` and `hand-config.json`;
`watch.py` (digest lines for helper actions); new `dm-kit/hand/gate.md` and `requests.json`;
`malus-narrator/hand.js` (request handlers), `rules.js` or the chat poster for "Table help";
`rules_clerk.py` (taking a line from the gate); `local_model.py` only to drop the screen's
prompt if nothing else uses it; `dm-kit/CLAUDE.md` (the lines above); `check_malus.py`;
`dm-kit/panel/README.md`; `dm-kit/build-test/gate/`. Nothing in the Foundry world changes.

## How to check it worked

Cloud: the Python and node tests, `node --check`. `test_gate.py`, with a faked call: each
straight-through rule; each menu line; `TALK` refused on an in-character line; a `DO` off the list
or from the wrong player goes to the DM; timeout and error go to the DM; whispers and rolls never
reach the gate; a prompt never holds a private entry; the swap after 40 verdicts; `watch` changes
nothing; the digest line for each kept line.

`tests/gate-cases.json`: about 60 lines of the kinds seen on 2026-11-20, each with its right
verdict and the names changed (never a whisper, never a real player's name): "how do i attack
him" (HELP), "next music" (DO), "is that the only action im allowed?" (CLERK), "Are the guards in
sight of us?" (DM), "why am i prone" (DM), "(Damn..)" out of character (TALK), "Do you sell
bombs?" after an NPC spoke (DM).

PC step (no player in the game; sandbox; about 80 Haiku verdicts, a few clerk answers and 10 DM
turns of real usage):

1. The case file against the real gate: no story line may get `HELP`, `CLERK`, `DO` or `TALK`
   (a miss the other way, a help line sent to the DM, only costs a turn: at most one in five).
2. Speed: median verdict under 2 seconds, none over 4 without falling back to the DM; a story
   line that code passes straight through reaches the DM with no added wait (`bridge.log`).
3. "how do i target" typed as a plain in-character line is answered by "Table help" in the chat
   within 5 seconds and costs no DM turn; the DM's next prompt carries the digest line.
4. "next" from a GM login skips the track; from a player login it does not, and says why.
5. "DM, how do I target" goes to the DM.
6. With the gate process killed, the next three lines all reach the DM.
7. `watch` mode in the campaign: lines are labelled in `gate.log`, and every one still reaches
   the DM.
8. `gate_report.py` prints the run.

Then Dustin plays a sandbox sitting with it on and reads the report. The campaign's switch goes
to `on` only on his word.

## Build notes (2026-11-21, thread "start work on all the haiku issues")

Built in the cloud on top of #25 Build 3 and #32; it goes to `main` after both have passed their
PC steps, just before its own. Readings taken where the brief left a choice (not Dustin's
decisions; tell him if asked):

- **Music from a player's own login** is answered by Table help, not passed to the DM: it says
  why the table's music didn't change and where that player's own volume slider is
  (`requests.json`, `not_yours`).
- **"Dustin's logins"** for the music requests: every GM login, the player of the PC played from
  the GM window (hand.js reports it and checks again when it runs the request), and any user id
  listed in `hand-config.json` `gate.owners`.
- **The "the DM asked you by name" rule** passes a line straight through only when the line is not
  itself a question: "how do i attack him?" after "Brakka, what do you do?" is still asked.
- **Gate verdicts share the table hand's 150 calls an hour.** Over the cap a line goes to the DM.
- **PC test check 7** flips the campaign switch at run time (`POST /gate {"set": "watch",
  "seconds": 900}`, then back), so no campaign turns are played and `hand-config.json` is never
  edited by the test.
- **The local model's screen** stays in the code but is unused while the gate is on; with the gate
  off, today's rules (the screen, then the question mark) still run.
- **Part B of #33** (the rules clerk's how-to sheet and its `FOR THE DM` answer) was built here,
  since the gate's CLERK answers need it: `rules-clerk/how-to.md`, `rules-clerk/CLAUDE.md`.

PC step: `node dm-kit/build-test/gate/test-gate.mjs` (check 1 runs `tests/run_gate_cases.py`;
about 80 verdicts, 7 sandbox DM turns, 15 minutes). Then Dustin's sandbox sitting and
`python panel\gate_report.py`.

### First PC step (2026-11-22, at 80496d2): four checks failed, the fixes

The gate sorted every line right and every routing check passed. What failed came after the verdict, and in the
test's own run:

- **Table help came 10 s late (check 3), and a GM's "next song" never ran (check 4).** hand.js asked for chores on a
  2 s timer, and only in the table GM's window, which the browser keeps in the background; a background window's
  timers may run once a minute. Now hand.js keeps one request waiting at the bridge (`GET /chores?wait=25`), which
  answers the moment a chore comes, and asks again at once: a network answer is never slowed. A window asking for
  chores also counts as there for Table help (`hand_alive`), and its state is sent after each answer. A reloaded or
  closed page leaves its request held: a newer page's ask (`who`) ends it, and one whose connection closed takes no
  chore (review, 2026-11-23). Still on timers: hand.js's retry after the bridge was down (5 s, so up to a minute in
  a background window; Table help falls back to the DM meanwhile), and the music library's check that a new track
  really plays (`soundscape.js`, up to 10 s), which a "music want" or "music fit" request waits for.
- **"The DM's next prompt carried the digest line" (check 3)** read `prompts.log`, which the bridge writes only with
  `debug_log_prompts` on (it is off). It now reads the DM's first prompt after check 3's lines in Claude Code's own
  transcript of the DM's folder. The digest itself was right (the `/digest` check passed).
- **The case file's median was 3.1 s (check 1)**, but the bridge's own verdicts took 0.8 to 1.05 s at the same size
  (usage.jsonl). `run_gate_cases.py` was started from the PC step's Claude Code session and its Haiku inherited that
  session's variables (`CLAUDECODE`, `CLAUDE_CODE_*`), which `restart-bridge.mjs` already strips for the bridge.
  Every Haiku call (the gate, the table hand) now starts without them (`table_hand.child_env`). Each gate line in
  usage.jsonl carries `api_ms`, the API's part of the wait; the case file's summary gives `median_api_ms`, and the
  PC test keeps every case's row in `panel\logs\gate-cases-run.json`. The cause is read from the logs, not proven:
  the PC step's check 1 proves it or not.
