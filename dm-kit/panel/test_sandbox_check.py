"""Tests for the Sandbox check's bridge part (sandbox_check.py, its routes in bridge.py, and its Check Malus line;
test sandbox Build 2, issue #36). Run in the panel folder:  python -m unittest test_sandbox_check -v
Temp folders and a test server only: no DM, no Claude, no Foundry.
"""
import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

import bridge as B
import check_malus as CM
import handouts as HO
import npc_cards as N
import sandbox_check as SCK

FINDINGS = """# Sandbox findings, 2026-11-27

Written by the bridge.

## #4, 10:00, bug report

- From: Sable
- Report: the door sticks

## #5, 10:05, bug report

- From: the Sandbox check
- Report: {mark}

## #6, 10:06, bug report

- From: Riki
- Report: the cart has no wheels

"""


class Files(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.npcs = os.path.join(self.tmp.name, "npcs")
        self.handouts = os.path.join(self.tmp.name, "handouts")

    def tearDown(self):
        self.tmp.cleanup()

    def test_card_paper_and_recap_are_what_the_tools_read(self):
        r = SCK.write_files(self.npcs, self.handouts, "  The  Roadside Inn ", [4, 4])
        self.assertEqual(r, {"ok": True, "card": {"slug": "zz-sandbox-check", "name": "Sandbox Tester"},
                             "paper": "sandbox-zz-sandbox-check", "recap": "sandbox-zz-sandbox-check-recap"})
        cards = N.load(self.npcs, lambda *_: None)
        card = next(iter(cards.values()))
        self.assertEqual(card["name"], "Sandbox Tester")
        self.assertTrue(card["met"])
        self.assertEqual([p["name"] for p in N.people(cards)["people"]], ["Sandbox Tester"])
        with open(os.path.join(self.handouts, "zz-sandbox-check.json"), encoding="utf-8") as f:
            paper = json.load(f)
        self.assertEqual(paper["pin"], {"scene": "The Roadside Inn", "at": [4, 4], "label": "Sandbox check"})
        self.assertIsNone(HO.file_problem(paper))
        with open(os.path.join(self.handouts, "zz-sandbox-check-recap.json"), encoding="utf-8") as f:
            recap = json.load(f)
        self.assertIsNone(HO.file_problem(recap))
        self.assertEqual((recap["folder"], recap["show"], recap["for"]), ("Recaps", False, ["all"]))

    def test_a_hub_that_is_not_a_name_is_refused(self):
        self.assertFalse(SCK.write_files(self.npcs, self.handouts, "", None)["ok"])
        self.assertFalse(SCK.write_files(self.npcs, self.handouts, "x" * 121, None)["ok"])
        self.assertFalse(os.path.exists(self.npcs))

    def test_a_pin_spot_that_is_not_one_falls_back(self):
        SCK.write_files(self.npcs, self.handouts, "Hub", {"x": 1})
        with open(os.path.join(self.handouts, "zz-sandbox-check.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f)["pin"]["at"], [4, 4])

    def test_remove_takes_out_only_the_checks_own(self):
        SCK.write_files(self.npcs, self.handouts, "Hub", [4, 4])
        with open(os.path.join(self.npcs, "udo.md"), "w", encoding="utf-8") as f:
            f.write("x")
        r = SCK.remove_files(self.npcs, self.handouts)
        self.assertEqual(sorted(r["removed"]), ["zz-sandbox-check-recap.json", "zz-sandbox-check.json", "zz-sandbox-check.md"])
        self.assertEqual(os.listdir(self.npcs), ["udo.md"])
        self.assertEqual(os.listdir(self.handouts), [])
        self.assertEqual(SCK.remove_files(self.npcs, self.handouts)["removed"], [])


class ClearFinding(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name
        self.path = os.path.join(self.dir, "2026-11-27.md")
        with open(self.path, "w", encoding="utf-8") as f:
            f.write(FINDINGS.format(mark=SCK.BUG_MARK))

    def tearDown(self):
        self.tmp.cleanup()

    def text(self):
        with open(self.path, encoding="utf-8") as f:
            return f.read()

    def test_only_its_own_entry_goes(self):
        self.assertEqual(SCK.clear_finding(self.dir, 5), {"found": True, "removed": True, "file": "2026-11-27.md"})
        t = self.text()
        self.assertNotIn(SCK.BUG_MARK, t)
        self.assertIn("## #4, 10:00", t)
        self.assertIn("## #6, 10:06", t)
        self.assertIn("the cart has no wheels", t)
        self.assertTrue(t.startswith("# Sandbox findings"))

    def test_someone_elses_finding_stays(self):
        r = SCK.clear_finding(self.dir, 4)
        self.assertEqual((r["found"], r["removed"]), (True, False))
        self.assertIn("the door sticks", self.text())
        self.assertEqual(SCK.clear_finding(self.dir, 99), {"found": False, "removed": False})
        self.assertFalse(SCK.clear_finding(self.dir, "x")["found"])

    def test_a_red_lines_finding_goes_too(self):
        with open(self.path, "a", encoding="utf-8") as f:
            f.write("## #7, 21:00, sandbox check\n\n- From: the Sandbox check\n- Report: Music: YouTube Music status: gone\n\n")
        self.assertTrue(SCK.clear_finding(self.dir, 7)["removed"])
        self.assertNotIn("## #7", self.text())
        self.assertIn("## #6, 10:06", self.text())

    def test_a_file_left_empty_goes(self):
        with open(self.path, "w", encoding="utf-8") as f:
            f.write(f"# Sandbox findings, 2026-11-27\n\nWritten by the bridge.\n\n## #1, 10:00, bug report\n\n- Report: {SCK.BUG_MARK}\n\n")
        self.assertTrue(SCK.clear_finding(self.dir, "1")["removed"])
        self.assertFalse(os.path.exists(self.path))

    def test_the_last_entry_goes_without_taking_the_one_before(self):
        with open(self.path, "w", encoding="utf-8") as f:
            f.write(FINDINGS.format(mark="x").replace("the cart has no wheels", SCK.BUG_MARK))
        self.assertTrue(SCK.clear_finding(self.dir, 6)["removed"])
        t = self.text()
        self.assertIn("## #5, 10:05", t)
        self.assertNotIn("## #6", t)


class Report(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.logs = self.tmp.name
        self.found = []

    def tearDown(self):
        self.tmp.cleanup()

    def add(self, kind, text, who="", mode="", scene=None):
        self.found.append((kind, text, who, mode, scene))
        return len(self.found) + 40

    def test_red_lines_are_findings_and_the_page_is_written(self):
        res = [{"id": "dh-status", "group": "DM Helper", "name": "status", "state": "ok", "detail": "SANDBOX."},
               {"id": "yt-status", "group": "Music", "name": "YouTube Music status", "state": "fail",
                "detail": 'there is no macro called "YouTube Music"', "fix": "deploy"},
               {"id": "trip-dm", "group": "Round trips", "name": "a DM line", "state": "info", "detail": "skipped"},
               {"id": "odd", "state": "weird", "name": "  a\nline  "}, "not a line"]
        r = SCK.report({"results": res, "campaign": {"ok": True, "detail": "the same"}, "seconds": 90}, self.logs, self.add,
                       scene="Hub", when="2026-11-27 21:00")
        self.assertEqual(r, {"ok": True, "green": 1, "red": 2, "info": 1, "findings": [41, 42], "page": "/sandbox-check-page"})
        self.assertEqual(self.found[0], ("sandbox check", 'Music: YouTube Music status: there is no macro called "YouTube Music"',
                                         "the Sandbox check", "tutorial", "Hub"))
        self.assertEqual(self.found[1][1], "a line: ")
        last = SCK.load_last(self.logs)
        self.assertEqual((last["green"], last["red"], last["campaign_ok"], last["findings"], last["seconds"]), (1, 2, True, [41, 42], 90))
        self.assertEqual([x["state"] for x in last["results"]], ["ok", "fail", "info", "fail"])
        page = SCK.page(self.logs)
        self.assertIn("<title>Sandbox check</title>", page)
        self.assertIn("2 of 3 lines red", page)
        self.assertIn("Music: YouTube Music status", page)
        self.assertNotIn('http-equiv="refresh"', page)

    def test_findings_are_capped_and_the_rest_named_in_one(self):
        res = [{"id": f"l{i}", "name": f"line {i}", "state": "fail", "detail": "x"} for i in range(SCK.MAX_FINDINGS + 3)]
        r = SCK.report({"results": res}, self.logs, self.add)
        self.assertEqual(len(r["findings"]), SCK.MAX_FINDINGS + 1)
        self.assertIn("3 more red lines: line 12; line 13; line 14", self.found[-1][1])
        self.assertFalse(SCK.load_last(self.logs)["campaign_ok"])     # no campaign comparison came: not proven

    def test_all_green(self):
        r = SCK.report({"results": [{"id": "a", "name": "a", "state": "ok"}], "campaign": {"ok": True}}, self.logs, self.add)
        self.assertEqual((r["red"], r["findings"]), (0, []))
        self.assertIn("All 1 lines green", SCK.page(self.logs))

    def test_no_results_is_refused(self):
        self.assertFalse(SCK.report({"results": []}, self.logs, self.add)["ok"])
        self.assertFalse(SCK.report({}, self.logs, self.add)["ok"])
        self.assertFalse(os.path.exists(os.path.join(self.logs, SCK.LAST_NAME)))

    def test_page_before_any_run(self):
        self.assertIn("No Sandbox check has run yet", SCK.page(self.logs))

    def test_status(self):
        hist = [{"role": "player", "t": 100.0}, {"role": "dm", "t": 200.0}, {"role": "player", "t": 150.0}, "x"]
        self.assertEqual(SCK.campaign_player_seconds(hist, now=400.0), 250.0)
        self.assertIsNone(SCK.campaign_player_seconds([{"role": "dm", "t": 1}], now=5))
        s = SCK.status(hist, self.logs, now=400.0)
        self.assertEqual((s["campaign_player_seconds"], s["player_window"], s["last"]), (250.0, 1800, None))
        SCK.report({"results": [{"id": "a", "name": "a", "state": "ok"}], "campaign": {"ok": True}}, self.logs, self.add, when="w")
        self.assertEqual(SCK.status([], self.logs)["last"], {"when": "w", "green": 1, "red": 0, "info": 0, "campaign_ok": True})


class CheckMalusLine(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.tmp.name, "last.json")

    def tearDown(self):
        self.tmp.cleanup()

    def line(self, **last):
        with open(self.path, "w", encoding="utf-8") as f:
            json.dump({"when": "2026-11-27 21:00", **last}, f)
        return CM.check_sandbox({}, {}, path=self.path)

    def test_states(self):
        self.assertIsNone(CM.check_sandbox({}, {}, path=self.path))
        self.assertEqual(self.line(green=120, red=0, campaign_ok=True)["state"], "ok")
        r = self.line(green=118, red=2, campaign_ok=True)
        self.assertEqual(r["state"], "warn")
        self.assertIn("2 of 120 lines red", r["detail"])
        r = self.line(green=120, red=0, campaign_ok=False, campaign={"detail": "changed: pcs.x.items"})
        self.assertEqual(r["state"], "fail")
        self.assertIn("pcs.x.items", r["detail"])

    def test_in_the_order_and_the_page_keeps_its_own_title(self):
        self.assertIn("sandbox", CM.ORDER)
        self.assertEqual(CM.ORDER.index("sandbox"), CM.ORDER.index("space") + 1)
        self.assertIn("<title>Check Malus</title>", CM.render([CM.result("x", "X", "ok", "fine")], True))


class Routes(unittest.TestCase):
    """GET /sandbox-check, GET /sandbox-check-page and POST /sandbox-check on a test server, folders in temp."""
    NAMES = ("SANDBOX_NPC_DIR", "SANDBOX_HANDOUT_DIR", "FINDINGS_DIR", "LOGDIR", "WHISPER_FILE", "ACTION_LOG_DIR", "LOG")

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        t = self.tmp.name
        self.saved = {n: getattr(B, n) for n in self.NAMES}
        self.saved_dms = dict(B.DMS)
        B.SANDBOX_NPC_DIR, B.SANDBOX_HANDOUT_DIR = os.path.join(t, "npcs"), os.path.join(t, "handouts")
        B.FINDINGS_DIR, B.LOGDIR = os.path.join(t, "findings"), os.path.join(t, "logs")
        B.WHISPER_FILE, B.ACTION_LOG_DIR, B.LOG = os.path.join(t, "whispers.json"), os.path.join(t, "malus-log"), os.path.join(t, "b.log")
        d = B.DM.__new__(B.DM)
        d.mode, d.lock = "campaign", threading.RLock()
        d.state = {"history": [{"role": "player", "text": "x", "t": 0}]}
        B.DMS.clear()
        B.DMS["campaign"] = d
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def tearDown(self):
        self.srv.shutdown()
        self.srv.server_close()
        for n, v in self.saved.items():
            setattr(B, n, v)
        B.DMS.clear(); B.DMS.update(self.saved_dms)
        self.tmp.cleanup()

    def call(self, path, body=None, raw=False):
        data = None if body is None else json.dumps(body).encode()
        req = urllib.request.Request(self.url + path, data=data, method="GET" if body is None else "POST",
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=5) as r:
            return (r.headers.get("Content-Type"), r.read().decode()) if raw else json.loads(r.read())

    def test_status_and_page(self):
        s = self.call("/sandbox-check")
        self.assertGreater(s["campaign_player_seconds"], 1000)
        self.assertIsNone(s["last"])
        kind, page = self.call("/sandbox-check-page", raw=True)
        self.assertTrue(kind.startswith("text/html"))
        self.assertIn("No Sandbox check has run yet", page)

    def test_files_whisper_bug_and_report(self):
        r = self.call("/sandbox-check", {"op": "files", "hub": "Hub", "at": [4, 4]})
        self.assertTrue(r["ok"])
        ids = [h["id"] for h in B.list_handouts("tutorial")]
        self.assertIn("sandbox-zz-sandbox-check", ids)
        self.assertIn("sandbox-zz-sandbox-check-recap", ids)
        self.assertEqual(self.call("/sandbox-check", {"op": "files-clear"})["removed"].__len__(), 3)

        self.assertFalse(self.call("/sandbox-check", {"op": "whisper", "to": []})["ok"])
        w = self.call("/sandbox-check", {"op": "whisper", "to": ["Miri"]})
        self.assertTrue(w["ok"])
        self.assertEqual([x["id"] for x in B.list_whispers()], [w["id"]])
        self.assertEqual(B.list_whispers()[0]["mode"], "tutorial")
        B.write_whisper_status({w["id"]: "in Sable's chat as a whisper (offline)"}, set())
        st = self.call("/sandbox-check", {"op": "whisper-state", "id": w["id"]})
        self.assertEqual((st["found"], st["status"], st["done"]), (True, "in Sable's chat as a whisper (offline)", False))
        self.call("/sandbox-check", {"op": "whisper-clear", "id": w["id"]})
        self.assertEqual(B.list_whispers(), [])

        n = self.call("/bug", {"text": SCK.BUG_MARK, "mode": "tutorial", "user": "the Sandbox check", "scene": "Hub"})["n"]
        c = self.call("/sandbox-check", {"op": "finding-clear", "n": n})
        self.assertEqual((c["ok"], c["found"], c["removed"]), (True, True, True))
        self.assertEqual(os.listdir(B.FINDINGS_DIR), [])

        rep = self.call("/sandbox-check", {"op": "report", "campaign": {"ok": True}, "results": [
            {"id": "a", "group": "G", "name": "a", "state": "fail", "detail": "broke"}]})
        self.assertEqual((rep["red"], len(rep["findings"])), (1, 1))
        with open(os.path.join(B.FINDINGS_DIR, os.listdir(B.FINDINGS_DIR)[0]), encoding="utf-8") as f:
            self.assertIn("G: a: broke", f.read())
        self.assertEqual(self.call("/sandbox-check")["last"]["red"], 1)
        self.assertTrue(self.call("/sandbox-check", {"op": "finding-clear", "n": rep["findings"][0]})["removed"])
        self.assertEqual(os.listdir(B.FINDINGS_DIR), [])
        self.assertIn("1 of 1 lines red", self.call("/sandbox-check-page", raw=True)[1])
        self.assertFalse(self.call("/sandbox-check", {"op": "nothing"})["ok"])


if __name__ == "__main__":
    unittest.main()
