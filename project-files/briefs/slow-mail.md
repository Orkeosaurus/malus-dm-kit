# Brief: slow mail (letters that take days, and may not arrive)

Status: **READY TO BUILD.** Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
One build, the fifth of the eight; the order is in `holy-days.md`.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #183.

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
