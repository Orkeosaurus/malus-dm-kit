# Brief: the session opening (a spoken "Previously...")

Status: READY TO BUILD. Dustin answered "recc" to all six questions on 2026-11-20, 5:34 AM ET, so
every recommended answer under "Decisions" is his decision: do not re-ask. Spec issue: #27.
Thread: "Add a 'previously on' session recap" (design, Fable, 2026-11-20).
Asked by Dustin 2026-11-20: the coordinator offered five ideas, the first being "after each game,
the DM posts a short 'previously on' in its own voice for the next session"; he answered "work on
1 and 2". Idea 2 is the thread "Give players handouts from the DM" (`briefs/handouts.md`).
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5 and 8).

## Goal

Every session after the first opens the way an episode does. Everyone presses Ready, a title card
comes up, the narrator's voice says "Previously..." for about half a minute with the words on
screen, the table's opening theme plays under it if it has one, and then the DM asks one player
one question and sets the scene. The opening costs no DM turn. Generic: nothing in the code knows
a campaign, a place, a PC or a player.

## What is already there (so nothing is built twice)

- **Session recaps are built** (`briefs/dm-table-extras.md`, tested in Foundry 2026-11-18). After
  each session the DM writes `handouts/recap-<date>.json`: an in-world page, a broadsheet or a
  chronicle, 150 to 300 words with "Loose ends", shared with everyone in Journal > Recaps. At the
  next session's start the DM sets `"show": true` and the page pops open on every screen (DM
  guide, "Session recaps" and "Before each session" step 7).
- **Nothing is spoken.** After the page pops open the DM asks one named player to say where things
  stand, adds one fact they missed, asks one question and gives three lines of where things stand
  now. The rulebook's own advice is a short "Previously on WFRP..." (Core p. 260).
- **No real session has been played yet** (2026-11-20). `dm-kit/handouts/` holds no recap and the
  campaign log's "Session log" is empty, so no recap has ever been written or shown in play.
- **The pieces this build joins up all exist:** the ready check with the reason "the session
  starts" (`panel/ready.py`, PC-passed 2026-11-20); the title card (DM Tools `card`, Scene
  Transitions); the narrator's voice; the score's layer 1 with its dip under the voice
  (`score.js`, PC-passed 2026-11-20); the scene "GM Screen (player side)" that is up before a
  session starts.
- **Who writes player-facing story is decided.** Recaps stay the DM's (Dustin, 2026-11-20,
  `haiku-small-jobs.md` round 1, answer 4). The scribe's notes and story-so-far are GM-only and
  may check a recap, never be its text (local model decision L4, 2026-11-17). So the coordinator's
  "the scribe already has the notes for it" stays as it is today: the DM reads tonight's scribe
  notes before it writes the log and the recap; no helper model writes any of this.

## Decisions

Dustin, 2026-11-20, 5:34 AM ET: "recc" to all six.

1. **A spoken "Previously...".** When the DM writes the recap page at the end of a night it also
   writes a short version to be read aloud: 60 to 90 words, about 30 to 40 seconds, in the
   narrator's plain voice. (Not chosen: reading the whole page aloud, about two minutes, and a
   broadsheet may slant.)
2. **Code plays it, not the DM.** When the session-start ready check closes, the bridge shows a
   title card, then the narrator speaks the text and the words show on screen. No DM turn is
   spent. The DM is told what was said and carries straight on.
