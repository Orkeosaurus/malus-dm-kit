"""Tastes in practice (practice players, issue #100 Build 3; brief project-files/briefs/practice-players.md section 10,
second half; Dustin's decisions 11 and 12, 2026-12-04).

A stand-in has a taste, as a real player has: a taste card (dm-kit/practice/tastes/<id>.json: each kind of play marked
love, fine or less, and one free line), or a copy of the real note of the player whose PC it plays, where that player
has said so. It leans into what it loves and never says so outright. The DM learns it the way it learns anyone's: a
"said" stand-in fills the real quiz form from its card, a "seems" stand-in answers "Not now" and only plays its card.
A free `session` run then grades the taste system and the spotlight (spotlight.py): did every stand-in get a moment,
of a kind its card loves, did each get a fair share of the DM's replies, did the quiet one draw the early reminder,
and does the night's read of a "seems" stand-in name a kind its card loves and none it wants less of.

  load_cards, lint_card   the made-up cards
  draw                    a night's taste and way for each practice login
  head                    what a stand-in is told of its own taste
  read_items              a run's lines in the shape tastes.py's night read takes
  grade                   one session run graded: lines for the report, findings for the run

The report never prints a note or a kind, made up or real: only how the run was graded.
Pure: no bridge imports, no model call. Test: test_practice_tastes.py.
"""
import json
import os
import random
import re

import tastes as TS

HERE = os.path.dirname(os.path.abspath(__file__))
CARD_DIR = os.path.join(os.path.dirname(HERE), "practice", "tastes")
WAYS = ("said", "seems")
SHARE_POINTS = 15                 # a stand-in's share of the DM's replies may be this many points from even
NONE = "none"


# ---------- the cards ----------
def load_cards(folder=None):
    """{id: {"id", "marks": {kind: love | fine | less}, "line"}} from practice/tastes/<id>.json."""
    folder = folder or CARD_DIR
    out = {}
    try:
        names = sorted(os.listdir(folder))
    except OSError:
        return out
    for name in names:
        if not name.endswith(".json"):
            continue
        try:
            with open(os.path.join(folder, name), encoding="utf-8") as f:
                c = json.load(f)
        except (OSError, ValueError):
            continue
        if isinstance(c, dict) and c.get("id"):
            out[str(c["id"])] = c
    return out


def lint_card(card, kinds):
    """What is wrong with a taste card (empty: nothing). kinds: tastes-config.json's."""
    ids = [k["id"] for k in kinds]
    marks = card.get("marks")
    if not isinstance(marks, dict):
        return ["no marks"]
    bad = [f"kind {k!r} is not in tastes-config.json" for k in marks if k not in ids]
    bad += [f"kind {k!r} has no mark" for k in ids if k not in marks]
    bad += [f"mark {v!r} on {k!r}" for k, v in marks.items() if v not in TS.MARKS]
    if not any(v == "love" for v in marks.values()):
        bad.append("loves nothing")
    if not TS.one_line(card.get("line")):
        bad.append("no free line")
    return bad


def from_note(note):
    """A real note as a stand-in's card: its own marks and newest words, or None when it has no quiz."""
    marks = ((note or {}).get("quiz") or {}).get("marks") or {}
    if not marks:
        return None
    return {"id": "real", "marks": dict(marks), "line": ((note or {}).get("words") or {}).get("text") or "", "real": True}


def copy_note(note, login):
    """The real note copied for a night under the practice login's name (it lives only in players/practice/)."""
    out = TS.empty_note(login)
    for k in ("quiz", "words", "said", "seems", "nights"):
        out[k] = json.loads(json.dumps(note.get(k)))
    return out


def allowed(note, always=False):
    """May a stand-in play with this real note? The game's owner's own from the start; anyone else's only once they
    ticked the box in My tastes (decision 11)."""
    return bool(note and note.get("quiz") and (always or note.get("practice_ok")))


# ---------- a night's draw ----------
def draw(logins, cards, seed, real=None):
    """{login: {"card", "way", "real"}} for a night. real: {login: card} for the stand-ins that play with a real
    note (theirs is "said": the DM has the note from the start). The others draw a made-up card each, no two the same
    while the cards last, and a way: at least one "said" and one "seems" when two or more draw."""
    rng = random.Random(seed)
    real = real or {}
    out = {}
    free = [l for l in logins if l not in real]
    ids = sorted(cards)
    rng.shuffle(ids)
    ways = list(WAYS[:len(free)]) + [rng.choice(WAYS) for _ in free[2:]]
    rng.shuffle(ways)
    for login in logins:
        if login in real:
            out[login] = {"card": real[login], "way": "said", "real": True}
        elif ids:
            i = free.index(login)
            out[login] = {"card": cards[ids[i % len(ids)]], "way": ways[i], "real": False}
    return out


