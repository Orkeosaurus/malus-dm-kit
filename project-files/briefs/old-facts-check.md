# Old facts: searched by code, checked before the table sees them (issue #177)

Status: built in the cloud 2027-01-02, NOT on main. Next: Dustin's yes, then its PC test (the steps are below).

## Goal

The DM's memory fix (map #3, `campaign-memory.md`) finds old facts, but 1 to 3 of 20 answers about old sessions still
carried one small detail no record bears: a day, one character's sight told as the whole party's, "my notes don't say"
where a session file does, a hint at who holds a secret, "she told you" where nobody did. Each run showed others, so
wording alone does not end it. After this build such a detail does not reach the table.

## Decisions (Dustin, 2027-01-01 10:24 PM ET, "recc" to all four)

1. Code searches the old records first and hands the DM the lines. A small Haiku then checks the answer against them
   before the table sees it. Two sentences more in the guide's old-facts part.
2. On a slip the DM writes that answer again once, shown what was wrong. If the slip is still there, its sentence is cut.
3. Strict on names, days, sums, and who did, said, saw or knows something. Loose wording passes.
4. On in the sandbox and the campaign together once its PC test has passed.

Settled while building, all easy to change:
- When nothing a table can read is left without the slip the second time, the answer goes out as written and is logged.
- An answer that says "not in my notes" is never cut, only written again.
- The first words of an answer about the past wait for the rest (no early beat), so nothing goes out unread.
- When the second try brings nothing (the DM stopped, or had no more to say), the first answer is shown without its slip.
- A sentence that is cut leaves the reply's notes for the files too.
- A past-tense question about what the table heard a moment ago ("what was that noise?") is play and is not read.

## What it does

**The search** (`dm-kit/panel/old_records.py`, no model). A player's line that reaches back ("did we ever", "last time",
a question in the past tense) has the mode's own record files searched: the log, `sessions\`, `scenes\`, `arc\`,
`chapters.md`, the plan, the recaps, the cards. Rare words weigh more; a card's name counts for all its lines; "session 5"
finds session 5; "the ferrywoman" finds what is filed under her name. The best eight lines (2,200 characters; half as much
again for two questions) go on the DM's prompt as `[Old records ...]`, each with where it stands and whether it is GM only.
7,500 lines of a 100-session record: read in 0.3 s the first time, searched in 10 ms. What a character asks somebody in the
scene ("I ask the guard what he saw last night") does not reach back: the DM makes that up as the story goes. Nor does a
past-tense question with no telling word that the DM's last words did not have ("where did the rat go?"), unless it asks for
a day or the turn before was about an old session too ("and who was with us?").

