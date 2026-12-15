"""Unit tests for rules_clerk.py (queue, limits, follow-ups and delivery; no Claude needed).
Run in the panel folder:  python -m unittest test_rules_clerk -v
"""
import json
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
    c = R.Clerk(os.path.join(d, "rules.json"), run=run or fake, now=clock or Clock(), start=False, folder=d,
                gaps=os.path.join(d, "rules-gaps.jsonl"))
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


GAP_ANSWER = "That isn't in the rulebooks I can open. Ask the DM.\nSource: Core index p. 347"


class Kinds(unittest.TestCase):
    """Each answer says what kind it is, so the window offers "Show the table" only under a real answer (#109)."""

    def test_kinds(self):
        clock = Clock()
        cases = [("Rerolls are Fortune's job.\nSource: Core p. 171", "answer"), (GAP_ANSWER, "gap"), ("FOR THE DM", "not_rules")]
        for answer, kind in cases:
            c, _ = clerk(run=lambda p, a=answer: a, clock=clock)
            c.ask("q?", "u1", "Sable")
            c.answer_one(c.q.get())
            self.assertEqual(c.pending()[0]["kind"], kind, answer)

    def test_failed_and_refused(self):
        def boom(prompt):
            raise TimeoutError("90 s")
        c, _ = clerk(run=boom)
        c.ask("q?", "u1", "x")
        c.answer_one(c.q.get())
        self.assertEqual(c.pending()[0]["kind"], "failed")
        c2, _ = clerk()
        c2.ask("x" * (R.MAX_LEN + 1), "u1", "Sable")
        self.assertEqual(c2.pending()[0]["kind"], "refused")


class Gaps(unittest.TestCase):
    """Questions the books couldn't answer go in rules-gaps.jsonl with no name and no user id (#109 D)."""

    def read(self, c):
        if not os.path.exists(c.gaps):
            return []
        with open(c.gaps, encoding="utf-8") as f:
            return [json.loads(line) for line in f if line.strip()]

    def test_a_gap_is_kept_without_a_name(self):
        c, _ = clerk(run=lambda p: GAP_ANSWER)
        c.ask("How do I play a game of Blood Bowl?", "uSable", "Sable")
        c.answer_one(c.q.get())
        lines = self.read(c)
        self.assertEqual(len(lines), 1)
        self.assertEqual(lines[0]["question"], "How do I play a game of Blood Bowl?")
        self.assertRegex(lines[0]["date"], r"^\d{4}-\d\d-\d\d$")
        blob = json.dumps(lines)
        self.assertNotIn("Sable", blob)
        self.assertNotIn("uSable", blob)
        self.assertEqual(set(lines[0]), {"date", "question"})

    def test_a_curly_apostrophe_is_a_gap_too(self):
        c, _ = clerk(run=lambda p: "That isn’t in the rulebooks I can open.")
        c.ask("q?", "u1", "x")
        c.answer_one(c.q.get())
        self.assertEqual(len(self.read(c)), 1)

    def test_a_public_gap_counts(self):
        c, _ = clerk(run=lambda p: GAP_ANSWER)
        c.ask("q?", "u1", "Dana", public=True, on_pass=lambda w: None, on_answer=lambda a: None)
        c.answer_one(c.q.get())
        self.assertEqual(len(self.read(c)), 1)

    def test_refusals_failures_and_for_the_dm_are_not_gaps(self):
        c, _ = clerk(run=lambda p: "FOR THE DM")
        c.ask("What is behind the cellar door?", "u1", "x")
        c.answer_one(c.q.get())
        c.ask("y" * (R.MAX_LEN + 1), "u2", "x")

        def boom(prompt):
            raise RuntimeError("x")
        c.run = boom
        c.ask("q?", "u3", "x")
        c.answer_one(c.q.get())
        self.assertEqual(self.read(c), [])

    def test_a_good_answer_is_not_a_gap(self):
        c, _ = clerk()
        c.ask("How does Fortune work?", "u1", "x")
        c.answer_one(c.q.get())
        self.assertEqual(self.read(c), [])


