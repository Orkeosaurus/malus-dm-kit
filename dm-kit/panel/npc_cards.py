"""NPC cards (2026-11-18): the DM's memory of each NPC, one Markdown file per NPC in Malus DM\\npcs\\.

Pure functions, no Foundry or Claude dependency, so they can be unit-tested anywhere
(python -m unittest test_npc_cards -v). The bridge uses them in two ways:

- Recall ("name notes"): when a name or alias on a card shows up in a player's message, the table
  digest or an alert, a short summary of that card is put at the top of the DM's next prompt.
  It is for the DM alone: it never enters the panel history, the chat or the story box.
  A card a load wrote for an adventure (its `adventure: <slug>` line) is not handed over, and is not
  in the first prompt's list of names, while that adventure waits to be started and the party has
  not met them (out_of_play()).
- "People you've met": public() gives the only part of a card players may see (its name and its
  "Players know" section, and only once the party has met them). GET /people serves those.
- Token looks (2026-11-20, brief token-art-known.md): looks() gives every card's name, aliases, met,
  seen_as, seen_token, token and actor for GET /looks, read only by the GM windows on this PC (the
  Malus Narrator module's looks.js), so a token shows what the party believes. Never for players.

Card format: npcs\\README.md. Files whose name starts with "_" (the template) are ignored.
"""
import glob
import hashlib
import os
import re
import time

SUMMARY_CHARS = 600
MAX_CARDS = 3           # at most this many cards per prompt
REHAND_TURNS = 20       # an unchanged card is handed over again after this many prompts
MAX_NAMES = 40          # the list of card names on a conversation's first prompt (newest changed first)
MAX_ALSO = 10           # cards named in a prompt past MAX_CARDS: listed by name and path, no summary
HEADER = "[NPC cards, from the DM Helper. Yours alone: never read out or shown.]"
REL = "npcs\\"            # the campaign's card folder as the DM names it (bridge.NPC_REL has each mode's)
NAMES_HEADER = "[NPC cards on file (npcs\\). Read one before voicing that NPC if it isn't in front of you.]"
ALSO_LEAD = "Also named here, no summary (read the card before voicing them): "
SECTIONS = ("wants", "knows", "secrets", "feels about each pc", "promises, debts and grudges",
            "what happened", "players know")


def _slug(path):
    return os.path.splitext(os.path.basename(path))[0]


def _value(v):
    v = v.strip()
    if v.startswith("[") and v.endswith("]"):
        return [x.strip().strip("\"'") for x in v[1:-1].split(",") if x.strip().strip("\"'")]
    v = v.strip("\"'")
    low = v.lower()
    if low in ("true", "yes"):
        return True
    if low in ("false", "no"):
        return False
    return v


def parse(text, path="card.md"):
    """One card: {"slug", "path", "name", "aliases", "role", "place", "status", "met", "source",
    "voice", "actor", "group", "seen_as", "seen_token", "token", "sections": {lower-case heading: body}}.
    An old "portrait:" line is ignored (retired 2026-11-20: the journal shows the known picture by
    itself). Raises ValueError when the card has no name."""
    meta, body = {}, text
    m = re.match(r"﻿?\s*---\s*\n(.*?)\n---\s*(?:\n|$)", text, re.S)
    if m:
        body = text[m.end():]
        for line in m.group(1).splitlines():
            line = re.sub(r"\s+#.*$", "", line)          # "status: alive   # alive | dead | gone"
            if ":" not in line or line.lstrip().startswith("#"):
                continue
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = _value(v)
    sections, cur = {}, None
    for line in body.splitlines():
        h = re.match(r"\s*##\s+(.+?)\s*$", line)
        if h:
            cur = h.group(1).strip().lower()
            sections[cur] = []
        elif cur is not None:
            sections[cur].append(line)
    sections = {k: "\n".join(v).strip() for k, v in sections.items()}
    # template placeholders ("<fact>", "<one line>") don't count as content
    sections = {k: v for k, v in sections.items() if v and not re.fullmatch(r"(?:[-\s]*<[^>]*>\s*)+", v)}
    name = str(meta.get("name") or "").strip()
    if not name or name.startswith("<"):
        raise ValueError(f"{os.path.basename(path)}: no name")
    aliases = meta.get("aliases") or []
    if isinstance(aliases, str):
        aliases = [a.strip() for a in aliases.split(",") if a.strip()]
    return {
        "slug": _slug(path), "path": path, "name": name, "aliases": [str(a) for a in aliases],
        "role": str(meta.get("role") or ""), "place": str(meta.get("place") or ""),
        "status": str(meta.get("status") or "alive"), "met": meta.get("met") is True,
        "source": str(meta.get("source") or ""), "voice": str(meta.get("voice") or ""),
        "actor": str(meta.get("actor") or ""),
        "adventure": _plain(meta.get("adventure")),   # the pack a load wrote this card for ("" for the DM's own)
        "group": str(meta.get("group") or ""),     # the family or faction as the party knows it (public)
        # token looks (2026-11-20): how the party would describe them before they know them, a plain
        # picture for that stranger look ("watchman", "unknown"), and the known picture (a key from
        # foundry/token-pictures.json, or a file path for a woodcut)
        "seen_as": _plain(meta.get("seen_as")), "seen_token": _plain(meta.get("seen_token")),
        "token": _plain(meta.get("token")),
        # what code rolled for them (rolled character #96, nemesis traits #98; rolled.py writes it): "", "owed",
        # "character", "hireling", "nemesis" or "none"; the lines themselves are the "rolled" section
        "rolled": _plain(meta.get("rolled")).lower(),
        # the card has the line and it is blank: a card made from the template since #96 (older cards have no line)
        "rolled_blank": any(str(k).lower() == "rolled" for k in meta) and not _plain(meta.get("rolled")),
        "sections": sections,
    }


