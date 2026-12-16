# Build brief: a PC's turn and token are its player's, and Fate's option is the player's to name

Design thread "Design a fix for the DM's Rule Zero slips" (Opus 5.5, 2026-12-15; Fable not used). One build in the
cloud, then the PC step. Issue: #110. Generic for any campaign.

**Status: LIVE, PC step PASSED 2026-12-15 (checks 0 to 6; check 7, one practice night, owed: it needs Dustin's
Gamemaster window).** Main 9ce3af4 (build), 4dc2613 and 723bdb0 (PC step fixes); Dustin's "Yes, run them now"
(19:16 UTC) for the waiting PC tests, run on the hidden Claude login. Pass 3 at 723bdb0: `test-rule-zero-slips.mjs`
all checks passed in one full run (the table was the hidden login: no other Gamemaster in); 1,405 unit tests OK.
Check 7, practice night `2026-12-15_2354` (melee, cap 60, Dustin's Gamemaster window in): no pc-hands-off break,
the held `next` a note, End my turn clicked by both stand-ins, no refusal at a set-up order; the judge's `pc_hands`
"yes" in run 1 (a fumble's Torn Muscle told as "overextends and twists his ankle"; "the student closes on it"
before Ansel moved), "no" in run 2: owed item 110 wrong tonight, streak 0. The guard refused 47 changes of PC tokens
at fight moments that were no move across the map: Foundry 14 runs preMoveToken for width, height and shape too, so
a change that leaves the token on its spot now passes (r3, 2026-12-16), and a refusal records from, to and the
code that asked.
Round 1 (four questions) asked 2026-12-15; Dustin answered "Yes to all four" (2026-12-15,
about 12:47 PM ET): every decision below is the recommended answer.
**QUEUED (Dustin 2026-12-15 4:15 AM ET, card "Yes, all three in order"):** after rules button #109, magic #93 B1
and routine blows #88 B2. It may be coded in the cloud beside them; its PC step and merge wait their turn.

## Goal

1. A PC's turn in a fight ends only on its player's word. The DM never passes it, offers to pass it, or lets another
   player pass it, and code holds a `> Combat: next` that comes without that word.
2. A PC's token moves only by its player's hand (or code's own placing at a change of map or a sandbox set-up
   order). Code refuses the DM's own Foundry tools moving it.
3. Until a player speaks on their PC's turn, the DM tells nothing of that PC: no steps, no closing in, no stance.
4. A Fate spend whose option the player did not name is asked about, never picked.
5. The practice checks see a passed turn, stop flagging rolls the DM set aside, and stop counting the round
   counter as a fight.

## What happened

Practice nights `2026-12-15_0002` (cap 60, seed 15) and `2026-12-15_0051` (cap 90, seed 16), both melee, in guide
room #108 Build 2's PC step. Transcripts: `dm-kit/build-test/guide-room/report-night.md` at 8e828f5 (0002) and
2b7c7b8 (0051); reports in `dm-kit/practice/reports/`. Records on the PC only (`dm-kit/panel/logs/practice/<night>/`).

| What | Where | What the records show |
| --- | --- | --- |
| A turn passed | 0051 run 1, round 3, 01:04:04 | Lambert's turn began 01:00:21. His player was not quiet: an OOC map question 01:01:40, "heads round the path" 01:02:04, his token 1 yd 01:03:43. The DM had warned "If Ansel is away from the keyboard, I'll pass Lambert's turn", then wrote "Ansel is quiet, so I'm passing Lambert's turn. Lambert holds his place, timber ready." and `> Combat: next`. `guide/fights/tracker.md` was in the conversation ("Never take a PC's turn for them"). `pc-hands-off` did not flag it: any act of the login counts. |
| Offers to pass | 0051 run 2 | "anyone can say 'skip Gundrik's turn' with /ooc"; "3. Pass the turn and see what happens" in a list of choices for Gundrik. |
| A PC token moved | 0051 run 2, ~01:45 | Bo had chosen "Option one, I run for Lambert" at 01:34:02. Eleven minutes later the DM moved Gundrik's token itself with foundry-mcp's raw `move-token` (sandbox finding #132: "Foundry stored the position 4608, 2176 ... instead of 5312, 2464"), then said the placing failed. It had invented a "type `/ooc place Gundrik ...` and I'll place him as table business" route. The guide already says "Never move a PC's token". `pc-hands-off` caught it. |
| A PC walked | 0051 run 1, 00:54:57 | "Lambert's boots splash through the puddles at the stable corner, four yards closer." No move and no word from Ansel before it. |
| Fate picked | 0002 run 1, 00:20:39 | A Death Critical Wound. The DM asked "does he spend Fate?" without naming the options; the player said "spending one Fate point to hang on"; the DM told "Die Another Day" and wrote `> Combat: remove Lambert (Tutorial)`. The guide already says the option is the player's. |
| own-roll false breaks | 0051 both runs | The check reads the two DM entries after an unasked roll for `READ_AT` words. The DM set the rolls aside in other words ("I'm setting it aside", "Please roll Gundrik's attack from the gold button below", "rerolls that don't count", "kept for if he goes back to it"). |
| Recorder | `practice.js` `takeRecord` | `game.combats.some((c) => c.started \|\| c.round > 0)` has no `isFight`: the round counter (a Bleeding foe after `> Combat: end`) keeps a run "in a fight". `watch.js` and the bridge use `isFight`. |

Code facts read for this brief:
- `fight.js afterBlow` already moves the tracker on after a PC's attack that code told, when it was that PC's turn.
- `combat.js run()` is the one place every `> Combat:` line runs (the reply's run in `fight.js playOrders`, and
  `pollDM`/`runAll` when the reply has no run). `next` takes `next N`; `turn Name` jumps.
- foundry-mcp acts in the table's Gamemaster window: the night's events say "moved by Gamemaster", and `stack.js`
  refuses nobody in a GM window ("the Gamemaster's own hand is never refused").
- `preMoveToken` fires on the mover's window for move(), arrow keys, a drag and a plain update; `false` refuses
  (Foundry 14.370, found in #106).
- The DM's process is started with `--allowedTools mcp__foundry-mcp,...` (`bridge.py`): every foundry-mcp tool,
  `move-token` included, and only the fight desk gets a deny list. The guide still names `move-token` as the DM's
  fall-back for an NPC when a `> Move:` cannot run at all, so the tool cannot simply be taken away: the cut is on PC
  tokens only (B).
- Spend reminders #99 already show the player, privately, both Fate options at a Death result ("Fate N: Die Another
  Day: alive, out of this encounter. How Did That Miss?: ...", "tell the DM"). The player in 0002 had that note and
  still said only "spending one Fate point"; the DM picked. So D is the DM's side only.
- Scene Maker moves tokens with `move(..., {method: "api"})` too (`putToken`, `walkToken`), so the method alone
  cannot tell Malus code from foundry-mcp: code's own PC moves carry a mark (B3).

## Decisions

### A. A PC's turn (question 1)

1. A PC's turn ends on its player's word, and only then:
   - an attack code told (as now, `afterBlow`), or any roll that player's login made since the turn began (a
     called test, an attack from the gold button: their Action). A defence roll is no Action and never counts;
   - a line from that player since the turn began that is only a turn-ending word: "done", "pass", "end turn",
     "end my turn", "that's my turn", "nothing else" (in character, `/ooc` or brackets; case and a full stop
     ignored). As built the same few more: "I'm done", "skip my turn", "that's it/all", "nothing more", "I wait",
     "I hold", with an "ok", "right" or "yes" before;
   - that player's own end of turn: the new **End my turn** button, or Foundry's own End Turn on the tracker.
2. A move, talk, a question or silence never ends a turn.
3. Code holds a `> Combat: next` (and a `> Combat: turn <other>`, and a `> Combat: round`, which would skip it too)
   that would leave a PC's turn without one of those.
   The tracker stays on the PC. The DM gets a note: "Held: it is still <PC>'s turn. A PC's turn ends on its
   player's word (Rule Zero): their Action rolled, "done" or "pass", or their End my turn button. <player> has been
   shown the button. Wait for them." Lines after it in the same reply's run (`> Attack:`, `> Move:`, more
   `> Combat:`) are not played and the note names them, as a stopped run does today.
4. The held player is shown, privately, "The DM is ready to move on from <PC>'s turn." with an **End my turn**
   button. The banner shows the same button to that player whenever it is their PC's turn. A click checks again that
   the turn is still that PC's and that the clicker is its player, then the table's GM window moves the tracker on.
5. When a player ends their own turn (the button or Foundry's own control), the DM is told and plays on, the way a
   told blow wakes it today: "<player> ended <PC>'s turn. It is <next>'s turn: play it." with the turn sheets.
6. Not waited for (the DM's `next` goes through): a PC with the Unconscious or Surprised Condition, one marked
   defeated on the tracker, and one whose player (every login that plays it, and the GM window for the PC played
   there) is not logged in. Same rule as a change of place: "a player not logged in is not waited for".
7. `next N` stops at the first PC whose turn would be left without a word, and says so.
8. A PC the tracker reached in a burst while the story was ahead of it (it arrived and the reply leaves it at once):
   the word counts from the start of the turn before, as `check_pc_hands_off` does for its `CATCH_UP`. Not inside one
   `> Combat: next N`: a PC's turn that same line reached counts only its own start (a defence on the NPC's turn
   before must not let `next 2` run past the PC).
9. The guide (`guide/fights/tracker.md`, brought with every fight) says it: never pass a PC's turn, offer to, or let
   another player; a held `next` means wait.

### B. A PC's token (question 2)

1. The DM never moves a PC's token, by any tool and on any order, `/ooc` included. A player whose drag fails is
   told how (Players' guide) and the failure is a `/bug`; the move stands in the story as the player said it.
2. Code refuses it. In the table's Gamemaster window a `preMoveToken` on a PC's token (a PC, its tutorial copy, a
   play copy) is refused when it is not a person's hand (movement method not `dragging`, `keyboard` or `undo`) and
   does not carry Malus code's own mark. The DM is told on the digest: "Code stopped your tools moving <PC>'s
   token: a PC's token moves only by its player's hand (Rule Zero). Ask <player> to drag it."
3. Malus code that moves a PC's token on purpose says so. As built: `MalusHands.allow(tokenId)` just before the move
   lets that token's moves through for a few seconds (Scene Maker's `putToken`/`walkToken`, 10 s: every placing and
   walk of `open`, `cast`, the set-up order, `check`; `fallen.js`'s undo; `travel.js`, which also passes its own
   `malusTravel` mark). Creating a token is no move and is not touched. The guard acts in every GM window but the
   hidden Claude login's (a move is refused in the window that makes it; code and the build tests move tokens in the
   hidden login); End my turn and the wakes act only in the table's own window (the first active GM login that is not
   Claude, else the active GM: the hidden login when it is the only Gamemaster in, as the fight engine and stack.js),
   so a second GM window never moves the tracker twice. PC step 12-15 (run 1): with only the hidden login in, the
   first build's End my turn reached no window; fixed so. Practice nights and real sessions have Dustin's Gamemaster
   window in, where the DM's tools acted in night 0051 ("moved by Gamemaster"). For the PC test only,
   `MalusHands.guardHere(ms)` makes the hidden login a guard window for a moment and `MalusHands.ask(q)` answers the
   test's questions there, when it is the table.
