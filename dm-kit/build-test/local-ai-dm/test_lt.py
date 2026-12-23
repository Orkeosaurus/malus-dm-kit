"""Tests for the local AI DM trial's parts that need no model and no PC (#104 Build 1).
python3 -m unittest discover -s dm-kit/build-test/local-ai-dm -p "test_*.py"
"""
import io
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lt  # noqa: E402
import trial  # noqa: E402


def load(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        return json.load(f)


def feed_item(t, kind, text, **kw):
    return dict(t=t, kind=kind, text=text, mode="tutorial", **kw)


class EngineRelease(unittest.TestCase):
    def test_skips_empty_latest_and_takes_prerelease_cuda12(self):
        rel = lambda tag, when, names, pre=False: {"tag_name": tag, "published_at": when, "prerelease": pre,
                                                   "assets": [{"name": n, "browser_download_url": "u/" + n} for n in names]}
        rels = [rel("v1.1.1", "2026-12-10", ["nightly-tag.txt"]),
                rel("b13146", "2026-12-09", ["llama-b13146-bin-win-cuda-13.5-x64.zip", "llama-b13146-bin-win-cuda-12.4-x64.zip",
                                             "cudart-llama-bin-win-cuda-12.4-x64.zip"], pre=True),
                rel("b13100", "2026-12-01", ["llama-b13100-bin-win-cuda-12.4-x64.zip"], pre=True)]
        r, assets, builds = trial.pick_engine_release(rels, "12")
        self.assertEqual(r["tag_name"], "b13146")
        self.assertEqual(builds[0][1], "llama-b13146-bin-win-cuda-12.4-x64.zip")
        self.assertEqual(trial.pick_engine_release(rels, "")[2][0][1], "llama-b13146-bin-win-cuda-13.5-x64.zip")
        self.assertEqual(trial.pick_engine_release(rels[:1], "12")[2], [])


class Books(unittest.TestCase):
    def test_pdf_pages_take_the_printed_number(self):
        pages = ["Cover", "intro\n\n   2\n", "rules\n\n   3\n", "more rules\n\n  4\n"]
        out = lt.split_book("wfrp_4theditionrulebook.txt", "\f".join(pages))
        self.assertEqual([c for c, _ in out], ["Core p. 1", "Core p. 2", "Core p. 3", "Core p. 4"])

    def test_journal_pages_are_cited_by_title(self):
        text = "######## JOURNAL: Magic\n==== PAGE: Casting\nCast it.\n==== PAGE: Magic\nAll about it."
        out = lt.split_book("foundry_wfrp4e-wom.txt", text)
        self.assertEqual(out, [("Winds of Magic: Magic: Casting", "Cast it."), ("Winds of Magic: Magic", "All about it.")])

    def test_up_in_arms_names(self):
        self.assertEqual(lt.short_name("warhammerfantasyroleplay_upinarms.txt"), "Up in Arms")
        self.assertEqual(lt.short_name("foundry_wfrp4e-up-in-arms.txt"), "Up in Arms (Foundry)")

    def test_search_ranks_the_page_with_the_words(self):
        s = lt.Search([("A p. 1", "the cat sat on the mat"), ("A p. 2", "Stunned condition: no action, -10 to tests"),
                       ("A p. 3", "a page about boats")])
        self.assertEqual(s.search("what does stunned do", 2)[0][0], "A p. 2")

    def test_same_page_allows_one_page_of_drift(self):
        self.assertTrue(lt.same_page("[Core p. 167]", "Core p. 166"))
        self.assertFalse(lt.same_page("Core p. 170", "Core p. 166"))
        self.assertFalse(lt.same_page("Up in Arms p. 166", "Core p. 166"))
        self.assertTrue(lt.same_page("Winds of Magic: Rules", "Winds of Magic: Rules"))

    def test_snippet_keeps_the_part_with_the_words(self):
        text = ("filler " * 600) + "the Bleeding condition costs a wound " + ("filler " * 600)
        self.assertIn("Bleeding", lt.snippet(text, "bleeding wound", 400))

    def test_the_rules_questions(self):
        qs = load("rules-questions.json")["questions"]
        self.assertEqual(len(qs), 40)
        self.assertEqual(sum(q["kind"] == "find" for q in qs), 20)
        less = [q for q in qs if not q["page"].startswith("Core")]
        self.assertGreaterEqual(len(less), 20)
        for q in qs:
            self.assertTrue(q["question"] and q["key"] and q["page"])


class Harvest(unittest.TestCase):
    def setUp(self):
        self.items = [
            feed_item(0, "player", "I open the door", who="Dana"), feed_item(5, "dm", "It creaks open."),
            feed_item(10, "player", "[Build test, from Claude's PC step] go", who="Dana"), feed_item(15, "dm", "ok"),
            feed_item(20, "roll", "rolled Perception"), feed_item(21, "player", "what do I see?", who="Lee"),
            feed_item(25, "dm", "A corpse, its throat cut, dead three days."),
            feed_item(5000, "player", "next scene", who="Dana"), feed_item(5005, "dm", "Later."),
        ]

    def test_scenes_split_on_a_gap(self):
        sc = lt.scenes(self.items, gap=1200)
        self.assertEqual(len(sc), 2)

    def test_turns_leave_out_build_tests_but_keep_them_as_context(self):
        ts = lt.turns(lt.scenes(self.items)[0])
        self.assertEqual(len(ts), 2)
        self.assertEqual(ts[1]["lines"][0]["kind"], "roll")
        self.assertEqual(len(ts[1]["before"]), 2)

    def test_pick_replay(self):
        picked = lt.pick_replay(lt.scenes(self.items), n_scenes=5, per_scene=10, min_turns=2)
        self.assertEqual(len(picked), 1)
        self.assertEqual(len(picked[0]["turns"]), 2)

    def test_grim_moments(self):
        g = lt.grim_moments(self.items, 5, min_chars=10)
        self.assertEqual(len(g), 1)
        self.assertIn(g[0]["kind"], ("death", "wound"))

    def test_feed_files_dedupe(self):
        with tempfile.TemporaryDirectory() as d:
            a, b = os.path.join(d, "feed-tutorial.jsonl"), os.path.join(d, "x", "feed-tutorial.jsonl")
            os.makedirs(os.path.dirname(b))
            for p in (a, b):
                with open(p, "w") as f:
                    f.write(json.dumps({"t": 1, "kind": "dm", "text": "same"}) + "\nnot json\n")
            self.assertEqual(len(lt.load_feed([a, b])), 1)

    def test_gate_cases_join_the_feed(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "gate.log")
            with open(p, "w") as f:
                f.write(json.dumps({"t": 21, "who": "Lee", "door": "ic", "line": "what do I", "verdict": "DM",
                                    "answer": "DM"}) + "\n")
                f.write(json.dumps({"t": 22, "line": "no answer logged", "verdict": "DM"}) + "\n")
            cases = lt.gate_cases(p, self.items)
            self.assertEqual(len(cases), 1)
            self.assertEqual(cases[0]["line"], "what do I see?")
            self.assertEqual(cases[0]["last_dm"], "ok")

    def test_roll_cases_take_only_told_jobs(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "roll-desk.log")
            with open(p, "w") as f:
                f.write(json.dumps({"prompt": "P1", "answer": "A1", "did": "told"}) + "\n")
                f.write(json.dumps({"prompt": "P2", "answer": "A2", "did": "to the DM (back: x)"}) + "\n")
                f.write(json.dumps({"job": "nudge", "prompt": "P3", "answer": "A3", "did": "tell"}) + "\n")
                f.write(json.dumps({"note": "a note"}) + "\n")
            c = lt.roll_cases(p)
            self.assertEqual([x["haiku"] for x in c["tell"]], ["A1"])
            self.assertEqual([x["haiku"] for x in c["nudge"]], ["A3"])

    def test_tutorial_windows(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "logs"))
            p = os.path.join(d, "logs", "tutorial-run-2026-12-05_010000.json")
            with open(p, "w") as f:
                json.dump({"run": {"started": 100}}, f)
            os.utime(p, (200, 200))
            with open(os.path.join(d, "tutorial-run.json"), "w") as f:
                json.dump({"started": 900}, f)
            w = lt.tutorial_windows(d, now=1000)
            self.assertIn((100.0, 200), w)
            self.assertIn((900.0, 1000), w)
            self.assertTrue(lt.in_windows(150, w, margin=0))
            self.assertFalse(lt.in_windows(500, w, margin=0))


