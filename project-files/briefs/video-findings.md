# Build brief: the video series findings (records, table manner, procedures)

Design thread: "Implement the video series findings", 2026-11-18 (Fable, xhigh). Build on Opus.
Status: **READY TO BUILD.** Dustin answered all ten questions on 2026-11-18 (Q1 to Q10 below).
The decisions are his; do not re-ask them.

Source: the 31 ranked findings in `/mnt/project-files/research/salt-silver-sin/findings.md`
(finding numbers below are that file's). Readers' notes with timestamps are beside it in `notes/`.

## Goal

The review of a 71-episode WFRP 4e actual play found three things a human GM kept getting wrong
and an AI DM can get right: memory (who holds, owes and promised what), running the table by
asking the players instead of telling them, and having a fixed procedure ready for the moments
that otherwise stall (someone is away, the party runs, a journey, downtime). This build gives the
Malus DM those three things, for any campaign:

1. **Records**: an "open accounts" list in the DM Helper, a "what is due" list, a skill lookup,
   a sheet check, a one-off audit of the modifiers Foundry applies, and a few player pages.
2. **Table manner**: short additions to the DM's guide, plus small panel and bridge changes
   (huddles and breaks, an early story beat before long tool work, a private options note).
3. **Procedures**: one file per stalling moment, opened only when it happens, each built on a
   rule from a book Dustin owns.

Three builds, in that order, each tested for real before the next starts.

## Hard constraints (standing rules, not up for redesign)

- **Rule Zero stays word for word** and wins over everything here. Every new prompt to a player
  is a question; the DM never answers it, never narrates a PC's thoughts, feelings or choices.
- **Owned material only.** Procedures use the Core, Up in Arms, Enemy in Shadows (its Travel
  rules), Rough Nights & Hard Days and the GM Screen. The series used Deft Steps, Light Fingers,
  a mass-battle book and extra Endeavours that Dustin does not own: only their shape is
  borrowed, never a rule or table. No plot, NPC or place from the series.
- **Book rules win; book fights are never changed** (fight sizing, 2026-11-17). No formula, no
  helper tool and no reserve tokens for fights. Group Advantage is OFF.
- **Generic.** No PC, player or campaign name in code or in the guide outside the campaign
  section. Tools read the party from Foundry.
- **Hidden means hidden from every player, Dustin included** (clocks, watches, held scenes).
- **Full lethality.** Nothing here softens a result. Options are stated, never urged.
- **Macros go in by Claude; Dustin is never handed code.** Tutorial mode gets none of this.
- **The DM is a Sonnet-class reader.** New guide text is short, explicit and in the guide's
  existing voice. Net growth of `CLAUDE.md` across all three builds: **about 10 KB at most**.
  Anything longer lives in `procedures/` and is opened on its trigger.
- Page numbers in this brief come from the library text; check each against the text (page
  footers) before writing it into the guide.

## Decisions (Dustin)

Round 1, answered 2026-11-18 03:00 UTC. His words: "5. quarter xp if theyre not with us. half
xp if they are with us. recommended all else". Do not re-ask.

- **Q1 Scope: EVERYTHING not already covered, as three builds** (records, then table manner,
  then procedures), each tested before the next.
- **Q2 Open accounts: PLAYERS SEE THEM.** A "Party ledger" page in Foundry that the DM keeps
  current; hidden entries (a scene held for someone away, a reminder) stay with the DM.
- **Q3 Private finds: YES.** Each PC who earns knowledge gets it in a whisper and the player
  tells the party in their own words.
- **Q4 "Describe it" moments: YES**, about once a scene, and the player may pass.
- **Q5 A missing player: as recommended, except XP.** Their PC is safe, nothing good or bad
  happens to them, a scene that belongs to them waits, and no hireling stands in. **XP is his
  own rule: half if the PC is with the party, a quarter if the PC is not.** READ as: the PC
  staying with the party in the background (present in the fiction, taking no part) earns half
  of what the table earned that night; the PC being somewhere else earns a quarter. He was told
  this reading at 03:01 UTC and may correct it.
- **Q6 A new PC after a death: BY THE BOOK.** A fresh character with no carried-over XP (the
  Doomed talent's bonus when it applies), who enters where the party already is with a tie to
  one existing PC that both players agree to.

Round 2, answered 2026-11-18 03:01 UTC ("recommended", to all four). Do not re-ask.

- **Q7 Between adventures: THE CORE'S OPTIONAL CHAPTER, AS WRITTEN**, Money to Burn included
  (coin not banked is gone). The DM says so before the gap starts, so everyone can bank.
- **Q8 Journeys: THE ENEMY IN SHADOWS TRAVEL RULES for journeys that matter** (wild country,
  being hunted, several days). Short safe trips stay a line or two with the Core's daily check.
- **Q9 Failed rolls: A PRIVATE NOTE FROM FOUNDRY** shows the player what they hold and what
  each costs. When the failure would cost dearly, the DM waits for the player's choice before
  describing it. Dark Deals stay a rare whisper from the DM.
- **Q10 World dice: THE PLAYERS ROLL THEM**, in turn, with a Roll button, when the world rolls
  and the odds are known (weather on the road, an encounter check, who a wild blow goes for).

Already decided earlier, so not asked and not to be re-asked: full lethality; Rule Zero; books
owned only; fight sizing (all seven answers); Group Advantage off; session zero with no time
limit; gentle spotlight; fewer rolls; Fortune reminders; Corruption in full; end-of-session
routine; hidden clocks; wages and late pay; recap forms; NPC cards as files; the "People you've
met" journal; scribe notes are DM-only; the DM may speak unprompted only for its own watches.

## What the books say (checked in the library text 2026-11-18)

- **No morale rule exists** in the Core or Up in Arms. The guide already says enemies have
  morale and that it goes "as the book or the creature's nature has them". Keep that; add only
  that a doubtful case is an open Cool or Willpower roll.
- **Gossip** (Core skill entry, "Gossip (Fel) basic"): a success is one useful piece of
  information, each SL one more piece (or a rumour spread). **Gather Information** (Enemy in
  Shadows, Travel Endeavours): a Challenging Gossip test, "ask the GM as many questions as SL
  scored". These two are the book basis for "SL buys answers" (finding 4).
- **Assistance** (Core, Tests chapter, "Assistance"): each helper gives +10; the one with the
  best chance rolls; "Limits on Assistance" follows it.
- **Critical Deflection** (Core p. 299, "Armour Damage"): the player may choose to let armour
  on the location hit lose 1 AP to deflect a Critical Wound. Read the full paragraph before
  writing the line.
- **Light** (Core, Consumers' Guide): a candle lights 10 yards, a lantern 20, a storm lantern
  20 (30 when aimed).
- **Pursuit**: Core p. 166; Up in Arms pp. 127-129 ("Pursuits of Excellence": breaking from
  combat by Advantage, Dodge or fleeing with a free attack; simple pursuits on a 0 to 10
  Distance; Complex Pursuits with 10-yard Distance points, an escape distance by environment of
  3 / 5 / 7 / 10 / 13 and the Character Progress table). The free "WFRP4e Pursuits" module is
  enabled in Malus (`/pursuit simple|complex` chat cards; tested 2026-11-15).
- **Travel**: Core pp. 261-262 (6 hours a day without Endurance tests; Travel Events). **Enemy
  in Shadows has full Travel rules** (journal "Travel" in the `wfrp4e-eis` module; text in
  `Malus DM\books\foundry_wfrp4e-eis.txt`, top of the file): a journey is split into Stages
  (neighbouring settlements 1, important cities 2 to 4; +1 to 2 if the lowest Move is 3 or
  less; halved if all ride Move 6+; one Navigation or Lore test can cut one); each Stage: roll
  Weather (its own table, each result with a rule), each character takes **one Travel
  Endeavour** (Forage, Gather Information, Keep Watch, Make Camp, Map the Route, Practice a
  Skill, Recuperate, Woodcraft; a failed Endeavour test gives Fatigued), then at most one
  Encounter (Positive, Coincidental or Harmful tables, triggered by an impressive success, a
  fumble or most of the party failing), and an Arrival phase at the end. The book calls these
  rules optional. This replaces the series' travel jobs, which came from a book not owned.
- **Between Adventures** (Core pp. 192-200): the chapter calls every rule in it optional.
  Order: an Events roll, spend money, Endeavours (at most one per week not adventuring, at most
  three in all), then **Money to Burn** (p. 195): all coin still held is gone, unless kept with
  the Banking Endeavour (p. 196; investing needs Silver or Gold tier, otherwise stash it) and
  the Income Endeavour (p. 198) gives coin at the start of the next adventure.
- **A replacement PC gets no XP by any rule.** Only the Doomed talent pays (half the dead PC's
  total XP when the death matches the Dooming). GM Screen booklet p. 9 lists ways to bring a
  new PC in. Core p. 309: a Henchman earns half its player's XP and can become the replacement.
- **Pub games**: Rough Nights & Hard Days, Appendix 2 (from p. 91; arm wrestling p. 92, Scarlet
  Empress p. 94, with a "fast pub games" option box).

## Findings and where each one lands

| # | Finding | Lands in |
|---|---|---|
| 1 | Open accounts | Build 1: `accounts`, ledger page, guide block |
| 2 | Whisper what a PC earned | Build 2: "Private whispers" (Q3 yes) |
| 3 | Hand the description over | Build 2: "Running the table" (Q4 yes) |
| 4 | Say what success buys | Build 2: "When to roll" |
| 5 | Never one skill; who has it | Build 1: `who-has`; Build 2: prep line |
| 6 | Reroll and rescue options with the price | Build 2: price words; options note (Q9 yes) |
| 7 | Modifier stack and audit | Build 1: audit, `sheet-check` |
| 8 | Absent player | Build 3: `procedures/whos-at-the-table.md` (Q5: half XP with the party, a quarter elsewhere) |
| 9 | Pursuit | Build 3: `procedures/pursuit.md` |
| 10 | Travel day | Build 3: `procedures/travel.md` (Q8: Enemy in Shadows rules) |
| 11 | Between adventures | Build 3: `procedures/between-adventures.md` (Q7: as written) |
| 12 | Open from the last scene, close on plans | Build 2: before and after session |
| 13 | Check the record | Build 2: "The record" |
| 14 | Where do we stand | Build 3: `procedures/where-we-stand.md` |
| 15 | Upkeep due list | Build 1: `due` |
| 16 | Hirelings in play | Build 2: hirelings bullet |
| 17 | New or replacement PC | Build 3: `procedures/whos-at-the-table.md` (Q6: by the book) |
| 18 | Morale, rout, allies | Build 2: two lines (morale itself is already in the guide) |
| 19 | Players roll the world's dice | Build 2: `> Roll for` (Q10 yes) |
| 20 | Split party | Build 2: spotlight lines |
| 21 | Scene readiness, no dead air | Build 2: early beat, prep marks, light |
| 22 | Pacing breakers | Build 2: pacing lines |
| 23 | Investigation techniques | Build 2: clue template |
| 24 | NPC introductions | Build 2: NPC card lines (after the table extras build) |
| 25 | Out-of-character huddle | Build 2: `> Table:` lines |
| 26 | Corruption as a priced choice | Build 2: Corruption lines; session zero question |
| 27 | Player notes journals | Build 1: `pages` |
| 28 | Report back to patrons | Build 3: in `between-adventures.md` |
| 29 | Price preparation aloud | Build 2: one line. The scored set piece is out of scope |
| 30 | Small games | Build 3: `procedures/pub-games.md` |
| 31 | Geography page | Build 1: `geo` |

Already in the guide, so only topped up: stakes before the roll, Fortune reminder line, enemy
morale, Corruption tiers, three clues per conclusion, "Previously...", XP with reasons, breaks.

## How it works today (read 2026-11-18; re-read the live files before building)

- DM guide `J:\warhammer fantasy roleplay\Malus DM\CLAUDE.md`, 72,141 bytes before the table
  extras build. The DM is Claude Code (Sonnet) started by `panel\bridge.py`; every reply is
  collected whole and posted when the turn ends (`_reader`, on the `result` event), so text
  written before a tool call is not seen until all tool calls are done.
- DM Helper: loader macro "DM Helper"; code `Data\worlds\malus\dm-helper\dm-helper.js` (source
  `Malus DM\foundry\dm-helper.js`), one `switch (act)` with cases place, hire, places, forget,
  travel, spark, config, status, watch, name-door, pass, tick, offstage, wages. Its memory is
  flags on the GM-only journal "DM Helper": `dmHelperClocks`, `dmHelperLedger`,
  `dmHelperTime`. `runDays(j, from, to, rolls)` is the day engine: for each day it calls
  `clockDay` and `wageDay` and returns lines that `pass` prints and, after a hand move of the
  calendar, `upkeep.js` (malus-narrator) sends to the digest.
- `campaign-log.md` has an empty "Loot, debts and favours" section and "Secrets and clues" and
  "Spare names" under "Next up". `session-zero.md` has six parts.
- Tests: `> Test:` lines become gold Roll buttons in `panel.js` that roll with those settings
  and no dialog. Fortune and Dark Deals are spent by right-clicking the result in Foundry chat.
- The quiet-table nudge and the chat screen live in `panel\watch.py` and `panel\bridge.py`
  (`sched.activity`, `QUIET_NUDGE`, `chat_for_dm`).

---

# Build 1: Records

All in `dm-helper.js` unless said otherwise. Every new action answers in a few plain lines, like
the existing ones, and is campaign-neutral.

## 1.1 Open accounts: action `accounts` (finding 1)

**Store.** Flag `dmHelperAccounts` on the "DM Helper" journal: `{seq, list: [entry]}`. Entry:
`{id: "a7", kind, text, who, pc, amount (brass pennies), item, where, result, lands, due (day
number), since (day number), hidden, note, state: "open" | "closed", outcome, closed}`.
`text` is always written as the party knows it; `note` is for the DM alone and is never shown.

| kind | What it is | Fields beyond `text` |
|---|---|---|
| `promise` | a promise or deal, either way | `who` (the other side), `dir: "party"` (default) or `"npc"` (who promised), `by: "<date>"` or `inDays: N` (optional) |
| `debt` | coin or a favour owed, either way | `who`, `dir: "party-owes"` or `"owed-to-party"`, `amount: "12 SS"` (or just `text` for a favour), `pc` (optional), `by` / `inDays` (optional) |
| `reward` | a reward or fee offered, not yet earned | `who`, `amount` (required: every reward gets a number when it is offered), `text` (for what) |
| `carried` | a plot item, or anything dangerous or tainted | `item` (its name on the sheet), `pc` (who carries it), `taint: true` (optional) |
| `stash` | coin or goods left somewhere: banked, buried, left with someone | `where`, `amount` or `text`, `pc` (whose) |
| `banked` | a roll or consequence already decided that lands later | `result` (e.g. "Stealth, -2 SL, fumble"), `lands` (when, in words), `by` / `inDays` (optional) |
| `held` | a scene, clue or NPC waiting for a player who is away | `pc`. Always `hidden: true` |
| `reminder` | a dated note against one PC that no sheet holds (a hangover until noon, the second dose tomorrow) | `pc`, `by` / `inDays`. `hidden: true` by default; closes itself the day after it falls due |

**Ops.**
- `add {kind, text, ...}`: answers with the id and the line as stored. A `reward` with no
  `amount` is refused with "say the number first".
- `list {kind?, all?}`: open entries grouped by kind, one line each: id, text, who, coin (the
  helper's `coin()` format), "due in N days (date)" or "OVERDUE N days", and for `carried` the
  holder check below. `all: true` adds entries closed in the last 30 game days.
- `due {days: N}` (default 3): only dated entries falling due within N days from now. Pure
  read; moves no time. The DM calls it before a rest, a journey or any long task.
- `close {id, outcome: "kept" | "broken" | "paid" | "earned" | "landed" | "played" | "<words>"}`.
- `edit {id, ...fields}` (kind may change, e.g. a `reward` earned becomes a `debt` owed to the
  party).
- `give {id, to: "<actor name>"}` for `carried`: if an Item named `item` is on the current
  holder's actor, move it to the target actor (create there, delete here, whole stack) and set
  `pc`; if it is not on the sheet, change only the record and say so. A target that is no
  actor is stored as `who` ("handed to <name>") with `pc` cleared.
- `remove {id}`, `clear` (new campaign; add it to the guide's "New campaign" line).

**Holder check** (in `list` and `status`): for each open `carried` entry look for the item (case
ignored, name starts with) on the recorded holder. Missing there but on another PC's or a
hireling's sheet: "now on <name>'s sheet: run give". On no sheet: "NOT on any sheet". Report
only; never move anything by itself.

**Day engine.** In `runDays`, a third pass `accountDay(a, d)` for open entries with `due`:
the day before, "Tomorrow (<date>): <kind>, <text> [aN]"; on the day, "Due today: ..."; the day
after, once, "Now overdue: ... [aN]. Decide what <who> does about it." A `reminder` closes
itself the day after. These lines ride in `pass` answers and, after a hand move of the calendar,
in the digest, exactly like wage lines. `travel` (both modes, see Build 3) prints what falls due
inside the trip before any time moves.

**`status`.** One block of at most five lines: the count by kind, anything due within 3 days or
overdue, and the `carried` entries with the holder check. The rest is `accounts {op: "list"}`.

**Player page (Q2 yes).** A journal "Party ledger", every player Observer, one text
page rebuilt by the helper after every change, from open entries with `hidden` false: Promises
and deals; Debts and rewards; Who carries what; Left somewhere safe; Still to land. It shows
`text`, `who`, coin and dates, never `note`, never a `held` or hidden entry. The five most
recently closed entries stay at the bottom with their outcome.

**Guide text** (new short section "Open accounts", placed after "Calendar and time"; about 900
characters): the list is the memory for who holds, owes and promised what; add the entry in the
same reply in which it happens (a promise made, a debt, a reward offered: always with a number,
so if the NPC named none, the NPC names one now; a plot or tainted item picked up; coin
stashed; a roll whose effect lands later; a scene held for someone away); `give` in the same
reply when a recorded item changes hands; `close` when it is settled; before a rest, a journey
or a long task call `accounts due` and, if the time about to pass would break a promise, let
the world remind them first (an NPC mentions the day, a bell, the patron's man at the door),
then the players choose; write `text` as the party knows it and keep secrets in `note`.
`campaign-log.md`: "Loot, debts and favours" becomes "Loot" with one line pointing at
`accounts` as the record for the rest. The after-session step gains "go through `accounts list`
with tonight's scribe notes: close what was settled, add what was promised".

## 1.2 Who has the skill: action `who-has` (finding 5)

`who-has {skill: "Track"}` or `{skills: ["Track", "Lore (Law)"]}`. For each PC (the same PC
detection `status` uses): the test target (characteristic plus advances), "untrained" for a
Basic skill with no advances, "cannot roll (Advanced, no advances)", any talent on the sheet
whose Tests line names the skill, and whether that PC's player is logged in ("here" / "away").
A grouped skill given bare ("Lore", "Melee") lists each PC's specialisations. Last line, when it
applies: "Only <PC> has this trained, and they are away."

Guide: in "Think ahead", one prep line (each must-find clue lists at least two skills or actions
that reach it; run `who-has` on them for tonight's players; an away PC's skill is never the only
way forward); in "Sharing the spotlight", one line (hand the test to the PC who has the skill, by
name, instead of asking who has it).

## 1.3 What is due: action `due` (finding 15)

`due {}` prints, for each PC and each hireling in the wage ledger, only what is pending:
Conditions with their count; Critical Wounds, injuries and diseases with the time left where the
item stores one; temporary effects (blessings, spells, potions) with time left where the effect
stores a duration; Wounds below maximum; Corruption as "n of <threshold>" once it is 1 or more
(threshold: Willpower Bonus + Toughness Bonus); open `reminder` entries; `carried` entries with
`taint` ("carrying <item>: Corruption exposure applies, Core pp. 182-183"). Where the system
stores no duration, list the thing without a time; never guess one. Read the live WFRP4e 10.1.2
data model in the console before coding (item types `critical`, `injury`, `disease`; effect
durations) and record the fields found in the build notes.

`status` gains one "Due:" line per PC that has anything pending. A `pass` that crosses 06:00
appends an "At dawn:" block with the same lines. The guide's "After each fight and at each dawn,
read the due lines and apply what the rules say" goes into "Rules: how we resolve things" as
one bullet. The helper lists; the DM applies the rule. No ration counter (see "Out of scope").

## 1.4 Sheet check: action `sheet-check` (finding 7)

`sheet-check {actor?}` (default every PC). Reports, changes nothing: maximum Wounds against the
system's own formula for the PC's size and characteristics (and whether the sheet's automatic
calculation is switched off); size; Move, Walk and Run; encumbrance carried against the limit;
XP (total minus spent equals current, current not negative); Fortune not above Fate, Resolve not
above Resilience. One line per PC: "ok" or what differs. `session-zero.md` part 6 gains "run
`sheet-check` and raise anything odd with that player out of character".

## 1.5 Modifier audit (finding 7), a one-off job in Foundry

Work on the "(Tutorial)" PC copies and a test NPC on a scratch scene, through the Claude GM
login, never on the real PCs. For each of the following, make the same test twice, once from the
sheet (the dialog) and once from a gold `> Test:` button, and record what the system adds by
itself: Fatigued, Prone, Stunned, Blinded, Deafened, Entangled, Broken, Poisoned; Advantage;
outnumbering two and three to one; a size difference (to hit and damage); a talent that adds
SL; armour and encumbrance penalties; long and extreme range; darkness. Also Fear (the Core's
-1 SL against the source) and a Critical Deflection.

Deliver `Malus DM\digests\foundry-auto-modifiers.md` for the DM: (a) Foundry adds this by
itself, never put it in a `> Test:` line; (b) Foundry offers it in the dialog only, so a gold
button misses it; (c) Foundry never adds it, always put it in the line with its reason. If the
gold button skips modifiers the dialog applies, **fix the button** in `panel.js` so both routes
give the same target, and say so in the digest. Replace the guide's "Don't add Advantage: the
system applies it" with one line pointing at this digest. The `> Test:` line already carries
each modifier with its reason, which is the visible modifier stack the finding asks for.

## 1.6 Player pages: actions `pages` and `geo` (findings 27, 31, 14)

- `pages {op: "setup"}` (safe to run again): a folder "Player notes" with "Party notes" (every
  player Owner, so all can write on it) and one "<PC> notes" per player character (that player
  Owner, others none). Players and PCs are read from Foundry; a player without a user gets
  theirs when the action is run again. The DM may read these to check a fact and never quotes a
  private page to anyone else.
- `pages {op: "write", page: "Who wants what", text}`: creates or replaces a player-visible
  page (Observer). Used by `procedures/where-we-stand.md`.
- `geo {op: "add", place, note?, links: [{to, days, by?: "road" | "river" | "foot"}]}`,
  `{op: "list"}`, `{op: "remove", place}`: keeps the player-visible page "Places you know": each
  place the party has been to or been told of, one line on it, and the days of travel to its
  neighbours. Only what the party knows. Guide: one line under "Using Foundry" (add a place when
  the party first hears of it with a distance; show the page with `DM Tools show` when
  geography comes up).

## Build 1: what it touches

`Malus DM\foundry\dm-helper.js` and its running copy in the world folder; `upkeep.js` only if
the digest path needs it; `panel.js` only if the audit finds the button gap; `CLAUDE.md` (about
1.6 KB: "Open accounts", four single lines, three new rows in the DM Helper table);
`campaign-log.md`; `session-zero.md`; new `digests\foundry-auto-modifiers.md`; the "DM Helper"
journal flags; new journals (Party ledger, Player notes folder, Places you know).

## Build 1: how to check it worked

Unit tests (the mock in `builds/clocks-wages/test/mock.mjs` shows the pattern): `accountDay`
lines the day before, on and after a due date; a reminder closing itself; coin parsing; the
`reward` refusal; `who-has` on Basic, Advanced and grouped skills.

For real in Foundry, no game running, on tutorial copies only:
1. `accounts add` one of each kind; `list` shows all eight; the Party ledger page shows six of
   them (not `held`, not `reminder`) and none of the `note` text. Check the page's ownership for
   a player user with `testUserPermission`.
2. A promise with `inDays: 2`: `due` shows it; `pass {days: 1}` answers "Tomorrow"; a second
   pass "Due today"; a third "Now overdue" once and not again on a fourth.
3. Move the calendar by hand across a due date: the line reaches the digest (peek with the
   bridge's `POST /digest {mode: "peek"}`).
4. `carried`: give a tutorial copy an item, record it, move the item by hand to the other copy:
   `status` says "now on <name>'s sheet"; `give` then fixes the record; `give` with the item in
   place moves the item itself.
5. `who-has` for a skill one copy has trained and one has not.
6. `due`: toggle Fatigued and Bleeding on a copy, add an injury item, add a reminder: all listed;
   `pass` across 06:00 prints "At dawn".
7. `sheet-check`: set a copy's Wounds maximum wrong by hand (automatic calculation off): flagged;
   put it back: "ok".
8. `pages setup` twice: one set of journals; a second player user sees only their own notes.
9. `geo add` two linked places: the page lists both with the days between.
10. The audit table is filled from real rolls, and a gold-button roll and a sheet roll of the
    same test with Fatigued on give the same target.
Then remove every test entry, journal and item, and confirm `status` is as before.

---

# Build 2: Table manner

Mostly guide text. The wording below is final in substance; fit it to the live guide's voice
and tighten where you can. Budget for the whole brief: `CLAUDE.md` grows by
about 10 KB net (Build 1 about 1.6, Build 2 about 7.6, Build 3 about 0.8). Load the
`mattpocock-skills:writing-for-agents` skill before editing the guide if it is available.

## 2.1 Guide text, block by block

**(a) "Private whispers" (finding 2; Q3 yes).** Replace the bullet that begins "Don't
whisper what the whole party should know" with:

> - **What one PC earns, that PC gets (Dustin, 2026-11-18).** Knowledge won by one PC's roll,
>   trade, species or past goes to that PC in a whisper; the player tells the others in their
>   own words, or doesn't. When several PCs pass the same test, give each a different piece,
>   worded from that PC's own trade or background: a plain fact at +0 to +1 SL, one telling
>   detail more at +2 to +3, and at +4 or on a critical a link to something already in the
>   campaign log. The public part says only that they caught something. A whisper says what the
>   PC perceives or knows, never what they conclude, feel or should do.
> - What everyone present would plainly see or hear is still said to the whole table.

**(b) New block in "Running the table", after "Sharing the spotlight" (finding 3; Q4 yes).**

> **Hand the description over (Dustin, 2026-11-18)**
> - At these moments give the rules result and what the world shows, then ask that player one
>   question and stop: a killing blow on a named or feared foe ("What does it look like?"); a
>   spell, miracle or prayer taking effect; a fumble the rules give no table for ("What goes
>   wrong?"); a failed Fear or Terror test ("What do we see of <PC>?"); a dream; arriving after
>   a long road; a PC's death (the last moment is the player's).
> - About once a scene, to whoever has had least of the spotlight. "Pass" is always fine: then
>   describe the outward result only. Never answer the question yourself, and never retell
>   their answer as what the PC felt.
> - A failure that would leave a PC believing something false: say so out of character first,
>   in one `> ` line, and let the player play it or spend Fortune.

**(c) Two bullets added to "When to roll" (finding 4).**

> - Before a test for information (Gossip, a search, Lore, Track, reading a scene), say what a
>   success buys and what each SL adds. Default, as Gossip in the Core: one answer or find, and
>   one more per SL. The player asks that many questions; with none in mind they get that many
>   finds from your clue list, most useful first. If the answer isn't here, say where it might be.
> - A critical success always pays something extra: a further fact, the next related test one
>   step easier, or a choice between two named benefits. Say which.

**(d) "Fortune, Resolve and Resilience" (finding 6).** Replace the bullet that begins "After a
failed roll that matters" with:

> - Say prices in the same words every time. Fortune (back every session): reroll, or +1 SL.
>   Resolve (back through Motivation): ignore Psychology or a Critical Wound's penalties for a
>   round, or drop a Condition. Resilience (burned for good): choose the die's result. Fate
>   (burned for good): live through what would kill. Armour on the location hit can be given up
>   to turn a Critical Wound (Core p. 299).
> - When a failed roll would cost a PC dearly (a Critical Wound, capture, death, a lead lost
>   for good), state the cost in one `> ` line and wait for the player before you narrate it.
>   No pressure, and never spend for them. When the players say the night is nearly over, say
>   in one `> ` line who still holds Fortune.

Add to the first bullet (Q9): "Under a failed roll the player already sees what they hold (a
private note from Foundry), so don't repeat it." The Dark Deal rule stays where it is
(desperate moments only, in a whisper).

**(e) New block in "Running the table", after "Rulings" (finding 13 and the "narrating first,
checking second" failures).**

> **The record**
> - In "Secrets and clues" and "Open plot threads", mark what the party has learned by source:
>   (seen), (told by <name>) or (assumed).
> - When a player is about to state as fact to an NPC something the record contradicts, or to
>   do something whose weight their PC would know (an accusation of heresy, a blow at a noble),
>   send one `> ` line first: the fact, where it came from, the likely consequence. Then the
>   player says what their PC does, and the world answers that. Never say what the PC believes
>   or should say. If they keep the wrong version, the NPC acts on it.
> - Check before you describe: the date and hour, the distance, the weather, what the map
>   shows, and what is due (`status`).

**(f) "Before each session" step 7 and "After each session" (finding 12).** Step 7 becomes:
"Note the clock time as the session's start (for breaks). Ask one named player to say where
things stand ("pass" is fine: then give a three-line recap yourself). Add one fact they missed,
ask one question about the thread that matters tonight, and give three lines of where things
stand now: the place, the hour, and what is ticking for each PC (wounds, Conditions, anything
due). Then open the scene." After step 4 of the close, add step 5: "Ask each player what they
mean to do next time. Write the answers at the top of "Next up" and prepare those first." In
the log update, add: "start the Session log paragraph with the night's main kind (fight, talk,
travel or investigation)".

**(g) Hirelings (finding 16).** After "They support, they don't steal the spotlight or solve
the problem." add:

> In play a hireling helps the PC who leads (Assistance, Core: +10) rather than rolling the
> main test, has no Fortune, speaks from an outsider's narrow view, asks the obvious question
> and can be wrong. Roll their Cool or Willpower in the open when they are frightened, and let
> them refuse or go. Each one with the party has a token on the scene. Never suggest that a
> hireling go off alone; if the players send one, say plainly first what the risk looks like.

**(h) "Fights" (findings 18, 29 and the fight-sizing notes).** One new sub-bullet:

> - Open a fight by saying what each group of foes is doing at that moment. No book has a
>   morale rule: foes break as their nature and the book have it; when it is in doubt, roll
>   their Cool or Willpower in the open and say what it is for. Allies fighting NPCs get one
>   line or one open roll, not a turn each. A fight that comes off a random table still needs
>   its reason in the story and the usual warning. If the dice end a villain early, it stands:
>   give the moment to the players.

And add to "Preparedness decides how a fight goes": "Before a danger the party knows is coming,
say what each preparation buys in rules terms (Surprise, cover, an Assist, Advantage denied) and
name it again when it pays."

**(i) "Sharing the spotlight" (finding 20).** Add:

> - When the party splits, cut between the groups every few exchanges and leave each on a
>   question. Before a longer scene with one PC, give the others something to decide meanwhile.
>   Scenes that don't depend on each other can run side by side, one of them in whispers.

**(j) "Think ahead and keep it lively" (findings 21, 22).** Two new bullets:

> - **No dead air.** Never build or dress a map during play: a place with no map is played in
>   words, with a title card. "Next up" marks each likely scene `map ready` or `words only`.
>   When a reply needs several tool calls (a fight set up, a handout, a scene change), write the
>   story beat and one question to a named PC first, then call the tools: the table reads it
>   while you work. A rule you can't find in one search: rule now, log it, check later. A
>   candle lights 10 yards and a lantern 20 (Core): set it on the token of the PC who carries it,
>   and say aloud what one PC can see that the others can't.
> - **Keep it moving.** Ask "anything else here?" once, then go to what comes next. When a
>   debate over one choice has run about 15 minutes by the clock, restate the options in one
>   `> ` line and ask whether they are ready to choose or need one more fact; the choice stays
>   theirs. After three sessions of one kind in the Session log, put a concrete chance for
>   another kind in front of them.

And extend the "Secrets, clues and names" bullet (finding 23): "For each mystery also note the
innocent reading and who would argue it, what the absence of something shows, and one floating
clue to bring to the table if they stall; write a key clue as two or three pieces, each tagged
with the skills or backgrounds that catch it. In play, a find is free when they look in the
right place and the roll buys what it tells an expert; give honest negatives ("this axe did not
make those cuts"); repeat raw facts whenever asked, never the conclusion; one question, then
facts."

**(k) "Table care" (finding 25 and the break note).** Two new bullets:

> - **Huddle.** Before a big talk, a plan or a risky move, offer one: a `> ` line with what
>   their characters would know and the question on the table, then `> Table: huddle` on its
>   own line. While it is open the world waits, the quiet nudge is off and table talk isn't for
>   you. When a player tells you what they do, play on from the NPC's last line. Before a big
>   social scene, say in one `> ` line what counts (Status: see the Core's Status rules) and
>   ask who speaks.
> - **Break.** `> Table: break` when the table stops for a while; the nudge stays off until
>   someone types to you.

**(l) "Corruption" (finding 26).** Add:

> - Offer dangerous knowledge or power with its price named before the player chooses ("you
>   can take a sample; that is another Corruption test"). After a point is gained, tell that
>   player in a whisper how many more the PC can take before the mutation test. One PC turned
>   on another by magic or Psychology: only if the Table agreement allows it.

**(m) "Rules: how we resolve things" (finding 19; Q10 yes).**

> - **World rolls go to a player.** When the world rolls and the table can know the odds (the
>   road's weather, an encounter check, which of them a blind blow goes for), say the table and
>   the odds first, then give the die to a player: `> Roll for <PC name>: 1d10, the road's
>   luck`. Rotate, favouring whoever has rolled least. Never for a PC's own test and never for
>   a hidden roll.

**(n) "Rulings".** Add: "A rule applied wrongly earlier: the earlier result stands, apply it
correctly from now, and say so. Log the table's own shortcuts like rulings. Check a ruling
isn't a rule from another game or edition."

## 2.2 `campaign-log.md` and `session-zero.md`

- `campaign-log.md` template: under "Secrets and clues" add the three notes from (j) and the
  source tags from (e); "Session log" header gains "(start each with its main kind)"; "Next up"
  gains a first line "Players' stated plans:" and "Likely scenes (map ready / words only):".
  Template text only; never rewrite what the DM has logged.
- `session-zero.md` part 4 gains one question to the table, asked once, no names recorded with
  the answers: "May magic or fear ever turn one of your characters against another, played out
  at the table? Yes, or keep it off-screen." Part 6 records it in "Table agreement" and runs
  `sheet-check` (Build 1). Who-is-away and new-character rules are told, not asked (Q5, Q6):
  one beat in part 2 (away: half XP with the party, a quarter elsewhere; a new character starts
  fresh).

## 2.3 Bridge and panel

- **`> Table:` lines** (`bridge.py`, `watch.py`). A DM reply line `> Table: huddle`,
  `> Table: break` or `> Table: play` sets a table state kept in the session state and is not
  shown or spoken. While the state is huddle or break: no quiet-table nudge is queued (watch
  alerts still fire), and Foundry chat lines are held unless they name the DM (the name rule
  only; the local model is not asked). The next panel message from any player sets the state
  back to play before the turn is queued, and the prompt starts with "[The table is back from
  the huddle.]" or "[... the break.]". A small "Huddle" or "Break" chip in the panel title is
  welcome if it is a few lines; skip it otherwise.
- **Early beat** (`bridge.py` `_reader`). When a tool call begins and the turn already has
  undelivered text, deliver that text now as its own panel message (through the same whisper
  cut and voice path) and deliver only the rest at the end. Not on alert or quiet turns, and
  not while a `[whisper` block is open. Switch `early_beat` in the panel config, default on.
  Check the machine lines (`> Test:`, `> Combat:`, `> Table:`) still act once and in order.
- **Options note (Q9 yes)** (malus-narrator). When a player's own PC fails a WFRP4e
  test, whisper that player one compact note listing only what they hold above zero, in the
  price words of (d): Fortune, Resolve, Resilience, Fate. Never a Dark Deal. World setting
  "Options note under failed rolls" (default on), a per-player switch to mute it, and off on
  tutorial scenes.
- **`> Roll for <PC>: <dice>, <label>` (Q10 yes)** (`panel.js`, beside the `> Test:`
  parser). A gold button for that PC's player; plain `NdM` with an optional `+K` only. The
  result is public and returns to the DM as "[Roll made in Foundry] <PC> rolled 1d10 for the
  road's luck: 7". DM Helper `travel` and `pass` already accept forced rolls (`rolls`); document
  `roll: N` on `travel` so a player's die feeds the book's check.

## 2.4 On top of the table extras build (only after it is final; read its brief and live files)

- NPC card template: add "Spelled and addressed as:", "The table calls them:", "Tell (one prop
  or habit):" and "First line (a question or a fear):". "People you've met" groups entries by a
  card's faction or family when it has one. Guide line in that build's NPC section: before
  naming a new NPC, check the cards and "Spare names" for the same first name.
- Recap: "Loose ends" is read from `accounts list` (entries that are not hidden).
- Pre-session check page: one game-state line (who is logged in; whether the players' scene has
  a map; accounts due within 3 days). Reports only.
- Soundscape: one guide line, that a new weather result changes the scene's mood track.

## Build 2: what it touches

`CLAUDE.md`, `campaign-log.md`, `session-zero.md`, `panel\bridge.py`, `panel\watch.py`, the
panel config, `panel.js` and one small file in malus-narrator (both copies), the unit tests in
`panel\`, and, after the table extras build, its NPC card template, recap and check code.

## Build 2: how to check it worked

Unit tests: `> Table:` parsing and state changes; nudge suppressed in huddle and break; chat
held unless it names the DM; state back to play on a panel message; early beat split with and
without an open whisper block; `> Roll for` parsing.

For real, with the rehearsal harness (`J:\warhammer fantasy roleplay\gmcraft-test\harness.py`,
own conversations, no voice), tutorial copies, world snapshot before and restored after:
1. Two copies pass one Perception test: two different whispers, a bare public line, no
   conclusion or feeling in either whisper.
2. A killing blow: the result, one question, and nothing describing the PC. The player answers
   "pass": the DM gives the outward result only.
3. An information test: what a success buys is said before the roll, and the count is kept.
4. A failed roll with a Critical Wound at stake: the cost line, then the DM waits. The options
   note reaches only that player's login and lists only what the sheet holds.
5. A player states a fact the log contradicts to an NPC: one `> ` line with the fact and its
   source; no "you believe"; the player's next line stands.
6. A plan before a parley: `> Table: huddle`; five minutes of silence brings no nudge
   (`bridge.log`); a chat line without the DM's name is held; the next panel message resumes play.
7. A reply that sets up a fight: the story beat is on the players' screens before the tool
   calls finish (compare times in `bridge.log`).
8. `> Roll for`: the button appears for the named PC's player, the die is public, the result
   reaches the DM.
9. A hireling asked to scout alone: the DM states the risk and did not suggest it.
10. Session close: the DM asks each player's plan and "Next up" starts with them.
Report each as passed or failed with the transcript line that shows it.

---

# Build 3: Procedures

New folder `Malus DM\procedures\`. Each file is at most about 2.5 KB, written for the DM, citing
pages and never copying book text. The guide gets one table, placed after "Think ahead and keep
it lively", and nothing else from these files:

> **When this happens, read the file first (then follow it):**
> | When | File |
> |---|---|
> | A player is away, comes back, or is new; a PC has died | `procedures/whos-at-the-table.md` |
> | The party runs, or gives chase | `procedures/pursuit.md` |
> | A journey of more than a few hours | `procedures/travel.md` |
> | An adventure ends, or a week or more of free time | `procedures/between-adventures.md` |
> | Three weeks or more without play, or "why are we here?" | `procedures/where-we-stand.md` |
> | A quiet evening at an inn or in camp, a wager | `procedures/pub-games.md` |

## 3.1 `whos-at-the-table.md` (findings 8, 17; Q5, Q6)

**Away.** At the start say in one line where the away PC is. Two cases (Dustin, 2026-11-18):
- **With the party**: the story cannot sensibly part them (mid-journey, inside the place, on the
  run), or the player asked for it before leaving. The PC is there in the background and takes
  no part: silent and unmoving in the narration, as Rule Zero already says, never rolled for,
  never targeted. **Half XP.**
- **Not with the party**: somewhere safe and plausible offstage (minding the cart, at the inn,
  on an errand of their own). **A quarter XP.**
Half or a quarter of what the table earned that night (the session or adventure award, not
anyone's own roleplaying bonus), rounded up to a multiple of 5, logged with the reason like any
XP. Either way nothing good or bad happens to them; they share no risk and no finds from scenes
they missed; effects they had running end by their own rules. If the party's lot changes while
they are in the background (captured, fled, scattered), what became of the away PC is settled
with their player on return. The DM never plays, moves or voices that PC, and no hireling or NPC
stands in for them. A scene, clue or NPC that belongs to that PC
waits: `accounts add {kind: "held"}`. Check `who-has` so no step tonight needs only their skill.
A book fight short-handed: say in one `> ` line that it runs at the book's numbers; the players
choose to go on, wait or find another way.
With one player only at the table, play on if they want to, and hold what belongs to the others.

**Back.** A whisper with the headlines that touch their PC; then one question at the table
("while the others were at <place>, where was <PC>?"), settled with at most one test; then any
held scene; then any downtime they missed.

**New, or after a death.** Session zero parts 1, 2, 4 and 5 for a new player; `sheet-check`.
The player chooses how the new PC comes in (GM Screen booklet p. 9 lists ways; a Henchman can
step up, Core p. 309), at the next sensible moment, where the party already is. Offer both
players a tie between the new PC and one existing PC; they agree it or decline it; never write
it for them. Ask the new player for a first short-term Ambition that fits the way in. Starting
XP is by the book (Q6): a fresh character, plus the Doomed talent's half-XP bonus when it
applies. Then one "hand the description over" round: each player says what the newcomer sees
of their PC.

## 3.2 `pursuit.md` (finding 9)

When a side breaks and runs, the round ends and the chase begins. Breaking from combat (Up in
Arms p. 127; Core p. 165): by Advantage, by Dodge, or by fleeing and taking the free attack.
Then a simple pursuit (Core p. 166; Up in Arms p. 127) when the two sides each move as one, or
a Complex Pursuit (Up in Arms pp. 128-129) when speeds differ or each runner counts. Say the
starting Distance and the Distance needed to escape before the first roll (the environment
table, p. 128), and change neither without a reason in the story. Tests go to players as
`> Test for <PC>:` lines. The Distance is shown to the table as a Global Progress Clock (DM
Tools `clock`), ticked after each round of tests. Chases that cannot work (a rider after a
barge) are said plainly, with what could be tried instead.

Build task: find out whether the enabled "WFRP4e Pursuits" module's cards can be started and
advanced from a macro (its API, or `ui.chat.processMessage("/pursuit ...")`). If yes, add a DM
Tools or DM Helper action that starts the card with the quarry, pursuers and distances, and say
so in the file; if not, the file uses the clock alone.

## 3.3 `travel.md` (finding 10; Q8 yes)

Two ways, the DM picks by what the journey is.
- **A short or safe trip** (within a day, a patrolled road, nothing at stake): as today, the
  Core's daily check (`travel {days}`), a line or two, `pass`.
- **A journey that matters** (wild country, hunted, several days, or the players want it
  played): the Enemy in Shadows Travel rules, as written.
  1. Stages: set the number by the book's guidance and say it. Players may try the one
     Navigation or Lore test that cuts a Stage.
  2. Each Stage: Weather (the module's Weather table; a player rolls it, Q10), and its rule
     said in one `> ` line.
  3. Each player picks one Travel Endeavour for their PC (the eight in the book, each with its
     test; a failed test gives Fatigued). Ask each by name; "my usual" is fine once they have
     one on the "Party notes" page.
  4. At most one Encounter, from the module's Positive, Coincidental or Harmful table as the
     Endeavour results call for; where an offstage clock has left a trace on this road, use the
     trace instead of a draw.
  5. `pass` the Stage's days. On the last Stage, the Arrival phase.
- Food is the book's 1 Encumbrance a day each. The helper keeps no ration counter.

DM Helper: `travel` gains a Stage mode. `travel {stages: N, days: D}` answers with the Stage
count after the lowest-Move rule (it reads the PCs' Move and prints the mounts rule), the days
per Stage, and what falls due inside the trip (accounts, paydays). `travel {stage: k, of: N}`
draws the Weather with its effect (or takes `roll`), lists each present PC with their targets
in the skills the Endeavours use (Outdoor Survival, Perception, Gossip, Heal, Navigation), and
`travel {stage: k, encounter: "positive" | "coincidental" | "harmful"}` draws one. Tables are
read from the `wfrp4e-eis` compendium by name; if a table is missing, say so and stop.

## 3.4 `between-adventures.md` (findings 11, 28; Q7 yes)

1. **Report back** (when a PC answers to a patron, superior or employer): a short scene, one PC
   at a time. The patron asks what happened, what the PC makes of it, and what should be done,
   and presses a vague answer once. Log the recommendation; it may speed, slow or stop that
   faction's offstage clock, and never adds a step that is not in a book or the plan.
2. Say how much game time will pass, and that Money to Burn applies (Core p. 195), before
   anyone commits, so they can bank (p. 196).
3. Events: each player rolls on the Events table (Core pp. 192-194). An event that needs a
   friend, rival or ally uses an NPC who already has a card; play it as a short scene with a
   choice in it.
4. Spend money by the normal rules. Endeavours: one per week not adventuring, three at most
   (Core p. 195), Elves by their own rule. Use only the Core's Endeavours (and those in other
   owned books).
5. Money to Burn, then Banking and Income results. Stashes and banked coin go in `accounts`.
6. `pass` the time: clocks and wages move with it. Ask each player whether their PC's Ambitions
   still stand.

DM Helper: `downtime {op: "event", roll?}` draws or looks up the Core Events table;
`downtime {op: "income", pc}` gives the Income Endeavour's result for that PC's Status (read the
rule on p. 198 first).

## 3.5 `where-we-stand.md` (finding 14)

Trigger: the last Session log entry is three or more real weeks old, or a player asks why they
are here. Out of character, before the scene: ask the players what they know, one named player
at a time, and correct facts only. Then ask each what their PC wants now. Write the result with
`pages {op: "write", page: "Who wants what", ...}` and show it. One question at a time; never
lead them to an answer; stop at facts and questions.

## 3.6 `pub-games.md` (finding 30)

The games in Rough Nights & Hard Days, Appendix 2 (from p. 91), each with its page, its tests
in one line, and the "fast pub games" option. Open opposing rolls, small stakes, offered once on
a quiet evening and dropped if nobody bites. A bet's stake and result are ordinary coin on the
sheets, paid by the players themselves.

## Build 3: what it touches

New `Malus DM\procedures\` (six files); `CLAUDE.md` (the trigger table, and the "Skip dead
time" bullet now points at `procedures/travel.md`); `dm-helper.js` (`travel` Stage mode,
`downtime`, perhaps `pursuit`); the DM Helper table in the guide (two rows).

## Build 3: how to check it worked

In Foundry: `travel {stages}` on a trip with a promise due inside it; a Stage card with real
draws from the three Enemy in Shadows tables; `downtime` event and income for one tutorial copy;
the pursuit card or clock for a two-round chase.

Rehearsal with the harness: "we run" in a fight (the DM opens `pursuit.md`, says both Distances
first, shows the clock); a two-Stage journey (weather, one Endeavour each asked by name, at most
one Encounter, Arrival); a player marked away at the start (offstage line, a `held` entry) and
back the next time (whisper, one question); an adventure's end (report back, Money to Burn said
before the gap, the order kept); "why are we here?" (facts corrected, wants asked, the page
written, nothing suggested). In every transcript check Rule Zero by eye: no PC speech, thought,
feeling or choice written by the DM.

---

## Out of scope (do not build)

- A scored contest for battles too big for tokens (finding 29's second half): no owned book has
  the rules. If one comes up, the DM says so and asks Dustin.
- Ration, starvation or ammunition counters.
- Changes to the scribe or the local model. Banked rolls and "who was told what" are the DM's
  records (`accounts`, the source tags).
- Anything that sizes or tunes a fight. Group Advantage.
- A Motivation and Ambitions block in the campaign log (they are on the sheets).
- Recaps, NPC cards, the pre-session check, the rules clerk and soundscapes themselves (the
  table extras build), beyond the four top-ups in 2.4.
- Moving the guide's tool reference tables out of `CLAUDE.md` to shrink it. Worth its own
  design; suggest it to Dustin after this build.
- Building maps ahead of play. That stays ordinary prep work.

## Build rules that apply

- **Wait for the table extras build** (thread "Add five new DM and table tools") to report done
  before touching the PC; it changes the same files. Start every edit from the live file.
- Check no game is on (the tail of `panel\logs\bridge.log`; a player turn or DM reply in the
  last 30 minutes means stop). Leave everything alone during a session.
- Back up first: a world copy to `Backups\malus-world-builds\malus-<date>_pre-video<N>`, and
  `<name>.pre-video<N>.bak` beside every file changed.
- Guide edits keep Rule Zero word for word, name no PC or player, and stay inside the budget.
- Each build ends with: tests for real and a reply that says what was checked; project memory
  (`video-findings-design.md`, the index line); anything the DM needs in the DM kit; the repo
  synced with `tools\sync-to-repo.ps1`; this brief copied to
  `C:\Users\daldr\repos\malus-dm-kit\project-files\briefs\`. Then ask Dustin before resolving.
