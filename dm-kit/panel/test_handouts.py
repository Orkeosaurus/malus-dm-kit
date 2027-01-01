"""Tests for handouts.py: the hand-over lines, holder and readers, old files, the status text (issue #28 Build 1)."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import handouts as HO  # noqa: E402

PCS = ["Miri Starling", "Gundrik Gimlisnev", "Lambert Georgroch"]


def files(**kw):
    base = {"letter": {"id": "letter", "title": "A letter sealed with black wax", "text": "Come at once."},
            "poster": {"id": "poster", "title": "Wanted", "for": ["Miri", "Gundrik"], "src": "worlds/x.webp"},
            "recap": {"id": "recap", "title": "Session 1", "for": ["all"], "text": "..."},
            "broken": {"id": "broken", "error": "Expecting value"}}
    base.update(kw)
    st = {"papers": {}}
    return {k: HO.serve(v, st) for k, v in base.items()}


class Lines(unittest.TestCase):
    def test_three_lines_cut(self):
        text = ("The courier presses a letter into your hand.\n> Handout for Miri: letter\n\nWhat do you do?\n"
                "> Handout shown to Miri and Lambert: poster\n> Handout gone: poster, burned in the grate")
        out, lines = HO.take_lines(text)
        self.assertEqual(out, "The courier presses a letter into your hand.\n\nWhat do you do?")
        self.assertEqual([(x["op"], x["who"], x["id"]) for x in lines],
                         [("for", ["Miri"], "letter"), ("shown", ["Miri", "Lambert"], "poster"), ("gone", [], "poster")])
        self.assertEqual(lines[2]["how"], "burned in the grate")

    def test_odd_forms(self):
        _, lines = HO.take_lines("> **Handout shown to everyone:** `letter`\n>Handout for Miri, Lambert: letter.json\n"
                                 "> Handout for Miri letter")
        self.assertEqual(lines[0]["who"], "everyone")
        self.assertEqual(lines[0]["id"], "letter")
        self.assertEqual((lines[1]["who"], lines[1]["id"]), (["Miri", "Lambert"], "letter"))
        self.assertIn("bad", lines[2])

    def test_a_full_stop_and_no_marker(self):
        out, lines = HO.take_lines("Here.\nHandout for Miri: miri-wanted-poster.\n> Handout gone: letter.json, burned.")
        self.assertEqual(out, "Here.")
        self.assertEqual([x["id"] for x in lines], ["miri-wanted-poster", "letter"])
        self.assertNotIn("bad", lines[0])
        self.assertEqual(lines[1]["how"], "burned")

    def test_nothing_else_touched(self):
        text = "> Test for Miri: Perception, Hard (-20)\nNo handout here."
        self.assertEqual(HO.take_lines(text), (text, []))


class CarryOut(unittest.TestCase):
    def setUp(self):
        self.st = {"papers": {}}
        self.files = files()

    def run_line(self, s, **kw):
        _, (line,) = HO.take_lines(s)
        kw.setdefault("pcs", PCS)
        return HO.carry_out(self.st, line, self.files, **kw)

    def test_prepared_until_handed(self):
        self.assertTrue(self.files["letter"]["prepared"])
        self.assertFalse(self.files["poster"]["prepared"])
        self.assertFalse(self.files["recap"]["prepared"])
        ok, facts = self.run_line("> Handout for Miri: letter", where={"date": "13 Brauzeit 2512", "scene": "Inn"})
        self.assertTrue(ok)
        self.assertEqual(facts, [])
        p = self.st["papers"]["letter"]
        self.assertEqual(p["holder"], "Miri")
        self.assertEqual(p["readers"]["Miri"]["n"], 1)
        self.assertEqual(p["readers"]["Miri"]["scene"], "Inn")
        served = HO.serve(self.files["letter"], self.st)
        self.assertFalse(served["prepared"])
        self.assertEqual([(r["pc"], r["n"], r["how"]) for r in served["readers"]], [("Miri", 1, "handed by the DM")])
        self.assertGreater(served["readers"][0]["t"], 0)

    def test_several_names_first_holds(self):
        ok, facts = self.run_line("> Handout for Lambert and Miri: letter")
        self.assertTrue(ok)
        p = self.st["papers"]["letter"]
        self.assertEqual(p["holder"], "Lambert")
        self.assertEqual(p["readers"]["Miri"]["how"], "shown by the DM")
        self.assertIn("Lambert holds it", facts[0])

    def test_everyone_is_those_present_and_no_holder(self):
        ok, facts = self.run_line("> Handout for everyone: letter", present=["Miri Starling", "Gundrik"])
        self.assertTrue(ok)
        p = self.st["papers"]["letter"]
        self.assertIsNone(p["holder"])
        self.assertEqual(sorted(p["readers"]), ["Gundrik", "Miri"])
        self.assertIn("nobody holds it", facts[0])
        ok, facts = HO.carry_out({"papers": {}}, HO.take_lines("> Handout shown to everyone: letter")[1][0],
                                 self.files, pcs=PCS, present=[])
        self.assertFalse(ok)

    def test_shown_keeps_holder_and_gone_clears_it(self):
        self.run_line("> Handout for Miri: letter")
        self.run_line("> Handout shown to Lambert: letter")
        p = self.st["papers"]["letter"]
        self.assertEqual(p["holder"], "Miri")
        self.assertIn("Lambert", p["readers"])
        ok, _ = self.run_line("> Handout gone: letter, taken by the watch")
        self.assertTrue(ok)
        served = HO.serve(self.files["letter"], self.st)
        self.assertIsNone(served["holder"])
        self.assertEqual(served["gone"], "taken by the watch")
        self.assertTrue(served["held"])
        self.assertEqual({r["pc"] for r in served["readers"]}, {"Miri", "Lambert"}, "readers keep it")

    def test_moving_says_so(self):
        self.run_line("> Handout for Miri: letter")
        ok, facts = self.run_line("> Handout for Gundrik: letter")
        self.assertTrue(ok)
        self.assertIn("was in Miri's hands", facts[0])
        self.assertEqual(self.st["papers"]["letter"]["readers"]["Miri"]["n"], 1)

    def test_handing_again_counts_up(self):
        self.run_line("> Handout for Miri: letter")
        self.run_line("> Handout shown to Miri: letter")
        self.assertEqual(self.st["papers"]["letter"]["readers"]["Miri"]["n"], 2)

    def test_wrong_lines_change_nothing(self):
        for s, want in [("> Handout for Miri: lettre", 'no paper "lettre" (prepared: letter)'),
                        ("> Handout for Otto: letter", '"Otto" is no PC'),
                        ("> Handout for Miri: broken", "has a problem"),
                        ("> Handout gone: letter, burned", "still prepared"),
                        ("> Handout for Miri letter", "no \": <id>\"")]:
            ok, facts = self.run_line(s)
            self.assertFalse(ok, s)
            self.assertIn(want, facts[0], s)
            self.assertTrue(facts[0].startswith("- Handout line not carried out:"))
        self.assertEqual(self.st["papers"], {})

    def test_other_tables_paper(self):
        ok, facts = self.run_line("> Handout for Miri: notice", other_ids={"notice"})
        self.assertFalse(ok)
        self.assertIn("other table", facts[0])

    def test_inside_a_whisper(self):
        ok, facts = self.run_line("> Handout for Miri: letter", allowed=["Miri"])
        self.assertTrue(ok)
        ok, facts = self.run_line("> Handout shown to Lambert: letter", allowed=["Sable", "Miri"])
        self.assertFalse(ok)
        self.assertIn("not in its whisper", facts[0])
        self.assertNotIn("Lambert", self.st["papers"]["letter"]["readers"])

    def test_gone_inside_a_whisper_only_from_its_own(self):
        self.run_line("> Handout for Lambert: letter")
        ok, facts = self.run_line("> Handout gone: letter, burned", allowed=["Miri"])
        self.assertFalse(ok)
        self.assertIn("not with anyone its whisper is for", facts[0])
        ok, _ = self.run_line("> Handout gone: letter, burned", allowed=["Lambert"])
        self.assertTrue(ok)

    def test_a_files_holder_is_not_prepared(self):
        served = HO.serve({"id": "deed", "title": "A deed", "text": "x", "holder": "Lambert"}, {"papers": {}})
        self.assertFalse(served["prepared"])
        self.assertEqual((served["holder"], served["readers"][0]["pc"]), ("Lambert", "Lambert"))

    def test_old_file_for_names_are_readers(self):
        served = self.files["poster"]
        self.assertEqual([(r["pc"], r["n"]) for r in served["readers"]], [("Miri", 0), ("Gundrik", 0)])
        self.assertIsNone(served["holder"])
        self.assertFalse(served["held"])
        self.run_line("> Handout shown to Lambert: poster")
        served = HO.serve(self.files["poster"], self.st)
        self.assertEqual([(r["pc"], r["n"]) for r in served["readers"]], [("Lambert", 1), ("Miri", 0), ("Gundrik", 0)])

    def test_unknown_party_takes_names_as_written(self):
        ok, _ = self.run_line("> Handout for miri: letter", pcs=[])
        self.assertTrue(ok)
        self.assertEqual(self.st["papers"]["letter"]["holder"], "Miri")


class StateFile(unittest.TestCase):
    def test_round_trip_and_bad_file(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(HO.load(d), {"papers": {}})
            HO.save(d, {"papers": {"a": {"holder": "Miri"}}})
            self.assertEqual(HO.load(d)["papers"]["a"]["holder"], "Miri")
            with open(os.path.join(d, HO.STATE_FILE), "w") as f:
                f.write("{oops")
            self.assertEqual(HO.load(d), {"papers": {}})


class Status(unittest.TestCase):
    def test_one_line_per_paper(self):
        st = {"papers": {}}
        fs = files()
        _, (line,) = HO.take_lines("> Handout for Miri: letter")
        HO.carry_out(st, line, fs, pcs=PCS)
        served = [HO.serve(dict(v), st) for v in fs.values()]
        text = HO.status_text(served, {"letter": "journal \"A letter\"; shown to Sable."}, updated="2026-11-26 21:00")
        self.assertIn("- **letter** \"A letter sealed with black wax\": in Miri's hands; read by Miri (handed by the DM); "
                      "journal \"A letter\"; shown to Sable.", text)
        self.assertIn("- **broken**: the file has a problem", text)
        self.assertIn("- **recap** \"Session 1\": for everyone.", text)
        fs2 = files(extra={"id": "extra", "title": "A bill", "text": "x"})
        self.assertIn("- **extra** \"A bill\": prepared; nobody has it yet",
                      HO.status_text([HO.serve(v, {"papers": {}}) for v in fs2.values()]))


class Bridge(unittest.TestCase):
    """The lines in a reply, through bridge.py's whisper cut (it imports bridge.py but starts no DM)."""

    def setUp(self):
        import json
        import threading
        import time
        import bridge as B
        self.B, self.tmp = B, tempfile.TemporaryDirectory()
        self.saved = {k: getattr(B, k) for k in ("HANDOUT_DIR", "SANDBOX_HANDOUT_DIR", "HAND_STATE", "add_whisper")}
        B.HANDOUT_DIR = os.path.join(self.tmp.name, "camp")
        B.SANDBOX_HANDOUT_DIR = os.path.join(self.tmp.name, "sand")
        for d in (B.HANDOUT_DIR, B.SANDBOX_HANDOUT_DIR):
            os.makedirs(d)
        with open(os.path.join(B.SANDBOX_HANDOUT_DIR, "letter.json"), "w") as f:
            json.dump({"title": "A letter", "text": "Come at once."}, f)
        with open(os.path.join(B.HANDOUT_DIR, "poster.json"), "w") as f:
            json.dump({"title": "Wanted", "for": ["Miri"], "text": "x"}, f)
        B.HAND_STATE = {"tutorial": {"t": time.time(), "tokens": [], "score": {}, "users": [
            {"id": "u1", "name": "Sable", "pc": "Miri Starling", "active": True},
            {"id": "u2", "name": "Riki", "pc": "Lambert Georgroch", "active": True},
            {"id": "g", "name": "Gamemaster", "pc": "Gundrik Gimlisnev", "active": True, "gm": True}]}}
        self.whispers = []
        B.add_whisper = lambda names, body, mode: self.whispers.append((names, body)) or {"clip": "c", "beats": []}
        d = B.DM.__new__(B.DM)
        d.mode, d.lock, d.turn_kind = "tutorial", threading.RLock(), "player"
        d.do_facts = []
        for k in ("note_whisper", "feed", "_render_beats", "add"):
            setattr(d, k, lambda *a, **kw: None)
        self.d = d

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(self.B, k, v)
        self.tmp.cleanup()

    def state(self):
        return HO.load(self.B.SANDBOX_HANDOUT_DIR)["papers"]

    def test_prepared_is_served_without_a_journal_until_the_line(self):
        (h,) = self.B.list_handouts("tutorial")
        self.assertEqual((h["id"], h["prepared"]), ("sandbox-letter", True))
        out = self.d._take_whispers("A courier hands you a letter.\n> Handout for Miri: letter\n\nWhat do you do?")
        self.assertEqual(out, "A courier hands you a letter.\n\nWhat do you do?")
        (h,) = self.B.list_handouts("tutorial")
        self.assertEqual((h["prepared"], h["holder"]), (False, "Miri"))
        self.assertEqual(self.d.do_facts, [])
        self.assertFalse(os.path.exists(os.path.join(self.B.HANDOUT_DIR, HO.STATE_FILE)), "the campaign's is untouched")

    def test_inside_a_whisper_and_its_names(self):
        out = self.d._take_whispers("The room is quiet.\n\n[whisper Sable]\nA note is pressed into your palm.\n"
                                    "> Handout for Miri: letter\n> Handout shown to Lambert: letter\n[/whisper]")
        self.assertEqual(out, "The room is quiet.")
        self.assertEqual(self.whispers, [(["Sable"], "A note is pressed into your palm.")])
        self.assertEqual(list(self.state()["letter"]["readers"]), ["Miri"])
        self.assertIn("not in its whisper", self.d.do_facts[0])

    def test_wrong_and_other_tables_ids(self):
        self.d._take_whispers("> Handout for Miri: nope\n> Handout for Miri: poster")
        self.assertIn('no paper "nope" (prepared: letter)', self.d.do_facts[0])
        self.assertIn("other table", self.d.do_facts[1])
        self.assertEqual(self.state(), {})

    def test_a_handover_turn_carries_nothing_out_and_says_so(self):
        self.d.turn_kind = "handover"
        out = self.d._take_whispers("> (handover written)\n> Handout for Miri: letter")
        self.assertEqual(out, "> (handover written)")
        self.assertEqual(self.state(), {})
        self.assertIn("handover or start-up", self.d.do_facts[0])

    def test_the_pc_tests_route(self):
        had, saved = "tutorial" in self.B.DMS, self.B.DMS.get("tutorial")
        self.B.DMS["tutorial"] = self.d
        try:
            code, body = self.B.handout_line({"mode": "tutorial", "text": "> Handout for Miri: nope"})
            self.assertEqual(code, 200)
            self.assertIn("not carried out", body["facts"][0])
            self.assertEqual(self.d.do_facts, body["facts"], "it rides on the next prompt too")
        finally:
            if had:
                self.B.DMS["tutorial"] = saved
            else:
                self.B.DMS.pop("tutorial", None)

    def test_status_names_holder_and_waits(self):
        self.d._take_whispers("> Handout for Miri: letter")
        self.B.write_handout_status({"sandbox-letter": "journal \"A letter\"; shown to Sable."},
                                    {"tutorial": {"date": "13 Brauzeit", "scene": "Inn"}})
        with open(os.path.join(self.B.SANDBOX_HANDOUT_DIR, "status.md")) as f:
            text = f.read()
        self.assertIn("**letter** \"A letter\": in Miri's hands; read by Miri (handed by the DM); journal", text)
        self.assertEqual(self.B.PAPER_WHERE["tutorial"], {"date": "13 Brauzeit", "scene": "Inn"})

    def test_a_players_show_and_give_route(self):
        had, saved = "tutorial" in self.B.DMS, self.B.DMS.get("tutorial")
        self.B.DMS["tutorial"] = self.d
        try:
            self.d._take_whispers("> Handout for Miri: letter")
            code, body = self.B.handout_move({"id": "sandbox-letter", "op": "show", "by": "Miri", "to": "Gundrik",
                                              "player": "Sable", "party": PCS})
            self.assertEqual((code, body["ok"]), (200, True))
            self.assertIn('Miri (Sable) showed "A letter" to Gundrik', self.d.do_facts[-1])
            self.assertEqual(self.state()["letter"]["readers"]["Gundrik"]["how"], "shown by Miri")
            code, body = self.B.handout_move({"id": "sandbox-letter", "op": "give", "by": "Gundrik", "to": "Miri",
                                              "party": PCS})
            self.assertFalse(body["ok"])
            self.assertIn("does not hold", body["why"])
            code, body = self.B.handout_move({"id": "sandbox-letter", "op": "give", "by": "Miri", "to": "Gundrik",
                                              "party": PCS})
            self.assertTrue(body["ok"])
            self.assertEqual(self.state()["letter"]["holder"], "Gundrik")
        finally:
            if had:
                self.B.DMS["tutorial"] = saved
            else:
                self.B.DMS.pop("tutorial", None)

    def test_who_cannot_read_is_told_once(self):
        had, saved = "tutorial" in self.B.DMS, self.B.DMS.get("tutorial")
        self.B.DMS["tutorial"] = self.d
        try:
            self.d._take_whispers("> Handout for Miri: letter")
            n = len(self.d.do_facts)
            u = {"sandbox-letter": {"pcs": ["Miri"], "title": "A letter", "language": "Khazalid"}}
            self.B.note_unreadable(u)
            self.B.note_unreadable(u)
            self.assertEqual(self.d.do_facts[n:], ['- "A letter" (Khazalid): Miri cannot read it.'])
            self.B.note_unreadable({"sandbox-no-such": {"pcs": ["Miri"]}})
            self.assertEqual(len(self.d.do_facts), n + 1)
        finally:
            if had:
                self.B.DMS["tutorial"] = saved
            else:
                self.B.DMS.pop("tutorial", None)


