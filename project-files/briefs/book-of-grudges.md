# Build brief: the Book of Grudges

Spec issue #144. Thread "Build the Book of Grudges" (Opus 5.6, 2026-12-26 ET). One build in the cloud, then one PC step. Generic: any
dwarf player character, any campaign.
Status: **DECIDED (Dustin, 2026-12-26 11:02 PM ET: "recc" to all seven), LIVE, PC step PASSED 2026-12-27
(fifth full run, 56 of 56, with three real sandbox DM turns; main 7a3f8c4 to 716e140).** Owed: his look at a sandbox night.

## Where it came from

Dustin's own idea of 2026-12-04, filed for later: an option for any dwarf PC, by the Dwarf book's Grudges rules; the
PLAYER writes the entries ("its my trapping"); the DM only reads it and brings culprits back. Picked 2026-12-26 10:38 PM
ET: "book of grudges and memory test".

## Goal

A dwarf's player carries a book on the sheet, opens it like a book, writes down who wronged them, and strikes a Grudge
out when it is paid. The DM always knows what is open and who it is against, so a culprit can turn up again. The numbers
(Fortune, XP) follow the book by code.

## The rules (Dwarf Player's Guide, "Grudges"; Core p. 190), in our words

- Grudges take the place of personal Ambitions: a dwarf keeps one or the other. Three to start, one of them a Blood
  Grudge at most.
- An entry: the offence, who did it, what would settle it, the date; later the date it was satisfied. It leaves the book
  only by being satisfied.
- A Blood Grudge demands the culprit's death (grievous harm, deliberate oathbreaking, monstrous foes).
- One new Grudge free at each session's end (an old grievance will do when nobody gave offence). Each more costs 1
  Fortune at the next session's start, never more than the character has.
- Meeting a culprit: Animosity against them; Hatred for a Blood Grudge. Each is resisted by a Cool Test, difficulty the
  DM's.
- Satisfied: 25 XP, a Blood Grudge 50. A culprit who dies unpaid passes a Grudge to the closest kin, liege or master. A
  Blood Grudge needs the death at the dwarf's hand, or an ally's or kin's on their behalf.
- The dwarf dies: the new character starts with half the XP earned in play, less 25 an open Grudge and 50 an open Blood
  Grudge; one who counts the dead as kin takes the open Grudges over.

## Decisions

**Settled by Dustin 2026-12-04:** any dwarf PC; the player writes; the DM only reads and brings culprits back.
**Settled before (#97):** XP is the DM's proposal and waits on Dustin's card. The DM never words a Grudge.

**Round 1 (asked 2026-12-26 10:39 PM ET, answered "recc" to all seven at 11:02 PM ET):**
1. A "Book of Grudges" trapping on the sheet opens the book. The entries are kept where the Dwarf module's own Dwarf
   Character Sheet keeps them, so sheet and book are one.
2. Only its player and the DM read it, until the player shows a page to someone. Losing the book in the story erases no
   Grudge.
3. The player jots insults down at any time (pencil), and at the session's end chooses which become Grudges (ink). Code
   takes the Fortune at the next session's start.
4. The DM calls the Cool Test when the dwarf meets a culprit; the player rolls; the DM says what a fail means; the player
   decides what the dwarf does.
5. The DM brings back at most one Grudge a session, when it fits, never forced.
6. The player marks a Grudge settled and writes what was paid. It is struck through with the date and never deleted. The
   DM proposes the 25 or 50 XP.
7. A dwarf's death: the new character's XP worked out by code, on Dustin's card.
Told, no question: Party Grudges are out (the book means them for a mostly dwarf party).

**My calls, to tell him in the build's reply:** the half XP is rounded down to 5 (the card's step; the book gives none).
"Earned in play" leaves out character creation's XP. The Dwarf sheet's Restitution button opens Settled in the book (it
would give the XP past the card and post the Grudge in the chat for all).

## Out of scope

