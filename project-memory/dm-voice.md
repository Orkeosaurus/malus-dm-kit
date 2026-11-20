---
name: dm-voice
description: The DM's spoken voice (edge-tts and ElevenLabs via malus-narrator), the "Talk to the DM" panel and "Start Malus" shortcut, and voice requests Dustin made or was refused
metadata:
  type: project
  modified: 2026-11-17T07:51:23.708Z
---

Moved here from the MEMORY.md index on 2026-11-17 to keep the index small. Wording unchanged.

- DM voice: free Microsoft neural voices via edge-tts (J:\warhammer fantasy roleplay\Malus DM\voice\voice.py), narrator en-GB-RyanNeural, played through Foundry via the malus-narrator module (only while a GM is logged in). Dustin rejected the robotic built-in Windows voice. Per-character NPC voices; cast list voice\cast.json, DM extends it. He talks via Win + H dictation. 2026-11-13: Dustin asked for a Brian Blessed clone voice (Fish Audio) for Gundrik; declined as a copy of a real actor's voice, don't revisit. He then asked for ElevenLabs: built in with edge-tts as fallback (Daniel narrator, George for Gundrik); needs his API key via the "Set ElevenLabs Key" desktop shortcut; paid per character (free tier ~a dozen replies/month). Dustin made his own ElevenLabs voice for Gundrik; cast points Gundrik at a voice named "Gundrik"; waiting on his key.
- DM voice/relay must run only on Dustin's GM login, never the Claude user (2026-11-14). If the "Claude" GM user is logged in too it becomes activeGM and plays instead; log it out after use.
- Grill session (2026-11-12, finished, 10 questions): "Talk to the DM" panel inside Foundry run by Claude Code on his subscription plus a "Start Malus" desktop shortcut that backs up the world before each session, keeping 10. Both WORKING 2026-11-12 after Dustin ran `claude auth login`; DM model is the Claude Code default (Opus 5.5 at the time). Panel has Replay button and per-message replay. What comes after Night of Blood is TABLED, don't re-ask; real rules, open dice, full lethality with fair warning; line of sight on all four maps.
- Suno connector added in claude.ai; waiting on Suno early-access approval (requested 2026-11-14).
- "Voice not working" checklist (thread "Fix the DM voice", 2026-11-20, nothing was broken): (1) DM replies that are all "> ..." lines (OOC, rules) are never spoken, by design; look at the last reply's beats `say` in panel\state*.json. (2) The pre-session check's "test clip was made but the Gamemaster window didn't play it" means that window's sound was locked until a click. (3) Live truth: GET http://127.0.0.1:30777/health (health.audioLocked, lastClip vs Data\malus-narrator\latest.json id, users) from a read-only RC command; voice errors in %TEMP%\malus-voice\voice.log. That night the ElevenLabs key was refused (401 Invalid API key, 01:05 local) and the free voice stood in.

Related: [[dm-play-setup]] (build details of voice.py and the narrator module, the ten grill answers), [[malus-action-log]], [[youtube-music]]