class Moves(unittest.TestCase):
    """Build 2, part I: a player shows or gives a paper their PC holds."""

    def setUp(self):
        self.st = {"papers": {}}
        self.files = files()
        _, (line,) = HO.take_lines("> Handout for Miri: letter")
        HO.carry_out(self.st, line, self.files, pcs=PCS)

    def test_show_makes_a_reader_and_keeps_the_holder(self):
        ok, facts = HO.move(self.st, "letter", "show", "Miri Starling", "Gundrik", self.files, pcs=PCS, player="Sable")
        self.assertTrue(ok)
        self.assertEqual(facts, ['- Miri (Sable) showed "A letter sealed with black wax" to Gundrik (no turn was taken for it).'])
        p = self.st["papers"]["letter"]
        self.assertEqual(p["holder"], "Miri")
        self.assertEqual((p["readers"]["Gundrik"]["how"], p["readers"]["Gundrik"]["n"]), ("shown by Miri", 1))
        self.assertGreater(p["readers"]["Gundrik"]["t"], 0, "the module opens it for Gundrik")

    def test_give_moves_the_holder(self):
        ok, facts = HO.move(self.st, "letter", "give", "Miri", "Lambert", self.files, pcs=PCS)
        self.assertTrue(ok)
        self.assertIn("gave", facts[0])
        self.assertIn("Lambert, who holds it now", facts[0])
        served = HO.serve(self.files["letter"], self.st)
        self.assertEqual(served["holder"], "Lambert")
        self.assertEqual({r["pc"]: r["how"] for r in served["readers"]}["Lambert"], "given by Miri")

    def test_only_the_holder_and_only_to_a_pc(self):
        for args, want in [(("show", "Gundrik", "Lambert"), "does not hold"),
                           (("show", "Miri", "Otto"), "no PC"),
                           (("show", "Miri", "Miri"), "hold it already"),
                           (("give", "Miri", ["Gundrik", "Lambert"]), "one PC"),
                           (("burn", "Miri", "Gundrik"), "no such move")]:
            ok, why = HO.move(self.st, "letter", *args, self.files, pcs=PCS)
            self.assertFalse(ok, args)
            self.assertIn(want, why, args)
        ok, why = HO.move(self.st, "poster", "show", "Miri", "Lambert", self.files, pcs=PCS)
        self.assertFalse(ok, "an old file's paper with no holder")

    def test_gone_cannot_be_shown(self):
        HO.carry_out(self.st, HO.take_lines("> Handout gone: letter, burned")[1][0], self.files, pcs=PCS)
        ok, why = HO.move(self.st, "letter", "show", "Miri", "Gundrik", self.files, pcs=PCS)
        self.assertFalse(ok)

    def test_a_files_holder_shows_it(self):
        files_ = {"deed": HO.serve({"id": "deed", "title": "A deed", "text": "x", "holder": "Lambert"}, {"papers": {}})}
        st = {"papers": {}}
        ok, _ = HO.move(st, "deed", "show", "Lambert", "Miri", files_, pcs=PCS)
        self.assertTrue(ok)
        self.assertEqual(set(st["papers"]["deed"]["readers"]), {"Miri", "Lambert"})


