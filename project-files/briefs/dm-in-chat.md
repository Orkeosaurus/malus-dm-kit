# Build brief: the DM tells the story in Foundry's normal chat

Design thread: "Make the DM narrate clearly in normal chat", 2026-11-20 (Fable, xhigh effort).
Build on Opus, in the repo (workflow rule 8), then the PC step.
Status: **DRAFT. DO NOT BUILD.** Round 1 (six questions) was put to Dustin on 2026-11-20 and is
not answered. Everything under "Proposed design" is the recommended answer, not a decision. Round 2
(how the DM describes what the players see) follows once last night's transcript has been read.

## Goal

Dustin's playtest notes, 2026-11-20 (three players in the sandbox, about 1:50 to 2:50 AM Eastern):

1. "The AI DM should arguably interact primarily through the normal chat, instead of with its own
   proprietary chat box. Ask Fable for their reasoning that everything has to be done through this
   proprietary box and not through the normal in-game chat."
2. "The AI DM is losing track of things. It isn't telling the players what is going on or what's
   happening, and for some reason is presuming we know what's being seen."
3. "Not really a fan of the dialogue box, but it's not a game killer."
4. "The audio is very inconsistent, doesn't always ready, and it seems like if one person skips it,
   it skips it for everyone?"

The table plays in one place, Foundry's own chat: the DM's story, the players' lines, the rolls and
the whispers in one stream, in order, each with its speaker. Every player hears the whole of each
reply, and nothing one player presses changes what another hears. The DM says what the characters
see before it asks what they do. Generic: nothing here knows the campaign or the party.

## Why the panel exists (the answer Dustin asked for)

Nothing in Foundry or in Claude Code forces the DM to use its own box. The record:

