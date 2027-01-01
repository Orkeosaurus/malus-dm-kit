---
name: ideas-design
description: Design round for the 12-30 ideas (#181-#183, #187-#191): questions, draft briefs; bugs #185, #186, #205 done
metadata:
  type: project
---

Dustin 12-30 11:46 PM ET, in the thread "File new Foundry ideas": **"work on em"**. Read as all the ideas filed there (the coordinator
agreed), #184 (home) staying on hold. The thread runs on Opus 5.6; he was told and can switch it to Fable.
Ideas and his first words: [[ideas-filed-2026-12-30]]. Thread `cmsg_01KARzM13gEMfH6PzGapfBBV638PqhK7ARosyQnsspQHD9`.

**ROUND 1, 14 questions, ALL ANSWERED "recc" 1-1 3:35 AM ET (typed in the thread). Don't re-ask.** What he took:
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
**Seven briefs READY since 1-1**, on main: `project-files/briefs/` holy-days, drunk-mode, places-that-age (#190 then #189), slow-mail,
scars-that-show, corruption-whispers, bad-maps. Issues are specs now (`ready-for-agent`); order and shared files: [[build-queue]].
Two things Claude settled for bad maps, he was told 1-1: the party starts with a common map, and `/map` shows the same mistakes as the table.
**Good to know for the builds:** a dead NPC's token stays and Monk's Bloodsplats draws it; Reanimate also reads the scene's `bodies` list
(`summon.js`); the system may have its own drink effects (`systemEffects`), not checked; the `[whisper <PC>]` head is read by four bridge files,
so the bargain is a line inside the whisper.

**Holiday dates: DONE**, `project-files/research/holy-days.md`. No dated Elf festival found; no book says shops shut or prices change.

**The bugs, all LIVE, PASSED and closed 12-31 2:41 AM ET (his two cards):**
- #185: a line in a language the player's PC does not know shows "(says something in a language you don't know)" in our bubble and at the
  bottom of the screen. The bubble Foundry draws itself shows scrambled letters: Polyglot 2.10.4 scrambles the words before our code gets them.
- #205: our list had Sonnstill and Mondstille 33 days early; Foundry's calendar (Calendaria) had them right. A test holds the order.
- #186: fixed by the #173 build; eight notices on the 12-30 nights, none started a DM turn. Not seen: a missed NPC shot fired from the
  Gamemaster window (the mark is the same there).
**Trap for PC tests:** a made-up chat message needs `CONFIG.ChatMessage.documentClass` (WFRP4e's own class); plain `ChatMessage` is refused.

Related: [[build-queue]], [[fight-slips-build]], [[world-timeline-build]]