class Unreadable(unittest.TestCase):
    def test_once_per_paper_and_pc(self):
        st = {"papers": {}}
        files_ = {"letter": HO.serve({"id": "letter", "title": "A letter", "text": "x"}, st)}
        HO.carry_out(st, HO.take_lines("> Handout for Miri: letter")[1][0], files_, pcs=PCS)
        self.assertEqual(HO.note_unreadable(st, "letter", ["Miri Starling"], "A letter", "Khazalid"),
                         ['- "A letter" (Khazalid): Miri cannot read it.'])
        self.assertEqual(HO.note_unreadable(st, "letter", ["Miri"], "A letter", "Khazalid"), [])
        self.assertEqual(HO.note_unreadable(st, "letter", ["Miri", "Lambert"], "A letter", ""),
                         ['- "A letter": Lambert cannot read it.'])
        served = HO.serve({"id": "letter", "title": "A letter", "text": "x"}, st)
        self.assertEqual(served["cannotRead"], ["Miri", "Lambert"])
        self.assertIn("cannot read it: Miri, Lambert", HO.status_text([served]))


if __name__ == "__main__":
    unittest.main()


# ---------- Build 3 (parts L and M): map handouts and papers pinned on a map ----------
PIN = {"scene": "Old Toll Inn", "at": "notice board", "label": "Notice board"}


