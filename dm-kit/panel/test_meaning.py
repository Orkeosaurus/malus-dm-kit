"""Unit tests for meaning.py (world cards #114 Build 3, matching by meaning; brief project-files/briefs/world-cards.md,
decision 12). No model: a small word-counting embedder stands in for fastembed. Run in the panel folder:
python -m unittest test_meaning -v
"""
import json
import os
import re
import shutil
import sys
import tempfile
import threading
import time
import unittest

import meaning as M
import npc_cards as N
import world_cards as WC

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(HERE)
STOP = {"the", "a", "an", "of", "on", "at", "in", "by", "to", "and", "i", "we", "is", "with", "that", "who", "it"}


def words(text):
    return [w for w in re.findall(r"[a-z]+", text.lower()) if w not in STOP]


class Bag:
    """A stand-in embedder: each word counts in one of 256 places (fixed, never random). Counts its calls."""

    def __init__(self, delay=0.0, fail=False):
        self.calls, self.texts, self.delay, self.fail = 0, [], delay, fail

    def __call__(self, texts):
        self.calls += 1
        self.texts += list(texts)
        if self.delay:
            time.sleep(self.delay)
        if self.fail:
            raise RuntimeError("the model broke")
        out = []
        for t in texts:
            v = [0.0] * 256
            for w in words(t):
                v[sum(ord(c) * (i + 7) for i, c in enumerate(w)) % 256] += 1.0
            out.append(v)
        return out


INN = {"name": "The Crooked Mill", "aliases": ["the mill"], "about": "Half-ruined watermill with a broken wheel",
       "sections": {"secrets": "The miller is a smuggler"}}
MARTA = {"name": "Marta Holz", "seen_as": "A broad, brisk innkeeper", "role": "keeper of the inn", "place": "The Old Inn",
         "sections": {"secrets": "In debt"}}


class Text(unittest.TestCase):
    def test_a_world_card_is_matched_on_its_name_aliases_and_about_only(self):
        self.assertEqual(M.world_text(INN), "The Crooked Mill. the mill. Half-ruined watermill with a broken wheel")
        self.assertNotIn("smuggler", M.world_text(INN))

    def test_an_npc_card_on_its_name_looks_role_and_place_only(self):
        self.assertEqual(M.npc_text(MARTA), "Marta Holz. A broad, brisk innkeeper. keeper of the inn. The Old Inn")
        self.assertNotIn("debt", M.npc_text(MARTA))

    def test_entries_name_each_cards_path_in_its_mode(self):
        got = M.entries({"crooked-mill": INN}, {"marta-holz": MARTA, "nobody": {"name": ""}},
                        "sandbox\\world\\", "sandbox\\npcs\\")
        self.assertEqual([(e["slug"], e["path"]) for e in got],
                         [("crooked-mill", "sandbox\\world\\crooked-mill.md"), ("marta-holz", "sandbox\\npcs\\marta-holz.md")])
        self.assertEqual(got[0]["name"], "The Crooked Mill")


class Picking(unittest.TestCase):
    ITEMS = [{"slug": s, "name": n, "path": f"world\\{s}.md", "text": n} for s, n in
             (("a", "Alder Inn"), ("b", "Birch Mill"), ("c", "Cedar Ford"), ("d", "Dock Ward"))]

    def test_the_threshold_is_the_lowest_step_at_which_no_ordinary_line_matches(self):
        self.assertEqual(M.calibrate([0.5, 0.8123, 0.7]), 0.813)
        self.assertEqual(M.calibrate([0.813]), 0.814)              # a match is at or over it: 0.813 would match
        self.assertEqual(M.calibrate([0.8, 0.8]), 0.801)
        self.assertEqual(M.calibrate([-0.2]), -0.199)
        self.assertIsNone(M.calibrate([]))
        for top in (0.1, 0.29, 0.57, 0.7349999, 0.999):
            t = M.calibrate([top])
            self.assertGreater(t, top)
            self.assertLessEqual(t - top, 0.001 + 1e-9)

    def test_over_the_threshold_best_first_at_most_two(self):
        sc = {"a": 0.9, "b": 0.85, "c": 0.86, "d": 0.5}
        self.assertEqual([e["slug"] for e in M.pick(sc, self.ITEMS, 0.8)], ["a", "c"])
        self.assertEqual([e["slug"] for e in M.pick(sc, self.ITEMS, 0.8, limit=3)], ["a", "c", "b"])
        self.assertEqual(M.pick(sc, self.ITEMS, 0.95), [])
        self.assertEqual(M.pick(sc, self.ITEMS, None), [])            # no threshold yet: nothing

    def test_a_card_brought_this_prompt_or_pointed_to_before_is_left_out(self):
        sc = {"a": 0.9, "b": 0.85, "c": 0.86}
        self.assertEqual([e["slug"] for e in M.pick(sc, self.ITEMS, 0.8, exclude=["a"])], ["c", "b"])
        self.assertEqual([e["slug"] for e in M.pick(sc, self.ITEMS, 0.8, exclude=["A"], given={"c"})], ["b"])

    def test_the_line_names_and_paths_never_a_summary(self):
        self.assertEqual(M.line(self.ITEMS[:2]),
                         "[Maybe meant, matched by meaning, not by name (check the card before you use it): "
                         "Alder Inn (world\\a.md), Birch Mill (world\\b.md)]")
        self.assertEqual(M.line([]), "")


