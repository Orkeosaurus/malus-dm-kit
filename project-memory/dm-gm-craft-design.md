---
name: dm-gm-craft-design
description: Dustin's seven decisions (2026-11-17) on folding the good-DM research into the DM's instructions, and where the build brief is
metadata:
  type: project
  modified: 2026-11-17T09:16:08.216Z
---

Design thread "Teach the DM good GM practice" (2026-11-17, Fable). Build brief, READY:
**/mnt/project-files/briefs/dm-gm-craft.md** (instructions-only build for an Opus thread: DM kit
CLAUDE.md, campaign-log.md template sections, new session-zero.md; no code except optionally a
clock line in the digest header). Source research: [[gm-craft-research]].

Dustin's decisions (2026-11-17, don't re-ask):
- Q1 Session zero: "absolutely yes but it should be no planned timeframe." DM runs it when a
  campaign starts or a new player joins: states full lethality (not asked), tone, content limits
  by private whisper or saying "pause" (no reason, never attributed), what each player enjoys;
  saved in campaign-log "Table agreement". "No planned timeframe" was READ as no time limit on
  its length (my interpretation; he was told and may correct it to mean "no set time for when it runs").
- Q2 Spotlight: "gently". DM turns to a PC by name after two exchanges with nothing to do;
  solo scenes cut after a few minutes; no strict turns outside combat.
- Q3 Fewer rolls: yes (Core p. 150 flowchart, stakes before the roll, no free retries).
- Q4 Fortune reminders: yes. Refill said at session start; one unspoken `> ` line after a
  failed roll that matters; never spent for the player.
- Q5 Corruption: yes, all of it (exposure tiers pp. 182-183, Dark Deal only when desperate,
  Dark Whispers as a refusable private question).
- Q6 Fight size: "recommended" = scale each fight to the PCs at the table that session.
  SUPERSEDED 2026-11-17 ~10:11 UTC by his rulings in thread "Scale fights to the number of players":
  "dont change book fights" (book fights at the book's numbers), head count only (never stats or
  kit), never weaken stat blocks without a story reason, easy or hard by context, preparedness
  first. Live CLAUDE.md aligned at 10:20 UTC (Night of Blood spares ALL come in, renamed on reveal);
  that thread's build owns fight sizing from here and may replace those lines.
- Q7 End of session: yes (cliffhanger or resolution, XP with reasons, Motivation Check-In,
  one star and one wish per player, break suggestion about every 90 minutes).
- Settled from standing rules, not asked: deaths stand; villains get Fate only where an owned
  book gives it; three clue routes per must-find fact, facts only from books or his plan.

**How to apply:** the build starts from the LIVE PC CLAUDE.md after the player-agnostic pass
(thread "Build the DM Helper's table awareness"), keeps Rule Zero word for word, and keeps the
guide free of PC and player names. Related: [[workflow-rules-and-skills]], [[dm-play-setup]].

**Build status (thread "Build the DM's GM practice", Opus, 2026-11-17):** instructions WRITTEN to the PC
at 09:47 UTC: CLAUDE.md (+9.0 KB: new "Running the table" section after "Your voice"; "Solo play
adjustments" renamed "Party size and hirelings"; before/after-session steps; Advantage line per Core
pp. 164-165; sheet values set with `manage-actors` update `system.status.fortune.value` etc.),
campaign-log.md template sections ("Table agreement" with a "Not set yet" marker that triggers session
zero, "Rulings and improvised facts", "Stars and wishes", "Secrets and clues", "Spare names"), new
session-zero.md, digests/how-to-be-a-good-dm.md, and a clock line in panel\bridge.py (every campaign
prompt starts "[Clock HH:MM, real time at the table]"; the DM has no other wall clock). Backups
`.pre-gmcraft.bak` beside each. Copies in /mnt/project-files/dm-gm-craft/. Rehearsal harness at
J:\warhammer fantasy roleplay\gmcraft-test\harness.py (own conversations, no voice).
Found: malus-narrator combat.js skips ANY token named "[N+ players]..." even when revealed, so the
guide says to drop the label from the name when revealing a spare (no module change made).
Wrapper/MCP facts: wfrp4e-update-actor only sets characteristics, wounds, skills, career, move, bio;
Fortune/Corruption/XP need manage-actors update or update-document.

**Rehearsal DONE 2026-11-17 (10:00-11:03 UTC):** 41 messages via harness (session zero, private
limit by whisper, Fortune refill, rolls/stakes, failures, spotlight, danger, Fortune reroll, Dark
Deal, damage, no break mid-fight, end of session). Passed after 3 fixes in CLAUDE.md: (1) Fortune
and Dark Deals spent from the chat card already change the sheet (wfrp4e useFortune/useDarkDeal), DM
must not set them again; (2) Corruption bullet lists Core p.182 minor/moderate exposures (DM missed
"contact with a Mutant"); (3) XP: set details.experience.total AND .log in one update, or wfrp4e
_handleExperienceChange opens a reason ValueDialog in the GM browser and the bridge times out.
Live CLAUDE.md 62,129 bytes after this thread (other threads may edit later). Game restored to the
snapshot; leftover macro "Rehearsal leftover (safe to delete)" (permMacros forbids deleting).
Not tested: break at a lull, Dark Whispers, Psychology, panel buttons/combat tracker, solo night.
Report (Claude Doc): https://claude.ai/artifact/HsviDY2qtt7v6qQHWJKA1i . Rehearsal harness kept at
J:\warhammer fantasy roleplay\gmcraft-test (inbox\STOP stops it; queue copies in
/mnt/project-files/dm-gm-craft/test/). Dustin still to press New in the panel.