def quick_clerk(answers=None):
    """A clerk whose folder holds quick.json and the three stamped files; answers: question -> answer text."""
    c, asked = clerk(run=lambda p: (asked.append(p), (answers or {}).get(p.split("\n")[-1], "Do it so.\nSource: Core p. 1"))[1])
    for name, text in (("CLAUDE.md", "clerk rules"), ("table-rules.md", "table rule one"), ("rules-manifest.json", "{}")):
        with open(os.path.join(c.folder, name), "w", encoding="utf-8") as f:
            f.write(text)
    with open(os.path.join(c.folder, "quick.json"), "w", encoding="utf-8") as f:
        json.dump({"questions": [{"key": "turn", "label": "My turn in a fight", "question": "What can I do on my turn?"},
                                 {"key": "fortune", "label": "Fortune and Resolve", "question": "What can I spend Fortune on?"}]}, f)
    return c, asked


def drain_low(c):
    while True:
        item = c._take_low()
        if item is None:
            return
        c.answer_one(item)


class QuickAnswers(unittest.TestCase):
    """One-click questions answered at once from answers the clerk wrote earlier, stamped by its files (#109 B)."""

    def test_refresh_asks_each_missing_question_once_at_low_priority(self):
        c, asked = quick_clerk()
        self.assertEqual(c.refresh_quick(), 2)
        self.assertEqual(c.refresh_quick(), 0, "already queued: not queued twice")
        self.assertEqual(c.q.qsize(), 0, "not in the players' queue")
        drain_low(c)
        self.assertEqual(len(asked), 2)
        self.assertEqual(c.refresh_quick(), 0, "fresh answers: nothing to ask")
        self.assertEqual(c.pending(), [], "a quick answer is never whispered")

    def test_a_players_question_goes_first(self):
        c, _ = quick_clerk()
        c.refresh_quick()
        c.ask("How does Fortune work?", "u1", "Sable")
        first = c._next(wait=0)
        self.assertEqual(first["user_id"], "u1")
        self.assertTrue(c._next(wait=0).get("quick"))

    def test_quick_serves_only_fresh_answers(self):
        c, _ = quick_clerk()
        r = c.quick()
        self.assertEqual([q["key"] for q in r["questions"]], ["turn", "fortune"])
        self.assertTrue(all(q["answer"] is None and not q["made"] for q in r["questions"]))
        drain_low(c)
        r = c.quick()
        self.assertTrue(all(q["answer"] and q["made"] for q in r["questions"]), r)
        self.assertIn("Source: Core p. 1", r["questions"][0]["answer"])
        self.assertEqual(r["questions"][0]["label"], "My turn in a fight")

    def test_a_changed_table_rule_makes_every_answer_stale_and_none_is_served(self):
        c, asked = quick_clerk()
        c.refresh_quick()
        drain_low(c)
        with open(os.path.join(c.folder, "table-rules.md"), "a", encoding="utf-8") as f:
            f.write("\nrule two")
        r = c.quick()
        self.assertTrue(all(q["answer"] is None and q["made"] for q in r["questions"]), "stale: kept but never served")
        n = len(asked)
        drain_low(c)
        self.assertEqual(len(asked), n + 2, "both re-asked")
        self.assertTrue(all(q["answer"] for q in c.quick()["questions"]))

    def test_a_stale_stamp_re_asks_only_that_question(self):
        c, asked = quick_clerk()
        c.refresh_quick()
        drain_low(c)
        with open(c.quick_answers) as f:
            data = json.load(f)
        data["answers"]["fortune"]["stamp"] = "old"
        with open(c.quick_answers, "w") as f:
            json.dump(data, f)
        self.assertEqual(c.refresh_quick(), 1)
        item = c._take_low()
        self.assertEqual(item["quick"], "fortune")

    def test_for_the_dm_and_no_answer_are_not_stored_and_not_retried_until_something_changes(self):
        c, asked = quick_clerk({"What can I do on my turn?": "FOR THE DM", "What can I spend Fortune on?": GAP_ANSWER})
        c.refresh_quick()
        drain_low(c)
        r = c.quick()
        self.assertTrue(all(q["answer"] is None and not q["made"] for q in r["questions"]))
        with open(c.quick_answers) as f:
            data = json.load(f)
        self.assertEqual(data["answers"], {})
        self.assertEqual(set(data["failed"]), {"turn", "fortune"})
        self.assertEqual(c.refresh_quick(), 0, "same stamp: not asked again on every look")
        self.assertEqual(c.refresh_quick(retry_failed=True), 2, "a bridge start tries again")
        self.assertFalse(os.path.exists(c.gaps), "a quick question is never a player's gap")

    def test_a_failure_is_recorded_and_a_later_good_answer_clears_it(self):
        c, _ = quick_clerk()

        def boom(prompt):
            raise TimeoutError("90 s")
        good = c.run
        c.run = boom
        c.refresh_quick()
        drain_low(c)
        with open(c.quick_answers) as f:
            self.assertEqual(set(json.load(f)["failed"]), {"turn", "fortune"})
        c.run = good
        c.refresh_quick(retry_failed=True)
        drain_low(c)
        with open(c.quick_answers) as f:
            data = json.load(f)
        self.assertEqual(data["failed"], {})
        self.assertEqual(set(data["answers"]), {"turn", "fortune"})

    def test_the_question_is_asked_the_normal_way(self):
        c, asked = quick_clerk()
        c.refresh_quick()
        drain_low(c)
        self.assertEqual(asked[0], R.make_prompt("What can I do on my turn?"))

    def test_no_quick_file_no_questions(self):
        c, _ = clerk()
        self.assertEqual(c.quick(), {"questions": []})
        self.assertEqual(c.refresh_quick(), 0)

    def test_a_newer_dm_table_rules_copied_in_re_asks(self):
        c, asked = quick_clerk()
        c.refresh_quick()
        drain_low(c)
        src = os.path.join(c.folder, "dm-table-rules.md")
        with open(src, "w", encoding="utf-8") as f:
            f.write("a newer table rule")
        os.utime(src, (2e9, 2e9))
        c.table_rules_src = src
        n = len(asked)
        c.ask("How does Fortune work?", "u1", "Sable")
        c.answer_one(c.q.get())
        self.assertGreaterEqual(len(c.low), 2, "the copy made both stale, so both are queued again")
        drain_low(c)
        self.assertEqual(len(asked), n + 3)


