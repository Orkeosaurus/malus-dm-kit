"""Gather the table before the DM answers (2026-11-25, brief project-files/briefs/gather-table.md, issue #57).

When two or three players type within a few seconds of each other, the story DM answers them in one turn, not one turn
each. Two parts, both here; the bridge (bridge.py) owns the inbox and the turns and asks this module what waits, when it
goes and what one turn's prompt says:

- The hold (Dustin's decisions 1 to 3). A typed line for the DM waits only while another player at the table is really
  typing (malus-narrator/typing.js -> POST /typing), and never longer than wait_seconds from when it was typed. Lines
  that come while it is open join it, in order; it lets go of them as one turn when nobody is typing any more, at
  wait_seconds, when every player at the table has a line in, when a fight starts, or when another turn for the DM is
  about to start (a roll result rides along with the held lines). Playing alone, in a fight, with the fight desk, with
  the wait at 0, or while the DM is busy or has something queued, nothing waits. A private whisper never waits.
- Together while the DM is busy (decision 4, the #25 Build 1 piece). When the worker takes a line from the inbox it
  takes every other line already waiting there that may ride along: players' lines (also [OOC chat] lines for the DM),
  roll results and fight result lines, in order, up to max_lines. A private whisper is stepped over (it keeps its
  place, a turn of its own); anything else that may not ride (an alert, a quiet-table nudge, a handover, a ready
  check's word, "Combat started") ends the search, so nothing is answered before something that came ahead of it.

Generic: nothing here knows a campaign, a PC or a player. Settings: panel\\gather-config.json, read on each use, changed
on Dustin's word only (no panel button). Log: panel\\logs\\gather.log, one JSON line per hold.
"""
import json, os, re, threading, time

DEFAULTS = {"wait_seconds": 15, "grace_seconds": 0.8, "typing_fresh_seconds": 6, "merge_busy": True, "max_lines": 8,
            "roll_wait_seconds": 4,      # a test's first result waits this long for the others it names (overtaken.py)
            "breath_seconds": 1}         # in a fight the worker takes a roll or a table event this long after it finds it, with what came in behind it (#234)
LIMITS = {"wait_seconds": (0, 60), "grace_seconds": (0, 5), "typing_fresh_seconds": (1, 30), "max_lines": (1, 20),
          "roll_wait_seconds": (0, 30), "breath_seconds": (0, 5)}
SEEN_SECONDS = 600          # someone who sent a typing signal this lately is at the table (as well as hand.js's players)
PENDING_SECONDS = 30        # a line on its way through the gatekeeper counts as typing at most this long
HEAD = "[These came in together, in this order. Nobody waited for an answer in between. Answer them in one reply.]"
ROLL_HEAD = "[Roll made in Foundry] "            # the head a roll result has on its own (bridge._compose)
NOTE_LINE = re.compile(r"^\[[^\[\]\n]*\]$")      # a whole-line note on top of a player's line (back from a huddle, ...)
VIEW_PC = re.compile(r"^\s*\[In view of (.+?), from")
FIGHT_STARTED = re.compile(r"^\s*Combat started\b")   # combat.js's word to the DM (scene.FIGHT_STARTED)


_CACHE = {}                 # path -> ((mtime, size), settings): read again only when the file changes


def load_config(path):
    """gather-config.json with the defaults for anything missing or out of range. A missing or broken file is the
    defaults (never written here: the file is in the repo and changes on Dustin's word)."""
    try:
        st = os.stat(path)
        stamp = (st.st_mtime_ns, st.st_size)
    except OSError:
        return dict(DEFAULTS)
    hit = _CACHE.get(path)
    if hit and hit[0] == stamp:
        return dict(hit[1])
    c = _read_config(path)
    _CACHE[path] = (stamp, c)
    return dict(c)


def _read_config(path):
    c = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            data = json.load(f)
    except Exception:
        return c
    if not isinstance(data, dict):
        return c
    for k, d in DEFAULTS.items():
        v = data.get(k)
        if isinstance(d, bool):
            if isinstance(v, bool):
                c[k] = v
        elif isinstance(v, (int, float)) and not isinstance(v, bool):
            lo, hi = LIMITS[k]
            if lo <= v <= hi:
                c[k] = int(v) if isinstance(d, int) and k == "max_lines" else v
    return c


def pc_key(name):
    """One PC however a source spells it: the first name, lower case, without the sandbox's "(Tutorial)"."""
    s = re.sub(r"\(tutorial\)", " ", str(name or ""), flags=re.I).strip().lower()
    return s.split()[0] if s else ""


