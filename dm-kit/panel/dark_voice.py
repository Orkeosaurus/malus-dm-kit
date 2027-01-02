"""Corruption whispers (issue #187, brief project-files/briefs/corruption-whispers.md): something that is not the character
starts to talk to one player as their character's Corruption climbs. Code decides when, the DM writes what.

  wanted()       how many a session: one from half of what the character can bear, two from three quarters, three at the
                 limit or past it (a table rule: the book gives no step)
  Sheet          panel/state-dark-voice.json: this session's asks, whispers and bargains of each character. A session is
                 counted as the spotlight's nights are (spotlight.py): a new one after session_gap_hours without a prompt
  Sheet.due()    whom something may whisper to now, one at a time; the caller has seen to it that the moment is quiet
  nudge()        the one line on the DM's next prompt. It costs no turn: the DM answers it inside a reply it writes anyway.
                 One it leaves out is asked for again later (told "or leave it", the DM left it twice of twice: PC test 01-01)
  marked(), take()  the DM's answer, inside its usual [whisper <PC>] block: "Voice: <words>", and at most one last line
                 "Bargain: <the act>" (Dark Whispers, Core p. 183: once a session, the player's choice alone)
  clean()        the characters as dark-voice.js reports them with POST /hand-state

What the voice says of the character's own mind is cut by rule_zero.outside(). The bridge's part is bridge_dark_voice.py, the
player's card in malus-narrator/dark-voice.js. Pure: no bridge, no clock, no model. Names no player, character or campaign.
Private: the file and the log lines hold counts and times, never a word of a whisper. Test: test_dark_voice.py.
"""
import json
import os
import re

MODES = ("campaign", "tutorial")
FIRST = 20 * 60          # the first one comes no sooner than this into the session
APART = 40 * 60          # and this lies between two to one character
AGAIN = 15 * 60          # the DM left the line alone: asked again after this
OPEN = 30 * 60           # an answer this late is still an answer
TALK = 5 * 60            # a whisper to or from that player this recent: a private talk is open


def first(name):
    return (re.sub(r"\(Tutorial\)", "", str(name or ""), flags=re.I).split() or [""])[0]


def key(name):
    """A character's first name, in lower case: what the sheet and the DM's whisper know it by."""
    return first(name).lower()


def clean(rows):
    """The characters with Corruption, as the table's window reports them, or []."""
    out = []
    for r in rows if isinstance(rows, list) else []:
        if not isinstance(r, dict) or not key(r.get("pc")):
            continue
        try:
            value, most = int(r.get("value") or 0), int(r.get("max") or 0)
        except (TypeError, ValueError):
            continue
        if value > 0 and most > 0:
            out.append({"pc": str(r["pc"])[:60], "user": str(r.get("user") or "")[:60], "value": value, "max": most,
                        "cause": re.sub(r"\s+", " ", str(r.get("cause") or "")).strip()[:120],
                        **{k: r.get(k) is True for k in ("off", "owed", "open")}})
    return out[:12]


def wanted(value, most):
    """How many whispers a session this much Corruption brings."""
    if most <= 0 or value * 2 < most:
        return 0
    return 3 if value >= most else 2 if value * 4 >= most * 3 else 1


def row_of(rows, name):
    """The reported character a whisper's name means: its own name, or its player's login."""
    k = key(name)
    return next((r for r in rows if key(r["pc"]) == k), None) or next((r for r in rows if k and key(r["user"]) == k), None)


# ---------- the DM's answer ----------
VOICE = re.compile(r"^[ \t]*[*_]*Voice[*_]*[ \t]*:[*_]*[ \t]*", re.I | re.M)
BARGAIN = re.compile(r"^[ \t]*[*_]*Bargain[*_]*[ \t]*:[*_]*", re.I | re.M)
TAG = re.compile(r"\{[^{}\n]{1,60}\}[ \t]*")          # {Name/voice}: a voice from outside has no name


def marked(body):
    return bool(VOICE.search(body or "") or BARGAIN.search(body or ""))


def take(body):
    """(its words, the act of its bargain or ""): the marks are for code, no player reads them."""
    words, *acts = BARGAIN.split(body or "")          # the last line, to the end: a long act may run over two
    words = TAG.sub("", VOICE.sub("", words))
    act = next((a for a in (re.sub(r"\s+", " ", x).strip("*_ ") for x in acts) if a), "")
    return re.sub(r"\n\s*\n+", "\n", words).strip(), act[:240]


# ---------- what the DM is told ----------
def nudge(row, bargain=True):
    """The line on the DM's next prompt. bargain: this session's has not been offered yet."""
    who = first(row["pc"])
    came = f"; the points came last from {row['cause']}" if row["cause"] else ""
    offer = ("If it fits, a last line \"Bargain: <one act>\" offers to take 1 point for that act (Core p. 183), once a session."
             if bargain and row["value"] > 0 else "No bargain: this session's was offered.")
    return (f"- Something may whisper to {who} now (Corruption {row['value']} of {row['max']}{came}): write it with this answer. "
            f"After your words to the table, a [whisper {who}] block whose first line is \"Voice: <its words>\": one or two "
            f"sentences, a voice outside them, never their own thought, wish or feeling. {offer} Leave it out only if this answer "
            "starts a fight or calls a test: code asks again later. Yours alone: tell nobody that code asked.")


