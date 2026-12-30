"""XP by the book, with Dustin's OK (issue #97, brief project-files/briefs/xp-by-the-book.md; his five answers, "recc",
2026-12-04).

At a night's end the DM proposes the XP (and at an adventure's end a Fate or Resilience rise) as Do lines:

    > Do: xp Miri, +100, the session, good: the party held together in the cellar
    > Do: sheet Lambert, fate +1, the adventure's end

In a mode whose gate is "ask" (do-config.json "awards"; the campaign), such a line is not sent to the Gamemaster
window: it joins the open proposal kept here, and its result is HELD (not a failure: no fix turn). Dustin sees the
proposal on a card in his own Gamemaster window (malus-narrator/awards.js), may change an amount or strike a row, and
presses Approve; only then does the bridge run the kept rows as Do lines (do.js), and the DM hears what was given,
changed and struck (dm_line). In a "now" mode (the sandbox, "sandbox_awards") the lines run at once, as before.

One Book per mode, kept on disk (state-awards-<mode>.json beside the panel's other runtime state, out of the repo), so
a bridge restart or a closed game loses nothing. A row: {id, pc, kind (xp | fate | resilience), amount, reason, date,
by, error}. Rows written after an approval open a new proposal; a row that failed on the sheet stays with its reason.

Pure: no Foundry, no Claude, no bridge. test_awards.py.
"""
import json
import os
import re
import time

KINDS = ("xp", "fate", "resilience")
GATES = ("ask", "now")
HELD = "held: on Dustin's card (nothing is on the sheet until he approves)"
SANDBOX_ASK = ("[XP in the sandbox is held for Dustin's card now, as in the campaign: nothing goes on a sheet until he "
               "approves. Do not say it is on the sheets; propose by guide/session/xp.md.]")
XP_MAX = 1000
STAT_MAX = 5                          # a Fate or Resilience rise on the card: 0 (struck) to 5
NEVER = ("claude",)                    # the hidden login never approves (Dustin's own GM login does)
TAIL = ("Tell the table each award and its reason in one short reply, and write the XP ledger rows. His changes "
        "stand: do not argue them or propose them again.]")


_XP = re.compile(r"\bXP\b|\bexperience points?\b", re.I)
_HIS_OK = r"(?:Dustin|(?:his|the (?:GM|Gamemaster)(?:['’]s)?) (?:OK|okay|approval|sign[- ]off))\b"
# (the kit's own words too: HELD says "on Dustin's card", SANDBOX_ASK "held for Dustin's card")
_HIS_CARD = r"(?:Dustin['’]s|his|the (?:GM|Gamemaster)['’]s) card\b"
_WITH_HIM = re.compile(rf"\b(?:with|waits?|waiting|awaits?|awaiting|pending|gone to|went to|sent to|goes to|held for)\b[^.!?;\n]{{0,40}}?\b{_HIS_OK}"
                       rf"|\b(?:is|are|sits?|stands?|held|waits?|waiting|now|all|put|placed|goes|went|gone)\b[^.!?;\n]{{0,12}}?\b(?:on|for) {_HIS_CARD}", re.I)
_NOT_YET = re.compile(r"\b(?:will|going to|next|after|once|when|tomorrow|later|no|not|nothing|until)\b|['’]ll\b|n['’]t\b", re.I)
_XP_LINE = re.compile(r"^\W*>\s*\W*Do\s*:\s*xp\b", re.I | re.M)
UNWRITTEN = ("failed: you told the table that the XP is with Dustin, but you wrote no xp line, so nothing is on his card. Write the "
             "lines now, one for each award, by guide/session/xp.md (read it first if you have not)")
