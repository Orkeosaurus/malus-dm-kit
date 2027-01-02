"""The MAGI board's feed: what each of the three minds is doing now, and what it did last (spec #112 Build 2, brief
project-files/briefs/magi-names.md). Dustin's "MAGI system" board reads it off the PC every two seconds.

The bridge writes panel\\logs\\magi.json (written whole, never in part):
  {"t": <epoch seconds>,
   "minds": {"melchior" | "balthasar" | "casper": {"state": "working" | "ready" | "idle" | "off",
                                                   "doing": "<a few words, never empty>", "standin": "<mind or null>"}},
   "recent": [{"t", "mind", "job", "mode", "v", "w"}],      newest first, RECENT at most
   "emergencies": ["<text>"],
   "vote": null, or the last vote of the MAGI or the one that runs (magi_vote.board, #113): a death or a ruling in full,
           a plot vote as a kind and a count}
v is the job's verdict (approval, opposite: failed or refused, reservation: held for later, discussion: passed to
another mind) and w that other mind. The board turns a fresh verdict into its flash by itself.

Words only: never a typed line, a whisper, a brief, an answer or an error's text (a vote's question, options and reasons
are the one exception, and the table reads those too). A PC's first name is there only while
a roll of its own, which the whole table saw, is told ("telling Miri's roll"). What is private looks like anything else:
Dustin plays too, so the board never says that somebody whispered or that a roll's result is for one player's eyes.

It only looks: a thread of its own reads what the bridge's parts already know twice a second (bridge_magi.py) and what
usage.jsonl says is finished (Tail). No turn waits for it, and an error in it is one line in bridge.log.

Pure: no bridge, no Claude. Test: python -m unittest test_magi   (in the panel folder)
"""
import collections
import contextlib
import json
import os
import time

import usage_report as UR

RECENT = 14               # the jobs the board lists
BEAT_SECONDS = 5          # nothing changed: written again this often, since the board drops a feed older than 15 s
FAILING_SECONDS = 10      # the file could not be written for this long: said in bridge.log
CHECK_SECONDS = 5         # the Rule Zero check and the one on old facts ask several Haikus about one reply: their lines, this close, are one job
TAIL_BYTES = 256 * 1024   # of usage.jsonl at the start: well over RECENT jobs, also in a fight told by code

DONE = {"player": "answered the table", "raw": "answered the table", "roll": "read a roll", "alert": "a watch tripped",
        "quiet": "quiet-table check", "handover": "wrote the handover note", "startup": "started up",
        "fix": "fixed a reply", "gate": "sorted a typed line", "rulezero": "checked the DM's words", "oldfacts": "checked an old fact",
        "fight": "closed a fight", "roll:tell": "told a roll", "roll:nudge": "wrote a quiet nudge",
        "roll:watch": "told a tripped watch", "roll:back": "handed a roll back", "hand:quiet": "quiet-table check",
        "hand:reply": "picked music and names", "hand:scribe": "wrote notes for Melchior",
        "hand:tastes": "read a player's tastes", "hand:test": "answered Check Malus",
        "clerk": "answered a rules question", "clerk:quick": "made a one-click answer",
        "screen": "sorted table chat", "notes": "wrote the night's notes",
        "magi:melchior": "weighed a big call", "magi:balthasar": "weighed a big call"}
# What each mind is doing, by job. A block on the board holds 36 letters, Balthasar's 30.
CASPER = {"player": "answering the table", "raw": "answering the table", "roll": "reading a roll",
          "alert": "reading a tripped watch", "quiet": "looking at a quiet table", "fix": "fixing a change",
          "handover": "writing the handover note", "startup": "starting afresh"}
BALTHASAR = {"gate": "sorting a typed line", "rulezero": "checking the DM's words", "oldfacts": "checking an old fact", "nudgedesk": "writing a quiet nudge",
             "watchdesk": "telling a tripped watch", "fight": "telling the fight", "fight:report": "handing the fight back",
             "clerk": "answering a rules question", "clerk:quick": "making a one-click answer",
             "hand:quiet": "looking at a quiet table", "hand:reply": "picking music and names",
             "hand:scribe": "writing the night's notes", "hand:tastes": "reading what players enjoy",
             "hand:test": "answering Check Malus", "vote": "weighing a big call"}
MELCHIOR = {"screen": "sorting table chat", "notes": "writing the night's notes", "vote": "holding a vote (Opus)"}
MODES = UR.MODE_NAMES


# ---------- a job under way ----------
def roll_words(names):
    """names: the first names of the PCs whose rolls are told in one go."""
    return f"telling {len(names)} rolls" if len(names) > 1 else f"telling {names[0]}'s roll"


class Work:
    """What a mind is at now and, when its jobs leave no line in usage.jsonl, what it did last:
        with self.work.on("clerk") as job: ...       job["v"], job["w"]: its verdict, set when it did not simply go well"""

    def __init__(self, mind, words, logged=False):
        self.mind, self.words, self.logged = mind, words, logged
        self.at, self.done = {}, collections.deque(maxlen=RECENT)

    @contextlib.contextmanager
    def on(self, kind):
        key, job = object(), {"v": "approval", "w": ""}
        self.at[key] = self.words.get(kind, "at a small job")
        try:
            yield job
        except BaseException:
            job.update(v="opposite", w="")
            raise
        finally:
            del self.at[key]
            if not self.logged:
                self.done.append({"t": round(time.time(), 1), "mind": self.mind, "job": job_words(kind), "mode": "",
                                  "v": job["v"], "w": job["w"]})

    def now(self):
        """The words of the newest job under way, or None."""
        return (list(self.at.values()) or [None])[-1]


