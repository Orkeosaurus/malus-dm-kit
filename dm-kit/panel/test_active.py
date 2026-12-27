"""The active list (campaign memory, Build 2; ticket #8, answers 3 and 9): the cards in play now, built by code from
the records, as short after a hundred sessions as after five."""
import os
import tempfile
import unittest

import active as A
import npc_cards as N
import world_cards as WC

LOG = """# Log

## Open plot threads
- Who burned the toll house on the Salt Road? (seen)
- What Widow Hartmann wants for the ledger. (told by Otto Fenn)

## Session log
(Newest first.)
### Session 9 (2026-03-01; 5 Pflugzeit 2513 IC)
talk. Rolf Brandt sold them a map at the Red Moon.

### Session 8 (2026-02-22; 3 Pflugzeit 2513 IC)
travel. The Grey Company held the ford.

### Session 7 (2026-02-15; 1 Pflugzeit 2513 IC)
fight. Nothing of note.

### Session 6 (2026-02-08; 30 Jahrdrung 2513 IC)
talk. Captain Ysolde swore an oath. (An older entry code has not filed yet.)

## Next up (DM prep, not canon)
- Jost the ferryman waits at the ford.
"""


def npc(name, role="", place="", status="alive", met=True, seen=""):
    return (f"---\nname: {name}\naliases: []\nrole: {role}\nplace: {place}\nstatus: {status}\nmet: {'true' if met else 'false'}\n"
            f"seen_as: {seen}\n---\n## Players know\nSomeone.\n")


def card(name, kind, about="", place="", status="", known=True):
    return (f"---\nname: {name}\nkind: {kind}\naliases: []\nwords: []\nplace: {place}\nscene: []\ntied: []\nstatus: {status}\n"
            f"known: {'true' if known else 'false'}\nabout: {about}\n---\n## Players know\nSomething.\n")


