"""Malus DM bridge.

Connects the "Talk to the DM" panel in Foundry to Claude Code running in the
background (headless, on Dustin's Claude subscription; no API key).

  pythonw bridge.py          run the bridge (Start Malus does this)

The panel talks to http://127.0.0.1:30777:
  GET  /state        history, busy flag, status line
  POST /say          {"text": "...", "kind": "player" | "roll"}
  POST /new          start a fresh DM session
  GET  /events       server-sent events for the Gamemaster window: "reply" as each DM reply is in the history
                     (events.py; issue #25 Build 1: it posts the reply in Foundry's chat, chat-story.js)
  POST /stop-voice   stop what the narrator plays through latest.json (the opening, the pre-session test line)
  POST /ready        {"op": "start"|"answer"|"expect"|"anyway"|"cancel", ...} the ready check (ready.py);
                     "> Table: ready check[: why]" in a DM reply starts one too
  POST /tastes       {op, mode, user_id, ...} what each player enjoys (tastes.py, issue #77): "get" (the asker's own
                     note, by the user_id the relay set), "save" (the form), "answer" (a quiz or check answered without
                     saving), "start" | "expect" | "cancel" (the GM windows); "all" (the DM's block) and "read" (a
                     night's read forced, {date}) on the PC itself only, never over the relay (via: "relay").
                     "> Table: quiz" and "> Table: tastes check" in a DM reply start one too. Logs: logs\\tastes.log
                     {op: "spotlight", what} spotlight moments (spotlight.py, issue #100 Build 2), PC only: "counts",
                     and for the sandbox's PC test "table", "line", "shift", "sent". "> Table: spotlight <player>" in
                     a DM reply marks a moment given; "> Table: spotlight tally" asks for the night's tally
                     In a practice night (#100 Build 3) a practice login's get and save go to players\\practice\\, and
                     "save" takes practice_ok (true | false) from a real player's own form: the tick that lets a
                     stand-in play with that note
  GET  /awards       ?mode=  XP by the book (awards.py, issue #97): the proposal waiting on Dustin's card, and the gate
  POST /awards       {mode, op: "approve", rev, rows: [{id, amount?, struck?}], user, gm, test?} from a human GM login
                     on the PC itself (never over the players' relay, never the Claude login): the kept rows run as Do
                     lines and the DM hears what was given, changed and struck (test: not told); "later" logs; "aside"
                     (sandbox only) moves the proposal file aside. Log: logs\\awards.log
  GET  /handouts     the DM's player handouts (handouts/*.json), images copied into the world
  POST /handout-line    {mode, text, whisper?} the PC test (issue #28): handout lines carried out as a DM reply's are
  POST /handout-move    {id, op: show|give, by, to, player, party} a player's Show to... / Give to... (issue #28 Build 2)
  POST /handout-read    {id, pc, player} a player opened a paper pinned on a map (issue #28 Build 3)
  POST /handout-voice   {id} "Read it to me": the paper's clip in Data\\malus-narrator, made once per rev (issue #28 Build 3)
  POST /handout-status  {"status": {id: "who it was shared with / shown to"}, "where": {mode: {date, scene}},
                         "unreadable": {id: {pcs, title, language}}} (readers who cannot read it: told to the DM once)
                     -> handouts/status.md (one line per paper, with its holder and readers: handouts.py, issue #28)
  GET  /part         ?mode=&macro=&action=&op=  the guide's look-up for the answer of a DM Helper or Scene Maker call
                     (pages.py, #89 Build 2): {"text", "files"}, empty unless the DM made that very call this turn
                     (seen in its stream), and once a conversation; "guide_parts" in watch-config.json turns it off
  POST /part-test    {mode, macro, action, op} counts as that DM making the call (the PC step's test,
                     build-test/guide-lookups/tool-answers.mjs); {mode, forget: [files]} drops parts from its memory
  GET  /adventures   ?mode=&scene=  the loaded adventure packs' machine data (adventures\\<slug>\\, never the notes'
                     text) and the started state, for the DM Helper's `adventure` action (issue #55; none in the sandbox);
                     scene: also the scene notes the DM's next prompt would get on that map (a PC test, nothing used up)
  POST /adventures   {mode, state}  the DM Helper's copy of which adventures are waiting, started or finished
                     (state-adventures.json). In the campaign the DM's prompt carries a map's scene notes when the table
                     is on a pack's prepared map, or a line names a started adventure's place (adventures.py)
  GET  /nemeses      ?mode=&text=  the bridge's copy of the living nemeses (nemeses.py, issue #98); text: also the block
                     a prompt with that text would carry, using nothing up (the PC test)
  POST /nemeses      {mode, list}  the DM Helper's copy of each living Orc or Goblin leader's line, after each change
                     (state-nemeses.json): it rides after the NPC cards block when a prompt names him or his forces
  GET  /rolled       ?mode=&card=<slug>  what code rolled for that card: {"exists", "value", "lines"} (rolled.py)
  POST /rolled       {mode, answer}  a DM Helper answer with "Card npcs\\<slug>.md rolled: ..." lines: the bridge sets
                     the card's `rolled:` line and its "## Rolled" lines (rolled character #96, nemesis traits #98; the
                     helper posts it itself, so it works however the helper was called); {"ok", "said"}
  GET  /quirks       ?mode=&card=<slug>  what the DM Helper's quirks action must know of a card before it rolls a
                     character for it (quirks.py, rolled character #96): its name, actor, what is rolled, what is taken
  POST /quirks       {mode, card, clear: true}  the helper found a creature behind an owed card: `owed` comes off
  GET  /whispers     the DM's private notes to single players that haven't fully arrived yet
  POST /whisper-status  {"status": {id: "where it got to"}, "done": [ids]} -> whispers.json

Private whispers: the DM puts  [whisper <PC>] ... [/whisper]  blocks in a reply. The bridge
cuts them out (they are never shown in the panel log or read aloud to the table), voices them
as clips of their own, and the GM's Foundry client delivers each one to that player only:
a chat whisper, and the voice on their client alone (whispers.js, chat-story.js).
Players whisper back with "kind": "whisper" (the panel's Private button, or a Foundry chat
whisper to the GM that the GM's client forwards here).
Keeping them private (thread "Keep private messages to the DM private", 2026-11-20): a whisper sent
from the panel goes in the panel log with the sender's user id ("by"); the panels show it to that
sender alone (GM logins see it folded away; malus-narrator/private.js), and the line "The DM sent
<PC> a private note." is marked "secret" (GM logins only). The reply to a player's whisper is never
shown early, and a reply with no [whisper] block at all goes back to that player alone, never to
the table: the DM forgot the block.

Every call takes an optional mode ("?mode=tutorial" on GET, "mode" in the POST body).
The test sandbox (2026-11-19, brief project-files/briefs/test-sandbox.md in the repo) is a separate
DM conversation (state-tutorial.json; the mode key stays "tutorial", people read "Sandbox") that
follows sandbox\\SANDBOX.md, so testing never mixes with the campaign conversation. It gets
everything the campaign mode gets, from its own stores: NPC cards in sandbox\\npcs, handouts in
sandbox\\handouts (served at /handouts with ids "sandbox-<id>" and folders "Sandbox ..."), the
clock line, scribe notes, whispers.
  POST /bug          {text, user, pc?, mode, scene?}  a bug report (the panel's Bug button, /bug in
                     chat, any mode): saved to sandbox\\findings\\<date>.md with the newest action log's
                     name, its line count and its latest fact lines. Returns {ok, n}. No DM turn.
                     In sandbox mode a DM tool call that comes back as an error is saved there too.
  POST /sandbox-reset  {}  the sandbox's files back to the stocked start (sandbox\\start): NPC cards,
                     handouts, sandbox-log.md (its "Tests tried" section is kept). Run by the
                     "Sandbox setup" macro's reset; never touches a campaign file. {"set": "tutorial"}: the
                     guided tutorial's start set (sandbox\\tutorial) instead of the stocked start.
  POST /tutorial     {op, ...}  the guided tutorial's run (issue #101, tutorial_run.py), from the "Sandbox setup"
                     macro: start {host, claims}, reset {claims}, end, status, claim {user, actor}, release {user},
                     death {user}, lesson {id, who?}, beat {id}, seen {id, who?}. While a run is on, the sandbox
                     DM's prompt carries one line from it. GET /tutorial: the run and its report as JSON.
                     Build 2: end and status add "html" (the report's journal page); seen {id, who} comes from the
                     Tips box (malus-narrator/tips.js, by the table's window); the fight desk's turns and the roll
                     desk's tellings carry one lesson line (tutorial_run.desk_line).

DM Helper eyes (2026-11-17, see watch.py):
  POST /observe      {"events": [...], "state": {"paused": bool}}  from watch.js on the table GM's
                     client. Kept per mode, never a turn by itself: just before the next prompt the
                     bridge puts a short digest of them at its top. Events a watch tagged (and a PC
                     at 0 Wounds) are alerts and may give the DM a turn of its own, with no history
                     entry, so nothing shows in the panel unless the DM decides to speak.
  POST /alerts       {"on": bool}  the panel's "Alerts: on/off" switch (watch-config.json)
  POST /digest       {"mode": "campaign", "clear": bool}  what the next prompt's digest would say
                     right now, without using it up (for tests; "clear" drops the held events)
  POST /say kind "chat"  table chat; held for the digest unless it's for the DM (the chat screen)
  POST /round-end    {mode, text, now?}  the round end's line from round-end.js (issue #75): it rides on the DM's
                     next prompt with the Do lines' facts and costs no turn; now (someone fell Unconscious or died): a
                     turn at once, as a fight line
Settings: watch-config.json. Alert turns are logged in logs\\alerts.log.

DM Helper local model (2026-11-17, see local_model.py and scribe.py):
  A small model on this PC, started when someone talks to the DM (if there is enough free video
  memory) and stopped after idle_stop_minutes. The chat screen asks it whether a table-chat line
  is for the DM (logs\\screen.log); the scribe keeps GM-only notes in scribe\\ and gives a new
  conversation's first prompt a short story-so-far. Model off or slow: today's plain rules.
  GET  /state        also has "local": {"state", "reason"} and "scribe_on"
  POST /local        {"on": bool}  the panel's "Scribe: on/off" switch (local-config.json)
Settings: local-config.json.

Table extras (2026-11-18):
  NPC cards: the DM's cards in npcs\\*.md (npc_cards.py). In campaign mode a prompt that names a
  card's NPC (in the player's text, the digest or an alert) carries that card's short summary
  after the digest, at most 3, each again only when the card changed or 20 turns passed; a new
  conversation's first prompt also lists every card name. Prompt only, never the panel or chat.
  A card a load wrote for an adventure stays out of both while that adventure waits to be started
  and the party has not met them (npc_cards.out_of_play, adventures_in_play; 2026-12-03).
  Switch: "npc_cards" in watch-config.json.
  GET  /recurring       {cards: [{slug, name, actor}]}: the living NPC cards that name an actor, for the day
                        engine's healing and illness (#94); ?mode=tutorial reads sandbox\\npcs
  GET  /people          {rev, people: [{name, text, actor, group}]}: the player-safe part of the
                        cards the party has met, for the "People you've met" journal (people.js)
  GET  /known           ?mode=  {rev, groups: [{key, name, entries: [{name, text}]}]}: the "Players know" of the
                        world cards with known: true, for the "What we know" journal (known.js; world cards #114 B2)
  GET  /world           ?mode=  the world cards on file, tonight's summaries, where the party is; "meaning": the
                        matcher's state (meaning.py, #114 B3: ready, threshold, the test file's score, last time)
  POST /meaning         {hold: true | false}  matching by meaning held off for now, in memory (the PC test); never
                        over the relay. Its settings and switch: world-config.json
  GET  /tone            ?mode=  the mode's Tone line ({text, since, by} or null) and whether the last story, start-up,
                        handover and fight desk prompts carried it (tone.py, #114 B2)
  POST /tone            {mode, text | clear: true, user, gm}  set or clear it, from a human Gamemaster window on the PC
                        (never over the relay, never the Claude login): every story prompt then ends with it
  POST /rules           {text, user_id, user}  a question for the rules clerk (rules_clerk.py);
                        returns {ok, id}. The DM is not told and spends no turn.
  GET  /rules-out       answers waiting for delivery;  POST /rules-delivered {ids: [...]}
  GET  /rules-quick     {questions: [{key, label, question, answer, made}]}: the one-click questions of the rules
                        button (#109), each answer only while its stamp matches (rules_clerk.py); a look also queues
                        the stale ones. Questions the books couldn't answer go in rules-gaps.jsonl, no names.
  POST /health-report   {health: {...}}  from health.js on the table GM's client (every 20 s)
  GET  /health          {table_seen_seconds, health, health_seconds, dm: {busy, last_reply_seconds}}
                        for the pre-session check (check_malus.py). No turn, no model.
  GET  /roster          ?mode=  the last "Who is here" post from npc.js, nothing handed (NPC movement, the PC test)

Token looks (2026-11-20, brief token-art-known.md; looks.py, the module's looks.js):
  GET  /looks?mode=campaign|tutorial  {rev, cards: [{slug, name, aliases, met, seen_as, seen_token,
                        token, actor}]} for EVERY card, met or not: what decides a token's look. Read
                        only by the GM windows on this PC (it has unmet cards' real names).
  POST /looks-report    {mode, tokens: [{scene, token, id, slug, known, meet, how, named?}]}  the tied tokens,
                        from the table GM's client. Before each prompt a token shown as known with no
                        card or a met: false card, and a card newly met with no token, ride as lines
                        in the DM Helper's block (each once, again after 20 prompts if it still stands).

Fresh conversations in one night (2026-11-20, brief project-files/briefs/dm-fresh-conversations.md;
refresh.py, usage.py):
  Every DM turn's real token counts go to logs\\usage.jsonl (usage_report.py prints a night). Once a
  conversation has grown refresh-config.json's grow_tokens since its start-up turn, the bridge waits for
  a seam (a break, a fight ending, a scene change, game time passing, two quiet minutes; never in a
  fight, a huddle, an open roll or a whisper exchange), has the outgoing DM update the records and write
  a handover note (turn kind "handover"), ends that process and starts a fresh conversation from the
  note, the last ten exchanges and tonight's whispers (turn kind "startup"). Neither turn is shown or
  spoken; the panel history carries on; GM logins get one line. A failed handover changes nothing.
  POST /refresh      {mode, keep?}  refresh at the next moment no block forbids, whatever the size (tests,
                     Dustin); keep: carry that many exchanges this once instead of the setting's
  GET  /refresh      ?mode=  sizes, seams, blocks and the last refresh, for tests
  A conversation that cannot be resumed starts fresh the same way (turn kind "startup"), and a squeeze by
  Claude Code itself puts the plan, the note and the last exchanges on the next prompt.
  Alert and quiet-table turns fire only while the table's active scene belongs to their mode.

The table hand (2026-11-21, brief project-files/briefs/haiku-small-jobs.md, issue #34; table_hand.py): a fresh
one-shot Haiku call with no tools does small chores from public table text only. The quiet timer asks it first
(QUIET: no DM turn; NUDGE or no answer: today's nudge). After each reply it names the score's mood and people the
party now knows by name; code does those in Foundry through hand.js on the table GM's client. When the local
model is off it keeps the scribe's notes. Settings: hand-config.json; logs: logs\\hand.log and usage.jsonl.
  GET  /chores        chores waiting for hand.js (score cues, meet, Table help): {chores: [{id, mode, kind, args}],
                      waited}; ?wait=N holds the request until one comes (25 s at most)
  POST /chores-done   {results: [{id, answer}]}  what each chore's macro answered (hand.log)
  POST /hand-state    {mode, scene, tokens: [{id, name}], score: {cue, level, by, hold}}  from hand.js: who is on
                      the players' map by the name they see, and what the score plays
  GET  /hand          the table hand's settings, its calls this hour and its last answers (for tests)
  POST /hand-test     {mode?}  one test call (Check Malus): {ok, answer, seconds} or {ok: false, why};
                      {hold_local: seconds} (the PC test) holds the local model off for the scribe, 0 lets go
  POST /say kind "chat" with machine: true  a post no person typed (a module's weather, a result card): never
                      screened, never a turn; it rides in the next digest as "Table: <speaker>: <text>"; with
                      private: true (a card code made in a player's window, whispered to the GM, #103) as
                      "Card, GM only: <speaker>: <text>"

The gatekeeper (2026-11-21, brief project-files/briefs/haiku-gatekeeper.md, issue #35; gate.py): every line a person
types (say kinds "player" and "chat"; never a roll, a whisper, a handover or start-up turn, a huddle or a break) is
sorted first: DM (as before), HELP (a "Table help" post by hand.js, chore "post"), CLERK (the rules clerk, answer
posted for everyone), DO (a request from dm-kit\\hand\\requests.json, chore "request"), TALK (held for the digest).
Code passes story lines straight through; one warm Haiku decides the rest, and anything slow, failed or unsure goes to
the DM. The DM gets a digest line for each line kept from it. hand-config.json "gate": off | watch | on per mode
(watch: labelled in logs\\gate.log, nothing changed; gate_report.py reads it). With the gate on for a mode, the local
model's chat screen is not used there.
  GET  /gate          its switches, whether the warm process is ready, its verdicts and size, lines waiting
  POST /gate          {kill: true}  end the warm process (the PC test): lines go to the DM while a fresh one starts;
                      {mode, set: off|watch|on, seconds}  the PC test's own switch for a while (never written to a file)
  POST /hand-state    also {users: [{id, name, pc, owner}], turn}: who plays which PC, the table's own logins, whose
                      turn it is in a fight (the gate's prompt and its music rule)

The fight desk (2026-11-21, brief project-files/briefs/haiku-fights-and-help.md part A, issue #33; fight_desk.py): the DM's
reply with "> Combat: start" carries a [fight brief] block, cut out like a whisper block. With the mode's switch on "haiku"
(panel\\fight-config.json; Dustin's word only) and not a fight between PCs, a third conversation per mode takes the fight
from the next message: Claude Code on Haiku, stream-json like the DM, in its own folder beside the DM kit (FIGHT_FOLDER)
whose CLAUDE.md code cuts from the DM's guide by heading (dm-kit\\fight\\HEAD.md on top), Foundry and Read only, never
resumed. Every panel message, whisper and roll of that mode goes to it; its replies reach the table the same way. It ends
with its "> Combat: end" (its report, a turn nobody sees, rides on the DM's next prompt with the last six exchanges and
the fight's log panel\\logs\\fight-<mode>-<stamp>.md), its "> Fight: to the DM <reason>" (never shown: the same report,
and the DM answers that message and finishes the fight), or a failure (an error, a timeout, its process gone, its
conversation past 100K: the fight so far word for word, no report). The DM's alerts, nudges and refresh wait meanwhile.
  GET  /fight         ?mode=  its switch, a brief waiting, the fight now (turns, size), the last one, the folder's check
  POST /fight         {mode, kill: true}  end the desk's process mid-fight (the PC test); {mode, set: sonnet, seconds}
                      the PC test's own switch, the mode's fights held with the DM for a while (never in a file)

The session opening (2026-11-21, brief project-files/briefs/session-opening.md, issue #27; opening.py): when a ready
check whose reason is the session's start closes ("> Table: ready check: the session starts"; never a test check), the
newest recap of the mode with a "previously" text not yet played plays: "opening" in /state for card_seconds (the
table GM's window shows the title card and starts the opening theme, malus-narrator/opening.js), then the words as
one history entry of role "opening" (shown in the log, never paged through the dialogue box, never counted as a DM
reply) voiced as ONE clip, then "opening" leaves /state when the clip has ended (the theme fades). The DM's prompt
gets the words in a block at once; its reply waits for the clip's end, at most hold_seconds. Settings:
opening-config.json. state*.json keeps "opening_played" (the recap's id) across nights, so each plays once.
  POST /opening       {mode, id?, tell?, tracks?}  play it now, played before or not (the newest recap, or recap id);
                      tell (default true) puts the block on the DM's next prompt; tracks: the PC test's own theme
                      track(s) instead of the music library's. For the PC test and Dustin; no button.

Gather the table (2026-11-25, brief project-files/briefs/gather-table.md, issue #57; gather.py): a typed line for the DM
(after the gatekeeper) waits only while another player at the table is typing (malus-narrator/typing.js), wait_seconds at
most from when it was typed; lines that come meanwhile join it, and it lets go of them as one turn. Lines, rolls and fight
lines that queue while the DM is busy go to it together, in one turn. Never a hold in a fight, with the fight desk, for a
whisper or a roll; a whisper is never merged. Settings: gather-config.json (Dustin's word only); logs\\gather.log.
  POST /typing        {mode, on, pc, user_id, user}  someone is typing a line for the table (on), or stopped; over the
                      relay the table GM's window puts the socket's sender in user_id and user
  GET  /gather        ?mode=  its settings, who is typing, the hold now, its counts and the last hold
  POST /gather        {mode, set: {wait_seconds?, fight?}, seconds}  the PC test's own switch for a while (never written
                      to a file); fight: true holds nothing, as in a fight
  GET  /state         also "waiting": {for: [names], since, line} while a hold is open

Do lines (2026-11-25, brief project-files/briefs/do-lines.md, issue #56; do_lines.py): a "> Do: <change>" line in a DM
reply is cut before anything else, never shown or spoken, and run by code in the table's Gamemaster window
(malus-narrator/do.js, as a "do" chore of the table hand): a Condition, hide or show a token, a door, a light, a sheet
value, XP, or a macro action do.json allows. A line that did not happen goes back to the DM as a short fix turn (kind
"fix", silent like an alert) or on its next prompt. The DM Helper's status goes on a session's first prompt, a fresh
conversation's and the first after a new map (a "state" chore). Settings: do-config.json (Dustin's word only);
logs\\do.log, a line per Do line, fix turn and state block.
  GET  /do            the switches per mode, the PC test's own, the macro actions do.json allows, counts, last results
  POST /do            {mode, lines: ["> Do: ..."], route?}  run them now and answer the results (route: the DM hears
                      them as if it had written them); {mode, set: {lines?, state?}, seconds} the PC test's own switch
                      for a while; {mode, state: true} the table's state block as a prompt would get it

The roll desk (2026-11-25, brief project-files/briefs/haiku-rolls-nudges-alerts.md Build 1, issue #54; roll_desk.py):
outside a fight, with the mode's "rolls" switch on "haiku" (panel\\roll-config.json; Dustin's word only), a test's result
can be told without a DM turn. The DM's reply that asks for a test leaves a [roll brief] block per test (cut before
anything is shown, like a whisper block; its first prompt of each conversation says the desk is on). A roll the panel
sends with its fields (src "test") is matched to the open test it answers: a test for several PCs waits until all named
have rolled, wait_seconds or a typed line; then code picks the brief's lines the dice gave and a warm Haiku (no tools,
no MCP, no settings, no session) tells every result in one reply, through the worker like any turn (history entry role
dm, desk: "roll"), checked by code first; the DM's next prompt starts with what was told. No brief, a "mine" line, a
side or a critical the brief doesn't cover, a hand-back, a refused telling, a timeout, an error, the hourly cap: every
result of that test goes to the DM together, as today, with one line saying nothing was told. A roll that answers no
test line costs no turn: one "Table help" line to that player alone (at most every 10 minutes) and a digest fact,
unless the DM's last reply asked for a roll or names the skill. A roll with no src (an old window), a world roll, a
fight, a huddle, a break or a ready check: the DM, as today. Logs: logs\\roll-desk.log; usage.jsonl roll:tell, roll:back.
  GET  /rolldesk      ?mode=  the switch, the PC test's own, the open tests, the desk's process and counts, its check
  POST /rolldesk      {mode, set: "sonnet", seconds} the mode's rolls held with the DM for a while; {mode, wait: N,
                      seconds} a shorter wait; {mode, timeout: N, seconds} a shorter telling timeout; {kill: true} end
                      the desk's process now (the PC test's check 9); {mode, nudge: true} the quiet timer fires now
                      (Build 2's PC test). Memory only, and none of them switches a mode on
  GET  /state         "waiting": {for: [PCs], line: "waiting for Miri to roll"} while a test waits for its rollers
Build 2 (2026-11-26): quiet nudges and tripped watches, each with its own switch ("nudges", "watches"). The DM's
[if quiet] list (a reply that sets a scene) is cut like a brief and kept per mode until a new scene or a fight; when the
quiet timer fires the desk answers QUIET (no turn), ASK <PC>: <question> or PUSH <n>: <words> (checked by code, told
through the worker, history desk "nudge"; a push is used once), or DM (today's nudge prompt); anything else goes today's
way (the table hand's check, then the DM). An alert turn whose alerts are all watches with a note, none "mine" and no
PC at 0 Wounds, is told by the desk from the notes (desk "watch"), or "> (quiet)"; a hand-back or a refusal is today's
alert turn. Both reach the DM's next prompt in the "Told" block. usage.jsonl roll:nudge, roll:watch. POST /rolldesk's
set: "sonnet" holds every job of the mode.
"""
import glob, hashlib, json, os, queue, re, select, shutil, socket, subprocess, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)                       # the Malus DM folder (CLAUDE.md lives there)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(DM_DIR, "voice"))
import voice  # noqa: E402
import watch as W  # noqa: E402
from beats import split_beats  # noqa: E402
import local_model as L  # noqa: E402
import scribe as S  # noqa: E402
import npc_cards as N  # noqa: E402
import rules_clerk as R  # noqa: E402
import ready as RC  # noqa: E402
import looks as LK  # noqa: E402
import refresh as RF  # noqa: E402
import scene as SC  # noqa: E402
import usage as U  # noqa: E402
import table_hand as TH  # noqa: E402
import gate as G  # noqa: E402
import fight_desk as FD  # noqa: E402
import opening as OP  # noqa: E402
import gather as GA  # noqa: E402
import do_lines as DL  # noqa: E402
import notes as NT  # noqa: E402
import roster as RO  # noqa: E402
import roll_desk as RD  # noqa: E402
import blows as BL  # noqa: E402
import handouts as HO  # noqa: E402
import events as EV  # noqa: E402
import adventures as AD  # noqa: E402
import pages as PG  # noqa: E402
import sandbox_check as SCK  # noqa: E402
import tastes as TS  # noqa: E402
import spotlight as SP  # noqa: E402
import tutorial_run as TU  # noqa: E402
import awards as AW  # noqa: E402
import practice as PR  # noqa: E402
import practice_tastes as PT  # noqa: E402
import rolled as RL  # noqa: E402
import nemeses as NM  # noqa: E402
import quirks as QK  # noqa: E402
import world_cards as WC  # noqa: E402
import tone as TN  # noqa: E402
import meaning as MN  # noqa: E402

PORT = 30777
STATE_FILES = {"campaign": os.path.join(HERE, "state.json"),
               "tutorial": os.path.join(HERE, "state-tutorial.json")}
SANDBOX_PROMPT = ("SANDBOX MODE. This conversation is the test sandbox, not the campaign. Before anything "
                  "else, read sandbox/SANDBOX.md and follow it: it lists the only ways the sandbox differs "
                  "from CLAUDE.md, and everything else in CLAUDE.md applies here exactly as in the campaign, "
                  "so that a test shows the real thing. SANDBOX.md changes from time to time; if you read an "
                  "older version earlier in this conversation, read it again now. Only ever change sandbox "
                  "things (the '(Tutorial)' copies of the PCs, sandbox scenes, sandbox actors and sandbox "
                  "records), never a real PC, a campaign scene or a campaign record, and give every DM "
                  "Helper, Scene Maker and DM Tools call space: \"sandbox\". RULE ZERO (Dustin's rule): "
                  "NEVER speak, act, think or decide for a player character (any character a player "
                  "controls): no dialogue, actions, expressions or reactions for them. Describe only the "
                  "world, the NPCs and the results of what the players said, then ask what they do. "
                  "One player's 'we' moves only their own PC: ask the others before their PCs go along. Tell no outcome (wound, cut, death, success) before the roll that decides it comes back. "
                  "In a fight code works out and applies every attack (its '[Fight, ...]' lines); other harm "
                  "you name with a '> Damage:' line. Never tell the players to edit a sheet.")
TUTORIAL_PROMPT = SANDBOX_PROMPT      # the old name, kept for anything that still reads it
CAMPAIGN_PROMPT = ("RULE ZERO (Dustin's rule): NEVER speak, act, think or decide for a player "
                   "character (any character a player controls): no dialogue, actions, expressions or "
                   "reactions for them. Describe only the world, the NPCs and the results of "
                   "what the players said, then ask what they do. "
                   "One player's 'we' moves only their own PC: ask the others before their PCs go along. Tell no outcome (wound, cut, death, success) before the roll that decides it comes back.")


def live_logdir(name):
    """The logs folder: logs\\ when the bridge runs (`python bridge.py`: Start Malus, restart-bridge.mjs), a fresh
    folder of its own when it is only imported (the panel's unit tests), so a test run never writes fake lines
    into the live bridge.log, do.log or usage.jsonl (found on the PC 2026-11-27)."""
    if name == "__main__":
        return os.path.join(HERE, "logs")
    return tempfile.mkdtemp(prefix="malus-bridge-test-logs-")


LOGDIR = live_logdir(__name__)
LOG = os.path.join(LOGDIR, "bridge.log")
DM_MODEL = "claude-sonnet-5-5"   # the DM's model (Dustin chose Sonnet on 2026-11-14 to save usage)
# The sandbox DM runs on DM_MODEL too (brief test-sandbox.md): a test shows what the campaign would do.
RESUME_HOURS = 8         # a gap longer than this starts a fresh DM conversation (checked at start-up
                         # and before each prompt, so a bridge left running never carries a night over)
# Set for every DM process (campaign and sandbox). MALUS_PANEL: voice.py's Stop hook stays quiet,
# the bridge speaks. ENABLE_CLAUDEAI_MCP_SERVERS=false (2026-11-18): the DM reads typed text from
# players, so the claude.ai account connectors (Gmail, Google Drive, Microsoft 365, Claude Docs)
# are never loaded for it; foundry-mcp (from ~/.claude.json) is the only MCP server it needs.
DM_ENV = {"MALUS_PANEL": "1", "ENABLE_CLAUDEAI_MCP_SERVERS": "false"}
CLOCK_LINE = "[Clock %H:%M, real time at the table]"   # top of every prompt, both modes (CLAUDE.md, "Table care")
os.makedirs(LOGDIR, exist_ok=True)

# DM Helper eyes: settings, logs, and what the table's client last said about the game.
WATCH_CONFIG = os.path.join(HERE, "watch-config.json")
ALERT_LOG = os.path.join(LOGDIR, "alerts.log")
PROMPT_LOG = os.path.join(LOGDIR, "prompts.log")
LOCAL_CONFIG = os.path.join(HERE, "local-config.json")
SCREEN_LOG = os.path.join(LOGDIR, "screen.log")
SCRIBE_DIR = os.path.join(HERE, "scribe")
ENGINE = None    # the local model process (local_model.Engine), made in main()
SCRIBE = None    # the scribe (scribe.Scribe), made in main()
NPC_DIR = os.path.join(DM_DIR, "npcs")
NPCS = None      # the campaign conversation's card recall (npc_cards.Recall), made in main()
# Loaded adventures (issue #55, the table half; adventures.py): the packs, and the DM Helper's copy of which are
# waiting, started or finished (POST /adventures), kept on disk so a restarted bridge knows. Campaign only.
ADVENTURE_DIR = os.path.join(DM_DIR, "adventures")
ADVENTURE_STATE_FILE = os.path.join(HERE, "state-adventures.json")
NEMESIS_STATE_FILE = os.path.join(HERE, "state-nemeses.json")   # the DM Helper's copy of the living nemeses (nemeses.py, #98)
NEMESIS_STATE = {"campaign": [], "tutorial": []}
NEMESIS_LOCK = threading.Lock()
ADVENTURE_STATE = {}   # mode -> {slug: {state, part, visited, startedOn}}
ADVENTURE_LOCK = threading.Lock()
# The test sandbox's own files (never the campaign's): cards, handouts, its log, the stocked start, findings
SANDBOX_DIR = os.path.join(DM_DIR, "sandbox")
SANDBOX_NPC_DIR = os.path.join(SANDBOX_DIR, "npcs")
SANDBOX_HANDOUT_DIR = os.path.join(SANDBOX_DIR, "handouts")
SANDBOX_START = os.path.join(SANDBOX_DIR, "start")
SANDBOX_LOG = os.path.join(SANDBOX_DIR, "sandbox-log.md")
# World cards and scene summaries (#114, world_cards.py): what the DM made up that lasts and is not a person, and the
# DM's own two-to-four-line summary of each scene, one file a night. The sandbox keeps its own of each.
WORLD_DIR = os.path.join(DM_DIR, "world")          # the sandbox's: SANDBOX_DIR\\world (world_folder)
SCENE_DIR = os.path.join(DM_DIR, "scenes")         # the sandbox's: SANDBOX_DIR\\scenes (scene_folder)
WORLD_REL = {"campaign": "world\\", "tutorial": "sandbox\\world\\"}
SCENE_REL = {"campaign": "scenes\\", "tutorial": "sandbox\\scenes\\"}


def world_folder(mode):
    """A mode's world cards (read when asked, so a test that moves SANDBOX_DIR moves these too)."""
    return os.path.join(SANDBOX_DIR, "world") if mode == "tutorial" else WORLD_DIR


def scene_folder(mode):
    """A mode's scene summaries, one file a night."""
    return os.path.join(SANDBOX_DIR, "scenes") if mode == "tutorial" else SCENE_DIR


WORLD_PEEK = {}        # mode -> the peek endpoint's own recall (POST /world-peek), never the DM's
WC_NONE = {"block": "", "npcs": [], "handed": [], "place": None, "wanted": []}
# Matching by meaning (meaning.py, #114 Build 3): a player's own line in other words points to a card, world or NPC, as
# one "[Maybe meant ...]" line after the world block (never its summary). Settings: world-config.json (the switch, read
# on each use). The model loads in the background in main() and is never downloaded by the bridge; MEANING stays None
# in the unit tests, so a test run on the PC never loads it. Runtime state (card vectors, its status): panel\cache\.
WORLD_CONFIG = os.path.join(HERE, "world-config.json")
MEANING_CACHE = os.path.join(HERE, "cache")
NPC_REL = {"campaign": "npcs\\", "tutorial": "sandbox\\npcs\\"}
MEANING = None
# The Tone line (tone.py, #114 Build 2): Dustin's mood line at the end of every story prompt until he clears it, one a
# mode, kept in panel\tone.json (runtime state). TONE_SEEN: whether the last prompt of each sort carried it (GET /tone,
# the PC test): {mode: {"story" | "startup" | "handover" | "desk": {"t", "kind", "tone"}}}, never a prompt's text.
# Bound to its file only in main(), so a unit test run on the PC never meets a Tone Dustin has set.
TONE_FILE = os.path.join(HERE, "tone.json")
TONE = TN.Tone(None)
TONE_SEEN = {}
# The guided tutorial (issue #101): its start set and lessons, and the run's record while one runs (tutorial_run.py)
TUTORIAL_DIR = os.path.join(SANDBOX_DIR, "tutorial")
TUTORIAL_RUN_FILE = os.path.join(HERE, "tutorial-run.json")
TUTORIAL_LOCK = threading.Lock()
CAMPAIGN_LOG = os.path.join(DM_DIR, "campaign-log.md")
FINDINGS_DIR = os.path.join(SANDBOX_DIR, "findings")
NPCS_SANDBOX = None    # the sandbox conversation's card recall, made in main()
FINDINGS_LOCK = threading.Lock()
CLERK = None     # the rules clerk (rules_clerk.Clerk), made in main()
RULES_LOG = os.path.join(LOGDIR, "rules.log")
RULES_STORE = os.path.join(HERE, "rules.json")
RULES_GAPS = os.path.join(HERE, "rules-gaps.jsonl")   # questions the books couldn't answer, no names (#109)
TABLE_RULES = os.path.join(DM_DIR, "table-rules.md")
LOOKS = {"campaign": LK.Checker("campaign"), "tutorial": LK.Checker("tutorial")}   # the token-looks safety net
HEALTH = {"t": 0.0, "health": None}   # the last health block from health.js
# seen: last /observe from watch.js (it posts every few seconds); mode: the active scene's ("campaign" or
# "tutorial"), None until a post says; combat: a started fight on the active scene (2026-11-20)
TABLE = {"seen": 0.0, "paused": False, "scene": None, "mode": None, "combat": False}
TABLE_ALIVE_SECONDS = 150    # a hidden GM window's heartbeat timer may only run once a minute
TABLEWATCH = RF.TableWatch()  # the seams the table's state posts show (refresh.py)
CONFIG_LOCK = threading.Lock()
# Fresh conversations (refresh.py): settings, the token log, the refresh records (logs\refresh-<mode>-<stamp>.json)
REFRESH_CONFIG = os.path.join(HERE, "refresh-config.json")
USAGE_LOG = os.path.join(LOGDIR, "usage.jsonl")
# The table hand (table_hand.py): settings, its log, the chores hand.js runs, what hand.js last said of the table
HAND_CONFIG = os.path.join(HERE, "hand-config.json")
HAND_LOG = os.path.join(LOGDIR, "hand.log")
HAND = None      # the table hand (table_hand.Hand), made in main()
CHORES = TH.Chores(log=lambda m: _append(HAND_LOG, m))
HAND_STATE = {}  # mode -> {t, scene, tokens: [{id, name}], score: {...}} from hand.js (POST /hand-state)
HAND_STATE_SECONDS = 60         # older than this, the bridge doesn't know who is on the map
MUSIC_LIBRARY = os.path.join(DM_DIR, "foundry", "music-library.json")
# The scribe's stand-in: since when the local model hasn't been ready, whether a stand-in pass is running
STANDIN = {"down_since": None, "on": False, "mode": "campaign", "final_done": set(),
           "hold_local_until": 0}   # the PC test's own switch (POST /hand-test {hold_local}): the scribe sees no local model
# The gatekeeper (gate.py): the warm Haiku that sorts typed lines, its log, when hand.js was last heard from
GATE = None      # G.Gate, made in main()
GATE_LOG = os.path.join(LOGDIR, "gate.log")
# What each player enjoys (tastes.py, issue #77): one note per player in dm-kit/players/, shared by both modes
PLAYERS_DIR = os.path.join(DM_DIR, "players")
TASTES = TS.Notes(PLAYERS_DIR)


def practice_notes():
    """The stand-ins' notes (issue #100 Build 3): players/practice/, beside the players' own."""
    return TS.Notes(os.path.join(TASTES.folder, "practice"), config_path=TASTES.config_path)

TASTES_STATE = os.path.join(HERE, "state-tastes.json")     # which session dates have been read, and the tries
TASTES_LOG = os.path.join(LOGDIR, "tastes.log")             # never a note's text, never an answer's words
TASTES_TRIED = set()            # (mode, date) tried this bridge run: one try a run, three in all
TASTES_TRIES = 3
TASTES_READ_SECONDS = 120       # as the scribe stand-in's
TASTES_LOCK = threading.Lock()  # one read at a time; the note files
# Spotlight moments (spotlight.py, issue #100 Build 2): the sheet is dm-kit/players/spotlight-<mode>.json, private as
# the notes are (in the DM's prompts only; a log line holds counts, never a name or a kind)
SPOT_LOCK = threading.Lock()    # one change to a sheet at a time
SPOT_TEST_TABLE = {}            # the PC test's made-up table for the sandbox: {mode: {login name: PC}}
SPOT_LIVE = False               # set by main(): a bridge imported by a unit test never writes a sheet
HAND_SEEN = {"t": 0.0}          # the last POST /hand-state from any mode: someone is there to post "Table help"
GATE_TAKE_SECONDS = 10          # a Table help chore hand.js hasn't taken in this long: taken back, the line to the DM
GATE_DONE_SECONDS = 45          # one taken and not done in this long (a request waits up to 10 s for music): the DM
GATE_HOLD = {}                  # mode -> (off | watch | on, until): the PC test's own switch (POST /gate {mode, set,
                                # seconds}), never written to hand-config.json, gone when the bridge restarts
# The fight desk (fight_desk.py): its switch and the guide's sections, its fixed head, its folder, the start-up check
FIGHT_CONFIG = os.path.join(HERE, "fight-config.json")
FIGHT_HEAD = os.path.join(DM_DIR, "fight", "HEAD.md")
FIGHT_FOLDER = FD.FOLDER
FIGHT_CHECK = {"t": None, "missing": [], "tokens": None, "error": None}   # the last build of the desk's folder
FIGHT_HOLD = {}                 # mode -> (haiku | sonnet, until): the PC test's own switch (POST /fight {mode, set,
                                # seconds}), never written to fight-config.json, gone when the bridge restarts
PENDING_SECONDS = 600           # a brief whose fight never sent a message in this long is dropped
# The session opening (opening.py): its settings; how long the clip may take to render before the words go unvoiced
OPENING_CONFIG = os.path.join(HERE, "opening-config.json")
OPENING_RENDER_SECONDS = 30
LOST = re.compile(r"no conversation found|could not (?:find|resume)|session[^\n]{0,40}not found", re.I)
# Gather the table (gather.py): its settings, its log, the PC test's own switch
GATHER_CONFIG = os.path.join(HERE, "gather-config.json")
GATHER_LOG = os.path.join(LOGDIR, "gather.log")
GATHER_HOLD = {}                # mode -> {"set": {wait_seconds?, fight?}, "until": t}: the PC test's own switch (POST
                                # /gather {mode, set, seconds}), never written to gather-config.json, gone at a restart
# Do lines (do_lines.py): their settings and log, the PC test's own switch, the counts and last results for GET /do
DO_CONFIG = DL.CONFIG_PATH
DO_LOG = os.path.join(LOGDIR, "do.log")
DO_HOLD = {}                    # mode -> ({lines?, state?}, until): the PC test's own switch (POST /do {mode, set,
                                # seconds}), never written to do-config.json, gone at a restart
DO_STATS = {}                   # mode -> {counts..., "last": [recent results], "last_failure": {...}}
# XP by the book (awards.py, issue #97): one open proposal per mode, on disk beside the other runtime state (out of the
# repo: state-*.json), and the log of every approval
AWARDS = {}                     # mode -> AW.Book
AWARDS_LOCK = threading.Lock()  # one approval at a time
AWARDS_LOG = os.path.join(LOGDIR, "awards.log")


def awards_path(mode):
    return os.path.join(HERE, f"state-awards-{'tutorial' if mode == 'tutorial' else 'campaign'}.json")


def awards_book(mode):
    m = "tutorial" if mode == "tutorial" else "campaign"
    if m not in AWARDS:
        AWARDS[m] = AW.Book(awards_path(m))
    return AWARDS[m]
# why every line of a chore failed (do_lines.UNFIXABLE: no fix turn for the first two)
DO_WHY = {"elsewhere": "the players are on the other space's scene now: nothing was changed",
          "unreachable": "no Gamemaster window is taking changes now (the table's window is closed, or not on this "
                         "space's map): nothing was changed",
          "no answer": "the table's window took the change and did not answer in {s} s: check it before you make it again"}


ROLL_CONFIG = RD.CONFIG
ROLL_LOG = os.path.join(LOGDIR, "roll-desk.log")
ROLL_DESK = None                # RD.Desk, made in main(): one warm Haiku for both modes, one telling at a time
ROLL_CHECK = {"t": None, "missing": [], "tokens": None, "error": None}   # the last cut of the desk's instructions
DESK_KINDS = ("nudgedesk", "watchdesk")   # Build 2's desk turns: unprompted, not shown as the DM thinking
BLOWS_CONFIG = os.path.join(HERE, "blows-config.json")   # routine blows told by code (blows.py, #88): code | dm per mode
BLOWS_LOG = os.path.join(LOGDIR, "blows.log")
BLOW_HOLD = {}                  # mode -> (set, until[, mute]): the PC test's own switch (POST /blows), memory only.
                                # mute: what the fight engine sends for the holder is kept for the test, no turn made
ROLL_HOLD = {}                  # mode -> {set?, wait?, timeout?, until}: the PC test's own switch (POST /rolldesk),
                                # memory only; it can hold a mode with the DM, never switch one on

HANDOVER_DIR = os.path.join(HERE, "handover")    # the campaign's note; the sandbox's lives in SANDBOX_DIR


def note_path(mode):
    """Where this mode's DM writes its handover note: panel\\handover\\campaign.md, sandbox\\handover.md
    (refresh.note_rel says the same from the DM's folder). Module paths, so a test can point them elsewhere."""
    return os.path.join(SANDBOX_DIR, "handover.md") if mode == "tutorial" else os.path.join(HANDOVER_DIR, "campaign.md")


def archive_note(mode, why="archived"):
    """Move a mode's handover note into panel\\logs (a new night, New session, a sandbox reset): a fresh
    conversation is never handed an old night's note. Returns the new path or None."""
    p = note_path(mode)
    if not os.path.isfile(p):
        return None
    dst = os.path.join(LOGDIR, time.strftime(f"handover-{mode}-%Y-%m-%d_%H%M%S-{why}.md",
                                             time.localtime(os.path.getmtime(p))))
    try:
        os.replace(p, dst)
        return dst
    except OSError as e:
        log(f"handover note not archived ({mode}): {e!r}")
        return None


def cfg():
    with CONFIG_LOCK:
        return W.load_config(WATCH_CONFIG)


def set_cfg(**changes):
    with CONFIG_LOCK:
        c = W.load_config(WATCH_CONFIG)
        c.update(changes)
        W.save_config(WATCH_CONFIG, c)
        return c


def lcfg():
    return L.load_config(LOCAL_CONFIG)


def wake_local():
    """Someone talked to the DM: the local model starts (in the background) if it is off."""
    if ENGINE is not None:
        threading.Thread(target=ENGINE.ensure, daemon=True).start()


def _append(path, msg):
    try:
        with open(path, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except Exception:
        pass

# Player handouts: the DM writes handouts\<id>.json (see handouts\README.md); the panel on the
# GM's Foundry turns each into a journal entry that only the named players can see.
HANDOUT_DIR = os.path.join(DM_DIR, "handouts")
FOUNDRY_DATA = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data")
WORLD_HANDOUTS = os.path.join(FOUNDRY_DATA, "worlds", "malus", "handouts")
WORLD_HANDOUTS_URL = "worlds/malus/handouts/"
ACTION_LOG_DIR = os.path.join(FOUNDRY_DATA, "malus-log")     # log.js's files: the record a bug report points at

# Private whispers to one player (see the docstring). An unclosed block runs to the end of the
# reply, so a forgotten [/whisper] never leaks a secret to the table.
WHISPER_FILE = os.path.join(HERE, "whispers.json")
WHISPER_BLOCK = re.compile(r"\[whisper\s*(?:to\s+)?([^\]]*)\]\s*(.*?)\s*(?:\[/whisper\]|$)", re.S | re.I)
WHISPER_LOCK = threading.Lock()
WHISPER_PROMPT = ("[Private whisper from {who}. Only you and {pc}'s player can see it; the other players "
                  "must not learn it. Answer {pc} inside a [whisper {pc}] ... [/whisper] block. Everything "
                  "outside a whisper block is read aloud to the whole table, so leave nothing outside it "
                  "unless the others would notice something too.]\n{text}")

TOOL_STATUS = {
    "Read": "reading the campaign log", "Grep": "looking up the rules", "Glob": "looking through the books",
    "Edit": "writing in the campaign log", "Write": "writing in the campaign log",
}


def log(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except Exception:
        pass


def claude_exe():
    for c in (shutil.which("claude"), os.path.expanduser(r"~\.local\bin\claude.exe")):
        if c and os.path.exists(c):
            return c
    return "claude"


class DM:
    def __init__(self, mode="campaign"):
        self.mode = mode
        self.state_file = STATE_FILES[mode]
        self.lock = threading.RLock()
        self.inbox = queue.Queue()
        self.gather = self._make_gather()   # the hold and the typing signal (gather.py): every put to the inbox for a
        self.proc = None                    # typed line goes through it
        self.busy = False
        self.status = "ready"
        self.turn_text = []
        self.turn_done = threading.Event()
        # DM Helper eyes (watch.py): table events since the DM last spoke, its turns, alert timing
        self.ev_lock = threading.Lock()
        self.events = []
        self.spans = []           # [start, end or None] of recent DM turns: GM-login changes in them are the DM's own
        self.sched = W.AlertScheduler()
        self.turn_kind = None     # "alert" / "quiet" turns are unprompted: no history entry, not shown as busy
        self.turn_whisper = None  # the PC whose private whisper this turn answers (_keep_private)
        self.turn_alerts = []
        self.turn_outcome = None
        self.recent_chat = []     # (t, author, text) of recent table chat, held or sent, for the chat screen
        self.ready = RC.ReadyCheck()   # the ready check (ready.py): "> Table: ready check" or the GM's button
        self._fresh_init()
        self.state = self._load()
        if not any(e.get("role") == "dm" for e in self.state["history"]):
            self.mark_scene(SC.NEW_SESSION)        # a session with no opening yet (a resumed one has had it)
        self.delivered = 0        # turn_text parts already shown this turn (the early beat)
        self.early_sent = False
        threading.Thread(target=self._worker, daemon=True).start()

    # Fresh conversations (refresh.py): what the bridge keeps between turns to know when to refresh. Runtime
    # only; the sizes, failures and tonight's whispers live in self.state (state*.json). Made on first use too,
    # so a DM built without __init__ (the unit tests) has them.
    _FRESH = {
        "seams": dict,                     # seam name -> when, since the last turn began
        "roll_pending": lambda: False,     # the last DM reply asked for a roll that hasn't come back
        "fight_said": lambda: None,        # when the DM's "> Combat: start" was, until its "> Combat: end"
        "refresh_asked": lambda: False,    # POST /refresh: at the next moment no block forbids
        "refresh_keep": lambda: None,      # POST /refresh's own number of exchanges to carry (None: the setting's)
        "prefix": list,                    # blocks for the top of the next prompt ("the refresh did not happen")
        "squeezed": lambda: False,         # Claude Code compacted the conversation by itself
        "rebase": lambda: False,           # measure the start again at the end of this turn (after a squeeze)
        "lost": lambda: False,             # the conversation could not be resumed
        "resumed": lambda: False,          # the running process was started with --resume
        "turn_proc": lambda: None,         # the process the current turn was sent to
        "turn_new_conv": lambda: False,
        "turn_reply": str,                 # a handover or start-up turn's own answer (never delivered)
        "meter": U.TurnMeter,
        "last_refresh": lambda: None,      # the last refresh record, for GET /refresh
        # the table hand (table_hand.py): what this turn delivered to the table [(clip, text)], the after-reply
        # runner (one call at a time per mode), and the quiet checks under way
        "turn_public": list,
        "reply_runner": lambda: None,
        "quiet_checking": lambda: False,
        "scene_due": lambda: None,         # why the table must be told what the characters see (scene.py), or None
        "scene_since": float,              # when it was set
        "scene_place": lambda: None,       # the map it is for, when it is a new map
        "scene_asked": lambda: None,       # the reason this turn's prompt carried (only its reply answers it)
        "story_at": float,                 # when a reply with story in it last went out (scene.py)
        "told_place": lambda: None,        # the map the table was last told about
        "turn_began": float,
        "arrivals": SC.Arrivals,           # players who joined mid-session: a private catch-up on the next turn
        # the gatekeeper (gate.py): the lines in order, who last typed when, watched lines waiting for the DM's reply
        "sorter": lambda: None,
        "gate_spoke": dict,
        "gate_watch": list,
        "gate_n": int,
        "gate_open": dict,                 # gid -> the line, while hand.js runs its request (gate_done)
        # the fight desk (fight_desk.py): the fight it tells, a fight the DM's last reply handed it, the brief this
        # turn's reply carried, the desk this turn went to (None: the DM), the last fight's record (GET /fight)
        "desk": lambda: None,
        "desk_pending": lambda: None,
        "turn_brief": lambda: None,
        "turn_desk": lambda: None,
        "desk_last": lambda: None,
        # the session opening (opening.py): the one playing now (an OP.Run), or None
        "opening": lambda: None,
        # gather the table (gather.py): how many typed lines and rolls this turn answers, how long the first waited
        "turn_lines": int,
        "turn_held_ms": lambda: None,
        "recover_lines": lambda: (0, None),
        # Do lines (do_lines.py): failed lines waiting for the next prompt (or a fix turn), the "ok: ..." facts for it,
        # failures that came while the turn that wrote them still ran, why the next prompt gets the table's state,
        # and a count of turns (a line's results know which turn wrote it)
        "do_fails": list,
        "do_facts": list,
        "do_told_off": lambda: False,      # the DM was told Do lines are off: the next prompt once they are on says so
        "do_pending": list,
        "do_state_due": lambda: None,
        "turn_seq": int,
        # NPC state (roster.py, issue #24): the "Who is here" list npc.js posts, and the turn whose reply had "> NPC:" or
        # "> Move:" lines (its history entries carry doSeq, so combat.js and fight.js wait for those lines to run first)
        "roster": RO.Roster,
        # loaded adventures (adventures.py, issue #55): the scene notes this conversation has been handed
        "adventures": lambda: AD.Handover(ADVENTURE_DIR, log=log),
        # the guide's look-ups (pages.py, #89): the parts this conversation has been brought, and this turn's
        "pages": lambda: PG.Bringer(DM_DIR, log=log),
        "turn_parts": list,
        "page_events": set,                # events the bridge knew itself, for the next DM prompt's look-ups (#108)
        "turn_do_seq": lambda: None,
        # the roll desk (roll_desk.py): the open tests of the DM's last reply that asked for any, the ones it closed (a
        # late roll of one goes to the DM, never "unasked"), that reply's raw text (the unasked roll's guard), rolls that
        # came while a turn ran (routed when it ends), what the desk told since the DM's last prompt (the Told block),
        # when each player was last told a roll wasn't asked for, a conversation told the desk is on, and counts
        "roll_tests": list,
        "roll_old": list,
        "roll_last_dm": lambda: None,
        "roll_parked": list,
        "roll_told": list,
        "blow_book": BL.Book,              # this fight's blow lines (blows.py, #88)
        "blow_told": list,                 # {said, result}: routine blows code told since the holder's last prompt
        "blow_ask": lambda: False,         # a fight started with no line in the set: the next prompt asks for some
        "blow_muted": list,                # the PC test's mute: the lines the holder would have got (GET /blows)
        "blow_last": list,                 # the last five tellings (GET /blows)
        "blow_counts": dict,               # told, lines, dm: since the bridge started (GET /blows)
        "turn_orders": lambda: None,       # this piece of the reply's fight lines in the order written, for its entry
        "roll_posted": dict,
        "roll_said_pending": lambda: False,
        "roll_n": int,
        "roll_counts": dict,
        # Build 2: the DM's [if quiet] list for this mode ({pushes, used, t}; dropped on a new scene or a fight)
        "quiet_list": lambda: None,
        "tastes_q": lambda: TS.Quiz(),      # the quiz and the tastes check (tastes.py, issue #77)
        # world cards and scene summaries (world_cards.py, #114): the cards this conversation has been brought (made on
        # first use, _world), when a scene summary is owed (kept across conversations), and this turn's counts
        "world_rec": lambda: None,
        "scene_watch": WC.SceneWatch,
        "turn_world": list,
        "turn_scenes": int,
        "turn_meaning": int,                # cards a "Maybe meant" line pointed to this turn (meaning.py, Build 3)
    }

    def __getattr__(self, name):
        if name == "gather":                  # a DM built without __init__ (the unit tests) gets one too
            value = self._make_gather()
            object.__setattr__(self, name, value)
            return value
        make = DM._FRESH.get(name)
        if make is None:
            raise AttributeError(name)
        value = make()
        object.__setattr__(self, name, value)
        return value

    def _make_gather(self):
        return GA.Gather(lambda item: self.inbox.put(item), log=lambda m: log(f"gather ({self.mode}): {m}"),
                         write=lambda rec: GA.log_line(GATHER_LOG, dict(rec, mode=self.mode)))

    def _fresh_init(self):
        for name, make in self._FRESH.items():
            setattr(self, name, make())

    # ---------- saved state ----------
    def _load(self):
        st = {"session_id": None, "last_used": 0, "history": []}
        try:
            with open(self.state_file, encoding="utf-8") as f:
                st.update(json.load(f))
        except Exception:
            pass
        if self._stale(st):
            self._archive(st)
            st = {"session_id": None, "last_used": 0, "history": [], **self._carried(st)}
        return st

    def forget_opening(self):
        """The sandbox reset: no recap's opening has played. True when one had."""
        with self.lock:
            if self.state.pop("opening_played", None) is None:
                return False
            self._save()
        return True

    @staticmethod
    def _carried(st):
        """What a new night's state keeps from the old one: the recap whose opening played (each plays once)."""
        return {"opening_played": st["opening_played"]} if st.get("opening_played") else {}

    @staticmethod
    def _stale(st, now=None):
        """The 8-hour rule: a conversation unused for more than RESUME_HOURS belongs to an earlier night."""
        return (time.time() if now is None else now) - st.get("last_used", 0) > RESUME_HOURS * 3600

    def fresh_if_stale(self, now=None):
        """The 8-hour rule again before each prompt (2026-11-19, map #3): start-up is not enough,
        because Start Malus leaves a running bridge alone, so one conversation would carry on into
        the next night and fill up mid-play. A conversation unused for more than RESUME_HOURS is
        archived and a fresh one started, as _load() does at start-up, and the Claude Code process
        still holding the old one is ended. Never during a turn. Returns True when it started fresh."""
        now = time.time() if now is None else now
        with self.lock:
            if self.busy or not self.inbox.empty() or self._held():
                return False
            if not (self.state.get("session_id") or self.state.get("history")) or not self._stale(self.state, now):
                return False
            hours = (now - self.state.get("last_used", 0)) / 3600
            self.kill()                           # the old process holds the old conversation in memory
            self._archive(self.state)
            self.seams, self.roll_pending, self.prefix, self.squeezed, self.fight_said = {}, False, [], False, None
            self.refresh_asked, self.refresh_keep = False, None
            self.do_fails, self.do_facts, self.do_pending = [], [], []      # an earlier night's lines are gone
            self.do_told_off = False
            self._roll_forget()
            self._blow_forget()
            self.scene_watch = WC.SceneWatch()    # no scene of an earlier night is owed a summary (#114)
            self.state = {"session_id": None, "last_used": now, "history": [], **self._carried(self.state)}
            self._save()
        log(f"{self.mode}: {hours:.1f} h since the DM was last used (over {RESUME_HOURS} h): "
            "conversation archived to panel\\logs, a fresh one starts with this prompt")
        self.mark_scene(SC.NEW_SESSION)
        return True

    def _archive(self, st):
        if st.get("history") or st.get("session_id"):
            archive_note(self.mode)              # tonight's handover note goes with tonight's conversation
        if st.get("history"):
            prefix = "session-" if self.mode == "campaign" else f"{self.mode}-"
            name = time.strftime(prefix + "%Y-%m-%d_%H%M%S.json", time.localtime(st.get("last_used") or time.time()))
            with open(os.path.join(LOGDIR, name), "w", encoding="utf-8") as f:
                json.dump(st, f, indent=1)

    def _save(self):
        tmp = self.state_file + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.state, f, indent=1)
        os.replace(tmp, self.state_file)

    def add(self, role, text, **extra):
        with self.lock:
            entry = {"role": role, "text": text, "t": time.time(), **extra}
            self.state["history"].append(entry)
            self.state["last_used"] = time.time()
            self._save()
            count = len(self.state["history"])
        if role == "dm":     # the Gamemaster window posts it in Foundry's chat at once (GET /events, chat-story.js)
            HUB.publish("reply", mode=self.mode, count=count)
        if self.mode == "tutorial" and PRACTICE is not None:   # a practice night's transcript and DM turns (#100)
            PRACTICE.entry(entry)
        return entry

    def snapshot(self, since=0):
        with self.lock:
            h = self.state["history"]
            # an unprompted turn (alert, quiet, handover, start-up) isn't shown as the DM thinking: watches and
            # refreshes are invisible. A player who writes during a refresh sees "the DM is checking its notes".
            silent = self.turn_kind in ("alert", "quiet", "fix") + DESK_KINDS + RF.KINDS and self.inbox.empty()
            busy = (self.busy and not silent) or not self.inbox.empty()
            status = "checking its notes" if self.turn_kind in RF.KINDS else self.status
            waiting = (self.gather.waiting(time.time(), self.gather_cfg()["typing_fresh_seconds"])   # gather.py
                       or self._roll_wait_view())                       # the roll desk's wait for a test's rollers
            return {"busy": busy, "status": status if busy else "ready", "waiting": waiting,
                    "count": len(h), "history": h[since:], "session": self.state.get("session_id"),
                    "alerts_on": cfg()["alerts_on"], "scribe_on": lcfg()["enabled"],
                    "local": ENGINE.status() if ENGINE else {"state": "off", "reason": ""},
                    "table": {"seen_ago": round(time.time() - TABLE["seen"], 1), "paused": TABLE["paused"],
                              "state": self.state.get("table_state", "play")},
                    "ready": self.ready.view(time.time()),
                    "tastes": self.tastes_q.view(),      # who is asked and who answered: never a note's text
                    "mode": self.mode, "opening": self.opening.view() if self.opening is not None else None}

    # ---------- DM Helper eyes ----------
    def live(self):
        """A session is under way: the DM has a conversation, has spoken in it, and someone has
        said something in the last two hours (a game left overnight isn't under way)."""
        with self.lock:
            return (bool(self.state.get("session_id")) and time.time() - self.state.get("last_used", 0) < 2 * 3600
                    and any(e["role"] == "dm" for e in self.state["history"]))

    def observe(self, events, now=None):
        """Events from watch.js: keep the ones that aren't the DM's own doing, note alerts and activity.
        Returns the ids of the watches whose trip was kept (watch.js then marks them spent)."""
        now = time.time() if now is None else now
        c = cfg()
        with self.ev_lock:
            spans = [tuple(s) for s in self.spans]
        kept = [e for e in events if isinstance(e, dict) and W.keep_event(e, spans, now)]
        if not kept:
            return []
        with self.ev_lock:
            self.events.extend(kept)
            del self.events[:-500]                          # a long quiet stretch never grows without end
        items = W.alert_items(kept, zero_wounds=c["zero_wounds_alert"])
        lines = [a["line"] for a in items]
        if lines:
            self.sched.add(lines, now, busy=self.busy or not self.inbox.empty() or self._held(), items=items)
            log(f"alert ({self.mode}): " + " | ".join(lines))
        for e in kept:
            if e.get("kind") == "presence":           # a player joining while a session runs (scene.py)
                here = TABLE.get("mode") in (None, self.mode)
                self.arrivals.presence(e.get("who"), e.get("pc"), bool(e.get("on")), float(e.get("t") or now),
                                       running=here and self.live() and self.scene_due not in SC.OPENINGS)
        if any(not e.get("gm") and e.get("kind") not in ("pause", "upkeep", "hold") for e in kept):
            self.sched.activity(now)              # a player did something: the quiet-table timer starts over
        return [a.get("id") for e in kept for a in (e.get("alerts") or []) if isinstance(a, dict)]

    def tick(self, now, c, rc=None):
        """Called twice a second: queue a refresh, an alert or a quiet-table turn when one is due. None while the fight
        desk has a fight: the DM's refresh, alerts and nudges wait until it is back."""
        self._gather_check(now)
        self._roll_tick(now)
        self._ready_events(self.ready.tick(now))
        self._tastes_events(self.tastes_q.tick(now, TASTES.cfg()["quiz_wait_seconds"]) if self.tastes_q.is_open() else [])
        self._opening_tick(now)
        self._gate_overdue(now)
        if self._held():
            return       # lines or rolls are held (gather.py, the roll desk's wait): no refresh, alert or quiet-table turn
        p = self.desk_pending
        if p is not None and self.desk is None and now - p["t"] > PENDING_SECONDS and self.inbox.empty() and not self.busy:
            self.desk_pending = None
            log(f"fight desk ({self.mode}): no message came for the fight in {PENDING_SECONDS} s; the brief is dropped")
        if self.desk is not None or self.desk_pending is not None:
            return
        idle = not self.busy and self.inbox.empty()
        if idle and self.refresh_due(now, rc or RF.load_config(REFRESH_CONFIG)):
            return
        if TABLE.get("mode") and TABLE["mode"] != self.mode:
            return       # the table is on the other mode's scene: this conversation's nudges and alerts wait
        alive = now - TABLE["seen"] < TABLE_ALIVE_SECONDS
        kind = self.sched.decide(now, c, idle=idle, live=self.live(), paused=TABLE["paused"], table_alive=alive,
                                 table_state=self.state.get("table_state", "play"))
        if kind == "quiet" and self.quiet_checking:
            return                                  # a check for this lull is still out
        if kind == "quiet" and self.nudge_desk_on():
            prev = self.sched.last_turn             # the roll desk writes the nudge itself (Build 2, decision 5)
            self.sched.fired(kind, now)
            self.inbox.put(("nudgedesk", {"t": now, "prev": prev, "minutes": c["quiet_minutes"]}))
            return
        if kind == "alert" and self._watch_take(now):
            return                                  # the roll desk tells the watch (Build 2, decision 6)
        if kind == "quiet" and HAND is not None and HAND.wants("quiet"):
            # the table hand decides first whether a push would help (only then does the DM get a turn)
            prev = self.sched.last_turn
            self.sched.fired(kind, now)             # one check per lull: the timer re-arms on the next activity
            self.quiet_checking = True
            threading.Thread(target=self.quiet_check, args=(now, c, prev), daemon=True).start()
            return
        if kind:
            self.sched.fired(kind, now)
            self.inbox.put((kind, ""))

    def quiet_check(self, t0, c, prev_turn):
        """The table hand's quiet check (off the worker thread). QUIET: no DM turn. NUDGE, no answer or anything
        off the menu: the DM gets today's quiet-table prompt unchanged and still decides."""
        try:
            with self.lock:
                hist = list(self.state["history"])
            with self.ev_lock:
                held = [(W.who_name(e.get("author")), e.get("text") or "") for e in self.events
                        if e.get("kind") == "chat" and not e.get("machine")]
            prompt = TH.quiet_prompt(hist, c["quiet_minutes"], held)
            ans, secs = HAND.ask("quiet", prompt, mode=self.mode)
            verdict = TH.parse_quiet(ans)
            if ans is not None and verdict is None:
                HAND.off_menu += 1
            woke = self.sched.last_activity > t0 or self.busy or not self.inbox.empty() or self._held()
            if verdict == "QUIET":
                self.sched.last_turn = prev_turn      # no turn was sent: alerts aren't held back by one
                did = "no turn"
            elif woke:
                did = "no turn: the table woke meanwhile"
            else:
                self.inbox.put(("quiet", ""))
                did = "the DM gets the nudge"
            _append(ALERT_LOG, f"{self.mode}: quiet-table check: {verdict or ('off the menu' if ans is not None else 'no answer')}, {did}")
            HAND.write_log(self.mode, "quiet", ans, did, secs)
        except Exception as e:
            log(f"quiet check error ({self.mode}): {e!r}")
            if not (self.busy or not self.inbox.empty() or self._held()):
                self.inbox.put(("quiet", ""))        # never lose today's nudge to the helper
        finally:
            self.quiet_checking = False

    # ---------- fresh conversations (refresh.py) ----------
    def facts(self, now=None):
        """What refresh.decide needs to know about this conversation now."""
        now = time.time() if now is None else now
        with self.lock:
            st = self.state
            ws = st.get("whispers") or []
            return {"idle": not self.busy and self.inbox.empty(),
                    # the table's own word on a fight once watch.js reports it; before that (a window not yet
                    # reloaded), the DM's own "> Combat: start" until its "> Combat: end"
                    "fight": TABLEWATCH.fight(self.mode) if TABLEWATCH.combat_known else
                             bool(self.fight_said and now - self.fight_said < RF.FIGHT_SAID_SECONDS),
                    "table_state": st.get("table_state", "play"),
                    "roll_pending": self.roll_pending,
                    "last_whisper_t": ws[-1].get("t") if ws else None,
                    "seams": dict(self.seams),
                    "last_activity": self.sched.last_activity, "last_reply_end": self.sched.last_reply_end,
                    "ctx": st.get("ctx"), "base": st.get("ctx_base"),
                    "asked": self.refresh_asked,
                    "failures": st.get("refresh_failures", 0), "last_fail_t": st.get("refresh_fail_t"),
                    "has_conversation": bool(st.get("session_id")),
                    "stale": self._stale(st, now),
                    "held": self._held(),     # lines are held (gather.py): refresh.blocks "lines held"
                    "elsewhere": bool(TABLE.get("mode")) and TABLE["mode"] != self.mode}

    def refresh_due(self, now, rc):
        """Queue a refresh when one is due now. True when it queued one."""
        try:
            why = RF.decide(self.facts(now), rc, now)
        except Exception as e:
            log(f"refresh check error ({self.mode}): {e!r}")
            return False
        if not why:
            return False
        self.refresh_asked = False
        self.inbox.put(("handover", why))
        return True

    def ask_refresh(self, keep=None):
        """POST /refresh: refresh at the next moment no block forbids, whatever the size. keep: carry that many
        exchanges instead of the setting's keep_exchanges, this once (the PC test's quiz uses it)."""
        with self.lock:
            has, stale = bool(self.state.get("session_id")), self._stale(self.state)
        if not has:
            return {"ok": False, "error": "this mode has no conversation to refresh yet"}
        if stale:
            return {"ok": False, "error": "this conversation is from an earlier night: the next message starts a fresh one"}
        if keep is not None and not (isinstance(keep, int) and not isinstance(keep, bool) and 0 <= keep <= 50):
            return {"ok": False, "error": "keep is a whole number of exchanges, 0 to 50"}
        self.refresh_asked, self.refresh_keep = True, keep
        log(f"refresh asked for ({self.mode})" + (f", carrying {keep} exchanges" if keep is not None else ""))
        return {"ok": True, "asked": True, **({"keep": keep} if keep is not None else {})}

    def refresh_status(self, now=None):
        """GET /refresh: sizes, the seam it would take, what blocks it, the last refresh."""
        now = time.time() if now is None else now
        rc = RF.load_config(REFRESH_CONFIG)
        f = self.facts(now)
        return {"mode": self.mode, "ctx": f["ctx"], "base": f["base"], "growth": RF.growth(f["ctx"], f["base"]),
                "grow_tokens": rc["grow_tokens"], "hard_grow_tokens": rc["hard_grow_tokens"], "on": rc["on"],
                "asked": f["asked"], "elsewhere": f["elsewhere"], "fight": f["fight"], "blocks": RF.blocks(f, now),
                "seam": RF.open_seam(f["seams"], f["table_state"], f["last_activity"], f["last_reply_end"], rc, now),
                "seams": f["seams"], "roll_pending": f["roll_pending"], "busy": self.busy,
                "turn_kind": self.turn_kind, "failures": f["failures"],
                "session": self.state.get("session_id"), "last": self.last_refresh,
                "table": {"mode": TABLE.get("mode"), "combat": TABLE.get("combat"),
                          "combat_known": TABLEWATCH.combat_known, "scene": TABLE.get("scene"),
                          "seen_ago": round(now - TABLE["seen"], 1) if TABLE["seen"] else None}}

    def mark_scene(self, why, place=None):
        """The table has not been told what the characters see here: each prompt asks for it until a reply with
        story in it, to a prompt that asked, goes out (_deliver). A newer reason replaces an older one. place: the
        new map it is for (a map the DM opens in the middle of a reply is told by the rest of that reply)."""
        self.scene_due, self.scene_since, self.scene_place = why, time.time(), place
        self._quiet_drop("the scene changed")
        if place:
            self.do_state_due = "a new map"             # the next prompt gets the table's state (do_lines.py)
        if why in SC.OPENINGS:
            self.arrivals.opening()
        log(f"scene due ({self.mode}): {why}")

    def _context(self, c, alerts=True):
        """Everything the DM Helper has for the next prompt: (alert lines, digest), and clear them. alerts=False (the
        fight desk's prompts): the alerts stay held for the DM's next prompt."""
        alerts = self.sched.take() if alerts else []
        with self.ev_lock:
            evs, self.events = self.events, []
        try:
            facts = W.fact_lines(evs)          # Wounds, conditions and items: the scribe's [table] lines
            if facts:
                self.feed("facts", lines=facts)
        except Exception as e:
            log(f"scribe feed error: {e!r}")
        return alerts, W.render_digest(evs, c["digest_max_lines"])

    # ---------- the local model: scribe feed and chat screen ----------
    def scribed(self):
        c = lcfg()
        return SCRIBE is not None and c["scribe"] and self.mode in c["scribe_modes"]

    def feed(self, kind, **fields):
        """One item for the scribe's feed (modes in scribe_modes only), whether or not the model runs."""
        if self.scribed():
            try:
                SCRIBE.append(self.mode, kind, **fields)
            except Exception as e:
                log(f"scribe feed error: {e!r}")

    def screen(self, line, author):
        """The chat screen: (send to the DM now?, how it was decided, label, ms)."""
        lc = lcfg()
        if W.NAMES_DM.search(line):
            return True, "named", "DM", 0
        if lc["enabled"] and lc["screen_chat"] and ENGINE is not None and ENGINE.ready():
            now = time.time()
            recent = [(a, t) for (ts, a, t) in self.recent_chat if now - ts < 300][-6:]
            with self.lock:
                tail = next((e["text"] for e in reversed(self.state["history"]) if e["role"] == "dm"), "")
            t0 = time.time()
            ans = ENGINE.call(L.screen_messages(line, author, recent, tail[-300:]), max_tokens=4, temperature=0,
                              timeout=float(lc["screen_timeout_seconds"]), priority=True)
            ms = int((time.time() - t0) * 1000)
            label = L.parse_label(ans)
            if label:
                return label != "TABLE", "model", label, ms
            return W.chat_for_dm(line), "rule", "none" if ans is None else "garbage", ms
        return W.chat_for_dm(line), "rule", "-", 0

    # ---------- Claude Code process ----------
    def _start(self):
        cmd = [claude_exe(), "-p", "--input-format", "stream-json", "--output-format", "stream-json",
               "--verbose", "--permission-mode", "acceptEdits",
               "--allowedTools", "mcp__foundry-mcp,Read,Grep,Glob,Edit,Write",
               "--model", DM_MODEL]
        cmd += ["--append-system-prompt", SANDBOX_PROMPT if self.mode == "tutorial" else CAMPAIGN_PROMPT]
        self.resumed = bool(self.state.get("session_id"))
        if self.resumed:
            cmd += ["--resume", self.state["session_id"]]
        env = dict(os.environ, **DM_ENV)          # see DM_ENV: quiet Stop hook, no claude.ai connectors
        log(f"starting ({self.mode}): " + " ".join(f"{k}={v}" for k, v in DM_ENV.items()) + " " + " ".join(cmd))
        self.proc = subprocess.Popen(cmd, cwd=DM_DIR, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=open(os.path.join(LOGDIR, "claude-stderr.log"), "a", encoding="utf-8"),
                                     text=True, encoding="utf-8", bufsize=1, creationflags=0x08000000)
        threading.Thread(target=self._reader, args=(self.proc,), daemon=True).start()

    def _tool_errors(self, ev):
        """Sandbox only: a DM tool call that came back as an error is saved as a finding by code,
        not by the DM's memory (brief test-sandbox.md, "The bug command")."""
        try:
            for c in (ev.get("message") or {}).get("content", []) or []:
                if not isinstance(c, dict) or c.get("type") != "tool_result":
                    continue
                body = c.get("content")
                if isinstance(body, list):
                    body = " ".join(x.get("text", "") for x in body if isinstance(x, dict))
                body = str(body or "").strip()
                if not (c.get("is_error") or re.match(r"^(Error|Failed)\b", body)):
                    continue
                name, args = (self.tools or {}).get(c.get("tool_use_id"), ("a tool", None))
                first = next((l.strip() for l in body.splitlines() if l.strip()), "(no text)")[:300]
                call = name.replace("mcp__foundry-mcp__", "")
                if isinstance(args, dict) and args.get("macroId"):
                    call += f" {args['macroId']}" + (f" {args.get('args', {}).get('action')}" if isinstance(args.get("args"), dict) and args["args"].get("action") else "")
                n = add_finding("tool error", f"{call}: {first}", who="the sandbox DM", mode=self.mode)
                log(f"tool error saved as finding #{n}: {call}")
        except Exception as e:
            log(f"tool error finding failed: {e!r}")

    tools = None     # tool_use id -> (name, input), this process's calls (for tool-error findings)
    offered = None   # the tool names the DM's processes said they have (their init events): the desk's are cut from it
    turn_whisper = None

    def _reader(self, proc, desk=None):
        """One Claude Code process's stream: the DM's, or the fight desk's (desk: its fight_desk.Desk). The desk's turns
        reach the table the same way; its errors, size and end are the fight desk's own (_desk_item)."""
        if self.tools is None:
            self.tools = {}
        for line in proc.stdout:
            try:
                ev = json.loads(line)
            except Exception:
                continue
            t = ev.get("type")
            if desk is not None and ev.get("session_id"):
                desk.session = ev["session_id"]
            if ev.get("session_id") and proc is self.proc and not (t == "result" and ev.get("is_error") and ev.get("num_turns") == 0):
                with self.lock:   # (a process the bridge has already ended never changes the conversation)
                    if self.state.get("session_id") != ev["session_id"]:
                        self.state["session_id"] = ev["session_id"]
                        self._save()
            if desk is not None and (desk.closed or self.turn_proc is not proc):
                if t == "result":                # what a closed desk still had buffered: never the DM's turn's text,
                    log(f"fight desk ({self.mode}): a late answer from a closed fight desk, not shown")   # beats or count
                continue
            if t == "assistant":
                self.meter.feed(ev)
                for c in (ev.get("message") or {}).get("content", []):
                    if c.get("type") == "text" and c.get("text", "").strip():
                        self.turn_text.append(c["text"])
                    elif c.get("type") == "tool_use":
                        n = c.get("name", "")
                        if desk is None and c.get("id") not in self.tools:
                            self.pages.saw(n, c.get("input"))   # its answer's look-up (pages.py, #89 Build 2)
                        self.tools[c.get("id")] = (n, c.get("input"))
                        if desk is not None:            # (by id: a block can come twice)
                            desk.calls[c.get("id")] = (n, c.get("input"))
                        self._early_beat()
                        if self.turn_kind not in RF.KINDS:
                            self.status = ("checking Foundry" if n.startswith("mcp__foundry") else
                                           TOOL_STATUS.get(n, "thinking"))
            elif t == "user" and self.mode == "tutorial":
                self._tool_errors(ev)
            elif t == "system" and ev.get("subtype") == "init":
                if desk is None and ev.get("tools"):          # (an MCP server that connects late is in a later one)
                    self.offered = sorted(set(self.offered or []) | {str(x) for x in ev["tools"]})
            elif t == "system" and ev.get("subtype") == "compact_boundary":
                if desk is None:
                    self._squeezed(ev)
                else:
                    log(f"fight desk ({self.mode}): Claude Code squeezed its conversation")
            elif t == "result":
                self._metered(ev, desk)
                if self.turn_kind in RF.KINDS:            # a handover or start-up turn: nothing reaches the table
                    self.turn_reply = "\n\n".join(self.turn_text).strip() or str(ev.get("result") or "").strip()
                    self.turn_outcome = "error" if ev.get("is_error") else "ok"
                    if ev.get("is_error"):
                        why = str(ev.get("result") or "") or " ".join(map(str, ev.get("errors") or [])) or "unknown error"
                        if desk is None and self.resumed and LOST.search(why):
                            self.lost = True
                        log(f"{'fight desk ' if desk else ''}{self.turn_kind} turn ({self.mode}) ended in an error: {why[:300]}")
                    if self.turn_proc is proc:
                        self.turn_done.set()
                    continue
                if desk is None and ev.get("is_error") and self.resumed:
                    why = str(ev.get("result") or "") + " " + " ".join(map(str, ev.get("errors") or []))
                    if LOST.search(why):                   # the conversation is gone: the worker starts a fresh one
                        self.lost = True
                        self.turn_outcome = "error"
                        log(f"{self.mode}: the conversation could not be resumed ({why.strip()[:200]})")
                        threading.Thread(target=self.kill, daemon=True).start()
                        if self.turn_proc is proc:
                            self.turn_done.set()
                        continue
                if desk is None and not ev.get("is_error"):
                    self.opening_hold()                # the opening's clip is read to its end first (opening.py)
                raw = "\n\n".join(self.turn_text).strip()
                text = "\n\n".join(self.turn_text[self.delivered:]).strip()
                if not text and not self.early_sent:
                    text = (ev.get("result") or "").strip()
                if text and not ev.get("is_error"):
                    text = self._take_notes(text)      # notes for the records first: cut, and filed (notes.py)
                    text = self._take_do(text)         # then Do lines: cut, and run by code (do_lines.py)
                    text = self._take_roll_briefs(text)   # then roll briefs, never shown (roll_desk.py)
                if desk is not None and not ev.get("is_error"):
                    if desk.back is None:
                        desk.back = FD.take_handback(raw or text)[1]
                    if desk.back is None and self.turn_kind in FD.KINDS:   # a telling, not its report (#74)
                        said = FD.self_talk(text)
                        desk.back = f'its telling spoke of itself ("{said}")' if said else None
                    if desk.back:                          # nothing of a hand-back reply is shown: the DM answers
                        log(f"fight desk ({self.mode}) hands the fight back: {desk.back}")
                        text = ""
                        self.turn_outcome = "handback"
                if text and not ev.get("is_error"):
                    text = self._keep_private(text)    # a whisper's answer without a block stays private
                    text = self._take_whispers(text)   # private notes never reach the table
                    text = self._take_table(text)
                    if W.is_quiet_reply(text):         # "> (quiet)": the DM chose to say nothing
                        text = ""
                        self.turn_outcome = "quiet"
                    else:
                        self.turn_outcome = "spoke" if (text or self.early_sent) else "nothing"
                if ev.get("is_error") and desk is not None:
                    self.turn_outcome = "error"             # the fight goes back to the DM (_desk_item)
                    log(f"fight desk ({self.mode}) turn ended in an error: {str(ev.get('result') or '')[:300]}")
                elif ev.get("is_error"):
                    self.turn_outcome = "error"
                    self.add("error", "The DM couldn't answer: " + (ev.get("result") or "unknown error")
                             + "\nIf it says you're signed out, run  claude auth login  once.")
                    with self.lock:   # a session that never got a reply can't be resumed
                        if not any(e["role"] == "dm" for e in self.state["history"]):
                            self.state["session_id"] = None
                            self._save()
                    threading.Thread(target=self.kill, daemon=True).start()
                elif text:
                    self._deliver(text, follows=self.early_sent)
                if not ev.get("is_error") and self.turn_outcome != "handback":
                    self._read_reply(NT.take(raw)[0], desk)   # (a note block is no story)
                    self._after_reply()
                    if self.turn_kind in ("player", "raw", "roll"):
                        self._gate_watched()
                self.turn_done.set()
        log(f"{'the fight desk' if desk else 'claude'} exited with {proc.wait()}")
        if self.proc is proc:
            self.proc = None
        if desk is not None and desk.proc is proc:
            desk.proc = None
        if self.turn_proc in (proc, None):     # never wake a turn that went to a newer process (a refresh)
            self.turn_done.set()

    def _read_reply(self, raw, desk=None):
        """What a finished reply means for a refresh: an open roll, a fight ended (a seam). The DM's "> Combat: start"
        with a fight brief hands the fight to the fight desk; the desk's "> Combat: end" ends its fight (no seam: the
        DM's next prompt carries the report first)."""
        try:
            if not raw or W.is_quiet_reply(raw):
                return                                   # nothing new asked: an earlier open roll stays open
            self.roll_pending = RF.asks_for_roll(raw)
            if desk is not None:
                if RF.ends_fight(raw):
                    desk.ended = True
                    self.fight_said = None
                    self.blow_book.clear()               # the fight's blow lines go with it (#88)
                return
            self._roll_reply(raw)                        # the roll desk: this reply's tests and roll briefs
            brief, self.turn_brief = self.turn_brief, None
            if RF.starts_fight(raw):
                self.fight_said = time.time()
                self._desk_offer(raw, brief)
            if RF.ends_fight(raw):
                self.seams["fight end"] = time.time()
                self.scene_watch.seam("fight end", self.seams["fight end"])
                self.fight_said = None
                self.blow_book.clear()                   # the fight's blow lines go with it (#88)
        except Exception as e:
            log(f"reply check error: {e!r}")

    # ---------- the table hand after each reply (table_hand.py): the score's mood, people now known ----------
    def _fight_on(self):
        try:
            return bool(self.facts()["fight"])
        except Exception:
            return bool(TABLE.get("combat"))

    def _after_reply(self):
        """A reply reached the table: hand its public text to the table hand (one call at a time per mode).
        Runs on the reader thread, so it only gathers and hands over; the call itself runs elsewhere."""
        try:
            if HAND is None or not self.turn_public:
                return
            c = HAND.cfg()
            reply = "\n\n".join(t for _, t in self.turn_public)
            why = TH.reply_skip(reply, self.turn_kind, self.turn_whisper, self._fight_on(), c)
            if why:
                HAND.write_log(self.mode, "reply", None, f"skipped: {why}", None)
                return
            clips = {clip for clip, _ in self.turn_public}
            players, before = [], ""
            with self.lock:
                for e in reversed(self.state["history"]):
                    if e.get("role") == "dm" and e.get("clip") in clips:
                        continue
                    if e.get("role") == "dm":
                        before = str(e.get("text") or "")
                        break
                    if e.get("role") in ("player", "roll") and not TH.dm_only(e):
                        players.insert(0, str(e.get("text") or ""))
            if self.reply_runner is None:
                self.reply_runner = TH.ReplyRunner(self._reply_job, log=log)
            self.reply_runner.submit({"players": players[-4:], "reply": reply, "before": before, "t": time.time()})
        except Exception as e:
            log(f"table hand after-reply error ({self.mode}): {e!r}")

    def _reply_job(self, items):
        """One after-reply call for these replies (the newest two at most), then the chores it asks for."""
        c = HAND.cfg()
        players = [p for it in items for p in it["players"]]
        reply = "\n\n".join(it["reply"] for it in items)
        before = items[0]["before"]
        if self._fight_on():
            HAND.write_log(self.mode, "reply", None, "skipped: a fight is on", None)
            return
        st = HAND_STATE.get(self.mode) or {}
        if not st or time.time() - st.get("t", 0) >= HAND_STATE_SECONDS:
            # hand.js on the table GM's window says nothing for this mode (the table is on the other one's scene, or
            # that window runs an older module): nobody would run the chores, and the score's switch is not known
            HAND.write_log(self.mode, "reply", None, "skipped: the table's window has not reported this mode's map lately", None)
            return
        score = st.get("score") or {}
        held = bool(score.get("hold"))
        music = bool(c["music"]) and not held                # Dustin holds the score, or asked for music
        tokens = [str(t.get("name")) for t in (st.get("tokens") or []) if t.get("name")]
        names = bool(c["names"]) and bool(tokens)
        try:
            with open(MUSIC_LIBRARY, encoding="utf-8") as f:
                cues, words = TH.cue_menu(json.load(f))
        except Exception as e:
            log(f"table hand: music library not read: {e!r}")
            cues, words, music = {}, {}, False
        if not (music or names):
            HAND.write_log(self.mode, "reply", None, "skipped: " + ("the score is held and nobody is on the map"
                                                                  if held else "no music menu and nobody on the map"), None)
            return
        playing = score.get("cue") and f"{score['cue']} ({score.get('level') or 'story'}, named by "\
                  f"{'the helper' if score.get('by') == 'hand' else 'the game'})"
        prompt = TH.reply_prompt(players, reply, before, cues, words, playing, tokens, music=music, names=names)
        ans, secs = HAND.ask("reply", prompt, mode=self.mode)
        got = TH.parse_reply(ans, cues, words, tokens, reply, music=music, names=names)
        HAND.off_menu += got["off"]
        did = []
        m = got["music"]
        if m and not self._fight_on():
            args = {"cue": m[1]} if m[0] == "cue" else {"foe": m[1]} if m[0] == "foe" else {"end": True}
            CHORES.add(self.mode, "score", args, why="after a reply")
            did.append(f"score {json.dumps(args)}")
        by_name = {}
        for t in st.get("tokens") or []:
            by_name.setdefault(str(t.get("name")), []).append(t.get("id"))
        for tok, name in got["met"]:
            CHORES.add(self.mode, "meet", {"who": tok, "id": (by_name.get(tok) or [None])[0], "name": name},
                       why="a name said at the table")
            did.append(f"meet {tok!r} as {name!r}")
        if got["off"]:
            did.append(f"{got['off']} line(s) off the menu thrown away")
        HAND.write_log(self.mode, "reply", ans, "; ".join(did) or "nothing to do", secs)

    def _metered(self, ev, desk=None):
        """The turn's real token counts: one line in logs\\usage.jsonl, and the conversation's size. A fight desk turn
        is "fight:<kind>" ("fight:report" for its report) and changes only the desk's own size."""
        try:
            rec = self.meter.finish(ev)
            reads = list(getattr(self.meter, "reads", None) or [])
            self.meter = U.TurnMeter()
            if desk is not None:
                kind = "fight:report" if self.turn_kind == "handover" else f"fight:{self.turn_kind or '?'}"
                if rec.get("ctx"):
                    desk.ctx = rec["ctx"]
                    if desk.start_ctx is None:
                        desk.start_ctx = rec["ctx"]
                U.log_line(USAGE_LOG, {"mode": self.mode, "kind": kind, "session": desk.session, "desk": desk.id,
                                       **rec, "base": desk.start_ctx})
                return
            kind = self.turn_kind or "?"
            with self.lock:
                rec = {"mode": self.mode, "kind": kind, "session": self.state.get("session_id"), **rec,
                       "lines": self.turn_lines}             # gather.py: typed lines and rolls this turn answered
                # the guide's look-ups (pages.py, #89): parts code put on this turn's prompt, parts the DM opened itself
                rec["parts_brought"], self.turn_parts = list(self.turn_parts), []
                self.pages.end_turn()
                rec["parts_read"] = PG.parts_read(reads, PG.load(DM_DIR))
                # world cards (#114): the cards code brought on this turn's prompt, the scene summaries it filed
                rec["world_cards"], self.turn_world = len(self.turn_world), []
                rec["scene_notes"], self.turn_scenes = self.turn_scenes, 0
                if self.turn_meaning:
                    rec["meaning"] = self.turn_meaning                # cards pointed to by meaning (Build 3)
                self.turn_meaning = 0
                if self.turn_held_ms is not None:
                    rec["held_ms"] = self.turn_held_ms        # how long the first of them waited in the hold
                ctx = rec.get("ctx")
                if ctx:
                    self.state["ctx"] = ctx
                    if kind == "startup" or self.turn_new_conv or self.rebase:
                        self.state["ctx_base"] = ctx      # the start of a conversation, or what is left after a squeeze
                        self.rebase = False
                    elif self.state.get("ctx_base") is None:
                        self.state["ctx_base"] = min(ctx, RF.BASE_GUESS)   # from before this build: a usual start
                    self._save()
                rec["base"] = self.state.get("ctx_base")
            U.log_line(USAGE_LOG, rec)
        except Exception as e:
            log(f"usage log error: {e!r}")

    def _squeezed(self, ev):
        """Claude Code compacted the conversation by itself (issue #13's net): log it, hand the cards over
        again, and put the plan, the note and the last exchanges on the next prompt."""
        meta = ev.get("compact_metadata") or {}
        log(f"{self.mode}: Claude Code squeezed the conversation ({meta.get('trigger', '?')}, "
            f"{RF.k(meta.get('pre_tokens'))} before)")
        U.log_line(USAGE_LOG, {"mode": self.mode, "kind": "squeeze", "session": self.state.get("session_id"),
                               "trigger": meta.get("trigger"), "pre_tokens": meta.get("pre_tokens")})
        rec = NPCS if self.mode == "campaign" else NPCS_SANDBOX
        if rec is not None:
            rec.reset()
        self.adventures.reset()                    # the scene notes go again too
        self.pages.reset()                         # and the look-ups
        self._world().reset()                      # and the world cards (#114)
        self.squeezed = True
        self.rebase = True

    def _deliver(self, text, follows=False, mark=None):
        """One DM message to the table: the history (the Gamemaster window posts it in Foundry's chat, and every
        login plays its clips itself: issue #25 Build 1, chat-story.js), the scribe, the voice clips. A message that
        follows an early beat of the same turn is marked "follows" (its tests join the early beat's). "voiced" lists
        the beats with a clip, so no login waits for one that is never made. mark: more fields on its history entry
        (the roll desk's telling: desk "roll")."""
        clip = unique_clip(time.strftime("dm-%Y%m%d-%H%M%S") + ("-2" if follows else ""))
        text, beats = shown_beats(text, self.mode)
        seq = self.turn_do_seq if self.turn_do_seq is not None and self.turn_do_seq == self.turn_seq else None
        voiced = voiced_beats(beats)
        orders, self.turn_orders = self.turn_orders, None    # this piece's fight lines, played in the order written (#88)
        # began: when this turn started, so the fight engine can tell a "> Damage:" written before a held hit landed (#103)
        self.add("dm", text, clip=clip, beats=beats, voiced=voiced, began=getattr(self, "turn_began", None) or None,
                 **({"follows": True} if follows else {}),
                 **({"doSeq": seq} if seq is not None else {}), **({"orders": orders} if orders else {}), **(mark or {}))
        if SC.has_story(text):
            self.story_at = time.time()
            if TABLE.get("mode") in (None, self.mode) and SC.new_place(TABLE.get("scene")):
                self.told_place = TABLE.get("scene")
            answers = self.scene_asked == self.scene_due or (self.scene_place and self.scene_since >= self.turn_began)
            if self.scene_due and answers:
                self.scene_due = self.scene_place = None    # the table has been told what the characters see
                log(f"scene set ({self.mode})")
        self.turn_public.append((clip, text))     # what the table read this turn (the table hand's after-reply job)
        if SC.has_story(text):
            spot_story(self.mode)                  # the night's first story reply starts the spotlight's clock
        if self.mode == "campaign":
            self.adventures.heard(text)           # a place it names hands that scene's notes on the next prompt
        self._world().heard(text)                 # a world card it names comes on the next prompt (#114)
        if not follows and not mark:
            self.scene_watch.reply()              # one more reply in this scene (the scene summary's reminder)
        self.feed("dm", text=text)
        self._render_beats(clip, beats)

    def _early_beat(self):
        """A tool call is starting: show the text the turn already has (the story beat and the
        question) now, so the table reads it while the tools run. Players' turns only (the chat
        keeps the order), never inside an open whisper block."""
        try:
            if (self.early_sent or self.turn_kind in ("alert", "quiet", "fix") + RF.KINDS or self.turn_whisper
                    or not cfg().get("early_beat", True)):   # a whisper's answer waits: it may all be private
                return
            if self.opening is not None and self.opening.holding(time.time()):
                return                               # the opening is being read: the whole reply goes out after it
            parts = self.turn_text[self.delivered:]
            raw = "\n\n".join(parts).strip()
            if not raw or W.open_whisper(raw) or W.is_quiet_reply(raw):
                return
            desk = self.turn_desk
            if desk is not None and (desk.back or FD.take_handback(raw)[1] or FD.self_talk(raw)):
                return                               # a hand-back reply is never shown (the reader sets desk.back), nor the
                                                     # desk speaking of itself: the reader hands that back too (#74)
            if FD.open_brief(raw) or RD.open_brief(raw) or RD.open_quiet(raw) or NT.open_block(raw) or BL.open_block(raw):
                return                               # a fight or roll brief, or a note, still being written: never shown in part
            self.delivered = len(self.turn_text)
            text = self._take_table(self._take_whispers(self._take_roll_briefs(self._take_do(self._take_notes(raw)))))
            if text and not W.is_quiet_reply(text):
                self.early_sent = True
                log(f"early beat ({self.mode}): {len(text)} chars before the tools")
                self._deliver(text)
        except Exception as e:
            log(f"early beat error: {e!r}")

    def _take_table(self, text):
        """"> Table: huddle | break | play" lines set the table state and are never shown or spoken; so is the DM's
        [fight brief] block (kept for _read_reply when the reply starts a fight; one from the fight desk is dropped)."""
        text = self._take_roll_briefs(text)          # (a second net: the reader cuts them before the whispers)
        text = self._take_blow_lines(text)           # the [blow lines] block joins the fight's set, never shown (#88)
        text, brief = FD.take_brief(text)
        if brief and self.turn_desk is None:
            self.turn_brief = brief if not self.turn_brief else self.turn_brief + "\n\n" + brief
        elif brief:
            log(f"fight desk ({self.mode}) wrote a fight brief: dropped, never shown")
        text, st = W.take_table_lines(text)
        if st:
            self.set_table(st, "the DM")
        text, why = RC.take_ready_line(text)
        if why is not None:
            ok, no = self.ready.start(why, "the DM", time.time(), from_dm=True)
            if ok:
                self.set_table("ready", "the DM")
                log(f"ready check ({self.mode}) started by the DM: {why or '(no reason)'}")
            else:
                log(f"ready check ({self.mode}) from the DM ignored: {no}")
        text, tq = TS.take_quiz_lines(text)
        if tq:
            if not TASTES.cfg()["on"]:
                tastes_log(f"{self.mode}: a {tq} line from the DM ignored (tastes are switched off)")
            else:
                ok, no = self.tastes_q.start(tq, "the DM", time.time())
                if ok:
                    self.set_table("ready", "the DM")   # while it is open: no quiet nudge, as a ready check
                tastes_log(f"{self.mode}: {tq} {'opened by the DM' if ok else 'from the DM ignored: ' + no}")
        return self._take_spot(text)

    # ---------- spotlight moments (spotlight.py, issue #100 Build 2) ----------
    def _take_spot(self, text):
        """"> Table: spotlight <player>[, <kind>]" marks a player's moment as given and "> Table: spotlight tally"
        asks for the night's tally; both are cut and never shown or spoken. The fight desk's are dropped."""
        text, marks, tally = SP.take_spot_lines(text)
        if not marks and not tally:
            return text
        if self.turn_desk is not None or not spot_on():
            tastes_log(f"{self.mode}: a spotlight line ignored ({'the fight desk wrote it' if self.turn_desk is not None else 'switched off'})")
            return text
        try:
            now, at = time.time(), spot_players(self.mode)
            with SPOT_LOCK:
                sheet = spot_sheet(self.mode)
                got = [(who, sheet.mark(who, kind, at, now)) for who, kind in marks]
            bad = [who for who, name in got if not name]
            if self.mode == "tutorial" and practice_on() and hasattr(PRACTICE, "entry"):    # a practice run's record of the mark, never its kind (#100 B3)
                for who, name in got:
                    if name:
                        PRACTICE.entry({"role": "mark", "text": f"> Table: spotlight {name}", "t": now})
            with self.lock:
                if bad:
                    self.spot_pending = getattr(self, "spot_pending", []) + [sheet.unknown(bad, at)]
                if tally:
                    self.spot_tally = True
            n = sheet.counts() or {}
            tastes_log(f"{self.mode}: {len(got) - len(bad)} spotlight mark(s) taken, {len(bad)} named nobody at the table"
                       f" ({n.get('given', 0)} of {n.get('planned', 0)} given tonight)")
        except Exception as e:
            log(f"spotlight mark error ({self.mode}): {e!r}")
        return text

    def _spot_block(self, first):
        """The [Spotlight tonight ...] block: on a night's first prompt and on a fresh conversation's (first)."""
        if not spot_on():
            return ""
        try:
            with SPOT_LOCK:
                sheet = spot_sheet(self.mode)
                block = sheet.block(spot_players(self.mode), time.time(), first=first)
            if sheet.closed:
                tastes_log(f"{self.mode}: the spotlight night of {sheet.closed['date']} is closed: "
                           f"{sheet.closed['planned']} planned, {sheet.closed['given']} given")
        except Exception as e:
            log(f"spotlight block error ({self.mode}): {e!r}")
            return ""
        if block:
            self._spot_sent("block", block)
            tastes_log(f"{self.mode}: the spotlight block went to the DM ({len(block.splitlines()) - 1} player(s))")
        return block

    def _spot_lines(self, kind):
        """The private spotlight lines this prompt carries: an answer to a mark that named nobody and the tally the
        DM asked for (any prompt with a message to answer), and on a player's prompt outside a fight the reminders,
        the quiet player and a late joiner (spotlight.Sheet.due). Never a turn of its own."""
        if not spot_on() or kind not in ("player", "raw", "roll"):
            return ""
        out = []
        try:
            with self.lock:
                out, self.spot_pending = list(getattr(self, "spot_pending", [])), []
                tally, self.spot_tally = getattr(self, "spot_tally", False), False
            now, at = time.time(), spot_players(self.mode)
            fight = kind == "player" and (getattr(self, "desk", None) is not None
                                          or getattr(self, "desk_pending", None) is not None or self._fight_on())
            with SPOT_LOCK:
                sheet = spot_sheet(self.mode)
                if tally:
                    out.append(sheet.tally(at, now))
                if kind == "player":
                    due = sheet.due(at, now, fight=fight)
                    if due:
                        tastes_log(f"{self.mode}: {len(due)} spotlight reminder line(s) went to the DM")
                    out += due
        except Exception as e:
            log(f"spotlight lines error ({self.mode}): {e!r}")
        out = [x for x in out if x]
        for x in out:
            self._spot_sent("line", x)
        return "\n".join(out)

    def _spot_sent(self, what, text):
        """What the last prompts carried, for the PC test (POST /tastes {op: "spotlight", what: "sent"}, PC only)."""
        self.spot_sent = (getattr(self, "spot_sent", []) + [{"t": round(time.time(), 1), "what": what, "text": text}])[-12:]

    def spot_op(self, data):
        """POST /tastes {op: "spotlight", what}: the PC test's switches, on the PC itself and in the sandbox only.
        table: a made-up table {login: PC} (empty clears it); line: n lines counted for a login; shift: the night's
        clock moved on by minutes; sent: what the last prompts carried; counts: planned and given, never a kind."""
        what = str(data.get("what") or "counts")
        if what == "counts":
            with SPOT_LOCK:
                return {"ok": True, "on": spot_on(), "counts": spot_sheet(self.mode).counts()}
        if self.mode != "tutorial":
            return {"ok": False, "error": "the spotlight's test switches are the sandbox's only"}
        now = time.time()
        if what == "table":
            t = data.get("table")
            SPOT_TEST_TABLE.pop(self.mode, None)
            if isinstance(t, dict) and t:
                SPOT_TEST_TABLE[self.mode] = {str(k)[:60]: str(v or "")[:60] for k, v in list(t.items())[:8]}
            return {"ok": True, "table": spot_players(self.mode)}
        if what == "sent":
            return {"ok": True, "sent": list(getattr(self, "spot_sent", []))}
        with SPOT_LOCK:
            sheet = spot_sheet(self.mode)
            if what == "line":
                for i in range(max(0, min(int(data.get("n") or 1), 60))):
                    sheet.line(str(data.get("user") or ""), spot_players(self.mode), now - i)
                return {"ok": True}
            if what == "shift":
                return {"ok": sheet.shift(float(data.get("minutes") or 0))}
        return {"ok": False, "error": f"no such spotlight switch: {what!r}"}

    # ---------- "Who is here" (roster.py, issue #24) ----------
    def _roster_block(self):
        """The NPCs on the players' map, as the DM's memory of the room: whole on a conversation's first prompt."""
        try:
            return self.roster.block(first=not self.state.get("session_id"))
        except Exception as e:
            log(f"roster ({self.mode}): {e!r}")
            return ""

    # ---------- Do lines (do_lines.py, brief project-files/briefs/do-lines.md, issue #56) ----------
    def _take_do(self, text):
        """Cut the "> Do:" lines out of a piece of the reply (first, before whispers and the rest) and send them to run
        as one chore. A handover or start-up turn's lines never run: nothing in those turns touches the table."""
        try:
            rest, lines = DL.take(text)
        except Exception as e:
            log(f"do lines ({self.mode}): not read: {e!r}")
            return text
        try:                                           # #88: a reply's fight lines are played in
            if self.turn_kind not in RF.KINDS:         # the order written by the fight engine, the Moves among its
                orders = BL.orders(text)               # attacks too (whatever the blows switch says)
                if orders:
                    self.turn_orders = (self.turn_orders or []) + orders
                    lines = BL.keep_do(lines, orders)
                    if not lines:
                        return rest
        except Exception as e:
            log(f"blows ({self.mode}): the reply's order was not read: {e!r}")
        if not lines:
            return text
        if self.turn_kind in RF.KINDS:
            log(f"do lines ({self.mode}): {len(lines)} line(s) in a {self.turn_kind} turn, cut and not run")
            return rest
        if not lines:
            return rest
        if any(DL.STATE_LINE.match(x) for x in lines):
            with self.lock:
                self.turn_do_seq = self.turn_seq       # this reply's > Combat: and > Attack: lines wait for these (#24)
        try:
            self.run_lines(lines, by="desk" if self.turn_desk is not None else "dm", kind=self.turn_kind)
        except Exception as e:
            log(f"do lines ({self.mode}): not run: {e!r}")
        return rest

    def run_lines(self, lines, by="dm", kind=None, wait=False):
        """Run the Do lines of one piece of text, in order, as one "do" chore. kind: the turn that wrote them ("test":
        POST /do, whose results go back to the caller only). wait: run here and return the results [{n, text,
        result}], else on a thread of its own (it may wait for hand.js) and return None."""
        dc = do_cfg(self.mode)
        reg = DL.load_registry()
        items = []
        for n, line in enumerate(lines, 1):
            it = {"n": n, "text": DL.line_text(line), "why": None}
            if dc["lines"] == "off":
                it.update(result="failed: " + DL.OFF, why="off")
            else:
                p = DL.parse(line, reg, mode=self.mode)
                if "error" in p:
                    it["result"] = ("refused: " if p.get("refused") else "failed: ") + p["error"]
                elif AW.hold_kind(p) and AW.gate(dc, self.mode) == "ask":
                    it["result"] = self._hold_award(p, by)        # XP by the book (#97): on Dustin's card, not run
                else:
                    it["line"] = p
            items.append(it)
        with self.lock:
            seq = self.turn_seq
        job = {"items": items, "by": by, "kind": kind, "seq": seq, "wait": DL.job_wait(dc["wait_seconds"], items)}
        if wait:
            return self._do_job(job)
        threading.Thread(target=self._do_job, args=(job,), daemon=True).start()
        return None

    # ---------- XP by the book (awards.py, issue #97) ----------
    def _hold_award(self, p, by):
        """A held xp line (or Fate or Resilience rise) joins the open proposal on Dustin's card: its result."""
        pc, kind, amount, reason = AW.row_of(p)
        how, row = awards_book(self.mode).add(pc, kind, amount, reason, by=by)
        _append(AWARDS_LOG, f"{self.mode}: {how} {AW.show(row)} by {by}")
        log(f"awards ({self.mode}): {how} {AW.show(row)} (held for Dustin's card)")
        return AW.HELD

    def _awards_block(self, now=None):
        """What this prompt carries about XP (an "ask" mode only): what Dustin approved while no session was live,
        and at a session's start or a new conversation's, the proposal still waiting or a session with none."""
        if AW.gate(do_cfg(self.mode), self.mode) != "ask":
            return ""
        now = time.time() if now is None else now
        book = awards_book(self.mode)
        parts = []
        if self.mode == "tutorial":                 # the sandbox's own rule says XP goes on at once: not tonight
            parts.append(AW.SANDBOX_ASK)
        told = book.take_told()
        if told:
            parts.append(told)
        with self.lock:
            last = self.state.get("last_turn_end")
            new_conv = not self.state.get("session_id")
        gap = bool(last and now - float(last) > float(do_cfg(self.mode)["session_gap_hours"]) * 3600)
        if gap or new_conv:
            if gap:
                book.mark_session(time.strftime("%Y-%m-%d %H:%M", time.localtime(now)))
            if book.is_open():
                parts.append(AW.waiting_line(book.view()))
            elif gap:
                miss = book.missing_for(last)
                if miss:
                    parts.append(AW.missing_line(miss))
        if parts:
            log(f"awards ({self.mode}): the prompt carries " + " | ".join(x[:80] for x in parts))
        return "\n".join(parts)

    def awards_op(self, data):
        """POST /awards: {op: "view"} the card's rows; {op: "approve", rev, rows: [{id, amount?, struck?}], user, gm}
        from a human GM login on the PC itself; {op: "later"} only logs. The kept rows run as Do lines, one chore."""
        op = str(data.get("op") or "view")
        book = awards_book(self.mode)
        if op == "view":
            return {"ok": True, "gate": AW.gate(do_cfg(self.mode), self.mode), **book.view()}
        if op == "later":
            _append(AWARDS_LOG, f"{self.mode}: Later, by {data.get('user')}")
            return {"ok": True}
        if op == "aside":                           # the PC test's clean-up: the sandbox's proposal moved aside, kept
            if self.mode != "tutorial":
                return {"ok": False, "error": "only the sandbox's proposal is moved aside"}
            with AWARDS_LOCK:
                src = awards_path(self.mode)
                dst = src.replace(".json", time.strftime(".aside-%Y%m%d-%H%M%S.json"))
                try:
                    os.replace(src, dst)
                except OSError:
                    dst = None
                AWARDS.pop("tutorial", None)
            return {"ok": True, "moved_to": dst}
        if op != "approve":
            return {"ok": False, "error": f"no such awards op: {op!r}"}
        no = AW.approver_refused(data)
        if no:
            _append(AWARDS_LOG, f"{self.mode}: approval refused ({no})")
            return {"ok": False, "error": no}
        try:
            rev = int(data.get("rev"))
        except (TypeError, ValueError):
            return {"ok": False, "error": "rev is the card's revision"}
        with AWARDS_LOCK:
            plan = book.plan(rev, data.get("rows") if isinstance(data.get("rows"), list) else [])
            if "error" in plan:
                return {"ok": False, **plan, **book.view()}
            results = []
            if plan["run"]:
                lines = [AW.line_for(r, n) for r, n in plan["run"]]
                items = []
                reg = DL.load_registry()
                for i, ln in enumerate(lines, 1):
                    p = DL.parse(ln, reg, mode=self.mode)
                    it = {"n": i, "text": DL.line_text(ln), "why": None}
                    if "error" in p:
                        it["result"] = "failed: " + p["error"]
                    else:
                        p["args"]["award"] = True          # do.js: an approved award, not the tripwire's business
                        it["line"] = p
                    items.append(it)
                with self.lock:
                    seq = self.turn_seq
                job = {"items": items, "by": "awards", "kind": "test", "seq": seq,
                       "wait": DL.job_wait(do_cfg(self.mode)["wait_seconds"], items)}
                results = [r["result"] for r in self._do_job(job)]
            line, failed = book.settle(plan, results, who=str(data.get("user") or "Dustin"))
        _append(AWARDS_LOG, f"{self.mode}: approved by {data.get('user')}: "
                            f"{json.dumps(book.d['history'][-1])}")
        if line and not data.get("test"):          # the PC test reads the line from the answer: no DM turn
            self._award_told(line)
        return {"ok": True, "failed": [{"id": r["id"], "why": w} for r, w in failed], "line": line, **book.view()}

    def _award_told(self, line):
        """The DM hears what Dustin approved: a turn of its own with a session live, else on its next prompt."""
        with self.lock:
            last = self.state.get("last_turn_end")
            live = bool(self.state.get("session_id") and last
                        and time.time() - float(last) < float(do_cfg(self.mode)["session_gap_hours"]) * 3600)
        if live:
            self.gather.then(("raw", line), "XP approved", time.time())
            log(f"awards ({self.mode}): the DM hears the approval now")
        else:
            awards_book(self.mode).keep_told(line)
            log(f"awards ({self.mode}): the approval waits for the DM's next prompt")

    def _do_blocked(self):
        """Why no change can reach the table for this mode now ("elsewhere", "unreachable"), or None."""
        if TABLE.get("mode") and TABLE["mode"] != self.mode:
            return "elsewhere"
        st = HAND_STATE.get(self.mode) or {}
        if time.time() - float(st.get("t") or 0) < HAND_STATE_SECONDS:
            return None                              # hand.js reported this mode's map lately: it runs the chores
        return "elsewhere" if hand_alive() else "unreachable"

    def _do_job(self, job):
        """The chore for a job's lines and its results, the log, then where the failures go (_do_route)."""
        items, t0 = job["items"], time.time()
        todo = [it for it in items if "line" in it]
        if todo:
            why = self._do_blocked()
            if why is None:
                lines = [dict(it["line"], n=it["n"], text=it["text"]) for it in todo]
                ch = CHORES.add(self.mode, "do", {"lines": lines, "by": job["by"], "seq": job["seq"]},
                                why=f"{len(lines)} Do line(s)")
                ans, miss = CHORES.wait_answer(ch["id"], job["wait"], alive=hand_alive)
                res = DL.results_of(ans, len(todo)) if ans is not None else None
                if res is not None:
                    for it, r in zip(todo, res):
                        it["result"] = r
                elif ans is not None:
                    for it in todo:
                        it["result"] = "failed: the table's window answered something else (" + " ".join(ans.split())[:160] + ")"
                else:
                    why = "unreachable" if miss == "not taken" else "no answer"
            if why is not None:
                for it in todo:
                    it.update(result="failed: " + DO_WHY[why].format(s=int(job["wait"])),
                              why=why if why in DL.UNFIXABLE else None)
        for it in todo:                              # meet: code sets the card lines its answer names (notes.py)
            ln = it.get("line") or {}
            if ln.get("action") == "meet" and ln.get("macro") == "Scene Maker" and DL.outcome(it["result"]) == "fact":
                said = self._meet_card(it["result"])
                if said:
                    it["result"] = "ok: " + said
        ms = int((time.time() - t0) * 1000)
        for it in items:
            DL.log_line(DO_LOG, {"mode": self.mode, "by": job["by"], "turn": job["kind"], "line": it["text"],
                                 "form": (it.get("line") or {}).get("form"), "result": it["result"], "ms": ms})
        do_record(self.mode, items)
        if job["kind"] != "test":
            self._do_route(job)
        return [{k: it[k] for k in ("n", "text", "result")} for it in items]

    # ---------- notes for the records (notes.py, do-lines Build 2) ----------
    def _note_paths(self):
        if self.mode == "tutorial":
            return NT.Paths(SANDBOX_NPC_DIR, SANDBOX_LOG, SANDBOX_HANDOUT_DIR, sandbox=True,
                            world=world_folder("tutorial"), scenes=scene_folder("tutorial"))
        return NT.Paths(NPC_DIR, CAMPAIGN_LOG, HANDOUT_DIR, world=world_folder("campaign"), scenes=scene_folder("campaign"))

    def _night(self, now=None):
        """The date tonight began (world_cards.night_date): the first of this night's history after a gap of 6 hours;
        or yesterday's, when yesterday's file of summaries had one within those 6 hours (a new session's empty history
        keeps the night it is in)."""
        with self.lock:
            times = [e.get("t") for e in self.state.get("history") or []]
        night = WC.night_date(times, now)
        at = time.time() if now is None else now
        day = time.strftime("%Y-%m-%d", time.localtime(at - 86400))
        filed = WC.read_scenes(WC.scene_file(scene_folder(self.mode), day))
        if day < night and filed and at - filed[-1]["t"] < WC.GAP_HOURS * 3600:
            night = day
        return night

    def forget_world(self):
        """A sandbox reset: no card handed, no travel place, no scene owed (#114)."""
        rec = self._world()
        rec.reset()
        rec.travel = rec.travel_scene = None
        self.scene_watch = WC.SceneWatch()

    def _world(self):
        """This mode's world card recall (#114): the cards this conversation has been brought."""
        rec = self.world_rec
        if rec is None or rec.folder != world_folder(self.mode):
            rec = self.world_rec = WC.Recall(world_folder(self.mode),
                                             rel=WORLD_REL.get(self.mode, WORLD_REL["campaign"]),
                                             log=lambda m: log(f"{m} ({self.mode})"))
        return rec

    def _tonight(self, night=None):
        """Tonight's scene summaries as the start-up prompt carries them ("" for none), and (night, the last one's time)
        for the scribe's block, or None."""
        night = night or self._night()
        folder = scene_folder(self.mode)
        try:
            es = WC.read_scenes(WC.scene_file(folder, night))
            text = WC.tonight_block(folder, SCENE_REL.get(self.mode, SCENE_REL["campaign"]), night)
        except Exception as e:
            log(f"scene summaries ({self.mode}) not read: {e!r}")
            return "", None
        return text, ((night, es[-1]["t"]) if es else None)

    def _quirks_pass(self):
        """A rolled character for recurring NPCs (quirks.py, #96): this conversation's cards that say `rolled: owed`
        are rolled by the DM Helper in the table's window before the prompt, and each one rolled is a line in the DM
        Helper's block. No window: they stay owed for the next prompt."""
        if getattr(self, "quirks", None) is None:
            self.quirks = QK.Pass(lambda m: log(f"{m} ({self.mode})"))

        def chore(lines, wait):
            # Its own chore, not run_lines: a prompt waits `wait` seconds for it at most, taken or not. The helper
            # writes the card itself (POST /rolled), so a roll that lands later is told with the next prompt.
            if do_cfg(self.mode)["lines"] == "off":
                return None
            reg = DL.load_registry()
            parsed = [DL.parse(ln, reg, mode=self.mode) for ln in lines]
            if any("error" in p for p in parsed):
                log(f"quirks ({self.mode}): the owed line does not parse: {[p.get('error') for p in parsed]}")
                return None
            with self.lock:
                seq = self.turn_seq
            body = [dict(p, n=n, text=DL.line_text(ln)) for n, (p, ln) in enumerate(zip(parsed, lines), 1)]
            ch = CHORES.add(self.mode, "do", {"lines": body, "by": "dm", "seq": seq}, why=f"{len(body)} rolled character(s) owed")
            ans, _miss = CHORES.wait_answer(ch["id"], wait, alive=hand_alive, total=wait)
            return DL.results_of(ans, len(lines)) if ans is not None else None

        try:
            facts = self.quirks.run(self._note_paths(), self._do_blocked(), chore, time.time())
        except Exception as e:
            log(f"quirks ({self.mode}): the owed pass failed: {e!r}")
            return
        if facts:
            log(f"quirks ({self.mode}): told the DM of {len(facts)} rolled card(s)")
            with self.lock:
                self.do_facts.extend(facts)

    def _meet_card(self, answer):
        """The card lines a meet's answer names as not yet there, set by code: the line for the DM, or None."""
        said = NT.set_card_lines(answer, self._note_paths())
        if said:
            log(f"meet ({self.mode}): {said}")
        return said

    def _take_notes(self, text):
        """Cut the [note], [card] and [handout] blocks out of a piece of the reply (first of all, so a Do line written
        in one never runs) and file them at once. A failure goes the way of a failed Do line (_do_route)."""
        try:
            rest, blocks = NT.take(text)
        except Exception as e:
            log(f"notes ({self.mode}): not read: {e!r}")
            return text
        if blocks and self.turn_kind in RF.KINDS:
            log(f"notes ({self.mode}): {len(blocks)} block(s) in a {self.turn_kind} turn, cut and not filed")
        elif blocks:
            try:
                self.run_notes(blocks, by="desk" if self.turn_desk is not None else "dm", kind=self.turn_kind)
            except Exception as e:
                log(f"notes ({self.mode}): not filed: {e!r}")
        return rest

    def run_notes(self, blocks, by="dm", kind=None):
        """File blocks (notes.take's) in order: [{n, text, result}]. kind "test" (POST /do): the results go back to
        the caller only."""
        paths, on = self._note_paths(), NT.switched_on(DO_CONFIG)
        game_date = (TABLE.get("dates") or {}).get(self.mode)
        items = []
        night = self._night()
        for n, b in enumerate(blocks, 1):
            r = NT.file_block(b, paths, game_date=game_date, on=on, night=night)
            if r == "ok" and b["kind"] == "note" and b["target"].strip().lower() == "scene" and kind != "test":
                self.scene_watch.summary()           # the scene's summary is in (#114)
                with self.lock:
                    self.turn_scenes += 1
            items.append({"n": n, "text": b["text"], "result": r, "why": None if on else "notes off"})
            DL.log_line(DO_LOG, {"mode": self.mode, "by": by, "turn": kind, "line": b["text"], "form": b["kind"],
                                 "result": r, "ms": 0})
        log(f"notes ({self.mode}): " + " | ".join(f"{i['text']} -> {i['result']}" for i in items)[:600])
        do_record(self.mode, items)
        if kind != "test":
            with self.lock:
                seq = self.turn_seq
            self._do_route({"items": items, "by": by, "kind": kind, "seq": seq})
        return [{k: it[k] for k in ("n", "text", "result")} for it in items]

    def _do_idle(self):
        """Nothing waits for the DM and no fight desk has the fight: a failed line may have a turn of its own."""
        return self.inbox.empty() and not self._held() and self.desk is None and self.desk_pending is None

    def _do_route(self, job):
        """A job's results: an "ok: ..." fact for the next prompt; failures to a fix turn of their own when the DM is
        idle, else on top of the next prompt (the fight desk's, while it has the fight). Lines written in a fix turn
        that fail again get no second one (no loops): they ride, and the GM logins get one line."""
        items = job["items"]
        facts = [DL.fact_line(i) for i in items if DL.outcome(i["result"]) == "fact"]
        failed = [i for i in items if DL.outcome(i["result"]) in ("failed", "refused")]
        how = None
        with self.lock:
            self.do_facts.extend(facts)
            if failed:
                if (job["by"] == "desk" or self.desk is not None or self.desk_pending is not None or job["kind"] == "fix"
                        or not DL.fixable(failed)):
                    self.do_fails.extend(failed)
                    how = "ride"
                elif self.busy and self.turn_seq == job["seq"]:
                    self.do_pending.extend(failed)    # the turn that wrote them is still running: _end_turn decides
                    how = "after the turn"
                elif self.busy or not self._do_idle():
                    self.do_fails.extend(failed)
                    how = "ride"
                else:
                    self.do_fails.extend(failed)
                    how = "fix"
        if not failed:
            return
        log(f"do lines ({self.mode}): {len(failed)} of {len(items)} failed ("
            + {"ride": "they ride on the next prompt", "after the turn": "held for the end of the turn",
               "fix": "a fix turn"}[how] + "): " + " | ".join(f"{i['text']} -> {i['result']}" for i in failed)[:600])
        if job["kind"] == "fix":
            self.add("note", DL.GM_NOTE.format(lines="; ".join(f"{i['text'][6:]} ({DL.why_of(i['result'])})"
                                                                for i in failed))[:600], secret=True)
        if how == "fix":
            self.inbox.put(("fix", ""))

    def _do_take(self):
        """The facts and the failures waiting for the next prompt, used up."""
        with self.lock:
            facts, self.do_facts = self.do_facts, []
            fails, self.do_fails = self.do_fails, []
        return facts, fails

    def _fix_prompt(self):
        """A fix turn's whole prompt: the failed lines (and any fact waiting), nothing else. None when a prompt has
        already carried them."""
        facts, fails = self._do_take()
        if not fails:
            with self.lock:
                self.do_facts = facts + self.do_facts
            return None
        self.turn_alerts = []
        parts = [W.HEADER + "\n" + "\n".join(facts)] if facts else []
        parts.append(DL.fail_block([DL.fail_line(i) for i in fails], fix=True))
        if _told_off(fails):
            self.do_told_off = True
        log(f"fix turn ({self.mode}): {len(fails)} failed line(s)")     # (the blocks waiting in prefix wait for a
        return time.strftime(CLOCK_LINE) + "\n" + "\n\n".join(parts)   # prompt with a message to answer)

    def _session_first(self, now=None):
        """A session's first prompt: a new conversation, or no turn for session_gap_hours (do-config.json)."""
        now = time.time() if now is None else now
        with self.lock:
            if not self.state.get("session_id"):
                return True
            last = self.state.get("last_turn_end")
        return bool(last and now - float(last) > float(do_cfg(self.mode)["session_gap_hours"]) * 3600)

    def _state_due(self, now=None):
        """Why this prompt gets the table's state (decision 5): a session's first prompt (a new conversation, or no turn
        for session_gap_hours), or the first after the players' map changed. None otherwise, or with state off."""
        if do_cfg(self.mode)["state"] == "off":
            return None
        if self._session_first(now):
            return "a session's first prompt"
        return self.do_state_due

    def _fight_events(self, pre):
        """Guide room #108 B2: a fight on the table that is the DM's (not the desk's) brings its running lines, once a
        conversation, so a squeeze, a fresh conversation, a bridge restart or a fight begun by hand in Foundry still
        has them (event fight_back); and the waiting blocks' own code-made heads (the fight desk's report, hand-back
        or failure) bring theirs. Never a word of the exchanges a squeeze block quotes: players' lines are among them."""
        found = {e for e in PG.PREFIX_EVENTS if pre and PG.TRIGGERS[e].search(pre)}
        if self.desk is None and self._fight_on():
            found.add("fight_back")
        if found:
            with self.lock:
                self.page_events |= found

    def _pages_block(self, texts, c, said_text="", extra=None):
        """The guide's look-ups this prompt brings (pages.py, #89, #108): a session's first prompt brings the
        session-start part, and a code-made line in the digest, the alerts or the blocks code puts on top its own part,
        once a conversation; the bridge's own events (an unasked roll); a player's words (said_text: this prompt's
        text, of which only players' own lines are read, pages.said_by). texts: code-made only, never a player's line.
        "guide_parts" in watch-config.json switches it off."""
        with self.lock:
            events, self.page_events = set(self.page_events), set()
        if not c.get("guide_parts", True):
            return ""
        try:
            block, files = self.pages.block([t for t in texts if t], first=not self.state.get("session_id"),
                                            session_start=self._session_first(), events=events,
                                            said=PG.said_by(said_text), pcs=self._pc_names(extra))
        except Exception as e:
            log(f"look-up block error: {e!r}")
            return ""
        if files:
            self.turn_parts = self.turn_parts + files
            names = [f if isinstance(f, str) else f"{f['file']} (by {f['by']})" for f in files]
            log(f"look-ups ({self.mode}): brought {', '.join(names)} ({len(block)} chars)")
        return block

    def tool_part(self, macro, action, op=""):
        """The look-up for the answer of a macro call this DM made this turn (GET /part): {"text", "files"}."""
        try:
            text, files = self.pages.for_tool(macro, action, op)
        except Exception as e:
            log(f"look-up for {macro}/{action} error: {e!r}")
            return {"text": "", "files": []}
        if files and not self.pages.last_was_test:
            with self.lock:
                self.turn_parts = self.turn_parts + files
        if files:
            log(f"look-ups ({self.mode}): {macro}/{action} answer brought {', '.join(files)} ({len(text)} chars)")
        return {"text": text, "files": files}

    def _state_block(self, kind):
        """The table's state block for this DM prompt, or "" (not one of the three moments, or no answer in time)."""
        if kind not in ("player", "raw", "roll", "alert", "quiet"):
            return ""
        why = self._state_due()
        if not why:
            return ""
        self.do_state_due = None
        return self._fetch_state(why)

    def _fetch_state(self, why):
        """Ask hand.js for the DM Helper's status and wait up to state_wait_seconds: the block, or ""."""
        dc = do_cfg(self.mode)
        if dc["state"] == "off":
            return ""
        blocked = self._do_blocked()
        if blocked:
            log(f"table state ({self.mode}, {why}): not asked ({blocked})")
            DL.log_line(DO_LOG, {"mode": self.mode, "state": why, "ok": False, "miss": blocked})
            return ""
        args = {"space": "sandbox"} if self.mode == "tutorial" else {}
        ch = CHORES.add(self.mode, "state", args, why=f"the table's state ({why})")
        wait = float(dc["state_wait_seconds"])
        ans, miss = CHORES.wait_answer(ch["id"], wait, alive=hand_alive, total=wait)
        text = DL.state_text(ans) if ans is not None else None
        if text is None:
            log(f"table state ({self.mode}, {why}): none in {wait:g} s ({miss or ' '.join(str(ans).split())[:80]})")
            DL.log_line(DO_LOG, {"mode": self.mode, "state": why, "ok": False, "miss": miss or "unreadable"})
            return ""
        do_count(self.mode, "state_blocks")
        DL.log_line(DO_LOG, {"mode": self.mode, "state": why, "ok": True, "chars": len(text)})
        log(f"table state ({self.mode}, {why}): {len(text)} chars on this prompt")
        return DL.state_block(text)

    # ---------- the ready check (ready.py) ----------
    def ready_op(self, data):
        """POST /ready: {op: start | answer | expect | anyway | cancel, ...}. Returns the answer for the panel."""
        op, now = str(data.get("op") or ""), time.time()
        rid = data.get("id")
        if op == "start":
            self.ready.start(data.get("reason"), data.get("by") or "the GM", now)
            if data.get("test"):                   # a build test (dm-kit/build-test/ready-check): the DM never hears it
                self.ready.cur["test"] = True
            self.set_table("ready", data.get("by") or "the GM")
            log(f"ready check ({self.mode}) started by {data.get('by') or 'the GM'}")
        elif op == "answer":
            self._ready_events(self.ready.answer(rid, data.get("user_id"), data.get("user"), data.get("answer"), now))
        elif op == "expect":
            self._ready_events(self.ready.expect(rid, data.get("people"), now, data.get("fortune")))
        elif op == "anyway":
            self._ready_events(self.ready.anyway(data.get("by"), now))
        elif op == "cancel":
            self.ready.cancel(now)
            if self.state.get("table_state") == "ready":
                self.set_table("play", data.get("by") or "the GM")
        else:
            return {"ok": False, "error": f"no such ready check op: {op!r}"}
        return {"ok": True, "ready": self.ready.view(now)}

    def _ready_events(self, events):
        """What the ready check says to do: the check closed (the table plays on; the DM hears it), or a nudge. The
        session-start check's close plays the opening (opening.py), and the DM's prompt says what the table heard."""
        test = bool((self.ready.cur or {}).get("test"))
        for kind, prompt in events or []:
            if kind in ("done", "anyway") and self.state.get("table_state") == "ready":
                self.set_table("play", "the ready check")
            log(f"ready check ({self.mode}): {kind}{' (a test: the DM is not told)' if test else ''}")
            if test:
                continue
            if kind in ("done", "anyway") and RC.is_session_start((self.ready.cur or {}).get("reason")):
                run, _ = self._opening_begin(time.time())
                if run is not None:
                    prompt = prompt + "\n" + OP.dm_block(run.text)
                    log(f"opening ({self.mode}) {run.id}: the DM's prompt carries {OP.dm_block(run.text)}")
            if kind in ("done", "anyway") and self.ready.fortune_note():   # Fortune back at a session's start (#90)
                prompt = prompt + "\n" + self.ready.fortune_note()
            if kind == "nudge":                    # someone still missing: what its lines mean rides on the DM's next
                with self.lock:                    # prompt (guide room Build 3); a check's close says "play on" itself
                    self.page_events.add("ready_check")
            self.gather.then(("raw", prompt), "a ready check's word", time.time())   # the held lines go first

    # ---------- what each player enjoys (tastes.py, issue #77) ----------
    def tastes_op(self, data):
        """POST /tastes. A player's own note only ever goes back to that player (user_id, set by the relay from the
        socket's sender); the DM's block and a forced read only on the PC itself."""
        op, now = str(data.get("op") or ""), time.time()
        c = TASTES.cfg()
        relayed = data.get("via") == "relay"
        uid = str(data.get("user_id") or "")
        u = hand_user(uid) if uid else {}
        name = str(data.get("user") or u.get("name") or "").strip()
        if op in ("all", "read") and relayed:
            return {"ok": False, "error": "only on the PC itself"}
        if op == "spotlight" and relayed:
            return {"ok": False, "error": "only on the PC itself"}
        if op == "spotlight":
            return self.spot_op(data)
        if op == "all":
            return {"ok": True, "block": tastes_block(self.mode)}
        if op == "read":                 # the PC test: a date of the live feed, or a prepared night's items
            items = data.get("items") if isinstance(data.get("items"), list) else None
            return tastes_read(self.mode, str(data.get("date") or ""), force=True, items=items)
        if not c["on"]:
            return {"ok": False, "off": True, "error": "tastes are switched off (tastes-config.json)"}
        if op == "start":
            kind = "check" if data.get("kind") == "check" else "quiz"
            ok, no = self.tastes_q.start(kind, data.get("by") or "the GM", now, test=bool(data.get("test")))
            if ok:
                self.set_table("ready", data.get("by") or "the GM")
            tastes_log(f"{self.mode}: {kind} {'opened by ' + str(data.get('by') or 'the GM') if ok else 'refused: ' + no}"
                       f"{' (a test: the DM is not told)' if data.get('test') else ''}")
            return {"ok": ok, "error": no, "tastes": self.tastes_q.view()}
        if op == "expect":
            self._tastes_events(self.tastes_q.expect(data.get("id"), data.get("people"),
                                                     lambda n: bool(notes_for(self.mode).load(n).get("quiz")), now))
            return {"ok": True, "tastes": self.tastes_q.view()}
        if op == "cancel":
            self.tastes_q.cancel()
            if self.state.get("table_state") == "ready" and not self.ready.is_open():
                self.set_table("play", "the GM")
            return {"ok": True}
        if not uid or not name or name == TS.CLAUDE:
            return {"ok": False, "error": "no player login"}
        notes, stand_in = TASTES, uid in practice_ids() or name in PR.load_config()["logins"]
        if stand_in:           # a practice player keeps no real note (#100): its own is in players/practice/, for a night
            if not practice_on():
                return {"ok": False, "error": "a practice login keeps no note here"}
            notes = practice_notes()
        if op == "get":
            note = notes.load(name)
            return {"ok": True, "kinds": c["kinds"], "note": {**TS.note_for_player(note, c["kinds"]), "stand_in": stand_in},
                    "open": self.tastes_q.view()}
        if op in ("save", "answer"):
            how = str(data.get("how") or ("saved" if op == "save" else "notnow"))
            if op == "save":
                with TASTES_LOCK:
                    ok = data.get("practice_ok") if isinstance(data.get("practice_ok"), bool) and not stand_in else None
                    note = notes.save_quiz(name, data.get("marks") if isinstance(data.get("marks"), dict) else {},
                                           data.get("words"), now, pc=u.get("pc") or data.get("pc") or "", uid=uid,
                                           correction=data.get("correction"), practice_ok=ok)
                    if how in ("still", "changed"):
                        notes.checked(name, "still right" if how == "still" else "changed", now)
                tastes_log(f"{self.mode}: {name} saved their tastes ({how})")
            elif how == "still":
                with TASTES_LOCK:
                    notes.checked(name, "still right", now)
                tastes_log(f"{self.mode}: {name}: still right")
            else:
                tastes_log(f"{self.mode}: {name}: not now")
            events, filed = self.tastes_q.answer(data.get("id"), uid, name, how, now)
            self._tastes_events(events)
            note = notes.load(name)
            return {"ok": True, "note": TS.note_for_player(note, c["kinds"]), "kinds": c["kinds"]}
        return {"ok": False, "error": f"no such tastes op: {op!r}"}

    def _tastes_events(self, events):
        """The quiz or check closed (everyone answered, or the wait ran out): the DM hears one line and the notes."""
        test = bool((self.tastes_q.cur or {}).get("test"))
        for kind, line in events or []:
            if self.state.get("table_state") == "ready" and not self.ready.is_open():
                self.set_table("play", "the quiz")
            tastes_log(f"{self.mode}: {(self.tastes_q.cur or {}).get('kind')} closed ({kind})"
                       f"{' (a test: the DM is not told)' if test else ''}")
            if test:
                continue
            block = tastes_block(self.mode)
            self.gather.then(("raw", line + ("\n" + block if block else "")), "the quiz's word", time.time())

    # ---------- the session opening (opening.py, issue #27) ----------
    def _opening_dir(self):
        return SANDBOX_HANDOUT_DIR if self.mode == "tutorial" else HANDOUT_DIR

    def _opening_begin(self, now, rid=None, force=False, tracks=None):
        """The card goes up now (the table GM's window reads /state), the words follow after card_seconds (tick).
        force (POST /opening): played before or not, and with the switch off; tracks: its test tracks for the theme.
        Returns (run, why not)."""
        c = OP.load_config(OPENING_CONFIG)
        if not c["on"] and not force:
            log(f"opening ({self.mode}): switched off (opening-config.json); nothing plays")
            return None, "the opening is switched off (opening-config.json)"
        with self.lock:
            if self.opening is not None:
                return None, "an opening is playing now"
            played = None if force else self.state.get("opening_played")
        rec = OP.pick(self._opening_dir(), played, c["max_words"], log=log, rid=rid)
        if rec is None:
            if rid:
                why = f"no recap {rid} with a usable \"previously\""
            elif played and OP.pick(self._opening_dir(), None, c["max_words"]):
                why = "the newest recap's opening has played already"
            else:
                why = "no recap with a usable \"previously\" yet"
            log(f"opening ({self.mode}): nothing to play: {why}")
            return None, why
        folder = rec.get("folder") or "Recaps"
        run = OP.Run(rec, now, c, folder=sandbox_folder(folder) if self.mode == "tutorial" else folder)
        run.clip = time.strftime("opening-%Y%m%d-%H%M%S", time.localtime(now)) + f"-{self.mode}"
        run.tracks = tracks or None
        with self.lock:
            self.opening = run
            self.state["opening_played"] = rec["id"]
            self._save()
        log(f"opening ({self.mode}) {run.id}: {rec['id']} ({OP.words(rec['text'])} words), card {run.card['title']!r} "
            f"/ {run.card['text']!r}")
        self._opening_render(run)
        return run, ""

    def _opening_render(self, run):
        """Voice the words as one clip in the background while the card is up (voice.py --render-beats, one item)."""
        try:
            if not voice.config().get("enabled", True):
                return
            path = os.path.join(voice.TMP, f"{run.clip}-job.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump([{"clip": run.clip, "say": run.text}], f)
            subprocess.Popen([sys.executable, voice.__file__, "--render-beats", path],
                             creationflags=0x08000000, close_fds=True)
        except Exception as e:
            log(f"opening render error: {e!r}")

    def _opening_tick(self, now):
        run = self.opening
        if run is None:
            return
        if run.due_to_speak(now):
            run.speak(now)
            self.add("opening", run.entry_text(), clip=run.clip, opening=True, title=run.recap["title"],
                     recap=run.recap["id"])
            self.feed("opening", text=run.text)    # the scribe's feed: marked as the opening, never tonight's story
            threading.Thread(target=self._opening_voice, args=(run,), daemon=True).start()
        elif run.over(now):
            self._opening_end(run, "the clip has ended" if run.clip_at else "its words' time has passed")

    def _opening_clip(self, clip):
        return os.path.join(voice.foundry_dir(voice.config()), clip + ".mp3")

    def _opening_voice(self, run):
        """The clip rendered while the card was up goes out as one clip, read to its end (the dialogue box never pages
        it). Voice off or the clip late: the words still show, and the opening lasts as long as they take to read."""
        try:
            if not voice.config().get("enabled", True):
                log(f"opening ({self.mode}): the voice is off; the words show unspoken")
                return
            path = self._opening_clip(run.clip)
            end = time.time() + OPENING_RENDER_SECONDS
            while not os.path.exists(path):
                if self.opening is not run:
                    log(f"opening ({self.mode}): it was over before its clip came ({run.clip}); the words showed unspoken")
                    return
                if time.time() > end:
                    log(f"opening ({self.mode}): its clip never appeared ({run.clip}); the words show unspoken")
                    return
                time.sleep(0.25)
            secs = OP.mp3_seconds(path)
            if self.opening is not run:
                log(f"opening ({self.mode}): it was over before its clip came ({run.clip}); the words showed unspoken")
                return
            if not voice.replay(run.clip):
                log(f"opening ({self.mode}): its clip could not be played ({run.clip})")
                return
            run.clip_started(time.time(), secs)
            log(f"opening ({self.mode}): the clip plays ({secs if secs else '?'} s)")
        except Exception as e:
            log(f"opening voice error ({self.mode}): {e!r}")

    def _opening_end(self, run, why):
        with self.lock:
            if self.opening is not run:
                return
            self.opening = None
        log(f"opening ({self.mode}) {run.id} over: {why}")

    def opening_hush(self, now=None):
        """Hush (POST /stop-voice) stops the opening's clip as it stops any other: the opening is over with it. A Hush
        while the card is up is for what spoke before it (the ready check's last line): the opening's clip still plays."""
        t, run = time.time() if now is None else now, self.opening
        if run is not None and run.clip_at is not None:
            run.ends = min(run.ends or t, t)

    def opening_hold(self):
        """A reply that comes while the opening plays waits until its clip has ended (at most hold_seconds from the
        card), so the two voices never overlap. On the reader thread, before anything of the reply is used."""
        run = self.opening
        if run is None or not run.holding(time.time()):
            return
        t0 = time.time()
        log(f"opening ({self.mode}): the DM's reply waits for the opening's clip")
        while True:
            run = self.opening
            if run is None or not run.holding(time.time()):
                break
            time.sleep(0.25)
        log(f"opening ({self.mode}): the DM's reply goes out after {time.time() - t0:.1f} s")

    def opening_op(self, data):
        """POST /opening {id?, tell?, tracks?}: play it now, played before or not. tracks (the PC test's own, video ids
        or links): the theme plays these instead of the music library's. Returns the answer."""
        rid = str(data.get("id") or "").strip() or None
        tracks = data.get("tracks")
        tracks = [str(t).strip() for t in tracks[:5] if str(t).strip()] if isinstance(tracks, list) else None
        run, why = self._opening_begin(time.time(), rid=rid, force=True, tracks=tracks)
        if run is None:
            return {"ok": False, "error": why}
        if data.get("tell", True) is not False:
            self.prefix.append(OP.dm_block(run.text))   # the DM's next prompt says what the table heard
        return {"ok": True, "opening": run.view()}

    def set_table(self, st, by):
        with self.lock:
            if self.state.get("table_state", "play") == st:
                return
            self.state["table_state"] = st
            self._save()
        if st == "break":
            self.scene_watch.seam("break", time.time())   # a seam: the scene before is owed its summary (#114)
        log(f"table state ({self.mode}): {st} (by {by})")

    def back_to_play(self, text):
        """A player spoke to the DM: a huddle or break is over. Returns the prompt text to queue."""
        st = self.state.get("table_state", "play")
        if st == "play":
            return text
        if st == "ready":                          # a ready check stays open until everyone is ready
            note = self.ready.player_note()
            if note:
                with self.lock:                    # what its lines mean rides on this prompt (guide room Build 3)
                    self.page_events.add("ready_check")
            return f"{note}\n{text}" if note else text
        if st == "huddle":
            with self.lock:                        # the table back from a huddle: play on from the NPC's last line
                self.page_events.add("huddle_back")
        self.set_table("play", "a player")
        return W.TABLE_BACK.get(st, "") + "\n" + text

    def _keep_private(self, text):
        """The answer to a player's private whisper with no [whisper] block in it goes back to that
        player alone: the DM forgot the block, and the table must not hear it. An answer with a block
        is the DM's own split between the whisper and what the others notice, and is left as it is."""
        pc = self.turn_whisper
        if not pc or not text or re.search(r"\[whisper\b", text, re.I) or W.is_quiet_reply(text):
            return text
        text = self._take_table(text)            # a "> Table:" line still sets the table and is never shown
        if not text.strip():
            return text
        log(f"the answer to {pc}'s whisper had no whisper block: it goes to {pc} alone")
        return f"[whisper {pc}]\n{text}\n[/whisper]"

    def _take_whispers(self, text):
        """Cut [whisper Name] ... [/whisper] blocks out of a DM reply, queue each one for its
        player(s), and return what is left for the whole table."""
        found = list(WHISPER_BLOCK.finditer(text))
        if not found:
            return self._take_handouts(text)
        for m in found:
            names = [n.strip() for n in re.split(r",|&|\band\b", m.group(1)) if n.strip()]
            body = self._take_handouts(m.group(2).strip(), names or ["?"])   # a note slipped into a hand
            if not body:
                continue
            if not names:
                self.add("error", "The DM wrote a whisper without saying who it's for, so it was held back. "
                                  "Its text is in panel\\whispers.json.")
                names = ["?"]
            w = add_whisper(names, body, self.mode)
            if names != ["?"]:
                self.note_whisper(dir="out", to=names, text=body)
                self.feed("whisper_out", to=names, text=body)
                self._render_beats(w["clip"], w["beats"])
                self.add("note", f"The DM sent {' and '.join(names)} a private note.", secret=True)   # GM logins only
        return self._take_handouts(re.sub(r"\n{3,}", "\n\n", WHISPER_BLOCK.sub("", text)).strip())

    # ---------- papers (handouts.py, brief project-files/briefs/handouts.md, issue #28) ----------
    def _take_handouts(self, text, whisper=None):
        """Cut the "> Handout ..." lines out of a piece of the reply and carry them out now, as it is delivered: the
        paper's holder and readers change in papers.json, and the table's GM window opens it on their screens within
        seconds. Inside a whisper (whisper: its names) a line may name only them. A line that cannot be carried out
        changes nothing at the table; the DM hears why on its next prompt."""
        text, lines = HO.take_lines(text)
        if not lines:
            return text
        if self.turn_kind in RF.KINDS:                # a handover or start-up turn touches nothing at the table
            with self.lock:
                self.do_facts.extend(f"- Handout line not carried out (a handover or start-up reply touches nothing at "
                                     f"the table): \"{x.get('text', '')}\". Give it again when the story reaches it." for x in lines)
            return text
        allowed = None
        if whisper is not None:
            allowed = list(whisper)
            for u in (HAND_STATE.get(self.mode) or {}).get("users") or []:   # a whisper may name the player
                if isinstance(u, dict) and u.get("pc") and str(u.get("name", "")).lower() in {w.lower() for w in whisper}:
                    allowed.append(str(u["pc"]))
        facts = carry_handouts(self.mode, lines, self._pc_names(), self._roll_party(time.time()), allowed)
        if facts:
            with self.lock:
                self.do_facts.extend(facts)
        return text

    def note_whisper(self, **w):
        """Tonight's whispers, both ways, word for word (a fresh conversation is handed them). In state*.json,
        so a new night starts empty."""
        with self.lock:
            ws = self.state.setdefault("whispers", [])
            ws.append({"t": time.time(), **w})
            del ws[:-200]                         # saved with the next history entry or turn end

    def _render_beats(self, clip, beats):
        """Voice every beat in the background, first beat first, into Data\\malus-narrator."""
        try:
            if not voice.config().get("enabled", True):
                return
            job = [{"clip": f"{clip}-b{i}", "say": b.get("say", "")} for i, b in enumerate(beats)]
            path = os.path.join(voice.TMP, f"{clip}-{self.mode}-beats.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump(job, f)
            subprocess.Popen([sys.executable, voice.__file__, "--render-beats", path],
                             creationflags=0x08000000, close_fds=True)
        except Exception as e:
            log(f"beat render error: {e!r}")

    def _compose(self, kind, text, c, extra=None, desk=None):
        """The prompt for this turn, with the DM Helper's alerts and table digest on top.
        Returns None for an alert turn that has nothing left to say (a prompt already carried it).
        desk: a prompt for the fight desk (a player line, a whisper or a roll): the digest and its own NPC cards, never
        the alerts (held for the DM), the scribe's notes or the DM's own blocks waiting for its next prompt."""
        self.scene_asked = None                    # set again by _table_lines when this prompt asks for the scene
        if kind == "alert" and not self.sched.pending:
            return None
        if kind == "fix":
            return self._fix_prompt()
        if desk is None:
            self._quirks_pass()                    # cards owed a rolled character (#96): rolled before this prompt
        alerts, digest = self._context(c, alerts=desk is None)
        looks = self._looks_lines()
        if looks:                       # the token-looks safety net rides in the DM Helper's block
            body = "\n".join(f"- {l}" for l in looks)
            digest = f"{digest}\n{body}" if digest else f"{W.HEADER}\n{body}"
        facts, fails = self._do_take()  # Do lines: an "ok: ..." fact rides in that block, failures on top (do_lines.py)
        if facts:
            body = "\n".join(facts)
            digest = f"{digest}\n{body}" if digest else f"{W.HEADER}\n{body}"
        state = self._state_block(kind) if desk is None else ""
        if desk is None:
            aw = self._awards_block()                  # XP by the book (#97): approved, waiting or missing
            if aw:
                state = f"{state}\n\n{aw}" if state else aw
        # the blocks code puts on top of this prompt below, made now so their look-ups ride on it (#108): a change that
        # did not happen, the scribe's notes (a new conversation, the scribe on), the roll desk's on line
        fail_text = DL.fail_block([DL.fail_line(i) for i in fails]) if fails else ""
        first = desk is None and not self.state.get("session_id")
        # world cards and the scene summary's reminder (#114): the DM's own, never the fight desk's; on a conversation's
        # first prompt tonight's scene summaries (or the last night's file), in place of the scribe's notes for tonight
        told = [text if kind in ("player", "raw", "roll") else "", digest] + list(alerts)
        world = (self._world_block(told, c, said_text=text if kind in ("player", "raw", "roll") else "")
                 if desk is None else WC_NONE)
        # matching by meaning (#114 Build 3): a player's own line or whisper only, never code's lines or a roll
        maybe = (self._meaning_line(text, [text, digest] + list(alerts), world, c)
                 if desk is None and kind in ("player", "raw") else "")
        remind = self.scene_watch.due(self.roll_pending and kind != "roll") if desk is None else ""
        if remind:
            log(f"scene summary ({self.mode}): the reminder rides on this prompt")
        tonight, since = self._tonight() if first else ("", None)
        if first and not tonight:
            tonight = WC.last_night(scene_folder(self.mode),
                                    SCENE_REL.get(self.mode, SCENE_REL["campaign"]), self._night())
        notes = self._scribe_notes(since) if first and self.scribed() else ""
        on = self._roll_tell_dm() if desk is None else ""
        pre = "" if desk else self._take_prefix()   # after a squeeze or a refresh that did not happen (refresh.py), the
        # fight desk's report (taken here so its head brings its look-up, #108 B2)
        if desk is None:
            self._fight_events(pre)
        # a loaded adventure's blocks, made now so their look-ups ride on this prompt too (guide room Build 4)
        adv = ""
        if desk is None or kind in ("alert", "quiet"):
            adv = self._adventure_block(([] if kind in ("alert", "quiet") else [text]) + [digest] + list(alerts), c)
        # a code-made "roll" prompt is read too (the Combat started note, a line sent at once: Fear and Terror, #91)
        looks_up = self._pages_block([digest] + list(alerts) + ([text] if kind == "roll" else [])
                                     + [fail_text, notes, on, world["block"], maybe, remind, adv],
                                     c, said_text=text if kind in ("player", "raw", "roll") else "",
                                     extra=extra) if desk is None else ""
        self.turn_alerts = alerts
        if kind == "alert":
            prompt = W.compose_alert_prompt(alerts, digest) + "\n" + W.QUIET_TAIL
        elif kind == "quiet":
            parts = [W.QUIET_NUDGE.format(minutes=c["quiet_minutes"])]
            block = W.compose_alert_prompt(alerts, digest, riding=True)
            if block:
                parts.append(block)
            prompt = "\n".join(parts + [W.QUIET_TAIL])
        else:
            base = text if kind in ("player", "raw") else f"[Roll made in Foundry] {text}"
            block = W.compose_alert_prompt(alerts, digest, riding=True)
            npc = self._npc_block([text, digest] + list(alerts), c, desk.cards if desk else None, brought=world["npcs"])
            if desk is None:
                npc = "\n\n".join(x for x in (npc, adv, world["block"], maybe) if x)
            views = "\n\n".join((extra or {}).get("views") or [])   # what the sender's PC can see (scene.py)
            if views:
                log(f"in view ({self.mode} {kind}): " + views.replace("\n", " | ")[:900])
            who = self._roster_block() if desk is None else ""
            prompt = "\n\n".join(x for x in (block, looks_up, state, who, npc, views, self._table_lines(), remind, base)
                                 if x)
        if kind in ("alert", "quiet"):
            who = self._roster_block()
            if who:
                prompt = who + "\n\n" + prompt
            npc = self._npc_block([digest] + list(alerts), c, brought=world["npcs"])
            npc = "\n\n".join(x for x in (npc, adv, world["block"]) if x)
            if npc:
                prompt = npc + "\n\n" + prompt
            if remind:
                prompt = remind + "\n\n" + prompt
            lines = self._table_lines()
            if lines:
                prompt = lines + "\n\n" + prompt
            if state:
                prompt = state + "\n\n" + prompt
            if looks_up:
                prompt = looks_up + "\n\n" + prompt
        if tonight:                                   # a new conversation: tonight's scene summaries (#114), or the
            prompt = tonight + "\n\n" + prompt        # last night's file
            log(f"scene summaries given to the new {self.mode} conversation ({len(tonight)} chars)")
        if notes:                                     # a new conversation: the scribe's story-so-far goes first
            prompt = notes + "\n\n" + prompt          # (prompt only, not the panel history)
            log(f"scribe notes given to the new {self.mode} conversation ({len(notes)} chars)")
        if desk is None:                              # spotlight moments (spotlight.py): tonight's block, once a night
            sb = "\n\n".join(x for x in (self._spot_block(first=not self.state.get("session_id")),   # and a conversation
                                         self._spot_lines(kind)) if x)
            if sb:
                prompt = sb + "\n\n" + prompt
        if desk is None and not self.state.get("session_id"):
            tb = tastes_block(self.mode)              # what each player enjoys (tastes.py): a night's first prompt
            if tb:
                prompt = tb + "\n\n" + prompt
        if fail_text:                                # a change the DM (or the desk) asked for did not happen
            prompt = fail_text + "\n\n" + prompt
        if desk is None:
            off = do_cfg(self.mode)["lines"] == "off"
            if off and not self.state.get("session_id"):
                prompt = DL.OFF_LINE + "\n\n" + prompt  # a conversation's first prompt says Do lines are off
                self.do_told_off = True
            elif _told_off(fails):
                self.do_told_off = True
            elif self.do_told_off and not off:     # it was told they were off (a line refused, or its first prompt)
                prompt = DL.ON_LINE + "\n\n" + prompt
                self.do_told_off = False
        if on:
            prompt = on + "\n\n" + prompt              # this conversation learns the roll desk is on (roll_desk.py)
        if pre:
            prompt = pre + "\n\n" + prompt
        if desk is None and self.mode == "tutorial" and kind != "fix":
            tl = tutorial_prompt_line(count_turn=True)   # the guided tutorial's line (issue #101), one DM turn counted
            if tl:
                prompt = tl + "\n\n" + prompt
        elif desk is not None and self.mode == "tutorial":
            tl = tutorial_desk_line(FD.TUTORIAL_LINE)   # the fight desk's lesson line (issue #101 Build 2), no turn counted
            if tl:
                prompt = tl + "\n\n" + prompt
        # the DM has no wall clock: it needs one for break reminders (both modes: a test shows the real thing)
        prompt = time.strftime(CLOCK_LINE) + "\n" + prompt
        if alerts or digest or kind == "quiet":
            log(f"{kind} turn ({self.mode}): {len(alerts)} alert(s), digest of "
                f"{sum(1 for l in digest.splitlines() if l.startswith('- '))} line(s)")
            if c["debug_log_prompts"]:
                _append(PROMPT_LOG, f"[{self.mode} {kind}]\n{prompt}\n")
        return prompt

    def _scribe_notes(self, tonight=None):
        """The scribe's story-so-far for a new conversation's first prompt ("" for none). tonight: (night, the time of
        its last scene summary) when the prompt carries tonight's summaries (#114): the scribe's notes for tonight are
        then only those after it."""
        try:
            notes = SCRIBE.block(self.mode, lcfg()["story_block_words"], tonight=tonight)
        except Exception as e:
            log(f"scribe block error: {e!r}")
            return ""
        if notes and self.mode == "tutorial":    # the sandbox's own record is sandbox-log.md, never the campaign log
            notes = notes.replace("campaign-log.md", "sandbox/sandbox-log.md")
        return notes or ""

    def _table_lines(self):
        """The scene mark's line while it stands, and a catch-up for anyone who joined (scene.py)."""
        lines = [SC.SET_SCENE.format(why=self.scene_due)] if self.scene_due else []
        self.scene_asked = self.scene_due          # this turn's reply answers it
        joined, pcs = self.arrivals.take()
        if pcs:                                     # what each joiner can see, from the table's state (walls only)
            joined += SC.table_views(TABLE.get("views"), self.mode, TABLE.get("mode"), pcs)
        if lines or joined:
            log(f"table lines ({self.mode}): " + " | ".join(l[:90] for l in lines + joined))
        return "\n".join(lines + joined)

    def _looks_lines(self):
        """Where a token's look and its NPC card disagree (looks.py); [] when all agree or nothing is known."""
        chk = LOOKS.get(self.mode)
        if chk is None:
            return []
        try:
            lines = chk.lines(N.load_cached(SANDBOX_NPC_DIR if self.mode == "tutorial" else NPC_DIR, log))
        except Exception as e:
            log(f"looks lines error: {e!r}")
            return []
        if lines:
            log(f"token looks: {len(lines)} line(s) for the DM ({self.mode})")
        return lines
    def _take_prefix(self):
        """The blocks waiting for the top of the next prompt, used up."""
        parts, self.prefix = list(self.prefix), []
        with self.lock:
            told, self.roll_told = self.roll_told, []
        if told:                                     # what the roll desk told since the DM's last prompt
            parts.insert(0, RD.told_block(told))
        blows = self._blow_block()                   # and the routine blows code told (#88)
        if blows:
            parts.insert(0, blows)
        if self.squeezed:
            self.squeezed = False
            keep = int(RF.load_config(REFRESH_CONFIG)["keep_exchanges"])
            with self.lock:
                groups = RF.exchanges(self.state["history"], keep, drop_unanswered=True)
            parts.append(RF.squeeze_block(self.mode, os.path.isfile(note_path(self.mode)), groups))
            log(f"{self.mode}: the squeeze block rides on this prompt ({len(groups)} exchanges)")
        return "\n\n".join(parts)

    def _adventure_block(self, texts, c, peek=False, scene=None):
        """Scene notes from a loaded adventure for this prompt, and on a conversation's first prompt the started
        adventures (adventures.py, issue #55). Campaign only: packs are never loaded into the sandbox. Prompt only,
        never the history, the chat or a player's panel. "adventure_notes" in watch-config.json switches it off."""
        if self.mode != "campaign" or not c.get("adventure_notes", True):
            return ""
        if scene is None:
            scene = TABLE.get("scene") if TABLE.get("mode") in (None, self.mode) else None
        with ADVENTURE_LOCK:
            state = dict(ADVENTURE_STATE.get(self.mode) or {})
        try:
            block = self.adventures.block(scene, [t for t in texts if t], state,
                                          first=not peek and not self.state.get("session_id"), peek=peek)
        except Exception as e:
            log(f"adventure block error: {e!r}")
            return ""
        if block and not peek:
            log(f"adventures: {sum(1 for l in block.splitlines() if l.startswith('scene: '))} scene note(s) "
                f"handed to the DM ({len(block)} chars)")
        return block

    def _world_block(self, texts, c, said_text="", extra=(), scene=None):
        """The world cards this prompt brings (world_cards.py, #114): {"block", "npcs" (a place's people and tied NPCs,
        for the NPC block), "handed", "place"}. texts: everything the prompt carries that may name a card; said_text:
        the prompt's text, of which only players' own lines count for words (pages.said_by); extra: a fresh
        conversation's note and kept exchanges. Each mode has its own cards: world\\ and sandbox\\world\\. Prompt
        only, never the history, the chat or a player's panel. "world_cards" in watch-config.json switches it off."""
        first = not self.state.get("session_id")
        if not c.get("world_cards", True):
            if first:
                self._world().meant.clear()        # NPCs pointed to by meaning: once a conversation, cards on or off
            return WC_NONE
        if scene is None:
            scene = TABLE.get("scene") if TABLE.get("mode") in (None, self.mode) else None
        try:
            npcs = N.load_cached(SANDBOX_NPC_DIR if self.mode == "tutorial" else NPC_DIR, log)
            got = self._world().block([t for t in texts if t], said=PG.said_by(said_text) if said_text else (),
                                      scene=scene, first=first, extra=[x for x in extra if x], npcs=npcs)
        except Exception as e:
            log(f"world card block error: {e!r}")
            return WC_NONE
        if got["handed"] or got["npcs"]:
            self.turn_world = self.turn_world + got["handed"]
            log(f"world cards ({self.mode}): {', '.join(got['handed']) or 'none'} brought"
                + (f", people {', '.join(got['npcs'])}" if got["npcs"] else "") + (f" (at {got['place']})" if got["place"] else "")
                + (" and the list of names" if first else ""))
        return got

    def _meaning_line(self, said_text, texts, world, c):
        """The "[Maybe meant ...]" line this prompt carries ("" for none; meaning.py, #114 Build 3): a card whose
        name, aliases and about (an NPC's name, looks, role and place) mean what a player said in other words. Only
        players' own lines and whispers (pages.said_by), never the summary; not a card this prompt already brought
        (world["wanted"], a place's people, an NPC named in it), each once a conversation (the world recall's
        `meant`). Not loaded, switched off, slow or failing: "" and names work as before."""
        if MEANING is None or not said_text:
            return ""
        try:
            out, picks, why, ms = meaning_pick(self.mode, said_text, texts, world, self._world(), c)
        except Exception as e:
            log(f"meaning ({self.mode}): {e!r}")
            return ""
        if why and why not in ("off", "held", "not ready"):
            log(f"meaning ({self.mode}): no line this prompt: {why} ({ms} ms)")
        if picks:
            self.turn_meaning += len(picks)
            log(f"meaning ({self.mode}): {', '.join(e['slug'] for e in picks)} pointed to ({ms} ms)")
        return out

    def _npc_block(self, texts, c, rec=None, brought=()):
        """The NPC card block for this prompt ("" when there is nothing to hand over). Each mode has its
        own cards: npcs\\ for the campaign, sandbox\\npcs\\ for the sandbox; never the other's.
        rec: the fight desk's own recall (it has its own conversation, so its own handed cards). brought: NPC slugs a
        world card brings (a place's people, its ties: #114), after the NPCs the prompt names."""
        desk = rec is not None
        rec = rec or (NPCS if self.mode == "campaign" else NPCS_SANDBOX)
        if rec is None or not c.get("npc_cards", True):
            return ""
        try:
            first = not desk and not self.state.get("session_id")
            block = rec.block([t for t in texts if t], first=first, in_play=adventures_in_play(self.mode),
                              brought=() if desk else brought)
        except Exception as e:
            log(f"NPC card block error: {e!r}")
            return ""
        if block:
            n = sum(1 for l in block.splitlines() if l.startswith("Card:") or "| Card: " in l)
            log(f"NPC cards: {n} card(s) handed to the DM{' and the list of names' if first else ''}")
        nem = self._nemesis_block(texts, first, desk)
        return "\n".join(x for x in (block, nem) if x)

    def _luck_pass(self):
        """The reply to a "Held for a nemesis's Fortune" prompt has ended (nemesis traits #98 Build 2): one chore after
        the reply's own Do lines tells the fight engine, which lets the hit land unless a luck line took it."""
        try:
            time.sleep(1.5)                          # the reply's own Do chores are queued first (run_lines threads)
            CHORES.add(self.mode, "do", {"lines": [dict(NM.PASS_LINE)], "by": "code", "seq": None}, why="a held hit: the reply ended")
            log(f"nemeses ({self.mode}): the reply to a held hit ended: the engine is told")
        except Exception as e:
            log(f"nemesis hold error: {e!r}")

    def _nemesis_block(self, texts, first=False, desk=False):
        """A named Orc or Goblin leader's line (nemeses.py, #98), after the cards: "" unless the prompt names one.
        The fight desk has its own conversation and no memory here: it is handed the line each time."""
        try:
            with NEMESIS_LOCK:
                leaders = list(NEMESIS_STATE.get(self.mode) or [])
            if not leaders:
                return ""
            if desk:
                rec = NM.Recall()
            else:
                rec = getattr(self, "nemesis_recall", None)
                if rec is None:
                    rec = self.nemesis_recall = NM.Recall()
            out = rec.block([t for t in texts if t], leaders, first=first, sandbox=self.mode == "tutorial")
        except Exception as e:
            log(f"nemesis block error: {e!r}")
            return ""
        if out:
            log(f"nemeses ({self.mode}): {len(out.splitlines()) - 1} line(s) handed to {'the fight desk' if desk else 'the DM'}")
        return out

    def _worker(self):
        while True:
            self._work(self.inbox.get())

    def _work(self, item):
        """One item from the inbox: its turn, with every line waiting behind it that may ride along (gather.py)."""
        try:
            group = self._take_group(item)
        except Exception as e:                      # never lose a line to the merge
            log(f"gather: the busy merge failed ({self.mode}): {e!r}")
            group = GA.expand(item)
        held = GA.held_of(item)
        if len(group) > 1 and self.desk is None and self.desk_pending is None:
            self._together_turn(group, held)
            return
        for i, it in enumerate(group):              # one at a time (the fight desk's fight: as today)
            self._one(it, held if i == 0 else None)

    def _take_group(self, item):
        """The worker took `item`: with it, every line already waiting in the inbox that may ride along (gather.py),
        taken out of the inbox; a whisper and what must keep its place stay there. While the fight desk has a fight,
        or with merge_busy off (tests only), nothing more is taken."""
        gc = self.gather_cfg()
        if self.desk is not None or self.desk_pending is not None or not gc["merge_busy"] or GA.rides(item) != "ride":
            return GA.expand(item)
        with self.inbox.mutex:
            waiting = list(self.inbox.queue)
            group, left = GA.riders(item, waiting, gc["max_lines"])
            if len(left) != len(waiting):
                self.inbox.queue.clear()
                self.inbox.queue.extend(left)
        return group

    def _together_turn(self, group, held):
        """Several typed lines and rolls, in one turn (gather.py): the digest, alerts, cards, the scene mark once."""
        c = cfg()
        kind, text, extra = GA.merged(group)
        self.gather.together(len(group))
        log(f"together ({self.mode}): {len(group)} lines in one turn"
            + (f", the first held {held} ms" if held else ""))
        try:
            prompt = self._compose("player", text, c, extra)
        except Exception as e:                      # never lose a player's message to the helper
            log(f"compose error: {e!r}")
            self.turn_alerts = []
            prompt = text
        self._dm_turn(kind, prompt, None, c, lines=len(group), held_ms=held or 0)

    def _one(self, item, held=None):
        """One inbox item's turn, as before this build (a line alone: today's prompt, unchanged)."""
        kind, text = item[0], item[1]
        whisper_pc = item[2] if len(item) > 2 else None     # a player's private whisper: their PC
        extra = item[3] if len(item) > 3 else {}            # what rides with it (_extra: the "In view" block)
        c = cfg()
        if kind == "rolldesk":                  # a telling by the roll desk (or, failing, the DM's turn for it)
            self._roll_tell(text)
            return
        if kind == "nudgedesk":                 # Build 2: the quiet table's nudge by the desk (or today's way)
            self._nudge_tell(text)
            return
        if kind == "watchdesk":                 # Build 2: a tripped watch told by the desk (or the DM's alert turn)
            self._watch_tell(text)
            return
        if kind == "blow":                      # a routine hit or miss told by code (blows.py, #88): no model turn
            self._blow_tell(text)
            return
        if self.desk is not None or self.desk_pending is not None:
            if kind in ("alert", "quiet", "handover", "fix"):
                log(f"{kind} turn held ({self.mode}): the fight desk has the fight")
                return                          # alerts stay held for the DM's next prompt; a nudge waits
            if kind in FD.KINDS and self._desk_item(kind, text, whisper_pc, extra, c):
                return
        if kind == "handover":                  # a refresh (refresh.py): never costs the conversation
            try:
                self._refresh(text)
            except Exception as e:
                log(f"refresh error ({self.mode}): {e!r}")
                self._end_quiet_turn()
            return
        try:
            prompt = self._compose(kind, text, c, extra)
        except Exception as e:                  # never lose a player's message to the helper
            log(f"compose error: {e!r}")
            self.turn_alerts = []
            prompt = None if kind in ("alert", "quiet", "fix") else (
                text if kind in ("player", "raw") else f"[Roll made in Foundry] {text}")
        if prompt is None:
            return
        n = GA.lines_in(item)
        self._dm_turn(kind, prompt, whisper_pc, c, lines=n, held_ms=(held or 0) if n else None)

    def _dm_turn(self, kind, prompt, whisper_pc, c, lines=0, held_ms=None):
        """The DM's turn, and a fresh conversation when its own could not be resumed (the same prompt goes again).
        lines, held_ms: how many typed lines and rolls it answers and how long the first waited (usage.jsonl)."""
        self.turn_lines, self.turn_held_ms = lines, held_ms
        prompt = self._with_tone(prompt, "story", kind)     # Dustin's Tone line, last (#114 Build 2)
        self._turn(kind, prompt, whisper_pc, c)
        if self.lost:
            try:
                self.recover_lines = (lines, held_ms)    # the prompt goes again: its lines with it
                self._recover(kind, prompt, whisper_pc, c)
            except Exception as e:
                log(f"recovery error ({self.mode}): {e!r}")
                self._end_quiet_turn()

    def _with_tone(self, prompt, where, kind):
        """The prompt with the mode's Tone line at its end (tone.py, #114 Build 2), for the story DM's prompts only:
        where is "story" or "startup". A look-alike typed into the prompt is made plainly not Dustin's. The handover
        and the fight desk call _tone_seen alone (they never carry it)."""
        text = ""
        try:
            e = TONE.get(self.mode)
            text = e["text"] if e else ""
        except Exception as e:                       # a broken tone.json never holds a turn up
            log(f"tone ({self.mode}): not read: {e!r}")
        prompt = TN.with_line(prompt, text)
        self._tone_seen(where, kind, bool(text))
        return prompt

    def _tone_seen(self, where, kind, carried):
        """Whether this sort of prompt carried the Tone line (GET /tone; the PC test). Never the prompt's text."""
        TONE_SEEN.setdefault(self.mode, {})[where] = {"t": round(time.time(), 1), "kind": kind, "tone": bool(carried)}

    def _begin_turn(self, kind, whisper_pc):
        """A turn the table may see begins (the DM's or the fight desk's)."""
        with self.lock:
            self.turn_kind, self.turn_whisper = kind, whisper_pc
            self.turn_seq += 1
        self.busy, self.status, self.turn_text = True, "thinking", []
        self.turn_began = time.time()
        self.delivered, self.early_sent = 0, False
        self.turn_outcome = None
        self.turn_public = []
        self.turn_brief = None
        self.meter = U.TurnMeter()
        self.turn_done.clear()
        with self.ev_lock:
            self.spans.append([time.time(), None])
            del self.spans[:-20]

    def _end_turn(self, kind, c):
        end = time.time()
        if getattr(self, "turn_luck", False) and not getattr(self, "lost", False):
            self.turn_luck = False
            threading.Thread(target=self._luck_pass, daemon=True).start()
        with self.ev_lock:
            self.spans[-1][1] = end
        if kind in ("alert", "quiet") or self.turn_alerts:
            what = " | ".join(self.turn_alerts) if self.turn_alerts else "(no alerts)"
            how = {"alert": "alert turn", "quiet": "quiet-table nudge"}.get(kind, f"rode on a {kind} prompt")
            _append(ALERT_LOG, f"{self.mode}: {how}: {what} -> {self.turn_outcome or 'no answer'}")
        if kind == "fix":
            DL.log_line(DO_LOG, {"mode": self.mode, "fix_turn": self.turn_outcome or "no answer"})
            do_count(self.mode, "fix_turns")
        self.sched.turn_ended(end, c)
        with self.lock:
            self.turn_kind = self.turn_whisper = None
            self.turn_desk = None
            self.turn_lines, self.turn_held_ms = 0, None
            if isinstance(getattr(self, "state", None), dict):
                self.state["last_turn_end"] = end       # a session's first prompt: no turn for session_gap_hours
            pend, self.do_pending = self.do_pending, []
            fix = bool(pend) and self._do_idle()
            if pend:
                self.do_fails.extend(pend)
            self._roll_said()
            self.busy, self.status = False, "ready"     # (under the lock: a line's result decides by it, _do_route)
            parked, self.roll_parked = self.roll_parked, []
        if pend:
            log(f"do lines ({self.mode}): {len(pend)} failed line(s) of the turn that just ended "
                + ("get a fix turn" if fix else "ride on the next prompt"))
        if fix:
            self.inbox.put(("fix", ""))
        self._roll_unpark(parked)

    def _turn(self, kind, prompt, whisper_pc, c):
        """One turn the table may see: send the prompt, wait for the reply."""
        self._begin_turn(kind, whisper_pc)
        self.seams, self.lost = {}, False          # a new turn: earlier seams have passed
        self.turn_luck = NM.HOLD_MARK in str(prompt or "")   # a hit held for a nemesis's Fortune (#98 B2): see _luck_pass
        try:
            if self.proc is None or self.proc.poll() is not None:
                self._start()
            self.turn_proc = self.proc
            self.turn_new_conv = not self.state.get("session_id")
            msg = {"type": "user", "message": {"role": "user", "content": prompt}}
            self.proc.stdin.write(json.dumps(msg) + "\n")
            self.proc.stdin.flush()
            if not self.turn_done.wait(15 * 60):
                self.add("error", "The DM took too long to answer, so I restarted it. Say that again?")
                self.kill()
            elif self.lost:
                pass                                # _recover starts a fresh conversation and sends it again
            elif self.proc is None and not self.turn_text:
                self.add("error", "The DM stopped unexpectedly. Try again; details are in panel\\logs.")
        except Exception as e:
            log(f"send error: {e!r}")
            self.add("error", f"Couldn't reach Claude Code ({e}).")
            self.kill()
        self._end_turn(kind, c)

    # ---------- fresh conversations: the handover and the fresh start (brief sections 3 to 5) ----------
    def _quiet_turn(self, kind, prompt, timeout, desk=None):
        """One unprompted turn, "handover" or "startup": nothing is shown, spoken or kept in the panel history.
        Returns "done", "error", "lost", "timeout" or "died". The caller ends it with _end_quiet_turn().
        desk: the fight desk's report (kind "handover"), on its own process; the DM's conversation is left alone."""
        with self.lock:
            self.turn_kind, self.turn_whisper = kind, None
            self.turn_desk = desk
        self.turn_lines, self.turn_held_ms = 0, None
        self.busy, self.status, self.turn_text = True, "checking its notes", []
        self.delivered, self.early_sent, self.turn_outcome, self.turn_reply = 0, False, None, ""
        if desk is None:
            self.seams, self.lost = {}, False
        self.meter = U.TurnMeter()
        self.turn_done.clear()
        with self.ev_lock:
            self.spans.append([time.time(), None])   # the DM's own Foundry changes in it are not table news
            del self.spans[:-20]
        try:
            if desk is not None:
                proc = desk.proc
                if proc is None or proc.poll() is not None:
                    return "died"
            else:
                if self.proc is None or self.proc.poll() is not None:
                    self._start()
                proc = self.proc
                self.turn_new_conv = not self.state.get("session_id")
            self.turn_proc = proc
            proc.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": prompt}}) + "\n")
            proc.stdin.flush()
        except Exception as e:
            log(f"{kind} turn ({self.mode}): couldn't reach Claude Code: {e!r}")
            return "died"
        if not self.turn_done.wait(timeout):
            return "timeout"
        if self.lost:
            return "lost"
        return {"ok": "done", "error": "error"}.get(self.turn_outcome, "died")

    def _end_quiet_turn(self):
        end = time.time()
        with self.ev_lock:
            if self.spans and self.spans[-1][1] is None:
                self.spans[-1][1] = end
        self.sched.turn_ended(end, cfg())
        with self.lock:
            self.turn_kind = self.turn_whisper = None
            self.turn_desk = None
            self._roll_said()
            self.busy, self.status = False, "ready"
            parked, self.roll_parked = self.roll_parked, []
        self._roll_unpark(parked)

    def _scribe_block(self, tonight=None):
        """The scribe's story-so-far for a fresh conversation's first prompt ("" when the scribe is off). tonight: as
        _scribe_notes."""
        if not self.scribed():
            return ""
        try:
            notes = SCRIBE.block(self.mode, lcfg()["story_block_words"], tonight=tonight)
        except Exception as e:
            log(f"scribe block error: {e!r}")
            return ""
        if notes and self.mode == "tutorial":
            notes = notes.replace("campaign-log.md", "sandbox/sandbox-log.md")
        return notes or ""

    def _refresh(self, reason):
        """The outgoing DM brings the records up to date and writes the handover note; then the old process
        ends and a fresh conversation starts from the note. A failed handover changes nothing, and a fresh
        start that fails goes back to the old conversation."""
        rc = RF.load_config(REFRESH_CONFIG)
        if reason == "asked" and self.refresh_keep is not None:
            rc = dict(rc, keep_exchanges=self.refresh_keep)
        self.refresh_keep = None
        st = self.state
        with self.lock:
            old = st.get("session_id")
            before, base = st.get("ctx"), st.get("ctx_base")
        if not old:
            log(f"refresh ({self.mode}): no conversation to refresh")
            return
        note = note_path(self.mode)
        try:
            os.makedirs(os.path.dirname(note), exist_ok=True)
        except OSError:
            pass
        log(f"refresh ({self.mode}): {reason}; the conversation is {RF.k(before)}, "
            f"{RF.k(RF.growth(before, base))} grown since its start: handover")
        timeout = float(rc["handover_timeout_seconds"])
        t0 = time.time()
        prompt = RF.handover_prompt(self.mode, time.strftime(CLOCK_LINE), NT.waiting(self._note_paths()))
        self._tone_seen("handover", "handover", TN.HEAD in prompt)   # never the Tone line (#114 Build 2)
        res = self._quiet_turn("handover", prompt, timeout)
        if res == "timeout":                       # let the turn end before anything else goes to this process
            if not self.turn_done.wait(max(60.0, 15 * 60 - timeout)):
                self.kill()
        self._end_quiet_turn()
        if res == "lost":                           # the old conversation is gone anyway: start from tonight's note
            self.lost = False
            self.kill()
            with self.lock:
                if self.state is not st:
                    return
                st["session_id"], st["ctx"], st["ctx_base"] = None, None, None
                self._save()
            self._fresh_start(rc, st, "lost", reason, RF.read_note(note, RESUME_HOURS * 3600), old=None, before=before)
            return
        if res == "done":
            ok, why = RF.note_ok(note, t0)
        else:
            ok, why = False, {"timeout": f"the handover took longer than {int(timeout)} s",
                              "error": "the handover turn ended in an error",
                              "died": "the DM process stopped during the handover"}.get(res, res)
        if not ok:
            self._refresh_failed(rc, st, why, {"why": "refresh", "reason": reason, "old_session": old, "before": before})
            return
        with open(note, encoding="utf-8", errors="replace") as f:
            text = f.read().strip()
        copy = os.path.join(LOGDIR, time.strftime(f"handover-{self.mode}-%Y-%m-%d_%H%M%S.md"))
        try:
            shutil.copy2(note, copy)
        except OSError:
            copy = None
        with self.lock:
            before = st.get("ctx") or before        # its size after the handover: what a fresh start saves
        self.kill()      # the old process; Claude Code keeps its conversation saved (the record has its id)
        with self.lock:
            if self.state is not st:                # New session meanwhile
                return
            st["session_id"], st["ctx"], st["ctx_base"] = None, None, None
            self._save()
        self._fresh_start(rc, st, "refresh", reason, text, old=old, before=before, base=base, note_copy=copy)

    def _fresh_start(self, rc, st, why, reason, note_text, old=None, before=None, base=None, note_copy=None):
        """A fresh conversation from the note, the last exchanges and tonight's whispers (the start-up turn).
        why: "refresh" or "lost". On a failure it goes back to `old` (None: nothing to go back to). True if it started."""
        keep = int(rc["keep_exchanges"])
        with self.lock:
            groups = RF.exchanges(st["history"], keep, drop_unanswered=(why == "lost"))
            whispers = list(st.get("whispers") or [])
        texts = [note_text or ""] + [str(e.get("text") or "") for g in groups for e in g]
        # the world cards start over too (#114): the place's card, and the cards the note and the kept exchanges name
        world = self._world_block([], cfg(), extra=texts)
        npc = self._npc_block(texts, cfg(), brought=world["npcs"])   # a first prompt: the card memory starts over,
        self.pages.reset()                         # the names are listed; the look-ups too: a fresh conversation has
        adv = self._adventure_block(texts, cfg())  # been brought none; the started adventures, with the map's notes
        npc = "\n\n".join(x for x in (npc, adv, world["block"]) if x)
        tonight, since = self._tonight()           # tonight's scene summaries, word for word (#114)
        off = DL.OFF_LINE if do_cfg(self.mode)["lines"] == "off" else ""
        self.do_told_off = bool(off)                # a fresh conversation knows only what its start-up prompt says
        jobs = self.desk_jobs()
        rolls = RD.on_line(jobs)
        self.roll_said_pending = list(jobs) if rolls else False   # (recorded for the new conversation at the turn's end)
        state = self._fetch_state("a fresh conversation")   # the table's state, so the DM need not call status
        prompt = RF.startup_prompt(self.mode, note_text, groups, whispers, why, time.strftime(CLOCK_LINE),
                                   extras=(npc, self._scribe_block(since), tastes_block(self.mode), self._spot_block(first=True), off, rolls),
                                   state=state, tonight=tonight)
        prompt = self._with_tone(prompt, "startup", "startup")   # Dustin's Tone line, last (#114 Build 2)
        t0 = time.time()
        res = self._quiet_turn("startup", prompt, float(rc["handover_timeout_seconds"]))
        if res == "timeout":
            self.kill()                             # back to the old one below; this process is dropped
        reply = self.turn_reply
        self._end_quiet_turn()
        with self.lock:
            new, after = st.get("session_id"), st.get("ctx")
        rec = {"t": round(t0, 1), "why": why, "reason": reason, "old_session": old, "new_session": new,
               "before": before, "after": after, "exchanges": len(groups), "whispers": len(whispers),
               "note": RF.note_rel(self.mode), "note_copy": note_copy, "note_chars": len(note_text or ""),
               "scene_chars": len(tonight), "world_cards": len(world["handed"]),
               "startup": res, "reply": (reply or "")[:200], "seconds": round(time.time() - t0, 1)}
        if res != "done":
            self.kill()
            with self.lock:
                if self.state is st:
                    st["session_id"] = old          # the next turn resumes the old conversation
                    st["ctx"], st["ctx_base"] = before, base
                    self._save()
            rec["new_session"] = None
            if why == "refresh":
                self._refresh_failed(rc, st, f"the fresh conversation did not start ({res})", rec)
            else:
                rec["ok"] = False
                self._record(rec)
            return False
        with self.lock:
            st["refresh_failures"] = 0
            st["refreshes"] = st.get("refreshes", 0) + 1
            self._save()
        rec["ok"] = True
        self._record(rec)
        hm = time.strftime("%H:%M")
        if why == "refresh":
            line = f"Fresh conversation at {hm}, {RF.k(before)} down to {RF.k(after)}"
        else:
            line = f"Fresh conversation at {hm}: the last one could not be picked up again, so the DM started from its notes"
        self.add("note", line, secret=True, refresh=True)      # GM logins only, never spoken
        log(f"{self.mode}: {line} ({why}, {reason}; {len(groups)} exchanges, {len(whispers)} whispers, "
            f"note {len(note_text or '')} chars)")
        return True

    def _refresh_failed(self, rc, st, why, rec):
        """Nothing is refreshed; the conversation carries on. Retry at a later seam, stop after max_failures."""
        n = 0
        with self.lock:
            if self.state is st:
                st["refresh_failures"] = st.get("refresh_failures", 0) + 1
                st["refresh_fail_t"] = time.time()
                self._save()
                n = st["refresh_failures"]
                self.prefix.append(RF.NOT_REFRESHED)     # the DM was told a refresh was coming
        log(f"refresh ({self.mode}) failed: {why}. The conversation carries on ({n} of {rc['max_failures']} tries).")
        rec = dict(rec, ok=False, failed=why, failures=n)
        rec.setdefault("t", round(time.time(), 1))
        self._record(rec)
        if n and n >= rc["max_failures"]:
            self.add("note", f"Fresh conversations are off for tonight: the handover failed {n} times in a row "
                             f"({why}). The DM carries on in one conversation.", secret=True, refresh=True)

    def _record(self, rec):
        """logs\\refresh-<mode>-<stamp>.json, a line in usage.jsonl, and GET /refresh's "last"."""
        rec = {"mode": self.mode, "at": time.strftime("%Y-%m-%d %H:%M:%S"), **rec}
        self.last_refresh = rec
        try:
            path = os.path.join(LOGDIR, time.strftime(f"refresh-{self.mode}-%Y-%m-%d_%H%M%S.json"))
            with open(path, "w", encoding="utf-8") as f:
                json.dump(rec, f, indent=1)
        except Exception as e:
            log(f"refresh record not written: {e!r}")
        U.log_line(USAGE_LOG, {"mode": self.mode, "kind": "refresh",
                               **{k: rec.get(k) for k in ("ok", "why", "reason", "before", "after", "failed",
                                                          "old_session", "new_session", "seconds")}})

    def _recover(self, kind, prompt, whisper_pc, c):
        """The conversation could not be resumed (a crash, a lost session): a fresh one starts from tonight's
        note and the last exchanges, with the same start-up prompt as a refresh; then this prompt goes again."""
        self.lost = False
        st = self.state
        with self.lock:
            st["session_id"], st["ctx"], st["ctx_base"] = None, None, None
            self._save()
            under_way = any(e.get("role") == "dm" for e in st["history"])
        self.kill()
        log(f"{self.mode}: the conversation could not be resumed: "
            + ("a fresh one starts from tonight's notes" if under_way else "a fresh one starts with this prompt"))
        if under_way:
            rc = RF.load_config(REFRESH_CONFIG)
            if not self._fresh_start(rc, st, "lost", "could not be resumed",
                                     RF.read_note(note_path(self.mode), RESUME_HOURS * 3600)):
                self.add("error", "The DM's conversation could not be picked up again and a fresh one did not start. "
                                  "Try again; details are in panel\\logs.")
                return
        self.turn_lines, self.turn_held_ms = self.recover_lines
        self._turn(kind, prompt, whisper_pc, c)

    # ---------- the fight desk (fight_desk.py, brief haiku-fights-and-help.md part A) ----------
    def desk_setting(self):
        """haiku | sonnet for this mode: the PC test's own switch while it lasts, else fight-config.json."""
        held = FIGHT_HOLD.get(self.mode)
        if held and time.time() < held[1]:
            return held[0]
        return "haiku" if FD.desk_on(FD.load_config(FIGHT_CONFIG), self.mode) else "sonnet"

    def _pc_names(self, extra=None):
        """The PCs as the table's window last said (who plays which PC), and those an "In view" block names."""
        names = [str(u.get("pc")) for u in (HAND_STATE.get(self.mode) or {}).get("users") or []
                 if isinstance(u, dict) and u.get("pc")]
        for v in (extra or {}).get("views") or []:
            m = re.match(r"\s*\[In view of (.+?), from", str(v))
            if m:
                names.append(m.group(1))
        return names

    def _desk_offer(self, raw, brief):
        """The DM's reply started a fight: with a fight brief, the mode's switch on "haiku" and not a fight between PCs,
        the fight desk takes it from the next message (the initiative message, as a rule)."""
        if not brief:
            log(f"fight desk ({self.mode}): the DM's fight came with no brief, so the DM tells it")
            return
        setting = self.desk_setting()
        if setting != "haiku":
            log(f"fight desk ({self.mode}): the switch is on {setting}, so the DM tells this fight")
            return
        names = FD.start_names(raw) or []
        if FD.pc_fight(names, self._pc_names(), brief):
            log(f"fight desk ({self.mode}): a fight between PCs is the DM's ({', '.join(names) or 'the brief says so'})")
            return
        with self.lock:
            at = len(self.state["history"])
        self.desk_pending = {"brief": brief, "names": names, "t": time.time(), "at": at}
        log(f"fight desk ({self.mode}): the DM's brief came with '> Combat: start {', '.join(names)}': the desk takes "
            "the fight from the next message")

    def _desk_open(self, kind, text, extra):
        """The first message of the desk's fight: make its folder from the guide as it is now and its first prompt's top.
        None (the DM keeps the fight, this message included) when every combatant is a PC or the folder failed."""
        p, self.desk_pending = self.desk_pending, None
        if p is None:
            return None
        names = FD.order_names(text) if kind == "roll" else []
        if names and FD.pc_fight(names, self._pc_names(extra), ""):
            log(f"fight desk ({self.mode}): every combatant is a PC ({', '.join(names)}): the DM tells this fight")
            return None
        got = fight_build()
        if got.get("error") or got.get("missing"):
            log(f"fight desk ({self.mode}): NOT STARTED, the DM tells this fight: "
                + (got.get("error") or "the guide no longer has " + "; ".join(got["missing"])))
            return None
        base = NPCS if self.mode == "campaign" else NPCS_SANDBOX
        cards = N.Recall(base.folder, log) if base is not None else None
        desk = FD.Desk(self.mode, p["brief"], p["at"], cards)
        with self.lock:
            groups = RF.exchanges(self.state["history"], FD.KEEP_EXCHANGES, drop_unanswered=True)
        texts = [p["brief"]] + [str(e.get("text") or "") for g in groups for e in g]
        block = self._npc_block(texts, cfg(), cards) if cards is not None else ""
        desk.intro = FD.intro_prompt(p["brief"], groups, block)
        self.desk = desk
        log(f"fight desk ({self.mode}): takes the fight ({desk.id}; its guide {got.get('tokens')} tokens)")
        return desk

    def _desk_item(self, kind, text, whisper_pc, extra, c):
        """A player line, whisper or roll during the desk's fight: the desk answers it, or hands it to the DM with the
        fight's report (or the fight so far when the desk failed). False: the worker gives it to the DM as usual (with
        the report on top when the tracker's fight ended without the desk's "> Combat: end")."""
        desk = self.desk
        if desk is not None and self.seams.get("fight end", 0) > desk.t0:
            log(f"fight desk ({self.mode}): the combat tracker's fight ended without its '> Combat: end'")
            self._desk_close(desk, how="ended", why="the combat tracker has no fight any more",
                             report=self._desk_report(desk, "ended", "the combat tracker has no fight any more"))
            return False
        desk = desk or self._desk_open(kind, text, extra)
        if desk is None:
            return False
        try:
            prompt = self._compose(kind, text, c, extra, desk=desk)
        except Exception as e:                    # never lose a player's message to the helper
            log(f"fight desk compose error: {e!r}")
            prompt = time.strftime(CLOCK_LINE) + "\n" + (text if kind in ("player", "raw") else f"[Roll made in Foundry] {text}")
        blows = self._blow_block()                # the routine blows code told since the holder's last prompt (#88)
        if blows:
            clock, _, rest = prompt.partition("\n")
            prompt = f"{clock}\n{blows}\n\n{rest}" if rest else f"{blows}\n\n{clock}"
        body = prompt
        if desk.intro:
            clock, _, rest = prompt.partition("\n")
            prompt = f"{clock}\n{desk.intro}\n\n{rest}" if rest else f"{desk.intro}\n\n{clock}"
            desk.intro = None
        res = self._desk_turn(desk, kind, prompt, whisper_pc, c)
        cut = self.early_sent                     # its answer had begun at the table: the DM must not tell it twice
        if res != "ok":
            self._desk_close(desk, cut=cut, failed={"error": "its turn ended in an error",
                                                    "timeout": f"it took longer than {FD.TURN_SECONDS} s",
                                                    "died": "its process stopped",
                                                    "empty": "it gave no answer"}.get(res, res))
            self._dm_turn(kind, self._with_prefix(body, c), whisper_pc, c)    # the DM answers the same message
            return True
        if desk.back:
            self._desk_close(desk, how="handback", cut=cut, report=self._desk_report(desk, "handback", desk.back))
            self._dm_turn(kind, self._with_prefix(body, c), whisper_pc, c)
            return True
        if desk.ended:
            self._desk_close(desk, how="ended", report=self._desk_report(desk, "ended"))
            return True
        ctx = desk.ctx or 0
        if ctx >= FD.LIMIT_TOKENS:
            self._desk_close(desk, failed=f"its conversation passed {RF.k(FD.LIMIT_TOKENS)}")
        elif ctx >= FD.WARN_TOKENS and not desk.warned:
            desk.warned = True
            self.add("note", f"The fight desk's conversation is at {RF.k(ctx)}: past {RF.k(FD.WARN_TOKENS)} each turn costs "
                             f"five times as much, and past {RF.k(FD.LIMIT_TOKENS)} the DM takes the fight back.", secret=True)
            log(f"fight desk ({self.mode}): {RF.k(ctx)}, the GM logins were told")
        return True

    def _with_prefix(self, prompt, c):
        """A prompt composed for the desk, given to the DM: its waiting blocks go under the clock line, and the look-ups
        their heads bring after them (the desk's hand-back or failure: a fight's running lines, guide room #108 B2)."""
        pre = self._take_prefix()
        if pre:
            self._fight_events(pre)
        looks_up = self._pages_block([], c) if pre else ""
        pre = "\n\n".join(x for x in (pre, looks_up) if x)
        if not pre:
            return prompt
        clock, _, rest = prompt.partition("\n")
        return f"{clock}\n{pre}\n\n{rest}" if rest else f"{pre}\n\n{clock}"

    def _desk_turn(self, desk, kind, prompt, whisper_pc, c):
        """One turn of the fight desk's that the table sees. "ok" (its answer was shown, or it handed back), "error",
        "timeout" or "died" (the fight goes back to the DM)."""
        self._begin_turn(kind, whisper_pc)
        with self.lock:
            self.turn_desk = desk
        res = "died"
        self.turn_luck = NM.HOLD_MARK in str(prompt or "")
        try:
            if desk.proc is None or desk.proc.poll() is not None:
                if desk.turns:
                    raise RuntimeError("the fight desk's process is gone (its conversation with it)")
                self._desk_start(desk)
            self.turn_proc = desk.proc
            desk.turns += 1
            prompt = TN.unforged(prompt)           # the fight desk never gets the Tone line (#114 Build 2),
            self._tone_seen("desk", kind, TN.HEAD in prompt)   # nor a look-alike a player typed
            desk.proc.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": prompt}}) + "\n")
            desk.proc.stdin.flush()
            if not self.turn_done.wait(FD.TURN_SECONDS):
                res = "timeout"
            elif self.turn_outcome is None:       # no answer: its process ended, or it answered with nothing
                res = "died" if desk.proc is None or desk.proc.poll() is not None else "empty"
            else:
                res = "error" if self.turn_outcome == "error" else "ok"
        except Exception as e:
            log(f"fight desk ({self.mode}): {e!r}")
        finally:
            self._end_turn(kind, c)
        return res

    def _desk_start(self, desk):
        # shown only its own tools: the MCP tools the DM's process has, less the foundry-mcp ones its guide names
        guide = None
        try:
            with open(os.path.join(FIGHT_FOLDER, "CLAUDE.md"), encoding="utf-8") as f:
                guide = f.read()
        except OSError as e:
            log(f"fight desk ({self.mode}): its guide was not read ({e!r}), so it is shown every tool")
        deny = FD.denied_tools(self.offered, guide) if guide is not None and self.offered else []
        if guide is not None and not self.offered:
            log(f"fight desk ({self.mode}): the DM's tool list is not known yet, so the desk is shown every tool")
        desk.hidden_tools = len(deny)
        cmd = FD.command(claude_exe(), self.mode, deny=deny)
        env = dict(os.environ, **DM_ENV)          # as the DM's: quiet Stop hook, no claude.ai connectors
        shown = [f"<{len(deny)} tools>" if i and cmd[i - 1] == "--disallowedTools" else a for i, a in enumerate(cmd[:-1])]
        log(f"fight desk ({self.mode}): starting {' '.join(shown)} <system line>")
        desk.proc = subprocess.Popen(cmd, cwd=FIGHT_FOLDER, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=open(os.path.join(LOGDIR, "fight-stderr.log"), "a", encoding="utf-8"),
                                     text=True, encoding="utf-8", bufsize=1, creationflags=0x08000000)
        threading.Thread(target=self._reader, args=(desk.proc, desk), daemon=True).start()

    def _desk_kill(self, desk):
        p, desk.proc = desk.proc, None
        if p is not None and p.poll() is None:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)

    def _desk_report(self, desk, why, reason=""):
        """The desk's report for the DM (a turn nobody sees). None when it failed."""
        res = self._quiet_turn("handover", FD.report_prompt(why, reason), FD.REPORT_SECONDS, desk=desk)
        reply = self.turn_reply
        self._end_quiet_turn()
        if res != "done" or not reply.strip():
            log(f"fight desk ({self.mode}): no report ({res})")
            return None
        return reply.strip()

    def _desk_close(self, desk, how=None, report=None, failed=None, why=None, cut=False):
        """The fight goes back to the DM: the fight's log, the block for the DM's next prompt, a line for the GM logins."""
        desk.closed = True
        self._desk_kill(desk)
        if self.desk is desk:
            self.desk = None
        with self.lock:
            hist = list(self.state["history"][desk.at:]) if desk.at <= len(self.state["history"]) else []
            last = RF.exchanges(self.state["history"], FD.KEEP_EXCHANGES, drop_unanswered=True)
        said = (f"the desk failed: {failed}" if failed else "the fight ended" if how == "ended"
                else f"handed back: {desk.back}")
        path = FD.log_path(LOGDIR, self.mode, desk.t0)
        try:
            FD.write_log(path, self.mode, desk.brief, hist, said, report, calls=list(desk.calls.values()))
            rel = os.path.relpath(path, DM_DIR)
        except Exception as e:
            log(f"fight log not written: {e!r}")
            rel = None
        whole = RF.exchanges(hist, 10_000, drop_unanswered=True)
        if failed:
            block = FD.failed_block(failed, whole, rel, cut=cut)
        else:                                     # no report: the whole fight, word for word, as after a failure
            block = FD.back_block(how, report, last if report else whole, rel, why or desk.back or "", cut=cut)
        with self.lock:
            self.prefix.append(block)
        rec = {"mode": self.mode, "kind": "fight", "desk": desk.id, "how": "failed" if failed else how, "why": failed or why or desk.back,
               "turns": desk.turns, "start_ctx": desk.start_ctx, "ctx": desk.ctx, "report": bool(report),
               "seconds": round(time.time() - desk.t0, 1), "log": rel}
        self.desk_last = dict(rec, at=time.strftime("%Y-%m-%d %H:%M:%S"))
        U.log_line(USAGE_LOG, rec)
        self.add("note", f"The fight desk told this fight; it is back with the DM ({said}).", secret=True)
        log(f"fight desk ({self.mode}): back to the DM, {said}; {desk.turns} turns, {RF.k(desk.ctx)}; log {rel}")

    def _desk_drop(self, why):
        """A new session: the desk's fight, and a brief waiting for one, are dropped (nothing goes to the DM)."""
        desk, self.desk, self.desk_pending = self.desk, None, None
        if desk is not None:
            desk.closed = True
            self._desk_kill(desk)
            log(f"fight desk ({self.mode}): dropped ({why})")

    def desk_status(self):
        """GET /fight: the switch, a brief waiting, the desk's fight now, the last one, the folder's check."""
        p = self.desk_pending
        held = FIGHT_HOLD.get(self.mode)
        return {"mode": self.mode, "setting": self.desk_setting(),
                "held": bool(held and time.time() < held[1]), "pending": bool(p),
                "desk": self.desk.view() if self.desk else None, "last": self.desk_last, "check": dict(FIGHT_CHECK)}

    def say(self, text, kind="player", who=None, pc=None, in_log=False, chat=None, author=None, user_id=None,
            machine=False, speaker=None, view=None, roll=None, private=False, blow=None, stop=None):
        """-> "told" when code told a routine blow itself (#88), "dm" when a blow's result went to the holder, else None."""
        text = (text or "").strip()
        if not text:
            return
        if kind == "chat" and machine:
            # a post no person typed (a module's weather, a system result card): never screened, never a turn,
            # not table activity; it rides in the next digest as "Table: <speaker>: <text>"
            line = (chat or text).strip()
            ev = {"kind": "chat", "machine": True, "author": (speaker or author or "the game").strip(), "text": line,
                  "t": time.time(), "by": speaker or author or "the game", "mode": self.mode}
            if private:                          # a card code made in a player's window, whispered to the GM (#103):
                ev["private"] = True             # "Card, GM only: <speaker>: <text>" in the digest, never a whisper turn
            with self.ev_lock:
                self.events.append(ev)
            _append(SCREEN_LOG, f"{self.mode} machine - 0ms hold: {line[:80]}")
            return
        self.fresh_if_stale()                    # a new night gets a new conversation (the 8-hour rule)
        if kind in ("player", "roll") and user_id:   # each player's share of the table (spotlight.py)
            spot_line(self.mode, hand_user(user_id).get("name"))
        self.sched.activity(time.time())         # someone typed or rolled: the quiet-table timer starts over
        wake_local()
        if kind in ("player", "chat", "whisper"):
            self.gather.sent(self._gather_key(user_id, author or who), time.time())   # they sent: no longer typing
        gid = None
        if kind in ("player", "chat"):
            # the gatekeeper (gate.py): every typed line is sorted, whichever door it came through. Not in a huddle
            # or a break (today's rule stands there). "on": the gate routes it; "watch": labelled, nothing changed.
            gmode = self.gate_mode() if self.state.get("table_state", "play") == "play" else "off"
            if gmode != "off":
                it = self._gate_item(kind, text, chat, author, user_id, view, gmode)
                if gmode == "on":
                    if kind == "player":
                        self.add("player", text)           # the asker's line stays in the log as typed, at once
                    if not it["straight"]:                 # on its way through the gate: it counts as typing, so a
                        a = it["asker"]                    # hold waits for it (gather.py)
                        self.gather.pend(self._gather_key(a["id"], a["name"]), it["gid"], a["name"], a["pc"], time.time())
                    self._gate_put(it)
                    self._gather_check()
                    return
                gid = it["gid"]
                self._gate_put(it)
        if kind == "chat":
            # Foundry's table chat (D6): a line for the DM goes to the DM now; anything else is held
            # and rides in the next digest, costing no turn. The chat screen decides (local model,
            # else the plain rule: a question or a line that names the DM).
            line = (chat or text).strip()
            if self.state.get("table_state", "play") != "play":
                # a huddle or break: table talk isn't for the DM; only a line that names the DM goes
                send, how, label, ms = bool(W.NAMES_DM.search(line)), self.state["table_state"], "-", 0
            elif cfg()["hold_table_chat"]:
                send, how, label, ms = self.screen(line, author)
            else:
                send, how, label, ms = True, "off", "-", 0
            _append(SCREEN_LOG, f"{self.mode} {how} {label} {ms}ms {'send' if send else 'hold'}: {line[:80]}")
            self.recent_chat = (self.recent_chat + [(time.time(), author or "someone", line)])[-12:]
            if not send:
                self._hold_chat(author, line, screened=how == "model" and W.chat_for_dm(line))
                log(f"table chat held for the digest ({self.mode}, {how})")
                if gid:
                    self._gate_log({"gid": gid, "mode": self.mode, "dm_did": "held for the digest (today's chat screen)"})
                return
            if gid:
                self._gate_watching(gid)
            self._chat_to_dm(text, line, author, user_id=user_id)
            return
        if kind == "whisper":
            # a private message to the DM. Only one sent from the panel itself goes in the panel log, with
            # its sender: every panel shows it to that sender alone (GM logins see it folded away), so no
            # other player reads it (malus-narrator/private.js). One forwarded from Foundry's chat stays out.
            pc = (pc or "").strip() or (who or "").strip() or "a player"
            who = (who or "").strip() or pc
            if in_log:
                self.add("player", text, private=True, who=who, **({"by": str(user_id)} if user_id else {}))
            log(f"whisper to the DM from {who}")
            self.note_whisper(dir="in", who=who, pc=pc, text=text)
            self.feed("whisper_in", who=who, pc=pc, text=text)
            self._roll_flush("a whisper came")       # the roll desk's wait ends: its results go before this line
            # never held, never merged: to the DM at once, alone; a hold carries on (gather.py)
            self.gather.put_now(self._item("raw", self.back_to_play(WHISPER_PROMPT.format(who=who, pc=pc, text=text)),
                                           pc, self._extra(view)))
            return
        extra = self._extra(view if kind == "player" else None)
        if kind == "roll":
            self.roll_pending = False              # the roll the DM asked for has come back (refresh.py)
            if SC.FIGHT_STARTED.match(text):       # where everyone stands as the fight opens, from the table's window
                self.blow_ask = not self.blow_book.lines   # no blow line for this fight yet: the prompt asks (#88)
                self.mark_scene(SC.FIGHT)
                extra = {"views": SC.table_views(TABLE.get("views"), self.mode, TABLE.get("mode"))}
        if gid:
            self._gate_watching(gid)
        self.add("player" if kind == "player" else "roll", text)
        if kind == "player":       # the login that typed it: the night's read of what each player enjoys (tastes.py)
            self.feed("player", text=text, who=hand_user(user_id).get("name") or author or who or "")
        else:
            self.feed("roll", text=text)
        if kind == "player":
            self._to_dm(self._item(kind, self.back_to_play(text), None, extra), user_id=user_id, text=text)
        elif kind == "roll":
            if isinstance(blow, dict):                     # an attack's result with its facts (fight.js, #88)
                if self._blow_take(text, blow):
                    return "told"
                if stop and blow.get("routine"):           # a run's routine blow the holder gets after all: the run
                    k = text.find(BL.SHEETS)               # stops there, and the prompt says which lines were not played
                    text = text + str(stop) if k < 0 else text[:k] + str(stop) + text[k:]
            if self._blow_muted():                         # the PC test's scripted fight: kept for it, no turn
                self.blow_muted = (self.blow_muted + [text])[-40:]
                return "dm"
            item = self._item(kind, text, None, extra)
            if PG.unasked_event(roll, text):               # no test of the DM's open, or set at another difficulty:
                with self.lock:                            # the prompt that carries it brings its look-up (#108)
                    self.page_events.add("unasked_roll")
            if not self._roll_take(item, roll, user_id):   # the roll desk's way (roll_desk.py), else today's
                self._roll_to_dm(item)
            if isinstance(blow, dict):
                return "dm"
        else:
            self._queue(kind, text, None, extra)

    # ---------- the gatekeeper (gate.py, brief haiku-gatekeeper.md) ----------
    def gate_mode(self):
        """off | watch | on for this mode (hand-config.json "gate"); off without a gate."""
        if GATE is None or HAND is None:
            return "off"
        held = GATE_HOLD.get(self.mode)
        if held and time.time() < held[1]:
            return held[0]
        return G.mode_of(HAND.cfg(), self.mode)

    def _gate_item(self, kind, text, chat, author, user_id, view, gm):
        """Everything the gate needs about one typed line, taken now (the history as it stood before this line)."""
        now = time.time()
        if kind == "player":
            line, pc, user = G.bare(text)
        else:
            line = (chat or text).strip()
            m = re.match(r"^(.*?) as (.+)$", str(author or ""))
            user, pc = (m.group(1).strip(), m.group(2).strip()) if m else ((author or "").strip() or None, None)
        u = hand_user(user_id)
        asker = {"id": str(user_id or ""), "name": user or u.get("name") or "a player", "pc": pc or u.get("pc") or None,
                 "owner": is_owner(user_id, u)}
        key = asker["id"] or asker["name"]
        with self.lock:
            self.gate_n += 1
            n = self.gate_n
            hist = list(self.state["history"])
            last = next((e for e in reversed(TH.public_entries(hist)) if e["role"] == "dm"), None)
            first = bool(last) and self.gate_spoke.get(key, 0) < float(last.get("t") or 0)
            self.gate_spoke[key] = now
        asked = first and G.asked_by_name(last["text"], [G.first_name(asker["pc"]), asker["pc"], asker["name"]])
        return {"gid": f"g{int(now * 1000)}-{n % 1000:03d}", "t": now, "kind": kind, "text": text, "line": line,
                "door": G.door_of(kind, line), "asker": asker, "author": author, "gate": gm, "hist": hist,
                "extra": self._extra(view if kind == "player" else None), "straight": G.straight(line, asked)}

    def _gate_put(self, it):
        """A line code passes straight through goes now: the story never waits for the gate (a question asked just
        before it may reach the DM after it). The rest are asked in the order they came."""
        if it["straight"]:
            self._gate_line(it)
            return
        with self.lock:
            if self.sorter is None:
                self.sorter = G.Sorter(self._gate_line, log=log, on_error=self._gate_lost)
            sorter = self.sorter
        sorter.put(it)

    def _gate_lost(self, it, e):
        """The sorter's job raised on this line: with the gate on it goes to the DM, so it is never lost."""
        if it.get("gate") == "on":
            self._gate_pass(it, f"the gate's error: {e!r}"[:160])
            if not it.get("straight"):
                self._gate_unpend(it)

    def _gate_prompt(self, it):
        hist = it["hist"]
        hs = HAND_STATE.get(self.mode) or {}
        fresh = time.time() - float(hs.get("t") or 0) < HAND_STATE_SECONDS
        fight = bool(TABLE.get("combat")) and TABLE.get("mode") in (None, self.mode)
        last = G.last_public_reply(hist)
        state = G.state_line(fight, hs.get("turn") if fresh and fight else None, self.roll_pending,
                             G.roll_names(last) if self.roll_pending else ())
        return G.prompt(it["asker"]["name"], it["asker"]["pc"], it["door"], it["line"], last, G.table_lines(hist), state)

    def _gate_line(self, it):
        """One line: the verdict (code's, else the warm Haiku's, checked by code), then, when the gate is on, its route.
        A table-chat line the gate could not sort goes by today's question-mark rule (watch.chat_for_dm)."""
        d, ans, ms = G.sort_line(GATE, it["straight"], lambda: self._gate_prompt(it), it["door"], it["asker"],
                                 G.load_requests(), self.mode, can_post=hand_alive())
        if it["gate"] != "on":
            did = "watch: nothing changed"
        elif it["kind"] == "chat" and G.failed(d) and not W.chat_for_dm(it["line"]):
            self._hold_chat(it["author"] or it["asker"]["name"], it["line"])
            did = "held for the digest (the question-mark rule)"
        else:
            did = self._gate_route(it, d)
        if it["gate"] == "on" and not it["straight"]:      # sorted and routed (to the hold, a helper or the digest): the
            self._gate_unpend(it)                          # asker no longer counts as typing (gather.py)
        self._gate_log({"gid": it["gid"], "mode": self.mode, "gate": it["gate"], "who": it["asker"]["name"],
                        "door": it["door"], "line": it["line"][:80], "verdict": d["verdict"], "why": d["why"],
                        "did": did, "ms": ms, **({"answer": ans[:80]} if ans else {})})
        return d

    def _gate_unpend(self, it):
        """The line is out of the gatekeeper: its sender stops counting as typing, and a hold waiting for it may go."""
        self.gather.unpend(self._gather_key(it["asker"]["id"], it["asker"]["name"]), it["gid"])
        self._gather_check()

    def _gate_route(self, it, d):
        """Send the line where its verdict says (gate on). Returns what was done, in words."""
        v, a = d["verdict"], it["asker"]
        if v == "TALK":
            self._hold_chat(it["author"] or a["name"], it["line"])
            return "held for the digest"
        if v == "HELP":
            self._gate_chore(it, d, "post", {"text": d["answer"], "to": a["name"], "line": it["line"][:200]}, "table help")
            return "asked hand.js to post Table help"
        if v == "DO":
            self._gate_chore(it, d, "request", {"request": d["request"], "arg": d.get("arg") or "", "may": d.get("may") or "",
                                                "user_id": a["id"], "who": a["name"], "pc": a["pc"] or "",
                                                "owner": a["owner"]}, "table request")
            return f"asked hand.js: {d['request']}"
        if v == "CLERK":
            if CLERK is None:
                return self._gate_to_dm(it, "no rules clerk")
            r = CLERK.ask(it["line"], a["id"] or "table", a["name"], public=True,
                          on_pass=lambda why: self._gate_pass(it, f"the clerk {why}"),
                          on_answer=lambda ans: self._gate_note(G.digest_line(d, a["name"], it["line"])))
            if not r.get("ok"):
                return self._gate_to_dm(it, f"the clerk: {r.get('error') or 'refused'}")
            return "asked the rules clerk"
        return self._gate_to_dm(it)

    def _gate_chore(self, it, d, kind, args, why):
        """A chore for hand.js that answers this line. The DM's digest line comes when hand.js says it is done; a
        failure, or no hand.js to take it in time, gives the line to the DM (_gate_overdue)."""
        c = CHORES.add(self.mode, kind, dict(args, gid=it["gid"]), why=why)
        with self.lock:
            self.gate_open[it["gid"]] = dict({k: v for k, v in it.items() if k != "hist"}, chore=c["id"], verdict=d,
                                             put=time.time())
            for old in list(self.gate_open)[:-50]:
                del self.gate_open[old]

    def _gate_overdue(self, now):
        """Twice a second (tick): a gate chore hand.js has not taken in GATE_TAKE_SECONDS is taken back, and one taken
        but not done in GATE_DONE_SECONDS is given up: either way the line goes to the DM."""
        if not self.gate_open:
            return
        late = []
        with self.lock:
            for gid, it in list(self.gate_open.items()):
                st, age = CHORES.state(it["chore"]), now - it["put"]
                if (st == "waiting" and age > GATE_TAKE_SECONDS and CHORES.cancel(it["chore"])) \
                        or (st != "waiting" and age > GATE_DONE_SECONDS):
                    late.append(self.gate_open.pop(gid))
        for it in late:
            self._gate_pass(it, "hand.js did not answer in time")

    def _gate_to_dm(self, it, why=""):
        """The line goes to the DM as it would have without the gate. An out-of-character one is marked so, as
        today's [OOC chat] lines are: a panel line wholly in (brackets) too."""
        a = it["asker"]
        who = {"t": it["t"], "user_id": a["id"], "name": a["name"], "pc": a["pc"]}   # its own clock and sender
        if it["kind"] == "player" and it["door"] == "ooc":
            self.feed("player", text=it["text"], who=a["name"])
            self._to_dm(self._item("player", self.back_to_play(f"[OOC chat] {a['name']}{(' as ' + a['pc']) if a['pc'] else ''}: "
                                                               f"{it['line']}"), None, it["extra"]), **who)
        elif it["kind"] == "player":
            self.feed("player", text=it["text"], who=a["name"])
            self._to_dm(self._item("player", self.back_to_play(it["text"]), None, it["extra"]), **who)
        else:
            self._chat_to_dm(it["text"], it["line"], it["author"], **who)
        return "to the DM" + (f" ({why})" if why else "")

    def _chat_to_dm(self, text, line, author, t=None, user_id=None, name=None, pc=None):
        """A table-chat line ([OOC chat] ...) goes to the DM: at once, or held with the others' (gather.py)."""
        self.feed("ooc", who=name or re.sub(r" as .+$", "", str(author or "")).strip() or "someone", text=line)
        self.add("player", text)
        if name is None and pc is None:
            m = re.match(r"^(.*?) as (.+)$", str(author or ""))
            name, pc = (m.group(1).strip(), m.group(2).strip()) if m else ((author or "").strip() or None, None)
        self._to_dm(("player", self.back_to_play(text)), t=t, user_id=user_id, name=name, pc=pc)

    def _hold_chat(self, author, line, screened=False):
        """A table-chat line held for the DM's next digest ("Table chat: <author>: <line>"), costing no turn."""
        ev = {"kind": "chat", "author": author or "someone", "text": line, "t": time.time(), "by": author or "someone",
              "mode": self.mode}
        if screened:
            ev["screened"] = True            # the plain rule would have sent it: the DM's safety net
        with self.ev_lock:
            self.events.append(ev)
        # held chatter ("lol", "that was great") is read once the night is over (tastes.py); never by the DM
        self.feed("talk", who=re.sub(r" as .+$", "", str(author or "")).strip() or "someone", text=line)

    def _gate_pass(self, it, why):
        """A helper couldn't answer after all (the clerk's FOR THE DM, a failure, a request that failed): to the DM."""
        did = self._gate_to_dm(it, why)
        self._gate_log({"gid": it["gid"], "mode": self.mode, "did": did})

    def _gate_note(self, line):
        """A digest line for the DM: what a helper did with a line it kept from the DM, so it never answers twice."""
        if line:
            with self.ev_lock:
                self.events.append({"kind": "help", "line": line, "t": time.time(), "mode": self.mode})

    def gate_done(self, chore, answer):
        """POST /chores-done for a gate chore (a Table help post, a request): the DM's digest line, or the line goes to
        the DM when it failed. A chore whose line was already given to the DM (late) adds nothing."""
        a = chore.get("args") or {}
        with self.lock:
            it = self.gate_open.pop(a.get("gid"), None)
        if it is None:
            return
        if re.match(r"^\s*(failed|error|skipped)\s*:", answer or "", re.I):
            self._gate_pass(it, f"the {'post' if chore.get('kind') == 'post' else 'request'} failed: "
                                f"{' '.join(answer.split())[:120]}")
            return
        if chore.get("kind") == "post":
            self._gate_note(G.digest_line(it["verdict"], it["asker"]["name"], it["line"]))
            return
        req = f"{a.get('request')}{(' ' + a['arg']) if a.get('arg') else ''}"
        self._gate_note(f"Table help did \"{req}\" for {a.get('who') or 'a player'}: {' '.join(str(answer).split())[:120]}")

    def _gate_watching(self, gid):
        """watch: this line went to the DM today's way; the reply that answers it is logged against it."""
        with self.lock:
            self.gate_watch.append((gid, time.time()))
            del self.gate_watch[:-100]

    def _gate_watched(self):
        """watch: what the DM did with the lines this turn answered (typed before it began), in gate.log."""
        if not self.gate_watch:
            return
        with self.lock:
            done = [g for g in self.gate_watch if g[1] <= self.turn_began]
            self.gate_watch = [g for g in self.gate_watch if g[1] > self.turn_began]
        reply = re.sub(r"\s+", " ", TH.render_public("\n\n".join(t for _, t in self.turn_public))).strip()
        for gid, _ in done:
            self._gate_log({"gid": gid, "mode": self.mode, "dm_did": f"answered: {reply[:80]}" if reply else "said nothing"})

    def _gate_log(self, rec):
        G.log_line(GATE_LOG, rec)

    def _extra(self, view):
        """What rides with a queued line besides its text: the sender's "In view" block (scene.py)."""
        v = SC.clean_view(view)
        return {"views": [v]} if v else {}

    @staticmethod
    def _item(kind, text, pc=None, extra=None):
        """An inbox item: (kind, text[, whisper pc[, extra]]), as short as what rides with it."""
        return (kind, text) + ((pc,) if pc is not None or extra else ()) + ((extra,) if extra else ())

    def _queue(self, kind, text, pc=None, extra=None):
        """Queue a line for the worker."""
        self.inbox.put(self._item(kind, text, pc, extra))

    # ---------- gather the table (gather.py, brief gather-table.md) ----------
    def gather_cfg(self):
        """gather-config.json, with the PC test's own switch over it while it lasts."""
        c = GA.load_config(GATHER_CONFIG)
        held = GATHER_HOLD.get(self.mode)
        if held and time.time() < held["until"] and "wait_seconds" in held["set"]:
            c = dict(c, wait_seconds=held["set"]["wait_seconds"])
        return c

    @staticmethod
    def _gather_key(user_id, name=None):
        """Whose line or typing this is: the login's id (over the relay, the socket's sender), else its name."""
        return str(user_id) if user_id else f"name:{str(name or '?').strip()}"

    def _table_pcs(self, now):
        """The PCs of the player logins logged in on this mode's map, as hand.js last said; None when it can't say (it is
        stale, or an older hand.js that doesn't say who is logged in)."""
        st = HAND_STATE.get(self.mode) or {}
        if not st or now - float(st.get("t") or 0) >= HAND_STATE_SECONDS:
            return None
        users = [u for u in st.get("users") or [] if isinstance(u, dict)]
        if not any("active" in u for u in users):
            return None
        # a GM login is the table's own window, open all night: it counts once it types (gather.Typing.table)
        return {GA.pc_key(u["pc"]) for u in users if u.get("active") and u.get("pc") and not u.get("gm")} - {""}

    def _gather_facts(self, now=None):
        """What the hold needs to know now (gather.Gather's facts)."""
        now = time.time() if now is None else now
        gc = self.gather_cfg()
        held = GATHER_HOLD.get(self.mode)
        as_fight = bool(held and now < held["until"] and held["set"].get("fight"))
        return {"wait": float(gc["wait_seconds"]), "grace": float(gc["grace_seconds"]),
                "fresh": float(gc["typing_fresh_seconds"]), "max": int(gc["max_lines"]),
                "fight": as_fight or self.desk is not None or self.desk_pending is not None or self._fight_on(),
                "busy": self.busy or not self.inbox.empty(), "table": self._table_pcs(now)}

    def _gather_check(self, now=None):
        """Twice a second (tick), and on every /typing and /say: the hold lets go when it is due."""
        if not self.gather.open():
            return
        now = time.time() if now is None else now
        try:
            self.gather.check(self._gather_facts(now), now)
        except Exception as e:
            log(f"gather check error ({self.mode}): {e!r}")

    def _to_dm(self, item, t=None, user_id=None, name=None, pc=None, text=None):
        """A typed line for the DM (the gatekeeper has had it): it waits in the hold, or goes to the inbox now. A test
        still waiting for its rollers goes on first (the roll desk): table chat held for the digest never ends it."""
        self._roll_flush("a line was typed")
        now = time.time()
        if text is not None and not pc:
            _, pc0, user0 = G.bare(text)
            pc, name = pc or pc0, name or user0
        u = hand_user(user_id) if user_id else {}
        pc = pc or u.get("pc")
        name = name or u.get("name") or pc
        meta = {"t": float(t or now), "key": self._gather_key(user_id, name), "name": name, "pc": pc}
        try:
            f = self._gather_facts(now)
        except Exception as e:                    # never lose a line to the hold
            log(f"gather facts error ({self.mode}): {e!r}")
            self.inbox.put(item)
            return
        how = self.gather.line(item, meta, f, now)
        if how in ("held", "joined"):
            log(f"gather ({self.mode}): {name or 'a line'}'s line {how} the hold")

    def _roll_to_dm(self, item):
        """A roll result goes to the DM with any held lines, in one turn; "Combat started" never rides: the held lines
        go first, then it (it carries every PC's view and sets the scene mark)."""
        now = time.time()
        if SC.FIGHT_STARTED.match(str(item[1] or "")):
            self.gather.then(item, "a fight started", now)
        else:
            self.gather.roll(item, now)

    def typing_signal(self, data):
        """POST /typing {on, pc, user_id, user}: someone is typing a line for the table, or stopped."""
        now = time.time()
        uid = data.get("user_id")
        name = str(data.get("user") or "").strip()[:60] or hand_user(uid).get("name") or None
        pc = str(data.get("pc") or "").strip()[:60] or None
        self.gather.signal(self._gather_key(uid, name), name, pc, data.get("on") is True, self._gather_facts(now), now)
        return {"ok": True}

    def gather_status(self):
        """GET /gather: the settings, the PC test's switch, who is typing, the hold now, the counts, the last hold."""
        now = time.time()
        gc = self.gather_cfg()
        held = GATHER_HOLD.get(self.mode)
        table = self._table_pcs(now)
        users = (HAND_STATE.get(self.mode) or {}).get("users") or []
        return {"mode": self.mode, "settings": gc,
                "switch": dict(held["set"], seconds=round(held["until"] - now)) if held and now < held["until"] else None,
                "table": sorted(table) if table is not None else None,
                "pcs": sorted({str(u.get("pc")) for u in users if isinstance(u, dict) and u.get("pc")}),
                **self.gather.view(now, gc["typing_fresh_seconds"])}

    # ---------- the roll desk (roll_desk.py, brief haiku-rolls-nudges-alerts.md Build 1, issue #54) ----------
    def roll_cfg(self):
        """This mode's roll desk settings: roll-config.json, the PC test's own switch over it while it lasts."""
        c = RD.load_config(ROLL_CONFIG)
        out = {"switch": RD.switch(c, self.mode), "nudges": RD.switch(c, self.mode, "nudges"),
               "watches": RD.switch(c, self.mode, "watches"), "wait": float(c["wait_seconds"]),
               "timeout": float(c["tell_timeout_seconds"]), "per_hour": c["per_hour"], "held": None}
        h = ROLL_HOLD.get(self.mode)
        if h and time.time() < h["until"]:
            if h.get("set") == "sonnet":            # every job of the mode with the DM (Build 2: nudges, watches too)
                out["switch"] = out["nudges"] = out["watches"] = "sonnet"
            for k in ("wait", "timeout"):
                if k in h:
                    out[k] = float(h[k])
            out["held"] = dict({k: v for k, v in h.items() if k != "until"}, seconds=round(h["until"] - time.time()))
        return out

    def roll_desk_on(self):
        """The desk tells this mode's rolls: its switch on "haiku", its process made, its instructions cut whole."""
        return ROLL_DESK is not None and roll_ok() and self.roll_cfg()["switch"] == "haiku"

    def nudge_desk_on(self):
        """Build 2: the desk writes this mode's quiet nudge (its "nudges" switch on "haiku")."""
        return ROLL_DESK is not None and roll_ok() and self.roll_cfg()["nudges"] == "haiku"

    def watch_desk_on(self):
        """Build 2: the desk tells this mode's tripped watches (its "watches" switch on "haiku")."""
        return ROLL_DESK is not None and roll_ok() and self.roll_cfg()["watches"] == "haiku"

    def desk_jobs(self):
        """The desk's jobs on in this mode, in the switches' order: ["rolls", "nudges", "watches"] or fewer."""
        if ROLL_DESK is None or not roll_ok():
            return []
        rc = self.roll_cfg()
        return [j for j in RD.SWITCHES if rc["switch" if j == "rolls" else j] == "haiku"]

    def _roll_count(self, what):
        self.roll_counts[what] = self.roll_counts.get(what, 0) + 1

    def _roll_tell_dm(self):
        """The line for the prompt being written ("" for none): this conversation's first while any of the desk's jobs
        is on, once each, and again when the jobs that are on have changed."""
        jobs = self.desk_jobs()
        if not jobs:
            return ""
        sid = self.state.get("session_id")
        if sid and self.state.get("roll_said_for") == sid and (self.state.get("roll_said_jobs") or ["rolls"]) == jobs:
            return ""
        self.roll_said_pending = list(jobs)
        return RD.on_line(jobs)

    def _roll_said(self):
        """A turn ended (under self.lock): the conversation its prompt told the desk is on is known by its id now."""
        st = getattr(self, "state", None)
        if self.roll_said_pending and isinstance(st, dict) and st.get("session_id"):
            st["roll_said_for"] = st["session_id"]
            st["roll_said_jobs"] = (list(self.roll_said_pending) if isinstance(self.roll_said_pending, list)
                                    else ["rolls"])
            self.roll_said_pending = False
            try:
                self._save()
            except Exception as e:
                log(f"roll desk ({self.mode}): state not saved: {e!r}")

    # ---------- routine blows told by code (blows.py, brief blows-by-code.md Build 1, issue #88) ----------
    def blow_switch(self):
        """code | dm for this mode: blows-config.json, the PC test's own switch (POST /blows) over it while it lasts."""
        return BL.switch(BL.load_config(BLOWS_CONFIG), self.mode, BLOW_HOLD.get(self.mode))

    def _blow_muted(self):
        h = BLOW_HOLD.get(self.mode)
        return bool(h and len(h) > 2 and h[2] and time.time() < h[1])

    def _blow_forget(self):
        """A new night or a new session: no blow lines, nothing told."""
        with self.lock:
            self.blow_told, self.blow_ask = [], False
        self.blow_book.clear()

    def _take_blow_lines(self, text):
        """Cut the reply's [blow lines] blocks (never shown or spoken) and put their lines in the fight's set. The DM's
        and the fight desk's alike; a handover or start-up turn's are cut and dropped."""
        try:
            text, bodies = BL.take_blocks(text)
            if not bodies or self.turn_kind in RF.KINDS:
                return text
            n, bad = self.blow_book.add(bodies, self.turn_seq)
            if n:
                self.blow_ask = False
            log(f"blows ({self.mode}): {n} blow line(s) joined the set, {bad} refused")
            BL.log_line(BLOWS_LOG, {"mode": self.mode, "did": "lines", "joined": n, "refused": bad,
                                    "left": self.blow_book.left()})
        except Exception as e:
            log(f"blows ({self.mode}): the [blow lines] block was not read: {e!r}")
        return text

    def _blow_block(self):
        """What the holder's next prompt carries, used up: the "Told" block, the set's notice, the ask for lines."""
        with self.lock:
            told, self.blow_told = self.blow_told, []
            ask, self.blow_ask = self.blow_ask, False
        parts = [BL.told_block(told)] if told else []
        note = self.blow_book.notice()
        if note:
            parts.append(note)
        if ask and not self.blow_book.lines and self.blow_switch() == "code":
            parts.append(BL.ask_lines(ask if isinstance(ask, list) else [], DM_DIR))
        return "\n\n".join(parts)

    def _blow_take(self, text, blow):
        """An attack's result from fight.js (say()): True when code tells it (a routine one, the switch on "code"), on
        the worker like any telling, so it never lands inside a reply. Else False, with the reason in blows.log."""
        try:
            why = None if blow.get("routine") else str(blow.get("why") or "not routine")
            if why is None and self.blow_switch() != "code":
                why = "the switch is on dm"
            if why is None and self.state.get("table_state", "play") != "play":
                why = f"the table is in a {self.state.get('table_state')}"
            if why is not None:
                self.blow_counts["dm"] = self.blow_counts.get("dm", 0) + 1
                BL.log_line(BLOWS_LOG, {"mode": self.mode, "did": "to the holder", "why": why, "result": text[:300]})
                U.log_line(USAGE_LOG, {"mode": self.mode, "kind": "blow", "told": False, "why": why})
                return False
            self.inbox.put(("blow", {"blow": blow, "text": text, "t": time.time()}))
            return True
        except Exception as e:
            log(f"blows ({self.mode}): {e!r}")
            return False

    def _blow_tell(self, p):
        """One routine blow told to the table on the worker: a line of the fight's set (used once) and the facts, or the
        facts alone. No model call. A failure gives the result to the holder as ever."""
        c = cfg()
        blow, result = p["blow"], p["text"]
        self._begin_turn("blow", None)
        said, line = None, None
        try:
            k = BL.kind_of(blow)
            line = self.blow_book.pick(k[0], k[1]) if k else None
            if k and line is None and not self.blow_book.lines and BL._norm(k[0]) not in self.blow_book.asked:
                # a fight code started (no "Combat started" note of the holder's own) or lines never written: the
                # holder's next prompt asks for some, once a foe
                self.blow_book.asked.add(BL._norm(k[0]))
                self.blow_ask = [k[0]] if not isinstance(self.blow_ask, list) else self.blow_ask + [k[0]]
            said = BL.telling(blow, line)
            self.opening_hold()
            self.scene_asked = None                      # a telling never answers "set the scene first" (scene.py)
            self._deliver(said, mark={"desk": "blow"})
            with self.lock:
                self.blow_told.append({"said": said, "result": result})
            self.turn_outcome = "spoke"
        except Exception as e:
            said = None
            log(f"blows ({self.mode}) error: {e!r}")
        since = round(time.time() - p["t"], 2)
        if said is not None:
            self.blow_counts["told"] = self.blow_counts.get("told", 0) + 1
            self.blow_counts["lines"] = self.blow_counts.get("lines", 0) + (1 if line else 0)
            self.blow_last = (self.blow_last + [{"at": time.strftime("%H:%M:%S"), "said": said}])[-5:]
            U.log_line(USAGE_LOG, {"mode": self.mode, "kind": "blow", "told": True, "line": bool(line), "hit": bool(blow.get("hit")),
                                   "since_roll": since})
        BL.log_line(BLOWS_LOG, {"mode": self.mode, "did": "told" if said is not None else "to the holder",
                                **({"said": said, "line": bool(line)} if said is not None else {"why": "the telling failed"}),
                                "result": BL.result_text(result)[:300], "since_roll": since})
        self._end_turn("blow", c)
        if said is None:
            self._roll_to_dm(self._item("roll", result))

    def blow_view(self):
        """GET /blows's part for this mode."""
        held = BLOW_HOLD.get(self.mode)
        now = time.time()
        with self.lock:
            told = list(self.blow_told)
            waiting = len(told)
        return {"switch": self.blow_switch(),
                "held": {"set": held[0], "seconds": round(held[1] - now), "mute": bool(len(held) > 2 and held[2])}
                if held and now < held[1] else None,
                "lines": self.blow_book.left(), "told_waiting": waiting, "counts": dict(self.blow_counts),
                "waiting": BL.told_block(told) if told else "", "notice_waiting": {"refused": len(self.blow_book.refused),
                                                                                  "short": list(self.blow_book.short)},
                "last": list(self.blow_last), "muted": list(self.blow_muted) if self._blow_muted() else []}

    def _roll_forget(self):
        """A new night or a new session: no open test, nothing told. A test still waiting goes on first."""
        try:
            self._roll_flush("a new session")
        except Exception as e:
            log(f"roll desk ({self.mode}): the waiting results could not go on: {e!r}")
        with self.lock:
            self.roll_tests, self.roll_old, self.roll_told, self.roll_last_dm = [], [], [], None

    def _take_roll_briefs(self, text):
        """Cut [roll brief] blocks out of a piece of a reply: never shown or spoken. The raw reply keeps them for
        _read_reply (_roll_reply); one the fight desk wrote is only dropped."""
        try:
            rest, found = RD.take_briefs(text)
            rest, _ = RD.take_quiet(rest)               # and [if quiet] lists (Build 2), kept from the raw reply
        except Exception as e:
            log(f"roll desk ({self.mode}): roll briefs not read: {e!r}")
            return text
        if found and self.turn_desk is not None:
            log(f"fight desk ({self.mode}) wrote a roll brief: dropped, never shown")
        return rest

    def _roll_reply(self, raw):
        """The DM's reply is in (_read_reply): its test lines and roll briefs are the open tests now. A reply with story
        or a test line replaces them (a test still waiting goes on first); one with neither (an out-of-character answer)
        keeps them. A reply with a brief wakes the desk: the player takes seconds to roll."""
        self._quiet_reply(raw)
        try:
            shown, briefs = RD.take_briefs(raw)
            tests = RD.test_lines(raw, self._pc_names())
            if not tests and not SC.has_story(WHISPER_BLOCK.sub("", shown)):
                return                              # out of character, or only a private whisper: the tests stay
            self._roll_flush("the DM spoke again")
            pairs = RD.pair_briefs(tests, briefs)
            with self.lock:
                self.roll_last_dm = raw
                self.roll_old = self.roll_tests
                new = []
                for tl, b in zip(tests, pairs):
                    self.roll_n += 1
                    new.append(dict(tl, id=self.roll_n, brief=b, results={}, order=[], by=None, first=None, t=time.time()))
                self.roll_tests = new
            loose = len(briefs) - sum(1 for b in pairs if b)
            if tests or briefs:
                log(f"roll desk ({self.mode}): {len(tests)} test line(s), {sum(1 for b in pairs if b)} with a roll brief"
                    + (f"; {loose} brief(s) matched no test line: dropped" if loose else ""))
            if any(pairs) and self.roll_desk_on():
                ROLL_DESK.wake()
        except Exception as e:
            log(f"roll desk ({self.mode}): the reply's tests not read: {e!r}")

    def _roll_off(self, f):
        """Why this roll goes today's way (a DM turn), or None for the desk's (brief section 3, step 1 and the rest)."""
        if not isinstance(f, dict) or not f.get("src"):
            return "no fields (a window not reloaded since the push)"
        if f.get("src") != "test":
            return f"a {f.get('src')} roll"
        if not self.roll_desk_on():
            return "the desk is off"
        if self.desk is not None or self.desk_pending is not None or self._fight_on():
            return "a fight"
        if self.state.get("table_state", "play") != "play":
            return f"a {self.state.get('table_state')}"
        if self.ready.is_open():
            return "a ready check"
        if not isinstance(f.get("success"), bool):
            return "no result in its fields"
        return None

    def _roll_take(self, item, f, user_id=None):
        """A roll from the panel (say()): True when the roll desk's way takes it (its test's wait, a telling, the DM with
        its whole test, an unasked roll's note), False for today's (_roll_to_dm). A roll that comes while a turn runs
        waits for its end, when that turn's reply has said which tests are open."""
        try:
            why = self._roll_off(f)
            if why:
                if isinstance(f, dict) and f.get("src"):
                    RD.log_line(ROLL_LOG, {"mode": self.mode, "roll": str(item[1])[:200], "did": "to the DM", "why": why})
                return False
            f = dict(f, user_id=str(user_id) if user_id else None, t=time.time())
            with self.lock:
                if self.busy:
                    self.roll_parked.append((item, f))
                    return True
            self._roll_route(item, f)
            return True
        except Exception as e:
            log(f"roll desk ({self.mode}): a roll could not be routed ({e!r}): to the DM")
            return False

    def _roll_unpark(self, parked):
        """The rolls that came while the turn ran, now that its reply said which tests are open."""
        for item, f in parked:
            try:
                self._roll_route(item, f)
            except Exception as e:
                log(f"roll desk ({self.mode}): a parked roll could not be routed ({e!r}): to the DM")
                self._roll_to_dm(item)

    @staticmethod
    def _roll_match(tests, f, r):
        """The open test a roll answers: the panel's test line, else the roller's share of a test of that skill."""
        pc = r["pc"]
        mine = [t for t in tests if t["everyone"] or pc in t["names"]]
        line = " ".join(str((f.get("offer") or {}).get("line") or "").split())
        if line:
            for t in mine:
                if " ".join(t["line"].split()) == line:
                    return t
        skill = f.get("skill") or r["what"]
        return next((t for t in mine if RD.skill_matches(t["skill"], skill)), None)

    def _roll_left(self, t, f=None):
        """The PCs (first names) a test still waits for: those its line named; for "everyone", the PCs of the logins
        on this mode's map and those the panel says have still to roll."""
        if t["names"] and not t["everyone"]:
            want = set(t["names"])
        else:
            want = self._roll_party(time.time())
            want |= {RD.first_name(n) for n in ((f or {}).get("offer") or {}).get("left") or [] if n}
        return sorted(want - set(t["results"]))

    def _roll_party(self, now):
        """The PCs an "everyone" test waits for: those of every login logged in on this mode's map (a PC played from a
        GM window too, which gather's table leaves out); when hand.js is stale, every PC it last named."""
        st = HAND_STATE.get(self.mode) or {}
        users = [u for u in st.get("users") or [] if isinstance(u, dict) and u.get("pc")]
        fresh = bool(st) and now - float(st.get("t") or 0) < HAND_STATE_SECONDS and any("active" in u for u in users)
        return {RD.first_name(u["pc"]) for u in users if u.get("active") or not fresh} - {""}

    @staticmethod
    def _roll_name(f):
        """The roller as the table reads them: "Miri" of "Miri Starling (Tutorial)"."""
        a = re.sub(r"\s*\(Tutorial\)\s*$", "", str(f.get("actor") or ""), flags=re.I).strip()
        return (a.split() or ["Someone"])[0]

    def _roll_route(self, item, f):
        """Where one roll goes (brief section 3): its test's wait, a telling, the DM with its test, or an unasked note."""
        r = RD.result_of(item[1], f)
        pc, now = r["pc"], time.time()
        with self.lock:
            t = self._roll_match(self.roll_tests, f, r)
            if t is None:
                old = self._roll_match(self.roll_old, f, r)
                if old is not None:
                    act = ("dm", "a late roll of an earlier test")
                elif (f.get("offer") or {}).get("asked"):
                    act = ("dm", "the panel matched a test the bridge has no line for")
                else:
                    act = ("unasked",)
            else:
                again = pc in t["results"]
                t["results"][pc] = (item, f)
                if not again:
                    t["order"].append(pc)
                if t["by"] is not None:
                    act = ("one", t, again)            # a reroll, or a late roller of a test already dealt with
                else:
                    if t["first"] is None:
                        t["first"] = now
                    left = self._roll_left(t, f)
                    act = ("wait", t, left) if left else ("release", t)
        if act[0] == "dm":
            RD.log_line(ROLL_LOG, {"mode": self.mode, "roll": str(item[1])[:200], "did": "to the DM", "why": act[1]})
            self._roll_dm([item], act[1])
        elif act[0] == "unasked":
            self._roll_unasked(item, f, r)
        elif act[0] == "wait":
            self._roll_count("waits")
            log(f"roll desk ({self.mode}): {r['pc']} rolled for \"{act[1]['line'][:80]}\"; waiting for {', '.join(act[2])}")
        elif act[0] == "release":
            self._roll_release(act[1], "everyone it named rolled")
        else:
            self._roll_release(act[1], "a reroll" if act[2] else "a late roller", only=[pc], reroll=act[2])

    @staticmethod
    def _roll_result(f):
        return {"sl": f.get("sl"), "success": bool(f.get("success")), "critical": bool(f.get("critical")),
                "fumble": bool(f.get("fumble"))}

    def _roll_release(self, t, why, only=None, reroll=False):
        """One test's results go on together (decision 3): all told by the desk in one reply, or all to the DM in one
        prompt, never half and half. only: just these rollers (a reroll, a late roller)."""
        with self.lock:
            if only is None and t["by"] is not None:
                return                              # already dealt with (the wait's tick and a typed line raced)
            pcs = [pc for pc in t["order"] if pc in t["results"] and (only is None or pc in only)]
            rolls = [t["results"][pc] for pc in pcs]
            # whom the telling leaves out, so the desk never takes a PC who didn't roll for a line that is missing
            silent = [] if only is not None or not rolls else [n.title() for n in self._roll_left(t, rolls[-1][1])]
            before = [] if only is None else [pc.title() for pc in t["order"] if pc not in pcs]
            t["first"] = None
            got = [RD.picks(t["brief"], self._roll_result(f)) for _, f in rolls]
            dm = next((w for v, w in got if v == "dm"), None)
            if dm is None and t["by"] == "dm":
                dm = "the DM answered this test"
            if dm is None and not self.roll_desk_on():
                dm = "the desk is off"
            t["by"] = "dm" if dm else "desk"
        if not rolls:
            return
        items = [it for it, _ in rolls]
        if dm:
            self._roll_count("to_dm")
            RD.log_line(ROLL_LOG, {"mode": self.mode, "test": t["line"], "rolls": [str(it[1])[:200] for it in items],
                                   "did": "to the DM", "why": f"{why}; {dm}"})
            self._roll_dm(items, dm)
            return
        p = {"test": t["id"], "line": t["line"], "private": bool(t["brief"] and t["brief"].get("private")),
             "rolls": [{"item": it, "name": self._roll_name(f), "lines": got[i][1], "t": f["t"]}
                       for i, (it, f) in enumerate(rolls)],
             "reroll": reroll, "why": why, "silent": silent, "before": before}
        log(f"roll desk ({self.mode}): {len(items)} result(s) of \"{t['line'][:80]}\" to the desk ({why})")
        self.inbox.put(("rolldesk", p))

    def _roll_dm(self, items, why):
        """Rolls to the DM as today: one through the hold's roll (held lines ride with it), several of one test joined
        in one prompt ([Roll made in Foundry] lines, gather.merged)."""
        if len(items) == 1:
            self._roll_to_dm(items[0])
        else:
            self.gather.roll(("batch", list(items), None, {"held_ms": None, "why": "one test, several PCs"}), time.time())
        log(f"roll desk ({self.mode}): {len(items)} roll(s) to the DM ({why})")

    def _roll_last_reply(self):
        """The DM's own last reply in the history (not the desk's), for the unasked roll's guard."""
        with self.lock:
            return next((str(e.get("text") or "") for e in reversed(self.state["history"])
                         if e.get("role") == "dm" and not e.get("desk")), "")

    def _roll_unasked(self, item, f, r):
        """A roll no test line asked for (decision 4): no DM turn. One Table help line to that player alone, at most
        every UNASKED_POST_SECONDS, and a fact for the DM's digest. The DM still gets it when its last reply asked for a
        roll or names the skill, or when no table window is there to post the line."""
        last = self.roll_last_dm if self.roll_last_dm is not None else self._roll_last_reply()
        skill = f.get("skill") or r["what"]
        guard = ("the DM's last reply asked for a roll" if RF.asks_for_roll(last) else
                 "the DM's last reply names the skill" if RD.names_skill(RD.take_briefs(last)[0], skill) else
                 "no table window to post Table help" if not hand_alive() else None)
        if guard:
            RD.log_line(ROLL_LOG, {"mode": self.mode, "roll": str(item[1])[:200], "did": "to the DM", "why": f"unasked; {guard}"})
            self._roll_dm([item], f"unasked, but {guard}")
            return
        fact = RD.fact_line(item[1], f)
        self._gate_note(fact)                           # the DM's digest: a fact, never a turn
        now, key = time.time(), str(f.get("user_id") or r["pc"])
        posted = False
        if f.get("user_id") and now - self.roll_posted.get(key, 0) >= RD.UNASKED_POST_SECONDS:
            self.roll_posted[key] = now
            u = hand_user(f["user_id"])
            CHORES.add(self.mode, "post", {"text": RD.unasked_help(self._roll_name(f)), "to": u.get("name") or "",
                                           "whisper": [f["user_id"]]}, why="a roll the DM didn't ask for")
            posted = True
        self._roll_count("unasked")
        log(f"roll desk ({self.mode}): an unasked roll ({fact}); " + ("Table help told the player" if posted else
                                                                    "only noted for the digest"))
        RD.log_line(ROLL_LOG, {"mode": self.mode, "roll": str(item[1])[:200], "did": "unasked: no DM turn",
                               "posted": posted, "fact": fact})

    def _roll_flush(self, why):
        """Every test still waiting for its rollers goes on now (a typed line, the DM's next reply)."""
        with self.lock:
            due = [t for t in self.roll_tests if t["first"] is not None and t["by"] is None]
        for t in due:
            self._roll_release(t, why)

    def _roll_waiting(self):
        return any(t["first"] is not None and t["by"] is None for t in self.roll_tests)

    def _held(self):
        """Lines or rolls are held: a hold for typing (gather.py), or a test waiting for its rollers."""
        return self.gather.open() or self._roll_waiting()

    def _roll_tick(self, now):
        """Twice a second (tick): a test that has waited wait_seconds goes on with the results it has."""
        if not self._roll_waiting():
            return
        try:
            wait = self.roll_cfg()["wait"]
            with self.lock:
                due = [t for t in self.roll_tests if t["first"] is not None and t["by"] is None and now - t["first"] >= wait]
            for t in due:
                self._roll_release(t, f"waited {wait:g} s")
        except Exception as e:
            log(f"roll desk ({self.mode}): wait check error: {e!r}")

    def _roll_wait_view(self):
        """GET /state's "waiting" while a test waits for its rollers: {for: [PCs], since, line, rolls: true}."""
        with self.lock:
            t = next((t for t in self.roll_tests if t["first"] is not None and t["by"] is None), None)
            if t is None:
                return None
            f = t["results"][t["order"][-1]][1] if t["order"] else {}
            names = [n.title() for n in self._roll_left(t, f)]
            since = t["first"]
        who = names[0] if len(names) == 1 else " and ".join(names) if len(names) == 2 else "the others"
        return {"for": names, "since": since, "line": f"waiting for {who} to roll", "rolls": True}

    def roll_view(self):
        """GET /rolldesk's part for this mode: the switch, the open tests, what waits for the DM's next prompt."""
        with self.lock:
            tests = [{"line": t["line"], "skill": t["skill"], "names": t["names"], "everyone": t["everyone"],
                      "brief": bool(t["brief"]), "rolled": list(t["order"]), "by": t["by"],
                      "waiting": round(time.time() - t["first"], 1) if t["first"] is not None else None}
                     for t in self.roll_tests]
            told, parked = len(self.roll_told), len(self.roll_parked)
            telling = bool(self.busy and self.turn_kind in ("rolldesk",) + DESK_KINDS)
            ql = self.quiet_list
            quiet = {"pushes": len(ql["pushes"]), "used": list(ql["used"])} if ql else None
        return {"cfg": self.roll_cfg(), "on": self.roll_desk_on(), "tests": tests, "told_waiting": told,
                "parked": parked, "telling": telling, "counts": dict(self.roll_counts), "quiet_list": quiet,
                "said_for": self.state.get("roll_said_for") if isinstance(getattr(self, "state", None), dict) else None}

    def _roll_tell(self, p):
        """One telling on the worker (brief section 4): a turn of its own like any other, so it never lands inside a DM
        reply. A hand-back, a telling code refuses, a timeout, an error, a dead process or the hourly cap: every result
        of the test goes to the DM now, with one line saying nothing was told."""
        c = cfg()
        rolls = p["rolls"]
        if self.desk is not None or self.desk_pending is not None or not self.roll_desk_on():
            return self._roll_failed(p, "the desk is off now, or a fight started")
        rc = self.roll_cfg()
        names = [r["name"] for r in rolls]
        with self.lock:
            hist = list(self.state["history"])
        with self.ev_lock:
            evs = list(self.events)                     # read, not taken: the DM's next prompt still gets them
        party = self._roll_pcs()
        try:
            seen = RD.desk_events(evs, party)           # no hidden token, GM-only door, offstage clock or NPC's Wounds
            digest = W.render_digest(seen, c["digest_max_lines"]) if seen else ""
        except Exception:
            digest = ""
        views = SC.table_views(TABLE.get("views"), self.mode, TABLE.get("mode"), names)
        prompt = RD.tell_prompt(p["line"], [{"name": r["name"], "text": str(r["item"][1]), "lines": r["lines"]}
                                            for r in rolls], RD.exchanges_text(hist), digest, views, reroll=p.get("reroll"),
                                silent=p.get("silent") or (), before=p.get("before") or (),
                                tutorial=tutorial_desk_line(RD.TUTORIAL_LINE) if self.mode == "tutorial" else "")
        self._begin_turn("rolldesk", None)
        how, out, ms, rec, ans = "bad", "no answer", 0, {}, None
        try:
            if not ROLL_DESK.slot():
                out = "the desk's hourly cap"
            else:
                ans, ms, err, rec = ROLL_DESK.ask(prompt, rc["timeout"])
                several = bool(p.get("silent") or p.get("before"))     # the test named PCs not told here
                how, out = ("bad", err) if err else RD.read_answer(ans, names, p["private"], party, several)
            if how == "tell":
                self.opening_hold()
                self.scene_asked = None                 # a telling never answers "set the scene first" (scene.py)
                entry = RD.told_entry([str(r["item"][1]) for r in rolls], out)
                public = self._take_whispers(out)
                if public:
                    self._deliver(public, mark={"desk": "roll"})
                with self.lock:
                    self.roll_told.append(entry)
                self.turn_outcome = "spoke"
                self._after_reply()
        except Exception as e:
            how, out = "bad", f"error: {e!r}"[:200]
            log(f"roll desk ({self.mode}) error: {e!r}")
        since = round(time.time() - min(r["t"] for r in rolls), 2)
        U.log_line(USAGE_LOG, {"mode": self.mode, "kind": "roll:tell" if how == "tell" else "roll:back", **(rec or {}),
                               "rolls": len(rolls), "since_roll": since, **({} if how == "tell" else {"failed": out})})
        RD.log_line(ROLL_LOG, {"mode": self.mode, "test": p["line"], "rolls": [str(r["item"][1])[:200] for r in rolls],
                               "sent": [[lab for lab, _ in r["lines"]] for r in rolls], "answer": str(ans or "")[:1500],
                               "did": "told" if how == "tell" else f"to the DM ({how}: {out})", "ms": ms,
                               "since_roll": since, "tokens": (rec or {}).get("ctx"), "reroll": bool(p.get("reroll")),
                               "prompt": prompt[:8000]})
        self._roll_count("told" if how == "tell" else "back")
        if how != "tell":
            self._roll_mark(p, "dm")                # a roll parked during the telling then goes to the DM too
        self._end_turn("rolldesk", c)
        if how != "tell":
            self._roll_failed(p, f"{'handed back' if how == 'back' else 'not told'}: {out}")

    def _roll_pcs(self):
        """Every PC name the bridge knows: the logins' (hand.js) and the "In view" blocks' (watch.js: a PC whose player
        has no login too), so code refuses a voice tag for any of them and the desk hears of no NPC's Wounds."""
        views = TABLE.get("views")
        return self._pc_names() + ([str(k) for k in views] if isinstance(views, dict) else [])

    def _roll_mark(self, p, by):
        with self.lock:
            t = next((t for t in self.roll_tests + self.roll_old if t["id"] == p["test"]), None)
            if t is not None:
                t["by"] = by

    def _roll_failed(self, p, why):
        """The desk told nothing: the DM gets every result of the test in one turn, now, with one line saying so (not
        when a fight desk takes the rolls: its prompts never carry the DM's prefix)."""
        self._roll_mark(p, "dm")
        items = [r["item"] for r in p["rolls"]]
        log(f"roll desk ({self.mode}): {why}; {len(items)} roll(s) to the DM")
        if self.desk is None and self.desk_pending is None:
            self.prefix.append(RD.NOTHING_TOLD)
        if len(items) == 1:
            self._one(items[0])
        else:
            self._together_turn(items, None)

    # ---------- the roll desk, Build 2: quiet nudges and tripped watches (brief sections 8 to 10) ----------
    def _quiet_reply(self, raw):
        """The DM's reply is in: its [if quiet] list replaces the one kept (a new block, a new list); a fight it starts
        drops it."""
        try:
            _, pushes = RD.take_quiet(raw)
            if RD.COMBAT_START.search(raw or ""):
                self._quiet_drop("a fight started")
            elif pushes:
                with self.lock:
                    self.quiet_list = {"pushes": pushes, "used": [], "t": time.time()}
                log(f"roll desk ({self.mode}): an [if quiet] list of {len(pushes)} push(es) kept")
        except Exception as e:
            log(f"roll desk ({self.mode}): the [if quiet] list not read: {e!r}")

    def _quiet_drop(self, why):
        with self.lock:
            had, self.quiet_list = self.quiet_list, None
        if had:
            log(f"roll desk ({self.mode}): the [if quiet] list dropped ({why})")

    def _desk_text(self, out, job):
        """A nudge's or a watch's words reach the table as a telling does: the same _deliver, history and voice."""
        self.opening_hold()
        self.scene_asked = None
        public = self._take_whispers(out)
        if public:
            self._deliver(public, mark={"desk": job})
        self.turn_outcome = "spoke"
        self._after_reply()

    def _nudge_tell(self, p):
        """The quiet table's nudge on the worker (decision 5): one desk call in place of the table hand's check and the
        DM's turn. QUIET: no turn. ASK or PUSH, checked by code: told to the table. DM: today's nudge prompt to the DM.
        Anything else, no answer, the desk off: today's path (the table hand's check, then the DM)."""
        c = cfg()
        if self.sched.last_activity > p["t"] or not self.inbox.empty():
            _append(ALERT_LOG, f"{self.mode}: quiet-table nudge (desk): no turn: the table woke meanwhile")
            return
        if not self.nudge_desk_on() or self.desk is not None or self.desk_pending is not None or self._fight_on():
            return self._nudge_today(p, "the desk is off now, or a fight is on")
        rc = self.roll_cfg()
        with self.lock:
            hist = list(self.state["history"])
            ql = self.quiet_list
            pushes, used = (list(ql["pushes"]), list(ql["used"])) if ql else ([], [])
        with self.ev_lock:
            held = [(W.who_name(e.get("author")), e.get("text") or "") for e in self.events
                    if e.get("kind") == "chat" and not e.get("machine")]
        present = self._pc_names()
        counts = RD.spotlight(hist, present)
        pub = TH.public_entries(hist)
        asked = TH.last_question(pub[-1]["text"]) if pub and pub[-1]["role"] == "dm" else None
        free = [i + 1 for i in range(len(pushes)) if i + 1 not in used]
        if not counts and not free:
            return self._nudge_today(p, "nobody to ask and no push left", direct=True)
        waiting = RD.unanswered(hist, getattr(self, "nudge_last", None))
        prompt = RD.nudge_prompt(p.get("minutes") or c["quiet_minutes"], RD.exchanges_text(hist, RD.NUDGE_EXCHANGES),
                                 held, counts, asked, pushes, used, waiting)
        self._begin_turn("nudgedesk", None)
        how, out, ms, rec, ans, v, to = "bad", "no answer", 0, {}, None, None, None
        try:
            if not ROLL_DESK.slot():
                out = "the desk's hourly cap"
            else:
                ans, ms, err, rec = ROLL_DESK.ask(prompt, rc["timeout"])
                v = None if err else RD.parse_nudge(ans)
                if err:
                    out = err
                elif v is None:
                    out = "off the menu"
                elif v["do"] in ("quiet", "dm"):
                    how, out = v["do"], v["do"].upper()
                else:
                    why, text, to = RD.check_nudge(v, present, pushes, used, self._roll_pcs(), waiting)
                    if why:
                        out = why
                    elif self.sched.last_activity > p["t"] or not self.inbox.empty():
                        how, out = "woke", "the table woke meanwhile"
                    else:
                        how, out = "tell", text
            if how == "tell":
                self._desk_text(out, "nudge")
                if v["do"] == "push":
                    with self.lock:
                        if self.quiet_list is not None and self.quiet_list.get("pushes") == pushes:
                            self.quiet_list["used"].append(v["n"])
                    what = f"used your quiet push {v['n']} ({pushes[v['n'] - 1]})"
                else:
                    what = f"asked {to} a question"
                self.nudge_last = {"pc": to, "t": time.time()}  # not asked again until they answer
                entry = dict(RD.told_entry([f"The table had gone quiet for {p.get('minutes') or c['quiet_minutes']:g} "
                                            f"minutes: the desk {what}."], out), job="nudge")
                with self.lock:
                    self.roll_told.append(entry)
        except Exception as e:
            how, out = "bad", f"error: {e!r}"[:200]
            log(f"roll desk ({self.mode}) nudge error: {e!r}")
        U.log_line(USAGE_LOG, {"mode": self.mode, "kind": "roll:nudge", **(rec or {}), "did": how,
                               **({} if how in ("tell", "quiet") else {"failed": out})})
        RD.log_line(ROLL_LOG, {"mode": self.mode, "job": "nudge", "answer": str(ans or "")[:1500], "did": how,
                               "why": out if how != "tell" else None, "to": to, "ms": ms,
                               "tokens": (rec or {}).get("ctx"), "prompt": prompt[:8000]})
        self._roll_count(f"nudge_{how}")
        if how == "quiet":
            self.sched.last_turn = p["prev"]            # no turn was sent: alerts aren't held back by one
        self._end_turn("nudgedesk", c)
        _append(ALERT_LOG, f"{self.mode}: quiet-table nudge (desk): {how} ({str(out)[:120]})")
        if how == "dm":
            self.inbox.put(("quiet", ""))               # the DM gets today's nudge prompt and decides
        elif how == "bad":
            self._nudge_today(p, out)

    def nudge_now(self):
        """The PC test's quiet timer (POST /rolldesk {mode, nudge: true}): the lull's nudge goes now, the way tick sends
        it: "desk" (the roll desk), "hand" (the table hand's check) or "dm"."""
        now, c = time.time(), cfg()
        prev = self.sched.last_turn
        self.sched.fired("quiet", now)
        p = {"t": now, "prev": prev, "minutes": c["quiet_minutes"]}
        if self.nudge_desk_on():
            self.inbox.put(("nudgedesk", p))
            return "desk"
        self._nudge_today(p, "the PC test's nudge, the desk off")
        return "hand" if self.quiet_checking else "dm"

    def _nudge_today(self, p, why, direct=False):
        """Today's path for a lull the desk did not take: the table hand's quiet check, else (or direct) the DM."""
        log(f"roll desk ({self.mode}): the nudge goes today's way ({why})")
        if self.sched.last_activity > p["t"] or not self.inbox.empty() or self._held():
            return
        if not direct and HAND is not None and HAND.wants("quiet") and not self.quiet_checking:
            self.quiet_checking = True
            threading.Thread(target=self.quiet_check, args=(p["t"], cfg(), p["prev"]), daemon=True).start()
        else:
            self.inbox.put(("quiet", ""))

    def _watch_take(self, now):
        """An alert turn is due (tick): when the desk may tell every alert pending (decision 6), they are taken off the
        list and the desk tells them on the worker; True then. A PC at 0 Wounds, a "mine" watch, a thin note, an alert
        with no watch behind it: False, and the whole bundle is the DM's alert turn as today."""
        if not self.watch_desk_on():
            return False
        pend = self.sched.peek()
        why = RD.watch_route([it for _, it in pend])
        if why:
            log(f"roll desk ({self.mode}): the alert goes to the DM ({why})")
            RD.log_line(ROLL_LOG, {"mode": self.mode, "job": "watch", "alerts": [l for l, _ in pend],
                                   "did": "to the DM", "why": why})
            self._roll_count("watch_dm")
            return False
        self.sched.fired("alert", now)
        lines = self.sched.take()
        self.inbox.put(("watchdesk", {"t": now, "lines": lines, "items": [it for _, it in pend]}))
        return True

    def _watch_tell(self, p):
        """The desk tells a tripped watch from its note, on the worker: the moment, or nothing ("> (quiet)"). A hand-back,
        a telling code refuses, no answer, the cap: the alerts go back to the DM as today's alert turn, with one line
        saying nothing was told."""
        c = cfg()
        items = p["items"]
        how, out, ms, rec, ans, prompt = "bad", "no answer", 0, {}, None, ""
        if not self.watch_desk_on() or self.desk is not None or self.desk_pending is not None:
            out = "the desk is off now, or a fight started"
        else:
            rc = self.roll_cfg()
            with self.lock:
                hist = list(self.state["history"])
            with self.ev_lock:
                evs = list(self.events)
            party = self._roll_pcs()
            try:
                seen = RD.desk_events(evs, party)
                digest = W.render_digest(seen, c["digest_max_lines"]) if seen else ""
            except Exception:
                digest = ""
            who = list(dict.fromkeys(str(it["pc"]) for it in items if it.get("pc")))
            views = SC.table_views(TABLE.get("views"), self.mode, TABLE.get("mode"), who) if who else []
            prompt = RD.watch_prompt(items, RD.exchanges_text(hist), digest, views)
            self._begin_turn("watchdesk", None)
            try:
                if not ROLL_DESK.slot():
                    out = "the desk's hourly cap"
                else:
                    ans, ms, err, rec = ROLL_DESK.ask(prompt, rc["timeout"])
                    how, out = ("bad", err) if err else RD.read_watch(ans, party)
                if how in ("tell", "quiet"):
                    if how == "tell":
                        self._desk_text(out, "watch")
                    entry = dict(RD.told_entry(p["lines"], out if how == "tell" else ""), job="watch")
                    with self.lock:
                        self.roll_told.append(entry)
            except Exception as e:
                how, out = "bad", f"error: {e!r}"[:200]
                log(f"roll desk ({self.mode}) watch error: {e!r}")
            self._end_turn("watchdesk", c)
        U.log_line(USAGE_LOG, {"mode": self.mode, "kind": "roll:watch", **(rec or {}), "did": how,
                               **({} if how in ("tell", "quiet") else {"failed": out})})
        RD.log_line(ROLL_LOG, {"mode": self.mode, "job": "watch", "alerts": p["lines"], "answer": str(ans or "")[:1500],
                               "did": "told" if how == "tell" else how if how == "quiet" else f"to the DM ({how}: {out})",
                               "ms": ms, "tokens": (rec or {}).get("ctx"), "prompt": prompt[:8000]})
        self._roll_count(f"watch_{how}")
        _append(ALERT_LOG, f"{self.mode}: alert (desk): {' | '.join(p['lines'])} -> {how}")
        if how not in ("tell", "quiet"):
            log(f"roll desk ({self.mode}): the watch goes to the DM ({how}: {out})")
            self.sched.add(p["lines"], time.time(), items=items)
            if self.desk is None and self.desk_pending is None:
                self.prefix.append(RD.NOTHING_TOLD_ALERT)
                self._one(("alert", ""))            # today's alert turn, now (the fight desk's: held for the DM)

    def kill(self):
        p, self.proc = self.proc, None
        if p and p.poll() is None:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)

    def new_session(self):
        self.kill()
        voice.stop_speaking()
        with self.lock:
            self._archive(self.state)
            self.state = {"session_id": None, "last_used": time.time(), "history": [], **self._carried(self.state)}
            self._save()
            self.opening = None                    # an opening still playing ends with the old conversation
        with self.ev_lock:                        # the new DM starts from status, not old news
            self.events = []
        self.sched = W.AlertScheduler()
        self.ready.cancel(time.time())
        self.seams, self.roll_pending, self.prefix, self.squeezed, self.refresh_asked = {}, False, [], False, False
        self.fight_said = None
        self.do_fails, self.do_facts, self.do_pending = [], [], []
        self.do_told_off = False
        self._roll_forget()
        self._blow_forget()
        self.scene_watch = WC.SceneWatch()        # no scene of the night that ended is owed a summary (#114)
        self._desk_drop("a new session")
        self.mark_scene(SC.NEW_SESSION)
        if SCRIBE is not None:
            SCRIBE.force.add(self.mode)            # note everything pending from the night that ended


def last_reply_seconds():
    """Seconds since the campaign DM last answered anyone (None: not in this conversation)."""
    d = DMS.get("campaign")
    if d is None:
        return None
    with d.lock:
        t = next((e.get("t") for e in reversed(d.state["history"]) if e.get("role") == "dm"), None)
    return None if t is None else round(time.time() - t, 1)


def health():
    """GET /health for the pre-session check."""
    seen = TABLE["seen"]
    d = DMS.get("campaign")
    return {"table_seen_seconds": round(time.time() - seen, 1) if seen else None,
            "health": HEALTH["health"],
            "health_seconds": round(time.time() - HEALTH["t"], 1) if HEALTH["t"] else None,
            "dm": {"busy": bool(d and d.busy), "last_reply_seconds": last_reply_seconds()}}


def hand_status():
    """GET /hand: the table hand's settings, its calls this hour, the chores waiting, what hand.js last said."""
    if HAND is None:
        return {"running": False}
    now = time.time()
    return {"running": True, "config": HAND.cfg(), "hour": HAND.hour, "calls_this_hour": HAND.calls,
            "capped": HAND.capped, "off_menu": HAND.off_menu, "chores_waiting": len(CHORES.items),
            "standin": {"on": STANDIN["on"], "local_down_seconds": round(now - STANDIN["down_since"], 1)
                        if STANDIN["down_since"] else None,
                        "local_ready": bool(ENGINE is not None and ENGINE.ready()),
                        "hold_local_seconds": max(0, round(STANDIN["hold_local_until"] - now))},
            "table": {m: {"seen_ago": round(now - s["t"], 1), "scene": s.get("scene"), "tokens": len(s.get("tokens") or []),
                          "score": s.get("score")} for m, s in HAND_STATE.items()}}


HAND_TEST_SYSTEM = "You check that a helper program can reach you. Answer with exactly one word: READY."


def hand_test(mode="campaign", hold_local=None):
    """POST /hand-test (Check Malus): one tiny call, even with the jobs switched off. {ok, answer, seconds} or {ok, why}.
    {hold_local: N} instead (the PC test, dm-kit/build-test/table-hand): the scribe treats the local model as not
    ready for N seconds (0 lets it go), so the stand-in can be seen; no call is made."""
    if hold_local is not None:
        n = max(0.0, min(float(hold_local), 3600.0))
        STANDIN["hold_local_until"] = time.time() + n if n else 0
        log(f"table hand: the scribe holds the local model off for {round(n)} s (PC test)" if n else
            "table hand: the scribe's hold on the local model is lifted (PC test)")
        return {"ok": True, "hold_local": round(n)}
    if HAND is None:
        return {"ok": False, "why": "the bridge has no table hand"}
    c = HAND.cfg()
    ans, secs = HAND.ask("test", "Are you there?", mode=mode, system=HAND_TEST_SYSTEM, force=True)
    HAND.write_log(mode, "test", ans, "Check Malus", secs)
    if ans is None:
        why = "the hourly cap is reached" if HAND.capped else "no answer (see panel\\logs\\bridge.log)"
        return {"ok": False, "why": why, "on": c["on"]}
    return {"ok": True, "answer": ans[:40], "seconds": round(secs or 0, 1), "on": c["on"]}


def hand_capped(mode, n):
    """The hourly cap: the GM panel says so once (GM logins only, never spoken)."""
    d = DMS.get(mode) or DMS.get("campaign")
    if d is not None:
        d.add("note", f"The table hand has made its {n} calls this hour: until the hour turns, small chores go back to "
                      "the DM (quiet nudges, music moods, names on tokens).", secret=True)


def hand_alive():
    """hand.js on the table GM's window was heard from lately (its state, or its asking for chores): someone is there
    to post "Table help" and run requests."""
    return time.time() - max(HAND_SEEN["t"], CHORES.polled or 0) < HAND_STATE_SECONDS


def _hand_states():
    """What hand.js last told the bridge, per mode, newest first."""
    return sorted(HAND_STATE.values(), key=lambda x: -float(x.get("t") or 0))


def hand_user(user_id):
    """{id, name, pc, owner} of a login, as hand.js last told it (/hand-state users), or {}."""
    if not user_id:
        return {}
    for st in _hand_states():
        for u in st.get("users") or []:
            if u.get("id") == str(user_id):
                return u
    return {}


def is_owner(user_id, u=None):
    """One of the table's own logins, by id, never by name: "config" (an id in hand-config.json gate.owners), "login"
    (a GM login or a player of the PC played from the GM window: hand.js says which, and checks again), or ""."""
    if not user_id:
        return ""
    if str(user_id) in G.config(HAND.cfg() if HAND else {})["owners"]:
        return "config"
    return "login" if (u if u is not None else hand_user(user_id)).get("owner") else ""


def gate_system():
    """The warm gate's instructions, read fresh for each process: gate.md, the how-to sheet, the request list, and the
    music library's story cues as kinds of music."""
    try:
        with open(MUSIC_LIBRARY, encoding="utf-8-sig") as f:
            cues, _ = TH.cue_menu(json.load(f))
    except Exception:
        cues = {}
    return G.system_text(cues=list(cues))


def gate_status():
    """GET /gate: the gate's switches, whether its warm process is ready, and the lines waiting (for tests)."""
    c = HAND.cfg() if HAND else {}
    held = {m: v[0] for m, v in GATE_HOLD.items() if time.time() < v[1]}
    return {"gate": G.config(c), "held": held, "ready": bool(GATE and GATE.ready()), "started": GATE.started if GATE else 0,
            "failed": GATE.failed if GATE else 0, "hand_alive": hand_alive(),
            "verdicts": GATE.cur.verdicts if GATE and GATE.cur else 0, "ctx": GATE.cur.ctx if GATE and GATE.cur else 0,
            "waiting": {m: (d.sorter.pending if d.sorter else 0) for m, d in DMS.items()},
            "off_menu": GATE.off_menu if GATE else 0, "this_hour": len(GATE.calls) if GATE else 0,
            "capped": bool(GATE and GATE.capped),
            "users": next((st.get("users") for st in _hand_states() if st.get("users")), [])}


def _told_off(fails):
    """A failure that tells the DM Do lines are switched off."""
    return any(DL.OFF in str(i.get("result") or "") for i in fails or [])


def do_cfg(mode):
    """do-config.json for this mode, with the PC test's own switch (POST /do {set}) while it lasts."""
    c = DL.load_config(DO_CONFIG)
    h = DO_HOLD.get("tutorial" if mode == "tutorial" else "campaign")
    if h and time.time() < h[1]:
        c.update(h[0])
    return c


def do_count(mode, what, n=1):
    st = DO_STATS.setdefault(mode, {"lines": 0, "ok": 0, "fact": 0, "failed": 0, "refused": 0, "fix_turns": 0,
                                    "state_blocks": 0, "last": [], "last_failure": None})
    st[what] = st.get(what, 0) + n
    return st


def do_record(mode, items):
    """GET /do's counts and last results."""
    st = do_count(mode, "lines", len(items))
    for it in items:
        o = DL.outcome(it["result"])
        st[o] = st.get(o, 0) + 1
        rec = {"at": time.strftime("%H:%M:%S"), "line": it["text"], "result": it["result"]}
        st["last"] = (st["last"] + [rec])[-10:]
        if o in ("failed", "refused"):
            st["last_failure"] = rec


def do_hold(mode, setting, seconds):
    """POST /do {mode, set: {lines?, state?: on | off}, seconds} (the PC test): those switches for that long, whatever
    do-config.json says; seconds 0 lets go. Never written to a file."""
    m = "tutorial" if mode == "tutorial" else "campaign"
    def bad(k, v):
        if k in DL.GATES:
            return str(v).lower() not in ("ask", "now")
        return k not in DL.SWITCHES or str(v).lower() not in ("on", "off")
    if not isinstance(setting, dict) or not setting or any(bad(k, v) for k, v in setting.items()):
        return {"ok": False, "why": 'set is {"lines": "on" | "off", "state": "on" | "off", "awards" | "sandbox_awards": '
                                   '"ask" | "now"}'}
    try:
        n = max(0.0, min(3600.0, float(seconds)))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    if n:
        DO_HOLD[m] = ({k: str(v).lower() for k, v in setting.items()}, time.time() + n)
    else:
        DO_HOLD.pop(m, None)
    log(f"do lines ({m}): {json.dumps(setting)} for {round(n)} s (PC test)" if n else f"do lines ({m}): the test's switch is lifted")
    return {"ok": True, "mode": m, "set": do_cfg(m), "seconds": round(n)}


def do_status(mode=None):
    """GET /do: the switches per mode (with the test's own), the counts and the last results since the bridge started."""
    now = time.time()
    return {"switches": {m: do_cfg(m) for m in ("campaign", "tutorial")},
            "held": {m: {"set": h[0], "seconds": round(h[1] - now)} for m, h in DO_HOLD.items() if now < h[1]},
            "registry": sorted(f"{mac} {act}" for mac, acts in (DL.load_registry().get("macros") or {}).items() for act in acts),
            "stats": DO_STATS, "log": DO_LOG}


def gate_hold(mode, setting, seconds):
    """POST /gate {mode, set, seconds} (the PC test): this mode's gate is off | watch | on for that long, whatever
    hand-config.json says; seconds 0 lets go. Never written to a file."""
    m = "tutorial" if mode == "tutorial" else "campaign"
    if setting not in G.MODES:
        return {"ok": False, "why": "set is off, watch or on"}
    try:
        n = max(0.0, min(3600.0, float(seconds)))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    if n:
        GATE_HOLD[m] = (setting, time.time() + n)
    else:
        GATE_HOLD.pop(m, None)
    log(f"gate ({m}): {setting} for {round(n)} s (PC test)" if n else f"gate ({m}): the test's switch is lifted")
    return {"ok": True, "mode": m, "set": setting if n else None, "seconds": round(n)}


def gate_kill():
    """POST /gate {kill: true} (the PC test): end the warm process; the next lines go to the DM while a fresh one starts."""
    if GATE is None or GATE.cur is None:
        return {"ok": False, "why": "no warm process"}
    w = GATE.cur
    w.close()
    log("gate: the warm process was ended (POST /gate kill)")
    return {"ok": True}


def fight_build():
    """Cut the fight desk's guide from the DM's (the bridge's start-up check, and again as each fight opens, so it follows
    the guide as it is). FIGHT_CHECK keeps the result for GET /fight and Check Malus. A heading the guide no longer has
    is logged loudly and keeps every fight with the DM."""
    try:
        c = FD.load_config(FIGHT_CONFIG)
        got = FD.build(FIGHT_FOLDER, os.path.join(DM_DIR, "CLAUDE.md"), FIGHT_HEAD, c["sections"], DM_DIR,
                       os.path.join(DM_DIR, ".claude", "settings.json"))
        FIGHT_CHECK.update(t=time.time(), missing=got["missing"], tokens=got["tokens"], error=None)
    except Exception as e:
        FIGHT_CHECK.update(t=time.time(), missing=[], tokens=None, error=f"the fight desk's folder was not made: {e!r}"[:300])
        log(f"FIGHT DESK OFF: {FIGHT_CHECK['error']}")
        return dict(FIGHT_CHECK)
    if FIGHT_CHECK["missing"]:
        log("FIGHT DESK OFF: dm-kit\\CLAUDE.md no longer has these sections of panel\\fight-config.json: "
            + "; ".join(FIGHT_CHECK["missing"]) + ". Every fight stays with the DM until the list matches the guide.")
    return dict(FIGHT_CHECK)


def fight_hold(mode, setting, seconds):
    """POST /fight {mode, set, seconds}: the PC test's own switch for a while, never written to fight-config.json. It only
    holds a mode's fights with the DM ("sonnet"): putting fights on the desk is fight-config.json's, by Dustin's word."""
    if mode not in STATE_FILES or setting != "sonnet":
        return {"ok": False, "error": "mode is campaign or tutorial; set is sonnet (the desk's own switch is fight-config.json)"}
    try:
        seconds = float(seconds)
    except (TypeError, ValueError):
        return {"ok": False, "error": "seconds is a number"}
    if seconds <= 0:
        FIGHT_HOLD.pop(mode, None)
        return {"ok": True, "mode": mode, "held": False}
    FIGHT_HOLD[mode] = (setting, time.time() + min(seconds, 4 * 3600))
    log(f"fight desk switch for {mode} held at {setting} for {int(seconds)} s (the PC test)")
    return {"ok": True, "mode": mode, "setting": setting, "held": True}


def gather_hold(mode, setting, seconds):
    """POST /gather {mode, set: {wait_seconds?, fight?}, seconds}: the PC test's own switch for a while, never written
    to gather-config.json, gone when the bridge restarts. fight: true holds nothing, as in a fight. seconds 0 ends it."""
    if mode not in ("tutorial", "campaign"):
        return {"ok": False, "error": "mode is tutorial or campaign"}
    try:
        seconds = float(seconds)
    except (TypeError, ValueError):
        return {"ok": False, "error": "seconds is a number"}
    if seconds <= 0:
        GATHER_HOLD.pop(mode, None)
        log(f"gather ({mode}): the test's switch ended")
        return {"ok": True, "mode": mode, "set": None}
    if not isinstance(setting, dict) or not setting or set(setting) - {"wait_seconds", "fight"}:
        return {"ok": False, "error": "set is {wait_seconds?, fight?}"}
    out = {}
    if "wait_seconds" in setting:
        v = setting["wait_seconds"]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not 0 <= v <= 60:
            return {"ok": False, "error": "wait_seconds is 0 to 60"}
        out["wait_seconds"] = v
    if "fight" in setting:
        if not isinstance(setting["fight"], bool):
            return {"ok": False, "error": "fight is true or false"}
        out["fight"] = setting["fight"]
    seconds = min(seconds, 3600.0)
    GATHER_HOLD[mode] = {"set": out, "until": time.time() + seconds}
    log(f"gather ({mode}): the test's switch {json.dumps(out)} for {seconds:g} s")
    return {"ok": True, "mode": mode, "set": out, "seconds": seconds}


def roll_system():
    """The roll desk's instructions, cut fresh from the guide for each warm process (roll_desk.system_text), so it
    follows the guide as it is. ROLL_CHECK keeps the result for GET /rolldesk and Check Malus. A section the guide no
    longer has is logged loudly and keeps every roll with the DM (it raises: no process starts)."""
    try:
        text, missing = RD.system_text(sections=RD.load_config(ROLL_CONFIG)["sections"])
    except Exception as e:
        ROLL_CHECK.update(t=time.time(), missing=[], tokens=None,
                          error=f"the roll desk's instructions were not cut: {e!r}"[:300])
        log(f"ROLL DESK OFF: {ROLL_CHECK['error']}")
        raise
    ROLL_CHECK.update(t=time.time(), missing=missing, tokens=len(text) // 4, error=None)
    if missing:
        log("ROLL DESK OFF: dm-kit\\CLAUDE.md no longer has these sections of panel\\roll-config.json: "
            + "; ".join(missing) + ". Every roll stays with the DM until the list matches the guide.")
        raise RuntimeError("the guide no longer has: " + "; ".join(missing))
    return text


def roll_build():
    """The start-up check (and again each minute while it fails): cut the desk's instructions once."""
    try:
        roll_system()
    except Exception:
        pass
    return dict(ROLL_CHECK)


def roll_ok(now=None):
    """The desk's instructions were cut whole at the last check (made again when it is a minute old and failed)."""
    now = time.time() if now is None else now
    bad = ROLL_CHECK["missing"] or ROLL_CHECK["error"]
    if ROLL_CHECK["t"] is None or (bad and now - ROLL_CHECK["t"] >= 60):
        roll_build()
        bad = ROLL_CHECK["missing"] or ROLL_CHECK["error"]
    return not bad


def roll_status():
    """GET /rolldesk: the settings, each mode's switch (with the test's own), its open tests and counts, the warm
    process, the last cut of its instructions."""
    c = RD.load_config(ROLL_CONFIG)
    return {"config": {k: c[k] for k in ("rolls", "nudges", "watches", "wait_seconds", "tell_timeout_seconds", "per_hour")},
            "ok": roll_ok(), "check": dict(ROLL_CHECK), "desk": ROLL_DESK.view() if ROLL_DESK else None,
            "modes": {m: d.roll_view() for m, d in DMS.items()}, "log": ROLL_LOG}


def blows_status():
    """GET /blows: the file's switches, each mode's switch now (with the test's own), its set of lines, its counts."""
    return {"config": BL.load_config(BLOWS_CONFIG)["blows"], "modes": {m: d.blow_view() for m, d in DMS.items()},
            "log": BLOWS_LOG}


def blows_hold(data):
    """POST /blows (the PC test): {mode, set: "code" | "dm", seconds} is that mode's switch for that long; seconds 0
    lets go. Never written to blows-config.json: that file is the table's own switch, by Dustin's word. mute: true
    (the scripted fight): what the fight engine sends for the holder makes no turn and is kept for GET /blows
    ("muted"), so the test reads the holder's lines without a model in the loop. lines: "<a [blow lines] block's
    body>" puts lines in the set as a reply's block would; clear: true empties the set and what waits."""
    m = data.get("mode")
    if m not in ("campaign", "tutorial"):
        return {"ok": False, "why": "mode is campaign or tutorial"}
    try:
        n = max(0.0, min(3600.0, float(data.get("seconds", 600))))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    d = DMS.get(m)
    if not n:
        BLOW_HOLD.pop(m, None)
        if d is not None:
            d.blow_muted = []
        log(f"blows ({m}): the test's switch is lifted")
        return {"ok": True, "mode": m, "held": None}
    if data.get("set") not in BL.MODES:
        return {"ok": False, "why": 'set is "code" or "dm"'}
    if d is not None and data.get("clear"):
        d._blow_forget()
        d.blow_muted = []
    if d is not None and isinstance(data.get("lines"), str):
        d.blow_book.add([data["lines"]], d.turn_seq)
    BLOW_HOLD[m] = (data["set"], time.time() + n, bool(data.get("mute")))
    log(f"blows ({m}): the test's switch \"{data['set']}\" for {n:g} s")
    return {"ok": True, "mode": m, "held": data["set"], "seconds": n}


def roll_hold(data):
    """POST /rolldesk (the PC test): {mode, set?: "sonnet", wait?, timeout?, seconds} holds that mode's rolls with the
    DM, or changes its wait and its telling's timeout, for that long; seconds 0 lets go. {kill: true} ends the warm
    process now, even mid-telling (check 9). Never written to roll-config.json: putting rolls on the desk is that
    file's, by Dustin's word."""
    if data.get("kill"):
        if ROLL_DESK is None:
            return {"ok": False, "why": "no roll desk"}
        killed = ROLL_DESK.kill()
        log("roll desk: the warm process was ended (POST /rolldesk kill)" if killed else
            "roll desk: POST /rolldesk kill, but no warm process runs")
        return {"ok": True, "killed": killed}
    m = data.get("mode")
    if m not in RD.MODES:
        return {"ok": False, "why": "mode is campaign or tutorial"}
    if data.get("nudge"):                          # Build 2's PC test: the quiet timer fires now, nothing else changes
        d = DMS.get(m)
        if d is None:
            return {"ok": False, "why": f"no {m} DM"}
        return {"ok": True, "mode": m, "nudge": d.nudge_now()}
    try:
        n = max(0.0, min(3600.0, float(data.get("seconds", 600))))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    if not n:
        ROLL_HOLD.pop(m, None)
        log(f"roll desk ({m}): the test's switch is lifted")
        return {"ok": True, "mode": m, "held": None}
    h = {"until": time.time() + n}
    if data.get("set") is not None:
        if data["set"] != "sonnet":
            return {"ok": False, "why": 'set is "sonnet" (the desk\'s own switch is roll-config.json)'}
        h["set"] = "sonnet"
    for k, (lo, hi) in (("wait", (0, 600)), ("timeout", (0.1, 60))):
        if k in data:
            v = data[k]
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not lo <= v <= hi:
                return {"ok": False, "why": f"{k} is {lo:g} to {hi:g} seconds"}
            h[k] = v
    if len(h) == 1:
        return {"ok": False, "why": "give set, wait or timeout"}
    ROLL_HOLD[m] = h
    log(f"roll desk ({m}): the test's switch {json.dumps({k: v for k, v in h.items() if k != 'until'})} for {n:g} s")
    return {"ok": True, "mode": m, "held": {k: v for k, v in h.items() if k != "until"}, "seconds": n}


def scribe_model(messages, **k):
    """The scribe's model: the local model when it is ready; else the table hand while scribe_loop runs a stand-in
    pass (table_hand.standin_due); else nothing, as before."""
    if ENGINE is not None and ENGINE.ready() and time.time() >= STANDIN["hold_local_until"]:
        return ENGINE.call(messages, **k)
    if HAND is not None and STANDIN["on"]:
        return HAND.scribe_call(messages, mode=STANDIN["mode"], **k)
    return None


def poster_module():
    import importlib.util
    spec = importlib.util.spec_from_file_location("draw_wanted_poster", os.path.join(DM_DIR, "foundry", "draw-wanted-poster.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


SANDBOX_PREFIX = "sandbox-"          # a sandbox handout's id at /handouts (and its journal's flag)


def sandbox_folder(name):
    """The journal folder a sandbox handout goes in: "Sandbox handouts", "Sandbox recaps", "Sandbox <x>"."""
    name = str(name or "").strip()
    if not name or name.lower() == "handouts":
        return "Sandbox handouts"
    return name if name.lower().startswith("sandbox") else "Sandbox " + name[0].lower() + name[1:]


LIST_LOCK = threading.Lock()     # one reading of the papers at a time: it copies images and may redraw a poster


def _papers(mode):
    """One mode's papers as served (local ids), with their holder and readers (handouts.py)."""
    with LIST_LOCK:
        return _papers_unlocked(mode)


def _papers_unlocked(mode):
    if mode == "tutorial":
        files = _list_handouts(SANDBOX_HANDOUT_DIR, os.path.join(WORLD_HANDOUTS, "sandbox"), WORLD_HANDOUTS_URL + "sandbox/")
        folder = SANDBOX_HANDOUT_DIR
    else:
        files = _list_handouts(HANDOUT_DIR, WORLD_HANDOUTS, WORLD_HANDOUTS_URL)
        folder = HANDOUT_DIR
    with HO.LOCK:
        state = HO.load(folder)
    return [HO.serve(h, state) for h in files]


PAPER_WHERE = {}   # mode -> {date, scene} the table's GM window last reported (POST /handout-status)


def carry_handouts(mode, lines, pcs, present, allowed=None):
    """Carry the DM's handout lines out on the mode's papers.json. Returns the facts for its next prompt."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    folder = SANDBOX_HANDOUT_DIR if mode == "tutorial" else HANDOUT_DIR
    try:
        files = {h["id"]: h for h in _papers(mode)}
        other = {h["id"] for h in _papers("campaign" if mode == "tutorial" else "tutorial")}
    except Exception as e:
        log(f"handouts ({mode}): could not read the papers: {e!r}")
        return [f"- Handout line not carried out: the papers could not be read ({e})."]
    facts = []
    with HO.LOCK:
        state = HO.load(folder)
        changed = False
        for line in lines:
            ok, f = HO.carry_out(state, line, files, pcs=pcs, present=present, where=PAPER_WHERE.get(mode),
                                 allowed=allowed, other_ids=other)
            changed |= ok
            facts += f
            log(f"handouts ({mode}): {line.get('text')} -> {'done' if ok else 'not carried out'}"
                + (f": {' '.join(f)}" if f else ""))
        if changed:
            HO.save(folder, state)
    return facts


def list_handouts(mode=None):
    """All handouts for the panel: the campaign's (handouts/*.json) and the sandbox's
    (sandbox/handouts/*.json, ids "sandbox-<id>", folders "Sandbox ..."). mode picks one of them. Each carries its
    paper state (handouts.py): prepared (no journal yet), holder, held, gone, readers."""
    out = []
    if mode in (None, "campaign"):
        out += _papers("campaign")
    if mode in (None, "tutorial"):
        for h in _papers("tutorial"):
            h["id"] = SANDBOX_PREFIX + h["id"]
            h["folder"] = sandbox_folder(h.get("folder"))
            h["mode"] = "tutorial"
            out.append(h)
    return out


def _list_handouts(src_dir, world_dir, world_url):
    """Read <src_dir>/*.json, copy their images into the world folder, return them for the panel."""
    out = []
    for path in sorted(glob.glob(os.path.join(src_dir, "*.json"))):
        hid = os.path.splitext(os.path.basename(path))[0]
        if hid.startswith("_") or hid in HO.NOT_PAPERS:
            continue                      # _example.json etc. are templates; papers.json is the state, not a paper
        try:
            with open(path, encoding="utf-8-sig") as f:
                raw = f.read()
            h = json.loads(raw)
            rev = hashlib.sha1(raw.encode("utf-8"))
            h["id"] = hid
            bad = HO.file_problem(h)          # a look, map or pin the module cannot make (issue #28 Build 3)
            if bad:
                raise ValueError(bad)
            if h.get("book"):             # a book's own handout, used where it lies, unchanged (book-handouts.json)
                b = book_handout(h["book"])
                h["image"] = b["path"]
                h.setdefault("title", b.get("name") or h["book"])
                for k in ("written", "language"):  # read by the book (issue #28 Build 2): a letter is blurred for those who cannot
                    if b.get(k) not in (None, "") and k not in h:
                        h[k] = b[k]
            if h.get("poster"):           # a woodcut bill drawn by foundry/draw-wanted-poster.py
                art = os.path.join(src_dir, "art", hid + ".webp")
                if not os.path.exists(art) or os.path.getmtime(art) < os.path.getmtime(path):
                    poster_module().main(dict(h["poster"]), out=art)
                h["image"] = "art/" + hid + ".webp"
            img = h.get("image")
            if img and img.replace("\\", "/").split("/")[0] in ("worlds", "modules", "systems"):
                # already inside Foundry's Data folder (a map, a token): use it where it is
                img = img.replace("\\", "/")
                if not os.path.exists(os.path.join(FOUNDRY_DATA, img)):
                    raise FileNotFoundError(f"image not found in Foundry's Data folder: {img}")
                rev.update(img.encode())
                h["src"] = img
            elif img:
                src = os.path.normpath(os.path.join(src_dir, img))
                if not os.path.exists(src):
                    raise FileNotFoundError(f"image not found: {img}")
                os.makedirs(world_dir, exist_ok=True)
                name = os.path.basename(src)
                dst = os.path.join(world_dir, name)
                if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
                    shutil.copy2(src, dst)
                rev.update(str(os.path.getmtime(src)).encode())
                h["src"] = world_url + name + f"?v={int(os.path.getmtime(src))}"
            h["rev"] = rev.hexdigest()[:12]
            out.append(h)
        except Exception as e:
            out.append({"id": hid, "error": str(e)})
    return out


BOOK_HANDOUTS = os.path.join(HANDOUT_DIR, "book-handouts.json")


def book_handout(bid):
    """One entry of handouts/book-handouts.json (tools/book-handouts.mjs): a module's own handout picture."""
    try:
        with open(BOOK_HANDOUTS, encoding="utf-8-sig") as f:
            cat = json.load(f).get("handouts") or []
    except (OSError, ValueError) as e:
        raise FileNotFoundError(f"book-handouts.json could not be read ({e})")
    for b in cat:
        if b.get("id") == bid:
            return b
    raise FileNotFoundError(f"no book handout \"{bid}\" in book-handouts.json")


def handout_move(data):
    """POST /handout-move {id, op: "show" | "give", by, to, player, party?} (issue #28 Build 2): the table's GM window
    carries out a player's Show to... or Give to... on a paper their PC holds. id is the served id ("sandbox-..." for the
    sandbox's). The DM is told on its next prompt and takes no turn for it. (status, body)"""
    hid = str(data.get("id") or "")
    mode = "campaign"
    if hid.startswith(SANDBOX_PREFIX):
        mode, hid = "tutorial", hid[len(SANDBOX_PREFIX):]
    folder = SANDBOX_HANDOUT_DIR if mode == "tutorial" else HANDOUT_DIR
    try:
        files = {h["id"]: h for h in _papers(mode)}
    except Exception as e:
        return 200, {"ok": False, "why": f"the papers could not be read ({e})"}
    party = [str(x) for x in data.get("party") or [] if str(x).strip()]
    with HO.LOCK:
        state = HO.load(folder)
        ok, out = HO.move(state, hid, str(data.get("op") or ""), str(data.get("by") or ""), data.get("to"), files,
                          pcs=party or None, player=str(data.get("player") or "") or None, where=PAPER_WHERE.get(mode))
        if ok:
            HO.save(folder, state)
    log(f"handouts ({mode}): {data.get('by')} {data.get('op')} {hid} to {data.get('to')} -> {'done' if ok else out}")
    if not ok:
        return 200, {"ok": False, "why": out}
    d = dm_for(mode)
    with d.lock:
        d.do_facts.extend(out)
    return 200, {"ok": True, "facts": out}


def _paper_files(served_id):
    """(mode, local id, folder, {local id: served file}) of a served paper id ("sandbox-..." is the sandbox's)."""
    hid, mode = str(served_id or ""), "campaign"
    if hid.startswith(SANDBOX_PREFIX):
        mode, hid = "tutorial", hid[len(SANDBOX_PREFIX):]
    folder = SANDBOX_HANDOUT_DIR if mode == "tutorial" else HANDOUT_DIR
    return mode, hid, folder, {h["id"]: h for h in _papers(mode)}


def handout_read(data):
    """POST /handout-read {id, pc, player} (issue #28 Build 3, part M): a player opened a paper pinned on a map, so
    their PC has read it. The DM hears it once on its next prompt. (status, body)"""
    try:
        mode, hid, folder, files = _paper_files(data.get("id"))
    except Exception as e:
        return 200, {"ok": False, "why": f"the papers could not be read ({e})"}
    with HO.LOCK:
        state = HO.load(folder)
        facts = HO.read_pinned(state, hid, str(data.get("pc") or ""), files, player=str(data.get("player") or "") or None,
                               where=PAPER_WHERE.get(mode))
        if facts:
            HO.save(folder, state)
    if facts:
        log(f"handouts ({mode}): {data.get('pc')} read pinned {hid}")
        d = dm_for(mode)
        with d.lock:
            d.do_facts.extend(facts)
    return 200, {"ok": True, "facts": facts}


VOICE_RENDERS = {}   # clip name -> when its render started (POST /handout-voice)
VOICE_WAIT = 120     # seconds a render may take before the button says it failed
VOICE_LOCK = threading.Lock()


def paper_voice_text(h):
    """What "Read it to me" says of a paper (issue #28 Build 3, part N): its writing only (the headline, dateline,
    text, a ledger's rows and the signature; never its title, "seen" line or notes), in the writer's voice ("voice": a name in voice/cast.json) or
    the narrator's. A voice name becomes one {Name} "..." tag for voice.py, so no quote in the text may end it."""
    parts = [str(h.get(k) or "").strip() for k in ("headline", "dateline")]
    text = str(h.get("text") or "").strip()
    rows = h.get("rows") if isinstance(h.get("rows"), list) else []
    lines = [x for x in parts if x] + ([text] if text else []) + [", ".join(str(c) for c in r) for r in rows if isinstance(r, list)]
    if h.get("signed"):
        lines.append(str(h["signed"]).strip())
    words = re.sub(r"\*+", "", "\n\n".join(lines))
    words = words.replace('"', "\u2019").replace("\u201c", "\u2018").replace("\u201d", "\u2019")
    who = str(h.get("voice") or "").strip()
    return f'{{{who}}} "{words}"' if who and words else words


def handout_voice(data):
    """POST /handout-voice {id} (issue #28 Build 3, part N): the table's GM window asks for a paper's clip for the
    window whose player pressed "Read it to me". The clip is named by the paper's id and rev, so a second press or a
    second listener costs nothing. Answers {ok, src} when it is there, {ok, pending} while it is made, or {ok: false,
    why}. It is played only in the window that asked (the module), never sent to the table."""
    try:
        mode, hid, _folder, files = _paper_files(data.get("id"))
    except Exception as e:
        return 200, {"ok": False, "why": f"the papers could not be read ({e})"}
    h = files.get(hid)
    if not h or h.get("error"):
        return 200, {"ok": False, "why": "that paper is not there any more"}
    words = paper_voice_text(h)
    if not words:
        return 200, {"ok": False, "why": "this paper has no writing to read out"}
    try:
        vc = voice.config()
    except Exception as e:
        return 200, {"ok": False, "why": f"the voice is not set up ({e})"}
    if not vc.get("enabled", True):
        return 200, {"ok": False, "why": "the voice is switched off"}
    clip = re.sub(r"[^\w-]", "-", f"paper-{data.get('id')}-{h.get('rev', '0')}")
    path = os.path.join(voice.foundry_dir(vc), clip + ".mp3")
    if os.path.exists(path):
        VOICE_RENDERS.pop(clip, None)
        return 200, {"ok": True, "src": f"malus-narrator/{clip}.mp3", "made": False}
    with VOICE_LOCK:                              # two presses at once start one render
        started = VOICE_RENDERS.get(clip)
        if started and time.time() - started < VOICE_WAIT:
            return 200, {"ok": True, "pending": True}
        if started:                               # it never came: say so, and the next press tries again
            VOICE_RENDERS.pop(clip, None)
            return 200, {"ok": False, "why": "the voice could not read it (see the voice log)"}
        VOICE_RENDERS[clip] = time.time()
    try:
        os.makedirs(voice.TMP, exist_ok=True)
        job = os.path.join(voice.TMP, f"{clip}-beats.json")
        with open(job, "w", encoding="utf-8") as f:
            json.dump([{"clip": clip, "say": words}], f)
        subprocess.Popen([sys.executable, voice.__file__, "--render-beats", job], creationflags=0x08000000, close_fds=True)
    except Exception as e:
        VOICE_RENDERS.pop(clip, None)
        return 200, {"ok": False, "why": f"the voice could not start ({e!r})"}
    log(f"handouts ({mode}): reading {hid} aloud for a player ({clip})")
    return 200, {"ok": True, "pending": True, "made": True}


def note_unreadable(unread):
    """{served id: {pcs, title, language}} from POST /handout-status: readers whose PCs cannot read a paper (issue #28
    Build 2). Each is told to that table's DM once per paper and PC."""
    for sid, u in (unread or {}).items():
        if not isinstance(u, dict):
            continue
        mode, hid = ("tutorial", sid[len(SANDBOX_PREFIX):]) if sid.startswith(SANDBOX_PREFIX) else ("campaign", sid)
        folder = SANDBOX_HANDOUT_DIR if mode == "tutorial" else HANDOUT_DIR
        if not os.path.exists(os.path.join(folder, hid + ".json")):
            continue
        with HO.LOCK:
            state = HO.load(folder)
            facts = HO.note_unreadable(state, hid, [str(x) for x in u.get("pcs") or []], str(u.get("title") or hid),
                                       str(u.get("language") or ""))
            if facts:
                HO.save(folder, state)
        if facts:
            d = dm_for(mode)
            with d.lock:
                d.do_facts.extend(facts)


def write_handout_status(status, where=None):
    """status.md beside each mode's handouts tells its DM, one line per paper, who holds it, who has read it and what
    the GM window says of its journal. where: {mode: {date, scene}} the GM window reports, kept for the next line."""
    for m, w in (where or {}).items():
        if m in ("campaign", "tutorial") and isinstance(w, dict):
            PAPER_WHERE[m] = {k: str(w[k])[:80] for k in ("date", "scene") if w.get(k)}
    camp = {k: v for k, v in status.items() if not k.startswith(SANDBOX_PREFIX)}
    sand = {k[len(SANDBOX_PREFIX):]: v for k, v in status.items() if k.startswith(SANDBOX_PREFIX)}
    if camp:
        _write_handout_status(camp, HANDOUT_DIR, "campaign")
    if sand and os.path.isdir(SANDBOX_HANDOUT_DIR):
        _write_handout_status(sand, SANDBOX_HANDOUT_DIR, "tutorial")


def _write_handout_status(status, folder, mode="campaign"):
    try:
        text = HO.status_text(_papers(mode), status)
    except Exception as e:
        log(f"handouts ({mode}): status not written: {e!r}")
        return
    body = text.split("\n\n", 1)[1] if "\n\n" in text else ""
    path = os.path.join(folder, "status.md")
    try:
        with open(path, encoding="utf-8") as f:
            if f.read().endswith("\n\n" + body):
                return                    # nothing new
    except OSError:
        pass
    with open(path, "w", encoding="utf-8") as f:
        f.write("# Handout status (written by the panel; don't edit)\n\n"
                + time.strftime("Updated %Y-%m-%d %H:%M") + "\n\n" + body)


def _load_whispers():
    try:
        with open(WHISPER_FILE, encoding="utf-8-sig") as f:
            return json.load(f).get("whispers", [])
    except Exception:
        return []


def _save_whispers(ws):
    tmp = WHISPER_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"note": "Private DM whispers, written by the bridge. 'status' says where each got to; "
                           "'done' ones have reached everyone they were for.", "whispers": ws}, f, indent=1)
    os.replace(tmp, WHISPER_FILE)


HUB = EV.Hub()             # news for the Gamemaster window, GET /events (issue #25 Build 1)
CLIPS_LOCK = threading.Lock()
CLIPS_USED = []            # the last DM messages' clip names, both modes: each message gets its own (chat-story.js posts by it)


def unique_clip(base):
    """A DM message's clip name, never one a message in the last while already has (two in one second)."""
    with CLIPS_LOCK:
        clip, n = base, 2
        while clip in CLIPS_USED:
            n += 1
            clip = f"{base}-{n}"
        CLIPS_USED.append(clip)
        del CLIPS_USED[:-50]
        return clip


def voiced_beats(beats):
    """The beats of a message that get a voice clip (<clip>-b<n>.mp3): those with words to say, while the voice is on.
    Each login waits for these clips only (malus-narrator/story.js)."""
    try:
        if not voice.config().get("enabled", True):
            return []
    except Exception:
        return []
    return [i for i, b in enumerate(beats) if voice.clean(b.get("say", ""))]


def shown_beats(text, mode):
    """A DM message and its beats as the table reads them: a stranger's voice tag shows their looks, not
    their name (npc_cards.shown)."""
    try:
        cards = N.load_cached(SANDBOX_NPC_DIR if mode == "tutorial" else NPC_DIR, log)
    except Exception as e:
        log(f"NPC cards unread for the voice tags: {e!r}")
        cards = {}
    return N.shown(text, split_beats(text), cards)


def add_whisper(names, text, mode="campaign"):
    """Queue a private note for the named PCs/players; the GM's Foundry client delivers it."""
    text, beats = shown_beats(text, mode)
    with WHISPER_LOCK:
        ws = _load_whispers()
        wid = time.strftime("w%Y%m%d-%H%M%S") + f"-{len(ws) % 100:02d}"
        w = {"id": wid, "to": names, "text": text, "beats": beats, "clip": "wh-" + wid,
             "t": time.time(), "mode": mode, "status": "queued", "done": names == ["?"]}
        ws.append(w)
        _save_whispers(ws)
    log(f"whisper {wid} queued for {', '.join(names)}")
    return w


def list_whispers():
    """Whispers still on their way, with whichever voice clips exist. A whisper is 'ready' once
    its clips are rendered (or after a minute and a half, so a voice failure never holds it up)."""
    with WHISPER_LOCK:
        ws = [w for w in _load_whispers() if not w.get("done")]
    d = voice.foundry_dir(voice.config())
    voiced = voice.config().get("enabled", True)
    out = []
    for w in ws:
        clips, missing = {}, 0
        for i, b in enumerate(w.get("beats") or []):
            if not voiced or not voice.clean(b.get("say", "")):
                continue
            name = f"{w['clip']}-b{i}.mp3"
            if os.path.exists(os.path.join(d, name)):
                clips[str(i)] = "malus-narrator/" + name
            else:
                missing += 1
        ready = missing == 0 or time.time() - w["t"] > 90
        out.append({k: w[k] for k in ("id", "to", "text", "beats", "mode")} | {"clips": clips, "ready": ready})
    return out


def write_whisper_status(status, done):
    with WHISPER_LOCK:
        ws = _load_whispers()
        changed = False
        for w in ws:
            new_status = status.get(w["id"], w.get("status"))
            new_done = w.get("done", False) or w["id"] in done
            if new_status != w.get("status") or new_done != w.get("done"):
                w["status"], w["done"], changed = new_status, new_done, True
        if changed:
            _save_whispers(ws)


# ---------- the bug command and the sandbox's findings (2026-11-19, brief test-sandbox.md) ----------
# One file per real date in sandbox\findings, one entry per report, numbered across all files. A
# finding never holds book text or a key: the reporter's words, where the game was, and the newest
# action log's name, line count and latest fact lines (never chat lines, whispers or DM replies).
FACT_SKIP = re.compile(r"^- \S+ \[[^\]]*\] chat\b|whisper|\(blind\)", re.I)
FINDING_NUM = re.compile(r"^## #(\d+)\b", re.M)


def action_log_tail(n=10):
    """(file name, line count, its last n fact lines) of the newest action log, or (None, 0, [])."""
    try:
        files = sorted(glob.glob(os.path.join(ACTION_LOG_DIR, "*.md")), key=os.path.getmtime)
        if not files:
            return None, 0, []
        with open(files[-1], encoding="utf-8", errors="replace") as f:
            lines = [l.rstrip("\n") for l in f]
        facts = [l for l in lines if l.startswith("- ") and not FACT_SKIP.search(l)]
        return os.path.basename(files[-1]), len(lines), [l[2:][:220] for l in facts[-n:]]
    except Exception as e:
        log(f"action log tail failed: {e!r}")
        return None, 0, []


def next_finding_number():
    n = 0
    for path in glob.glob(os.path.join(FINDINGS_DIR, "*.md")):
        try:
            with open(path, encoding="utf-8") as f:
                n = max([n] + [int(x) for x in FINDING_NUM.findall(f.read())])
        except Exception:
            pass
    return n + 1


def add_finding(kind, text, who="", pc="", mode="tutorial", scene=None):
    """Save one finding; returns its number. kind: "bug report" | "tool error"."""
    text = re.sub(r"\s+", " ", str(text or "")).strip()[:2000] or "(no text)"
    scene = scene or TABLE.get("scene") or "unknown"
    name, count, facts = action_log_tail()
    with FINDINGS_LOCK:
        os.makedirs(FINDINGS_DIR, exist_ok=True)
        n = next_finding_number()
        path = os.path.join(FINDINGS_DIR, time.strftime("%Y-%m-%d") + ".md")
        new = not os.path.exists(path)
        who_line = ", ".join(x for x in (who, f"playing {pc}" if pc and pc not in (who or "") else "") if x) or "someone"
        entry = [f"## #{n}, {time.strftime('%H:%M')}, {kind}", "",
                 f"- From: {who_line}",
                 f"- Mode: {'sandbox' if mode == 'tutorial' else 'campaign'}; scene: {scene}",
                 f"- Report: {text}",
                 f"- Action log: {name}, {count} lines at the report" if name else "- Action log: none found"]
        if facts:
            entry.append("- Latest facts in it:")
            entry += [f"  - {l}" for l in facts]
        with open(path, "a", encoding="utf-8") as f:
            if new:
                f.write(f"# Sandbox findings, {time.strftime('%Y-%m-%d')}\n\n"
                        "Written by the bridge (the Bug button, /bug, and tool errors in the sandbox). A thread that "
                        "fixes one adds a line under it: `- fixed <date>, <commit>`.\n\n")
            f.write("\n".join(entry) + "\n\n")
    log(f"finding #{n} ({kind}, {mode}) saved to {os.path.basename(path)}")
    return n


def _copy_tree_files(src, dst, pattern):
    """Copy src/<pattern> files into dst (made if missing). Returns how many."""
    os.makedirs(dst, exist_ok=True)
    k = 0
    for p in glob.glob(os.path.join(src, pattern)):
        if os.path.isfile(p):
            shutil.copy2(p, os.path.join(dst, os.path.basename(p)))
            k += 1
    return k


# While the tutorial runs, the sync job must not commit its cards and papers: their file names are the story's people
# and papers, and its commit message lists every file (the story is kept from Dustin, who will play it; #100 B4). A
# .gitignore in each of the two folders keeps every untracked file there out of git. It is written before the tutorial's
# files are copied in and taken away only after the stocked reset has removed them. (The stocked start's own files,
# which git tracks, are removed for the tutorial and come back with the stocked reset: the sync commits both, by their
# stocked names.) The repo's own .gitignore keeps these two .gitignore files out too.
SANDBOX_KEEP_OUT = ((lambda: SANDBOX_NPC_DIR, "*.md"), (lambda: SANDBOX_HANDOUT_DIR, "*.json"))


def _tutorial_files_kept_out(on):
    for folder, pattern in SANDBOX_KEEP_OUT:
        p = os.path.join(folder(), ".gitignore")
        try:
            if on:
                os.makedirs(folder(), exist_ok=True)
                with open(p, "w", encoding="utf-8") as f:
                    f.write("# made by the bridge while the guided tutorial runs (sandbox_reset); the stocked reset "
                            "removes it\n" + pattern + "\n")
            elif os.path.exists(p):
                os.remove(p)
        except OSError as e:
            log(f"sandbox reset: {p}: {e!r}")


def sandbox_reset(which=None):
    """The sandbox's files back to the stocked start (sandbox\\start), or to the guided tutorial's start set
    (which="tutorial": sandbox\\tutorial, issue #101). Touches only sandbox\\."""
    out = []
    start_dir = TUTORIAL_DIR if which == "tutorial" else SANDBOX_START
    if not os.path.isdir(start_dir):
        return {"ok": False, "error": f"{start_dir} is missing"}
    if which == "tutorial":
        _tutorial_files_kept_out(True)           # before its cards and papers come in (#100 B4)
    # NPC cards: exactly the start's cards
    os.makedirs(SANDBOX_NPC_DIR, exist_ok=True)
    gone = 0
    for p in glob.glob(os.path.join(SANDBOX_NPC_DIR, "*.md")):
        if not os.path.basename(p).startswith("_"):
            os.remove(p)
            gone += 1
    k = _copy_tree_files(os.path.join(start_dir, "npcs"), SANDBOX_NPC_DIR, "*.md")
    out.append(f"NPC cards: {gone} removed, {k} from the start")
    # handouts: exactly the start's handouts (status.md and templates stay)
    os.makedirs(SANDBOX_HANDOUT_DIR, exist_ok=True)
    gone = 0
    for p in glob.glob(os.path.join(SANDBOX_HANDOUT_DIR, "*.json")):
        if not os.path.basename(p).startswith("_"):
            os.remove(p)
            gone += 1
    k = _copy_tree_files(os.path.join(start_dir, "handouts"), SANDBOX_HANDOUT_DIR, "*.json")
    out.append(f"handouts: {gone} removed, {k} from the start")
    if which != "tutorial":
        _tutorial_files_kept_out(False)          # only once the tutorial's cards and papers are gone
    # sandbox-log.md: the start's, with this file's "Tests tried" section kept (testing is not game state)
    tried = ""
    try:
        with open(SANDBOX_LOG, encoding="utf-8") as f:
            m = re.search(r"^## Tests tried\b.*?(?=^## |\Z)", f.read(), re.S | re.M)
            tried = m.group(0).rstrip() + "\n" if m else ""
    except OSError:
        pass
    with open(os.path.join(start_dir, "sandbox-log.md"), encoding="utf-8") as f:
        start = f.read()
    if tried:
        start = re.sub(r"^## Tests tried\b.*?(?=^## |\Z)", lambda _m: tried + "\n", start, flags=re.S | re.M)
    with open(SANDBOX_LOG, "w", encoding="utf-8") as f:
        f.write(start)
    out.append("sandbox-log.md: back to the start" + (" (Tests tried kept)" if tried else ""))
    if archive_note("tutorial", "reset"):
        out.append("handover note: moved to panel\\logs")
    if SCRIBE is not None:      # the sandbox DM's notes start over too (issue #25's fourth PC step, 2026-11-21)
        try:
            moved = SCRIBE.forget("tutorial", os.path.join(LOGDIR, time.strftime("scribe-tutorial-%Y-%m-%d_%H%M%S-reset")))
            if moved:
                out.append(f"the scribe's sandbox notes: {len(moved)} file(s) moved to panel\\logs")
        except OSError as e:
            log(f"scribe's sandbox notes not moved: {e!r}")
    # world cards and scene summaries (#114): the old ones moved to panel\\logs (never deleted), the start's cards back
    aside = os.path.join(LOGDIR, time.strftime("world-tutorial-%Y-%m-%d_%H%M%S-reset"))
    moved, stuck = 0, []
    for folder, sub in ((world_folder("tutorial"), "world"), (scene_folder("tutorial"), "scenes")):
        for p in glob.glob(os.path.join(folder, "*.md")):
            name = os.path.basename(p)
            if name.startswith("_") or name.lower() == "readme.md":
                continue
            try:
                os.makedirs(os.path.join(aside, sub), exist_ok=True)
                os.replace(p, os.path.join(aside, sub, name))
                moved += 1
            except OSError as e:
                stuck.append(name)
                log(f"sandbox reset: {sub}\\{name} not moved: {e!r}")
    k = _copy_tree_files(os.path.join(start_dir, "world"), world_folder("tutorial"), "*.md")
    out.append(f"world cards and scene summaries: {moved} moved to panel\\logs, {k} card(s) from the start"
               + (f"; not moved (in use?): {', '.join(stuck)}" if stuck else ""))
    if NPCS_SANDBOX is not None:
        NPCS_SANDBOX.reset()
    WORLD_PEEK.pop("tutorial", None)
    if "tutorial" in DMS:
        DMS["tutorial"].forget_world()
        if DMS["tutorial"].forget_opening():      # its recaps are the start's again: none has played (issue #27)
            out.append("the opening: no recap has played")
        DMS["tutorial"].mark_scene(SC.RESET)      # the sandbox starts over: tell the table where they are again
    if which == "tutorial":
        out.append("the tutorial's start set")
    log("sandbox reset: " + "; ".join(out))
    return {"ok": True, "done": out}


def tutorial_load():
    """The running tutorial's record, or None when none runs."""
    try:
        with open(TUTORIAL_RUN_FILE, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def tutorial_lessons():
    with open(os.path.join(TUTORIAL_DIR, "tutorial.json"), encoding="utf-8") as f:
        return json.load(f)


def _tutorial_save(run):
    tmp = TUTORIAL_RUN_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(run, f, indent=1)
    os.replace(tmp, TUTORIAL_RUN_FILE)


def tutorial_op(data, now=None):
    """POST /tutorial: the run's record (tutorial_run.py). Every op answers {ok, text}; end and status add the report."""
    now = time.time() if now is None else now
    op = data.get("op")
    try:
        T = tutorial_lessons()
    except (OSError, ValueError) as e:
        return {"ok": False, "text": f"sandbox\\tutorial\\tutorial.json could not be read: {e}"}
    with TUTORIAL_LOCK:
        run = tutorial_load()
        if op == "start":
            # a practice night's table has no host: its Gamemaster window only carries the stand-ins' lines (#100 B4)
            host = None if practice_on() else data.get("host")
            run = TU.new_run(T, now, host=host, claims=data.get("claims"))
            _tutorial_save(run)
            log("tutorial: started" + (" (a practice run: no host)" if practice_on() else ""))
            return {"ok": True, "text": "tutorial run started"}
        if run is None:
            kept = _tutorial_kept() if op == "status" else {}    # the practice run reads the last run and report as JSON
            return {"ok": op == "status", "running": False, "text": "no tutorial is running",
                    **({"last": kept["report"]} if kept.get("report") else {}),
                    **({"last_run": kept["run"]} if kept.get("run") else {})}
        if op == "reset":
            run = TU.reset(run, T, now, claims=data.get("claims", True) is not False)
            _tutorial_save(run)
            return {"ok": True, "text": "tutorial run back at its start" + ("" if run["claims"] else ", claims cleared")}
        if op in ("end", "status"):
            rep = TU.report(run, T, now)
            if op == "end":
                os.makedirs(LOGDIR, exist_ok=True)
                kept = os.path.join(LOGDIR, time.strftime("tutorial-run-%Y-%m-%d_%H%M%S.json"))
                with open(kept, "w", encoding="utf-8") as f:
                    json.dump({"run": run, "report": rep}, f, indent=1)
                os.remove(TUTORIAL_RUN_FILE)
                log(f"tutorial: ended, report kept in {os.path.basename(kept)}")
            return {"ok": True, "running": op == "status", "report": rep, "text": TU.report_text(rep), "run": run,
                    "html": TU.report_html(rep, "Tutorial report" + (" (running)" if op == "status" else ""))}
        if op == "claim":
            ok, text = TU.claim(run, str(data.get("user") or ""), str(data.get("actor") or ""))
        elif op == "release":
            got = TU.release(run, str(data.get("user") or ""))
            ok, text = True, (f"{data.get('user')} let {got} go" if got else f"{data.get('user')} held nobody")
        elif op == "death":
            got = TU.death(run, str(data.get("user") or ""), now)
            ok, text = True, f"{got or 'nobody'} died; {data.get('user')} picks again"
        elif op == "lesson":
            ok, text = TU.mark_lesson(run, T, data.get("id"), data.get("who"), now)
        elif op == "seen":
            ok, text = TU.mark_seen(run, T, data.get("id"), data.get("who"), now)
        elif op == "beat":
            ok, text = TU.mark_beat(run, T, data.get("id"), now)
        else:
            return {"ok": False, "text": f"no tutorial op {op!r}"}
        if ok:
            _tutorial_save(run)
        return {"ok": ok, "text": text}


def _tutorial_kept():
    """The newest ended run kept in panel\\logs, {"run", "report"} ({} when there is none)."""
    kept = sorted(glob.glob(os.path.join(LOGDIR, "tutorial-run-*.json")))
    try:
        with open(kept[-1], encoding="utf-8") as f:
            got = json.load(f)
        return got if isinstance(got, dict) else {}
    except (IndexError, OSError, ValueError):
        return {}


def tutorial_prompt_line(count_turn=False, now=None):
    """The sandbox DM's tutorial line while a run is on ("" otherwise); count_turn adds one DM turn to the record."""
    try:
        T = tutorial_lessons()
    except (OSError, ValueError):
        return ""
    with TUTORIAL_LOCK:
        run = tutorial_load()
        if run is None:
            return ""
        if count_turn:
            TU.turn(run)
            _tutorial_save(run)
        now = time.time() if now is None else now
        if practice_on():       # a practice table plays faster than people: its minutes count as more of the plan's (#100 B4)
            try:
                k = float(PR.load_config().get("tutorial_clock") or 1)
            except (TypeError, ValueError):
                k = 1.0
            start = run.get("started", now)
            now = start + (now - start) * max(1.0, k)
        return TU.prompt_line(run, T, now)


def tutorial_desk_line(template, now=None):
    """A desk's lesson line while a tutorial runs ("" otherwise): the fight desk's turns, the roll desk's tellings."""
    try:
        T = tutorial_lessons()
    except (OSError, ValueError):
        return ""
    with TUTORIAL_LOCK:
        run = tutorial_load()
    return TU.desk_line(run, T, template) if run else ""


def sandbox_check_op(data):
    """POST /sandbox-check: the Sandbox check macro's bridge part (sandbox_check.py, issue #36). Touches only the
    sandbox's folders, its findings and the bridge's logs."""
    op = data.get("op")
    if op == "files":
        return SCK.write_files(SANDBOX_NPC_DIR, SANDBOX_HANDOUT_DIR, data.get("hub"), data.get("at"))
    if op == "files-clear":
        return SCK.remove_files(SANDBOX_NPC_DIR, SANDBOX_HANDOUT_DIR)
    if op == "whisper":
        to = [str(x) for x in data.get("to") or [] if str(x).strip()][:2]
        if not to:
            return {"ok": False, "error": "to names who the test whisper is for"}
        return {"ok": True, "id": add_whisper(to, SCK.WHISPER_TEXT, mode="tutorial")["id"]}
    if op == "whisper-state":
        with WHISPER_LOCK:
            w = next((w for w in _load_whispers() if w.get("id") == data.get("id")), None)
        return {"ok": True, "found": w is not None, "status": (w or {}).get("status"), "done": bool((w or {}).get("done"))}
    if op == "whisper-clear":
        write_whisper_status({}, {str(data.get("id") or "")})
        return {"ok": True}
    if op == "finding-clear":
        with FINDINGS_LOCK:
            return {"ok": True, **SCK.clear_finding(FINDINGS_DIR, data.get("n"))}
    if op == "report":
        out = SCK.report(data, LOGDIR, add_finding, scene=TABLE.get("scene"))
        log(f"sandbox check: {out.get('green')} green, {out.get('red')} red, findings {out.get('findings')}")
        return out
    return {"ok": False, "error": "op is files, files-clear, whisper, whisper-state, whisper-clear, finding-clear or report"}


DMS = {}


# ---------- what each player enjoys (tastes.py, issue #77) ----------
def tastes_log(msg):
    _append(TASTES_LOG, msg)


def tastes_players(mode):
    """The logins at the table that play a PC (hand.js), as {name: PC}; never the hidden Claude login."""
    st = HAND_STATE.get(mode) or {}
    at = {u["name"]: u["pc"] for u in st.get("users") or []
          if isinstance(u, dict) and u.get("pc") and u.get("name") and u["name"] != TS.CLAUDE
          and u.get("active", True)}
    if mode == "tutorial" and practice_on():       # a practice table is the stand-ins alone: the Gamemaster window
        logins = set(PR.load_config()["logins"])   # that carries their lines plays nobody there (PC step 12-18)
        at = {n: pc for n, pc in at.items() if n in logins}
    return at


def practice_on():
    return PRACTICE is not None and getattr(PRACTICE, "state", "idle") != "idle"


def notes_for(mode):
    """The notes a mode's DM is handed: the players' own, or, in the sandbox while a practice night is on, the
    stand-ins' (players/practice/), so no real note is at a practice table and no stand-in's at a real one."""
    return practice_notes() if mode == "tutorial" and practice_on() else TASTES


def tastes_block(mode):
    """The DM's block: every player with a note, and each player at the table with none ("" when off or nobody)."""
    try:
        if not TASTES.cfg()["on"]:
            return ""
        at = tastes_players(mode)
        return notes_for(mode).block(players=list(at), pcs=at)
    except Exception as e:
        log(f"tastes block error: {e!r}")
        return ""


# ---------- spotlight moments (spotlight.py, issue #100 Build 2) ----------
def spot_on():
    if not SPOT_LIVE:
        return False
    c = TASTES.cfg()
    return bool(c["on"] and c["spotlight"])


def spot_players(mode):
    """Who is at the table, {login name: PC}: the logins that play a PC (the PC test's made-up table in its place)."""
    t = SPOT_TEST_TABLE.get(mode)
    return dict(t) if t else tastes_players(mode)


def spot_sheet(mode):
    """The mode's sheet. A practice night's is kept apart, in players/practice/, as the practice notes are (#100
    section 9): a stand-in is never on the real players' sheet."""
    notes = notes_for(mode)
    over = PR.load_config().get("spotlight_clock") if mode == "tutorial" and practice_on() else None
    return SP.Sheet(os.path.join(notes.folder, f"spotlight-{mode}.json"), notes,
                    gap_seconds=float(do_cfg(mode)["session_gap_hours"]) * 3600, over=over if isinstance(over, dict) else None)


def _spot_counts():
    with SPOT_LOCK:
        return {m: spot_sheet(m).counts() for m in ("campaign", "tutorial")}


def spot_story(mode):
    try:
        if spot_on():
            with SPOT_LOCK:
                spot_sheet(mode).story(spot_players(mode), time.time())
    except Exception as e:
        log(f"spotlight story error ({mode}): {e!r}")


def spot_line(mode, name):
    try:
        if name and spot_on():
            with SPOT_LOCK:
                spot_sheet(mode).line(name, spot_players(mode), time.time())
    except Exception as e:
        log(f"spotlight line error ({mode}): {e!r}")


def _tastes_state():
    try:
        with open(TASTES_STATE, encoding="utf-8") as f:
            st = json.load(f)
        return st if isinstance(st, dict) else {}
    except Exception:
        return {}


def _tastes_save_state(st):
    with open(TASTES_STATE + ".tmp", "w", encoding="utf-8") as f:
        json.dump(st, f, indent=1)
    os.replace(TASTES_STATE + ".tmp", TASTES_STATE)


def tastes_due(mode, now=None):
    """Session dates of this mode's feed that have ended and are not read yet (three tries, one a bridge run)."""
    if SCRIBE is None:
        return []
    now = time.time() if now is None else now
    items = SCRIBE.read_feed(mode)
    dates = S.session_dates(items)
    st = _tastes_state()
    out = []
    for d in TS.closed_dates(dates, items, now, S.GAP_HOURS):
        rec = st.get(f"{mode}:{d}") or {}
        if rec.get("done") or int(rec.get("tries", 0)) >= TASTES_TRIES or (mode, d) in TASTES_TRIED:
            continue
        out.append(d)
    return out


def tastes_read(mode, date, force=False, ask=None, items=None, notes=None, skip=None):
    """One night's read: one Haiku call (the table hand's job "tastes"), its answer checked line by line, then merged
    into each player's note. A failed, slow, capped or switched-off read changes no note. Returns what it did (no note
    text). force: the PC test's POST /tastes {op: "read"}, any date, done or not. ask: the call (tests). items: a
    prepared night (the PC test), read as that date; the read's state is not recorded for it. notes, skip: a
    practice run read into the stand-ins' own notes (practice_tastes.py), where their lines are the ones to read."""
    notes = notes or TASTES
    skip = PR.load_config()["logins"] if skip is None else skip
    c = TASTES.cfg()
    key = f"{mode}:{date}"
    if not c["on"]:
        return {"ok": False, "error": "tastes are switched off"}
    if SCRIBE is None and items is None:
        return {"ok": False, "error": "no scribe feed"}
    prepared = items is not None
    if prepared:
        key = f"test:{date}"
    with TASTES_LOCK:
        TASTES_TRIED.add((mode, date))
        if prepared:
            items = [it for it in items if isinstance(it, dict)]
            dates = [date] * len(items)
        else:
            items = SCRIBE.read_feed(mode)
            dates = S.session_dates(items)
        night = TS.night_items(items, dates, date, skip=skip)   # never a practice login's line into a real note
        players = TS.readable(night, int(c["min_lines"]))
        st = _tastes_state()
        rec = st.get(key) or {}
        if not players:
            st[key] = {"done": True, "tries": int(rec.get("tries", 0)), "players": 0, "t": round(time.time())}
            prepared or _tastes_save_state(st)
            tastes_log(f"{mode} {date}: nobody had {c['min_lines']} lines: nothing read")
            return {"ok": True, "date": date, "players": [], "kept": 0, "dropped": 0}
        known = {p: notes.load(p) for p in players}
        prompt = TS.read_prompt(night, known, c["kinds"], players, date)
    if ask is None:
        if HAND is None:
            return {"ok": False, "error": "the table hand is not running"}
        ans, secs = HAND.ask("tastes", prompt, mode=mode, timeout=TASTES_READ_SECONDS)
    else:
        ans, secs = ask(prompt)
    with TASTES_LOCK:
        st = _tastes_state()
        rec = st.get(key) or {}
        if ans is None:
            st[key] = {"done": False, "tries": int(rec.get("tries", 0)) + 1, "t": round(time.time())}
            prepared or _tastes_save_state(st)
            tastes_log(f"{mode} {date}: the read failed or was off (try {st[key]['tries']} of {TASTES_TRIES}); no note changed")
            if HAND is not None:
                HAND.write_log(mode, "tastes", None, "no note changed", secs)
            return {"ok": False, "date": date, "error": "no answer"}
        got, dropped = TS.parse_read(ans, players, c["kinds"], TS.lines_by_player(night))
        if HAND is not None:
            HAND.off_menu += dropped
        kept = 0
        for p in players:
            note = notes.load(p)
            ks, kq = TS.merge(note, got.get(p) or {}, date, int(c["fade_nights"]))
            kept += ks + kq
            notes.save(note)
        st[key] = {"done": True, "tries": int(rec.get("tries", 0)) + 1, "players": len(players), "kept": kept,
                   "dropped": dropped, "t": round(time.time())}
        prepared or _tastes_save_state(st)
    tastes_log(f"{mode} {date}: read {len(players)} player(s): kept {kept} line(s), dropped {dropped}"
               f"{' (forced)' if force else ''}" + (f" ({secs:.1f} s)" if secs is not None else ""))
    if HAND is not None:
        HAND.write_log(mode, "tastes", f"{len(str(ans))} chars", f"kept {kept}, dropped {dropped}", secs)
    return {"ok": True, "date": date, "players": players, "kept": kept, "dropped": dropped, "chars": len(prompt)}


def tastes_loop():
    """Once a minute: read each ended session date not read yet, one at a time (both modes, the scribe's feed)."""
    while True:
        time.sleep(60)
        try:
            if not TASTES.cfg()["on"] or HAND is None or not HAND.wants("tastes"):
                continue
            for m in lcfg()["scribe_modes"]:
                for d in tastes_due(m):
                    tastes_read(m, d)
        except Exception as e:
            log(f"tastes loop error: {e!r}")
            time.sleep(60)


def tastes_status():
    """Check Malus: how many players have a quiz, and the last read's date and result."""
    st = _tastes_state()
    last = max(((k, v) for k, v in st.items() if isinstance(v, dict)), key=lambda kv: kv[1].get("t", 0), default=None)
    return {"on": TASTES.cfg()["on"], **TASTES.summary(),
            "last_read": ({"date": last[0], **last[1]} if last else None),
            "spotlight": _spot_counts() if spot_on() else None}


# ---------- practice nights (practice players, issue #100 Build 1; practice.py, dm-kit/practice/windows.mjs) ----------
PRACTICE = None                 # PR.Night while one is on or has just ended (made per night)
PRACTICE_PROC = None            # windows.mjs, started by the button
PRACTICE_LOG = os.path.join(LOGDIR, "practice.log")
PRACTICE_WINDOWS = os.path.join(DM_DIR, "practice", "windows.mjs")


def practice_log(msg):
    _append(PRACTICE_LOG, msg)
    log(msg)


def practice_call(system, prompt, timeout, model):
    """A stand-in's or the judge's one call: no tools, in the table hand's empty folder beside the DM kit."""
    return TH.run_claude(system, prompt, timeout, model=model, effort="low" if "haiku" in model else None)


def practice_commit():
    """The commit the kit runs: the DM kit has no .git above it on the PC (a link), so the clone is asked."""
    for where in (DM_DIR, os.path.join(os.path.expanduser("~"), "repos", "malus-dm-kit")):
        try:
            p = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=where, capture_output=True, text=True, timeout=10,
                               creationflags=TH.NOWIN)
            if p.returncode == 0 and p.stdout.strip():
                return p.stdout.strip()
        except Exception:
            pass
    return ""


def practice_running():
    return PRACTICE_PROC is not None and PRACTICE_PROC.poll() is None


def practice_refuse():
    """Why a night may not start now, from the bridge's side, or None."""
    d = DMS.get("tutorial")
    if d is not None and d.desk is not None:
        return "the fight desk is running in the sandbox"
    if d is not None:
        v = d.ready.view(time.time())
        if v and v.get("open"):
            return "a ready check is open in the sandbox"
    try:
        missing = PR.rubric()[1]
    except Exception as e:
        return f"the judge's checklist cannot be cut from the guide ({e!r})"[:200]
    if missing:
        return "the guide no longer has the judge's entries: " + "; ".join(missing)
    return None


PRACTICE_REFUSED = [None]


class PracticeTutorial:
    """A practice night's hands on the guided tutorial's record (practice.Night's `tutorial`, issue #100 Build 4): its
    status, the running run's or the last ended one's. The runner starts, claims and ends it through the Sandbox setup
    macro in Foundry (windows.mjs); nothing here changes it."""

    def status(self):
        return tutorial_op({"op": "status"})


class PracticeTastes:
    """A practice night's hands on the stand-ins' notes and their spotlight sheet (practice.Night's `tastes`, issue
    #100 Build 3). Everything it writes is in players/practice/; a real note is only ever read, and only its
    player's own word lets a stand-in play with it (practice_tastes.allowed)."""

    def kinds(self):
        return TASTES.cfg()["kinds"]

    def real(self, players, gm):
        """The real note behind a copy, when a stand-in may play with it: the first of its players' that is allowed
        (the PC played from the GM window is the game's owner's own: allowed from the start), else None."""
        with TASTES_LOCK:
            for name in players or []:
                name = str(name)
                if name and name != TS.CLAUDE and TASTES.exists(name):
                    note = TASTES.load(name)
                    if PT.allowed(note, always=bool(gm)):
                        return note
        return None

    def start(self, draw, notes):
        """The night's practice notes: a real note's copy for a stand-in that plays with one, an empty note for the
        others (their quiz or the night's read fills it), and a fresh sheet."""
        with TASTES_LOCK:
            for login, d in draw.items():
                practice_notes().save(PT.copy_note(notes[login], login) if d.get("real") and login in notes else TS.empty_note(login))
        self.fresh_sheet()
        tastes_log(f"practice: {len(draw)} practice note(s) set for the night, {sum(1 for d in draw.values() if d.get('real'))} from a real note")

    def _sheet(self):
        return SP.Sheet(os.path.join(practice_notes().folder, "spotlight-tutorial.json"), practice_notes(),
                        gap_seconds=float(do_cfg("tutorial")["session_gap_hours"]) * 3600)

    def fresh_sheet(self):
        with SPOT_LOCK:
            self._sheet().save(SP._empty())

    def sheet(self):
        with SPOT_LOCK:
            return dict(((self._sheet().load().get("night") or {}).get("players")) or {})

    def read(self, items, date):
        return tastes_read("tutorial", date, force=True, items=items, notes=practice_notes(), skip=())

    def notes(self, logins):
        with TASTES_LOCK:
            return {l: practice_notes().load(l) for l in logins if practice_notes().exists(l)}


def practice_fresh(why):
    """Each run, and the table after a night, starts on a fresh sandbox conversation: the last one's fight desk and
    its brief go with it (a desk left running turned the next night down)."""
    d = DMS.get("tutorial")
    if d is None:
        return
    try:
        d.new_session()
        practice_log(f"practice: a fresh sandbox conversation ({why})")
    except Exception as e:
        practice_log(f"practice: no fresh sandbox conversation ({why}): {e!r}"[:300])


def practice_start(data):
    """The button or the macro: start windows.mjs, which then begins the night."""
    global PRACTICE_PROC
    if practice_running() or (PRACTICE is not None and PRACTICE.state != "idle"):
        return {"ok": False, "why": "a practice night is already on"}
    c = PR.load_config()
    if not c.get("on"):
        return {"ok": False, "why": "practice is switched off (panel\\practice-config.json \"on\")"}
    why = practice_refuse()
    if why:
        return {"ok": False, "why": why}
    node = shutil.which("node") or "node"
    args = [node, PRACTICE_WINDOWS]
    only = data.get("only")
    if isinstance(only, list) and only:
        args += ["--only", ",".join(str(x) for x in only)]
    if data.get("cap"):
        args += ["--cap", str(int(data["cap"]))]
    if data.get("seed") is not None:
        args += ["--seed", str(int(data["seed"]))]
    if isinstance(data.get("owners"), dict) and not data.get("via"):     # the PC test's made-up owners, never a relayed word
        args += ["--owners", json.dumps(data["owners"])]
    try:
        os.makedirs(os.path.join(LOGDIR, "practice"), exist_ok=True)
        out = open(os.path.join(LOGDIR, "practice", "windows.log"), "a", encoding="utf-8")
        PRACTICE_PROC = subprocess.Popen(args, cwd=os.path.dirname(PRACTICE_WINDOWS), stdout=out, stderr=subprocess.STDOUT,
                                         creationflags=TH.NOWIN)
    except Exception as e:
        return {"ok": False, "why": f"windows.mjs did not start: {e!r}"[:200]}
    PRACTICE_REFUSED[0] = None
    practice_log(f"practice: windows.mjs started (pid {PRACTICE_PROC.pid}){' only ' + ','.join(only) if only else ''}")
    return {"ok": True, "started": True}


def practice_op(data):
    """POST /practice: {start, only?, cap?, seed?, owners? (the PC test)} | {stop} | {op: begin | run-start | turn | did | tick | run-end | end | status}."""
    global PRACTICE
    if data.get("start"):
        return practice_start(data)
    if data.get("stop"):
        if PRACTICE is not None and PRACTICE.request_stop(str(data.get("why") or "stopped by the button")):
            return {"ok": True, "stopping": True}
        return {"ok": False, "why": "no practice night is on"}
    op = data.get("op") or "status"
    if op == "status":
        return {"ok": True, **(PRACTICE.status() if PRACTICE else {"state": "idle"}), "last": PR.last_night(LOGDIR),
                "windows": practice_running(), "refused": PRACTICE_REFUSED[0]}
    if op == "refused":
        # windows.mjs would not start a night: why, for the button's next look (never a password: it reads none out)
        PRACTICE_REFUSED[0] = {"why": str(data.get("why") or "")[:300], "t": time.time()}
        practice_log(f"practice: refused: {PRACTICE_REFUSED[0]['why']}")
        return {"ok": True}
    if op == "begin":
        if PRACTICE is not None and PRACTICE.state != "idle":
            return {"ok": False, "why": "a practice night is already on"}
        cfg = PR.load_config()
        if data.get("cap"):
            cfg["dm_turns"] = int(data["cap"])
        PRACTICE = PR.Night(cfg=cfg, call=practice_call, log=practice_log, logdir=LOGDIR, usage_log=USAGE_LOG,
                            commit=practice_commit(), tastes=PracticeTastes() if TASTES.cfg()["on"] else None,
                            tutorial=PracticeTutorial())
        out = PRACTICE.begin(only=data.get("only") or None, pcs=[str(x) for x in data.get("pcs") or []],
                             campaign=[str(x) for x in data.get("campaign") or []],
                             present=[str(x) for x in data.get("present") or []], refuse=practice_refuse(),
                             owners=data.get("owners") if isinstance(data.get("owners"), dict) else None,
                             seed=data.get("seed"))
        if out.get("ok"):
            practice_save_logins(data.get("login_ids") or [])
        return out
    if PRACTICE is None:
        return {"ok": False, "why": "no practice night is on"}
    if op == "run-start":
        out = PRACTICE.run_start(data.get("seed"))
        if out.get("run"):
            practice_fresh("a practice run starts")
        return out
    if op == "turn":
        return PRACTICE.turn(str(data.get("login") or ""), data.get("seen") or [], str(data.get("sheet") or ""),
                             [str(b) for b in data.get("buttons") or []], str(data.get("note") or ""))
    if op == "did":
        return {"ok": PRACTICE.did(str(data.get("login") or ""), data.get("action") or {}, data.get("result") or "")}
    if op == "planted":       # the PC test planted a fault on purpose (#105 C1): listed as planted, never as broke
        return PRACTICE.planted(data.get("check"), data.get("token"), data.get("t"))
    if op == "tick":
        return PRACTICE.tick(data.get("foundry") or {})
    if op == "run-end":
        return PRACTICE.run_end(data.get("records") or {}, str(data.get("why") or ""), bool(data.get("cut")), data.get("failed"))
    if op == "end":
        out = PRACTICE.end(data.get("final") or {})
        practice_fresh("the practice night is over")
        return out
    return {"ok": False, "why": f"unknown op {op!r}"}


PRACTICE_IDS = os.path.join(LOGDIR, "practice-logins.json")


def practice_save_logins(ids):
    """The practice logins' user ids (never a password), so their lines stay out of every real note (#77, #100)."""
    try:
        with open(PRACTICE_IDS, "w", encoding="utf-8") as f:
            json.dump([str(i) for i in ids if i], f)
    except OSError:
        pass


def practice_ids():
    try:
        with open(PRACTICE_IDS, encoding="utf-8") as f:
            return set(json.load(f))
    except Exception:
        return set()


def practice_page():
    """GET /practice-page: the newest report, as plain text in a page."""
    folder = PR.REPORTS_DIR
    try:
        names = sorted(n for n in os.listdir(folder) if n.endswith(".md"))
    except OSError:
        names = []
    if not names:
        return "<!doctype html><title>Practice night</title><p>No practice night has run yet.</p>"
    with open(os.path.join(folder, names[-1]), encoding="utf-8") as f:
        text = f.read()
    esc = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return f"<!doctype html><title>Practice night</title><pre style='white-space:pre-wrap;font:14px/1.4 sans-serif'>{esc}</pre>"


def dm_for(mode):
    return DMS.get(mode) or DMS["campaign"]


# ---------- nemesis traits for Orc and Goblin leaders (issue #98 Build 1; nemeses.py) ----------
def nemeses_load_state():
    """The DM Helper's last copy of each mode's living nemeses, from state-nemeses.json."""
    try:
        with open(NEMESIS_STATE_FILE, encoding="utf-8") as f:
            raw = json.load(f)
    except (OSError, ValueError):
        raw = {}
    with NEMESIS_LOCK:
        for m in ("campaign", "tutorial"):
            NEMESIS_STATE[m] = NM.clean((raw or {}).get(m) if isinstance(raw, dict) else None)


def nemeses_get(mode, text=None):
    """GET /nemeses?mode=&text=: the copy the bridge holds; with text, the block a prompt carrying it would get
    (nothing remembered: the PC test)."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    with NEMESIS_LOCK:
        leaders = list(NEMESIS_STATE.get(mode) or [])
    out = {"ok": True, "list": leaders}
    if text is not None:
        out["block"] = NM.Recall().block([text], leaders, sandbox=mode == "tutorial", peek=True)
    return out


def nemeses_post(data):
    """POST /nemeses {mode, list}: the DM Helper's copy, after each change."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if not isinstance(data.get("list"), list):
        return 400, {"ok": False, "why": "list is [{id, name, aliases, card, line}]"}
    leaders = NM.clean(data["list"])
    with NEMESIS_LOCK:
        NEMESIS_STATE[mode] = leaders
        snap = {m: list(v) for m, v in NEMESIS_STATE.items()}
    try:
        tmp = NEMESIS_STATE_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(snap, f, indent=1)
        os.replace(tmp, NEMESIS_STATE_FILE)
    except OSError as e:
        log(f"nemesis state not saved: {e!r}")
    log(f"nemeses ({mode}): " + (", ".join(r["name"] for r in leaders) or "none"))
    return 200, {"ok": True, "n": len(leaders)}


def _card_paths(mode):
    if mode == "tutorial":
        return NT.Paths(SANDBOX_NPC_DIR, SANDBOX_LOG, SANDBOX_HANDOUT_DIR, sandbox=True)
    return NT.Paths(NPC_DIR, CAMPAIGN_LOG, HANDOUT_DIR)


def rolled_get(mode, slug):
    """GET /rolled?mode=&card=: the card's `rolled:` value and its "## Rolled" lines, for a helper about to roll."""
    paths = _card_paths(mode)
    if not NT.SLUG.match(slug or ""):
        return {"ok": False, "why": "card is a card's slug"}
    try:
        value, lines = RL.read(NT._read(os.path.join(paths.cards, slug + ".md")))
    except OSError:
        return {"ok": True, "exists": False, "value": "", "lines": []}
    return {"ok": True, "exists": True, "value": value, "lines": [list(l) for l in lines]}


def rolled_post(data):
    """POST /rolled {mode, answer}: write the card lines a DM Helper answer names (rolled.py), on that space's cards."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    said = RL.apply(str(data.get("answer") or ""), _card_paths(mode))
    if said:
        log(f"rolled ({mode}): {said}")
    return {"ok": True, "said": said or ""}


def part_test(data):
    """POST /part-test: the PC step's stand-in for the DM's own call (its look-up then comes with that macro's next
    answer), or {forget: [files]}: those parts out of that conversation's memory again (the test puts back what it
    used up). Sandbox only, so the campaign conversation is never touched."""
    if str(data.get("mode") or "") != "tutorial" or "tutorial" not in DMS:
        return {"ok": False, "why": "the sandbox only (mode tutorial)"}
    b = DMS["tutorial"].pages
    if data.get("forget") is not None:
        with b.lock:
            for f in data.get("forget") or []:
                b.brought.pop(str(f), None)
        return {"ok": True}
    key = PG.tool_key(data.get("macro"), data.get("action"), data.get("op"))
    if not key:
        return {"ok": False, "why": "no action"}
    with b.lock:
        b.test_calls.append(key)           # brought as the DM's own would be, but never on a turn's usage line
    return {"ok": True, "key": key}


def part_get(q):
    """GET /part (lookups.js in malus-narrator, the DM Helper's and the Scene Maker's loaders): the look-up for this
    call's answer (pages.py, #89 Build 2). Only a call that DM saw itself make this turn gets one, once a conversation."""
    one = lambda k: str((q.get(k) or [""])[0] or "")
    mode = one("mode") if one("mode") in DMS else "campaign"
    if not cfg().get("guide_parts", True) or mode not in DMS:
        return {"text": "", "files": []}
    return DMS[mode].tool_part(one("macro")[:60], one("action")[:40], one("op")[:40])


def round_end_line(data):
    """POST /round-end (round-end.js, issue #75): one round's end as code did it. It rides on the next prompt in the
    digest block, as a Do line's fact does, so it costs no turn; with now (someone fell) it is a turn at once, as a
    fight line is. (status, body)"""
    text = re.sub(r"\s+", " ", str(data.get("text") or "")).strip()[:2000]
    if not text:
        return 400, {"ok": False, "why": "text is the round's line"}
    d = dm_for(data.get("mode", "campaign"))
    if data.get("now"):
        d.say(text, "roll")
        return 200, {"ok": True, "turn": True}
    with d.lock:
        d.do_facts.append(text)
    log(f"round end ({d.mode}): rides on the next prompt: {text[:400]}")
    return 200, {"ok": True, "rides": True}


def handout_line(data):
    """POST /handout-line {mode, text, whisper?: [names]} (the PC test, issue #28): a piece of a DM reply with handout
    lines, carried out as the reply's own would be (inside a whisper when whisper names it). Answers what was left to
    show and the facts it made, which also ride on the DM's next prompt as a real reply's do. (status, body)"""
    text = str(data.get("text") or "")
    if "Handout" not in text:
        return 400, {"ok": False, "why": "text holds the \"> Handout ...\" lines"}
    d = dm_for(data.get("mode", "campaign"))
    with d.lock:
        n = len(d.do_facts)
    w = data.get("whisper")
    left = d._take_handouts(text, [str(x) for x in w] if isinstance(w, list) and w else None)
    with d.lock:
        facts = list(d.do_facts[n:])
    return 200, {"ok": True, "left": left, "facts": facts}


# ---------- loaded adventures (adventure loader Build 1's table half, issue #55; adventures.py) ----------
def adventures_load_state():
    """The DM Helper's last copy of each mode's adventure state, from state-adventures.json."""
    try:
        with open(ADVENTURE_STATE_FILE, encoding="utf-8") as f:
            raw = json.load(f)
    except (OSError, ValueError):
        raw = {}
    with ADVENTURE_LOCK:
        ADVENTURE_STATE.clear()
        for m in ("campaign", "tutorial"):
            ADVENTURE_STATE[m] = AD.clean_state((raw or {}).get(m) if isinstance(raw, dict) else None)


def meaning_items(mode, c=None):
    """The cards a mode's player lines are compared with by meaning (meaning.entries): its world cards and its NPC
    cards in play (a waiting adventure's unmet people never), each left out while its own block is switched off."""
    c = c or {}
    wcards = WC.load_cached(world_folder(mode)) if c.get("world_cards", True) else {}
    npcs = (N.load_cached(SANDBOX_NPC_DIR if mode == "tutorial" else NPC_DIR, log)
            if c.get("npc_cards", True) else {})
    in_play = adventures_in_play(mode)
    npcs = {k: v for k, v in npcs.items() if not N.out_of_play(v, in_play)}
    return MN.entries(wcards, npcs, WORLD_REL[mode], NPC_REL[mode]), npcs


def meaning_all_cards():
    """Every card of both modes, kept by the matcher when its model loads (so a prompt embeds only the lines)."""
    c = cfg()
    return meaning_items("campaign", c)[0] + meaning_items("tutorial", c)[0]


def meaning_pick(mode, said_text, texts, world, rec, c):
    """(line, picks, why, ms) for one prompt (the DM's, or the peek's with its own recall): the players' own lines in
    said_text against the mode's cards, leaving out what this prompt brought and what `rec.meant` already holds."""
    lines = [w.strip() for _, w in PG.said_by(said_text) if w and w.strip()]
    if MEANING is None or not lines:
        return "", [], "", 0.0
    quiet = MEANING.gate()                  # off, held or loading: no card is read for nothing
    if quiet:
        return "", [], quiet, 0.0
    t0 = time.perf_counter()
    items, npcs = meaning_items(mode, c)
    named = {n["slug"] for n in N.match("\n".join(t for t in texts if t), npcs)}
    brought = set(world.get("wanted") or ()) | set(world.get("npcs") or ()) | named
    picks, why, _ = MEANING.match(lines, items, brought, rec.meant)
    rec.meant |= {e["slug"] for e in picks}
    return MN.line(picks), picks, why, round((time.perf_counter() - t0) * 1000, 1)   # the whole of it, cards read too


def meaning_status():
    """GET /world's "meaning": the matcher's state (meaning.Host.status), or that this bridge has none."""
    return MEANING.status() if MEANING is not None else {"state": "idle", "error": "the bridge has not started it"}


def meaning_post(data):
    """POST /meaning {hold: true | false}: matching by meaning held off for now, or let go again (in memory only: a
    restart forgets it). The PC test's "switched off breaks nothing", since a PC step never edits world-config.json.
    Never over the players' relay."""
    if data.get("via") == "relay":
        return {"ok": False, "error": "not over the relay"}
    if MEANING is None:
        return {"ok": False, "error": "this bridge has no matcher"}
    MEANING.held = bool(data.get("hold"))
    log(f"meaning: {'held off' if MEANING.held else 'let go again'} (POST /meaning)")
    return {"ok": True, **MEANING.status()}


def world_get(mode):
    """GET /world?mode=: the world cards on file and their lint, tonight's scene summaries, where the party is and the
    scene summary's reminder state (world cards #114; Check Malus and the PC test)."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    out = {"ok": True, "mode": mode, "folder": WORLD_REL[mode], "scenes": SCENE_REL[mode]}
    try:
        cards = WC.load(world_folder(mode), log)
        out["cards"] = len(cards)
        out["lint"] = WC.lint(cards, N.load_cached(SANDBOX_NPC_DIR if mode == "tutorial" else NPC_DIR, log))
    except Exception as e:
        out.update(cards=0, lint=[f"not read: {e!r}"])
    d = DMS.get(mode)
    night = d._night() if d is not None else WC.night_date([])
    out["night"] = night
    out["tonight"] = len(WC.read_scenes(WC.scene_file(scene_folder(mode), night)))
    if d is not None:
        rec = d._world()
        out["place"], out["travel"] = rec.place, rec.travel
        out["handed"] = sorted(rec.handed)
        out["meant"] = sorted(rec.meant)
        out["watch"] = d.scene_watch.view()
    out["meaning"] = meaning_status()
    return out


def known_get(mode):
    """GET /known?mode=: the players' "What we know" journal (world cards #114 Build 2, the narrator module's known.js):
    for each card with `known: true`, only its name and its "Players know", grouped Places, Groups, Things, Lore, Table
    rulings (world_cards.known). Asked every 10 s by the table's Gamemaster window; a broken card is skipped here
    without a log line (prompts log it)."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    try:
        return {"ok": True, "mode": mode, **WC.known(WC.load(world_folder(mode)))}
    except Exception as e:
        log(f"known ({mode}): {e!r}")
        return {"ok": False, "mode": mode, "error": str(e)}


def tone_get(mode):
    """GET /tone?mode=: the mode's Tone (tone.py, #114 Build 2), {text, since, by} or None, and whether the last prompt
    of each sort carried it (story, startup, handover, desk; never a prompt's text). The GM panel's Tone button and the
    PC test; the players' relay never carries /tone."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    return {"ok": True, "mode": mode, "tone": TONE.get(mode), "max": TN.MAX_CHARS,
            "seen": dict(TONE_SEEN.get(mode) or {})}


def tone_post(data):
    """POST /tone {mode, text | clear: true, user, gm}: set or clear the mode's Tone, from a human Gamemaster window on
    the PC itself (tone.refused). The next story prompt of that mode ends with it, or no longer does."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    why_not = TN.refused(data)
    if why_not:
        log(f"tone ({mode}): refused for {data.get('user')!r}: {why_not}")
        return {"ok": False, "error": why_not}
    if data.get("clear"):
        r = TONE.clear(mode)
        log(f"tone ({mode}): cleared by {data.get('user')}")
    else:
        r = TONE.set(mode, data.get("text"), data.get("user"))
        if r.get("ok"):
            log(f"tone ({mode}): set by {data.get('user')}: {r['tone']['text']}")
    return {**r, "mode": mode, "tone": TONE.get(mode)}


def world_peek(data):
    """POST /world-peek {mode, text, said, heard, scene, first, reset}: the world card block a prompt carrying `text`
    would get, from the peek's own recall (kept between calls, like a conversation; never the DM's). said: a player's
    line for words ("[As <PC>, played by <player>] ..."); heard: a DM reply before it; scene: the table's map; first: a
    conversation's first prompt; reset: start the peek's recall over (and forget the travel map). The PC test."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if data.get("reset") or mode not in WORLD_PEEK:
        WORLD_PEEK[mode] = WC.Recall(world_folder(mode), rel=WORLD_REL[mode], log=log)
    rec = WORLD_PEEK[mode]
    if data.get("heard"):
        rec.heard(str(data["heard"]))
    text, said = str(data.get("text") or ""), str(data.get("said") or "")
    try:
        got = rec.block([x for x in (text, said) if x], said=PG.said_by(said) if said else (),
                        scene=(str(data["scene"]) if data.get("scene") else None), first=bool(data.get("first")),
                        npcs=N.load_cached(SANDBOX_NPC_DIR if mode == "tutorial" else NPC_DIR, log))
    except Exception as e:
        return {"ok": False, "error": repr(e)}
    maybe, why, ms = "", "", 0.0
    if said:                                       # matching by meaning (#114 Build 3), with the peek's own recall
        try:
            maybe, _, why, ms = meaning_pick(mode, said, [text, said], got, rec, cfg())
        except Exception as e:
            why = f"failed: {e!r}"
    return {"ok": True, **got, "travel": rec.travel, "meaning": maybe, "meaning_why": why, "meaning_ms": ms,
            "meant": sorted(rec.meant)}


def adventures_in_play(mode):
    """The adventures whose cards the DM of this mode is handed (adventures.in_play): all but those still waiting
    to be started, and a waiting one too while the table is on a map it prepared. None in the sandbox, which has
    no packs: every sandbox card is in play. The state is the DM Helper's copy, as for the scene notes: with no
    copy at all every pack is waiting, until `adventure {op: "list"}` tells the bridge again."""
    if mode != "campaign":
        return None
    with ADVENTURE_LOCK:
        state = dict(ADVENTURE_STATE.get(mode) or {})
    scene = TABLE.get("scene") if TABLE.get("mode") in (None, mode) else None
    return AD.in_play(AD.load(ADVENTURE_DIR, log) if scene else {}, state, scene)


def adventures_get(mode, scene=None):
    """GET /adventures?mode=: the loaded packs' machine data for the DM Helper (never the notes' text), and the
    state the bridge holds. The sandbox has no packs (they are never loaded there). ?scene=<map name>: also the
    scene-notes block the campaign DM's next prompt would carry on that map, using nothing up (the PC test)."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    with ADVENTURE_LOCK:
        state = dict(ADVENTURE_STATE.get(mode) or {})
    if mode == "tutorial":
        return {"packs": [], "state": state, "note": "packs are never loaded into the sandbox"}
    out = {"packs": AD.served(AD.load(ADVENTURE_DIR, log)), "state": state}
    if scene is not None and "campaign" in DMS:
        out["notes"] = DMS["campaign"]._adventure_block([], cfg(), peek=True, scene=scene)
    return out


def adventures_post(data):
    """POST /adventures {mode, state}: the DM Helper's copy of its adventure state, after each change."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if not isinstance(data.get("state"), dict):
        return 400, {"ok": False, "why": "state is {slug: {state, part, visited, startedOn}}"}
    st = AD.clean_state(data["state"])
    with ADVENTURE_LOCK:
        ADVENTURE_STATE[mode] = st
        snap = {m: dict(v) for m, v in ADVENTURE_STATE.items()}
    try:
        tmp = ADVENTURE_STATE_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(snap, f, indent=1)
        os.replace(tmp, ADVENTURE_STATE_FILE)
    except OSError as e:
        log(f"adventure state not saved: {e!r}")
    log(f"adventures ({mode}): " + (", ".join(f"{k} {v['state']} part {v['part']}" for k, v in st.items()) or "none"))
    return 200, {"ok": True, "started": AD.started(st)}


def observe(data):
    """POST /observe from watch.js: note the table's state, hand each event to its mode's DM."""
    now = time.time()
    TABLE["seen"] = now
    st = data.get("state") or {}
    if "paused" in st:
        TABLE["paused"] = bool(st["paused"])
    if st.get("scene"):
        TABLE["scene"] = str(st["scene"])[:120]      # the active scene, for findings
    m = RF.post_mode(st)
    if m:
        TABLE["mode"] = m                            # whose nudges and alerts may fire (DM.tick)
    if "combat" in st:
        TABLE["combat"] = bool(st["combat"])
    if st.get("date") and m:
        TABLE.setdefault("dates", {})[m] = str(st["date"])[:60]   # the game date, for notes (notes.py)
    if "views" in st:
        TABLE["views"] = st["views"]                 # each PC's "In view" block on the active scene (scene.py)
    try:
        for mode, seam in TABLEWATCH.update(st, now):  # a scene change, a fight ending, game time passing
            for name, d in DMS.items():
                if mode in ("all", name):
                    d.seams[seam] = now
                if mode == name or (mode == "all" and name == TABLE.get("mode")):
                    d.scene_watch.seam(seam, now)   # the scene before is owed its summary (#114)
                if seam == "scene change" and name == TABLE.get("mode") and SC.new_place(TABLE.get("scene")):
                    place = TABLE["scene"]
                    if d.story_at >= float(st.get("sceneAt") or now):
                        d.told_place = place    # the DM's own `open`, told in the reply that made it, which went
                    elif place != d.told_place:  # out before watch.js posted the switch
                        d.mark_scene(SC.NEW_MAP.format(scene=place), place)   # the players are somewhere new
    except Exception as e:
        log(f"table watch error: {e!r}")
    accepted = []
    for ev in data.get("events") or []:
        if not isinstance(ev, dict):
            continue
        if ev.get("kind") == "pause":
            TABLE["paused"] = bool(ev.get("paused"))
        m = ev.get("mode")
        targets = list(DMS) if m == "all" else [m if m in DMS else "campaign"]
        for t in targets:
            accepted += DMS[t].observe([ev], now)
    return [a for a in dict.fromkeys(accepted) if a]


def alert_loop():
    """Twice a second, let each mode's DM queue an alert or quiet-table turn when one is due."""
    while True:
        time.sleep(0.5)
        try:
            c = cfg()
            rc = RF.load_config(REFRESH_CONFIG)
            now = time.time()
            for d in list(DMS.values()):
                d.tick(now, c, rc)
            if ROLL_DESK is not None:
                ROLL_DESK.idle(now)                # a warm roll desk with nothing to tell for ten minutes is let go
        except Exception as e:
            log(f"alert loop error: {e!r}")
            time.sleep(5)


def scribe_step(now, c, hc=None):
    """One step of the scribe's worker: notes passes and rollups while the local model is ready, and its idle stop
    (rollup first). With the local model not ready for standin_after_seconds (and both switches on), the table hand
    keeps the notes at the same pace, and the same idle rule (no game for idle_stop_minutes) runs the final pass
    and the rollup through it, once per lull. It hands back the moment the local model is ready."""
    modes = [m for m in c["scribe_modes"] if m in DMS] if c["scribe"] else []
    ready = ENGINE.ready() and now >= STANDIN["hold_local_until"]
    if ready:
        STANDIN["down_since"] = None
    elif STANDIN["down_since"] is None:
        STANDIN["down_since"] = now
    if ENGINE.idle_due():
        if ready:
            for m in modes:
                SCRIBE.work(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"], final=True)
        ENGINE.stop(f"no game for {c['idle_stop_minutes']} minutes")
        return "stop"
    if ready:
        for m in modes:
            SCRIBE.work(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"])
        return "local"
    if not (modes and HAND is not None and TH.standin_due(hc or HAND.cfg(), c, STANDIN["down_since"], now)):
        return None
    if now < STANDIN.get("retry_after", 0):
        return None                                   # the last stand-in pass got no answer: a minute's rest
    idle = now - (ENGINE.last_use or 0) > c["idle_stop_minutes"] * 60
    did = None
    for m in modes:
        if idle:
            if m in STANDIN["final_done"]:
                continue
            items, _, p = SCRIBE.pending(m)
            if not any(items[p:]) and not SCRIBE.rollups_due(m, include_latest=True):
                STANDIN["final_done"].add(m)
                continue
            what = {"final": True}
        elif DMS[m].live():
            STANDIN["final_done"].discard(m)
            if not SCRIBE.due(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"]) and not SCRIBE.rollups_due(m):
                continue
            what = {}
        else:
            continue
        STANDIN["on"], STANDIN["mode"] = True, m
        try:
            if SCRIBE.work(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"], **what):
                if what:
                    STANDIN["final_done"].add(m)          # the night's last notes and its rollup: once per lull
            else:
                STANDIN["retry_after"] = now + 60
            did = "standin"
        finally:
            STANDIN["on"] = False
    return did


def scribe_loop():
    """The scribe's one worker (scribe_step every 5 s). Never more than one model call at a time; the chat screen
    has priority."""
    while True:
        time.sleep(5)
        try:
            scribe_step(time.time(), lcfg())
        except Exception as e:
            log(f"scribe loop error: {e!r}")
            time.sleep(30)


def peer_gone(sock):
    """The asker closed its connection (a held GET /chores from a page that was reloaded or closed). While a request
    waits for its answer the asker sends nothing more, so a socket that reads at all has reached its end."""
    try:
        r, _, _ = select.select([sock], [], [], 0)
        return bool(r) and sock.recv(1, socket.MSG_PEEK) == b""
    except (OSError, ValueError):
        return True


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, obj=None):
        body = json.dumps(obj or {}).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_html(self, text):
        body = text.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _events(self):
        """GET /events: one open connection per Gamemaster window, server-sent events (events.py). A browser
        delivers them to a covered or minimised window at once."""
        try:
            after = int(self.headers.get("Last-Event-ID") or "")
        except ValueError:
            after = None
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.end_headers()
        self.close_connection = True

        def write(b):
            self.wfile.write(b)
            self.wfile.flush()
        EV.stream(HUB, write, after=after)

    def do_OPTIONS(self):
        self._send(204)

    def do_GET(self):
        if self.path.startswith("/events"):
            return self._events()
        if self.path.startswith("/state"):
            q = parse_qs(urlparse(self.path).query)
            try:
                since = int(q.get("since", ["0"])[0])
            except ValueError:
                since = 0
            return self._send(200, dm_for(q.get("mode", ["campaign"])[0]).snapshot(since))
        q = parse_qs(urlparse(self.path).query)
        if self.path.startswith("/tutorial"):
            return self._send(200, tutorial_op({"op": "status"}))
        if self.path.startswith("/sandbox-check-page"):
            return self._send_html(SCK.page(LOGDIR))
        if self.path.startswith("/sandbox-check"):
            with dm_for("campaign").lock:
                history = list(dm_for("campaign").state["history"][-200:])
            return self._send(200, SCK.status(history, LOGDIR))
        if self.path.startswith("/part"):
            return self._send(200, part_get(q))
        if self.path.startswith("/quirks"):       # a card, for the DM Helper's quirks action (quirks.py, #96)
            return self._send(200, QK.card_info(_card_paths("tutorial" if q.get("mode", [""])[0] == "tutorial" else "campaign"),
                                                q.get("card", [""])[0]))
        if self.path.startswith("/nemeses"):
            return self._send(200, nemeses_get(q.get("mode", ["campaign"])[0], q.get("text", [None])[0]))
        if self.path.startswith("/rolled"):
            return self._send(200, rolled_get(q.get("mode", ["campaign"])[0], q.get("card", [""])[0]))
        if self.path.startswith("/adventures"):
            return self._send(200, adventures_get(q.get("mode", ["campaign"])[0], q.get("scene", [None])[0]))
        if self.path.startswith("/world"):         # world cards and scene summaries (world_cards.py, #114)
            return self._send(200, world_get(q.get("mode", ["campaign"])[0]))
        if self.path.startswith("/handouts"):
            return self._send(200, {"handouts": list_handouts(q.get("mode", [None])[0])})
        if self.path.startswith("/whispers"):
            return self._send(200, {"whispers": list_whispers()})
        if self.path.startswith("/known"):         # the players' "What we know" journal (#114 Build 2)
            return self._send(200, known_get(q.get("mode", ["campaign"])[0]))
        if self.path.startswith("/tone"):          # the Tone line (#114 Build 2): GM windows on the PC only
            return self._send(200, tone_get(q.get("mode", ["campaign"])[0]))
        if self.path.startswith("/people"):
            folder = SANDBOX_NPC_DIR if q.get("mode", ["campaign"])[0] == "tutorial" else NPC_DIR
            return self._send(200, N.people(N.load(folder, log)))
        if self.path.startswith("/recurring"):     # the living cards with a sheet: who heals on the calendar (#94)
            folder = SANDBOX_NPC_DIR if q.get("mode", ["campaign"])[0] == "tutorial" else NPC_DIR
            return self._send(200, N.recurring(N.load(folder, log)))
        if self.path.startswith("/looks"):
            folder = SANDBOX_NPC_DIR if q.get("mode", ["campaign"])[0] == "tutorial" else NPC_DIR
            return self._send(200, N.looks(N.load_cached(folder, log)))
        if self.path.startswith("/rules-out"):
            return self._send(200, {"answers": CLERK.pending() if CLERK else []})
        if self.path.startswith("/rules-quick"):   # the rules button's one-click questions (#109)
            return self._send(200, CLERK.quick() if CLERK else {"questions": []})
        if self.path.startswith("/roster"):        # what npc.js last posted, nothing handed (the PC step's test, #24)
            return self._send(200, dm_for(q.get("mode", ["campaign"])[0]).roster.peek())
        if self.path.startswith("/health"):
            return self._send(200, health())
        if self.path.startswith("/refresh"):
            return self._send(200, dm_for(q.get("mode", ["campaign"])[0]).refresh_status())
        if self.path.startswith("/chores"):
            # ?wait=N: held until a chore comes (N s at most): hand.js asks again at once, so a background window,
            # whose timers the browser slows, still gets a chore the moment it comes
            try:
                wait = float(q.get("wait", ["0"])[0])
            except ValueError:
                wait = 0
            got = CHORES.take(q.get("mode", [None])[0], wait=wait, who=q.get("who", [None])[0],
                              alive=lambda: not peer_gone(self.connection))
            if not got and wait > 0 and peer_gone(self.connection):
                return                                  # the page that asked has gone: nobody to answer
            return self._send(200, {"chores": got, "waited": wait > 0})
        if self.path.startswith("/gate"):
            return self._send(200, gate_status())
        if self.path.startswith("/rolldesk"):
            return self._send(200, roll_status())
        if self.path.startswith("/blows"):
            return self._send(200, blows_status())
        if self.path.startswith("/fight"):
            return self._send(200, dm_for(q.get("mode", ["campaign"])[0]).desk_status())
        if self.path.startswith("/gather"):
            return self._send(200, dm_for(q.get("mode", ["campaign"])[0]).gather_status())
        if self.path.startswith("/hand"):
            return self._send(200, hand_status())
        if self.path.startswith("/practice-page"):
            return self._send_html(practice_page())
        if self.path.startswith("/practice"):
            return self._send(200, practice_op({"op": "status"}))
        if self.path.startswith("/tastes"):         # Check Malus: counts and the last read, never a note's text
            return self._send(200, tastes_status())
        if self.path.startswith("/do"):
            return self._send(200, do_status())
        if self.path.startswith("/awards"):          # the card's rows (awards.py, #97): only on the PC itself
            return self._send(200, dm_for(q.get("mode", ["campaign"])[0]).awards_op({"op": "view"}))
        self._send(404)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            data = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            data = {}
        if self.path == "/observe":
            return self._send(200, {"ok": True, "accepted": observe(data)})
        if self.path == "/digest":
            # a look at the digest the next prompt would carry, without using it up (for tests);
            # "clear": true drops what is held (test events must not reach the DM)
            d = dm_for(data.get("mode", "campaign"))
            with d.ev_lock:
                evs = list(d.events)
                if data.get("clear"):
                    d.events = []
            return self._send(200, {"digest": W.render_digest(evs, cfg()["digest_max_lines"]), "events": len(evs),
                                    "alerts": [l for _, l in d.sched.pending]})   # the alert lines waiting for the DM (#82's test)
        if self.path == "/local":
            on = bool(data.get("on"))
            c = L.set_config(LOCAL_CONFIG, enabled=on)
            if not on:
                ENGINE.stop("switched off")
            else:
                wake_local()
            log(f"scribe (local model) switched {'on' if on else 'off'}")
            return self._send(200, {"ok": True, "scribe_on": c["enabled"], "local": ENGINE.status()})
        if self.path == "/rules":
            if CLERK is None:
                return self._send(503, {"ok": False, "error": "the rules clerk isn't running"})
            return self._send(200, CLERK.ask(data.get("text", ""), data.get("user_id"), data.get("user")))
        if self.path == "/rules-delivered":
            if CLERK is not None:
                CLERK.delivered([str(i) for i in data.get("ids") or []])
            return self._send(200, {"ok": True})
        if self.path == "/bug":
            # any mode; never a DM turn. The panel's relay names the reporter from the socket sender.
            text = str(data.get("text") or "").strip()
            if not text:
                return self._send(400, {"ok": False, "error": "say what went wrong after /bug"})
            n = add_finding("bug report", text, who=str(data.get("user") or ""), pc=str(data.get("pc") or ""),
                            mode=data.get("mode", "campaign"), scene=data.get("scene"))
            return self._send(200, {"ok": True, "n": n})
        if self.path == "/sandbox-reset":
            return self._send(200, sandbox_reset(data.get("set")))
        if self.path == "/tutorial":               # the guided tutorial's run (issue #101, tutorial_run.py)
            return self._send(200, tutorial_op(data))
        if self.path == "/practice":               # practice nights (#100): the button, the macro and windows.mjs, on the PC only
            return self._send(200, practice_op(data))
        if self.path == "/sandbox-check":
            return self._send(200, sandbox_check_op(data))
        if self.path == "/chores-done":
            for chore, answer in CHORES.done(data.get("results") if isinstance(data.get("results"), list) else []):
                _append(HAND_LOG, f"{chore['mode']} chore {chore['kind']} {json.dumps(chore['args'])}: {' '.join(answer.split())[:300]}")
                if chore["kind"] == "meet" and answer:   # a name said at the table: code sets the card lines (notes.py)
                    d = dm_for(chore["mode"])
                    said = d._meet_card(answer)
                    if said:
                        with d.lock:
                            d.do_facts.append(f'- The helper made "{(chore.get("args") or {}).get("who")}" known: {said}.')
                if (chore.get("args") or {}).get("gid"):  # the gatekeeper's post or request (gate.py): tell the DM, or pass it on
                    dm_for(chore["mode"]).gate_done(chore, answer)
            return self._send(200, {"ok": True})
        if self.path == "/hand-state":
            m = "tutorial" if data.get("mode") == "tutorial" else "campaign"
            toks = [{"id": str(t.get("id") or ""), "name": str(t.get("name") or "")[:80]}
                    for t in (data.get("tokens") if isinstance(data.get("tokens"), list) else [])[:60] if isinstance(t, dict)]
            # the logins (gate.py): who plays which PC, and which are the table's own (GM logins and the players of
            # the PC played from the GM window)
            users = [{"id": str(u.get("id") or ""), "name": str(u.get("name") or "")[:60],
                      "pc": (str(u.get("pc") or "")[:60] or None), "owner": u.get("owner") is True,
                      **({"active": u["active"] is True} if "active" in u else {}),    # logged in (gather.py's table)
                      **({"gm": True} if u.get("gm") is True else {})}
                     for u in (data.get("users") if isinstance(data.get("users"), list) else [])[:30] if isinstance(u, dict)]
            HAND_STATE[m] = {"t": time.time(), "scene": str(data.get("scene") or "")[:120], "tokens": toks,
                             "score": data.get("score") if isinstance(data.get("score"), dict) else {},
                             "users": users, "turn": (str(data.get("turn") or "")[:60] or None)}
            HAND_SEEN["t"] = time.time()
            if GATE is not None and any(G.mode_of(HAND.cfg(), md) != "off" for md in ("tutorial", "campaign")):
                GATE.wake()                             # the table GM's window is open: warm the gate up
            return self._send(200, {"ok": True})
        if self.path == "/gate":
            if data.get("set") is not None:
                return self._send(200, gate_hold(data.get("mode"), str(data.get("set")), data.get("seconds", 300)))
            return self._send(200, gate_kill() if data.get("kill") else gate_status())
        if self.path == "/part-test":              # the PC step's test of the helpers' look-ups (#89 Build 2)
            return self._send(200, part_test(data))
        if self.path == "/quirks":                 # the helper will not roll this card after all (quirks.py, #96)
            paths = _card_paths("tutorial" if data.get("mode") == "tutorial" else "campaign")
            return self._send(200, {"ok": True, "cleared": bool(data.get("clear")) and QK.clear_owed(paths, str(data.get("card") or ""))})
        if self.path == "/nemeses":                # the DM Helper's nemesis action (nemeses.py, issue #98)
            code, body = nemeses_post(data)
            return self._send(code, body)
        if self.path == "/rolled":                 # what code rolled goes on the card (rolled.py, #96 and #98)
            return self._send(200, rolled_post(data))
        if self.path == "/world-peek":             # the world card block a line would bring (the PC test, #114)
            return self._send(200, world_peek(data))
        if self.path == "/meaning":                # matching by meaning held off for a while (the PC test, Build 3)
            return self._send(200, meaning_post(data))
        if self.path == "/tone":                   # the Tone line (tone.py, #114 Build 2): never over the relay
            return self._send(200, tone_post(data))
        if self.path == "/adventures":             # the DM Helper's adventure action (adventures.py, issue #55)
            code, body = adventures_post(data)
            return self._send(code, body)
        if self.path == "/roster":                 # npc.js on the table GM's window (issue #24, roster.py)
            d = dm_for(data.get("mode", "campaign"))
            ok = d.roster.post(data.get("scene"), data.get("sceneName"), data.get("entries"), data.get("stateless"),
                               bool(data.get("full")))
            return self._send(200 if ok else 400, {"ok": ok})
        if self.path == "/do":
            d = dm_for(data.get("mode", "campaign"))
            if data.get("set") is not None:
                return self._send(200, do_hold(d.mode, data.get("set"), data.get("seconds", 300)))
            if data.get("state"):                   # the table's state now, as a prompt would get it (the PC test)
                return self._send(200, {"ok": True, "block": d._fetch_state("asked by POST /do")})
            if isinstance(data.get("text"), str):    # notes for the records: a piece of reply with its blocks (notes.py)
                blocks = NT.take(data["text"])[1]
                if not blocks:
                    return self._send(400, {"ok": False, "why": "text has no [note], [card] or [handout] block"})
                kind = "player" if data.get("route") else "test"
                return self._send(200, {"ok": True, "results": d.run_notes(blocks, by="dm", kind=kind)})
            lines = [str(x) for x in (data.get("lines") if isinstance(data.get("lines"), list) else [])][:20]
            if not lines:
                return self._send(400, {"ok": False, "why": "lines is a list of \"> Do: ...\" lines"})
            lines = [x if DL.LINE.match(x.strip()) or DL.STATE_LINE.match(x.strip()) else "> Do: " + x for x in lines]
            # route: the results go to the DM as if it had written the lines (the PC test's fix turn); else back here
            kind = "player" if data.get("route") else "test"
            return self._send(200, {"ok": True, "results": d.run_lines(lines, by="dm", kind=kind, wait=True)})
        if self.path == "/round-end":
            return self._send(*round_end_line(data))
        if self.path == "/handout-line":
            return self._send(*handout_line(data))
        if self.path == "/handout-move":
            return self._send(*handout_move(data))
        if self.path == "/handout-read":
            return self._send(*handout_read(data))
        if self.path == "/handout-voice":
            return self._send(*handout_voice(data))
        if self.path == "/hand-test":
            try:
                hold = None if data.get("hold_local") is None else float(data["hold_local"])
            except (TypeError, ValueError):
                return self._send(400, {"ok": False, "why": "hold_local is seconds"})
            return self._send(200, hand_test(data.get("mode", "campaign"), hold_local=hold))
        if self.path == "/looks-report":
            chk = LOOKS.get("tutorial" if data.get("mode") == "tutorial" else "campaign")
            chk.report(data.get("tokens") if isinstance(data.get("tokens"), list) else [])
            return self._send(200, {"ok": True})
        if self.path == "/health-report":
            if isinstance(data.get("health"), dict):
                HEALTH["health"], HEALTH["t"] = data["health"], time.time()
            return self._send(200, {"ok": True})
        if self.path == "/alerts":
            c = set_cfg(alerts_on=bool(data.get("on")))
            log(f"alerts switched {'on' if c['alerts_on'] else 'off'}")
            return self._send(200, {"ok": True, "alerts_on": c["alerts_on"]})
        if self.path == "/rolldesk":
            if data.get("kill") or data.get("mode") is not None:
                return self._send(200, roll_hold(data))
            return self._send(200, roll_status())
        if self.path == "/blows":
            return self._send(200, blows_hold(data) if data.get("mode") is not None else blows_status())
        dmi = dm_for(data.get("mode", "campaign"))
        if self.path == "/ready":
            return self._send(200, dmi.ready_op(data))
        if self.path == "/tastes":
            return self._send(200, dmi.tastes_op(data))
        if self.path == "/awards":                  # XP by the book (awards.py, #97): never over the players' relay
            return self._send(200, dmi.awards_op(data))
        if self.path == "/opening":
            return self._send(200, dmi.opening_op(data))
        if self.path == "/refresh":
            return self._send(200, dmi.ask_refresh(data.get("keep")))
        if self.path == "/typing":
            return self._send(200, dmi.typing_signal(data))
        if self.path == "/gather":
            if data.get("set") is not None:
                return self._send(200, gather_hold(data.get("mode"), data.get("set"), data.get("seconds", 600)))
            return self._send(200, dmi.gather_status())
        if self.path == "/fight":
            if data.get("set") is not None:
                return self._send(200, fight_hold(data.get("mode"), str(data.get("set")), data.get("seconds", 600)))
            if data.get("kill"):                 # the PC test: the desk's process ends mid-fight, the DM takes it back
                desk = dmi.desk
                if desk is None:
                    return self._send(200, {"ok": False, "error": "no fight desk is running in this mode"})
                dmi._desk_kill(desk)
                log(f"fight desk ({dmi.mode}): killed (POST /fight)")
                return self._send(200, {"ok": True, "killed": desk.id})
            return self._send(200, dmi.desk_status())
        if self.path == "/say":
            did = dmi.say(data.get("text", ""), data.get("kind", "player"), who=data.get("from"),
                    pc=data.get("pc"), in_log=bool(data.get("in_log")),
                    chat=data.get("chat"), author=data.get("author"), user_id=data.get("user_id"),
                    machine=bool(data.get("machine")), speaker=data.get("speaker"), view=data.get("view"),
                    private=bool(data.get("private")),
                    blow=data.get("blow") if isinstance(data.get("blow"), dict) else None, stop=data.get("stop"),
                    roll={k: data.get(k) for k in RD.FIELDS} if data.get("kind") == "roll" and data.get("src") else None)
            if did:
                return self._send(200, {"ok": True, "blow": did})
        elif self.path == "/whisper-status":
            write_whisper_status(data.get("status") or {}, set(data.get("done") or []))
        elif self.path == "/new":
            dmi.new_session()
        elif self.path == "/handout-status":
            if isinstance(data.get("unreadable"), dict):
                note_unreadable(data["unreadable"])
            write_handout_status(data.get("status") or {}, data.get("where") if isinstance(data.get("where"), dict) else None)
        elif self.path == "/stop-voice":
            voice.stop_speaking()
            for d in list(DMS.values()):
                d.opening_hush()                    # Hush stops the opening's clip too: its theme fades
        else:
            return self._send(404)
        self._send(200, {"ok": True})


def main():
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        log("bridge already running")
        return
    global ENGINE, SCRIBE, NPCS, NPCS_SANDBOX, CLERK, HAND, GATE, ROLL_DESK, SPOT_LIVE, MEANING
    SPOT_LIVE = True                              # the real bridge: the spotlight's sheets are kept (spotlight.py)
    TONE.path = TONE_FILE                         # the real bridge: Dustin's Tone line (tone.py, #114 Build 2)
    lcfg()                                        # writes local-config.json with the defaults if it's new
    ENGINE = L.Engine(LOCAL_CONFIG, log=log)      # adopts a model server an earlier bridge started
    HAND = TH.Hand(HAND_CONFIG, usage_log=USAGE_LOG, hand_log=HAND_LOG, log=log, on_cap=hand_capped)
    HAND.cfg()                                    # writes hand-config.json with the defaults if it's new
    GATE = G.Gate(system=gate_system, usage_log=USAGE_LOG, log=lambda m: (log(m), _append(HAND_LOG, m)),
                  per_hour=lambda: G.config(HAND.cfg() if HAND else {})["per_hour"])
    SCRIBE = S.Scribe(SCRIBE_DIR, call=scribe_model, log=log,   # the local model, or the table hand standing in
                      scenes=lambda mode, date: WC.read_scenes(WC.scene_file(scene_folder(mode), date)))
    NPCS = N.Recall(NPC_DIR, log=log)
    NPCS_SANDBOX = N.Recall(SANDBOX_NPC_DIR, log=log)
    adventures_load_state()                       # which adventures are started, as the DM Helper last said
    nemeses_load_state()                          # the living nemeses' lines, as the DM Helper last said
    CLERK = R.Clerk(RULES_STORE, log=lambda m: _append(RULES_LOG, m), table_rules_src=TABLE_RULES, gaps=RULES_GAPS)
    ROLL_DESK = RD.Desk(system=roll_system, log=lambda m: (log(m), RD.log_line(ROLL_LOG, {"note": m})),
                        per_hour=lambda: RD.load_config(ROLL_CONFIG)["per_hour"])
    roll_build()                                  # the roll desk's instructions, cut from the guide (its start-up check)
    DMS["campaign"] = DM("campaign")
    DMS["tutorial"] = DM("tutorial")
    cfg()                                         # writes watch-config.json with the defaults if it's new
    RF.load_config(REFRESH_CONFIG)                # and refresh-config.json
    fight_build()                                 # the fight desk's guide, cut from the DM's (its start-up check)
    MEANING = MN.Host(DM_DIR, WORLD_CONFIG, MEANING_CACHE, WC.load, N.load, cards_now=meaning_all_cards, log=log)
    MEANING.start()                               # matching by meaning (#114 Build 3): the model loads in the background
    threading.Thread(target=alert_loop, daemon=True).start()
    threading.Thread(target=scribe_loop, daemon=True).start()
    threading.Thread(target=tastes_loop, daemon=True).start()   # the night's read of what each player enjoys (#77)
    log(f"bridge listening on {PORT}, claude = {claude_exe()}")
    srv.serve_forever()


if __name__ == "__main__":
    main()