def _plain(v):
    """A one-line value as text ("" for none or a template placeholder like "<key>")."""
    if v is None or v is True or v is False or isinstance(v, list):
        return ""
    v = str(v).strip()
    return "" if v.startswith("<") else v


# ---------- a rolled character for recurring NPCs (#96, brief project-files/briefs/npc-quirks.md) ----------
# Never rolled here: greenskins (theirs are the nemesis traits, #98), beasts, monsters, daemons and the undead. The DM
# Helper's quirks action keeps the same words for an actor's species (malus-narrator/quirks.js, NOT_PEOPLE; a trade named for a creature, a rat catcher, is a person).
_TRADE = (r"(?!['\u2019]?s?[ -]?(?:catcher|handler|trader|coper|tamer|hunter|breeder|keeper|master|dealer|slayer|killer|"
          r"herd|herder|man|boy|girl|wife|doctor|leech|groom|trainer|seller|thief|rustler)s?\b)(?!-)")
# Unmistakable anywhere in a role or a description: "Orc boss", "a ghoul in the crypt".
NOT_PEOPLE = re.compile(
    r"\b(?:orcs?|orruks?|goblins?|hobgoblins?|snotlings?|gnoblars?|greenskins?|trolls?|beastm[ae]n|ungors?|bray-?shaman|"
    r"minotaurs?|skaven|ratm[ae]n|rat ogres?|daemons?|demons?|daemonettes?|bloodletters?|plaguebearers?|"
    r"zombies?|skeletons?|ghouls?|ghosts?|wraiths?|wights?|vampires?|mumm(?:y|ies)|spectres?|banshees?|undead|"
    r"squigs?|wyverns?|griffons?|hydras?|harp(?:y|ies)|fimirs?|basilisks?|manticores?|chimeras?|cockatrices?|"
    r"chaos spawn)\b" + _TRADE, re.I)
# Everyday words that are a creature only as what the card is ("the miller's dog"), never in "Man with a dog",
# "Bear of a man", "landlord of the Dancing Bear", "spirits merchant".
_ANIMAL_HEAD = re.compile(
    r"^(?!.*\b(?:with|on|of|at|in|by|from)\b).*\b(?:gors?|giants?|horrors?|spirits?|wol(?:f|ves)|bears?|boars?|dogs?|hounds?|"
    r"horses?|pon(?:y|ies)|mules?|rats?|bats?|spiders?|snakes?|dragons?|spawn|beasts?|monsters?|creatures?|swarms?|"
    r"familiars?)\s*(?:\([^()]*\))?\s*$", re.I)


def creature_words(card):
    """Do the card's own words (role, seen_as; never the name) say this is no person of the Empire's peoples?"""
    for k in ("role", "seen_as"):
        t = str(card.get(k) or "").strip()
        if t and (NOT_PEOPLE.search(t) or _ANIMAL_HEAD.search(t)):
            return True
    return False