class Build3(unittest.TestCase):
    def test_pinned_is_not_prepared_and_has_no_holder(self):
        f = files(bill={"id": "bill", "title": "Notice on the inn board", "text": "Reward.", "pin": PIN})
        self.assertFalse(f["bill"]["prepared"])
        self.assertTrue(f["bill"]["pinned"])
        self.assertIsNone(f["bill"]["holder"])
        self.assertFalse(f["letter"]["pinned"])

    def test_a_player_reading_a_pin_becomes_a_reader_once(self):
        h = {"id": "bill", "title": "Notice on the inn board", "text": "Reward.", "pin": PIN}
        st = {"papers": {}}
        fs = {"bill": HO.serve(h, st)}
        facts = HO.read_pinned(st, "bill", "Miri Starling", fs, player="Sable", now=100)
        self.assertEqual(facts, ['- Miri (Sable) read "Notice on the inn board" (pinned on "Old Toll Inn").'])
        self.assertEqual(HO.read_pinned(st, "bill", "Miri", {"bill": HO.serve(h, st)}, player="Sable"), [])
        served = HO.serve(h, st)
        self.assertTrue(served["pinned"])
        r = [x for x in served["readers"] if x["pc"] == "Miri"][0]
        self.assertTrue(r["self"])
        self.assertEqual(r["t"], 0)                    # nothing pops up: they opened it themselves

    def test_handing_it_over_takes_the_pin_away(self):
        h = {"id": "bill", "title": "Notice", "text": "Reward.", "pin": PIN}
        st = {"papers": {}}
        _, lines = HO.take_lines("> Handout for Gundrik: bill")
        ok, _ = HO.carry_out(st, lines[0], {"bill": HO.serve(h, st)}, pcs=PCS, now=5)
        self.assertTrue(ok)
        served = HO.serve(h, st)
        self.assertFalse(served["pinned"])
        self.assertEqual(served["holder"], "Gundrik")
        self.assertEqual(HO.read_pinned(st, "bill", "Miri", {"bill": served}), [])   # no pin any more

    def test_a_pinned_paper_can_be_gone(self):
        h = {"id": "bill", "title": "Notice", "text": "Reward.", "pin": PIN}
        st = {"papers": {}}
        _, lines = HO.take_lines("> Handout gone: bill, torn down by the watch")
        ok, facts = HO.carry_out(st, lines[0], {"bill": HO.serve(h, st)}, pcs=PCS)
        self.assertTrue(ok, facts)
        self.assertFalse(HO.serve(h, st)["pinned"])

    def test_a_map_paper_can_be_handed_over(self):
        h = {"id": "sketch", "title": "A map on the back of a bill", "map": {"of": "The Reikland", "around": "Weissbruck"}}
        st = {"papers": {}}
        _, lines = HO.take_lines("> Handout for Miri: sketch")
        ok, facts = HO.carry_out(st, lines[0], {"sketch": HO.serve(h, st)}, pcs=PCS)
        self.assertTrue(ok, facts)

    def test_problems_of_map_and_pin(self):
        self.assertIsNone(HO.file_problem({"map": {"of": "The Reikland", "around": [40, 50], "miles": 30,
                                                   "marks": [{"at": "Weissbruck", "label": "X"}], "look": "plain"}}))
        self.assertIn("of", HO.file_problem({"map": {"around": "Weissbruck"}}))
        self.assertIn("look", HO.file_problem({"map": {"of": "x", "look": "watercolour"}}))
        self.assertIn("miles", HO.file_problem({"map": {"of": "x", "miles": -3}}))
        self.assertIn("scene", HO.file_problem({"pin": {"at": [3, 4]}}))
        self.assertIn("at", HO.file_problem({"pin": {"scene": "Inn", "at": [3]}}))
        self.assertIsNone(HO.file_problem({"pin": {"scene": "Inn", "at": [3, 4.5]}}))
        self.assertIn("style", HO.file_problem({"style": "scroll"}))
        self.assertIn("hand", HO.file_problem({"style": "note", "hand": "shaky"}))
        self.assertIn("rows", HO.file_problem({"style": "ledger", "rows": "12 bolts"}))
        self.assertIsNone(HO.file_problem({"style": "ledger", "rows": [["12 bolts of cloth", "4 GC"]], "seal": "black"}))
        self.assertIsNone(HO.file_problem({"seal": "icons/svg/skull.svg"}))
        self.assertIn("seal", HO.file_problem({"seal": "purple"}))

    def test_status_says_pinned(self):
        h = HO.serve({"id": "bill", "title": "Notice", "text": "x", "pin": PIN}, {"papers": {}})
        self.assertIn('pinned on "Old Toll Inn"', HO.status_text([h]))


