"""The old records, searched by code (issue #177, brief project-files/briefs/old-facts-check.md, part 1).

A player's words reach back to an earlier session: before the DM answers, code looks through the mode's record files and
puts the lines that speak of it on the DM's prompt. The same search finds the lines the check holds the answer against
(old_facts.py).

  Records    a mode's record files as lines, each with where it stands: the session log, sessions\\, scenes\\, arc\\,
             chapters.md, the plan, the recaps, the NPC and world cards. A file is read again only when it changed
  find()     the lines that share the most telling words with a question. A rare word (a name, "candlesticks") weighs
             more than a common one ("party"), by how many lines hold it; a card's own name counts for each of its lines
  search()   find() for each question in a player's words
  reaches_back()  a player's line asks about something that is over, not about the scene under way
  block()    the lines as the DM's prompt carries them

Only files the DM itself may read. The accounts and the clocks live in Foundry's journal: what the DM Helper answered is
handed in by the bridge (extra lines). Pure: test_old_records.py runs with no Foundry and no Claude.
"""
import json
import math
import os
import re
import threading

LINES, CHARS = 8, 2200           # what the DM's prompt gets at most
LINE_CHARS = 360                 # one line of it
ENOUGH = 0.34                    # a line must reach this share of what the best line has
NEED = 0.6                       # the least a best line must have, as a share of what a word of a single line weighs: one
                                 # rare word, or two less rare ones
NAMED = 0.5                      # a word of a card's own name that its line does not say counts this much
SESSION = 4.0                    # what a line of the very session asked for ("in session 5") gets on top
GM_HEADS = re.compile(r"(?:^|, )(?:secrets?|truth|wants|feels about|gm)\b", re.I)
GM_LINE = re.compile(r"^(?:[-*]\s+)?\(GM\)")
HIDDEN = re.compile(r":\s*(?:hides|lies)\b", re.I)         # a card's "Knows" line: "<fact>: hides"
LOG_SKIP = ("next up", "house rules", "table agreement")          # parts of the log that are no record of play
KINDS = {"log": 0, "session": 1, "npc": 2, "world": 3, "scene": 4, "chapter": 5, "arc": 6, "plan": 7, "recap": 8,
         "tool": 9}      # (tool: a line the bridge hands in, of no file)

WORD = re.compile(r"[^\W_]+(?:['’-][^\W_]+)*")
SMALL = set("""a about after again against all also an and any anyone are as at away back be because been before being but by can
could did do does doing don down during each ever every few for from further get give given go going gone got had has have having
he her here hers him his how i if in into is it its just know let like make many me might more most much my name named no nor not
now of off old on once one only or other our out over own party player players please really remember said same say says see seen
session she should so some someone something still such tell than that the their them then there these they thing things this
those through time to told too under until up us very want was way we well were what when where which while who whom whose why will
with would yes yet you your dm gm ooc night last earlier ago""".split())


PASTS = dict(p.split(":") for p in """paid:pay sold:sell bought:buy gave:give found:find lost:lose stole:steal stolen:steal
broke:break broken:break met:meet fought:fight caught:catch brought:bring hid:hide hidden:hide took:take taken:take kept:keep
died:die dead:die death:die wrote:write written:write swore:swear sworn:swear sent:send lent:lend burnt:burn threw:throw drank:drink
owes:owe owed:owe wore:wear rode:ride stood:stand fell:fall fallen:fall chose:choose spoke:speak heard:hear thought:think""".split())
KIN = [{"owe", "debt", "promis", "pay", "repay", "swear"}, {"die", "kill", "murder", "slain"}]     # a question may use one, the record another
KIN_WEIGHT = 0.4


def stem(w):
    """A word as it is compared: no case, no possessive, a past tense as its present, a longer one cut short ("signalling",
    "signals")."""
    w = re.sub(r"'s?$", "", w.lower().replace("’", "'"))
    w = PASTS.get(w, w)
    if w.isdigit() or len(w) < 4:
        return w
    short = re.sub(r"(?:ing|ed|s)$", "", w) if not w.endswith("ss") else w
    return re.sub(r"(?<=\w{3})e$", "", short if len(short) > 2 else w)[:6]


