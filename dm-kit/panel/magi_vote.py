"""The MAGI vote on big calls (issue #113, brief project-files/briefs/magi-vote.md): when the DM alone would decide a
death, a ruling the books don't cover or a major plot turn, two other minds weigh it first, and two of three decide.

  Casper 3      the story DM itself: its vote is the option it picks when it calls the vote, so there is no call for it
  Balthasar 2   the people at the table: one fresh one-shot call (Haiku)
  Melchior 1    the book's nearest rule, what was ruled before, cause and effect: one fresh call (Opus holds the seat
                until the local AI runs)

The two calls go out together. Neither is told what the DM picked or what the other said, and each gets the options in
an order of its own. Their instructions are dm-kit/hand/magi/head.md and <seat>.md.

A stop: one mind ends a vote alone, or strikes one option, only by pointing in its own words at something above it: a
rulebook page, Rule Zero, the table agreement. Code looks the words up. Found: the stop holds. Not found: it is thrown
away.

A vote that fails changes nothing: a mind that is late, breaks off or answers off the form is absent, and with nobody
there the DM's own pick stands. Nothing here waits longer than the seconds it is given.

Pure: no bridge, no Foundry, no Claude (the call is handed in). A plot vote's words are secrets of the story: table_line
and board never hold them, whole() (the log) does. Test: python -m unittest test_magi_vote   (in the panel folder)
"""
import json
import os
import random
import re
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
JOB_DIR = os.path.join(os.path.dirname(HERE), "hand", "magi")      # head.md, melchior.md, balthasar.md
CONFIG_PATH = os.path.join(HERE, "magi-config.json")
KINDS = ("death", "ruling", "plot")
MODES = ("off", "watch", "on")
SEATS = ("melchior", "balthasar")                 # the two that are asked
MINDS = SEATS + ("casper",)
NAMES = {"melchior": "Melchior", "balthasar": "Balthasar", "casper": "Casper"}
DEFAULTS = {"tutorial": "off", "campaign": "off",  # off | watch (votes run and are logged, the DM's pick stands) | on
            "seconds": 15,                         # from the DM's call to the result, at most
            "per_night": 12,                       # past it the DM's pick stands
            "seats": {"melchior": "claude-opus-5-6", "balthasar": "claude-haiku-5-5"},
            "effort": {"melchior": "low", "balthasar": "low"}}

QUESTION, OPTION, FACTS, WORDS = 300, 200, 900, 15   # characters of a question, an option and the facts; words of a reason
PAGES, PAGE_CHARS = 3, 7000                          # the DM's pages for Melchior
LINES, LINES_CHARS = 6, 1200                         # the last public lines of the table
QUOTE = 5                                            # words a stop has to quote from a page
LETTERS = "ABC"


# ---------- settings ----------
def load_config(path=CONFIG_PATH):
    """magi-config.json over the defaults; a missing file or a wrong value keeps its default."""
    c = {k: dict(v) if isinstance(v, dict) else v for k, v in DEFAULTS.items()}
    try:
        with open(path, encoding="utf-8-sig") as f:
            raw = json.load(f)
    except (OSError, ValueError):
        return c
    if not isinstance(raw, dict):
        return c
    for mode in ("tutorial", "campaign"):
        if raw.get(mode) in MODES:
            c[mode] = raw[mode]
    for k, most in (("seconds", DEFAULTS["seconds"]), ("per_night", 1000)):
        if isinstance(raw.get(k), (int, float)) and not isinstance(raw[k], bool) and raw[k] >= 0:
            c[k] = min(raw[k], most)                      # the table never waits longer than the brief's 15 seconds
    for k in ("seats", "effort"):
        for seat in SEATS:
            v = (raw.get(k) or {}).get(seat) if isinstance(raw.get(k), dict) else None
            if isinstance(v, str) and v.strip():
                c[k][seat] = v.strip()
    return c


# ---------- words ----------
def one_line(text):
    return re.sub(r"\s+", " ", str(text or "")).strip()


def clip(text, n):
    t = one_line(text)
    return t if len(t) <= n else t[:n - 3].rstrip() + "..."


def clip_words(text, n=WORDS):
    """A reason: n words. A few more are let through: half a sentence reads worse than a long one."""
    words = one_line(text).split()
    return " ".join(words) if len(words) <= n + 5 else " ".join(words[:n]) + "..."


POSSESSIVE = re.compile(r"['\u2019]s\b")


def fold(text):
    """Lower case, every run of other characters one space, "don't" one word."""
    return re.sub(r"[^a-z0-9]+", " ", str(text or "").lower().replace("\u2019", "'").replace("'", "")).strip()


def packed(text):
    """Letters and digits alone: a word broken at the end of a printed line, or a curly quote, is no difference."""
    return re.sub(r"[^a-z0-9]+", "", str(text or "").lower())


