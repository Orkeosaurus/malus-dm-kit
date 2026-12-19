"""Bridge tests for the guided tutorial's run (issue #101 Build 1): POST/GET /tutorial, the tutorial's start set in
/sandbox-reset, and the line on the sandbox DM's prompt. Run in the panel folder:
python -m unittest test_tutorial_bridge -v   (no DM, no Claude, no model: temp folders and a test server)."""
import json
import os
import threading
import unittest
import urllib.request
from http.server import ThreadingHTTPServer

import bridge as B
import test_sandbox as TSB

CARD = TSB.CARD

LESSONS = {
    "plan": 30,
    "beats": [{"id": "before", "minutes": 10, "cut": False}, {"id": "town", "minutes": 20}],
    "lessons": [{"id": "welcome", "track": "player", "per": "table", "beat": "before", "must": True},
                {"id": "talk", "track": "player", "per": "player", "beat": "town", "must": True},
                {"id": "host-begin", "track": "host", "per": "table", "beat": "before", "must": True}],
}


class Tutorial(TSB.Folders):
    def setUp(self):
        super().setUp()
        self.saved_tu = B.TUTORIAL_DIR, B.TUTORIAL_RUN_FILE, B.LOGDIR
        B.TUTORIAL_DIR = os.path.join(B.SANDBOX_DIR, "tutorial")
        B.TUTORIAL_RUN_FILE = os.path.join(self.tmp.name, "tutorial-run.json")
        B.LOGDIR = os.path.join(self.tmp.name, "logs")
        self.write(os.path.join(B.TUTORIAL_DIR, "tutorial.json"), json.dumps(LESSONS))

    def tearDown(self):
        B.TUTORIAL_DIR, B.TUTORIAL_RUN_FILE, B.LOGDIR = self.saved_tu
        super().tearDown()


class Run(Tutorial):
    def test_start_claim_lesson_status_end(self):
        self.assertEqual(B.tutorial_prompt_line(), "")                 # nothing runs: no line
        self.assertTrue(B.tutorial_op({"op": "start", "host": "Dustin"}, now=0)["ok"])
        self.assertTrue(B.tutorial_op({"op": "claim", "user": "Sable", "actor": "Faelan"}, now=1)["ok"])
        r = B.tutorial_op({"op": "claim", "user": "Riki", "actor": "Faelan"}, now=2)
        self.assertFalse(r["ok"])
        self.assertIn("Sable", r["text"])
        self.assertTrue(B.tutorial_op({"op": "lesson", "id": "welcome"}, now=60)["ok"])
        self.assertFalse(B.tutorial_op({"op": "lesson", "id": "juggling"}, now=60)["ok"])
        self.assertTrue(B.tutorial_op({"op": "beat", "id": "town"}, now=120)["ok"])
        line = B.tutorial_prompt_line(count_turn=True, now=180)
        self.assertIn("beat town (2 of 2)", line)
        self.assertIn("talk (Sable)", line)
        self.assertIn("Host only (Dustin): host-begin", line)
        st = B.tutorial_op({"op": "status"}, now=240)
        self.assertTrue(st["running"])
        self.assertEqual(st["report"]["turns"], 1)
        self.assertIn("<h2>Tutorial report (running)</h2>", st["html"])     # Build 2: the journal page
        self.assertIn("talk", B.tutorial_desk_line("[{lessons}]"))            # Build 2: the desks' line
        end = B.tutorial_op({"op": "end"}, now=300)
        self.assertIn("<h2>Tutorial report</h2>", end["html"])
        self.assertIn("never came up", end["text"])
        self.assertFalse(os.path.exists(B.TUTORIAL_RUN_FILE))
        kept = [f for f in os.listdir(B.LOGDIR) if f.startswith("tutorial-run-")]
        self.assertEqual(len(kept), 1)
        self.assertEqual(B.tutorial_prompt_line(), "")
        self.assertEqual(B.tutorial_desk_line("[{lessons}]"), "")
        st = B.tutorial_op({"op": "status"})
        self.assertFalse(st["running"])
        self.assertIn("lessons", st["last"])                          # the last report stays readable as JSON
        self.assertEqual(st["last_run"]["claims"], {"Sable": "Faelan"})   # and its record (practice players #100 B4)

    def test_reset_keeps_claims_unless_asked(self):
        B.tutorial_op({"op": "start", "host": "Dustin", "claims": {"Sable": "Faelan"}}, now=0)
        B.tutorial_op({"op": "lesson", "id": "welcome"}, now=5)
        B.tutorial_op({"op": "reset"}, now=10)
        st = B.tutorial_op({"op": "status"}, now=10)
        self.assertEqual(st["run"]["claims"], {"Sable": "Faelan"})
        self.assertEqual(st["run"]["taught"], {})
        B.tutorial_op({"op": "reset", "claims": False}, now=10)
        self.assertEqual(B.tutorial_op({"op": "status"}, now=10)["run"]["claims"], {})

    def test_a_death_frees_the_login(self):
        B.tutorial_op({"op": "start", "claims": {"Sable": "Faelan"}}, now=0)
        r = B.tutorial_op({"op": "death", "user": "Sable"}, now=50)
        self.assertIn("Faelan died", r["text"])
        self.assertTrue(B.tutorial_op({"op": "claim", "user": "Sable", "actor": "Otto Lindner"}, now=51)["ok"])

    def test_ops_with_no_run_are_refused(self):
        self.assertFalse(B.tutorial_op({"op": "lesson", "id": "welcome"})["ok"])


