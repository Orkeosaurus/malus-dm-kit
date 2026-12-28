"""Spotlight moments at the real table (issue #100 Build 2, brief project-files/briefs/practice-players.md section 10;
Dustin's decisions 8, 9 and 10, 2026-12-04).

Each player at the table gets one small moment a session of a kind of play they love. Code picks the kind from their
note (tastes.py), tells the DM on a night's first prompt, takes the DM's mark ("> Table: spotlight <player>"), reminds
the DM privately of who has not had theirs (45 minutes in, and 30 minutes after that; brief spotlight-sooner.md), sooner
for a player who has had little of the table (30 minutes in, and again each 30 minutes they stay quiet), and keeps the tally from night to night so a missed
player comes first next time.

  Sheet            dm-kit/players/spotlight-<mode>.json: tonight's plan and marks, and what each player had before
  pick_kind        "love it" marks first, then "Seems"; the one had least recently; never a "less please" kind
  take_spot_lines  cuts the DM's "> Table: spotlight ..." lines out of a reply

Pure: no bridge imports, no threads, no model call (bridge.py does the wiring). Generic: no player, PC, kind of play or
campaign is named in code. Private as the notes are: the sheet goes in prompts to the DM only, never in /state, a chat
message or a log (a log line holds counts, never a name or a kind). Test: test_spotlight.py.
"""
import json
import os
import re

import tastes as TS

QUIET_MIN_LINES = 6               # fewer lines than this from the whole table in the window: too little to judge by
NIGHTS_KEEP = 20
GAP_SECONDS = 6 * 3600            # no line, reply or mark for this long: the next thing that happens is a new night

BLOCK_HEAD = ("[Spotlight tonight, from the DM Helper. Yours alone: never read out, shown or hinted, and never in the "
              "campaign log. One small opening for each player tonight, of the kind named, inside the story you "
              "already have: an offer, never a push. Never tell a player a scene or beat was theirs or anyone's, who has "
              "had the least, who is next or that you keep count. Asked, answer and play on: it is what the story had "
              "there, anyone may step into any scene, and you try to give everyone a fair share of the table; never a "
              "turn order (\"each in turn\"), never \"I can't say\" or \"I won't say more\". In the reply that opens "
              "one, put \"> Table: spotlight <player>\" "
              "on a line of its own (\", <kind>\" after the name if it turned out another kind). How: "
              "guide/session/spotlight.md, once a conversation.]")
NO_KIND = "no kind known: a moment of their own, any kind"
TAIL = ("Nobody typed this and no player may learn of it. When the scene allows, offer one small opening inside the "
        "story, never a push, and mark it with \"> Table: spotlight <player>\".]")
REMIND = "[Spotlight, from the DM Helper. Yours alone. {who} {have} not had theirs tonight. " + TAIL
QUIET = ("[Spotlight, from the DM Helper. Yours alone. {who} {have} had little of the table these last {minutes} "
         "minutes and {have} not had theirs tonight. " + TAIL)
JOINED = "[Spotlight, from the DM Helper. Yours alone. Joined since the night began: {who}. " + TAIL
UNKNOWN = ("[Spotlight, from the DM Helper. Yours alone. Your mark named nobody at the table: {names}. At the table: "
           "{table}. Send the line again with one of those names.]")
TALLY = "[Spotlight tally tonight, from the DM Helper, which keeps it for the next night. Yours alone: never read out or put in the campaign log. {body}]"
SPOT_LINE = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*Table[ \t]*:[ \t]*\**[ \t]*spotlight\b[ \t]*([^\n]*)$\n?", re.I | re.M)


# ---------- the DM's lines ----------
def take_spot_lines(text):
    """Cut "> Table: spotlight ..." lines out of a DM reply. Returns (text, marks, tally): marks is a list of
    (player as written, kind as written or ""), tally is True when a "> Table: spotlight tally" line asked for it."""
    found = SPOT_LINE.findall(text or "")
    if not found:
        return text, [], False
    rest = re.sub(r"\n{3,}", "\n\n", SPOT_LINE.sub("", text)).strip()
    marks, tally = [], False
    for raw in found:
        body = raw.strip().strip("*").strip().rstrip(".")
        if body.lower() == "tally":
            tally = True
            continue
        who, _, kind = body.partition(",")
        if who.strip():
            marks.append((who.strip(), kind.strip()))
    return rest, marks, tally