class Keeping(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.path = os.path.join(self.tmp, "cache", "meaning-vectors.json")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_card_vectors_are_kept_by_their_text_and_model(self):
        bag = Bag()
        v = M.Vectors(self.path, "m1")
        got, new = v.fill(["the mill", "the inn"], bag)
        self.assertEqual(new, 2)
        self.assertTrue(all(got))
        got, new = v.fill(["the mill", "the inn"], bag)
        self.assertEqual((new, bag.calls), (0, 1))                   # nothing embedded twice
        v.prune(["the mill"])                                        # the cards on file now: the other goes
        v.save()
        again = M.Vectors(self.path, "m1")
        self.assertIsNotNone(again.get("the mill"))
        self.assertIsNone(again.get("the inn"))
        self.assertEqual(M.Vectors(self.path, "m2").vectors, {})     # another model's vectors are never used

    def test_the_file_is_written_only_when_a_vector_changed(self):
        v = M.Vectors(self.path, "m1")
        v.fill(["the mill"], Bag())
        v.save()
        os.remove(self.path)
        v.fill(["the mill"], Bag())                                  # nothing new
        v.save()
        self.assertFalse(os.path.exists(self.path))
        v.prune([])                                                  # a card gone is a change
        v.save()
        self.assertTrue(os.path.exists(self.path))

    def test_a_broken_cache_file_is_ignored(self):
        os.makedirs(os.path.dirname(self.path))
        with open(self.path, "w") as f:
            f.write("{not json")
        self.assertEqual(M.Vectors(self.path, "m1").vectors, {})


class Matching(unittest.TestCase):
    ITEMS = M.entries({"crooked-mill": INN, "red-caps": {"name": "The Red Caps", "about": "Toll cheats in red woollen caps"}},
                      {"marta-holz": MARTA})

    def test_a_prompt_embeds_only_the_players_lines_once_cards_are_kept(self):
        bag = Bag()
        m = M.Matcher(bag, threshold=0.5)
        m.warm(self.ITEMS)
        self.assertEqual(bag.calls, 1)
        sc = m.score(["I go back to the watermill with the broken wheel"], self.ITEMS)
        self.assertEqual(bag.calls, 2)
        self.assertEqual(bag.texts[-1], "I go back to the watermill with the broken wheel")
        self.assertEqual(max(sc, key=sc.get), "crooked-mill")

    def test_a_changed_card_is_embedded_again_alone(self):
        bag = Bag()
        m = M.Matcher(bag)
        m.warm(self.ITEMS)
        changed = [dict(e, text=e["text"] + ". Now burned") if e["slug"] == "red-caps" else e for e in self.ITEMS]
        n = len(bag.texts)
        m.score(["hello"], changed)
        red = next(e["text"] for e in changed if e["slug"] == "red-caps")
        self.assertEqual(bag.texts[n:], [red, "hello"])

    def test_the_prefix_goes_before_a_players_line_only(self):
        bag = Bag()
        m = M.Matcher(bag, prefix="Represent: ")
        m.score(["the mill"], self.ITEMS)
        self.assertIn("Represent: the mill", bag.texts)
        self.assertFalse(any(t.startswith("Represent: ") for t in bag.texts[:len(self.ITEMS)]))

    def test_a_slow_prompt_goes_without_and_the_work_finishes_for_next_time(self):
        bag = Bag(delay=0.4)
        m = M.Matcher(bag, threshold=0.5)
        t0 = time.time()
        sc, why, ms = m.run(["the watermill"], self.ITEMS, 0.05)
        self.assertLess(time.time() - t0, 0.3)
        self.assertEqual((sc, why), (None, "slow"))
        sc2, why2, _ = m.run(["the watermill"], self.ITEMS, 0.05)    # the first is still running
        self.assertEqual((sc2, why2), (None, "busy"))
        time.sleep(1.0)
        self.assertTrue(all(m.vectors.get(e["text"]) for e in self.ITEMS))   # kept for the next prompt
        bag.delay = 0
        sc3, why3, _ = m.run(["the watermill"], self.ITEMS, 1.0)
        self.assertEqual(why3, "")
        self.assertIn("crooked-mill", sc3)
        self.assertEqual(m.skips, 2)

    def test_a_new_cards_vector_is_written_after_the_prompt_has_its_scores(self):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp, True)
        m = M.Matcher(Bag(), M.Vectors(os.path.join(tmp, "v.json"), "m1"), threshold=0.5)
        writes = []
        real = m.vectors.save
        m.vectors.save = lambda: (time.sleep(0.5), writes.append(1), real())
        t0 = time.time()
        sc, why, _ = m.run(["the watermill"], self.ITEMS, 0.3)      # three new cards: the file is written after
        self.assertEqual(why, "")
        self.assertIn("crooked-mill", sc)
        self.assertLess(time.time() - t0, 0.3)
        time.sleep(0.8)
        self.assertEqual(writes, [1])
        self.assertTrue(os.path.exists(os.path.join(tmp, "v.json")))
        self.assertFalse(m.lock.locked())

    def test_a_failing_model_never_raises(self):
        m = M.Matcher(Bag(fail=True))
        sc, why, _ = m.run(["hello"], self.ITEMS, 1.0)
        self.assertIsNone(sc)
        self.assertTrue(why.startswith("failed: "), why)
        self.assertFalse(m.lock.locked())