class Build(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.n, self.w = os.path.join(self.tmp.name, "npcs"), os.path.join(self.tmp.name, "world")
        os.makedirs(self.n)
        os.makedirs(self.w)
        self.put(self.w, "varnhold", card("Varnhold", "place", "a walled market town on the Teufel"))
        self.put(self.w, "red-moon", card("The Red Moon", "place", "an inn by the north gate", place="Varnhold"))
        self.put(self.w, "salt-road", card("Salt Road", "place", "the old road north", status="ruined"))
        self.put(self.w, "grey-company", card("The Grey Company", "group", "sellswords for hire", known=False))
        self.put(self.w, "far-keep", card("Far Keep", "place", "a keep nobody has named in months"))
        self.put(self.n, "otto-fenn", npc("Otto Fenn", "innkeeper of the Red Moon", "Varnhold"))
        self.put(self.n, "rolf-brandt", npc("Rolf Brandt", "map seller", "The Red Moon", met=False, seen="Hooded man"))
        self.put(self.n, "widow-hartmann", npc("Widow Hartmann", "moneylender", "Altdorf", status="dead"))
        self.put(self.n, "captain-ysolde", npc("Captain Ysolde", "captain", "Far Keep"))
        self.put(self.n, "jost", npc("Jost", "ferryman", "the ford"))

    def tearDown(self):
        self.tmp.cleanup()

    def put(self, folder, slug, text):
        with open(os.path.join(folder, slug + ".md"), "w", encoding="utf-8") as f:
            f.write(text)

    def build(self, **kw):
        return A.build(N.load(self.n), WC.load(self.w), **kw)

    def test_the_place_first_then_the_last_three_sessions_then_the_open_threads_then_a_count(self):
        got = self.build(here="varnhold", log=LOG)
        self.assertEqual(got["block"].split("\n"), [
            A.HEADER,
            "Where the party is (Varnhold):",
            "- Varnhold (place): a walled market town on the Teufel [world\\varnhold.md]",
            "- The Red Moon (place): an inn by the north gate; Varnhold [world\\red-moon.md]",
            "- Otto Fenn: innkeeper of the Red Moon; Varnhold [npcs\\otto-fenn.md]",
            "Named in the last three sessions:",
            "- Rolf Brandt: map seller; The Red Moon; not met, seen as Hooded man [npcs\\rolf-brandt.md]",
            "- The Grey Company (group): sellswords for hire; the party doesn't know of it [world\\grey-company.md]",
            "Named in the open plot threads:",
            "- Salt Road (place): the old road north; ruined [world\\salt-road.md]",
            "- Widow Hartmann: moneylender; Altdorf; dead [npcs\\widow-hartmann.md]",
            "3 more cards on file (npcs\\, world\\), not listed: any card comes when it is named; Grep by name or place for one you need sooner.",
        ])
        self.assertEqual(got["listed"], ["varnhold", "red-moon", "otto-fenn", "rolf-brandt", "grey-company", "salt-road", "widow-hartmann"])
        self.assertEqual(got["rest"], 3)                       # Far Keep, Captain Ysolde (session 6 is the fourth), Jost (prep)

    def test_a_card_is_listed_once_under_the_first_reason(self):
        got = self.build(here="varnhold", log=LOG.replace("sold them a map at the Red Moon", "sold Otto Fenn a map at the Red Moon"))
        self.assertEqual(got["block"].count("Otto Fenn:"), 1)
        self.assertEqual(got["block"].count("The Red Moon (place)"), 1)

    def test_no_place_known_lists_the_sessions_and_threads_alone(self):
        got = self.build(log=LOG)
        self.assertNotIn("Where the party is", got["block"])
        self.assertEqual(got["listed"][:2], ["rolf-brandt", "red-moon"])

    def test_no_cards_no_block_and_nothing_active_says_so(self):
        self.assertEqual(A.build({}, {}, log=LOG), {"block": "", "listed": [], "rest": 0})
        got = self.build(log="# Log\n\n## Session log\n(Newest first.)\n")
        self.assertEqual(got["listed"], [])
        self.assertTrue(got["block"].endswith("10 cards on file (npcs\\, world\\): any card comes when it is named."))

    def test_a_waiting_adventures_unmet_people_stay_out(self):
        self.put(self.n, "hans", npc("Hans", "coachman", "Varnhold", met=False).replace("met: false", "met: false\nadventure: night-of-blood"))
        self.assertNotIn("Hans", self.build(here="varnhold", log=LOG, in_play=[])["block"])
        self.assertIn("- Hans: coachman", self.build(here="varnhold", log=LOG, in_play=["night-of-blood"])["block"])

    def test_the_sandbox_names_its_own_folders(self):
        got = self.build(here="varnhold", log=LOG, rel_npcs="sandbox\\npcs\\", rel_world="sandbox\\world\\")
        self.assertIn("[sandbox\\npcs\\otto-fenn.md]", got["block"])
        self.assertIn("[sandbox\\world\\varnhold.md]", got["block"])

    def test_a_log_without_session_heads_gives_its_whole_session_log(self):
        log = "## Session log\n(Newest first.)\ntalk. Captain Ysolde swore an oath.\n\ntravel. Jost rowed them over.\n"
        self.assertEqual(self.build(log=log)["listed"], ["captain-ysolde", "jost"])

    def test_never_over_sixty_lines_or_its_share_however_many_cards_there_are(self):
        names = []
        for i in range(300):
            name = f"Person {chr(65 + i % 26)}{chr(97 + i // 26)}x Longname-Verylongname"
            names.append(name)
            self.put(self.n, f"p{i:03d}", npc(name, "a trade described at some length for the test's sake", "Varnhold"))
        log = LOG.replace("fight. Nothing of note.", "fight. " + ", ".join(names) + ".")
        got = self.build(here="varnhold", log=log)
        lines = got["block"].split("\n")
        self.assertLessEqual(len(lines) - 1, A.MAX_LINES)          # the header is not a line of the list
        self.assertLessEqual(len(got["block"]), A.MAX_CHARS)
        self.assertGreater(len(got["listed"]), 20)
        self.assertEqual(got["rest"], 310 - len(got["listed"]))
        self.assertIn(f"{got['rest']} more cards on file", lines[-1])
        self.assertEqual(lines[1], "Where the party is (Varnhold):")
        small = self.build(here="varnhold", log=log, max_lines=6)
        self.assertEqual(len(small["block"].split("\n")), 7)

    def test_log_parts_takes_the_three_newest_by_number_whatever_their_order(self):
        w, t = A.log_parts(LOG)
        self.assertIn("Session 9", w)
        self.assertIn("Session 7", w)
        self.assertNotIn("Session 6", w)
        self.assertNotIn("Jost", w)
        self.assertIn("toll house", t)
        up = LOG.replace("### Session 9", "### Session 1").replace("### Session 6", "### Session 9")
        self.assertIn("Captain Ysolde", A.log_parts(up)[0])


if __name__ == "__main__":
    unittest.main()