def stems(text):
    return {stem(w) for w in WORD.findall(str(text or ""))
            if w.lower().replace("’", "'") not in SMALL and (len(w) > 2 or w.isdigit() or w.isupper())}


class Line:
    """One line of the records. file: where it stands ("sessions\\018-2025-05-24.md"); under: its heading there; kind:
    KINDS; named: the words of its card's own name, which count for the line; session: its session's number; front: a
    card's own first line (its name, role and place); gm: it stands where the DM keeps what no player knows."""
    __slots__ = ("file", "under", "text", "kind", "stems", "named", "session", "front", "gm")

    def __init__(self, file, under, text, kind, named=(), session=None, front=False, gm=False):
        self.file, self.under, self.text, self.kind = file, under, text, kind
        self.stems, self.named, self.session, self.front = stems(text), frozenset(named), session, front
        self.gm = gm or kind in ("arc", "plan") or bool(GM_HEADS.search(under) or GM_LINE.search(text)
                                                       or (kind == "npc" and HIDDEN.search(text)))

    def size(self):
        """The characters it takes on a prompt, about."""
        return min(len(self.text), LINE_CHARS) + len(self.where()) + 6

    def where(self):
        at = f"{self.file}, {self.under}" if self.under else self.file
        return at + (" (GM only)" if self.gm and "GM only" not in self.text else "")


# ---------- what stands in no file, cut into lines ----------
HEAD_OF = re.compile(r"""(?:It returned \([^)]*\):\s*)?(?:[-*]\s+)?(\w+ "[^"]+"|[^|:(.;]{3,80})""")


def listed(where, body):
    """A tool's answer, or a list code put on the DM's prompt, as Lines. A row set in under another ("  Traces not yet found:
    ...", below its clock) stands under that one's name; a row too long for one line is cut at its bars, and each part
    stands under the first."""
    out, head = [], ""
    for raw in re.split(r"\\n|\n", str(body or "").replace('\\"', '"')):
        row, inner = raw.strip(), raw[:1].isspace()
        if not inner:
            m = HEAD_OF.match(row)
            head = m.group(1).strip() if m else ""
        parts = [row]
        if len(row) > LINE_CHARS:
            parts = [s for cell in row.split(" | ") for s in (re.split(r"(?<=\.); ", cell) if len(cell) > LINE_CHARS else [cell])]
        for i, part in enumerate(parts):
            if stems(part):
                under = head if inner or i else ""
                out.append(Line(where, under, part, "tool", stems(under)))
    return out


# ---------- a file, cut into lines ----------
SENTENCE = re.compile(r"(?<=[.!?…])[\"”’')\]]*\s+(?=[\"“‘'(\[]*[^\W_a-z])")
SHORT = re.compile(r"(?:\b(?:Mr|Mrs|Ms|Dr|St|vs|pp?|etc|No)|\b[A-Z]|\be\.g|\bi\.e)\.$")


def sentences(text):
    """A paragraph's sentences. "St. Anna" is not cut in two."""
    out = []
    for s in SENTENCE.split(re.sub(r"\s+", " ", str(text or "")).strip()):
        if out and SHORT.search(out[-1]):
            out[-1] += " " + s
        elif s:
            out.append(s)
    return out


def _blocks(text):
    """(heading, text) of each list item, table row and paragraph of a Markdown file, wrapped lines joined."""
    under, cur = "", []
    for raw in str(text or "").splitlines() + [""]:
        line = raw.strip()
        head = re.match(r"^#{1,6}\s+(.*)$", line)
        item = re.match(r"^(?:[-*]|\d+[.)])\s+", line)
        if head or item or not line or line.startswith("|") or (cur and cur[0].startswith("|")):
            if cur:
                yield under, " ".join(cur), False
            cur = []
        if head:
            under = head.group(1).strip()
            yield under, under, True
        elif line and not re.fullmatch(r"[|\s:-]+", line) and not line.startswith("<!--"):
            cur.append(line)


def _front(text):
    """(the front matter's fields, the rest) of a card."""
    m = re.match(r"\s*---\s*\n(.*?)\n---\s*(?:\n|$)", text, re.S)
    if not m:
        return {}, text
    fields = dict(re.match(r"([\w-]+)\s*:\s*(.*)$", ln).groups() for ln in m.group(1).splitlines() if re.match(r"[\w-]+\s*:", ln))
    return {k: v.strip().strip("\"'") for k, v in fields.items()}, text[m.end():]


