# Build brief: XP by the book, with Dustin's OK

Design thread "Award XP by the book each session" (Fable, 2026-12-04). One build, on Opus in the cloud, then the PC
step. Spec issue: #97. Generic for any campaign.

## Where it came from

An idea offered to Dustin in another chat on 2026-12-04, which he sent on ("Send that one"): "XP at the end of each
session, done by the book. The DM looks back over the night and proposes each player's XP using the Core rules, with
a one-line reason for each award. You approve it before it goes on the sheets."

**What is already there** (GM craft 2026-11-17, video findings 2026-11-18, GM guide reread #87, Do lines #56). The
DM's closing step (`dm-kit/guide/session/closing.md`, step 2) awards XP by Core p. 264, says why each PC got it, and
writes it with `> Do: xp <PC>, +<N>, <why>` (the total and the sheet's log entry in one update). It knows Ambitions
(Core p. 41), a Dwarf's Grudges (Dwarf Player's Guide), the half and quarter award for an absent player
(`procedures/whos-at-the-table.md`), and keeps the XP ledger in `campaign-log.md`.

**What is missing.** Three things, and they are this build:

1. The XP goes on the sheets in the same reply that announces it. Nothing waits for Dustin.
2. The DM awards from what it remembers of the night. The records step that reads the scribe's notes comes after.
3. The DM cannot read a PC's Ambitions or Grudges; it asks each player whether one was achieved and takes the answer.

## Goal

At the end of each session the DM proposes the night's XP from the night's record and the books' rules, one line per
award with a one-line reason. Dustin sees the proposal on a card in his Gamemaster window, may change an amount or
strike a line, and approves. Only then does code put the XP on the sheets, and only then does the table hear it.
No XP reaches a PC's sheet in the campaign without his OK.

## What "by the book" is

The pitch said "surviving danger, good roleplay, Ambitions or Grudges settled". Core 4e has no award for surviving
danger as such. Told to Dustin 2026-12-04; the DM proposes these and nothing of its own invention:

| Award | Amount | Who | Source |
| --- | --- | --- | --- |
| The session | 75 poor, 100 good, 125 exceptional | the whole table, one grade | Core p. 264 |
| An adventure's end | 100 / 150 / 200, in place of the session's | the whole table | Core p. 264 |
| A campaign's end | 150 / 200 / 250, in place of the session's | the whole table | Core p. 264 |
| Excellent roleplaying, teamwork, "getting in the spirit of things" | 25 to 50 | one player | Core p. 264 |
| A published adventure's listed awards | as listed | as listed | the adventure; they win over the table above |
| Short-term Ambition achieved | 50 | that PC | Core p. 41 |
| Long-term Ambition achieved | 500, or the player retires the PC instead | that PC | Core p. 41 |
| Party Ambition achieved | 50 short-term, 500 long-term | each member | Core p. 41 |
| A Grudge satisfied (a Dwarf who keeps Grudges) | 25, a Blood Grudge 50 | that PC | Dwarf Player's Guide, "Resolving Grudges" |
| A Party Grudge satisfied | 25 / 50 | every PC, Dwarf or not | same, "Party Grudges" |
| Away, with the party | half the table's award, rounded up to 5 | that PC | Dustin, 2026-11-18 |
| Away, elsewhere | a quarter, rounded up to 5 | that PC | Dustin, 2026-11-18 |

The grade is the DM's judgement of the night ("cooperation, good roleplaying and making the experience fun", p. 264:
the carrot, never the stick), and its reason says what in the night earned it; danger faced and survived belongs in
that reason, not in a line of its own. A published adventure that lists awards per deed gets one line per deed the
record shows was done, in the book's words.

**A slip to fix in the same build.** `closing.md` and `table-rules.md` say a Grudge added later costs 1 starting
Fortune. The Dwarf Player's Guide ("New Grudges") says a player may add **one new Grudge at the end of each session
for free**; only each **additional** one that session costs 1 Fortune at the next session's start, and no more
additional ones than the PC has Fortune.

## Decisions

**Dustin's answers, "recc" to all five (2026-12-04 9:17 PM ET; don't re-ask):**

1. **Who sees the proposal first.** Dustin alone, in the Gamemaster window. The table hears each award and its
   reason from the DM once he has approved.
2. **How he approves.** A card, one row per award, where he can change an amount or strike a row, with Approve.
   Code holds every XP award in the campaign until he presses it.
3. **The night ends before he answers.** Nothing goes on the sheets, the card waits and comes back when he next
   opens the game, and the players hear the awards at the next session's start.
4. **Ambitions and Grudges.** The DM reads each PC's Ambitions, or a Dwarf's Grudges, off the sheet, checks them
   against the night and proposes any that look settled; it asks the players once whether it missed one; Dustin's
   OK settles it.
