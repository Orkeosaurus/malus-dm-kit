---
name: dm-alerts-design
description: DM Helper awareness (table digest, watches/alerts, status) designed 2026-11-17; Dustin's six decisions, where the build brief is, and the local-model options for the second build
metadata:
  type: project
  modified: 2026-11-17T08:19:33.759Z
---

Design thread "Alert the DM when something happens" (2026-11-17, Fable). Build brief, complete:
**/mnt/project-files/briefs/dm-helper-awareness.md** (for an Opus build thread). Read it before
touching bridge.py, the malus-narrator module or dm-helper.js for this.

Dustin's decisions (2026-11-17, don't re-ask):
- "it will be dm helper": the awareness system is PART OF the DM Helper, not a separate tool.
- D1 the DM may speak unprompted, only for watches it set itself and a PC reaching 0 Wounds;
  everything else arrives quietly as a digest on the next message.
- D2 a player moving their own token or opening a door IS their character doing it (DM
  describes what they perceive; Rule Zero unchanged).
- D3 quiet-table nudge: once after 5 min of no typing/moves, never while paused.
- D4 alerts bundled over a few seconds, max one per 30 s, "Alerts: on/off" switch in the panel.
- D5 local model is the SECOND build.
- D6 (decision card): hold table chat that isn't for the DM; lines with "?" or DM/GM/Claude/tutor
  go at once, the rest ride in the next digest. (Today every chat line costs one DM turn.)
- Settled from his rules: watches are invisible to all players including Dustin.

Facts found while reading the code (so nobody re-reads it):
- Panel bridge `Malus DM\panel\bridge.py`, 127.0.0.1:30777; every POST /say queues one Claude
  turn (DM claude-sonnet-5-5, tutor claude-sonnet-5-5 since 2026-11-18, was Haiku); no way yet to pass context without a turn.
- Ninjo MCP calls run through the GM login, so the DM's own changes look like "[Gamemaster]";
  Dustin plays Gundrik from "Dustin (Player)". Rule in the brief: GM-login changes while the DM
  is busy are the DM's own; while idle they are Dustin's GM hand.
- DM Helper is a loader macro; running code is Data\worlds\malus\dm-helper\dm-helper.js (source
  Malus DM\foundry\dm-helper.js). Hooks that must persist go in the malus-narrator module (like log.js).

Local model, for the second build:
- Ollama is installed with Llama 3.2 3B on C: (13 GB free on 2026-11-14). Moving its models to G:
  needs Dustin's own written OK in the thread (the PC's safety check refused a relayed "go").
- Dustin ALSO has KoboldCpp + SillyTavern at `J:\Claude Projects\ERP` (folder access granted
  2026-11-17): `koboldcpp\koboldcpp.exe`, model `models\L3-8B-Stheno-v3.2-Q5_K_M.gguf` (5.7 GB,
  a Llama 3 8B roleplay fine-tune), launched by "Launch Roleplay AI.bat" on port 5001 with 16k
  context. He asked 2026-11-17 whether "the silly tavern ai" fits. Answer given: SillyTavern is
  only the chat screen; the Stheno model is tuned for creative prose, a poor fit for exact
  summaries and chat screening; but KoboldCpp itself is a usable runtime (OpenAI-style API) and
  a general model file placed beside it on J: avoids the Ollama-to-G: move. Not decided yet.
  SillyTavern ideas worth copying: rolling summary, lorebook (note handed over when a name comes up).

Related: [[malus-action-log]], [[dm-play-setup]], [[workflow-rules-and-skills]]
