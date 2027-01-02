"""The old records searched by code (issue #177, brief project-files/briefs/old-facts-check.md, part 1): which lines of a
mode's files speak of a question, and which of a player's lines ask about the past."""
import json
import os
import tempfile
import unittest

import old_records as R

CARD = """---
name: Greta Holm
role: ferrywoman
place: Brackwater
aliases: the Ferrywoman
---
## Players know
- She runs the ferry. She has a scar over one eye.

## Secrets
- She carries letters for the smugglers at night.

## Notes from play
- Session 7: the party broke her chain on the crossing and promised a new one.
"""
LOG = """# Log
## Current situation
- Location: Varnhold, at the inn
## XP ledger
| Session | Awarded | Reason |
|---|---|---|
| Session 5 | 110 XP each; Lambert 25 more | talking the guards down |
| Session 98 | 100 XP each | award |
## Stars and wishes
- Session 98, Sable (Miri): star: the chase; wish: more rooftops.
## Session log
### Session 98 (2026-12-01; 4 Vorhexen 2513 IC)
The party reached Varnhold in the snow. Miri climbed the gate tower and saw three riders on the north road.
## Next up (DM prep, not canon)
Greta Holm sells the party out to the riders.
"""
OLD = """### Session 7 (2025-03-08; 20 Jahrdrung 2513 IC)
The party crossed at Brackwater. The ferry chain snapped under the cart.
Gundrik paid St. Anna's shrine 4 shillings for candles.
"""
PLAN = "# Plan\n## Now\nThe riders serve the burgomaster. Truth: he burned the mill himself.\n"


class Files(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.root = t.name
        self.put("log.md", LOG)
        self.put("plan.md", PLAN)
        self.put("npcs/greta-holm.md", CARD)
        self.put("npcs/README.md", "Never read: ferrywoman ferrywoman\n")
        self.put("sessions/007-2025-03-08.md", OLD)
        self.put("handouts/recap-2025-03-08.json", json.dumps({"title": "Recap 7", "text": "The chain broke.\n\nThe cart was saved."}))
        self.put("handouts/letter.json", json.dumps({"title": "A letter", "text": "ferrywoman"}))
        self.r = R.Records(self.root, "sandbox\\", "log.md", "plan.md")

    def put(self, name, text):
        path = os.path.join(self.root, *name.split("/"))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)

    def found(self, question, **kw):
        return [(x.file, x.text) for x in R.find(self.r, question, **kw)]


class Cut(Files):
    def test_each_line_says_where_it_stands(self):
        by = {x.text: x for x in self.r.lines()}
        self.assertEqual(by["The ferry chain snapped under the cart."].where(),
                         "sandbox\\sessions\\007-2025-03-08.md, Session 7 (2025-03-08; 20 Jahrdrung 2513 IC)")
        self.assertEqual(by["The ferry chain snapped under the cart."].session, 7)
        self.assertEqual(by["| Session 5 | 110 XP each; Lambert 25 more | talking the guards down |"].session, 5)
        self.assertIn("Greta Holm: role ferrywoman; place Brackwater", by)

    def test_what_only_the_gm_knows_is_marked(self):
        gm = {x.text: x.gm for x in self.r.lines()}
        self.assertTrue(gm["She carries letters for the smugglers at night."])
        self.assertTrue(gm["The riders serve the burgomaster."])
        self.assertFalse(gm["She runs the ferry. She has a scar over one eye."])

    def test_the_prep_the_readme_and_a_players_paper_are_no_records(self):
        said = " ".join(x.text for x in self.r.lines())
        for no in ("sells the party out", "Never read", "Varnhold, at the inn Next up"):
            self.assertNotIn(no, said)
        self.assertNotIn("sandbox\\handouts\\letter.json", {x.file for x in self.r.lines()})

    def test_a_saints_name_is_not_cut_in_two(self):
        self.assertIn("Gundrik paid St. Anna's shrine 4 shillings for candles.", [x.text for x in self.r.lines()])

    def test_a_file_is_read_again_only_when_it_changed(self):
        self.r.lines()
        mark = self.r.seen["npcs\\greta-holm.md"]
        self.put("sessions/008-2025-03-15.md", "### Session 8 (2025-03-15)\nA goose was stolen at Ostwald.\n")
        self.assertIn("A goose was stolen at Ostwald.", [x.text for x in self.r.lines()])
        self.assertIs(self.r.seen["npcs\\greta-holm.md"], mark)
        os.remove(os.path.join(self.root, "sessions", "008-2025-03-15.md"))
        self.assertNotIn("A goose was stolen at Ostwald.", [x.text for x in self.r.lines()])

    def test_no_files_at_all(self):
        self.assertEqual(R.find(R.Records(os.path.join(self.root, "nowhere")), "Who was Greta Holm?"), [])


