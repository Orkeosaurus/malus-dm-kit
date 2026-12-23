"""The voyage's line on the DM's prompt (sailing #132, Build 1): sail.js's one line for each table, posted with the
table's state, told when it changed and once a conversation, with its look-ups; never the other table's.
No Claude, no Foundry. Run in the panel folder:  python -m unittest test_sea -v
"""
import os
import unittest

import bridge
import pages as P
import watch as W
from test_pages_bridge import Base

JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "voice", "foundry-module", "malus-narrator")
SEA = ("At sea: The Gull for Far Haven, day 1, 08:00: they believe 120 miles still to go. The truth, yours alone: truly 132 "
       "miles to go. Heading east, Anna at the tiller. A Light Breeze from the west, behind her. Dry, clear and neither hot nor cold.")
CHASE = "At sea, a chase: The Black Cog 600 yards behind The Gull, 1000 is away; sail {op: \"chase\"} is the next step."
SHIP = ("Osprey's crew: 20 Sailor and 2 Officer. Jobs: Anna Helm, Bert Captain and Navigator. Morale 75, a contented crew. "
        "Manann's Mood, yours alone: 0.")


class Sea(Base):
    def test_the_line_rides_once_and_again_when_it_changed(self):
        bridge.TABLE["sea"] = {"tutorial": SEA, "campaign": ""}
        p = self.prompt()
        self.assertIn(SEA, p)
        self.assertIn("Yours alone", p)
        self.assertIn("guide/sailing/small-boats.md", p)
        self.assertNotIn("guide/sailing/sea-chase.md", p)
        bridge.TABLE["sea"]["tutorial"] = SEA.replace("08:00", "09:30")
        self.assertNotIn("At sea:", self.prompt(), "the hour alone is no news")
        bridge.TABLE["sea"]["tutorial"] = SEA.replace("120 miles", "96 miles") + "\n" + CHASE
        p = self.prompt()
        self.assertIn("96 miles", p)
        self.assertIn("guide/sailing/sea-chase.md", p)
        self.assertNotIn("Look-up, brought by code for this moment: guide/sailing/small-boats.md", p, "once a conversation")

    def test_a_squeeze_brings_it_again_and_landfall_ends_it(self):
        bridge.TABLE["sea"] = {"tutorial": SEA}
        self.prompt()
        self.dm._squeezed({"compact_metadata": {"trigger": "auto", "pre_tokens": 150000}})
        self.assertIn(SEA, self.prompt())
        bridge.TABLE["sea"] = {"tutorial": ""}
        self.assertNotIn("At sea:", self.prompt())

    def test_the_other_tables_voyage_is_not_told(self):
        bridge.TABLE["sea"] = {"tutorial": "", "campaign": SEA}
        self.assertNotIn("At sea:", self.prompt())

    def test_the_tables_state_that_has_it_already_is_enough(self):
        bridge.TABLE["sea"] = {"tutorial": SEA}
        self.dm._state_block = lambda kind: "[Table state]\n" + SEA
        p = self.prompt()
        self.assertEqual(p.count(SEA), 1)
        self.assertIn("guide/sailing/small-boats.md", p, "its look-up comes all the same")

    def test_what_watch_js_posts_is_kept_for_each_table(self):
        bridge.observe({"state": {"sea": {"campaign": "", "tutorial": SEA}}, "events": []})
        self.assertEqual(bridge.TABLE["sea"]["tutorial"], SEA)
        bridge.observe({"state": {"sea": None}, "events": []})
        self.assertEqual(bridge.TABLE["sea"]["tutorial"], SEA, "a post without it changes nothing")

    def test_the_look_ups_read_the_lines_sail_js_writes(self):
        self.assertEqual(P.events_in([SEA]), ["at_sea"])
        self.assertEqual(P.events_in([CHASE]), ["sea_chase"])
        with open(os.path.join(JS, "sail-lines.js"), encoding="utf-8") as f:
            self.assertIn("`At sea: ${v.boat} for ", f.read())
        with open(os.path.join(JS, "sail-boats.js"), encoding="utf-8") as f:
            self.assertIn("`At sea, a chase: ", f.read())
        self.assertEqual(P.events_in(["[As Miri] At sea: what do we see?"]), [])
        self.assertEqual(P.events_in([SEA + "\n" + SHIP]), ["at_sea", "big_ship"])
        with open(os.path.join(JS, "ship-lines.js"), encoding="utf-8") as f:
            text = f.read()
        self.assertIn("${x.name}'s crew: ", text)
        self.assertIn("Manann's Mood, yours alone: ", text)
        self.assertEqual(P.events_in(["The captain's crew: a surly lot.", "[As Miri] the Osprey's crew: who are they?"]), [])

    def test_a_ship_with_a_crew_brings_her_own_look_up(self):
        bridge.TABLE["sea"] = {"tutorial": SEA + "\n" + SHIP}
        p = self.prompt()
        self.assertIn(SHIP, p)
        self.assertIn("guide/sailing/crew-tests.md", p)
        self.assertNotIn("guide/sailing/sea-fight.md", p)


if __name__ == "__main__":
    unittest.main()
