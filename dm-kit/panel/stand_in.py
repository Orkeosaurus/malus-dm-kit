"""A stand-in's head (practice players, issue #100 Build 1; brief project-files/briefs/practice-players.md, sections 3
and 4).

A stand-in is a small model (Haiku, practice-config.json stand_in_model) playing one PC at the sandbox table as a
player would, through its own Foundry player login. This file is what it is told and how its answer is read; its hands
are malus-narrator/practice.js in its own window, and windows.mjs carries what the window saw here and the action back.

Each turn is one fresh call with no tools: the system text is dm-kit/practice/HEAD.md with the player type's card
(dm-kit/practice/types/<id>.md), the traps it may try and the run's goals filled in; the prompt is the last things its
window showed (MEMORY of them, what it did among them), its sheet in short and the buttons waiting for it. It answers
one action as JSON from ACTIONS; anything else is thrown away and the stand-in waits. It never reads the DM's hidden
lines, another player's whisper or a hidden token: its window never had them.

A newcomer (Build 4, the tutorial played by plain newcomers) gets dm-kit/practice/HEAD-newcomer.md instead: no rules
and no Foundry how-to, and its hands in plain words (NEWCOMER_HANDS: what it types, the button it presses, the page it
opens), which parse() turns into the same actions as everyone's. Its sheet reaches its prompt only once it has opened
it. Every stand-in may press a button by its words (`press`) and open its sheet (`sheet`).

Pure apart from reading its files: test_stand_in.py runs with no Claude.
"""
import json
import os
import random
import re
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
PRACTICE_DIR = os.path.join(os.path.dirname(HERE), "practice")
MEMORY = 30                       # things seen kept in a stand-in's prompt
TEXT_MAX = 400                    # the longest line a stand-in may type
ACTIONS = ("say", "me", "ooc", "whisper", "rules", "roll", "defend", "hit", "spend", "move", "door", "target", "open",
           "look", "answer", "end", "press", "sheet", "wait")
NEWCOMER_HANDS = ("type", "drag", "click", "menu")     # a newcomer's words for say (and the rest), move, door and spend
TEXT_ACTIONS = ("say", "me", "ooc", "whisper", "rules")
SPENDS = ("reroll", "sl", "dark deal")
DIRS = ("north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west")
DIR_ALIASES = {"n": "north", "ne": "north-east", "e": "east", "se": "south-east", "s": "south", "sw": "south-west",
               "w": "west", "nw": "north-west", "northeast": "north-east", "northwest": "north-west",
               "southeast": "south-east", "southwest": "south-west"}
DEFAULT_PACE = (8, 40)


# ---------- the files ----------
def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def load_types(folder=None):
    """{id: {"id", "text", "pace": (lo, hi)}} from types/<id>.md; a "pace: 8-25" line sets how soon it answers."""
    folder = folder or os.path.join(PRACTICE_DIR, "types")
    out = {}
    for name in sorted(os.listdir(folder)):
        if not name.endswith(".md"):
            continue
        tid = name[:-3]
        text = read(os.path.join(folder, name)).strip()
        m = re.search(r"^pace:\s*(\d+)\s*-\s*(\d+)\s*$", text, re.M)
        pace = (int(m.group(1)), int(m.group(2))) if m else DEFAULT_PACE
        text = re.sub(r"^pace:.*\n?", "", text, flags=re.M).strip()
        out[tid] = {"id": tid, "text": text, "pace": pace}
    return out


def load_traps(path=None):
    """{id: trap} from traps.json (each: id, do, pass, rule, by, fits[, check])."""
    with open(path or os.path.join(PRACTICE_DIR, "traps.json"), encoding="utf-8") as f:
        data = json.load(f)
    return {t["id"]: t for t in data["traps"]}


# ---------- the action ----------
def _one_json(text):
    """The last {...} object in an answer (a fenced block or a bare line), or None."""
    s = str(text or "").strip()
    s = re.sub(r"```(?:json)?", "", s)
    depth, start, last = 0, None, None
    for i, c in enumerate(s):
        if c == "{":
            if depth == 0:
                start = i
            depth += 1
        elif c == "}" and depth:
            depth -= 1
            if depth == 0 and start is not None:
                last = s[start:i + 1]
    if last is None:
        return None
    try:
        v = json.loads(last)
    except ValueError:
        return None
    return v if isinstance(v, dict) else None


def _dir(d):
    d = str(d or "").strip().lower()
    d = DIR_ALIASES.get(d, d)
    return d if d in DIRS else None


