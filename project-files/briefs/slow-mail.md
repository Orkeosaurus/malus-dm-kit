# Brief: slow mail (letters that take days, and may not arrive)

Status: **DRAFT, DO NOT BUILD.** Written on the recommended answers of round 1 (asked 2026-12-30 11:50 PM ET), which Dustin has not
answered yet. Thread: "File new Foundry ideas" (on Opus 5.6, not Fable).
Spec issue: #183.

## Goal

A letter takes the days the road takes. It can come late, be opened on the way, or never come.

## Decisions (round 1, questions 5 and 6; recommended, open)

1. The DM decides whether a letter is lost, late or opened, for the story. The books give no odds, so code rolls none.
2. Code works out the days from the distance and delivers on the day.
3. Players can write their own letters.

## The design

- **Writing**: `/letter` and a "Write a letter" button in the player's papers open a small form: to whom, where, the words. It makes a paper (#28) in the
  character's hands, in their own words, unread by code. Sending it is said in play or by its "Send" button, which tells the DM once.
- **Sending** is the DM's line: `> Do: DM Helper mail {"op": "send", "paper": "<id>", "to": "<name>", "at": "<place>", "by": "post" | "messenger" | "coach" | "hand"}`. The
  answer names the days and the day it arrives.
- **The days** come from the travel maps' miles (as world news does) at one speed for each way, data in one place. The books' own times win where they
  give one (Enemy in Shadows, "The Highways": Kislev's border to Altdorf 6 days, Black Fire Pass to Altdorf 11, for Imperial messengers with fresh horses). The speeds
  for the rest are the book's travel speeds for that kind of traveller, looked up in the build.
- **The price**: no owned book gives one for a letter. A hired Messenger is a hireling (Core, Up in Arms); for the rest the DM names a price.
- **On the way** it is hidden from every player: `mail {op: "list"}` is the DM's. `mail {op: "late", days}`, `{op: "lost"}`, `{op: "opened", by, copied?, changed?}`, each with
  a `why`. Neither the player nor the Gamemaster's shown log hears of it.
- **Arriving**: at a PC, the DM gets a due line and hands the paper over; an opened one shows a broken seal. At an NPC, the DM gets the letter's words and
  is asked for their answer, which goes the same way back. The party has moved on: the letter waits where it was sent.
- Clocks and mail use one due list (`offstage`), and each space has its own.

## Out of scope

Pigeons and magic. A roll for loss. Mail between players at the table (they have whispers). Parcels.

## What it touches

`dm-helper.js` (`mail`, the pass), `handouts.js`, `papers-view.js`, `panel.js` (the button), `travel-geo.js` (read only), a new guide part `guide/papers/mail.md`. The guide: one
look-up line.

## How to check it worked

- Cloud: the days for three routes, late, lost, opened, a party that moved on, two spaces apart, nothing in any player's feed.
- PC, sandbox: a throwaway player writes and sends one; `pass` to the day; the DM answers in the NPC's words; the reply comes days later with a broken seal.
