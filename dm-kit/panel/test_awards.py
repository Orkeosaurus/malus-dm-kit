"""XP by the book (issue #97, brief project-files/briefs/xp-by-the-book.md): awards.py and the bridge's gate.
python3 -m unittest discover -s dm-kit/panel -p "test_awards.py"   (no Foundry, no Claude)"""
import json, os, shutil, sys, tempfile, time, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import awards as AW  # noqa: E402
import do_lines as DL  # noqa: E402
import bridge  # noqa: E402
from test_do_lines import BridgeBase, ok_all, until  # noqa: E402
from test_owners import LOGINS  # noqa: E402


def held(body):
    return DL.parse("> Do: " + body, {})


class TestDoLines(unittest.TestCase):
    def test_sheet_takes_an_optional_reason(self):
        p = held("sheet Miri, fate +1, the campaign's end")
        self.assertEqual(p["args"], {"actor": "Miri", "field": "fate", "by": 1, "reason": "the campaign's end"})
        self.assertEqual(held("sheet Miri, fate -1")["args"], {"actor": "Miri", "field": "fate", "by": -1})
        self.assertEqual(held("sheet Miri, fate 3")["args"], {"actor": "Miri", "field": "fate", "value": 3})
        self.assertIn("error", held("sheet Miri, wounds +1, why"))

    def test_held_is_not_a_failure(self):
        self.assertEqual(DL.outcome(AW.HELD), "held")
        self.assertFalse(DL.fixable([]))

    def test_the_gates_in_the_config(self):
        d = tempfile.mkdtemp()
        try:
            p = os.path.join(d, "c.json")
            with open(p, "w") as f:
                json.dump({"awards": "NOW", "sandbox_awards": "maybe"}, f)
            c = DL.load_config(p)
            self.assertEqual((c["awards"], c["sandbox_awards"]), ("now", "now"))
            self.assertEqual(AW.gate(DL.DEFAULTS, "campaign"), "ask")
            self.assertEqual(AW.gate(DL.DEFAULTS, "tutorial"), "now")
        finally:
            shutil.rmtree(d)

    def test_ambitions_is_a_look_up(self):
        self.assertTrue(DL.parse('> Do: DM Helper ambitions {}', {"macros": {"DM Helper": {"ambitions": {}}}})["refused"])


class TestWhatIsHeld(unittest.TestCase):
    def test_xp_and_a_fate_or_resilience_rise(self):
        self.assertEqual(AW.hold_kind(held("xp Miri, +100, the session, good")), "xp")
        self.assertEqual(AW.hold_kind(held("sheet Miri, fate +1, the end")), "fate")
        self.assertEqual(AW.hold_kind(held("sheet Miri, resilience +1")), "resilience")
        for body in ("sheet Miri, fate -1", "sheet Miri, fate 3", "sheet Miri, fortune +1", "hide Bandit"):
            self.assertIsNone(AW.hold_kind(held(body)), body)
        self.assertEqual(AW.row_of(held("xp Miri, +50, short-term Ambition")), ("Miri", "xp", 50, "short-term Ambition"))

    def test_line_for_and_amounts(self):
        r = {"pc": "Miri", "kind": "xp", "amount": 100, "reason": "the session, good"}
        self.assertEqual(AW.line_for(r, 75), "> Do: xp Miri, +75, the session, good")
        self.assertEqual(AW.line_for({"pc": "Lambert", "kind": "fate", "amount": 1, "reason": "x"}),
                         "> Do: sheet Lambert, fate +1")
        self.assertTrue(AW.amount_ok("xp", 0) and AW.amount_ok("xp", 1000) and AW.amount_ok("fate", 2))
        self.assertFalse(AW.amount_ok("xp", 1005) or AW.amount_ok("xp", 33) or AW.amount_ok("xp", -5)
                         or AW.amount_ok("fate", 6) or AW.amount_ok("xp", True) or AW.amount_ok("xp", "50"))

    def test_who_may_approve(self):
        gm, player, ask = {"id": "g", "name": "Gamemaster"}, {"id": "p", "name": "Robin"}, {"user_id": "g"}     # every kind: test_owners.py
        self.assertIsNone(AW.approver_refused(ask, gm, "login"))
        self.assertIn("PC itself", AW.approver_refused({**ask, "via": "relay"}, gm, "login"))
        self.assertIn("Claude", AW.approver_refused(ask, {"id": "c", "name": "Claude"}, "login"))
        self.assertIn("Gamemaster login", AW.approver_refused({"user_id": "p"}, player, ""))
        self.assertTrue(AW.approver_refused({}, {}, ""))