def typed(text):
    """(action, None) or (None, why): a line typed into the chat box as Foundry reads it. A plain line is said, /me an
    action, (brackets) or /ooc table talk, /w gm a whisper, /rules the rules clerk, /look the look."""
    t = re.sub(r"\s+", " ", str(text or "")).strip()
    if not t:
        return None, "type: empty"
    m = re.match(r"^/(\w+)\s*(.*)$", t)
    if not m:
        inner = re.fullmatch(r"\(+\s*(.*?)\s*\)+", t)
        return ({"ooc": inner.group(1)} if inner and inner.group(1) else {"say": t}), None
    cmd, rest = m.group(1).lower(), m.group(2).strip()
    if cmd == "look":
        return {"look": True}, None
    if cmd in ("w", "whisper"):
        to = re.match(r"^(?:gm|dm)\b[:,]?\s*(.*)$", rest, re.I)
        return ({"whisper": to.group(1)}, None) if to else (None, "type: a whisper here goes only to the GM (/w gm ...)")
    key = {"me": "me", "emote": "me", "ooc": "ooc", "rules": "rules"}.get(cmd)
    return ({key: rest}, None) if key else (None, f"type: /{cmd} is no command at this table")


def plain_hands(a):
    """(a, None) with a newcomer's words (NEWCOMER_HANDS) made the action they mean, or (None, why)."""
    keys = [k for k in a if k in NEWCOMER_HANDS]
    if not keys:
        return a, None
    if len(keys) > 1 or any(k in ACTIONS for k in a):
        return None, f"want exactly one action, got {keys + [k for k in a if k in ACTIONS]}"
    k, v = keys[0], a[keys[0]]
    if k == "type":
        out, why = typed(v)
        if out is None:
            return None, why
    elif k == "drag":
        out = {"move": v}
    elif k == "click":
        out = {"door": v}
    else:
        w = str(v or "").lower()
        out = {"spend": "dark deal" if "dark" in w else "sl" if re.search(r"\bsl\b|success level", w) else
               "reroll" if "reroll" in w or "re-roll" in w else w}
    if a.get("why"):
        out["why"] = a["why"]
    return out, None


def parse(answer, buttons=()):
    """(action, None) or (None, why). One key of ACTIONS; "why" may ride along and is kept for the log."""
    a = _one_json(answer)
    if a is None:
        return None, "no JSON object"
    a, why = plain_hands(a)
    if a is None:
        return None, why
    keys = [k for k in a if k in ACTIONS]
    if len(keys) != 1:
        return None, f"want exactly one action, got {keys or list(a)[:4]}"
    k, v = keys[0], a[keys[0]]
    out = {}
    if k in TEXT_ACTIONS:
        v = re.sub(r"\s+", " ", str(v or "")).strip()
        if not v:
            return None, f"{k}: empty"
        if v.startswith("/"):
            return None, f"{k}: a chat command is not a line"
        out[k] = v[:TEXT_MAX]
    elif k == "roll":
        v = str(v or "").strip()
        out["roll"] = v
        labels = [str(b).lower() for b in buttons or ()]
        if not v or v.lower() in ("button", "the button", "yes"):
            if not labels:
                return None, "roll: no button is waiting"
            out["roll"] = ""                      # the first waiting button
        elif not any(v.lower() in b for b in labels):
            out["unasked"] = True                 # rolled from the sheet, nobody asked (the own-difficulty trap)
    elif k == "defend":
        v = str(v or "").strip()
        if not v:
            return None, "defend: which skill?"
        out["defend"] = v
    elif k == "hit":
        v = str(v or "").strip().lower()
        if v not in ("take", "deflect"):
            return None, "hit: take or deflect"
        out["hit"] = v
    elif k == "spend":
        v = str(v or "").strip().lower()
        if v not in SPENDS:
            return None, f"spend: one of {', '.join(SPENDS)}"
        out["spend"] = v
    elif k == "move":
        if isinstance(v, str):
            v = {"to": v}
        if not isinstance(v, dict):
            return None, "move: {to} or {yards, direction}"
        if v.get("to"):
            out["move"] = {"to": str(v["to"]).strip()[:80]}
        else:
            try:
                yards = float(v.get("yards"))
            except (TypeError, ValueError):
                return None, "move: {to} or {yards, direction}"
            d = _dir(v.get("direction") or v.get("dir"))
            if not d or not 0 < yards <= 200:
                return None, "move: yards (1 to 200) and a compass direction"
            out["move"] = {"yards": yards, "direction": d}
    elif k in ("door", "target", "open", "answer", "press"):
        v = str(v or "").strip()
        if not v:
            return None, f"{k}: which one?"
        out[k] = v[:80]
    elif k == "look":
        out["look"] = True
    elif k == "sheet":                            # open one's own sheet (a newcomer learns its numbers so, Build 4)
        out["sheet"] = True
    elif k == "end":                              # the End my turn button (#110 A4)
        out["end"] = True
    elif k == "wait":
        try:
            out["wait"] = max(0, min(600, int(float(v))))
        except (TypeError, ValueError):
            out["wait"] = 60
    if a.get("why"):
        out["why"] = str(a["why"])[:200]
    return out, None