def said_in(quote, text, least=1):
    """Do these quoted words stand in the text, in this order? "..." in the quote leaves words out. least: how many words
    it must have to count."""
    parts = [p for p in re.split(r"\.{3,}|\u2026|\[\.*\]", str(quote or "")) if packed(p)]
    if sum(len(fold(p).split()) for p in parts) < least:
        return False
    body, at = packed(text), 0
    for p in parts:
        i = body.find(packed(p), at)
        if i < 0:
            return False
        at = i + len(packed(p))
    return bool(parts)


def named_in(name, text):
    """Is this name in the text, as whole words?"""
    n = fold(name)
    return bool(n) and f" {n} " in f" {fold(re.sub(POSSESSIVE, '', str(text or '')))} "


# ---------- the DM's call ----------
def call(data):
    """The DM's call as a vote: (vote, None), or (None, why it is none). pick is counted from 0 inside."""
    data = data if isinstance(data, dict) else {}
    kind = fold(data.get("kind"))
    if kind not in KINDS:
        return None, "kind is death, ruling or plot"
    question = clip(data.get("question"), QUESTION)
    options = data["options"] if isinstance(data.get("options"), list) else []
    options = [clip(o, OPTION) for o in options if one_line(o)]
    if not question:
        return None, "question: what is being decided, in one line"
    if not 2 <= len(options) <= len(LETTERS):
        return None, "options: two or three, each one line that says what happens"
    if len({fold(o) for o in options}) < len(options):
        return None, "two of the options are the same"
    try:
        pick = int(data.get("pick")) - 1
    except (TypeError, ValueError):
        pick = -1
    if not 0 <= pick < len(options):
        return None, f"pick: your own option, 1 to {len(options)} (it is Casper's vote)"
    pages = data.get("pages") if isinstance(data.get("pages"), list) else [data["pages"]] if data.get("pages") else []
    return {"kind": kind, "question": question, "options": options, "pick": pick, "why": clip_words(data.get("why")),
            "facts": clip(data.get("facts"), FACTS), "rule": clip(data.get("rule"), QUESTION) if kind == "ruling" else "",
            "pages": [one_line(p) for p in pages if one_line(p)][:PAGES], "again": data.get("again") is True,
            "secret": clip(data.get("secret"), FACTS) if kind == "plot" else ""}, None


FOE_DOES = ("finish", "leave", "take")                # what the three options of foe_vote are to the fight code


def on_feet(standing):
    """Who of the other side is still standing, as an option names them, "" for nobody."""
    return " or ".join(one_line(s) for s in list(standing)[:3])


def foe_vote(foe, pc, standing=(), facts=""):
    """Code's own vote, always the same question: a foe's blow is written on a player character who lies unconscious.
    The book leaves this one to the game master (Core p. 169 and 173), so no page answers it. Casper's pick is the blow
    that was written. standing: who of the other side is still on their feet."""
    others = on_feet(standing)
    vote, why = call({
        "kind": "death", "question": f"{pc} lies unconscious within reach of {foe}. What does {foe} do?",
        "options": [f"{foe} kills {pc} on its next Turn, unless somebody stops it",
                    f"{foe} leaves {pc} lying and turns on {others}" if others else f"{foe} leaves {pc} lying and moves on",
                    f"{foe} takes {pc}: drags them off, robs them or holds them"],
        "pick": 1, "why": "a foe that means to kill ends what it began", "facts": facts})
    return ({**vote, "by_code": True}, None) if vote else (None, why)


def foe_does(r):
    """What the fight code does with it: finish (after a warning), leave or take. None: the line stands as it was written
    and is rolled as ever, because no vote was held or it had no quorum. A vote that fails never kills."""
    if r is None or (r["how"] == "no quorum" and r["option"] is not None):
        return None
    return FOE_DOES[r["option"]] if r["option"] is not None else "leave"


def foe_words(does, foe, pc, standing=()):
    """What whoever tells the fight is told to do with it."""
    return f"{_foe_words(does, foe, pc, on_feet(standing))} Do not mention a vote."


def _foe_words(does, foe, pc, others):
    return {"finish": f"The blow does not land yet. Tell how {foe} turns on {pc}, and say in one \"> \" line of your own that "
                      f"{foe} kills {pc} on its next Turn unless somebody stops it. Nothing more for {foe} this Turn. On that "
                      f"Turn write \"> Attack: {foe} on {pc}\" again: code lands it then, or tells you what stopped it.",
            "leave": f"{foe} leaves {pc} lying. " + (f"Write its line at {others} instead." if others else
                                                    f"Tell where {foe} goes instead."),
            "take": f"{foe} takes {pc} and does not strike: tell how it drags them off, robs them or holds them."}[does]


