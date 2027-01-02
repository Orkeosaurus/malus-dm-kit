"""How each people and trade talks (#206 Build 1, the words; brief project-files/briefs/npc-speech.md).

Pure code, no Foundry or Claude dependency (python -m unittest test_speech -v). Code picks and brings; it never writes
an entry and never invents one. Nothing random decides what the DM is told.

The entries. Malus DM\\speech\\<group>.md, one `## <people>` section each, ENTRY_BYTES at most as handed (without its `is:` line), always the same lines:
`is:` (the words that mean this people or trade, split by commas), `How:`, `Returns to:`, `Words:`, `Never:`,
`To others:`, `In a fight:`, `Lines:`; `hides: yes` after `is:` for one who can pass as somebody else. lands.md holds
humans by land, trades.md the trades; every other file a people. `_rules.md` (RULES_BYTES at most) is what holds for
all, handed with a conversation's first entry. `_silent.md` has one `is:` line: what does not talk, so a "Giant
Spider" is no Giant and is handed nothing.

Who gets which (find). A speaker is a few texts in order: the names (a token's shown name and its actor's), the
career, the species. In each text the longest `is:` phrase wins (whole words, any case, a plural allowed) and a
shorter one inside it is not read: "Troll Slayer" is a Slayer and no Troll, a "Rat Catcher" a trade and no Skaven, a
"Chaos Dwarf" no Dwarf, an "Orc Boss" not any Orc. The people is the first found, names first, then the career (a
Dwarf whose career is Slayer is a Slayer), then the species. A human (no people found) gets the trade, and the land
if one is named; anybody else their people's entry and one line of the trade. Nobody found: nothing.

What a prompt carries (Recall.block): MAX_ENTRIES entries at most, each once a conversation, again when its text
changed or after REHAND_TURNS prompts while that people is still wanted. Speakers come in the order given: the NPC
cards this prompt carries, the names the DM voiced in its last reply (the `{Name} "..."` tags, heard), whoever a
player's character can see on the map (view.js's list in the table's state). The fight desk has its own Recall, one
for each fight. "speech" in watch-config.json switches it off.
"""
import hashlib
import os
import re

import beats

ENTRY_BYTES = 700
RULES_BYTES = 900
MAX_ENTRIES = 3          # entries a prompt
REHAND_TURNS = 30        # an unchanged entry comes again after this many prompts, while its people is still there
MAX_HEARD = 6            # voiced names kept from the DM's own replies for the next prompt
MAX_SPEAKERS = 12        # speakers read for one prompt
HEADER = "[How they talk, from the DM Helper. Yours alone.]"
LINES = ("How", "Returns to", "Words", "Never", "To others", "In a fight", "Lines")
KINDS = {"lands": "land", "trades": "trade"}      # by file; every other file holds peoples
RULES, SILENT = "_rules.md", "_silent.md"
_APOS = "'\u2019"


def _norm(s):
    """Lower case, hyphens as spaces, one space: "Sailor-Priest" reads as "sailor priest"."""
    return re.sub(r"\s+", " ", re.sub(r"[-_/]+", " ", str(s or "").lower())).strip()


def _pattern(phrase):
    """The phrase as whole words, a plural ending allowed ("orcs", "witches")."""
    words = [re.escape(w) for w in _norm(phrase).split()]
    return re.compile(r"(?<![\w" + _APOS + r"])" + r"\s+".join(words) + r"(?:e?s)?(?![\w])")


def parse(text, group):
    """One file's entries: [{"slug", "name", "group", "kind", "is": [phrases], "hides", "lines": {head: text},
    "text" (as handed: no `is:`), "bytes" (its size as handed), "rev"}]."""
    out = []
    for sec in re.split(r"(?m)^(?=## )", text):
        if not sec.startswith("## "):
            continue
        head, _, body = sec.partition("\n")
        name = head[3:].strip()
        e = {"name": name, "slug": re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-"), "group": group,
             "kind": KINDS.get(group, "people"), "is": [], "hides": False, "lines": {},
             }
        for ln in body.splitlines():
            key, sep, val = ln.partition(":")
            key, val = key.strip(), val.strip()
            if not sep or not val:
                continue
            if key == "is":
                e["is"] = [p for p in (_norm(x) for x in val.split(",")) if p]
            elif key == "hides":
                e["hides"] = val.lower().startswith("y")
            elif key in LINES:
                e["lines"][key] = val
        e["text"] = "\n".join(f"{k}: {e['lines'][k]}" for k in LINES if k in e["lines"])
        e["bytes"] = len(f"## {name}\n{e['text']}".encode("utf-8"))      # as handed: the `is:` line is code's, not the DM's
        e["rev"] = hashlib.sha1((e["name"] + "\n" + e["text"]).encode("utf-8")).hexdigest()[:12]
        out.append(e)
    return out


