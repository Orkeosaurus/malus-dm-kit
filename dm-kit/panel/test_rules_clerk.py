"""Unit tests for rules_clerk.py (queue, limits, follow-ups and delivery; no Claude needed).
Run in the panel folder:  python -m unittest test_rules_clerk -v
"""
import os
import tempfile
import unittest

import rules_clerk as R


class Clock:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t


def clerk(run=None, clock=None):
    d = tempfile.mkdtemp()
    asked = []

    def fake(prompt):
        asked.append(prompt)
        return "Fortune points let you reroll a failed test (Core p. 171)."
    c = R.Clerk(os.path.join(d, "rules.json"), run=run or fake, now=clock or Clock(), start=False, folder=d)
    return c, asked


class Asking(unittest.TestCase):
    def test_answer_is_queued_then_delivered_once(self):
        c, asked = clerk()
        r = c.ask("How does Fortune work?", "u1", "Sable")
        self.assertTrue(r["ok"])
        c.answer_one(c.q.get())
        p = c.pending()
        self.assertEqual(len(p), 1)
        self.assertEqual(p[0]["user_id"], "u1")
        self.assertIn("Core p. 171", p[0]["answer"])
        c.delivered([p[0]["id"]])
        self.assertEqual(c.pending(), [])

    def test_answers_survive_a_restart(self):
        c, _ = clerk()
        c.ask("q?", "u1", "Sable")
        c.answer_one(c.q.get())
        c2 = R.Clerk(c.store, run=lambda p: "x", start=False, folder=c.folder)
        self.assertEqual(len(c2.pending()), 1)

    def test_too_long_is_answered_at_once(self):
        c, asked = clerk()
        c.ask("x" * (R.MAX_LEN + 1), "u1", "Sable")
        self.assertEqual(c.q.qsize(), 0)
        self.assertEqual(c.pending()[0]["answer"], R.TOO_LONG)
        self.assertEqual(asked, [])

    def test_one_question_per_ten_seconds_per_person(self):
        clock = Clock()
        c, _ = clerk(clock=clock)
        c.ask("first?", "u1", "Sable")
        c.ask("second?", "u1", "Sable")
        self.assertEqual(c.q.qsize(), 1)
        self.assertEqual(c.pending()[0]["answer"], R.TOO_FAST)
        c.ask("other person?", "u2", "Riki")
        self.assertEqual(c.q.qsize(), 2)
        clock.t += R.USER_GAP + 1
        c.ask("third?", "u1", "Sable")
        self.assertEqual(c.q.qsize(), 3)

    def test_queue_limit(self):
        clock = Clock()
        c, _ = clerk(clock=clock)
        for i in range(R.QUEUE_MAX):
            c.ask("q?", f"u{i}", "x")
        c.ask("one too many?", "u99", "x")
        self.assertEqual(c.q.qsize(), R.QUEUE_MAX)
        self.assertEqual(c.pending()[-1]["answer"], R.BUSY)

    def test_empty_is_refused(self):
        c, _ = clerk()
        self.assertFalse(c.ask("   ", "u1", "x")["ok"])
        self.assertFalse(c.ask("q", "", "x")["ok"])

    def test_failure_gives_the_plain_answer(self):
        def boom(prompt):
            raise TimeoutError("90 s")
        c, _ = clerk(run=boom)
        c.ask("q?", "u1", "x")
        c.answer_one(c.q.get())
        self.assertEqual(c.pending()[0]["answer"], R.FAIL)


class FollowUps(unittest.TestCase):
    def test_previous_exchange_goes_along_when_recent(self):
        clock = Clock()
        c, asked = clerk(clock=clock)
        c.ask("How does Fortune work?", "u1", "Sable")
        c.answer_one(c.q.get())
        clock.t += 60
        c.ask("and for a Dwarf?", "u1", "Sable")
        c.answer_one(c.q.get())
        self.assertIn("Earlier, the same player asked: How does Fortune work?", asked[1])
        self.assertNotIn("Earlier", asked[0])

    def test_old_exchange_is_dropped(self):
        clock = Clock()
        c, asked = clerk(clock=clock)
        c.ask("How does Fortune work?", "u1", "Sable")
        c.answer_one(c.q.get())
        clock.t += R.FOLLOW_UP + 5
        c.ask("and Resolve?", "u1", "Sable")
        c.answer_one(c.q.get())
        self.assertNotIn("Earlier", asked[1])

    def test_someone_elses_exchange_never_goes_along(self):
        clock = Clock()
        c, asked = clerk(clock=clock)
        c.ask("How does Fortune work?", "u1", "Sable")
        c.answer_one(c.q.get())
        c.ask("and Resolve?", "u2", "Riki")
        c.answer_one(c.q.get())
        self.assertNotIn("Earlier", asked[1])


