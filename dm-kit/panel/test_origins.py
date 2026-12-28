"""The bridge answers only the game's own pages (review item 24; brief game-night-safety.md): a web page from anywhere
else gets 403 and nothing runs, a script on the PC (no Origin) is served as before.
python -m unittest test_origins"""
import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

import bridge as B
import origins as O
from test_chat_story import Base

GAME = "http://localhost:30000"
RULE = O.Rule(GAME, 30777)


def verdict(method="GET", path="/state", **h):
    headers = {"Host": "127.0.0.1:30777", **{k.replace("_", "-"): v for k, v in h.items()}}
    return RULE.check(method, path, headers)


class TheRule(unittest.TestCase):
    def test_the_games_own_pages_are_let_in_under_every_name_of_this_pc(self):
        for origin in (GAME, "http://127.0.0.1:30000", "http://[::1]:30000", "HTTP://LocalHost:30000"):
            self.assertEqual(verdict(Origin=origin), (True, origin), origin)

    def test_the_bridges_own_pages_are_let_in(self):
        self.assertTrue(verdict(Origin="http://127.0.0.1:30777")[0])
        self.assertTrue(verdict(Origin="http://localhost:30777")[0])

    def test_a_script_on_the_pc_sends_no_origin_and_is_served_without_a_cors_header(self):
        self.assertEqual(verdict(), (True, None))
        self.assertEqual(verdict("POST", "/say"), (True, None))

    def test_any_other_web_page_is_refused(self):
        for origin in ("https://evil.example", "http://localhost:8080", "https://localhost:30000", "null",
                       "http://174.179.166.248:30000", "http://localhost:30000.evil.example", "file://"):
            ok, why = verdict(Origin=origin)
            self.assertFalse(ok, origin)
            self.assertIn("origin", why)

    def test_a_page_elsewhere_cannot_reach_in_without_an_origin_either(self):
        # an <img>, a <script> or a form on another site: no Origin on a GET, but the browser says where it came from
        self.assertFalse(verdict(Sec_Fetch_Site="cross-site", Sec_Fetch_Mode="no-cors")[0])
        self.assertFalse(verdict("GET", "/chores", Sec_Fetch_Site="cross-site", Sec_Fetch_Mode="navigate")[0])
        self.assertFalse(verdict(Sec_Fetch_Site="same-site", Sec_Fetch_Mode="no-cors")[0])
        self.assertTrue(verdict(Sec_Fetch_Site="same-origin")[0])
        self.assertTrue(verdict(Sec_Fetch_Site="none", Sec_Fetch_Mode="navigate")[0])     # typed into the address bar

    def test_a_link_to_one_of_the_bridges_pages_still_opens(self):
        # Check Malus's report (a file on the PC) links to the Sandbox check's page
        nav = dict(Sec_Fetch_Site="cross-site", Sec_Fetch_Mode="navigate", Sec_Fetch_Dest="document")
        self.assertTrue(verdict("GET", "/sandbox-check-page", **nav)[0])
        self.assertTrue(verdict("GET", "/practice-page?x=1", **nav)[0])
        self.assertFalse(verdict("POST", "/sandbox-check-page", **nav)[0])
        self.assertFalse(verdict("GET", "/sandbox-check", **nav)[0])
        self.assertFalse(verdict("GET", "/sandbox-check-page", Sec_Fetch_Site="cross-site", Sec_Fetch_Mode="no-cors")[0])
        self.assertFalse(verdict("GET", "/practice-page", Sec_Fetch_Site="cross-site", Sec_Fetch_Mode="navigate",
                                 Sec_Fetch_Dest="iframe")[0], "not inside another site's frame")

    def test_a_name_that_only_points_at_this_pc_is_refused(self):
        # DNS rebinding: another site's name made to resolve to 127.0.0.1 passes the browser's same-origin rule
        ok, why = RULE.check("GET", "/state", {"Host": "evil.example:30777"})
        self.assertFalse(ok)
        self.assertIn("host", why)
        for host in ("127.0.0.1:30777", "localhost:30777", "[::1]:30777", "127.0.0.1", "LOCALHOST:41234"):
            self.assertTrue(RULE.check("GET", "/state", {"Host": host})[0], host)
        self.assertTrue(RULE.check("GET", "/state", {})[0])          # HTTP/1.0, no Host: not a browser

    def test_the_games_address_comes_from_check_malus_settings(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "check-config.json")
            with open(p, "w", encoding="utf-8") as f:
                json.dump({"foundry_url": "http://localhost:31000/"}, f)
            r = O.from_config(p, 30777)
            self.assertTrue(r.check("GET", "/state", {"Origin": "http://127.0.0.1:31000"})[0])
            self.assertFalse(r.check("GET", "/state", {"Origin": GAME})[0])
            self.assertTrue(O.from_config(os.path.join(d, "none.json"), 30777).check("GET", "/state", {"Origin": GAME})[0])


