---
name: corruption-whispers-build
description: Corruption whispers #187, cloud-done 1-1; how it works, its traps, what its PC test needs, the look owed
metadata:
  type: project
---

Thread "Build Corruption whispers" `cmsg_01KARzM13gEMfH6PzGapfBBV9q1S2zLbKWpzX9TWk28jJE` (on Opus 5.6, not Fable; it could not switch itself).
Brief `project-files/briefs/corruption-whispers.md`, its "As built" part says every choice. **CLOUD-DONE 2027-01-01** on branch
`claude/project-thread-juu64k` (57e24ee), NOT on main; every cloud check green (2,594 panel tests, 3,585 node tests), reviewed on both axes.
PC test: seventh of the eight ideas builds, ON DUSTIN'S YES (asked on a card in its thread 1-1).

**How it works (don't re-derive):**
- hand.js reports `dark` rows with /hand-state (PCs with Corruption whose players are in). On a player's own prompt at a quiet moment
  `bridge_dark_voice.py` adds one line (`dark_voice.nudge`, look-up event `dark_voice` brings exposure.md). No extra DM turn.
- The DM answers `[whisper <PC>]` with a first line `Voice: ...`, at most one last line `Bargain: <act>`. Quiet is looked at again when it comes.
- `rule_zero.outside()` cuts lines on the character's own mind by pattern, then the Rule Zero check reads the rest (never the act).
- dark-voice.js: the note, the two buttons, the off switch. State = actor flag `world.darkBargain`; cause = `world.corruptionCause`; off = user flag
  `world.noDarkVoice`. The answer goes back by POST /dark-voice {op: answer}, to the DM's own prompt (a fight desk uses up `do_facts` lines).
- Count: `panel/state-dark-voice.json`, no words in it. Off for everybody: `"dark_voice": false` in watch-config.json.

**Before the PC test:** merge main. On 1-1 it clashed in two places only: bridge.py (the DM class's list of parts: keep both) and hand.js (BUILD line); line 12 (cfm96h)
also touches rule_zero.py. Then the full cloud checks, push to main, the PC step: `node dm-kit/build-test/dark-voice/test-dark-voice.mjs` (sandbox only,
port 9364, one or two real DM turns, about 6 minutes, a guess). hand.js, corruption.js and the bridge change: reload the Gamemaster window, restart the bridge.
`test-corruption.mjs` once more is worth it (corruption.js's BUILD is now 2027-01-01).

**Owed (his eyes):** a sandbox evening with his sheet at half: does it chill or get in the way, does it ever say what Gundrik feels, is once or twice
enough; on sandbox-night.md. Related: [[corruption-build]], [[ideas-design]], [[build-queue]]
