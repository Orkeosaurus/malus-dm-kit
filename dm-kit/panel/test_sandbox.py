"""Bridge tests for the test sandbox (2026-11-19, brief project-files/briefs/test-sandbox.md).
Run in the panel folder:  python -m unittest test_sandbox -v
It imports bridge.py but starts no DM, no Claude and no model: temp folders and a test server only.
"""
import json
import os
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

import bridge as B
import npc_cards as N

CARD = """---
name: Wilma Rook
aliases: [Wilma]
met: true
---
## Players know
A pedlar with a squeaking cart.
"""
CAMPAIGN_CARD = CARD.replace("Wilma Rook", "Greta Holm").replace("[Wilma]", "[Greta]")
LOG_LINES = """# Malus action log
- 00:10:01 [Sable] token "Miri (Tutorial)" on Hub: moved 4 yd, (1,1) -> (3,3)
- 00:10:02 [Sable] chat I look around the yard
- 00:10:03 [Gamemaster] chat (whisper to Sable) a secret
- 00:10:04 [Sable] door abc on Hub (at 4,4) now open
- 00:10:05 [Claude] chat (blind) something
"""


class Folders(unittest.TestCase):
    """Every sandbox path of the bridge pointed at a temp folder, restored afterwards."""
    NAMES = ("SANDBOX_DIR", "SANDBOX_NPC_DIR", "SANDBOX_HANDOUT_DIR", "SANDBOX_START", "SANDBOX_LOG", "FINDINGS_DIR",
             "ACTION_LOG_DIR", "HANDOUT_DIR", "WORLD_HANDOUTS", "NPCS_SANDBOX", "NPCS", "LOG")

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        t = self.tmp.name
        self.saved = {n: getattr(B, n) for n in self.NAMES}
        self.saved_table = dict(B.TABLE)
        B.SANDBOX_DIR = os.path.join(t, "sandbox")
        B.SANDBOX_NPC_DIR = os.path.join(B.SANDBOX_DIR, "npcs")
        B.SANDBOX_HANDOUT_DIR = os.path.join(B.SANDBOX_DIR, "handouts")
        B.SANDBOX_START = os.path.join(B.SANDBOX_DIR, "start")
        B.SANDBOX_LOG = os.path.join(B.SANDBOX_DIR, "sandbox-log.md")
        B.FINDINGS_DIR = os.path.join(B.SANDBOX_DIR, "findings")
        B.ACTION_LOG_DIR = os.path.join(t, "malus-log")
        B.HANDOUT_DIR = os.path.join(t, "handouts")
        B.WORLD_HANDOUTS = os.path.join(t, "world-handouts")
        B.LOG = os.path.join(t, "bridge.log")
        B.NPCS_SANDBOX = None
        for d in (B.SANDBOX_NPC_DIR, B.SANDBOX_HANDOUT_DIR, B.ACTION_LOG_DIR, B.HANDOUT_DIR,
                  os.path.join(B.SANDBOX_START, "npcs"), os.path.join(B.SANDBOX_START, "handouts")):
            os.makedirs(d, exist_ok=True)
        with open(os.path.join(B.ACTION_LOG_DIR, "2026-11-19_0010.md"), "w", encoding="utf-8") as f:
            f.write(LOG_LINES)

    def tearDown(self):
        for n, v in self.saved.items():
            setattr(B, n, v)
        B.TABLE.clear(); B.TABLE.update(self.saved_table)
        self.tmp.cleanup()

    def write(self, path, text):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)

    def findings(self):
        out = ""
        for name in sorted(os.listdir(B.FINDINGS_DIR)):
            with open(os.path.join(B.FINDINGS_DIR, name), encoding="utf-8") as f:
                out += f.read()
        return out


def fake_dm(mode="tutorial"):
    d = B.DM.__new__(B.DM)           # no worker thread, no state file
    d.mode, d.lock, d.busy = mode, threading.RLock(), False
    d.state = {"session_id": None, "last_used": time.time(), "history": []}
    d.tools = {}
    return d