def codes_own(vote, pcs, foes):
    """(foe, character) when the DM calls a death vote that code calls by itself: it names a character who lies Unconscious
    and a foe of the scene. Else None. pcs, foes: the table as the game has it."""
    if vote["kind"] != "death" or vote["again"]:
        return None
    said = " ".join([vote["question"], *vote["options"]])
    pc = next((p["name"] for p in pcs or [] if isinstance(p, dict) and p.get("name") and "Unconscious" in (p.get("conditions") or [])
               and tells(p["name"], said)), None)
    foe = next((f for f in foes or [] if tells(re.sub(r"\s+#?\d+$", "", one_line(f)), said)), None)       # "Bandit 2": "the bandit"
    return (one_line(foe), one_line(pc)) if foe and pc else None


# ---------- what each mind is given ----------
def system(seat, folder=JOB_DIR):
    """A seat's instructions: what every mind is told, then its own side."""
    parts = []
    for name in ("head", seat):
        with open(os.path.join(folder, f"{name}.md"), encoding="utf-8") as f:
            parts.append(f.read().strip())
    return "\n\n".join(parts)


KIND_WORDS = {"death": "a death: an option may kill a player character with no roll that could save them",
              "ruling": "a ruling: the game master found no rule for it",
              "plot": "a turn of the story that the game master would choose alone"}


def pc_line(pc):
    who = " ".join(one_line(pc.get(k)) for k in ("species", "career") if one_line(pc.get(k)))
    bits = [who or None, f"played by {pc['player']}" if pc.get("player") else "no player named",
            "not at the table tonight" if pc.get("here") is False else None,
            f"Wounds {pc['wounds']}" if pc.get("wounds") not in (None, "") else None,
            ", ".join(pc.get("conditions") or []) or None]
    return f"- {pc['name']}: " + "; ".join(b for b in bits if b)


def last_lines(lines):
    """The table's last public lines: LINES of them, LINES_CHARS in all, the newest kept."""
    out, room = [], LINES_CHARS
    for line in reversed([one_line(x) for x in lines or [] if one_line(x)][-LINES:]):
        if room < 40:
            break
        out.insert(0, clip(line, room))
        room -= len(out[0])
    return out


def shuffled(n, rng=random):
    """An order of the options for one mind: the letter's place -> the option."""
    order = list(range(n))
    rng.shuffle(order)
    return order


def prompt(vote, seat, order, table):
    """What one mind is asked. table: {pcs: [{name, player, here, wounds, conditions}], lines: the table's last public
    lines, agreement: {lines, veils}, rules: optional rules that are on, rulings: earlier ones that bear on it, pages:
    [{cite, text}] the DM looked at, for Melchior alone}. The DM's own pick is not in it, and neither is its why."""
    agreed = table.get("agreement") or {}
    parts = [f"The call is {KIND_WORDS[vote['kind']]}.", "", f"The question: {vote['question']}", "", "The options:"]
    parts += [f"{LETTERS[i]}. {vote['options'][o]}" for i, o in enumerate(order)]
    if vote["facts"]:
        parts += ["", f"What the game master knows: {vote['facts']}"]
    if vote["secret"]:
        parts += ["", f"What only the game master knows, a secret of the story: {vote['secret']}"]
    parts += ["", "The player characters:"] + ([pc_line(p) for p in table.get("pcs") or []] or ["- (not listed)"])
    lines = last_lines(table.get("lines"))
    if lines:
        parts += ["", "The last lines at the table, oldest first:"] + lines
    kept = [("Lines, never in the game", agreed.get("lines")), ("Veils, never shown", agreed.get("veils"))]
    kept = [f"- {what}: {'; '.join(x)}" for what, x in kept if x]
    parts += ["", "The table agreement:"] + (kept or ["- none written, so no option can cross it"])
    if table.get("rules"):
        parts += ["", "Optional rules this table plays with:"] + [f"- {r}" for r in table["rules"]]
    if table.get("rulings"):
        parts += ["", "Earlier rulings at this table:"] + [f"- {r}" for r in table["rulings"]]
    if seat == "melchior":
        for p in (table.get("pages") or [])[:PAGES]:
            parts += ["", f"From the rulebooks, {p['cite']}:", str(p["text"])[:PAGE_CHARS].strip()]
    return "\n".join(parts + ["", "Your answer:"])


# ---------- the answer ----------
STOP = re.compile(r"^stop\s+(book|rule\s+zero|agreement)\b\s*(.*)$", re.I)
# the letter, its option beside it or not
VOTE = re.compile(r"^(?:option\s+|vote\s*:\s*)?([A-C])(?:\s*[.):]?|[.):]\s+\S.*)$", re.I)
# a stop whose quote runs over several lines
WRAPPED = re.compile(r"^(\W*stop\b[^\"\u201c\n]*[\"\u201c][^\"\u201d]*[\"\u201d])", re.I | re.M)
FIELD = re.compile(r"^(reason|changes\s+if)\s*:\s*(.*)$", re.I)
QUOTED = re.compile(r"[\"\u201c](.+)[\"\u201d]")