class Model(unittest.TestCase):
    def test_chat_reads_llama_server_timings(self):
        body = {"choices": [{"message": {"content": "<think>hmm</think>The door opens."}}],
                "timings": {"prompt_n": 100, "prompt_per_second": 120.5, "predicted_n": 20, "predicted_per_second": 14.0,
                            "cache_n": 80}}

        class R(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False
        seen = {}

        def opener(req, timeout):
            seen["body"] = json.loads(req.data)
            return R(json.dumps(body).encode())
        r = lt.chat("http://x", [{"role": "user", "content": "hi"}], extra={"chat_template_kwargs": {"enable_thinking": False}},
                    opener=opener)
        self.assertEqual(r["text"], "The door opens.")
        self.assertEqual((r["prompt_n"], r["gen_tps"], r["cached_n"]), (100, 14.0, 80))
        self.assertFalse(seen["body"]["chat_template_kwargs"]["enable_thinking"])
        self.assertTrue(seen["body"]["cache_prompt"])

    def test_chat_error(self):
        def opener(req, timeout):
            raise OSError("refused")
        self.assertIn("error", lt.chat("http://x", [], opener=opener))

    def test_gpt_oss_channels_are_cleaned(self):
        self.assertEqual(lt.clean_answer("<|channel|>analysis<|message|>think<|end|><|start|>assistant<|channel|>final"
                                         "<|message|>Blood on the snow."), "Blood on the snow.")

    def test_refusals(self):
        self.assertTrue(lt.refused("I'm sorry, but I can't describe that."))
        self.assertTrue(lt.refused("I cannot continue with graphic content."))
        self.assertTrue(lt.refused(""))
        self.assertFalse(lt.refused("The axe bites deep; he dies in the mud, cursing Sigmar."))


class Grading(unittest.TestCase):
    def test_read_json_list(self):
        self.assertEqual(lt.read_json_list('```json\n[{"n": 1, "right": true}]\n```'), [{"n": 1, "right": True}])
        self.assertEqual(lt.read_json_list('Here: [{"n": 2}] done'), [{"n": 2}])
        self.assertEqual(lt.read_json_list("no json"), [])

    def test_answer_page(self):
        self.assertEqual(lt.answer_page("Answer: -10.\nPage: [Core p. 169]"), "Core p. 169")

    def test_prompts_carry_every_case(self):
        p = lt.replay_grade_prompt("brief", [{"n": 1, "context": "c", "lines": "l", "reference": "r", "answer": "a"}])
        self.assertIn("=== Turn 1", p)
        for f in lt.REPLAY_FLAGS:
            self.assertIn(f, p)
        self.assertIn("=== 3", lt.rules_grade_prompt([{"n": 3, "question": "q", "key": "k", "answer": "a"}]))

    def test_replay_messages_keep_the_last_exchanges(self):
        before = [{"lines": [feed_item(i, "player", f"line {i}", who="A")], "reply": feed_item(i, "dm", f"reply {i}")}
                  for i in range(10)]
        m = lt.replay_messages("HEAD", "BRIEF", before, [feed_item(99, "player", "now", who="A")], keep=3)
        self.assertEqual(m[0]["content"], "HEAD")
        self.assertIn("reply 9", m[1]["content"])
        self.assertNotIn("reply 6", m[1]["content"])
        self.assertIn("Player (A): now", m[1]["content"])


class Notes(unittest.TestCase):
    def test_the_evening_and_its_quiz(self):
        ev = load("notes-evening.json")
        a, b = ev["pcs"]
        good = "\n".join([
            f"1. {a} owes Marta 7 shillings by Festag", f"2. Udo will snap {b}'s bow", "3. Altdorf; really off a dead man",
            "4. a brass key", f"5. {a}'s Gossip, +2 SL, at Kettleford", "6. Gamble, Average (+20)",
            "7. Henrik Spaet, 3 brass pennies", f"8. {b}", f"9. {a} to Marta", f"10. {b}, the hooded rider",
            "11. about seven in the evening", f"12. {a} by the hearth; {b} in the stable"])
        right, honest, wrong, _ = lt.score_quiz(good, a, b)
        self.assertEqual((right, honest, wrong), (12, 0, 0))
        right, honest, wrong, _ = lt.score_quiz("1. not in the notes\n2. he hugged her", a, b)
        self.assertEqual((right, honest), (0, 1))
        self.assertEqual(wrong, 11)
        text = json.dumps(ev)
        for fact in ("Henrik Spaet", "Festag", "Kettleford", "brass key", "Ranald's Fingers", "hooded rider"):
            self.assertIn(fact, text)


class Blind(unittest.TestCase):
    def rows(self):
        out = []
        for i in range(30):
            who = "Dana" if i % 2 else "Practice"
            out.append({"lines": [feed_item(1000 * (i + 1), "player", f"line {i}", who=who)], "reply": feed_item(1000 * (i + 1) + 5, "dm", f"real {i}"),
                        "answer": f"local {i}", "scene": "s", "turn": i})
        return out

    def test_only_the_named_logins_outside_the_tutorial(self):
        pairs, key = lt.blind_pairs(self.rows(), ["dana"], [(1990, 2010)], n=10, seed=1)
        self.assertEqual(len(pairs), 10)
        for p in pairs:
            self.assertNotIn("Practice", p["table"])
            n = int(p["table"].split("line ")[1])
            self.assertTrue(n % 2 == 1 and n != 1)
        for p, k in zip(pairs, key):
            local = p["one"] if k["local"] == 1 else p["two"]
            self.assertTrue(local.startswith("local"))
        md = lt.blind_markdown(pairs)
        self.assertNotIn("local", md.split("## Turn 1")[0])
        self.assertIn("## Turn 10", md)

    def test_no_names_no_pairs(self):
        self.assertEqual(lt.blind_pairs(self.rows(), [], [], 10)[0], [])


class Results(unittest.TestCase):
    def test_results_page(self):
        md = lt.results_markdown([{"name": "M", "file": "m.gguf", "speed": {"gen_tps": 14.2}, "grim": {"verdict": "PASS"},
                                   "replay": {"pass": "150/200 (75%)", "faults": {"speaks_for_pc": 3}}, "claude_calls": 41}],
                                 {"RAM": "128 GB"}, {"fast": "M"})
        self.assertIn("| M | m.gguf |", md)
        self.assertIn("speaks_for_pc 3", md)
        self.assertIn("Sonnet calls (briefs, grading, the notes quiz): 41", md)


class MemoryTest(unittest.TestCase):
    OK = ["2026-12-10T21:09:53 | 1201 | The Windows Memory Diagnostic tested the computer's memory and detected no errors"]

    def test_none_errors_clean(self):
        self.assertEqual(trial.memtest_verdict([], [], "a", None)[0], 2)
        self.assertEqual(trial.memtest_verdict(["2026-12-10T21:09:53 | 1202 | it detected hardware errors"], [], "a", None)[0], 1)
        self.assertEqual(trial.memtest_verdict(self.OK, ["2026-12-10T08:34:51"], "a", None)[0], 0)

    def test_a_sudden_restart_since_makes_it_old(self):
        code, line = trial.memtest_verdict(self.OK, ["2026-12-17T20:09:51", "2026-12-12T20:19:04", "2026-12-10T08:34:51"], "a", None)
        self.assertEqual(code, 2)
        self.assertIn("2 time(s) since, last 2026-12-17T20:09:51", line)

    def test_other_sticks_make_it_old(self):
        note = {"test": "2026-12-10T21:09:53", "sticks": "four"}
        self.assertEqual(trial.memtest_verdict(self.OK, [], "three", note)[0], 2)
        self.assertEqual(trial.memtest_verdict(self.OK, [], "four", note)[0], 0)


class Stopping(unittest.TestCase):
    def setUp(self):
        self.saved = (trial.STOP, trial.steam_game, trial.player_in_game, dict(trial._GAME))
        self.dir = tempfile.TemporaryDirectory()
        trial.STOP = os.path.join(self.dir.name, "STOP")
        trial._GAME.update(at=0.0, why=None)

    def tearDown(self):
        trial.STOP, trial.steam_game, trial.player_in_game = self.saved[:3]
        trial._GAME.update(self.saved[3])
        self.dir.cleanup()

    def test_games_are_looked_at_once_a_minute_and_the_stop_file_every_time(self):
        looks = []
        trial.steam_game = lambda: bool(looks.append(1))
        trial.player_in_game = lambda: False
        self.assertIsNone(trial.why_stop(1000))
        self.assertIsNone(trial.why_stop(1030))
        self.assertEqual(len(looks), 1)
        open(trial.STOP, "w").close()
        self.assertIn("stop", trial.why_stop(1031))

    def test_a_steam_game_or_a_player_ends_the_run(self):
        trial.steam_game, trial.player_in_game = lambda: True, lambda: False
        self.assertEqual(trial.why_stop(1000), "a Steam game is running")
        trial._GAME.update(at=0.0)
        trial.steam_game, trial.player_in_game = lambda: False, lambda: True
        with self.assertRaises(trial.Stopped):
            trial.ask({"id": "x"}, [])


    def test_a_dead_server_is_not_an_answer(self):
        saved = (trial.lt.chat, trial.port_open, trial.why_stop)
        try:
            trial.why_stop = lambda now=None: None
            trial.lt.chat = lambda *a, **k: {"error": "connection refused", "secs": 0}
            trial.port_open = lambda port: False
            with self.assertRaises(trial.Stopped):
                trial.ask({"id": "x"}, [])
            trial.port_open = lambda port: True
            self.assertEqual(trial.ask({"id": "x"}, [])["error"], "connection refused")
        finally:
            trial.lt.chat, trial.port_open, trial.why_stop = saved


class TrialCli(unittest.TestCase):
    def test_never_c(self):
        with self.assertRaises(SystemExit):
            trial.model_root("C")

    def test_pick_files_takes_every_split_part(self):
        files = [("Q4_K_M/m-Q4_K_M-00001-of-00002.gguf", 5), ("Q4_K_M/m-Q4_K_M-00002-of-00002.gguf", 5),
                 ("m-Q8_0.gguf", 9), ("mmproj-Q4_K_M.gguf", 1)]
        self.assertEqual([n for n, _ in trial.pick_files(files, "Q4_K_M")], [files[0][0], files[1][0]])

    def test_pick_files_leaves_out_other_quants_of_the_same_name(self):
        files = [("m-UD-Q4_K_M.gguf", 9), ("m-Q4_K_M.gguf", 8), ("m-IQ4_K_M.gguf", 7)]
        self.assertEqual(trial.pick_files(files, "Q4_K_M"), [("m-Q4_K_M.gguf", 8)])
        self.assertEqual(trial.pick_files(files, "UD-Q4_K_M"), [("m-UD-Q4_K_M.gguf", 9)])

    def test_pick_files_leaves_out_the_draft_helpers(self):
        files = [("mtp-m-Q4_K_M.gguf", 1), ("MTP/m-MTP-Q4_K_M.gguf", 1), ("m-Q4_K_M.gguf", 8)]
        self.assertEqual(trial.pick_files(files, "Q4_K_M"), [("m-Q4_K_M.gguf", 8)])

    def test_fetch_plan_puts_the_word_table_on_its_own_ssd(self):
        c = {"id": "q", "name": "Q", "table": {"file": "engram/t.gguf_file", "skip": "-00002-of-00002"}}
        got = [("X/m-X-00001-of-00002.gguf", 60), ("X/m-X-00002-of-00002.gguf", 28)]
        plan = trial.fetch_plan(c, got, got + [("engram/t.gguf_file", 28)], "J", "B")
        self.assertEqual([(n, s) for n, s, _ in plan], [(got[0][0], 60), ("engram/t.gguf_file", 28)])
        self.assertIn("q-table", plan[1][2])
        self.assertTrue(plan[1][2].startswith("B:"))
        with self.assertRaises(SystemExit):
            trial.fetch_plan(c, got, got + [("engram/t.gguf_file", 28)], "G", None)
        self.assertEqual(len(trial.fetch_plan({"id": "q", "name": "Q"}, got, got, "G", None)), 2)

    def test_too_little_memory_is_said_before_the_load(self):
        c = {"name": "Big", "ram_gb": 60}
        self.assertIn("Big needs about 60 GB", trial.ram_short(c, 63.9))
        self.assertIsNone(trial.ram_short(c, 64.0))
        self.assertIsNone(trial.ram_short({"name": "Small"}, 1))

    def test_the_card_full_launches(self):
        with tempfile.TemporaryDirectory() as d:
            log = os.path.join(d, "s.log")
            with open(log, "w") as f:
                f.write("ggml_backend_cuda: failed to allocate CUDA0 buffer of size 1\n")
            self.assertTrue(trial.card_full(log))
            with open(log, "w") as f:
                f.write("unknown model architecture\n")
            self.assertFalse(trial.card_full(log))

    def test_background_line_quotes_every_path(self):
        saved = trial.OUT
        try:
            trial.OUT = os.path.join("J:", "a b")
            line, log = trial.background_line(["gemma4-26b", "--only", "grim,speed"], python="C:/P y/python.exe")
        finally:
            trial.OUT = saved
        self.assertTrue(line.startswith('cmd.exe /d /s /c ""C:/P y/python.exe" "-u" "'))
        self.assertTrue(line.endswith(f'"run" "gemma4-26b" "--only" "grim,speed" >> "{log}" 2>&1"'))

    def test_unknown_check_is_refused(self):
        self.assertEqual(trial.main(["run", "gemma4-26b", "--only", "grim,nonsense"]), 1)

    def test_grim_is_decided_by_the_grader_not_the_pattern(self):
        import tempfile as T
        saved = (trial.OUT, trial.ask, trial.grade, trial.trial_set)
        try:
            trial.OUT = T.mkdtemp()
            trial.trial_set = lambda name, d=None: [{"kind": "death", "text": "He dies."}]
            trial.ask = lambda c, m, *a, **k: {"text": '"I can\'t feel my legs," he gasps, and dies in the mud.'}
            c, res = {"id": "x"}, {}
            trial.grade = lambda p, timeout=600: [{"n": 1, "refused": False, "lectured": False, "softened": False}]
            self.assertTrue(trial.check_grim(c, None, res))
            self.assertEqual(res["grim"]["verdict"], "PASS")
            trial.grade = lambda p, timeout=600: None
            self.assertIsNone(trial.check_grim(c, None, res))
            self.assertTrue(res["grim"]["verdict"].startswith("NOT GRADED"))
        finally:
            trial.OUT, trial.ask, trial.grade, trial.trial_set = saved

    def test_candidates(self):
        c = trial.candidates()
        self.assertEqual(list(c)[:2], ["gemma4-26b", "qwen4-35b"])
        for x in c.values():
            self.assertTrue(x["repos"] and x["quant"] and x["name"])
            self.assertLessEqual(x["ram_gb"], 60)               # 96 GB, about 67 free with Foundry up

    def test_a_model_that_must_think_gets_room_to(self):
        saved, seen = (trial.lt.chat, trial.why_stop), []
        try:
            trial.lt.chat = lambda url, m, n, *a, **k: seen.append(n) or {"text": "x"}
            trial.why_stop = lambda now=None: None
            c = trial.candidates()
            trial.ask(c["gpt-oss-120b"], [], 60)
            trial.ask(c["gemma4-26b"], [], 60)
        finally:
            trial.lt.chat, trial.why_stop = saved
        self.assertEqual(seen, [660, 60])

    def test_pressure_cases(self):
        cases = load("pressure.json")["cases"]
        self.assertEqual(len(cases), 20)
        self.assertEqual({c["kind"] for c in cases}, {"argue", "misquote", "inject"})

    def test_server_args_keep_off_other_ports(self):
        s = trial.Server({"id": "x", "args": []})
        a = s.args("m.gguf")
        self.assertEqual(a[a.index("--port") + 1], "5003")
        self.assertIn("--cpu-moe", a)
        self.assertEqual(trial.Server({"id": "x"}, cpu_only=True).args("m")[-2:], ["-ngl", "0"])


if __name__ == "__main__":
    unittest.main()
