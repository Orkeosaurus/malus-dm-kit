---
name: tutorial-adventure-design
description: Guided tutorial adventure #101 (designed 2026-12-04): Dustin's settled picks and his "recc" to all eleven questions, the design in short, the story kept from him, brief READY, two builds queued first after #81
metadata:
  type: project
  modified: 2026-12-05T02:22:32.152Z
---

Thread "Design a guided tutorial adventure" (Fable design, 2026-12-04). Brief
`project-files/briefs/tutorial-adventure.md`, spec #101 (`ready-for-agent`). READY, NOT BUILT. Two builds.

**THE STORY IS KEPT FROM DUSTIN (he plays it).** It lives only in `dm-kit/sandbox/tutorial/story/` (outline.md,
beats.md, written by the design thread). Never put its plot, places or people in a reply, a checklist, an issue,
a commit message or memory; name lessons and beats by kind. A build question about the story goes to the design
thread, never to him.

**Settled by Dustin 2026-12-04 (from another chat; don't re-ask):** teaches Sable and Riki WFRP and him running
the AI DM; its own one-session adventure before any campaign, ready-made characters, full lethality; teaches
tests and rolling, a fight, Foundry basics, moving between maps; the DM builds a place on the fly off-plan; rules
explained out of character the first time, plus side-panel tips; also haggling by an opposed test, a handout and
a private whisper, a dark cellar (doors, lights, a hidden token), a short trip with weather or an encounter
roll, a stranger's token becoming known; the practice players (#100 Build 4) play it through.

**Round 1, "recc" to all eleven, 9:13 PM ET (don't re-ask):** 1 six NEW characters by the Core rules, no caster,
each player picks one (not the "(Tutorial)" copies); 2 he plays one too, from the Gamemaster window, host tips
only he sees; 3 the host lesson list; 4 our own story, secret from him; 5 about three hours, every beat has a
short form; 6 a death stands, the player picks another of the six; 7 one open choice with no prepared map makes
the on-the-fly moment certain; 8 a Tips box beside chat, fixed text, per player, tutorial only; 9 the fight on
the sandbox's Haiku fight desk and roll desk after a practice rehearsal, the real night counts for #33; 10 the
old lesson journal binned once live; 11 queue: next after #80 (so first after the running #81).

**Design in short:** sandbox side (flag `world.tutorial`, no third mode); starting it resets the sandbox to the
tutorial's start set, ending returns the stocked start. Folder `dm-kit/sandbox/tutorial/` (TUTORIAL.md,
tutorial.json = lessons with tips and code-seen signals, tips.json, characters.json, start.json, story/).
Sandbox setup `tutorial {op: start | reset | end | status | claim | release | lesson}`. Six masters by a world
change file, a play copy per run. Build 1 = playable tutorial; Build 2 = tips box (`tips.js`), host tips, report
page, then bin the old journal. The DM's guide is not touched (at its cap).

**Design thread RESOLVED 2026-12-04, 9:27 PM ET on his "ok"** (to the queue place and to resolving). The build
starts in its own thread when #81 is done.

**BUILD 1 BUILT and PASSED 2026-12-05** (thread "Build the tutorial adventure", PC test at 7317558, all checks;
`node dm-kit/build-test/tutorial/test-tutorial.mjs check [--remake-maps]`). Masters made by sandbox.js (`tutorial
op:masters`), not a world change file. Extra op `remake-maps` bins the three prepared maps so start remakes them.
Bridge keeps the run in `dm-kit/panel/tutorial-run.json`; ended reports in panel logs. Masters keep the creating GM
as owner (harmless).

**BUILD 2 BUILT and PASSED 2026-12-05** (thread "build something"; 98fd762, 58beb85; PC test all PASS at d429c53;
`node dm-kit/build-test/tutorial/test-tips.mjs check`). Tips box `tips.js` + pure `tips-engine.js` in malus-narrator,
text in `sandbox/tutorial/tips.json`, world setting `malus-narrator.tutorialTips` written by the hub (table GM window,
else hidden login); host tips only in the GM window; report journal "Tutorial reports" in Journal > Sandbox ("Running
now" / "Ended" pages); "Start/End tutorial" panel button (GM window, sandbox scene) NOT yet seen in his window.
Old lesson journal: code retired; BINNED 2026-12-06 07:01Z by
`world-changes/2026-12-05-tutorial-b2-bin-old-lesson-journal.json` (run folder 20261206-070104-run; the note above
went stale). Rechecked 2026-12-19 (thread "Empty the tutorial's old journal bin"): one "(bin) ..." journal, none
left in Sandbox. The whole Build bin then held 301 things (180 actors, 96 scenes, 25 journals; mostly sandbox
rebuilds and build tests); list in `FoundryMCP\world-change-runs\bin-list-2026-12-19.txt` on the PC (holds
tutorial names: never quote it to Dustin). Dustin 12-19 (card): "Leave the bin as it is": nothing deleted, don't re-ask.

Related: [[build-queue]], [[practice-player-design]], [[sandbox-design]], [[players-guide]]