class TestFile(unittest.TestCase):
    def setUp(self):
        self.test = M.load_test(os.path.join(KIT, *M.TEST_FILE))
        self.world = WC.load(os.path.join(KIT, *self.test["cards"]["world"].split("/")))
        self.npcs = N.load(os.path.join(KIT, *self.test["cards"]["npcs"].split("/")))

    def test_twenty_paraphrases_and_twenty_ordinary_lines(self):
        self.assertEqual(len(self.test["paraphrases"]), 20)
        self.assertEqual(len(self.test["ordinary"]), 20)
        self.assertEqual(len({p["text"] for p in self.test["paraphrases"]}), 20)
        self.assertEqual(len(set(self.test["ordinary"])), 20)

    def test_every_paraphrase_is_about_a_card_of_the_sandboxs_stocked_start(self):
        items = M.test_items(KIT, self.test, WC.load, N.load)
        slugs = {e["slug"] for e in items}
        self.assertEqual(slugs, set(self.world) | set(self.npcs))
        self.assertTrue({p["card"] for p in self.test["paraphrases"]} <= slugs)
        self.assertEqual({p["card"] for p in self.test["paraphrases"]}, slugs)     # every card has some
        self.assertTrue(all(e["path"].startswith("sandbox\\") for e in items))

    def test_no_line_names_a_card_by_its_name_or_an_alias(self):
        cards = dict(self.world, **self.npcs)
        for text in [p["text"] for p in self.test["paraphrases"]] + self.test["ordinary"]:
            self.assertEqual(N.match(text, cards), [], text)

    def test_a_broken_test_file_says_so(self):
        tmp = tempfile.mkdtemp()
        try:
            for bad in ({"paraphrases": [{"text": "x"}], "ordinary": ["y"], "cards": {"world": "w", "npcs": "n"}},
                        {"paraphrases": [], "ordinary": [1], "cards": {"world": "w", "npcs": "n"}},
                        {"paraphrases": [], "ordinary": []}):
                path = os.path.join(tmp, "t.json")
                with open(path, "w") as f:
                    json.dump(bad, f)
                with self.assertRaises(ValueError):
                    M.load_test(path)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


