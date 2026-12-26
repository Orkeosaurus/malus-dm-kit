"""Why the DM stopped, in words for the table, and how much of the Claude plan is used (issue #137, brief
project-files/briefs/dm-stopped.md). Pure: bridge_stopped.py feeds it what Claude Code writes, malus-narrator/dm-stopped.js
shows it. The words leave the time open, {when}: each window puts its own local time there.
Tested in test_dm_stopped.py, with what Claude Code 2.1.358 really wrote.
"""
import math
import re
import time

KINDS = ("limit", "signin", "servers", "offline", "timeout", "died", "start", "other")
LASTING = ("limit", "signin")     # the next line would fail too: the table is told once, whoever's turn failed
WINDOWS = {"five_hour": "5-hour", "seven_day": "weekly", "seven_day_opus": "weekly Opus", "seven_day_sonnet": "weekly Sonnet"}
LIMIT = re.compile(r"hit your .{0,40}limit|usage limit reached", re.I)
SIGNED_OUT = re.compile(r"not logged in|run /login|failed to authenticate", re.I)
OFFLINE = re.compile(r"connection|ECONN|ENOTFOUND|EAI_AGAIN|getaddrinfo|timed out", re.I)
LOST = " The last line said to it got no answer, so say it again then."


def number(x):
    """x, or None when Claude Code wrote something else than a number there."""
    return x if isinstance(x, (int, float)) else None


def window_name(window):
    return WINDOWS.get(window) or str(window or "usage").replace("_", " ")


def out_of(limit):
    """The window a rate_limit_event's rate_limit_info says is used up, {"window", "until"}, or None. A window can be used
    up while the event says "allowed": the plan's extra usage pays then, and the DM goes on."""
    if not isinstance(limit, dict) or limit.get("status") != "rejected":
        return None
    return {"window": limit.get("rateLimitType") or "usage", "until": number(limit.get("resetsAt"))}


def why(how="error", ev=None, limit=None, detail=""):
    """Which stop it is: {"kind", ...}. how: "error" (ev is Claude Code's result), "timeout", "died" (its process ended),
    "start" (it could not be started). limit: the last rate_limit_info of that turn."""
    ev = ev or {}
    said = str(ev.get("result") or "") or " ".join(map(str, ev.get("errors") or [])) or str(detail or "")
    status, err = number(ev.get("api_error_status")) or 0, ev.get("api_error")
    out = out_of(limit)
    if out or err == "usage_limit_reached" or LIMIT.search(said):
        out = out or {"window": "seven_day" if "weekly" in said.lower() else "five_hour" if "5-hour" in said else None,
                        "until": None}
        return {"kind": "limit", **out}
    if err == "no_credential" or status == 401 or SIGNED_OUT.search(said):
        return {"kind": "signin"}
    if status == 429 or status >= 500:
        return {"kind": "servers"}
    if err == "connection_failed" or OFFLINE.search(str(ev.get("result") or "")):
        return {"kind": "offline"}
    if how != "error":
        return {"kind": how}
    return {"kind": "other", "said": re.sub(r"\s+", " ", said).strip()[:200]}


def same(a, b):
    """Is it one and the same stop? A reset time that wavers by some minutes is no news."""
    return bool(a and b) and a["kind"] == b["kind"] and abs((a.get("until") or 0) - (b.get("until") or 0)) < 600


# ---------- its words ----------
def words(stop, lost=False):
    """{"say": the line for the table's chat, "strip": the status line}, each with {when} where a known time goes.
    lost: a line of the table's own got no answer (a passing stop is told only then)."""
    kind, until = stop["kind"], stop.get("until")
    if kind == "limit":
        name = f"{window_name(stop['window'])} limit" if stop.get("window") else "limit"
        say = f"The DM has stopped: the Claude plan it runs on has reached its {name}. "
        say += "It should be back {when}." if until else "It is back when that limit resets."
        return {"say": say + (LOST if lost else ""),
                "strip": "The DM has stopped. Back {when}." if until else f"The DM has stopped: its {name} is reached."}
    if kind == "signin":
        return {"say": "The DM has stopped: Claude is signed out on the Gamemaster's PC. It is back as soon as the Gamemaster "
                       "has signed in again (in a Command Prompt: claude auth login)." + (LOST if lost else ""),
                "strip": "The DM has stopped: Claude is signed out."}
    say = {
        "servers": "The DM couldn't answer: Claude's own servers are overloaded or failing. That mostly passes in a few "
                   "minutes. Say your last line again then.",
        "offline": "The DM couldn't answer: the Gamemaster's PC can't reach Claude over the internet. Say your last line "
                   "again once it can.",
        "timeout": "The DM took more than 15 minutes over that, so it was started again. Say your last line again.",
        "died": "The DM stopped in the middle of its answer. It starts again by itself: say your last line again.",
        "start": "The DM could not be started on the Gamemaster's PC. If saying your last line again doesn't help, the "
                 "Gamemaster closes the DM and runs Start Malus again.",
    }.get(kind) or f"The DM couldn't answer (Claude Code said: \"{stop.get('said') or 'nothing'}\"). Say your last line again."
    return {"say": say, "strip": "The DM couldn't answer. Say your last line again."}