def load(folder, log=None):
    """{"entries": {slug: entry}, "silent": [phrases], "rules": text, "index": [(phrase, pattern, slug or None)]}.
    A file that cannot be read is skipped and logged; a slug met twice keeps its first."""
    got = {"entries": {}, "silent": [], "rules": "", "index": []}
    try:
        names = sorted(n for n in os.listdir(folder) if n.lower().endswith(".md"))
    except OSError:
        return got
    for n in names:
        try:
            with open(os.path.join(folder, n), encoding="utf-8-sig") as f:
                text = f.read().replace("\r\n", "\n")
        except (OSError, UnicodeError) as e:
            if log:
                log(f"speech: {n} not read: {e!r}")
            continue
        if n == RULES:
            got["rules"] = "\n".join(l for l in text.splitlines() if l.strip() and not l.startswith("#")).strip()
        elif n == SILENT:
            for ln in text.splitlines():
                if ln.startswith("is:"):
                    got["silent"] += [p for p in (_norm(x) for x in ln[3:].split(",")) if p]
        elif not n.startswith("_") and n.lower() != "readme.md":
            for e in parse(text, n[:-3].lower()):
                if e["slug"] in got["entries"]:
                    if log:
                        log(f"speech: {n} has a second \"{e['name']}\": left out")
                    continue
                got["entries"][e["slug"]] = e
    for e in got["entries"].values():
        got["index"] += [(p, _pattern(p), e["slug"]) for p in e["is"]]
    got["index"] += [(p, _pattern(p), None) for p in got["silent"]]
    got["index"].sort(key=lambda x: (-len(x[0]), x[0]))            # longest first
    return got


_CACHE = {}


def load_cached(folder, log=None):
    """load(), read again only when a file in the folder is added, removed or changed."""
    try:
        mark = tuple(sorted((n, os.stat(os.path.join(folder, n)).st_mtime_ns) for n in os.listdir(folder)
                            if n.lower().endswith(".md")))
    except OSError:
        mark = ()
    hit = _CACHE.get(folder)
    if hit is None or hit[0] != mark:
        hit = _CACHE[folder] = (mark, load(folder, log))
    return hit[1]


def _read(text, book):
    """The `is:` phrases one text holds, longest first, none inside a longer one: [(slug or None, phrase)]."""
    t, taken, out = _norm(text), [], []
    if not t:
        return out
    for phrase, rx, slug in book["index"]:
        for m in rx.finditer(t):
            if any(m.start() < b and a < m.end() for a, b in taken):
                continue
            taken.append((m.start(), m.end()))
            out.append((slug, phrase, m.start()))
    out.sort(key=lambda x: x[2])
    return [(s, p) for s, p, _ in out]


def find(texts, book):
    """Who a speaker is, from its texts in order (names, career, species): {"people", "trade", "land"} as entries or
    None, or None when it does not talk or nobody is found. In one text the longest people phrase wins ("Dwarf
    Slayer" is a Slayer). What does not talk silences only a text that names nothing else ("Horse trader" is a trader)."""
    es = book["entries"]
    got = {"people": None, "trade": None, "land": None}
    met, size = False, 0
    for text in texts:
        hits = _read(text, book)
        named = [(s, p) for s, p in hits if s]
        if hits and not named and not met:
            return None                                  # it does not talk
        met = met or bool(named)
        for kind in got:
            of = [(len(p), s) for s, p in named if es[s]["kind"] == kind]
            if not of:
                continue
            n, slug = max(of)
            # a later text names the people more closely (a Dwarf whose career is Slayer): same group, longer phrase
            closer = (kind == "people" and got[kind] is not None and es[slug]["group"] == got[kind]["group"] and n > size)
            if got[kind] is None or closer:
                got[kind] = es[slug]
                if kind == "people":
                    size = n
    return got if any(got.values()) else None


def tags(text):
    """The names a DM reply voiced: each `{Name} "words"` tag's name, in order, once."""
    return list(dict.fromkeys(m.group(1).split("/")[0].strip() for m in beats.TAG.finditer(text or "")))


def speaker(name, *texts):
    """A speaker for Recall.block: the name the DM knows them by and the texts that say who they are."""
    return {"name": str(name or "").strip(), "texts": [str(t) for t in texts if t]}