# the same as a turn of its own. A failed line's own prompt lets the DM answer "> (quiet)", and in the PC test it did; asked with a
# way out for a night that earned none, it took that one
OWED = ("[DM Helper: the XP you announced is on nobody's card. Nobody typed this.]\n"
        "The table has just read this in your reply: \"{said}\" But you wrote no xp line tonight, so Dustin's card is empty and nobody "
        "gets anything. Read guide/session/xp.md now, then answer with the lines themselves: one \"> Do: xp\" line for each award to "
        "each character, with its reason. A session that was played always earns its grade (poor, good or exceptional), so every "
        "character who was there has at least that line. The lines wait on his card until he approves, and the table does not see "
        "them: add no words for the table. Neither \"> (quiet)\" nor a denial answers this.")


def says_waiting(text):
    """The sentence of this reply that tells the table the night's XP is with Dustin already, with no xp line of its own, else "".
    (In a rehearsal it said so and had written none: his card stayed empty.) A sentence that puts it off or denies it is no such
    claim, and a line that failed goes back to the DM by its own road."""
    text = str(text or "")
    if _XP_LINE.search(text):
        return ""
    for s in re.split(r"(?<=[.!?;])\s+|\n+", re.sub(r"[*_]", "", text)):
        m = _WITH_HIM.search(s) if _XP.search(s) else None
        if m and not _NOT_YET.search(s[:m.end()]):
            return " ".join(s.split())[:300]
    return ""


def gate(cfg, mode):
    """"ask" or "now" for this mode: do-config.json's "awards" (the campaign) or "sandbox_awards" (the sandbox)."""
    v = str((cfg or {}).get("sandbox_awards" if mode == "tutorial" else "awards") or "").lower()
    return v if v in GATES else ("now" if mode == "tutorial" else "ask")


def hold_kind(p):
    """The card's kind for a parsed Do line (do_lines.parse) the gate holds, else None: every xp line, and a Fate or
    Resilience rise written as a change (sheet <PC>, fate +1). A drop, a plain value and every other field run as now."""
    if not isinstance(p, dict) or "error" in p:
        return None
    a = p.get("args") or {}
    if p.get("form") == "xp":
        return "xp"
    if p.get("form") == "sheet" and a.get("field") in ("fate", "resilience") and int(a.get("by") or 0) > 0:
        return a["field"]
    return None


def row_of(p):
    """(pc, kind, amount, reason) for a held line."""
    a = p.get("args") or {}
    kind = hold_kind(p)
    amount = int(a.get("amount") if kind == "xp" else a.get("by"))
    return str(a.get("actor") or "").strip(), kind, amount, re.sub(r"\s+", " ", str(a.get("reason") or "")).strip()


def line_for(row, amount=None):
    """The Do line that puts a row on the sheet, with its amount (Dustin's, when he changed it)."""
    n = int(row["amount"] if amount is None else amount)
    if row["kind"] == "xp":
        return f"> Do: xp {row['pc']}, +{n}, {row['reason'] or 'XP'}"
    return f"> Do: sheet {row['pc']}, {row['kind']} +{n}"


def amount_ok(kind, n):
    """Is n an amount the card may set for this kind? 0 strikes the row."""
    if not isinstance(n, int) or isinstance(n, bool):
        return False
    if kind == "xp":
        return 0 <= n <= XP_MAX and n % 5 == 0
    return 0 <= n <= STAT_MAX


def show(row, amount=None):
    """"Miri +100 (the session, good: ...)" or "Lambert fate +1 (the adventure's end)"."""
    n = int(row["amount"] if amount is None else amount)
    what = f"+{n}" if row["kind"] == "xp" else f"{row['kind']} +{n}"
    return f"{row['pc']} {what}" + (f" ({row['reason']})" if row.get("reason") else "")


def approver_refused(data):
    """Why an approval from this caller is refused, or None. Only a human GM login on the PC itself: never over the
    players' relay, never the hidden Claude login, never a player's window."""
    if str((data or {}).get("via") or "") == "relay":
        return "only on the PC itself"
    who = str((data or {}).get("user") or "").strip()
    if not who:
        return "the approval names no login"
    if who.lower() in NEVER:
        return "the Claude login never approves XP: Dustin's own Gamemaster login does"
    if (data or {}).get("gm") is not True:
        return "only a Gamemaster login approves XP"
    return None