3. **The recap page stops popping open at session start.** It is in Journal > Recaps from the
   minute the last session ends, and the opening names it. Nothing covers the screen while the
   narrator speaks. This replaces the 2026-11-18 behaviour (table extras Q1's "opens for
   everyone"); every player still gets the page, absent ones too.
4. **The DM stops asking a player to retell last session.** After the spoken opening it asks one
   named player one question about the thread that matters tonight, then sets the scene. The full
   go-round stays for gaps of three weeks or more (`procedures/where-we-stand.md`).
5. **An opening theme.** One piece of Dustin's own music plays under the title card and the
   "Previously...", the same every session, and fades out when the narrator finishes. The slot is
   silent until he names a track or gives a link.
6. **Nothing leaves the PC in this build.** No post to Discord or anywhere else between sessions.
   It can be added later as its own small build.

Settled earlier, not asked:

- The DM (Sonnet) writes the spoken text, in the same step and the same file as the recap page:
  no new model call, no helper model.
- The spoken text follows every recap rule: only what the whole party saw, no GM-only truth, no
  hints, no new facts, and Rule Zero (a PC appears in the third person, doing and saying only what
  its player had it do and say; no invented quote, thought, feeling or motive).
- No opening for the tutorial. The sandbox can play one, from its own files, for testing.
- The spoken text is never a record. `campaign-log.md` wins; the text is not read back by the DM
  for anything but the block that tells it what the table just heard.
- `bridge.py` and `dm-kit/CLAUDE.md` are shared files: one build at a time.

## Design

### 1. The recap file gains one field

`handouts/recap-<date>.json` (sandbox: `sandbox/handouts/recap-<date>.json`) gets `"previously"`:
the text the narrator reads at the start of the next session. `"show"` stays `false` for good.

    { "title": "Session 3: Ashes at the mill", "for": ["all"], "folder": "Recaps", "show": false,
      "style": "chronicle", "dateline": "...", "text": "...",
      "previously": "Previously. The party reached the mill at dusk and found it burned..." }

Rules for the text, which go in the DM guide's "Session recaps" (section 4):

- 60 to 90 words. It starts with the word "Previously". Past tense, plain narrator, no in-world
  author: it is accurate even when the page is a slanted broadsheet.
- Two to four things that happened, in order, then where the party stood when play stopped and
  the question left hanging there.
- Everything the recap may not hold, it may not hold. People the party has not learned the name
  of are called by what they look like.
- One voice: no `{Name}` speech tags, no `> ` lines, no whisper blocks, no dice, numbers of
  Wounds or rule words.

`handouts.js` and `_list_handouts` do not change: the field rides along unread by Foundry.

### 2. The bridge plays it (new `dm-kit/panel/opening.py`, pure logic; used by `bridge.py`)

Settings in `panel/opening-config.json`, read on each use like `watch-config.json`:

    {"on": true, "card_seconds": 5, "max_words": 120, "hold_seconds": 75}

- **When.** A ready check closes (`done` or `anyway` in `_ready_events`), it is not a build test,
  and its reason is the session's start (`ready.py` gains `is_session_start(reason)`: the words
  "session" and "start" in the reason, any case; the DM's line is
  `> Table: ready check: the session starts`). Nothing else ever plays the opening: not Begin, not
  New session, not a conversation refresh or its `startup` turn (`dm-fresh-conversations.md`).
- **Which.** `opening.pick(handout_dir, played)`: the newest `recap-*.json` of this mode (by the
  date in its name) whose `previously` is a string of 20 to `max_words` words after cleaning. A
  file that fails to parse, or has no usable text, is skipped and logged. Returns nothing when the
  newest usable recap is the one already played (`state["opening_played"]`), so a second ready
  check the same night plays nothing. Each mode reads only its own handouts folder.
- **The card.** From the title "Session <N>: <words>": big line "Session <N+1>", small line
  "Previously: <words>". A title that does not parse: big line "Previously", small line the title.
- **The sequence.** The bridge (a) records `opening_played` and puts
  `"opening": {id, card: {title, text, seconds}, theme: true}` in `/state`; (b) after
  `card_seconds` delivers the text as one entry in the table's log, shown and voiced in the
  narrator's voice as ONE clip read to its end (not paged through the dialogue box), with a last
  `> ` line that is shown and not spoken: `> The full account is in the Journal under Recaps:
  "<title>".`; (c) removes `opening` from `/state` when the clip has ended (its length when
  known, else words / 2.5 seconds), which is the theme's sign to fade.
- **The DM is told.** The ready check's "everyone is ready" prompt goes to the DM at once, with
  one block added:
  `[The opening has just played to the table: a title card, then the narrator reading this, word
  for word: "<text>" The table has heard it. Do not recap again.]`
  The DM works while the narrator speaks. Its reply is not delivered until the clip has ended or
  `hold_seconds` have passed, so the two voices never overlap.
