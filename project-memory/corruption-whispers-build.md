---
name: corruption-whispers-build
description: Corruption whispers #187, LIVE and PASSED 1-1; how it works, its traps, what its PC runs found, the look owed
metadata:
  type: project
---

Thread "Build Corruption whispers" `cmsg_01KARzM13gEMfH6PzGapfBBV9q1S2zLbKWpzX9TWk28jJE` (on Opus 5.6, not Fable; it could not switch itself).
Brief `project-files/briefs/corruption-whispers.md`, its "As built" part says every choice. **LIVE, PASSED 2027-01-01 about 6:36 AM ET**, second
PC run (f708cd5, fix 031aeec, on main as 9edf66d), on his card "Yes, at its turn in the line". #187 closed.

**How it works (don't re-derive):**
- hand.js reports `dark` rows with /hand-state (PCs with Corruption whose players are in). On a player's own prompt at a quiet moment
  `bridge_dark_voice.py` adds one line (`dark_voice.nudge`, look-up event `dark_voice` brings exposure.md). No extra DM turn.
- The DM answers `[whisper <PC>]` with a first line `Voice: ...`, at most one last line `Bargain: <act>`. Quiet is looked at again when it comes.
- `rule_zero.outside()` cuts lines on the character's own mind by pattern, then the Rule Zero check reads the rest (never the act).
- dark-voice.js: the note, the two buttons, the off switch. State = actor flag `world.darkBargain`; cause = `world.corruptionCause`; off = user flag
  `world.noDarkVoice`. The answer goes back by POST /dark-voice {op: answer}, to the DM's own prompt (a fight desk uses up `do_facts` lines).
- Count: `panel/state-dark-voice.json`, no words in it. Off for everybody: `"dark_voice": false` in watch-config.json.

**What the PC runs found:**
- Told "Or leave it: nothing comes", the sandbox DM (Sonnet 5.5) left it both times. Told "write it with this answer ... leave it out only if this answer starts
  a fight or calls a test", it wrote one the first time. A line the DM may leave gets left: say when it may not.
- The first prompt after a player joins asks their private catch-up: the whisper waits for the next prompt (`arrivals.due`).
- The one real whisper so far: "The dark listens back, dwarf, and it is patient." No real bargain from the DM yet: take and refuse are proven with planted ones only.
- test-corruption.mjs check 7 was behind #153 (Cool for a hit while fleeing); mended, 63 of 63.
- Not this build's, not looked into: in one catch-up the sandbox DM named an NPC the PC does not know.

**PC test:** `node dm-kit/build-test/dark-voice/test-dark-voice.mjs` (sandbox only, port 9364, two or three real DM turns, about 2 minutes as run).

**Owed (his eyes):** a sandbox evening with his sheet at half: does it chill or get in the way, does it ever say what Gundrik feels, is once or twice
enough, a real bargain; on sandbox-night.md. Related: [[corruption-build]], [[ideas-design]], [[build-queue]]
