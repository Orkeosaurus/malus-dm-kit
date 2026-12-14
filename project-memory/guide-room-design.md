---
name: guide-room-design
description: Design "Free up room in the DM guide" (started 2026-12-14): what was measured, round 1 questions asked, Dustin's answers
metadata:
  type: project
---

Thread "Free up room in the DM guide" (design, Fable high), 2026-12-14. Dustin picked the idea in his main chat
(2:29 AM ET, "1"): the guide is full, move rarely used rules into look-ups, handled like other new ideas, without
changing what the DM knows. Builds on guide look-ups #89 ([[guide-lookups-design]], [[guide-lookups-build]]).

**Measured 12-14 (main 838a1d8):** guide 148,982 of 149,000 bytes; 69 look-up files (125 KB) already out. Since
12-13 every build got in by trimming other guide text. Biggest sections: Running the table 20.8 KB, Rules 16.8,
Scene Maker 8.2, DM Helper eyes 8.0, Party size and hirelings 7.0 (Fights 5.6 of it), NPC cards 6.6, Think ahead
6.1, Changes by a line 5.2. About 28 KB can move word for word (MY estimate from reading the guide):
- rare rules about 10 KB (leaping and falling 1.4, Deathblow 0.9, shooting into melee 0.6, PC against PC 2.0,
  Corruption 1.2, Assistance 1.8, darkness 1.3, a roll nobody called 1.3, a change that did not happen 0.8);
- fight-only how-to about 10 KB (Rules' fight bullets, Combat 2.4, The round's end 1.4, turn sheets, fight brief);
- switched-off features 4.4 KB (roll brief and nudges 3.3: roll desk is off in the campaign; scribe 1.1);
- 55 date stamps 1.5 KB; things said twice about 3 KB (NPC walking, doors and lights, round's end).
Limits found: the fight desk and roll desk cut their guides from dm-kit/CLAUDE.md by line starts
(fight-config.json 35 entries, roll-config.json 14), "## Rules: how we resolve things" whole, so a moved line a
desk needs means the desks must cut from the guide and the parts together. pages.py reads only code-made text
(no word matching yet). usage.jsonl on the PC has tools, macros, parts_read, parts_brought per turn (not read).
Text needed in nearly every conversation must NOT move (bringing it each time costs the same: a cap raise in
disguise). 1 KB of guide is about 340 tokens on every DM request.

**Round 1 asked 12-14 about 2:55 AM ET (8 questions, each with a recc):** 1 rare rules may move (revises his
12-03 "no rule of the game moves"); 2 code brings a rule on the code-made line that announces it; 3 word triggers
on players' lines; 4 fight-only how-to arrives at a fight's start, as Build 2, passed only after a whole
practice-night fight; 5 switched-off features' text comes only while on; 6 date stamps out, twice-said text said
once; 7 cap drops to new size + 8 KB, a build adds one line and never trims other text, a "next to move" list in
the brief; 8 queue: next on the PC after #99 B2, ahead of magic #93.

**Answers: "recc" to all eight, 2026-12-14 2:36 AM ET (sent twice). Don't re-ask.** So: rare rules MAY move
word for word with a stub (revises 12-03); brought on the code-made line where code can tell; word triggers on
players' lines allowed (short list, a part once a conversation); fight-only how-to brought at a fight's start as
Build 2, passed only after a whole practice-night fight, fight desk still gets every line; roll desk and scribe
text only while on; date stamps out (kept in a file), twice-said said once (merges listed); cap = new size + 8 KB,
a build adds one line and never trims others, "next to move" list in the brief moves without a new round; queue
next on the PC after #99 B2, AHEAD of magic #93.

**Brief READY: `project-files/briefs/guide-room.md` (main 10e5c6d), spec #108.** Two builds: B1 rare rules (on
fight lines, failed Do lines, unasked rolls, word triggers on players' lines and whispers with `{pc}`), roll desk
and scribe text on their own lines, stamps to docs/guide-history.md, merges, cap = size + 8 KB rounded to 1,000;
B2 fight how-to brought together on "Combat started" (about 7 KB once), round counter on its own line, passes
after a whole practice-night fight. Desk configs may take a part whole (`part:guide/...`); desk text must keep
every sentence. "Next to move" list (Scene Maker rows, watches, token looks, Do macro paragraph, ready check)
moves without a new design round. Design done on Fable, brief finished on Opus 5.5 (session model switched).