class StartSet(Tutorial):
    def test_the_tutorials_files_replace_the_sandboxs(self):
        self.write(os.path.join(B.SANDBOX_START, "npcs", "wilma.md"), CARD)
        self.write(os.path.join(B.SANDBOX_START, "sandbox-log.md"), "# Sandbox log\n\n## Now\nStocked.\n")
        self.write(os.path.join(B.TUTORIAL_DIR, "npcs", "brewer.md"), CARD)
        self.write(os.path.join(B.TUTORIAL_DIR, "handouts", "letter.json"), "{}")
        self.write(os.path.join(B.TUTORIAL_DIR, "sandbox-log.md"), "# Sandbox log\n\n## Now\nThe tutorial.\n")
        self.write(os.path.join(B.SANDBOX_NPC_DIR, "wilma.md"), CARD)
        r = B.sandbox_reset("tutorial")
        self.assertTrue(r["ok"], r)
        self.assertEqual(sorted(os.listdir(B.SANDBOX_NPC_DIR)), [".gitignore", "brewer.md"])
        self.assertEqual(sorted(os.listdir(B.SANDBOX_HANDOUT_DIR)), [".gitignore", "letter.json"])
        with open(B.SANDBOX_LOG, encoding="utf-8") as f:
            self.assertIn("The tutorial.", f.read())
        B.sandbox_reset()                                          # the end: back to the stocked start
        self.assertEqual(os.listdir(B.SANDBOX_NPC_DIR), ["wilma.md"])

    def test_while_it_runs_its_cards_and_papers_stay_out_of_git(self):
        """#100 B4: the sync job's commit message lists file names, and the tutorial's are its story's people and papers."""
        self.write(os.path.join(B.SANDBOX_START, "sandbox-log.md"), "# Sandbox log\n")
        self.write(os.path.join(B.TUTORIAL_DIR, "sandbox-log.md"), "# Sandbox log\n")
        B.sandbox_reset("tutorial")
        with open(os.path.join(B.SANDBOX_NPC_DIR, ".gitignore"), encoding="utf-8") as f:
            self.assertIn("\n*.md\n", f.read())
        with open(os.path.join(B.SANDBOX_HANDOUT_DIR, ".gitignore"), encoding="utf-8") as f:
            self.assertIn("\n*.json\n", f.read())
        B.sandbox_reset()
        self.assertFalse(os.path.exists(os.path.join(B.SANDBOX_NPC_DIR, ".gitignore")))
        self.assertFalse(os.path.exists(os.path.join(B.SANDBOX_HANDOUT_DIR, ".gitignore")))
        with open(os.path.join(os.path.dirname(B.HERE), "..", ".gitignore"), encoding="utf-8") as f:
            root = f.read()
        self.assertIn("dm-kit/sandbox/npcs/.gitignore", root)
        self.assertIn("dm-kit/sandbox/handouts/.gitignore", root)


class Practice(Tutorial):
    """A practice night's tutorial run (practice players #100 Build 4): no host, and a faster clock."""

    def setUp(self):
        super().setUp()
        self.saved_pr = B.PRACTICE

        class On:
            state = "on"
        B.PRACTICE = On()

    def tearDown(self):
        B.PRACTICE = self.saved_pr
        super().tearDown()

    def test_no_host_at_a_practice_table(self):
        B.tutorial_op({"op": "start", "host": "Dustin", "claims": {"Bo": "Faelan"}}, now=0)
        st = B.tutorial_op({"op": "status"}, now=1)
        self.assertIsNone(st["run"]["host"])
        self.assertNotIn("Host only", B.tutorial_prompt_line(now=60))
        self.assertEqual(st["report"]["must_untaught"], ["welcome", "talk"], "no host lesson is owed at a practice table")

    def test_the_clock_runs_faster(self):
        B.tutorial_op({"op": "start"}, now=1000)
        k = B.PR.load_config()["tutorial_clock"]
        self.assertGreater(k, 1)
        self.assertIn(f"{int(12 * k)} real minutes played", B.tutorial_prompt_line(now=1000 + 12 * 60))
        B.PRACTICE.state = "idle"
        self.assertIn("12 real minutes played", B.tutorial_prompt_line(now=1000 + 12 * 60))


class Http(Tutorial):
    def setUp(self):
        super().setUp()
        self.write(os.path.join(B.TUTORIAL_DIR, "sandbox-log.md"), "# Sandbox log\n")
        self.saved_dms = dict(B.DMS)
        B.DMS.clear()
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def tearDown(self):
        self.srv.shutdown()
        self.srv.server_close()
        B.DMS.clear(); B.DMS.update(self.saved_dms)
        super().tearDown()

    def call(self, path, body=None):
        data = None if body is None else json.dumps(body).encode()
        req = urllib.request.Request(self.url + path, data=data, method="GET" if body is None else "POST",
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, json.loads(r.read())

    def test_post_and_get(self):
        code, r = self.call("/tutorial", {"op": "start", "host": "Dustin"})
        self.assertEqual((code, r["ok"]), (200, True))
        code, r = self.call("/tutorial")
        self.assertTrue(r["running"])
        self.assertIn("lessons", r["report"])
        code, r = self.call("/sandbox-reset", {"set": "tutorial"})
        self.assertTrue(r["ok"], r)
        self.assertEqual(B.DMS, {})          # no DM was asked anything


if __name__ == "__main__":
    unittest.main()