ROLLED_SUMMARY = ("trait", "motivation", "ambition", "quirk", "looks", "manner")   # the lines the summary carries
ROLLED_SUMMARY_CHARS = 800                                                         # the summary's room when it has them


def owed(card):
    """Is this card owed a rolled character? An improvised person (`source:` starts "improvised"), alive, with no
    `rolled:` value yet, and no greenskin or creature word in their role or `seen_as`. Book NPCs, the dead and
    gone, and a card anyone already wrote a value on (a "none" too) are never owed. Species read off an actor is the
    DM Helper's check at the roll; this is what the card alone can say."""
    if not str(card.get("source") or "").strip().lower().startswith("improvised"):
        return False
    if str(card.get("status") or "alive").strip().lower() != "alive" or card.get("rolled"):
        return False
    return not creature_words(card)


def rolled_lines(card):
    """[(label, text)] under the card's "## Rolled", as code wrote them."""
    out = []
    for line in ((card.get("sections") or {}).get("rolled") or "").splitlines():
        m = re.match(r"^\s*-\s+([^:]+):\s*(.+?)\s*$", line)
        if m:
            out.append((m.group(1).strip(), m.group(2).strip()))
    return out


def _rolled_piece(card):
    """"Rolled: Trait Gloomy; Motivation Revenge; ..." for the summary: the six character lines (a hireling's Template
    and Work ethic too), each in a few words, without its book and roll; "" when the card has none."""
    bits = []
    for label, text in rolled_lines(card):
        if label.lower() not in ROLLED_SUMMARY + ("template", "work ethic"):
            continue
        text = re.sub(r"\s*\((?:Up in Arms|Core|GM Screen)[^)]*\)\s*$", "", text)
        bits.append(f"{label} {_clip(text, 60)}")
    return "Rolled (true, yours alone): " + "; ".join(bits) if bits else ""


def load(folder, log=None):
    """Every card in the folder, by slug. A broken card is skipped (and logged), never fatal."""
    cards = {}
    for path in sorted(glob.glob(os.path.join(folder, "*.md"))):
        base = os.path.basename(path)
        if base.startswith("_") or base.lower() == "readme.md":
            continue
        try:
            with open(path, encoding="utf-8-sig") as f:
                raw = f.read()
            c = parse(raw, path)
            c["rev"] = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:12]
            c["mtime"] = os.path.getmtime(path)
            cards[c["slug"]] = c
        except Exception as e:
            if log:
                log(f"NPC card skipped: {base}: {e}")
    return cards


def _terms(card):
    out = [card["name"]] + list(card["aliases"])
    keep = []
    for t in out:
        t = str(t).strip()
        if not t:
            continue
        if " " not in t and len(t) < 3:
            continue                                     # "Al" or "Jo" would match everywhere
        keep.append(t)
    return keep


_APOS = "'\u2019"          # straight and curly apostrophe


def _pattern(term):
    """The term as a whole word or phrase. A possessive counts ("Marthe's", "Marthe\u2019s",
    "Marthes'"), and so does a name in single quotes; a name inside a longer word does not
    ("Gretas", "O'Brien" for "Brien", "Otto'd")."""
    words = [re.escape(w) for w in term.split()]
    return re.compile(rf"(?<!\w)(?<!\w[{_APOS}])" + r"\s+".join(words)
                      + rf"(?:[{_APOS}]s|s[{_APOS}])?(?!\w|[{_APOS}]\w)", re.I)


def match(text, cards):
    """Cards whose name or an alias appears in the text as a whole word or phrase, in the order
    they first appear."""
    text = text or ""
    found = []
    for c in cards.values():
        best = None
        for t in _terms(c):
            m = _pattern(t).search(text)
            if m and (best is None or m.start() < best):
                best = m.start()
        if best is not None:
            found.append((best, c["name"].lower(), c))
    return [c for _, _, c in sorted(found, key=lambda x: (x[0], x[1]))]


def _lines(body, n):
    ls = [l.strip() for l in (body or "").splitlines() if l.strip()]
    return ls[:n]


def _clip(s, n):
    s = re.sub(r"\s+", " ", s).strip()
    return s if len(s) <= n else s[: n - 3].rstrip() + "..."


NOTES_SECTION = "notes from play (to file)"    # notes.py appends the DM's [note <card>] blocks there (do-lines Build 2)


