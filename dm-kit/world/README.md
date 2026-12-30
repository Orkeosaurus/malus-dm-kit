# World cards

One file per thing the DM made up that lasts and is not a person: `world\<slug>.md` (slug = the name in lower
case with hyphens, `the-crooked-mill.md`). People stay NPC cards (`npcs\`); no PC ever gets a card (a PC's history
belongs to their player). A slug is unique across `npcs\` and `world\`, so `[note <slug>]` always finds one card.
Files starting with `_` (like `_template.md`) and this README are ignored by the code. The test sandbox keeps its own
cards, same format, in `sandbox\world\`; a reset puts them back to `sandbox\start\world\`. Never mix the folders.

Five kinds (brief `project-files/briefs/world-cards.md`, decisions 1 to 5):

| kind | for | status |
|---|---|---|
| `place` | a town, an inn, a ruin, a camp | standing, ruined or gone |
| `group` | a gang, a guild, a cult cell, a noble house | active, broken or gone |
| `thing` | a named object that matters | who has it now |
| `lore` | a rumour, a local custom or law, a legend, a past event | open or settled |
| `ruling` | a settled ruling, one per subject (a provisional one stays in the log until checked) | |

- **Book places and groups** get a card only once play adds to them or changes them: the card holds the page and
  what play added, never the book's text. A loaded adventure's places keep their scene notes, and world history stays
  in the timeline: a card points to those and never copies them. A book's facts stand: a card adds, never contradicts.
- **Lore keeps its truth.** "Said" is what people say, "Truth" what is really so, both decided when the card is made.
  A false rumour stays false; a true one never drifts.
- **Rule Zero.** No card says what a PC thinks, feels or will do. "Players know" holds only what the party learned
  together; what one PC alone knows stays out until that PC shares it at the table.

Written by the DM with its file tools in prep, and in play by blocks in its reply that the bridge files
(`panel\notes.py`): `[world <slug>]` ... `[/world]` writes a new card in this form (only when no card of that slug
exists in `npcs\` or `world\`), and `[note <slug or name>]` appends under "Notes from play (to file)", folded into
the card at the hourly update and after the session. "Players know" and `known: true` stay the DM's own Edit.

What reads them: the bridge (`panel\world_cards.py`). A card's summary (at most 500 characters) comes on the DM's
next prompt, after the NPC cards, in `[World cards, from the DM Helper. ...]`:
- by its `name` or an alias in a player's line, in code's lines (the digest, alerts, travel drops) or in the DM's own
  reply before;
- by its `words` (whole words, an ending allowed) in a player's own words: a ruling's anywhere, any other card's only
  while the party is at its `place` (a place card: at itself);
- on arrival: the place card for the table's map (a `scene:` entry, or the card's name equal to the map's name; on
  a travel map, the place a drop named last), with its `tied:` cards and the NPC cards whose `place` is it.
One step of ties only. Three summaries a prompt, the rest as names and paths; once a conversation, again when the
file changed or after 20 prompts while the party is still at the place. A session's first prompt lists the cards in play
(`[Active cards ...]`), these with the NPC cards. Nothing else on a card reaches a player: a card with `known: true` and a "Players know" shows its name and
that text, nothing else, in the players' journal "What we know" (Journal > Handouts; the sandbox's "What we know (Sandbox)"),
kept by the narrator module's known.js from the bridge's `GET /known` (#114 Build 2).

**Matching by meaning (#114 Build 3, `panel\meaning.py`).** A player's own line in other words ("the place with the
broken wheel") is compared with each card's `name`, aliases and `about` (an NPC card's name, `seen_as`, `role` and
`place`) by a small model on the PC's processor. A close card that the prompt did not already bring comes as one line,
`[Maybe meant, matched by meaning, not by name (read the card before you answer): <name> (<path>)]`, at most two a
prompt, each once a conversation, never its summary. So write `about` as what the card is in plain words: it is what
a player's words are matched against. The switch: `panel\world-config.json`.

## Format

```markdown
---
name: <the name the table uses, a local or false name included>
kind: place              # place | group | thing | lore | ruling
aliases: []
words: []                # at most 10 plain words or short phrases
place:                   # the place card this belongs to (its name or slug); blank for none
scene: []                # a place card: the Foundry scene names that are this place
tied: []                 # at most 5 other cards (world or NPC slugs) brought with this one
status:
known: false             # true once the party has learned of it
source:                  # "improvised <date>", or a book and page
about:                   # one line, GM eyes: what it is (the summary's first line; matched by meaning)
---
## What it is
## Said                  (lore)
## Truth                 (lore)
## Ruling                (ruling: the ruling, the page checked, the date)
## Secrets
## What happened
- <real date> (<in-world date>): <one line>      (newest first)
## Notes from play (to file)
## Players know
```

Sections a kind does not use are left out. A card with `words` and no `place` (other than a place or a ruling)
never counts its words: the cloud tests say so.

A new campaign moves `world\` into `npcs-archive\<campaign name>\world\` with the NPC cards (`npcs\README.md`).