class Findings(Folders):
    def test_numbered_with_facts_and_no_chat(self):
        n1 = B.add_finding("bug report", "the door will not open", who="Sable", pc="Miri", mode="tutorial", scene="Hub")
        n2 = B.add_finding("bug report", "second", who="Dustin (Player)", mode="campaign", scene="Road")
        self.assertEqual((n1, n2), (1, 2))
        text = self.findings()
        self.assertIn("## #1, ", text)
        self.assertIn("- From: Sable, playing Miri", text)
        self.assertIn("- Mode: sandbox; scene: Hub", text)
        self.assertIn("- Mode: campaign; scene: Road", text)
        self.assertIn("2026-11-19_0010.md, 6 lines at the report", text)
        self.assertIn('token "Miri (Tutorial)" on Hub', text)
        self.assertIn("door abc on Hub", text)
        self.assertNotIn("look around the yard", text)     # chat lines never go in
        self.assertNotIn("a secret", text)                 # nor whispers
        self.assertNotIn("(blind)", text)

    def test_number_counts_across_days(self):
        self.write(os.path.join(B.FINDINGS_DIR, "2026-11-01.md"), "# Sandbox findings\n\n## #7, 10:00, bug report\n")
        self.assertEqual(B.add_finding("bug report", "x"), 8)

    def test_scene_falls_back_to_the_table(self):
        B.TABLE["scene"] = "The Old Hold"
        B.add_finding("tool error", "x")
        self.assertIn("scene: The Old Hold", self.findings())

    def test_tool_error_saved_in_sandbox_only(self):
        d = fake_dm("tutorial")
        d.tools["t1"] = ("mcp__foundry-mcp__execute-macro", {"macroId": "DM Helper", "args": {"action": "pass"}})
        ev = {"type": "user", "message": {"content": [
            {"type": "tool_result", "tool_use_id": "t1", "is_error": True, "content": "Error: the clock is the campaign's\nmore"},
            {"type": "tool_result", "tool_use_id": "t2", "content": "fine"}]}}
        d._tool_errors(ev)
        text = self.findings()
        self.assertIn("tool error", text)
        self.assertIn("execute-macro DM Helper pass: Error: the clock is the campaign's", text)
        self.assertNotIn("more", text.split("Report:")[1].splitlines()[0])
        self.assertEqual(text.count("## #"), 1)

    def test_text_starting_with_error_counts(self):
        d = fake_dm("tutorial")
        d._tool_errors({"type": "user", "message": {"content": [
            {"type": "tool_result", "tool_use_id": "x", "content": [{"type": "text", "text": "Error: not connected"}]}]}})
        self.assertIn("a tool: Error: not connected", self.findings())


class Handouts(Folders):
    def test_both_modes_listed_apart(self):
        self.write(os.path.join(B.HANDOUT_DIR, "letter.json"), json.dumps({"title": "Letter", "for": ["all"], "text": "hi"}))
        self.write(os.path.join(B.SANDBOX_HANDOUT_DIR, "letter.json"), json.dumps({"title": "Notice", "for": ["all"], "text": "x"}))
        self.write(os.path.join(B.SANDBOX_HANDOUT_DIR, "recap-1.json"),
                   json.dumps({"title": "Recap", "for": ["all"], "text": "x", "folder": "Recaps"}))
        hs = {h["id"]: h for h in B.list_handouts()}
        self.assertEqual(sorted(hs), ["letter", "sandbox-letter", "sandbox-recap-1"])
        self.assertEqual(hs["sandbox-letter"]["folder"], "Sandbox handouts")
        self.assertEqual(hs["sandbox-recap-1"]["folder"], "Sandbox recaps")
        self.assertNotIn("folder", hs["letter"])
        self.assertEqual([h["id"] for h in B.list_handouts("campaign")], ["letter"])
        self.assertEqual(sorted(h["id"] for h in B.list_handouts("tutorial")), ["sandbox-letter", "sandbox-recap-1"])

    def test_status_split_by_mode(self):
        B.write_handout_status({"letter": "shown to all", "sandbox-letter": "shown to Sable"})
        with open(os.path.join(B.HANDOUT_DIR, "status.md"), encoding="utf-8") as f:
            camp = f.read()
        with open(os.path.join(B.SANDBOX_HANDOUT_DIR, "status.md"), encoding="utf-8") as f:
            sand = f.read()
        self.assertIn("**letter**: shown to all", camp)
        self.assertNotIn("Sable", camp)
        self.assertIn("**letter**: shown to Sable", sand)


