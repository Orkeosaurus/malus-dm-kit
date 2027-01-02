# Malus

Dustin's Warhammer Fantasy Roleplay 4e game in Foundry VTT, run by Claude as the Game Master (the DM).
This glossary fixes the words the repo's briefs, tickets and code use for its domain.

## Campaign memory

**Campaign memory**:
Everything the DM keeps so a campaign stays consistent: what happened, people, places, promises and
debts, rulings and made-up facts, the GM-only plan, what the players can look up, and what happened
earlier on the same night.
_Avoid_: DM memory, notes

**Project memory**:
The record of Dustin's decisions about how Malus is built, kept for Claude's own project threads
(`project-memory/`). It is never part of the game and the DM never reads it.
_Avoid_: memory (on its own)

**Start-of-session reading**:
The records the DM reads in full before every session, before anything is played. It holds where
things stand now and what tonight needs, never history, and stays under 60 KB of records, counted
by code (the DM's instructions are not counted).
_Avoid_: context, hot memory

**Active list**:
The short list, built by code before each session and handed to the DM, of the people, places and
threads on file that are tied to the current place, the open plot threads or the last three
sessions. Part of the start-of-session reading. Everything else on file is still handed over when
its name comes up.
_Avoid_: index, name list

**Session file**:
One session's record, whole: its write-up, its stars and wishes and its XP rows, word for word. The log keeps the
newest three sessions; code moves every older one into a file of its own in `sessions\`, and nobody shortens one.
Searched when an old fact is asked for, never read at the start of a session.
_Avoid_: archive, condensed log, summary

**Chapters**:
The DM's story so far: one page, `chapters.md`, with one short paragraph for each finished chapter of the campaign,
written once when the chapter closes and never rewritten. Part of the start-of-session reading. The finished
chapter's plan is kept whole in `arc\`.
_Avoid_: story-so-far (that is the scribe's file), summary

**Card**:
A record about one thing in the campaign, kept the same from session to session and handed to the DM
when its name comes up. People have NPC cards; once world cards are built (brief `world-cards.md`), places,
groups, things, lore and settled rulings have world cards. No PC ever has a card.
_Avoid_: profile, sheet (a sheet is a Foundry character sheet)

**World card**:
A card for anything the DM keeps that is not a person: a place, a group, a thing, lore (a rumour, custom, legend
or past event, with what people say and the truth) or a settled ruling. Brought to the DM by its name, by a few
words at its place, on arrival, or tied to another card one step away. Its "Players know" is the only part players
may see.
_Avoid_: lorebook, world info, lore entry

**Scene summary**:
Two to four lines the DM writes when a scene ends, filed by code into that night's file. The record of the night
that a refresh, the write-up, the recap and the local model start from; the scribe's notes are only its backup.
_Avoid_: recap (a recap is the players' handout), scribe notes

**Tone line**:
One short line Dustin sets, at the owner's seat or in his Gamemaster window, that ends every prompt to the story DM until he clears it.
Mood only, never above Rule Zero, the rules or a book.
_Avoid_: author's note

**Compaction**:
Claude Code shortening the DM's conversation on its own when it grows too long, which can drop
detail from earlier in the night ("the squeeze" in plain talk).
_Avoid_: summarising, context reset

**Scribe notes**:
The running notes the local model writes during play. A memory aid only; the DM's own records win
where they disagree.
_Avoid_: session log, transcript

**Action log**:
The timestamped line-per-action record Foundry writes of everything done in the world. Searched,
never read whole.
_Avoid_: chat log, history

**Look-up**:
A part of the DM's guide kept out of the guide itself and read only when its moment comes:
brought onto the DM's prompt by code when an event raises it, on the answer to the DM's own tool call, by a
word trigger, or opened by the DM from the guide's "Look-ups" table. The fight desk is brought a few of its own.
_Avoid_: lazy load, appendix

**Word trigger**:
A part's short list of words (`"words"` in `parts.json`) that brings it when a player's own line or whisper
matches one, for a moment only a player's words announce (a jump, one PC attacking another). Never read on the DM's
reply or on code-made text. `{pc}` in a phrase stands for another PC's name.
_Avoid_: keyword, intent detection

**Part**:
One look-up file, `dm-kit/guide/<subject>/<part>.md`, 3 KB at most, starting with a "When:" line
and listed in `dm-kit/guide/parts.json`.
_Avoid_: section, chunk

## Changing the world

**World change file**:
One JSON file in `world-changes/` holding a build's one-off change to the Malus world's data, as a
list of named steps, run in the PC step through World CLI. The folder is the record of every such
change.
_Avoid_: migration, patch script

**The runner**:
`tools/world-change.mjs`, the only thing that sends commands to World CLI: it checks, rehearses,
backs up, runs a change file step by step and can undo it.
_Avoid_: the CLI (that is World CLI itself)

**Build bin**:
The flagged "Build bin" folder (one per document type) a build moves a whole document into instead
of deleting it, renamed "(bin) <name>". Only Dustin empties it.
_Avoid_: trash, recycle bin

## Handouts

**Handout** (also **paper**):
One thing on paper in the story that players can open in Foundry: a letter, a bill, a note, a map.
One file in `handouts/`, one journal once it is handed over. Players say "paper"; the files and
code say "handout".
_Avoid_: document, journal (that is only where it lives in Foundry)

**Holder**:
The one PC who has a paper in their keeping, or nobody (it hangs on a wall, burned, was taken).
_Avoid_: owner (Foundry's word for a permission level)

**Reader**:
A PC who has been handed or shown a paper. A reader's player can open it for good, also after the
paper is gone. Being a reader is not the same as being able to read it.
_Avoid_: recipient, viewer

**Prepared paper**:
A handout file no PC has been handed or shown yet. Nothing of it exists in Foundry.
_Avoid_: draft, hidden handout

**Letter**, **mail**:
A letter is a paper a player wrote (`/letter`) or a prepared one somebody sends; the mail is what takes either over the days
its road takes (`mail`, `malus-narrator/mail.js`, 2027-01-01). **On the way**, **lost**, **waiting** (it arrived, its PC has
moved on) and **arrived** are its states, known to the DM alone. A player's **Send** is a wish told to the DM, never a sending.
_Avoid_: post (one of the ways a letter goes), message (a chat line), parcel

**Price mark**:
What makes things dear in one town and 20 miles around it (`market`, `malus-narrator/market.js`, 2027-01-02): **crop** (a failed
harvest), **weather**, **fair** or **dear** (a shortage the DM calls). The **listed price** is the book's; the **marked price** is
what the shop asks. Of several marks the highest alone counts.
_Avoid_: mark alone (that is the world timeline's word, and a battlefield's for blood and scorches), tax, inflation

**Keep**:
What a PC's cost of living comes to for a stretch of days in town, less what they paid in it for rooms, food and drink
(`shop bill {keep: 7}`; `pass` names it after a week in one town, the `Keep:` line).
_Avoid_: upkeep (the day engine, `upkeep.js`), rent

**Hand-over line**:
A machine-read line in the DM's reply (`> Handout for`, `> Handout shown to`, `> Handout gone`) that
the bridge carries out when that part of the reply reaches the table.
_Avoid_: handout command

**Book handout**:
A picture or page an owned module ships as a handout. Given unchanged; listed in
`handouts/book-handouts.json`.
_Avoid_: official handout

## The world timeline

**World timeline**:
The data file of dated events from the books Dustin owns (`dm-kit/foundry/timeline.json`), written
in our own words and the same for every campaign. The world moves by it as the game calendar runs.
_Avoid_: history file, lore timeline

**Event**:
One record of the world timeline: when, where, what happened (the GM truth), what people say when
the news comes, and where the book says it. An event from an adventure's plot waits for the party.
_Avoid_: entry, item

**Pillar**:
A person, thing or force the books say an event depends on (a warlord, an artefact). When a pillar
is gone, the events that need it do not happen.
_Avoid_: key figure, dependency

**Lean**:
A link written in the world timeline that says one event is shaped by another event or by a pillar
without strictly needing it. It has a strength (strong, medium, loose) and an effect (stops, later,
smaller), and names the source it was read from.
_Avoid_: soft dependency, influence

**Alternative**:
A record a book itself gives for what happens when another event does not. It stands in for that
event, and happens only then.
_Avoid_: replacement, fallback event

**World state**:
What is true in one game world: the hidden day rolled for each vague date, which events were
averted, delayed or weakened, which pillars are gone, and what the party has heard.
_Avoid_: timeline state, save

**Mark**:
The DM's record that the party really did something to the world's future: `gone`, `avert`, `delay`
or `weaken`. Talk, plans and luck mark nothing.
_Avoid_: change (a mark is the cause; what it does is a change), edit

**Changed**:
Said of an event that, because of a mark, does not happen, happens later or happens smaller.
_Avoid_: altered, diverged

**Ripple**:
A change that reaches an event through a lean. Whether it carries is rolled once by code from the
world's hidden seed, so one world always gives one answer.
_Avoid_: butterfly effect, consequence

**Step**:
One lean crossed on the way from a mark. A strict need is not a step. Nothing ripples past two.
_Avoid_: hop, level

**The plan**:
The future as it now stands, worked out fresh from the world timeline and the world state each
time it is needed. It is never stored.
_Avoid_: schedule, forecast

**News**:
An event that has happened and whose word has reached where the party is, at 48 miles a day.
_Avoid_: rumour (a rumour may be false; news is what really happened)

**Newssheet**:
A broadsheet paper code makes from the news known at a spot (`world {op: "sheet"}`), printing only
what people say, never the GM truth. The DM hands it over as any other paper.
_Avoid_: newspaper, gazette (as a word for the feature)

**The party's spot**:
The point on the world sheet that news is measured to: the middle of the largest group of PCs on the
travel maps. With no PC placed there, only what is seen in the sky reaches the party.
_Avoid_: party location, position

**Test event**:
A made-up event the sandbox adds to its own world state only (`world {op: "test"}`), to try the news
and the warnings. It is never in the world timeline and never reaches the campaign.
_Avoid_: fake event, dummy

## Adventures

**Adventure**:
A written scenario Dustin owns, in a book or a module, with scenes that can be played.
_Avoid_: module (that is how some are sold), campaign (Dustin's own plan around them)

**Load**:
Reading an adventure and making or adding to its pack, then putting the pack's world half (sheets
and prepared maps) into Foundry in the PC step.
_Avoid_: import, convert

**Adventure pack** (a "pack"):
Everything a load writes for one adventure, in `dm-kit/adventures/<slug>/`: a map of the book in
our own words, with its lines and pages, for the DM alone. The book stays the source.
_Avoid_: adventure file, prep

**Part**:
A piece of an adventure that is prepared in full together: a chapter of a long book, or the whole of
a short one.
_Avoid_: act, chapter (a part may be several)

**Outline**:
One page on the whole adventure, parts not yet loaded included, so the DM can foreshadow.
_Avoid_: summary, synopsis

**Scene notes**:
One file for one place or one event the party can be in, under ten fixed headings.
_Avoid_: scene sheet (a sheet is a Foundry character sheet), scene card (a card is about one thing in
the campaign)

**Play mark**:
A `Play:` line in a part loaded after the party has played, beside the book's own words: what the
campaign log and the cards say play changed (who is dead, what burned, what the party knows). The
book's words stay; play wins at the table.
_Avoid_: errata, override, rewrite

**Gap**:
Something an adventure needs that Dustin's books, modules or maps do not give. It is said plainly
and never filled by invention.
_Avoid_: missing content, TODO

**Tie**:
A link between an adventure and Dustin's own campaign plan, kept in the pack's `ties.md` or the
campaign plan. A load never makes one.
_Avoid_: hook, adaptation

## Who does the rules

**The system**:
The WFRP4e game system for Foundry, together with the scripts that ride on the talents, traits,
spells and items of the premium modules Dustin owns. What it does by itself, or on one click,
follows the book and costs no DM usage.
_Avoid_: Foundry (the table it runs on), the module

**Premium module**:
A paid Cubicle 7 content module for the system, such as the Core Rules module or Winds of Magic.
Its text and scripts stay out of the repo.
_Avoid_: official module, adventure (some premium modules hold one; see Adventure)

**Our code**:
What this repo adds to Foundry: the narrator module, the DM Helper and the world macros. It does a
rule only where the system does nothing or gets the book wrong (Dustin, 2026-11-24).
_Avoid_: the system, scripts, automation (on its own)

**By hand**:
The DM working a rule out in its own reply: reading the book, rolling, setting a number with a tool.
Neither the system nor our code does it.
_Avoid_: manually, narrated

**Round counter**:
Foundry's combat tracker running outside a fight, so the system's round-end rules fire by themselves.
It has no initiative, no turn order and no Advantage; only the DM moves it on. If a fight breaks out,
the same counter becomes the fight (Dustin, 2026-11-25).
_Avoid_: combat, encounter (Foundry's word for any tracker), structured time

**Round-end pass**:
Everything our code does when a round ends, in a fight or on the round counter: it presses the
system's Bleeding, Poisoned and Ablaze cards, rolls an NPC's round-end tests in the open, and hands
the DM one line of what happened. A player character's tests stay the player's (Dustin, 2026-11-26).
_Avoid_: round-end automation, upkeep (that is wages and lights)

**Table GM** and **active GM**:
Two different windows when both GM logins are in. The table GM is the first GM login that is not
the hidden Claude login: our code's table work runs there. Its window counts once its scripts are in
(25 to 30 seconds after it opens); until then the hidden login goes on as the table GM
(`table.js`, #135), and it is the table GM all night when Dustin plays from the owner's seat. The active GM is the one Foundry itself
picks (`game.users.activeGM`), and the system posts its round-end cards there: the hidden Claude
login whenever Malus runs.
_Avoid_: the GM (on its own), the GM window

**Owner's seat**:
The player login the game's owner plays from while no Gamemaster window is open: one of the table's own logins that is a
player's (`party.js` `ownSeat`, #168). It has the owner's buttons, the XP card and the machine's health lines, each
press done by the table GM's window; no Gamemaster power, and no line that may spoil the story.
_Short form_: "the seat", in the code and texts that are about it alone (elsewhere a seat is a mind's, in a vote)
_Avoid_: the player window (every player has one)

**Test engine**:
The one place in our code that gives a test to a character because a rule demands it. An NPC's is
rolled at once in the open; a player character's opens in the window that plays them; a character
whose player is away is not rolled (Dustin, 2026-12-03; brief `tests-by-code.md`).
_Avoid_: auto-roll, test automation

**Owed test**:
A test a rule forces on a player character that the player has not rolled yet. It shows as a gold
button, the DM is told who owes it, and it never times out: code never rolls it and never fails it
(Dustin, 2026-12-03).
_Avoid_: pending test (that is a test the DM's reply asked for), forced roll, owed fight (a
sandbox test card line)

**Scar that shows**:
A lost eye, ear, nose, arm, hand or leg, or a mutation of the body its player has said is out in the open (#181). The
character owes a picture for it until Dustin has drawn one; till then nothing on the token changes.
_Avoid_: injury (that is the item on the sheet), look (that is an NPC token's)

**Owed cast**:
A spell a player has cast that still waits for what only they can choose: an overcast, a Critical
Casting's boon, a target, the roll of a spell that is a Breath attack (once the DM has said which
sort it is). It shows as a gold button and never times out; the table state says it
is cast and not yet applied (2026-12-23, magic #93 Build 2a).
_Avoid_: pending spell, held power (that is channelled SL not yet cast)

**Summoned creature**:
A creature a spell or prayer called up, kept by code under one record for each cast: what came, whose it is, how it is
controlled and when it ends. The creatures of one cast are its **group**, which has one turn in a fight (2026-12-31, #176).
_Avoid_: minion, pet, hireling (that is a person paid by the party)

**Lent creature**:
A summoned creature a player's caster controls: their player moves it and strikes with it, and neither the DM's lines nor
code do. It is never a player character: no hand, look or owed test of one goes to it.
_Avoid_: the player's token, a second PC

**Offered dispel**:
An NPC's spell that waits while a player whose character may dispel it picks "Dispel" or "let it come".
It never times out and code never picks; it goes on without them only when their player has left the
game (2026-12-23, magic #93 Build 2b).
_Avoid_: counterspell. "A dispel" alone is the Test itself (an NPC's is rolled by code); "a dispel waits" is this one.

**The Round's record**:
What code keeps on a fight for the Round it is in: who has tried a dispel, and which Lores were cast
on whom (for the +1 Advantage of a second spell of the same Lore). Gone with the Round.
_Avoid_: spell log, history

**Unseen roll**:
A roll made for a player character without the player knowing, with the character's real numbers,
its result to the DM alone. Only for noticing something hidden, and never where failing costs the
character (Dustin, 2026-12-03).
_Avoid_: secret roll, hidden roll (that is an NPC's roll kept from the table), blind roll

## Spend reminders

**Options note**:
A private note made by code in one player's own chat at a moment a point could change what is happening to their
character: what the character holds (Fortune, Resolve, Resilience, Fate) and what each spend would do right there, in
the book's words. Facts, never advice; never a Dark Deal. It may carry spend buttons for Fortune, for Resolve on a
Condition and for Resolve's two uses for a round; Fate and Resilience are told, "Tell the DM". After a hit that opens a
**Furious Assault** it carries that attack's buttons instead.
_Avoid_: nudge (that is the quiet-table push), reminder (on its own)

**Resolve mark**:
The effect code puts on a character when their player spends Resolve for a round (immune to Psychology to the end of
the next round, or Critical Wound penalties ignored to the start of the next: the two "timed uses" in the code). It keeps the last round it covers and
what of the character's own Fears or Critical Wounds code switched off for it; the round end takes it off at that
round and puts back what it switched off. It counts as something that ticks, so the round counter opens for it.
_Avoid_: buff, Resolve effect (the system's own effects are other things)

**Furious Assault**:
The one extra attack the talent of that name gives on a hit in close combat, once a Round, for 1 Advantage or the Move
(Core p. 138, #179). It spends no point. Its attacker's own Turn keeps it: one Turn, one Round.
_Avoid_: extra attack (on its own: the DM's word `extra` on an attack line is any attack a rule gives), second strike
(Dual Wielder's)

**Short note**:
The one-line options note under an ordinary failed test: the roll, and Fortune's Reroll and +1 SL. Sent only at the
level "All reminders", and only when the character holds Fortune.

**Full note**:
The options note at a moment that matters: a held hit, a PC's misfire waiting to land, a Condition or Critical Wound
landing, a failed Psychology test, a death, a Furious Assault opened, or a failure the DM marks with `> Do: options <PC>`. It opens with the moment in plain words and ends
"Your choice. None of it is needed."

**Old facts check**:
Warm Haikus that hold the DM's answer about an earlier session against the record lines code found for it, before the table
sees it (`dm-kit/panel/old_facts.py`, issue #177). A slip sends the answer back to the DM once; what is still wrong is cut.
_Avoid_: memory check, fact checker

**Old records**:
The files that hold what earlier sessions left: the log, `sessions\`, `scenes\`, `arc\`, `chapters.md`, the plan, the
recaps and the cards. Code searches them for a player's question about an earlier session and puts the lines that speak of
it on the DM's prompt (`dm-kit/panel/old_records.py`).

**Rule Zero check**:
The read of the DM's words before the table sees them, which cuts what speaks, acts, moves, thinks or chooses for a
player character (`dm-kit/panel/rule_zero.py`, spec #127). It only takes words out. On "watch" it reads and logs, and
changes nothing.
_Avoid_: filter, censor, the guard (that one stops a GM window from moving a PC's token)

## The MAGI (the AI minds)

**The MAGI**:
The kit's three AI minds, named after Evangelion's MAGI, one name per model: a job takes the name of the mind that
runs it (spec #112). In their daily jobs the names are Dustin's alone (Check Malus, the usage report): players see
"The DM", "Rules clerk" and "Table help". In a vote players see "MAGI" and the name of a mind that dissents. The
practice stand-ins and judge are outside the MAGI, and code is no mind.
_Avoid_: the AIs, the models, the helpers

**Melchior 1**:
The local model on Dustin's PC; the scientist (reason: rules and dice, quick calls, strict). Today the chat screen
and the scribe notes (`dm-kit/panel/local_model.py`, `scribe.py`); it costs no Claude usage.
_Avoid_: the AI, the bot, the helpers, the scribe (one of its jobs)

**Balthasar 2**:
Haiku 5.5; the mother (balance: the players, pacing, fairness; settles a split). Today the gatekeeper, the
Rule Zero check, the old facts check, the table hand, the rules clerk and the roll and fight desks (`gate.py`,
`rule_zero.py`, `old_facts.py`, `table_hand.py`, `rules_clerk.py`, `roll_desk.py`, `fight_desk.py`).
_Avoid_: the AI, the bot, the helpers, Haiku (the model, not the mind)

**Casper 3**:
Sonnet 5.5, the story DM (`bridge.py` `DM_MODEL`, the guide `dm-kit/CLAUDE.md`); the woman (drive: drama, NPC
voices, twists).
_Avoid_: the AI, the bot, the helpers, Sonnet (the model, not the mind)

**Standing in**:
One mind doing another's job while that one is off: today Balthasar keeps the scribe notes while Melchior is not
running and the table hand's stand-in switch is on, and hands back the moment Melchior is ready.
_Avoid_: fallback (plain code or the DM taking a job back), backup

**The MAGI board**:
Dustin's own page (the Claude artifact "MAGI system", source `project-files/magi/magi-system.html`) showing what the
three minds do, live. It never shows in the game. Check Malus's first row is "the MAGI row", not the board.
_Avoid_: the overlay, the dashboard

**The MAGI feed**:
`panel\logs\magi.json`, which the bridge writes for that board: each mind's state and a few words, the last finished
jobs, the emergencies, the last vote. Words only: never what anybody typed, rolled or was told (2026-12-23, spec #112
Build 2), but for a vote on a death or a ruling, which it holds in full; a plot vote is in it as a count.
_Avoid_: the log (that is `usage.jsonl`: one line for each finished job, with its tokens)

**Vote** (the MAGI vote, spec #113):
The three minds weighing a call the DM alone would make: a death it would choose, a ruling the books don't cover, a
major plot turn. Two of three win and bind the DM; when all three differ Balthasar decides
(`dm-kit/panel/magi_vote.py`, `bridge_vote.py`). A plot vote is never shown.
_Avoid_: poll, consensus, decision (what Dustin makes)

**Seat**:
A mind's place in the vote. Casper's is the DM's own pick, so nobody is asked for it; Melchior's is held by Opus until
the local model runs.
_Avoid_: role, voter

**The DM has stopped**:
The DM cannot answer: the Claude plan's limit is reached, Claude is signed out, or a turn of its own failed. Everyone reads
why, and when it is back, in chat and on the status line (`dm-kit/panel/dm_stopped.py`, 2026-12-26, spec #137).
_Avoid_: a stop (on its own: that is a mind's, in a vote), a crash, an outage

**The Claude plan**:
Dustin's subscription, which every model call of the bridge uses, with its 5-hour and its weekly limit. Check Malus shows how
much of it is used.
_Avoid_: the plan (on its own: that is the world timeline's future), usage, quota

**Stop**:
One mind ending a vote alone, or striking one option, by pointing at something above it: a rulebook page, Rule Zero, the
table agreement. Code looks the words up; not found, the stop is thrown away.
_Avoid_: veto, block

**Dissent**:
The losing mind's reason, kept with the result and shown to players in one line when it holds no secret.
_Avoid_: objection, minority report

**Verdict** (on the MAGI board):
How a finished job counts there: approval (done), opposite (failed or refused), reservation (kept for later),
discussion (passed to another mind).
_Avoid_: result, status

**Book of Grudges**:
The entries a dwarf PC keeps in place of personal Ambitions, written by its player and by nobody else, read by them and the DM
(`malus-narrator/grudges.js`, 2026-12-27). An entry is a **Grudge** or a **Blood Grudge**; who it is against is the **culprit**.
_Avoid_: grudge list, enemies, perpetrator (the Dwarf module's field name)

**Pencil** and **ink**:
In pencil: a note in the Book of Grudges that costs nothing, is told to nobody and can be rubbed out. In ink: a Grudge by the
book's rules, which leaves only by being settled.
_Avoid_: draft, pending

**Drunk** and **Stinking Drunk**:
Drunk: one or more failed Consume Alcohol Tests still counting (Core p. 121; `malus-narrator/drunk.js`, 2027-01-01). Stinking
Drunk: as many as the Toughness Bonus, with a result from its table, rolled by the player. The **sway** is the map's slow
movement on the drunk player's own screen, the **slur** how their spoken lines look in the chat and in the speech bubble; what is stored is as typed.
_Avoid_: intoxicated, wasted, drunk mode (the build's name, not the state's)
