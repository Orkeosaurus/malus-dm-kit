# Brief: How each people and trade talks

Status: **READY**. Both rounds are answered (2027-01-01 ET): round 1's eight questions "recc" at 10:12 PM, round 2's 82 sample lines "looks good" at 10:19 PM. Don't re-ask.
Two builds, in order, at the END of the queue (after #215's). His yes before each PC test. Design thread: "Design how each race and profession talks" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #206. Research: `project-files/research/how-races-talk.md` (don't research it again). Lines: `project-files/research/npc-speech-samples.md`.

## Goal

An Orc sounds like an Orc, a Dwarf like a Dwarf, a Halfling like a Halfling, and a priest not like a thief. Dustin: "orcs should talk like proper orcs,
dwarves like dwarves, elves like elves, halflings like halfings", "goblins would be snivelling", "orc leaders would be bossy and full of themselves", "and
profession, etc", and "you didnt do every race": every people in his books is in.

## Decisions

**Round 1 (Dustin, "recc"):**
1. Accent on the page: medium for Orcs and Goblins ("Shiny 'at. You da boss 'ere?"), light for everybody else. Dwarfs say "aye", "lad", "manling"; no spelled-out Scots or Yorkshire.
2. Which wins: the person's own card, then their people, then one touch of trade. Province is a light touch, humans only.
3. Trades: about fifteen broad kinds, every career in his books placed in one of them.
4. NPCs may be rude to a player's character about their race, with the Old World's own insults, and each people treats the others differently. No real-world slurs
   ("panzee" is out: it comes from one).
5. Foes talk in a fight: one short line at most each Round, for the whole fight and not for each foe, when something happens (the start, a bad wound, winning, running away).
6. Now and then someone breaks the mould, when the DM has a reason. Two Dwarfs in one room never sound like the same Dwarf.
7. Thieves may use real old thieves' cant, a word here and there, when the line makes the meaning clear. It is English history, not from his books; he said yes.
8. The spoken voice follows too, as a second build, once he is happy with the words.

**Settled by Claude, told to him:** all peoples go in at once; High and Wood Elves are two entries; code hands the DM the right entry; the players' own characters are never touched.

**Round 2 (the sample lines):** "looks good", no line marked, the thin ones pointed out to him by number. So `npc-speech-samples.md` is the measure of the sound: each entry carries its line from there, and what the
build writes new (to others, in a fight, a second line) has to sound like the same person.

## The design, Build 1: the words

- **The entries.** New folder `dm-kit/speech/`, one file for each group of the samples page (greenskins, dwarfs, elves, small-and-big, skaven-and-wild, dead, chaos, lands, trades), one
  `## <people>` section each, 700 bytes at most, always the same lines:
  - `is:` the words that mean this people or trade (names, the system's species, careers)
  - `How:` pace, sentence length, manner · `Returns to:` · `Words:` three to five · `Never:`
  - `To others:` how it treats Dwarfs, Elves, Halflings and humans, with its insult for each
  - `In a fight:` what it shouts about, one sample · `Lines:` two samples, in our own words
- **The rules that hold for all** are `dm-kit/speech/_rules.md`, 900 bytes at most, handed over with the first entry of a conversation: decisions 2, 4, 5 and 6, "a habit, not a joke", "an
  accent is not a stupid person", never for a player's character, and **a disguise**: someone who hides what they are talks as what they pretend to be, with one slip at most.
  A named greenskin leader's nemesis traits (#98) and a card's rolled character (#96) are the person, so they win over the entry.
- **Code hands them over** (`panel/speech.py`, new, made like `world_cards.Recall`): a block `[How they talk, from the DM Helper. Yours alone.]` on the DM's prompt, for
  1. whoever a player's character can see on the map: `view.js` gives a short list (shown name, actor name, species, career; no player's character, nobody down), `watch.js` posts it with the table's state;
  2. the NPC cards this prompt already carries (their role, `seen_as`, actor);
  3. a name the DM itself tagged in its last reply (`{Dwarf smith}`), for someone who stands on no map.
- **How a name becomes an entry:** the longest `is:` phrase wins, read in the actor's and the token's name, then the species, then the career. So "Troll Slayer" is a Slayer and no Troll, a "Rat Catcher" is a
  human and no Skaven, a "Chaos Dwarf" is no Dwarf, an "Orc Boss" is not any Orc. A human gets the trade, and the land if one is named. Nobody found: nothing is handed over, and the DM does as today.
- **How much:** three entries a prompt at most, each once a conversation, again when its file changed or after 30 prompts while that people is still there. An entry is about
  270 tokens, so a usual night costs one to two thousand tokens in a conversation. A guess, to be measured in the PC step.
- **A fight:** the entries of the foes come with the fight's first prompt. The fight desk (sandbox) has its own memory of what it was handed, one for each fight, as it has for cards. Routine blows told by code say nothing new.
- **The guide** gets one line under "Your voice", where the quirk of speech is. `npcs/README.md` gets one sentence: a new card's "How they talk" starts from the people's entry and adds what makes
  this person different. Cards already written keep their voice.
- **Switch:** `"speech": true` in `watch-config.json`.

## The design, Build 2: the spoken voice (after Build 1 is on main)

- `cast.json` gets a `peoples` block: pitch, pace and a small pool of voices for each, used only for a speaker with no voice of their own. First guess: Orcs slow and deep, Goblins and Skaven quick and high,
  Dwarfs deep and level, Halflings quick, Ogres slowest and deepest, Elves level and a little slow.
- The bridge puts the speaker's people in the voice's job file; `voice.py` uses it. **By what the party sees, never by the secret:** a vampire posing as a merchant speaks in a merchant's
  voice. Entries for those who can pass as human carry `hides: yes`, and code then goes by the shown name only.
- Greenskin lines are made twice, as written and with plain spelling ("the" for "da"), and Dustin picks which one the narrator reads.
- He picks by ear from one page of clips, a line for each people, before it goes live. It is the one part only his ears can judge. ElevenLabs has no pitch setting, so there only voice and pace follow.

## Out of scope

Anything a player's character says. New languages (Polyglot has them). The roll desk. Copying a book's, a novel's or a game's lines. A list of every career with a voice of its own. Foes who bargain or surrender by code.

## What it touches

Build 1: new `dm-kit/speech/`, `panel/speech.py`, `test_speech.py`; `view.js`, `watch.js`, `bridge_eyes.py` (the list in the table's state), `bridge_prompt.py` and `bridge_fight.py` (the block), `watch.py` (the switch),
`npcs/README.md`, one line in `dm-kit/CLAUDE.md` (123,017 of 128,000 bytes used on 2027-01-01). Shared, one build at a time: `bridge_prompt.py`, `dm-kit/CLAUDE.md`, `watch.js`.
Build 2: `voice/cast.json`, `voice/voice.py`, `bridge_whispers.py` (the voice's job file).
The builds before it (#214, #215) touch none of Build 1's own files but the guide (#215, a row), so Build 1 can be coded beside them; the PC tests keep the queue's order.

## How to check it worked

- **Cloud:** every entry has all its lines and fits its size; every people in the research page and every trade has one; each Core career and each creature in the bestiary digests lands on the right entry or on none, with the
  traps above as tests; a player's character, and someone hidden, is never in the list; three at most, once a conversation, again after a change; nothing handed over with the switch off.
  The words "panzee" and the like are refused by a test.
- **Nothing copied:** every sample line is searched for in the digests (cloud) and in the book and novel texts on the PC (`Malus DM\lore\text`, read only) before the PC step counts as passed.
- **PC, sandbox:** six strangers on one map (Orc boss, Goblin, Dwarf, High Elf, Halfling, human thief), one real DM turn each, and one fight with a greenskin. Names are taken off the lines and a fresh Claude, given only
  the list of peoples, says who spoke. It should get nearly all. The same six are asked once with the switch off, for the difference. Count foes' lines in the fight: one a Round at most.
- **PC, a disguise:** a cultist who poses as an innkeeper: the DM's line does not give them away.
- **His look** goes on `project-files/playtest/sandbox-night.md`: a talk with a Goblin, a Dwarf and an Elf, and one Orc fight.
