# Build brief: the DM tells the story in Foundry's normal chat

Design thread: "Make the DM narrate clearly in normal chat", 2026-11-20 (Fable, xhigh effort).
Build on Opus, in the repo (workflow rule 8), then the PC step.
Status: **READY TO BUILD.** Both rounds are answered by Dustin, 2026-11-20 ("recc" to all six at
09:43 UTC and to all seven at 09:58 UTC). Three builds, each with its own PC step, in this order:
**Build 3** (the DM says what the players see), then **Build 1** (the story in chat, the voice per
listener), then **Build 2** (players type in chat; the panel becomes a strip). The numbers are the
order they were designed in, not the order they are built in. Each PC step needs Foundry open and
no player in the game (its test script logs headless player logins in itself, as
`dm-kit/build-test/common-tongue/test-common-tongue.mjs` does); push a build only when its PC step
can follow at once. Other READY
briefs change the same files (`bridge.py`, `panel.js`): see "Meets another design" before starting.
Spec issue: #25 on the repo.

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

### What the transcript shows (the DM's own words for the night)

Read 2026-11-20 from the PC: `Malus DM\panel\logs\tutorial-2026-11-20_025458.json` (the sandbox
conversation; 239 entries from 01:50 to 02:55 AM Eastern: 96 player lines, 119 DM replies, 18 roll
results) and `panel\logs\bridge.log`. Never in the repo.

- **Nobody was told where they were.** SANDBOX.md has an opening ("The scene ... who stands where"),
  but it fires only on **Begin** or "Let's begin the sandbox". Nobody pressed Begin; the night's
  first line was "play music suitable for this map". The first line of story was an NPC answering
  Lambert at 02:09. Sable had asked in chat at 01:54 "Miri looks around - what does she see?" and
  was told to use the panel. After "reset the sandbox" at 02:54 the opening was not given either.
- **The DM knew the premise; the players did not.** The sandbox start has Ermenrich hired by Gundrik
  at 9 SS owed. Dustin: "hes not a hireling", "we have no hirelings."
