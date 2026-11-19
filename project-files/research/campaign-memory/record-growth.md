# How fast the DM's records grow

Research for ticket #7 (map: issue #3, "Make the DM's memory last a long campaign").
Written 2026-11-19 from the repo at commit `4c7c505`. Nothing outside the repo was used.

## Answer

- **Today** the start-of-session reading is about 37 KB of records (about 9,000 tokens) plus the DM's
  instructions, 110 KB (about 27,500 tokens): about 37,000 tokens before anyone speaks.
- **Under today's rules it barely grows.** If the DM keeps the campaign log under 300 lines, the
  records come to about 56 KB (about 14,000 tokens) at session 10 and stay there at 50 and 100: about
  41,500 tokens with the instructions. Everything read in full or handed over has a cap: the log's
  300 lines, the scribe's 300-word block, three 600-character card summaries, 40 card names.
- **So the design pays in lost detail, not in tokens.** The log's cap leaves about 125 lines for all
  history. A session writes about 19 lines; the cap allows about 12 per session at session 10, 2.5 at
  50 and 1.25 at 100. No rule says where the condensed detail goes.
- **The cap cannot be met by condensing sessions alone** from about session 28 to 42: the XP ledger,
  the rulings and improvised facts, places and plot threads have no rule for retiring lines.
- **If the DM does not hold the cap**, the log is about 30 / 98 / 183 KB at sessions 10 / 50 / 100 and
  the records read at the start come to about 15,000 / 32,000 / 54,000 tokens. The GM-only plan has
  no growth rule at all: if each new adventure's plan is appended, add up to 24,000 tokens at 100.
- **What breaks first, in order:** the log's first condensing (about session 7 to 10), which also
  breaks the recap's "Session N" count; the scribe's "Earlier" paragraph (session 10); the card name
  list, cut alphabetically at the 41st card (about session 14); then the lists read after every
  session (`offstage list`, `accounts list`), which have no cap.
- **What grows without limit is only searched:** cards (about 430 KB at 100), scribe notes (about
  1 MB) and the action log (about 12 MB).
- Sizes today and the caps in code are measured. Every per-session figure is an estimate: no
  session has been played yet (`dm-kit/campaign-log.md:84-85`, the Session log is empty).

## What was assumed, and how the figures were made

- One session a week, about 3 hours, three players, a mix of fight, talk, travel and investigation.
  One campaign all the way through: no "new campaign" reset (which archives the cards and clears
  accounts and clocks).
- About 4 characters per token. KB means 1,000 characters. The files are almost pure ASCII, so
  bytes and characters are the same within 0.3%.
- About 80 DM replies a session at 80 to 150 words each, the length the guide asks for
  (`dm-kit/CLAUDE.md:53-56`), plus what the players type and roll: about 65 KB of transcript.
- About 3 new NPC cards a session and about 9 one-line updates to old cards; 4 new account entries a
  session, 3 closed, one in ten never closed; one new offstage clock every 3 sessions; one new
  adventure plan about every 15 sessions; a recap of about 250 words.
- The DM's files stay hard-wrapped at about 90 characters a line, as they are today.

**Measured** (marked M below): file sizes with `wc`; caps and constants read from the code; the
scribe's archive cycle and the card block's size, by running `scribe.py` and `npc_cards.py` on made-up
entries; the sandbox's sample cards, clocks and accounts; one live-test figure from
`project-files/builds/local-model/model-trial-results.md`.
**Estimated** (marked E): everything "per session" and every size at session 10, 50 and 100. The repo
holds no played session, no scribe notes and no action log (logs stay out of the repo).

## The table

"Read in full" means it is part of the start-of-session reading. Sizes at 10 / 50 / 100 are what
exists, then what the DM reads of it.

