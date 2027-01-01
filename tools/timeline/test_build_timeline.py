"""Tests for build-timeline.py on made-up candidates and records (no book text).

    python3 -m unittest discover -s tools/timeline -p "test_*.py"
"""
import contextlib
import importlib.util
import io
import json
import os
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("build_timeline", os.path.join(HERE, "build-timeline.py"))
bt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bt)

PLACES = {
    "places": {"Aldorf": {"at": [100, 100], "aliases": ["Old Aldorf"]}, "Port": {"at": [300, 100]}},
    "regions": {"The March": {"at": [200, 200], "miles": 40, "aliases": ["March"]}},
    "far": {"Far Isle": {"gate": "Port", "days": 30}},
    "inside": {"The March": ["Little Mill"]},
}
SOURCE = "In 2513 the miller of Little Mill was crowned king of all the turnips in the whole wide valley."


def cand(i, n, tier=1, text=SOURCE):
    return {"id": i, "file": "made-up.txt", "book": f"Book {tier}", "tier": tier, "ref": f"p. {n}", "line": n,
            "date": "2513", "kind": "year", "reading": {"y": 2513}, "text": text}


def rec(i, **k):
    r = {"id": i, "keep": True, "reason": None, "when": {"y": 2513}, "place": None, "land": None, "sky": False, "size": 2,
         "tags": ["odd"], "what": f"Something made up happens ({i}).", "say": "They say something odd.", "signs": "",
         "names": [], "adventure": None, "storm": False, "fated": False}
    r.update(k)
    return r


