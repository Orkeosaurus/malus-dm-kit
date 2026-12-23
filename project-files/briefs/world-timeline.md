# Build brief: the world timeline (a world that moves by the calendar)

Design thread: "Design a living world timeline", 2026-11-20 (Fable). Build on Opus, three builds.
Status: **READY TO BUILD.** Dustin answered "recc" (all recommended) to both rounds on 2026-11-20
(round 1 at 9:45 PM, round 2 at 10:11 PM Eastern), so every decision below is his. Do not re-ask
them. Spec issue: #30 (https://github.com/Orkeosaurus/malus-dm-kit/issues/30).

Build 1 progress: the data half is pushed (91fad7a, the wiki gaps 3905734); the engine half is built
(2026-11-27: `world.js`, the helper's `world` action, `runDays` and `status`, the guide section, the
Check Malus line, the sandbox lines); its PC step PASSED 2026-11-27 at 901b69d
(`node dm-kit/build-test/world-timeline/test-world.mjs`). Build 1 is done. Build 2 (the chain) was built 2026-12-04 in the cloud: the ops gone, avert, delay, restore, who,
newparty and reset, region states, the end line, the guide part `guide/records/world-chain.md`, and the data's spine
(24 pillars, 54 new End Times records, links on 21 records already there; check 8 added to the PC test). Its PC step
PASSED 2026-12-04 at cff41f1 (all checks 1 to 8). Build 2 is done. Build 3 (the novels) was built 2026-12-04 in the
cloud: 298 dated passages found in the novels, 24 kept as tier-3 events after the recheck (most were scenes of a
novel's plot, not news), one linked into the chain; the `sheet` op (a newssheet handout from the news known at a
spot, printing only `say`), its bullet in `guide/records/world-news.md`, and check 9 in the PC test.

## Goal

Dustin's words (2026-11-20): "we have the cool benefit of a complete-ish timeline of world history
and why not use it"; "make a world history and tie that into the game calendar so that the world
lives without even costing tokens really"; "a built in x-com ish system where if it goes long
enough the end times happens or we could even prevent it if we get that powerful"; "not that our
characters care about saving the world or even knowing about it"; "the world history would be
based off whats in the rulebooks and in the books"; "i would look particularly for dates".

So: every dated event in the books Dustin owns becomes one record in a data file. Code moves the
world along that file as the game calendar moves. The party meets it only as news that reaches
them, things they can see, and the state of the places they walk into. The far end of the file is
the End Times: if the campaign world lasts until autumn 2528 and nothing the party did broke the
chain, the world ends. No DM turn is spent on any of this. The DM is handed a short line only when
something reaches the party, and can ask a question when it needs an answer.

