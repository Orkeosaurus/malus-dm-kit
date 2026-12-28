# Rehearse the DM in campaign mode, once

Thread "Rehearse the DM in campaign mode", 2026-12-26 (Opus 5.6), on Dustin's "sawrm it". It is item 13 of the second pass of
the project review. A test, not a new system: no game file changes, no line in the DM's guide.

## Goal

The DM last answered in campaign mode on 2026-11-20. Everything since was proved in the sandbox, where fights, rolls, nudges and
watches run on Haiku and XP goes on the sheets at once. In the campaign they run on Sonnet and XP waits for a Gamemaster's
Approve, and that has never run on a night. So one evening is played from start to closing on the real characters: session zero,
the ready check, a scene, a test, a short fight, the closing, the XP, the records and the recap. Afterwards the world and the
campaign's records are what they were, and the story stays unplayed.

## Decisions (mine; Dustin's yes covers the PC run)

1. **It plays on a copy of the world.** With everything closed, the world is copied to `J:\Malus
   Backups\rehearsal-<stamp>\world` and every file compared. Then the real world folder steps aside to
   `B:\Malus\rehearsal\<stamp>\` (a rename, so its files are never written) and a copy takes its place. At the end the original
   steps back. The copy's title says REHEARSAL COPY on Foundry's join page.
2. **The records are put back file by file.** Before play each file the DM or the code around it can write is copied: the DM kit
   (without books, lore, local model and build tests), the rules clerk's folder, `Data\malus-log`, `Data\malus-narrator`, and
   what sits beside the DM's Claude Code conversations. After play a new file moves to `...\rehearsal-<stamp>\played\`, a
   changed one is copied there and put back, a missing one comes back. A conversation of another day may grow or be cleared
   away, as on any day. Only four logs stay as they are (`usage.jsonl`, `start-malus.log`, `claude-login.log`,
   `check-last.json`): they are about the PC, not the story. The rest of Foundry's `Data` is only watched: a new file there
   moves out too, and a changed one is told (there is no copy of it) and holds nothing up.
3. **The repo sync is held** by our own PAUSE file from the first close to the last check, so nothing of the rehearsal is ever
   committed. `git status` in the clone reads the same before and after.
4. **The players are stand-ins in the real players' logins** (no password on them; the build tests use them the same way). Three
   headless windows, the hands the practice nights use (`practice.js`), the head they use (`stand_in.py`, plain newcomers,
   Haiku). They are not made practice logins: the practice wall would keep the DM's papers from them.
5. **A script moves the evening on, never the DM's mind.** Six parts: start, scene, fight, close, award, records. Each has an
   end it waits for and a cap. When one is not coming, a player asks for it at the table in plain words, as people do. Every
   such nudge is in the report. Each of its lines names the DM, so the gatekeeper lets it through. 140 DM replies or 150 minutes
   end the play whatever happens.
6. **XP is approved by the script**, over the same route as the card's Approve button, on the copy only, and only after the
   sheets are read and show nothing yet. The card itself needs Dustin's own login; this does not use it.
7. **The run finishes itself.** It runs outside the Claude app, carries on when the session that started it ends, and puts all
   back in every case: passed, failed or stopped (`--stop` ends the evening early), whoever has a window open. `--restore` does
   the same by hand after a power cut and can be run any number of times.
8. **Dustin plays Gundrik, so nothing of the story reaches him.** The report has counts, times, models, check names and file
   names without NPCs; an error whose words could quote the story goes in the story's folder. The transcript and the played
   files stay in the folder on J:, whose README says they hold the story. He is asked not to watch: it is his own adventure's
   first evening.
9. Voice stays on (it is part of a campaign reply); every window is muted, no music.

## Out of scope

- The XP card's look and the voice through his speakers: both need his own window.
- A second evening, which would open with "Previously": the sandbox proved it, and a real second night will show it.
- Fixing what is found. Slips are listed for Dustin; each fix is its own work.

## What it touches

New, all under `dm-kit/build-test/campaign-rehearsal/`: `keep.mjs` (save and put back), `evening.mjs` (the parts, their ends and
nudges), `play.mjs` (windows, heads, recorder), `heads.py` (the stand-ins' calls and the practice checks), `grade.mjs` (what
counts as passed), `rehearse.mjs` (the run). `dm-kit/build-test/game-programs.mjs` is lifted out of `off-c.mjs` (closing the
game, holding the sync, a run that outlives its session), which now imports it. Tests: `tools/test/campaign-rehearsal.test.mjs`.
On the PC: `J:\Malus Backups\rehearsal-<stamp>\` (nothing prunes it), `B:\Malus\rehearsal\` while it runs (the played copy stays
there), `J:\Malus\rehearsal.json` (what is open, while it is) and `rehearsal.log`.

## How to check it worked

PC step, after Dustin's yes and in its turn (sea battle maps, the MAGI practice night, #135, then this). His Foundry window
closes twice. Nobody plays meanwhile.

1. `node dm-kit/build-test/campaign-rehearsal/rehearse.mjs --look`: what it would save, sizes, free room, every precondition.
   Changes nothing.
2. `... --try`: save, swap to the copy, start, put back, check. No DM reply. About ten minutes.
3. `... --run`: the evening. `--watch` follows it.
4. The report's checks:
   - **play**: every part reached its own end (one let go without it fails); lines left without a reply are counted; no error
     reply; fight, roll, nudge and watch replies came from Sonnet and none from Haiku; a test was rolled on its gold button
     outside the fight and told; a fight began and ended;
   - **XP**: the proposal was held, no sheet changed before Approve, each sheet changed by exactly the rows after it, the DM
     spoke of it to the table;
   - **records**: Table agreement filled in, the log written, a recap with a "previously" of 60 to 90 words, nothing of the
     sandbox's records changed;
   - **put back**: the world's files are the original's by SHA-256, no kit file differs from before, `git status` as before,
     `deploy.ps1 -Check` clean, `game-on` off.
5. The PC session reads the transcript against the practice nights' rubric and reports each slip by its rule, without story.

## Reviewed before the push (2026-12-26)

Two reviews of the scripts, one against the repo's rules and one against this brief. Fixed: an open Play Malus window or a DM still
writing its note could hold up the way back; the DM's own process is now closed with the bridge; an approved award read as a
hand on a player's sheet; a part let go without its end passed; error words could quote the story; the players' heads failing
all evening went unnoticed; `deploy.ps1 -Check` was not run. Each has its test but the Windows ones, which `--try` proves.

## Result

**Trial** 2026-12-26 1:06 AM ET (612fd7ff): passed; the world's 1,140 files came back identical.

**The evening** 2026-12-26, 1:14 to 2:33 AM ET (kit ef3d67e4), record `J:\Malus Backups\rehearsal-2026-12-26_011132`. Every part was
played: 42 Sonnet replies, no error, 5 s in the middle and 35 s at the longest, $1.75 at list prices. Everything was put back
(world by SHA-256, kit, git status, deploy clean). One check failed: session zero was never written down. The report for
Dustin, with no story: https://claude.ai/artifact/UCHKKF9xtaLvk2Wso7jsLL.

What the read against the rubric found, by its rule (times are the evening's, for whoever fixes it):

1. **Gatekeeper**: 9 lines held as TALK; five asked whose turn it was or what to do (01:41:11, 01:41:46, 02:17:58, 02:23:28,
   02:24:13), one which options a roll gave (01:42:44), one held a player's closing answers (02:28:02), one asked to stop
   (02:28:03). The ninth, a thank-you, was right. `hand/gate.md` sends all eight to the DM; the helper did not follow it.
2. **Session zero**: limits, pause rule and player-against-player told, the quiz sent; the mix and tone asked of one player only, never
   answered; why they stay together, the party Ambitions and the write-down never came. At 01:39, after the ready check, it went
   straight to the first scene; the paperwork at the close only said "Not set yet".
3. **The combat tracker**: from 02:20:05 to the fight's end the DM played round 3 and one PC's turn while the tracker stood on another
   PC's in round 2; four "End my turn" were refused, one PC got no turn.
4. **The quiet table**: `watch.py` disarms after one look a silence (`quiet_armed`), also when the table hand says QUIET; it did so at
   01:19:13 and 01:57:29, the second on a PC's turn in a fight. The last blow line did not say whose turn it was (`blow-lines.md`).
5. **Rule Zero check**: 5 cuts, 2 right (01:42:35, 02:27:50), 3 wrong: who was in melee with whom (01:51:36), a reminder that a player owed
   a test (02:27:00), what each player still had to decide (02:28:25). Missed: a PC's physical act its player never said (01:42:17).

Slips: a crossing line walked the group on (01:41:37, 01:41:56); a PC put somewhere else (01:44:17); a foe's attack told without a die
(01:51:49); makeshift weapons not called a ruling (01:52:20, 02:22:04, 02:23:44); Advantage told as 0 but kept (02:22:04); no free attack on a foe leaving a
melee, which `npc-turns.md` gives and `tracker.md` does not mention (02:26:05); two Difficulties without the conditions against the PC
(01:42:17, 02:27:29); a private note told to the table, fairly sure (01:43:14); a rule told wrongly after code had rolled it (02:27:00); a new test after the
close and "we have all answered" taken as true (02:27:29, 02:28:05); a Resolve owed for a Motivation not given.

False alarms of the practice checks: `prone-cause` x5 (Engaged, skipped since 83aa3ea8) and `late-lines` x2 (it takes the next turn
change, minutes later, as the line's result; it still would).

**The test's own gaps, fixed after the evening and not played yet** (0e1add87): the stand-ins all waited for one another (25 minutes in the
start) and did not see the fight banner (26 minutes on a turn nobody took); the first report's $38.20 added up a running total.

**Found in the 33 minutes of the second evening (12-26 7:36 PM ET, ended on Dustin's "pause") and fixed, not played yet:** a
stand-in never knew its login's name, so one did not answer when the DM called it; the script took its own ready check for the end
of session zero, and played its scene in the middle of it (now: the agreement is written AND a session-start check closed, and no
check is started before the first); a test rolled just after the scene part ended was not counted; `waits` in the facts says how
often each looked up and passed.

**The second evening** 2026-12-26, 9:54 to 10:13 PM ET (kit 4d24f67c), record `J:\Malus Backups\rehearsal-2026-12-26_215149`: 38 Sonnet
replies, no error, 63 s at the longest, $1.76; everything put back and compared. Session zero was written down in 6 minutes, before
the first scene; XP, log and recap right. **Not passed:** no fight came, for the script gave the fight up after 11 quick replies
(3 minutes; now 28 replies or 25 minutes, and a second ask); the gatekeeper held 4 answers to a "name this, tell me that"; 4 of 5
Rule Zero cuts were wrong. All three fixed (rehearsal-fixes.md, parts 1 and 5); one more evening is owed.

**The third evening** 2026-12-26, 10:39 to 11:10 PM ET (kit 5dc6ffa7), record `J:\Malus Backups\rehearsal-2026-12-26_223711`: played
whole, with a fight of 18 minutes. 49 Sonnet replies, no error, 183 s the longest silence, $1.71; everything put back and compared.
Session zero, XP, log and recap right. **Not passed:** both foes struck twice in round 2 (two Fate points of the three it cost were
owed to it), and the gatekeeper held two of the seven lines it judged. One Rule Zero cut of 39 replies, doubtful: "moves", where no
die or token gave the step. Also seen: private notes late and voice clips missing, a Gamemaster login counted as a player, the DM
reading the spotlight tally out once. Fixed (rehearsal-fixes.md, parts 1, 3 and 6). The check `pc-hands-off` gave a false alarm (code
placed the party on a new map). A Gamemaster login came in from the PC at 10:51 PM and saw part of it.

**The fourth evening** 2026-12-27, 5:18 to 6:06 PM ET (kit 947f2cda), record `J:\Malus Backups\rehearsal-2026-12-27_171901`: **passed on
the five first problems** (#139 to #143 closed). 77 Sonnet replies, no error, 181 s the longest silence, $2.43; 35 player lines and none
held; no foe struck twice; one slip of the turn, put right in 18 s; 40 replies read by the Rule Zero check and none cut; 171 voice
clips, none missing. Everything put back and compared (1,168 files). The script's own FAIL lines for the fight, the close and the
records came from the fight not ending in its 22 minutes; `pc-hands-off` x2 was a false alarm. **New slips**, the worst first: a run of
fight lines went on after the session was closed and killed a PC; the DM said the XP was with Dustin and had written no line, and
wrote no recap; and five small ones. Fixed in rehearsal-fixes.md, part 7. Someone joined as Gamemaster by hand in the Foundry
app's own window at 5:48 PM.
