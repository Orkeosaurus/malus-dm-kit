# Build brief: a rules question button for players

Status: READY, 2026-12-14. One build. Design thread "Design a rules question button for players"
(Dustin's six answers: "recc" to all, 2026-12-14 2:37 AM ET). Spec #109. Queued by Dustin
(2026-12-14, 2:41 AM ET, decision card): right after guide room #108, ahead of magic #93 Build 1. Build on Fable at medium effort (workflow rule 1), following the implement skill's steps (rule 9).

## Goal

A player at the table presses one button, asks how a rule works, and gets a private answer from the Haiku
rules clerk with the page it came from, without the DM spending a turn or the other players seeing it. From
the answer the player can take it to the DM for a ruling, or show it to the table.

## Where it came from

Dustin picked it in his main Claude chat on 2026-12-14 ("Rules question button"), offered as "a player asks
privately how a rule works, and the Haiku clerk answers from your books without bothering the DM".

## What is already there (read from the code at main 1c8c874; so nothing is built twice)

- **The rules clerk is live since 2026-11-18** (`table-extras-design`, brief `dm-table-extras.md`).
  `rules-clerk/` holds its instructions (`CLAUDE.md`: search first, 120 words or fewer, a `Source:` line,
  "That isn't in the rulebooks I can open." when the books are silent, exactly `FOR THE DM` for anything
  about the story), `how-to.md` (table how-to), `table-rules.md` (copied in from the DM kit when newer) and
  its library (`rules-manifest.json`, built by `build-rules-library.py`: Core player chapters, errata, Up in
  Arms, Winds of Magic, Dwarf Player's Guide, Sea of Claws, the Imperial Zoo appendices; never creature
  stats, the GM chapter or an adventure). Its book list is Dustin's decision of 2026-11-17: unchanged here.
- `dm-kit/panel/rules_clerk.py`: a one-shot Claude Code on `claude-haiku-5-5` in the clerk's folder with
  only Read, Grep and Glob. 500 characters a question, 10 s between two from one person, a queue of 5, the
  asker's last exchange goes along if it is under 10 minutes old. Bridge: `POST /rules`, `GET /rules-out`,
  `POST /rules-delivered`. Answers wait in `panel/rules.json` (out of the repo).
- malus-narrator `rules.js`: `/rules <question>` in the chat (and Chat Commander's `/rules`), asked on the
  asker's own window; the table GM's window whispers each answer to its asker from "Rules clerk", flagged
  `world.malusRules`. A player's window reaches the bridge through the panel's socket relay (`panel.js`),
  which names the asker from the socket's sender, never from the body.
- The gatekeeper (#35, `gate.py`) sends a rules question typed anywhere else to the clerk with
  `public=True`; that answer is posted for everyone. Unchanged here.
- **The gap.** The "Rules" button is in the old Talk to the DM panel's input row (`panel.js`,
  `.mdm-rulesbtn`). Since play moved to the chat (#25 Build 2) the panel is a strip and its CSS hides
  `.mdm-input`, so the button cannot be seen; players have only `/rules`, which they must remember.
  (Read from the code, not seen in Foundry: the PC step confirms it.)
- The small bar beside the chat (`chat-story.js` `buildBar`, `#malus-voicebar`: Hush, Skip, "DM voice",
  on every login but Claude) is the one control every player sees while playing in the chat.

## Decisions (Dustin, 2026-12-14, "recc" to all six; don't re-ask)

1. **Where the button goes:** on the bar beside the chat, next to Hush, Skip and DM voice, on every login
   but the hidden Claude login (players and the Gamemaster login). Label "Rules", a book icon.
2. **What it opens:** a small "Ask the rules clerk" window with a question box. The answer shows in the
   window and also comes as the private whisper it is today, and the questions this login asked tonight
   stay listed in the window.
3. **One-click questions:** about six ready-made questions in the window, each answered at once from an
   answer the clerk wrote earlier.
4. **The clerk does not see the asker's character.** It knows only the books, the errata, the table rules
   and the table how-to; the player names the talent, spell or Condition they mean.
5. **Two buttons under an answer:** "Ask the DM" sends the question to the DM privately for a ruling, and
   "Show the table" posts the answer for everyone.
6. **A list for Dustin:** questions the books could not answer are kept without the asker's name and shown
   in Check Malus, so he can add a table rule.

## How it works

### A. The button and the window (`rules.js`, `chat-story.js`)

- `buildBar` gets a "Rules" button (title: "Ask the rules clerk how a rule works. Only you see the answer,
  and the DM isn't told."). It calls `MalusRules.open()` from `rules.js`, so the bar file only adds the
  button. `/rules` with no question opens the same window (today it shows a hint); `/rules <question>`
  keeps working as now and its answer also appears in the window if it is open.
- The window is a small, movable box of its own (plain DOM like the other malus-narrator popups, or
  Foundry's own window class if that is what the module's other popups use: the builder matches them). Top
  to bottom:
  - the one-click questions as small buttons (section B);
  - a question box (Enter sends, 500 characters as today) and an "Ask" button;
  - a waiting line while the clerk works ("The clerk is looking it up...": answers take 10 to 60 s);
  - the answer, formatted as the chat card is (`card()` in `rules.js`, Source line included), with
    "Ask the DM" and "Show the table" under it (section C);
  - "Asked tonight": this login's earlier questions, newest first, each opening its answer. Read from the
    chat itself (the "Rules clerk" whispers to this user in `game.messages`, flag `world.malusRules`, from
    the last 12 hours), so nothing new is stored; one-click answers opened this session are added from
    the window's own memory (`sessionStorage`).
- The answer reaches the window from the chat: a `createChatMessage` hook on the asker's own window
  catches the clerk's whisper to them. To match an answer to its question, `rulesMessage()` adds the
  question's `id` to the `world` flags (`malusRules: true` stays, so nothing that reads it changes). The
  bridge's `POST /rules` already returns that id.
- Refusals keep today's words (too long, too soon, the queue is full, not running, "I only know the rules
  and how this table works. Ask the DM."); they show in the window too.
- The old panel's Rules button stays as it is, for a table that switches back to the panel.

### B. One-click questions with stored answers (`rules_clerk.py`, bridge, `rules-clerk/quick.json`)

- `rules-clerk/quick.json` lists the questions, each with a key, the button's label and the question the
  clerk is asked. Six to start (wording the builder may polish; the clerk answers them, code writes none):
  - "My turn in a fight" - "What can I do on my turn in a fight: my Move and my Action?"
  - "Conditions" - "How do Conditions work, and how do I lose them?"
  - "Fortune and Resolve" - "What can I spend Fortune and Resolve on?"
  - "Advantage" - "How does Advantage work at this table?"
  - "Healing" - "How do I heal Wounds and Critical Wounds?"
  - "Casting a spell" - "How do I cast a spell?"
- The answers are the clerk's own, asked the normal way (`run_claude`, the same prompt, the same 120-word
  cap), and kept in `rules-clerk/quick-answers.json` with the Source line and a stamp: a hash of
  `rules-clerk/CLAUDE.md`, `table-rules.md`, `rules-manifest.json` and the question. Code never writes or
  edits an answer.
- When the bridge starts, and when it copies a newer `table-rules.md` in, it re-asks the clerk for every
  question whose stamp no longer matches, one at a time through the clerk's queue at low priority (a
  player's question goes first). Six Haiku calls at most.
- `GET /rules-quick` returns the labels and the answers whose stamps match. A one-click question whose
  answer is missing or stale is asked of the clerk like a typed one, so a player never sees an answer from
  before a table rule changed.
- An answer of `FOR THE DM` or "That isn't in the rulebooks I can open." is not stored (the button shows
  only once its answer is good), and Check Malus says which question failed.
- `quick-answers.json` is written on the PC; the sync job commits it like the clerk's other files. It is
  the clerk's own short wording with page numbers, never book text (the commit check still applies).

### C. "Ask the DM" and "Show the table"

- **Ask the DM** posts the player's own private line to the DM, the same message `/w gm` makes, so it
  takes the route whispers take today (`whispers.js`, the private-whisper rules of #25 and
  `private-whispers`). Its text: "Rules question: <question>" and, on a second line, "The rules clerk
  said: <answer with its Source line>". The DM rules on it by the book as usual and answers the player
  privately. The button's title says it costs the DM a turn. Once a question; then the button reads "Sent
  to the DM".
- **Show the table** asks the table GM's window, over the panel's socket relay (a new path
  `/rules-show`, sender named from the socket as `/rules` is), to post that answer for everyone as the
  gatekeeper's public answers are posted ("<player> asked: ...", flag `kind: "help"`, so the chat forward
  never sends it to the DM). The table GM's window takes the text from the clerk's whisper to that player
  (found by the question's `id`) or, for a one-click answer, from `GET /rules-quick`, never from what the
  player's window sent, so no player can post words as the clerk. Once a question; then "Shown".

### D. The list for Dustin (`rules_clerk.py`, `check_malus.py`)

- When an answer starts "That isn't in the rulebooks I can open." (private or public), the clerk appends
  one line to `dm-kit/panel/rules-gaps.jsonl`: the date and the question, no user id and no name. A
  failure, a refusal or `FOR THE DM` is not a gap.
- The file is committed by the sync job (so a cloud thread can read it when Dustin wants a table rule
  written). It is not in the clerk's folder.
- Check Malus's "Rules clerk" line keeps its library count and adds, when there are any, "N questions the
  books couldn't answer in the last 14 days", with the newest five in the line's detail, and a warning when
  a one-click answer could not be made. The line is never red for gaps.

### E. Words for the players

- `rules-clerk/how-to.md` "Asking about rules": the Rules button on the bar beside the chat, the window,
  the one-click questions, the two buttons. (The clerk answers "how do I ask a rules question?" from it.)
- `dm-kit/players-guide.md`: the command table's `/rules` row and the "Rules and how-to questions" line
  name the button too. The Players' guide journal follows by itself.
- The DM's guide (`dm-kit/CLAUDE.md`) is NOT changed: the DM sees only an "Ask the DM" line, which is a
  private line like any other. (The guide is at its cap, and the guide-room thread is changing it.)

## Out of scope

- The clerk's books, instructions and model (Haiku 5.5): unchanged, except that `CLAUDE.md` is part of the
  quick answers' stamp.
- Reading the asker's character sheet (decision 4).
- The clerk's answers read aloud; the clerk answering lore or the story; the DM asking the clerk (#58);
  the local model answering rules (#104 Build 2 and on).
- The gatekeeper's public answers, the old panel's Rules button, Chat Commander's `/rules`: as they are.
- Practice players asking the clerk.

## What it touches

- malus-narrator: `rules.js` (the window, the flag id, `/rules-show` on the table GM's side, `open()`),
  `chat-story.js` (one button on the bar), `panel.js` (the relay's path list gains `rules-show` and
  `rules-quick`). **Shared file: `panel.js`.**
- `dm-kit/panel/rules_clerk.py` (quick answers, stamps, gaps, a low-priority queue), `bridge.py`
  (`GET /rules-quick`, the start-up refresh). **Shared file: `bridge.py`.**
- `dm-kit/panel/check_malus.py` (the Rules clerk line).
- `rules-clerk/quick.json` (new, in the repo), `rules-clerk/quick-answers.json` (made on the PC),
  `rules-clerk/how-to.md`, `dm-kit/panel/rules-gaps.jsonl` (made on the PC), `dm-kit/players-guide.md`.
- Tests: `tools/test/rules.test.mjs` (extended), `dm-kit/panel/test_rules_clerk.py` (extended),
  `dm-kit/panel/test_check_malus.py`; the PC test `dm-kit/build-test/rules-button/`.
- Not touched: `dm-kit/CLAUDE.md`, `gate.py`, `fight.js`, `combat.js`, `scene-maker.js`, `dm-helper.js`,
  `do.json`.

## How to check it worked

In the cloud, before the push:
- `node --test tools/test/*.test.mjs`: the window's pure parts (matching an answer to its question by id,
  "Asked tonight" from a list of messages, the Show-the-table message built from the stored text and never
  from the sender's), `rulesMessage` carrying the id with `malusRules` kept.
- `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`: a stale stamp re-asks only that question;
  a missing or stale answer is not served; `FOR THE DM` and "isn't in the rulebooks" are not stored; a gap
  line has no name or id; a refusal or failure is not a gap; Check Malus counts 14 days and never goes red.
- `node --check` on each changed script, a parse of `quick.json`.

In the PC step (Foundry running, no player in the game, on a player login such as a practice login):
1. The bar beside the chat shows "Rules" on a player login and on the Gamemaster login, not on Claude's.
   Confirm the old panel's Rules button is hidden today (the gap this build closes).
2. A typed question ("How does Fortune work?") gets an answer in the window and the same answer as a
   whisper to that player alone; another player login sees nothing; the DM gets no turn (bridge log).
3. A one-click question answers in under a second; `quick-answers.json` holds six answers with Source
   lines. Touch `table-rules.md`: the six stamps go stale, the answers are made again, and a click in
   between asks the clerk instead.
4. "Show the table" posts the answer for everyone under "<player> asked:", and the DM gets no turn. A
   hand-made relay message with forged text posts nothing of that text.
5. "Ask the DM" (sandbox DM) reaches the DM as that player's private line, and the DM answers that
   player privately.
6. A question the books can't answer (for example "How do I play a game of Blood Bowl?") adds a gap line
   with no name, and Check Malus shows "1 question the books couldn't answer".
7. A story question ("What is behind the cellar door?") gets "I only know the rules..." and is not a gap.
8. `/rules <question>` still works, and the gatekeeper's public answers are unchanged.
9. Close and reopen the window: "Asked tonight" lists the questions from steps 2, 3 and 6.

## Readings I chose (mine, not Dustin's)

- "Tonight" is the last 12 hours of this login's clerk whispers, not a session marker.
- One-click answers are kept by stamp and re-made by the bridge, not hand-checked by Dustin first.
- "Ask the DM" carries the clerk's answer along, so the DM rules knowing what the player was told.
- The gap list is committed by the sync job, so a cloud thread can turn it into table rules on his word.

## As built (2026-12-15, thread "Build the rules question button", on Opus 5.5, the model the thread started on)

On `main` (550a5d1, d71b00c; PC-test fixes 1dd6131, 452c765), **PASSED on the PC 2026-12-15**. What the build chose where the brief left room:
- **Answer kinds.** Each clerk answer carries `kind` (answer, gap, not_rules, failed, refused). "Show the table" shows
  only under a real answer; "Ask the DM" under every one (it is the way on from a refusal or "Ask the DM" line).
- **The whisper carries the words.** `rulesMessage()` adds `malusRulesId` and `malusRulesText {question, answer, kind}`
  to the world flags (gatekeeper's public answers too, text unchanged). The window, "Asked tonight" and the table GM's
  "Show the table" read those, from a GM-made whisper to that user only.
- **Answer ids hold a random part** (`r<ms>-<8 hex>`): the relay names a sender by the message's `from`, as it does for
  `/rules`, `/say` and `/tastes`; the id is what keeps one player from showing another's private answer. Whether
  Foundry v14 hands module socket handlers the real sender is probed (INFO) by the PC test, for a later look.
- **`/rules-show` is answered in the table GM's window**, not the bridge: `panel.js` gained `relayLocal(path, fn)` (the
  GM window's own handler; a GM login calls it directly, a player always relays) besides the two paths.
- **Re-making one-click answers:** at bridge start (a failed one is tried again), after a newer `table-rules.md` is
  copied in, and on any `GET /rules-quick` that finds one stale (it also copies a newer `table-rules.md` in first). A
  failure with the same stamp is not re-asked until something changes or the bridge starts. Each round is six Haiku
  calls at most. A button shows once its answer was good at least once; a stale one asks the clerk like a typed one.
- **"Show the table" on a one-click answer** looks again first: changed by a new table rule, the window shows the new
  answer and asks the player to show it again; being re-made, it says so.
- **Gaps** match the clerk's sentence with any spacing or a curly apostrophe; a unit test ties the pattern to the
  clerk's `CLAUDE.md`. Check Malus reads gaps and failed one-click answers through `rules_clerk.py`.

Checks in the cloud: 1,383 panel tests, the timeline and adventure tests, 1,482 node tests, `node --check`, quick.json
parsed. PC test: `node dm-kit/build-test/rules-button/test-rules-button.mjs` (checks 1-4, 6-9; `--dm` adds 5 on a
sandbox scene, one sandbox DM turn). Check 1's Gamemaster login is read from code (the desktop window has no debug
port); check 2's "another player sees nothing" from the whisper's recipients; check 8's gatekeeper line from the unit
tests. Check 3 adds a comment line to the DM kit's `table-rules.md` for about two minutes and puts it back.

**PC step, 2026-12-15 (Dustin's card "Yes, main and full PC test").** Sync green, deploy clean, bridge restarted on the
pushed code, 1,383 unit tests OK. His Gamemaster window logged out on `reload-gm.mjs --if-stale` and did not come back,
so the hidden Claude login stood in as the table GM (Dustin: "You know you can log into the Gm account yourself"); the
rules code falls back to the active GM by design. Run 1 at 1dd6131 with `--dm` on the sandbox scene "The High Road":
every check passed, check 5 included (the sandbox DM answered the "Ask the DM" line privately), except check 6: the
clerk sorted "How do I play a game of Blood Bowl?" as not a rules question, so no gap was written. 452c765 makes check
6 try three rules questions outside the clerk's library in turn. Run 2 at 452c765 without `--dm`: every check passed
("What are the spells of the Lore of Hashut?" came back as a gap, written with date and question only, and shown on
Check Malus's Rules clerk line). `dm-kit/table-rules.md` came back byte for byte both times. The socket probe in check 4
showed Foundry v14 passes the real sender's user id to a module socket handler, so the relay's trust in the message's
`from` field (every relay path, older than this build) can be fixed later by checking against it.