Words used in this brief (the build adds them to the repo's `CONTEXT.md`):

- **World timeline**: the data file of dated events, the same for every campaign.
- **Event**: one record: when, where, what happened, what people say, where the book says it.
- **Pillar**: a person, thing or force the books say an event depends on (a warlord, an artefact).
- **World state**: what is true in one game world: the hidden day rolled for each vague date,
  which events were averted or delayed, which pillars are gone, what the party has heard.
- **The plan**: the future as it now stands, worked out fresh from the timeline and the world
  state each time it is needed. It is never stored.
- **News**: an event that has happened and whose word has reached where the party is.

## What the books give (checked 2026-11-20; quote these, invent nothing)

- **The 4e books already date the future and say it can change.** *Middenheim: City of the White
  Wolf*, Appendix III "Middenheim and Future Events" (p. 156 to 157): Khazrak's feud in 2516 to
  2517, 2518 (the Battle of Esterweld, Khazrak loses his left eye) and 2519 (the ambush at
  Norderingen, the Graf loses an eye and pledges 10,000 crowns for Khazrak's head). *Empire in
  Ruins Companion* ("We Must Do Something", text line about 2164): "The Third Battle of Blackfire
  Pass is fated to happen in 2520 IC, where Count Marius Leitdorf is destined to lose his life ...
  But the skeins of fate or the Characters' actions may change the future. The party may remove
  the threat of Waaagh! Ironjaw altogether or their actions could be the reason that his horde
  invades the Empire in 2520 rather than in the next few years." This is the model for the whole
  design, in a book Dustin owns.
- **The past, with years:** Core "Timeline of the Reikland" (p. 272, from c. -500 IC); Middenheim
  "Timeline of Middenheim"; Up in Arms "Tilea Timeline" (p. 57); the two timelines in Empire in
  Ruins (the Electoral Council; the attack on the Wolfshügel), which belong to that adventure.
- **The End Times, owned as text on the PC** (`J:\warhammer fantasy roleplay\Malus DM\lore\text\`,
  which is `dm-kit/lore/text/` through the link and never in the repo): the five "The Lore"
  volumes (`Warhammer_The_End_Times_Volume_I_Nagash_The_Lore.txt` to
  `..._Volume_V_Archaon_The_Lore.txt`), `Sigmar_s_Blood_The_Lore.txt`, the five End Times novels
  and seven End Times short stories. A count of dated phrases in nine of them found only season
  and year: "late summer 2522" (The Return of Nagash), "late in the year 2522" (Sigmar's Blood),
  autumn 2523 to autumn 2525 (Nagash), spring to autumn 2525 (Glottkin), winter 2524 to winter
  2526 (Khaine), autumn 2523 to autumn 2527 (Thanquol), spring 2526 to autumn 2528 (Archaon),
  "autumn 2527" and "autumn 2528" (The Lord of the End Times). Day-exact dates are rare.
- **Speeds.** Core p. 262, "Travel Times": "Use Movement to determine travel speed in miles per
  hour ... a party can travel the equivalent of 6 hours a day without requiring Endurance Tests."
  The same page's vehicle table gives a barge Movement 8, so 48 miles a day. *Death on the Reik
  Companion*: the riverboat *Emperor Luitpold* averages "45 and 38 miles per day" down and up
  river. The Imperial Semaphore is still being built ("When the network is complete, it is
  estimated that an alarm from anywhere in the Empire will be able to reach Altdorf in less than
  half a day"), so it carries no news in this design.
- **Seasons.** The 2e Core calendar table (text line about 12229) ties the four festival days to
  the sun: Mitterfruhl the spring equinox, Sonnstill the summer solstice, Mittherbst the autumn
  equinox, Mondstille the winter solstice. The build confirms the page and uses this table only
  for where a season begins. No other 2e material is used (decision 1).
- **Not sources.** The two links Dustin posted on 2026-11-20 hold no dates: a Google Doc index
  "WFRP 4e & 5e Additional Rules" and a fan-made updated GM screen. They belong to another thread.

## What exists today (read from the code at main d27349b)

- The campaign stands at 12 Brauzeit 2512 IC. The calendar is Calendaria's "Imperial (Warhammer)".
- `dm-kit/foundry/dm-helper.js` (126 KB, a shared file): game days are whole numbers from the
  active calendar (`dayOf`, `today`, `dateText`, `parseDate`). One day engine, `runDays(j, from,
  to)`, moves the offstage clocks, the wage ledger and the dated accounts, once per day, whoever
  moved the clock. `pass {days, hours, minutes}` moves time and answers with the lines; `tick`
  runs the engine after a hand move. `pass` refuses more than 400 days in one call. Flag
  `world.dmHelperTime` on the "DM Helper" journal holds the last day done.
- `malus-narrator/upkeep.js` calls `tick` on the table GM's window and hands the lines to
  `watch.js`; `dm-kit/panel/watch.py` prints kind `upkeep` first in the DM's digest, never drops
  it, and prints exact duplicates once.
- `status` already asks another module file for one line:
  `globalThis.MalusTravel?.statusLine?.(SPACE)`.
- Region travel (`malus-narrator/travel.js`, `travel-geo.js`): each PC's world position is kept
  in the flags of the "Places you've been" journal of the space. A world point is a pixel of the
  one world sheet; `dm-kit/foundry/world-sheets.json` gives 0.1965 miles per pixel and a `names`
  list of towns with their points (Altdorf to Middenheim is about 280 miles).
- Every helper action works in one space, the campaign's or the test sandbox's, each with its own
  journal ("DM Helper" or "DM Helper (Sandbox)") and its own date (`space.js`).
- Offstage clocks (`offstage`) stay as they are. They are the DM's own plots for one campaign,
  written from an adventure or Dustin's plan. The world timeline is the layer above them.
- The DM guide (`dm-kit/CLAUDE.md`, "Lore library", about line 937) and `dm-kit/lore/INDEX.md`
  and `DIGEST.md` say the End Times books are not canon. Decision 1 lifts that.

## Decisions (Dustin, 2026-11-20; do not re-ask)

Round 1, answered "recc":

1. **Sources and who wins.** Dated passages from the 4e books and modules, the End Times books,
   and the novels. Where they disagree the 4e books win, then the End Times books, then the
   novels. The 2e Storm of Chaos (2521 to 2522) is a different future and stays out. The DM's
   rule that End Times books are not canon is lifted.
2. **Book dates are kept.** Nothing is sped up. The End Times are about ten game years away and
   are reached through downtime skips and later campaigns in the same world.
3. **Vague dates.** For "autumn 2523" code rolls a hidden day inside that season once and keeps
   it. Day-exact dates stay as written.
4. **How the party hears.** News spreads from where it happened at a travel speed, by distance on
   the region maps. When it reaches the party's area the DM gets a quiet line: what people are
   saying, and the truth for GM eyes. The DM lets it out only through NPC talk, Gossip tests and
   what anyone could see. It never steers a PC toward it.
5. **The past is in**, as a lookup by place and year, plus anniversaries on today's date.
6. **Changing the future.** Each event lists what the books say it depends on. When the party
   really removes one, the DM marks it and code cancels what depended on it. Nothing is invented
   to fill the gap, and "power" is never measured, only what the PCs did.
7. **The end is real.** If autumn 2528 arrives with the chain unbroken, the world ends and the
   campaign with it, after years of visible signs.
8. **Hidden.** Nothing of it is shown to any of the three players, Dustin included. No doom meter.
9. **Adventures wait.** Adventures Dustin owns wait for the party as the books intend. Only world
   history moves on without them.

Round 2, answered "recc":

10. **News speed.** 48 miles a day in a straight line on the world sheet (Core p. 262, a barge).
    Things in the sky are seen everywhere the same night. No semaphore.
11. **How far news goes.** Each event has one of five sizes: local (about 50 miles), province,
    the Empire, the Old World, everyone. The size is our judgement from the book's wording and is
    marked as ours. News from far lands reaches the Empire only at the two biggest sizes.
12. **Fair warning nearby.** When an event is about to happen within a day's travel of the party,
    the DM is told three days ahead, with whatever signs the books give. Elsewhere the DM hears
    only after the fact, as news.
13. **Consequences are facts.** An event can put a state on a region for a time (war, plague,
    famine, unrest, occupied, ruined). The DM is told the state when the party is there or
    arrives, and rules prices, disease and encounters from the books it already uses. Code adds
    no price or danger formulas.
14. **Keeping it cheap.** At most three news lines a game day, biggest first, the rest held in a
    list the DM can ask for. A long skip gives one summary of at most twelve lines. The
    start-of-session reading gains one status line and nothing else.
15. **Timeline figures on stage.** A named figure appears only where and when the books place
    them. The DM uses their 4e stat block where an owned book has one; where none exists it uses
    the nearest owned 4e profile with the gear the books describe and tells the table it is a
    stand-in. Novel heroes such as Gotrek and Felix still never come on stage.
16. **Making the data.** Code finds every dated passage. Haiku turns each into a short record in
    our own words with its book and page or line. Opus rechecks everything from 2510 to 2528 and
    every "depends on" link against the source. The first build covers the 4e books, modules and
    End Times books; the 386 novels come later. Dustin does not review the data.
17. **Next campaign.** The world carries over by default, with its date and whatever was changed.
    A separate reset puts it back to the books. A new campaign may pick any start date.
18. **Three builds**, below. Making the data touches no shared file and can start when Dustin's
    usage allows; the engine joins the end of the build queue.

Asked by Dustin after round 2 ("the events are hard code and not ai generated right") and answered
yes: in play no model makes, picks, words or changes an event; the dates, the news and the
cancelling are worked out by code from the one data file. A model is used once, to copy each dated
passage into a record when the file is made (section 2), and the file is then fixed. A build must
keep it so: no step in play may ask a model for an event or for its wording.

Settled by earlier rules, not asked: the engine is generic and holds no setting, place or person
name (those live in the data file); the DM never speaks, acts or chooses for a PC; the DM tells
only what owned books say; a build never deletes from the world; nothing here produces an alert
turn; a time skip is the table's choice, never the DM's.

## Design

### 1. The data file: `dm-kit/foundry/timeline.json`

One file, written in our own words, deployed beside `world-sheets.json` (a new line in
`tools/deploy-map.json`). It is GM material in the same sense as the DM's digests. Book text never
goes in it: `what` is at most 300 characters and `say` at most 160, and no record carries a quoted
passage.

```
{ "about": "...", "version": 1,
  "calendar": { "seasons": { "spring": "Mitterfruhl", "summer": "Sonnstill",
                              "autumn": "Mittherbst", "winter": "Mondstille" } },
  "reach": { "1": 50, "2": 150, "3": 600, "4": 1500, "5": null },          // miles, ours
  "far": { "<far land>": { "gate": "<port on the sheet>", "days": 60 } },   // ours
  "regions": { "<region>": { "at": [wx, wy], "miles": 120 } },              // rough circles, ours
  "pillars": [ { "id": "p-...", "name": "...", "kind": "person|thing|force|place",
                 "stat": { "book": "...", "ref": "p. N" } | null } ],
  "events": [ {
    "id": "e-2519-norderingen",
    "when": { "y": 2519 },               // or {y, m, d} | {y, m} | {y, season, part?} | {y, y2}
    "order": 0,                           // place among events sharing one window, from the book's order
    "where": { "name": "Norderingen", "at": [wx, wy] },   // or {region} | {far} | {sky: true}
    "size": 3,
    "tags": ["battle", "beastmen"],
    "what": "GM truth, one or two sentences.",
    "say": "What common folk say when the news comes.",
    "signs": "What could be seen beforehand, only where the book gives it.",
    "needs": ["e-2518-esterweld", "p-khazrak"],   // every one must hold
    "any": [],                                    // at least one must hold, when not empty
    "ends": ["p-..."],                            // pillars this event removes, by the book
    "state": { "tag": "war", "region": "...", "days": 90 },
    "end": false,                                 // true on the one record that ends the world
    "adventure": null,                            // a book title: the event waits for the party
    "src": [ { "book": "Middenheim: City of the White Wolf", "ref": "p. 157", "tier": 1 } ],
    "also": [ { "when": {...}, "book": "...", "ref": "...", "tier": 3 } ]
  } ] }
```

Rules for the data:

- `tier` is 1 for 4e books and modules, 2 for End Times books, 3 for other novels, 4 for the
  Lexicanum fan wiki's timeline (https://whfb.lexicanum.com/wiki/Timeline). Where two sources
  date one event differently, `when` is the higher tier's and the other goes in `also`.
- The wiki only fills gaps (Dustin, 2026-11-21, card answer "Also fill gaps from it"): an event
  the owned books lack is added from it, written in our own words, ranked below every book; an
  event a book already has, or dates differently, keeps the book's record and the wiki adds
  nothing; the Storm of Chaos stays out. This is the one exception to "only the books he owns",
  and it covers the timeline data only. The wiki's text never enters the repo: the copy check ran
  in the browser against the page itself.
- `size`, `reach`, `far`, `regions` and `say` are ours, never the book's, and `about` says so.
- A record whose source is the plot of an adventure Dustin owns carries `adventure` and is left
  out of the plan (decision 9). The Middenheim "Future Events" entries and the Black Fire Pass
  passage have real years and need no party, so they are world events.
- Anything from 2521 to 2522 that describes the Storm of Chaos (Archaon's host reaching
  Middenheim in 2522) is left out (decision 1). This matters for the novels in Build 3.
- A `stat` is filled only from an owned 4e book or module.

### 2. Making the data (decision 16)

1. **Find.** New `tools/timeline/find-dates.py`: reads text files and writes one line per dated
   passage to a candidates file: file, line number, the date as written, a first reading of it,
   and up to 900 characters around it. Patterns: a year with "IC"; "c." years; year ranges;
   season, month or festival with a year; "early", "mid" and "late"; day and month; and the dated
   headings of the End Times volumes. The candidates file is book text. It stays out of the repo
   and out of `/mnt/project-files/`: Build 1 stages the source files into its own session (the 19
   rulebook texts are already in `/mnt/project-files/wfrp-library/text/`; the eight
   `books/foundry_*.txt` module texts and the End Times files come from the PC folder
   `J:\warhammer fantasy roleplay`, which is approved for reading) and works on the copies there.
2. **Count first.** The build reports the number of candidates per source before any model pass.
   Expect one to three thousand for Build 1. Over six thousand, drop adventure plot sections
   first and say so.
3. **Records.** Haiku workers (the Agent tool with the Haiku model, batches of about 25
   candidates) turn each candidate into a record, or mark it "not an event". Dustin's answer to
   decision 16 is the go-ahead for these workers. Each worker is told: our own words, no quoting,
   the length limits, the source reference, and never to add a fact the passage does not state.
4. **Merge.** Code groups records that share a year and proper names; a Haiku pass merges each
   group into one record with all its sources.
5. **Recheck.** The Opus build thread rechecks every record from 2510 to 2528, every record with
   `needs`, `ends`, `state` or `end`, and a random 40 of the rest, each against its source lines.
   More than two wrong in the 40 means that source is done again.
6. **Lint.** `node tools/timeline/lint.mjs` (also run by `node --test`): the schema; unique ids;
   every date reads; every record has a source with book and reference; `needs`, `any` and `ends`
   point at things that exist; no loops; nothing is dated before a thing it needs; every `where`
   is a point on the sheet, a region, a far land or the sky; the length limits.
7. **Report without spoilers.** The build's reply gives counts only (by source, by century, how
   many fall in 2512 to 2528), never the content.

Build 2 adds a second pass over the End Times volumes, because the chain needs the steps between
the dated headings. Code cuts each volume into its sections. Haiku writes each section's events
in the book's order with what each one depends on. Each event takes the season and year of the
heading above it and its `order` from its place in the text. Opus settles the pillars and the
`needs` links for the spine (expect 60 to 120 events) and checks each link against the source.
The Black Fire Pass and Khazrak entries get their pillars the same way.

### 3. The engine: new `malus-narrator/world-engine.js` (pure code)

No Foundry call, so it runs in the browser and under `node --test`, like `travel-geo.js`. It is
given the data, a world state and a small calendar adapter (day number of a year, month and day;
the day of a named festival in a year; the length of a year).

- **Windows.** Each `when` becomes a first and last day. A season runs from its festival day to
  the day before the next season's. Winter of year Y is the winter that begins in Y, unless the
  record says `part: "start of year"`. "early", "mid" and "late" are the thirds of the window. A
  year alone is the whole year. A range starts in its first year.
- **The hidden day** (decision 3). The world state holds one random seed, made when the world
  starts. An event's day is its window's first day plus a number worked out from the seed and the
  event's id. Events sharing a window keep the book's `order`. An event never falls on or before
  a thing it needs: it moves to the day after. Nothing lists rolled days to the DM in advance.
- **The plan** (decision 6). Go through the events in day order. An event happens when it is not
  averted, every `needs` holds and, where `any` is not empty, one of them holds. An event holds
  when it happens; a pillar holds until an event that happens `ends` it or the world state says
  it is gone. A delay of D days moves an event and everything that needs it, directly or through
  others, by D days. Events before the day the world started are taken as having happened by the
  book. Events already in the past of a running world are never undone.
- **News** (decisions 4, 10, 11, 14). Word of an event that happened on day d has travelled
  `48 × (today − d)` miles, up to its size's reach. The party hears when its spot is inside. A sky
  event is heard at once. A far-land event starts from its gate port after its sea days, and only
  at sizes 4 and 5. Each day gives at most three new lines, biggest first, then nearest; the rest
  wait in the held list. A stretch of more than seven days gives one summary of at most twelve
  lines and says how many more are held.
- **Coming** (decision 12). An event planned within three days and within 48 miles of the party
  gives one line, once: when, where, what, and the book's signs. An event that happens where the
  party stands gives a "today, here" line.
- **Anniversaries** (decision 5). A day-exact past event of size 3 or more, or within 50 miles,
  gives "On this day in <year>" on its date: at most one a day, last in the day's three.
- **States** (decision 13, Build 2). While an event's `state` runs and the party's spot is in its
  region, the status line and the arrival answer name it.
- **The end** (decision 7, Build 2). When the `end` record happens, the engine gives one line
  that says so, sets `ended` in the world state, and from then on `status` says the world ended
  on that date. Code deletes nothing and stops nothing; what the table does next is Dustin's.

The party's spot is the place of the largest group of PCs in the travel state
(`MalusTravel`). With no travel state the helper says once that news needs the party's place.

### 4. In Foundry: new `malus-narrator/world.js`, and the DM Helper

`world.js` loads `timeline.json` once, builds the calendar adapter from Calendaria, and exposes
`globalThis.MalusWorld` with `days(space, from, to)`, `statusLine(space)` and `act(space, args)`.
The world state is flag `world.dmHelperWorld` on that space's helper journal: seed, start day,
averted, gone, delayed, heard, told, warned, ended, data version. The sandbox has its own.

`dm-helper.js` changes are small and are the only edits to a shared file besides the guide:

- `runDays` also calls `MalusWorld.days` (and no longer returns early when only the world has
  work), so `pass`, `tick` and a hand move of the calendar all bring world lines the same way and
  each day is done once. A hand jump of more than 400 days still skips clocks and wages, but the
  world catches up, as a summary.
- `status` gains the line from `MalusWorld.statusLine`: the count of news here not yet heard, and
  from Build 2 the state of this place.
- New action `world`, passed to `MalusWorld.act`:
  - `{op: "news", at?}`: what is known at the party's spot or a named place from the last 90
    days, at most eight lines, with which the party has heard.
  - `{op: "heard", ids}`: the party has now heard these.
  - `{op: "history", place?, year?, about?, max?}`: the past by place (within 30 miles, wider if
    nothing is found), by year or range, or by a word; at most eight lines, each with its source.
  - `{op: "about", id}`: one record in full for the DM: what, what it needs, its source.
  - Build 2: `{op: "gone", what, why}` (a pillar the party removed in play), `{op: "avert", id,
    why}`, `{op: "delay", id, days, why}`, `{op: "restore", what}`. Each answers with what no
    longer happens or moves, for GM eyes, and is kept in the world state with its reason and day.
    `{op: "who", name}`: where the books place a figure around today, at the book's precision.
    `{op: "newparty"}` clears heard, told and warned; `{op: "reset", confirm: "back to the
    books"}` starts the world state again (decision 17).
  - `{op: "test", ...}` for the checks: add a made-up event to the sandbox's state only.
- Line shapes, each at most 240 characters:
  `World news (e-2519-norderingen, 9 days old, from 140 miles north): People say: "<say>" GM
  truth: <what> [<book> <ref>]`, `World, coming in 2 days, 12 miles north-east at <place>:
  <what> Signs: <signs>`, `World, today, here: <what>`, `On this day in 2302: <what>`.

### 5. What the DM is told (`dm-kit/CLAUDE.md`, generic, for a Sonnet-class reader)

A short section, "The world moves on", and three small edits. Keep Rule Zero and every standing
rule word for word.

- The timeline decides what has happened in the world. Ask `world`; never tell the future, or a
  date, from your own memory of the novels. Replace the "End Times novels are not canon here"
  line with this, and fix the same note in `dm-kit/lore/INDEX.md` and `DIGEST.md`.
- A news line is what people around here are now saying. Bring it out when a PC Gossips or asks
  for news, when an NPC would naturally talk of it, or when anyone could see it. Never aim it at
  a PC, never suggest they act on it, and never say the GM truth unless they find it out in play.
  Then `world {op: "heard"}` and note it in the log as you do for anything the party learns.
- On arrival somewhere new, `world {op: "history", place}` gives what happened there. What a PC
  knows of it is a Lore test of their player's choosing, as the rules already say.
- A "coming" line is for showing the book's signs in the scene, nothing more.
- Build 2: when the party's own actions in play have really removed something an event needs,
  mark it. Do not mark what they only talked about. Nothing replaces a cancelled event: play what
  follows as ordinary story. A region's state is a fact to rule from with the books you use. A
  figure of the timeline appears only where and when `world {op: "who"}` puts them, with the stat
  rule of decision 15. If the world ends, say so plainly and stop.
- "Calendar and time": `pass` now also brings world lines. "Before each session": `status` shows
  the world line. The new-campaign list gains: the world carries over; `newparty`; `reset` only
  on Dustin's word.

### 6. The sandbox and the checker

The sandbox's helper journal holds its own world state, and the sandbox reset clears it. The test
card gains two lines (news arrives after a day passes; the past of a place). "Check Malus" gains
one line: the timeline loaded and how many events it holds.

## Builds

- **Build 1: the data and the engine.** Data half: `find-dates.py`, the model passes, the lint,
  `timeline.json` with dated events from the 4e books, the modules and the End Times books, no
  links yet. Engine half: `world-engine.js`, `world.js`, the helper's `runDays`, `status` and
  `world` (news, heard, history, about, test), coming and anniversary lines, the guide section,
  the lore notes, `CONTEXT.md`, the sandbox lines and the checker line. The data half touches no
  shared file and can start first; the engine half takes its turn in the build queue.
- **Build 2: the chain.** The section pass over the End Times volumes; pillars, `needs`, `ends`,
  `state`, `end`; the plan with gone, avert, delay and restore; region states; figures and `who`;
  the end; `newparty` and `reset`.
- **After Build 2: the branching timeline** (#45, `project-files/briefs/branching-timeline.md`,
  Dustin 2026-11-26): softer links between events, with a chance to carry, on top of the chain. Built, PC step
  PASSED 2026-12-23.
- **Build 3: the long tail.** The 386 novels (dated passages only, tier 3, found by running
  `find-dates.py` on the PC or on staged copies), and newssheet handouts once the handouts
  builds are in.

## Usage

Nothing in play calls a model. The DM's input grows by one status line a session and by at most
three lines of about sixty tokens on a game day when news arrives; a quiet day adds nothing. The
only model work is making the data, once per build, and its size is reported before it is spent.

## Meets other designs

- **Offstage clocks** stay the DM's tool for one campaign's plots. A clock's `source` may name a
  timeline event. The timeline never writes or moves a clock.
- **Campaign memory (#3, #8).** The world line arrives inside `status`, which already has its
  share of the 60 KB reading. The world state is not part of the reading. What the party heard
  is written into the log by the DM, as today.
- **Region travel** gives the party's spot and the distances. The DM may pin a place the party
  has now heard of, as it already can.
- **Session opening** tells the party's own story; world news appears there only if they heard it.
- **Fights** follow the standing fight rule; decision 15 only says where a figure's numbers come
  from.
- **Fresh conversations**: the handover needs nothing new; `status` carries the world line.
- **Handouts**: newssheets come from `world {op: "sheet"}` (Build 3): a broadsheet handout printing only what
  people say, handed over by the DM as any other paper.

## Out of scope

Speeding the dates up. Any doom meter or other display for players. The 2e books and the Storm of
Chaos. Made-up events, replacements for cancelled events, and false rumours made by code. Price,
disease or encounter formulas. Rules for mass battles. Adventures playing out offstage. The
semaphore. Dustin reviewing the data. A second data file for another setting (the engine would
take one, but none is made).

## Touches

New: `tools/timeline/find-dates.py`, `tools/timeline/lint.mjs`,
`tools/test/world-engine.test.mjs`, a small test for `find-dates.py` on made-up text,
`dm-kit/foundry/timeline.json`, `malus-narrator/world-engine.js`, `malus-narrator/world.js`,
`dm-kit/build-test/world-timeline/` for the PC step. Changed: `tools/deploy-map.json`,
`malus-narrator/narrator.js` (one import), `dm-kit/foundry/dm-helper.js` (shared),
`dm-kit/CLAUDE.md` (shared), `dm-kit/lore/INDEX.md`, `dm-kit/lore/DIGEST.md`, `CONTEXT.md`,
`dm-kit/foundry/sandbox.js` and the test card (shared with the sandbox), the Check Malus config.
Not changed: `watch.py`, `watch.js`, `upkeep.js`, `bridge.py`, the Scene Maker.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with new tests for the windows
(each season, winter across the year's end, the thirds), the seeded day (the same seed gives the
same day, the book's order is kept, nothing before what it needs), news (Altdorf to Middenheim
takes six days at 48 miles a day, reach stops it, three a day and the rest held, the twelve-line
summary), anniversaries, history by place and by year, and from Build 2 the plan (gone and avert
cancel what depends on them, restore brings it back, a delay moves the chain, the end comes once).
The lint passes on `timeline.json`. `node --check` on each changed script.

In the PC step (`docs/agents/pc-step.md`; Foundry open, no player in the game), in the sandbox:

1. Deploy. `world {op: "history", place: "Altdorf"}` answers with entries that name Core p. 272.
2. Add a made-up test event one day ahead and 20 miles away: a "coming" line appears in `pass`;
   after the day passes a news line appears once, and not again in the digest.
3. Move a PC's token 200 miles off: a second test event's news arrives five days after it happens.
4. Move the calendar by hand: the line reaches the digest once.
5. `status` shows the world line. `world {op: "heard"}` takes the item off the unheard count.
6. Ask the sandbox DM one real question, "what's the news here?": it uses `world`, speaks only
   the "people say" part, and tells nothing dated in the future.
7. The campaign's helper journal flags are the same before and after.
8. Build 2: mark a test pillar gone and see its events leave the plan; restore it; run a sandbox
   copy forward to the test end record and see the end line once.

A build is finished when its PC step has passed, it is pushed, and the reply says what was
checked (workflow rule 5).
