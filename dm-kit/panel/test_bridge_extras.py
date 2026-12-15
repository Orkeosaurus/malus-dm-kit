"""Bridge tests for the table extras (NPC card block, /people, the rules clerk endpoints, /health).
Run in the panel folder:  python -m unittest test_bridge_extras -v
It imports bridge.py but starts no DM, no Claude and no model: a test server on a free port only.
"""
import json
import os
import tempfile
import threading
import time
import unittest
import urllib.request
from http.server import ThreadingHTTPServer

import bridge as B
import npc_cards as N
import rules_clerk as R

MET = """---
name: Greta Holm
aliases: [Greta]
role: ferry keeper, secretly smuggles for a gang
place: the ferry
met: true
---
## Wants
- Her debts paid HIDDENWANT
## Secrets
- Smuggles at night HIDDENSECRET
## Players know
A broad-shouldered ferry keeper with a laugh like a foghorn.
"""
UNMET = """---
name: Otto Kessler
met: false
---
## Wants
- Quiet
## Players know
Should not show.
"""


_LOGDIR = tempfile.TemporaryDirectory()
_SAVED_LOGS = {}


def setUpModule():
    # every log line the bridge writes during these tests goes to a temp folder, never panel\logs
    for name in ("LOG", "RULES_LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG"):
        if hasattr(B, name):
            _SAVED_LOGS[name] = getattr(B, name)
            setattr(B, name, os.path.join(_LOGDIR.name, os.path.basename(getattr(B, name))))


def tearDownModule():
    for name, value in _SAVED_LOGS.items():
        setattr(B, name, value)
    _LOGDIR.cleanup()


def fake_dm(mode="campaign", session=None):
    d = B.DM.__new__(B.DM)           # no worker thread, no state file
    d.mode = mode
    d.lock = threading.RLock()
    d.state = {"session_id": session, "last_used": time.time(), "history": []}
    d.busy = False
    return d