CARD_FIELDS = ("role", "about", "place", "status")
NO_RECORD = re.compile(r"^\(?(?:One card per NPC|Places live on|Checked rulings live|Promises, debts, rewards and who|The newest three sessions|Never reveal anything|The GM's memory between|One paragraph for each finished)", re.I)


def cut(file, kind, text):
    """One record file as Lines."""
    text = text.replace("\r\n", "\n").lstrip("\ufeff")
    if kind == "recap":
        try:
            d = json.loads(text)
        except ValueError:
            return []
        title = str(d.get("title") or "")
        return [Line(file, title, s, kind) for p in re.split(r"\n\s*\n", str(d.get("text") or "")) for s in sentences(p)]
    named, out, skip = set(), [], False
    if kind in ("npc", "world"):
        f, text = _front(text)
        name = f.get("name") or os.path.splitext(os.path.basename(file))[0]
        named = stems(name) | stems(f.get("aliases"))
        said = "; ".join(f"{k} {f[k]}" for k in CARD_FIELDS if f.get(k))
        if said:
            out.append(Line(file, "", f"{name}: {said}", kind, named, front=True))
    session, number = "", None
    for under, t, head in _blocks(text):
        if head:
            m = re.match(r"Session \d+\b.*", under)
            if kind == "log":
                skip = not m and under.lower().startswith(LOG_SKIP) or (skip and bool(m is None) and under.startswith("Secrets"))
            if m:
                session, number = under, int(re.search(r"\d+", under).group(0))
            continue
        if skip:
            continue
        row = re.match(r"(?:[-*|]\s*)Session (\d+)\b", t)          # a star or an XP row in the log names its session itself
        n = int(row.group(1)) if row else number
        place = f"{session}, {under}" if session and under != session else under
        if t.startswith(("-", "*", "|")) or re.match(r"\d+[.)]\s", t):
            bits = [re.sub(r"^[-*]\s+", "", t)]
        else:
            bits = sentences(t)
        gm = False
        for b in bits:
            gm = gm or bool(GM_LINE.match(b))                       # ("(GM)": the rest of its paragraph too)
            if stems(b) and not NO_RECORD.match(b):
                out.append(Line(file, place, b, kind, named, n, gm=gm))
    return out


class Records:
    """A mode's record files. root: the folder they stand in (the kit, or its sandbox folder); rel: how the DM names it
    ("" or "sandbox\\"); log, plan: those two files' names. lines() reads what changed since the last time."""

    def __init__(self, root, rel="", log="campaign-log.md", plan="campaign-arc.md", say=None):
        self.root, self.rel, self.names = root, rel, {"log": log, "plan": plan}
        self.say = say or (lambda m: None)
        self.lock, self.seen, self.all, self.count = threading.Lock(), {}, [], {}

    def _files(self):
        for kind, name in (("log", self.names["log"]), ("plan", self.names["plan"]), ("chapter", "chapters.md")):
            yield kind, name
        for kind, folder, ends in (("session", "sessions", ".md"), ("scene", "scenes", ".md"), ("arc", "arc", ".md"),
                                   ("npc", "npcs", ".md"), ("world", "world", ".md"), ("recap", "handouts", ".json")):
            try:
                names = sorted(os.listdir(os.path.join(self.root, folder)))
            except OSError:
                continue
            for n in names:
                if n.endswith(ends) and not n.startswith(("_", ".")) and n.lower() != "readme.md" \
                        and (kind != "recap" or n.startswith("recap-")):
                    yield kind, folder + "\\" + n

    def lines(self):
        with self.lock:
            seen, changed = {}, False
            for kind, name in self._files():
                path = os.path.join(self.root, *name.split("\\"))
                try:
                    st = os.stat(path)
                    mark = (st.st_mtime_ns, st.st_size)
                    was = self.seen.get(name)
                    if was and was[0] == mark:
                        seen[name] = was
                        continue
                    with open(path, encoding="utf-8", errors="replace") as f:
                        seen[name] = (mark, cut(self.rel + name, kind, f.read()))
                    changed = True
                except OSError as e:
                    if os.path.exists(path):
                        self.say(f"old records: {name} not read: {e!r}")
            if changed or len(seen) != len(self.seen):
                self.all = [x for _, got in seen.values() for x in got]
                self.count = {}
                for x in self.all:
                    for w in x.stems | x.named:
                        self.count[w] = self.count.get(w, 0) + 1
            self.seen = seen
            return self.all

    def weight(self, w):
        """How telling a word is: 0 for one no line holds, most for one that stands in a single line."""
        n = self.count.get(w, 0)
        return math.log(1 + len(self.all) / n) if n else 0.0

    def still(self):
        """These records as they stand now, for one answer's many searches: the files are looked at once."""
        return _Still(self.lines(), self.weight)