def _newest_notes(body, n):
    """The newest n notes of a "Notes from play (to file)" section, newest first: each a "- " bullet with the lines
    under it joined."""
    notes = []
    for line in (body or "").splitlines():
        if re.match(r"^\s*[-*]\s+", line):
            notes.append(re.sub(r"^\s*[-*]\s+", "", line).strip())
        elif line.strip() and notes:
            notes[-1] += " " + line.strip()
    return list(reversed(notes[-n:]))


SAYS_CHARS = 140      # the summary's "Says:" piece, and the room it adds (world cards #114 Build 2, decision 13)
_QUOTED = re.compile(r"\"([^\"]+)\"|\u201c([^\u201d]+)\u201d|(?<!\w)'([^']+)'(?!\w)|\u2018([^\u2019]+)\u2019")


def says(card):
    """The first sample line of the card's "How they talk" part (its "- Lines:" bullet: quoted lines, or lines split by
    " / " or "|", or the bullets under it), "" when it has none or only the template's placeholder. Never a PC's: no PC
    has a card. World cards #114 Build 2 (decision 13): the summary carries it, so the DM voices them the same way."""
    body = ((card.get("sections") or {}).get("how they talk") or "")
    text, on = [], False
    for line in body.splitlines():
        m = re.match(r"^(\s*)[-*]\s+(.*)$", line)
        if m and not m.group(1):                             # a top-level bullet: Speech, Words, Lines
            label, _, rest = m.group(2).partition(":")
            on = label.strip().lower() == "lines"
            if on:
                text.append(rest.strip())
        elif on and line.strip():                            # the lines under "- Lines:", bulleted or not
            text.append(re.sub(r"^\s*[-*]\s+", "", line).strip())
    joined = " ".join(t for t in text if t).strip()
    if not joined or joined.startswith("<"):
        return ""
    q = _QUOTED.search(joined)
    if q:
        first = next(g for g in q.groups() if g)
    elif len(text) > 1 and not text[0]:
        first = text[1]                                      # "- Lines:" with the lines as bullets under it
    else:
        first = re.split(r"\s+/\s+|\s*\|\s*", joined)[0]
    first = first.strip().strip("\"'\u201c\u201d\u2018\u2019").strip()
    return "" if first.startswith("<") else first


def summary(card, limit=SUMMARY_CHARS, rel=REL):
    """About 600 characters: who they are, what they want and know, how they feel about each PC,
    the two newest things that happened, the two newest notes from play not yet filed, and where the card is.
    A card with a rolled character carries its main lines too, and may then run to 800 (#96). A card with "How they
    talk" carries its first sample line ("Says:"), and its room grows by SAYS_CHARS (world cards #114 Build 2).
    rel: the cards' folder as the DM names it (the sandbox's: sandbox\\npcs\\)."""
    rolled = _rolled_piece(card)
    line = says(card)
    default = limit == SUMMARY_CHARS
    if rolled and default:
        limit = ROLLED_SUMMARY_CHARS
    if line and default:
        limit += SAYS_CHARS
    s = card["sections"]
    head = card["name"]
    bits = [x for x in (card["role"], card["place"], card["status"] if card["status"] != "alive" else "") if x]
    if bits:
        head += " (" + "; ".join(bits) + ")"
    if not card["met"]:
        head += " [not met yet]"
    parts = [head]
    feels = [l.lstrip("- ").strip() for l in _lines(s.get("feels about each pc"), 6)]
    want = "; ".join(l.lstrip("- ").strip() for l in _lines(s.get("wants"), 2))
    know = "; ".join(l.lstrip("- ").strip() for l in _lines(s.get("knows"), 2))
    news = "; ".join(l.lstrip("- ").strip() for l in _lines(s.get("what happened"), 2))
    noted = "; ".join(_newest_notes(s.get(NOTES_SECTION), 2))
    tail = f"Card: {rel}{card['slug']}.md"
    fixed = [f'Says: "{_clip(line, SAYS_CHARS - 9)}"' if line else "",
             f"Feels: {' | '.join(feels)}" if feels else "", f"Lately: {news}" if news else "",
             _clip(f"Noted in play, to file: {noted}", 240) if noted else "", _clip(rolled, 420), tail]
    fixed = [x for x in fixed if x]
    room = limit - len(head) - sum(len(x) + 3 for x in fixed) - 6
    for label, val in (("Wants", want), ("Knows", know)):
        if val and room > 40:
            piece = _clip(f"{label}: {val}", min(room, 200))
            parts.append(piece)
            room -= len(piece) + 3
    parts += fixed
    out = " | ".join(parts)
    if len(out) > limit:                                # very long "Feels" lines: trim the middle, keep the path
        out = _clip(" | ".join(parts[:-1]), limit - len(tail) - 3) + " | " + tail
    return out