def from_card(card):
    """An NPC card as a speaker: its role and actor say who they are, then what strangers see of them."""
    return speaker(card.get("name"), " | ".join(x for x in (card.get("role"), card.get("actor")) if x), card.get("seen_as"))


def from_token(row):
    """A row of view.js's list (shown name, actor name, species, career) as a speaker."""
    names = " | ".join(dict.fromkeys(str(x) for x in (row.get("name"), row.get("actor")) if x))
    return speaker(row.get("name") or row.get("actor"), names, row.get("career"), row.get("species"))


class Recall:
    """Which entries one conversation has been handed."""

    def __init__(self, folder, log=None, max_entries=MAX_ENTRIES, rehand_turns=REHAND_TURNS):
        self.folder, self.log = folder, log
        self.max_entries, self.rehand_turns = max_entries, rehand_turns
        self.heard_names = []
        self.reset()

    def reset(self):
        """A new conversation: nothing has been handed."""
        self.turn = 0
        self.handed = {}        # slug -> (rev, turn)
        self.ruled = False      # the rules went with an entry
        self.named = {}         # a speaker's name (folded) -> the slugs it was told under
        self.chars = 0          # what the blocks of this conversation came to, for the PC step's measure

    def heard(self, text):
        """A DM reply went out: whoever it voiced is read for the next prompt."""
        self.heard_names = list(dict.fromkeys(self.heard_names + tags(text)))[-MAX_HEARD:]

    def block(self, speakers=(), first=False, on=True, seen=(), never=()):
        """{"block", "handed" (slugs)} for the next prompt. speakers: speaker() rows that count first (the NPC cards
        this prompt carries, a fight's foes); then the names the DM voiced in its last reply; then seen: whoever a
        player's character can see. never: names that are never read (the players' characters).
        first: a conversation's first prompt. on: False with the switch off (nothing handed, nothing used up)."""
        if first:
            self.reset()
        heard, self.heard_names = self.heard_names, []
        if not on:
            return {"block": "", "handed": []}
        self.turn += 1
        book = load_cached(self.folder, self.log)
        if not book["entries"]:
            return {"block": "", "handed": []}
        rows, got, skip = [], {}, {_norm(n) for n in never or () if n}
        for r in list(speakers or ()) + [speaker(n, n) for n in heard] + list(seen or ()):
            key = _norm(r["name"])
            if key in skip or not r["texts"]:
                continue
            if key in got:                               # the same one twice (a foe named and in sight): one speaker,
                got[key]["texts"] += [t for t in r["texts"] if t not in got[key]["texts"]]     # read by all that is known
                continue
            got[key] = {"name": r["name"], "texts": list(r["texts"])}
            rows.append(got[key])
        out, handed, room = [], [], self.max_entries
        for r in rows[:MAX_SPEAKERS]:
            who = find(r["texts"], book)
            if not who:
                continue
            main = [who["people"]] if who["people"] else [e for e in (who["land"], who["trade"]) if e]
            touch = who["trade"] if who["people"] and who["people"]["kind"] == "people" else None
            key, slugs = _norm(r["name"]), tuple(e["slug"] for e in main)
            fresh = [e for e in main if self._due(e) and e["slug"] not in handed]
            if len(fresh) > room:
                continue                                  # no room this prompt: a later one hands it
            for e in fresh:
                self.handed[e["slug"]] = (e["rev"], self.turn)
                handed.append(e["slug"])
                room -= 1
            told = self.named.get(key)
            if not fresh and told == slugs:
                continue                                  # this speaker was told under these entries already
            self.named[key] = slugs
            names = " and ".join(e["name"] for e in main)
            line = f"{r['name']}: {names}." if r["name"] and _norm(r["name"]) != _norm(names) else f"{names}."
            if any(e["hides"] for e in main):
                line += " Hides what they are: talks as whoever they pass for."
            if touch:
                t = touch["lines"]
                line += f" A touch of the trade ({touch['name']}): returns to {t.get('Returns to', '').rstrip('.')}."
            if not fresh:
                line += " As handed before."
            out.append(line)
            out += [f"## {e['name']}\n{e['text']}" for e in fresh]
        if not out:
            return {"block": "", "handed": []}
        top = [HEADER]
        if handed and not self.ruled and book["rules"]:
            top.append(book["rules"])
            self.ruled = True
        text = "\n".join(top + out)
        self.chars += len(text)
        return {"block": text, "handed": handed}

    def _due(self, e):
        prev = self.handed.get(e["slug"])
        return not prev or prev[0] != e["rev"] or self.turn - prev[1] >= self.rehand_turns