class _Still:
    def __init__(self, lines, weight):
        self.all, self.weight = lines, weight

    def lines(self):
        return self.all

    def still(self):
        return self


def same(new, shown):
    """This line says nothing the one already shown does not (a card repeats what the session's write-up told). One word more
    is enough to show it: "steward" was the word a good answer rested on; so is another card's name, for a line that two
    cards have."""
    return bool(new.stems) and new.stems | new.named <= shown.stems | shown.named


def pick(ranked, most, chars, out=()):
    """out, and the first of these lines that say something new, up to most lines and chars characters in all."""
    out = list(out)
    used = sum(x.size() for x in out)
    for x in ranked:
        if len(out) >= most:
            break
        if any(x is y or same(x, y) for y in out):
            continue
        used += x.size()
        if out and used > chars:
            break
        out.append(x)
    return out


def in_turn(lists):
    """Every list's first line, then every list's second, and so on."""
    for rank in range(max(map(len, lists), default=0)):
        yield from (got[rank] for got in lists if rank < len(got))


def _score(x, want, weight):
    inside = want & x.stems
    return sum(weight[w] for w in inside) + NAMED * sum(weight[w] for w in (want & x.named) - inside), bool(inside)


def find(records, question, extra=(), most=LINES, chars=CHARS, skip=()):
    """The lines of the records, and of extra (Lines the bridge hands in), that speak of this question, the best first:
    [Line]. [] when no line shares enough with it. skip: words that say little here (the PCs' own names)."""
    lines = list(records.lines()) + list(extra)
    rare = math.log(1 + max(1, len(lines)))
    want = stems(question) - set(skip)
    weight = {w: records.weight(w) or (rare / 2 if any(w in x.stems for x in extra) else 0.0) for w in want}
    for kin in KIN:                       # ("do we still owe her" finds "promised her a new chain")
        if want & kin:
            weight.update({w: KIN_WEIGHT * records.weight(w) for w in kin - want})
            want = want | kin
    asked = {int(n) for n in re.findall(r"\bsession (\d+)\b", str(question or ""), re.I)}
    # the cards the question is about, by their own first line ("the ferrywoman at Brackwater" is Ilse Karrow): their
    # names count from here on, so what other files tell of them by name is found too
    fronts = sorted(((_score(x, want, weight)[0], x) for x in lines if x.front and want & x.stems), key=lambda p: -p[0])
    top = fronts[0][0] if fronts else 0
    about = set().union(*(x.named for s, x in fronts[:3] if s >= 0.75 * top and s >= NEED * rare)) - want
    weight.update({w: NAMED * records.weight(w) for w in about})
    got = []
    for x in lines:
        s, says = _score(x, want | about, weight)
        if asked:
            s = s + SESSION if x.session in asked else s * 0.5
        if s > 0 and (says or x.named & about or x.session in asked):
            got.append((s, x))
    got.sort(key=lambda p: (-p[0], KINDS.get(p[1].kind, 9), p[1].file))
    if not got or got[0][0] < NEED * rare:
        return []
    return pick((x for s, x in got if s >= ENOUGH * got[0][0]), most, chars)


def asks(text):
    """The questions in a player's words, each alone; their whole words when there is none."""
    got = [s for s in (q.strip() for q in re.findall(r"[^.?!\n]+\?", str(text or ""))) if stems(s)]
    return got or [str(text or "")]