def public(card):
    """The ONLY part of a card that may reach players: its name and its "Players know" text, for a
    card the party has met. Returns None otherwise. Nothing else on the card passes through here."""
    text = (card.get("sections") or {}).get("players know", "").strip()
    if not card.get("met") or not text:
        return None
    return {"name": card["name"], "text": text, "actor": card.get("actor") or "",
            "group": card.get("group") or ""}


def people(cards):
    """The "People you've met" list: public() of every card, sorted by name, with a revision."""
    out = [p for p in (public(c) for c in cards.values()) if p]
    out.sort(key=lambda p: (not p["group"], p["group"].lower(), p["name"].lower()))   # grouped by family or faction
    rev = hashlib.sha1(repr([(p["name"], p["text"], p["actor"], p["group"]) for p in out]).encode("utf-8")).hexdigest()[:12]
    return {"rev": rev, "people": out}


def recurring(cards):
    """GET /recurring: the recurring NPCs the day engine counts (disease and healing, #94; healing answer 6): every
    card whose status is alive and that names an actor, met or not. GM windows only (an unmet card's real name is in
    it); nothing else on a card passes through here. Whether that actor is the NPC's own sheet is checked in Foundry."""
    out = [{"slug": c["slug"], "name": c["name"], "actor": c["actor"].strip()}
           for c in sorted(cards.values(), key=lambda c: c["slug"])
           if str(c.get("status") or "alive").strip().lower() == "alive"
           and c.get("actor", "").strip() and not c["actor"].strip().startswith("<")]
    return {"cards": out}


LOOK_FIELDS = ("slug", "name", "aliases", "met", "seen_as", "seen_token", "token", "actor")


def looks(cards):
    """GET /looks: for EVERY card, met or not, what decides a token's look, with a revision. GM windows
    only (it has unmet cards' real names); nothing else on a card passes through here."""
    out = [{k: c.get(k) for k in LOOK_FIELDS} for c in sorted(cards.values(), key=lambda c: c["slug"])]
    for c in out:
        c["aliases"] = list(c["aliases"] or [])
        c["met"] = bool(c["met"])
    rev = hashlib.sha1(repr([tuple(repr(c[k]) for k in LOOK_FIELDS) for c in out]).encode("utf-8")).hexdigest()[:12]
    return {"rev": rev, "cards": out}


VOICE_TAG = re.compile(r"\{([^{}/]{1,60})(/[^{}]*)?\}")   # {Jost/m} "..." (beats.py reads the same tag)
STRANGER = "Stranger"


def _names(card):
    """What a voice tag may call the NPC: the name, an alias, or one capitalised word of the name."""
    words = [w for w in card["name"].split() if len(w) >= 3 and w[0].isupper()]
    return {t.lower() for t in [card["name"], *card["aliases"], *words] if str(t).strip()}


def shown(text, beats, cards):
    """A reply and its beats as the table reads them (issue #25, 2026-11-21): the story box and the log
    show a voice tag's name as the speaker's, so an NPC the party has not met speaks under the card's
    seen_as ("Hooded man", else "Stranger"). Each beat's "say" keeps the tag as written, so the voice is
    the same before and after the name is learned. A name on a met card, or on no card, stays."""
    met = set().union(*(_names(c) for c in cards.values() if c.get("met"))) if cards else set()
    looks = {}
    for c in cards.values():
        if not c.get("met"):
            for n in _names(c) - met:
                looks.setdefault(n, c.get("seen_as") or STRANGER)

    def as_seen(name):
        return looks.get(name.strip().lower(), name.strip())

    text = VOICE_TAG.sub(lambda m: "{%s%s}" % (as_seen(m.group(1)), m.group(2) or ""), text)
    beats = [{**b, "speaker": as_seen(b["speaker"])} if b.get("speaker") else b for b in beats]
    return text, beats


_CACHE = {}


def load_cached(folder, log=None):
    """load(), read again only when a file in the folder is added, removed or changed (GET /looks is
    asked every 3 seconds)."""
    return cached(folder, load, log)


