---
name: tavern-enterprise-design
description: Players own and run businesses (Archives III Enterprises): his words, facts, round 1 asked 1-2
---

**Dustin 2027-01-02 3:35 AM ET, project chat: "work on businesses".** Thread "Let players own and run businesses"
(design, Fable high). It took over the owning side from "Build taverns from the new tables" (his "we now have tables
for building taverns" meant inns to VISIT: [[tavern-visits-design]], which also keeps the pub games).

**Reading taken, told to him, not asked (coordinator's and mine):** players own and run businesses by Archives III's
"Legitimate Business Enterprises"; ALL TEN kinds in, the tavern tested first.

**Where the rules are:** `/mnt/project-files/wfrp-library/text/foundry_wfrp4e-archives3.txt`, lines 1-394 (general
3-77, one page per kind 79-380, Example Creditor 382-393); Enterprise Events Table d100, key `enterprise-events`,
line 2252.

**Book facts:**
- Ten kinds: Courier Service, Crafting Workshop, Criminal Gang, Holy Temple, Knightly Order, Tavern, Market Parlour,
  Noble Estate, Performance Troupe, Publishing House. One per Character; partners may share one. Got at character
  creation (Trappings step), by an Endeavour, or in an adventure.
- Start-Up Costs; a Creditor lends the rest if at least 10% is paid (a Gang may borrow all). Debt is repaid by an
  Endeavour. Interest each downtime, after Events and Endeavours, before Money to Burn; it does not cut the Debt.
  No Expansion while in Debt. Three Expansions, each an Endeavour and a cost, each raising the Interest.
- Missed Interest: 1st A Conversation (next payment triple, or a Minor Favour), 2nd A Warning (or Major Favour),
  3rd An Example (seized or burned, or Significant Favour).
- Events: ONE Character per Enterprise per downtime may roll the Enterprise table instead of the Core one; 55-57
  and 58-60 are the kind's own Alternate Events. A Gang swaps four results for a turf war.
- An income source gives a Skill and a Status the Character may use in place of their own for Earning or Income.
- Each kind has its own special rule (free Talents, +20s, Basic skills), four named Creditors, two hooks, one
  worked example "For Sale". Tavern: 5 GC (min 10 ss), interest 5 ss, three incomes at Brass 4.

**The module's sheet (read 1-2 through the Foundry tools, no PC step needed):** actor type
`wfrp4e-archives3.enterprise`, ten in pack `wfrp4e-archives3.actors` (Tavern is YLsEdSJEApsWKBab). Its data:
`system.details.public` and `.gm` (HTML), `system.income.list[]` {label, skill, tier g/s/b, standing},
`system.events.list[]` {low, high, description} (the two Alternate Events), `system.eventTable` {uuid, name},
`system.owners.list[]` {uuid, id, name}, and three money items (its own purse). NO field for level, debt,
Creditor, interest or missed payments: those must be ours (a flag, printed on the public page).

**What the kit has already:** `dm-kit/procedures/between-adventures.md`; DM Helper `downtime {op: event | income}`
(`dm-helper.js`, case "downtime"); `accounts` (debts, favours, stashes); NPC cards; mounts #111 and vehicles #131
for owned horses and coaches; slow mail #183; drunk mode #182; Scene Maker inn maps. The sandbox's Old Toll Inn
(`dm-kit/sandbox/start/world/the-old-toll-inn.md`) is in debt to a moneylender: the test bed. #184 (a home that
fills up) waited on buying property. Prices that move #215 touches `downtime event` too.

**Round 1 asked 1-2 3:40 AM ET (seven, each with a recc). ALL ANSWERED "recc" 3:46 AM ET: don't re-ask.** 1 code keeps the books, printed on
the sheet's public page, interest on a pay card; 2 Creditor = NPC card, code counts missed payments, the DM plays
each step; 3 code applies only the sums of an Event; 4 things with rules (horse, wagon, coach, blunderbuss) become
real, staff get a card when they first matter; 5 far away: interest always due, earning needs being there, news by
slow mail; 6 its own map as Build 2 (#184 later on top); 7 the Old Toll Inn for sale in the sandbox.

**Brief READY 1-2** (main da5d64d): repo `project-files/briefs/businesses.md`, spec #228. Two builds at the END of
the queue after #217's: 1 the books (DM Helper `business`), 2 the business's map. Nothing built. #184 is NOT part
of it and still waits on his word; Build 2's map is what it could sit on. By the book's numbers a business on
credit loses money until the Debt is paid (told to him 1-2; on the brief's watch list).

Related: [[archives-rnhd-build]], [[ideas-filed-2026-12-30]], [[economics-survey]], [[build-queue]]