- **12 November, a one-player game.** Dustin asked for "an easier to use companion app through
  browser" instead of playing in the Claude Code terminal. The next question offered two choices,
  a panel inside Foundry or a separate web page, and recommended the panel ("everything happens in
  one browser window", buttons for Gundrik's tests). He said yes. Foundry's normal chat was not
  one of the choices. At that time the DM had no way to read Foundry chat at all.
- **14 November, the first night with a second player.** Finding 5 of that playtest: "Players
  expected the tutor to read Foundry's chat", and their lines went unanswered. The fix chosen was
  to tell players to use the panel. On 15 November the DM's guide got the rule "Foundry's normal
  chat is the table's out-of-character channel; the Talk to the DM panel is the in-character one",
  and a relay was built so a chat question for the DM still reaches it.
- **After that everything was hung on the panel:** the dialogue box, the gold Roll buttons,
  Private, Rules, Replay, Hush, the "The DM is thinking" line. That made the panel look necessary.
- **The one real reason** behind the split: each line the DM reads costs a turn of Dustin's Claude
  usage, and something has to tell it which typed lines are meant for it. The panel was the cheap
  way to do that in a one-player game. Chat can do it too (see Q2).

So the panel is a choice made for a solo game that the table has outgrown. The players' own instinct
has been normal chat since the first shared session.

### What moving to normal chat gains

- One stream. Today the story is in the panel and the roll cards are in chat, so the order of
  events has to be read across two windows.
- Every line has its speaker. Foundry stamps each chat message with who said it. Until 9c6265a
  (2026-11-20, its PC step still owed) a line typed in the panel in the campaign reached the DM with
  no name at all; `send()` now tags it "[As <PC>, played by <player>]" as it always did in the
  sandbox. The panel log still shows a player's line without a name.
- Foundry's own features come with it: a speech bubble over the token of whoever speaks or emotes
  (Dustin's other note asked for exactly this), an NPC's line under that NPC's own name and
  picture, Polyglot languages on NPC and player lines, whispers, scroll-back, chat export.
- Less of our own window to place, resize and keep working; a new player already knows chat.

### What it costs

- A rebuild of the game's main nerve: `panel.js` (50 KB), `bridge.py`, `whispers.js`, the DM's
  guide wherever it says "panel", the tests. Two builds at least, each with its own test in Foundry.
- Chat is busier. The story sits between WFRP4e's roll cards and can be pushed up by a burst of them.
- Table talk needs a marker (`/ooc`), or a typed aside costs a DM turn.
- The chat log lives in the world and grows by a few hundred messages a night. Foundry's own
  "Clear Chat Log" is the tidy-up, by Dustin's hand; no build deletes chat.
- What the panel gives at a glance has to be rebuilt elsewhere: the busy line, Roll buttons,
  Replay, Hush, Begin, New session, the GM switches.

## What is there today (read from the code, main 73f3f5b)

- `dm-kit/panel/bridge.py` keeps Claude Code running as the DM. A reply is cut into "beats"
  (`beats.py`: a paragraph or an NPC line each), stored in the panel history, and every beat is
  voiced into `Data\malus-narrator\<clip>-b<n>.mp3` (`voice.py --render-beats`).
- `malus-narrator/panel.js`: every login polls the bridge's `/state` every 1.5 s (a player's own
  computer cannot reach 127.0.0.1:30777, so its calls ride Foundry's socket to the Gamemaster
  window, which answers). A new reply opens the dialogue box (`vnStart`), one beat per page.
- The voice is ONE stream for the table: `voice.py` writes `Data\malus-narrator\latest.json` (the
  newest clip only), `narrator.js` in the table GM's window reads it on a 1-second timer and plays
  it for every login (`AudioHelper.play(clip, true)`), after telling every login to stop the line
  that was playing.
- Chat is already wired both ways: `panel.js` `initChatBridge` forwards every plain chat line to the
  bridge as `[OOC chat] <user> as <speaker>: ...` (`/say`, kind `chat`), and posts the DM's
  `> (OOC)` lines back as chat messages from "The DM (OOC)". `whispers.js` delivers a
  `[whisper <PC>]` block as a Foundry chat whisper, a private dialogue box and a clip played on
  that player's computer alone, and forwards `/w gm` lines to the DM.
- `combat.js` already plays its turn clips "one clip after another, on this client only".
- The DM's guide (`dm-kit/CLAUDE.md`): "Out-of-character chat" (chat is OOC, the panel is in
  character), "Your voice" ("Talk in beats, like a visual novel ... roughly 80 to 150 words in
  all ... Give one moment and stop; don't summarise a whole scene"), "Private whispers", "Narrator
  voice", and "Using Foundry" ("NPC speech: `send-chat-message` with speakerToken ...").

## What was found

### The voice (certain, from the code)

- **One voice, three page-turners.** Each player's dialogue box asks the bridge to play the page
  that player just turned to (`panel.js` `vnNext` -> `/play-beat`). The bridge plays it on the one
  shared stream, and the first thing that does is cut off what is playing, for everyone
  (`voice.replay` -> `stop_speaking`; `narrator.js` emits `{stop: true}` to all). So the fastest
  reader cuts the narrator off for the others, and a slower reader's click then plays the same page
  again for all. **Skip** calls `/stop-voice`, which silences the table. "Say this page again"
  replays for all. This is Dustin's "if one person skips it, it skips it for everyone", exactly. It
  was right for one player and was never changed when the table grew.
- **One switch for the whole table.** The bridge holds a single `story_box` flag and takes it from
  whoever typed last (`/say` body). Whether a reply is voiced page by page or in one go depends on
  the last sender's own setting.
- **The second half of a reply waits for a click.** When the DM writes a story beat and then calls
  tools, the beat is shown early and the rest arrives later marked `follows`; that rest is voiced
  only when some player's box reaches it. With every box closed or off, nobody asks, and it is
  never spoken.

### The voice (likely; not proved for last night)

- **A covered Gamemaster window is slow.** The clip reaches Foundry through a timer in the
  Gamemaster window. Dustin plays in Chrome on top of the Foundry app, and a covered or minimised
  window's timers are slowed (recorded twice already: whispers "up to ~1 min", and the bridge's
  `TABLE_ALIVE_SECONDS = 150` comment). `latest.json` holds only the newest clip, so a clip that is
  late is replaced before it plays: lost, not delayed.