class BuildTest(unittest.TestCase):
    def run_build(self, cands, recs, fixes=None, check=False):
        d = tempfile.mkdtemp()
        cpath, rpath, ppath = (os.path.join(d, n) for n in ("c.jsonl", "r.json", "places.json"))
        fpath, out = os.path.join(d, "fixes.json"), os.path.join(d, "timeline.json")
        with open(cpath, "w") as f:
            f.write("\n".join(json.dumps(c) for c in cands) + "\n")
        for path, obj in ((rpath, recs), (ppath, PLACES), (fpath, fixes or {})):
            with open(path, "w") as f:
                json.dump(obj, f)
        args = ["--cands", cpath, "--records", rpath, "--fixes", fpath, "--places", ppath, "--out", out]
        code = bt.main(args + (["--check"] if check else []))
        if not os.path.exists(out):
            return code, None
        with open(out) as f:
            return code, json.load(f)

    def test_places_regions_far_and_sky(self):
        cands = [cand(f"c{n}", n) for n in range(1, 7)]
        recs = [rec("c1", place="Old Aldorf"), rec("c2", place="Little Mill"), rec("c3", land="March"),
                rec("c4", land="Far Isle", place="a harbour"), rec("c5", sky=True), rec("c6", names=["Port"])]
        code, out = self.run_build(cands, recs)
        self.assertEqual(code, 0)
        where = [e["where"] for e in out["events"]]
        self.assertEqual(where, [{"name": "Old Aldorf"}, {"region": "The March", "name": "Little Mill"}, {"region": "The March"},
                                 {"far": "Far Isle", "name": "a harbour"}, {"sky": True}, {"name": "Port"}])
        self.assertTrue(all(e["id"].startswith("e-2513-") for e in out["events"]))
        self.assertEqual(len({e["id"] for e in out["events"]}), 6)

    def test_merge_drop_and_storm(self):
        cands = [cand("c1", 1), cand("c2", 2, tier=2), cand("c3", 3), cand("c4", 4)]
        recs = [rec("c1", place="Aldorf"), rec("c2", place="Aldorf", when={"y": 2514}), rec("c3", place="Aldorf"),
                rec("c4", place="Aldorf", storm=True)]
        fixes = {"c2": {"merge": "c1"}, "c3": {"drop": "not an event"}}
        code, out = self.run_build(cands, recs, fixes)
        self.assertEqual(code, 0)
        self.assertEqual(len(out["events"]), 1)
        e = out["events"][0]
        self.assertEqual(e["src"], [{"book": "Book 1", "ref": "p. 1", "tier": 1}])
        self.assertEqual(e["also"], [{"when": {"y": 2514}, "book": "Book 2", "ref": "p. 2", "tier": 2}])

    def test_year_zero_is_a_year(self):
        code, out = self.run_build([cand("c1", 1)], [rec("c1", place="Aldorf", when={"y": 0})])
        self.assertEqual(code, 0)
        self.assertEqual(out["events"][0]["when"], {"y": 0})
        self.assertEqual(out["events"][0]["id"], "e-0-aldorf")

    def test_stops_on_copied_words_length_and_no_spot(self):
        recs = [rec("c1", place="Aldorf", what="The miller of Little Mill was crowned king of all the turnips."),
                rec("c2", place="Aldorf", say="x" * 161), rec("c3", place="Atlantis")]
        code, out = self.run_build([cand("c1", 1), cand("c2", 2), cand("c3", 3)], recs)
        self.assertEqual(code, 1)
        self.assertIsNone(out)

    def test_add_keeps_the_old_events_and_pillars(self):
        # Build 3 adds the novels with --add on top of Build 2's chain: its pillars and links must stay
        d = tempfile.mkdtemp()
        out = os.path.join(d, "timeline.json")
        old_ev = {"id": "e-2520-aldorf", "when": {"y": 2520}, "order": 1, "where": {"name": "Aldorf"}, "size": 3, "tags": [],
                  "what": "An old one.", "say": "They say old.", "needs": ["p-king"], "adventure": None,
                  "src": [{"book": "Book 1", "ref": "p. 9", "tier": 1}]}
        with open(out, "w") as f:
            json.dump({"version": 1, "pillars": [{"id": "p-king", "name": "The King", "kind": "person", "stat": None}],
                       "events": [old_ev]}, f)
        cpath, rpath, ppath = (os.path.join(d, n) for n in ("c.jsonl", "r.json", "places.json"))
        with open(cpath, "w") as f:
            f.write(json.dumps(cand("c1", 1, tier=3)) + "\n")
        for path, obj in ((rpath, [rec("c1", place="Port")]), (ppath, PLACES)):
            with open(path, "w") as f:
                json.dump(obj, f)
        self.assertEqual(bt.main(["--cands", cpath, "--records", rpath, "--places", ppath, "--out", out, "--add"]), 0)
        with open(out) as f:
            got = json.load(f)
        self.assertEqual(got["pillars"], [{"id": "p-king", "name": "The King", "kind": "person", "stat": None}])
        self.assertEqual([e["id"] for e in got["events"]], ["e-2513-port", "e-2520-aldorf"])
        self.assertEqual(got["events"][1], old_ev)
        self.assertEqual(got["events"][0]["src"], [{"book": "Book 3", "ref": "p. 1", "tier": 3}])
        self.assertNotIn("needs", got["events"][0])

    def test_a_fix_can_link_a_new_event_to_the_chain(self):
        # Build 3: a novel event that needs a chain event already in the file says so through the recheck's fixes
        d = tempfile.mkdtemp()
        out = os.path.join(d, "timeline.json")
        with open(out, "w") as f:
            json.dump({"version": 1, "pillars": [], "events": []}, f)
        cpath, rpath, ppath, fpath = (os.path.join(d, n) for n in ("c.jsonl", "r.json", "places.json", "f.json"))
        with open(cpath, "w") as f:
            f.write(json.dumps(cand("c1", 1, tier=3)) + "\n")
        for path, obj in ((rpath, [rec("c1", place="Port")]), (ppath, PLACES), (fpath, {"c1": {"needs": ["e-2512-x"]}})):
            with open(path, "w") as f:
                json.dump(obj, f)
        self.assertEqual(bt.main(["--cands", cpath, "--records", rpath, "--places", ppath, "--out", out, "--add",
                                  "--fixes", fpath]), 0)
        with open(out) as f:
            self.assertEqual(json.load(f)["events"][0]["needs"], ["e-2512-x"])

    # the branching timeline (#45): leans and alternatives come in through the fixes file
    LORD = {"id": "p-lord", "name": "A Lord", "kind": "person", "stat": None}

    def on_top(self, events, cands, fixes, recs=None):
        """--add on a made-up file: (exit code, the file as it was, the file as it is, what was printed)."""
        d = tempfile.mkdtemp()
        out, cpath, ppath, fpath, rpath = (os.path.join(d, n) for n in ("timeline.json", "c.jsonl", "places.json", "f.json", "r.json"))
        old = {"version": 1, "pillars": [self.LORD], "events": events}
        with open(cpath, "w") as f:
            f.write("\n".join(json.dumps(c) for c in cands) + "\n")
        for path, obj in ((out, old), (ppath, PLACES), (fpath, fixes), (rpath, recs or [])):
            with open(path, "w") as f:
                json.dump(obj, f)
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            code = bt.main(["--cands", cpath, "--places", ppath, "--out", out, "--add", "--fixes", fpath]
                           + (["--records", rpath] if recs else []))
        with open(out) as f:
            return code, old, json.load(f), said.getvalue()

    @staticmethod
    def event(i, y, **k):
        return {"id": i, "when": {"y": y}, "order": 1, "where": {"name": "Aldorf"}, "size": 3, "tags": [], "what": "An old one.",
                "say": "They say old.", "adventure": None, "src": [{"book": "Book 1", "ref": "p. 9", "tier": 1}], **k}

    def test_leans_and_needs_go_onto_events_already_in_the_file(self):
        events = [self.event("e-2512-aldorf", 2512), self.event("e-2514-aldorf", 2514)]
        because = "The same made-up lord leads both."
        fixes = {"e-2514-aldorf": {"needs": ["p-lord"], "leans": [
            {"on": "e-2512-aldorf", "strength": "medium", "effect": "smaller", "because": because, "cand": ["c2", "c1"]},
            {"on": "p-lord", "strength": "strong", "effect": "later", "days": 40, "because": because, "cand": "c1"}]}}
        code, old, got, said = self.on_top(events, [cand("c1", 1), cand("c2", 2, tier=2)], fixes)
        self.assertEqual(code, 0, said)
        self.assertEqual(got["events"][0], old["events"][0])
        self.assertEqual(got["events"][1], {**old["events"][1], "needs": ["p-lord"], "leans": [
            {"on": "e-2512-aldorf", "strength": "medium", "effect": "smaller", "because": because, "src": {"book": "Book 2", "ref": "p. 2"}},
            {"on": "p-lord", "strength": "strong", "effect": "later", "days": 40, "because": because, "src": {"book": "Book 1", "ref": "p. 1"}}]})
        self.assertIn("leans: 2 (strong 1, medium 1, loose 0; smaller 1, later 1, stops 0); alternatives: 0", said)
        self.assertNotIn("lord", said)                 # counts only

    def test_a_leans_because_is_checked_for_copied_words_and_length_and_needs_its_passage(self):
        events = [self.event("e-2512-aldorf", 2512), self.event("e-2514-aldorf", 2514)]
        def lean(**k):
            return {"e-2514-aldorf": {"leans": [{"on": "e-2512-aldorf", "strength": "loose", "effect": "smaller", "because": "Ours.", "cand": "c1", **k}]}}
        for fixes, words in ((lean(because="The miller was crowned king of all the turnips."), "because shares 1 run"),
                             (lean(because="x" * 121), "because is 121 characters, over 120"),
                             (lean(cand=None), "names no passage"), (lean(cand="c9"), "c9, which is not in the candidates"),
                             ({"e-2514-aldorf": {"size": 5}}, "size: only needs, leans and instead"),
                             ({"e-1999-none": {"leans": []}}, "neither a candidate nor an event")):
            code, old, got, said = self.on_top(events, [cand("c1", 1)], fixes)
            self.assertEqual((code, got), (1, old), words)
            self.assertIn(words, said)

    def test_an_alternative_with_no_date_takes_the_window_of_the_event_it_stands_in_for(self):
        events = [self.event("e-2514-aldorf", 2514, when={"y": 2514, "season": "spring"})]
        fixes = {"c1": {"instead": "e-2514-aldorf", "leans": [{"on": "p-lord", "strength": "loose", "effect": "smaller", "because": "Ours."}]}}
        code, _, got, said = self.on_top(events, [cand("c1", 1)], fixes, [rec("c1", place="Port", when=None)])
        self.assertEqual(code, 0, said)
        by = {e["id"]: e for e in got["events"]}
        self.assertEqual(by["e-2514-port"]["when"], {"y": 2514, "season": "spring"})
        self.assertEqual(by["e-2514-port"]["instead"], "e-2514-aldorf")
        self.assertEqual(by["e-2514-port"]["leans"][0]["src"], {"book": "Book 1", "ref": "p. 1"})   # its own passage
        self.assertIn("alternatives: 1", said)

    def test_an_alternative_from_the_same_page_as_its_event_is_added_once(self):
        # the page that dates a thing is usually the page that says what happens without it
        event = self.event("e-2514-aldorf", 2514, src=[{"book": "Book 1", "ref": "p. 1", "tier": 1}])
        args = ([cand("c1", 1)], {"c1": {"instead": "e-2514-aldorf"}}, [rec("c1", place="Port", when=None)])
        code, _, got, said = self.on_top([event], *args)
        self.assertEqual((code, {e["id"]: e.get("instead") for e in got["events"]}), (0, {"e-2514-aldorf": None, "e-2514-port": "e-2514-aldorf"}), said)
        code, _, again, said = self.on_top(got["events"], *args)
        self.assertEqual((code, again["events"]), (0, got["events"]), said)

    def test_adding_nothing_changes_no_record(self):
        events = [self.event("e-2512-aldorf", 2512), self.event("e-2514-aldorf", 2514, leans=[{"on": "p-lord"}], instead="e-2512-aldorf")]
        code, old, got, _ = self.on_top(events, [cand("c1", 1)], {})
        self.assertEqual((code, got["events"], got["pillars"]), (0, old["events"], old["pillars"]))

    def test_the_holy_days_come_with_a_build_and_alone(self):
        holy = bt.read_json(bt.HOLY)
        code, out = self.run_build([cand("c1", 1)], [rec("c1", place="Aldorf")])
        self.assertEqual((code, out["holyFolk"], out["holyDays"]), (0, holy["folk"], holy["days"]))
        path = os.path.join(tempfile.mkdtemp(), "timeline.json")
        bt.write_json(path, {**out, "holyFolk": {}, "holyDays": ["an old one"]})
        with contextlib.redirect_stdout(io.StringIO()) as said:
            self.assertEqual(bt.main(["--holy", "--check", "--out", path]), 0)
            self.assertEqual(bt.read_json(path)["holyDays"], ["an old one"])       # --check writes nothing
            self.assertEqual(bt.main(["--holy", "--out", path]), 0)
        self.assertEqual(bt.read_json(path), out)                      # and nothing else changed
        self.assertIn(f"{len(holy['days'])} holy days", said.getvalue())

    def test_shared_runs(self):
        self.assertEqual(bt.shared_runs("he was crowned king of all the turnips today", SOURCE), ["was crowned king of all the turnips"])
        self.assertEqual(bt.shared_runs("In 2513 the miller of Little Mill", SOURCE), [])   # names and small words only


if __name__ == "__main__":
    unittest.main()
