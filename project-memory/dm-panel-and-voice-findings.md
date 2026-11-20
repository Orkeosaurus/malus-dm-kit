---
name: dm-panel-and-voice-findings
description: Why the Talk to the DM panel exists (the record), and why the DM voice cuts out with several players (one shared stream driven by every player's dialogue box); also campaign panel lines reach the DM unnamed
metadata:
  type: project
  modified: 2026-11-20T09:33:28.156Z
---

Found 2026-11-20 by thread "Make the DM narrate clearly in normal chat" (code at main 73f3f5b). Design that follows from it: [[dm-in-chat-design]]. What that night's transcript shows: [[dm-playtest-2026-11-20-transcript]].

**Why the panel exists.** Not a technical need. 12 Nov (a solo game) the grill offered only "a panel inside Foundry" or "a separate web page" and recommended the panel; Foundry's normal chat was never offered, and the DM could not read chat then. 14 Nov playtest, finding 5: players typed in normal chat and got no answer; the fix was "use the panel", and on 15 Nov the guide got "chat is out of character, the panel is in character". The one real reason for a split: every line the DM reads costs a turn, so something must tell lines for the DM from table talk.

**Voice fault, certain from the code.** The voice is ONE stream for the table: voice.py writes `Data\malus-narrator\latest.json` (the newest clip only) and narrator.js in the table GM's window plays it for every login. But every player's dialogue box drives it (`panel.js` vnNext calls `/play-beat`, Skip calls `/stop-voice`), and each play first stops the current line for everyone. So the fastest reader cuts the narrator off for the rest and Skip silences the table. Built for one player, never changed. Also: bridge.py has one `story_box` flag, taken from whoever typed last; the second half of a reply (`follows`) is voiced only when some player's box reaches it.

**Likely too, not proved for that night:** narrator.js polls on a 1 s timer in the Gamemaster window; that window is covered while Dustin plays in Chrome, covered windows run timers slowly, and a late clip is replaced in latest.json before it plays. A fresh window is silent until its first click and nothing tells the player. Proof would be in `%TEMP%\malus-voice\voice.log` only: `panel\logs\bridge.log` does not record `/play-beat` or `/stop-voice` (checked 2026-11-20).

**Names.** In the campaign a line typed in the panel reached the DM with no name (`send()` tagged "[As <PC>, played by <player>]" only on a sandbox scene). Found and fixed by thread "Add ready checks and emotes, fix roll claiming" at 9c6265a (2026-11-20; its PC step still owed then).

**The DM's snippets.** The guide's "Talk in beats, like a visual novel ... 80 to 150 words" rule exists for the dialogue box's pages; it leaves no room to describe a new place.

Related: [[dm-voice]], [[table-extras-design]]
