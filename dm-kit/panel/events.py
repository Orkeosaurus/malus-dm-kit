"""The bridge's news for the Gamemaster window, as server-sent events (issue #25 Build 1, brief
project-files/briefs/dm-in-chat.md: "No timer in the Gamemaster window may stand between the DM and the table").

The window holds one open connection, GET /events, and the bridge publishes "reply" to it when a DM reply is in the
history (the window then reads /state and posts the reply in chat, chat-story.js). Every login finds a clip ready by
asking Foundry for the file, and the busy line still comes with /state. A browser delivers a server-sent event to a covered or minimised window at once, where its timers may wait.
Tested in test_events.py.
"""
import collections
import json
import threading
import time

RETRY_MS = 2000          # how soon the browser reconnects after the bridge restarts


class Hub:
    """The last `keep` events, numbered from 1; readers wait on it for what came after the number they last saw."""

    def __init__(self, keep=50):
        self.cond = threading.Condition()
        self.seq = 0
        self.items = collections.deque(maxlen=keep)

    def publish(self, kind, **data):
        with self.cond:
            self.seq += 1
            self.items.append((self.seq, kind, data))
            self.cond.notify_all()

    def wait(self, after, timeout):
        """Events numbered above `after`, waiting up to `timeout` seconds for the first; [] when none came."""
        end = time.time() + timeout
        with self.cond:
            while True:
                new = [e for e in self.items if e[0] > after]
                left = end - time.time()
                if new or left <= 0:
                    return new
                self.cond.wait(left)

    def last(self):
        with self.cond:
            return self.seq


def frame(seq, kind, data):
    return f"id: {seq}\nevent: {kind}\ndata: {json.dumps(data)}\n\n".encode("utf-8")


def stream(hub, write, after=None, heartbeat=15, alive=lambda: True):
    """Write events to one reader until it goes away (or alive() says stop). after=None: from now on (a reconnecting
    browser sends Last-Event-ID, which the bridge passes as `after`). A ping comment every `heartbeat` seconds of quiet
    finds a reader that left."""
    seen = hub.last() if after is None else after
    if seen > hub.last():          # an id from before the bridge restarted (its count began again): from its start
        seen = 0
    try:
        write(f"retry: {RETRY_MS}\n\n".encode("utf-8"))
        while alive():
            new = hub.wait(seen, heartbeat)
            if not new:
                write(b": ping\n\n")
            for seq, kind, data in new:
                write(frame(seq, kind, data))
                seen = seq
    except (BrokenPipeError, ConnectionError, OSError, ValueError):
        return
