"""Session zero before the first scene (session_zero.py, issue #140). No Claude, no Foundry. In the bridge: test_opening.py.
  python -m unittest test_session_zero -v      (from the panel folder)"""
import os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import session_zero as Z  # noqa: E402

LOG = """# Campaign log
## Table agreement
(Written in session zero.)
{marker}
- Tone:{tone}
- Lethality: full.
- Lines (never in the game):
- Veils (happen off-screen):
- Why the PCs stay together:{why}
- Covers these players:{who}

## Rulings
- Tone: not this one
"""


def log(marker="_Not set yet: run session zero before the next session._", tone="", why="", who=""):
    return LOG.format(marker=marker, tone=tone, why=why, who=who)


DONE = log(marker="", tone=" grim, with jokes", why=" they owe one another", who=" Kim, Dana")


class Missing(unittest.TestCase):
    def test_a_fresh_log_owes_all_three(self):
        self.assertEqual(Z.missing(log()), [w for _, w in Z.FIELDS])
        self.assertIn("the tone and the mix, why the PCs stay together and who took part", Z.block(log()))

    def test_half_done_names_what_is_left(self):
        self.assertEqual(Z.missing(log(tone=" grim", who=" Kim")), ["why the PCs stay together"])
        self.assertEqual(Z.missing(log(marker="", tone=" grim", who=" Kim")), ["why the PCs stay together"], "the marker gone too early")

    def test_all_there_but_the_marker(self):
        got = Z.missing(log(tone=" grim", why=" a debt", who=" Kim"))
        self.assertEqual(len(got), 1)
        self.assertIn("Not set yet", got[0])

    def test_done(self):
        self.assertEqual(Z.missing(DONE), [])
        self.assertEqual(Z.block(DONE), "")

    def test_an_answer_on_the_next_lines_counts(self):
        self.assertEqual(Z.missing(log(marker="", tone="\n  - grim\n  - some jokes", why=" x", who=" Kim")), [])

    def test_a_log_the_dm_wrote_its_own_way(self):
        self.assertEqual(Z.missing("## Table agreement\nWe want it grim. Kim and Dana took part.\n"), [])
        self.assertEqual(Z.missing("## Table agreement\n- **Tone and mix:** grim\n"), [])
        self.assertEqual(Z.missing("## Something else\n- Tone:\n"), [], "no such section: nothing is owed")
        self.assertEqual(Z.missing(""), [])

    def test_the_real_log_still_has_the_lines_code_reads(self):
        with open(os.path.join(os.path.dirname(HERE), "campaign-log.md"), encoding="utf-8") as f:
            section = Z.section(f.read(), "Table agreement")
        for label, _ in Z.FIELDS:
            self.assertRegex(section, rf"(?m)^- {label}")


class Checks(unittest.TestCase):
    def test_which_checks_wait(self):
        for r in ("the session starts", "the first scene", "", "we begin", "session 2 starts, welcome back"):
            self.assertTrue(Z.refuses(r), r)
        for r in ("back from the break", "everyone back?"):
            self.assertFalse(Z.refuses(r), r)

    def test_told_twice_in_ten_minutes(self):
        t = Z.Tries()
        self.assertEqual([t.tell(0), t.tell(10), t.tell(20), t.tell(601), t.tell(605)], [True, True, False, True, False])


if __name__ == "__main__":
    unittest.main()