def not_sent(name, why):
    return f"- Your voice to {name} was not sent: {why}."


NOT_ONE = "it speaks to one character alone"
SWITCHED_OFF = "their player wants no whispers for their character. Say nothing of it"
NOT_ASKED = "code says when something may whisper, with its own line on your prompt"

NOT_QUIET = "the moment is not quiet any more (a fight, a test waiting, or a private talk or a bargain still open with them)"
NO_WORDS = "it had no words of its own. A bargain needs one or two sentences before it"


def no_bargain(name):
    return (f"- Code refused the bargain in your whisper to {name}: one a session, and this session's was offered. The whisper "
            "went without it; do not offer it another way.")


def unmarked(name):
    return (f"- Your whisper to {name} went out as your own private note, read aloud to them. If it was meant as the voice code asked "
            "for: that one's first line is \"Voice: <its words>\".")


def answered(name, act, state, value, most):
    """A player's answer to the bargain (dark-voice.js)."""
    said = f"- Corruption whispers, yours alone: {first(name)}'s player {'took' if state == 'taken' else 'refused'} the bargain (\"{' '.join(str(act or '').split())[:240]}\"). "
    if state == "taken":
        return said + (f"Code took the 1 Corruption point off: now {value} of {most}. The act is theirs to play: never play it for them, and "
                       "do not tell the table of it.")
    return said + "Nothing comes of it: no price and no pressure, and do not bring it up again."


# ---------- the session's count ----------
class Sheet:
    """One mode's session: {"began", "last", "pcs": {key: {"sent": [t], "asked": t or None, "bargain": t or None}}}."""

    def __init__(self, path, mode, gap_seconds=6 * 3600):
        self.path, self.mode, self.gap = path, "tutorial" if mode == "tutorial" else "campaign", float(gap_seconds)

    def _all(self):
        try:
            with open(self.path, encoding="utf-8") as f:
                d = json.load(f)
        except (OSError, ValueError):
            d = {}
        return {m: d[m] for m in MODES if isinstance(d, dict) and isinstance(d.get(m), dict)}

    def load(self):
        return self._all().get(self.mode)

    def _save(self, s):
        d = self._all()
        d.pop(self.mode, None)
        if s:
            d[self.mode] = s
        with open(self.path + ".tmp", "w", encoding="utf-8", newline="\n") as f:
            json.dump(d, f, indent=1)
        os.replace(self.path + ".tmp", self.path)

    def _now(self, now):
        """The session in hand, a new one when the last went quiet for the gap."""
        s = self.load()
        if not s or now - float(s.get("last") or 0) > self.gap:
            s = {"began": now, "pcs": {}}
        s["last"] = now
        return s

    @staticmethod
    def _pc(s, name):
        return s["pcs"].setdefault(key(name), {"sent": [], "asked": None, "bargain": None})

    def due(self, rows, now, talking=()):
        """The character something may whisper to now, as its row with "bargain": may one be offered; or None. talking: the
        keys of those with a private talk open. The one who has had the fewest goes first, then the worse off."""
        s = self._now(now)
        ready = []
        for r in rows:
            p = self._pc(s, r["pc"])
            had = p["sent"]
            if r["off"] or r["owed"] or r["open"] or key(r["pc"]) in talking or len(had) >= wanted(r["value"], r["max"]):
                continue
            if now - (had[-1] if had else s["began"]) < (APART if had else FIRST) or now - (p["asked"] or 0) < AGAIN:
                continue
            ready.append((len(had), -r["value"] / r["max"], p["asked"] or 0, r, p))
        if ready:
            _, _, _, r, p = min(ready, key=lambda x: x[:3])
            p["asked"] = now
        self._save(s)
        return {**r, "bargain": not p["bargain"]} if ready else None

    def asked(self, name, now):
        """Code's own ask for this character still stands: a voice may be sent."""
        p = ((self.load() or {}).get("pcs") or {}).get(key(name)) or {}
        t = p.get("asked")
        return bool(t) and 0 <= now - t < OPEN and not any(x >= t for x in p.get("sent") or [])

    def offered(self, name):
        """This session's bargain for this character was offered already."""
        return bool((((self.load() or {}).get("pcs") or {}).get(key(name)) or {}).get("bargain"))

    def sent(self, name, now, bargain=False):
        s = self._now(now)
        p = self._pc(s, name)
        p["sent"].append(now)
        if bargain:
            p["bargain"] = now
        self._save(s)

    # ---------- the PC test, and a sandbox reset ----------
    def ask(self, name, now):
        """Asked for this character now, whatever the count says."""
        s = self._now(now)
        self._pc(s, name)["asked"] = now
        self._save(s)

    def shift(self, seconds):
        """The session's clock moved on: every time in it put that much earlier. False with no session in hand."""
        s = self.load()
        if not s:
            return False
        s["began"] -= seconds
        for p in s["pcs"].values():
            p["sent"] = [t - seconds for t in p["sent"]]
            for k in ("asked", "bargain"):
                p[k] = p[k] - seconds if p[k] else None
        self._save(s)
        return True

    def forget(self):
        if self.load():
            self._save(None)
