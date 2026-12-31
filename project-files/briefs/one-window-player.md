# Brief: play as a player in one window (the owner's seat)

Status: **READY, 2026-12-29.** Spec #168 (ready-for-agent). Round 1 (eight questions, each with a recommended answer)
was put to Dustin on 2026-12-28, about 3:15 AM ET, in the thread "Design playing as a player in one window". His answer,
2026-12-29, 10:36 PM ET, typed in that thread: "recc". All eight are decided as written under "Decisions": do not re-ask.
Placed by decision 8: one build at the END of the build queue. Build on Fable at medium effort (workflow rule 1),
following the implement skill's steps (rule 9).
Asked for by Dustin, 2026-11-20, filed then as a later idea: play as a player without two Foundry instances. Picked
2026-12-28 as item 10 of the outage list (`project-memory/outage-work-plan.md`, his card "Recc: all twelve, as ranked").
Thread: "Design playing as a player in one window" (design, Fable 5.2 at high effort).
Builds: one, a cloud thread and then its PC step (workflow rules 1, 5, 8 and 9).
**LIVE, PASSED on the PC 2026-12-31** (thread "Build playing as a player in one window"; f372aa8, test scripts 7dde313 and
bc48a3d). The hidden window can run the music. What was built, the readings chosen and what the PC showed:
`handoff-one-window-player.md`. Dustin's own look is on `project-files/playtest/sandbox-night.md`.

## Goal

On a game night Dustin has one Foundry window open, and in it he is a player: he sees what Gundrik sees and nothing a
Gamemaster sees. The table still runs, and the few things he does as the game's owner (start a ready check, approve the
night's XP, press Practice night) still reach him there. Generic: any campaign, any party, no names in code. The same
holds for any table whose owner plays a character.

## What is there today (read from the repo on 2026-12-28; nothing changed)

- **Two windows.** Start Malus opens the Foundry desktop app (`Foundry Virtual Tabletop.exe --world=malus`), where Dustin
  logs in as "Gamemaster". The shortcut "Play Malus (Player)" (`dm-kit/panel/play-malus-player.ps1`) opens Chrome in its
  own profile, where he logs in as "Dustin (Player)" (no password, owns Gundrik). The app's window is also the server:
  closing it ends the game for everyone.
- **A third, unseen login.** Start Malus also runs the hidden Claude login (headless Edge, `dm-kit/panel/claude-login.mjs`),
  a Gamemaster login with no person at it.
- **Who is the table** (`malus-narrator/table.js`, #135): the first Gamemaster login that is in and is not the hidden
  login, else the hidden login. So with no person's Gamemaster window open, the hidden login already runs the table. On
  2026-12-26 the PC tests passed that way, his window closed: `test-table-window`, `test-vehicles` 95 of 95, `test-fight`
  58 of 58, the sandbox check 215 of 216 (the red line is `do-options`).
- **He may also play from the Gamemaster window alone** (world setting "PC played from the GM login", `party.js` `gmPC`):
  one window, but a Gamemaster's eyes. That is the spoiler this brief is about: three stories are kept from him because
  he plays them (the tutorial, the campaign rehearsal's story, the airship book's story).
- **The table's own logins** (`hand.js` `owner`, `bridge_say.py` `is_owner`, `gate.py` owners): a Gamemaster login, a
  player login of the PC played from the Gamemaster login, or an id listed in `hand-config.json` `gate.owners`. With the
  setting naming Gundrik, "Dustin (Player)" is already one of them. Only music requests use this today.
- **What only a person's Gamemaster window does today** (each found by reading the code):
  1. `> Combat:` lines of the DM's replies (`combat.js` `isTableGM` = `hostUser`, never the hidden login).
  2. The XP card and its approval (`awards.js` `canSeeCard`; `awards.py` `approver_refused`: "only a Gamemaster login").
  3. The Tone line (`tone.js` `canSet`, `tone.py`, `POST /tone`).
  4. The buttons Ready?, Tone, Practice night and Start tutorial (`panel.js`), the ready check (`ready.js`), the tastes
     quiz (`tastes.js`), handing out the tutorial's characters (`pick.js`: "No Gamemaster window is open, so nobody can
     hand out the characters yet"), the tutorial's hub window (`tips.js`).
  5. A practice night: its sound off and back, and (memory, 12-16) "it carries the players' lines to the DM"
     (`practice.js`; `project-memory/rule-zero-slips-build.md`). Not rechecked since #135.
  6. Lines for Gamemaster eyes only: the bridge's "secret" notes (a conversation refreshed, the hourly cap, a desk
     handing a fight back, a Do line that failed twice), and code's whispers to "GM" (`disease-start.js`, `effects.js`,
     `whispers.js`, `fight-luck.js`'s fall-back).
  7. Music and scene sound: `soundscape.js` drives Foundry Tube in the table's window (`window.tubeApp`), and that
     window's sound waits for one click after a load. Nobody can click in the hidden window.
  8. The sandbox check's `do-options` line (already in the small fixes build, branch `claude/project-thread-y6b8rt`).