# ---------- picking the kind ----------
def pick_kind(note, kinds, had=None):
    """The kind of moment for one player, as a kind id, or None when nothing is known. Their own "love it" marks
    first; with none, their "Seems" lines; never a kind marked "less please". Of those, the one they have had least
    recently (had: {kind id: date}; never had comes first, in the config's order for marks, most nights for Seems)."""
    had = had or {}
    marks = ((note or {}).get("quiz") or {}).get("marks") or {}
    ids = [k["id"] for k in kinds]
    less = {k for k, v in marks.items() if v == "less"}
    pool = [k for k in ids if marks.get(k) == "love"]
    if not pool:
        pool = [k for k, _ in TS.seems_sorted(note or TS.empty_note(""))] if (note or {}).get("seems") else []
    pool = [k for k in pool if k in ids and k not in less]
    if not pool:
        return None
    return min(enumerate(pool), key=lambda ik: (had.get(ik[1]) or "", ik[0]))[1]


def _kind_words(kinds, kid):
    return TS.kind_name(kinds, kid).lower() if kid else ""


def match_kind(kinds, text):
    """A kind as the DM wrote it (an id, a name or the start of one), as its id, or None."""
    t = TS._norm(text)
    if not t:
        return None
    for k in kinds:
        if t in (k["id"].lower(), k["name"].lower()):
            return k["id"]
    hits = [k["id"] for k in kinds if k["name"].lower().startswith(t) or t.startswith(k["name"].lower())
            or t.startswith(k["id"].lower())]
    return hits[0] if len(hits) == 1 else None


def match_player(text, players):
    """A player as the DM wrote it, as the login's name: the login, its PC, or the first word of either, when exactly
    one player at the table fits. players: {login name: PC or ""}. None otherwise."""
    t = TS._norm(text)
    if not t:
        return None
    for name in players:
        if TS._norm(name) == t:
            return name
    hits = set()
    for name, pc in players.items():
        for full in (name, pc or ""):
            f = TS._norm(full)
            if f and (f == t or f.split(" ")[0] == t or f.startswith(t + " ") or t.startswith(f + " ")):
                hits.add(name)
    return hits.pop() if len(hits) == 1 else None


def _and(names):
    return TS.names_list(list(names))


# ---------- the sheet ----------
def _empty():
    return {"night": None, "had": {}, "nights": []}