- **Nothing to play** (first session, no recap, no usable text, `"on": false`): nothing is shown or
  spoken and the prompt is today's, unchanged. The DM guide covers that case (section 4).
- The opening's entry is flagged (`opening: true`). It does not count as a DM reply anywhere a
  reply is counted: it never clears the "scene not yet told" mark of `dm-in-chat.md` Build 3, is
  never the "last DM reply" for a quiet nudge or a refresh seam, and goes to the scribe's feed
  marked as the opening, not as tonight's story.
- `POST /opening {mode, id?}` plays it now, whether or not it was played before (the newest
  recap, or the one named). For the PC test and for Dustin through Claude. No panel button.
- Voice off or down: the card and the words still show. Hush stops the clip as it stops any other.

### 3. The table's side (new `malus-narrator/opening.js`, loaded by `narrator.js`)

- Listens on the `malusState` hook (as `ready.js` does). When `opening` appears with a new id, the
  table GM's window (the same "active GM" rule the voice uses) shows the title card for everyone
  with the Scene Transitions call the DM Tools macro's `card` uses, and starts the opening theme.
  When `opening` goes away it fades the theme out over about 3 seconds. Once per id, also across
  an F5.
- **The opening theme** is data: `music-library.json` gets a top-level
  `"opening": {"title": "", "when": "under the title card and the spoken opening", "volume": 28,
  "tracks": []}`. Empty tracks mean silence and no error. It plays on layer 1 through the score,
  at the level of a story cue: music Dustin asked for and a character theme win over it (then it
  simply does not start); an arrival cue never replaces it. It ends only by the fade above, or
  when a fight starts. The dip under the narrator's voice is the score's own and needs no change.
  A theme track never plays in a cue, and the opening's track is treated the same way.
- **Naming the track:** Dustin names a track from his playlist or gives a link in any thread; a
  cloud thread puts it in `music-library.json` and the PC step deploys it. Setting it in play
  waits for the music's upkeep build (`music-fit.md` Build 2).

### 4. What the DM is told (`dm-kit/CLAUDE.md`; keep the guide no longer than it is)

- **"After each session"**, last step: the recap file also gets its `"previously"` text.
- **"Session recaps":** the page is no longer opened at the start of a session (`"show"` stays
  `false`; drop "At the next session's start you set `"show": true`"). One new bullet, "The spoken
  opening", with the rules of section 1 and one sentence on what the bridge does with it.
- **The numbering fix (rides along).** Today N is "the number of entries in the campaign log's
  Session log", which breaks once old sessions move out of the log (`campaign-memory-reading.md`,
  decision 5; listed as not fixed in `campaign-memory-design.md`). New rule: N is one more than
  the number in the newest recap's title; with no recap yet, the number of entries in the Session
  log.
- **"Before each session", step 7** becomes, in substance: when you are ready to open, send
  `> Table: ready check: the session starts` and wait. When the check closes, the prompt says
  whether the opening played. If it did, do not recap: ask one named player one question about
  the thread that matters tonight, then open the scene (the place, the hour, what is ticking for
  each PC). If it did not, give three lines of where things stand yourself first. The lines about
  setting `"show": true` and asking a player to retell go. "If the last session has no recap (it
  ended in a crash), write it now" moves to step 1, where the missed write-up is already caught,
  so the recap and its spoken text exist before the ready check.
- **"The table with no map":** "before the recap at the session's start" becomes "before the
  opening at the session's start".
- `procedures/where-we-stand.md`: step 1 says the opening has covered last session, so ask what
  else they remember of where things stand; step 5 becomes "Then the first scene".
