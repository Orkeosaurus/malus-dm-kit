# Narrator voice

After every DM reply in Claude Code (started in the Malus DM folder), the story
part is read aloud with a free Microsoft neural voice.

- Turn it off or on: set "enabled" in voice-config.json to false or true.
- Change the voice: set "voice" (try en-GB-RyanNeural, en-GB-ThomasNeural,
  en-US-GuyNeural, en-US-DavisNeural). "rate" and "pitch" make it slower or deeper.
- Stop it mid-sentence: double-click stop-voice.cmd.
- Talk back: press Win + H in the Claude Code window to dictate.
- Not spoken: dice and rules lines that start with ">", tables, and code.
- Problems are logged to %TEMP%\malus-voice\voice.log.
- Play through Foundry instead: set "output" in voice-config.json to "foundry"
  (or "both"). This needs the Malus Narrator module (foundry-module\malus-narrator,
  copied into FoundryVTT\Data\modules and enabled in the Malus world) and Foundry open
  with a Gamemaster logged in. Clips go to FoundryVTT\Data\malus-narrator (last 5 kept).