def waiting_line(names):
    """The status line while the DM waits: "waiting for Sable to finish typing" (two: "Sable and Riki"; more: "the
    others"). None when nobody is named."""
    names = [n for n in dict.fromkeys(str(n) for n in names if n)]
    if not names:
        return None
    who = names[0] if len(names) == 1 else " and ".join(names) if len(names) == 2 else "the others"
    return f"waiting for {who} to finish typing"


# ---------- what an inbox item is ----------
def expand(item):
    """The items one inbox item stands for: a batch's own, else itself."""
    return list(item[1]) if item and item[0] == "batch" else [item]


def held_of(item):
    """How long a batch's first line waited in the hold, in ms (None for anything that never waited)."""
    if item and item[0] == "batch" and len(item) > 3 and isinstance(item[3], dict):
        return item[3].get("held_ms")
    return None


def is_whisper(item):
    return item[0] == "raw" and len(item) > 2 and bool(item[2])


def rides(item):
    """"ride" (a player's line, a roll result, a fight line, a batch of them), "whisper" (stepped over: it keeps its
    place) or "stop" (anything else: lines behind it never go ahead of it)."""
    k = item[0]
    if k in ("batch", "player"):
        return "ride"
    if k == "roll":
        return "stop" if FIGHT_STARTED.match(str(item[1] or "")) else "ride"
    if is_whisper(item):
        return "whisper"
    return "stop"


def lines_in(item):
    """How many typed lines and rolls an item answers (usage.jsonl "lines")."""
    return sum(1 for it in expand(item) if it[0] in ("player", "roll") or is_whisper(it))


def riders(first, waiting, max_lines):
    """The worker took `first`; `waiting` is the rest of the inbox, oldest first. Returns (group, left): the items that
    go in one turn (first's own lines, then every item that may ride, in order, up to max_lines lines in all) and what
    stays in the inbox, in its order."""
    group = expand(first)
    if rides(first) != "ride":
        return group, list(waiting)
    left = []
    for i, it in enumerate(waiting):
        r = rides(it)
        if r == "whisper":
            left.append(it)
            continue
        if r == "stop" or len(group) + len(expand(it)) > max_lines:
            left.extend(waiting[i:])
            break
        group.extend(expand(it))
    return group, left


def split_notes(text):
    """A player's line as queued: (the whole-line notes on top of it, the line itself)."""
    lines = str(text or "").split("\n")
    i = 0
    while i < len(lines) - 1 and NOTE_LINE.match(lines[i].strip()):
        i += 1
    return [l.strip() for l in lines[:i]], "\n".join(lines[i:])


def merged(items):
    """One turn's text for several items: (turn kind, text, extra). Each line keeps the head it has today; the notes on
    top of the lines (back from a huddle, a ready check open) come once, above the HEAD line; each PC's "In view" block
    rides once (the newest), in the order the PCs first spoke."""
    notes, lines, views, order = [], [], {}, []
    for it in items:
        kind, text = it[0], str(it[1] or "")
        extra = it[3] if len(it) > 3 and isinstance(it[3], dict) else {}
        if kind in ("player", "raw"):
            top, body = split_notes(text)
            notes += [n for n in top if n not in notes]
            lines.append(body)
        else:
            lines.append(ROLL_HEAD + text)
        for v in extra.get("views") or []:
            m = VIEW_PC.match(str(v))
            key = pc_key(m.group(1)) if m else str(v)
            if key not in views:
                order.append(key)
            views[key] = v
    kind = "player" if any(it[0] == "player" for it in items) else "roll"
    return kind, "\n".join(notes + [HEAD] + lines), ({"views": [views[k] for k in order]} if views else {})


# ---------- who is typing ----------
class Typing:
    """Per mode: who is typing a line for the table. key (the login's id) -> {name, pc, t: their last "on" (0: not
    typing), seen: their last signal of any kind, pending: {line id: when} for their lines still on their way through
    the gatekeeper, which count as typing}. Nothing of what they type is ever sent, only that they are."""

    def __init__(self):
        self.who = {}

    def _entry(self, key, name, pc, now):
        e = self.who.setdefault(key, {"name": None, "pc": None, "t": 0.0, "seen": now, "pending": {}})
        e["name"] = name or e["name"]
        e["pc"] = pc or e["pc"]
        e["seen"] = now
        return e

    def signal(self, key, name, pc, on, now):
        self._entry(key, name, pc, now)["t"] = now if on else 0.0

    def pend(self, key, gid, name, pc, now):
        """A line of theirs went into the gatekeeper: until it comes out they count as typing."""
        self._entry(key, name, pc, now)["pending"][gid] = now

    def unpend(self, key, gid):
        e = self.who.get(key)
        if e is not None:
            e["pending"].pop(gid, None)

    def sent(self, key, now):
        """A line from them came: they are not typing any more."""
        e = self.who.get(key)
        if e is not None:
            e["t"], e["seen"] = 0.0, now

    def now(self, now, fresh):
        """[(key, entry)] of those typing now: an "on" fresher than `fresh` seconds, or a line still in the gatekeeper."""
        out = []
        for k, e in self.who.items():
            p = e["pending"]
            for gid in [g for g, t in p.items() if now - t >= PENDING_SECONDS]:
                del p[gid]                       # never answered by the gatekeeper's road: it counts no longer
            if (e["t"] and now - e["t"] < fresh) or p:
                out.append((k, e))
        return out

    def table(self, now):
        """The PCs of those who sent a typing signal lately: they are at the table."""
        return {pc_key(e["pc"]) or k for k, e in self.who.items() if now - e["seen"] < SEEN_SECONDS}