class TestSaysWaiting(unittest.TestCase):
    def test_a_claim_that_the_xp_is_with_him(self):
        for t in ("**XP:** the three XP lines (+100 each) are with Dustin for his OK. Nothing has reached a sheet.",
                  "The night's XP is waiting for Dustin's approval.", "Good night, all. Tonight's XP is with Dustin.",
                  "The XP has gone to Dustin.", "The XP is waiting for Dustin's OK, so nothing is on your sheets yet."):
            self.assertTrue(AW.says_waiting(t), t)

    def test_the_claim_in_the_kits_own_words(self):
        """HELD says "on Dustin's card" and SANDBOX_ASK "held for Dustin's card": the DM says it after them (#152)."""
        for t in ("Your XP is held for Dustin's card.", "The XP is held for Dustin's OK: nothing is on a sheet yet.", "The XP is on Dustin's card.",
                  "Tonight's XP is on his card for approval.", "The night's XP is held for the GM's approval.", "> XP: +100 each, held for Dustin to approve.", "I have put the XP on Dustin's card."):
            self.assertTrue(AW.says_waiting(t), t)
        for t in ("The XP will be held for Dustin's OK.", "No XP is on Dustin's card yet.", "The card on Dustin's table is the ace. XP comes later.",
                  "Gundrik held the door for Dustin's dwarf: worth XP at the night's end.", "Miri wins 3 shillings on his card trick, and XP for nerve."):
            self.assertFalse(AW.says_waiting(t), t)

    def test_a_word_about_later_or_about_something_else_is_none(self):
        for t in ("Once you have all answered, the XP goes to Dustin for his OK.", "The XP will go to Dustin.", "No XP is with Dustin yet.",
                  "XP is not with Dustin yet.", "Raising Climb costs 25 XP, pending your okay.",
                  "The XP is with Dustin.\n> Do: xp Kim, +a lot, the session", "The boat is with Dustin. XP comes at the end.", "", None):
            self.assertFalse(AW.says_waiting(t), t)