- **A fresh window is silent until its first click** (the browser's rule). Nothing on a player's
  screen says so.
- A refused ElevenLabs key (the 401 on 2026-11-20) makes every clip try ElevenLabs first and then
  fall back to the free voice: a short delay per clip, not a failure.
- To prove which of these happened on a given night: `panel\logs\bridge.log` and
  `%TEMP%\malus-voice\voice.log` on the PC.

### The dialogue box

- It is the cause of the voice trouble above, since the voice follows page turns.
- It is why the DM writes in snippets: the guide's "Talk in beats" rule exists to fit its pages.
- Each player is on their own page, so the table is never looking at the same sentence. A player
  who types an answer mid-reply has the rest dumped into the log unread.

### The DM presumes the players know what they see (causes found in its guide; transcript not read yet)

- **The snippet limit.** "2 to 5 short paragraphs of 1 or 2 sentences ... roughly 80 to 150 words in
  all ... Give one moment and stop; don't summarise a whole scene." A new place cannot be set in
  that budget beside an NPC's line and a question.
- **No rule says a new place must be described.** "Scenes" gives good general advice (two or three
  senses, give freely what a PC would plainly see) but nothing fires at the moments that need it:
  a new map, a fight starting, a time jump, a player joining late.
- **The order of work hides the place.** On a scene change the DM is told to write the story beat
  and a question first, then call the tools, and never to describe a map before the tool has
  answered. The description of the new place falls between the two halves.
- **It knows far more than it has said.** Tool answers list every room and token, the digest tells
  it who walked where, NPC cards and its own whispers are in its head. Nothing asks it to tell
  what it knows apart from what the whole table has been told. What one PC earns goes to that PC in
  a whisper (Dustin's rule, 2026-11-18), and the DM can then talk as if all three heard it.
- **Delivery.** With the dialogue box, part of what the DM did say was cut off, skipped or left on
  a page a player never reached.
- **Names.** In the campaign the DM was not told who typed a line (above; fixed at 9c6265a). In
  the sandbox, where that night was played, it was.
- The long single conversation (about 80K tokens at the start of the hour, about 290K at its end)
  is the other thread's ground: "Cut the DM's usage with fresh conversations".

Still to do: read `J:\warhammer fantasy roleplay\Malus DM\panel\state-tutorial.json` (the DM's own
words for the night) and match these causes to real replies before round 2.

## Proposed design (recommended answers; not decided)

### Build 1: the DM speaks in chat, and each listener plays the voice

- **A reply becomes chat messages**, made by the table GM's window. Narration is one message from
  "The DM" ("The DM (Sandbox)" in the sandbox). Each tagged NPC line (`{Otto} "..."`) is its own
  message spoken by that NPC: by its token when a token of that name (or cast alias) is on the
  players' scene, which gives Foundry's portrait and speech bubble, else under the name alone.
  `> ` lines sit small under the paragraph they belong to. Machine lines (`> Combat:`, `> Table:`,
  and the usage thread's coming `> Fight:`, `> Attack:`, `> Damage:` and `[fight brief]` blocks)
  are never shown, as now. `> (OOC)` answers and whisper blocks keep their present routes.
  Messages carry `flags.world.malusDM` (mode, reply index, part, clip names) so nothing forwards
  them back to the DM. Text is posted at once; it never waits for the voice.
- **No timer in the Gamemaster window may stand between the DM and the table.** A reply reaches
  every login's chat within 2 seconds with the Gamemaster window covered or minimised. Suggested
  way: the window holds one open connection to the bridge (server-sent events, `GET /events`) for
  new replies, clip-ready and busy status; other logins learn through Foundry's own
  `createChatMessage`. The `/state` poll stays as the fallback.
- **Voice per listener.** New code on every login: when a DM message arrives, play its clips in
  order from `malus-narrator/<clip>.mp3` on this computer only (`AudioHelper.play(..., false)`),
  from its own queue, to the end, with no click. A clip not rendered yet is waited for (up to 30 s),
  then skipped. A newer reply takes over at the end of the clip that is playing. Controls on each
  player's own computer: Hush (stop and drop my queue), a small play button on any DM message
  (hear it again, mine only), "DM voice: on/off". The Gamemaster login also has "Hush for
  everyone". Never plays on the Claude login, nor in the Gamemaster window while its PC's player is
  on their own login on that PC (`party.js` `gmPCPlayerOnline`, as today). A whisper's clip plays
  only for its recipients.
- **A silent window says so.** While `game.audio.locked`, a plain banner: "Click anywhere to hear
  the DM". On the click, clips older than 20 seconds are dropped, not played late. Each login
  tells the Gamemaster window whether its sound is on, so the DM strip (and Check Malus) can show
  "Sable: sound is waiting for a click".
- **The dialogue box goes**, the private one in `whispers.js` too. `story_box`, `/play-beat`, the
  page-driven `/stop-voice` and the `follows` wait go with it. The early beat stays: it is simply
  posted first.
- `latest.json` and `narrator.js`'s tick stay only for what is not a DM reply (the pre-session
  check's test line, the Stop hook when the DM is run in a terminal), or are re-pointed; the
  builder lists every caller (`voice.replay`, `voice.launch`, `foundry_publish`) and says which.
- The panel still takes typing in Build 1, and its log may stay until Build 2.
- DM guide: the "Talk in beats" bullet loses the pages and the dialogue box (short paragraphs
  stay, for the voice); "NPC speech: `send-chat-message` ..." goes (a tagged line now does it);
  "Private whispers" and "Before each session" lose the story box. SANDBOX.md's opening the same.

### Build 2: players type in chat; rolls on the chat message; the panel becomes a strip

- **A plain line typed in chat by a player who plays a PC is that character speaking or acting**,
  and goes to the DM at once as `<PC> (<player>): <text>`, in the campaign and the sandbox alike
  (the sandbox copy's name there). `/me` is an action and goes the same way. `/ooc` is table talk:
  held for the digest, unless it is a question for the DM (today's screen, unchanged). `/w gm` is
  private (today's route). `/rules`, `/bug`, `/map` stay. `/begin` and `/new` join them.
  The routing is read from what was typed (the `chatMessage` hook), not from Foundry's message
  style, because Foundry sends a line out of character whenever the PC has no token on the scene.
  The module stamps such a line with the PC as speaker.
- On the Gamemaster login a plain line is the PC named in "PC played from the GM login",
  whatever token is selected.
- A line sent in a Polyglot language tells the DM which language it was.
- **Lines that arrive while the DM is busy go to it together**, in one turn, named, in order:
  player lines, roll results and fight results. A private whisper stays a turn of its own, so its
  answer stays private. Alert and quiet turns are unchanged. (Agreed with the usage thread, which
  counts on it.)
- **The gold Roll button moves onto the DM's chat message**, for the player it names, using
  `malus-narrator/offers.js` from the thread "Add ready checks and emotes, fix roll claiming"
  (who an offer is for). World rolls (`> Roll for <PC>:`) the same.
- **The panel becomes a strip**: the busy line ("The DM is thinking..."), Begin, New session, Hush,
  Replay last, and on the Gamemaster login Alerts, Scribe, "Hush for everyone" and who has sound.
  No log, no typing box, no quick-roll row (the sheet does that; a sheet roll already reaches the DM).
- **A way back.** One Malus Narrator setting, "Play through: chat / the old panel", until a real
  session has run on chat. Then a later commit removes the old path.
- DM guide: "Out-of-character chat" is rewritten for the new rule; every "in the panel" under
  "Rules: how we resolve things", "Combat", "Private whispers" and "Table care" is brought in line.

### Build 3 (round 2 decides it): the DM says what the players see

Candidates, to be settled after the transcript is read:

- A "set the scene" rule that fires on named moments (a new place or map, a fight starting, a time
  jump, a player joining or coming back): where we are, what is in view, who is here and what they
  are doing, the ways out, what presses. Then the question.
- The bridge marks those moments in the prompt, so the rule does not rest on memory: "[The players
  are now on <scene> and have not been told what they see]".
- A reply that sets a scene may run long; an ordinary one stays short.
- In a fight, one line of where things stand at the start of each PC's turn.
- A player command (`/look`) that asks for what their own character sees from where its token
  stands.
- What only one PC was told stays marked as such for the DM.

## Questions

### Round 1 (asked 2026-11-20, not answered)

1. Where does the DM tell the story? Recommended: Foundry's normal chat, narration from "The DM",
   each NPC line under that NPC's name and picture with a speech bubble over their token.
2. How do players talk to the DM? Recommended: type in normal chat; a plain line is your character,
   `/me` an action, `/ooc` table talk, `/w gm` private.
3. What becomes of the panel? Recommended: a small strip (busy line, Begin, New session, Hush, the
   GM switches); the Roll button moves onto the DM's chat message.
4. The dialogue box? Recommended: removed, the private one too.
5. The voice? Recommended: each player's own computer plays it; Hush, skip and replay touch only
   the player who pressed them; "Hush for everyone" on the Gamemaster login only.
6. Build order? Recommended: two steps, each tested in Foundry before the next, with the old panel
   one switch away until a real session has run on chat.

### Round 2 (not asked yet)

How the DM describes what the players see (Build 3), and what a newer reply does to a voice that is
still reading the older one.

## Other threads (agreed 2026-11-20)

- **"Add ready checks and emotes, fix roll claiming"** (brief `ready-check-bubbles-rolls.md`): owns
  the roll-offer logic and the ready check. `malus-narrator/offers.js` (9c6265a) has no DOM and no
  Foundry globals: `claim(offer, paragraph, pcNames)` and `offerFor(offer, actorName)` say whether a
  PC may roll an offer, `markRolled(offers, rollText)` clears only the roller's share. The chat
  card of Build 2 calls them unchanged. It also took the missing name on campaign lines (9c6265a).
  Its speech bubbles for what a player types are on hold until Q2 is answered, and then hang off
  the chat message, not `send()`. Its ready check is a dialog of its own, never inside the panel.
- **"Cut the DM's usage with fresh conversations"** (briefs `dm-fresh-conversations.md`,
  `fights-by-code.md`, `haiku-fights-and-help.md`): owns the conversation (resume, refresh, the
  first-prompt blocks, the model, a Haiku fight desk). Its turn kinds "handover" and "startup"
  never reach `_deliver`; a refresh keeps `state["history"]` unbroken; the fight desk's replies go
  out through the same `_deliver`. Its "table help goes to the clerk first" follows this brief's
  door: an out-of-character question goes to the clerk first, an in-character line to the DM.
  Neither thread builds chat routing until Dustin has answered both.
- **"Give NPCs a state and real movement":** no file in common so far.
- **Token art for known characters** (`briefs/token-art-known.md`): an NPC's chat name follows the
  same "what the party believes" rule as its token name. The speaker of an NPC line is the token's
  shown name, never the hidden real one.

## Out of scope

- The DM's conversation, its refresh, its model, fights by code (the usage thread).
- Ready checks, who may claim a roll, NPC movement (their own threads).
- Changing the voices, ElevenLabs, the cast list.
- Slimming the DM's guide (Dustin, 2026-11-19: no).
- Deleting chat messages, or any change to world data beyond the chat messages the game makes.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: `panel.js`, `whispers.js`, `narrator.js`,
  `health.js`, `private.js` (not needed once the log is gone), new files for the chat story, the
  per-listener voice and the strip; `offers.js` is used, not changed.
- `dm-kit/panel/`: `bridge.py` (`_deliver`, `play_beat`, `play_whole`, `replay`, `say`, `_worker`,
  the `/play-beat`, `/stop-voice`, `/replay` routes, a new `/events`), `beats.py` (kept: clips and
  message grouping), `check_malus.py` (the voice test), `README.md`, the unit tests.
- `dm-kit/voice/voice.py` (`render_beats` kept; how many clips are kept, `FOUNDRY_KEEP`, rises).
- `dm-kit/CLAUDE.md` and `dm-kit/sandbox/SANDBOX.md` (the sections named above). Rule Zero, the
  owned-books rule, the whisper rules and the PC-against-PC rules are not changed.
- `tools/test/*.test.mjs`, a new `dm-kit/build-test/dm-in-chat/`.
- No world change file: chat messages are made by the running game, not by a build.

## How to check it worked

Cloud, before each push: the panel unit tests, `node --test tools/test/*.test.mjs` (new tests for
the reply-to-messages split, the per-listener queue and takeover, the typed-line routing, the
merge), `node --check` on each changed script.

PC step, Build 1 (Gamemaster window plus two player logins; the Gamemaster window covered):
- A DM reply is in every login's chat within 2 seconds; an NPC's line is under the NPC's name.
- Each player login hears the whole reply, in order, with no click.
- Hush on one login leaves the other playing. The play button on a message plays on that login only.
- A fresh, unclicked window shows the banner, and after the click plays nothing stale.
- A whisper's clip plays only for its player.
- With "Dustin (Player)" and the Gamemaster window on one PC, the voice is heard once.
- The pre-session check's voice test still passes. A `> Test:` line still gives a working Roll button.

PC step, Build 2:
- A plain chat line from a player login reaches the DM as `<PC> (<player>): ...`, in the campaign
  and in the sandbox; an `/ooc` aside costs no turn; `/me` shows a bubble and reaches the DM;
  `/w gm` stays private.
- Three lines typed while the DM is busy make one turn (`bridge.log`); a whisper makes its own.
- The Roll button on the chat message works for the named PC's player only.
- The strip shows the busy line; the switch back to the old panel works.
- Then one real sitting with the players before the old path is removed.
