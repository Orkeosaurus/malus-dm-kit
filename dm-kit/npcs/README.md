# NPC cards

One file per NPC the party deals with: `npcs\<slug>.md` (slug = the name in lower case with
hyphens, for example `greta-holm.md`). Written and edited by the DM with its normal file tools.
Files starting with `_` (like `_template.md`) and this README are ignored by the code.
The test sandbox keeps its own cards, same format, in `sandbox\npcs\` (journal "People you've met
(Sandbox)"); a reset puts them back to `sandbox\start\npcs\`. Never mix the two folders.

What reads them:
- The bridge (`panel\npc_cards.py`). In the campaign, when a prompt names a card's NPC (by `name`
  or an `aliases` entry, whole words, any case, a possessive such as "Marthe's" too), the DM is
  handed that card's short summary, after the DM Helper's digest: at most 3 summaries per prompt,
  each again only when the file has changed or 20 turns have passed. Any more cards named in the
  same prompt come as one line of names with their card paths. A new conversation's first prompt
  lists the card names, most recently changed first, up to 40; past that it says how many older
  cards there are and to Grep `npcs\` by name or place.
  The block is the DM's alone: never shown, never read out.
- The players' journal "People you've met" (Journal > Handouts): ONLY the `## Players know`
  text of cards with `met: true`, under the `name`, and the actor's picture when `portrait: true`,
  grouped by `group` (a family or faction as the party knows it, shown to them).
  Nothing else on a card ever reaches a player.

## Format

```markdown
---
name: <the name the party knows them by>
aliases: [<first name>, <a nickname>]
role: <what they are, GM's eyes: may be secret>
place: <where they are usually found>
status: alive            # alive | dead | gone
met: false               # true once the party has met them in play
source: <book and page, or "improvised <date>">
voice: <cast.json key, if they have one>
actor: <Foundry actor name, if one exists>
portrait: false          # true = show the actor's picture in "People you've met"
group:                   # family or faction AS THE PARTY KNOWS IT (shown to players); blank if none or secret
---
## At the table
- Spelled and addressed as: ...
- The table calls them: ...
- Tell: <one prop or habit>
- First line: <a question or a fear>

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

## Rules (the DM guide, "NPC cards", has the full version)
- "Feels about each PC" is the NPC's feeling. It never says what a PC feels, thinks or will do.
- "Players know" holds only what the PCs have seen and heard together. Something only one PC
  knows stays out until that PC shares it at the table.
- Book NPCs: a few of your own words plus the page. Never copy book text into a card.
- Dead and departed NPCs keep their card with the new `status`.
- A new campaign: move `npcs\` to `npcs-archive\<campaign name>\` and start empty.
