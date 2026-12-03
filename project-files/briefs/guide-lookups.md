# Brief: the guide's rarely needed sections become look-up pages

Status: DRAFT. Dustin chose "Move rare sections to look-ups" on a card on 2026-12-03 (10:02 UTC); round 1 of
six questions was put to him the same hour and is NOT answered yet. The decisions below are the recommended
answers; this line changes when he answers.
Spec issue: not opened yet.
Thread: "Stop the DM reading irrelevant adventures" (design, Fable, 2026-12-03).
Asked by Dustin 2026-12-03: "when the dm loads up does it read every single adventure", "it shouldnt be reading
stuff thats irrelevant", "have it not do that". Build: an Opus cloud thread at medium effort, then the PC step.

## Goal

The DM's guide (`dm-kit/CLAUDE.md`) holds what matters on every turn. How-to that is needed only now and then
lives in look-up pages, and a page reaches the DM at the moment it is needed: handed over by code where code
can tell the moment, opened by the DM from a short list otherwise. No rule of the game and no rule of
Dustin's changes; only where the words live.

Target: the guide at or under 150 KB (it is 204 KB), a conversation's start about a sixth smaller.

## Why

Measured in this thread from `panel\logs\usage.jsonl` (20 Nov to 2 Dec 2026, sandbox conversations):