class Find(Files):
    def test_by_name(self):
        got = self.found("What did we promise Greta Holm?")
        self.assertIn(("sandbox\\npcs\\greta-holm.md", "Session 7: the party broke her chain on the crossing and promised a new one."), got)

    def test_by_what_she_is_called_not_by_name(self):
        got = [t for _, t in self.found("DM, do we still owe the ferrywoman at Brackwater anything?")]
        self.assertIn("Session 7: the party broke her chain on the crossing and promised a new one.", got)

    def test_a_session_asked_for_by_its_number(self):
        self.assertEqual(self.found("What extra XP did Lambert get in session 5?")[0][1],
                         "| Session 5 | 110 XP each; Lambert 25 more | talking the guards down |")

    def test_nothing_speaks_of_it(self):
        self.assertEqual(self.found("How much did we get for the silver candlesticks in Saltreach?"), [])

    def test_a_tools_answer_keeps_each_row_under_its_own_name(self):
        body = ('It returned (string): c4 \\"A handcart\\" [running], 1 of 5 done.\\n  Traces not yet found: step 1: a pair of stools\n'
                'c34 "The skimmed tolls" [FINISHED], 3 of 3 done.\n  Traces not yet found: step 2: an empty strongbox')
        got = R.listed("DM Helper: offstage", body)
        self.assertEqual([x.under for x in got], ["", 'c4 "A handcart"', "", 'c34 "The skimmed tolls"'])
        self.assertIn("toll", got[3].named)
        long = "- Dorn Vetch (toll captain; gone) | Wants: " + "to be left out of it " * 12 + "| Lately: " + "He fled by night. " * 12
        got = R.listed("the DM's own lists", long)
        self.assertEqual([x.under for x in got], ["", "Dorn Vetch", "Dorn Vetch"])

    def test_lines_the_bridge_hands_in_are_searched_too(self):
        owed = R.Line("DM Helper: accounts", "", "debt: the party owes Anselm Kray 12 shillings for lamp oil", "tool")
        self.assertEqual(R.find(self.r, "Did we ever pay Anselm Kray for the oil?", extra=[owed])[0].text, owed.text)

    def test_never_more_than_asked_for(self):
        for n in range(20, 60):
            self.put(f"sessions/{n:03d}-2025-05-01.md", f"### Session {n} (2025-05-01)\nThe ferrywoman at Brackwater sang verse {n} of the long song.\n")
        got = R.find(self.r, "What did the ferrywoman at Brackwater sing?")
        self.assertLessEqual(len(got), R.LINES)
        self.assertLessEqual(sum(min(len(x.text), R.LINE_CHARS) + len(x.where()) for x in got), R.CHARS)


class ReachesBack(unittest.TestCase):
    def test_lines_that_do(self):
        for s in ("DM, did we ever pay the smith at the bridge?", "What did Greta say about the boats?", "DM, where did we leave the mule?",
                  "Remember the chapel? I want to go back.", "OOC: which session was the fire in?", "who was that rider again?",
                  "do we still owe the ferrywoman anything?", "DM, back at the bridge that time: what did Gundrik see?"):
            self.assertTrue(R.reaches_back(s), s)

    def test_lines_that_do_not(self):
        for s in ("I open the door.", "I ask the smith what an axle costs.", "What does the room look like?", "I draw my sword and step left.",
                  "\"Good morning!\" I say to the guard.", "Can I hide behind the barrels?", "I pick the lock.", "",
                  "\"Did you see anyone last night?\" I ask.", "I ask the guard what happened last night.",
                  "I ask him where he was last week"):
            self.assertFalse(R.reaches_back(s), s)

    def test_a_question_about_the_scene_under_way_does_not(self):
        now = R.stems("The goblin falls. Something scrapes at the wall, a noise like a rat. The rat runs for the door.")
        for s in ("What was that noise?", "Where did the rat go?", "What did he say?", "Was he there?"):
            self.assertFalse(R.reaches_back(s, now), s)
        for s in ("What is on the left wall?", "How much is left in my purse?", "Is he still alive?", "What have I got in my pack?", "I go back in the tavern."):
            self.assertFalse(R.reaches_back(s), s)
        for s in ("Where did we leave the mule?", "When was that?", "Did we ever fight a goblin?", "Who told us of the rat?", "How much do we owe the smith?",
                  "What do we know about the burgomaster?", "Have we met her before?"):
            self.assertTrue(R.reaches_back(s, now), s)


class Block(Files):
    def test_the_lines_with_their_places(self):
        b = R.block(R.find(self.r, "What did we promise Greta Holm?"))
        self.assertTrue(b.startswith("[Old records, searched by code"))
        self.assertIn("- sandbox\\npcs\\greta-holm.md, Notes from play: Session 7:", b)
        self.assertTrue(b.endswith("]"))
        self.assertEqual(R.block([]), "")


if __name__ == "__main__":
    unittest.main()