class CardBlock(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        for name, text in (("greta.md", MET), ("otto.md", UNMET)):
            with open(os.path.join(self.tmp.name, name), "w", encoding="utf-8") as f:
                f.write(text)
        self.old = B.NPCS
        B.NPCS = N.Recall(self.tmp.name)

    def tearDown(self):
        B.NPCS = self.old
        self.tmp.cleanup()

    def test_first_prompt_has_card_and_names(self):
        block = fake_dm()._npc_block(["Greta waves us over", ""], {"npc_cards": True})
        self.assertIn(N.HEADER, block)
        self.assertIn("Greta Holm", block)
        self.assertIn(N.NAMES_HEADER, block)
        self.assertIn("Otto Kessler", block.split(N.NAMES_HEADER)[1])

    def test_not_handed_twice_and_switches(self):
        d = fake_dm(session="s1")
        self.assertIn("Greta Holm", d._npc_block(["ask Greta"], {"npc_cards": True}))
        self.assertEqual(d._npc_block(["ask Greta again"], {"npc_cards": True}), "")
        self.assertEqual(fake_dm("tutorial")._npc_block(["Greta"], {"npc_cards": True}), "")
        self.assertEqual(fake_dm()._npc_block(["Greta"], {"npc_cards": False}), "")


class CardsOfWaitingAdventures(unittest.TestCase):
    """The campaign DM is not handed, or told the name of, a load's card while its adventure waits to be started
    (the DM Helper's copy of the state, as for the scene notes), unless the table is on a map that pack prepared.
    The sandbox has no packs: every card is in play there."""
    WAITING = UNMET.replace("met: false", "aliases: [Otto]\nadventure: the-mill\nmet: false")

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.npcs = os.path.join(self.tmp.name, "npcs")
        scenes = os.path.join(self.tmp.name, "adventures", "the-mill", "scenes")
        os.makedirs(self.npcs)
        os.makedirs(scenes)
        for name, text in (("greta.md", MET), ("otto.md", self.WAITING)):
            with open(os.path.join(self.npcs, name), "w", encoding="utf-8") as f:
                f.write(text)
        with open(os.path.join(self.tmp.name, "adventures", "the-mill", "pack.json"), "w", encoding="utf-8") as f:
            f.write('{"slug": "the-mill", "title": "The Mill", "parts": [{"n": 1, "file": "parts/01.md", "loaded": true}]}')
        with open(os.path.join(scenes, "01-yard.md"), "w", encoding="utf-8") as f:
            f.write("---\nscene: yard\npart: 1\nplace: The Mill, yard\n---\n## What is here\nA made-up yard.\n")
        self.old = (B.NPCS, B.NPCS_SANDBOX, dict(B.ADVENTURE_STATE), B.ADVENTURE_DIR, dict(B.TABLE))
        B.NPCS, B.NPCS_SANDBOX = N.Recall(self.npcs), N.Recall(self.npcs)
        B.ADVENTURE_DIR = os.path.join(self.tmp.name, "adventures")
        B.ADVENTURE_STATE.clear()
        B.TABLE.update(scene=None, mode=None)

    def tearDown(self):
        B.NPCS, B.NPCS_SANDBOX, B.ADVENTURE_DIR = self.old[0], self.old[1], self.old[3]
        B.ADVENTURE_STATE.clear()
        B.ADVENTURE_STATE.update(self.old[2])
        B.TABLE.clear()
        B.TABLE.update(self.old[4])
        self.tmp.cleanup()

    def ask(self, text="Otto?", mode="campaign", session="s1", rec=None):
        return fake_dm(mode, session=session)._npc_block([text], {"npc_cards": True}, rec)

    def test_waiting_started_finished(self):
        B.ADVENTURE_STATE["campaign"] = {"the-mill": {"state": "waiting", "part": 1}}
        block = self.ask("Otto and Greta wave us over", session=None)
        self.assertIn("Greta Holm", block)
        self.assertNotIn("Otto", block)                      # neither his card nor his name in the list
        B.ADVENTURE_STATE["campaign"] = {"the-mill": {"state": "started", "part": 1}}
        self.assertIn("Otto Kessler", self.ask())
        B.NPCS.reset()
        B.ADVENTURE_STATE["campaign"] = {"the-mill": {"state": "finished", "part": 1}}
        self.assertIn("Otto Kessler", self.ask())            # a finished adventure's people stay (decision 13)

    def test_no_state_at_all_is_waiting(self):
        self.assertEqual(self.ask(), "")

    def test_on_a_map_the_waiting_pack_prepared_its_cards_come(self):
        B.ADVENTURE_STATE["campaign"] = {"the-mill": {"state": "waiting", "part": 1}}
        B.TABLE.update(scene="Some Other Inn", mode="campaign")
        self.assertEqual(self.ask(), "")
        B.TABLE.update(scene="The Mill, Yard", mode="campaign")
        self.assertIn("Otto Kessler", self.ask())
        B.NPCS.reset()
        B.TABLE.update(scene="The Mill, Yard", mode="tutorial")   # the sandbox's map is not the campaign table's
        self.assertEqual(self.ask(), "")

    def test_the_fight_desks_own_recall_follows_the_rule(self):
        desk = N.Recall(self.npcs)
        self.assertEqual(self.ask(rec=desk), "")
        B.ADVENTURE_STATE["campaign"] = {"the-mill": {"state": "started", "part": 1}}
        self.assertIn("Otto Kessler", self.ask(rec=desk))

    def test_every_sandbox_card_is_in_play(self):
        self.assertIn("Otto Kessler", self.ask(mode="tutorial"))
        self.assertIsNone(B.adventures_in_play("tutorial"))


class Endpoints(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.npcs = os.path.join(cls.tmp.name, "npcs")
        os.makedirs(cls.npcs)
        for name, text in (("greta.md", MET), ("otto.md", UNMET)):
            with open(os.path.join(cls.npcs, name), "w", encoding="utf-8") as f:
                f.write(text)
        cls.saved = (B.NPC_DIR, B.CLERK, dict(B.HEALTH), dict(B.TABLE), dict(B.DMS))
        B.NPC_DIR = cls.npcs
        B.CLERK = R.Clerk(os.path.join(cls.tmp.name, "rules.json"), run=lambda p: "Spend 1 Fortune to reroll.\nSource: Core p. 171",
                          folder=cls.tmp.name)
        B.DMS.clear()
        B.TABLE["seen"] = time.time() - 5
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
        cls.url = f"http://127.0.0.1:{cls.srv.server_address[1]}"
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        B.NPC_DIR, B.CLERK = cls.saved[0], cls.saved[1]
        B.HEALTH.update(cls.saved[2]); B.TABLE.update(cls.saved[3]); B.DMS.update(cls.saved[4])
        cls.tmp.cleanup()

    def get(self, path):
        with urllib.request.urlopen(self.url + path, timeout=5) as r:
            return json.loads(r.read())

    def post(self, path, body):
        req = urllib.request.Request(self.url + path, data=json.dumps(body).encode(), method="POST",
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=5) as r:
            return json.loads(r.read())

    def test_people_only_met_and_public(self):
        data = self.get("/people")
        self.assertEqual([p["name"] for p in data["people"]], ["Greta Holm"])
        blob = json.dumps(data)
        for secret in ("HIDDENWANT", "HIDDENSECRET", "smuggles", "Should not show"):
            self.assertNotIn(secret, blob)

    def test_chores_wait_holds_the_request_until_a_chore_comes(self):
        # hand.js's long poll (GET /chores?wait=N): a background window's timers may run once a minute, a held request
        # answers the moment the bridge has a chore
        import table_hand as TH
        saved = B.CHORES
        B.CHORES = TH.Chores()
        try:
            threading.Timer(0.3, lambda: B.CHORES.add("tutorial", "post", {"text": "Click your token."})).start()
            t0 = time.time()
            r = self.get("/chores?wait=4")
            self.assertEqual([c["kind"] for c in r["chores"]], ["post"])
            self.assertTrue(r["waited"], "says it held the request, so hand.js asks again at once")
            self.assertLess(time.time() - t0, 2)
            seen = B.HAND_SEEN["t"]
            B.HAND_SEEN["t"] = 0
            try:
                self.assertTrue(B.hand_alive(), "a window asking for chores is a window that can post Table help")
            finally:
                B.HAND_SEEN["t"] = seen
            t0 = time.time()
            self.assertEqual(self.get("/chores")["chores"], [])
            self.assertLess(time.time() - t0, 1, "no wait asked: no wait")
        finally:
            B.CHORES = saved

    def test_a_held_ask_whose_window_closed_takes_no_chore(self):
        # an F5 closes the page's held GET /chores: a chore that comes then must wait for the reloaded page
        import socket
        import table_hand as TH
        saved = B.CHORES
        B.CHORES = TH.Chores()
        try:
            host, port = self.srv.server_address
            s = socket.create_connection((host, port), timeout=5)
            s.sendall(b"GET /chores?wait=6&who=page-1 HTTP/1.1\r\nHost: x\r\n\r\n")
            time.sleep(0.3)
            s.close()
            time.sleep(0.3)
            B.CHORES.add("tutorial", "post", {"text": "Click your token."})
            time.sleep(0.5)
            r = self.get("/chores?wait=2&who=page-2")
            self.assertEqual([c["kind"] for c in r["chores"]], ["post"], "the reloaded page gets it")
        finally:
            B.CHORES = saved

    def test_rules_round_trip(self):
        r = self.post("/rules", {"text": "How does Fortune work?", "user_id": "u1", "user": "Player One"})
        self.assertTrue(r["ok"])
        for _ in range(50):
            out = self.get("/rules-out")["answers"]
            if out:
                break
            time.sleep(0.1)
        self.assertEqual(out[0]["user_id"], "u1")
        self.assertEqual(out[0]["kind"], "answer")
        self.assertIn("Source: Core p. 171", out[0]["answer"])
        self.post("/rules-delivered", {"ids": [out[0]["id"]]})
        self.assertEqual(self.get("/rules-out")["answers"], [])

    def test_rules_quick(self):
        """The rules button's one-click questions (#109): an answer is served once the clerk has made it."""
        with open(os.path.join(self.tmp.name, "quick.json"), "w", encoding="utf-8") as f:
            json.dump({"questions": [{"key": "fortune", "label": "Fortune", "question": "What can I spend Fortune on?"}]}, f)
        try:
            first = self.get("/rules-quick")["questions"]
            self.assertEqual([q["key"] for q in first], ["fortune"])
            for _ in range(50):
                q = self.get("/rules-quick")["questions"][0]
                if q["answer"]:
                    break
                time.sleep(0.1)
            self.assertIn("Source: Core p. 171", q["answer"])
            self.assertEqual(self.get("/rules-out")["answers"], [], "a one-click answer is never whispered")
        finally:
            os.remove(os.path.join(self.tmp.name, "quick.json"))

    def test_health(self):
        self.post("/health-report", {"health": {"foundry": "14.370", "lastClip": "abc"}})
        h = self.get("/health")
        self.assertEqual(h["health"]["lastClip"], "abc")
        self.assertLess(h["table_seen_seconds"], 60)
        self.assertIsNone(h["dm"]["last_reply_seconds"])


if __name__ == "__main__":
    unittest.main()