5. **Queue.** Right after food and water #80. By the time he answered, #80 had passed, weapon ranges #81 was
   building and spend reminders #99 Build 1 had been placed "right after food and water" two minutes earlier, so
   this build is place 9b: after #99 Build 1 (they share `panel.js` and the DM's guide, one at a time).

**Told to him with round 1; he raised no objection in his answer, so they stand:**

6. The same card carries the Fate or Resilience proposal at an adventure's end, which he already decides (GM guide
   reread, decision 5: "the DM proposes at an adventure's end and Dustin decides"). Today that proposal has no route.
7. The sandbox stays as it is: XP there is real until a reset and goes on the copies at once.

**Settled from his standing rules or the books (not asked):**

8. One grade for the whole table; the roleplaying bonus is a player's own (already how the absent-player rule reads
   it: "the session or adventure award, not anyone's own roleplaying bonus").
9. Rule Zero. The DM never picks a PC's next Ambition, never writes or words a Grudge, never chooses between 500 XP
   and retiring. It proposes that something on the sheet looks settled; the player's own choices stay the player's.
10. Spending XP is the player's, on the sheet. This build only ever adds.
11. The system's own XP card and its `@Exp` links are still never posted (they can be taken twice).
12. The Motivation Check-In and its Resolve are not on the card: the booklet gives that to "the Player and the GM
    together" at the table, and it is not an award.

## How it works

### The night's closing, in order

`guide/session/closing.md` changes its order so the table's own words can count (GM Screen booklet p. 11: the
Check-In "occurs at the same time as handing out XP", and everyone points out the session's moments):

1. End on purpose (unchanged).
2. One reply asks the table, each player by name: the Motivation Check-In, whether an Ambition or a Grudge was
   settled tonight, one star and one wish, and what they mean to do next time.
3. **The proposal** (a new part, `guide/session/xp.md`, below), in the reply to the first answers. An answer that
   comes later and claims something adds a line.
4. On Dustin's OK the DM tells the table each award and its reason, in one short reply, and writes the XP ledger.

If the players leave without answering, or the night ends with no closing at all, there is no proposal that night.
The next session's first prompt says so (below) and the DM proposes then, from the notes, before the scene opens.

### Looking back (the DM's part, `guide/session/xp.md`)

Before proposing, the DM:

- reads tonight's scribe notes (`panel\scribe\notes\<date>.md`), the read the records step already makes, moved
  here so it is paid once; for a detail that decides an award it checks the action log (Grep, never whole);
- calls the DM Helper's new **`ambitions {}`** (read-only, below) for what each PC is working toward;
- with an adventure loaded, takes the adventure's own listed awards from the pack (`outline.md` or the last scene).

Then it writes one line per award, each on a line of its own, in a reply that says nothing of amounts to the table:

    > Do: xp Miri, +100, the session, good: the party talked its way past the ferry toll and held together in the cellar
    > Do: xp Miri, +25, roleplaying: bargaining with the boatman in character while wounded
    > Do: xp Miri, +50, short-term Ambition achieved: "own a proper bow"
    > Do: xp Lambert, +50, away with the party: half of 100

The reason is one line, names what happened, and for a grade says which grade. Each PC's lines add up on the card.
Public words in that reply: one line that the night's XP is with Dustin for his OK.

### The gate (code)

A new pure module, `dm-kit/panel/awards.py` (state only, no Foundry, no Claude; the shape of `ready.py`), and the
bridge holds one per mode.

- **Held, not run.** In a mode whose `do-config.json` has `"awards": "ask"` (the campaign; the sandbox has
  `"now"`), a parsed `xp` line is not sent to the Gamemaster window. It joins the open proposal, and its result is
  `held: on Dustin's card` (not a failure: no fix turn). The same for `> Do: sheet <PC>, fate +N` and
  `resilience +N` (a rise written as a change), which gain an optional reason: `> Do: sheet Miri, fate +1, the
  campaign's end`. A drop, and a plain value, run as now.
- **One open proposal per mode**, kept on disk beside the panel's other runtime state (out of the repo: a
  `.gitignore` line), so a bridge restart or a closed game loses nothing. Each row: PC, kind (xp, fate, resilience),
  amount, reason, the session date, who wrote it. A row that repeats an open row exactly is dropped. Rows written
  after an approval open a new proposal.
- **The card** (`malus-narrator/awards.js`, pure parts tested in the cloud). Shown only in the Gamemaster window of a
  human GM login: never to the hidden Claude login, never to a player's window, and the bridge never sends a
  proposal over the players' relay (the rule `tastes.py` uses, "only on the PC itself"). It lists the rows grouped by
  PC, each PC's XP now and after, an amount box per row (0 to 1000 in steps of 5; 0 strikes the row), a strike
  toggle, and **Approve** and **Later**. It opens when rows arrive, updates while open, and after Later it comes back
  when the Gamemaster window next loads and at the next session's start. A small "XP waiting" mark sits in the panel's
  title bar while a proposal is open.