def dm_line(given, changed, struck, failed):
    """The one hidden line the DM hears after an approval. given: [row], changed: [(row, new)], struck: [row],
    failed: [(row, why)]."""
    parts = ["[XP: Dustin approved. Nobody typed this.",
             "Given: " + ("; ".join(show(r) for r in given) or "none") + ".",
             "Changed by him: " + ("; ".join(f"{show(r, n)}, was +{r['amount']}" for r, n in changed) or "none") + ".",
             "Struck by him: " + ("; ".join(show(r) for r in struck) or "none") + "."]
    if failed:
        parts.append("Not on the sheet yet, still on his card: " + "; ".join(f"{show(r)}: {why}" for r, why in failed)
                     + ". Tell the table only what was given.")
    parts.append(TAIL)
    return " ".join(parts)


def waiting_line(view):
    """The prompt's line while a proposal waits (a session's first prompt, a new conversation's)."""
    n = len(view.get("rows") or [])
    return (f"[XP waiting for Dustin's OK since {view.get('since') or 'the last session'}: {n} row{'s' if n != 1 else ''} "
            "on his card. Do not propose that night again; the table hears the awards once he approves. Nobody typed "
            "this.]")


def missing_line(date):
    return (f"[No XP was proposed for the session of {date}. If the XP ledger in the log has no row for it, propose it "
            "now, before the scene opens (guide/session/xp.md). Nobody typed this.]")


