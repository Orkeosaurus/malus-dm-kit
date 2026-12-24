# Brief: Haiku tells roll results, quiet nudges and tripped watches

Status: Build 1 PASSED on the PC 2026-11-25 at bdf7602 (Opus build thread), after four PC steps:
checks 0, 1, 4, 7, 8, 9 and 11 at f599a4a, 2, 3, 5 and 10 at 434c5c0, 6 at bdf7602 (the later
fixes touch only tellings and their refusals). Live in the sandbox; the campaign stays on `sonnet`
until Dustin plays it (decision 7). The count (below, "What the count found") puts the desk's
saving at about 1.2 to 1.7% of the DM's usage, not the 8 to 10% estimated. Asked whether to keep
it, Dustin chose "Finish it, sandbox only" (2026-11-26): it stays on in the sandbox, and the
campaign stays with the DM until he plays it there and says yes. Build 2 (quiet nudges and tripped
watches) BUILT in the cloud 2026-11-26 (Opus build thread "Build Haiku rolls Build 2", branch
`claude/project-thread-8pw9fk`), pushed to main at 01c2014. First PC step 2026-11-26 at bb0f56d: 7 FAIL. Fixes in the cloud: GET /rolldesk shows the nudges and watches switches; the ASK may point only at what the exchanges already name (nudge.md's own example had invented a satchel); what a push keeps back ("Not who sent the cart") is never mentioned, and code refuses a telling that repeats three words of it; a watch is told whatever the last lines were about, handed back only when the note itself says a fight or a change in Foundry; the test waits for the DM's alert turn after a hand-back, counts every nudge and gives the judge the PCs at the table. Second PC step at ac6ecf6: every coded check passed, the judge failed two tellings: an ASK that restated a PC's action ("while Gundrik listens to the rain") and a watch telling that pulled the carter and the barman in from the exchanges. Fixes: the ASK names no other PC (code refuses it), never says where a PC is or what one does; the watch brings nothing from the exchanges, only the note; the PC's name is said without "(Tutorial)"; the judge sees the exchanges the desk saw and every ASK. Third PC step at 2634f08: all checks passed, but the desk answered QUIET to every nudge (the DM's question hung on one PC), so the nudge's telling went unseen. Fix: QUIET only when the table chat shows the players talking it over; a question left hanging for minutes is a reason to ASK someone else; the test now fails when no nudge is told. **Build 2 PASSED** on the PC 2026-11-26 at 3f6d0cb (fourth PC step: all checks, three nudges told, four tellings judged). Live in the sandbox only; the campaign's nudges and watches stay on `sonnet` (decision 7). Seen but not failed: the desk's ASK can hand another PC a question the DM put to someone else ("the barman is still waiting on you"), asks the same unanswered PC again, and never chose a PUSH. Follow-up on Dustin's word (11-27 "Fix it now, one more PC step"): the DM's hanging question stays with its PC, a PC asked last time with no answer is not asked again (code refuses it, `unanswered`), a push is the answer when its question went unanswered. PASSED on the PC 2026-11-27 at 4d78f5b (fifth PC step, all checks; the desk chose a PUSH for the first time, kept its kept-back part out, asked nobody twice). Dustin answered "recc" to all eight questions on 2026-11-23, 4:12 AM ET, so
every recommended answer under "Decisions" is his decision: do not re-ask.
Spec issue: #54 (opened 2026-11-23).
Thread: "Design moving rolls, nudges and alerts to Haiku" (design, Fable, 2026-11-23).
Asked by Dustin 2026-11-23: "roll results quiet nud[g]es and alerts on haiku sound good", after the
usage-cuts thread showed where the DM's usage still goes.
Two builds, in order, each PC-tested before the next: **Build 1, rolls**; **Build 2, quiet nudges
and tripped watches**. Build: an Opus cloud thread, then the PC step.
Builds on #33 (the fight desk: a hidden brief, a hand-back line, a report into the DM's next
prompt), #35 (the gatekeeper: a warm Haiku process) and #34 (the table hand: the quiet check, the
"Table help" post). Read `haiku-fights-and-help.md` and `haiku-gatekeeper.md` first, with their
"First PC step" sections: the lessons there apply here.

## Goal

Outside a fight, a roll's result, a quiet-table nudge and a tripped watch stop costing the story DM
(Sonnet) a whole turn. The DM decides the outcome beforehand in a short hidden note, code picks the
part of the note that the dice gave, and Haiku words it in the DM's voice. The table should not be
able to tell. Generic: nothing here knows a campaign, a place, a PC or a player.

## Why (usage.jsonl on the PC, 16 to 23 November 2026, read by the usage-cuts thread)

