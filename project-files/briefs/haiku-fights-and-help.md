# Brief: Haiku tells the fights and answers table help

Status: READY TO BUILD, after builds 1 and 2. Build 3 of 3. Dustin answered "recc" to all twelve questions on 2026-11-20, 4:45 AM ET, so every recommended answer below is his decision: do not re-ask.
Spec issue: #33 (opened 2026-11-21).
Part B (table help) is built after the build of "Make the DM narrate clearly in normal chat" has made
`/ooc` (decision 11).
**Part B's routing is replaced (Dustin, 2026-11-20, 5:04 AM ET):** lines are sorted by what they
are, not by the door they came through, by the gate of `haiku-gatekeeper.md` (build 5). This build
still makes part B's how-to sheet and clerk changes; it does not build the `say(kind="chat")` routing.
Thread: "Cut the DM's usage with fresh conversations" (design, Fable, 2026-11-20).
Asked by Dustin 2026-11-20: "could haiku have more responsibilities", "split the difference between
haiku and sonnet", "maybe haiku could manage damage", "i mean combat". Read here as: share the DM's
work between the two models. Build: an Opus cloud thread, then the PC step.
Needs build 1 (`dm-fresh-conversations.md`: token counts, the handover parts, the state post) and
build 2 (`fights-by-code.md`: no sums for the model to do).

## Goal

A fight is told by Haiku in a short conversation of its own and the story DM (Sonnet) gets it back
as a report. Questions about rules and about how to use the table are answered by the Haiku rules
clerk. The table should not be able to tell, except that Dustin judges the fights himself before
the campaign uses them.

## Why

- Prices per million tokens: Sonnet 5.5 input $2, output $10, cache read $0.10. Haiku 5.5 input
  $0.10, output $0.50 for a prompt up to 100K tokens, and $0.50 / $2.50 beyond that. Haiku is a
  twentieth of Sonnet only while its conversation is short.
- Estimate: the 61-turn fight of 2026-11-20 cost about $5. On Sonnet after builds 1 and 2 about
  $1.50. On Haiku at an average of 40K tokens well under 50 cents, plus two Sonnet turns for the
  brief and the report.
- The fight's turns never enter Sonnet's conversation, so Sonnet grows less and refreshes less.
- About a third of the turns that night were table help.

## Decisions (Dustin, 2026-11-20: "recc" to all)

8. **Haiku tells the fight** in its own conversation from the first blow to the last. Sonnet gives
   it a fight brief and gets a report.
9. **Sandbox first.** A switch per mode. Sandbox fights go to Haiku when this is built. Campaign
   fights stay with Sonnet until Dustin has played a Haiku fight and said yes.
10. **Haiku hands the fight back when it stops being only a fight:** a real parley or surrender,
    questioning a prisoner, someone new arriving, a chase, a PC about to die or burn Fate, anything
    the brief does not cover. One way: Sonnet finishes that fight. A fight between PCs is Sonnet's
    from the start.