class TestBook(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.t = [1_800_000_000.0]
        self.path = os.path.join(self.tmp, "state-awards-campaign.json")
        self.book = AW.Book(self.path, clock=lambda: self.t[0])

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def fill(self):
        b = self.book
        b.add("Miri", "xp", 100, "the session, good: held the cellar")
        b.add("Miri", "xp", 50, "short-term Ambition: own a bow")
        b.add("Lambert", "xp", 50, "roleplaying: the boatman")
        b.add("Lambert", "fate", 1, "the adventure's end")
        return b

    def test_rows_merge_and_an_exact_repeat_is_dropped(self):
        b = self.fill()
        how, _ = b.add("miri", "xp", 100, "The session, good: held the cellar")
        self.assertEqual(how, "repeat")
        v = b.view()
        self.assertTrue(v["open"])
        self.assertEqual([r["id"] for r in v["rows"]], ["r1", "r2", "r3", "r4"])
        self.assertEqual(v["rev"], 4)

    def test_none_tonight(self):
        self.assertTrue(self.book.none_since(4))
        self.fill()
        self.assertFalse(self.book.none_since(4))                # it waits on his card
        self.book.d["rows"] = []
        self.assertFalse(self.book.none_since(4))                # approved a moment ago
        self.t[0] += 5 * 3600
        self.assertTrue(self.book.none_since(4))

    def test_it_survives_a_save_and_load(self):
        self.fill()
        again = AW.Book(self.path, clock=lambda: self.t[0])
        self.assertEqual(len(again.view()["rows"]), 4)
        self.assertEqual(again.view()["id"], self.book.view()["id"])

    def test_a_changed_amount_and_a_struck_row(self):
        b = self.fill()
        plan = b.plan(4, [{"id": "r3", "amount": 25}, {"id": "r2", "struck": True}])
        self.assertEqual([(r["id"], n) for r, n in plan["run"]], [("r1", 100), ("r3", 25), ("r4", 1)])
        self.assertEqual([AW.line_for(r, n) for r, n in plan["run"]],
                         ["> Do: xp Miri, +100, the session, good: held the cellar",
                          "> Do: xp Lambert, +25, roleplaying: the boatman", "> Do: sheet Lambert, fate +1"])
        line, failed = b.settle(plan, ["ok", "ok", "ok"])
        self.assertEqual(failed, [])
        self.assertIn("Given: Miri +100 (the session, good: held the cellar); Lambert fate +1 (the adventure's end).", line)
        self.assertIn("Changed by him: Lambert +25 (roleplaying: the boatman), was +50.", line)
        self.assertIn("Struck by him: Miri +50 (short-term Ambition: own a bow).", line)
        self.assertIn("do not argue them", line)
        self.assertFalse(b.is_open())

    def test_a_stale_card_and_bad_amounts_are_refused(self):
        b = self.fill()
        self.assertTrue(b.plan(3, [])["stale"])
        self.assertIn("steps of 5", b.plan(4, [{"id": "r1", "amount": 33}])["error"])
        self.assertIn("0 to 5", b.plan(4, [{"id": "r4", "amount": 9}])["error"])
        self.assertIn("no XP", AW.Book(os.path.join(self.tmp, "x.json")).plan(0, [])["error"])

    def test_a_failed_row_stays_with_its_reason_and_new_rows_join_it(self):
        b = self.fill()
        plan = b.plan(4, [{"id": "r1", "amount": 75}])
        line, failed = b.settle(plan, ["failed: no actor \"Miri\"", "ok", "ok", "ok"])
        self.assertEqual([r["id"] for r, _ in failed], ["r1"])
        self.assertIn("Not on the sheet yet, still on his card: Miri +75", line)
        v = b.view()
        self.assertEqual([(r["id"], r["amount"], r["error"]) for r in v["rows"]], [("r1", 75, 'no actor "Miri"')])
        b.add("Gundrik", "xp", 100, "the session, good")
        self.assertEqual(len(b.view()["rows"]), 2)

    def test_rows_after_an_approval_open_a_new_proposal(self):
        b = self.fill()
        first = b.view()["id"]
        b.settle(b.plan(4, []), ["ok"] * 4)
        self.assertIsNone(b.view()["id"])
        self.t[0] += 3600
        b.add("Miri", "xp", 100, "the session, good")
        self.assertNotEqual(b.view()["id"], first)

    def test_all_struck_still_tells_the_dm(self):
        b = self.fill()
        line, _ = b.settle(b.plan(4, [{"id": f"r{i}", "struck": True} for i in range(1, 5)]), [])
        self.assertIn("Given: none.", line)

    def test_what_the_prompt_carries(self):
        b = self.fill()
        self.assertIn("4 rows on his card", AW.waiting_line(b.view()))
        self.assertIsNone(b.missing_for(self.t[0]))                       # a proposal is open
        b.settle(b.plan(4, []), ["ok"] * 4)
        self.assertIsNone(b.missing_for(self.t[0] + 3600))                 # rows were written near that session's end
        self.assertIsNotNone(b.missing_for(self.t[0] + 3 * 86400))         # a later session with none
        b.keep_told("[XP: one]")
        b.keep_told("[XP: two]")
        self.assertEqual(b.take_told(), "[XP: one] [XP: two]")
        self.assertIsNone(b.take_told())


class TestBridgeGate(BridgeBase):
    def setUp(self):
        super().setUp()
        self.saved_path = bridge.awards_path
        bridge.awards_path = lambda mode: os.path.join(self.tmp, f"state-awards-{mode}.json")
        bridge.AWARDS.clear()
        bridge.AWARDS_LOG = os.path.join(self.tmp, "awards.log")
        self.saved_hand = dict(bridge.HAND_STATE)
        bridge.HAND_STATE["tutorial"] = {"t": time.time(), "users": LOGINS}

    def tearDown(self):
        bridge.HAND_STATE.clear()
        bridge.HAND_STATE.update(self.saved_hand)
        bridge.awards_path = self.saved_path
        bridge.AWARDS.clear()
        super().tearDown()

    def test_the_sandbox_runs_xp_at_once(self):
        h = self.start_hand()
        res = self.dm.run_lines(["> Do: xp Miri, +100, the session"], kind="test", wait=True)
        self.assertEqual(res[0]["result"], "ok")
        self.assertEqual(len(h.got), 1)

    def test_an_ask_mode_holds_xp_and_a_fate_rise_and_sends_nothing(self):
        bridge.do_hold("tutorial", {"sandbox_awards": "ask"}, 60)           # the PC test's own switch
        h = self.start_hand()
        res = self.dm.run_lines(["> Do: xp Miri, +100, the session, good", "> Do: xp Miri, +25, roleplaying",
                                 "> Do: sheet Miri, fate +1, the end", "> Do: sheet Miri, fortune -1"],
                                kind="test", wait=True)
        self.assertEqual([r["result"] for r in res], [AW.HELD] * 3 + ["ok"])
        self.assertEqual([len(c["args"]["lines"]) for c in h.got], [1])     # only the Fortune line went to Foundry
        self.assertEqual(len(bridge.awards_book("tutorial").view()["rows"]), 3)
        self.assertTrue(os.path.exists(bridge.awards_path("tutorial")))

    def test_a_held_line_makes_no_fix_turn(self):
        bridge.do_hold("tutorial", {"sandbox_awards": "ask"}, 60)
        self.start_hand()
        self.dm.run_lines(["> Do: xp Miri, +100, the session"], kind="player", wait=True)
        self.assertEqual(self.queued(), [])
        self.assertEqual(self.dm.do_fails, [])

    def test_xp_said_to_be_with_him_and_never_written_is_asked_for(self):
        bridge.do_hold("tutorial", {"sandbox_awards": "ask"}, 60)
        self.dm.turn_text = ["Good night, all.", "Tonight's XP is with Dustin for his OK."]
        self.assertEqual([DL.fail_line(i) for i in self.dm._xp_unwritten("player")], [f'- "> Do: xp": {AW.UNWRITTEN[8:]}'])
        self.assertEqual(self.dm._xp_unwritten("fix"), [])                  # no loops
        self.dm.run_lines(["> Do: xp Miri, +100, the session"], kind="player", wait=True)
        self.assertEqual(self.dm._xp_unwritten("player"), [])               # written: it is on his card

    def test_the_turn_that_asks_for_it_quotes_the_dm_and_leaves_no_way_out(self):
        bridge.do_hold("tutorial", {"sandbox_awards": "ask"}, 60)
        self.dm.turn_text = ["Good night, all.", "**XP:** tonight's XP is with Dustin for his OK: +50 each for holding the bridge."]
        self.dm.do_fails = self.dm._xp_unwritten("player")
        p = self.dm._fix_prompt()
        self.assertIn(AW.SANDBOX_ASK, p)                                    # (its own rule says that XP goes on at once)
        self.assertIn('read this in your reply: "XP: tonight\'s XP is with Dustin for his OK: +50 each for holding the bridge."', p)
        self.assertIn('Neither "> (quiet)" nor a denial answers this', p)
        self.assertNotIn(DL.FIX_TAIL, p)                                    # in the PC test the DM took its way out
        self.assertIsNone(self.dm._fix_prompt())
        failed = {"n": 1, "text": "> Do: sheet Miri, fate +x", "result": "failed: +x is no number", "why": None}
        self.dm.do_fails = [failed] + self.dm._xp_unwritten("player")
        p = self.dm._fix_prompt()                                           # another failed line keeps its own words, first
        self.assertLess(p.index(DL.FIX_TAIL), p.index("nor a denial answers this"))
        self.assertNotIn("> Do: xp\": you told", p)

    def test_where_xp_goes_on_at_once_nothing_is_asked_for(self):
        self.dm.turn_text = ["Tonight's XP is with Dustin for his OK."]
        self.assertEqual(self.dm._xp_unwritten("player"), [])

    def approve_setup(self):
        bridge.do_hold("tutorial", {"sandbox_awards": "ask"}, 60)
        self.dm.run_lines(["> Do: xp Miri, +100, the session, good", "> Do: xp Miri, +50, roleplaying",
                           "> Do: sheet Miri, fate +1, the end"], kind="test", wait=True)
        return bridge.awards_book("tutorial").view()["rev"]

    def test_approval_runs_the_kept_rows_in_one_chore_and_the_dm_hears_it(self):
        rev = self.approve_setup()
        h = self.start_hand()
        self.dm.state["last_turn_end"] = time.time() - 60                  # a session is live
        r = self.dm.awards_op({"op": "approve", "rev": rev, "user": "Gamemaster", "user_id": "g",
                               "rows": [{"id": "r2", "amount": 25}, {"id": "r3", "struck": True}]})
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["open"])
        lines = h.got[0]["args"]["lines"]
        self.assertEqual([l["text"] for l in lines], ["> Do: xp Miri, +100, the session, good",
                                                      "> Do: xp Miri, +25, roleplaying"])
        self.assertTrue(all(l["args"].get("award") for l in lines))
        self.assertIn("Changed by him: Miri +25 (roleplaying), was +50.", r["line"])
        self.assertIn("Struck by him: Miri fate +1 (the end).", r["line"])
        self.assertTrue(until(lambda: not self.dm.inbox.empty(), 2))
        kind, text = self.dm.inbox.get_nowait()
        self.assertEqual((kind, text), ("raw", r["line"]))

    def test_no_session_live_the_line_rides_on_the_next_prompt(self):
        rev = self.approve_setup()
        self.start_hand()
        self.dm.state["last_turn_end"] = time.time() - 10 * 3600
        r = self.dm.awards_op({"op": "approve", "rev": rev, "user": "Gamemaster", "user_id": "g"})
        self.assertTrue(r["ok"])
        self.assertEqual(self.queued(), [])
        prompt = self.dm._compose("player", "hello", self.cfg)
        self.assertIn("[XP: Dustin approved.", prompt)
        self.assertNotIn("[XP: Dustin approved.", self.dm._compose("player", "again", self.cfg))

    def test_the_claude_login_and_the_relay_are_refused(self):
        rev = self.approve_setup()
        h = self.start_hand()
        for who in ({"user_id": "c"}, {"user_id": "g", "via": "relay"}, {"user_id": "p"}, {"user": "Gamemaster", "gm": True}):
            r = self.dm.awards_op({"op": "approve", "rev": rev, **who})
            self.assertFalse(r["ok"])
        self.assertEqual(h.got, [])
        self.assertEqual(len(bridge.awards_book("tutorial").view()["rows"]), 3)

    def test_an_unreachable_table_keeps_every_row(self):
        rev = self.approve_setup()
        bridge.TABLE["mode"] = "campaign"
        r = self.dm.awards_op({"op": "approve", "rev": rev, "user": "Gamemaster", "user_id": "g"})
        self.assertTrue(r["ok"])
        self.assertEqual(len(r["rows"]), 3)
        self.assertTrue(all(x["error"] for x in r["rows"]))
        self.assertIsNone(r["line"])

    def test_the_waiting_line_at_a_session_start_and_a_new_conversation(self):
        self.approve_setup()
        self.dm.state["last_turn_end"] = time.time() - 60
        self.assertNotIn("XP waiting", self.dm._compose("player", "hello", self.cfg))
        self.dm.state["session_id"] = None
        self.assertIn("XP waiting for Dustin's OK", self.dm._compose("player", "hello", self.cfg))

    def test_a_session_with_no_proposal_is_named(self):
        bridge.do_hold("tutorial", {"sandbox_awards": "ask"}, 60)
        self.dm.state["last_turn_end"] = time.time() - 10 * 3600
        self.assertIn("No XP was proposed for the session of", self.dm._compose("player", "hello", self.cfg))

    def test_now_mode_carries_nothing(self):
        self.dm.state["session_id"] = None
        self.dm.state["last_turn_end"] = time.time() - 10 * 3600
        prompt = self.dm._compose("player", "hello", self.cfg)
        self.assertNotIn("[XP waiting", prompt)
        self.assertNotIn("[No XP was proposed for the session", prompt)
        self.assertNotIn("XP in the sandbox is held", prompt)

    def test_the_sandbox_dm_hears_its_xp_is_held_when_the_gate_asks(self):
        bridge.do_hold("tutorial", {"sandbox_awards": "ask"}, 60)
        self.assertIn("XP in the sandbox is held for Dustin's card now", self.dm._compose("player", "hello", self.cfg))


if __name__ == "__main__":
    unittest.main()