class Evaluate(unittest.TestCase):
    ITEMS = M.entries({"crooked-mill": INN, "red-caps": {"name": "The Red Caps", "about": "Toll cheats in red woollen caps"}},
                      {"marta-holz": MARTA})
    TEST = {"paraphrases": [{"text": "the watermill with the broken wheel", "card": "crooked-mill"},
                            {"text": "the cheats in woollen caps", "card": "red-caps"},
                            {"text": "the brisk woman who keeps it", "card": "marta-holz"}],
            "ordinary": ["I draw my sword", "is it raining", "I roll Perception"]}

    def test_no_ordinary_line_matches_and_paraphrases_are_counted_as_the_runtime_picks(self):
        r = M.evaluate(self.TEST, Bag(), self.ITEMS)
        self.assertEqual(r["ordinary"]["matched"], 0)
        self.assertEqual(r["threshold"], M.calibrate([o["score"] for o in r["ordinary"]["lines"]])
                         if r["max_ordinary"] is not None else None)
        self.assertGreater(r["threshold"], r["max_ordinary"])
        self.assertEqual(r["paraphrases"]["total"], 3)
        self.assertGreaterEqual(r["paraphrases"]["passed"], 2)
        self.assertEqual(r["paraphrases"]["passed"] + len(r["paraphrases"]["misses"]), 3)
        self.assertFalse(r["pinned"])
        self.assertEqual(r["unknown_cards"], [])

    def test_no_cards_no_threshold(self):
        r = M.evaluate(self.TEST, Bag(), [])
        self.assertIsNone(r["threshold"])
        self.assertEqual(r["ordinary"]["matched"], 0)
        self.assertEqual(r["unknown_cards"], ["crooked-mill", "marta-holz", "red-caps"])

    def test_a_pinned_threshold_is_used_as_given(self):
        r = M.evaluate(self.TEST, Bag(), self.ITEMS, threshold=0.99)
        self.assertTrue(r["pinned"])
        self.assertEqual(r["threshold"], 0.99)
        self.assertEqual(r["paraphrases"]["passed"], 0)
        self.assertTrue(all(m["card"] for m in r["paraphrases"]["misses"]))

    def test_the_pc_steps_check_runs_the_real_file_and_times_a_prompt(self):
        conf = dict(M.DEFAULTS)
        r = M.run_test(KIT, conf, Bag(), WC.load, N.load, n=30)
        self.assertEqual(r["cards"], 5)
        self.assertEqual(r["report"]["paraphrases"]["total"], 20)
        self.assertEqual(r["report"]["ordinary"]["matched"], 0)
        self.assertEqual(r["other_prefix"]["prefix"], M.BGE_PREFIX)
        self.assertEqual((r["timing"]["cards"], len(r["timing"]["prompt_ms"])), (30, 5))

    def test_timing_cards_are_fixed_and_distinct(self):
        a, b = M.timing_items(), M.timing_items()
        self.assertEqual(a, b)
        self.assertEqual(len({e["text"] for e in a}), M.TEST_CARDS)