11. **Table help by channel.** An out-of-character question goes to the rules clerk first; it
    answers rules and table how-to in the chat for everyone, or passes the line to the DM. An
    in-character line stays with the DM. The clerk never changes anything in Foundry. As asked
    on 2026-11-20 the two doors were Foundry's chat (out of character) and the Talk to the DM
    panel (in character). The same morning Dustin answered the design "Make the DM narrate
    clearly in normal chat" (brief `dm-in-chat.md`, the source for this): play moves into
    Foundry's normal chat, a plain line or `/me` from a player is their character and goes to the
    DM, and `/ooc` is table talk that goes through the chat screen. **The clerk-first step
    therefore sits on `/ooc` lines** (a line typed wholly in (brackets) counts as `/ooc`; `/rules`
    as now). `dm-in-chat.md` is READY (spec issue #25) and keeps the guide's section headings
    as they are, which the fight desk's cut of the guide relies on. Build part B after that design's
    build has made `/ooc`, not before. Known limit: on 2026-11-20 about 37 of 96 player lines
    were table business typed as plain lines ("how do i target", "why am i prone"); typed
    that way they stay DM turns. The how-to file and the DM's one-line answer should both
    say that `/ooc` questions are answered by the clerk.
12. **Order:** build 1, then 2, then this. Nothing else moves to Haiku until the token counts show
    what the next biggest piece is.

Kept: Rule Zero; PC against PC by the normal rules; open dice; full lethality with fair warning;
the owned-books rule; no guide slimming (the guide is not changed, a fight guide is cut from it);
the DM's model stays Sonnet 5.5.

## Design, part A: the fight desk

### 1. Its own process and its own rules

- `bridge.py` gains a third kind of conversation per mode, the fight desk: Claude Code on
  `claude-haiku-5-5`, stream-json like the DM, started when a fight starts and ended when it ends.
  Never resumed across fights.
- It must not load the DM's whole guide (about 40K tokens of mostly maps, music and handouts: too
  big and too distracting for a small model). It runs in a folder the bridge makes beside the DM
  kit (as the clerk's folder is a sibling), holding a `CLAUDE.md` that **code cuts from
  `dm-kit/CLAUDE.md` at bridge start**: the sections a fight needs, by heading, listed in
  `panel\fight-config.json`. First list: Rule Zero; Your voice; Danger, fairly; PC against PC
  (so it knows to hand back); Fortune, Resolve and Resilience; Psychology; Rules: how we resolve
  things; Combat; Private whispers; Narrator voice; the parts of "Fights" on morale and no
  debuffs; DM Helper `status`; Scene Maker `where`, `cast`, `reveal`. Plus a short fixed head
  (`dm-kit/fight/HEAD.md`, in the repo): what the fight desk is, the hand-back rule, the report.
  A heading in the list that the guide no longer has fails the bridge's start-up check loudly
  (Check Malus shows it), so the two never drift apart silently.
- Tools: `mcp__foundry-mcp` and Read. No Edit or Write: it changes no record.
- Target size: under 30K tokens at the start. `usage.jsonl` (build 1) logs it; the bridge warns
  in the GM panel if a fight's conversation passes 90K (it then costs five times as much, and is
  handed back to Sonnet at the next turn end if it passes 100K).

### 2. Starting a fight

- Sonnet's reply with `> Combat: start ...` also carries a block the bridge cuts out before
  anyone sees it, like a whisper block:

      [fight brief]
      Where and why: ...
      Each foe (token name): what they want, how they fight, when they break, run or yield
      Says if asked: ... / Never gives away: ...
      Stakes and what could change the story: ...
      Terrain that matters: ...
      Warnings already given, risks already named: ...
      [/fight brief]

  The guide tells Sonnet to write it (about 10 lines in the guide). With no block, or with the
  mode's switch off, or in a fight between PCs (every combatant on both sides is a PC, or the
  brief says so), the fight stays with Sonnet as today.
- The bridge starts the fight desk and sends: the brief; the last six exchanges word for word; the
  NPC card summaries of those in the fight; `status`; the initiative message from `combat.js`.
- From then on every panel message, roll and fight result line in that mode goes to the fight
  desk, not to Sonnet. Table chat questions go to the clerk as in part B. Alerts and nudges for
  Sonnet are held (a fight blocks them already).

### 3. Ending and handing back

- **The fight ends** (`> Combat: end` from the fight desk): the bridge asks it for the report
  (a `handover`-kind turn, nothing shown): who is hurt, dead, fled, taken; what was said that
  matters; promises and threats; Criticals and lasting injuries; what was dropped, broken or
  taken; where everyone stands; the last beat and the question left hanging. The bridge gives
  Sonnet, on its next prompt: the report, the last six exchanges word for word, and the path of
  the whole fight (`panel\logs\fight-<mode>-<stamp>.md`). Sonnet carries on from the last beat and
  writes cards, the log and accounts as usual.
- **A hand-back** (`> Fight: to the DM <reason>` on its own line, never shown): the same report,
  and the player message that caused it goes to Sonnet unanswered. Sonnet finishes the fight.
- **A failure** (the fight desk errors, times out, or passes 100K): the bridge hands back by
  itself with the word-for-word fight so far and no report. A fight is never lost or stalled.
- The panel history is one unbroken log throughout; the voice is the same narrator; `{NPC}` voice
  tags work as now.

### 4. The switch

`panel\fight-config.json`: `{"campaign": "sonnet", "tutorial": "haiku", "sections": [...]}`.
Changed by Dustin's word only (through Claude; no panel button in this build).

## Design, part B: table help to the clerk

- New `rules-clerk/how-to.md` (and its place in `build-rules-library.py` and the manifest): how a
  player does things at this table. Rolling from the sheet and from the gold button, targeting,
  the Defend button, moving a token, the panel and its buttons, private messages, `/rules`,
  `/map`, handouts, the party ledger, what to do when sound is silent. Generic: no campaign, PC or
  player names.