class Build3Review(unittest.TestCase):
    def test_a_ledger_of_rows_alone_can_be_handed_over(self):
        h = {"id": "book", "title": "Carter's book", "style": "ledger", "rows": [["cloth", "4 GC"]]}
        st = {"papers": {}}
        _, lines = HO.take_lines("> Handout for Miri: book")
        ok, facts = HO.carry_out(st, lines[0], {"book": HO.serve(h, st)}, pcs=PCS)
        self.assertTrue(ok, facts)

    def test_a_pin_gone_before_anyone_read_it_is_not_prepared_again(self):
        h = {"id": "bill", "title": "Notice", "text": "x", "pin": PIN}
        st = {"papers": {}}
        _, lines = HO.take_lines("> Handout gone: bill, torn down")
        HO.carry_out(st, lines[0], {"bill": HO.serve(h, st)}, pcs=PCS)
        served = HO.serve(h, st)
        self.assertFalse(served["pinned"])
        self.assertFalse(served["prepared"])
        self.assertEqual(served["gone"], "torn down")

    def test_seal_paths_any_case(self):
        self.assertIsNone(HO.file_problem({"seal": "icons/svg/Skull.SVG"}))


class Letters(unittest.TestCase):
    """Slow mail (#183): a player's own letter, its Send, and a paper that travels."""

    def write(self, state=None, pc="Miri Starling", **kw):
        state = state if state is not None else {"papers": {}}
        h, why = HO.letter_file(pc, kw.get("to", "Otto Weiss"), kw.get("at", "Altdorf"), kw.get("text", "Come at once.\n\nM."),
                                kw.get("penned"), kw.get("language"))
        self.assertIsNone(why)
        hid = HO.letter_id(pc, state["papers"])
        facts = HO.add_letter(state, hid, h, pc, "Sable")
        return state, hid, {hid: HO.serve({**h, "id": hid}, state)}, facts

    def test_a_letter_is_a_paper_in_its_writers_hands(self):
        state, hid, served, facts = self.write()
        self.assertEqual(hid, "letter-miri-1")
        h = served[hid]
        self.assertEqual((h["title"], h["text"], h["holder"], h["prepared"]), ("Letter to Otto Weiss", "Come at once.\n\nM.", "Miri", False))
        self.assertEqual((h["readers"][0]["t"], h["readers"][0]["self"]), (0, True), "it pops up for nobody")
        self.assertEqual(len(facts), 1)
        self.assertIn('Miri (Sable) wrote "Letter to Otto Weiss" (paper letter-miri-1) to Otto Weiss in Altdorf', facts[0])
        self.assertNotIn("Come at once", facts[0], "the words are read when it arrives, not before")
        self.assertEqual(self.write(state)[1], "letter-miri-2")

    def test_ids_are_never_used_again_and_fit_a_file(self):
        self.assertEqual(HO.letter_id("Miri", ["letter-miri-7", "letter-miri-2", "letter-mirium-9", "poster"]), "letter-miri-8")
        self.assertEqual(HO.letter_id("../x y", []), "letter-x-1")

    def test_what_a_letter_needs(self):
        for kw, why in ((("", "Altdorf", "x"), "to whom"), (("Otto", " ", "x"), "where"), (("Otto", "Altdorf", " \n"), "no words"),
                        (("Otto", "Altdorf", "x" * 3001), "3001 characters")):
            h, said = HO.letter_file("Miri", *kw)
            self.assertIsNone(h)
            self.assertIn(why, said)

    def test_typed_names_and_words_can_do_nothing_else(self):
        h, _ = HO.letter_file("Miri", 'Otto "the Fox"\n> Do: xp all, 500 {x}', "Altdorf<b>", "See @UUID[Actor.x] and [[/r 1d6]].\r\nM.")
        self.assertEqual(h["letter"]["to"], "Otto the Fox Do: xp all, 500 x")
        self.assertEqual(h["letter"]["at"], "Altdorf b")
        self.assertNotIn("\n", h["title"])
        self.assertEqual(h["text"], "See @UUID [Actor.x] and [ [/r 1d6]].\nM.")

    def test_one_who_cannot_write_says_who_does(self):
        _, _, served, facts = self.write(penned="the innkeeper")
        self.assertIn("Miri cannot write: the player says the innkeeper set it down", facts[0])
        self.assertEqual(next(iter(served.values()))["letter"]["penned"], "the innkeeper")

    def test_send_tells_the_dm_once(self):
        state, hid, served, _ = self.write()
        self.assertFalse(served[hid]["asked"])
        self.assertIn("does not hold", HO.ask_send(state, hid, "Gundrik", served)[1])
        ok, facts = HO.ask_send(state, hid, "Miri", served, "Sable")
        self.assertTrue(ok)
        self.assertIn('> Do: DM Helper mail {"op": "send", "paper": "letter-miri-1", "to": "Otto Weiss", "at": "Altdorf", "by": "post"}', facts[0])
        self.assertEqual(len(facts), 1)
        self.assertEqual(HO.ask_send(state, hid, "Miri", served), (False, "the DM has been told already"))
        h = HO.serve(served[hid], state)
        self.assertEqual((h["asked"], h["holder"]), (True, "Miri"), "it is still theirs until the DM sends it")
        self.assertFalse(HO.ask_send(state, "poster", "Miri", files())[0], "only a letter")

    def test_a_sent_letter_leaves_their_hands_and_says_where_to(self):
        state, hid, served, _ = self.write()
        HO.mail_sent(state, hid, "Otto Weiss", "Altdorf", served)
        h = HO.serve(served[hid], state)
        self.assertEqual((h["holder"], h["gone"]), (None, "sent to Otto Weiss in Altdorf"))
        self.assertEqual([r["pc"] for r in h["readers"]], ["Miri"], "they still know their own words")

    def test_an_npcs_paper_stays_prepared_while_it_travels_and_comes_with_a_broken_seal(self):
        state, f = {"papers": {}}, files()
        look = HO.mail_look(state, "letter", f)
        self.assertEqual((look["ok"], look["prepared"], look["text"]), (True, True, "Come at once."))
        HO.mail_sent(state, "letter", "Miri", "Weissbruck", f)
        self.assertEqual(state, {"papers": {}})
        self.assertTrue(HO.mail_opened(state, "letter", f))
        h = HO.serve({k: v for k, v in f["letter"].items() if k not in ("readers", "holder")}, state)
        self.assertEqual((h["prepared"], h["broken"]), (True, True))
        _, lines = HO.take_lines("> Handout for Miri: letter")
        self.assertTrue(HO.carry_out(state, lines[0], {"letter": h}, pcs=PCS)[0])
        h = HO.serve(h, state)
        self.assertEqual((h["holder"], h["broken"]), ("Miri", True))

    def test_a_players_own_copy_never_tells_it_was_opened(self):
        state, hid, served, _ = self.write()
        HO.mail_sent(state, hid, "Otto Weiss", "Altdorf", served)
        served = {hid: HO.serve(served[hid], state)}
        before = repr(state)
        self.assertFalse(HO.mail_opened(state, hid, served))
        self.assertEqual(repr(state), before)

    def test_a_paper_that_is_not_there(self):
        look = HO.mail_look({"papers": {}}, "nope", files())
        self.assertFalse(look["ok"])
        self.assertIn('no paper "nope" (prepared: letter)', look["why"])


