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