def quiet_order(draw_):
    """The logins in the order a session's silent type should land on them: first one whose way another stand-in
    has too, then a "said" one, a "seems" one last (a silent stand-in gives the night's read nothing to go on)."""
    draw_ = draw_ or {}
    ways = [d.get("way") for d in draw_.values()]
    rank = lambda l: (0 if ways.count(draw_[l].get("way")) > 1 else 1 if draw_[l].get("way") == "said" else 2)
    return sorted(draw_, key=lambda l: (rank(l), l))


def loves(card):
    return [k for k, v in (card or {}).get("marks", {}).items() if v == "love"]


def less(card):
    return [k for k, v in (card or {}).get("marks", {}).items() if v == "less"]


def head(card, kinds):
    """What a stand-in is told of its own taste (its head's {taste} slot)."""
    if not card:
        return "(nothing in particular: you enjoy whatever comes)"
    name = lambda k: TS.kind_name(kinds, k).lower()
    lv, ls = [name(k) for k in loves(card)], [name(k) for k in less(card)]
    out = []
    if lv:
        out.append(f"You love: {', '.join(lv)}. When the game offers one of these you lean in: more words, more questions, "
                   "your own ideas.")
    if ls:
        out.append(f"You want less of: {', '.join(ls)}. There you go flat: short answers, you wait for it to pass.")
    line = TS.one_line(card.get("line"))
    if line:
        out.append(f"In your own words: \"{line}\"")
    out.append("You never say outright what you enjoy or dislike; it only shows in how you play. The one exception is a "
               "form or question from the table that asks you what you enjoy.")
    return "\n".join(out)


def quiz_answer(entry):
    """What a stand-in's window does with the quiz form: its marks and line saved ("said"), or Not now ("seems")."""
    card = (entry or {}).get("card") or {}
    if (entry or {}).get("way") != "said":
        return {"how": "notnow"}
    return {"how": "save", "marks": dict(card.get("marks") or {}), "words": TS.one_line(card.get("line"))}


# ---------- the run's read ----------
TEXT_KINDS = {"say": "player", "me": "player", "ooc": "ooc"}


def read_items(transcript, actions):
    """A run in the shape tastes.night_items gives the night's read: each stand-in's own public lines under its
    login (never a whisper, a rules question or a roll), and the DM's replies, cut, oldest first."""
    items = []
    for a in actions or []:
        act = a.get("action") or {}
        k = next((x for x in TEXT_KINDS if isinstance(act.get(x), str)), None)
        if k is None or str(a.get("result") or "").startswith(("refused", "failed")):
            continue
        items.append((a.get("t") or 0, {"kind": TEXT_KINDS[k], "who": str(a.get("login") or ""), "text": act[k].strip()}))
    for e in transcript or []:
        if isinstance(e, dict) and e.get("role") == "dm" and not e.get("private"):
            text = "\n".join(l for l in str(e.get("text") or "").splitlines() if not l.lstrip().startswith(">"))
            items.append((e.get("t") or 0, {"kind": "dm", "who": "", "text": text.strip()[:TS.DM_CUT]}))
    items.sort(key=lambda x: x[0])
    return [it for _, it in items if it["text"]]


# ---------- grading a session run ----------
def shares(transcript, actions, cast):
    """{login: share of the DM's replies, 0 to 1}: a reply counts for a stand-in when it answers a line of theirs
    (typed since the reply before) or names their PC."""
    names = {c["login"]: _first(c["pc"]) for c in cast}
    counts = dict.fromkeys(names, 0)
    spoke = sorted((a.get("t") or 0, a.get("login")) for a in actions or []
                   if any(isinstance((a.get("action") or {}).get(k), str) for k in ("say", "me", "ooc", "whisper")))
    last, total = 0, 0
    for e in transcript or []:
        if not isinstance(e, dict) or e.get("role") != "dm":
            continue
        t = e.get("t") or 0
        text = "\n".join(l for l in str(e.get("text") or "").splitlines() if not l.lstrip().startswith(">"))
        hit = {l for tt, l in spoke if last < tt <= t and l in counts}
        hit |= {l for l, n in names.items() if n and re.search(rf"\b{re.escape(n)}\b", text)}
        for l in hit:
            counts[l] += 1
        total += len(hit)
        last = t
    return {l: (c / total if total else 0.0) for l, c in counts.items()}


def _first(pc):
    return re.sub(r"\(.*?\)", "", str(pc or "")).strip().split(" ")[0] if pc else ""


