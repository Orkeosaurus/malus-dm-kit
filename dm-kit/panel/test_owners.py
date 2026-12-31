"""Who may approve XP and set the Tone (issue #168, brief project-files/briefs/one-window-player.md, decisions 3 to 5):
owners.py, and the bridge's own look at the login a request names. Run: python -m unittest test_owners -v"""
import os, sys, tempfile, time, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import awards as AW  # noqa: E402
import bridge  # noqa: E402
import owners as OW  # noqa: E402
import tone as TN  # noqa: E402

LOGINS = [{"id": "g", "name": "Gamemaster", "owner": True, "gm": True}, {"id": "c", "name": "Claude", "owner": True, "gm": True},
          {"id": "o", "name": "Kim", "owner": True, "gm": False}, {"id": "p", "name": "Robin", "owner": False, "gm": False},
          {"id": "f", "name": "Far", "owner": False, "gm": False}]


class WhyNot(unittest.TestCase):
    def test_each_kind_of_caller(self):
        login = {u["id"]: u for u in LOGINS}
        ask = lambda uid, owner, **kw: OW.why_not({"user_id": uid, **kw}, login.get(uid, {}), owner)
        self.assertIsNone(ask("g", "login"))
        self.assertIsNone(ask("o", "login"), "the owner's seat")
        self.assertIsNone(ask("f", "config"), "a login hand-config.json lists")
        self.assertIsNone(ask("x", "config"), "listed, and Foundry's window has not said its name yet")
        self.assertEqual(ask("p", ""), "player")
        self.assertEqual(ask("p", "", gm=True, user="Gamemaster"), "player", "the caller's own word counts for nothing")
        self.assertEqual(ask("x", ""), "unknown")
        self.assertEqual(ask("c", "login"), "claude")
        self.assertEqual(ask("g", "login", user="Claude"), "claude")
        self.assertEqual(ask("o", "login", via="relay"), "relay")
        self.assertEqual(OW.why_not({"user": "Gamemaster", "gm": True}, {}, ""), "nobody")
        self.assertEqual(OW.why_not(None, {}, ""), "nobody")


class AtTheBridge(unittest.TestCase):
    """The XP card's Approve and the Tone, asked with a login's id: the bridge looks it up in what hand.js told it."""

    def setUp(self):
        self.was = (dict(bridge.HAND_STATE), bridge.TONE, bridge.HAND)
        bridge.HAND_STATE.clear()
        bridge.HAND_STATE["tutorial"] = {"t": time.time(), "users": LOGINS}
        self.tmp = tempfile.mkdtemp()
        bridge.TONE = TN.Tone(os.path.join(self.tmp, "tone.json"))

    def tearDown(self):
        bridge.HAND_STATE.clear()
        bridge.HAND_STATE.update(self.was[0])
        bridge.TONE, bridge.HAND = self.was[1:]

    def both(self, **who):
        """(the XP card's refusal or None, the Tone's)"""
        data = {"mode": "tutorial", **who}
        xp = AW.approver_refused(data, *bridge.who_asks(data))
        r = bridge.tone_post({**data, "text": "Bleak"})
        return xp, None if r["ok"] else r["error"]

    def test_the_owner_may_from_a_gamemaster_login_and_from_the_owners_seat(self):
        for uid, name in (("g", "Gamemaster"), ("o", "Kim")):
            self.assertEqual(self.both(user_id=uid), (None, None), name)
            self.assertEqual(bridge.TONE.get("tutorial")["by"], name, "named by the bridge's own list")

    def test_a_login_listed_in_hand_config_may(self):
        class Hand:
            def cfg(self):
                return {"gate": {"owners": ["f"]}}
        bridge.HAND = Hand()
        self.assertEqual(self.both(user_id="f"), (None, None))
        self.assertEqual(self.both(user_id="g"), (None, None))

    def test_a_player_the_hidden_login_the_relay_and_a_made_up_id_may_not(self):
        for who, xp, tone in (
                ({"user_id": "p", "gm": True, "user": "Gamemaster"}, "owner", "owner"),
                ({"user_id": "c", "gm": True}, "Claude", "Claude"),
                ({"user_id": "o", "via": "relay"}, "PC itself", "PC itself"),
                ({"user_id": "made-up", "gm": True, "user": "Gamemaster"}, "does not know this login", "does not know this login"),
                ({"user": "Gamemaster", "gm": True}, "names no login", "names no login")):
            got = self.both(**who)
            self.assertIn(xp, got[0] or "", who)
            self.assertIn(tone, got[1] or "", who)
        self.assertIsNone(bridge.TONE.get("tutorial"))


if __name__ == "__main__":
    unittest.main()