# ---------- the hold ----------
class Gather:
    """One mode's hold and typing signal. put(item) puts one item in the DM's inbox; every put is made under this
    object's lock, so the order of what goes in is the order things happened.

    facts (made by the bridge for each call): wait, grace, fresh (seconds), max (lines), fight (a fight is on or the
    fight desk has one), busy (the DM is answering or something is queued), table (the PCs of the players logged in
    in this mode, as hand.js says, or None when it can't say)."""

    def __init__(self, put, log=None, write=None):
        self.put = put
        self.log = log or (lambda m: None)
        self.write = write or (lambda rec: None)
        self.lock = threading.RLock()
        self.typing = Typing()
        self.lines = []            # the hold: [{item, t (typed), key, name, pc, at (into the hold)}]
        self.waited = []           # who was waited for in this hold, in order
        self.last = None           # the last hold's record (GET /gather, Check Malus)
        self.counts = {"holds": 0, "held_lines": 0, "let_go": {}, "straight": {}, "together_turns": 0,
                       "together_lines": 0}

    # --- what the bridge asks ---
    def forget(self):
        """What is held goes to nobody (a practice run's last words, once it is over). -> how many lines"""
        with self.lock:
            n, self.lines, self.waited = len(self.lines), [], []
        return n

    def open(self):
        return bool(self.lines)

    def line(self, item, meta, f, now):
        """A typed line for the DM (the gatekeeper has had it). meta: {t (when typed), key, name, pc}. Returns what
        happened: "held", "joined", "went" (held and let go at once) or why it went straight on ("off", "fight",
        "busy", "alone")."""
        with self.lock:
            self.typing.sent(meta.get("key"), now)       # their line came: they are not typing it any more
            entry = dict(meta, item=item, at=now)
            if self.lines and not f["fight"] and f["wait"] > 0:
                self.lines.append(entry)
                self.counts["held_lines"] += 1
                self._check(f, now)
                return "joined"
            why = ("off" if f["wait"] <= 0 else "fight" if f["fight"] else "busy" if f["busy"]
                   else "alone" if not self._others(meta, f, now) else None)
            if why:
                if self.lines:
                    self._let_go("a fight started" if why == "fight" else "the wait was switched off", now)
                self.counts["straight"][why] = self.counts["straight"].get(why, 0) + 1
                self.put(item)
                return why
            self.lines, self.waited = [entry], []
            self.counts["holds"] += 1
            self.counts["held_lines"] += 1
            self._check(f, now)
            return "held" if self.lines else "went"

    def roll(self, item, now):
        """A roll result (never "Combat started"), or a batch of one test's results, is about to start a turn: the held
        lines go with it, in one turn."""
        with self.lock:
            if self.lines:
                self._let_go("a roll came", now, extra=item)
            else:
                self.put(item)

    def then(self, item, why, now):
        """Another turn for the DM is about to start (a ready check's word, "Combat started"): the held lines go first,
        as their own turn, then this item."""
        with self.lock:
            if self.lines:
                self._let_go(why, now)
            self.put(item)

    def put_now(self, item):
        """A private whisper: to the DM at once, alone; the hold carries on."""
        with self.lock:
            self.put(item)

    def signal(self, key, name, pc, on, f, now):
        """POST /typing: someone is typing (on) or stopped."""
        with self.lock:
            self.typing.signal(key, name, pc, on, now)
            self._check(f, now)

    def pend(self, key, gid, name, pc, now):
        """A typed line went into the gatekeeper: its sender counts as typing until unpend (or PENDING_SECONDS)."""
        with self.lock:
            self.typing.pend(key, gid, name, pc, now)

    def unpend(self, key, gid):
        """It came out (to the DM, a helper or the digest). The bridge checks the hold after."""
        with self.lock:
            self.typing.unpend(key, gid)

    def sent(self, key, now):
        with self.lock:
            self.typing.sent(key, now)

    def check(self, f, now):
        """The bridge's tick, and every /typing and /say: let the hold go when it is due."""
        with self.lock:
            self._check(f, now)

    def let_go(self, why, now):
        with self.lock:
            if self.lines:
                self._let_go(why, now)

    def together(self, n):
        """The worker answered n lines in one turn."""
        with self.lock:
            self.counts["together_turns"] += 1
            self.counts["together_lines"] += n

    def waiting(self, now, fresh):
        """GET /state's "waiting" while the hold is open: {for: [names typing], since, line}; None when it is shut."""
        with self.lock:
            if not self.lines:
                return None
            who = [(k, e["name"] or e["pc"] or k) for k, e in self.typing.now(now, fresh) if not self._own(k, e)]
            names = [n for _, n in who]
            return {"for": list(dict.fromkeys(names)), "typing": [{"id": k, "name": n} for k, n in who],
                    "since": self.lines[0]["t"], "line": waiting_line(names)}

    def view(self, now, fresh):
        """GET /gather: who is typing, the hold now, the counts, the last hold."""
        with self.lock:
            return {"typing": [{"name": e["name"], "pc": e["pc"], "seconds": round(now - e["t"], 1)}
                               for _, e in self.typing.now(now, fresh)],
                    "hold": None if not self.lines else {
                        "lines": [{"who": l.get("name") or l.get("pc"), "pc": l.get("pc"), "age": round(now - l["t"], 1)}
                                  for l in self.lines],
                        "since": self.lines[0]["t"], "waiting_for": list(self.waited)},
                    "counts": json.loads(json.dumps(self.counts)), "last": self.last}

    # --- inside, under the lock ---
    def _sender(self, l):
        return pc_key(l.get("pc")) or str(l.get("key") or "")

    def _table(self, f, now):
        return set(f.get("table") or ()) | self.typing.table(now)

    def _others(self, meta, f, now):
        """Anyone else at the table: someone else typing, the players logged in (hand.js) and anyone who typed lately,
        less the sender."""
        if any(k != meta.get("key") for k, _ in self.typing.now(now, f["fresh"])):
            return True
        return bool(self._table(f, now) - {self._sender(meta)})

    def _own(self, k, e):
        """Their line is in the hold and only its own trip through the gatekeeper makes them count as typing."""
        return not e["t"] and any(l.get("key") == k for l in self.lines)

    def _note_waited(self, f, now):
        for k, e in self.typing.now(now, f["fresh"]):
            n = e["name"] or e["pc"]
            if n and n not in self.waited and not self._own(k, e):
                self.waited.append(n)

    def _due(self, f, now):
        if f["fight"]:
            return "a fight started"
        if f["wait"] <= 0:
            return "the wait was switched off"
        if len(self.lines) >= f["max"]:
            return f"{f['max']} lines in"
        first = self.lines[0]["t"]
        if now - first >= f["wait"]:
            return f"waited {f['wait']:g} s"
        table = self._table(f, now)
        if table and table <= {self._sender(l) for l in self.lines}:
            return "everyone has a line in"
        if not self.typing.now(now, f["fresh"]) and now - first >= f["grace"]:
            return "nobody is typing"
        return None

    def _check(self, f, now):
        if not self.lines:
            return
        self._note_waited(f, now)
        why = self._due(f, now)
        if why:
            self._let_go(why, now)

    def _let_go(self, why, now, extra=None):
        lines, self.lines = self.lines, []
        rolls = expand(extra) if extra is not None else []     # one roll, or one test's rolls together (roll desk)
        items = [l["item"] for l in lines] + rolls
        ms = int(round(max(0.0, now - lines[0]["t"]) * 1000))
        rec = {"t": round(now, 3), "lines": len(lines), "rolls": len(rolls),
               "who": [l.get("name") or l.get("pc") or l.get("key") for l in lines], "waited_for": list(self.waited),
               "why": why, "ms": ms}
        self.last = rec
        short = "waited" if why.startswith("waited") else why
        self.counts["let_go"][short] = self.counts["let_go"].get(short, 0) + 1
        self.waited = []
        try:
            self.write(rec)
        except Exception:
            pass
        self.log(f"hold let go: {len(items)} item(s) after {ms} ms ({why})")
        self.put(("batch", items, None, {"held_ms": ms, "why": why}))


def log_line(path, rec):
    """One JSON line in gather.log."""
    try:
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(dict({"t": round(time.time(), 3)}, **rec), ensure_ascii=False) + "\n")
    except Exception:
        pass