class Command(unittest.TestCase):
    def test_flags_keep_the_clerk_boxed_in(self):
        cmd = R.claude_cmd("claude")
        for flag in ("--restricted", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence"):
            self.assertIn(flag, cmd)
        self.assertEqual(cmd[cmd.index("--tools") + 1], "Read,Grep,Glob")
        self.assertEqual(cmd[cmd.index("--permission-mode") + 1], "dontAsk")
        self.assertEqual(cmd[cmd.index("--model") + 1], R.MODEL)
        self.assertNotIn("--mcp-config", cmd)


class TableRules(unittest.TestCase):
    def test_newer_table_rules_are_copied_in(self):
        d = tempfile.mkdtemp()
        src = os.path.join(d, "src-table-rules.md")
        with open(src, "w") as f:
            f.write("rule one")
        folder = os.path.join(d, "clerk")
        os.makedirs(folder)
        c = R.Clerk(os.path.join(d, "rules.json"), run=lambda p: "ok", start=False, folder=folder, table_rules_src=src)
        c.ask("q?", "u1", "x")
        c.answer_one(c.q.get())
        with open(os.path.join(folder, "table-rules.md")) as f:
            self.assertEqual(f.read(), "rule one")


if __name__ == "__main__":
    unittest.main()


class FromTheGate(unittest.TestCase):
    """The gatekeeper (gate.py, issue #35) hands a rules or how-to line to the clerk: the answer goes in the chat for
    everyone, and FOR THE DM, a failure or a full queue passes the line to the DM instead."""

    def hooks(self):
        got = {"pass": [], "answer": []}
        return got, dict(public=True, on_pass=lambda why: got["pass"].append(why), on_answer=lambda a: got["answer"].append(a))

    def test_public_answer(self):
        c, _ = clerk()
        got, kw = self.hooks()
        self.assertTrue(c.ask("is Dodge an action?", "u1", "Dana", **kw)["ok"])
        c.answer_one(c.q.get())
        p = c.pending()
        self.assertEqual((len(p), p[0]["public"]), (1, True))
        self.assertEqual(len(got["answer"]), 1)
        self.assertEqual(got["pass"], [])

    def test_for_the_dm_passes_it_on(self):
        c, _ = clerk(run=lambda prompt: "FOR THE DM")
        got, kw = self.hooks()
        c.ask("why am I prone?", "u1", "Dana", **kw)
        c.answer_one(c.q.get())
        self.assertEqual(c.pending(), [])
        self.assertEqual(len(got["pass"]), 1)

    def test_failure_passes_it_on(self):
        def boom(prompt):
            raise RuntimeError("x")
        c, _ = clerk(run=boom)
        got, kw = self.hooks()
        c.ask("q?", "u1", "Dana", **kw)
        c.answer_one(c.q.get())
        self.assertEqual(c.pending(), [])
        self.assertEqual(len(got["pass"]), 1)

    def test_a_full_queue_or_too_fast_is_refused_not_answered(self):
        clock = Clock()
        c, _ = clerk(clock=clock)
        got, kw = self.hooks()
        self.assertTrue(c.ask("q1?", "u1", "Dana", **kw)["ok"])
        r = c.ask("q2?", "u1", "Dana", **kw)
        self.assertFalse(r["ok"])
        self.assertEqual(c.pending(), [])
        for i in range(R.QUEUE_MAX):
            c.ask(f"x{i}?", f"v{i}", "Kim")
        self.assertFalse(c.ask("q3?", "u9", "Lee", **kw)["ok"])
        self.assertFalse(c.ask("q " * 400, "u8", "Lee", **kw)["ok"])

    def test_private_for_the_dm_gets_a_friendly_line(self):
        c, _ = clerk(run=lambda prompt: "FOR THE DM")
        c.ask("what's behind the door?", "u1", "Dana")
        c.answer_one(c.q.get())
        p = c.pending()
        self.assertEqual(p[0]["answer"], R.NOT_RULES)
        self.assertFalse(p[0]["public"])
