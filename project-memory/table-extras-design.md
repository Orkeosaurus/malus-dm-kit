---
name: table-extras-design
description: Recaps, NPC cards, pre-session check, rules clerk and scene soundscapes (designed 2026-11-17, BUILT and tested 2026-11-18): Dustin's seven decisions, brief and build notes
metadata:
  type: project
  modified: 2026-11-18T02:22:34.375Z
---

Design thread "Add recaps, NPC cards, pre-session check, rules helper" (2026-11-17, Fable).
Dustin approved ideas 1 to 5. Build brief, READY TO BUILD (Opus):
**/mnt/project-files/briefs/dm-table-extras.md** (copy in the PC repo, project-files\briefs).

**Dustin's decisions ("recommended to all", 2026-11-17; don't re-ask):**
- Q1 Recap: the DM picks the form each time, a broadsheet when the party's deeds were public,
  else a chronicle page; only what the whole party saw; every player gets it, absent ones too.
- Q2 NPC cards are FILES (`Malus DM\npcs\<slug>.md`), not Foundry journals: he plays Gundrik
  from a login that can open every journal.
- Q3 Yes to a player-visible "People you've met" journal, built only from each card's
  "Players know" section.
- Q4 Check: "Start Malus" runs it and opens a green/red page; "Check Malus" shortcut any time;
  short spoken test line; reports only, changes nothing.
- Q5 Rules questions go to a separate rules clerk on Haiku that can open only the rulebooks;
  no DM turn; private answer with the page number.
- Q6 Clerk sources: Core player rules, errata, Up in Arms, Winds of Magic, Dwarf player
  material, his table rules. NOT creature stats, the GM chapter or any adventure.
- Q7 A scene's YouTube soundscape replaces the built-in ambience there; built-in is the
  fallback; DM picks from a seeded mood library; he can swap and keep a track per scene. He
  knows YouTube ads can't be prevented.
- Settled from standing rules: Rule Zero holds in recaps and the people journal; nothing
  private on shared pages; cards cite pages, never copy book text; tutorial gets none of it.
- The local-model design's L5 "name notes" IS this brief's NPC card recall (plain bridge code).
  Don't build it twice.

Clerk folder is to be `J:\warhammer fantasy roleplay\Malus Rules\` (sibling of the DM kit, so it
doesn't load the DM's guide). Dustin's PC clock is America/New_York; PC logs are local time.

Build status: BUILT AND TESTED in real Foundry 2026-11-18 (thread "Build the table extras", Opus);
installed on the PC, repo main c55ff84 + 523aafa (keeps panel\rules.json, runtime
player Q&A, out of the repo). Cloud copy /mnt/project-files/builds/extras/new/ (DEPLOY.md maps files).
- Module files soundscape.js, people.js, rules.js, health.js (loaded by narrator.js); macro
  "Soundscape" GAfJb6VBt64M3mRH. Bridge: GET /people, /rules-out, /health; POST /rules,
  /rules-delivered, /health-report. Soundscapes play on Foundry Tube layer 2 via the TABLE GM
  client only. Night of Blood's four scenes have scene music.
- Clerk library builder drops NPC stat-block pages; clerk checks Core index p347-351 first.
- Quirks: the Claude page needs a CDP reload (socket reload skips the sender); a fresh window
  keeps audio locked until a click; background windows throttle timers (whispers up to ~1 min).
- Transfer route while Remote Control holds the folder tools: temp branch on the private repo,
  PC git fetch + git archive into build-test\, then delete the branch.

2026-11-20: NPC card recall fixed for possessives, 4+ named cards and the 40-name list (7c4677f, PC check passed); details in [[campaign-memory-design]].

Related: [[dm-alerts-design]], [[local-model-design]], [[youtube-music]], [[workflow-rules-and-skills]]