# ---------- a finished job: a line of usage.jsonl ----------
def job_words(kind):
    return DONE.get(kind) or ("fight desk turn" if kind.startswith(UR.FIGHT) else
                              "table hand job" if kind.startswith(UR.HAND) else
                              kind.replace(":", " ").replace("_", " ").replace("-", " ") or "a job")


def mind_of(rec, kind):
    """The mind a usage line belongs to, or None: code told it, or it is outside the MAGI (a practice night's players)."""
    if kind.startswith(UR.PRACTICE) or kind == UR.BLOW or rec.get("watch"):     # (a vote on `watch`: nobody sees it)
        return None
    if kind.startswith(UR.VOTE):
        return kind[len(UR.VOTE):]                       # a vote's seat, whichever model holds it
    if kind in UR.TURN_KINDS:
        return "casper"                                  # the story DM's own turn, also one that never got a model
    if kind == "fight":
        return "balthasar"                               # the fight desk's closing line carries no model
    name = UR.mind_of(rec.get("model"))                  # "Balthasar 2 (Haiku)"
    return name.split()[0].lower() if name else None


def verdict(rec, kind):
    """(verdict, the other mind of a discussion)."""
    did = str(rec.get("did") or rec.get("how") or "")
    failed = bool(rec.get("failed") or rec.get("error")) or did == "failed"
    if kind == "gate" and not failed:
        word = (str(rec.get("answer") or "").split() or [""])[0].upper()
        return ("discussion", "casper") if word == "DM" else ("reservation", "") if word == "TALK" else ("approval", "")
    if kind.startswith(UR.VOTE):
        return ("reservation" if failed else "discussion"), ""
    if did in ("dm", "back", "handback") or kind == "fight:report" or (kind == "roll:back" and not did):
        return "discussion", "casper"                    # handed to the story DM
    if did == "woke":
        return "reservation", ""                         # a nudge kept back: the table spoke first
    return ("opposite", "") if failed else ("approval", "")


def finished(rec):
    """A line of usage.jsonl as one of the feed's recent jobs, or None when it is no mind's."""
    if not isinstance(rec, dict) or not isinstance(rec.get("t"), (int, float)):
        return None
    kind = str(rec.get("kind") or "")
    mind = mind_of(rec, kind)
    if mind is None:
        return None
    v, w = verdict(rec, kind)
    return {"t": rec["t"], "mind": mind, "job": job_words(kind), "mode": MODES.get(rec.get("mode"), ""), "v": v, "w": w}


class Tail:
    """usage.jsonl read as it grows: the last RECENT finished jobs, those of before the bridge started too."""

    def __init__(self, path):
        self.path, self.at, self.jobs = path, None, []

    def read(self):
        try:
            size = os.path.getsize(self.path)
        except OSError:
            return self.jobs                             # none yet
        if self.at is None or size < self.at:            # the start, or a log begun again
            self.at, self.jobs = max(0, size - TAIL_BYTES), []
        if size > self.at:
            with open(self.path, "rb") as f:
                f.seek(self.at)
                new = f.read(size - self.at)
            whole = new.rfind(b"\n") + 1                 # a line still being written waits for its end
            self.at += whole
            for line in new[:whole].splitlines():
                try:
                    job = finished(json.loads(line))
                except ValueError:                       # the first line of the tail, cut in half
                    continue
                if job and not self.same_check(job):
                    self.jobs.append(job)
            del self.jobs[:-RECENT]
        return self.jobs

    def same_check(self, job):
        """Another call of a Rule Zero check (or an old-facts check) that is listed already: it went well when one of its calls did."""
        if job["job"] not in (DONE["rulezero"], DONE["oldfacts"]):
            return False
        for i, j in enumerate(self.jobs):
            if (j["job"], j["mode"]) == (job["job"], job["mode"]) and 0 <= job["t"] - j["t"] < CHECK_SECONDS:
                if job["v"] == "approval":
                    self.jobs[i] = {**j, "v": "approval"}
                return True
        return False


# ---------- the file ----------
class Feed:
    """magi.json. tick(look, now) writes it when something changed, or as a sign of life."""

    def __init__(self, path, usage_log):
        self.path, self.tail = path, Tail(usage_log)
        self.last, self.wrote, self.failing = None, 0.0, None

    def tick(self, look, now):
        """look: {"minds", "recent": the jobs with no usage line, "emergencies", "vote"} as they are now. True when it wrote."""
        recent = sorted(self.tail.read() + look["recent"], key=lambda r: r["t"], reverse=True)[:RECENT]
        what = {"minds": look["minds"], "recent": recent, "emergencies": look["emergencies"], "vote": look.get("vote")}
        if what == self.last and now - self.wrote < BEAT_SECONDS:
            return False
        tmp = self.path + ".tmp"
        try:
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump({"t": round(now, 1), **what}, f, ensure_ascii=False)
            os.replace(tmp, self.path)
        except OSError:                                  # the board has it open (Windows): at the next look
            self.last, self.failing = None, now if self.failing is None else self.failing
            if now - self.failing > FAILING_SECONDS:
                raise                                    # no board holds it that long: a full disk, a denied folder
            return False
        self.last, self.wrote, self.failing = what, now, None
        return True
