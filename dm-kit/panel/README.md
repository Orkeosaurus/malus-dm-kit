# Talk to the DM panel

Play Malus from inside Foundry: type (or press Win+H and speak) in the "Talk to the DM"
panel, and the DM answers in the panel and out loud through the narrator voice.

- **Start:** double-click "Start Malus" on the desktop. It saves a dated copy of the world to
  `%LOCALAPPDATA%\FoundryVTT\Backups\malus-world` (keeps the last 10), starts the DM in the
  background, and opens Foundry on the Malus world.
- **Begin** asks the DM to open the session. **New session** archives the conversation to
  `panel\logs` and starts fresh (ask the DM to update the campaign log first).
  Reopening within 8 hours carries on the same conversation.
- **Roll buttons** roll Gundrik's common tests; "Other test" lists every skill. Any test you
  roll for Gundrik, from the panel or his sheet, is sent to the DM automatically.
- **Story box:** each new DM reply appears a page at a time in a dialogue box over the map,
  voiced page by page. Click the box (or press Space/Enter) to continue; the first click finishes
  the line, the next turns the page. Skip shows the rest in the log. "Story box: on/off" in the
  panel's title bar switches it off (the whole reply is then read in one go).
- **Replay** plays the DM's last reply again; the small play button on any DM message replays
  that one. The last 60 clips are kept, so older replies are voiced again from their text.
- **Hush** stops the narrator mid-sentence. "–" hides the panel; the "Talk to the DM" button
  brings it back. Drag the title bar to move it, drag the corner to resize.
- **Handouts:** when the DM hands over a letter, poster or map, it appears in the Journal tab's
  Handouts folder and pops open for the players it's for. See `handouts\README.md`.

How it works: `bridge.py` runs on 127.0.0.1:30777 and keeps Claude Code running headless in
the Malus DM folder on your Claude subscription (no API key). The panel code is `panel.js` in
the malus-narrator module (source copy in `voice\foundry-module\malus-narrator`).

Problems: `panel\logs\bridge.log` and `claude-stderr.log`. If the DM says you're signed out,
run `claude auth login` once in a Command Prompt.
