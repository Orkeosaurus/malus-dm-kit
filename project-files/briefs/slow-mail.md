# Brief: slow mail (letters that take days, and may not arrive)

Status: **LIVE, PASSED on the PC 2027-01-01 about 9:43 PM ET** (on `main` as e9b1441, second run). Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
One build, the fifth of the eight; the order is in `holy-days.md`.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #183.
PC test: `dm-kit/build-test/slow-mail/test-mail.mjs`, 40 of 40; the sickness test, 55 of 55. The first run found one fault, mended for
every paper: our own lines on an open paper ("In your hands", the buttons, "Read it to me") stood beside the page and squeezed it to
a strip, since Foundry lays a journal window's content out side by side. They stand in a strip above it now (`barsOf` in `handouts.js`).

## Goal

A letter takes the days the road takes. It can come late, be opened on the way, or never come.

## Decisions (round 1, questions 5 and 6)

1. The DM decides whether a letter is lost, late or opened, for the story. The books give no odds, so code rolls none.
2. Code works out the days from the distance and delivers on the day.
3. Players can write their own letters.

## The design

- **Writing**: `/letter` and a "Write a letter" button in the player's papers open a small form: to whom, where, the words. It makes a paper (#28) in the
  character's hands, in their own words, unread by code. Sending it is said in play or by its "Send" button, which tells the DM once.
- **Sending** is the DM's line: `> Do: DM Helper mail {"op": "send", "paper": "<id>", "to": "<name>", "at": "<place>", "by": "post" | "messenger" | "coach" | "hand"}`. The
  answer names the days and the day it arrives.
- **The days** come from the travel maps' miles (as world news does) at one speed for each way, data in one place. The books' own times win where they
  give one (Enemy in Shadows, "The Highways": Kislev's border to Altdorf 6 days, Black Fire Pass to Altdorf 11, for Imperial messengers with fresh horses). The rest
  by the book's travel speeds, Movement in miles an hour for 6 hours a day (Core p. 262): on foot 24 miles a day, a coach 36, a barge 48.
- **The price**: no owned book gives one for a letter. A hired Messenger is a hireling (Core, Up in Arms); for the rest the DM names a price.
- **On the way** it is hidden from every player: `mail {op: "list"}` is the DM's. `mail {op: "late", days}`, `{op: "lost"}`, `{op: "opened", by, copied?, changed?}`, each with
  a `why`. Neither the player nor the Gamemaster's shown log hears of it.
- **Arriving**: at a PC, the DM gets a due line and hands the paper over; an opened one shows a broken seal. At an NPC, the DM gets the letter's words and
  is asked for their answer, which goes the same way back. The party has moved on: the letter waits where it was sent.
- The post has its own hidden list on the DM Helper's journal, beside the offstage clocks' (`flags.world.dmHelperClocks`), moved by the same `pass`. Each space has its own.

## Out of scope

Pigeons and magic. A roll for loss. Mail between players at the table (they have whispers). Parcels.

## What it touches

`dm-helper.js` (`mail`, the pass), `do.json` (its ops), `handouts.js` (`/letter` beside `/papers`, the form), `papers-view.js`, the bridge's `handouts.py`, `panel.js` (the button), `travel-geo.js` (read only), a new guide part `guide/papers/mail.md`. The guide: one
look-up line. Shared, one build at a time: `dm-helper.js`, `do.json`, `panel.js`, `dm-kit/CLAUDE.md`.

## How to check it worked

- Cloud: the days for three routes, late, lost, opened, a party that moved on, two spaces apart, nothing in any player's feed.
- PC, sandbox: a throwaway player writes and sends one; `pass` to the day; the DM answers in the NPC's words; the reply comes days later with a broken seal.

## What the build settled

- **A messenger is a rider, 42 miles a day**: a horse's Movement is 7 in the books (Core p. 316, Up in Arms), 6 hours a day. The post goes
  with the coaches, 36.
- **Where a book gives the time** it is for `messenger` only, since that is whom the book gives it for.
- **Up to 3 miles is the same town**: the letter is there an hour later, by `pass`; when a hand moves the clock, with the next day.
- **Where the maps lack a place**, the DM gives `miles`, or `days` with a `why`; `via` names towns the road passes.
- **Someone else's letter** to a PC needs `from` and `sender`; the DM may send one unasked, not only an answer.
- **The DM hears of a letter as it is written** too (no turn, without its words), since a player may send it by saying so in play,
  and the DM needs its id. "Send" tells them once more, and once only.
- **The letter leaves the writer's hands** when the DM's line sends it; the paper then says "sent to ... in ...", and the writer can still read
  their own words. It never says that it is late, lost or opened.
- **Lost is not for good**: `late` has a lost letter turn up again.
- **A letter that waits** tells the DM once that it waits, and once more when that PC is within 5 miles of the place.
- **A PC without Read/Write** names who set it down for them; the DM hears who. One who writes more than the common tongue picks the tongue.
- **The "Papers" button** is beside "Map" on the DM window; "Write a letter" is in the window it opens.
- **A letter the DM hands over before its day** (or while it waits) is delivered: code looks at the paper's journal and says no more.
- **Where its PC is is not known** (not set, or the maps lack the place): the line says so, and the DM judges whether it waits.
- **A player's own letter changed on the way** is never edited, since its writer can still open it: the DM hears that its reader reads
  it as changed.
- **A mail line that fails twice** is not quoted on the Gamemaster's windows, only that there was one.
- **The player's words** keep the marks every paper has: `*x*` is slanted and `**x**` bold; dice and links in them are made harmless.
- **A paper read before** shows no broken seal when it is opened on the way; the DM is told to say it in their own words.
- **PC to PC is refused**: players pass papers themselves (Out of scope, above).