| Record | How the DM gets it | Size today | Added per session | At 10 / 50 / 100 | Where it loses or overflows |
| --- | --- | --- | --- | --- | --- |
| **DM instructions** `dm-kit/CLAUDE.md` (out of this map's scope) | Loaded into every conversation by Claude Code | 110.1 KB, 1,251 lines, about 27,500 tokens (M) | Nothing per session. It grows with builds: 51 KB on 2026-11-17, 110 KB two days later | 27,500 tokens each time, if no build adds to it | The largest single item at every stage. Dustin has said no to slimming it (`project-memory/MEMORY.md:46`) |
| **Campaign log** `dm-kit/campaign-log.md` | Read in full (step 1); "Next up" read again (step 6) | 5.9 KB, 100 lines, about 1,500 tokens (M). It is an empty skeleton | The fixed part fills to about 12.5 KB, 175 lines, in the first session or two. Then about 1.7 KB, 19 lines, a session (E) | Cap kept: about 24 KB, 6,000 tokens, flat from about session 7 to 10. Cap not kept: 30 / 98 / 183 KB, about 7,400 / 24,400 / 45,600 tokens (E) | **Loses first and most.** History gets about 12 / 2.5 / 1.25 lines a session. No archive rule. Recap numbering breaks |
| **GM-only plan** `dm-kit/campaign-arc.md` | Read in full (step 1) | 16.1 KB, 216 lines, about 4,000 tokens (M) | Nothing: no rule writes to it | 16 KB at 10. At 50 / 100: 16 KB if each new plan replaces the last; about 48 / 112 KB, 12,000 / 28,000 tokens, if appended (E) | No rule for a second adventure, for retiring a finished one, or for marking what play has overtaken |
| **NPC cards** `dm-kit/npcs/` | Handed over by the bridge: a summary of at most 600 characters, at most 3 a prompt; a new conversation's first prompt lists at most 40 names. Full card read on demand; `npcs/` grepped by place | 1 card, 0.6 KB (M). Sandbox samples: 0.9 to 1.2 KB a card, 375 to 430 characters a summary (M) | About 3 cards (3.3 KB) and about 1 KB of new lines on old cards (E) | About 30 / 150 / 300 cards, 43 / 215 / 430 KB (E). First-prompt block: 1.5 KB at 3 cards, 2.0 KB from 41 cards on, about 500 tokens (M) | Name list cut alphabetically at the 41st card, about session 14. The summary leaves out Secrets and Promises. Cards have no size rule |
| **Open accounts** (flag `world.dmHelperAccounts` on the "DM Helper" journal) | `status` at the start shows at most 5 lines. `accounts list` is read after every session and for each recap; `accounts due` before a rest or journey | None in the campaign. Sandbox samples: 170 to 180 characters an entry (M) | About 4 added, 3 closed (E) | Open, which is what `list` prints: about 12 / 35 / 60 entries, 1.8 / 5 / 9 KB, 450 / 1,300 / 2,300 tokens. Stored, never pruned: 40 / 200 / 400 entries, 12 / 60 / 120 KB (E) | Closed entries cannot be listed 30 game days after closing. `list` has no cap |
| **Offstage clocks** (flag `world.dmHelperClocks`, same journal) | `status` shows one line, at most 6 running clocks by name. `offstage list` is read after every session and prints every clock, finished ones too | None in the campaign. Sandbox samples: 410 to 570 characters a clock (M) | One clock every 3 sessions (E) | About 4 / 17 / 34 clocks; `offstage list` about 2 / 8.5 / 17 KB, 500 / 2,100 / 4,300 tokens (E) | No rule to remove a finished clock. `status` shows ", ..." after 6 |
| **Session recaps** `dm-kit/handouts/recap-<date>.json` | The DM writes one after each session and opens the newest at the start (`"show": true`) | None (M) | One file, 150 to 300 words, about 1.8 KB (E) | 18 / 90 / 180 KB in the folder; one file, about 450 tokens, read at the start (E) | Never condensed. "Session N" in the title is counted from the log, so it goes wrong once the log is condensed |
| **"People you've met"** journal | Never: it is built for the players from the cards | No pages (the one card is `met: false`) | About 3 pages (E) | About 30 / 150 / 300 pages (E) | No token cost. One page per person for ever, the dead included |
| **Party ledger** journal | Never: built for the players from the open accounts | Empty | Follows the open accounts | About 10 / 30 / 50 lines plus 5 "recently settled" (E) | No token cost. Shows only the 5 newest closed entries |
| **Scribe notes** `panel/scribe/notes/<date>.md` | Tonight's file is read after the session. At the start only if the last write-up was missed | None in the repo | One file: about 80 to 110 bullets, about 10 KB, 2,500 tokens (E) | 100 KB / 500 KB / 1 MB in the folder; one file read at a time (E) | Nothing is lost here: the files are never condensed or deleted. Only the newest is ever pointed at |
| **Story so far** `panel/scribe/story-so-far.md` and the first-prompt block | Handed over: the first prompt of a new conversation carries at most 300 words of it. The file may be opened in step 1 | None in the repo. A live test's block was 2,134 characters (M) | One entry: at most 150 words and 5 loose ends, about 215 words, 1.3 KB | File: at most 2,000 words, about 12.5 KB, 3,100 tokens, holding the newest 5 to 8 sessions (M, simulated). Block: about 2 KB, 500 tokens, at every stage | A session of about 100 bullets becomes 150 words. Sessions older than 5 to 8 weeks share one 150-word "Earlier" paragraph, which the block usually cannot fit |
| **Story archive** `panel/scribe/story-archive.md` | Searched only | None | About 1.5 KB once archiving starts | About 7 / 70 / 146 KB (E, from the simulated cycle) | Nothing lost; nothing reads it unless the DM goes looking |
| **Action log** `Data\malus-log\` | Searched only: the tail of the newest file, or grep | None in the repo | 600 to 1,500 lines, 70 to 180 KB; one file per Foundry load, so several a week (E) | About 1.2 / 6 / 12 MB, hundreds of files (E) | No token cost if the rule is kept. Nothing prunes it. One line can be 700 characters |
| `dm-kit/session-zero.md` | Read at the start only while "Table agreement" is not set, or a new player sits down | 4.5 KB, about 1,100 tokens (M) | Nothing | Not read | Counts today only |
| Pre-session check, `get-world-info`, `get-current-scene`, `status` | Tool answers, steps 2 and 3 | About 10 KB, 2,500 tokens (E: none can be run from the repo) | Nothing: `status` is capped line by line | About 10 KB | Not a growth risk |
| `table-rules.md`, `digests/`, `lore/DIGEST.md`, `procedures/` | On demand. None is in the start-of-session list | 1.8 KB; 179 KB in all; 17.4 KB; 13.7 KB in all (M) | A line in `table-rules.md` per ruling by Dustin | Unchanged | Not a growth risk |

## The start-of-session reading, added up

Records only, then with the 27,500 tokens of instructions. All E except "today".

| | Today | Session 10 | Session 50 | Session 100 |
| --- | --- | --- | --- | --- |
| Log cap kept, one plan at a time | 37 KB, 9,200 | 56 KB, 14,100 | 56 KB, 14,100 | 56 KB, 14,100 |
| Log cap kept, plans appended | | 56 KB, 14,100 | 88 KB, 22,100 | 152 KB, 38,100 |
| Log cap not kept, one plan at a time | | 62 KB, 15,500 | 130 KB, 32,500 | 215 KB, 53,700 |
| Log cap not kept, plans appended | | 62 KB, 15,500 | 162 KB, 40,500 | 311 KB, 77,700 |
| **With the instructions**, best to worst | 36,700 | 41,600 to 43,000 | 41,600 to 68,000 | 41,600 to 105,200 |

What is in the 56 KB: the log 24, the plan 16.1, the first prompt's blocks 4.5 (scribe 2.0, cards 2.0,
clock and digest 0.5), tool answers 10, the newest recap 1.8. Today's 37 KB: the log 5.9, the plan
16.1, `session-zero.md` 4.5, tool answers 10, the card name line 0.1.

A new conversation pays all of it again. The bridge resumes a conversation only within 8 hours
(`dm-kit/panel/bridge.py:119`, `:261`), so every weekly session starts a new one, and so does "New"
in the panel or a crash mid-session (`bridge.py:826-837`).

**After each session** the DM reads more than at the start, and this part does grow (E): tonight's
scribe notes (10 KB), `accounts list` (1.8 / 5 / 9 KB), `offstage list` (2 / 8.5 / 17 KB), the card
README and template (4.4 KB), the handouts README (4.6 KB) and about 8 cards it then edits (12 KB).
That is about 35 / 45 / 57 KB, or 9,000 / 11,000 / 14,000 tokens, at sessions 10 / 50 / 100. The
guide asks for this update "when the players stop, or ~every hour of play" (`dm-kit/CLAUDE.md:377`),
so it can run three times a night, at the end of the longest conversation of the week.

## Notes per record

### DM instructions (out of scope, counted)

- 110,081 bytes, 110,078 characters, 1,251 lines (M). The bridge starts `claude -p` in the DM folder
  (`dm-kit/panel/bridge.py:386-398`), so Claude Code loads it whole, plus four lines the bridge
  appends (`bridge.py:111-114`).
- It grows by builds, not sessions: 51 KB on 2026-11-17 (`project-files/briefs/dm-gm-craft.md:72`),
  72 KB (`project-files/briefs/dm-table-extras.md:30`), 102 KB (`project-memory/MEMORY.md:46`), 110 KB
  now. Any build that comes out of this map will add to it.
- Not counted anywhere here: Claude Code's own system prompt and the Foundry tools' definitions.
  They cannot be measured from the repo.

### Campaign log

- Read in full before every session; "They are your memory; you remember nothing else"
  (`dm-kit/CLAUDE.md:343-344`). "Next up" is read again in step 6 (`:367`).
- The write rule is one sentence: update Current Situation, cards, plot threads, loot, the XP
  ledger, one paragraph in the Session Log, "Stars and wishes", provisional rulings and fresh "Next
  up" prep; "Keep the file under ~300 lines by condensing old sessions" (`dm-kit/CLAUDE.md:393-400`).
- Today's 100 lines are section headings and empty lists (`dm-kit/campaign-log.md:1-100`). The
  longest line is 508 characters; the average is 58.
- The fixed part, once filled (E): about 175 lines. "Next up" alone is about 65 to 70 lines when it
  holds what the guide asks for: the players' plans, likely scenes with 2 or 3 complications and
  the hirelings in each, about ten secrets, three clues per conclusion, what each likely NPC knows,
  spare names, the clocks by name (`dm-kit/CLAUDE.md:269-311`).
- A session adds (E): the paragraph, about 120 words, 8 lines; one XP ledger row; three lines of
  stars and wishes; about two rulings or improvised facts; about one place; about one plot thread
  net. About 19 lines, 1.7 KB.
- So the file reaches 300 lines at about session 7 (range 7 to 10), and from then on every session
  has to remove as many lines as it adds.
- **What the cap costs.** 300 lines less the fixed 175 leaves 125 for history. Spread over the
  sessions played that is 12.5 lines each at session 10, 2.5 at 50 and 1.25 at 100, against 19
  written. At 50 the log can hold about 13% of what was written into it; at 100 about 7%.
- **Condensing sessions is not enough.** The rule names only "old sessions". The XP ledger (a row a
  session), "Rulings and improvised facts" (kept "so the same question gets the same answer",
  `dm-kit/CLAUDE.md:179-182`), Places and Open plot threads have no rule for dropping a line. At
  about 4.5 such lines a session they fill the 125 lines by about session 28 with every session
  paragraph deleted; the XP ledger and rulings alone do it by about session 42.
- **Where the detail goes: nowhere the DM can reach.** There is no archive file and no rule to
  make one. Git keeps every old version, but the DM never sees git (root `CLAUDE.md`, "The DM and
  the rules clerk never see git"). What survives of an old session is its recap (player-safe, so
  no secrets), the scribe's notes and archive (a memory aid, not canon) and the action log.
- **The cap is in lines, not characters.** A paragraph written as one long line counts as one.
  Today's file already has lines of 250 to 500 characters (`dm-kit/campaign-log.md:24-26`, `:61`).
  A DM under pressure to stay below 300 can keep the rule and still triple the tokens.
- **Rules that read the Session log stop working once it is condensed.** The recap's title is
  "Session N", "where N is the number of entries in the campaign log's Session log"
  (`dm-kit/CLAUDE.md:808-810`): after sessions 1 to 20 are merged into one entry, session 30's
  recap is "Session 11". "After three sessions of one kind in the Session log"
  (`dm-kit/CLAUDE.md:314-316`) needs the newest three kept whole.
- If the cap is not kept (E): 365 / 1,125 / 2,075 lines at sessions 10 / 50 / 100. See the open
  point on the Read tool's limits.

### GM-only plan (campaign arc)

- Read in full before every session (`dm-kit/CLAUDE.md:343`). 16,089 characters, 216 lines (M).
- No rule in the guide writes to it. The after-session update does not name it
  (`dm-kit/CLAUDE.md:393-400`); the guide only says never to reveal it (`:223-226`).
- It is one adventure's plan: the truth, seven NPCs, a clue web, the six-step Hunt, with "Tonight:
  Night of Blood as act one" (`dm-kit/campaign-arc.md:63-198`). A hundred sessions is several
  adventures. Whether a new plan replaces this one, is appended, or lives in a second file is not
  decided anywhere. Appended at one plan per 15 sessions (E) it is the largest growing item in the
  start-of-session reading by session 100.
- The plan does not record what play has changed. An exposed villain or a spent clue stays in it as
  written; only the log says otherwise, and the log is the record that is being condensed.

### NPC cards

- How the DM gets them: the bridge puts a summary of each card named in a prompt after the digest,
  at most 3 a prompt, again only when the file changed or 20 prompts have passed; a new
  conversation's first prompt also lists the card names (`dm-kit/panel/npc_cards.py:20-23`,
  `:213-242`; `dm-kit/CLAUDE.md:838-842`). The DM reads a full card before voicing an NPC it has not
  been handed, and greps `npcs/` by place on arrival (`dm-kit/CLAUDE.md:841-842`).
- When cards are made: every named NPC who has dealt with the party or is sure to come back, book
  NPCs during prep, every hireling (`dm-kit/CLAUDE.md:845-849`). Dead and departed NPCs keep their
  card (`dm-kit/CLAUDE.md:862`). Nothing ever leaves the folder inside a campaign.
- Sizes (M): the template is 1,199 characters (`dm-kit/npcs/_template.md`); the sandbox's three
  cards are 895, 968 and 1,192 (`dm-kit/sandbox/npcs/`); the campaign's one card is 571
  (`dm-kit/npcs/marthe-kolb.md`). Their summaries come to 374 to 428 characters.
- **Overflow: the name list.** It is the first 40 names in alphabetical order, then "(+N more)"
  (`npc_cards.py:237-241`). From the 41st card, about session 14 (E), the DM is told about Anna and
  Bruno and not about Ulli and Wilma, whoever matters tonight. The dead and the not yet met take
  slots too. Run on made-up cards, the first-prompt block is 2,030 characters at 41 cards and 2,042
  at 300 (M): the token cost is flat, the coverage falls to 13% at 300 cards.
- **Loss: what the summary leaves out.** It carries the role, place and status, two lines of Wants,
  two of Knows, up to six of Feels, the two newest lines of What happened and the path
  (`npc_cards.py:152-180`). It never carries Secrets, "Promises, debts and grudges" or "At the
  table" (the tell and the first line). A DM that trusts the summary voices the NPC without them.
- At most 3 cards a prompt (`npc_cards.py:21`, `:230`): in a scene with five carded NPCs, two wait
  until they are named again.
- Cards have no size rule. "What happened" gains a line after every scene in which something
  changed (`dm-kit/CLAUDE.md:850-853`), newest first. A recurring NPC's card passes 4 KB after about
  30 appearances (E). The summary stays at 600 characters, so only a full read costs more.
- A grep by place in a town the party has used for 20 sessions matches dozens of cards (E). The
  rule does not say how many to read.
- Code cost, not tokens: every prompt re-reads every card file (`npc_cards.py:219`), and the
  "People you've met" poll does the same (`dm-kit/panel/bridge.py:1242-1244`).

### Open accounts and the Party ledger

- Stored in one flag, `world.dmHelperAccounts = {seq, list}`, on the "DM Helper" journal
  (`dm-kit/foundry/dm-helper.js:563-574`). Closing an entry marks it closed (`:1683-1686`); only
  `remove` and `clear` take one out (`:1676-1680`, `:1723-1727`). So the stored list holds every entry
  ever made, and each change writes the whole list again and rebuilds the ledger page (`:687-690`).
- At the start: `status` gives one count line, up to 3 entries due within 3 days and up to 4 carried
  things, 5 lines at most (`dm-helper.js:700-710`). Flat.
- After each session, and for each recap's "Loose ends", the DM reads `accounts {op: "list"}`
  (`dm-kit/CLAUDE.md:396-397`, `:819-821`). It prints every open entry, one line each, with no cap
  (`dm-helper.js:1656-1668`). A line is about 150 characters with its DM note.
- **Loss: closed entries go dark.** `list {all: true}` shows closed entries only for 30 game days
  after closing (`dm-helper.js:1658-1659`); the Party ledger shows the 5 newest
  (`dm-helper.js:682-683`). After that an old debt, who paid it and how it ended is still stored
  but no action prints it. "Did we ever pay the smith?" at session 60 has no answer in the helper.
- **Growth: the entries nobody closes.** Carried plot items, stashes and loose promises stay open
  until someone closes them. At one in ten never closed (E) the list is about 60 lines by 100.
- The Party ledger is rebuilt from the open, unhidden entries (`dm-helper.js:672-686`). The DM does
  not read it.

### Offstage clocks (and the wage ledger)

- Stored in the flag `world.dmHelperClocks` on the same journal (`dm-helper.js:292`, `:1372`).
- At the start: one `status` line naming at most 6 running clocks, then ", ..." and a count of the
  paused or finished (`dm-helper.js:1205-1206`). The guide says "three to six running is plenty"
  (`dm-kit/CLAUDE.md:296-298`), so this holds if the DM follows it.
- After each session the DM reviews `offstage {op: "list"}` (`dm-kit/CLAUDE.md:397-399`). It prints
  every clock ever made, finished and paused included, with its done steps and unfound traces
  (`dm-helper.js:1375`, `:342-355`). No rule says to `remove` a finished clock, and a finished clock
  with traces the party never found is still live material. At 34 clocks (E) that is about 17 KB.
- The wage ledger is the same shape: `status` lists only the employed (`dm-helper.js:1207-1213`),
  `wages list` prints everyone ever hired (`:1459`). It grows only as fast as the party hires.

### Session recaps

- One file a session, 150 to 300 words, never rewritten (`dm-kit/CLAUDE.md:805-832`;
  `dm-kit/handouts/README.md:37-41`). The DM touches only the newest at the start
  (`dm-kit/CLAUDE.md:368-371`).
- Recaps are the one per-session record that is kept whole for ever. They are player-safe by rule,
  so they hold no secrets, no GM truth and nothing one PC alone knows (`dm-kit/CLAUDE.md:823-825`).
- The folder and the Foundry "Recaps" folder gain one item a session. The panel re-reads every
  handout file every 4 seconds (`dm-kit/panel/bridge.py:894-935`;
  `dm-kit/voice/foundry-module/malus-narrator/handouts.js:163`): code cost only.

### "People you've met"

- One journal, one page per card with `met: true`, holding only the card's "Players know" text
  (`dm-kit/voice/foundry-module/malus-narrator/people.js:4-7`; `dm-kit/panel/npc_cards.py:183-198`).
  The sandbox samples' text is 57 to 139 characters (M).
- The DM never reads it. It costs no tokens. At 300 pages it is a long list for the players, sorted
  by group and name, with no way to tell tonight's people from session 3's.

### The scribe: notes, story so far, the block

- **Notes.** A pass runs when 3,000 characters of new transcript are waiting or after 10 quiet
  minutes (`dm-kit/panel/local-config.json:16-17`; `dm-kit/panel/scribe.py:195-204`) and writes 3 to
  8 bullets, 12 at most (`scribe.py:32`, `:69`). About 65 KB of transcript gives 16 to 22 passes,
  80 to 110 bullets, about 10 KB a night (E). The files are never condensed or deleted.
- **Rollup: the first squeeze.** At the end of the night the bullets become one paragraph of at
  most 150 words and up to five loose ends (`scribe.py:39-41`, `:346-359`). Bullets over 5,000
  characters, which is any full session, are first cut to two lots of about 10 (`scribe.py:315-325`).
  So a night goes 100 bullets, then about 20, then 150 words. Private lines never reach the rollup
  (`scribe.py:214`).
- **Story so far: the second squeeze.** When the file passes 2,000 words, the oldest entries move
  to `story-archive.md` unchanged until 1,200 words of dated entries are left, and they are
  re-written, together with the old "Earlier" paragraph, as one new "Earlier" paragraph of at most
  150 words (`scribe.py:25-26`, `:45`, `:387-408`).
- Run on full-length entries (M, simulated with the real code): the first archive happens at
  session 10, then every 4 sessions; the file holds the newest 5 to 8 sessions and "Earlier". By
  session 50 "Earlier" has been rewritten 11 times and stands for about 45 sessions; by 100, 23
  times and about 93 sessions. Each rewrite is a small local model summarising its own summary.
- **The block: what a new conversation gets.** The newest entries that fit in 300 words
  (`scribe.py:411-426`; `dm-kit/panel/local-config.json:18`; `dm-kit/panel/bridge.py:659-670`). A
  full entry is about 215 words, so the block is one session, the last one. "Earlier" is added
  only if the entries are short, so in practice the DM is never handed it. If last session's rollup
  was missed, the block adds up to 40 raw bullets (`scribe.py:427-433`), about 4.8 KB more (E).
- The guide's own check, "if the newest entry in story-so-far.md is later than the last Session log
  paragraph" (`dm-kit/CLAUDE.md:344-347`), may make the DM open the file: at most 12.5 KB more.
- Code cost, not tokens: the feed file `feed-campaign.jsonl` keeps every item for ever and is read
  whole each time the scribe checks for work (`scribe.py:152-165`, `:183-188`). About 7 MB by
  session 100 (E).

### Action log

- One line per action: chat, tests, token moves, doors, lights, actor and item changes, combat
  turns, scenes, journals, sounds, logins (`dm-kit/voice/foundry-module/malus-narrator/log.js:1-7`,
  `:193-210`). A chat line keeps up to 600 characters of text (`log.js:131`).
- One file per Foundry load, a new part every 2,000 lines (`log.js:5-9`, `:52`, `:212`). Every F5 of
  the logging GM client is a load, so there are more files than sessions.
- The DM is told to read the tail of the newest file or grep, "never load old files whole"
  (`dm-kit/CLAUDE.md:417-419`). A whole session's file would be 18,000 to 45,000 tokens (E).
- There is no sample in the repo, so 600 to 1,500 lines a session is a guess from what the code
  logs. A fight with ten tokens writes a line per move and per turn; a talk scene writes few.
- Nothing prunes the folder. By session 50 a grep for a common first name across it returns
  hundreds of lines (E); file names carry the date, so the DM can narrow by date if it knows it.

### What else is read

- `session-zero.md`: only while "Table agreement" says "Not set yet" or a new player is at the
  table (`dm-kit/CLAUDE.md:362-364`). It says so today (`dm-kit/campaign-log.md:68`).
- `panel\logs\check-last.json` and the two Foundry calls in step 2, `status` in step 3
  (`dm-kit/CLAUDE.md:348-357`). `status` caps its lists: 15 other tokens, 6 clocks, 5 account lines
  (`dm-kit/foundry/dm-helper.js:1186-1187`, `:1205`, `:709`).
- No digest is read in full at the start. `digests/how-to-be-a-good-dm.md` (66 KB) is "grep it,
  never load it whole" (`dm-kit/CLAUDE.md:65-66`); `lore/DIGEST.md` (17.4 KB) is the source of spare
  names for "Next up" (`dm-kit/CLAUDE.md:281`), so a prep refresh may read it; `procedures/` files
  are read when their event happens (`dm-kit/CLAUDE.md:331-340`).
- `table-rules.md` is not in the start list. The DM adds Dustin's rulings to it
  (`dm-kit/CLAUDE.md:188-191`).

## Where today's design loses detail, in the order it happens

1. **Every night:** about 100 scribe bullets become 150 words; the recap keeps 150 to 300 words of
   what everyone knows; the log keeps one paragraph. The full night stays only in the scribe's
   notes and the action log, which are searched, not read.
2. **About session 7 to 10:** the log reaches 300 lines. Old session paragraphs, stars and wishes
   start to be merged, and the recap's session number goes wrong.
3. **Session 10:** the scribe's first "Earlier" paragraph. It is not handed to the DM anyway.
4. **About session 14:** the 41st card. The name list stops covering the cast.
5. **About session 28 to 42:** the log cannot stay under 300 lines by condensing sessions alone.
   Either rulings, improvised facts and places are dropped, or the cap is.
6. **Any time, 30 game days after it closes:** a settled account can no longer be listed.
7. **At the first new adventure:** no rule says what happens to the old plan.

## Open points

- **No played session exists to measure.** The first real session will give a campaign-log entry,
  a scribe notes file, an action log and a first-prompt size. The per-session figures here should be
  checked against them. `logs\prompts.log` records whole prompts when `debug_log_prompts` is on
  (`dm-kit/panel/bridge.py:676-677`; `dm-kit/panel/watch-config.json:10`).
- **Not measurable from the repo:** Claude Code's own system prompt, the Foundry tools'
  definitions, and the size of `get-world-info`, `get-current-scene`, `status` and
  `check-last.json`. The 10 KB used for the four tool answers is a guess.
- **The context window of the DM's model** (`claude-sonnet-5-5`, `dm-kit/panel/bridge.py:117`) is not
  written down in the repo, so this file gives tokens, not a share of the window.
- **The Read tool's limits.** Claude Code's Read returns 2,000 lines by default and has a size
  limit on one read. An uncondensed log passes 2,000 lines at about session 96 (E) and a plan
  appended for 100 sessions passes 100 KB. Whether "read in full" would then quietly return part
  of the file should be tested on the PC's Claude Code version.
- **How long is a session, really?** Three hours and 80 DM replies were assumed. The scribe and
  action-log figures scale with it; the log, card and account figures much less.
- **Is the 300-line rule meant in lines?** As written it does not bound characters.
- **Compaction is outside this ticket** but meets it: the start-of-session reading is the oldest
  text in the night's conversation, and the after-session update, which writes everything later
  sessions depend on, runs at the end of it.
- **Code costs that are not tokens** were noted and not sized: all cards re-read on every prompt,
  all handouts every 4 seconds, the scribe's feed read whole, the accounts flag rewritten whole.