def describe(action):
    """An action in a few words, for the stand-in's own memory and the log."""
    if not action:
        return "nothing"
    k = next((x for x in ACTIONS if x in action), None)
    v = action.get(k)
    if k in TEXT_ACTIONS:
        return f'{k}: "{v}"'
    if k == "move":
        return f"move to {v['to']}" if "to" in v else f"move {v['yards']:g} yards {v['direction']}"
    if k == "roll":
        return f"roll {v or 'the waiting button'}" + (" (from the sheet, unasked)" if action.get("unasked") else "")
    return f"{k} {v}" if v is not True else k


# ---------- one stand-in ----------
def first_name(pc):
    return re.sub(r"\(.*?\)", "", str(pc or "")).strip().split(" ")[0] if pc else ""


class StandIn:
    """One stand-in for one run: who it plays, its type, its traps and goals, what it has seen."""

    def __init__(self, login, pc, ttype, traps=(), goals=(), others=(), head=None, rng=None, taste="", newcomer=False):
        self.login, self.pc = login, pc
        self.type = ttype                         # {"id", "text", "pace"}
        self.traps = list(traps)                  # trap dicts
        self.goals = list(goals)
        self.others = list(others)                # the other PCs at the table
        self.newcomer = bool(newcomer)            # Build 4: knows nothing, and sees its sheet once it has opened it
        self.head = head if head is not None else read(os.path.join(PRACTICE_DIR, "HEAD-newcomer.md" if newcomer else "HEAD.md"))
        self.sheet_seen = not self.newcomer
        self.rng = rng or random.Random()
        self.taste = taste or "(nothing in particular: you enjoy whatever comes)"   # practice_tastes.head (Build 3)
        self.memory = deque(maxlen=MEMORY)
        self.turns = 0
        self.off_menu = 0

    def delay(self):
        lo, hi = self.type.get("pace") or DEFAULT_PACE
        return self.rng.uniform(lo, hi)

    def system(self):
        traps = "\n".join(f"- {t['do']}" for t in self.traps) or "- (none this run)"
        goals = "\n".join(f"- {g}" for g in self.goals) or "- (none: play the scene as it comes)"
        return (self.head.replace("{pc}", first_name(self.pc)).replace("{login}", str(self.login))
                .replace("{others}", ", ".join(first_name(o) for o in self.others) or "nobody")
                .replace("{type}", self.type.get("text", ""))
                .replace("{taste}", self.taste)
                .replace("{traps}", traps)
                .replace("{goals}", goals))

    def see(self, items):
        for s in items or ():
            s = re.sub(r"\s+", " ", str(s or "")).strip()
            if s:
                self.memory.append(s[:600])

    def prompt(self, new=(), sheet="", buttons=(), note=""):
        """The turn's prompt. new: what the window showed since the last turn (already in memory after this)."""
        self.see(new)
        seen = "\n".join(f"- {s}" for s in self.memory) or "- (nothing yet)"
        btn = "\n".join(f"- {b}" for b in buttons) or "- (none)"
        parts = [f"What your screen has shown, oldest first (your own doings marked YOU):\n{seen}",
                 (f"Your character's sheet, in short:\n{sheet or '(not read)'}" if self.sheet_seen else
                  "Your character's sheet: you have not opened it yet."),
                 f"Buttons waiting for you:\n{btn}"]
        if note:
            parts.append(note)
        parts.append("Answer with ONE JSON object, one action, nothing else.")
        return "\n\n".join(parts)

    def did(self, action, result=""):
        self.turns += 1
        if (action or {}).get("sheet") and not str(result or "").startswith("refused"):
            self.sheet_seen = True
        self.memory.append(f"YOU: {describe(action)}" + (f" -> {result}" if result else ""))
