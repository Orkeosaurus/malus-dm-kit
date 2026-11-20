# Talk to the DM panel

Play Malus from inside Foundry: type (or press Win+H and speak) in the "Talk to the DM"
panel, and the DM answers in the panel and out loud through the narrator voice.

- **Start:** double-click "Start Malus" on the desktop. It saves a dated copy of the world to
  `%LOCALAPPDATA%\FoundryVTT\Backups\malus-world` (keeps the last 10), starts the DM in the
  background, and opens Foundry on the Malus world.
- **Begin** asks the DM to open the session. **New session** archives the conversation to
  `panel\logs` and starts fresh (ask the DM to update the campaign log first).
  Reopening within 8 hours carries on the same conversation. After a longer gap the next
  message starts a fresh one (the old one is archived to `panel\logs`), even when the DM was
  left running since the last game.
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

- **Scribe (DM Helper local model, GM only):** a small free model on this PC keeps the DM's
  notes of the story and screens Foundry chat (is a line for the DM, or table talk?). It starts by
  itself when someone talks to the DM and stops after 30 minutes with no game. It runs on the
  graphics card when 4.4 GB of it is free, otherwise on the processor, which is slower but takes
  no video memory (2026-11-20: the Gamemaster window and a player window on this PC fill the 8 GB
  card by themselves). On the card it looks once a minute, and when Foundry has filled the card to
  under 500 MB free (Windows keeps about 320 MB free even when the card is overfull) it moves to
  the processor for the rest of the night. Measured on the processor: a notes pass about 30 s, a
  chat-screen call about 0.6 s, or about 6 s right after a notes pass (then the question-mark rule
  decides that line). Setting `gpu` in
  `local-config.json`: `auto` (that), `always` (the card or off, the rule before 2026-11-20),
  `never` (the processor only). It uses KoboldCpp on port 5002 and never touches port 5001.
  The model is Gemma 4 E4B (`Malus DM\local-model\gemma-4-E4B-it-Q4_K_M.gguf`, picked in a
  trial on 2026-11-17; it needs about 3.5 GB of video memory on the card, or 5 GB of memory on
  the processor).
  "Scribe: on/off" in the panel's title bar switches it; its tooltip says whether it is running
  and where.
  Notes (GM only, never shown to players): `panel\scribe\notes\<date>.md` and
  `panel\scribe\story-so-far.md`. Settings: `panel\local-config.json`. Its chat calls are
  listed in `panel\logs\screen.log`, worth a look after a real session.

- **Rules** (beside Private): the next message goes to the rules clerk instead of the DM. It
  looks the rule up in the rulebooks (`J:\warhammer fantasy roleplay\Malus Rules`, Haiku, the
  rulebooks only) and answers you alone, as a chat whisper from "Rules clerk", with the page.
  `/rules <question>` in Foundry's chat does the same. The DM isn't told and loses no time.
  Questions and answers: `panel\logs\rules.log`.
- **Check Malus** (desktop shortcut; Start Malus runs it too): checks Foundry, the DM, the
  voice (one short test line, never during a game), the backup, disk space, the rules clerk and
  the rest, and opens a page with a green tick or a red cross and a plain-words fix for each.
  It changes nothing. Page: `panel\logs\check-report.html`; settings: `panel\check-config.json`.
- **People you've met** (Journal > Handouts): the DM's NPC cards (`npcs\`), only the part the
  players have learned, for every NPC the party has met. It updates by itself.
- **Scene music:** a scene can carry a YouTube ambience track (layer 2 of Foundry Tube) that
  starts by itself when the scene is activated; the built-in ambience plays when it can't. The
  "Soundscape" macro shows what plays and keeps your own pick for the scene: put a track on
  layer 2 in the Foundry Tube window, then click "Keep what's playing for this scene".

How it works: `bridge.py` runs on 127.0.0.1:30777 and keeps Claude Code running headless in
the Malus DM folder on your Claude subscription (no API key). The panel code is `panel.js` in
the malus-narrator module (`voice\foundry-module\malus-narrator`, the folder Foundry loads, so an
edit is live after F5 in Foundry; no copy step).
DM turns load one MCP server only, foundry-mcp (from `%USERPROFILE%\.claude.json`): the bridge starts
Claude Code with `ENABLE_CLAUDEAI_MCP_SERVERS=false`, so a DM that reads what players type never gets
your claude.ai account connectors (Gmail, Google Drive, Microsoft 365, Claude Docs). Since 2026-11-18.

Problems: `panel\logs\bridge.log` and `claude-stderr.log`. If the DM says you're signed out,
run `claude auth login` once in a Command Prompt.
