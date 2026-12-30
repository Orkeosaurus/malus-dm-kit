"""Every line the bridge writes for Gamemaster eyes only (secret=True) is sorted where it is written (issue #168, brief
project-files/briefs/one-window-player.md, decision 5): health=True, all code's own words about the machine, which the
owner's seat reads too; health="...", those words, where the line itself quotes the DM; health=False, a story line, of
which the seat reads only that there is one. The seat's side: malus-narrator/private.js. python -m unittest test_health_lines -v"""
import ast, glob, os, unittest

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


if __name__ == "__main__":
    unittest.main()
