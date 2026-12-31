---
name: ideas-design
description: Design round for the 12-30 ideas (#181-#183, #187-#191) and bugs #185, #186, #205: state
metadata:
  type: project
---

Dustin 12-30 11:46 PM ET, in the thread "File new Foundry ideas": **"work on em"**. Read as all the ideas filed there (the coordinator
agreed), #184 (home) staying on hold. The thread runs on Opus 5.6; he was told and can switch it to Fable.
Ideas and his first words: [[ideas-filed-2026-12-30]]. Thread `cmsg_01KARzM13gEMfH6PzGapfBBV638PqhK7ARosyQnsspQHD9`.

**ROUND 1 ASKED 12-30 11:50 PM ET, 14 questions, NOT ANSWERED YET.** What was recommended:
1 scars: he makes the new picture in ChatGPT from a prompt off the sheet, code swaps it and keeps the old; 2 only an eye, ear, nose, arm,
hand or leg shows, a mutation once its player says it is in the open; 3 drunk: off switch for each player's own screen; 4 code runs the
book's drinking rules too, only the map sways, the DM reads the line as typed; 5 mail: the DM decides lost, late or opened, code works
out the days by distance; 6 players can write letters; 7 whispers start at half of what the PC can bear, a voice from outside;
8 mostly mood, the Dark Whispers bargain at most once a session; 9 bad maps: the table shows the party's own version of the same map (same
shape, so tokens and miles stay true; villages missing, roads wrong), only the DM has the true one; 10 the price sets how many mistakes,
hidden dice pick them (our own table rule); 11 battlefields: bodies, blood, scorch, broken doors stay, towns clean up in a day or so, the
wild goes to bones over weeks; 12 Dwarf stone ages one step slower, wood does not; 13 holy days: code tells the DM the day and who keeps it
from three days before to the day after, NPCs bring it up, no change to dice or prices; 14 order: holy days, drunk, ruins + battlefields
together, mail, scars, whispers, bad maps, all at the END of the queue.
**Next:** his answers, then a brief for each in `project-files/briefs/`, then tell the coordinator so it starts the builds.

**Holiday dates: DONE**, `project-files/research/holy-days.md` (on main). No dated Elf festival found; no book says shops shut or prices change.
**#205 (filed 12-31, not placed):** our calendar has Sonnstill and Mondstille 33 days too early against 2e p. 174 and the Dwarf module; whether
Calendaria has it too must be read on the PC (`world {op: "today"}` prints both). Goes before or with the holy days build.
**#185 (language leak): CLOUD-DONE 12-31** on branch `claude/project-thread-f0tvip` (78a9b306), NOT on main; only `bubbles.js` and its tests.
PC test: HIS YES IS IN (card, 12-30 11:55 PM ET, "Yes, when it's free"; line 15 of the PC line), about 20 minutes with #186, no player in: `node dm-kit/build-test/bubbles/test-bubbles.mjs`.
**#186 ("Test Failed" notice): fixed since the #173 build is live**; quiet for three failed pistol shots on the 12-30 practice night. Still to see:
an NPC's failed shot and one full `test-fight-rules.mjs`; do it with #185's PC test, then close both.

Related: [[build-queue]], [[fight-slips-build]], [[world-timeline-build]]
