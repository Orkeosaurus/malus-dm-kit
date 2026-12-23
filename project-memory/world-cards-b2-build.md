---
name: world-cards-b2-build
description: World cards #114 Build 2 (journal, How they talk, Tone line, log onto cards): what was built, choices, PC test, state
---

Thread "Build world cards Build 2" (2026-12-20, ran on Opus 5.5 medium, not Fable: told him). Brief
`project-files/briefs/world-cards.md` (status paragraph at its top), design [[world-cards-design]], B1 [[world-cards-build]].

**State: LIVE, PC step PASSED 2026-12-20 ~02:40Z, first run** (main 83890ed build, 4d359e4 review fixes, tested at
7025b2a; Dustin's card "Yes, in its turn" 02:15Z). PC: 1,740 unit tests OK; test script 37 PASS, 0 FAIL, 6 INFO;
bridge restarted (pid 13428), his GM window reloaded. #114 stays OPEN for Build 3 (matching by meaning, not started).
PC free from ~02:40Z. Thread resolved on Dustin's "ok", 2026-12-19 9:30 PM ET. Run sync-to-repo.ps1 from PowerShell: from Git Bash it goes red (finds no bin\bash.exe).

**What it is:**
- Journal "What we know" (Handouts; sandbox "What we know (Sandbox)" in "Sandbox handouts"): bridge `GET /known`
  (world_cards.known: name + "Players know" only, cards with `known: true`), narrator known.js/known-engine.js
  (pages per group; reuses guide-engine.plan under flags malusKnownPage/Hash). No journal until a card qualifies.
- How they talk: NPC card section (Speech/Words/Lines); summary `Says: "<first line>"` (cut inside the quotes),
  room +140. Sandbox Marta, Udo, Wilma got lines.
- Tone line: tone.py, `panel\tone.json` (runtime, gitignored, bound only in the running bridge so PC unit tests never
  meet it), `GET/POST /tone` (refused over relay, for players, for the Claude login), button "Tone"/"Tone: on" in a
  human GM window's panel header (tone.js). Story prompts + start-up end with it; handover, fight desk never.
  A typed look-alike is marked not Dustin's (tone.unforged), the real line still added last. Check Malus row "Tone line".
- Log: Places -> place cards (Frohnbach = `world\frohnbach.md`, `known: true`, Players know left empty for the DM).
  Rulings header points to ruling cards; `[note ruling]` still files rulings/facts in play, the fold moves them.
  Guide +1 line (Rulings), parts records/world-cards.md, session/records.md.

**PC test:** `node dm-kit/build-test/world-cards/test-world-cards-b2.mjs` after restart-bridge.mjs and
reload-gm.mjs --if-stale; ~4 sandbox DM turns, headless Edge player window (port 9347); seeded wc2-* cards move to
panel\logs\world-cards-b2-test-<stamp>. Owed after: his look at a sandbox night for voices.
