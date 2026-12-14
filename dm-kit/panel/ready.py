"""The ready check (thread "Add ready checks and emotes, fix roll claiming", 2026-11-20; brief
project-files/briefs/ready-check-bubbles-rolls.md, part A; Dustin's answers: all recommended).

The DM starts one with a line in its reply, never shown or spoken:
    > Table: ready check
    > Table: ready check: the session starts
or Dustin's GM login starts one from the panel. Every login that plays a PC gets a popup
(malus-narrator/ready.js) with "Ready" and "Give me a minute". While it is open the table state is
"ready" (no quiet nudge, table chat held, as in a huddle). It closes when everyone expected has
pressed Ready, or when the GM presses "Start anyway"; the DM then gets one line and plays on.
After two minutes the DM gets one nudge with who is still missing.

Who is expected comes from Foundry: the table's GM window (the GM login, else the hidden Claude
login) sends the list of logged-in players who play a PC while a check is open.
Pure state, no threads and no I/O: bridge.py holds one per mode and acts on what it returns.
Test: test_ready.py."""
import re

READY_LINE = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*Table[ \t]*:[ \t]*\**[ \t]*ready[ \t-]*check\b[ \t]*\**[ \t]*(?::[ \t]*(.*?))?[ \t]*\**[ \t]*$\n?",
                        re.I | re.M)
NUDGE_SECONDS = 120          # the DM hears once who is still missing
DM_GAP_SECONDS = 600         # the DM's line is ignored within ten minutes of the last check
SHOW_CLOSED_SECONDS = 15     # a closed check stays in /state this long, so every window sees it close
ANSWERS = ("ready", "minute")

DONE = "[Ready check: everyone is ready ({names}). Nobody typed this. Play on from where you stopped.]"
NUDGE = ("[Ready check: two minutes and still waiting for {names}. Nobody typed this. Ask once, in one short line, "
         "then wait; the check stays open.]")
ANYWAY = "[Ready check: the GM started anyway. Not ready yet: {names}. Nobody typed this. Play on.]"
ANYWAY_ALL = "[Ready check: the GM started anyway; everyone had answered. Nobody typed this. Play on.]"
# Fortune at a session's start (issue #90, Core p. 170): code sets it in Foundry as the check closes (ready.js)
FORTUNE = "[From the DM Helper: {line} Done by code as the check closed: don't set Fortune yourself. Nobody typed this.]"
OPEN_NOTE = "[A ready check is open; still waiting for {names}.]"
# the session's start (issue #27, opening.py): the reason has the words "session" and "start" ("the session starts")
SESSION_START = (re.compile(r"\bsession\b", re.I), re.compile(r"\bstart", re.I))


def is_session_start(reason):
    """A ready check whose reason is the session's start: the one that plays the spoken opening when it closes."""
    return all(rx.search(str(reason or "")) for rx in SESSION_START)


def take_ready_line(text):
    """Cut "> Table: ready check[: why]" lines out of a DM reply. Returns (text, why or None)."""
    found = READY_LINE.findall(text or "")
    if not found:
        return text, None
    rest = re.sub(r"\n{3,}", "\n\n", READY_LINE.sub("", text)).strip()
    return rest, (found[-1] or "").strip().strip("*").strip()


def _names(people):
    names = [p.get("name") or "someone" for p in people]
    if len(names) <= 1:
        return "".join(names) or "nobody"
    return ", ".join(names[:-1]) + " and " + names[-1]


