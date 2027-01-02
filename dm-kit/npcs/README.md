# NPC cards

One file per NPC the party deals with: `npcs\<slug>.md` (slug = the name in lower case with
hyphens, for example `greta-holm.md`). Written and edited by the DM with its normal file tools, and in play by blocks in its
reply that the bridge files (`panel\notes.py`, 2026-11-26): `[card <slug>]` writes a new card, `[note <card>]`
appends under "## Notes from play (to file)" (folded into the card at the hourly update), and `meet` sets
`met`, `token` and `seen_as`.
Files starting with `_` (like `_template.md`) and this README are ignored by the code.
The test sandbox keeps its own cards, same format, in `sandbox\npcs\` (journal "People you've met
(Sandbox)"); a reset puts them back to `sandbox\start\npcs\`. Never mix the two folders.

What reads them:
- The bridge (`panel\npc_cards.py`). In the campaign, when a prompt names a card's NPC (by `name`
  or an `aliases` entry, whole words, any case, a possessive such as "Marthe's" too), the DM is
  handed that card's short summary, after the DM Helper's digest: at most 3 summaries per prompt,
  each again only when the file has changed or 20 turns have passed. Any more cards named in the
  same prompt come as one line of names with their card paths. A session's first prompt lists the cards
  in play (`[Active cards ...]`: at the party's place, named in the last three sessions or in the
  open plot threads) and says how many more are on file, to Grep `npcs\` by name or place. A card a load wrote for an adventure (its
  `adventure: <slug>` line) is left out of the summaries and of the list while that adventure
  waits to be started, unless the card says `met: true` or the table is on a map that adventure
  prepared: any number of adventures can sit loaded, and only the people of the ones in play
  come to the DM. A started or finished adventure's cards come as any other card does.
  The block is the DM's alone: never shown, never read out.
- The players' journal "People you've met" (Journal > Handouts): ONLY the `## Players know`
  text of cards with `met: true`, under the `name`, with the person's known picture (the one their
  tokens wear), grouped by `group` (a family or faction as the party knows it, shown to them).
  Nothing else on a card ever reaches a player.
- Token looks (2026-11-20): the Malus Narrator module's looks.js reads every card (met or not) from
  the bridge's /looks on the GM windows of this PC, and every token tied to a card shows what the
  party believes: before `met: true` the `seen_as` description and a plain picture (`seen_token`),
  after it the `name` and the `token:` picture. A changed `name`, `met` or `token:` reaches every
  map within about 5 seconds. A token is tied by the Scene Maker (`cast` with `card`, `meet`), and
  by itself when it is the card's own `actor` or is named as the card.
