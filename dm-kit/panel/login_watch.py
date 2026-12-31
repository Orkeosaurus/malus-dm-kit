"""The bridge keeps the hidden login in (issue #168, brief project-files/briefs/one-window-player.md, decision 7).

With no Gamemaster window open the hidden "Claude" login's window is the table: it runs the fights, the Do lines, the
players' presses, the music. When it goes in the middle of a game nobody at the table can bring it back. So when Foundry
answers and no window has been the table for GONE seconds, the bridge starts claude-login.mjs, which closes what is left
of the old one and logs a new one in: at most once in AGAIN seconds and PER_NIGHT times a night. When the table is there
again it reads one "Table help" line; when the last start brought nothing, the owner's window shows TROUBLE in red
(panel.js, from GET /state "table_login").

It never starts one while a window is the table, while Foundry is closed, in the first minutes of a Malus or a Foundry that
is still starting, in the first minute after the PC slept, or while somebody else's claude-login.mjs is bringing one in (it
says so: two at once would close each other's window). Pure but for the thread: what it looks at and does is handed in
(bridge_seat.py). test_login_watch.py.
"""
import threading
import time

EVERY = 5             # s between two looks
GONE = 60             # s with no window as the table: an F5 takes less, and so does a change of table
FIRST = 300           # s from the bridge's own start in which Start Malus brings the first one in
UP = 120              # s the same from when Foundry answers again (tools\start-foundry.mjs logs one in too)
AGAIN = 300           # s between two starts
COMES = 120           # s a start, its own or another's, is given to bring the table back
PER_NIGHT, NIGHT = 3, 12 * 3600
TROUBLE = "The table's window is gone and did not come back: restart Malus (close Foundry, then the Start Malus shortcut)."
BACK = "The table's window was gone for a moment and is back. If something you pressed did not happen, press it again."


class Watch:
    """seen() -> when a window was last heard as the table (epoch, 0 for never); answers() -> is Foundry up with its
    world; start(): start the login; back(): tell the table."""

    def __init__(self, seen, answers, start, back, now=time.time, log=lambda m: None):
        self._seen, self._answers, self._start, self._back, self.now, self.log = seen, answers, start, back, now, log
        self.quiet_from = self.now() + FIRST - GONE      # nobody heard before this counts as gone
        self.looked = self.now()
        self.starts = []                                  # when, tonight
        self.waiting = None                               # the start whose window has not been heard yet
        self.trouble, self.held, self.error = None, False, None

    def step(self):
        """One look."""
        now = self.now()
        if now - self.looked > GONE:                      # nobody looked for a while: the PC slept
            self.quiet_from = max(self.quiet_from, now)
        self.looked = now
        seen = self._seen() or 0
        if now - seen < GONE:                             # a window is the table
            if self.waiting is not None and seen > self.waiting:
                self.log("login watch: the table's window is back")
                self._back()
                self.waiting = None
            self.trouble = None
            return
        if not self._answers():                           # Foundry is closed: what starts it brings the login in
            self.quiet_from = now + UP - GONE
            return
        if self.held or now - max(seen, self.quiet_from) < GONE:
            return
        self.starts = [t for t in self.starts if now - t < NIGHT]
        since = now - self.starts[-1] if self.starts else float("inf")
        if since < COMES:
            return
        if len(self.starts) >= PER_NIGHT:
            if self.trouble is None:
                self.log(f"login watch: {TROUBLE}")
            self.trouble = TROUBLE
            return
        if since < AGAIN:
            return
        self.starts.append(now)
        self.waiting = now
        self.log(f"login watch: no window has been the table for {round(now - max(seen, self.quiet_from))} s, so the hidden "
                 f"login is started again ({len(self.starts)} of {PER_NIGHT} tonight)")
        self._start()

    def look(self):
        """step(), with what goes wrong in it one log line and no more."""
        try:
            self.step()
            self.error = None
        except Exception as e:
            if repr(e) != self.error:
                self.log(f"login watch: error {e!r}")
            self.error = repr(e)

    def hold(self, on):
        """The PC test's own switch: nothing is started while it is on. In memory only."""
        self.held = bool(on)
        self.quiet_from = max(self.quiet_from, self.now())

    def coming(self):
        """claude-login.mjs has begun, whoever ran it."""
        self.quiet_from = max(self.quiet_from, self.now() + COMES - GONE)

    def run(self):
        while True:
            self.look()
            time.sleep(EVERY)

    def start(self):
        threading.Thread(target=self.run, daemon=True, name="login-watch").start()

    def status(self):
        now, seen = self.now(), self._seen() or 0
        return {"table_heard_ago": round(now - seen, 1) if seen else None, "starts": len(self.starts),
                "last_start_ago": round(now - self.starts[-1], 1) if self.starts else None, "waiting": self.waiting is not None,
                "held": self.held, "trouble": self.trouble, "error": self.error}