class ReadyCheck:
    def __init__(self):
        self.cur = None           # the open (or just closed) check
        self.last_start = None
        self.seq = 0

    # ---------- starting and answering ----------
    def start(self, reason, by, now, from_dm=False):
        """Open a check. Returns (ok, why not). The DM's line is refused while one is open or within ten
        minutes of the last one; the GM's button opens a new one any time (it replaces an open one)."""
        if from_dm:
            if self.is_open():
                return False, "a ready check is already open"
            if self.last_start is not None and now - self.last_start < DM_GAP_SECONDS:
                return False, "the last ready check was under ten minutes ago"
        self.seq += 1
        self.cur = {"id": f"rc{self.seq}-{int(now)}", "reason": str(reason or "").strip()[:200], "by": str(by or "the DM"),
                    "started": now, "answers": {}, "expected": None, "nudged": False, "closed": None, "closed_at": None}
        self.last_start = now
        return True, ""

    def is_open(self):
        return bool(self.cur) and not self.cur["closed"]

    def answer(self, check_id, user_id, name, answer, now):
        """A login's answer. Returns the events it causes (see _events)."""
        c = self.cur
        if not self.is_open() or check_id not in (None, "", c["id"]) or answer not in ANSWERS or not user_id:
            return []
        c["answers"][str(user_id)] = {"name": str(name or "someone"), "answer": answer, "t": now}
        return self._check_done(now)

    def expect(self, check_id, people, now, fortune=None):
        """Who should answer: [{id, name}] from the table's GM window. Returns the events it causes. fortune: the line
        that window made of what each PC's Fortune goes back to when a session-start check closes (issue #90)."""
        c = self.cur
        if not self.is_open() or check_id not in (None, "", c["id"]) or not isinstance(people, list):
            return []
        if fortune is not None:
            c["fortune"] = re.sub(r"\s+", " ", str(fortune or "")).strip()[:300]
        clean = []
        for p in people:
            if isinstance(p, dict) and p.get("id"):
                clean.append({"id": str(p["id"]), "name": str(p.get("name") or "someone")})
        c["expected"] = clean
        return self._check_done(now)

    def anyway(self, by, now):
        """The GM starts without waiting. Returns the events it causes."""
        if not self.is_open():
            return []
        missing = self.missing()
        self._close("anyway", now)
        return [("anyway", ANYWAY.format(names=_names(missing)) if missing else ANYWAY_ALL)]

    def cancel(self, now):
        """Closed without a word to the DM (a new conversation, the GM's own cancel)."""
        if self.is_open():
            self._close("cancelled", now)

    def fortune_note(self):
        """The line a session-start check's closing prompt carries: what code set each PC's Fortune to ("" when the
        check is not the session's start, or the table's window sent none)."""
        c = self.cur
        if not c or not is_session_start(c.get("reason")) or not c.get("fortune"):
            return ""
        return FORTUNE.format(line=c["fortune"])

    # ---------- the clock ----------
    def tick(self, now):
        """Called twice a second. Returns the events due: one nudge after two minutes."""
        c = self.cur
        if not self.is_open():
            return []
        if not c["nudged"] and now - c["started"] >= NUDGE_SECONDS:
            missing = self.missing()
            if c["expected"] is not None and missing:
                c["nudged"] = True
                return [("nudge", NUDGE.format(names=_names(missing)))]
        return []

    # ---------- reading it ----------
    def missing(self):
        c = self.cur
        if not c or c["expected"] is None:
            return []
        return [p for p in c["expected"] if c["answers"].get(p["id"], {}).get("answer") != "ready"]

    def player_note(self):
        """One line to put on top of a player's message while a check is open ("" when none)."""
        if not self.is_open():
            return ""
        missing = self.missing()
        return OPEN_NOTE.format(names=_names(missing)) if missing else ""

    def view(self, now):
        """The check as every panel sees it in /state, or None."""
        c = self.cur
        if not c or (c["closed"] and now - (c["closed_at"] or now) > SHOW_CLOSED_SECONDS):
            return None
        return {"id": c["id"], "reason": c["reason"], "by": c["by"], "open": not c["closed"], "closed": c["closed"],
                "age": round(now - c["started"], 1),
                "expected": list(c["expected"] or []),
                "answers": {k: {"name": v["name"], "answer": v["answer"]} for k, v in c["answers"].items()},
                "missing": [p["name"] for p in self.missing()], "session": is_session_start(c["reason"]),
                "fortune": c.get("fortune") or ""}

    # ---------- inside ----------
    def _check_done(self, now):
        c = self.cur
        if c["expected"] and not self.missing():
            self._close("ready", now)
            return [("done", DONE.format(names=_names(c["expected"])))]
        return []

    def _close(self, how, now):
        self.cur["closed"] = how
        self.cur["closed_at"] = now