Party Grudges; the Day of Grudgement and the Reckoning Table (in the DM's digest already); clan and hold books; any change
to the Dwarf module; code that settles, rewords or removes an entry; code that moves or acts for a PC.

## How it works

**The data.** The Dwarf module's list at the actor flag `wfrp4e-dwarfs.grudges`: `offence`, `perpetrator`, `restitution`,
`date`, `blood`, `resolved` (every name read in the module's own code, wfrp4e-dwarfs 7.2.0, PC step 0, 2026-12-27; no
sheet in the world held a Grudge yet). We write only these fields, keep every other field as found, and never reorder or
shorten the list. What the module has no field for goes in `flags.world.malusGrudges` on the same actor: the pencil
notes, how many went in ink this session, the Fortune owed, what was paid and when, whether the XP was given, whether the
trapping was made. PC step 0 read the module's own code before anything was written: each field of its sheet writes the
list back through the system's list editor by `data-index`, and "Restitution" asks, sets `resolved`, gives the 25 or 50 XP at
once and posts offence and payment in the public chat, so in its player's window that button opens Settled in the book
(`onSheet`; a Gamemaster window keeps the module's own). The XP log of every sheet was empty with 25 to 100 XP on it:
character creation's XP is not logged, so the legacy counts what the log holds. `bookOf` and `writeOf` in `grudges-engine.js` are
the one way in and out.

**The files** (`malus-narrator/`): `grudges-engine.js` (the rules, pure), `grudges-view.js` (the pages, pure HTML),
`grudges.js` (the window, the sheet's button, the DM's lines, the Do line).

**The book.** Parchment: Grudge, Grudge Against, What would settle it, Date of Grudge, Date Satisfied; Blood Grudges
marked, satisfied ones struck through; below it the pencil notes, which the player may change or rub out. It opens from
the trapping's row on the sheet (the `renderStandardWFRP4eActorSheet` hook) and by `/grudges`; `/grudges he spilled my ale`
starts a note with those words. The first time it asks whether to keep Grudges in place of Ambitions; Yes puts the
trapping on the sheet, once: a book lost in the story is not made again, and `/grudges` still opens it. A Gamemaster window
opens the book only of the PC played there; the hidden login opens none.

**Ink.** An entry needs its culprit and what would settle it (for a Blood Grudge, their death). While a book holds fewer
than three Grudges it may be filled to three for nothing, one Blood Grudge at most among them. After that one new Grudge a
evening is free (an evening: since the last session-start ready check, and never longer than 12 hours, so one played with
no ready check has its own) and each more costs 1
Fortune at the next session's start, up to the maximum that session would start with, less what is owed already. Ink is
never taken out by code.

**The night's end.** `> Do: grudge tonight` in the DM's closing reply, or the player's own "Write in ink" button, opens
"Tonight's Grudges": the pencil notes with a tick each, "free" or "costs 1 Fortune" beside it. Not ticked stays in pencil.

**The next session's start.** `ready.js` sets Fortune to its maximum less what is owed, clears the debt in the same write,
and the line to the DM says so by name.

**What the DM sees.** One line when a Grudge is inked, settled or passed on, from the book or from the Dwarf sheet (a few
seconds after the writing rests, with their next prompt, no turn of its own); the open ones in the DM Helper's status,
which the DM reads as before; one line when a culprit's token stands in sight on the players' map with the dwarf's.
Pencil is never told. DM Helper `ambitions` lists "settled, XP not given yet". No Grudge's text goes in `/state`, the bridge's
log or another player's window; the bridge learned the Do line and `private` on `/round-end`, nothing else.

**Meeting a culprit.** `> Do: grudge <PC>, <culprit>[, <difficulty>]` finds the open Grudge, opens the Cool Test in the
player's window through the test engine (#90, asker "grudge"), and answers the DM with the outcome in the book's terms:
the card everyone sees says "a name in the Book of Grudges", not whose. Two open against one and the same: the Blood
Grudge's Test. Passed, -20 to Fellowship Tests toward them (Animosity); failed, what Animosity or Hatred asks, +1 SL where it applies,
and when it ends. It never picks an action. An NPC, or a culprit in no book, is refused in words.

**Settled.** The player presses Settled and writes what was paid. The DM proposes the XP that night; an award whose reason
says "Grudge" and names the culprit marks the entry paid when it lands on the sheet.

**Death.** `> Do: grudge legacy <dead PC>, for <new PC>` works out the XP and gives the DM the `xp` line or lines to write
(1000 a row at most), which then wait on Dustin's card. The new character's player is asked whether the dead one was kin;
Yes copies the open Grudges. What the dead one had from an earlier dwarf's legacy was not earned in play and is left out.

**The DM's guide:** one Do-line row, one part `guide/session/grudges.md` with event `grudge`; `closing.md`, `xp.md`,
`table-rules.md`, `players-guide.md` and `whos-at-the-table.md` changed where they name Grudges.

**Changed from the draft while building:** no `panel/grudges.py` and no change to `bridge_*.py` (the DM Helper's status and
the module's own lines do it); the night's end is a Do line, not a `> Table:` one; the legacy is worked out by code but
written by the DM, so it passes the same card as every award.

**Code review, 2026-12-27 (Standards and Spec):** no breach of Rule Zero or of what is out of scope. Put right: a culprit who
stood on the map already is told (the Grudge inked, the dwarf's player coming in, the table's window loading); words after
`/grudges` survive the first press; two Grudges against one culprit; an award named as short as the DM names it; a page that
arrives while the player writes waits; a name reworded on the Dwarf sheet is no "passed on"; "Otto's brother" is not Otto; the
starting three count the same in one go or in two; the rounding is said wherever the sum is. Left on purpose: `ambitions` in
`dm-helper.js` keeps its own two lines that tell a dwarf by the sheet (a macro cannot import the module's files).

## Touches

New: the three `grudges*.js`, the guide part, their tests, `dm-kit/build-test/grudges/`. Changed: `narrator.js` (load), `do.js`,
`ready.js`, `tests.js` and `tests-engine.js` (the PC step's look, a card's own title, the Fortune line), `bridge_records.py`
(a private line stays out of the log), `do_lines.py`, `pages.py` (the guide part's
event), `dm-helper.js`, `parts.json`, the guide files above, the sandbox test card, `practice/not-practiced.json`, and two
shared test files (`fight-lib.mjs`: a copy of a given species first; `player-window.mjs`: its page for a picture).

## How to check it worked

Cloud: the engine's, the pages' and the window's tests (`tools/test/grudges*.test.mjs`), the Do line's parser, the guide's
tests, the full suites. `dm-kit/build-test/grudges/look.mjs <folder>` draws every page to look at.

PC step, first full run 2026-12-27 6:18 PM ET (main f2e5dcc): 51 of 52 checks passed; the one failure was the test's own
wording ("the Emperor" reaches the macro as "Emperor"). Mended after it: Foundry's own style showed through (a dark bar on the
table's head, a button a line, solid tick boxes), the bottom buttons stay in sight, and step 8 now lets the Test's result go
to the DM (the test had held it back).
Second full run, 6:30 PM ET (main c24357f): 53 of 53. The DM's replies named what stands in the book where the other player
reads it, so the Do line's answer, the result line and the guide part now say to keep the book out of the story, and step 8
checks it. Third run, 6:33 PM ET (main b9ef58a): 53 of 54; the first reply still said "a face from the book", so the DM
Helper's status line, which the DM has before that reply, says it too.
Fourth run, 6:39 PM ET (main 69f715d): the book, 52 of 52; the DM held the Test back because the scene put the Elf where the
dwarf's token could not see him. Step 8 now sets a "Tall Elf" beside the dwarf, so the DM has code's own line for it.
Fifth run, 6:44 PM ET (main 716e140): 56 of 56. The DM gave the Cool Test, played on from its result, and named neither the book
nor the Grudge; its Elf did joke about a stolen chair, which is the offence in the book used as a hook.

PC step: `node dm-kit/build-test/grudges/test-grudges.mjs`, in the sandbox, on the dwarf among the copies, after a world
backup. It needs the bridge restarted (a new Do line) and every Gamemaster window reloaded.
0. `--look` alone first, and back to the cloud thread: the Dwarf module's Grudge fields, how its sheet writes them back, its
   Restitution button, any "Book of Grudges" item, the icon, what character creation is called in the XP log. It writes
   nothing. What it finds is fixed here before the rest runs.
1. The first press asks; Keep puts the trapping on the sheet; its Open button opens the book; an entry shows on the module's
   own Dwarf sheet and one written there shows in the book.
2. Another player's window and the hidden login do not open it; Show puts one page before one person.
3. "Tonight's Grudges": two more, one free, one for 1 Fortune; the next session starts with 1 less, once.
4. The DM's line for each new entry; one line for a culprit in sight on the map; the DM Helper's status.
5. `> Do: grudge` opens the player's Cool Test, for a Grudge and a Blood Grudge, and the DM reads what the result means.
6. Settled: struck through with the date; `ambitions` lists it; the XP waits on the card; given, the entry is marked.
7. The legacy with a known log (340 earned in play, three Grudges and a Blood Grudge open: 45), and the kin's question.
8. `--dm`: two real turns of the sandbox DM. A culprit met brings the Do line; the session's close opens the page.
Then the sandbox's reset, and the campaign's characters compared before and after. The pictures it takes are looked at.
Owed to Dustin: his look at the book at a sandbox night, on his own dwarf.