class Reset(Folders):
    def test_back_to_the_start_keeping_tests_tried(self):
        self.write(os.path.join(B.SANDBOX_START, "npcs", "wilma.md"), CARD)
        self.write(os.path.join(B.SANDBOX_START, "handouts", "notice.json"), "{}")
        self.write(os.path.join(B.SANDBOX_START, "sandbox-log.md"),
                   "# Sandbox log\n\n## Now\nStart.\n\n## Tests tried\n(none yet)\n\n## Notes\n")
        self.write(os.path.join(B.SANDBOX_NPC_DIR, "made-up.md"), CARD)
        self.write(os.path.join(B.SANDBOX_HANDOUT_DIR, "recap-9.json"), "{}")
        self.write(os.path.join(B.SANDBOX_HANDOUT_DIR, "_example.json"), "{}")
        self.write(B.SANDBOX_LOG, "# Sandbox log\n\n## Now\nA mess.\n\n## Tests tried\n- chase: tried 2026-11-19\n\n## Notes\nx\n")
        r = B.sandbox_reset()
        self.assertTrue(r["ok"], r)
        self.assertEqual(sorted(os.listdir(B.SANDBOX_NPC_DIR)), ["wilma.md"])
        self.assertEqual(sorted(os.listdir(B.SANDBOX_HANDOUT_DIR)), ["_example.json", "notice.json"])
        with open(B.SANDBOX_LOG, encoding="utf-8") as f:
            log = f.read()
        self.assertIn("Start.", log)
        self.assertNotIn("A mess.", log)
        self.assertIn("- chase: tried 2026-11-19", log)
        self.assertNotIn("(none yet)", log)
        self.assertIn("## Notes", log)

    def test_never_touches_campaign_files(self):
        self.write(os.path.join(B.SANDBOX_START, "sandbox-log.md"), "# Sandbox log\n")
        self.write(os.path.join(B.HANDOUT_DIR, "letter.json"), "{}")
        B.sandbox_reset()
        self.assertEqual(os.listdir(B.HANDOUT_DIR), ["letter.json"])

    def test_the_scribes_sandbox_notes_start_over_and_go_to_the_logs(self):
        import scribe as S
        saved = B.SCRIBE, B.LOGDIR
        try:
            B.LOGDIR = os.path.join(self.tmp.name, "logs")
            os.makedirs(B.LOGDIR)
            B.SCRIBE = S.Scribe(os.path.join(self.tmp.name, "scribe"), call=lambda m, **k: "- noted")
            self.write(B.SCRIBE.story_path("tutorial"), "## 2026-11-20\nA watchman's lantern swung past a wall.\n")
            self.write(B.SCRIBE.story_path("campaign"), "## 2026-11-20\nThe party reached Kettleford.\n")
            self.write(os.path.join(B.SANDBOX_START, "sandbox-log.md"), "# Sandbox log\n")
            r = B.sandbox_reset()
            self.assertEqual(B.SCRIBE.block("tutorial"), "")
            self.assertIn("Kettleford", B.SCRIBE.block("campaign"))
            self.assertTrue(any("scribe" in d for d in r["done"]), r)
            aside = [d for d in os.listdir(B.LOGDIR) if d.startswith("scribe-tutorial-")]
            self.assertEqual(len(aside), 1)
            self.assertIn("story-so-far-tutorial.md", os.listdir(os.path.join(B.LOGDIR, aside[0])))
        finally:
            B.SCRIBE, B.LOGDIR = saved