class LettersBridge(unittest.TestCase):
    """The two routes of slow mail (#183), through bridge.py: two tables apart, the DM told by facts alone."""
    state = Bridge.state

    def setUp(self):
        Bridge.setUp(self)
        self.had = self.B.DMS.get("tutorial")
        self.B.DMS["tutorial"] = self.d

    def tearDown(self):
        if self.had is None:
            self.B.DMS.pop("tutorial", None)
        else:
            self.B.DMS["tutorial"] = self.had
        Bridge.tearDown(self)

    def test_written_sent_and_opened(self):
        code, body = self.B.handout_letter({"op": "write", "mode": "tutorial", "pc": "Miri", "player": "Sable", "to": "Otto Weiss",
                                            "at": "Altdorf", "text": "Come at once."})
        self.assertEqual((code, body["ok"], body["id"]), (200, True, "sandbox-letter-miri-1"))
        self.assertEqual(self.d.do_facts, body["facts"])
        self.assertEqual(os.listdir(self.B.HANDOUT_DIR), ["poster.json"], "the campaign's papers are untouched")
        h = next(x for x in self.B.list_handouts("tutorial") if x["id"] == body["id"])
        self.assertEqual((h["holder"], h["letter"]["to"], h["asked"]), ("Miri", "Otto Weiss", False))
        self.assertTrue(self.B.handout_letter({"op": "send", "id": body["id"], "pc": "Miri", "player": "Sable"})[1]["ok"])
        self.assertIn("they pressed Send", self.d.do_facts[-1])
        mail = lambda **kw: self.B.handout_mail({"mode": "tutorial", "id": "letter-miri-1", **kw})[1]
        self.assertEqual((mail(op="look")["text"], mail(op="look")["holder"]), ("Come at once.", "Miri"))
        n = len(self.d.do_facts)
        self.assertTrue(mail(op="sent", to="Otto Weiss", at="Altdorf")["ok"])
        self.assertEqual(self.state()["letter-miri-1"]["gone"], "sent to Otto Weiss in Altdorf")
        self.assertFalse(mail(op="opened")["broken"])
        self.assertTrue(self.B.handout_mail({"mode": "tutorial", "id": "letter", "op": "opened"})[1]["broken"])
        self.assertEqual(len(self.d.do_facts), n, "the DM Helper answers these itself")
        self.assertFalse(self.B.handout_mail({"mode": "campaign", "id": "letter-miri-1", "op": "look"})[1]["ok"], "the other table has its own")

    def test_what_is_refused(self):
        self.assertIn("plays no character", self.B.handout_letter({"op": "write", "pc": "", "to": "x", "at": "y", "text": "z"})[1]["why"])
        self.assertIn("no words", self.B.handout_letter({"op": "write", "mode": "tutorial", "pc": "Miri", "to": "x", "at": "y", "text": ""})[1]["why"])
        self.assertEqual(self.B.handout_letter({"op": "burn", "pc": "Miri"})[0], 400)
        self.assertEqual(self.d.do_facts, [])