def cached(folder, loader, log=None):
    """loader(folder, log) (a folder of .md cards), read again only when a file there is added, removed or changed.
    world_cards.load_cached uses it too. The cards come back shared: read them, never change them."""
    try:
        sig = tuple(sorted((e.name, e.stat().st_mtime_ns, e.stat().st_size) for e in os.scandir(folder)
                           if e.name.lower().endswith(".md")))
    except OSError:
        sig = None
    key = (folder, loader.__module__)
    hit = _CACHE.get(key)
    if hit and sig is not None and hit[0] == sig:
        return hit[1]
    cards = loader(folder, log)
    if sig is not None:
        _CACHE[key] = (sig, cards)
    return cards


def out_of_play(card, in_play):
    """True for a card that stays out of the DM's prompts: a load wrote it for an adventure that is not in
    play, and the party has not met them. in_play: the slugs of the adventures in play (the bridge's
    adventures.in_play: every one but those still waiting to be started); None when the caller does not know
    (the sandbox, which has no packs), and then every card is in play."""
    return (in_play is not None and bool(card.get("adventure")) and not card.get("met")
            and card["adventure"] not in in_play)


def names_line(cards, limit=MAX_NAMES, rel=REL):
    """The card names for a conversation's first prompt: the most recently changed card first, at
    most `limit`, then a pointer to the rest."""
    order = sorted(cards.values(), key=lambda c: (-c.get("mtime", 0), c["name"].lower()))
    line = ", ".join(c["name"] for c in order[:limit])
    more = len(order) - limit
    if more > 0:
        line += (f". {more} older card{'s' if more != 1 else ''} not listed: "
                 f"Grep {rel} by name or place before voicing someone not named here")
    return line


class Recall:
    """Which cards a conversation has been handed. One per DM conversation (campaign mode)."""

    def __init__(self, folder, log=None, max_cards=MAX_CARDS, rehand_turns=REHAND_TURNS, rel=REL):
        self.folder, self.log = folder, log
        self.rel = rel          # the folder as the DM names it: the sandbox's cards are in sandbox\\npcs\\
        self.max_cards, self.rehand_turns = max_cards, rehand_turns
        self.reset()

    def reset(self):
        self.turn = 0
        self.handed = {}        # slug -> (rev, turn)

    def block(self, texts, first=False, in_play=None, brought=(), names=True):
        """The block for the next prompt (may be ""). names: False when the prompt carries the active list in the
        list of names' place (active.py; campaign memory). texts: what this prompt carries (the player's
        message, digest and alert lines). first: the first prompt of a new conversation. in_play: the
        slugs of the adventures in play (out_of_play(): a waiting adventure's unmet cards are left out).
        brought: card slugs a world card brings (world cards #114: the people usually found at the place
        the party is, a card's `tied:` NPCs), after the cards the prompt names, under the same limit.
        The list of names is the first prompt's only: an adventure started later in the conversation
        brings its cards by name from then on, and its names with the next conversation."""
        if first:
            self.reset()
        self.turn += 1
        cards = {k: c for k, c in load(self.folder, self.log).items() if not out_of_play(c, in_play)}
        if not cards:
            return ""
        out = []
        hits = match("\n".join(t for t in texts if t), cards)
        hits += [cards[b] for b in dict.fromkeys(brought or ()) if b in cards and cards[b] not in hits]
        chosen, also = [], []
        for c in hits:
            prev = self.handed.get(c["slug"])
            if prev and prev[0] == c["rev"] and self.turn - prev[1] < self.rehand_turns:
                continue
            (chosen if len(chosen) < self.max_cards else also).append(c)
        if chosen:
            out.append(HEADER)
            for c in chosen:
                out.append(summary(c, rel=self.rel))
                self.handed[c["slug"]] = (c["rev"], self.turn)
        if also:                                         # not handed: a later prompt naming them hands them over
            line = ", ".join(f"{c['name']} ({self.rel}{c['slug']}.md)" for c in also[:MAX_ALSO])
            if len(also) > MAX_ALSO:
                line += f", and {len(also) - MAX_ALSO} more: Grep {self.rel} by name"
            out.append(ALSO_LEAD + line)
        if first and names:
            out.append(NAMES_HEADER.replace(f"({REL})", f"({self.rel})") + "\n" + names_line(cards, rel=self.rel))
        return "\n".join(out)
