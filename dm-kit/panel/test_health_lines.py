"""Every line the bridge writes for Gamemaster eyes only (secret=True) is sorted where it is written (issue #168, brief
project-files/briefs/one-window-player.md, decision 5): health=True, all code's own words about the machine, which the
owner's seat reads too; health="...", those words, where the line itself quotes the DM; health=False, a story line, of
which the seat reads only that there is one. The seat's side: malus-narrator/private.js. python -m unittest test_health_lines -v"""
import ast, glob, os, time, types, unittest

HERE = os.path.dirname(os.path.abspath(__file__))


def secret_lines():
    """(file, line, the health= node or None) of every call with secret=True in the bridge."""
    for path in sorted(glob.glob(os.path.join(HERE, "bridge*.py"))):
        with open(path, encoding="utf-8") as f:
            tree = ast.parse(f.read())
        for n in ast.walk(tree):
            if isinstance(n, ast.Call):
                kw = {k.arg: k.value for k in n.keywords}
                if isinstance(kw.get("secret"), ast.Constant) and kw["secret"].value is True:
                    yield os.path.basename(path), n.lineno, kw.get("health")


class Sorted(unittest.TestCase):
    def test_every_secret_line_says_what_it_is(self):
        lines = list(secret_lines())
        self.assertGreaterEqual(len(lines), 7)
        for name, at, health in lines:
            self.assertIsNotNone(health, f"{name}:{at} writes a line for the Gamemaster logins only and does not say health=")

    def test_what_quotes_the_dm_or_the_world_is_never_health(self):
        """The lines known to quote: a Do line that failed twice, and to whom a private note went."""
        for name in ("bridge_do.py", "bridge_whispers.py"):
            got = [h for f, _, h in secret_lines() if f == name]
            self.assertTrue(got and all(isinstance(h, ast.Constant) and h.value is False for h in got), name)

    def test_the_machines_own_lines_reach_the_owners_seat(self):
        for name in ("bridge_say.py", "bridge_refresh.py"):
            got = [h for f, _, h in secret_lines() if f == name]
            self.assertTrue(got and all(isinstance(h, ast.Constant) and h.value is True for h in got), name)


class TheDesk(unittest.TestCase):
    def test_a_hand_back_keeps_the_desks_own_words_from_the_seat(self):
        import bridge
        self.assertIs(bridge.desk_health(failed="its turn ended in an error", how=None), True)
        self.assertIs(bridge.desk_health(failed=None, how="ended"), True)
        words = bridge.desk_health(failed=None, how="handback")
        self.assertIsInstance(words, str)
        self.assertIn("back with the DM", words)


class TheSeatsTest(unittest.TestCase):
    """POST /seat-test, the PC test's (dm-kit/build-test/owners-seat): owners made up for a while, and one line of each kind
    in the sandbox's history with no turn. In memory, the sandbox alone, over by itself."""

    def setUp(self):
        import bridge
        self.B, self.lines = bridge, []
        self.was = (bridge.DMS, dict(bridge.SEAT_TEST))
        add = lambda role, text, **kw: self.lines.append((role, text, kw))
        bridge.DMS = {"tutorial": types.SimpleNamespace(add=add), "campaign": None}

    def tearDown(self):
        self.B.DMS = self.was[0]
        self.B.SEAT_TEST.clear()
        self.B.SEAT_TEST.update(self.was[1])

    def test_made_up_owners_count_for_a_while(self):
        B = self.B
        self.assertEqual(B.is_owner("zz1", {}), "")
        self.assertTrue(B.seat_test({"owners": ["zz1"], "seconds": 60})["ok"])
        self.assertEqual(B.is_owner("zz1", {}), "config")
        self.assertIn("zz1", B.for_the_owner()["owners"])
        self.assertEqual(B.is_owner("zz2", {}), "")
        B.SEAT_TEST["until"] = time.time() - 1
        self.assertEqual(B.is_owner("zz1", {}), "")
        self.assertNotIn("zz1", B.for_the_owner()["owners"])
        B.seat_test({"owners": ["zz1"], "seconds": 10 ** 9})
        self.assertLessEqual(B.SEAT_TEST["until"], time.time() + 3601)
        B.seat_test({"owners": []})
        self.assertNotIn("zz1", B.owners_listed())

    def test_a_line_of_each_kind_and_nothing_else(self):
        B = self.B
        B.seat_test({"line": "health"})
        B.seat_test({"line": "story", "text": "PC test zebra"})
        B.seat_test({"line": "dm", "text": "PC test.\n\n> Combat: next"})
        self.assertEqual([(r, k.get("secret"), k.get("health")) for r, _, k in self.lines],
                         [("note", True, True), ("note", True, False), ("dm", None, None)])
        self.assertIn("table hand", self.lines[0][1])
        self.assertIn("zebra", self.lines[1][1])
        self.assertFalse(B.seat_test({"line": "other"})["ok"])
        self.assertEqual(len(self.lines), 3)


if __name__ == "__main__":
    unittest.main()