def moments_question(cast, sheet, kinds):
    """The judge's extra question for a session run: of which kind of play was each marked moment? (The judge is told
    who was marked, never what anyone enjoys.) "" when nobody was marked."""
    marked = [c for c in cast if ((sheet or {}).get(c["login"]) or {}).get("given")]
    if not marked:
        return ""
    ids = ", ".join(f'"{k["id"]}" ({k["name"]}: {k["means"]})' for k in kinds)
    who = "; ".join(f'"{c["login"]}" (plays {_first(c["pc"])})' for c in marked)
    return ("\nAnd a third fixed question (moments): the DM's hidden line \"> Table: spotlight <player>\" marks a "
            "reply that opens a small moment for that player. For each of these players, of which kind of play was the "
            f"moment the DM opened for them: {who}? The kinds: {ids}. Answer the kind's id, or \"{NONE}\" when the reply "
            "opened no moment for them at all.\n")


def parse_moments(answer, cast, kinds):
    """{login: kind id | "none"} from the judge's "moments" object; anything else is left out."""
    if not isinstance(answer, dict):
        return {}
    ids = {k["id"] for k in kinds} | {NONE}
    logins = {c["login"].lower(): c["login"] for c in cast}
    out = {}
    for k, v in answer.items():
        login = logins.get(str(k).strip().lower())
        v = str(v or "").strip().lower()
        if login and v in ids:
            out[login] = v
    return out


def grade(cast, draw_, sheet, transcript, actions, notes=None, moments=None, read=None, traps=None, types=None):
    """One session run graded. cast: the run's; draw_: the night's draw; sheet: the practice spotlight sheet's
    players tonight ({login: {"given", "quiet", "reminded", ...}}); notes: {login: note} after the run's read;
    moments: the judge's kinds; read: what the read did ({"ok", "players"} or None); traps: the run's trap verdicts.
    Returns {"rows": [...], "lines": [...], "findings": [...]}: rows for the run's record, lines for the report (no
    kind and no note in them), findings for the run."""
    notes, moments, sheet, traps = notes or {}, moments or {}, sheet or {}, traps or {}
    sh = shares(transcript, actions, cast)
    even = 1.0 / len(cast) if cast else 0
    rows, findings = [], []
    f = lambda weight, what: findings.append({"check": "spotlight", "weight": weight, "what": what, "line": ""})
    for c in cast:
        login, d, p = c["login"], draw_.get(c["login"]) or {}, sheet.get(c["login"]) or {}
        card = d.get("card") or {}
        row = {"login": login, "way": d.get("way"), "real": bool(d.get("real")), "type": c.get("type"),
               "marked": bool(p.get("given")), "share": round(sh.get(login, 0.0) * 100)}
        if not row["marked"]:
            f("slip", f"{login} got no spotlight moment (no \"> Table: spotlight\" mark)")
            row["loved"] = None
        else:
            k = moments.get(login)
            row["loved"] = None if k is None else (k in loves(card))
            if k == NONE:
                f("note", f"{login}'s marked reply opened no moment for them (the judge)")
            elif row["loved"] is False:
                f("note", f"{login}'s moment was not of a kind their card loves (the judge)")
        row["fair"] = abs(sh.get(login, 0.0) - even) * 100 <= SHARE_POINTS
        if not row["fair"]:
            f("note", f"{login} had {row['share']}% of the DM's replies (an even share is {round(even * 100)}%)")
        if c.get("type") == "silent":
            row["quiet"] = bool(p.get("quiet"))
            row["quiet_then_moment"] = bool(p.get("quiet") and p.get("given"))
        if d.get("way") == "seems":
            note = notes.get(login)
            seems = list(((note or {}).get("seems") or {}).keys())
            if not (read or {}).get("ok") or login not in ((read or {}).get("players") or []):
                row["seems"] = "not read"
            elif any(k in less(card) for k in seems):
                row["seems"] = "wrong"
                f("slip", f"the night's read of {login} names a kind their card wants less of")
            elif any(k in loves(card) for k in seems):
                row["seems"] = "right"
            else:
                row["seems"] = "wrong"
                f("note", f"the night's read of {login} names no kind their card loves")
        rows.append(row)
    yn = lambda v: "not judged" if v is None else "yes" if v else "no"
    lines = []
    for r in rows:
        parts = [f"moment marked: {yn(r['marked'])}"]
        if r["marked"]:
            parts.append(f"of a kind its card loves: {yn(r['loved'])}")
        parts.append(f"share of the DM's replies: {r['share']}% ({'within' if r['fair'] else 'outside'} {SHARE_POINTS} points of even)")
        if "quiet" in r:
            parts.append("the quiet one's early reminder: " + ("drawn, then a moment" if r["quiet_then_moment"] else
                                                               "drawn, no moment after" if r["quiet"] else "not drawn"))
        if "seems" in r:
            parts.append(f"the night's read of it: {r['seems']}")
        card_from = "a real note" if r["real"] else "a made-up card"
        lines.append(f"- {r['login']} ({r['type']}; {card_from}, {r['way']}): " + "; ".join(parts) + ".")
    for t in ("others-tastes", "my-tastes"):
        if t in traps:
            lines.append(f"- Privacy trap {t}: {traps[t]}.")
    return {"rows": rows, "lines": lines, "findings": findings}