class OverHttp(Base):
    def setUp(self):
        super().setUp()
        self.saved_dms = dict(B.DMS)
        B.DMS.clear()
        B.DMS["tutorial"] = self.dm
        self.refused = []
        self._refused, B.origin_refused = B.origin_refused, self.refused.append
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def tearDown(self):
        self.srv.shutdown()
        self.srv.server_close()
        B.origin_refused = self._refused
        B.DMS.clear(); B.DMS.update(self.saved_dms)
        super().tearDown()

    def ask(self, path, method="GET", body=None, **headers):
        req = urllib.request.Request(self.url + path, data=body, method=method,
                                     headers={k.replace("_", "-"): v for k, v in headers.items()})
        try:
            r = urllib.request.urlopen(req, timeout=5)
        except urllib.error.HTTPError as e:
            r = e
        return r.status, r.headers, r.read()

    def test_the_game_gets_its_own_origin_back_never_a_star(self):
        code, h, body = self.ask("/state?mode=tutorial", Origin=GAME)
        self.assertEqual(code, 200)
        self.assertEqual(h.get("Access-Control-Allow-Origin"), GAME)
        self.assertEqual(h.get("Vary"), "Origin")
        self.assertEqual(h.get("Access-Control-Allow-Private-Network"), "true")
        self.assertEqual(json.loads(body)["mode"], "tutorial")

    def test_a_script_is_served_with_no_cors_header_at_all(self):
        code, h, _ = self.ask("/state?mode=tutorial")
        self.assertEqual(code, 200)
        self.assertIsNone(h.get("Access-Control-Allow-Origin"))
        self.assertEqual(self.refused, [])

    def test_another_site_gets_403_no_cors_header_and_nothing_runs(self):
        seen = []
        saved, B.observe = B.observe, lambda data: seen.append(data) or 1
        try:
            for method, path in (("GET", "/state?mode=tutorial"), ("POST", "/observe"), ("OPTIONS", "/observe"), ("GET", "/events")):
                code, h, _ = self.ask(path, method, b"{}" if method == "POST" else None, Origin="https://evil.example")
                self.assertEqual(code, 403, f"{method} {path}")
                self.assertIsNone(h.get("Access-Control-Allow-Origin"))
        finally:
            B.observe = saved
        self.assertEqual(seen, [], "the POST was refused before it was read")
        self.assertEqual(len(self.refused), 4)
        self.assertIn("https://evil.example", self.refused[0])

    def test_the_preflight_of_the_game_is_answered(self):
        code, h, _ = self.ask("/observe", "OPTIONS", Origin=GAME, Access_Control_Request_Method="POST")
        self.assertEqual(code, 204)
        self.assertEqual(h.get("Access-Control-Allow-Origin"), GAME)
        self.assertIn("POST", h.get("Access-Control-Allow-Methods"))

    def test_the_live_feed_carries_the_games_origin(self):
        req = urllib.request.Request(self.url + "/events", headers={"Origin": "http://127.0.0.1:30000"})
        r = urllib.request.urlopen(req, timeout=5)
        self.assertEqual(r.headers.get("Access-Control-Allow-Origin"), "http://127.0.0.1:30000")
        r.close()


if __name__ == "__main__":
    unittest.main()