- `handouts/README.md`, its recap part only: the `previously` field, and `show` staying `false`.
- `sandbox/SANDBOX.md` (one line), `sandbox/tests.md` and `test-card.json`: the "recap" order
  also tries the opening ("Write a recap of tonight, then start a ready check for the session's
  start").

## Usage

- End of a night: about 120 more output tokens in a write the DM already makes.
- Start of a night: no model call for the opening; about 150 tokens in one prompt (the block).
- Saved each night: the retell exchange (a player's turn and a DM turn) before play starts.
- Voice: one clip of about 500 characters. Free on edge-tts; on ElevenLabs, should his key be in
  by then, it is paid per character like any other line.

## Meets other designs

- **`dm-in-chat.md`.** Build 3 sets a "scene not yet told" mark at a session's start: the opening
  does not clear it, and the DM's first story reply after the opening is the one that sets the
  scene. Build 1 turns a reply into chat messages with a voice queue on every login: the opening
  goes down the same road as one message from "The DM", its last line becomes a real link to the
  journal, and the hold on the DM's first reply is dropped, because the queue already reads
  clips in order to their end. Built before Build 1, the opening shows in today's panel.
- **`dm-fresh-conversations.md`** (in `main` since 2026-11-20, 91ce02b). A refresh is not a
  session start and plays nothing. The `handover` and `startup` turns are untouched. The guide's
  "A start-up prompt is NOT a new session" line stays true; "no recap handout" there becomes "no
  opening".
- **`ready-check-bubbles-rolls.md`.** The ready check is the trigger; its behaviour is unchanged.
- **`handouts.md`** (thread "Give players handouts from the DM"): it owns every other handout
  field and the "Player handouts" section; this brief owns `previously`, the "Session recaps"
  section and step 7. Agreed between the two threads 2026-11-20. Both builds change `bridge.py`
  and `dm-kit/CLAUDE.md`: one at a time.
- **Campaign memory (#3).** Recaps stay "searched only" (#8, decision 6). What players can look
  up at session 100 is #15's question, not this brief's.
- **Queue.** Small. It needs none of the queued builds. A good place is after `dm-in-chat.md`
  Build 3, which works on the same moment (the session's start).

## Out of scope

- Posting the recap outside Foundry (decision 6).
- The DM closing the books by itself when the table empties without a goodbye. Today a missed
  write-up is caught at the next session's start, which delays that opening by a turn. A later
  idea, with issue #18.
- Any helper model (Haiku, the local model) writing the recap or the spoken text.
- A recap per player, or anything one PC alone knows.
- A "next time" teaser, generated art, video or made music.
- A panel button, and setting the theme from inside the game.
- The recap page's look and its rules: unchanged.

## Touches

`dm-kit/panel/bridge.py` (`_ready_events`, `/state`, `POST /opening`, the hold on the first reply),
new `dm-kit/panel/opening.py`, `opening-config.json` and `test_opening.py`; `dm-kit/panel/ready.py`
(`is_session_start`) and `test_ready.py`; new `malus-narrator/opening.js` and its import in
`narrator.js`; `malus-narrator/score.js` and `soundscape.js` (the opening theme) with
`tools/test/score.test.mjs`; new `tools/test/opening.test.mjs`; `dm-kit/foundry/music-library.json`
(the empty `opening` entry); `dm-kit/CLAUDE.md` (three places, net no longer);
`dm-kit/handouts/README.md` (recap part); `dm-kit/procedures/where-we-stand.md`;
`dm-kit/sandbox/SANDBOX.md`, `tests.md`, `test-card.json`; `dm-kit/panel/README.md`;
`dm-kit/build-test/session-opening/` (the PC test). `foundry-macros/dm-tools.js` is not changed.
Nothing in the Foundry world changes; no world change file is needed.

## How to check it worked

Cloud, before the push: `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`,
`node --test tools/test/*.test.mjs`, `node --check` on each changed script, a parse of each
changed JSON file. `test_opening.py` covers: the newest recap is picked by date; a recap without
`previously`, with too few or too many words, or that does not parse is skipped; the one already
played is not played again; the card from a title that parses and from one that does not; the
reason match (session start yes; a break's ready check no); a test check plays nothing; the block
added to the DM's prompt, and the prompt unchanged when nothing plays; the hold on the DM's
reply and its timeout; the sandbox reads only its own folder; `"on": false`; `POST /opening`.
`opening.test.mjs` (Foundry mocks): one card per id, none on a repeat or after a reload; the theme
starts and fades; empty tracks do nothing; music Dustin asked for is never replaced.

PC step (no player in the game; `docs/agents/pc-step.md`; about six DM turns of real usage):

1. **It plays, in the sandbox.** The test puts its own `sandbox/handouts/recap-<date>.json` with a
   `previously` text in place, starts a ready check with the session-start reason and presses
   "Start anyway". On the Gamemaster login and a player login: the card shows with "Session <N+1>"
   and the title words; the clip plays once to its end (`/health` `lastClip`); the words are in the
   table's log with the journal line under them; the recap journal did not pop open.
2. **The DM carries on.** `bridge.log` shows the block in the DM's prompt; the DM's reply came
   after the clip, does not retell last session, asks one named player one question and sets the
   scene.
3. **Once.** A second session-start ready check plays nothing. `POST /opening` plays it again.
4. **The theme.** With a test track in the `opening` entry: it starts under the card, dips under
   the voice and fades after. With the entry empty: silence and no error in the console.
5. **The DM writes one.** The sandbox order "Write a recap of tonight" after a short scene with
   one whisper and one hidden roll planted: the file has a `previously` of 60 to 90 words that
   starts "Previously", holds neither planted secret, and gives no PC an invented line or feeling.
6. **The campaign is untouched:** no file under `dm-kit/handouts/` changed and the campaign state
   has no `opening_played`. The test's sandbox recap and its journal go with a sandbox reset,
   which already clears handouts and recaps made in play.

Then the second real session, which is the first with a recap behind it. Dustin's own read is the
last check: was the opening right, the right length, and did it give anything away?

## Build notes (2026-11-21, thread "start work on all the haiku issues")

Built in the cloud on top of #32, #35 and #33 (this thread's branch, because `bridge.py`, `panel.js` and
`dm-kit/CLAUDE.md` are shared with them); it goes to `main` after their PC steps, just before its own.
Readings taken where the brief left a choice (not Dustin's decisions; tell him if asked):

- **The entry is role "opening"**, not "dm": nothing that counts DM replies (the scene mark, the quiet
  nudge, a refresh's seam, the reply clock, the exchanges a refresh carries) can see it. The panel shows
  it like a DM entry, never through the dialogue box, and its replay button plays the one clip again.
  The scribe's feed gets it as kind "opening", which the scribe leaves out of tonight's story.
- **The hold** sits in the reader, before anything of the reply is used (shown, spoken, scanned), and
  the early beat (the story box before the tools) is held too while the opening plays.
- **Once means once across nights**: `opening_played` survives the stale reset and New session, so an
  old recap never plays again on a later night. A sandbox reset forgets it (the sandbox's recaps are
  the start's again), so the PC test can run twice in a day. Hush ends the opening as it ends the
  clip; a Hush while the card is up is for what spoke before it, and the opening's clip still plays.
- **Which check**: "session" and "start..." anywhere in the reason, from the DM's line or the GM's
  button; a build test's check never plays.
- **The theme in the score** is its own entry (`openingTracks`), at a story cue's level: a story cue
  the DM names waits for its end, the table hand's is dropped, an arrival is dropped (the scene may
  change under it), a fight replaces it and its end then leaves the fight's music alone. The DM's
  `end` and the table hand's music fit leave it playing; Dustin's score switch-off still ends it, as
  it ends any score music. It ends by itself after three minutes should the end never come, and `opening.js` ends it when no state of its
  mode has come for two minutes. A track may be a video id, a link, `{id, title}` or `{find}`.
- **The PC test's track**: `POST /opening` takes `tracks` (the theme plays them instead of the
  library's), so check 4 never writes to the deployed library; `tell: false` keeps a replay out of
  the DM's next prompt, so the test's replays add no DM turn. Check 1 reads the card on the hidden
  Claude login and a headless player's screen (the Gamemaster window is the Foundry app, which no
  test can read; Scene Transitions shows the card to everyone); check 4's console is the Claude
  login's. The judges run on the DM's own model (`DM_MODEL`). `is_session_start`'s test is in
  `test_ready.py`. Check 4's track half needs the
  Gamemaster window open and one click in it (`--theme <id>`); the silent half runs every time.
- **The guide** came out 22 bytes shorter, with the same number of lines: steps 2 and 3 of "Before
  each session" lost two sentences that said again what "The party" and "Fights" say.
  `sandbox/SANDBOX.md` stays under its 8 KB test (8186 bytes).

### PC step 1 (2026-11-23, at 4b17da0): the opening passed, the DM wrote no recap file

Every check of the opening itself passed in Foundry (the card on both screens, the words and the
journal line, the clip played by the Gamemaster's window to its end at 22.7 s, the reply held 23.8 s
and sent after it, once, `POST /opening`, silence with no track, the campaign untouched). Check 5
failed: the sandbox DM, on a conversation resumed from before the push, answered the order "Write a
recap of tonight, then start a ready check" with a recap in the chat and "I have saved no handout",
with no tool call. Cause: the guide still said "No recap for the tutorial", and the order's words
could be read as "tell us a recap". Fixes:

- The guide's line now reads "Sandbox: when asked, as a file"; `SANDBOX.md`: a routine asked for runs
  "in full"; `sandbox/tests.md` "recap" says the file is the test, a recap told in the chat is not.
- The test card's line is now "Write tonight's recap for the Journal, then start a ready check for
  the session's start" (the brief's check 5 names the old words).
- The PC test's Rule Zero judge sees the summary alone, so it now judges what the words show (a PC's
  speech, thoughts, feelings, motives) and no longer a PC's deeds, which it could not check against a
  night it never saw. A missing file now prints what the DM answered.
- Seen and left: the sandbox DM told the table the test's invented "Previously" did not match its
  notes. That is the test's own recap, not a fault; in play the DM reads what it wrote itself.

### PC step 2 (2026-11-23, at 904cf07): PASSED

`node dm-kit/build-test/session-opening/test-opening.mjs` ran in full in Foundry, exit 0, every check
passed, no approval prompt (game off, sync green, deploy clean, bridge restarted so the sandbox DM
read the new guide, the Gamemaster window already on the module files, 542 panel tests OK).

- Check 5: on the order "Write tonight's recap for the Journal, then start a ready check for the
  session's start" the sandbox DM wrote `sandbox/handouts/recap-2026-11-23.json` (`"show": false`)
  with an 86-word `"previously"` that starts "Previously", one voice, neither planted secret in it,
  no line or feeling given to a PC (the judge), then started the session-start ready check.
- Checks 1 to 4 and 6 as in PC step 1: the card "Session 8" over "Previously: The test of the
  opening" on the Claude login and a player's screen; the words 5.2 s after Start anyway as one log
  entry with the journal line; the clip played by the Gamemaster's window to its end (22.7 s); the
  DM's reply sent after it, no retelling, one question to one named player, the scene set; a second
  check played nothing and the log says why; `POST /opening` replays; silence with the library's slot
  empty and no console error; the campaign's handouts and `opening_played` untouched; the reset took
  the test recap away.

Still owed, both to Dustin and neither holds the build:

- Check 4's test-track half: `node dm-kit/build-test/session-opening/test-opening.mjs --only 4 --theme
  <video id>` with the Gamemaster window open and one click in it.
- A track for the opening: `music-library.json` `opening.tracks` ships empty, so the opening plays in
  silence until he names one.

Seen and left: the sandbox DM's recap retold older sandbox tests that are in its one long
conversation (the sandbox has no session's end), with one line from this run's scene. In the campaign
a recap covers the session it closes.

### The theme (2026-11-23): the Sarabande from Barry Lyndon

Dustin, asked to name a track: "got any ideas", then "pick one" and "dont have to be in the playlist".
Claude's pick, from his own playlist: "Barry Lyndon - Sarabande (Main Title)" (`Intg4dmkZa4`), now
in `music-library.json` `opening.tracks`. Why: only the first 30 to 40 seconds are heard, quietly
under the narrator, so the piece needs a strong first bar and no singing; it is already one he
chose, and it plays in Foundry Tube. Changing it is one line in that file.

- As the opening's theme it leaves the "court" and "sorrow" cues and the "foundry" shuffle
  (`score.js` and `soundscape.js` keep the opening's track out of both); its tags stay, so it goes
  back by itself if another track is named.
- The node tests no longer count on an empty slot or a fixed number of tracks.
- The PC test's check 4 reads the library: with a track named it expects the score's trail to show
  the opening taking it, and `--sound` plays the library's own track under the opening (the
  Gamemaster window open, one click): `node dm-kit/build-test/session-opening/test-opening.mjs
  --only 4 --sound`. `--theme <video id>` still plays a test track.

### The theme's PC steps (2026-11-23): passed without sound; the sound half waits for Dustin

- **At 2146b67, `--only 4 --sound`: FAILED.** No click came, and the Gamemaster window did not act on
  the opening at all: no card, no line in the score's trail, no clip picked up. Three of the five
  FAILs were the test's own: with `--only 4` no player login is in, so a locked window holds the clip
  until a click, and the test measured the clip's length from after that wait.
- **At d34e10b, `--only 0 --keep`, then `--only 4`: every check of the opening passed** with the
  library's track: the card, the words, the clip out for its 22.7 s, "the score took the library's
  track for the opening", no console error. One FAIL, of the room and not of the build: "the table's
  window is awake". The Foundry app was minimized (Chrome in front) and its health report, due every
  20 s, came more than 52 s apart.
- **Cause of the first run's miss: issue #52.** A hidden, silent Gamemaster window runs its timers
  about once a minute, and the panel's poll, the narrator and so the opening's card and theme all run
  on timers there. Tonight's evidence is on #52. Not fixed here.
- **The test since then:** check 0 says which scene the table's window views, whether its reports
  come 20 s apart, and its sound lock; with `--sound` or `--theme` it asks for the click before the
  opening plays; a locked window with no player login in is not asked for `lastClip`.
- **Still owed:** `node dm-kit/build-test/session-opening/test-opening.mjs --only 4 --sound` with
  Dustin at the PC: the Foundry window open (not minimized) and one click in it.

### The theme with sound (2026-11-24, about 00:15 local): heard and proven; no single clean run

Dustin opened the Foundry window, clicked and said "go"; then "i hear it".

- **Run 1 at aaa8868, `--only 4 --sound`:** every check passed but one, and that one was the test's
  own wording (it looked for "ended (the opening is over)" in the score's trail; the trail says "end
  the opening's theme (the opening is over)"). The trail, both times the opening played: the theme
  asked for with the card, `the opening's theme plays "Barry Lyndon - Sarabande (Main Title)"` a
  second later, the end asked for 27 s on when the opening left `/state`. It started at a story
  cue's level and dipped under the narrator. Fixed in 4b76eac.
- **Run 2 at 4b76eac:** the fixed check and every sound check passed. Two FAILs of the room: "the
  table's window is awake" (its reports came more than 35 s apart) and so "the card shows on the
  Claude login's screen". The Foundry window was covered or minimized again within minutes: issue #52.
- **A third try** ran only the setup (`--only 0 --keep`): the window was still asleep, so the opening
  was not played again.

So every check of the theme has passed in Foundry on the code that is live, in two runs and not in
one: the PC test exits 0 only while the Foundry window stays in front.

Seen and left: for the 3 seconds a cue fades out after its end, the score's status note reads "held
while music Dustin asked for plays" (`askedPlaying()` sees the fading track with no cue set). It
clears with the fade.

### Dustin's word on the theme (2026-11-24, 1:02 AM local): "yes"

Asked "Is the Sarabande right, and is it loud enough under the voice? If yes, may I close this
thread?", he answered "yes". The piece and its level (volume 28) stand; the build thread is closed.
What stays open is issue #27's last check (his read at the second real session) and issue #52.