class Prompt(Folders):
    def test_sandbox_cards_and_clock(self):
        self.write(os.path.join(B.SANDBOX_NPC_DIR, "wilma.md"), CARD)
        camp = os.path.join(self.tmp.name, "npcs")
        self.write(os.path.join(camp, "greta.md"), CAMPAIGN_CARD)
        B.NPCS_SANDBOX = N.Recall(B.SANDBOX_NPC_DIR)
        B.NPCS = N.Recall(camp)
        d = fake_dm("tutorial")
        block = d._npc_block(["Wilma waves", "Greta waves"], {"npc_cards": True})
        self.assertIn("Wilma Rook", block)
        self.assertNotIn("Greta Holm", block.split(N.NAMES_HEADER)[0])
        self.assertNotIn("Greta Holm", block)
        self.assertNotIn("Wilma Rook", fake_dm("campaign")._npc_block(["Wilma"], {"npc_cards": True}))

    def test_one_model_and_the_sandbox_prompt(self):
        self.assertFalse(hasattr(B, "TUTORIAL_MODEL"))
        self.assertIn("sandbox/SANDBOX.md", B.SANDBOX_PROMPT)
        self.assertIn("RULE ZERO", B.SANDBOX_PROMPT)
        self.assertIn('space: "sandbox"', B.SANDBOX_PROMPT)


class Endpoints(Folders):
    def setUp(self):
        super().setUp()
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
        try:
            with urllib.request.urlopen(req, timeout=5) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def test_bug_saves_and_spends_no_turn(self):
        code, r = self.call("/bug", {"text": "the pedlar has no stock", "user": "Sable", "pc": "Miri",
                                     "mode": "tutorial", "scene": "Hub"})
        self.assertEqual((code, r), (200, {"ok": True, "n": 1}))
        self.assertIn("the pedlar has no stock", self.findings())
        self.assertEqual(B.DMS, {})          # no DM was asked anything
        code, r = self.call("/bug", {"text": "  ", "mode": "campaign"})
        self.assertEqual(code, 400)

    def test_people_per_mode(self):
        self.write(os.path.join(B.SANDBOX_NPC_DIR, "wilma.md"), CARD)
        code, r = self.call("/people?mode=tutorial")
        self.assertEqual([p["name"] for p in r["people"]], ["Wilma Rook"])

    def test_reset_endpoint(self):
        self.write(os.path.join(B.SANDBOX_START, "sandbox-log.md"), "# Sandbox log\n")
        code, r = self.call("/sandbox-reset", {})
        self.assertEqual(code, 200)
        self.assertTrue(r["ok"])


class KitFiles(unittest.TestCase):
    """The real files in the DM kit's sandbox folder: what the bridge prompt and the Sandbox setup macro read."""
    SB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sandbox")

    def read(self, *parts):
        with open(os.path.join(self.SB, *parts), encoding="utf-8") as f:
            return f.read()

    def test_the_prompt_points_at_a_short_sandbox_md(self):
        self.assertIn("sandbox/SANDBOX.md", B.SANDBOX_PROMPT)
        text = self.read("SANDBOX.md")
        self.assertLess(len(text.encode("utf-8")), 8192)            # brief section 7: under 8 KB
        self.assertIn("RULE ZERO", B.SANDBOX_PROMPT)
        for must in ("Test orders", "tests.md", "/bug", "space: \"sandbox\"", "Sandbox setup"):
            self.assertIn(must, text)

    def test_every_test_card_line_has_an_entry(self):
        card = json.loads(self.read("test-card.json"))
        ids = [l["id"] for g in card["groups"] for l in g["lines"]]
        self.assertEqual(len(ids), len(set(ids)))
        heads = {l[3:].strip() for l in self.read("tests.md").splitlines() if l.startswith("## ")}
        self.assertEqual(sorted(set(ids) - heads), [])
        self.assertEqual(sorted(heads - set(ids)), [])

    def test_start_has_what_sandbox_js_reads(self):
        s = json.loads(self.read("start", "start.json"))
        for k in ("date", "maps", "hub", "hireling", "clocks", "accounts", "threat", "watches", "handouts"):
            self.assertIn(k, s)
        self.assertEqual(sorted(m["key"] for m in s["maps"]), ["camp", "cave", "hold", "hub", "journey", "road", "village"])
        self.assertTrue(s["threat"]["name"].lower().startswith("sandbox:"))   # space.js hides these in the campaign
        for h in s["handouts"]:
            self.assertTrue(os.path.exists(os.path.join(self.SB, "start", "handouts", h + ".json")))
        for c in s.get("npcCards", []):
            self.assertTrue(os.path.exists(os.path.join(self.SB, "start", "npcs", c + ".md")))


if __name__ == "__main__":
    unittest.main()