**The check** (`old_facts.py`, `hand/old-facts.md`, `bridge_old_facts.py`). Read are the answers to a question that reaches
back, those of a turn in which the DM looked into old records, and those that say the notes lack something; players' lines
and whispers only, never the fight desk. Each sentence that could tell a fact is numbered (not: lines a machine reads, notes,
an NPC's tagged speech, questions; of more than 20 the most telling 20, and the log says how many were left). Code gathers
the record lines for the question and for each sentence, and adds what no file holds: this turn's tool answers (the DM
Helper's accounts and clocks), the lists on the prompt, what the table heard tonight. Three warm Haikus fill one row a
sentence: now (the scene under way) or then, the lines it rests on, what those lines say of it, and then play, same, unsure, or a
slip of four kinds:

| Kind | What |
| --- | --- |
| adds | a name, day, sum, place, or who did or said it, that no line gives |
| whose | one character's own sight or knowledge given to another or to the party |
| hints | the asker is let feel that there is a secret, or who holds it |
| held | "not in my notes" where a line has it |

Two must agree. Code counts as one reader when it sees a day no line gives for the thing or a name in no record. Another
player character named as the one who knows, when a line gives it to that one alone, needs no reader at all. Code also drops what cannot be: a detail added to the scene under way, a lack where
the sentence says none or for which the reader has no answer to show, a hint when the builder asks or when every line behind it is open to the table, one character's
knowledge in a sentence that denies it, that tells what the party did or that gives it to that very character, a name, day or sum that a line the readers were not
shown does have, where a line stands ("in session 18"), and what one record line bears whole. "Not in my notes" also counts
when all three readers doubt it by one line, though none writes the answer. Time limit 5 s; late, an error or no warm process: the answer goes out as written.

**On a slip** nothing of the reply is filed, run or shown. Right after the turn, before any line that waits, the DM gets the
sentence, what is wrong with it and the record line, and writes it again. That answer is read too; what is still wrong is cut.

**Switch:** `hand-config.json` "old_facts": off | search (the lines alone) | on, per mode; `seconds`, `per_hour`. Check Malus
has the row "Old facts (earlier sessions)". `panel\logs\old-facts.log` holds every read with its words: story, never shown.
`GET /old-facts` gives counts; `POST /old-facts` is the PC test's own switch.

**Cost:** three short Haiku calls for an answer about an old session, nothing for any other (an estimate from the Rule Zero
check's: about 1 in 100 of a DM turn). A rewrite is one more DM turn.

## Out of scope

The Rule Zero check cutting such answers (#175, its own build: it owns `rule_zero.py`, `bridge_rule_zero.py` and
`hand/rule-zero*.md`). A checking pass after each session (#18, set aside). What the DM makes up in the scene under way.

## What it touches

New: the files named above, `dm-kit/panel/tests/old-facts-cases.json`, `tests/run_old_facts_cases.py`,
`dm-kit/build-test/old-facts-check/trial.mjs`, their tests. Changed: `bridge.py`, `bridge_turns.py`, `bridge_reader.py`,
`bridge_prompt.py`, `bridge_routes.py`, `bridge_eyes.py`, `bridge_magi.py`, `pages.py`, `table_hand.py` (the default),
`check_malus.py`, `usage_report.py`, `magi.py`, `guide/records/old-facts.md`, `guide/parts.json`, `test-memory.mjs`
(`--old-facts`), the turn filters of `test-do.mjs` and `test-notes.mjs`. No line in `dm-kit/CLAUDE.md`, no world data.

## How to check it worked

Cloud: the Python suites, the node tests, the code checker. `node dm-kit/build-test/old-facts-check/trial.mjs --lines`: code
finds the record line every one of the 51 cases needs.

PC, in the one PC line, with Dustin's yes, no player in the game:
1. `node dm-kit/build-test/old-facts-check/trial.mjs --once`, then without the flag (real Haiku, no Foundry, no DM turn; about
   10 minutes, a guess). Bar over three rounds: 8 slips in 10 caught, at most 1 clean answer in 10 sent back, median under 3 s.
   The cases marked `held` are never used to tune `hand/old-facts.md`. A change to the instructions goes back to the cloud.
2. `node dm-kit/build-test/memory-test/test-memory.mjs --layout kept --quiz-only --forget-notes --old-facts` (about 15 sandbox
   DM turns; it puts the sandbox's records aside and back). One answer has a slip planted in it: it must be written again and
   never seen. Then a reader holds all 20 answers against the record, and `--judge` writes the verdicts.
3. Bar: nothing invented in 20 answers, read strictly; at least 12 of 14 found; at most 2 answers unread.
4. Passed: `dm-kit/panel/hand-config.json` "old_facts" on for both modes (a cloud commit), the bridge restarted, Check Malus's
   row green.

Owed by Dustin after that: ask about an old session at a sandbox night and see that the answer reads well and comes in time.

## How it went on the PC

**Trial, round 1** (2027-01-02, main 8e39a06f): 19 of 20 slips caught (the held ones 11 of 11), median 0.9 s, worst 1.6 s, but 7
of 25 clean answers sent back: FAIL. Four were the scene under way, read as additions; the others a line code had kept back as
"nothing new", a reader that talked itself out of its slip in the same row, a debt only the DM Helper's accounts hold, and a
"held" with no answer in the line. Mended: the now-or-then cell, what code drops, `same()` in `old_records.py`. None of these
cases is a `held` one.

**Trial, second run** (d2fc9f0d): PASS on all four bars. One round: 19 of 20 slips, 2 of 25 clean answers sent back. Three rounds:
55 of 60 slips (the held ones 30 of 33), 3 of 75 clean sent back, median 0.9 s, worst 2.0 s. Then mended in code, none from a held
case: a slip row without its kind is an added thing (a wrong sum got by so, two rounds of three); a pronoun alone ("He") and a
right sum of a line's numbers ("135 in all") are nothing added. Left as it is, since it is a held case: "not in my notes" where a
line has it (s9), for which readers write the answer's own words and not the line's.

**Sandbox quiz, first run** (d2fc9f0d, no scribe notes): 20 answers read strictly against the record by a reader: nothing
invented, 14 of 14 found, 6 of 6 refused, none unread; the planted slip was written again and never seen; a read held the answer
1.2 s at the median (3.0 s the longest, for three builder's questions in one). Not good enough to switch on: of 11 sentences
flagged only the planted one was wrong, 3 of 11 first answers went back for true ones, and 4 true sentences were cut. And "I don't know that the party
ever found it" got through though session 13 has it. Mended in the cloud: a clock's rows stand under its name (two clocks' traces
were mixed up); a long answer gets a line more for each sentence; a session's own span of days is no added day; "Miri alone saw
it", told to the builder, gives it to nobody else; a reader that takes its slip back does not count; the four drops above. Its
five answers are cases c26 to c29 and s21 now (49 cases).

**Trial, third run** (47621dd8, 49 cases): PASS, but close: three rounds, 57 of 63 slips (held ones 27 of 33), 8 of 87 clean sent
back, median 0.8 s. **Sandbox quiz, second run** (same commit): nothing made up, 14 of 14 found, none unread; 1 of 11 good first
answers went back for a true sentence, two true sentences were cut. Mended after both: a row now has a cell for what the lines
say, filled before the verdict (readers flagged a sentence and then wrote "so same"); a wrong sum called "held" or "hints" is an
added thing; who alone saw it, named to another's player, needs no reader; a hint needs something hidden; what an NPC answers is
the scene; what the DM says of its own search is no old fact; "his card" brings the card of the one just named; each sentence
brings two lines. The second quiz's two answers are cases c30 and c31 (51 cases). The instructions were not tuned on a held case;
two of the code rules (a wrong sum under a wrong name, the character who alone saw it) also decide held cases s15 and s11.

**Trial, fourth run** (247be415, 51 cases): PASS by one answer: three rounds, 57 of 63 slips (held ones 28 of 33), 9 of 93 clean sent
back, median 0.9 s on a busy PC. The nine were three sentences, three times each: two true lacks ("nothing in my records shows it
paid", "I don't know what became of him since") that the readers called added, since the lines say nothing of them; and c31's
"his card still lists the promise as open", taken out of the case, since the card gives no status and sending it back is fair.
Mended in code: a lack is never an added thing; "held 112 clipped crowns" and "told you" count. Two sentences added to the
instructions' "now" before this run came out again: code does their work, and with them readers took more old facts for the scene.

**Trial, fifth run** (721f4f12, 51 cases): PASS clearly: three rounds, 61 of 63 slips (held ones 32 of 33), 3 of 93 clean sent back (one
sentence, c11: "for the wound salve" where the line has "for wound salve"), median 1.0 s, worst 3.5 s, none unread. Mended in code after
it, drops only, proved on the readers' own rows: an article more or less is the same run of words; "nobody has told you" is no hint.

**Sandbox quiz, third run** (721f4f12): PASS, and the reader would switch it on. All 20 answers right, 14 of 14 found, no name, day or sum
made up; the planted slip and one real one (a day out of a session's two) were written again, one good answer of eleven was written
again over a true sentence, no true sentence was cut. A read held the answer 1.4 s at the median; one (three builder's questions
in one) was over the 5 s limit and went out unread. Two small things passed: "your character was not there to see that", where he was
(the DM's guide part itself gave that wording: it says "did not see that" now), and "the party only knows him as the toll captain".
Mended with the switch: the guide part's wording, and a slip inside a sentence that one line has for the rest ("closed in the same
stretch") is no longer let off.

**ON since 2027-01-02 in the sandbox and the campaign** (`hand-config.json`, d0c9c1f9). One round of the trial on that version on the
PC: PASS, 20 of 21 slips caught, 2 of 31 good answers sent back (c11, c30), 1.0 s at the median, 2.5 s at worst, none unread. Check
Malus's row "Old facts (earlier sessions)" is green. The readers start with the first question about an earlier session, by design.
