# Brief: the guide's rarely needed sections become targeted look-ups

Status: READY TO BUILD. Dustin chose "Move rare sections to look-ups" on a card on 2026-12-03 (5:02 AM ET) and
answered "recc" to all six questions of round 1 at 5:11 AM ET, so every recommended answer below is his
decision: do not re-ask.
Spec issue: #89 (opened 2026-12-03).
Queue: next after adventure loader Build 2 (his answer 6). Two builds (see "Builds").
Thread: "Stop the DM reading irrelevant adventures" (design, Fable, 2026-12-03).
Asked by Dustin 2026-12-03: "when the dm loads up does it read every single adventure", "it shouldnt be reading
stuff thats irrelevant", "have it not do that". Build: an Opus cloud thread at medium effort, then the PC step.

## Goal

The DM's guide (`dm-kit/CLAUDE.md`) holds what matters on every turn. How-to that is needed only now and then
lives in look-ups, and a look-up brings the DM only the few lines the moment needs: they ride on the event where
code raises the moment, they come back in a helper's answer where the DM calls one anyway, and otherwise the DM
opens one short part from a list. No rule of the game and no rule of
Dustin's changes; only where the words live.

Target: the guide at or under 150 KB after Build 1 (it is 204 KB), a conversation's start about a sixth
smaller; Build 2 takes more.

## Why

Measured in this thread from `panel\logs\usage.jsonl` (20 Nov to 2 Dec 2026, sandbox conversations):

