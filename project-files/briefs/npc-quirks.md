# Build brief: a rolled character for recurring NPCs

Design thread "Roll quirks for recurring NPCs" (Fable, 2026-12-04). One build, on Opus in the cloud, then the PC
step. Spec issue: #96. Generic for any campaign.

## Where it came from

Dustin, 2026-12-04: "are you using the character tables for npcs". Today only hirelings are rolled (`hire` and
`place`: Up in Arms template, Physical Quirk, Work Ethic, Personality Quirk); for anyone else the DM may call
`spark {kind: "npc"}` and mostly does not. Asked whether every NPC should be rolled, he said "would a dm do that".
The answer he agreed to ("hmm sure"): no, a good DM gives a quirk or two to the people who matter and leaves
passers-by a name and a voice. So the roll happens **only when an NPC becomes recurring**, the same moment their
token stops being a stranger (#22), and code does it, so the DM never has to remember.

## Goal

Every improvised NPC who gets an NPC card has a small character rolled once from the books' own tables, kept on the
card, handed to the DM with the card, and hidden from every player. No model turn, nothing in chat, no stat
changed.

## Decisions

**Asked 2026-12-04; Dustin, 2026-12-04 9:13 PM ET: "recc. use every table that fits". Don't re-ask:**

1. **Which tables: every table that fits a person.** The recommended five (the GM Screen booklet's character table,
   one roll a column, and an Up in Arms look) plus every other roll table in his books that describes a person. All
   226 world tables were gone through; the set is under "The tables" below, with what was left out and why.
2. **The dark results stay in**, as true facts, hidden from every player, Dustin included: "Hides a minor mutation",
   "Speaks prayers to Darker powers" (Quirk column), "slowly developing a mutation" (Physical Quirks 13) and, now that
   Personality Quirks are in by answer 1, "Suffers from a Mental Corruption" (51-55). About one recurring NPC in
   seven carries one (it was one in twelve on the five tables he was asked about; told to him 12-04).

**Settled from his standing rules and told to him (no objection asked for twice):**

3. **When.** Once, when an improvised NPC gets their card: a `[card <slug>]` block filed in play, a `meet` that turns
   a card `met: true`, or a card the DM writes in prep for someone it knows will matter. The guide's card rule is the
   test of "recurring": a name and real dealings, or sure to come back. No card, no roll: passers-by, crowds and
   nameless foes get nothing.
4. **Book NPCs are never rolled by code.** A card whose `source:` is a book keeps the book's character. The DM may
   ask for a roll for one the book only names (a name and a stat block, no character at all).
5. **People already in play are left alone.** No pass over existing cards: what the table has seen of them is their
   character.
6. **What was said or shown stands.** A roll made after the party has seen someone is what shows on knowing them
   better ("you notice now..."). One line that flatly contradicts what was said or shown is rolled again on the DM's
   word.
7. **A roll never touches a stat block**, an item or a number, and never changes a book fight. A missing hand or eye
   is looks; if that person ever tests, the DM sets the difficulty with Core p. 180 in mind.
8. **Hidden from every player.** The rolled lines are the DM's alone, like NPC state (#24). A look reaches "Players
   know" only in the DM's own words once the party has seen it.
9. **One roll set per NPC, never two.** A hireling keeps the lines `hire` rolled. An Orc or Goblin boss who will come
   back gets the Tribes and Tribulations nemesis traits (sibling design "Give greenskin leaders nemesis traits"), and
   nothing from this build. Greenskins, beasts, monsters, daemons and the undead are never rolled here.
10. **Queue.** Not placed by Dustin, so at the END of the build queue.

## How it works

**The marker.** A card frontmatter line says what was rolled, and both this build and the nemesis build read it:

    rolled:            # blank: nothing asked (book NPCs, and every card made before this build)
    rolled: owed       # code will roll at the next prompt
    rolled: character  # this build's lines
    rolled: hireling   # the lines hire rolled, copied
    rolled: nemesis    # the greenskin build's
    rolled: none       # the DM's word: no roll for this one

A card with any value but `owed` is never rolled by code. Whoever writes first wins.

**The tables** (exact world table names; one roll each; a table the person's species has none of is skipped):

| Line on the card | Table | Book | Who |
| --- | --- | --- | --- |
| Trait | "Character Trait" | GM Screen booklet (Core module) | everyone |
| Motivation | "Character Motivation" | same | everyone |
| Ambition | "Character Ambition" | same | everyone |
| Quirk | "Character Quirk" | same | everyone |
| Looks | "Physical Quirks" | Up in Arms p. 116 | everyone |
| Manner | "Personality Quirks" | Up in Arms p. 117 | everyone |
| Status | "Beyond the Social Norm" | Core p. 50, written for NPCs | everyone |
| Eyes | "Eye Colour - <species>" | Core character creation; a Dwarf: the Dwarf book's (1d100) | Human, Dwarf, Halfling, High Elf, Wood Elf |
| Hair | "Hair Colour - <species>" | same | the same five |
| Dooming | "Dooming" | GM Screen booklet p. 28 (every Human child has one, Core p. 206) | Humans |
| Feature | "Distinguishing Features - Dwarf" | Dwarf book, Children of Grungni | Dwarfs |
| From | "Place of Origin" | same | Dwarfs |

Left out, and why: "Work Ethic" and "Hireling Templates" (about an employee: a hireling keeps them); the Career,
Species and Talents tables (stats come from a book stat block only, his rule); the name tables (they have a name);
"Job Generator - Personality" (the employer of a rolled contract, `spark`); "Familiar Personality" (a wizard's
familiar); the mutation and corruption tables (only to settle a rolled mutation, the DM's draw); "How Do I Know You
Again?" (ties between PCs); the nemesis tables (greenskin bosses, #98). A module bought later that brings a table
describing a person joins the set: the set is one list in the code, by table name, book and who it fits.

**The results** sit in a card section, `## Rolled`, that only code writes and no player ever sees
(`npc_cards.public` passes only "Players know", unchanged). The section is shared with the nemesis build: each build
writes its own lines there and leaves the other's alone.

    ## Rolled
    - Trait: Gloomy
    - Motivation: Revenge
    - Ambition: To restore the family name
    - Quirk: Deeply in debt to the wrong people
    - Looks: Missing more than half of their teeth (Up in Arms p. 116, roll 68)
    - Manner: No respect for personal space (Up in Arms p. 117, roll 31)
    - Status: Standard Reactions (Core p. 50)
    - Eyes: Pale Blue
    - Hair: Dark Brown
    - Dooming: <the entry> (roll 41)

A short entry is written whole (the character table, eyes, hair, status, a Dooming's one sentence). A Looks or
Manner entry is its first sentence with its roll, so the rest is one `table {name, roll: N}` away and no card carries
a paragraph of book text. Code never changes another section of a card.

**Who is owed a roll** (one pure function, tested in the cloud): `source:` starts with "improvised", `status: alive`,
no `rolled:` value, and the person is one of the Empire's peoples (species from the tied token's actor or the card's
`actor:`; with neither, no greenskin or creature word in `role` or `seen_as`).

- The bridge sets `rolled: owed` when it files a `[card]` block for such a person, and when a `meet` answer names
  `met` as "not yet" on such a card (a `meet` on someone already met never rolls: decision 5).
- For a prep card written with the Write tool, the DM writes `rolled: owed` itself (the template says so), or calls
  the helper (below).
- A hireling's card (the name is in the DM Helper's hire record): code writes `rolled: hireling` and copies the
  Template, Looks, Work ethic and Manner the hire rolled. No new dice.

**The roll.** Before each DM prompt the bridge looks for `owed` cards in that conversation's own card folder (the
campaign's or the sandbox's, never mixed) and runs the DM Helper's new action in the table GM's window, the way it
runs a Do line. No GM window: the card stays `owed` and is tried again at the next prompt, so a bridge restart loses
nothing. The action draws each table with the helper's own silent `draw` (no chat card, no popup, no sound).

- No doubles while another fits, on Trait, Motivation, Ambition, Quirk, Looks and Manner: a result already on
  another living card of the same space is drawn again, up to three times a line (the bridge passes what is taken).
  "Looks unremarkable" and "balanced personality" may repeat. Eyes, hair, Status, Dooming and From repeat freely.
- A result that cannot fit is drawn again: "mistaken for a Dwarf" on a Dwarf, "mistaken for an Elf" on an Elf.
- Species comes from the tied token's actor or the card's `actor:`. Unknown species: the species lines (Eyes, Hair,
  Dooming, Feature, From) are left out and the answer says so; `quirks {card, species: "<species>"}` adds them later.
- The Dwarf book's ±5 on a Dwarf's hair and eye rolls by homeland is applied from the rolled From line when the build
  can read the homeland off it cheaply; if not, it is left out and the brief's build notes say so.
- A die inside a result is rolled and written ("in 1d10 months": "in 4 months, from <game date>").
- When the person has an actor of their own (the card's `actor:`, named as the card), the lines also go in its GM
  notes, as `hire` does. A shared stat-block actor is never written.

**The DM Helper action** `quirks`:

| Call | Does |
| --- | --- |
| `{card: "<slug>"}` | Rolls now for a card with no roll (a prep card, a book NPC the book only names). Refuses a card that has one, a hireling, a greenskin or a creature, and says why. |
| `{card, again: "<line>"}` | Draws that one line again (decision 6): `trait`, `motivation`, `ambition`, `quirk`, `looks`, `manner`, `status`, `eyes`, `hair`, `dooming`, `feature`, `from`. The old result is kept in the answer, not on the card. |
| `{card, drop: "<line>"}` | Takes one line off the card, when what the table has seen already settles it (their picture shows red hair; the DM said where the Dwarf is from). |
| `{card, species: "<species>"}` | Adds the species lines for someone whose species code could not read. |
| `{card, none: true}` | Writes `rolled: none`. |

Its answer is a line the bridge files, in the form `meet` already uses ("Card npcs\<slug>.md rolled: ..."), so the
card is written by the bridge alone. That route (a helper answer that makes the bridge set one frontmatter line and
write lines under `## Rolled`) is built once, in `panel/notes.py` or beside it, for both this build and the nemesis
build (spec #98, queued right after this one): this build runs first and makes it, #98 reuses it.

**How the DM gets it.** The prompt after a roll carries one line in the DM Helper's block: who was rolled, the
lines, and "what the table has already seen of them stands". From then on the card's summary carries a short
"Rolled:" piece with Trait, Motivation, Ambition, Quirk, Looks and Manner in a few words each (the summary may grow
from 600 to 800 characters); Status, eyes, hair, Dooming, Feature and From stay on the card, which the DM reads
before describing someone closely. No extra turn is spent.

**What the DM is told** (a new part `guide/people/rolled.md`, 3 KB at most, listed in `parts.json`, brought with the
`quirks` answer and with the roll's line; the guide itself is 476 bytes under its cap, so its "Every NPC has a
reason" point is reworded at the same length to point here):

- The lines are true and yours alone. Trait and Manner are how they come across. Motivation and Ambition are why
  they act (GM Screen booklet p. 3). The Quirk is a hook or a secret that comes out when the story gives a reason,
  never forced. Looks, eyes, hair and a Dwarf's feature are said the next time the party looks at them, then written
  into "Players know". Status is how they treat rank (Core p. 50): you apply its +/-10 when you set a difficulty.
  A Dooming is what a priest of Morr foretold of their death: theirs to fear or to tell, yours to echo if they die.
- Two lines that pull against each other (Honest, and a liar's manner) are a person with two sides: play both.
- What was said or shown stands; `again` for one line that cannot be squared with it, `drop` for one already settled.
- Whatever a line leaves open is yours to decide, and goes on the card the moment you do: the rest of "To make enough
  money for...", who they resemble, who they really are ("Not who they say they are", under Secrets), which mutation
  or Mental Corruption (as `digests/tables-index.md` says for a mutant NPC).
- A dark secret is not a plot to run. It is there to be found, with fair warning, when a PC looks closely.
- `spark {kind: "npc"}` stays for ideas about someone who has no card.

## Out of scope

Rolling book NPCs by code; passers-by, crowds, nameless foes; a pass over the people already met; random careers,
stats or trappings (stats come from a book stat block only); names; the nemesis traits themselves (the sibling
build); the hire roll; changing a token picture to match a look; showing any rolled line to players; a person's age
and height (the books give formulas for those, not tables); a line on the
"Who is here" roster or the turn sheet; turning the slow mutation into an offstage clock by code (the DM may).

## What it touches

- `dm-kit/foundry/dm-helper.js` (the `quirks` action; **shared**).
- `dm-kit/panel/notes.py` (`owed` on a filed card and on a first meet; writing the marker and the section),
  `dm-kit/panel/npc_cards.py` (reads `rolled`, the summary piece), `dm-kit/panel/bridge.py` (the owed pass before a
  prompt, the one line for the DM; **shared**).
- `dm-kit/npcs/README.md`, `dm-kit/npcs/_template.md`, and the sandbox's copies of both.
- `dm-kit/CLAUDE.md` (**shared**, runs alone on it; same length), new `dm-kit/guide/people/rolled.md`,
  `dm-kit/guide/parts.json`, `dm-kit/guide/hirelings/hiring.md` (one line: a hireling's card gets its lines by code),
  `dm-kit/digests/tables-index.md` ("Already rolled by a helper action").
- Tests: `dm-kit/panel/test_notes.py`, `test_npc_cards.py`, `test_pages.py`; a new `tools/test/dm-helper-quirks.test.mjs`;
  a PC test under `dm-kit/build-test/npc-quirks/`.
- Nothing in the world's data except an own actor's GM notes; no module, no macro besides the DM Helper.

Meets: token art (#22: `meet` is one of the three moments, its answer is not changed), NPC state (#24: state stays
where, doing and next; the character lives on the card, the one record that follows a person across maps), the
nemesis build (`project-files/briefs/nemesis-traits.md`: the `rolled:` marker, the shared `## Rolled` section and the
one route to the card, agreed between the two threads 2026-12-04; its changing numbers live in the DM Helper journal,
not on the card), Do lines (#56: the card block and the
bridge's way into the GM window).

## How to check it worked

In the cloud, before the push: the panel and node suites as `CLAUDE.md` lists them. New tests cover who is owed (an
improvised card yes; a book source, a met card met again, a card with any `rolled:` value, a greenskin, a hireling
no), the marker and its own lines written with every other line of the card byte for byte the same, `public()` never passing
a rolled line, the summary piece, no doubles, the Dwarf and Elf redraw, which tables each species gets (a Human
no Feature, a Dwarf the Dwarf book's eyes and hair and no Dooming, an Ogre the seven lines everyone gets, an unknown
species no species lines), `again` and `drop` changing one line only, and the guide still under its cap with the new
part listed.

The PC step, on the sandbox only, nobody in the game (`docs/agents/pc-step.md`):

1. A test turn files `[card zz-quirk-one]` (improvised): the card says `rolled: owed`, and after the next prompt
   `rolled: character` with every line a Human gets, each one a real entry of its table (checked against the
   world's tables with `world-change.mjs read table.get`). Nothing appeared in chat. "People you've met (Sandbox)" shows none of it.
2. A Dwarf stranger is cast with a second improvised card and met: the same, by the `meet` route, with a Dwarf's
   lines (the Dwarf book's eyes and hair, Feature, From, no Dooming).
3. A card with a book source, a card for an Orc, and a card already `met: true` that is met again: none is rolled.
4. A hired hireling's card: `rolled: hireling` with the hire's own lines, no new dice.
5. `quirks {card, again: "looks"}` changes that line only; `{card, drop: "hair"}` removes that line only;
   `{card, none: true}` on a third card stops the roll.
6. One real sandbox turn with the DM in which it invents a named person the party deals with: the line reaches the
   DM and its next reply plays them by it without reading any of it out.
7. Cleanup moves the test cards out (cards are files: moved aside, not deleted) and bins the test actors.

A pass is recorded here, in the issue and in project memory.

## Build notes (2026-12-16, thread "Build rolled character for recurring NPCs")

Built on branch `claude/project-thread-fqixtu`; the PC step is `node dm-kit/build-test/npc-quirks/test-quirks.mjs`
(after the deploy, a bridge restart and the Gamemaster window's reload). Where the build differs from the text above:

- **The route.** The card writing is `panel/rolled.py` (`GET`/`POST /rolled`), shared with nemesis traits #98. The
  helper itself posts its card line there, so a tool call and a Do line write the same way. The bridge side of this
  build is `panel/quirks.py` (`GET /quirks` for what the helper needs of a card, the owed pass before a prompt).
- **The pass** waits 12 seconds at most for the table's window, rolls four cards a prompt, backs off five minutes when
  no window answers, and leaves a card the helper refused three times to the DM's own call. A roll that lands late is
  told with the next prompt.
- **Who is a creature.** A card with no token is judged by its `role` and `seen_as` only (never the name): greenskins,
  the undead, daemons and monsters anywhere in them; an everyday animal only as what the card is ("the miller's dog",
  not "Man with a dog"). With a token or `actor:`, the sheet's species decides. `quirks {card, species: "Human"}` on a
  card with no roll rolls the full set as that species, whatever the card's words say.
- **Do lines.** Only `{card}`, `{card, species}` and `{card, none}` run as a Do line; `again` and `drop` are tool calls,
  because their answer (the old line) is what the DM needs.
- **A hireling's card** is found by the card's name or an alias in the DM Helper's hire records; `quirks {card}` on one
  copies the hire's lines (it does not refuse).
- **Left out:** the Dwarf homeland's +/-5 on hair and eyes (the tables are drawn plain); a guard against the pass and
  the DM's own call rolling the same card in the same few seconds (the later write wins, line by line).
- Check 1's "real entry" test reads the world's tables in the hidden login's page, not with `world-change.mjs`.
- **A card written by hand** (PC step run 2: the DM used the Write tool and a `meet` by tool call, so no `[card]`
  block and no Do line passed the bridge). The pass now marks any improvised, living person's card whose `rolled:`
  line is there and blank; the template carries that line, cards from before the build have none and are left alone.
  A creature's card loses the line when the helper clears `owed`, so it is not marked again.

**PC step PASSED 2026-12-16** (run 3 at b9c62ba, `node dm-kit/build-test/npc-quirks/test-quirks.mjs`, all checks 0 to 7,
sandbox only, hidden Claude login as the table). Run 1 failed on the test's own card reader; run 2 on check 6 (the
card written by hand, above). In check 6 the DM played a rolled "Missing an eye" as something seen, read nothing out.