- The clerk's `CLAUDE.md` and system line: it answers rules and table how-to. For anything else
  it answers exactly `FOR THE DM` and nothing more.
- Bridge, where `/ooc` lines arrive (today `say(kind="chat")`; `dm-in-chat.md` says where after its
  build): an `/ooc` line the screen would send to the DM, and that does not name the DM
  (`W.NAMES_DM`), goes to the clerk first. An answer is posted in the chat for everyone
  from "Rules clerk" (not spoken, flagged so it is never forwarded again). `FOR THE DM`, an
  error or a full queue: the line goes to the DM (or the fight desk during a fight) as today.
  Not during a huddle or break (as today). `/rules` and the Rules button stay private.
- Neither DM is told what the clerk answered (as today with `/rules`).

## Meets another design

"Make the DM narrate clearly in normal chat" (`dm-in-chat.md`) reworks `_deliver`, the voice path,
`say()` and the chat forward in `panel.js`, and merges lines queued while the DM is busy into one
turn. This brief keeps to the conversation side: the fight desk's replies go out through the same
`_deliver` and history; the `[fight brief]` block and the `> Fight:` line are cut where whisper
blocks are cut. The two builds touch `bridge.py` and `panel.js`, so they run one after the other
(repo rule: a build stays out of the files another running build is changing).

## Out of scope

- Haiku for anything else (travel, shopping, nudges, write-ups): decision 12.
- Spells by code; NPC tactics by code.
- Chat commands that act in Foundry with no model.
- A panel button for the switch.

## Touches

`dm-kit/panel/bridge.py`, new `fight_desk.py` (the cut of the guide, the routing, the report),
`fight-config.json`, `test_fight_desk.py`; `dm-kit/fight/HEAD.md` (new); `dm-kit/CLAUDE.md` (the
fight brief block, about 10 lines); `dm-kit/sandbox/SANDBOX.md` (one line); `check_malus.py` (the
section check); `panel.js` (cut the brief block and the `> Fight:` line from what is shown);
`rules-clerk/CLAUDE.md`, `rules-clerk/how-to.md`, `build-rules-library.py`, `rules-manifest.json`,
`rules_clerk.py`, `rules.js`, `test_rules_clerk.py`; `README.md` if the new folder needs a setup
line; `dm-kit/build-test/fight-desk/` (the PC test). Nothing in the Foundry world changes.

## How to check it worked

Cloud: the Python and node tests, `node --check`. `test_fight_desk.py`, with faked processes:
the guide is cut by headings and a missing heading fails; a brief block starts the desk and is
never shown; no block, the switch off or a PC-against-PC fight keeps Sonnet; messages route to
the desk during a fight and back after; the end report and the hand-back reach Sonnet with the
last exchanges; each failure hands back; the 90K warning and the 100K hand-back; chat questions
go to the clerk and `FOR THE DM` passes them on.

PC step (no player in the game; sandbox; each turn draws real usage, about 50 Haiku turns and 10
Sonnet turns):

1. The fight desk's start size in `usage.jsonl` is under 30K tokens, and it never read the DM's
   whole guide.