def when(until, now):
    """A time to come on this PC's clock, as the end of a sentence: "at 8:55 PM", "tomorrow at 2:10 AM", "Tuesday at 7:00 PM".
    Rounded up to the minute, so nobody tries a moment too early."""
    t = time.localtime(math.ceil(until / 60) * 60)
    at = f"at {t.tm_hour % 12 or 12}:{t.tm_min:02d} {'AM' if t.tm_hour < 12 else 'PM'}"
    today = time.localtime(now)
    days = round((time.mktime(t[:3] + (12, 0, 0, 0, 0, -1)) - time.mktime(today[:3] + (12, 0, 0, 0, 0, -1))) / 86400)
    if days < 1:
        return at
    if days == 1:
        return f"tomorrow {at}"
    return f"{time.strftime('%A', t)} {at}" if days < 7 else f"{time.strftime('%B', t)} {t.tm_mday} {at}"


def fill(text, until, now):
    """The words with this PC's time in them, for the panel's log, Check Malus and the MAGI board."""
    return text.replace("{when}", when(until, now)) if until else text


# ---------- how much of the plan is used ----------
class ClaudePlan:
    """What Claude Code last said of the plan's limits, whichever of the bridge's calls heard it. One per bridge."""

    def __init__(self, log=None):
        self.log = log or (lambda line: None)
        self.t, self.windows, self.out, self.said = None, {}, None, None

    def heard(self, info, now, dm=False):
        """A rate_limit_event's rate_limit_info (each answer has one). dm: the DM's own, not a small call's. A limit that was
        reached is over when the DM is answered, or when any answer names that window again: a limit of the DM's own
        model says nothing in the answers of another."""
        if not isinstance(info, dict):
            return
        seen = info.get("unifiedWindows")
        if not isinstance(seen, dict):               # an older Claude Code names one window at a time
            seen = {info.get("rateLimitType"): {k: info.get(k) for k in ("utilization", "resetsAt", "status")}}
        found = {k: {"used": round(w["utilization"] * 100), "resets": number(w.get("resetsAt")),
                     "warn": w.get("status") == "allowed_warning"}
                 for k, w in seen.items() if k and isinstance(w, dict) and isinstance(w.get("utilization"), (int, float))}
        out = out_of(info)
        if not found and not out:
            return
        self.t, self.windows = now, {**self.windows, **found}
        if out or dm or (self.out and (self.out["window"] in found or not self.out["until"])):
            self.out = out
        line = self.line(now)
        if line != self.said:
            self.said = line
            self.log(line)

    def view(self, now):
        """{"t", "windows": [{window, name, used (percent), resets, warn}], "out": {window, name, until} or None}, or None
        when nothing was heard yet. A window whose reset has passed is left out: its new share is not known."""
        if self.t is None:
            return None
        left = [{"window": k, "name": window_name(k), **w} for k, w in self.windows.items() if not w["resets"] or w["resets"] > now]
        out = self.out if self.out and (not self.out["until"] or self.out["until"] > now) else None
        return {"t": self.t, "windows": left, "out": {**out, "name": window_name(out["window"])} if out else None}

    def line(self, now):
        return shares(self.view(now)["windows"], now)


def shares(windows, now):
    """"5-hour 31% (resets at 8:55 PM), weekly 62% (resets Tuesday at 7:00 PM)"."""
    return ", ".join(f"{w['name']} {w['used']}%" + (f" (resets {when(w['resets'], now)})" if w["resets"] else "") for w in windows)
