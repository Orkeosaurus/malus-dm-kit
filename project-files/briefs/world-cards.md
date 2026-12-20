# Build brief: world cards and scene summaries

Design thread "Design keyword world cards for invented lore" (2026-12-16 to 12-17). It ran on Opus 5.5 at high
effort, not Fable, and Dustin was told. Three builds, at the END of the queue after mounts #111, in order. Spec
issue: #114. Generic for any campaign. It also answers campaign memory map
#3's ticket #10 ("What gets a card besides NPCs").

**Build 1 PASSED its PC step 2026-12-19** (thread "Build world cards Build 1"; main 07c52c7 to a8ff345). Run 2 at
763ffcd played the whole sandbox evening, the refresh and the scribe's pass, all passing, with the quiz at 9 of 10;
run 4 at a8ff345 (`--quiz-only`) scored 10 of 10 after the summary's "More on the card" line and the guide part's
"read the card first" line.

**Build 2 PASSED 2026-12-20** (thread "Build world cards Build 2", on Opus 5.5 at medium, not Fable: Dustin told;
main 83890ed build, 4d359e4 review fixes; his card "Yes, in its turn"). PC step at 7025b2a, first run: 1,740 unit
tests OK, the test script 37 PASS, 0 FAIL. Owed: his look at a sandbox night for the voices. The PC test: `node dm-kit/build-test/world-cards/test-world-cards-b2.mjs` after
`restart-bridge.mjs` and `reload-gm.mjs --if-stale` (the bridge and the narrator module both changed). Choices the
brief left open: the Tone is bound to `panel\tone.json` only in the running bridge (a unit test run on the PC never
meets one), its button reads "Tone" or "Tone: on" in the panel's header, and the journal is made only once a card is
known with a "Players know" text (no empty journal in either mode). Frohnbach became `world\frohnbach.md` with
`known: true` (the hook names it) and its "Players know" left for the DM to write, so nothing new reaches the players
yet. The fight desk's prompt is checked by a unit test (test_fight_desk.ToneNeverAtTheDesk); the PC test plays no
fight. A look-alike of the Tone line typed into a prompt is marked plainly not Dustin's, and the real one is still
added last (tone.unforged). During a session `[note ruling]` still files rulings and made-up facts into the log; the
after-session fold moves them onto cards.

