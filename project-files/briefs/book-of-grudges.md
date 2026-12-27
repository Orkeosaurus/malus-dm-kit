# Build brief: the Book of Grudges

Thread "Build the Book of Grudges" (Opus 5.6, 2026-12-26 ET). One build in the cloud, then one PC step. Generic: any
dwarf player character, any campaign.
Status: **DRAFT, written on the recommended answers. Dustin has not answered round 1 yet; nothing below marked (R) is
decided.**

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

**Round 1 (asked 2026-12-26, all (R)):**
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
"Earned in play" leaves out what the log marks as character creation.

## Out of scope

Party Grudges; the Day of Grudgement and the Reckoning Table (in the DM's digest already); clan and hold books; any change
to the Dwarf module; code that settles, rewords or removes an entry; code that moves or acts for a PC.

## How it works

**The data.** The module's array at the actor flag `wfrp4e-dwarfs.grudges`, objects with at least `offence`,
`perpetrator`, `blood`, `resolved` (read on the PC for #97). We write only fields the module knows, keep every other field
as found, and never reorder or shorten the array. What the module has no field for goes in `flags.world.malusGrudges` on
the same actor: the pencil notes, the session count of new Grudges, the Fortune owed, what was paid, whether the XP was
given. **PC step 0 reads the module's own code first** (its fields, how its sheet writes the array back, what "Restitution"
does); the adapter in `grudges-engine.js` is one function each way, so a surprise there changes one place.

**The window** (`malus-narrator/grudges.js`, pure part `grudges-engine.js`). A parchment book: Grudge, Grudge Against,
What would settle it, Date, Date Satisfied; Blood Grudges marked; satisfied ones struck through. Buttons: Jot down,
Settled, Show to... It opens from the trapping's row on the sheet (the `renderStandardWFRP4eActorSheet` hook, as
`ranges.js` does) and by `/grudges`. The first time, `/grudges` on a dwarf's sheet asks whether to keep Grudges in place
of Ambitions; Yes puts the trapping on the sheet. The Gamemaster window shows a book only for the PC played there.

**The session's end.** `> Table: grudges` in the DM's closing reply (or the player's own button) opens "Tonight's
Grudges": the pencil notes, tick which go in ink, one free, "costs 1 Fortune next session" beside each more, no more
than the character has. An old grievance can be written instead. Not ticked stays in pencil.

**The next session's start.** `ready.js` sets Fortune to its maximum less what is owed, once, and the line to the DM says
so by name.

**What the DM sees** (`panel/grudges.py`, `bridge_prompt.py`). The table's window tells the bridge each book in the game
when it changes. The DM's first prompt of a conversation carries one short line for each open Grudge of a PC who is here;
later a line comes only when a player inks or settles one, or when a prompt or an NPC card names a culprit. Nothing in
`/state`, nothing to another player's window, no Grudge's text in a log. DM Helper `ambitions` also lists "settled, XP not
given yet".

**Meeting a culprit.** `> Do: grudge <PC>, <culprit>[, <difficulty>]` finds the open Grudge, opens the Cool Test in the
player's window through the test engine (#90, asker "grudge"), and answers the DM with the outcome in the book's terms:
passed, -20 to Fellowship Tests toward them (Animosity); failed, what Animosity or Hatred asks, +1 SL where it applies,
and when it ends. It never picks an action. An NPC, or a culprit in no book, is refused in words.

**Death.** `> Do: grudge legacy <dead PC>, for <new PC>` works out the XP and puts it on Dustin's card as an XP row. The
new character's player is asked whether the dead one was kin; Yes copies the open Grudges.

**The DM's guide:** one row line, one part `guide/session/grudges.md` (3 KB at most) with event `grudge`; `closing.md`,
`xp.md`, `table-rules.md` and `players-guide.md` changed where they name Grudges.

## Touches

New: `grudges.js`, `grudges-engine.js`, `panel/grudges.py`, the guide part, tests. Changed: `narrator.js` (load),
`ready.js`, `do.js`, `do_lines.py`, `bridge_prompt.py`, `bridge_routes.py`, `bridge_reader.py`, `dm-helper.js`,
`parts.json`, the sandbox test card and `practice/not-practiced.json`. Shared with nothing running on 2026-12-26 but
`bridge_*.py` (the rehearsal fixes #139 to #143, in main).

## How to check it worked

Cloud: engine tests (entry shape kept, one free, Fortune cap, half XP with 0 to 5 open Grudges, name matching), the window
on a mock, the do line's parser, prompt lines, privacy (nothing in `/state` or a log), the full suites.
PC step, on a sandbox copy of a dwarf made for the test:
0. Read the Dwarf module's Grudge fields and its Restitution button; report before anything is written.
1. `/grudges` puts the trapping on the sheet; the book opens from it; an entry shows on the module's own Dwarf sheet and
   one written there shows in the book.
2. Another player's login and the Gamemaster window cannot read it; Show opens one page there.
3. Two new Grudges at a session's end; the next session starts with 1 Fortune less, once.
4. The DM's next prompt names the new entry; naming the culprit brings its line.
5. `> Do: grudge` opens the player's Cool Test, for a Grudge and a Blood Grudge.
6. Settled: struck through with the date; `ambitions` lists it; the XP row waits on the card.
7. The legacy sum on the card, with a known log.
Owed to Dustin: his look at the book at a sandbox night, on his own dwarf.
