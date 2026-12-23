---
name: practice-player-build
description: Practice players #100 Build 1 as built (2026-12-08): files, readings, PC step state; read before Builds 2-4 or a practice-night fault
metadata:
  type: project
---

Thread "Build practice players" (Opus, 2026-12-08). Design: [[practice-player-design]]. Commits on main: 394117c (bridge
half), b84a167 (Foundry half), f9bb130 (review fixes), then PC-step fixes to 8015aca, 3251983, f4be797, 45683da.
Result pending until this file says PASSED.

**PC step state (12-11):** pass 6 (12-09) night A passed every check (gold button, defence, judge, planted fault;
60 DM turns ~20 min, $1.60). Pass 7 proved the two fixes (logins file outside AppData; stand-in windows close) but no
turn played: **the PC's own Claude Code login (C:\Users\daldr\.local\bin\claude.EXE, used by a bridge that Start
Malus starts) expired 12-09 9:21 PM ET; Dustin must run `claude auth login` on the PC.** A bridge restarted from an
RC session borrows the RC login, which hides this. Dustin signed in 12-11 08:34Z.
**Pass 8 (12-11, 3f389b2): all checks but one PASSED**; the FAIL was "a defence taken from the buttons" because the
DM's fight stalled (damage from Gundrik's arrow never reached the goblin's Wounds; DM could not read his Strength): a
DM/fight fault found BY practice, not a harness fault (it passed in pass 6). Reports 2026-12-11_0422.md ($1.19),
_0448.md. Also found: "Lambert's turn passed by Gamemaster before its player acted" (both nights). Left for Dustin:
one night from his own "Practice night" button and a read of its report (the brief's finish line). The red banner
"Spectators: no character assigned to Ansel, Bo, Mara." was the WFRP4e GM Toolkit's (any Player user with no
character, at each GM window load); Dustin 12-12 "Turn it off": wfrp4e-gm-toolkit.suppressSpectatorNotice ON
(quiet-spectators.mjs, 1f8f6c1, PASSED 12-12). sync-to-repo.ps1 run
from Git Bash goes red (finds mingw64 git, no bash there); fine from PowerShell and the task.

**Where things are:** bridge.py /practice (start, stop, op begin/run-start/turn/did/tick/run-end/end/status/refused);
panel/practice.py (Night, plan, cast, judge, report, tally), stand_in.py, practice_checks.py, practice-config.json;
dm-kit/practice/ (HEAD.md, types/, traps.json, rubric.json, scenarios/ 17 fights, not-practiced.json, windows.mjs
driver, reports/ + tally.json); malus-narrator practice.js + practice-engine.js; party.js practice seats; 
tools/practice-logins.mjs (Bo, Ansel, Mara, password only in %USERPROFILE%\MalusPractice\logins.json: NOT AppData,
because the Claude desktop app is MSIX and redirects AppData writes of its processes); macro "Practice night"
(Sandbox) + GM panel button; PC test dm-kit/build-test/practice/test-practice.mjs. The night needs Dustin's GM window
logged in; a stuck desktop-app GM window needs a Foundry restart (F5 did not help, 12-09).

**Mute Foundry outside a night (Dustin 12-15 "remute foundry please"):** `node dm-kit/build-test/practice/sound.mjs
mute|unmute|ask` (0318843, same route as a night: GM window core volumes 0, kept, Foundry Tube stopped every 20 s).
Holds until `unmute` or until his GM window reloads with no practice login in. Muted 12-15 07:45Z.

**Readings (tell Dustin if asked):** each stand-in turn is a one-shot Haiku call carrying its memory; "open" refused
in B1; whether the GM window was hidden is not recorded for late-lines; a night stopped by a real login skips the
judge for its cut run; a run with 0 DM turns is not tallied; nothing added to the DM guide (at its byte cap).
**Known gaps (review, not fixed):** desk check only the 30K-token part; test-named only "names no PC"; damage-once
misses two same-kind causes; no refusal while another build's test pieces are on the sandbox; reports named
<date>_<HHMM>.md.