class Hosting(unittest.TestCase):
    """The bridge's matcher (Host): loaded in the background, never in a prompt's way."""
    ITEMS = Matching.ITEMS

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.cfg = os.path.join(self.tmp, "world-config.json")
        self.cache = os.path.join(self.tmp, "cache")
        self.logs = []
        self.write({})

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write(self, data):
        with open(self.cfg, "w", encoding="utf-8") as f:
            json.dump(data, f)

    def host(self, loader=None, cards=None):
        bag = Bag()
        h = M.Host(KIT, self.cfg, self.cache, WC.load, N.load, cards_now=(lambda: cards) if cards else None,
                   log=self.logs.append, loader=loader or (lambda model, folder: bag))
        h.bag = bag
        return h

    def test_ready_with_the_threshold_from_the_test_file_and_the_cards_kept_first(self):
        h = self.host(cards=self.ITEMS)
        h.start(wait=True)
        self.assertEqual(h.state, "ready", h.error)
        self.assertEqual(h.matcher.threshold, h.report["threshold"])
        self.assertEqual(h.report["ordinary"]["matched"], 0)
        self.assertTrue(all(h.matcher.vectors.get(e["text"]) for e in self.ITEMS))
        st = M.read_status(self.cache)
        self.assertEqual((st["state"], st["threshold"], st["paraphrases"][1], st["ordinary"]),
                         ("ready", h.matcher.threshold, 20, [0, 20]))
        self.assertTrue(os.path.exists(os.path.join(self.cache, M.VECTOR_FILE)))
        self.assertTrue(any("meaning: ready" in m for m in self.logs))

    def test_a_close_line_is_picked_and_a_brought_or_given_card_is_not(self):
        h = self.host(cards=self.ITEMS)
        self.write({"threshold": 0.3})
        h.start(wait=True)
        picks, why, ms = h.match(["the half-ruined watermill with a broken wheel"], self.ITEMS)
        self.assertEqual((why, [e["slug"] for e in picks][:1]), ("", ["crooked-mill"]))
        picks, _, _ = h.match(["the half-ruined watermill with a broken wheel"], self.ITEMS, exclude=["crooked-mill"])
        self.assertNotIn("crooked-mill", [e["slug"] for e in picks])
        picks, _, _ = h.match(["the half-ruined watermill with a broken wheel"], self.ITEMS, given={"crooked-mill"})
        self.assertNotIn("crooked-mill", [e["slug"] for e in picks])

    def test_a_pinned_threshold_wins(self):
        self.write({"threshold": 0.42})
        h = self.host()
        h.start(wait=True)
        self.assertEqual((h.state, h.matcher.threshold), ("ready", 0.42))
        self.assertTrue(M.read_status(self.cache)["pinned"])

    def test_not_installed_is_missing_and_names_still_work(self):
        def none(model, folder):
            raise M.Missing("fastembed is not installed in this Python")
        h = self.host(loader=none)
        h.start(wait=True)
        self.assertEqual(h.state, "missing")
        self.assertEqual(h.match(["anything"], self.ITEMS), ([], "not ready", 0.0))
        st = M.read_status(self.cache)
        self.assertEqual(st["state"], "missing")
        self.assertIn("not installed", st["error"])

    def test_a_model_that_breaks_while_loading_is_failed(self):
        def broken(model, folder):
            raise OSError("bad onnx file")
        h = self.host(loader=broken)
        h.start(wait=True)
        self.assertEqual(h.state, "failed")
        self.assertIn("bad onnx file", h.error)

    def test_switched_off_it_never_loads_and_brings_nothing(self):
        self.write({"meaning": False})
        calls = []
        h = self.host(loader=lambda model, folder: calls.append(model))
        h.start(wait=True)
        self.assertEqual((h.state, calls), ("off", []))
        self.assertEqual(h.match(["x"], self.ITEMS)[1], "off")
        self.assertEqual(M.read_status(self.cache)["state"], "off")

    def test_switched_off_while_running_then_on_again_loads_again(self):
        h = self.host()
        h.start(wait=True)
        self.write({"meaning": False})
        self.assertEqual(h.match(["x"], self.ITEMS)[1], "off")
        self.assertIsNone(h.matcher)
        self.write({})
        self.assertEqual(h.match(["x"], self.ITEMS)[1], "not ready")      # starts loading, this prompt goes without
        h.thread.join(10)
        self.assertEqual(h.state, "ready")

    def test_no_test_cards_on_file_fails_rather_than_match_every_line(self):
        h = M.Host(KIT, self.cfg, self.cache, lambda folder, log=None: {}, lambda folder, log=None: {},
                   log=self.logs.append, loader=lambda model, folder: Bag())
        h.start(wait=True)
        self.assertEqual(h.state, "failed")
        self.assertIn("not on file", h.error)
        self.assertEqual(h.match(["anything"], self.ITEMS), ([], "not ready", 0.0))
        self.write({"threshold": 0.4})                               # a pinned threshold needs no test cards
        h = M.Host(KIT, self.cfg, self.cache, lambda folder, log=None: {}, lambda folder, log=None: {},
                   log=self.logs.append, loader=lambda model, folder: Bag())
        h.start(wait=True)
        self.assertEqual((h.state, h.matcher.threshold), ("ready", 0.4))

    def test_two_prompts_at_once_start_one_load(self):
        loads = []

        def slow(model, folder):
            loads.append(model)
            time.sleep(0.3)
            return Bag()
        h = self.host(loader=slow)
        ts = [threading.Thread(target=h.match, args=(["x"], self.ITEMS)) for _ in range(4)]
        for t in ts:
            t.start()
        for t in ts:
            t.join(5)
        h.thread.join(10)
        self.assertEqual((h.state, len(loads)), ("ready", 1))

    def test_the_gate_says_why_not_before_any_card_is_read(self):
        h = self.host()
        self.assertEqual(h.gate(), "not ready")                      # idle: it starts loading
        h.thread.join(10)
        self.assertEqual(h.gate(), "")
        h.held = True
        self.assertEqual(h.gate(), "held")
        h.held = False
        self.write({"meaning": False})
        self.assertEqual(h.gate(), "off")

    def test_a_changed_model_or_threshold_loads_again(self):
        h = self.host()
        h.start(wait=True)
        self.write({"threshold": 0.5})
        self.assertEqual(h.match(["x"], self.ITEMS)[1], "not ready")
        h.thread.join(10)
        self.assertEqual((h.state, h.matcher.threshold), ("ready", 0.5))