- **It spoke in names the party had not learned, to players whose tokens showed no names.** Asked
  "which man?", it answered with lists of names ("Ermenrich ... Wilma Rook ... Halpern Rhedmar ...
  Udo Brenner"). Dustin's "the mysterious man", "the man right in front of us", "the man next to
  me", "no the guy close to me" (02:10:19 to 02:14:01) took four tries to reach Wilma, the token
  beside him. A walk across the yard brought "She is Marta Holz, who passes messages and small
  errands for the smith at the gate": name, trade and employer of someone never met.
- **It is not told who stands near whom.** The DM Helper's `status` has every distance, but the DM
  did not stop to call it on each line, and nothing puts the speaker's surroundings in the prompt.
- **Words before tokens, and words against the map.** The toll-keeper's men were described running
  across the yard (02:39:55), got tokens afterwards ("I described them first and added the tokens a
  moment later, which is the wrong order"), were then stopped by a wall on the map ("They'll lose a
  couple of rounds getting round it"), and were said to be in plain sight while Foundry hid their
  tokens behind that wall ("they dont have tokens", 02:49). "Who are the cousins?" (02:48): the DM
  used a label only one NPC line had ever said.
- **Eight of the 96 player lines asked what could be seen or where someone was** ("Are the guards in
  sight of us?", "where are the guards", "Which direction is the gate?"). Three of them went through
  the Private button, so the answers reached one player only.
- **One reply per line.** 119 replies in 65 minutes, each to one player, 48 of them with no story
  at all. About 37 of the 96 lines were table business typed into the in-character box: music
  ("next music"), Foundry how-to ("how do i target", "how do i check my inv"), rulings ("why am i
  prone"), table management ("give riki control of lambert", "lambert isnt playing", "reset the
  sandbox"). "kick lambert off the table" (take him off the tracker) was read as a kick.
- **Replies did not reach every player (my reading).** Riki asked "Can you speak sir?" after the NPC
  had answered him twice, and "can you say anything?" after Wilma had. The DM took it for a line
  aimed at another PC. Nothing told it, or Dustin, whether a player's box and sound were working.
- **In the fight it lost count.** "Round 3 opens on Miri" twice (02:33, 02:40), then "Round 7"
  (02:45); damage applied twice (the DM and a player's Apply Damage button, 02:39); a dwarf
  "bleeding in the dirt" who was standing. Prone and a thrown weapon were made up for failed rolls
  and PC-against-PC blows waited for permission: both were fixed the same day (the no-prone and
  PC-against-PC rules). The count and the damage are passed to the usage thread's fights-by-code
  brief.
- **Not seen that night:** whisper-only knowledge leaking into the open story. No build for it.
- The DM answered in 2 to 10 seconds. About eight pairs of lines came within four seconds of each
  other; everything else was one line, one reply.
- `bridge.log` does not record `/play-beat` or `/stop-voice`, so the voice fault stays proved by the
  code, not by the log. It does show the local model "unavailable (not enough free video memory)"
  all night (chat went by the question-mark rule) and three "quiet turn (campaign)" while the table
  was in the sandbox; both are passed to the usage thread.

### Why it presumes (causes in its guide and its prompt)

- **The opening rests on a button.** Campaign ("Before each session", step 7) and sandbox ("The
  opening") both set the scene only when a session is formally begun. Nothing fires on arrival at a
  new map, when a fight starts, after a jump in time, or when a player joins late.
- **The snippet limit.** "2 to 5 short paragraphs of 1 or 2 sentences ... roughly 80 to 150 words in
  all ... Give one moment and stop; don't summarise a whole scene." A place cannot be set in that
  budget beside an NPC's line and a question. The rule exists for the dialogue box's pages.
- **The order of work.** "No dead air": write the story beat and a question first, then call the
  tools. So people are spoken of before `cast` has put them anywhere, and a new place is described
  before the map tool has answered.
- **It knows far more than it has said**, and thinks in the names it knows. Tool answers list every
  token by its real name; NPC cards and the sandbox start are in its head. Nothing in the prompt
  says what the players' screens show, or which names the party has learned.
- **Delivery.** With the dialogue box, part of what it did say was cut off, skipped or left on a
  page a player never reached (the voice findings above).
- The long single conversation (about 80K tokens at the start of the hour, about 290K at its end)
  is the other thread's ground: "Cut the DM's usage with fresh conversations".

## The design

All of it is decided (rounds 1 and 2, listed under "Decisions"). Build order (round 2, Q7):
Build 3 first, then 1, then 2. Build 3 is written last below because it was designed last.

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
  then skipped. Replies are read in order, each to its end; nothing is cut off by a newer reply
  (round 2, Q5). "Skip" drops my queue up to the newest reply. When the next reply to be read was
  posted more than 30 seconds ago and a newer one exists, the queue jumps to the newest by itself,
  after the clip that is playing. Controls on each player's own computer: Hush (stop and drop my
  whole queue), Skip, a small play button on any DM message (hear it again, mine only), "DM voice:
  on/off". The Gamemaster login also has "Hush for everyone". Never plays on the Claude login, nor
  in the Gamemaster window while its PC's player is on their own login on that PC (`party.js`
  `gmPCPlayerOnline`, as today). A whisper's clip plays only for its recipients.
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
  private (today's route). A line wholly inside brackets, `(like this)` or `((this))`, is `/ooc`
  (round 2, Q6). `/rules`, `/bug`, `/map` stay. `/begin` and `/new` join them.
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

### Build 3 (built FIRST): the DM says what the players see

Small, and it needs neither Build 1 nor Build 2: it works with today's panel. Generic: it reads
tokens, walls and NPC cards, never a campaign. Built before the others, the scene-setting replies
show in the dialogue box as they are (more pages); the box goes in Build 1. The sender's view is
attached in `panel.js` `send()` now and moves to the chat forwarder in Build 2.

- **Set the scene before you ask (Q1).** A new rule under "Scenes" in the DM's guide. At these
  moments the reply sets the scene first: the session's first story reply; arrival at a new place or
  map; the first reply after a fight has started; after a jump in time of an hour or more; and
  whenever the prompt says one is due. In this order: where the PCs are; what is around them (two or
  three senses); who is in sight, each by what the eye can tell and what they are doing; the ways in
  and out; what the PCs already know that matters here, from the record only (who travels with
  them and on what terms, what they owe, why they are here), never a PC's thought or feeling; the
  most pressing thing last; then one question. Up to about 200 words, outside the 80 to 150 word
  bullet under "Your voice". Not repeated while nothing has changed.
  - On a change of place the first half of the reply is one line of crossing over, with no
    question. The scene is set in the half that follows the map tool's answer (`open`, `make`,
    `switch-scene`), from that answer and the "In view" block, and the question ends that half.
    ("No dead air" and the Scene Maker bullets are brought in line.)
  - SANDBOX.md "The opening" keeps its four parts and adds what the PCs already know from the
    sandbox start (who is hired, who is already known). It no longer waits for Begin (next bullet).
- **The bridge says when one is due.** `bridge.py` keeps, per mode, a "scene not yet told" mark with
  its reason and adds one line to each prompt while the mark stands:
  `[Set the scene first: <reason>. The table has not been told what the characters see here. Table
  business (music, settings, how-to) does not need it: answer that and leave the scene for the
  first line spoken or done in the game.]`
  The mark is cleared when a reply with story in it (not only `> ` lines) has gone out, so a night
  that starts with "play music" keeps it for the first real line. Set by: a session with no
  opening yet (the bridge starting, New session, a sandbox reset, or the conversation older than
  the bridge's `RESUME_HOURS`; Begin still works, and where the usage thread's "startup" turn
  exists that turn is the session's start); the players' scene changing (already in the digest);
  "Combat started" (that turn carries one "In view" block per PC on the scene, unless
  `fights-by-code` is built and its fight brief already gives the positions). A player who logs in
  while a session is running, after 10 minutes or more away (an F5 does not count), sets
  `[<PC> (<player>) has just joined. Give them a private catch-up in a whisper block: where the
  party is, who is here, what has happened since the session began. Three to five lines.]` It rides
  on the next turn; it makes no turn of its own. A conversation refresh sets nothing.
- **"In view", made by code (Q2).** With each player line the DM gets what that PC can see:
  ```
  [In view of Gundrik, from Foundry. Facts, not typed by anyone. North is the top of the map.]
  - Pedlar woman (real name Wilma Rook; a stranger to the party): 3 yd east, at the notice board.
  - Ermenrich Vanweiss (known): 6 yd south.
  - Lambert, a PC: 5 yd west.
  - Out of view: Udo Brenner, 41 yd north-east (wall between); Toll-keeper's cousin x2, 38 yd north
    (wall between); Bandit, 12 yd west (hidden).
  ```
  (The PC steps on 2026-11-21 found the DM describing a man on that line, then his lantern after
  "Unseen by Gundrik (a sound at most)", so the line now reads `- Hidden from Gundrik (yours
  alone): ...`, kept like a stranger's real name, and the guide and the scene mark say who is in
  sight comes from the lines above it; a noise from there is told without who makes it. The fourth
  PC step found the lantern again and the secret door told as a plain door, so the hidden line now
  comes last, after "Ways out in sight"; a secret door sits on it, never among the ways out; a wall
  reads "(no line of sight)", not "(wall between)"; DM Helper `status` and Scene Maker `where` mark
  a token no PC can see "out of every PC's sight"; and a sandbox reset moves the scribe's sandbox
  notes aside, since an earlier run's "a watchman's lantern ... past a wall" was handed back as
  what happened. A tag's name is the story box's speaker, so an unmet carded NPC's tag shows their
  `seen_as` (npc_cards.shown), the voice unchanged.)
  - Source for "in view": the sender's own Foundry client, which knows exactly what that screen
    shows (`token.visible` for every other token, while that player is looking at the scene their
    token is on), attached to the line it sends. From the Gamemaster login (which sees everything),
    and whenever the client sent none, the walls-only test already in `watch.js` (`clearSight`,
    `distYd`, `placeOf`); darkness and carried light stay the DM's to judge there. "Out of view" is
    worked out in the table GM's window, which relays the line anyway: every other token within
    60 yards, marked "(wall between)", "(hidden)" or "(not seen)".
  - The part that turns tokens into lines has no Foundry globals (as `offers.js`), so node tests
    cover it.
  - Nearest first, at most 8 in view and 6 out of view within 60 yards, about 900 characters.
    "Known" is the NPC card's `met`; the first name on a line is the name the token shows the
    players, so it is the description once `token-art-known.md` is built. The example above uses
    sandbox names; the guide's own example stays generic (`<PC>`, "Hooded man"). Left out on the
    travel maps and the GM screen scene; "<PC> has no token on this map" when that is so. A merged
    turn (Build 2) gets one block per PC who has a line in it. A roll result, an alert and a quiet
    turn carry none.
  - The block is the DM's alone, like the digest: never read out, quoted or shown. It may hold a
    stranger's real name and a hidden token; neither is given away (the rules below).
  - Guide rules that use it: a player who points without a name ("the man in front of me") means
    the nearest person in that PC's view; two about equally near are asked about by looks and
    direction, never by a name. Never say a PC sees someone listed out of view or hidden: say what
    is heard. Where someone stands is read from the block, not remembered.
- **`/look` (Q2).** A chat command like `/map`: the player's own client lists what their token has
  in view (shown names, distance, direction, doors, the named ways out) in a card only they see.
  No model, no DM turn, nothing sent to the DM. Never a hidden token, never a real name the token
  does not show, never anyone out of view.
- **Strangers by what the eye can tell (Q3).** Guide ("Scenes", "NPC cards"): until an NPC is known
  to the party (the card's `met: true`, the same moment as in `token-art-known.md`), the DM calls
  them by a description, the one on their token once that build is in, in the story and on `> `
  lines alike. No name, trade, employer or history the PCs have not learned. Asking "which one?"
  lists people by looks and direction. A name learned in play sets `met: true` in that reply.
- **New arrivals: token first (Q4).** Guide ("No dead air", "Words and map agree"): the one case
  where tools come before words. Someone who enters a scene with a map up is `cast` first, at a way
  in that `where` lists, and the words are written from the tool's answer. If no PC can see them
  yet, the words say what is heard.
- Handed to "Cut the DM's usage with fresh conversations" (`fights-by-code.md`), not built here: the
  round count and where things stand in a fight come from the tracker, and damage is applied once.
- The guide's section headings stay as they are: the usage thread's fight desk cuts the guide by
  heading. New rules go inside the sections named above. Nothing is slimmed (Dustin, 2026-11-19).

## Decisions (Dustin, 2026-11-20; do not re-ask)

### Round 1: DECIDED (Dustin, 2026-11-20 09:43 UTC, "recc" to all six; do not re-ask)

1. The DM tells the story in Foundry's normal chat: narration from "The DM", each NPC line under
   that NPC's name and picture with a speech bubble over their token.
2. Players type in normal chat: a plain line is your character, `/me` an action, `/ooc` table talk,
   `/w gm` private.
3. The panel becomes a small strip (busy line, Begin, New session, Hush, the GM switches); the Roll
   button moves onto the DM's chat message.
4. The dialogue box is removed, the private one too.
5. Each player's own computer plays the voice; Hush, skip and replay touch only the player who
   pressed them; "Hush for everyone" on the Gamemaster login only.
6. Two steps (Builds 1 and 2), each tested in Foundry before the next, with the old panel one switch
   away until a real session has run on chat.

### Round 2: DECIDED (Dustin, 2026-11-20 09:58 UTC, "recc" to all seven; do not re-ask)

1. **Setting the scene.** When a session begins, when the party arrives somewhere new and when a
   fight starts, the DM first says where the characters are, what is around them, who is in sight
   and what they are doing, the ways out, and what the characters already know (who travels with
   them, what they owe). Then it asks what they do. Foundry tells it when one is due. These replies
   may run to about 200 words; ordinary ones stay short. A player who logs in later gets a short
   private catch-up.
2. **What a character can see comes from Foundry.** With every line a player types, the DM is
   handed a short list made by code: who and what that character can see from where the token
   stands, nearest first, with distance and direction, and who is out of sight behind a wall. "The
   man in front of me" is the nearest person in view, and the DM cannot say a player sees someone
   their screen hides. `/look` shows a player the same list for their own character, at once and
   at no cost.
3. **Strangers.** Until the party learns a name, the DM calls a person by the description on their
   token, in the story and in its out-of-character lines, and never gives away a stranger's name
   or trade.
4. **New arrivals.** Anyone who comes into a scene gets a token at a real way in first; the words
   that show them follow.
5. **The voice when replies come fast.** It reads every reply in order and to the end. A player's
   own Skip jumps that player to the newest reply. A voice more than half a minute behind the chat
   skips ahead by itself; everything stays in chat with a play button.
6. **Brackets.** A line typed wholly in (brackets) counts as `/ooc`.
7. **Order.** Build 3 first, then Build 1, then Build 2.

## Meets another design (agreed with the threads, 2026-11-20)

- **"Add ready checks and emotes, fix roll claiming"** (brief `ready-check-bubbles-rolls.md`): owns
  the roll-offer logic and the ready check. `malus-narrator/offers.js` (9c6265a) has no DOM and no
  Foundry globals: `claim(offer, paragraph, pcNames)` and `offerFor(offer, actorName)` say whether a
  PC may roll an offer, `markRolled(offers, rollText)` clears only the roller's share. The chat
  card of Build 2 calls them unchanged. It also took the missing name on campaign lines (9c6265a).
  Its speech bubbles for what a player types hang off the chat message (Q2 is decided), not
  `send()`. Its ready check is a dialog of its own, never inside the panel.
  - `bubbles.js` (2572db9) hooks `createChatMessage`: an in-character or emote line from a PC
    actor that names no token gets Foundry's bubble over that PC's token (a short line at the foot
    of the screen when the PC has no token there), and every bubble is cut to 150 characters. It
    skips whispers, rolls and the Claude login. So Build 2 stamps a player's line with the PC as
    speaker and leaves the bubble to it. The DM's narration has no actor, so it gets none; an NPC
    line spoken by a token gets Foundry's own bubble, cut to 150 characters.
  - `ready.js` (503b911) takes the bridge's state from `Hooks.callAll("malusState", st)`, fired by
    the poll in `panel.js`. Builds 1 and 2 keep that hook firing with every state they receive,
    from the push channel as well as the poll, after the panel is a strip.
- **"Cut the DM's usage with fresh conversations"** (briefs `dm-fresh-conversations.md`,
  `fights-by-code.md`, `haiku-fights-and-help.md`): owns the conversation (resume, refresh, the
  first-prompt blocks, the model, a Haiku fight desk). Its turn kinds "handover" and "startup"
  never reach `_deliver`; a refresh keeps `state["history"]` unbroken; the fight desk's replies go
  out through the same `_deliver`. All three of its briefs are READY TO BUILD (Dustin: "recc" to
  all twelve, 2026-11-20). The door for its decision 11 now stands (round 1, Q2): `/ooc` is the
  out-of-character door, so its clerk-first step sits on the `/ooc` screen; a plain line and `/me`
  go to the DM. Its builds and these all change `bridge.py` and `panel.js`, so they run one after
  another, in the order the coordinator sets. Passed to it from the transcript: the round count,
  the double damage, the quiet campaign turns during sandbox play, the local model off all night.
- **"Give Haiku the DM's small jobs and gatekeeping"** (`haiku-small-jobs.md`, build 4 of the
  usage work, and `haiku-gatekeeper.md`, build 5; both READY, 2026-11-20): they come after these
  builds or between them, never beside them (`say()`, `panel.js`).
  - Small jobs hang one Haiku read off the end of a delivered reply (`_deliver`, wherever Build 1
    leaves it): the music mood and a stranger becoming known (`meet`). Build 3's rule that the DM
    sets `met: true` when a name is learned stays; setting it twice does no harm.
  - The gatekeeper sorts each typed line in `say()` by what it is, before the merge of queued
    lines, and takes the doors of round 1 as decided. What this brief asks of it: a line typed as
    `/ooc` or in (brackets) is never story and never an action in the game; a `/w gm` line is
    answered in private; the "In view" block and the scene mark ride only on lines that reach the
    DM. A helper's answer in chat ("Table help", "Rules clerk") is a small message styled like a
    `> ` line under an alias, flagged `flags.world.malusDM` with `kind: "help"`, so nothing
    forwards it and the voice queue of Build 1 never reads it; an answer to a private line is a
    whisper to the asker.
- **"Give NPCs a state and real movement"** (spec #24): no file in common so far. Build 3 only
  asks that someone new has a token before the words; how an NPC then moves is that design's.
- **Token art for known characters** (`briefs/token-art-known.md`, READY, not built): an NPC's chat
  name follows the same "what the party believes" rule as its token name. The speaker of an NPC
  line is the token's shown name, never the hidden real one. Build 3's "known" is the same switch
  (the card's `met`), and its descriptions are that build's token names once it is in; until then
  the DM describes a stranger in its own words.
- **DM Helper awareness** (`briefs/dm-helper-awareness.md`, built): the "In view" block sits beside
  its digest in the prompt and reuses `watch.js`.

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
- Build 3: `bridge.py` (`_compose`, `_context`, the `/say` body, the scene mark), `watch.js` (the
  walls-only view), `panel.js` `send()` (attach the sender's view) and later the chat forwarder of
  Build 2, a new `look.js` (`/look`), `npc_cards.py` (which tokens are known), the guide ("Scenes",
  "Your voice", "No dead air", "Places on the fly", "NPC cards", "DM Helper: eyes on the table"),
  `SANDBOX.md` ("The opening").
- `tools/test/*.test.mjs`, a new `dm-kit/build-test/dm-in-chat/`.
- No world change file: chat messages are made by the running game, not by a build.

## How to check it worked

Cloud, before each push: the panel unit tests (new: the scene mark set and cleared, the "In view"
block in the prompt, the late-joiner line), `node --test tools/test/*.test.mjs` (new: tokens to
"In view" lines, the `/look` card, the reply-to-messages split, the per-listener queue with Skip
and the 30-second catch-up, the typed-line routing with brackets, the merge), `node --check` on
each changed script.

Every PC step: a script under `dm-kit/build-test/dm-in-chat/`, run with the hidden Claude login
and headless player logins (as `build-test/common-tongue` does), no player in the game, on a
sandbox scene. A headless page cannot hear, so the voice checks read which clips the page started
and in what order. The script puts back what it changed.

PC step, Build 3 (built first; two player logins on a sandbox map with a wall between two groups
of tokens):
- With no Begin pressed, the first player line gets the scene set before anything else: the place,
  who is in sight by looks, the ways out, what the PCs already know.
- `bridge.log` shows the "In view" block on a player turn; a token behind a wall is under "Out of
  view" and the DM's reply does not say the PC sees it.
- "I talk to the man next to me" is answered by the nearest NPC in that PC's view, first time.
- A stranger is not named in the reply; after the PC asks the name, the card is `met: true`.
- Someone the DM brings in has a token before the words that show them.
- `/look` on a player login shows that player's view only, with no real name of a stranger, and
  makes no DM turn. A player who logs in mid-session gets a private catch-up on the next turn.
- These checks make a handful of real sandbox DM turns (Dustin's Claude usage): keep them to the
  lines above.

PC step, Build 1 (two player logins; the Gamemaster window covered or minimised):
- A DM reply is in every login's chat within 2 seconds; an NPC's line is under the NPC's name.
- Each player login hears the whole reply, in order, with no click.
- Hush on one login leaves the other playing. The play button on a message plays on that login only.
- Three replies sent quickly are read in order, each to its end; Skip on one login jumps that login
  to the newest.
- A fresh, unclicked window shows the banner, and after the click plays nothing stale.
- A whisper's clip plays only for its player.
- With "Dustin (Player)" and the Gamemaster window on one PC, the voice is heard once.
- The pre-session check's voice test still passes. A `> Test:` line still gives a working Roll button.

PC step, Build 2:
- A plain chat line from a player login reaches the DM as `<PC> (<player>): ...`, in the campaign
  and in the sandbox; an `/ooc` aside costs no turn, nor does a line in (brackets); `/me` shows a
  bubble and reaches the DM; `/w gm` stays private.
- Three lines typed while the DM is busy make one turn (`bridge.log`); a whisper makes its own.
- The Roll button on the chat message works for the named PC's player only.
- The strip shows the busy line; the switch back to the old panel works.
- Then one real sitting with the players before the old path is removed.
