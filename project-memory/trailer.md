---
name: trailer
description: The Malus trailer was planned 2026-11-22 and DROPPED by Dustin 2026-11-23 ("remove the trailer", then "Delete all of it"); don't re-propose it
metadata:
  type: project
---

**DROPPED (Dustin, 2026-11-23 about 3:50 AM ET; don't re-propose a trailer unless he asks).** In the project chat:
"remove the trailer". Then on a decision card in the thread "Make a trailer for the AI DM" he chose "Delete all of
it" over keeping the files.

**What was removed on that word:** the plan `project-files/trailer/trailer-plan.md` (repo commit 8b87b34; the
text is still in git history from d8358cb to aad7d0a if he ever wants it back) and its copy in the project's
shared files. NOT removed: the folder `J:\warhammer fantasy roleplay\Malus trailer\` on the PC (only `voice\`
with eleven mp3 clips, about 277 KB, a plain folder, no link). The PC's auto-mode guard refused the Remote
Control session's `Remove-Item -Recurse` ("Destructive or Unwanted Actions", no prompt shown) and this thread had
no delete tool, so Dustin was asked on 2026-11-23 to delete it himself in File Explorer. Don't retry the delete
from a thread; it is his to do or leave.
No sandbox shot check ever ran; nothing in Foundry, the DM kit or the world was touched for the trailer.

**History, for context only:** asked 2026-11-22 ("how do i make a trailer for the project", "set it up"); a
75-second plan filmed in the test sandbox, narrated by the DM's narrator voice; he chose "Friends first" and said
"go" on staging before dropping it the same night.

**Fact worth keeping:** the cloud cannot make edge-tts clips (the proxy refuses speech.platform.bing.com). A clip
made off the game on the PC is `python -m edge_tts` (Python310) in a Remote Control session, never
`voice.py --say`, which plays through the running game.

Related: [[dm-voice]], [[sandbox-design]]