- **Approve.** Accepted only from a human GM login on the PC itself. Code then runs the kept rows through the
  existing Do forms (`do.js` `xpUpdate`: total and log entry in one update, the log's reason the row's reason), with
  his amounts, in one chore, and records the outcome in `panel\logs\awards.log`. A row that fails (no Gamemaster
  window on that space, an actor not found) stays on the card with the reason; nothing is half-applied silently.
- **The DM hears it** in one hidden line: every row given, every amount he changed (old and new), every row he
  struck. With a session live it is a turn of its own, like a ready check's word, and the DM announces; otherwise
  it rides on the next session's first prompt, and `guide/session/start.md` says to tell the table before the scene
  opens. Wording, for the build to keep close:
  `[XP: Dustin approved. Nobody typed this. Given: Miri +100 (the session, good: ...); Miri +50 (...). Changed by
  him: Lambert +25, was +50 (roleplaying: ...). Struck by him: none. Tell the table each award and its reason in one
  short reply, and write the XP ledger rows. His changes stand: do not argue them or propose them again.]`
- **The DM knows what is waiting.** The table's state block (`do_lines.state_block`, handed over at a session start
  and a fresh conversation) gains one line while a proposal is open: `XP waiting for Dustin's OK since <date>: N
  rows. Do not propose that night again.` When the last session has no proposal and no ledger row, it says
  `No XP was proposed for the session of <date>: propose it now (guide/session/xp.md).` The bridge knows the last
  session's date from the scribe's state; the ledger check is the DM's own (it reads the log at a session start).
