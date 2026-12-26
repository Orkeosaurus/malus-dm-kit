"""Keep the PC awake while a player is in the game (2026-12-25, brief project-files/briefs/no-windows-stops.md).

Windows puts the PC to sleep after an hour without mouse or keyboard on it, and players who are elsewhere touch neither.
Two reasons keep it awake: "practice", from a practice night's start to its end (practice.py), and "players", while a
player is logged in and the table is alive (Table). The screen may still go dark.

Windows ties such a request to the thread that made it and drops it when that thread ends, so one thread makes every
request and lives as long as the bridge (Keeper.run). Anyone else only names a reason: Keeper.hold.
"""
import os
import threading
import time

FRESH = 60            # s: hand.js says who is logged in every 5 s; older than this, nobody is known to be in
GRACE = 15 * 60       # s after the last player was seen: an F5, a dropped line, everybody logging in again
QUIET = 3 * 3600      # s without a player's line or a new login: a window somebody left open, not a game

ES_CONTINUOUS, ES_SYSTEM_REQUIRED = 0x80000000, 0x00000001


def ask_windows(on):
    """Ask Windows to stay awake, or take that back. True when it took it (always off Windows, where nothing is asked)."""
    if os.name != "nt":
        return True
    import ctypes
    return bool(ctypes.windll.kernel32.SetThreadExecutionState(ES_CONTINUOUS | (ES_SYSTEM_REQUIRED if on else 0)))


def player_in(states, now):
    """Is a player logged in, by what hand.js last said for each map ({t, users: [{active, gm}]})? A GM login is none."""
    return any(u.get("active") and not u.get("gm")
               for st in states if now - float(st.get("t") or 0) < FRESH
               for u in st.get("users") or [] if isinstance(u, dict))


class Table:
    """Is a game on that must not be cut off? A player is in, or was within GRACE, and the table is not dead."""

    def __init__(self):
        self.since = self.last = None         # this stretch of play: when a player first came in, and was last seen

    def on(self, states, last_line, now):
        """last_line: when a player last wrote or rolled (epoch), or None."""
        if player_in(states, now):
            if self.last is None or now - self.last > GRACE:
                self.since = now
            self.last = now
        if self.last is None or now - self.last > GRACE:
            return False
        return now - max(self.since, float(last_line or 0)) <= QUIET


class Keeper:
    """The reasons to stay awake, and the one thread that asks Windows. look(now) -> is a game on (None: never)."""

    def __init__(self, look=None, ask=ask_windows, log=lambda m: None, every=20, now=time.time):
        self.look, self.ask, self.log, self.every, self.now = look, ask, log, every, now
        self.reasons, self.held, self.lock, self.wake = set(), False, threading.Lock(), threading.Event()
        self.trouble = None                   # the last error said, so a lasting one is one log line

    def hold(self, reason, on=True):
        """From any thread. The keeper's own thread does the asking, at once."""
        with self.lock:
            (self.reasons.add if on else self.reasons.discard)(reason)
        self.wake.set()

    def step(self):
        """One look, on the keeper's own thread."""
        try:
            if self.look is not None:
                on = self.look(self.now())
                with self.lock:
                    (self.reasons.add if on else self.reasons.discard)("players")
            with self.lock:
                why = sorted(self.reasons)
            if bool(why) != self.held:
                if not self.ask(bool(why)):
                    raise OSError("Windows refused")
                self.held = bool(why)
                self.log(f"awake: the PC is kept awake ({', '.join(why)})" if why else "awake: the PC may sleep again")
            self.trouble = None
        except Exception as e:
            if repr(e) != self.trouble:
                self.log(f"awake: error {e!r}")
            self.trouble = repr(e)

    def run(self):
        while True:
            self.step()
            self.wake.wait(self.every)
            self.wake.clear()

    def start(self):
        threading.Thread(target=self.run, daemon=True, name="awake").start()

    def status(self):
        with self.lock:
            return {"held": self.held, "why": sorted(self.reasons), "trouble": self.trouble}
