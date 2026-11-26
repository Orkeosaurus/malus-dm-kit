"""Tests for events.py (issue #25 Build 1): the bridge tells the Gamemaster window of each new DM reply at once, over one
open connection (GET /events, server-sent events), so no timer in a covered window stands between the DM and the table."""
import io
import json
import threading
import time
import unittest

import events as EV


def frames(raw):
    out = []
    for block in raw.decode("utf-8").split("\n\n"):
        f = dict(l.split(": ", 1) for l in block.split("\n") if ": " in l and not l.startswith(":"))
        if "id" in f:
            out.append((int(f["id"]), f["event"], json.loads(f["data"])))
    return out


class Hub(unittest.TestCase):
    def test_a_published_event_reaches_a_waiting_reader_at_once(self):
        hub = EV.Hub()
        got = []
        t = threading.Thread(target=lambda: got.extend(hub.wait(0, timeout=5)))
        t.start()
        time.sleep(0.05)
        began = time.time()
        hub.publish("reply", mode="tutorial", count=4)
        t.join(2)
        self.assertLess(time.time() - began, 0.5)
        self.assertEqual(got, [(1, "reply", {"mode": "tutorial", "count": 4})])

    def test_a_reader_gets_what_came_after_the_id_it_last_saw(self):
        hub = EV.Hub()
        for i in range(3):
            hub.publish("reply", mode="campaign", count=i)
        self.assertEqual([e[0] for e in hub.wait(1, timeout=0)], [2, 3])
        self.assertEqual(hub.wait(3, timeout=0.05), [])

    def test_only_the_last_events_are_kept(self):
        hub = EV.Hub(keep=5)
        for i in range(20):
            hub.publish("busy", on=True)
        self.assertEqual([e[0] for e in hub.wait(0, timeout=0)], [16, 17, 18, 19, 20])


class Stream(unittest.TestCase):
    def test_events_are_written_as_server_sent_events_with_a_ping_when_quiet(self):
        hub = EV.Hub()
        buf = io.BytesIO()
        rounds = iter([True, True, False])
        hub.publish("reply", mode="campaign", count=2)
        EV.stream(hub, buf.write, after=0, heartbeat=0.01, alive=lambda: next(rounds))
        raw = buf.getvalue()
        self.assertEqual(frames(raw), [(1, "reply", {"mode": "campaign", "count": 2})])
        self.assertIn(b": ping\n\n", raw)
        self.assertTrue(raw.startswith(b"retry: "))

    def test_a_new_reader_starts_from_now(self):
        hub = EV.Hub()
        hub.publish("reply", mode="campaign", count=1)
        buf = io.BytesIO()
        rounds = iter([True, False])
        EV.stream(hub, buf.write, after=None, heartbeat=0.01, alive=lambda: next(rounds))
        self.assertEqual(frames(buf.getvalue()), [])

    def test_a_browser_reconnecting_after_a_bridge_restart_gets_the_new_events(self):
        hub = EV.Hub()                                      # the restarted bridge counts from 1 again
        hub.publish("reply", mode="campaign", count=1)
        buf = io.BytesIO()
        rounds = iter([True, False])
        EV.stream(hub, buf.write, after=37, heartbeat=0.01, alive=lambda: next(rounds))   # Last-Event-ID from before
        self.assertEqual([f[0] for f in frames(buf.getvalue())], [1])

    def test_a_reader_that_went_away_ends_the_stream(self):
        hub = EV.Hub()

        def gone(_):
            raise BrokenPipeError

        EV.stream(hub, gone, after=0, heartbeat=0.01)       # returns, never raises


if __name__ == "__main__":
    unittest.main()
