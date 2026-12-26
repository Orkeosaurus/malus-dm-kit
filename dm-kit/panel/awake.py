"""Keep the PC awake while a player is in the game (2026-12-25, brief project-files/briefs/no-windows-stops.md).

Windows puts the PC to sleep after an hour without mouse or keyboard on it, and players who are elsewhere touch neither.
Two things keep it awake: "players", while a player is logged in and the table is alive (Table), and "practice", a
practice night (bridge_say.awake_for says which hold now). The screen may still go dark.

Windows ties such a request to the thread that made it and drops it when that thread ends, so one thread looks and asks,
and lives as long as the bridge (Keeper).
"""
import os
import threading
import time

GRACE = 15 * 60       # s after the last player was seen: an F5, a dropped line, everybody logging in again
QUIET = 3 * 3600      # s without a player's line or a new login: a window somebody left open, not a game

ES_CONTINUOUS, ES_SYSTEM_REQUIRED = 0x80000000, 0x00000001


def ask_windows(on):
    """Ask Windows to stay awake, or take that back. True when it took it (always off Windows, where nothing is asked)."""
    if os.name != "nt":
        return True
    import ctypes
    return bool(ctypes.windll.kernel32.SetThreadExecutionState(ES_CONTINUOUS | (ES_SYSTEM_REQUIRED if on else 0)))


def players_in(states):
    """The players logged in, by what hand.js said for each map ({users: [{id, active, gm}]}). A GM login is none."""
    return {str(u.get("id")) for st in states for u in st.get("users") or []
            if isinstance(u, dict) and u.get("active") and not u.get("gm")}


class Table:
    """Is a game on that must not be cut off? A player is in, or was within GRACE, and the table is not dead."""

    def __init__(self):
        self.seen = {}                        # player -> when last seen in
        self.came = 0.0                       # when one last logged in, after GRACE or more away

    def look(self, players, last_line, now):
        """players: who is in now; last_line: when a player last wrote or rolled (epoch), or None. -> True | False"""
        for p in players:
            if now - self.seen.get(p, float("-inf")) > GRACE:
                self.came = now
            self.seen[p] = now
        if not any(now - t <= GRACE for t in self.seen.values()):
            return False
        return now - max(self.came, float(last_line or 0)) <= QUIET


class Keeper:
    """The one thread that asks Windows. look() -> what holds the PC awake now, as a list of words."""

    def __init__(self, look, ask=ask_windows, log=lambda m: None, every=20):
        self.look, self.ask, self.log, self.every = look, ask, log, every
        self.why, self.held = [], False
        self.trouble = None                   # the last error said, so a lasting one is one log line

    def step(self):
        """One look, on the keeper's own thread."""
        try:
            self.why = list(self.look())
            if bool(self.why) != self.held:
                if not self.ask(bool(self.why)):
                    raise OSError("Windows refused")
                self.held = bool(self.why)
                self.log(f"awake: the PC is kept awake ({', '.join(self.why)})" if self.why else "awake: the PC may sleep again")
            self.trouble = None
        except Exception as e:
            if repr(e) != self.trouble:
                self.log(f"awake: error {e!r}")
            self.trouble = repr(e)

    def run(self):
        while True:
            self.step()
            time.sleep(self.every)

    def start(self):
        threading.Thread(target=self.run, daemon=True, name="awake").start()

    def status(self):
        return {"held": self.held, "why": self.why, "trouble": self.trouble}