class Stamp(unittest.TestCase):
    def test_stamp_covers_the_three_files_and_the_question(self):
        d = tempfile.mkdtemp()
        for name in R.STAMP_FILES:
            with open(os.path.join(d, name), "w") as f:
                f.write(name)
        a = R.stamp(d, "q?")
        self.assertNotEqual(a, R.stamp(d, "other?"))
        for name in R.STAMP_FILES:
            with open(os.path.join(d, name), "a") as f:
                f.write("!")
            b = R.stamp(d, "q?")
            self.assertNotEqual(a, b, name)
            a = b


class Ids(unittest.TestCase):
    def test_an_answer_id_cannot_be_guessed_from_the_clock(self):
        c, _ = clerk()
        a = c.ask("q?", "u1", "x")["id"]
        b = c.ask("q?", "u2", "x")["id"]
        self.assertNotEqual(a, b)
        self.assertRegex(a, r"^r\d+-[0-9a-f]{8}$")


class Wording(unittest.TestCase):
    def test_the_gap_words_are_the_clerks_own(self):
        """NOT_IN_BOOKS reads the sentence the clerk's CLAUDE.md tells it to say (repo, or the PC's live folder)."""
        here = os.path.dirname(os.path.abspath(__file__))
        for p in (os.path.join(here, "..", "..", "rules-clerk", "CLAUDE.md"), os.path.join(here, "..", "..", "Malus Rules", "CLAUDE.md")):
            if os.path.exists(p):
                with open(p, encoding="utf-8") as f:
                    text = f.read()
                said = text[text.index('say: "') + 6:].split('"')[0]
                self.assertTrue(R.NOT_IN_BOOKS.match(said), said)
                return
        self.skipTest("the clerk's CLAUDE.md is not beside the panel folder")


class QuickEdges(unittest.TestCase):
    def test_an_empty_answer_is_a_failure(self):
        c, _ = quick_clerk({"What can I do on my turn?": "  "})
        c.refresh_quick()
        drain_low(c)
        with open(c.quick_answers) as f:
            data = json.load(f)
        self.assertIn("turn", data["failed"])
        self.assertNotIn("turn", data["answers"])

    def test_failed_and_recent_gaps_readers(self):
        c, _ = quick_clerk({"What can I do on my turn?": "FOR THE DM"})
        c.refresh_quick()
        drain_low(c)
        self.assertEqual([f["question"] for f in R.failed_quick(c.folder)], ["What can I do on my turn?"])
        self.assertEqual(R.failed_quick(tempfile.mkdtemp()), [])