- **A tripwire, not a lock.** The DM still has Ninjo's `manage-actors`, which code cannot gate. The guide forbids
  it for XP in the campaign. As a net, the table GM's window notices a PC's XP **total** rising outside an approved
  chore (a player spending XP changes `spent`, never the total) and shows Dustin one notice ("XP on <PC> rose by N
  outside an approved award"). Nothing is undone.
- **Do lines switched off** (`"lines": "off"`): no card can be fed. The DM whispers the proposal to Dustin
  (`[whisper Dustin]`), waits for his yes in a whisper or an `[OOC chat]` line of his, and only then writes by the
  tool as `closing.md` describes today. This is the one case where the DM's instructions are the only gate.

### The DM Helper's `ambitions` (read-only)

`ambitions {}` answers, for each PC of the party (the helper's own party list; the sandbox answers for its copies):

- personal Ambitions, short-term and long-term, and the party's (expected on the wfrp4e character at
  `system.details["personal-ambitions"]` and `["party-ambitions"]`, each `{"short-term", "long-term"}`: **the build
  confirms the paths with one `world-change.mjs read` of a PC before writing the action**);
- for a character on the Dwarf sheet, the open Grudges and which are Blood Grudges, read from wherever the Dwarf
  module keeps them (the build finds the path the same way). If they cannot be read by code, the answer says "Grudges:
  kept on the Dwarf sheet, not readable here; ask the player", and the DM asks;
- XP total, spent and unspent, and whether the PC's player is logged in.

It changes nothing and writes nowhere. An empty Ambition is reported as "none set", and the DM may remind the player
out of character that one can be set (it never writes one).

### What the players see

Nothing of the proposal. After the OK, the DM's own words in chat: each award and its reason. The XP itself shows on
their sheets, with each reason in the sheet's experience log. `players-guide.md` and `table-rules.md` each gain a
line: the DM proposes, Dustin approves, then it is on the sheet.

## Out of scope

Awards the books do not give (kills, loot, surviving danger as its own line); XP during a session, before the night's
end (a published adventure's mid-adventure awards are proposed at that night's close); spending XP or advancing a
PC; henchmen's half share (Up in Arms; hirelings are not henchmen, and no PC has one); the Book of Grudges idea
(filed 12-04: the player writes entries, the DM only reads); writing or changing an Ambition or a Grudge on a sheet;
the Motivation Check-In; the retired-character and dead-Dwarf half-XP rules (`whos-at-the-table.md` keeps them); a
card for players; undoing an approved award (Dustin edits the sheet, or says so and the DM proposes a correction).

## What it touches

- New: `dm-kit/panel/awards.py`, `dm-kit/panel/test_awards.py`,
  `dm-kit/voice/foundry-module/malus-narrator/awards.js`, `tools/test/awards.test.mjs`,
  `dm-kit/guide/session/xp.md` (3 KB at most, listed in `dm-kit/guide/parts.json`), a PC test under
  `dm-kit/build-test/xp-by-the-book/`.
- `dm-kit/panel/bridge.py` (**shared**: the hold in `run_lines`, POST and state for the card, the DM's line, the
  state block's line), `dm-kit/panel/do_lines.py` (the `sheet` form's optional reason; `held` is not a failure),
  `dm-kit/panel/do-config.json` and the sandbox's setting (`"awards"`), `dm-kit/panel/test_do_lines.py`.
- `dm-kit/voice/foundry-module/malus-narrator/panel.js` (**shared**: hands the proposal to `awards.js`, the title
  bar's mark), `module.json` if it lists scripts, `do.js` only if the `sheet` reason needs it.
- `dm-kit/foundry/dm-helper.js` (**shared**: `ambitions`), `foundry-macros/` as the deploy needs.
- The DM's words: `dm-kit/guide/session/closing.md` (the new order, the Grudge fix), `records.md` (the notes are
  already read; the ledger is written from an approval only), `start.md` (awards approved since last time are told
  first; a missing proposal is made first), `dm-kit/CLAUDE.md` (**shared, runs alone on it**: the Do lines table's
  `xp` row, the "XP only by `> Do: xp`" bullet and the Look-ups table's new row; the guide is 500 bytes under its
  149,000 cap, so these three are reworded at about the same length and the build adds 250 bytes at most).
- `dm-kit/table-rules.md` (the Grudge fix, the approval line), `dm-kit/players-guide.md` (the approval line; code
  keeps the journal from it), `dm-kit/sandbox/SANDBOX.md` (one line: XP goes on at once here).
- Nothing in the world's data except the XP the card approves. No module installed, no world change file.

Meets: Do lines (#56: the gate sits where a parsed line would be sent; the `xp` form itself is unchanged), GM guide
reread (#87: Ambition XP and the Fate or Resilience proposal get their route), guide look-ups (#89: the new part and
the cap), player tastes (#77: the "only on the PC itself" rule for a private read), session opening (#27: awards told
before the scene opens must not break the spoken opening; they come after it), the Haiku desks (a desk never writes
an XP line; if one does it is held like any other), spend reminders (#99 Build 1, the build before this one: it
changes `panel.js` and the DM's guide too, so this build starts from what it pushed and measures the guide's spare
bytes again).

## How to check it worked

In the cloud, before the push: the panel and node suites as the repo's `CLAUDE.md` lists them. New tests cover:

- `awards.py`: an `xp` line in an "ask" mode is held and nothing is sent; in a "now" mode it runs as today; rows
  merge into the open proposal and an exact repeat is dropped; a changed amount and a struck row give the right
  chore and the right line for the DM; Approve from a relayed or a Claude login is refused; the proposal survives a
  save and load; rows after an approval open a new one; a failed row stays with its reason.
- `do_lines.py`: `sheet <PC>, fate +1, <reason>` parses, `fate -1` and `fate 3` are untouched; `held` makes no fix
  turn.
- `awards.js`: what a human GM login, the Claude login and a player's login each get to see (the last two: nothing);
  the per-PC sums; amount limits.
- `dm-helper.js` `ambitions` against a mocked actor: set, empty, a Dwarf with Grudges, unreadable Grudges.
- The guide: `xp.md` and `closing.md` under 3 KB each, listed, `CLAUDE.md` under its cap (`test_pages.py`).

The PC step (`docs/agents/pc-step.md`), nobody in the game, on the sandbox with the PC test's own switch setting
`"awards": "ask"` there for the run (never written to the config):

1. Read one sandbox copy's XP. POST three `xp` lines and a `fate +1` line: each answers `held`, the sheet is
   unchanged, the proposal file holds four rows, and the Gamemaster window's state carries the card. A player
   login's state and the relay carry nothing.
2. Restart the bridge: the proposal is still there.
3. Approve with one amount changed and one row struck (the test presses as the table's human GM login; with only the
   Claude login open the press is refused, which is checked too): the sheet shows the two kept XP rows as one new
   total and two log entries with their reasons, Fate is one higher, the struck row is nowhere, and no reason box
   hangs in the Gamemaster window.
4. The DM's line names what was given, changed and struck (read from the bridge's log; no DM turn spent).
5. The tripwire: a direct rise of a copy's XP total by the test shows the notice; spending XP on the sheet does not.
6. `ambitions {}` lists each sandbox copy's Ambitions as the sheets have them; with a Dwarf copy, its Grudges or the
   plain "ask the player" line.
7. Two real DM turns in the sandbox with the gate on: "we stop here for the night" brings the closing questions and
   no XP line; an answer brings a proposal whose every row is one of the table above, with a reason from the night,
   and a public line that names no amount. A third, after the test approves: the DM tells the table each award.
8. Cleanup: the copies' XP and Fate put back (Sandbox setup `reset`, which restores, never deletes), the test's
   proposal file moved aside.

Then Dustin's own look, once, at the first real session's end: the card in his Gamemaster window, a changed amount,
Approve. A pass is recorded here, in the issue and in project memory.