- Outside a fight every roll wakes the DM: 52 roll turns at about 166K tokens each, 14% of all
  tokens. Each `POST /say` with `kind: "roll"` is one turn, with no batching, asked for or not
  (`bridge.py` `say()` to `_queue` to `_worker`). A test for three PCs is three turns.
- 12 quiet-table turns reached the DM in the week (after #34's check), and a handful of alert turns.
- That week was mostly sandbox test play, and nobody has counted which kinds of roll the 52 were.
  So 14% is a ceiling. Estimate told to Dustin: 8 to 12% of the DM's usage saved, 17% at most
  (rolls 8 to 10%, nudges about 3%, alerts about 1%, less than 1% given back as Haiku's own cost).
  **Build 1's PC step starts by counting**, and that count replaces the estimate.
- Prices per million tokens: Sonnet 5.5 input $2, output $10, cache read $0.10; Haiku 5.5 input
  $0.10, output $0.50 up to a 100K prompt. A telling should be under 10K Haiku tokens.
- The DM answers a roll in 2 to 10 seconds today, and a one-shot Haiku call through Claude Code
  takes at least 5 seconds before its first word (#35's finding). So the desk must be warm.

## Decisions (Dustin, 2026-11-23: "recc" to all eight)

1. **Haiku tells a roll's result from the DM's note.** When the DM asks for a test it also leaves a
   short hidden note, like the fight brief: what a success gives, what a failure costs, what extra
   SL adds, what stays secret. When the roll comes in, Haiku tells the result in the DM's voice from
   that note, in one to three short beats, and the DM reads what was told on its next turn. This
   goes one step past his 2026-11-20 "i dont know about scene descriptions": Haiku never sets a
   scene, it only tells a result the DM has already decided. (Not chosen: the DM writing every
   outcome out in full, shown by code.)
2. **What stays with the Sonnet DM:** a test it left no note for; a result its note does not cover;
   a failure that would cost a PC dearly (a Critical Wound, capture, death, a lead lost for good);
   a Corruption test; anything that needs a change in Foundry (a door, a token, a handout, a
   Condition); world dice from `> Roll for`; anything between two PCs. When Haiku is unsure it
   hands back and the DM answers as today.
3. **A test for several PCs** waits until everyone named has rolled, or 90 seconds, then all the
   results are told in one reply. This applies when the DM tells it too.
4. **A roll nobody asked for** costs no DM turn. The player gets one line from Table help saying
   the DM did not call for that roll and to say what their character does. The DM sees the roll as
   a fact on its next turn.
5. **Quiet nudges: Haiku writes them too, and invents nothing.** This replaces his 2026-11-20 answer
   (Haiku decides whether a push helps, the DM writes it). First choice is a question to the PC who
   has had the least to do. Second is a push from a short "if it goes quiet" list the DM leaves
   ready when it sets a scene. When neither fits, the DM gets the nudge as today.
6. **A watch trips: Haiku tells the moment from the note the DM wrote when it set the watch.** It
   hands back when the note means a fight starts, something must change in Foundry, or the note is
   too thin. A PC at 0 Wounds always goes to the DM.
7. **Sandbox first.** The campaign stays as it is until Dustin has played with it and said yes.
   One switch each for rolls, nudges and watches, per mode, as for the fight desk and the gate.
8. **Two builds.** Rolls first, and its PC step starts by counting what the 52 roll turns were.
   Nudges and watches second, once the roll numbers are in.

Kept: Rule Zero; open dice; full lethality with fair warning; the owned-books rule; no guide
slimming (a desk guide is cut from the guide, as the fight desk's is); the DM's model stays
Sonnet 5.5; hidden rolls stay the DM's own; "what one PC earns, that PC gets" (whispers); the
players are never told a watch exists; one nudge per lull.

Out of scope, offered to Dustin elsewhere and not answered: trimming the DM's Foundry tool list,
and status straight into the DM's prompt.

## Design, Build 1: the roll desk

### 1. The roll brief

The DM's reply that asks for a test may carry one block per test. The bridge cuts it out before
anyone sees or hears it, exactly as it cuts a `[fight brief]` (`fight_desk.take_brief`,
`open_brief` for the early beat, and `private.js` as the last net).

    [roll brief]
    Test: <PC>: <skill>        (only when the reply has more than one test line)
    Pass: <what the PC gets, as facts>
    Pass +2: <what that SL or better adds>          (any +N; several lines allowed)
    Critical: <what a critical adds>
    Finds: <a>; <b>; <c>        (an information test: the first 1 + SL of them on a pass)
    Fail: <what the failure costs or shows, as facts>
    Fail -4: <what that SL or worse adds>           (any -N)
    Fumble: <what a fumble adds>
    Private: yes                (the result is the roller's alone: told in a whisper block)
    Never: <the subject that must not be given away, not the secret itself>
    Then: <what the world does next, or the question to end on>
    [/roll brief]

- Any outcome line may be the single word `mine`: that outcome is the DM's own to tell.
- **Code picks the lines, not Haiku** (the lesson of fights by code: a model never does the sums).
  From the roll's SL, critical and fumble flags the bridge takes the lines that apply. A pass gets
  `Pass` plus every `Pass +N` reached, plus `Critical`, plus the first 1 + SL `Finds`. A failure
  gets `Fail` plus every `Fail -N` reached, plus `Fumble`. The desk is sent only those lines with
  `Private`, `Never` and `Then`. So on a failure the desk never sees what a success would have
  found, and cannot leak it.
- The result goes to the DM, with no Haiku call, when: there is no brief for that test; the side
  the dice gave has no line (`Pass` or `Fail` missing); a line that applies says `mine`; the brief
  cannot be parsed. This is decision 2's "no note" and "a result its note does not cover".
- The guide tells the DM when to leave no brief at all (decision 2): a failure that would cost a
  PC dearly, a Corruption test, a test between two PCs, an Extended Test, a test whose result needs
  a change in Foundry on every outcome, session zero, and whenever it would rather tell the result
  itself. An outcome that needs a change in Foundry on one side only is `mine` on that side.
- The DM writes a brief only in a conversation that was told the roll desk is on: the bridge puts
  one line on the first prompt of every conversation and on every start-up prompt after a refresh,
  `[Roll desk: on. Leave a roll brief with each test (guide: "The roll brief").]`, only while that
  mode's `rolls` switch is `haiku`. With the switch on `sonnet` nothing is said and nothing changes.
- A brief stays open until the DM's next reply, so a Fortune reroll or a Dark Deal of a told test
  is told again from the same brief as the result that now stands.

### 2. What the panel sends with a roll

Today a roll reaches the bridge as one line of text. `panel.js` (the `wfrp4e:rollTest` hook and
the world-roll button) adds fields beside it, and `combat.js` and `fight.js` add `src`:

    { text, kind: "roll", mode, src: "test" | "world" | "combat" | "fight",
      actor, skill, sl, success, critical, fumble, reroll,
      offer: { asked: true | false, line, names: [...], everyone: bool, left: [...] } }

`offer` comes from the panel's own tracking (`offers.js`, `pending`, `matchPending`): whether this
roll answers a `> Test for` line, and who named in that line has still to roll. A roll with no
`src` (a window not reloaded since the push) is handled as today, every time. That is the
fail-safe for Dustin's Gamemaster window, which runs old module code until F5.

### 3. What the bridge does with a roll (a mode whose `rolls` switch is `haiku`, no fight on)

In order, the first that fits:

1. `src` is `world`, `combat` or `fight`, or missing: the DM, as today.
2. The roll answers a test the DM asked for (`offer.asked`):
   - **Several PCs (decision 3).** Results of one test line are held until `offer.left` is empty or
     90 seconds have passed since the first (`wait_seconds`). A line typed by any player in that
     mode ends the wait at once, and the results are dealt with before that line. The panel shows
     the players one small line while it waits ("Waiting for <names> to roll"). A test for one PC
     never waits.
   - Then, per PC, code picks the brief's lines (section 1). If every result can be told, the desk
     tells them all in one reply. If any result is the DM's (no brief, `mine`, a missing side), all
     of that test's results go to the DM in one prompt, joined, as `[Roll made in Foundry] ...`
     lines. A test is never told half by one and half by the other.
3. The roll answers no test line (decision 4): no DM turn. The bridge asks `hand.js` for one
   "Table help" post to that player alone (the `post` chore with `to`), saying the DM did not call
   for that roll and to say what their character does, and the roll goes into the digest as a
   fact (`- <PC> rolled <skill> unasked: 34 against 45, +1 SL.`). See "Readings" for the two
   guards on this.

With the switch on `sonnet`, steps 2 and 3 do not exist: every roll is a DM turn as today.
A fight is the fight desk's or the DM's, exactly as now. Nothing here runs in a huddle, a break
or an open ready check: rolls then go to the DM as today.

### 4. The desk itself

- New `dm-kit/panel/roll_desk.py` with the pure parts (the brief, picking lines, the prompts,
  reading an answer, the wait), and a warm Haiku process run the way the gate runs its own
  (`gate.Warm`, `gate.spawn_claude`, `table_hand.child_env`, the folder `TH.FOLDER`): stream-json,
  **no tools, no MCP servers, no settings, no session kept**. It reads nothing and changes nothing.
- Its system text is a short fixed head (`dm-kit/roll/HEAD.md`, in the repo) plus sections code
  cuts from `dm-kit/CLAUDE.md` at bridge start by the start of a line, listed in
  `panel\roll-config.json` (`fight_desk.cut`). First list: "## RULE ZERO"; "## Your voice";
  "- **Strangers by what the eye can tell"; "- Be truthful with the players"; "**When to roll";
  "**Fortune, Resolve and Resilience"; "## Private whispers"; "## Narrator voice". A heading the
  guide no longer has keeps the desk off and shows in Check Malus, as for the fight desk.
- The head says: what the desk is; a result is told by what the dice gave and what the world
  shows, never by how the PC moves, looks, thinks, feels or decides; one to three short beats,
  about 80 words; nothing beyond the DM's lines is invented (no new person, thing, fact or
  number); the `Never` subject is never touched; a `Private: yes` result goes wholly inside
  `[whisper <PC>]` with at most one bare public line; `{NPC}` voice tags as the guide has them;
  end on the brief's `Then`, else on one question to the roller by name; nothing about itself, the
  brief or the dice mechanics beyond one `> ` line with the result; and the hand-back line.
- **A telling's prompt** carries: the lines code picked, per PC; each result line as the panel
  wrote it; the last six exchanges word for word (public text only: `table_hand.public_entries`);
  the table digest since the DM's last reply; the roller's "In view" block (`TABLE["views"]`).
  No NPC cards, no alerts, no scribe notes, no DM records.
- **Its answer** is the telling, or one line `> Desk: to the DM <reason>` (never shown). Code then
  checks the telling before anyone sees it: no machine line (`> Test`, `> Roll for`, `> Combat`,
  `> Attack`, `> Damage`, `> Table`), no brief block, at most 150 words, a whisper block that
  names only the roller when `Private: yes`. A telling is delivered whole, never streamed.
- **Failure is the DM.** A hand-back, a failed check, no answer in 12 seconds
  (`tell_timeout_seconds`), an error, a dead process, the hourly cap: the roll goes to the DM as
  today, with one line saying nothing was told. No roll is ever lost or left unanswered.
- **Warm when needed.** A DM reply that carries a roll brief wakes the process (the player takes
  seconds to roll). A fresh process every 12 tellings or 30K tokens, and after 10 idle minutes it
  is let go.
- **In order at the table.** Tellings go through the mode's worker like any turn (as
  `_desk_item` does for a fight), so one never lands in the middle of a DM reply. A telling goes
  out through the same `_deliver`, the same history, the same narrator voice; its history entry
  is the DM's, marked `desk: "roll"`. The scribe and the table hand's reply job see it as they
  see the fight desk's replies.

### 5. What the DM is told

The DM's next prompt starts with a block, kept in the prefix so a refresh cannot lose it:

    [Told to the table by the roll desk since your last reply, in your voice, from your roll
    brief. Nobody typed this. Carry on from it; never tell it again.]
    - <PC> rolled Perception: 23 against 30, +1 SL, Success.
      Told: "<the telling, word for word, whisper parts marked>"

The DM still writes every record (cards, the log, accounts) and still does anything in Foundry.

### 6. Switches, logs, limits

- `panel\roll-config.json`: `{"rolls": {"tutorial": "haiku", "campaign": "sonnet"}, "nudges":
  {"tutorial": "sonnet", "campaign": "sonnet"}, "watches": {"tutorial": "sonnet", "campaign":
  "sonnet"}, "wait_seconds": 90, "tell_timeout_seconds": 12, "per_hour": 120, "sections": [...]}`.
  Build 2 turns the sandbox's `nudges` and `watches` to `haiku`. Changed by Dustin's word only,
  through Claude; no panel button.
- `GET /rolldesk` (state, the open briefs' test names, counts); `POST /rolldesk {mode, set:
  "sonnet", seconds}` holds a mode with the DM for a while and `{wait: N}` shortens the wait, both
  in memory, for the PC test. Neither can switch a mode on.
- `panel\logs\roll-desk.log`, one JSON line per roll: mode, the test, the result, which brief
  lines were sent, what the desk answered, what code did, milliseconds, tokens. GM only.
- `usage.jsonl` kinds `roll:tell`, `roll:back` (Build 2: `roll:nudge`, `roll:watch`), with lines
  in `usage_report.py`. Check Malus line "Roll desk".

### 7. The guide (about 15 lines in `dm-kit/CLAUDE.md`, under "Rules: how we resolve things")

"The roll brief": the block, when to leave one and when not (section 1), that it is cut like a
whisper block, that the next prompt says what was told, that an unasked roll comes as a digest
fact to use or ignore, and that results of a test for several PCs come together. `SANDBOX.md`
gets no line (it is at its 8 KB cap).

## Design, Build 2: quiet nudges and tripped watches

The same desk process and module, two more jobs, each with its own short head
(`dm-kit/roll/nudge.md`, `dm-kit/roll/watch.md`) and two more guide sections in the cut
("- **Quiet scenes get a push.**", "**Alerts.**").

### 8. The "if it goes quiet" list

A reply that sets a scene (the guide's "Set the scene before you ask") may end with a block the
bridge cuts and keeps for that mode:

    [if quiet]
    - <a small push, as facts: a sound, the weather, something seen far off, someone already
      here who speaks; and what it must not give away>
    - <another>
    [/if quiet]

Two or three, each about 25 words, and none that needs a token, a door or anything else changed in
Foundry (words and map must agree, so a newcomer is the DM's). A new block replaces the old one.
The list is dropped when the scene changes (`mark_scene`) or a fight starts. A push is used once.

### 9. The nudge (a mode whose `nudges` switch is `haiku`)

When the quiet timer fires (`AlertScheduler`, one per lull, as now), the desk gets one call in
place of the table hand's quiet check and the DM's turn. It is sent: the last eight public
exchanges; held table chat; who is at the table and how many of the last twelve player lines each
PC had (code counts); the DM's last question, if one hangs; the unused pushes. It answers with one
line from a menu:

- `QUIET`: a push would not help. No turn.
- `ASK <PC>: <one question>`: to the PC with the least to do, or the PC the DM's last question was
  for. Code checks that the PC is at the table, that it ends with a question mark, that it is 30
  words or fewer and holds no machine line. A question states nothing the PC does, thinks or feels.
- `PUSH <n>: <the push in one or two beats>`: only a push from the list, worded, ending on a
  question to a named PC.
- `DM`: the DM gets today's nudge prompt.

Anything else, no answer, or the switch on `sonnet`: today's path (the table hand's check, then
the DM). The nudge is told and logged like a telling, and the DM's next prompt says what was asked
or which push was used.

### 10. A tripped watch (a mode whose `watches` switch is `haiku`)

- The DM Helper's `watch` `add` takes one new field, `mine: true` (this watch is the DM's own to
  tell), carried through `watch.js` into the event's alert tag. The guide's "Watches" paragraph
  says how to write the note now: what the table perceives, what is still hidden, and `mine: true`
  when tripping it starts a fight or needs anything changed in Foundry.
- When an alert turn is due and nothing else is queued: if any alert in the bundle is a PC at 0
  Wounds or a `mine` watch, the whole bundle goes to the DM as today. Otherwise the desk is sent
  each watch's line (name, what tripped it, the note), the last six public exchanges, the digest
  and the "In view" block of the PC who tripped it. It answers with the moment in one to three
  beats, or `> (quiet)` when nothing is worth saying, or `> Desk: to the DM <reason>` when the
  note means a fight, a change in Foundry, or is too thin to tell from.
- The head says: never say or hint that a watch exists or that anything was triggered; tell only
  what the note says the table perceives; what the note calls hidden stays hidden.
- An alert that rides on a player's message is unchanged: it goes to the DM on that prompt. An
  alert the desk told is taken from the pending list and named in the DM's next "Told" block.

## Readings I chose (not Dustin's decisions; tell him if asked)

- **An unasked roll still goes to the DM** when the DM's last reply asked for a roll in words
  without a machine line (it names the rolled skill, or `refresh.asks_for_roll` is true), so a
  table is never left waiting on a roll the DM wanted. The Table help line goes to one player at
  most once in ten minutes; later unasked rolls are only held.
- Code picks the brief's lines; Haiku only words them.
- The desk has no tools in either build. Giving it a few (a door, `reveal`) is a later question,
  answered from the log's count of `mine` and hand-backs.
- Decisions 3 and 4 follow the `rolls` switch, so the campaign changes in nothing until Dustin
  says yes (decision 7).
- A telling is checked by code and delivered whole; the hand-back shows nothing.
- The names: "the roll desk", `[roll brief]`, `[if quiet]`, `> Desk: to the DM`.

### Readings Build 1 chose (2026-11-25, not Dustin's decisions; tell him if asked)

- **`combat.js` and `fight.js` are not touched.** Their rolls send no `src`, and a roll with no `src`
  goes to the DM as today, so nothing changes for them. The round-end and NPC card design (#68) was
  being drafted in another thread on those files ("keep clear of it").
- **The bridge keeps its own list of open tests**, read from the DM's raw reply (`> Test` lines and
  their briefs). A reply with story or a test line replaces the list; an out-of-character answer
  with neither keeps it. A roll of a test from the reply before goes to the DM ("a late roll").
- **A roll that comes while a turn runs waits for the turn's end**, when its reply has said which
  tests are open; then it is routed.
- **A reroll is found by the bridge**: the same PC rolling a test already told is told again as the
  result that stands (the panel's offer is gone by then, so the panel's flag is only a hint).
- **A test for everyone waits for the PC of every login on that map**, a PC played from a GM window
  too, and for those the panel says have still to roll; when `hand.js` has gone quiet, for every PC it
  last named. A PC who rolls after the telling is told alone ("a late roller").
- **Only a line on its way to the DM ends the wait** (a typed line, a whisper, chat the screen sends
  on). Table chat held for the digest and lines Table help answers don't, so "rolling now" in chat
  never splits a test.
- **A reply that is only a private whisper keeps the open tests**, like an out-of-character answer.
- **The desk hears only what the players could see**: its digest leaves out hidden tokens, doors only
  the GM touched, offstage clocks and wages, NPCs' Wounds, conditions and kit, and posts nobody typed.
  The DM's own digest keeps them all.
- **A test is dealt with once**: the wait running out, a typed line and the last roller can come at the
  same moment, and only the first lets it go. When a telling fails, a roll that came during it goes to
  the DM too, never to a telling of its own.
- **The desk's prompt leaves out** the "Hidden from" line of what the roller can see and a
  stranger's real name, so Haiku can't give either away. Code also refuses a telling with a PC's
  voice tag (any PC the bridge knows of, a PC whose player has no login too), a `> Do` or `> Fight:`
  line, a whisper to someone who didn't roll, or over 150 words.
- **The roll desk's on-line goes once per conversation** (`roll_said_for` in the state file), so a
  fresh conversation is told again and a long one is not reminded every turn.
- **An unasked roll's Table help** is whispered to that player's own login, at most once in ten
  minutes per player.
- **The guide's part is its own heading**, "## The roll brief", just before "## Combat", so the fight
  desk's cut of "## Rules" never carries it. It came to about 30 lines, the key list being one key a line.
- **A critical or a fumble with no line for it goes to the DM**, as a result the brief doesn't cover.
- **A key that lost its colon** ("Pass +2 the door", or `Fail` alone on its line) makes the brief
  unreadable, so the test goes to the DM, rather than being read as part of the line above.
- **A skill matches only itself or its speciality**: "Melee" is "Melee (Basic)", "Charm" is not
  "Charm Animal".
- `GET /rolldesk` and `POST /rolldesk {mode, set: "sonnet", wait, timeout, seconds}` or `{kill: true}`
  are the PC test's view and switches, never written to `roll-config.json`.
- **From the MAGI feed's PC step (2026-12-23):** a telling that says how the desk chose its lines ("The
  pass line applies at +3 SL, and the +2 line sits beneath it ...", told to the sandbox's table once) is
  refused, so the DM tells the roll: a brief's line by its name, or SL anywhere but on a `> ` line. The
  prompt now says so too. PASSED on the PC 2026-12-24 (dd1d439b, checks 2 and 5): both tellings came
  clean, so the refusal itself has only been seen in the unit tests, on the words Haiku wrote.
- **From the third PC step (2026-11-25):** in a test that named several PCs, each result told must
  carry its roller's name in a sentence of the story, not only in the closing question (one PC's
  pass had reached the table as plain narration while the other had not rolled), and a PC's name
  as a label ("Miri: ...") is refused: the narrator read it aloud, and it reads like the PC speaking.
- **From the second PC step (2026-11-25):** a hand-back is read with or without its `> ` (Haiku
  left it off and code told the table "Desk: to the DM ..."), and a telling that speaks of the desk
  or the DM is refused. The prompt names a PC the test named who did not roll, and one whose result
  was told before, so Haiku never takes them for a missing line. A failure beside a pass is told
  as how things look to that PC, never as the world being other than the pass shows. The roll
  desk's log keeps each telling's prompt.
- **From the first PC step's findings (2026-11-25):** a `Private: yes` telling reaches the table as
  its whisper blocks alone; any bare line outside them is dropped (Haiku had both said the secret in
  the open and written "Miri goes still", a PC's move). A telling of a test that is not private may
  hold no whisper (Haiku had whispered both results of a two-PC test, telling the table nothing),
  and one for several rollers must name each of them, or code refuses it and the DM answers. The
  prompt and the desk's head say so, and that a failure is only what that PC misses, never a fact
  that contradicts another's pass.

### Readings Build 2 chose (2026-11-26, not Dustin's decisions; tell him if asked)

- **One warm process for all three jobs.** The desk's instructions are `HEAD.md`, then `nudge.md` and `watch.md`, then
  the cut (with "- **Quiet scenes get a push.**" and "**Alerts.**"); each prompt says which job it is.
- **The on-line names the jobs that are on** (`[Roll desk: on for rolls, quiet nudges and watches. ...]`), and is said
  again in a conversation when the jobs that are on change. Rolls alone keep Build 1's line.
- **An ASK must name its PC** and end with a question mark, 30 words or fewer; a PUSH at most 100 words, ending on a
  question that names a PC at the table. Code refuses either with a machine line, a brief block, a whisper, a PC's voice
  tag or label, or words about the desk or the DM, and the lull goes today's way.
- **Who is at the table** is the PCs of the logins the table window last named (hand.js); the count is of the last 12
  player lines and rolls. With nobody known and no push left, the DM gets the nudge with no desk call.
- **A push is used once** when it was told; its number stays the DM's. The list is dropped by a new map
  (`mark_scene`) or a reply with `> Combat: start`.
- **A watch the desk may tell:** every alert in the bundle a watch, none `mine`, no PC at 0 Wounds, and every note at
  least four words. Code also refuses a telling with "tripped", "trigger", "alert", "tripwire" or "DM Helper" in it.
  `> (quiet)` tells nothing, and the Told block says so. The tripping PC is read from the event (a PC's token or sheet).
- **A failed watch telling is today's alert turn at once**, its lines back on the pending list, with "[The roll desk
  told nothing of the alert(s) below ...]" on top.
- **POST /rolldesk `{mode, set: "sonnet"}` holds every job of the mode** with the DM; `{mode, nudge: true}` fires the
  quiet timer now (the PC test).

## Meets other builds

- Shared files (`bridge.py`, `panel.js`, `combat.js`, `dm-kit/CLAUDE.md`): one build at a time.
  On 2026-11-23 session opening (#27), fight effects (#50), the GM window's self-reload and lights
  that burn (#51) hold changes to some of these on branches, waiting for PC steps. Start from
  `main` after they land, or agree the order with the coordinator.
- `dm-in-chat.md` Builds 1 and 2 (#25) rework `_deliver`, `say()` and merge lines queued while the
  DM is busy. The desk keeps to the same `_deliver` and history, and its wait for several PCs sits
  in front of the queue, not in it.
- Fresh conversations (#31): a refresh never falls between a telling and the DM's next prompt
  losing it (the "Told" block is in the prefix, and tellings are in the last exchanges).
- The gate (#35) never sees rolls; unchanged. The table hand's quiet check (#34) stays as the
  path for a mode whose `nudges` switch is `sonnet`.

## Out of scope

- Haiku setting scenes, travel, shopping or write-ups. Tools for the desk. World dice or hidden
  NPC rolls by code. Rolls inside a fight. A panel button for the switches.
- The campaign's switches: Dustin's word only, after he has played it in the sandbox.

## Touches

Build 1: `dm-kit/panel/bridge.py`, new `roll_desk.py`, `roll-config.json`, `test_roll_desk.py`,
`usage_report.py`, `check_malus.py`; new `dm-kit/roll/HEAD.md`; `dm-kit/CLAUDE.md` (the roll brief,
about 15 lines); `malus-narrator/panel.js` (the roll's fields, the waiting line), `combat.js` and
`fight.js` (`src`), `private.js` (drop the block), `hand.js` only if the `post` chore needs it;
`tools/test/` for the panel's new pure parts; `dm-kit/build-test/roll-desk/` (the count and the PC
test). Build 2: `bridge.py`, `roll_desk.py`, `watch.py`, `table_hand.py` (the check's hand-over),
`dm-kit/roll/nudge.md`, `watch.md`, `dm-kit/CLAUDE.md` (the `[if quiet]` block, the watch note,
the nudge and alert paragraphs), `malus-narrator/watch.js`, `dm-kit/foundry/dm-helper.js` (`mine`),
their tests. Nothing in the Foundry world changes, so no world change file.

## How to check it worked

Cloud, both builds: the Python and node tests, `node --check`, a parse of each changed JSON file.
`test_roll_desk.py` with faked processes: a brief is cut and never shown; code picks the right
lines for SL, criticals, fumbles and `Finds`; a failure's prompt holds no `Pass` line; `mine`, a
missing side, no brief and a broken brief each reach the DM with no Haiku call; a test for several
PCs waits for all, for 90 seconds, and ends on a typed line; a test is never told half and half;
an unasked roll makes no turn, one post and a digest line, and the two guards hold; a roll with no
`src` is today's turn; every failure reaches the DM; the "Told" block reaches the next prompt and
survives a refresh; with the switch on `sonnet` nothing differs from today.

PC step, Build 1 (no player in the game; the sandbox only; each turn draws real usage):

0. **The count.** `dm-kit/build-test/roll-desk/count-rolls.mjs` reads `usage.jsonl`, the panel's
   state history and the DM's transcripts since 2026-11-16, and sorts every roll turn: a test the
   DM asked for, an unasked test, a world roll, a combat tracker message, a fight line, a reroll;
   how many came in bursts for one test; tokens for each kind. Write the table into this brief
   under "What the count found" and tell Dustin the real percentage.
1. The desk's first call is under 10K tokens in `usage.jsonl`, with no tool shown to it.
2. A test with a brief, dice set to a pass: told by the desk; the brief is in no history entry and
   no panel; the log shows no `Fail` line was sent; one to three beats. One Sonnet call with no
   tools judges every telling of the run for Rule Zero and for the `Never` subject.
3. The same test, dice set to fail: the failure is told, and a marker word planted in the `Pass`
   line appears nowhere.
4. `Fail: mine`: the DM answers and the desk was not called. A test with no brief: the DM answers.
5. `Private: yes`: the roller alone gets the result, in a whisper.
6. A test for two PCs: one telling after the second roll; with one PC silent, one telling after
   the wait (shortened to 10 seconds for the test).
7. An unasked roll: no DM turn in `usage.jsonl`, the Table help line reached that player only, and
   the fact is on the DM's next prompt.
8. After checks 2 to 7 the DM is asked three questions about what the rolls gave and answers from
   the "Told" block (judged by the same Sonnet call as check 2).
9. The desk killed mid-telling, and a telling held past its 12 seconds: the DM answers, nothing
   is lost.
10. A Fortune reroll of a told test is told again as the result that stands.
11. Time and cost from `usage.jsonl`: the desk's median seconds from roll to telling against the
    DM's with the mode held on `sonnet`, and the cost of a told roll against a DM roll turn.

PC step, Build 2: the nudge asks the PC with the least to do; a listed push is used once and never
again; `QUIET` makes no turn; an empty list with nothing to ask reaches the DM; a watch's moment
is told from its note and never names the watch; a `mine` watch and a PC at 0 Wounds reach the DM;
a note that means an ambush is handed back; the costs against today's.

Then Dustin plays a sandbox sitting with each build on. The campaign's switches stay on `sonnet`
until he says so.

## What the count found

Counted by Build 1's PC step on 2026-11-25 (`count-rolls.mjs`, the panel histories and
`usage.jsonl` since 2026-11-16; dollars are API-equivalent, a yardstick only):

| Conversation | Asked test | Unasked test | Reroll | World roll | Combat tracker | Fight line | Other | All | Asked share |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| campaign | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0% |
| sandbox | 26 | 10 | 1 | 0 | 40 | 99 | 6 | 182 | 15% |

- Two test lines were rolled by several PCs (4 rolls in them).
- The DM's roll turns matched in `usage.jsonl`: asked 5 of 26 ($0.06, 96K tokens each), reroll 1
  of 1 ($0.01), combat tracker 19 of 40 ($0.64), fight lines 67 of 99 ($1.42), other 3 of 6
  ($0.06). The rest rode in a player's turn or came before the usage log.
- The DM's whole sandbox usage since 11-16: $24.96 (Haiku's own: $0.36). The campaign was not
  played in that time.
- **What the roll desk could save:** the 27 asked tests and rerolls at the median asked turn
  ($0.01) is about $0.30, **1.2% of the DM's usage**, against the 8 to 10% estimated for rolls.
  All roll turns together come to about 9%, close to the estimate, but most of them are fight
  lines and combat tracker messages, which stay the DM's (or the fight desk's). The count is of
  sandbox build-test play, heavy on fights; a played campaign night may ask for more tests.
- A told roll cost $0.0005 in the PC step's test, against $0.0111 for a DM roll turn, and took
  about 1 second from the roll to the whole telling (the DM: about 2 seconds to its first beat).
- The PC step's own test rolls, counted again after it (39 asked tests and rerolls of 195 rolls),
  put the saving at 1.7%.