def read(answer, order):
    """One mind's answer: {option, reason, changes, stops: [{kind, option | page, quote}]}, or None when it is off the
    form. option is None when it only stopped something."""
    out = {"option": None, "reason": "", "changes": "", "stops": []}
    for raw in WRAPPED.sub(lambda m: one_line(m.group(1)), str(answer or "")).splitlines():
        line = raw.strip().strip("`*").strip().replace("**", "")
        if not line:
            continue
        m = STOP.match(line)
        if m:
            kind, rest = fold(m.group(1)), m.group(2)
            q = QUOTED.search(rest)
            stop = {"kind": kind, "quote": one_line(q.group(1)) if q else ""}
            where = one_line(rest[:q.start()] if q else rest).strip(" :,")
            if kind == "book":
                stop["page"] = where
            else:
                letter = re.fullmatch(r"(?:option\s+)?([A-C])", where, re.I)
                if not letter or LETTERS.index(letter.group(1).upper()) >= len(order):
                    return None
                stop["option"] = order[LETTERS.index(letter.group(1).upper())]
            out["stops"].append(stop)
            continue
        m = VOTE.match(line)
        if m and out["option"] is None and not out["reason"]:
            i = LETTERS.index(m.group(1).upper())
            if i >= len(order):
                return None
            out["option"] = order[i]
            continue
        m = FIELD.match(line)
        if m and out["option"] is not None:
            out["reason" if m.group(1).lower() == "reason" else "changes"] = clip_words(m.group(2))
            continue
        return None                                   # prose, a second letter, a heading: off the form
    if out["option"] is not None and not out["reason"]:
        return None
    return out if out["option"] is not None or out["stops"] else None