class Sheet:
    """One mode's spotlight sheet. Every method takes the players at the table now, {login name: PC}, where it needs
    them, and the time, so nothing here reads a clock or Foundry. notes: the tastes.Notes the kinds are picked from."""

    def __init__(self, path, notes, gap_seconds=GAP_SECONDS, over=None):
        self.path, self.notes, self.gap = path, notes, float(gap_seconds)
        self.over = dict(over or {})                 # settings in place of the notes' own (a practice night's short clock)
        self.closed = None                           # the counts of a night this call closed, for the log

    # ---------- the file ----------
    def load(self):
        try:
            with open(self.path, encoding="utf-8") as f:
                d = json.load(f)
        except Exception:
            d = None
        s = _empty()
        if isinstance(d, dict):
            if isinstance(d.get("night"), dict) and isinstance(d["night"].get("players"), dict):
                s["night"] = d["night"]
            if isinstance(d.get("had"), dict):
                s["had"] = d["had"]
            if isinstance(d.get("nights"), list):
                s["nights"] = d["nights"]
        return s

    def save(self, s):
        os.makedirs(os.path.dirname(self.path), exist_ok=True)
        with open(self.path + ".tmp", "w", encoding="utf-8", newline="\n") as f:
            json.dump(s, f, ensure_ascii=False, indent=1)
            f.write("\n")
        os.replace(self.path + ".tmp", self.path)

    def cfg(self):
        return {**self.notes.cfg(), **self.over} if self.over else self.notes.cfg()

    # ---------- a night ----------
    def _close(self, s):
        """The night in hand ends: what each player had goes into the record, and who was missed."""
        n = s["night"]
        s["night"] = None
        if not n or not n.get("started"):
            return                                   # nothing was told to the table: no night to count
        given = 0
        for name, p in (n.get("players") or {}).items():
            h = s["had"].setdefault(name, {"last": None, "kinds": {}, "missed": False})
            g = p.get("given")
            if g:
                given += 1
                h["missed"] = False
                h["last"] = {"kind": g.get("kind"), "date": n["date"]}
                if g.get("kind"):
                    h["kinds"][g["kind"]] = n["date"]
            else:
                h["missed"] = True
        self.closed = {"date": n["date"], "planned": len(n.get("players") or {}), "given": given}
        s["nights"] = (s["nights"] + [dict(self.closed)])[-NIGHTS_KEEP:]

    def _night(self, s, players, now):
        """Tonight's record, a new one when the last went quiet for the gap; each player at the table is on it, a
        newcomer from the moment they came."""
        n = s["night"]
        if n and now - float(n.get("last") or 0) > self.gap:
            self._close(s)
            n = None
        if n is None:
            n = s["night"] = {"date": TS.today(now), "started": None, "last": now, "told": False, "players": {}}
        kinds = self.cfg()["kinds"]
        for name, pc in (players or {}).items():
            if not name or name == TS.CLAUDE:
                continue
            p = n["players"].get(name)
            if p is None:
                had = (s["had"].get(name) or {}).get("kinds") or {}
                note = self.notes.load(name) if self.notes.exists(name) else None
                p = n["players"][name] = {"pc": pc or "", "kind": pick_kind(note, kinds, had), "arrived": now,
                                          "given": None, "lines": 0, "recent": [], "reminded": 0, "quiet": False,
                                          "told": False}
            elif pc:
                p["pc"] = pc
        return n

    def _here(self, n, players):
        return [name for name in n["players"] if name in (players or {})]

    def _label(self, n, name, kinds, kind=True):
        p = n["players"][name]
        who = name + (f" (plays {p['pc']})" if p.get("pc") else "")
        return who + (f": {_kind_words(kinds, p['kind']) or 'any kind'}" if kind else "")

    # ---------- what the DM is handed ----------
    def block(self, players, now, first=True):
        """The block for a night's first prompt, and for a fresh conversation's (first=True); "" when the spotlight is
        off, nobody is at the table, or tonight's has been handed over and this is no new conversation. A player who
        was missed last time comes first."""
        if not self.cfg().get("spotlight", True) or not players:
            return ""
        s = self.load()
        n = self._night(s, players, now)
        here = self._here(n, players)
        if not here or (n.get("told") and not first):
            self.save(s)
            return ""
        kinds = self.cfg()["kinds"]
        here.sort(key=lambda name: 0 if (s["had"].get(name) or {}).get("missed") else 1)
        lines = []
        for name in here:
            p, h = n["players"][name], s["had"].get(name) or {}
            who = name + (f" (plays {p['pc']})" if p.get("pc") else "")
            if p.get("given"):
                lines.append(f"{who}: has had theirs tonight")
                p["told"] = True
                continue
            what = f"a moment of {_kind_words(kinds, p['kind'])}" if p.get("kind") else NO_KIND
            last = h.get("last")
            notes = []
            if h.get("missed"):
                notes.append("missed last time: first tonight")
            if last:
                notes.append(f"last: {_kind_words(kinds, last.get('kind')) or 'any kind'}, {last.get('date')}")
            lines.append(f"{who}: {what}" + (f" ({'; '.join(notes)})" if notes else ""))
            p["told"] = True
        n["told"] = True
        self.save(s)
        return BLOCK_HEAD + "\n" + "\n".join(lines)

    # ---------- what happens at the table ----------
    def story(self, players, now):
        """A story reply reached the table: the night's clock starts on the first."""
        if not self.cfg().get("spotlight", True) or not players:
            return
        s = self.load()
        n = self._night(s, players, now)
        if not n.get("started"):
            n["started"] = now
            for p in n["players"].values():
                p["arrived"] = now
        n["last"] = now
        self.save(s)

    def line(self, name, players, now):
        """One in-character line or roll of that player's."""
        if not self.cfg().get("spotlight", True) or name not in (players or {}):
            return
        s = self.load()
        n = self._night(s, players, now)
        p = n["players"].get(name)
        if p is None:
            return
        window = float(self.cfg()["quiet_window"]) * 60
        p["lines"] = int(p.get("lines", 0)) + 1
        p["recent"] = [t for t in p.get("recent", []) if now - t <= window] + [round(now, 1)]
        n["last"] = now
        self.save(s)

    def mark(self, who, kind, players, now):
        """The DM's "> Table: spotlight <who>[, <kind>]". Returns the login's name, or None when it names nobody at
        the table. A second mark for a player keeps the first."""
        s = self.load()
        n = self._night(s, players, now)
        name = match_player(who, {k: n["players"][k].get("pc") for k in self._here(n, players)})
        if name is None:
            self.save(s)
            return None
        p = n["players"][name]
        if not p.get("given"):
            p["given"] = {"t": round(now, 1), "kind": match_kind(self.cfg()["kinds"], kind) or p.get("kind")}
        n["last"] = now
        self.save(s)
        return name

    def due(self, players, now, fight=False):
        """The private lines the next player's prompt carries, each told once: a player who joined after tonight's
        block, the reminders (remind_minutes after the night's first story reply, or after a late joiner came; once
        more again_minutes after that one was due, or was told if a fight held it) and the quiet player (under quiet_share of an even share of the last quiet_window
        minutes' lines and rolls, no moment yet; told again each quiet_window minutes they stay so). Nothing during a
        fight, and nothing before the night has begun."""
        c = self.cfg()
        if not c.get("spotlight", True) or fight or not players:
            return []
        s = self.load()
        n = self._night(s, players, now)
        here = self._here(n, players)
        if not n.get("started") or not n.get("told") or not here:
            self.save(s)
            return []
        kinds = c["kinds"]
        remind, again, window = float(c["remind_minutes"]) * 60, float(c["again_minutes"]) * 60, float(c["quiet_window"]) * 60
        out = []
        new = [name for name in here if not n["players"][name].get("told")]
        for name in new:
            n["players"][name]["told"] = True
        if new:
            out.append(JOINED.format(who="; ".join(self._label(n, x, kinds) for x in new)))
        late, quiet = [], []
        counts = {name: sum(1 for t in n["players"][name].get("recent", []) if now - t <= window) for name in here}
        total = sum(counts.values())
        for name in here:
            p = n["players"][name]
            if p.get("given"):
                continue
            base = max(float(n["started"]), float(p.get("arrived") or 0))
            stage = int(p.get("reminded", 0))
            if (stage == 0 and now - base >= remind) or (
                    stage == 1 and now - max(base + remind, float(p.get("reminded_at") or 0)) >= again):
                p["reminded"], p["reminded_at"] = stage + 1, round(now, 1)
                late.append(name)
            elif ((not p.get("quiet") or now - float(p.get("quiet_at") or 0) >= window) and len(here) > 1
                  and now - base >= window and total >= QUIET_MIN_LINES
                  and counts[name] < float(c["quiet_share"]) * total / len(here)):
                p["quiet"], p["quiet_at"] = True, round(now, 1)
                quiet.append(name)
        for names, form in ((late, REMIND), (quiet, QUIET)):
            if names:
                out.append(form.format(who=_and(self._label(n, x, kinds).replace(": ", " (", 1) + ")" for x in names),
                                       have="has" if len(names) == 1 else "have", minutes=int(c["quiet_window"])))
        self.save(s)
        return out

    def unknown(self, names, players):
        """The line that tells the DM a mark named nobody at the table."""
        return UNKNOWN.format(names=_and(f'"{x}"' for x in names), table=_and(players) or "nobody")

    def tally(self, players, now):
        """Tonight's tally for the DM's closing ("> Table: spotlight tally"): who had theirs and who did not."""
        s = self.load()
        n = self._night(s, players, now)
        self.save(s)
        got = [x for x, p in n["players"].items() if p.get("given")]
        not_ = [x for x, p in n["players"].items() if not p.get("given")]
        if not n["players"]:
            return ""
        body = (f"Had theirs: {_and(got)}." if got else "Nobody was marked as having theirs.")
        if not_:
            body += f" Not tonight: {_and(not_)}, who {'comes' if len(not_) == 1 else 'come'} first next time."
        return TALLY.format(body=body)

    # ---------- for Check Malus, the log and the PC test ----------
    def counts(self):
        """{"date", "planned", "given"} of the newest night that was played (tonight's once its first story reply
        has gone out, else the last one finished), or None. Never a kind or a name."""
        s = self.load()
        n = s["night"]
        if n and n.get("players") and (n.get("started") or not s["nights"]):
            return {"date": n["date"], "planned": len(n["players"]),
                    "given": sum(1 for p in n["players"].values() if p.get("given"))}
        return dict(s["nights"][-1]) if s["nights"] else None

    def shift(self, minutes):
        """The PC test's switch: tonight's clock moved on by that many minutes (every time in the night's record is
        put that much earlier). Returns False when no night is in hand."""
        s = self.load()
        n = s["night"]
        if not n:
            return False
        d = float(minutes) * 60
        if n.get("started"):                       # ("last" stays: a moved clock never ends the night)
            n["started"] = n["started"] - d
        for p in n["players"].values():
            p["arrived"] = float(p.get("arrived") or 0) - d
            p["recent"] = [t - d for t in p.get("recent", [])]
            if p.get("given"):
                p["given"]["t"] = p["given"]["t"] - d
            for k in ("reminded_at", "quiet_at"):
                if p.get(k):
                    p[k] = p[k] - d
        self.save(s)
        return True