class Book:
    """One mode's open proposal, its rows and what the DM is still to hear, kept in one JSON file."""

    def __init__(self, path, clock=time.time):
        self.path, self.clock = path, clock
        self.d = self._blank()
        self.load()

    @staticmethod
    def _blank():
        return {"id": None, "since": None, "rev": 0, "seq": 0, "rows": [], "told": None, "last_row_t": 0.0,
                "session_mark": None, "history": []}

    def load(self):
        try:
            with open(self.path, encoding="utf-8") as f:
                raw = json.load(f)
            if isinstance(raw, dict):
                d = self._blank()
                d.update({k: raw[k] for k in d if k in raw})
                d["rows"] = [r for r in d["rows"] if isinstance(r, dict) and r.get("kind") in KINDS]
                self.d = d
        except (OSError, ValueError):
            pass
        return self

    def save(self):
        try:
            os.makedirs(os.path.dirname(self.path) or ".", exist_ok=True)
            tmp = self.path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(self.d, f, indent=1)
            os.replace(tmp, self.path)
        except OSError:
            pass

    def none_since(self, hours):
        """Nothing waits on his card, and no row came in these last hours (tonight's may be approved already)."""
        return not self.is_open() and self.clock() - float(self.d["last_row_t"] or 0) > hours * 3600

    def is_open(self):
        return bool(self.d["rows"])

    def _date(self):
        return time.strftime("%Y-%m-%d", time.localtime(self.clock()))

    def add(self, pc, kind, amount, reason, by="dm"):
        """A held line joins the open proposal (or opens one). ("added" | "repeat", row)."""
        for r in self.d["rows"]:
            if (r["pc"].lower(), r["kind"], r["amount"], r["reason"].lower()) == (pc.lower(), kind, amount, reason.lower()):
                return "repeat", r
        if not self.d["rows"]:
            self.d["id"] = f"p{int(self.clock())}"
            self.d["since"] = self._date()
        self.d["seq"] += 1
        row = {"id": f"r{self.d['seq']}", "pc": pc, "kind": kind, "amount": amount, "reason": reason,
               "date": self._date(), "by": by, "error": None}
        self.d["rows"].append(row)
        self.d["rev"] += 1
        self.d["last_row_t"] = self.clock()
        self.save()
        return "added", row

    def view(self):
        """What the card shows (and the bridge's GET /awards): the rows in order, never anything else."""
        return {"open": self.is_open(), "id": self.d["id"], "since": self.d["since"], "rev": self.d["rev"],
                "rows": [dict(r) for r in self.d["rows"]], "session_mark": self.d["session_mark"]}

    def plan(self, rev, changes):
        """Dustin's card -> {"run": [(row, amount)], "struck": [row], "changed": [(row, amount)]} or {"error"}.
        changes: [{id, amount?, struck?}]; a row not named is kept as it is. rev: the card's revision (rows that came
        after the card was drawn are never approved unseen)."""
        if not self.is_open():
            return {"error": "no XP is waiting"}
        if rev != self.d["rev"]:
            return {"error": "the card changed while it was open: look at it again", "stale": True}
        by_id = {str(c.get("id")): c for c in (changes or []) if isinstance(c, dict)}
        run, struck, changed = [], [], []
        for r in self.d["rows"]:
            c = by_id.get(r["id"], {})
            n = c.get("amount", r["amount"])
            if isinstance(n, float) and n.is_integer():
                n = int(n)
            if not amount_ok(r["kind"], n):
                lim = f"0 to {XP_MAX} in steps of 5" if r["kind"] == "xp" else f"0 to {STAT_MAX}"
                return {"error": f"{show(r)}: the amount is {lim}"}
            if c.get("struck") or n == 0:
                struck.append(r)
                continue
            run.append((r, n))
            if n != r["amount"]:
                changed.append((r, n))
        return {"run": run, "struck": struck, "changed": changed}

    def settle(self, plan, results, who="Dustin"):
        """The run's results (one per run row, as do.js answered) -> the DM's line. Rows put on the sheet and struck
        rows leave the proposal; a row that failed stays, with its reason."""
        ok_ids, failed = set(), []
        for (r, n), res in zip(plan["run"], results):
            res = str(res or "")
            if res.lower().startswith("ok"):
                ok_ids.add(r["id"])
            else:
                why = re.sub(r"^(failed|refused)\s*:\s*", "", res, flags=re.I).strip() or "no answer"
                failed.append((r, why))
        gone = ok_ids | {r["id"] for r in plan["struck"]}
        changed_ids = {r["id"] for r, _ in plan["changed"]}
        given = [r for r, n in plan["run"] if r["id"] in ok_ids and r["id"] not in changed_ids]
        changed = [(r, n) for r, n in plan["changed"] if r["id"] in ok_ids]
        for r in self.d["rows"]:
            for fr, why in failed:
                if fr["id"] == r["id"]:
                    r["error"] = why
                    r["amount"] = dict((x["id"], n) for x, n in plan["run"]).get(r["id"], r["amount"])
        self.d["history"] = (self.d["history"] + [{
            "t": round(self.clock(), 1), "by": who, "given": [show(r) for r in given],
            "changed": [f"{show(r, n)} (was +{r['amount']})" for r, n in changed],
            "struck": [show(r) for r in plan["struck"]], "failed": [f"{show(r)}: {w}" for r, w in failed]}])[-20:]
        self.d["rows"] = [r for r in self.d["rows"] if r["id"] not in gone]
        if not self.d["rows"]:
            self.d["id"], self.d["since"] = None, None
        self.d["rev"] += 1
        line = dm_line(given, changed, plan["struck"], failed) if (given or changed or plan["struck"]) else None
        self.save()
        return line, failed

    # what the DM is still to hear (no session live when he approved): its next prompt carries it
    def keep_told(self, line):
        self.d["told"] = (self.d["told"] + " " + line) if self.d["told"] else line
        self.save()

    def take_told(self):
        line, self.d["told"] = self.d["told"], None
        if line:
            self.save()
        return line

    def mark_session(self, mark):
        """A new session began: a card set aside with Later comes back."""
        if self.d["session_mark"] != mark:
            self.d["session_mark"] = mark
            self.save()

    def missing_for(self, last_turn_end, window_hours=8.0):
        """The date of the last session when no row was written near its end (within window_hours before it, or
        after it), else None."""
        try:
            last = float(last_turn_end or 0)
        except (TypeError, ValueError):
            return None
        if not last or self.is_open() or float(self.d["last_row_t"] or 0) >= last - window_hours * 3600:
            return None
        return time.strftime("%Y-%m-%d", time.localtime(last))
