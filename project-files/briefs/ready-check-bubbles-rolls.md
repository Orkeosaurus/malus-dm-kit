# Build brief: roll offers, ready check, bubbles over tokens

Thread "Add ready checks and emotes, fix roll claiming", 2026-11-20. From Dustin's playtest notes
of the sandbox night of 2026-11-20:

- "When the DM offers a roll, anyone is apparently able to accept said roll. I think."
- "The AI DM needs a way to 'prompt' players if they're ready. Maybe a pop-up Ready Check box with
  a gentle alert so that everyone is alert and ready for it, such as for the start of a session or
  a big event happens."
- "If I perform an action or say something, it's hard to convey that to everyone else I'm in a
  call with. Maybe a way to hang a text/emote box above our characters if we do something."

Three builds, in this order. Dustin answered all eight questions "recc" (2026-11-20, 09:44 UTC), so
every decision below is his.

**Status (2026-11-20): all three PASSED their PC steps.** Part C at 9c6265a (18 checks). Part A at
503b911 plus bf781f8: the closed popup kept restarting its hide timer on each poll. Part B at 2572db9
plus bf781f8: the test had counted bubbles, and an earlier one faded during its wait. Still untested
in Foundry: part B's line at the bottom of the screen for a PC with no token on the viewer's scene.
The test skips it while every PC has a token on the players' scene. Lesson: a Gamemaster window
opened before a push runs the old module until F5, and only that window sends the ready check's
expected list.

Everything is generic: no PC, player or campaign name in code. Who plays whom comes from
`malus-narrator/party.js`.

## Part C: a roll the DM offers belongs to the PC it names (quick fix, DECIDED)

### What is wrong (read in `malus-narrator/panel.js`, 2026-11-20)

1. `forMe(t)` is true for every player when the `> Test:` line names nobody. The DM guide's own
   example is the unnamed form (`> Test: Perception, Hard (-20), ...`), and naming the PC is given
   as an extra. So with three PCs at the table every player gets the gold button.
2. `trackPending` clears an offer when any roll of that name arrives, whoever rolled it. A roll
   of Perception by one PC removes the Perception button of the PC who was asked.
3. A line that names two PCs (`> Test for Miri, Lambert: ...`) matches nobody, so no one gets a
   button.

Named single-PC lines and `> Roll for <PC>:` world rolls already go only to that PC's player.

### Decisions

- C1. An offer belongs to the PCs its line names. `> Test for <PC>:` is one PC. A list
  (`for Miri, Lambert`, `for Miri and Lambert`) is each PC named. `for everyone` (also all, each,
  everybody, the party, all of you) is every PC, each rolling their own.
- C2. The DM always names who rolls when more than one PC is in play. The guide's format line
  becomes the named form; the unnamed form is only for a table with one PC.
- C3. An unnamed line that slips through is read from the paragraph it ends (the prose lines
  above it, or the paragraph before when the line stands alone): exactly one PC's first name
  there and no word for the whole group (everyone, everybody, all of you, each of you, you all,
  both of you, the party) gives it to that PC. Otherwise it stays open to every PC, each rolling
  their own. Nobody who was asked is ever left without a button.
- C4. A roll clears only the roller's own offer. The roller is the first word of the roll entry
  (`<First> rolled <test>: ...`). Another PC rolling the same test leaves yours where it is.