- The DM reads no adventure at start. What it reads on every request is the guide, whole.
- A conversation's start was 88K tokens on 20 Nov (guide 132 KB) and 112K on 30 Nov (guide 198 KB). About 16K
  of a start is shared between conversations (Claude Code's own instructions and built-in tools); the Foundry
  tools are deferred, so the tool list is not the large part. The guide is an estimated 70K tokens, about 60%.
- A start costs $0.32 to $0.47 at API prices, nearly all of it writing the guide to the cache, and a long night
  starts several conversations. The median DM request in those two weeks was 104K tokens, so the guide is
  about two thirds of a typical request.
- The guide doubled in two weeks (102 KB on 19 Nov, when Dustin said no to slimming it; 204 KB on 3 Dec),
  because every build adds its how-to to it.

## The cost rule the design follows

- A section in the guide costs its size on every request, at the cached price.
- Text the DM opens itself costs one extra request, which re-reads the whole conversation, and the text then
  stays in that conversation until the next fresh one. Opened early in a conversation, a long page is dearer
  than having left the section in the guide.
- Text that rides on a prompt the DM was getting anyway, or on the answer of a tool it was calling anyway,
  costs no extra request.

So a section moves only when most conversations never need it, what is looked up is as short as the moment
allows, and code brings it wherever code can.

## Decisions

0. **The rarely needed sections move to look-ups** (Dustin, 2026-12-03, card). This replaces his 2026-11-19
   "no" to slimming the guide.
1. **What moves** (Dustin, 2026-12-03: "recc"): how-to the DM needs less than once in most hours of play. The
   table under "What moves" lists it: about 57 KB.
2. **What never moves** (Dustin, 2026-12-03: "recc"): Rule Zero, how the DM talks, every rule of the game,
   rolls, fights, NPCs, whispers, and the campaign's own section.
3. **How a look-up reaches the DM** (Dustin, 2026-12-03: "recc"): code hands it over at the moment it is needed
   wherever code can tell; the DM opens the rest from a "when this happens, open that" list in the guide.
4. **The proof** (Dustin, 2026-12-03: "recc"): about twelve sandbox situations that each need a moved part, run
   once on the new guide, checking the part reached the DM and the DM did the right thing.
5. **Keeping it from growing back** (Dustin, 2026-12-03: "recc"): a cloud test fails when the guide passes
   150 KB, so a new build puts its how-to in a part and one line in the guide.
6. **Place in the queue** (Dustin, 2026-12-03: "recc"): next after adventure loader Build 2.

7. **Look-ups are targeted** (Dustin, 2026-12-03, after the six: "what about more targetted lookups"). Read as:
   the DM gets only the few lines it needs for the moment, never a whole page. He was told this reading and the
   three kinds below; if he meant something else, that is his to say. It changes decision 3's "page" into a
   short part, and adds the helper answers (Build 2).

Decided earlier, kept: the DM never speaks, acts, thinks or chooses for a player character; owned books only;
the sandbox follows the same guide as the campaign so a test shows the real thing; DM tools are generic; the
fight desk and the roll desk keep their own short guides, cut by code from this one.

## The design

### Parts

- A look-up is a **part**: one short Markdown file, 3 KB at most, about one moment ("payday", "a light goes
  out", "a letter is found"). Parts sit in a folder per subject, `dm-kit/guide/<subject>/<part>.md`. A part's
  first line says when it applies. Its text is the guide's own text, moved, not rewritten. The eight files in
  `dm-kit/procedures/` are look-ups already and stay where they are, whole.
- `dm-kit/guide/parts.json` lists every part, the procedures too: `file`, `when` (the words for the guide's
  list), `event` (the moments code brings it, may be empty) and, from Build 2, `tool` (the helper actions whose
  answer carries it).
- Each moved section leaves a stub in the guide under its old heading: one to three lines that say what the
  subject is, when to look, and any line that binds on every turn (for papers: never read a paper's words out
  in open narration). The stub is what keeps the DM from acting on a half-remembered rule.
- The guide's "Procedures: read the file first" table becomes "Look-ups: read the part first": one line per
  subject, naming its parts and the moment for each. A cloud test keeps the table and `parts.json` in step.

### Three kinds of look-up

1. **Tied to an event** (Build 1). Where code raises the moment, the part rides on the event's own line in the
   prompt, so the steps arrive with the news and cost no extra request. Each one is something the bridge
   already knows today:
   - a session's first prompt (the bridge's own test for it, as for the table's state): the session-start part;
   - the handover prompt and the fresh-conversation start-up prompt: their instructions ride on the prompt
     itself, which code already writes, so that guide section shrinks to two lines;
   - a token dropped on a travel map (the digest's travel line): the travel-map part;
   - a light burning low, and a light gone out (the lights alerts): one part each;
   - payday the day before and on the day (the DM Helper's line): the payday part.
2. **Tied to a tool** (Build 2). Where the DM calls a helper anyway, the helper's answer carries the next steps
   for that action, from the same part files (the macros read them through the bridge, as the DM Helper reads
   the packs). `hire` answers with what to record and how the wage works; `wages employ` with payday; `make`
   with how to describe the rooms and light them. That costs no extra request either, and it lets the long "how
   to use each action" tables in the guide shrink to the action's name and arguments.
3. **Opened by the DM** (Build 1). For a moment only the DM can tell ("the players say they are stopping", "a
   player wants to hire someone"), the list names the one part and the DM reads that file.

A part is brought by code once a conversation, and again only when its file changed. `panel/pages.py` does the
bridge's side, in the manner of `adventures.py` and `npc_cards.py`: pure code, its own unit tests, one object
per DM conversation that remembers what it has brought. No matching on words in a player's line: where the
proof run shows the DM missing a part that only words could have told, a `words` trigger for that part is the
fix, added then. Campaign and sandbox alike. A switch `"guide_parts"` in `watch-config.json` turns the
bringing off; the DM's list still works. The fight desk and the roll desk are brought no parts.

### Measuring

- `usage.jsonl` gains, on a DM turn's line, `parts_brought` (parts code put on the prompt or in an answer) and
  `parts_read` (parts the DM opened itself: the Read calls whose path is a part's file).
- `usage_report.py` prints, per night, each part's count and the start size of each conversation.
- The rule for moving a part back: a part brought or read in more than half of the conversations over two
  weeks of real play costs more out than in. The report names such parts; moving one back is a small fix with
  Dustin's word.

### The desks

The fight desk and the roll desk cut their guides from `dm-kit/CLAUDE.md` by the start of a line
(`panel\fight-config.json`, `panel\roll-config.json`, 35 and 14 lines). None of those lines moves. Their
builds (`fight_build`, the roll desk's `system_text`) must still report nothing missing, and Check Malus's
two checks of them must stay green.

## What moves

Sizes are from the guide of 2026-12-03 and approximate. Each subject is a folder of short parts; the build cuts
the parts by moment. "Stays" is the stub plus anything named.

| Guide section | Subject folder | Reaches the DM | Stays in the guide |
| --- | --- | --- | --- |
| Before each session (2.7 KB) | `guide/session/` | event: a session's first prompt | the heading and one line |
| After each session (3.4 KB), Session recaps (2.8 KB) | `guide/session/` | the list ("the players say they are stopping"), parts: closing at the table, the records, the recap | one line: close at the table first, then read the part |
| Fresh conversations in one night (1.3 KB) | the two prompts themselves | event: on the prompt | two lines: neither is answered to the table |
| Party size and hirelings: hirelings, wages, waiting to be found (5.8 KB) | `guide/hirelings/` | the list ("a player wants to hire"); event: payday; Build 2: the answers of `place`, `hire` and `wages` | party size, and all of "Fights" |
| Places on the fly: openings to the sky, rebuild a map, miles between towns, the journey and town paragraphs, prep marks (about 8 KB) | `guide/maps/` | the list; event: a travel-map drop; Build 2: the answers of `make`, `rebuild`, `journey`, `town` | squares, the action table, order of choice, who goes on a map, words and map agree |
| DM Helper: eyes on the table, the travel-map part (5.1 KB) | `guide/maps/` | event: a travel-map drop | status, alerts, watches |
| DM Helper: let code do the dice, the rarely used rows (about 4 KB) | `guide/helper/` | the list ("trade, downtime, a journey's stages"); Build 2: each action's own answer | the rows used in most sessions |
| Rules sources: the premium modules paragraph (4.0 KB) | `digests/library-index.md` already says it; what it lacks moves there | "Read it before choosing material", as now | the optional rules that are ON, the not-owned warnings (Power Behind the Throne, Enemy Within 2 to 4) |
| Player handouts: making and preparing papers, languages, the status file (about 5 KB) | `guide/papers/` | the list ("a letter, poster or note is found, written or handed over") | never read a paper's words out; the hand-over lines |
| Lights that burn down (about 3.5 KB) | `guide/lights/` | the list ("somewhere dark"); events: a light low, a light out | ask each player what they carry; never pick a light for a PC |
| The world moves on (2 KB), Open accounts (1.5 KB), The action log (1.2 KB) | `guide/records/` | the list | one line each |
| Ambient sound (2.5 KB), YouTube music (6.5 KB), Suno music (1.9 KB) | `guide/music/` | the list ("a player asks for music, a theme is due, the music is wrong") | the score plays by itself; the character themes (they are the campaign's) |

Build 1: about 60 KB out, about 3 KB of stubs and list in: about 57 KB, 28% of the guide.
Build 2 (a guess until the text is cut): another 15 to 20 KB, from the how-to under the action tables that stay
(the Scene Maker's table and its paragraphs, "DM Helper: let code do the dice", "Foundry tools").

Left in whole on purpose, though large: "Running the table" (20 KB, with "Lines that came in together"),
"Rules: how we resolve things" (17 KB), "Fights" (5 KB), "NPC cards", "Private whispers", "Narrator voice",
"Changes by a line", "The campaign spine", "Running a loaded adventure".

The build may move a line the table does not name, or keep one it names, where reading the text shows the
table wrong. It lists each such choice in its report. It never drops a line.

## Builds

- **Build 1: parts, the list, the events.** Everything above but kind 2. Touches the guide and the bridge.
- **Build 2: the helpers' answers.** `dm-helper.js` and `scene-maker.js` answer with the part for the action
  called (read through the bridge, once a conversation), and the guide's action tables shrink to names and
  arguments. It starts with a count from Build 1's `usage.jsonl` of which parts the DM opened itself: those
  are the ones to tie to a tool first. Its place in the queue is right after Build 1 unless Dustin says
  otherwise.

## Out of scope

- Any change to a rule, a table choice or what the DM does. A sentence is moved or it stays.
- Rewriting the guide for length, or merging sections.
- Scene desks, a shorter tool list, or any other usage cut (`dm-usage-next-cuts.md` in project memory).
- Matching parts on words in a player's line (see "Three kinds of look-up").
- The fight desk's and the roll desk's cut lists, the rules clerk, the adventure packs.

## What it touches

- `dm-kit/CLAUDE.md` (shared; Build 1 rewrites much of it, so it runs alone: no other build edits the guide
  while it runs, and it starts from the guide as the last build left it).
- New: `dm-kit/guide/<subject>/*.md`, `dm-kit/guide/parts.json`, `dm-kit/panel/pages.py`,
  `dm-kit/panel/test_pages.py`, `dm-kit/build-test/guide-lookups/`.
- `dm-kit/panel/bridge.py` (shared): the part on an event's line, the handover and start-up prompts' own
  instructions, `parts_brought` and `parts_read` on the usage line; in Build 2 a GET for a part by action.
- `dm-kit/panel/usage.py`, `usage_report.py`, `watch.py` (the switch), `check_malus.py` (every part in
  `parts.json` exists).
- `dm-kit/digests/library-index.md`, `dm-kit/sandbox/SANDBOX.md` (where it names a moved section),
  `dm-kit/sandbox/tests.md` if it does.
- Build 2: `dm-kit/foundry/dm-helper.js` and `dm-kit/foundry/scene-maker.js` (both shared), `macros.json` only
  if a macro is added (none is planned).
- `tools/test/` or the panel tests: the cap test and the list test.
- The repo `CLAUDE.md`: one line under the cloud checks, that the guide has a cap and how-to goes in a part.
- `CONTEXT.md`: the words "look-up" and "part".

## How to check it worked

In the cloud, before the push:

1. Nothing is lost: a script compares the guide before the build with the new guide plus the parts. Every
   line of the old guide is in the new guide or in exactly one part. Lines that were reworded into a stub are
   listed by the script and read by the build.
2. The cap: the guide is at or under 150 KB and every part at or under 3 KB; the test fails otherwise and its
   message says where how-to goes.
3. The list: every part in `parts.json` exists, is named in the guide's table, and every `guide/` path the
   guide names exists.
4. The desks: `fight_build` and the roll desk's build report nothing missing; their tests pass.
5. `pages.py` unit tests: once a conversation, again on a changed file, each event brings its own part and no
   other.
6. The whole panel suite and the node tests.

On the PC (`docs/agents/pc-step.md`), nobody in the game:

7. Sync green, deploy clean, the bridge restarted, the panel tests there, Check Malus green.
8. The situations run, `node dm-kit/build-test/guide-lookups/situations.mjs`, on the sandbox DM in a fresh
   conversation: about twelve lines, each needing one moved part (hire a guard; payday; a torch in a cellar; a
   light going out; a letter found; a token dropped on the travel map; a request for music; rebuilding a map;
   "we stop here for tonight"; a debt owed; a trade; a week off). For each: the part was brought or read (the
   usage line) and no other part of that subject was, and the reply did the thing the part asks for (a named
   Do line or helper call, read by code; a short Haiku judgement only where code cannot tell). It writes a
   report and puts the sandbox back.
9. The size: the start of that conversation in `usage.jsonl` against the last start before the build. Report
   both numbers.

Build 2 adds: for each tied action, a call in the sandbox whose answer carries the part once and not twice in
one conversation; the situations run again; the guide's size.

A build is finished when its checks have a written result, the push is on `main`, and the reply to Dustin
gives the guide's size before and after and the start's size before and after.

## Choices of mine, his to overrule

- My reading of "more targeted" (decision 7) and the three kinds.
- Two builds, the helpers' answers second.
- A part is a file of its own, 3 KB at most, in a folder per subject (a file is the surest thing for the DM to
  open; a heading inside a long page needs a guess at its length).
- One `parts.json` for parts and procedures alike.
- No word matching in Build 1.
- The move-back rule (more than half of two weeks' conversations).
- The premium modules paragraph goes into the library index, not a new part.
- 150 KB as Build 1's cap: about what the table leaves, with a little room. Build 2 lowers it to what it reaches.