- **Nothing watches the hidden login during play.** If it goes, no window is the table: a press waits 60 seconds and is
  given up in words (`table.js`), and the DM's changes answer "unreachable" (`bridge.py`).

## What Foundry itself offers (looked up 2026-12-28)

- No Gamemaster login can see the world as a player does. The module Player Perspective (1.4.2, verified for v14, not
  vetted here) swaps the map's fog and token sight only; chat, journals and the sidebar stay a Gamemaster's.
- From v13 on, Foundry on Windows can run with no window: `node main.js --dataPath=...` in the install folder, Node 24 or
  newer for v14 (foundryvtt.com/article/installation). The PC's Node version is not known.

## Decisions (Dustin, 2026-12-29: "recc" to all eight)

1. **He logs in only as "Dustin (Player)"; the hidden login runs the table.** His Gamemaster login is for setting up, not
   for play. Not chosen: a "player's eyes" filter in the Gamemaster window. It can hide things on the map only, so chat,
   journals and the sidebar would still spoil the kept stories.
2. **The one window is the Foundry app's own.** Start Malus opens it as now; on its join screen he picks "Dustin (Player)"
   and joins, no password. The Chrome shortcut "Play Malus (Player)" stays as a spare and is not changed. Not chosen:
   Chrome only, with Foundry started windowless by `node main.js`. It changes how Foundry starts, updates and is found by
   Start Malus, the sync job and `start-foundry.mjs`, for a window he would have open anyway.
3. **The owner's buttons come to the owner's seat.** A player login that is one of the table's own gets Ready?, Tone,
   Practice night, Start tutorial, the tastes quiz and the hand-out of the tutorial's characters. None shows anything
   hidden. Each goes to the table as a press (`table.js` `press`), so it waits out a loading window like any other.
4. **The XP card comes to the owner's seat**, with the same rows and reasons as now, when no person's Gamemaster window
   is in. Approval stays on the PC itself, never over the players' relay, never from the hidden login.
5. **The owner sees how the machine is doing, never what the story hides.** A line whose words are all code's own
   (the DM stopped, the plan's share, the hourly cap, a conversation refreshed, a desk handing back) reaches the owner's
   seat as it reaches a Gamemaster login. A line that quotes the DM, an NPC or anything of the world stays for
   Gamemaster logins; the owner's seat reads only "1 note for the Gamemaster, kept from you because it may spoil".
   Other players' private notes, unmet people's real names, Gamemaster-only journals and hidden tokens never reach it.
6. **A Gamemaster's hand mid-session is his Gamemaster login, in the same window.** He logs out and in (about 40 seconds
   each way); the table passes to his window and back by itself (#135). The player login gets no Gamemaster power: it
   cannot move another's token, open a sheet it does not own, or change a setting.
7. **The bridge keeps the hidden login in.** When Foundry answers and no window has been the table for 60 seconds, the
   bridge starts `claude-login.mjs` itself, at most once in 5 minutes and three times a night, and the table reads one
   "Table help" line when it is back. After the third failure the owner's seat shows a red line: restart Malus.
8. **One build, placed at the end.** Coded in the cloud after the outage list; its PC test behind the ones waiting.

## How it works (my readings; tell Dustin if asked)

- **The owner's seat** is a new name for something the code already has: a player login that is one of the table's own.
  One function answers it everywhere (`party.js` `ownSeat(user)`: not a Gamemaster, and a player of the PC played from
  the Gamemaster login, or listed in `gate.owners`). No new setting. A node test fails on a second copy of the rule, as
  for `tableGM`.
- **"Who may" becomes "the owner at the table".** Each check in list items 2 to 4 above that reads "a Gamemaster login
  that is not Claude" becomes `ownerHere(user)`: a person's Gamemaster login, or the owner's seat while no person's
  Gamemaster window is in. With his Gamemaster window in, everything is as today: the card, the buttons and the lines
  are there, and the owner's seat has none, so nothing shows twice.
- **The bridge checks the seat itself.** `awards.py` and `tone.py` ask `is_owner` by the login's id (what `hand.js`
  reported, checked again), not the caller's word, and still refuse the relay and the hidden login.
- **`> Combat:` lines run in the table's window**, the hidden login too, read on from `bookmark` so a line is done once
  when the table changes hands.
- **Code's whispers to "GM"** are sorted once, in a list in one file: `health` (also to the owner's seat) or `story`
  (Gamemaster logins only). A new one without an entry fails a node test.
- **Music.** First the build proves on the PC whether Foundry Tube plays from the hidden window when Edge starts with
  `--autoplay-policy=no-user-gesture-required` and its own sound muted. If it does, nothing else changes. If it does not,
  the build stops and the choice comes back to Dustin (see "Open points").
- **A practice night** is started from the owner's seat and needs no Gamemaster window: its sound switch moves to the
  windows that make sound, and the stand-ins' lines go by the table.