# ---------- the rulebooks ----------
def columns(text):
    """A printed page in reading order. The extract keeps its two columns side by side: the gutter is where most lines
    that have words on both sides have room."""
    lines = str(text or "").splitlines()
    wide = max((len(x) for x in lines), default=0)

    def both(x, c):
        return x[:c].strip() and x[c:].strip() and x[max(0, c - 2):c] == "  "
    at, n = max(((c, sum(1 for x in lines if both(x, c))) for c in range(wide // 3, wide * 3 // 4 + 1)),
                key=lambda t: (t[1], t[0]), default=(0, 0))
    if n < 5:
        return "\n".join(x.strip() for x in lines)
    left, right = [], []
    for x in lines:
        gap = next((m.end() for m in re.finditer(r" {2,}", x)
                    if m.start() <= at <= m.end() + 1 and x[:m.start()].strip()), None)
        if gap is None and len(x) > at and x[:at].strip():        # a line across the page
            left.append(x.strip())
            continue
        cut = at if gap is None else gap
        left.append(x[:cut].strip())
        right.append(x[cut:].strip())
    return re.sub(r"\n{3,}", "\n\n", "\n".join(left + [""] + right)).strip()


class Library:
    """The rules clerk's library (Malus Rules\\books): <book>\\p171.txt, a printed page, or <book>\\<journal> <page>.txt.
    Each file begins with the line it is cited by, "[Core p. 171]"."""

    def __init__(self, folder):
        self.folder = folder

    def _names(self, book):
        """What a book may be called: its folder's name and the one its pages are cited by, without "the"."""
        first = next((f for f in sorted(os.listdir(os.path.join(self.folder, book))) if f.endswith(".txt")), None)
        page = self._open(os.path.join(self.folder, book, first)) if first else None
        cited = re.split(r" p\. \d|, ['\u2018\u2019]", page["cite"])[0] if page else ""
        return {re.sub(r"^the ", "", fold(n)) for n in (book, cited)} - {""}

    def _book(self, ref):
        """(the book's folder, what follows its name) for "core 166", "Core p. 166" or "Winds of Magic, 'Channelling'". A
        path is only ever made of names this folder holds: no reference leads out of it."""
        want = re.sub(r"^the ", "", fold(ref))
        try:
            books = sorted(d for d in os.listdir(self.folder) if os.path.isdir(os.path.join(self.folder, d)))
        except OSError:
            return None, ""
        names = sorted(((n, b) for b in books for n in self._names(b)), key=lambda x: -len(x[0]))
        for name, book in names:
            if f"{want} ".startswith(f"{name} "):
                return book, want[len(name):].strip()
        return None, ""

    def _files(self, ref, beside):
        book, rest = self._book(ref)
        if book is None or not rest:
            return []
        folder = os.path.join(self.folder, book)
        m = re.fullmatch(r"(?:rulebook )?(?:pp?|pages?)? ?(\d{1,3})(?: .*)?", rest)
        if m:
            n = int(m.group(1))
            return [os.path.join(folder, f"p{k:03d}.txt") for k in ((n, n - 1, n + 1) if beside else (n,))]
        names = [f for f in sorted(os.listdir(folder)) if f.endswith(".txt")]
        hits = [f for f in names if fold(f[:-4]) == rest]
        hits = hits or [f for f in names if f" {rest} " in f" {fold(f[:-4])} "]
        return [os.path.join(folder, f) for f in hits] if len(hits) == 1 else []     # two journals fit: none is named

    def _open(self, path):
        try:
            with open(path, encoding="utf-8") as f:
                head, _, body = f.read().partition("\n")
        except OSError:
            return None
        return {"cite": head.strip().strip("[]"), "text": body.strip()}

    def page(self, ref):
        """{cite, text in reading order} of the page a reference names, or None."""
        for path in self._files(ref, False):
            p = self._open(path)
            if p:
                return {"cite": p["cite"], "text": columns(p["text"])}
        return None

    def says(self, ref, quote):
        """The citation of the page that holds these words, that one or its neighbour, or None."""
        for path in self._files(ref, True):
            p = self._open(path)
            if p and (said_in(quote, columns(p["text"]), QUOTE) or said_in(quote, p["text"], QUOTE)):
                return p["cite"]
        return None


# ---------- what the table has agreed ----------
def _section(text, heading):
    m = re.search(rf"^##[ \t]+{re.escape(heading)}[^\n]*$", str(text or ""), re.M | re.I)
    return re.split(r"^##[ \t]", text[m.end():], maxsplit=1, flags=re.M)[0] if m else ""


def _items(text):
    items = (one_line(p).strip(" .") for p in re.split(r"[;\n]", text))
    return [x for x in items if x and not x.startswith(("(", "<", "_"))]


def agreement(log_text):
    """The lines and veils of the campaign log's "Table agreement": {lines: [...], veils: [...]}, empty until it is set."""
    out, at = {"lines": [], "veils": []}, None
    for raw in _section(log_text, "Table agreement").splitlines():
        m = re.match(r"^- (Lines|Veils)\b[^:]*:(.*)$", raw, re.I)
        if m:
            at = m.group(1).lower()
            out[at] += _items(m.group(2))
        elif re.match(r"^\S", raw):
            at = None
        elif at:
            out[at] += _items(re.sub(r"^\s*[-*]\s+", "", raw))
    return out


def optional_rules(table_rules, chars=140):
    """The optional rules that are on (table-rules.md, "Optional rules"), each its first sentence."""
    out = []
    for item in re.split(r"^- ", _section(table_rules, "Optional rules"), flags=re.M)[1:]:
        m = re.match(r"ON\b(?:\s*\([^)]*\))?\s*:\s*(.*)", one_line(item))
        if m:
            out.append(clip(re.split(r"(?<=[a-z)])\.\s(?=[A-Z])", m.group(1))[0], chars))
    return out


# ---------- the count ----------
PARTY = ("the party", "the group", "the player characters", "the characters", "the pcs", "you", "everyone")
PRONOUN = re.compile(r"\b(?:he|she|they)\b", re.I)


def names_pc(text, pcs):
    """Does this speak of a player character: by name or first name, as "the dwarf" or "the student", or as the party?"""
    names = []
    for p in pcs or []:
        name = one_line(p.get("name"))
        names += [name, name.split(" ")[0], f"the {one_line(p.get('species'))}", f"the {one_line(p.get('career'))}"]
    return any(named_in(n, text) for n in names + list(PARTY) if n and fold(n) != "the")


def agreed_line(quote, agreed):
    """The line or veil of the table agreement these words are, or None: all of it, or two words of it at least."""
    q = f" {fold(quote)} "
    for line in (agreed.get("lines") or []) + (agreed.get("veils") or []):
        words = f" {fold(line)} "
        if words.strip() and (words in q or (len(q.split()) >= 2 and q in words)):
            return line
    return None


def check_stop(stop, vote, table, library):
    """Does this stop hold? (what it points at, None) or (None, why it is thrown away)."""
    if vote.get("by_code") and stop["kind"] != "agreement":
        return None, "the book leaves this question open, and code wrote its options"
    if stop["kind"] == "book":
        cite = library.says(stop["page"], stop["quote"]) if library is not None else None
        return (cite, None) if cite else (None, "the words are not on that page")
    if stop["kind"] == "agreement":
        line = agreed_line(stop["quote"], table.get("agreement") or {})
        return (line, None) if line else (None, "the table agreed no such line")
    option, pcs = vote["options"][stop["option"]], table.get("pcs")
    if not said_in(stop["quote"], option, min(2, len(fold(option).split()))):
        return None, "the words are not in that option"
    # "He begs for mercy" is a player character's when the question is about one
    if names_pc(option, pcs) or (PRONOUN.search(option) and names_pc(vote["question"], pcs)):
        return option, None
    return None, "the option names no player character"


def settle(vote, answers, table, library=None):
    """What came of a vote. answers: {seat: {"answer": its words or None, "order", "why": why there is none, "ms"}}.
    -> {option: the one to play or None, how, score, book: {by, cite, quote} or None,
        struck: {option: {by, kind, line}},
        votes: {mind: {option, reason, changes, why: why it has no vote, said: the option it named, stops, thrown}}}
    how: majority; balthasar (they split and he decides); pick (they split without him: the DM's own stands); no quorum
    (fewer than two voices, or code's own vote split without him: the DM's own pick stands, unless it is struck); struck
    (one option is left); none left; book (a page answers it)."""
    votes = {"casper": {"option": vote["pick"], "reason": vote["why"], "changes": "", "why": None, "said": vote["pick"],
                        "stops": [], "thrown": []}}
    struck, book = {}, None
    for seat in SEATS:
        a = answers.get(seat) or {}
        got = read(a["answer"], a["order"]) if a.get("answer") else None
        v = votes[seat] = {"option": None, "reason": "", "changes": "", "said": None, "stops": [], "thrown": [],
                           "why": a.get("why") or ("off the form" if got is None else None)}
        if got is None:
            continue
        v.update({k: got[k] for k in ("option", "reason", "changes")}, said=got["option"])
        for stop in got["stops"]:
            found, why = check_stop(stop, vote, table, library)
            (v["stops"] if found else v["thrown"]).append({**stop, "why": why} if why else {**stop, "found": found})
            if found and stop["kind"] == "book":
                book = book or {"by": seat, "cite": found, "quote": stop["quote"]}
            elif found:
                struck.setdefault(stop["option"], {"by": seat, "kind": stop["kind"], "line": found})
        false_book = any(t["kind"] == "book" for t in v["thrown"])      # that mind is absent, whatever else it wrote
        if false_book or (v["option"] is None and not v["stops"]):
            v.update(option=None, why=f"its stop was thrown away: {v['thrown'][0]['why']}")
    for v in votes.values():
        if v["option"] in struck:
            v.update(option=None, why="struck")
    out = {"option": None, "how": "", "votes": votes, "score": "", "struck": struck, "book": book}
    if book:
        return {**out, "how": "book"}
    left = [i for i in range(len(vote["options"])) if i not in struck]
    if len(left) < 2:
        return {**out, "option": left[0] if left else None, "how": "struck" if left else "none left"}
    here = {m: votes[m]["option"] for m in MINDS if votes[m]["option"] is not None}
    if len(here) < 2:                                     # one voice alone decides nothing, least of all a death
        return {**out, "option": here.get("casper"), "how": "no quorum"}
    counts = {i: sum(1 for o in here.values() if o == i) for i in left}
    most = max(left, key=counts.get)
    if counts[most] >= 2:
        return {**out, "option": most, "how": "majority", "score": f"{counts[most]} to {len(here) - counts[most]}"}
    decides = "balthasar" if "balthasar" in here else "casper"
    if decides == "casper" and vote.get("by_code"):       # Casper's voice is code's own here: it kills nobody by itself
        return {**out, "option": here["casper"], "how": "no quorum"}
    return {**out, "option": here[decides], "how": "balthasar" if decides == "balthasar" else "pick",
            "score": " to ".join("1" * len(here))}


def losers(vote, r):
    """The minds that voted for another option than the one that is played."""
    return [m for m in ("casper", "melchior", "balthasar") if r["option"] is not None and
            r["votes"][m]["option"] not in (None, r["option"])]


def changes(r):
    """What would change this call, as a mind that chose it said (Casper gives no such line)."""
    return next((v["changes"] for v in (r["votes"][s] for s in SEATS)
                 if v["changes"] and r["option"] is not None and v["option"] == r["option"]), "")


# ---------- the run ----------
def hold(vote, table, ask, seconds, rng=random, seats=SEATS):
    """Asks the seats at the same time and waits for them, `seconds` at most. ask(seat, prompt, seconds) -> its words
    (it may raise). -> the answers settle() reads."""
    orders = {s: shuffled(len(vote["options"]), rng) for s in seats}
    got, t0 = {}, time.monotonic()

    def one(seat):
        a = {"answer": None, "order": orders[seat], "why": None}
        try:
            a["answer"] = ask(seat, prompt(vote, seat, orders[seat], table), seconds) or None
            a["why"] = None if a["answer"] else "no answer"
        except Exception as e:
            a["why"] = "late" if type(e).__name__ == "TimeoutExpired" else f"failed ({type(e).__name__})"
        got[seat] = {**a, "ms": round(1000 * (time.monotonic() - t0))}
    threads = [threading.Thread(target=one, args=(s,), daemon=True) for s in seats]
    for t in threads:
        t.start()
    for t in threads:
        t.join(max(0.0, seconds - (time.monotonic() - t0)))
    late = {"answer": None, "why": "late", "ms": round(1000 * seconds)}
    return {s: got.get(s) or {**late, "order": orders[s]} for s in seats}


# ---------- who hears what ----------
def ended(text):
    t = one_line(text)
    return t if t.endswith((".", "!", "?", "...")) else t + "."


SMALL_STARTS = set("""a an the it its he she they his her their there this that these those one two three no nobody nothing
some all both each every only as at by for from in on with when while after before once if""".split())


def lower_first(text):
    """An option inside a sentence: "It holds" -> "it holds"; what may be a name keeps its capital."""
    first = one_line(text).split(" ")[0]
    return text[:1].lower() + text[1:] if first.lower() in SMALL_STARTS else text


def tells(name, text):
    """Does this text give the name away: the whole of it, or a part ("Rolf" of "Rolf Brandt") written as a name?"""
    words = set(re.findall(r"[^\W\d_]+", re.sub(POSSESSIVE, "", str(text or ""))))
    return named_in(name, text) or any(p in words for p in re.findall(r"[^\W\d_]+", str(name or ""))
                                       if p[0].isupper() and p.lower() not in SMALL_STARTS)


def table_line(vote, r, unknown=()):
    """The `> ` line the players see for a death or a ruling, or None: a plot vote, no vote shown, nobody there.
    unknown: names the party has not met or learned; a reason that holds one is left out, and so is an option."""
    if vote["kind"] == "plot" or r["option"] is None or r["how"] not in ("majority", "balthasar", "pick"):
        return None

    def told(text):
        return "" if any(tells(n, text) for n in unknown) else one_line(text)
    who = {"balthasar": ", Balthasar decides", "pick": ", Casper decides"}.get(r["how"], "")
    what = told(vote["options"][r["option"]])
    line = f"> MAGI, {r['score']}{who}" + (f": {ended(lower_first(what))}" if what else ".")
    for m in losers(vote, r):
        why = told(r["votes"][m]["reason"])
        line += f" {NAMES[m]} dissents" + (f": {ended(lower_first(why))}" if why else ".")
    return line


def for_dm(vote, r, mode="on"):
    """What the DM's call answers, to the DM alone. r is None when no vote was held."""
    quiet = "Do not mention the vote."
    pick = f"option {vote['pick'] + 1}: {vote['options'][vote['pick']]}"
    if mode != "on" or r is None:
        return f"MAGI: your own pick stands, {pick}. Do not mention a vote."
    option = r["option"]
    if vote["kind"] == "death" and option is not None:
        quiet = ("If a foe kills a character by this, it does not land at once: say in one \"> \" line that it will, and it lands "
                 f"on that foe's next Turn unless somebody stops it. {quiet}")
    if r["how"] == "book":
        b = r["book"]
        return (f"MAGI: no vote. {NAMES[b['by']]} found a page that answers it: {b['cite']}: \"{b['quote']}\". "
                f"Read that page and play what it says. {quiet}")
    out = []
    for i, s in sorted(r["struck"].items()):
        why = ("it acts for a player character (Rule Zero)" if s["kind"] == "rule zero" else
               f"it crosses the table agreement ({s['line']})")
        out.append(f"Option {i + 1} is struck: {why}.")
    if option is None:
        ask = "every option crosses something above the vote: find another way" if r["how"] == "none left" else (
            "too few answered in time and your own pick is struck: choose one of the others")
        return " ".join([f"MAGI: {ask}."] + out + [quiet])
    if r["how"] == "no quorum":
        return " ".join([f"MAGI: nobody else answered in time, so your own pick stands, {pick}."] + out + [quiet])
    if r["how"] == "struck":
        return " ".join(out + [f"MAGI: one option is left. Play it: {ended(vote['options'][option])}", quiet])

    def named(v):
        return str(v["option"] + 1) if v["option"] is not None else "struck" if v["why"] == "struck" else "absent"
    names = ", ".join(f"{NAMES[m]} {named(r['votes'][m])}" for m in MINDS)
    how = {"balthasar": ", Balthasar decides", "pick": ", your own pick stands"}.get(r["how"], "")
    out.insert(0, f"MAGI: option {option + 1}, {r['score']}{how} ({names}). Play it: {ended(vote['options'][option])}")
    out.append(" ".join(f"{NAMES[s]}: {ended(r['votes'][s]['reason'])}" for s in SEATS if r["votes"][s]["reason"]))
    lost = [(NAMES[m], r["votes"][m]["reason"]) for m in losers(vote, r)]
    lost = " ".join(f"{name}'s case, {ended(why)}" for name, why in lost if why)
    if lost or changes(r):
        out.append(" ".join(x for x in (f"Kept: {lost}" if lost else "",
                                        f"It would change if: {ended(changes(r))}" if changes(r) else "") if x))
    out.append("The vote is the story's secret: never show it, now or later." if vote["kind"] == "plot" else
               f"Code shows the table the result. {quiet}")
    return "\n".join(x for x in out if x)


def note(vote, r):
    """A ruling's note for the records ([note ruling]), or None: the question, the result, the loser's case."""
    if vote["kind"] != "ruling" or r["option"] is None:
        return None
    how = f"MAGI {r['score']}" if r["score"] else "The one option left" if r["how"] == "struck" else "The DM's own ruling"
    lines = [f"{ended(vote['question'])} {ended(vote['options'][r['option']])} {how}, provisional: check."]
    lines += [f"{NAMES[m]}'s case for \"{vote['options'][r['votes'][m]['option']]}\": {ended(r['votes'][m]['reason'])}"
              for m in losers(vote, r) if r["votes"][m]["reason"]]
    if changes(r):
        lines.append(f"It would change if: {ended(changes(r))}")
    return "\n".join(lines)


VERDICT = {True: "approval", False: "opposite", None: "reservation"}      # the board's words: won, lost, absent


def board(vote, r=None, mode="", secret=False):
    """The board's "vote" key: a death or a ruling in full; a plot vote, or a secret one (the guided tutorial's, a
    whisper's), as a kind and a count, with no question, no option and no name. r None: the vote runs."""
    out = {"kind": vote["kind"], "mode": mode, "state": "running" if r is None else "done"}
    if r is not None:
        out["score"] = r["score"] or {"book": "a page answers it"}.get(r["how"], "no vote")
    if vote["kind"] == "plot" or secret:
        return out
    out.update(question=vote["question"], options=list(vote["options"]))
    if r is not None:
        out.update(option=r["option"], how=r["how"], votes={
            m: {"v": VERDICT[None if v["option"] is None or r["option"] is None else v["option"] == r["option"]],
                "option": v["option"], "reason": v["reason"]} for m, v in r["votes"].items()})
    return out


def whole(vote, answers, r, **more):
    """The vote log's line: every word of it. It holds secrets of the story: no page and no report quotes a plot vote."""
    return {**more, **vote, "answers": answers, "result": r}


# ---------- the rulings that were made before ----------
STAMPED = re.compile(r"^- \d{4}-\d\d-\d\d \d\d:\d\d(?:, [^:\n]*)?: (.*)$")


def log_rulings(log_text, heading, mark=""):
    """The rulings a [note ruling] filed under this heading of a log (notes.py), oldest first: [{question, result, where}].
    A log's ruling is one text: it is both the question and its answer."""
    out = []
    for item in re.split(r"^(?=- )", _section(log_text, heading), flags=re.M):
        m = STAMPED.match(item.split("\n", 1)[0])
        if m and m.group(1).startswith(mark):
            said = one_line(m.group(1)[len(mark):])
            out.append({"question": said, "result": said, "where": "the log"})
    return out


def bearing(question, kept, most=3, least=2):
    """The kept rulings that share the most words with this question, for the minds: their results, clipped."""
    mine = key_words(question)
    near = sorted(((len(mine & key_words(k["question"])), k) for k in kept), key=lambda x: -x[0])
    return list(dict.fromkeys(clip(k["result"], 200) for n, k in near if n >= least))[:most]


def kept_for_dm(kept):
    """What the DM's call answers when this was ruled before."""
    return (f"MAGI: no vote, this was ruled before ({kept['where']}): {ended(clip(kept['result'], 400))} Play that: the same "
            "question gets the same answer. Not the same question? Call it again with `again: true`.")


# ---------- the same question again ----------
IDLE = set("""a an the and or of to in on at by for from with is are was were be been do does did can could may might
will would shall should must it its he she they them his her their this that these those what which who whom how when
where why if than then so as not no any some there here have has had one more""".split())


def key_words(text):
    out = set()
    for w in fold(text).split():
        if w not in IDLE and len(w) > 2:
            out.add(re.sub(r"(?<=\w{3})(?:ing|ed|es|s)$", "", w))
    return out


def same_numbers(question, kept):
    """The kept rulings that hold every number of this question: a leap of 9 yards is not the leap of 4 ruled on before."""
    numbers = set(re.findall(r"\d+", one_line(question)))
    return [k for k in kept or [] if numbers <= set(re.findall(r"\d+", one_line(k.get("question"))))]


def same_question(question, kept, least=0.75):
    """The kept ruling that this question asks again ({question, ...}), or None: at least three words that matter are
    shared, and they are most of the shorter question's."""
    mine, best = key_words(question), (0.0, None)
    for k in kept or []:
        theirs = key_words(k.get("question"))
        both = len(mine & theirs)
        if both >= 3 and both / min(len(mine), len(theirs)) >= least:
            best = max(best, (both / len(mine | theirs), k), key=lambda x: x[0])
    return best[1]