class Config(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.path = os.path.join(self.tmp, "world-config.json")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write(self, data):
        with open(self.path, "w", encoding="utf-8") as f:
            json.dump(data, f)

    def test_a_missing_or_bad_file_gives_the_defaults(self):
        self.assertEqual(M.load_config(self.path), M.DEFAULTS)
        with open(self.path, "w") as f:
            f.write("[")
        self.assertEqual(M.load_config(self.path), M.DEFAULTS)

    def test_bad_values_fall_back_and_a_number_pins_the_threshold(self):
        self.write({"meaning": "yes", "threshold": 2, "max_ms": -1, "max_picks": 0, "model": ""})
        self.assertEqual(M.load_config(self.path), M.DEFAULTS)
        self.write({"max_ms": 30000, "max_picks": 0.5})              # never longer than the brief's 300 ms, never off
        self.assertEqual(M.load_config(self.path), M.DEFAULTS)
        self.write({"max_picks": 3})                                 # the brief's two at most
        self.assertEqual(M.load_config(self.path), M.DEFAULTS)
        self.write({"meaning": False, "threshold": 0.71, "max_ms": 150, "max_picks": 1, "query_prefix": "Q: "})
        c = M.load_config(self.path)
        self.assertEqual((c["meaning"], c["threshold"], c["max_ms"], c["max_picks"], c["query_prefix"]),
                         (False, 0.71, 150, 1, "Q: "))

    def test_the_kits_own_file_switches_it_on_with_the_threshold_from_the_test_file(self):
        with open(os.path.join(HERE, "world-config.json"), encoding="utf-8") as f:
            json.load(f)
        c = M.load_config(os.path.join(HERE, "world-config.json"))
        self.assertTrue(c["meaning"])
        self.assertIsNone(c["threshold"])
        self.assertEqual((c["model"], c["max_ms"], c["max_picks"]), ("BAAI/bge-small-en-v1.5", 300, 2))


class Model(unittest.TestCase):
    def test_no_fastembed_is_missing_not_a_crash(self):
        saved = sys.modules.get("fastembed", "absent")
        sys.modules["fastembed"] = None                            # "import fastembed" fails
        try:
            with self.assertRaises(M.Missing):
                M.load_fastembed("BAAI/bge-small-en-v1.5", tempfile.gettempdir())
        finally:
            if saved == "absent":
                sys.modules.pop("fastembed", None)
            else:
                sys.modules["fastembed"] = saved

    def test_no_model_folder_is_missing_and_nothing_is_downloaded(self):
        class Fake:
            made = []

            class TextEmbedding:
                def __init__(self, **kw):
                    Fake.made.append(kw)
        saved = sys.modules.get("fastembed", "absent")
        sys.modules["fastembed"] = Fake
        try:
            with self.assertRaises(M.Missing):
                M.load_fastembed("BAAI/bge-small-en-v1.5", os.path.join(tempfile.gettempdir(), "no-such-embed-dir-114"))
            self.assertEqual(Fake.made, [])
            tmp = tempfile.mkdtemp()
            try:
                M.load_fastembed("BAAI/bge-small-en-v1.5", tmp)
                self.assertEqual(Fake.made[-1], {"model_name": "BAAI/bge-small-en-v1.5", "cache_dir": tmp,
                                                 "local_files_only": True})
            finally:
                shutil.rmtree(tmp, ignore_errors=True)
        finally:
            if saved == "absent":
                sys.modules.pop("fastembed", None)
            else:
                sys.modules["fastembed"] = saved

    def test_the_model_lives_in_the_git_ignored_local_model_folder(self):
        self.assertEqual(M.model_dir(KIT), os.path.join(KIT, "local-model", "embed"))
        with open(os.path.join(KIT, "..", ".gitignore"), encoding="utf-8") as f:
            ignored = f.read().splitlines()
        self.assertIn("dm-kit/local-model/", ignored)
        self.assertIn("dm-kit/panel/cache/", ignored)


if __name__ == "__main__":
    unittest.main()