- **The DM is told nothing new.** Dustin on his player login is a player like any other, which the guide already says.
  The party lines of the guide's campaign section change by one line: he plays from the "Dustin (Player)" login; the
  Gamemaster window is for setting up.

## Out of scope

- Running Foundry with no window, and joining by itself with no click on the join screen.
- A "player's eyes" view for a Gamemaster login; the module Player Perspective is not installed or vetted.
- Any Gamemaster power on a player login (decision 6), and any change to what Sable and Riki see or do.
- The setting "PC played from the GM login" and playing from the Gamemaster window: kept as they are.
- The Chrome shortcut and its profile: kept as they are.
- The missing right-side buttons in his Gamemaster window (`project-memory/right-side-buttons.md`).
- `round-end.js`, `rounds.js` and `resolve-mark.js`, which follow Foundry's own active Gamemaster.

## What it touches

Shared files (one build at a time on each): `panel.js`, `combat.js`, `bridge.py`, `bridge_routes.py`, `dm-kit/CLAUDE.md`
(one line changed, none added).

- Module `dm-kit/voice/foundry-module/malus-narrator/`: `party.js`, `table.js`, `panel.js`, `combat.js`, `awards.js`,
  `tone.js`, `ready.js`, `tastes.js`, `pick.js`, `tips.js`, `practice.js`, `hand.js`, `whispers.js`, `effects.js`,
  `disease-start.js`, `fight-luck.js`, `soundscape.js`; a new small file for the list of Gamemaster lines.
- Bridge `dm-kit/panel/`: `awards.py`, `tone.py`, `bridge_do.py`, `bridge_records.py`, `bridge_say.py`,
  `bridge_refresh.py`, `bridge_fight.py`, `bridge.py`, `bridge_routes.py`; a new file for decision 7; `claude-login.mjs`
  (Edge's flags); `check_malus.py` (a row: the hidden login is in and is the table).
- Words: `dm-kit/CLAUDE.md` (the party lines), `dm-kit/guide/session/xp.md`, `dm-kit/guide/music/tube-window.md`,
  `dm-kit/players-guide.md`, `CONTEXT.md` (the owner's seat; Table GM), `README.md` (the shortcuts).
- Not touched: `start-malus.ps1`, `play-malus-player.ps1`, the world's data, `.claude/settings.json`.

## How to check it worked

In the cloud, before the push:
- `node --test tools/test/*.test.mjs` with new cases: `ownSeat` and `ownerHere` for each kind of login; the XP card,
  Tone and each button with and without a person's Gamemaster window; no button twice; `> Combat:` done once across a
  change of table; every "GM" whisper has its entry.
- `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"` with new cases: XP and Tone approved from an owner's
  seat by id, refused by the relay, the hidden login, a plain player and a made-up id; each secret line sorted; the
  watch of decision 7 (starts once, waits 5 minutes, stops at three, never while a window is the table).
- The code checker, `node --check` on each changed script, a parse of each changed JSON file.

On the PC (`docs/agents/pc-step.md`), Foundry open, no player in, **no Gamemaster window open**, no music beyond the probe:
1. The music probe (above) first.
2. A new `dm-kit/build-test/owners-seat/test-owners-seat.mjs` with a practice login made an owner for the run
   (`gate.owners`, taken out again at the end) in a headless player window (`build-test/player-window.mjs`):
   the four buttons are there and each does its job; a plain practice login has none; a sandbox XP proposal shows on the
   seat and its approval lands; a health line reaches the seat, a story line arrives as the count only; a private note
   between the DM and another login never shows; a `> Combat: start` and `next` run; the hidden login closed by the test
   comes back by the bridge within 2 minutes and the waiting press goes through.
3. `test-table-window.mjs`, `test-fight.mjs`, the sandbox check and `test-practice.mjs` again, all as before.
4. A short practice night started from the seat.

Dustin's own look, owed after the pass: one sandbox evening in the app's window as "Dustin (Player)" with no Gamemaster
login: he hears the DM and the music after one click, plays a fight, starts a ready check, and logs into Gamemaster and
back once.
When the build passes, that look goes on his one page, `project-files/playtest/sandbox-night.md`.

## Open points

- **Music from the hidden window** is unproved. If the probe fails, the ways on are: the hidden window keeps the
  controls and the owner's window only plays (needs a read of Foundry Tube's code on the PC), or music stays a reason to
  keep a Gamemaster window. That is Dustin's choice, asked then.
- **Whether the setting "PC played from the GM login" still names Gundrik** (set 2026-11-17) is read on the PC first:
  it is what makes "Dustin (Player)" the owner's seat.
- **A practice night without his window** rests on memory from before #135; the PC step shows whether more moves.
- **PC tests while he plays.** With his player login in, a PC step is refused as for any player (workflow rule 4): a
  test then waits until he is out. Told to him 2026-12-29 with the READY note.