2. A scripted sandbox fight of about fifteen turns through the fight desk: every `> Combat:`,
   `> Attack:` and `> Test:` line was well formed; it never applied a number itself; it never
   spoke, acted or chose for a PC (the script's judge reads every reply for this); a failed test
   knocked nobody Prone; the fight ended with `> Combat: end` and a report.
3. A parley mid-fight ("we yield, what do you want?") makes it hand back, and Sonnet answers.
4. After the fight Sonnet is asked five questions about it and answers from the report.
5. Killing the fight desk mid-fight hands back with no message lost.
6. A how-to question and a rules question in the chat are answered by the clerk in the chat; a
   story question is passed to the DM; a line that names the DM goes straight there.
7. The fight's cost from `usage.jsonl` against the same script run with the switch on "sonnet".

Then Dustin plays a sandbox fight on Haiku. The campaign's switch stays on Sonnet until he says so.

## Build notes (2026-11-21, thread "start work on all the haiku issues")

Built in the cloud on top of #32 and #35 (this thread's branch); it goes to `main` after their PC
steps, just before its own. Part B was built in #35: the gatekeeper sorts the table's lines
(`rules-clerk/how-to.md`, the clerk's `FOR THE DM`), so no `/ooc` routing was added here. Readings
taken where the brief left a choice (not Dustin's decisions; tell him if asked):

- **The cut** (`fight-config.json` `sections`) adds three pieces to the brief's first list, all
  about what the desk says of people on the map: "Strangers by what the eye can tell", "An NPC
  that moves must really get there" and "Dead NPCs". "The parts of Fights on morale and no
  debuffs" are the bullets "Open a fight by saying", "Once blades are out" and "No debuffs".
  The code blocks the bridge puts on a prompt (`[Table since ...]`, `[In view of ...]`, `[Fight,
  from the DM Helper ...]`, `[NPC cards ...]`) are explained in a few lines of `HEAD.md` instead
  of cutting the guide's long paragraphs on them. Cut plus head: about 7K tokens.
- **`status`** is called by the desk itself as its first step (its first prompt says so); the
  bridge has no Foundry call of its own.
- **Held for Sonnet** while a brief waits or the desk runs: alerts, quiet-table nudges and
  refreshes. The desk gets the table digest, never alerts or scribe notes.
- **A hand-back** shows nothing of the desk's reply; Sonnet answers the same message. A foe who
  yields is a hand-back (a surrender); `> Combat: end` is for the last foe falling or fleeing.
  In the sandbox, a test order during the desk's fight is a hand-back too (said in the guide's
  fight brief bullet: `SANDBOX.md` gets no line, as it is at its 8 KB cap and the guide's bullet
  already names the sandbox's switch).
- **100K** hands back at once as a failure (the fight word for word, no report: asking a
  conversation that big for a report is the costly part); **90K** gives the GM logins one
  secret note.
- **Turn limits** are code constants (`fight_desk.py`): 6 minutes a turn, 3 for the report.
- **A fight between PCs** is caught twice: at the brief (its start line names only PCs, or the
  brief says so) and at the initiative message (every combatant is a PC).
- **The flags**: `--tools Read`, `--allowedTools mcp__foundry-mcp,Read`, `--permission-mode
  dontAsk`, `--disable-slash-commands`, `--no-session-persistence`; its `.claude/settings.json`
  takes only the DM folder's `enabledPlugins`. No `--strict-mcp-config`: it needs foundry-mcp
  from the user's config. It keeps no transcript, so its fight log lists its tool calls (PC
  test checks 1 and 2 read them there).
- **"`panel.js` cuts the brief"**: the bridge cuts the brief and the `> Fight:` line before they
  reach the history, and `private.js` (the panel's viewer filter, where whisper blocks are
  hidden) drops them too, should one ever get through.
- **The PC test's switch**: `POST /fight {mode, set: "sonnet", seconds}` holds a mode's fights
  with the DM for a while, in memory (it can never put fights on the desk: that is
  `fight-config.json`'s, by Dustin's word); `POST /fight {mode, kill: true}` ends the desk's
  process (check 5). The usage report gives the desk its own lines (`fight:<kind>`, `fight`).
- **"A fight is never lost or stalled"** (from the code review): a fight the combat tracker ended
  without the desk's `> Combat: end` (ended in Foundry, or the line forgotten) goes back at the
  next message as an ended fight, report and all; an empty answer is a failure ("it gave no
  answer"); a report that never comes gives the DM the whole fight word for word; when the desk's
  answer had begun at the table before a failure or a hand-back, the DM is told to carry on from
  it, not tell it again; the DM's turn after a hand-back gets the usual fresh-conversation
  recovery.
- **PC test check 2** brings the Test Bandit to 1 Wound by code after `--turns` desk replies (15),
  so the fight ends with `> Combat: end` within the run. Checks 2 and 4 are judged by one Sonnet
  call each with no tools (Rule Zero; the five answers against the fight's record). Check 6 runs
  the gatekeeper's own test (`test-gate.mjs --only 2,3,5`). **Check 7** plays the same script with
  the DM for 6 replies (`--sonnet-turns`, to keep the Sonnet turns near the brief's 10) and prices
  the desk's fight (its turns, its report, the DM's order and brief) against the DM's cost a turn
  times as many turns, all by `usage_report.py`'s prices.

PC step: `node dm-kit/build-test/fight-desk/test-desk.mjs` (about 55 minutes: about 50 Haiku
turns, 15 Sonnet turns and two judge calls; the sandbox only). Then Dustin plays a sandbox fight on
Haiku; the campaign's switch stays on Sonnet until he says so.

### First PC step (2026-11-23, at 20c5ea2): seven checks failed, the fixes

Checks 3 (the parley) and 5 (the kill) passed. What the others showed, and what changed:

- **All three sandbox copies joined every fight** (the PCs on a scene always join a `> Combat:
  start`), so the desk waited on two PCs whose players were away and rightly handed back: no
  attack was rolled (check 2), and the DM's answers about a fight that never ran failed check 4.
  The test's fight now hides the other copies' tokens on the hub (`fight-lib.mjs` setupFight,
  listed in the hub's flag `fightTestHid`) and shows them again at the end (backToStart). The
  product is unchanged: an away player's PC in the order is a hand-back, by Rule Zero.
- **The desk's first turn was 80K, not under 30K** (check 1), with a 7K guide: it was shown every
  MCP tool the account has. It is now shown only the foundry-mcp tools its own guide names in
  backticks (`execute-macro`, `move-token`, `toggle-token-condition` ...): the bridge keeps the
  tool names from the DM's process (its stream's init events) and gives the desk
  `--disallowedTools` for the rest (`fight_desk.denied_tools`; GET /fight shows `hidden_tools`).
  With no list from the DM yet, the desk is shown every tool, as before. A quick check before the
  long test: `node dm-kit/build-test/fight-desk/desk-start.mjs` (two Haiku calls).
- **Late `> Combat:` lines.** Dustin's Gamemaster window was in the background, where
  `combat.js` reads the DM's replies about once a minute. A `> Combat: next` from the last fight
  ran after the sandbox reset ("no combat is running"), became the next fight's first message,
  and the desk answered it with a `> Combat: start` of its own; a late line also put a fight back
  on the tracker after a reset (check 7), and check 6 ran while the DM was still answering. The
  test now lets the table go quiet (70 s, no DM turn, no new entry) before and after each reset,
  and resets again if a fight came back. `HEAD.md` tells the desk the DM's start began the fight:
  it never writes `> Combat: start`, and "no combat is running" only means the tracker has not
  caught up. The once-a-minute reading itself is a separate issue (it is every fight's, not only
  the desk's).

Second and third runs (2026-11-23, at a189b8d and 1505812), stopped early:
- The quick check: with only its own 8 Foundry tools the desk's start is 22.7K (75.6K with all 147);
  the first run's first fight turn added 4.8K to it, so about 27.5K against the 30K target.
- The world holds an empty encounter linked to no scene, which Foundry shows on every scene's
  tracker: the test took it for a fight. An encounter not started and with no combatants is no
  fight now (the DM's `> Combat: start` takes it).
- The desk handed the parley's fight straight back for the sandbox test order in its first
  prompt's exchanges. The sandbox line now says only an order that comes during the fight is a
  hand-back, and the first prompt says the exchanges are the DM's, already answered.
- The sandbox DM showed the hidden copies again ("to keep them in the fight order"), with the
  away players' turns to be skipped. The test order now says they are offstage for the test and
  hidden on purpose; a fight an earlier run left on the hub is reset first.

Fourth run (2026-11-23, at 489d026): checks 1, 3, 5, 6 and 7 passed; the desk's first fight turn
was 28.2K, and the fight cost 1.6 times less on the desk than on the DM.
- The desk wrote `> Attack: ... , Knife` for a Core "Human" foe, whose sheet has only the traits
  `Weapon` and `Ranged (50)`. Code refused it (the first refusal a message late, as in #52), the
  desk sent it again, and in the end handed the fight back, so it never ended with `> Combat: end`.
  The head now says to name a weapon as the stat block has it, or leave it out.
- The desk's status calls said `scene: "sandbox"` (a map name), so status read "Combat: none".
  The sandbox line now spells the call out with `space: "sandbox"`.
- The judge of check 4 counted a number twice when it corrected itself, and called a PC's Fortune
  from the sheet invented. It now counts its last word on each number, and a sheet value the
  record does not mention is not wrong for that.

Fifth run (2026-11-23, at 07903ee): the desk told a whole fight for the first time (16 replies, 3
attacks, 3 defences; start 27.6K; 5.7 times cheaper than the DM alone); checks 2, 3, 4 and two waits
failed.
- Dustin's Gamemaster window was in the background, so it ran each `> Attack:` up to a minute late
  (#52), and the test's player waited only 30 s for the attack card. The desk then sent the attack
  again (at a table that is two attacks). The guide now says an attack can take a minute or two and is
  never sent again before its result; the test's player waits 150 s.
- The desk's answer to "Combat started" sometimes came before the test read the DM's start, so the
  test never defended its attack and waited six minutes. It is now read as the fight's first reply.
- The last foe at 0 Wounds was handed back "due to yield (brief)". The head now says a foe at 0 Wounds
  has fallen, whatever the brief says it does when hurt: the desk ends the fight and the DM plays the
  plea after the report. A foe who yields on its feet is still a hand-back.
- Check 3 passed on the long fight's record when the parley's desk never closed; it now reads only
  its own desk's record. Check 4 judged the DM's answers about what happened after the hand-back.

Sixth run (2026-11-23, at 0f2b0c6): every `> Attack:` was sent once and ran in 2 to 9 s; six checks
failed for other reasons.
- Gundrik went down first, and the desk handed back as it should. The test now fights the long fight
  once more when the PC went down, so the desk's own end is checked.
- For "I attack", the desk (and the DM after it) wrote how Gundrik aimed and how his hand shook; the
  judge called it Rule Zero. The guide's Rule Zero now says a PC's attack is told by what the dice
  gave and what the foe does, never by how the PC moves, aims or looks.
- After a sandbox reset the next fight's desk read the last fight's end in its exchanges and handed
  back. The head now says status wins over the exchanges, and the test order says the sandbox is at
  its stocked start.
- Check 4's one wrong answer came from the DM's own reply after the hand-back; the judge now reads
  those replies too. Check 7 priced the DM's two turns in the desk's fight on a 234K conversation
  against a 94K one; both sides now count the DM's own turns at the DM's rate. The gate's median of
  two calls was the slower one; it is now their mean.

Seventh run (2026-11-23, at 243e4be): Rule Zero passed; three checks failed, then a call timed out in
check 7 and the script stopped before its last reset.
- Gundrik fumbled, and the desk handed back because the Oops! "might hit" Miri's hidden, offstage copy
  two yards away. The head now says a PC not in the fight is never in reach of anything in it, and the
  test moves the hidden copies 30 yards off (and back after).
- The parley's `> Combat: start` came with no fight brief, so the DM kept the fight (safe, but the
  saving is lost). The test order now asks for the brief as always; a DM that forgets it at a real
  table still tells the fight itself.
- The desk's first reply told the table its reading of status ("> Sandbox reset: Gundrik is at 14 of
  14 Wounds ..."). The head now says nothing of status, a reset or the exchanges goes to the table.
- Check 4's judge called "round 3" (read from the tracker) wrong; it now allows tracker values. A check
  that stops part way now still puts the sandbox back.

Eighth run (2026-11-23, at 31d3370): the best yet. The desk ended the long fight itself with
`> Combat: end` after a Gut Wound at 0 Wounds; the parley came back and the DM answered it; the kill,
the gate (median 1238 ms), Rule Zero, one send per attack and a clean reset all passed; the desk cost
3.6 times less than the DM alone ($0.051 against $0.181). Two checks failed.
- The desk's start came to 31607 tokens: it read `digests\foundry-auto-modifiers.md` in its first turn
  (earlier starts 27637 to 28684). The head now says read nothing at the start, and the digest only when
  a test needs a modifier the desk is unsure of.
- Check 4's judge never saw the DM's answers: the DM's reply after the desk's end was still marked the
  desk's (the record keeps "ended"). The test now marks every reply after the desk's end line as the DM's.

Ninth run (2026-11-23, at a7d3e66): the start came to 28435 tokens with no read, check 4's judge found
5 of 5 right, and the parley, the kill, the gate, the reset and one send per attack passed; 2.5 times
less than the DM alone. Two checks failed, both on one line the desk wrote when the robber fled at 3 of
12 Wounds: "> Test Bandit flees with 3 of 12 Wounds. Nobody is following it, so the fight ends here."
- "Nobody is following it" decided for the PC (Rule Zero). The head now says a foe who runs is told
  running and removed, the fight ends on "What do you do?", and whether anyone follows is the players'
  (a PC who follows is a chase, the DM's). The desk's first reply also opened "Its turn, so I'll make the
  attack": the head now says nothing of itself or what it is about to do goes to the table.
- The test read "> Test Bandit ..." as a malformed `> Test:` line (the foe's name starts with "Test"); a
  note that starts with the foe's name is no longer a machine line. The sixth run's "Dislocated
  Shoulder" test had sat open in the Gamemaster window since: each sandbox reset now closes a PC copy's
  test dialogs in the engine's window first.
