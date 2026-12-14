---
name: rules-button-design
description: Rules question button for players #109 (design 2026-12-14): his six answers, brief READY, the gap it closes
metadata:
  type: project
---

Thread "Design a rules question button for players" (design, 2026-12-14). Dustin picked the idea in his main
chat 12-14 2:32 AM ET ("Rules question button"). Brief `project-files/briefs/rules-button.md` READY, spec #109,
one build. QUEUED (Dustin 12-14 2:41 AM ET, card): after guide room #108 (both builds), before
magic #93 B1 ([[build-queue]]).

**Found in the repo (main 1c8c874):** the clerk is LIVE since 11-18 ([[table-extras-design]]): `rules-clerk/`,
`dm-kit/panel/rules_clerk.py` (Haiku one-shot, 120 words + Source, 500 chars, 10 s gap, queue 5), malus-narrator
`rules.js` (`/rules`, whisper from "Rules clerk"); gatekeeper #35 posts public answers. THE GAP: the old panel's
Rules button is in `.mdm-input`, hidden since play moved to chat (#25 B2), so players have only `/rules` (read
from code, the PC step confirms).

**Dustin's answers, "recc" to all six, 2026-12-14 2:37 AM ET. Don't re-ask.**
1. "Rules" button on the bar beside the chat (Hush, Skip, DM voice, `chat-story.js`), every login but Claude.
2. Opens an "Ask the rules clerk" window: question box, answer there and as today's whisper, tonight's
   questions listed.
3. About six one-click questions (turn in a fight, Conditions, Fortune and Resolve, Advantage, healing,
   casting) answered at once from stored clerk answers.
4. The clerk does NOT see the asker's character.
5. Under an answer: "Ask the DM" (private line to the DM) and "Show the table" (posted for all).
6. Questions the books couldn't answer kept with no name, shown in Check Malus.

**My readings in the brief (told to him, not his words):** "tonight" = this login's clerk whispers of the last
12 h; stored answers stamped by a hash of the clerk's CLAUDE.md, table-rules.md, manifest and question, re-made
by the bridge when stale, a stale one is never shown; "Ask the DM" carries the clerk's answer along; "Show the
table" text comes from the stored whisper or quick file, never from the player's window; gaps in
`dm-kit/panel/rules-gaps.jsonl`, committed by the sync job. DM guide not changed. Shares panel.js, bridge.py.

Not this: #58 (the DM asks a clerk), #104 decisions 9 and 10. Clerk's book list decided 11-17: don't re-ask.