- The DM reads no adventure at start. What it reads on every request is the guide, whole.
- A conversation's start was 88K tokens on 20 Nov (guide 132 KB) and 112K on 30 Nov (guide 198 KB). About 16K
  of a start is shared between conversations (Claude Code's own instructions and built-in tools); the Foundry
  tools are deferred, so the tool list is not the large part. The guide is an estimated 70K tokens, about 60%.
- A start costs $0.32 to $0.47 at API prices, nearly all of it writing the guide to the cache, and a long night
  starts several conversations. The median DM request in those two weeks was 104K tokens, so the guide is
  about two thirds of a typical request.
- The guide doubled in two weeks (102 KB on 19 Nov, when Dustin said no to slimming it; 204 KB on 3 Dec),
  because every build adds its how-to to it.

## The cost rule the design follows

- A section in the guide costs its size on every request, at the cached price.
- A page the DM opens itself costs one extra request, which re-reads the whole conversation, and the page then
  stays in that conversation until the next fresh one. Opened early in a conversation that is dearer than
  having left the section in the guide.
- A page handed over by code on a prompt the DM was getting anyway costs no extra request.

So a section moves only when most conversations never need it, and code hands a page over wherever it can.

## Decisions

0. **The rarely needed sections move to look-ups** (Dustin, 2026-12-03, card). This replaces his 2026-11-19
   "no" to slimming the guide.
1. **What moves** (recommended, not answered): how-to the DM needs less than once in most hours of play. The
   table under "What moves" lists it: about 57 KB.
2. **What never moves** (recommended, not answered): Rule Zero, how the DM talks, every rule of the game,
   rolls, fights, NPCs, whispers, and the campaign's own section.
3. **How a page reaches the DM** (recommended, not answered): code hands it over at the moment it is needed
   wherever code can tell; the DM opens the rest from a "when this happens, open that" list in the guide.
4. **The proof** (recommended, not answered): about twelve sandbox situations that each need a moved page, run
   once on the new guide, checking the page reached the DM and the DM did the right thing.
5. **Keeping it from growing back** (recommended, not answered): a cloud test fails when the guide passes
   150 KB, so a new build puts its how-to in a page and one line in the guide.
6. **Place in the queue** (recommended, not answered): next after adventure loader Build 2.

Decided earlier, kept: the DM never speaks, acts, thinks or chooses for a player character; owned books only;
the sandbox follows the same guide as the campaign so a test shows the real thing; DM tools are generic; the
fight desk and the roll desk keep their own short guides, cut by code from this one.

## The design

### Pages

- A page is a Markdown file in `dm-kit/guide/<slug>.md`, 10 KB at most, about one subject. Its first line
  says when it applies. Its text is the guide's own text, moved, not rewritten. The eight files in
  `dm-kit/procedures/` are already pages of this kind and stay where they are.
- `dm-kit/guide/pages.json` lists every page, the procedures too: `slug`, `file`, `when` (the words for the
  guide's list) and `hand` (the moments code hands it over, may be empty).
- Each moved section leaves a stub in the guide under its old heading: one to three lines that say what the
  subject is, when to open the page, and any line that binds on every turn (for papers: never read a paper's
  words out in open narration). The stub is what keeps the DM from acting on a half-remembered rule.
- The guide's "Procedures: read the file first" table becomes "Look-ups: read the page first" and lists every
  page from `pages.json`. A cloud test keeps the table and the file in step.

### Hand-over by code

A new module `dm-kit/panel/pages.py`, in the manner of `adventures.py` and `npc_cards.py`: pure code, its own
unit tests, one object per DM conversation that remembers what it has handed.

- A page is handed once a conversation, and again only when its file changed. One page in full per prompt
  (the others named by path), under a header that says it is the DM's alone.
- Moments, each one something the bridge already knows today. Build 1 uses only these:
  - a session's first prompt (the bridge's own test for it, as for the table's state): the session-start page;
  - the handover prompt and the fresh-conversation start-up prompt: their instructions ride on the prompt
    itself, which code already writes, so that guide section shrinks to two lines and needs no page;
  - a token dropped on a travel map (the digest's travel line): the travel-map page;
  - a light burning low or out (the lights alert): the lights page;
  - payday the day before and on the day (the DM Helper's line): the hirelings and wages page.
- No matching on words in a player's line in Build 1. Where the proof run shows the DM missing a page that
  only words could have told, a `words` trigger for that page is the fix, and it is added then.
- Campaign and sandbox alike. A switch `"guide_pages"` in `watch-config.json` turns the hand-over off; the
  DM's list still works.
- The fight desk and the roll desk are not handed pages.

### Measuring

- `usage.jsonl` gains, on a DM turn's line, `pages_handed` (slugs code put on the prompt) and `pages_read`
  (pages the DM opened itself: the Read calls whose path is a page's file).
- `usage_report.py` prints, per night, each page's count and the start size of each conversation.
- The rule for moving a page back: a page handed or read in more than half of the conversations over two weeks
  of real play costs more out than in. The report names such pages; moving one back is a small fix with
  Dustin's word.

### The desks

The fight desk and the roll desk cut their guides from `dm-kit/CLAUDE.md` by the start of a line
(`panel\fight-config.json`, `panel\roll-config.json`, 35 and 14 lines). None of those lines moves. Their
builds (`fight_build`, the roll desk's `system_text`) must still report nothing missing, and Check Malus's
two checks of them must stay green.

## What moves

Sizes are from the guide of 2026-12-03 and approximate. "Stays" is the stub plus anything named.

| Guide section | Moves to | Reaches the DM | Stays in the guide |
| --- | --- | --- | --- |
| Before each session (2.7 KB) | `guide/session-start.md` | handed on a session's first prompt | the heading and one line |
| After each session (3.4 KB), Session recaps (2.8 KB) | `guide/session-end.md` | the list ("the players say they are stopping") | one line: close at the table first, then open the page |
| Fresh conversations in one night (1.3 KB) | the two prompts themselves | on the prompt | two lines: neither is answered to the table |
| Party size and hirelings: hirelings, wages, waiting to be found (5.8 KB) | `guide/hirelings.md` | the list ("a player wants to hire, a hireling is with the party"); handed at payday | party size, and all of "Fights" |
| Places on the fly: openings to the sky, rebuild a map, miles between towns, the journey and town paragraphs, prep marks (about 8 KB) | `guide/maps-extras.md`, `guide/travel-maps.md` | the list; travel maps handed on a travel-map drop | squares, the action table, order of choice, who goes on a map, words and map agree |
| DM Helper: eyes on the table, the travel-map part (5.1 KB) | `guide/travel-maps.md` | handed on a travel-map drop | status, alerts, watches |
| DM Helper: let code do the dice, the rarely used rows (about 4 KB) | `guide/helper-actions.md` | the list ("trade, downtime, a journey's stages, a hireling's dice") | the rows used in most sessions |
| Rules sources: the premium modules paragraph (4.0 KB) | `digests/library-index.md` already says it; what it lacks moves there | "Read it before choosing material", as now | the optional rules that are ON, the not-owned warnings (Power Behind the Throne, Enemy Within 2 to 4) |
| Player handouts: making and preparing papers, languages, the status file (about 5 KB) | `guide/papers.md` | the list ("a letter, poster or note is found, written or handed over") | never read a paper's words out; the hand-over lines |
| Lights that burn down (about 3.5 KB) | `guide/lights.md` | the list ("somewhere dark"); handed on a light alert | ask each player what they carry; never pick a light for a PC |
| The world moves on (2 KB), Open accounts (1.5 KB), The action log (1.2 KB) | `guide/records.md` | the list | one line each |
| Ambient sound (2.5 KB), YouTube music (6.5 KB), Suno music (1.9 KB) | `guide/music.md` | the list ("a player asks for music, a theme is due, the music is wrong") | the score plays by itself; the character themes (they are the campaign's) |

About 60 KB out, about 3 KB of stubs and list in: about 57 KB, 28% of the guide.

Left in whole on purpose, though large: "Running the table" (20 KB, with "Lines that came in together"),
"Rules: how we resolve things" (17 KB), "Fights" (5 KB), "NPC cards", "Private whispers", "Narrator voice",
"Changes by a line", "The campaign spine", "Running a loaded adventure".

The build may move a line the table does not name, or keep one it names, where reading the text shows the
table wrong. It lists each such choice in its report. It never drops a line.

## Out of scope

- Any change to a rule, a table choice or what the DM does. A sentence is moved or it stays.
- Rewriting the guide for length, or merging sections.
- Scene desks, a shorter tool list, or any other usage cut (`dm-usage-next-cuts.md` in project memory).
- Matching pages on words in a player's line (see "Hand-over by code").
- The fight desk's and the roll desk's cut lists, the rules clerk, the adventure packs.

## What it touches

- `dm-kit/CLAUDE.md` (shared; this build rewrites much of it, so it runs alone: no other build edits the
  guide while it runs, and it starts from the guide as the last build left it).
- New: `dm-kit/guide/*.md`, `dm-kit/guide/pages.json`, `dm-kit/panel/pages.py`, `dm-kit/panel/test_pages.py`,
  `dm-kit/build-test/guide-lookups/`.
- `dm-kit/panel/bridge.py` (shared): the page block in the prompt, the handover and start-up prompts' own
  instructions, `pages_handed` and `pages_read` on the usage line.
- `dm-kit/panel/usage.py`, `usage_report.py`, `watch.py` (the switch), `check_malus.py` (every page in
  `pages.json` exists).
- `dm-kit/digests/library-index.md`, `dm-kit/sandbox/SANDBOX.md` (where it names a moved section),
  `dm-kit/sandbox/tests.md` if it does.
- `tools/test/` or the panel tests: the cap test and the list test.
- The repo `CLAUDE.md`: one line under the cloud checks, that the guide has a cap and how-to goes in a page.
- `CONTEXT.md`: the word "look-up page".

## How to check it worked

In the cloud, before the push:

1. Nothing is lost: a script compares the guide before the build with the new guide plus the pages. Every
   line of the old guide is in the new guide or in exactly one page. Lines that were reworded into a stub are
   listed by the script and read by the build.
2. The cap: the guide is at or under 150 KB and every page at or under 10 KB; the test fails otherwise and its
   message says where how-to goes.
3. The list: every page in `pages.json` exists, is in the guide's table, and every `guide/` path the guide
   names exists.
4. The desks: `fight_build` and the roll desk's build report nothing missing; their tests pass.
5. `pages.py` unit tests: once a conversation, again on a changed file, one in full per prompt, each moment.
6. The whole panel suite and the node tests.

On the PC (`docs/agents/pc-step.md`), nobody in the game:

7. Sync green, deploy clean, the bridge restarted, the panel tests there, Check Malus green.
8. The situations run, `node dm-kit/build-test/guide-lookups/situations.mjs`, on the sandbox DM in a fresh
   conversation: about twelve lines, each needing one moved page (hire a guard; payday; a torch in a cellar; a
   light going out; a letter found; a token dropped on the travel map; a request for music; rebuilding a map;
   "we stop here for tonight"; a debt owed; a trade; a week off). For each: the page was handed or read (the
   usage line), and the reply did the thing the page asks for (a named Do line or helper call, read by code;
   a short Haiku judgement only where code cannot tell). It writes a report and puts the sandbox back.
9. The size: the start of that conversation in `usage.jsonl` against the last start before the build. Report
   both numbers.

The build is finished when 1 to 9 have a written result, the push is on `main`, and the reply to Dustin gives
the guide's size before and after and the start's size before and after.

## Choices of mine, his to overrule

- The folder name `dm-kit/guide/` and one `pages.json` for pages and procedures alike.
- One page in full per prompt, 10 KB a page.
- No word matching in Build 1.
- The move-back rule (more than half of two weeks' conversations).
- The premium modules paragraph goes into the library index, not a new page.
- 150 KB as the cap: about what the table leaves, with a little room.