- C5. The GM login can roll a named offer for that PC from the PC's own sheet and gets the DM's
  difficulty and modifier (today only the GM's own played PC does). The GM panel keeps showing
  buttons only for the PC played from that window.
- C6. The DM guide says: a result counts for the test you called only when it comes from the PC
  you named. A roll of it from another PC is not an answer: one `> ` line, and keep waiting.

### Out of scope

- Stopping a player rolling any skill from their own sheet. That stays free; C6 is what keeps a
  stray roll from being taken as the answer.
- Group tests that stay on offer across several DM replies. Each DM reply still replaces the
  list of offers (a reply that follows its early beat adds to it), as now.

### Also in this build (asked by thread "Make the DM narrate clearly in normal chat")

- C7. A message typed in the panel reaches the campaign DM as `[As <PC>, played by <player>] ...`
  (no "played by" from the Gamemaster window), as it already did in the sandbox. Before, the
  campaign DM got plain text from every login and could not tell who spoke. `dm-kit/CLAUDE.md`
  says what the tag means.

### What it touches

- New `dm-kit/voice/foundry-module/malus-narrator/offers.js`: pure functions, no Foundry globals
  (who a line names, whether an offer is for an actor, the prose reading of C3, which offers a
  roll entry clears). `panel.js` calls them from `parseTests`, `forMe`, `matchPending`,
  `trackPending`, `drawPending`. Keep the `panel.js` edit small: another thread is working there.
- `dm-kit/CLAUDE.md`, "You set the difficulty, not the player" (C2, C6). Check
  `dm-kit/sandbox/SANDBOX.md` and `dm-kit/procedures/` say nothing that contradicts it.
- `tools/test/offers.test.mjs` (node, no Foundry).
- `dm-kit/build-test/roll-offers/test-roll-offers.mjs` (the Foundry test, below).

### How to check it worked

Cloud, before the push:
- `node --test tools/test/*.test.mjs` with the new `offers.test.mjs`. It must cover, with three
  PCs: a named line reaches only that PC; a two-name line reaches both and no third; `for
  everyone` reaches all; an unnamed line with one PC named in its paragraph reaches that PC; an
  unnamed line with a group word, two names or no name is open to all; a roll by PC A clears A's
  offer and leaves B's offer of the same test; a sandbox copy ("Miri (Tutorial)") matches "Miri";
  the old behaviours the fix must not break (difficulty, modifiers, SL and SB parts of a line).
- `node --check` on each changed script; `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"`.

PC step (`docs/agents/pc-step.md`), no player in the game:
- `node dm-kit/build-test/roll-offers/test-roll-offers.mjs`. It reloads the hidden Claude login,
  logs one player login in from a fresh headless browser profile (as
  `build-test/common-tongue/test-common-tongue.mjs` does), and in that player's real page feeds
  made-up DM replies to the panel's own offer tracking, then reads the gold buttons in the panel:
  a test named for another PC shows no button; one named for this player's PC shows one; a roll
  entry from another PC of the same test leaves it; a roll entry from this PC removes it; an
  unnamed line naming another PC in its prose shows none; `for everyone` shows one. It sends
  nothing to the bridge or the DM, changes nothing in the world, posts nothing in chat.
- From last night's panel log, count the DM's `> Test` lines with and without a name, to confirm
  that unnamed lines were what the players saw (report the two numbers only).

## Part A: ready check (DECIDED: questions 1 to 4, "recc")

### Decisions

- A1. Built into Malus Narrator and the bridge. No installed module does it (checked against
  `project-memory/module-search-v14.md`, `module-vetting.md`, `foundry-setup.md`). Four ready
  check modules exist on the Foundry package list (`ready-check`, `fvtt-ready-check`,
  `mg-ready-check`, `afk-ready-check`); none was vetted for v14, because the DM has to start the
  check and read its answers, which a third-party popup does not give it.
- A2. The DM starts one with a machine-read line, like the huddle: `> Table: ready check` or
  `> Table: ready check: <a few words why>`. The line is never shown or spoken, and the reply
  ends there. When: at session start before the recap, when the table comes back from a break,
  and before a big scene at the DM's judgment. Never during a fight, and not twice within ten
  minutes. Dustin's GM login gets a "Ready?" button in the panel title bar that starts one too.
- A3. Every login that plays a PC (party.js; the GM window when a PC is played from it; never the
  hidden Claude login) gets a popup in the middle of the screen: the reason, a "Ready" button, a
  "Give me a minute" button, and a live list of who has answered. One soft chime when it opens,
  from Foundry's own sounds (`sounds/notify.wav`; check the file exists in v14 on the PC), played
  once, at about half volume. A player who logs in while it is open gets it; one who logs out is
  dropped from the list.
- A4. While it is open the table state is "ready": the quiet nudge is off and held table chat is
  not for the DM, as in a huddle. When everyone has pressed Ready the popup closes for all and
  the DM gets `[Ready check: everyone is ready.]` and plays on. "Give me a minute" keeps it open
  and shows that player as "a minute". After 2 minutes the DM gets
  `[Ready check: still waiting for <names>.]`, asks once in one line and keeps waiting. The GM
  login has "Start anyway", which closes it and tells the DM who was not ready. A message typed
  to the DM while it is open goes through as now, with one line on top saying the check is open
  and who is missing.

### As built (2026-11-20)

- `dm-kit/panel/ready.py` (state, no I/O), `bridge.py` (`POST /ready` ops start, answer, expect,
  anyway, cancel; `ready` in `/state`; `> Table: ready check` cut in `_take_table`; the table state
  "ready"; a new conversation cancels an open check). A check started with `test: true` never
  queues a DM turn: the build test uses it.
- `malus-narrator/ready.js`: the popup (its own element, works with the panel closed), the chime,
  the expected list from the table's window every 15 s or on change, `/ready <why>` in the chat
  and a "Ready?" button in the panel title for the GM login. The panel's poll hands `/state` to it
  with `Hooks.callAll("malusState", st)`: whatever replaces the panel's poll must keep that call.
  The relay stamps a ready answer with the socket's sender and lets a player only answer.

### Out of scope

- Away status, break timers, a vote on anything other than "ready".
- A ready check the players can start.

### What it touches

- `dm-kit/panel/watch.py` (the `> Table:` line and its state), `dm-kit/panel/bridge.py` (state,
  answers, the two prompts, `/ready` endpoint, `table` in `/state`), their tests.
- New `malus-narrator/ready.js` (popup, chime, answers through the panel's `api()` relay; the
  relay's path list in `panel.js` gains `ready`), the GM button in `panel.js`.
- `dm-kit/CLAUDE.md` "Table care" (next to Huddle and Break) and "Before each session" step 7;
  `dm-kit/sandbox/SANDBOX.md` if it lists the table lines.
- A bridge change is live only after `node dm-kit/build-test/resume-rule/restart-bridge.mjs`.

### How to check it worked

- Unit tests for the line, the state machine (all ready, one waiting, timeout, start anyway,
  login and logout during a check) in `dm-kit/panel/test_*.py`; node test for `ready.js`.
- PC step: a script that starts a check through the bridge endpoint with the hidden login and
  one headless player login, reads the popup in the player's page, presses Ready there, and reads
  the state back as closed; then one with "Give me a minute" and "Start anyway". It must not
  spend a DM turn (the test uses a bridge flag or the sandbox mode's `/digest`-style dry run).
  Then one real check in the sandbox with the sandbox DM, read from the panel log.

## Part B: bubbles over tokens (DECIDED: questions 5 to 8, "recc"; route changed by the chat design)

### Decisions

- B1. Every message a player sends to the DM from the panel, except a private one, also shows as
  a speech bubble over that player's token, for everyone viewing that scene. Foundry's own chat
  bubbles do the drawing (`canvas.hud.bubbles`, class `foundry.canvas.animation.ChatBubbles` in
  v14). First read that class in the Foundry install on the PC: whether `broadcast()` exists in
  14.370, whether a player login may call it, and whether it obeys the client setting
  `core.chatBubbles`. If a player may not broadcast, send it over the module's own socket and
  have each client call `say()` for a token it can see. No camera pan.
- B2. The bubble shows the first 150 characters or so, cut at a word, with "…". The panel log
  keeps the full line and shows the PC's first name in front of it, in both modes. That needs the
  sender's PC on the history entry: the panel sends it with `/say`, the bridge stores it; in the
  sandbox the `[As <PC>, played by <player>]` prefix is shown as the name, not as text.
- B3. When that PC has no token on the scene a viewer is on, the viewer gets a small line
  "<PC>: <text>" at the bottom of the screen that fades after a few seconds.
- B4. No one-click emotes in this build. Rolls never make a bubble (the dice and the chat card
  already show them). Private messages, rules questions and bug reports never make one.

### As built (2026-11-20)

- `malus-narrator/bubbles.js`, on `createChatMessage` in every window: a PC's in-character line or
  emote (`style` IC or EMOTE, a PC actor as speaker, not a whisper, not a roll, not the Claude
  login) that names no token gets Foundry's bubble over that PC's token on the viewer's scene;
  with no token there, a "<PC>: <line>" fades in at the bottom of the screen. Every bubble, NPC
  ones too, is cut to about 150 characters by wrapping `ChatBubbles.prototype.say`. Each viewer's
  "Enable Chat Bubbles" and "Pan to Token Speaker" settings decide. B2's name in the panel log is
  dropped: the panel's typing box goes in the chat build.

### Out of scope

- Bubbles for the DM's NPC lines (the DM already has `send-chat-message` with `speakerToken`).
- What the DM is told about who typed (another thread).
- Dustin chose (thread "Make the DM narrate clearly in normal chat", 2026-11-20, "recc") that
  players type to the DM in Foundry's normal chat: a plain line in character, /me an action.
  Foundry's own chat bubbles show those over the speaker's token. So part B hangs off the chat
  message (`createChatMessage`, in-character and emote lines from a player login), never off the
  panel's `send()`: it makes sure the core setting is on, cuts the bubble at about 150
  characters, and gives the bottom line of B3 when the speaker has no token on the scene. It is
  built after that thread's chat build, so it hooks the messages that build makes. The ready check must work with the panel closed (that thread shrinks it to
  a strip): it is its own dialog, never inside the panel.

### What it touches

- New `malus-narrator/bubbles.js`; one call in `panel.js` `send()` and the name in `addEntry`;
  `bridge.py` `say()` (store the PC on a plain player entry) and its test.

### How to check it worked

- Node test for the cut at 150 characters and for who gets a bubble or the bottom line.
- PC step: hidden login plus one headless player login on a sandbox scene with that PC's token;
  send a made-up bubble from the player page and read the bubble element in the hidden login's
  page (and the reverse); move to a scene without the token and read the bottom line; a private
  message makes neither.