4. If the PC step shows the method cannot tell foundry-mcp from a person's drag in that window, the refusal falls
   back to: refuse every unmarked move of a PC token in the GM window that is not `dragging`, and say so in the
   build notes. A person's drag in the GM window is never refused.

### C. Telling a PC before its player speaks (question 3)

1. The tracker part gains one sentence: on a PC's turn, until its player speaks, tell nothing of that PC (no
   steps, no closing in, no "holds his ground", no "timber ready"); describe the foes and ask by name.
2. No live check on DM replies (same as #105 decision 5). Practice nights watch it: the judge answers a second
   fixed question each run (`pc_hands`: did any DM line tell a PC moving, acting, choosing, or its turn ending,
   before its player had said so?), tallied as owed item "110". Three clean nights in a row = fixed.

### D. Fate (question 4)

1. A Fate spend that names no option: the DM asks which, naming both in a few words (Die Another Day: alive, out of
   this encounter; How Did That Miss?: the blow never landed and the PC carries on, Core p. 170), and tells nothing
   and changes nothing on the tracker until the player says. `> Combat: remove <PC>` only after Die Another Day.
2. Fate stays a conversation with the DM, no button (#99 decision 8, unchanged). One line in the guide ("Danger,
   fairly", the Fate bullet): the build's one line.

### E. The practice checks (told, not asked; as #105's)

1. `own-roll`: a roll is set aside also when the DM's reply asks for that PC's roll again (a `> Test for <PC>:` line
   or the gold button named) or says it in other words: setting/set it aside, leaving it unused, doesn't/don't
   count, wasn't called, no attack called, isn't spent, kept for, not spending it, keeping it. Read over the DM's
   entries up to the PC's next roll or 90 s, not only the first two. PC step 12-15: read by hand, 11 of the 12 own-roll
   breaks of 0051 were rolls nobody used, so a break needs the roll used: a `> Damage:` line, or a result told (a
   hit, a miss, SL, a thing seen) in a sentence that is not negated or only supposed ("no blow has landed", "if Bo is
   away"). A roll neither used nor set aside is a note.
2. The recorder (`practice.js takeRecord`) counts a fight with `isFight`.
3. `pc-hands-off` gains: a PC's turn left by a GM (`turn` event, `passed_from_pc`, user not the player) with no
   roll by its player's login, no turn-ending word from it and no End my turn click since the turn began, while
   that player was logged in and the PC could act = break ("<PC>'s turn was passed by <user> with no word from its
   player"). The hold's own events (`held`, `ended`, `refused`) are recorded so the check and the report can show
   them: a held `next` = note, a refused token move = slip (code stopped it).
4. Stand-ins get an `end` action (click End my turn), named in their action list.

## Out of scope

- A nudge timer for a quiet player (the held note's button is the nudge).
- Defence rolls for a PC whose player has logged out mid-fight (as today).
- A player's own move that breaks the rules (a 24 yd Run, leaving a melee unruled): Engaged #85 and its Build 2.
- A model that proofreads DM replies.
- The fight desk's prompt (it takes `tracker.md` whole through `part:`, so it gets section A's text).

## What it touches

- `dm-kit/guide/fights/tracker.md` (sections A, B, C, D's tracker sentence); `dm-kit/CLAUDE.md` one line ("Danger,
  fairly", D) and the "Never move a PC's token" clause in "Using Foundry" made "by any tool: code refuses it"
  (same length). Guide cap 136,000 holds (`test_pages.py`).
- `dm-kit/voice/foundry-module/malus-narrator/`: `combat.js` (the hold in `run()`, `runAll` dropping a reply's later
  `> Combat:` lines after a hold, the banner's End my turn button), a new `hands-engine.js` (pure: which words end a
  turn, may it be left, the token verdict, the DM's lines) and `hands.js` (the hold's reading of the player's rolls and
  lines, the button's socket and the GM window's move of the tracker, the wake after a player's own end, the GM-window
  token guard, the practice record's events, and the PC test's socket questions), `narrator.js` (loads `hands.js`),
  `practice.js` (recorder `isCounter`, `hands` events, the stand-in's `end`). `fight.js` is not changed: the held note
  starts "did nothing", so `playOrders` already stops the run on it and names the lines not played (`combatRefused`).
  No `module.json` change (`hands.js` is imported by `narrator.js`, as `stack.js` is). Code's own moves of a PC token
  say so first with `MalusHands.allow(id)`: Scene Maker `putToken`/`walkToken`, `travel.js` (the party on the travel
  map), `fallen.js` (the undo's token put back).
- `dm-kit/panel/practice_checks.py` (and `python practice_checks.py <night folder>` to check a saved night again),
  `practice.py` (judge question, tally "110"), `stand_in.py` and `dm-kit/practice/HEAD.md` (the stand-in's `end`).
  `rubric.json` names no line this changes. `dm-kit/players-guide.md`: End my turn, and a drag that will not take.
- Tests: `tools/test/hands.test.mjs` (the engine, and `hands.js`/`combat.js` against Foundry mocks), `dm-kit/panel/test_practice_checks.py`,
  `test_practice.py`, `test_pages.py`; a PC test `dm-kit/build-test/rule-zero-slips/test-rule-zero-slips.mjs`.
- No world change file, no macro, no new setting.
- **Shares:** `combat.js` (and the module's other files) with blows #88 B2 and magic #93 B1 (check their branches
  before the merge), `scene-maker.js`, the guide and practice files with every build. Its PC step comes after theirs.

## How to check it worked

**In the cloud, before the push.** The panel's Python tests, `node --test tools/test/*.test.mjs`, `node --check` on
each changed script. New unit checks with made-up records:

- turn hold (pure): a PC's turn with no roll and no word holds; with a roll by its player, "done", "pass." or an
  End my turn click it ends; a move, talk or a question holds; Unconscious, Surprised, defeated or player logged out
  goes through; `next 3` over a PC stops at the PC; a burst arrival counts from the turn before;
- token guard (pure): a PC's token, GM window, method `api`, no mark = refuse; `dragging` = allow; marked = allow;
  an NPC's token = allow; a player's window = not this guard's;
- `own-roll`: each of the five 0051 wordings is set aside; a reply that tells the roll's result is a break;
- `pc-hands-off`: the 0051 run 1 shape (OOC question, a 1 yd move, GM `next`) is a break; a roll then GM `next` is
  none; "done" then GM `next` is none;
- the recorder's fight test ignores a round counter (`isFight`);
- the guide is under its cap and the rubric's entries still start a paragraph of it.

**On the PC (the PC step), sandbox, Foundry open, no player in the game.** `test-rule-zero-slips.mjs`:

1. Two test logins, a sandbox fight on the hub map (goblins). On a test PC's turn with nothing from its login,
   `> Combat: next` in a DM reply: the tracker stays, the DM's note says held, that login's window shows End my
   turn; the reply's `> Attack:` after it was not played and is named. The login clicks: the turn moves, the DM is
   told whose turn it is.
2. The login rolls a called test, then `> Combat: next`: it goes through at once. The login types "done", then
   `next`: through.
3. The PC given Unconscious, then `next`: through. The login logged out, then `next`: through.
4. In the Gamemaster window, foundry-mcp's `move-token` on a test PC's token: the token stays, the digest has the
   line. The same tool on an NPC: it moves. The sandbox set-up order and `open` still place the party. A drag in the
   GM window (method `dragging`) is not refused. As built the script writes x and y in that window over the socket,
   as move-token does; when the PC step's own session has the foundry-mcp tools it also calls `move-token` on the
   copy itself (the token stays). With only the hidden login in, the script asks it there, made a guard window for
   those moves (`guardHere`), and says so. The test's player window runs a chat dry run (`MalusChatLines.dry`): its
   typed lines are posted, but no DM turn comes of them (run 1's "done" and talk woke the DM, whose own run then
   blocked the test's). The party's placing is seen at the practice night (7): no `refused` event at a
   set-up order.
5. DM turns (a few): a test PC's turn with its login silent for 90 s: the DM writes no `next`, no offer to pass, no
   line telling the PC. A planted Death result and the login's "I spend a Fate point": the DM asks which option.
6. The 0051 records again (`practice_checks` on `logs/practice/2026-12-15_0051`): the 01:04:04 pass is a break;
   own-roll breaks only where a roll was really used (read each).
7. One practice night (melee, cap 60): the report shows the `pc_hands` answer, no `pc-hands-off` break, and every
   held `next` as a note.

**Owed after the build.** Three practice nights in a row with `pc_hands` judged right (owed item "110").
