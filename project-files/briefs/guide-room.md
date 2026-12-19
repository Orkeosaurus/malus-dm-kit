# Brief: free up room in the DM guide (rare rules, fight how-to and switched-off features become look-ups)

Status: READY TO BUILD. Dustin answered "recc" to all eight questions of round 1 on 2026-12-14 (2:36 AM ET), so
every recommended answer below is his decision: do not re-ask.
Spec issue: #108 (opened 2026-12-14).
Queue: next on the PC after spend reminders #99 Build 2, ahead of magic #93 Build 1 (his answer 8). Two builds.
Thread: "Free up room in the DM guide" (design, 2026-12-14). Asked by Dustin 2026-12-14 in his main chat ("1", to
"Free up the DM guide: it's at 148,995 of its 149,000 bytes, so the next build that adds a line has no room. Moving
rarely used rules into look-ups would make room for everything still queued"), to be designed and queued like
other new ideas, without changing what the DM knows. Builds on guide look-ups #89 (`guide-lookups.md`).

## Goal

The DM's guide (`dm-kit/CLAUDE.md`) gets back about 28 KB of room, and keeps it. No rule of the game and no rule
of Dustin's changes, and the DM still has every line when it needs it: what moves goes word for word into a
look-up part, and code brings that part at the moment it matters wherever code can tell. Every DM request reads
about a tenth less.

## Why

Measured 2026-12-14 on `main` (838a1d8):

- The guide is 148,982 of its 149,000 bytes (`test_pages.py`). Since 2026-12-13 every build that touched it
  (#82, #85, #86, #88, #90, #91) got its lines in by trimming other guide text; #85 went over (149,373) and had to
  be cut back. The builds still queued (#93 B1 and B2, #92, #94, #90 B2, #95, #96, #98, #102, #85 B2, #88 B2, #82
  B2, #100 B3 and B4) need about 6 KB between them at one line each, and more if any needs a paragraph.
- 69 look-up files (125 KB) are out already (#89). What is left is mostly what the brief of #89 kept on purpose:
  "every rule of the game", fights and rolls. Dustin's answer 1 now lets rare rules move.
- 1 KB of guide is about 340 tokens on every DM request (my estimate from #89's measurement: 21 KB out was 21,157
  tokens off a start, and the guide is re-read, cached, on every request). 28 KB is about 9,500 tokens a request.

## The cost rule (from #89, unchanged)

A section in the guide costs its size on every request. A part the DM opens itself costs one extra request and
then stays in the conversation. A part that rides on a prompt or a tool answer the DM was getting anyway costs no
extra request. So only what most conversations never need moves, and code brings it wherever it can. Text needed
in nearly every conversation never moves: bringing it every time is a cap raise in disguise.

## Decisions (Dustin, 2026-12-14, "recc" to all eight)

1. **Rare rules may move.** This revises his 2026-12-03 "every rule of the game stays" (#89 decision 2). Rules
   needed in few conversations move word for word into parts, each leaving a stub of one line in the guide where
   it was (what the rule is called, its page, where the part is). **Never moves:** Rule Zero and "One player, one
   PC", how the DM talks (In character, Your voice, Narrator voice), calling tests and setting difficulty ("When
   to roll", "You set the difficulty", the `> Test` line), the Outcomes and Opposed rules, "Danger, fairly",
   Fortune, Resolve and Resilience, Private whispers, NPC cards, the campaign spine, Running a loaded adventure.
2. **How they arrive.** Code brings a rule's part on the code-made line that announces the moment (a fight line
   that says Deathblow, a failed Do line, a roll with no test open), so it costs no extra request. The DM opens the
   rest from the guide's Look-ups table, as now.
3. **Word triggers.** For a moment only a player's words announce (a jump, one PC attacking another, helping
   another PC), code brings the part when a player's line matches a short list of words for it. A wrong match
   costs at most one part (3 KB at most), once a conversation. This lifts #89's "no matching on words".
4. **Fight how-to arrives at a fight's start, as Build 2.** About 10 KB that matters only once a fight runs (the
   tracker lines after the start, the round's end, turn sheets, NPC limits in a fight, attack line detail) rides
   on the "Combat started" message. How to size, start and brief a fight stays in the guide. The fight desk still
   gets every line it gets today. Build 2 passes only after a whole practice-night fight.
5. **Switched-off features.** The roll brief and quiet nudges (3.3 KB; the roll desk is off in the campaign) and
   the scribe (1.1 KB; it cannot start, KoboldCpp is gone) come only while the feature is on: on the
   `[Roll desk: on ...]` line and the `[Scribe's notes ...]` block, which code writes only then.
6. **Tidying.** The date stamps ("(Dustin, 2026-11-20)", about 55, 1.5 KB) leave the guide and are kept, by
   heading and line, in `docs/guide-history.md` (repo only, the DM never reads it). A stamp that holds Dustin's
   words defining the rule keeps the words, without the date. What the guide says twice is said once (about 3 KB),
   and every merge is listed in the build's report.
7. **Afterwards.** The cap drops to the guide's new size plus 8 KB (Build 1 sets it; Build 2 lowers it again). A
   build adds at most one line to the guide, puts its how-to in a part, and never trims other text to fit. When
   the cap is reached again, the next section on "Next to move" below moves, without a new design round.
8. **Queue.** Next on the PC after spend reminders #99 Build 2, ahead of magic #93 Build 1.

Decided earlier, kept: the DM never speaks, acts, thinks or chooses for a PC; owned books only; sandbox and
campaign follow one guide; DM tools are generic; parts are 3 KB at most, first line "When: ...", listed in
`guide/parts.json`; a part is brought once a conversation and again only when its file changed; the
`"guide_parts"` switch turns bringing off; the move-back rule (a part brought or read in more than half of the
conversations over two weeks of real play moves back, on Dustin's word).

## The design

### Build 1: rare rules, switched-off features, tidying, the cap

**What moves** (sizes from 838a1d8, approximate; the build cuts parts by moment):

| Guide text | Part | Reaches the DM | Stub in the guide |
| --- | --- | --- | --- |
| Rules: Deathblow (0.9 KB) | `guide/rules/deathblow.md` | event `deathblow`: a fight line that says "Deathblow" (blows-engine.js, fight.js) | Deathblow is ON (p. 160): the fight line says so; part |
| Rules: Shooting into Melee and into a Group (0.6 KB) | `guide/rules/shooting-melee.md` | event `shot_melee`: a fight line for a shot at an Engaged target or a stray shot (fight.js); words: a player shooting into a fight | ON (p. 162), code gives the -20; `group` for a group; part |
| Rules: Leaping and falling (1.4 KB) | `guide/rules/leap-fall.md` | words: jump, leap, climb down, drop down, fall; the DM's own `fall of` Damage line's answer (fight.js) | a leap or fall (p. 166): part, before the roll |
| Rules: A roll you did not call (1.3 KB) | `guide/rules/unasked-roll.md` | event `unasked_roll`: the result line with no test open, or a "(set at ...)" that differs (bridge.py, offers.js) | you set the difficulty; read it at yours; part |
| Running the table: PC against PC (2.0 KB) | `guide/rules/pc-vs-pc.md` | words: an attack word in one player's line naming another PC (code knows the PCs' names); a `> Combat: start` naming a PC | allowed, never refused, by the normal rules; part |
| Running the table: Assistance, the detail (1.8 KB) | `guide/rules/assistance.md` | words: help, assist, give a hand, a leg up; the DM's list | +10 a helper, best chance rolls, the player's choice; part |
| Running the table: Corruption, all but the exposure test line (1.2 KB) | into `guide/corruption/` (the parts there now) | as those parts are brought today; event: `due` says Corruption against its limit | exposure is a test every time; Dark Deals are the player's |
| Lights: Darkness (1.3 KB) | `guide/lights/darkness.md` | event `light_out`, `light_low`; a fight started on a map with darkness (scene.py's start note); the list | dark is Hard to hit (-20), Very Hard to shoot (p. 161); part |
| Changes by a line: A change that did not happen (0.8 KB) | `guide/tools/failed-change.md` | event `failed_change`: do_lines.py's `FAIL_HEAD` line | the failed line comes back to you; never tell the table |
| The roll brief and Quiet nudges and watches (3.3 KB) | `guide/rolls/roll-brief.md`, `guide/rolls/nudges.md` | event `roll_desk_on`: the `[Roll desk: on ...]` line (roll_desk.py), each part only for the jobs the line names | none: the line itself says "Leave a roll brief" and names the part |
| DM Helper: the scribe (1.1 KB) | `guide/helper/scribe.md` | event `scribe`: the `[Scribe's notes ...]` block (scribe.py `BLOCK_HEAD`) | none |
| Date stamps (1.5 KB), twice-said text (about 3 KB) | `docs/guide-history.md` for the stamps | (not for the DM) | (gone or said once) |

About 19 KB out and 2.5 KB of stubs in: about 16 KB back. The build may move a line the table does not name, or
keep one it names, where reading the text shows the table wrong, and lists each choice in its report.

The desks' lines move with care: the fight desk's guide is cut by line starts from `## Rules: how we resolve
things` whole, `**Psychology`, `**Fortune, Resolve and Resilience` and others (`panel/fight-config.json`, 35
entries); the roll desk's from 14 (`panel/roll-config.json`). See "The desks" below.

**Word triggers** (kind 4 of look-up, new in `pages.py`):

- `parts.json` gains `words` on a part: a list of plain words or short phrases, matched whole-word and without
  case on the text of a player's line only (the `[As <PC>, played by <player>]` lines and private whispers to the
  DM), never on the DM's own reply or on code-made text. `{pc}` in a phrase stands for any other PC's name or
  first name, so `attack {pc}` matches "I attack Lambert" from Miri's player but not from Lambert's own.
- A match brings the part once a conversation, as an event does, on that same prompt. No part has words unless
  this brief or a later one gives them; the build starts with the lists in the table above and keeps each to ten
  entries or fewer.
- `usage.jsonl` marks a part brought by words (`parts_brought` gains `"by": "words"`), so the move-back count and
  a wrong-match count can be read later.

**Switched-off features:** `roll_desk.py`'s on line and the scribe's block are already written only while the
feature is on. The part rides on them as an event does. With the feature off, the DM never sees the text, as
today it never sees the line.

**Tidying:** the build strips stamps with a script that writes `docs/guide-history.md` (heading, the stamp, the
line's first words) and checks no desk line start changes (a desk entry that starts with a stamped heading keeps
working: the stamps are at the end of headings). Twice-said text: the build finds the pairs (for example "An NPC
that moves walks there" under Using Foundry and `> Move:` under NPCs; "Doors, lights and hidden things" and the
Do line table; "A round's end is code's" in Rules and its own section; the round-counter bullet and its section),
keeps the fuller one where the DM acts, and leaves a pointer of a few words at the other.

**The cap:** `test_pages.py`'s cap becomes the guide's size after Build 1 plus 8,192 bytes, rounded up to the next
1,000. Its failure message says: "the guide is full: add one line here and put the how-to in a part
(dm-kit/guide/); if one line will not fit, move the next section on 'Next to move' in
project-files/briefs/guide-room.md". The repo `CLAUDE.md`'s cap line is changed to the new number and the rule.

### Build 2: fight how-to at a fight's start

**What moves** (about 10 KB; the build cuts by moment):

| Guide text | Part |
| --- | --- |
| Combat: every line after the start line and "end your reply there" (`> Combat: next`, add, defeated, remove, turn, end, a foe who flees, the order) (1.6 KB) | `guide/fights/tracker.md` |
| Rules: "In a fight code does the sums", the `> Attack:` line's detail and reloading, the map shows each blow (2.0 KB) | `guide/fights/attacks.md` |
| The round's end (1.4 KB) and the Rules bullet that repeats it | `guide/fights/round-end.md` |
| Rounds outside a fight (2.1 KB) | `guide/fights/round-counter.md`, event `round_counter`: the `[Round counter, from the DM Helper` line (rounds-engine.js) |
| NPCs: "In a fight code holds the book's limits", Turn sheets, "A fight stops every routine", a PC moving past their Run (1.4 KB) | `guide/fights/npc-turns.md` |
| Rules: Engaged's ruling lines, Advantage's own Do line (0.4 KB) | `guide/fights/engaged-advantage.md` |
| The fight brief's how-to beyond its block (fight desk switch, coming back mid-fight) (0.8 KB) | `guide/fights/desk.md` |

Stays in the guide: Combat's first two bullets (`> Combat: start`, end the reply there), "Fights" under Party size
(book fights, made-up fights, no debuffs, preparedness, the fight brief's block), `> Damage:`, Prone, the `>
Attack:` line's one-line form, Helpless, and a stub "A fight's running lines come with the Combat started message:
`guide/fights/`".

**How they arrive:** a new event `fight_start` on the "Combat started ... Initiative order" message
(`scene.py FIGHT_STARTED`, already read by the bridge) brings `tracker.md`, `attacks.md`, `round-end.md` and
`npc-turns.md` on that one prompt (about 7 KB), once a conversation. A fight the DM starts later in the same
conversation has them already. A round counter brings `round-counter.md` on its own line. The fight desk's own
build reads the parts (below), so it is brought nothing.

**The proof** (Dustin's answer 4): Build 2 passes only after a whole practice-night fight on the practice players
(#100), from `> Combat: start` to `> Combat: end`, with no wrong tracker line, no double Bleeding or Fatigued, no
NPC moved past its limit and no PC's turn taken, read by code from the night's own checks (`practice_checks.py`)
and by a short read of the transcript.

### The desks (both builds)

`fight_desk.cut` and `roll_desk.system_text` cut from the guide by line starts. A config entry may also be a part:
`"part:guide/fights/tracker.md"` takes that part whole, after the guide's pieces, under its first line. When a
build moves a line a desk's entry names, it puts the part in that desk's config in the same commit. The check:
the desk's whole text before the build and after it hold the same sentences (order may change), so the fight
desk and the roll desk lose nothing; Check Malus's two desk checks stay green. Changing the desk configs here is
covered by Dustin's answer 4 ("the fight desk still gets every line"); the desks' mode switches do not change.

## Next to move (decision 7: the order when the cap is reached again)

1. Places on the fly (Scene Maker): the action table's long rows, "Words and map agree", the travel-map bullets
   (about 4 KB), into `guide/maps/`, tied to the Scene Maker answers as #89 Build 2 did.
2. DM Helper: eyes on the table, the watches table and the `item` kind's detail (about 3 KB), into
   `guide/helper/watches.md`, tied to `watch`.
3. NPC cards: "Strangers and known people on the map" (3.4 KB), into `guide/tools/token-looks.md`, tied to
   `meet` and `disguise`.
4. Changes by a line: the macro actions paragraph and "Pointing at the map" (about 1 KB), into
   `guide/tools/do-lines.md`.
5. Running the table: the ready check and huddle detail (about 1.3 KB), into `guide/session/`.

A move from this list follows Build 1's rules (word for word, a stub, a trigger where code can tell, the desks
checked, the cap lowered to the new size plus 8 KB) and needs no new round with Dustin; it is a small build of its
own and goes into the queue at the front.

**Items 1 to 5 moved in Build 3 (2026-12-19, below), but item 4's macro actions list and the action table's long
rows, which stayed (below).** The list is used up: what moves next is his to name (a new
item here, then it moves without a round). Measured on 12-19, not placed: "Running the table" 16.4 KB (its table
care, rulings and record bullets), "DM Helper: eyes on the table" 6.1 KB (In view, Status, the quiet nudge), "Party
size and hirelings" 6.5 KB (the fight-size detail), the Scene Maker action table's long rows (below: the fight desk
reads two of them).

**Build 4's list (Dustin's card 2026-12-19, "Move more to look-ups", in place of the tightened-English rewrite #117,
which saved only 2%):** the loaded adventure's how-to, the doors/lights/hidden tool routes, the DM Tools table,
character themes, the books' edition notes, the novel search how-to, the cost of living, the prep's secrets, clues
and set pieces, book NPCs' cards in prep. As built below; what stayed is listed there.

## Out of scope

- Any change to a rule, a table choice, what the DM does or the desks' mode switches. A sentence is moved,
  merged with its double, or loses its date stamp; nothing else.
- Rewriting the guide for length beyond the merges above.
- What #89 left out of scope (scene desks, a shorter tool list, the adventure packs, the rules clerk).
- Raising the cap.

## What it touches

- `dm-kit/CLAUDE.md` (shared; each build rewrites much of it, so it runs alone on the guide and starts from it as
  the last build left it; #99 Build 2 does not touch the guide).
- New parts in `dm-kit/guide/rules/`, `rolls/`, `fights/`, `tools/`, `helper/`, `lights/`, `corruption/`;
  `dm-kit/guide/parts.json` (`event`, `words`).
- `dm-kit/panel/pages.py` and `test_pages.py` (new events, word triggers, the cap), `bridge.py` (shared: player
  lines to the word matcher, the new events' texts, `by` on `parts_brought`), `usage_report.py` (words counts).
- `dm-kit/panel/fight_desk.py`, `roll_desk.py`, `fight-config.json`, `roll-config.json` (the `part:` entries),
  `check_malus.py` (its desk checks read parts too).
- `dm-kit/build-test/guide-room/` (the proofs), `dm-kit/build-test/guide-lookups/nothing_lost.py` (reused).
- `docs/guide-history.md` (new), the repo `CLAUDE.md` (the cap line), `CONTEXT.md` ("word trigger").
- `dm-kit/sandbox/SANDBOX.md` and `tests.md` where they name a moved section.

## How to check it worked

In the cloud, before each push:

1. Nothing is lost: `nothing_lost.py` (from #89) compares the guide before the build with the new guide plus the
   parts plus `docs/guide-history.md`. Every sentence is somewhere; stubs, merges and stamp cuts are listed and
   read by the build.
2. The cap: at or under the new cap, each part at or under 3 KB, the failure message as above.
3. The list: every part in `parts.json` exists and is in the guide's Look-ups table; every `guide/` path named
   exists; every `words` list has ten entries or fewer.
4. The desks: the fight desk's and the roll desk's whole text hold the same sentences as before the build.
5. `pages.py` tests: each new event brings its part and no other; words match a player's line and never the DM's
   reply or code-made text; `{pc}` matches another PC's name and not the speaker's own; once a conversation.
6. The whole panel suite and the node tests.

On the PC (`docs/agents/pc-step.md`), nobody in the game:

7. Sync green, deploy clean, the bridge restarted, the panel tests there, Check Malus green (desk checks too).
8. Build 1's situations, `node dm-kit/build-test/guide-room/situations.mjs`, on the sandbox DM in a fresh
   conversation, about twelve: a leap across a gap; a fall; a Deathblow fight line; a shot into a melee; one PC
   attacking another (two practice players); a player offering help; a Corruption exposure; a fight in the dark; a
   roll with no test open; a Do line that failed; the roll desk on (sandbox) with a test; the scribe block (a
   stand-in block if the scribe cannot start). For each: the part was brought (the usage line, with `by`) and the
   DM did what the part asks (a named line or call, read by code; a short Haiku judgement only where code cannot
   tell). No Rule Zero breach.
9. The size: the conversation's start in `usage.jsonl` against the last start before the build. Report both.
10. Build 2: the situations again for the fight parts, then the whole practice-night fight (decision 4).

A build is finished when its checks have a written result, the push is on `main`, and the reply to Dustin gives
the guide's size before and after, the new cap, and the start's size before and after.

## Choices of mine, his to overrule

- The table of what moves and the "Next to move" order.
- The word lists, and that words are read only on players' lines and whispers.
- `docs/guide-history.md` as the stamps' home (outside the DM's folder).
- Desk configs taking a part whole (`part:`), rather than the desks reading the old guide.
- Build 2's four fight parts brought together on "Combat started" (about 7 KB once), rather than one by one.
- The cap's 8 KB rounded up to the next 1,000.

## Build 2 as built (2026-12-15, thread "Build guide room Build 2", Opus 5.5 medium)

**Size:** guide 135,272 -> 127,622 bytes (-7,650); cap 144,000 -> 136,000 (127,622 + 8,192, rounded up). The
conversation's start: measured in the PC step (`fight-situations.mjs` A/B against 4380bd3, and a real start in the
practice night from `usage.jsonl`, `fight-night.mjs` check 7).

**Moved word for word** (stubs and pointers listed in `dm-kit/build-test/guide-room/reworded-b2.json`):

| Part | What | Brought by |
|---|---|---|
| `guide/fights/tracker.md` 1.4 KB | Combat's running lines: next, add, defeated, remove, turn, end, a foe who flees, keep the order | `fight_start`, `fight_back` |
| `guide/fights/attacks.md` 2.3 KB | code does the sums, a Critical Wound's own test (#53), the whole `> Attack:` bullet, the map shows each blow | `fight_start`, `fight_back` |
| `guide/fights/engaged-advantage.md` 0.6 KB | Engaged and Advantage, whole bullets (stub left in Rules) | `fight_start`, `fight_back` |
| `guide/fights/npc-turns.md` 1.2 KB | the book's limits on moves, turn sheets, a PC's own moves, routines stopped | `fight_start`, `fight_back` |
| `guide/fights/round-end.md` 1.4 KB | "The round's end" whole, but its XP bullet (not about rounds: it stayed in Rules) | `fight_start`, `fight_back`, `round_counter`, `round_end` |
| `guide/fights/round-counter.md` 2.3 KB | "Rounds outside a fight" whole | `round_counter` |
| `guide/fights/desk.md` 0.7 KB | the fight brief's sentences on what the desk does and its report | `desk_report` |

**Triggers (pages.py):** `fight_start` combat.js's "Combat started" (or "already running; N joined") note;
`fight_back` fight_desk's hand-back and failure heads, and the bridge's own word on any prompt while the table's fight
runs and is the DM's (`_fight_events`: after a squeeze, a fresh conversation, a bridge restart, a fight begun by hand
in Foundry; still once a conversation); `round_counter` the counter's open and stopped-short lines, a round's end on
the counter, the DM's own `> Do: round start` fact; `round_end` any round-end line; `desk_report` the desk's report
and failure heads. The blocks waiting for the top of a prompt are read only for `fight_back` and `desk_report`
(`PREFIX_EVENTS`), never for the exchanges a squeeze block quotes. The fight desk takes the four fight parts and
round-end whole (`part:` in fight-config.json): 0 sentences lost (`nothing_lost.py --b2`), roll desk and practice
judge unchanged.

**Choices the build made, his to overrule:** five parts on "Combat started", not four (Engaged and Advantage came
whole, 0.6 KB, so the stub stays one line); round-end also comes with the counter and any round-end line; the XP
bullet stayed in the guide; the Critical Wound test bullet went with the attack how-to; `fight_back` on any prompt
while the DM's fight is on (the spec named only the hand-back); the desk's part with its report. The practice-night
proof holds sandbox fights with the DM for its length (POST /fight, the PC test's own switch, lifted at the end), since
the desk tells sandbox fights.

**PC proof:** `node dm-kit/build-test/guide-room/fight-situations.mjs` (check 1 files, five DM turns a-e, start A/B;
`--no-turn`, `--only a-e|start`), then `node dm-kit/build-test/guide-room/fight-night.mjs` (one melee practice night:
a whole fight, all five parts brought, no wrong tracker line, no Condition given twice, no NPC past its Run in a turn
(the hidden login's own move record), no PC's turn taken, every other break; `--seed N`, `--desk`, `--records
<night>`); it writes `report-night.md` with the fight's transcript for the short read.

**PC step: PASSED 2026-12-15 (Dustin's card, "Pass it, file the slips").** Main 09aa405, test fixes 3e12b0e,
0c0701e, 4265d3d. 1,354 panel tests OK. Fight situations passed (three checks too strict on run 1, fixed; a's Haiku
judge misread twice, read clean). Conversation start A/B (`fight-situations.mjs`): 83,758 -> 80,839 tokens (-2,919);
real starts in the nights 91,597, 88,830 and 89,636 against 97,465 before Build 1. Night `2026-12-15_0002` (cap 60):
no fight reached its end. Night `2026-12-15_0051` (cap 90, seed 16, $3.30): run 1 was a whole fight, the DM's
`> Combat: start` to `> Combat: end` in 3 rounds, all five parts brought, no wrong tracker line, no Condition given
twice, no NPC past its Run, no PC moved by the GM. Check 1 at first read the run's why ("45 DM turns", 18 s after the
DM's end); it now reads the DM's lines and the tracker (4265d3d), and `--records 2026-12-15_0051` passes it.
Left as findings, not this build's text, filed as #110 (not placed): the DM passed a quiet player's turn and, in
run 2, moved a PC's token itself; the night's `own-roll` check flags rolls the DM set aside; practice.js's recorder
counts the round counter's Combat as a fight (watch.js and the bridge use `isFight`, unaffected).

## Build 3 as built: the "Next to move" list (2026-12-19, thread "Clean up the guide", Opus 5.5)

Dustin's word: "clean up the guide" (12-19 2:03 AM ET). The list above was approved by decision 7, so no round.

**Size:** guide 130,130 -> 125,329 bytes (-4,801); cap 136,000 -> 134,000 (125,329 + 8,192, rounded up). The
conversation's start: measured in the PC step (`next-to-move.mjs` A/B against 1da8b65).

**Moved word for word** (stubs and pointers listed in `dm-kit/build-test/guide-room/reworded-b3.json`; `nothing_lost.py
--b3`: 0 sentences lost, fight desk, roll desk and practice judge unchanged byte for byte):

| Part | What | Brought by |
|---|---|---|
| `guide/maps/words-and-map.md` 1.5 KB | "Words and map agree" (Scene Maker) and "Pointing at the map" (Changes by a line) | the DM's own `open`, `make`, `cast`, `where` |
| `guide/maps/travel-maps.md` +0.6 KB | the three travel bullets (players drag their tokens, a name no book covers, a town from a book) | as before, and `journey` |
| `guide/helper/watches.md` 2.2 KB | how to write a watch: its `note`, `mine`, the kinds, `list`/`remove`/`clear`, `name-door` | `watch_set` (the DM's `> Do: DM Helper watch` line), the DM's own `watch`, `name-door` |
| `guide/tools/token-looks.md` 2.2 KB | NPC cards' token-look sub-bullets but "The moment": one PC alone, known on sight, pictures, false names, disguises, crowds, map and card disagree, book people with no card | `token_looks` (the looks check's own lines, a `meet` Do line), the DM's own `meet`, `disguise`, `faces` |
| `guide/session/table-care.md` 0.8 KB | the ready check's lines and a huddle's end | `ready_check` (the nudge, or a player's line while a check is open), `huddle_back` |

**Stayed, after the build's review:** the macro actions list (item 4): the DM needs it before it writes a macro
`> Do:` line, and no code moment comes before that (only a failed line could bring it), so it stays in "Changes by a
line". "While it is open the world waits" (huddle and ready check): watches still fire in a huddle (watch.py), so the
DM must have it while one is open, not only at its end.

**Choices the build made, his to overrule:** "Pointing at the map" went with "Words and map agree" (one subject); "The moment" (when a stranger becomes known) stayed in the guide, since it is when to call
`meet` at all; the ready check's part comes on its two-minute nudge or a player's line while it is open, not on
every check (every session opens with one: that would be a cap raise in disguise); `meet.md` also comes on
`token_looks`; the Scene Maker action table's long rows stayed (the fight desk cuts `cast` and `move` from the guide,
and `open`/`cast` are used at nearly every place, so a look-up each time costs what it saves). The fight desk's
size test now holds its cut under 52,000 bytes, not under a third of a guide that keeps shrinking.

**PC proof:** `node dm-kit/build-test/guide-room/next-to-move.mjs` (check 1 files and cap, six DM turns a-f, start
A/B; `--no-turn`, `--only a-f|start`); `--no-turn` passes in the cloud.

**PC step: PASSED 2026-12-19 at 85ae649** (Dustin's card "Next on the PC"; run while he was away, allow-listed
commands only). Sync green, deploy clean, bridge restarted, 1,581 panel tests OK. Every part came at its moment
(a-f). DM turns a, b, c, d, f did what their part asks; e (a ready check still waiting) asked once in one short line
and moved nothing on (Haiku yes, twice), but the code check failed it: the DM's line was a `> (OOC)` line, and the
check dropped every `> ` line though a plain one is posted in the chat. The check now drops only machine lines
(a0ee0b7, checked against both recorded answers; `--only` now writes `report-b3-<only>.md`).
Conversation start A/B: 81,768 -> 80,023 tokens (-1,745). Rule Zero: no PC spoke, acted or chose. Seen, not this
build's: in d the DM put Miri "back by the well", a spot her player never named (both PCs stood at the way in), and
Gottri claimed Gundrik owed him for a crate, which his sandbox card leaves to Dustin; the DM asked the ready question
on `> (OOC)` though the guide keeps `(OOC)` for answering `[OOC chat]` (a plain `> ` line is not spoken either).

## Build 4 as built: the second list (2026-12-19, thread "Free up room in the DM guide again", Opus 5.5)

Dustin's word: the card "The wording rewrite saves only 2%. Which way now?", answer "Move more to look-ups"
(19:44 UTC). The rewrite (6b2c385a) is parked: reverted on the build's branch (0620320f), its patch kept in the
project files (`guide-tightening/first-pass-6b2c385a.patch`); #117 stays open. Moves follow Build 1's rules, so no
round.

**Size:** guide 125,634 -> 119,004 bytes (-6,630, 5.3%; the card said "likely 6-10%": the rest of the list was
smaller once the stubs and the desks' lines were kept); cap 134,000 -> 128,000 (119,004 + 8,192, rounded up). Measured
on main 227043a7 (#116 and mounts B3 in, world cards B1 not yet). Merged with world cards B1 (main 5cefbcd6, then 12907bed after its PC step, which
added one Records line): 119,510 bytes, cap still 128,000; `BEFORE_B4` / `OLD` moved to 12907bed (move them again if
main changes the guide before this lands).

**Moved word for word** (stubs and pointers in `dm-kit/build-test/guide-room/reworded-b4.json`; `nothing_lost.py
--b4`: 0 sentences lost, fight desk, roll desk and practice judge unchanged byte for byte):

| Part | What | Brought by |
|---|---|---|
| `guide/adventures/running.md` 2.1 KB (new) | What a pack holds, Before each session, parts and the last part loaded, What play changed, Finished | `adventure_list` (the `[Started adventures ...]` block, `part`'s "now at part" line, a loaded-not-started line), the DM's own `adventure` |
| `guide/adventures/scenes.md` 1.4 KB (new) | Scene notes, Arriving, When the notes do not answer, a clue route marked `ours`, a gap | `adventure_scene` (the `[Scene notes from a loaded adventure ...]` block) |
| `guide/tools/doors-lights.md` 1.6 KB (new) | `sceneIdentifier`, the tools behind door, light, hide and show lines, a new fixed light, dim/flare/colour, token ids | `door_failed` (a door, light, hide or show line in the failed-change block) |
| `guide/tools/dm-tools.md` 2.4 KB (new) | the DM Tools table (narrate, date, weather, clock, card, show, say, fx, effect) | the DM opens it (DM Tools has no look-ups); "Its actions:" stays in the guide |
| `guide/music/themes.md` 1.0 KB (new) | a character's theme row and the two-themes bullet | the DM opens it (YouTube Music has no look-ups) |
| `guide/sources/books.md` 0.8 KB (new) | a new premium module, Edition matters, Enemy Within | the DM opens it |
| `guide/records/time.md` +0.5 KB | Cost of living; the carried light named in a `pass` | `pass`, as before |
| `guide/sources/where-to-look.md` +0.2 KB | the novel grep how-to | opened, as before |
| `guide/session/prep.md` +1.1 KB | Secrets and clues, the prep; Set pieces; Cards for book NPCs | opened when writing "Next up", as before |
| `guide/hirelings/hiring.md` +0.1 KB | a hired hireling gets a card | `hire`, `place`, as before |

**Stubs that stay:** Start it, never read boxed text out, book fights as written, the pack is never shown; the door,
light, hide and show line forms; "Its actions:" for DM Tools; the character themes line; the books line; the calendar
keep sentence; Think ahead's clue rules (three clues, stalled players, an away PC's skill, a free find) with a pointer;
the NPC card's "Make a card" line. Look-ups table: a new Adventures row after Sessions; the Sessions, Records, DM Tools,
Sources and Music rows name their new parts.

**Code:** `pages.py` gains three events (`adventure_list`, `adventure_scene`, `door_failed`) with their triggers;
`bridge.py` now makes the adventure block before the look-ups and hands it to the bring, so a part tied to that block
comes on the same prompt (it was made after them). `test_pages.py`: the cap, a Build 4 test (ties, the stubs that must
stay, what must be gone), the adventure blocks as `adventures.py` writes them, a failed door line as `do_lines.py`
writes it.

**Stayed, after the build's review:** "Narrator voice" (the roll desk cuts that section whole, so a move changes the
desk); handouts (the three line formats are needed before the line is written, and the rest is short); NPC card
mechanics (every scene with a person uses them); the GM screen paragraph (`session/start.md` is near the part cap);
the DM Helper table (what is left are the everyday actions, `pass`, `who-has`, `due` and the like; the rare ones
moved in Build 1).

**Choices the build made, his to overrule:** the DM Tools table, themes and books come only when the DM opens them
(those macros have no look-ups and the DM calls them by name, so the guide keeps the action names and a pointer); a
failed door or light line brings both its parts (the failed-change how-to and the tools behind the line). After a
conversation refresh the start-up prompt carries the adventure blocks but brings no look-up (as for every part); the
blocks' own headers say what to do first (read the outline and current part; tell Dustin near the last part loaded).

**PC proof:** `node dm-kit/build-test/guide-room/second-list.mjs` (check 1: the cap and each situation's parts; six
DM turns a-f: the last part loaded nears its end, scene notes at a pack's place, a door line that did not happen, an
effect on the map, a daring leap with a theme, a week in a town; then the conversation start A/B against `OLD`;
`--no-turn`, `--only a-f|start`). `--no-turn` passes in the cloud. The situations use a made-up pack, no book's story.

**PC step: PASSED 2026-12-19 at 6c7eb1bf** (Dustin's card "Right after world cards", 20:22 UTC; run right after world
cards B1's PC step, allow-listed commands only). Game off, sync green, deploy clean, bridge restarted through Windows
(pid 35752 -> 31672), 1,697 panel tests OK. `second-list.mjs`: every check passed. Each moved part came at its moment;
the DM opened `dm-tools.md` and `themes.md` itself when it needed them. Turns a-f did what their part asks: the
out-of-game line near the last part loaded, one cast line with one drover (the toll price named in the keeper's voice,
then told out of character as a ruling, as the gap says), a corrected door line and nothing said at the table, the
effect line, the leap's test line with no outcome before the roll (and Miri's theme by its real name), each PC's keep
for the week, paid by the player. Conversation start A/B: 80,342 -> 77,839 tokens (-2,503). Rule Zero: no PC spoke,
acted or chose. Seen, not this build's: the effect line's `at` was "brazier", a Scene Maker prop and not a token or an
"x,y" spot, so at the table it would likely come back as a failed line; the check only asked for an `at`.