**Build 3 built in the cloud 2026-12-20** (thread "Build world cards Build 3", on Opus 5.5 at medium, not Fable:
Dustin told). **PC step PASSED 2026-12-20 ~04:30Z, first run, at 69d490b** (his card "Yes, run it now"): fastembed
0.9.1 and the model (67.2 MB) installed, threshold 0.56 from the test file (best ordinary line 0.5591), 15 of 20
paraphrases, 0 of 20 ordinary lines, a prompt 13-17 ms against 200 cards, the broken-wheel line brought Hobb's Yard,
held off breaks nothing, Check Malus green; 1,803 unit tests OK. #114 closed. The five misses are innkeeper/smith/
peddler lines that score a toll card a little higher. The PC step: `node dm-kit/build-test/world-cards/install-meaning.mjs`, then
`restart-bridge.mjs`, then `node dm-kit/build-test/world-cards/test-world-cards-b3.mjs` (2 sandbox DM turns). Choices
the brief left open: fastembed is pinned at 0.9.1, the last release for the bridge's Python 3.10 (0.10 needs 3.11).
Hugging Face is out of the cloud's reach, so `meaning.json` was written before any model scored it and the PC step is
its first scoring. The bridge works the threshold out itself when the model loads (the test file against
`sandbox\start\` cards), so no PC step edits a repo file; `world-config.json` can pin one. Card vectors are kept by
the sha of the text matched (and the model), so an edit elsewhere on a card embeds nothing. The PC check's "place with
the broken wheel" is a seeded card, Hobb's Yard (Build 1's seeded "The Broken Wheel" would come by name), and "switched
off" is `POST /meaning {hold: true}`, in memory, since a PC step never edits `world-config.json`. The watch-config
switches `world_cards` and `npc_cards` leave their cards out of matching too. The guide part `records/world-cards.md`
gained one bullet, the DM's guide no line. Check Malus row "Meaning match" (no MAGI row); usage lines count `meaning`.
After review: a test file whose cards are not on file fails the load (it never takes a near-zero threshold);
`max_ms` stays at most 300 and `max_picks` 1 or 2; a new card's vector is written after the prompt has its line; the
bridge reads no card while matching is off, held or loading; NPCs pointed to reset each conversation with world cards
off too; the PC check also times the whole match (cards read, names matched, the model) under 300 ms.
The install runs the bridge's Python through Windows: from a Remote Control session a pip install would land in
the Claude app's private copy of %LOCALAPPDATA%, where the bridge's Python never looks.

## Where it came from

Dustin, 2026-12-16: "Should we make a silly tavern bridge". The answer was no bridge: SillyTavern can't see tokens,
rolls or sheets, and it would be a second memory to keep in step with Foundry. He then asked "The world cards
maybe?", and said "Ok" to borrowing SillyTavern's lorebook idea inside the DM kit. From the coordinator's lists of
other SillyTavern ideas he added "4" (scene summaries, 12-16), "1 2 3" (cards that bring other cards, sticky cards,
matching by meaning, 12-17) and, in another chat, "go ahead" (NPC character cards, an author's note, and the
running summary fitted to Melchior, 12-17). All fifteen questions were answered "recc" on 2026-12-17, 3:27 AM ET.

What already exists (main 646ca7c), so nothing is built twice:

- **NPC cards** (`dm-kit/npcs/`, `panel/npc_cards.py`) are already a lorebook for people. A name or alias in a
  player's line, the digest or an alert puts the card's summary on the next prompt: three a prompt, once a
  conversation unless the file changed or 20 prompts passed. The first prompt lists up to 40 names.
- **Everything else the DM makes up** lands in two lists in `campaign-log.md`, "Places" and "Rulings and improvised
  facts". The DM reads both in full at every start, and they only grow. Ticket #8 decided on 2026-11-19 that settled
  rulings and made-up facts leave the start-of-session reading and are handed over by subject.
- **Guide look-ups** (`panel/pages.py`) bring a part by an event, a tool answer, or a word in a player's line.
- **Loaded adventures** (`panel/adventures.py`, `Handover`) hand a place's scene notes on arrival (the table's map)
  or when a reply names the place (`heard`). World cards follow this pattern.
- **The world timeline** keeps book history by place and year (`world {op: "history"}`). Cards never copy it.
- **The scribe** (`panel/scribe.py`) writes rough notes every ~3,000 characters of transcript, by Melchior (Gemma;
  it can't start since the KoboldCpp folder went missing on 12-10) or by Balthasar standing in (the Haiku table hand).
  It keeps a story-so-far and puts a block on a fresh conversation's first prompt. A memory aid, not canon.
- **The handover note** (`panel/refresh.py`) is written by the outgoing DM at a refresh; its "Tonight so far" is 5 to
  10 lines from the DM's memory.

## Goal

Everything the DM makes up that lasts, not only people, is kept on a card and comes back to the DM the same way
every time it matters again. Each scene of a night is kept as a short summary in the DM's own words that the rest
of the night, the next conversation, the write-up, the recap and Melchior can trust. Code files and brings; it never
writes a card's content, a summary or a truth, and never invents.

## Decisions

**Dustin, 2026-12-17 3:27 AM ET: "recc" to all fifteen. Don't re-ask.**

1. **Kinds.** Four kinds of world card: a **place** (a town, an inn, a ruin), a **group** (a gang, a guild, a cult
   cell, a noble house), a **thing** (a named object that matters) and **lore** (a rumour, a local custom or law, a
   legend, a past event). People stay on NPC cards. No PC ever gets a card: a PC's history belongs to their player.
2. **Rulings.** A settled ruling gets a card too, one per subject (kind `ruling`), brought when a player's words touch
   it ("climb" brings the wet-wall ruling). A ruling still marked "provisional: check" stays in the log until checked.
3. **Book things.** A place or group from his books gets a card only once play adds to it or changes it. The card
   holds the page and what play added, never the book's text. A loaded adventure's places keep their scene notes,
   and world history stays in the timeline: cards point to those and never copy them.
4. **When a card comes.** Its name or an alias in a player's line, in code's lines, or in the DM's own last reply. A
   place's card, and the cards tied to it, when the party arrives there. A few common words that count only at its
   place ("the mill" only while the party is in that town). At most three a prompt, once a conversation unless it
   changed, as NPC cards.
5. **Rumours keep their truth.** A lore card says what people say and the truth behind it, decided when the DM makes
   it up. A false rumour stays false; a true one never drifts.
6. **Players' journal.** "What we know", beside "People you've met", built only from each card's "Players know" once
   the party has learned it. Everything else stays GM only, Dustin included.
7. **Scene summaries are the DM's.** Two to four plain lines in the reply that ends a scene, filed by code like its
   other notes. Code reminds it once when a map change, a fight's end or a time skip passes with none, and after
   about 20 exchanges in one long scene. That moment is also when it cards anything new it invented.
8. **What they feed.** Code fills the handover's "Tonight so far" from them; a fresh conversation gets tonight's
   summaries instead of the scribe's rough notes; the write-up and recap start from them. After the night they are
   kept by date and only searched. The scribe keeps running as the backup.
9. **Queue.** At the END, after mounts. (He was asked about two builds; questions 10 to 15 came after, and the thread
   placed them: see "Builds" below. Told to him.)
10. **Cards that bring cards: one step only.** A card brings the cards on its own `tied:` line, and a place also
    brings the NPC cards of people usually found there. Brought cards share the prompt's limit; the rest come as a
    name and a path. Nothing a brought card ties is brought.
11. **Sticky.** The DM's conversation keeps every card it was handed until a refresh, unlike SillyTavern, which
    rebuilds its prompt each message. So: after a refresh, a card named in the 10 exchanges handed over comes back
    with them; and a place's cards count as in play the whole time the party is there, coming back after 20 prompts
    even if nobody says the name.
12. **Matching by meaning.** A small embedding model on the PC's processor (fastembed with BAAI/bge-small-en-v1.5,
    about 130 MB; no graphics card, no Claude usage). It compares what players say with a one-line `about` on each
    card, NPC cards included. A meaning match ranks below a name match and comes as a short "may be about" line with
    the card's path, never the whole card. Off or slow: names still work. His "recc" is his yes for the install (a
    Python package) and the model file on J:. Not Haiku.
13. **How they talk.** A "How they talk" part on the existing NPC cards: speech habits, the words they lean on, two
    or three sample lines in the DM's own words (a book NPC's lines are never the book's). The card's summary carries
    one sample line. Not on the Foundry actor (he plays Gundrik from a login that opens every journal; many NPCs have
    no actor; the cards are what the DM is handed), and not a world card.
14. **The Tone line (author's note).** A short line he sets or clears from the DM panel in his Gamemaster window, at
    most about 150 characters, one for the campaign and one for the sandbox. Code puts it at the end of every prompt
    to Casper until cleared; players never see it. Mood only: it never bends Rule Zero, the rules or a book's facts.
    Check Malus shows it while it is set.
15. **Scene summaries are Melchior's memory of the night.** The scribe's notes pass gets tonight's summaries plus
    only the transcript since the last one, so a whole night fits Gemma's 8K window on the 8 GB card, and the bigger
    local model of #104 starts from them too. Casper keeps writing them. When #104's Build 4 lands, Melchior drafts
    the handover note from them. The matcher in 12 is plain code with a small search model, not one of the MAGI.

**Settled from his standing rules (not asked):**

- Generic: no campaign, place or person named in code; everything works with no cards at all.
- Code never invents. It files what the DM wrote and brings it back; nothing random decides what the DM is told
  (no trigger chances or inclusion groups).
- Books: own words plus the page, never book text, never a book he doesn't own. A book's facts stand: a card adds
  and never contradicts.
- Rule Zero: no card or summary says what a PC thinks, feels or will do. "Players know" holds only what the party
  learned together; something one PC alone knows stays out until that PC shares it at the table.
- GM only, Dustin included, except "Players know" in Build 2's journal.
- The sandbox keeps its own cards and summaries; a reset puts its cards back. A new campaign moves `world\` and
  `scenes\` to the archive with `npcs\`.
- The fight desk and the roll desk get no world cards (they get what they get today).

## Builds

1. **Build 1: world cards to the DM, and scene summaries.** Decisions 1 to 5, 7, 8, 10, 11 and 15.
2. **Build 2: what players and the voice see.** Decision 6 (the journal), moving today's "Places" and rulings onto
   cards (decisions 2 and 3 for what is already written), decision 13 (How they talk) and decision 14 (Tone).
3. **Build 3: matching by meaning.** Decision 12: its own install and its own PC step.

One build at a time on the shared files (`bridge.py`, `panel.js`, the guide). Builds 2 and 3 need Build 1.

## How it works

### The world card file

One file per card, `dm-kit/world/<slug>.md` (the sandbox: `dm-kit/sandbox/world/`, reset from
`sandbox/start/world/`). A slug is unique across `npcs\` and `world\`, so `[note <slug>]` always finds one card.
Files starting with `_` and `README.md` are skipped, as for NPC cards. A broken card is skipped and logged.

```markdown
---
name: <the name the table uses, a local or false name included>
kind: place              # place | group | thing | lore | ruling
aliases: []
words: []                # at most 10 plain words or short phrases (see "Which cards come")
place:                   # the place card this belongs to (its name or slug); blank for none
scene: []                # a place card: the Foundry scene names that are this place
tied: []                 # at most 5 other cards (world or NPC slugs) brought with this one
status:                  # place: standing|ruined|gone; group: active|broken|gone; thing: who has it now; lore: open|settled
known: false             # true once the party has learned of it (Build 2's journal shows "Players know")
source:                  # "improvised <date>", or a book and page
about:                   # one line, GM eyes: what it is (the summary's first line; Build 3 matches on it)
---
## What it is
## Said                  (lore: what people say, true or false, as the table would hear it)
## Truth                 (lore: what is really so)
## Ruling                (ruling: the ruling, the page checked, the date)
## Secrets
## What happened
- <real date> (<in-world date>): <one line>      (newest first)
## Notes from play (to file)
## Players know
```

Sections a kind does not use are left out. `dm-kit/world/README.md` and `_template.md` carry this, as
`npcs/README.md` does for people.

### Which cards come, and when

- **By name.** `name` and `aliases`, whole words, any case, a possessive too, single words under three letters never
  (the same matching as `npc_cards._pattern`). Read in: a player's line or whisper, code's lines (digest, alerts,
  world news, travel drops), and the DM's own replies since the last prompt (kept like `adventures.Handover.heard`).
- **By words.** `words`, matched as `pages.words_match` does (whole words, endings s, es, ed, d, ing, a possessive),
  only in a player's line or whisper. A `ruling` card's words count anywhere. Any other card's words count only while
  the party is at its `place` (a place card: at itself). A non-ruling card with words and no place: its words never
  count, and the cloud test lint says so.
- **On arrival.** When the table's map becomes a scene that is a place card (a `scene:` entry, or the name or an
  alias folding equal to the scene's name), that card comes, with its tied cards and its people.
- **Where the party is**, for words and sticky: the place card for the table's map; on a map with no place card
  (a travel map), the place card a travel-drop line named last; otherwise none.
- **Order and limit.** Named cards first in the order they appear, then arrival, tied, people and sticky ones. At most
  three world card summaries a prompt; past that one "Also here, no summary" line of names and paths (at most 10).
  NPC cards a place brings join the NPC block after the NPCs named in the prompt, under that block's own limit.
- **Once a conversation**, again when the file changed, as NPC cards. A place card and its tied cards come again
  after 20 prompts while the party is still there (decision 11).
- **A conversation's first prompt** lists the world card names, newest changed first, up to 40, with a count of the
  rest and "Grep `world\`"; it brings the current place's card; and it matches the handover note and the kept
  exchanges, so a card named in them comes back after a refresh (decision 11).

### The block on the prompt

After the NPC block:
`[World cards, from the DM Helper. Yours alone: never read out or shown.]`, then one summary a card, at most 500
characters: `<name> (<kind>; <place>; <status>)`, `[the party doesn't know of it]` when `known` is not true, the
`about` line, two lines of "What it is", then "Said" and "Truth" for lore or "Ruling" for a ruling, the two newest
"What happened", the two newest notes from play, `More on the card: <the sections it leaves out>` (added in Build 1's
PC step, 2026-12-19: asked what a place hides, the DM answered from a summary that showed no Secrets), and
`Card: world\<slug>.md`. A summary that runs long is cut in the middle and keeps the More line and the path.

### Writing cards in play

`panel/notes.py` gains:

| Block | Where code files it |
|---|---|
| `[world <slug>]` ... `[/world]` | a new world card in the template's form, only when no card of that slug exists in `npcs\` or `world\` |
| `[note <world card slug or name>]` ... `[/note]` | that card's "Notes from play (to file)", with the clock and the game date (as NPC cards) |
| `[note scene]` ... `[/note]` | tonight's scene summaries (below) |

The DM folds a world card's notes at the hourly update and after the session, as for NPC cards. "Players know"
and `known: true` stay the DM's own Edit, as an NPC card's "Players know" does. A block that can't be filed comes
back as a failed change, as today.

### Scene summaries

- **The block.** `[note scene]` with two to four plain lines: where, who, what happened, what changed. What the
  players said their PCs did, never a PC's thought, feeling or plan. A line the DM alone should know is marked
  "(GM)". A fight is one scene, summarised when it ends.
- **The file.** `dm-kit/scenes/<night>.md` (the sandbox: `dm-kit/sandbox/scenes/<night>.md`). `<night>` is the date
  the night began: a gap of 6 hours or more starts a new one (the scribe's `GAP_HOURS`). Each summary is
  `## <n>. <real clock HH:MM> · <game date and hour>` and its lines, in order. Code only appends.
- **The reminder.** One hidden line on the next prompt when a seam passed with no `[note scene]` since the last seam:
  the table's map changed, a fight ended, game time moved an hour or more, or a break (`refresh.py`'s seams), or when
  20 DM replies have gone by since the last summary (the scene so far, for a long one). Once per seam; never while a
  roll is waiting. It brings the guide part on scene summaries the first time in a conversation.
- **The handover.** The note's "Tonight so far" heading becomes "This scene so far" (two to four lines for the scene
  still running). Code puts tonight's filed summaries under "Tonight so far" in the start-up prompt, word for word,
  oldest first, at most 6 KB (past that the oldest go, with a count and the file's path).
- **A fresh or lost conversation** gets tonight's summaries in place of the scribe block's notes for tonight. The
  scribe's story-so-far of earlier nights stays as it is.
- **After the night.** `guide/session/records.md` and the recap part say to write the session log paragraph and the
  recap from tonight's summaries first, then the scribe's notes for anything missing. The file is then searched
  only (Grep `scenes\`), never read in full at a start. A night with no write-up: the next night's first prompt
  points at that night's file (this is the fallback ticket #8 gave the scribe; the summaries now take it).

### Melchior and the scribe

- The scribe's notes pass (Melchior, or Balthasar standing in) gets tonight's summaries at its head, "what has
  happened tonight, from the DM's own summaries", in place of its own last notes when there are any: newest kept, at
  most 4,000 characters. Then the transcript since the last summary, at most 6,000 characters a pass, as today.
  About 2,500 to 3,000 tokens with the instructions, well inside Gemma's 8,192.
- The story-so-far entry of a night with summaries is rolled up from them, not from the scribe's bullets.
- For #104 Build 4: its "deep" model's running handover note starts from the summaries plus the transcript since the
  last one, and Casper keeps writing the summaries. A line saying so is in `local-ai-dm.md`, Build 4.
- MAGI: the summaries are Casper's; the scribe stays Melchior's job, Balthasar behind it. Build 3's matcher is
  plain code, named nowhere on the MAGI board.

### Build 2: the players' journal

"What we know" (Journal > Handouts; the sandbox: "What we know (Sandbox)"), built like "People you've met" (the
narrator module's people.js, the bridge's `GET /people`): only cards with `known: true` and a "Players know" text,
grouped Places, Groups, Things, Lore, Table rulings, by name within a group, with no picture. Nothing else on a card
ever reaches a player.

### Build 2: moving today's lists onto cards

In `campaign-log.md`: each entry under "Places" becomes a place card. Under "Rulings and improvised facts", a checked
ruling becomes a ruling card, a made-up fact goes onto the card it is about (world or NPC) or a lore card, and a
"provisional: check" line stays. Both headings stay, each with one line saying where things are now. `[note ruling]`
still files into the log, since a new ruling is provisional until checked; the after-session update moves a checked
one onto a ruling card. The log is a file the DM writes: pull, keep the edit small, push at once (repo CLAUDE.md).

### Build 2: How they talk

`npcs/_template.md` gains, after "At the table":

```markdown
## How they talk
- Speech: <habits: pace, accent, tics>
- Words: <words or oaths they lean on>
- Lines: <two or three sample lines, in the DM's own words>
```

`npc_cards.summary` carries `Says: <the first sample line>` (at most 140 characters), and the summary's room grows
by as much (600 to 740; with a rolled character, 800 to 940). The DM writes it with the card of anyone recurring;
an existing card gets it at its next fold, from how that person already spoke in play. A book NPC's lines are the
DM's own, in the book's spirit, never the book's dialogue. Never a PC's lines. The `voice:` key (the spoken voice)
is separate and unchanged. A rolled character's Manner line (#96) is a good start for it.

### Build 2: the Tone line

A Tone box in the DM panel, shown only in a GM window: set or clear, at most 150 characters, one per mode. The bridge
keeps it in `panel\tone.json` (runtime state, not in the repo). Every prompt to the story DM (player lines, rolls,
nudges, the start-up prompt) ends with one hidden line:
`[Tone, from Dustin, until he clears it: <text>. Mood only: never above Rule Zero, the rules or a book's facts.]`
Not on handover turns, the fight or roll desk, Haiku jobs, practice stand-ins or the rules clerk. Check Malus shows
"Tone set since <date>: <text>". Players never see it.

### Build 3: matching by meaning

- fastembed (ONNX Runtime, no PyTorch) with BAAI/bge-small-en-v1.5, installed into the bridge's Python on the PC;
  model files under `Malus DM\local-model\embed\` (`local-model/` is already git-ignored).
- It compares each player line and whisper with each card's text: a world card's name, aliases and `about`; an NPC
  card's name, `seen_as`, `role` and `place`. Card vectors are kept by the card's sha (`panel\cache\`, runtime state).
- Only cards not already brought by name this prompt, scoring over the threshold, at most two a prompt, each once a
  conversation, as one line: `[Maybe meant, matched by meaning, not by name (check the card before you use it):
  <name> (world\<slug>.md)]`. Never the summary. Never on code's lines or the DM's replies.
- The threshold comes from a fixed test file, `dm-kit/build-test/world-cards/meaning.json`: 20 paraphrases that
  should match a sandbox card and 20 ordinary table lines that should match nothing. It is the lowest score at
  which none of the 20 ordinary lines match.
- Under 300 ms a prompt with 200 cards, or that prompt skips it. Off, missing or failing: names still work and
  nothing is held up. A switch in `panel/world-config.json`; a Check Malus line.

## Out of scope

- SillyTavern itself, any bridge to it, its files, and community lorebooks.
- Trigger chances, inclusion groups, or anything random in what the DM is told.
- Cards that bring cards past one step.
- A card for any PC; sample lines for PCs.
- Swipe; a Tone line players can set.
- Haiku choosing cards.
- The active list and the 60 KB start reading of ticket #8 (the campaign memory brief, not written yet). World cards
  keep `kind`, `place` and `tied` so that list can use them later; nothing more here.
- A card editor in Foundry, or GM cards as Foundry journals (cards are files: decision of 2026-11-17).
- The MAGI vote (#113) and the MAGI board.
- Rules, stat blocks, book fights.

## What it touches

**Build 1:** new `dm-kit/panel/world_cards.py` and `test_world_cards.py` (pure: parse, match, words at a place,
arrival, tied and people, limits, sticky, the block, the first-prompt list); `panel/notes.py` (`[world]`,
`[note <world card>]`, `[note scene]`) and its test; `panel/bridge.py` (the world block after the NPC block on story
prompts, heard replies, the map for arrival, a place's people into the NPC recall, the reminder, the start-up
prompt's summaries, a peek endpoint for tests like the adventures one); `panel/refresh.py` (the note heading, the
start-up extras) and its test; `panel/scribe.py` (the summaries at the head, the rollup) and its test;
`guide/parts.json` (events `world_card` and `scene_seam`); `panel/pages.py` if an event needs a trigger;
`panel/check_malus.py` (a "World cards" line: cards on file, tonight's summaries); usage lines (`world_cards`,
`scene_notes`); `dm-kit/world/README.md`, `_template.md`; `dm-kit/scenes/README.md`; `sandbox/world/`,
`sandbox/start/world/` and the sandbox reset; one line in `dm-kit/CLAUDE.md` and two parts,
`guide/records/world-cards.md` and `guide/records/scenes.md`; `guide/session/records.md` and the recap part.
Shares `bridge.py` and the guide.

**Build 2:** the narrator module (people.js, or a new known.js listed in module.json); the bridge (`GET /known` per
mode, `GET`/`POST /tone`, the Tone line on prompts); `panel.js` (the Tone box); `npcs/_template.md`,
`npcs/README.md`, `npc_cards.py` and its test (the Says line); the sandbox's card template if it has its own;
`check_malus.py` (the Tone line); `campaign-log.md` (the move); `guide/session/records.md`; at most one line in the
guide. Shares `bridge.py`, `panel.js`, the guide and a file the DM writes.

**Build 3:** new `panel/meaning.py` and its test (pure: scores, threshold, picking; the embedder handed in);
`bridge.py` (the call, with its time limit); `panel/world-config.json`; `check_malus.py`;
`dm-kit/build-test/world-cards/meaning.json`; the PC step's install (`pip install fastembed` into the bridge's
Python; the first run downloads the model into `local-model\embed\`). Shares `bridge.py`.

## How to check it worked

**Build 1, in the cloud:** the unit tests above, plus: words count only at their place and a ruling's anywhere; a
card the DM's reply named comes on the next prompt; arrival by scene name and by `scene:`; one step of tied cards
and no loop; the limit and the Also line; once a conversation, again when changed, again after 20 prompts at the
place; the first prompt's list and the cards from the kept exchanges; slugs unique across both folders; `[world]`
filed only when new; `[note scene]` filed in the right night's file with the clock and game date; the reminder once
per seam and never after a summary; the start-up prompt carries tonight's summaries within 6 KB; the scribe's head
within 4,000 characters and its whole prompt under 8,192 tokens at 3 characters a token.

**Build 1, the PC step (sandbox):** a script in `dm-kit/build-test/world-cards/`:
1. Seed eight sandbox cards: one of each kind, one with `tied`, one place with a `scene`, one ruling with words.
2. Scripted lines through the peek endpoint: the right block each time (name, alias, DM reply, words at and away
   from the place, ruling words, arrival, the limit). No DM turn needed.
3. About twelve real sandbox DM turns: it makes up two things and files them with `[world]` (cards exist, in form);
   it writes `[note scene]` at a map change (the file has it); with no summary, the reminder comes once.
4. `POST /refresh`: the fresh conversation's start has tonight's summaries and the cards named in the kept exchanges.
5. Ten quiz questions about the made-up things after the refresh: every answer matches its card, nothing invented,
   "I don't have that in my notes" where there is no card. Pass: 10 of 10.
6. The Check Malus line; the scribe stand-in ran with the summaries at its head and kept their names as spelled.

**Build 2, the PC step:** a test card with a marked word in Truth and Secrets: the word appears nowhere in "What we
know" in a player login's view, and only known cards are there. Every entry "Places" held is a place card, and the
log's two headings point to the cards. A sandbox NPC with "How they talk": the summary carries the
line. Tone: set in his Gamemaster window, the next story prompt ends with it (prompt log), the fight desk's prompt
doesn't, a player window shows nothing, Check Malus shows it, clearing removes it. Owed after: his look at a sandbox
night for the voices.

**Build 3, the PC step:** install; the model downloads to J:; the test file passes at least 14 of 20 paraphrases
and 0 of 20 ordinary lines, with the threshold reported; the measured time a prompt with 200 cards (under 300 ms);
the model switched off breaks nothing; one sandbox line in other words ("the place with the broken wheel") brings
the "may be about" line for the right card.

## Usage (told to Dustin 2026-12-17, guesses, not measured)

About break-even now. World cards save nothing until the log's lists grow, maybe 2 to 5% by session 30 or so, by
keeping those lists out of what every request rereads. Scene summaries cost under 1% (a few lines a scene) and are
what lets #104 Build 4 move the handover note to Melchior (measured there at 2 to 4%). Cards bringing cards, sticky
cards, sample lines and the Tone line add maybe 1 to 3% together. Matching by meaning costs no Claude usage. Build 1's
usage lines count world cards brought and scene notes, so the usage report can say what it really is.