def search(records, text, extra=(), most=LINES, chars=CHARS, skip=()):
    """find() for each question in a player's words: every question's best line before any second one. Two questions may
    have half as many lines again."""
    each = [find(records, q, extra, most, chars, skip=skip) for q in asks(text)[:6]]
    if len([g for g in each if g]) > 1:
        most, chars = most * 3 // 2, chars * 3 // 2
    return pick(in_turn(each), most, chars)


# ---------- does a line ask about the past? ----------
BACK = re.compile(                # words that say so by themselves, in a question or not
    r"\b(?:remember|recall|remind (?:me|us)|back (?:when|then)|last (?:time|session|week|month)|(?:the )?other (?:day|night|week)|"
    r"(?:in|from|since|after|before) session|session \d+|sessions? ago|(?:days?|weeks?|months?|years?) ago|"
    r"(?:did|have|had|has)(?:n['’]?t)? (?:we|i|they|he|she|it|you) ever|used to|(?:that|the) time (?:we|when|i)|which session)\b", re.I)
PAST = re.compile(                # a question that may be about what is over, or about the scene under way
    r"\b(?:what|who|whom|whose|where|when|why|which|how)\b[^.?!]{0,60}?\b(?:did|was|were|had)\b|"
    r"\b(?:who|what|which)\b(?: (?!(?:is|are|am|do|does|can|could|should|shall|will|would|have|has|may|might|must|if)\b)[\w'’-]+){0,3} "
    r"(?:happened|became|said|told|gave|left|got|found|sold|paid|promised|owed)\b|^\W*(?:did|was|were|had)(?:n['’]?t)?\b|"
    r"\b(?:do|does) (?:\w+ ){1,3}(?:still )?owe\b|\b(?:do|does|did|have|has|had|are)(?:n['’]?t)? (?:we|i|they|he|she|it|you) (?:still|already)\b|"
    r"\b(?:have|has|had|did)(?:n['’]?t)? (?:we|i|they|he|she|you) (?!got\b)\w+|\bwhat (?:do|did) (?:we|i) know (?:about|of)\b|"
    r"\b(?:earlier|back (?:in|at))\b", re.I)
SURELY = re.compile(r"\bwhen\b|\b(?:what|which) (?:day|date|year|month)\b|\bwho (?:\w+ )?told\b", re.I)


SPEECH = re.compile(r"[\"“”][^\"“”\n]*(?:[\"“”]|$)", re.M)
TO_AN_NPC = re.compile(r"(?:^|(?<=[.!?\n]))[^\S\n]*(?:then |and |so )?I (?:ask|tell|say|question|shout|whisper|call|beg|demand|press)\b(?! (?:you|the DM|the GM)\b)[^.!?\n]*[.!?]?", re.I)


def reaches_back(line, now=None):
    """A player's line that asks about what is over: words that say so, or a question in the past tense. What the character
    asks somebody in the scene ("did you see him last night?", I ask the guard ...) is play, and its answer is made up.
    now: the telling words of what the table heard just now (stems); a past-tense question that has no other ("what was that
    noise?", "did I hit him?") is about the scene under way, unless it asks for a day or who told them. None: not looked at."""
    s = TO_AN_NPC.sub(" ", SPEECH.sub(" ", str(line or "")))
    return bool(BACK.search(s)) or any(PAST.search(q) and (now is None or bool(SURELY.search(q)) or not stems(q) <= now)
                                       for q in re.findall(r"[^.?!\n]+\?", s))


HEAD = ("[Old records, searched by code because a player's words reach back. Nobody typed this; it is yours alone, secrets "
        "among it. These are the lines your files hold that speak of it, best first:\n")
TAIL = ("\nAnswer from them by `guide/records/old-facts.md`, steps 3 and 4. Debts, promises and clocks stand in the DM Helper, "
        "not here (step 2). What is not in them may still stand in a file under another name: search before you say your "
        "notes lack it.]")


def clip(text, n=LINE_CHARS):
    t = re.sub(r"\s+", " ", str(text or "")).strip()
    return t if len(t) <= n else t[:n].rsplit(" ", 1)[0] + " ..."


def block(lines):
    """The DM's prompt's block, "" for none."""
    return HEAD + "\n".join(f"- {x.where()}: {clip(x.text)}" for x in lines) + TAIL if lines else ""