- Matching by meaning (world cards #114 Build 3, `panel\meaning.py`): a player's line that means someone without
  naming them ("the deaf smith") is compared with the card's `name`, `seen_as`, `role` and `place`, and a close card
  comes to the DM as a "Maybe meant" line with its path, never its summary. Plain words there help it.

## Format

```markdown
---
name: <the name the party knows them by>
aliases: [<first name>, <a nickname>]
role: <what they are, GM's eyes: may be secret>
place: <where they are usually found>
status: alive            # alive | dead | gone
met: false               # true once the party has met them in play
source: <book and page, "improvised <date>", or for a PC who fell to Chaos "fallen PC, <date>, Core p. 183">
voice: <cast.json key, if they have one>
actor: <Foundry actor name, if one exists>
group:                   # family or faction AS THE PARTY KNOWS IT (shown to players); blank if none or secret
seen_as: <how the party would describe them before they know them: "Hooded man", "Innkeeper">
seen_token:              # optional: a plain picture key for the stranger look ("watchman"), or "unknown" (face hidden: a masked picture, never a question mark)
token:                   # the known picture: a key from foundry\token-pictures.json ("pedlar") or a file path (a woodcut)
rolled:                  # what code rolled: blank, owed, character, hireling, nemesis or none (see "A rolled character")
---
## At the table
- Spelled and addressed as: ...
- The table calls them: ...
- Tell: <one prop or habit>
- First line: <a question or a fear>

## How they talk
- Speech: <habits: pace, accent, tics>
- Words: <words or oaths they lean on>
- Lines: "<a sample line>" / "<another>" / "<a third, if any>"

## Wants
## Knows
- <fact>: tells freely | tells if pressed | hides | lies (says <what>)
## Secrets
## Feels about each PC
- <PC name>: <word> (<-3 to +3>). Why: <one line>
## Promises, debts and grudges
## What happened
- <real date> (<in-world date>): <one line>      (newest first)
## Players know
<The ONLY text that reaches the players: looks and manner, where they met, what the party
has learned. Written on purpose, in plain words.>
```

Attitude words, fixed so they stay comparable: hostile (-3), unfriendly (-2), wary (-1),
neutral (0), warm (+1), friendly (+2), devoted (+3).

`met: true` means the party knows who this is: met in play (a name to call them by, or real
dealings: a deal, a hire, fighting beside them), or known on sight. `name` is the name the party
knows them by, a false one included; the real one stays in `role` or Secrets. `token:` is picked by
what the party believes they are, never by `role` (the picker never reads it). Blank `token:` on a
met card: the person's own art when their actor has some, else the picture list's pick, the same
every time (the Scene Maker's `meet` answer gives the key to write in). The old `portrait:` line is
retired and ignored.

## Rules (the DM guide, "NPC cards", has the full version)
- "Feels about each PC" is the NPC's feeling. It never says what a PC feels, thinks or will do.
- "Players know" holds only what the PCs have seen and heard together. Something only one PC
  knows stays out until that PC shares it at the table.
- Book NPCs: a few of your own words plus the page. Never copy book text into a card.
- Dead and departed NPCs keep their card with the new `status`.
- A new campaign: move `npcs\` to `npcs-archive\<campaign name>\` and start empty; `world\` and `scenes\` go
  with it, as `world\` and `scenes\` inside that folder.

## How they talk (2026-12-20, world cards #114 Build 2)

How a recurring NPC speaks, so they sound the same every night: `Speech` (pace, accent, tics), `Words` (the words or
oaths they lean on) and `Lines`, two or three sample lines in quotes, split by ` / ` (or as bullets under `- Lines:`). A new card's
"How they talk" starts from their people's entry in `speech\` (code hands it with the `[How they talk ...]` block, #206) and
adds what makes this person different; cards already written keep their voice.
The card's summary carries the first sample line as `Says: "..."`, so the DM is handed it with the card. Write it with
the card of anyone recurring; an older card gets it at its next fold, from how that person already spoke in play (a
rolled Manner line is a good start). Lines are always the DM's own words: a book NPC's are in the book's spirit, never
the book's dialogue. Never a PC's lines. The `voice:` key (the spoken voice) is separate and unchanged. Nothing of it
reaches a player.

## A rolled character (2026-12-16, issue #96)

An improvised NPC who gets a card is rolled a small character once, from the books' own tables, by code
(`panel\quirks.py`, the DM Helper's `quirks` action). The frontmatter line `rolled:` says where that stands, and the
section `## Rolled` holds the lines. Only code writes either (`panel\rolled.py`); no player ever sees them.

| `rolled:` | Means |
|---|---|
| no line | every card made before 2026-12-16: left alone |
| blank | a book NPC, or a creature. On an improvised living person's card code turns it to `owed` before the next prompt, however the card was written |
| `owed` | code rolls at the DM's next prompt. Code sets it on a `[card]` block for an improvised person, on a first `meet`, and on a blank line as above |
| `character` | rolled: Trait, Motivation, Ambition, Quirk, Looks, Manner, Status, and by species Eyes, Hair, Dooming (Humans), Feature and From (Dwarfs) |
| `hireling` | the lines their hire rolled, copied: Template, Looks, Work ethic, Manner |
| `nemesis` | a greenskin leader's nemesis traits (issue #98) |
| `none` | the DM's word: no roll for this one |

A card with any value but `owed` is never rolled by code. The card's summary carries the main lines; the DM's how-to
is `guide\people\rolled.md`.
