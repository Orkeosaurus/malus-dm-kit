"""Every address the panel, the players' windows and the PC tests ask: the web server's own part.

A part of bridge.py, which holds the map and the rules of the parts.

Only the game's own pages (Foundry on this PC) and programs on this PC are answered; any other web page gets 403 before
anything runs (origins.py, `Handler._allowed`; brief game-night-safety.md).

The panel talks to http://127.0.0.1:30777:
  GET  /state        history, busy flag, status line; "stopAt": when a player last asked to stop or the DM called a break
                     (the fight engine drops what is left of a reply begun before it: rehearsal-fixes.md, part 7)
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
  GET  /speech       ?mode=  how each people and trade talks (speech.py, #206): the switch, the entries on file, who
                     the table's window listed, what the DM's conversation was handed. POST {set: "on"|"off"|"config",
                     seconds, mode}: the PC test's own switch, an hour at most
  GET  /awards       ?mode=  XP by the book (awards.py, issue #97): the proposal waiting on Dustin's card, and the gate
  POST /awards       {mode, op: "approve", rev, rows: [{id, amount?, struck?}], user_id, user, test?} from the game's
                     owner on the PC itself, by the login's id (owners.py; never over the players' relay, never the
                     Claude login): the kept rows run as Do lines and the DM hears what was given, changed and struck
                     (test: not told); "later" logs; "aside" (sandbox only) moves the proposal file aside. Log:
                     logs\\awards.log
  GET  /handouts     the DM's player handouts (handouts/*.json), images copied into the world
  POST /handout-line    {mode, text, whisper?} the PC test (issue #28): handout lines carried out as a DM reply's are
  POST /handout-move    {id, op: show|give, by, to, player, party} a player's Show to... / Give to... (issue #28 Build 2)
  POST /handout-read    {id, pc, player} a player opened a paper pinned on a map (issue #28 Build 3)
  POST /handout-letter  {op: write|send, pc, player, ...} a player's own letter, and its Send (slow mail, #183)
  POST /handout-mail    {op: look|sent|opened, mode, id, ...} a paper that travels, from the DM Helper's mail (#183)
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
  POST /round-end    {mode, text, now?, private?}  the round end's line from round-end.js (issue #75): it rides on the DM's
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

The DM stops (2026-12-26, brief project-files/briefs/dm-stopped.md, issue #137; dm_stopped.py, bridge_stopped.py): a turn
of the DM's that ends with no answer leaves a history entry of role "error" with "stop": {kind, until, say}; one with a
"clip" is for the table's chat (malus-narrator/dm-stopped.js posts it, once). logs\\claude-plan.log: a line when a share moves.
  GET  /state         "stopped": {kind, until, strip} until a turn is answered ({when} in the words: the reader's own time)
  GET  /claude-plan   {plan: {t, windows: [{window, name, used, resets, warn}], out} or null}: how much of the Claude plan is
                      used, as Claude Code last said with an answer (Check Malus)
  POST /dm-stopped    {mode: tutorial, fail: limit|signin|servers|offline|timeout|died|start|other, back_in?}  the PC test: the
                      sandbox DM's turns fail that way for ten minutes, with no call; fail null ends it. Never over the relay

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
  GET  /reading         ?mode=  the start-of-session reading counted by part against its 60,000 characters
                        (reading.py; campaign memory, ticket #8): state "ok" or "warn", "over" names the parts
  POST /meaning         {hold: true | false}  matching by meaning held off for now, in memory (the PC test); never
                        over the relay. Its settings and switch: world-config.json
  GET  /tone            ?mode=  the mode's Tone line ({text, since, by} or null) and whether the last story, start-up,
                        handover and fight desk prompts carried it (tone.py, #114 B2)
  POST /tone            {mode, text | clear: true, user_id, user}  set or clear it, from the game's owner on the PC,
                        by the login's id (owners.py; never over the relay, never the Claude login): every story
                        prompt then ends with it
  POST /rules           {text, user_id, user}  a question for the rules clerk (rules_clerk.py);
                        returns {ok, id}. The DM is not told and spends no turn.
  GET  /rules-out       answers waiting for delivery;  POST /rules-delivered {ids: [...]}
  GET  /rules-quick     {questions: [{key, label, question, answer, made}]}: the one-click questions of the rules
                        button (#109), each answer only while its stamp matches (rules_clerk.py); a look also queues
                        the stale ones. Questions the books couldn't answer go in rules-gaps.jsonl, no names.
  POST /health-report   {health: {...}}  from health.js on the table GM's client (every 20 s)
  GET  /health          {table_seen_seconds, health, health_seconds, dm: {busy, last_reply_seconds}}
                        for the pre-session check (check_malus.py). No turn, no model.
  GET  /awake           {held, why: ["players" | "practice"], trouble}: is the PC kept from sleeping (awake.py)
  GET  /login-watch     {table_heard_ago, starts, last_start_ago, waiting, held, trouble}: the hidden login kept in when no
                        window is the table (login_watch.py, #168);  POST {hold: true | false} the PC test's hold, in memory;
                        POST {starting: true} from claude-login.mjs: it is bringing the login in now, so leave it to it
  POST /seat-test       {owners: [login ids], seconds} | {line: health|story|dm, text}: the PC test of the owner's seat, in
                        memory only, the lines in the sandbox's history (bridge_seat.py seat_test)
  GET  /state           ?table=combat|fight|ooc  the table's window reading the DM's replies on: with no since, from where
                        the table last read, and "left" says where that was (bridge_seat.py table_replies)
  GET  /state           also "owners": the login ids listed as the table's own, and "table_login": the red line for the
                        owner's window when the hidden login could not be brought back, or null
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

The Rule Zero check (2026-12-23, brief project-files/briefs/rule-zero-check.md, issue #127; rule_zero.py, bridge_rule_zero.py):
what the DM, the fight desk and the roll desk write is read by warm Haikus before the table sees it, and a sentence (or the
part of it) that speaks, acts, moves, thinks or chooses for a player character is cut. The DM hears of it on its next
prompt; a reply of which nothing is left is written again, once. No answer within 2.5 s: it goes out as written.
hand-config.json "rule_zero": off | watch (read beside the reply, only logged) | cut, per mode. logs\\rule-zero.log holds
one line a read, with the words: no page shows them.
  GET  /rule-zero     its switches, whether it is warm, tonight's counts: read, cut, not read
  POST /rule-zero     the PC test: {mode, set: off|watch|cut, seconds, limit?} its own switch for a while, with its own time
                      limit; {kill: true} ends the warm processes; {mode: tutorial, plant: "<a reply>"} shows that reply in
                      the sandbox by the DM's road, while the test's switch is held
  POST /hand-state    users also carry species and career ("the dwarf" is Gundrik)
  POST /hand-state    dark: [{pc, user, value, max, cause, off, owed, open}], the PCs with Corruption whose players are in
                      (dark_voice.py, #187): a line on a player's prompt says when something may whisper to one
  POST /dark-voice    {mode, op: "answer", pc, act, state: taken | refused, value, max}  from dark-voice.js: a player answered a
                      bargain, the DM's next prompt says so. op "state" -> {session, rows, told, calm}: this session's count,
                      the PCs as last reported. For the PC test, in the sandbox only: op "ask" {pc}, "shift" {minutes}, "reset"
  POST /hand-state    fight: {round, turn, pc, next, nextPC}, Foundry's tracker, or null (tracker.py, #141): the line on
                      every prompt in a fight, and the player a silent fight waits for

Old facts (2027-01, brief project-files/briefs/old-facts-check.md, issue #177; old_records.py, old_facts.py, bridge_old_facts.py):
a player's question about an earlier session gets the record lines that speak of it on the DM's prompt, found by code; warm
Haikus then hold the DM's answer against the records, and a detail they do not bear sends it back to the DM once.
hand-config.json "old_facts": off | search (the lines alone) | on, per mode. logs\\old-facts.log holds one line a read, with the
words: no page shows them.
  GET  /old-facts     its switches, whether it is warm, tonight's counts: read, again, cut, not read
  POST /old-facts     the PC test: {mode, set: off|search|on, seconds, plant?} its own switch for a while; plant (the sandbox
                      only) is a sentence put to the end of the next answer that is read

The MAGI vote (2026-12-24, brief project-files/briefs/magi-vote.md, issue #113; magi_vote.py, bridge_vote.py): a big call
(a death the DM would choose, a ruling, one of five plot turns) goes to three minds: the DM's own pick (Casper), a one-shot
Haiku (Balthasar) and a one-shot Opus (Melchior's seat), 15 s at most. Two of three win and bind the DM. A death or a ruling
puts one `> MAGI, 2 to 1: ...` line on top of its next reply; a plot vote is told to the DM alone, and no page, report or log
line of the bridge quotes one. panel\\magi-config.json: off | watch (the DM's pick stands, the vote is only logged) | on, per
mode. logs\\magi-votes.jsonl holds every word of every vote.
  GET  /magi          its switches, the PC test's own, whether one runs, tonight's counts by kind
  POST /magi          the DM's call, from the DM Helper's `magi` action: {mode, kind, question, options, pick, why, ...}
                      (magi_vote.call has the fields) -> {ok, text: for the DM alone}, when the vote is over;
                      {mode, by: "code", foe, pc, standing, facts, stopped?}  a foe's blow on an unconscious player
                      character (malus-narrator/fight-finish.js) -> {ok, does: finish | leave | take | stopped | null, text};
                      {mode, by: "code", warned: ms}  no vote -> {ok, heard: has a player spoken since that warning?}
                      {mode, set: off|watch|on, seconds, limit?, minds?}  the PC test's own switch for a while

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
import json, select, socket, time
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse
import voice
import dark_voice as DV
import do_lines as DL
import events as EV
import gate as G
import local_model as L
import notes as NT
import npc_cards as N
import quirks as QK
import roll_desk as RD
import sandbox_check as SCK
import tracker as TR
import watch as W

import bridge as B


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

    _origin = None      # the game's origin, once _allowed() has let its request in

    def _allowed(self):
        """Only the game's own pages and programs on this PC are answered (origins.py). Anything else gets 403 before
        its body is read or anything runs, with no CORS header, and one line in logs\\refused-origins.log."""
        ok, got = B.ORIGINS.check(self.command, self.path, self.headers)
        if ok:
            self._origin = got
            return True
        self._origin = None
        B.origin_refused(f"{self.command} {self.path.split('?', 1)[0]}: {got}")
        self.close_connection = True          # its body, if it sent one, is never read
        body = b'{"ok": false, "error": "the bridge answers only the game on this PC"}'
        self.send_response(403)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        return False

    def _cors(self):
        if self._origin:
            self.send_header("Access-Control-Allow-Origin", self._origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Private-Network", "true")

    def _send(self, code, obj=None):
        body = json.dumps(obj or {}).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self._cors()
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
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
        self._cors()
        self.end_headers()
        self.close_connection = True

        def write(b):
            self.wfile.write(b)
            self.wfile.flush()
        EV.stream(B.HUB, write, after=after)

    def do_OPTIONS(self):
        if self._allowed():
            self._send(204)

    def do_GET(self):
        if not self._allowed():
            return
        if self.path.startswith("/events"):
            return self._events()
        if self.path.startswith("/state"):
            q = parse_qs(urlparse(self.path).query)
            try:
                since = int(q.get("since", ["0"])[0])
            except ValueError:
                since = 0
            dm, reader = B.dm_for(q.get("mode", ["campaign"])[0]), q.get("table", [""])[0]
            if reader in B.TABLE_READERS:                # the table's window reads the DM's replies on (#168)
                return self._send(200, B.table_replies(dm, reader, since if "since" in q else None))
            return self._send(200, dm.snapshot(since))
        q = parse_qs(urlparse(self.path).query)
        if self.path.startswith("/tutorial"):
            return self._send(200, B.tutorial_op({"op": "status"}))
        if self.path.startswith("/sandbox-check-page"):
            return self._send_html(SCK.page(B.LOGDIR))
        if self.path.startswith("/sandbox-check"):
            with B.dm_for("campaign").lock:
                history = list(B.dm_for("campaign").state["history"][-200:])
            return self._send(200, SCK.status(history, B.LOGDIR))
        if self.path.startswith("/part"):
            return self._send(200, B.part_get(q))
        if self.path.startswith("/quirks"):       # a card, for the DM Helper's quirks action (quirks.py, #96)
            return self._send(200, QK.card_info(B._card_paths("tutorial" if q.get("mode", [""])[0] == "tutorial" else "campaign"),
                                                q.get("card", [""])[0]))
        if self.path.startswith("/nemeses"):
            return self._send(200, B.nemeses_get(q.get("mode", ["campaign"])[0], q.get("text", [None])[0]))
        if self.path.startswith("/rolled"):
            return self._send(200, B.rolled_get(q.get("mode", ["campaign"])[0], q.get("card", [""])[0]))
        if self.path.startswith("/adventures"):
            return self._send(200, B.adventures_get(q.get("mode", ["campaign"])[0], q.get("scene", [None])[0]))
        if self.path.startswith("/reading"):       # the start-of-session reading, counted (reading.py)
            return self._send(200, B.reading_get(q.get("mode", ["campaign"])[0]))
        if self.path.startswith("/world"):         # world cards and scene summaries (world_cards.py, #114)
            return self._send(200, B.world_get(q.get("mode", ["campaign"])[0]))
        if self.path.startswith("/handouts"):
            return self._send(200, {"handouts": B.list_handouts(q.get("mode", [None])[0])})
        if self.path.startswith("/whispers"):
            return self._send(200, {"whispers": B.list_whispers()})
        if self.path.startswith("/known"):         # the players' "What we know" journal (#114 Build 2)
            return self._send(200, B.known_get(q.get("mode", ["campaign"])[0]))
        if self.path.startswith("/tone"):          # the Tone line (#114 Build 2): the owner's windows, on the PC only
            return self._send(200, B.tone_get(q.get("mode", ["campaign"])[0]))
        if self.path.startswith("/people"):
            folder = B.SANDBOX_NPC_DIR if q.get("mode", ["campaign"])[0] == "tutorial" else B.NPC_DIR
            return self._send(200, N.people(N.load(folder, B.log)))
        if self.path.startswith("/recurring"):     # the living cards with a sheet: who heals on the calendar (#94)
            folder = B.SANDBOX_NPC_DIR if q.get("mode", ["campaign"])[0] == "tutorial" else B.NPC_DIR
            return self._send(200, N.recurring(N.load(folder, B.log)))
        if self.path.startswith("/looks"):
            folder = B.SANDBOX_NPC_DIR if q.get("mode", ["campaign"])[0] == "tutorial" else B.NPC_DIR
            return self._send(200, N.looks(N.load_cached(folder, B.log)))
        if self.path.startswith("/rules-out"):
            return self._send(200, {"answers": B.CLERK.pending() if B.CLERK else []})
        if self.path.startswith("/rules-quick"):   # the rules button's one-click questions (#109)
            return self._send(200, B.CLERK.quick() if B.CLERK else {"questions": []})
        if self.path.startswith("/roster"):        # what npc.js last posted, nothing handed (the PC step's test, #24)
            return self._send(200, B.dm_for(q.get("mode", ["campaign"])[0]).roster.peek())
        if self.path.startswith("/health"):
            return self._send(200, B.health())
        if self.path.startswith("/awake"):
            return self._send(200, B.AWAKE.status())
        if self.path.startswith("/login-watch"):
            return self._send(200, B.LOGIN_WATCH.status())
        if self.path.startswith("/refresh"):
            return self._send(200, B.dm_for(q.get("mode", ["campaign"])[0]).refresh_status())
        if self.path.startswith("/chores"):
            # ?wait=N: held until a chore comes (N s at most): hand.js asks again at once, so a background window,
            # whose timers the browser slows, still gets a chore the moment it comes
            try:
                wait = float(q.get("wait", ["0"])[0])
            except ValueError:
                wait = 0
            got = B.CHORES.take(q.get("mode", [None])[0], wait=wait, who=q.get("who", [None])[0],
                              alive=lambda: not B.peer_gone(self.connection))
            if not got and wait > 0 and B.peer_gone(self.connection):
                return                                  # the page that asked has gone: nobody to answer
            return self._send(200, {"chores": got, "waited": wait > 0})
        if self.path.startswith("/gate"):
            return self._send(200, B.gate_status())
        if self.path.startswith("/rule-zero"):
            return self._send(200, B.rule_zero_status())
        if self.path.startswith("/old-facts"):
            return self._send(200, B.old_facts_status())
        if self.path.startswith("/speech"):        # how each people and trade talks (speech.py, #206): the PC test reads it
            return self._send(200, B.speech_status("tutorial" if "mode=tutorial" in self.path else "campaign"))
        if self.path.startswith("/magi"):
            return self._send(200, B.vote_status())
        if self.path.startswith("/rolldesk"):
            return self._send(200, B.roll_status())
        if self.path.startswith("/blows"):
            return self._send(200, B.blows_status())
        if self.path.startswith("/claude-plan"):   # how much of the Claude plan is used (dm_stopped.py, #137)
            return self._send(200, B.claude_plan())
        if self.path.startswith("/fight"):
            return self._send(200, B.dm_for(q.get("mode", ["campaign"])[0]).desk_status())
        if self.path.startswith("/gather"):
            return self._send(200, B.dm_for(q.get("mode", ["campaign"])[0]).gather_status())
        if self.path.startswith("/hand"):
            return self._send(200, B.hand_status())
        if self.path.startswith("/practice-page"):
            return self._send_html(B.practice_page())
        if self.path.startswith("/practice"):
            return self._send(200, B.practice_op({"op": "status"}))
        if self.path.startswith("/tastes"):         # Check Malus: counts and the last read, never a note's text
            return self._send(200, B.tastes_status())
        if self.path.startswith("/do"):
            return self._send(200, B.do_status())
        if self.path.startswith("/awards"):          # the card's rows (awards.py, #97): only on the PC itself
            return self._send(200, B.dm_for(q.get("mode", ["campaign"])[0]).awards_op({"op": "view"}))
        self._send(404)

    def do_POST(self):
        if not self._allowed():
            return
        n = int(self.headers.get("Content-Length") or 0)
        try:
            data = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            data = {}
        if self.path == "/observe":
            return self._send(200, {"ok": True, "accepted": B.observe(data)})
        if self.path == "/digest":
            # a look at the digest the next prompt would carry, without using it up (for tests);
            # "clear": true drops what is held (test events must not reach the DM)
            d = B.dm_for(data.get("mode", "campaign"))
            with d.ev_lock:
                evs = list(d.events)
                if data.get("clear"):
                    d.events = []
            return self._send(200, {"digest": W.render_digest(evs, B.cfg()["digest_max_lines"]), "events": len(evs),
                                    "alerts": [l for _, l in d.sched.pending]})   # the alert lines waiting for the DM (#82's test)
        if self.path == "/local":
            on = bool(data.get("on"))
            c = L.set_config(B.LOCAL_CONFIG, enabled=on)
            if not on:
                B.ENGINE.stop("switched off")
            else:
                B.wake_local()
            B.log(f"scribe (local model) switched {'on' if on else 'off'}")
            return self._send(200, {"ok": True, "scribe_on": c["enabled"], "local": B.ENGINE.status()})
        if self.path == "/rules":
            if B.CLERK is None:
                return self._send(503, {"ok": False, "error": "the rules clerk isn't running"})
            return self._send(200, B.CLERK.ask(data.get("text", ""), data.get("user_id"), data.get("user")))
        if self.path == "/rules-delivered":
            if B.CLERK is not None:
                B.CLERK.delivered([str(i) for i in data.get("ids") or []])
            return self._send(200, {"ok": True})
        if self.path == "/bug":
            # any mode; never a DM turn. The panel's relay names the reporter from the socket sender.
            text = str(data.get("text") or "").strip()
            if not text:
                return self._send(400, {"ok": False, "error": "say what went wrong after /bug"})
            n = B.add_finding("bug report", text, who=str(data.get("user") or ""), pc=str(data.get("pc") or ""),
                            mode=data.get("mode", "campaign"), scene=data.get("scene"))
            return self._send(200, {"ok": True, "n": n})
        if self.path == "/sandbox-reset":
            return self._send(200, B.sandbox_reset(data.get("set")))
        if self.path == "/tutorial":               # the guided tutorial's run (issue #101, tutorial_run.py)
            return self._send(200, B.tutorial_op(data))
        if self.path == "/seat-test":              # the owner's seat's PC test (#168): never over the relay
            return self._send(200, B.seat_test(data))
        if self.path == "/login-watch":            # memory only
            if data.get("starting") is True:       # claude-login.mjs, whoever ran it
                B.LOGIN_WATCH.coming()
            if "hold" in data:                     # the PC test's: nothing is started while it is on
                B.LOGIN_WATCH.hold(data["hold"] is True)
            return self._send(200, {"ok": True, **B.LOGIN_WATCH.status()})
        if self.path == "/practice":               # practice nights (#100): the button, the macro and windows.mjs, on the PC only
            return self._send(200, B.practice_op(data))
        if self.path == "/sandbox-check":
            return self._send(200, B.sandbox_check_op(data))
        if self.path == "/chores-done":
            for chore, answer in B.CHORES.done(data.get("results") if isinstance(data.get("results"), list) else []):
                B._append(B.HAND_LOG, f"{chore['mode']} chore {chore['kind']} {json.dumps(chore['args'])}: {' '.join(answer.split())[:300]}")
                if chore["kind"] == "meet" and answer:   # a name said at the table: code sets the card lines (notes.py)
                    d = B.dm_for(chore["mode"])
                    said = d._meet_card(answer)
                    if said:
                        with d.lock:
                            d.do_facts.append(f'- The helper made "{(chore.get("args") or {}).get("who")}" known: {said}.')
                if (chore.get("args") or {}).get("gid"):  # the gatekeeper's post or request (gate.py): tell the DM, or pass it on
                    B.dm_for(chore["mode"]).gate_done(chore, answer)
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
                      **({"gm": True} if u.get("gm") is True else {}),
                      **{k: str(u[k])[:60] for k in ("species", "career") if u.get(k)}}     # (the Rule Zero check)
                     for u in (data.get("users") if isinstance(data.get("users"), list) else [])[:30] if isinstance(u, dict)]
            B.HAND_STATE[m] = {"t": time.time(), "scene": str(data.get("scene") or "")[:120], "tokens": toks,
                             "score": data.get("score") if isinstance(data.get("score"), dict) else {},
                             "users": users, "turn": (str(data.get("turn") or "")[:60] or None),
                             "fight": TR.clean(data.get("fight")),      # Foundry's tracker (tracker.py, #141)
                             "dark": DV.clean(data.get("dark"))}        # the PCs with Corruption (dark_voice.py, #187)
            B.HAND_SEEN["t"] = time.time()
            if B.GATE is not None and any(G.mode_of(B.HAND.cfg(), md) != "off" for md in ("tutorial", "campaign")):
                B.GATE.wake()                             # the table GM's window is open: warm the gate up
            return self._send(200, {"ok": True})
        if self.path == "/gate":
            if data.get("set") is not None:
                return self._send(200, B.gate_hold(data.get("mode"), str(data.get("set")), data.get("seconds", 300)))
            return self._send(200, B.gate_kill() if data.get("kill") else B.gate_status())
        if self.path == "/rule-zero":              # the Rule Zero check's PC test (rule_zero.py, #127)
            if data.get("plant") is not None:
                return self._send(200, B.dm_for(data.get("mode", "campaign")).rule_zero_plant(data["plant"]))
            if data.get("set") is not None:
                return self._send(200, B.rule_zero_hold(data))
            return self._send(200, B.rule_zero_kill() if data.get("kill") else B.rule_zero_status())
        if self.path == "/speech":                 # the speech block's PC test (speech.py, #206): its own switch
            return self._send(200, B.speech_hold(data) if data.get("set") is not None else B.speech_status(data.get("mode", "campaign")))
        if self.path == "/old-facts":              # the old-facts check's PC test (old_facts.py, #177)
            return self._send(200, B.old_facts_hold(data) if data.get("set") is not None else B.old_facts_status())
        if self.path == "/magi":                   # a vote of the MAGI (magi_vote.py, #113); set: the PC test's own switch
            return self._send(200, B.vote_hold(data) if data.get("set") is not None else
                              B.dm_for(data.get("mode", "campaign")).magi_op(data))
        if self.path == "/part-test":              # the PC step's test of the helpers' look-ups (#89 Build 2)
            return self._send(200, B.part_test(data))
        if self.path == "/quirks":                 # the helper will not roll this card after all (quirks.py, #96)
            paths = B._card_paths("tutorial" if data.get("mode") == "tutorial" else "campaign")
            return self._send(200, {"ok": True, "cleared": bool(data.get("clear")) and QK.clear_owed(paths, str(data.get("card") or ""))})
        if self.path == "/nemeses":                # the DM Helper's nemesis action (nemeses.py, issue #98)
            code, body = B.nemeses_post(data)
            return self._send(code, body)
        if self.path == "/rolled":                 # what code rolled goes on the card (rolled.py, #96 and #98)
            return self._send(200, B.rolled_post(data))
        if self.path == "/world-peek":             # the world card block a line would bring (the PC test, #114)
            return self._send(200, B.world_peek(data))
        if self.path == "/meaning":                # matching by meaning held off for a while (the PC test, Build 3)
            return self._send(200, B.meaning_post(data))
        if self.path == "/tone":                   # the Tone line (tone.py, #114 Build 2): never over the relay
            return self._send(200, B.tone_post(data))
        if self.path == "/adventures":             # the DM Helper's adventure action (adventures.py, issue #55)
            code, body = B.adventures_post(data)
            return self._send(code, body)
        if self.path == "/roster":                 # npc.js on the table GM's window (issue #24, roster.py)
            d = B.dm_for(data.get("mode", "campaign"))
            ok = d.roster.post(data.get("scene"), data.get("sceneName"), data.get("entries"), data.get("stateless"),
                               bool(data.get("full")))
            return self._send(200 if ok else 400, {"ok": ok})
        if self.path == "/do":
            d = B.dm_for(data.get("mode", "campaign"))
            if data.get("set") is not None:
                return self._send(200, B.do_hold(d.mode, data.get("set"), data.get("seconds", 300)))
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
            return self._send(*B.round_end_line(data))
        if self.path == "/handout-line":
            return self._send(*B.handout_line(data))
        if self.path == "/handout-move":
            return self._send(*B.handout_move(data))
        if self.path == "/handout-read":
            return self._send(*B.handout_read(data))
        if self.path == "/handout-letter":
            return self._send(*B.handout_letter(data))
        if self.path == "/handout-mail":
            return self._send(*B.handout_mail(data))
        if self.path == "/handout-voice":
            return self._send(*B.handout_voice(data))
        if self.path == "/hand-test":
            try:
                hold = None if data.get("hold_local") is None else float(data["hold_local"])
            except (TypeError, ValueError):
                return self._send(400, {"ok": False, "why": "hold_local is seconds"})
            return self._send(200, B.hand_test(data.get("mode", "campaign"), hold_local=hold))
        if self.path == "/looks-report":
            chk = B.LOOKS.get("tutorial" if data.get("mode") == "tutorial" else "campaign")
            chk.report(data.get("tokens") if isinstance(data.get("tokens"), list) else [])
            return self._send(200, {"ok": True})
        if self.path == "/health-report":
            if isinstance(data.get("health"), dict):
                B.HEALTH["health"], B.HEALTH["t"] = data["health"], time.time()
            return self._send(200, {"ok": True})
        if self.path == "/alerts":
            c = B.set_cfg(alerts_on=bool(data.get("on")))
            B.log(f"alerts switched {'on' if c['alerts_on'] else 'off'}")
            return self._send(200, {"ok": True, "alerts_on": c["alerts_on"]})
        if self.path == "/rolldesk":
            if data.get("kill") or data.get("mode") is not None:
                return self._send(200, B.roll_hold(data))
            return self._send(200, B.roll_status())
        if self.path == "/dm-stopped":              # the PC test's switch (#137)
            return self._send(200, B.dm_stop_hold(data))
        if self.path == "/blows":
            return self._send(200, B.blows_hold(data) if data.get("mode") is not None else B.blows_status())
        dmi = B.dm_for(data.get("mode", "campaign"))
        if self.path == "/ready":
            return self._send(200, dmi.ready_op(data))
        if self.path == "/tastes":
            return self._send(200, dmi.tastes_op(data))
        if self.path == "/dark-voice":              # Corruption whispers (bridge_dark_voice.py, #187)
            return self._send(200, dmi.dark_op(data))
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
                return self._send(200, B.gather_hold(data.get("mode"), data.get("set"), data.get("seconds", 600)))
            return self._send(200, dmi.gather_status())
        if self.path == "/fight":
            if data.get("set") is not None:
                return self._send(200, B.fight_hold(data.get("mode"), str(data.get("set")), data.get("seconds", 600)))
            if data.get("kill"):                 # the PC test: the desk's process ends mid-fight, the DM takes it back
                desk = dmi.desk
                if desk is None:
                    return self._send(200, {"ok": False, "error": "no fight desk is running in this mode"})
                dmi._desk_kill(desk)
                B.log(f"fight desk ({dmi.mode}): killed (POST /fight)")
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
            B.write_whisper_status(data.get("status") or {}, set(data.get("done") or []))
        elif self.path == "/new":
            dmi.new_session()
        elif self.path == "/handout-status":
            if isinstance(data.get("unreadable"), dict):
                B.note_unreadable(data["unreadable"])
            B.write_handout_status(data.get("status") or {}, data.get("where") if isinstance(data.get("where"), dict) else None)
        elif self.path == "/stop-voice":
            voice.stop_speaking()
            for d in list(B.DMS.values()):
                d.opening_hush()                    # Hush stops the opening's clip too: its theme fades
        else:
            return self._send(404)
        self._send(200, {"ok": True})
