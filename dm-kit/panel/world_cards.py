"""World cards and scene summaries (#114 Builds 1 and 2; brief project-files/briefs/world-cards.md).

Pure code, no Foundry or Claude dependency (python -m unittest test_world_cards -v). Code files and brings; it never
writes a card's content, a summary or a truth, and never invents. Nothing random decides what the DM is told.

World cards. One file per card in Malus DM\\world\\<slug>.md (the sandbox: sandbox\\world\\, reset from
sandbox\\start\\world\\), for what the DM made up that lasts and is not a person (people stay NPC cards, no PC ever
gets one): a place, a group, a thing, lore (what people say and the truth behind it, fixed when made) or a settled
ruling. Format: world\\README.md. Files starting with "_" and README.md are skipped; a broken card is skipped and
logged. Recall brings a card's summary on the DM's next prompt:

- by name: its name or an alias, whole words, any case, a possessive too (npc_cards.match), in a player's line or
  whisper, in code's lines (digest, alerts, world news, travel drops) or in the DM's own replies since the last
  prompt (heard);
- by words: its `words`, matched as the guide's word look-ups are (pages.words_match), in a player's own words only.
  A ruling's words count anywhere; any other card's only while the party is at its `place` (a place card: at itself);
- on arrival, and while the party stays: the place card for where the party is (the table's map, a `scene:` entry or
  the card's name folding equal to the map's name; on a map with no place card, the place a travel drop named last),
  with the cards on its `tied:` line and the NPC cards of people usually found there (their `place`).

One step of tied cards only: a named card brings its own `tied:` cards, nothing those tie. At most three summaries a
prompt; past that one "Also here" line of names and paths. Once a conversation, again when the file changed or after
20 prompts (so a place's cards come back while the party is still there). A conversation's first prompt lists the
card names, newest changed first, and matches the handover note and the kept exchanges, so a card named in them comes
back after a refresh. The fight desk and the roll desk are brought none (the bridge never asks).

The players' journal (#114 Build 2). `known(cards)` is GET /known: for each card with `known: true` and a "Players
know" text, its name and that text only (`public`), grouped Places, Groups, Things, Lore, Table rulings, for the
narrator module's known.js, which keeps "What we know" (Journal > Handouts) in step. Nothing else on a card reaches it.

Scene summaries. The DM's own `[note scene]` block, two to four plain lines a scene, filed by notes.py into
scenes\\<night>.md (the sandbox: sandbox\\scenes\\). <night> is the date the night began (a gap of 6 hours or more
starts a new one, as the scribe's). Code only appends. SceneWatch says when to remind the DM of one: a seam (the map
changed, a fight ended, game time moved an hour or more, a break) passed with no summary since the seam before, or
20 replies in one long scene; once per seam, never while a roll is waiting. Tonight's summaries fill a fresh
conversation's "Tonight so far", the write-up, the recap, and head the scribe's notes pass (Melchior's memory of the
night).
"""
import datetime
import glob
import hashlib
import os
import re
import time

import npc_cards as N
import pages as PG

KINDS = ("place", "group", "thing", "lore", "ruling")
SUMMARY_CHARS = 500
MAX_CARDS = 3           # world card summaries a prompt
REHAND_TURNS = 20       # an unchanged card is brought again after this many prompts (sticky at a place)
MAX_NAMES = 40          # the first prompt's list of names
MAX_ALSO = 10           # cards past MAX_CARDS: names and paths, no summary
MAX_WORDS = 10          # a card's `words`
MAX_TIED = 5            # a card's `tied`
MAX_HEARD = 6           # the DM's own replies kept for the next prompt's names
HEADER = "[World cards, from the DM Helper. Yours alone: never read out or shown.]"
NAMES_HEADER = ("[World cards on file ({rel}): places, groups, things, lore and settled rulings already made. Read one "
                "before you speak of it if it isn't in front of you; make a new one with a [world <slug>] block.]")
ALSO_LEAD = "Also here, no summary (read the card before you use it): "
NOT_KNOWN = " [the party doesn't know of it]"
NOTES_SECTION = "notes from play (to file)"
REUSE = re.compile(r"^(?:<[^>]*>)?$")


def fold(s):
    """A name for comparing: lower case, every run of other characters one space (adventures.fold)."""
    return re.sub(r"[^a-z0-9]+", " ", str(s or "").lower()).strip()


def _list(v):
    if isinstance(v, list):
        return [str(x).strip() for x in v if str(x).strip() and not str(x).strip().startswith("<")]
    if isinstance(v, str) and v.strip() and not v.strip().startswith("<"):
        return [x.strip() for x in v.split(",") if x.strip()]
    return []


def _text(v):
    if v is None or isinstance(v, (list, bool)):
        return ""
    v = str(v).strip()
    return "" if v.startswith("<") else v


def parse(text, path="card.md"):
    """One world card: {"slug", "path", "name", "kind", "aliases", "words", "place", "scene", "tied", "status",
    "known", "source", "about", "sections": {lower-case heading: body}}. Raises ValueError with no name or no kind
    of the five."""
    meta, body = {}, text
    m = re.match(r"\ufeff?\s*---\s*\n(.*?)\n---\s*(?:\n|$)", text, re.S)
    if m:
        body = text[m.end():]
        for line in m.group(1).splitlines():
            line = re.sub(r"\s+#.*$", "", line)
            if ":" not in line or line.lstrip().startswith("#"):
                continue
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = N._value(v)
    sections, cur = {}, None
    for line in body.splitlines():
        h = re.match(r"\s*##\s+(.+?)\s*$", line)
        if h:
            cur = h.group(1).strip().lower()
            sections[cur] = []
        elif cur is not None:
            sections[cur].append(line)
    sections = {k: "\n".join(v).strip() for k, v in sections.items()}
    sections = {k: v for k, v in sections.items() if v and not re.fullmatch(r"(?:[-\s]*<[^>]*>\s*)+", v)}
    name = _text(meta.get("name"))
    if not name:
        raise ValueError(f"{os.path.basename(path)}: no name")
    kind = _text(meta.get("kind")).lower()
    if kind not in KINDS:
        raise ValueError(f"{os.path.basename(path)}: kind is {kind or 'missing'}, not one of {', '.join(KINDS)}")
    return {
        "slug": os.path.splitext(os.path.basename(path))[0], "path": path, "name": name, "kind": kind,
        "aliases": _list(meta.get("aliases")), "words": _list(meta.get("words")),
        "place": _text(meta.get("place")), "scene": _list(meta.get("scene")), "tied": [t.lower() for t in _list(meta.get("tied"))],
        "status": _text(meta.get("status")), "known": meta.get("known") is True,
        "source": _text(meta.get("source")), "about": _text(meta.get("about")), "sections": sections,
    }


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
                log(f"world card skipped: {base}: {e}")
    return cards


def load_cached(folder, log=None):
    """load(), read again only when a card in the folder is added, removed or changed (matching by meaning reads
    them on each player line; meaning.py). Shared: read them, never change them."""
    return N.cached(folder, load, log)


def slugs(folder):
    """The card slugs a folder holds (README.md and "_" files left out), for "unique across npcs\\ and world\\"."""
    try:
        names = os.listdir(folder)
    except OSError:
        return set()
    return {n[:-3].lower() for n in names if n.lower().endswith(".md") and not n.startswith("_") and n.lower() != "readme.md"}


# ---------- places ----------
def _is(card, value):
    """Does a name or slug (a `place:` or `tied:` value) mean this card?"""
    v = fold(value)
    return bool(v) and (v == fold(card["slug"]) or v == fold(card["name"]) or v in (fold(a) for a in card["aliases"]))


def place_of(card, cards):
    """The slug of the place card this card belongs to: a place card is at itself; else its `place:` value, by slug,
    name or alias of a place card. None when it names none."""
    if card["kind"] == "place":
        return card["slug"]
    if not card["place"]:
        return None
    return next((c["slug"] for c in _places(cards) if _is(c, card["place"])), None)


def _places(cards):
    return [c for c in sorted(cards.values(), key=lambda c: c["slug"]) if c["kind"] == "place"]


def place_for_scene(scene, cards):
    """The place card whose `scene:` names this map, or whose name or an alias folds equal to the map's name."""
    s = fold(scene)
    if not s:
        return None
    for c in _places(cards):
        if s in (fold(x) for x in c["scene"]):
            return c["slug"]
    return next((c["slug"] for c in _places(cards) if _is(c, scene)), None)


DROP_CUT = re.compile(r" of where it stood \(|, back where it stood \(|, from |\(its first place on the travel maps\)")


def travel_place(texts, cards):
    """The place card a travel-drop line (watch.travel_line) named last: where the token now stands (the words after
    the map's name, else the map's name itself), never where it stood before. None when no drop names one."""
    places = {c["slug"]: c for c in _places(cards)}
    if not places:
        return None
    found = None
    for text in texts or ():
        for line in str(text or "").splitlines():
            if not PG.TRIGGERS["travel_drop"].search(line):
                continue
            m = re.search(r" token on \"([^\"]*)\"(.*)$", line)
            if not m:
                continue
            at = DROP_CUT.split(m.group(2), maxsplit=1)[0]
            hits = N.match(at, places) or N.match(m.group(1), places)
            if hits:
                found = hits[0]["slug"]
    return found


def people(place_slug, cards, npcs):
    """The NPC cards (slugs, by name) of people usually found at this place: their `place` is the place card's slug,
    name or an alias."""
    c = cards.get(place_slug)
    if not c:
        return []
    return [n["slug"] for n in sorted(npcs.values(), key=lambda n: n["name"].lower()) if n.get("place") and _is(c, n["place"])]


# ---------- the summary ----------
def _lines(body, n):
    return [l.strip().lstrip("-* ").strip() for l in (body or "").splitlines() if l.strip()][:n]


def _clip(s, n):
    s = re.sub(r"\s+", " ", s).strip()
    return s if len(s) <= n else s[: max(0, n - 3)].rstrip() + "..."


def rel_path(card, rel):
    return f"{rel}{card['slug']}.md"


def summary(card, rel="world\\", limit=SUMMARY_CHARS):
    """At most 500 characters: name (kind; place; status), whether the party knows of it, the about line, two lines
    of "What it is", "Said" and "Truth" for lore or "Ruling" for a ruling, the two newest "What happened", the two
    newest notes from play, then "More on the card:" naming the sections it leaves out (Secrets, Players know), and
    the card's path. A long one is cut in the middle and keeps the More line and the path. The More line came from
    the PC step (2026-12-19): asked what a place hides, the DM answered from a summary that showed no Secrets."""
    s = card["sections"]
    shown = {"what it is", "what happened", NOTES_SECTION}
    bits = [card["kind"]] + [x for x in (card["place"] if card["kind"] != "place" else "", card["status"]) if x]
    head = f"{card['name']} ({'; '.join(bits)})" + ("" if card["known"] else NOT_KNOWN)
    parts = [head]
    if card["about"]:
        parts.append(card["about"])
    what = "; ".join(_lines(s.get("what it is"), 2))
    if what:
        parts.append(f"What it is: {what}")
    if card["kind"] == "lore":
        shown |= {"said", "truth"}
        for label in ("Said", "Truth"):
            t = "; ".join(_lines(s.get(label.lower()), 2))
            if t:
                parts.append(f"{label}: {t}")
    if card["kind"] == "ruling":
        shown.add("ruling")
        t = "; ".join(_lines(s.get("ruling"), 2))
        if t:
            parts.append(f"Ruling: {t}")
    news = "; ".join(_lines(s.get("what happened"), 2))
    if news:
        parts.append(f"Lately: {news}")
    noted = "; ".join(N._newest_notes(s.get(NOTES_SECTION), 2))
    if noted:
        parts.append(f"Noted in play, to file: {noted}")
    tail = f"Card: {rel_path(card, rel)}"
    more = [k[:1].upper() + k[1:] for k, body in s.items() if k not in shown and _lines(body, 1)]
    if more:
        tail = f"More on the card: {', '.join(more)} | {tail}"
    out = " | ".join(parts + [tail])
    if len(out) > limit:
        out = _clip(" | ".join(parts), limit - len(tail) - 3) + " | " + tail
    return out


def names_line(cards, rel="world\\", limit=MAX_NAMES):
    """The card names for a conversation's first prompt: newest changed first, at most `limit`, then the rest's count."""
    order = sorted(cards.values(), key=lambda c: (-c.get("mtime", 0), c["name"].lower()))
    line = ", ".join(f"{c['name']} ({c['kind']})" for c in order[:limit])
    more = len(order) - limit
    if more > 0:
        line += f". {more} older card{'s' if more != 1 else ''} not listed: Grep {rel} by name or place"
    return line


# ---------- the players' journal (Build 2, decision 6) ----------
KNOWN_GROUPS = (("place", "places", "Places"), ("group", "groups", "Groups"), ("thing", "things", "Things"),
                ("lore", "lore", "Lore"), ("ruling", "rulings", "Table rulings"))


def public(card):
    """The ONLY part of a world card that may reach players: its name, its kind and its "Players know" text, for a
    card with `known: true`. None otherwise. Nothing else on a card (about, What it is, Said, Truth, Secrets, What
    happened, notes, the slug or the path) passes through here."""
    text = ((card.get("sections") or {}).get("players know") or "").strip()
    if card.get("known") is not True or not text:
        return None
    return {"name": card["name"], "kind": card["kind"], "text": text}


def known(cards):
    """GET /known: the players' "What we know" journal (the narrator module's known.js), with a revision:
    {"rev", "groups": [{"key", "name", "entries": [{"name", "text"}]}]}, groups in the order Places, Groups, Things,
    Lore, Table rulings, the empty ones left out, entries by name."""
    pub = [p for p in (public(c) for c in cards.values()) if p]
    groups = []
    for kind, key, label in KNOWN_GROUPS:
        entries = sorted(({"name": p["name"], "text": p["text"]} for p in pub if p["kind"] == kind),
                         key=lambda e: (e["name"].lower(), e["name"]))
        if entries:
            groups.append({"key": key, "name": label, "entries": entries})
    rev = hashlib.sha1(repr([(g["key"], [(e["name"], e["text"]) for e in g["entries"]]) for g in groups])
                       .encode("utf-8")).hexdigest()[:12]
    return {"rev": rev, "groups": groups}


# ---------- the cloud lint ----------
def lint(cards, npc_slugs=()):
    """What is wrong with a folder's cards, one line each ([] when nothing is): words that can never count, too many
    words or ties, a tie or a place that names no card, a slug that is also an NPC card's."""
    out = []
    npc_slugs = {s.lower() for s in npc_slugs}
    for c in sorted(cards.values(), key=lambda c: c["slug"]):
        name = f"{c['slug']}.md"
        if c["words"] and c["kind"] not in ("ruling", "place") and not c["place"]:
            out.append(f"{name}: its words never count: a {c['kind']} card's words count only at its place, and it has no place")
        if c["place"] and c["kind"] != "place" and place_of(c, cards) is None:
            out.append(f"{name}: place: {c['place']} is no place card")
        if len(c["words"]) > MAX_WORDS:
            out.append(f"{name}: {len(c['words'])} words, {MAX_WORDS} at most")
        if len(c["tied"]) > MAX_TIED:
            out.append(f"{name}: {len(c['tied'])} tied cards, {MAX_TIED} at most")
        for t in c["tied"]:
            if t == c["slug"] or (t not in cards and t not in npc_slugs):
                out.append(f"{name}: tied: {t} is no other card (world or NPC slug)")
        if c["slug"] in npc_slugs:
            out.append(f"{name}: an NPC card has the same slug: a slug is unique across npcs\\ and world\\")
    return out


# ---------- which cards come ----------
class Recall:
    """Which world cards one DM conversation has been brought, and where the party is."""

    def __init__(self, folder, rel="world\\", log=None, max_cards=MAX_CARDS, rehand_turns=REHAND_TURNS):
        self.folder, self.rel, self.log = folder, rel, log
        self.max_cards, self.rehand_turns = max_cards, rehand_turns
        self.travel = None      # the place card a travel drop named last (kept across conversations: the party is there)
        self.travel_scene = None  # the table's map when that drop came in: the travel map (None: not known)
        self.place = None       # where the party was at the last prompt
        self.reset()

    def reset(self):
        """A new conversation (a first prompt, a refresh, a squeeze): nothing has been brought."""
        self.turn = 0
        self.handed = {}        # slug -> (rev, turn)
        self.heard_texts = []
        self.meant = set()      # world or NPC slugs a "Maybe meant" line pointed to (meaning.py, Build 3): once each

    def heard(self, text):
        """A DM reply went out: a card it names comes on the next prompt."""
        if text:
            self.heard_texts = (self.heard_texts + [str(text)])[-MAX_HEARD:]

    def where(self, scene, cards):
        """The place card for where the party is: the table's map's; else, on the travel map (the map the last drop
        came in on, or with the table elsewhere), the place that drop named; else none."""
        here = place_for_scene(scene, cards) if scene else None
        if here:
            return here
        on_travel = not scene or self.travel_scene is None or fold(scene) == fold(self.travel_scene)
        return self.travel if on_travel and self.travel in cards else None

    def block(self, texts=(), said=(), scene=None, first=False, extra=(), npcs=None, peek=False, names=True):
        """What the next prompt carries: {"block", "npcs" (NPC slugs a place or a tie brings, for the NPC block),
        "handed" (the world slugs summarised), "place" (the place card's slug or None), "wanted" (every world slug
        this prompt named or brought, summarised or not: a meaning match leaves them out)}.
        texts: everything this prompt carries that may name a card (the player's line, the digest, alerts, code's
        lines); said: what players said (pages.said_by's pairs), for words; scene: the table's map (None when the table
        is elsewhere); first: a conversation's first prompt; extra: the handover note and the kept exchanges (a
        first prompt's, matched by name); npcs: this mode's NPC cards ({slug: card}); peek: use nothing up; names: False
        when the prompt carries the active list in the list of names' place (active.py; campaign memory)."""
        if peek:
            saved = (dict(self.handed), self.turn, list(self.heard_texts), self.travel, self.travel_scene, self.place,
                     set(self.meant))
        try:
            return self._block(list(texts or ()), list(said or ()), scene, first, list(extra or ()), npcs or {}, names)
        finally:
            if peek:
                (self.handed, self.turn, self.heard_texts, self.travel, self.travel_scene, self.place,
                 self.meant) = saved

    def _block(self, texts, said, scene, first, extra, npcs, names=True):
        if first:
            self.reset()
        self.turn += 1
        heard, self.heard_texts = self.heard_texts, []
        empty = {"block": "", "npcs": [], "handed": [], "place": None, "wanted": []}
        try:
            cards = load(self.folder, self.log)
        except Exception as e:
            if self.log:
                self.log(f"world cards not read: {e!r}")
            return empty
        if not cards:
            self.place = None
            return empty
        t = travel_place(texts, cards)
        if t:
            self.travel, self.travel_scene = t, scene
        here = self.where(scene, cards)
        self.place = here
        wanted, bring_npcs = [], []

        def want(slug):
            if slug in cards and slug not in wanted:
                wanted.append(slug)

        for c in N.match("\n".join(x for x in texts + heard + extra if x), cards):    # by name, in order
            want(c["slug"])
        if said:                                                                       # by words, a player's own
            for c in sorted(cards.values(), key=lambda c: c["name"].lower()):
                if not c["words"] or c["slug"] in wanted:
                    continue
                if c["kind"] != "ruling" and (here is None or place_of(c, cards) != here):
                    continue
                if PG.words_match({"words": c["words"][:MAX_WORDS]}, said):
                    want(c["slug"])
        primary = list(wanted)
        if here:                                                                       # arrival, and sticky while here
            want(here)
            if here not in primary:
                primary.append(here)
        for slug in primary:                                    # one step: a card's ties, a place card's people
            if cards[slug]["kind"] == "place":
                bring_npcs += [n for n in people(slug, cards, npcs) if n not in bring_npcs]
            for t in cards[slug]["tied"][:MAX_TIED]:
                if t in cards:
                    want(t)
                elif t in npcs and t not in bring_npcs:
                    bring_npcs.append(t)
        chosen, also = [], []
        for slug in wanted:
            c = cards[slug]
            prev = self.handed.get(slug)
            if prev and prev[0] == c["rev"] and self.turn - prev[1] < self.rehand_turns:
                continue
            (chosen if len(chosen) < self.max_cards else also).append(c)
        out = []
        if chosen:
            out.append(HEADER)
            for c in chosen:
                out.append(summary(c, self.rel))
                self.handed[c["slug"]] = (c["rev"], self.turn)
        if also:                                         # not handed: a later prompt brings them
            line = ", ".join(f"{c['name']} ({rel_path(c, self.rel)})" for c in also[:MAX_ALSO])
            if len(also) > MAX_ALSO:
                line += f", and {len(also) - MAX_ALSO} more: Grep {self.rel} by name"
            out.append(ALSO_LEAD + line)
        if first and names:
            out.append(NAMES_HEADER.format(rel=self.rel) + "\n" + names_line(cards, self.rel))
        return {"block": "\n".join(out), "npcs": bring_npcs, "handed": [c["slug"] for c in chosen], "place": here,
                "wanted": list(wanted)}


# ---------- scene summaries ----------
GAP_HOURS = 6               # as the scribe's: a gap this long starts a new night
TONIGHT_BYTES = 6144        # the start-up prompt's "Tonight so far"
SCRIBE_HEAD_CHARS = 4000    # the scribe's notes pass head
MAX_SCENE_LINES = 8         # a summary is two to four lines; past this it is refused
MAX_SCENE_CHARS = 1500
SCENE_HEAD = re.compile(r"^##\s+(\d+)\.\s+(\d{1,2}):(\d{2})(?:\s+\+(\d+)d)?\s*(?:\u00b7\s*(.*?))?\s*$")
TONIGHT_HEAD = ("[Tonight so far: your own scene summaries, word for word, oldest first ({path}). Trust them over a "
                "guess; never read them out.]")
LAST_NIGHT = ("[Scene summaries of the last night played ({date}): {path}. If its session log paragraph and recap are "
              "not written yet, write them from these first (guide/session/records.md); otherwise Grep it only when "
              "you need something from that night.]")


def night_date(times, now=None, gap_hours=GAP_HOURS):
    """The local date (YYYY-MM-DD) the night began: the first of the times after the last gap of gap_hours or more.
    times: the panel history's entry times; now is counted as the last."""
    ts = sorted(float(t) for t in list(times or []) if isinstance(t, (int, float)) and not isinstance(t, bool))
    now = time.time() if now is None else now
    ts = [t for t in ts if t <= now] + [now]
    start = ts[-1]
    for i in range(len(ts) - 1, 0, -1):
        if ts[i] - ts[i - 1] >= gap_hours * 3600:
            break
        start = ts[i - 1]
    return time.strftime("%Y-%m-%d", time.localtime(start))


def scene_file(folder, night):
    return os.path.join(folder, f"{night}.md")


def scene_lines(body):
    """A [note scene] block's lines, plain (bullets and blank lines dropped), or (None, why) when it is no summary."""
    lines = [re.sub(r"^\s*(?:[-*\u2022]|\d+[.)])\s+", "", l).strip() for l in str(body or "").splitlines()]
    lines = [l for l in lines if l]
    if not lines:
        return None, "the scene summary is empty"
    if len(lines) > MAX_SCENE_LINES or sum(len(l) for l in lines) > MAX_SCENE_CHARS:
        return None, (f"a scene summary is two to four plain lines (this one is {len(lines)} lines, "
                      f"{sum(len(l) for l in lines)} characters): write it again, shorter")
    return lines, None


def days_on(night, t):
    """How many days after `night` (YYYY-MM-DD, the date the night began) the real time t falls, by the local
    calendar: 0 before midnight, 1 after it. 0 too when night is no date or t is before it."""
    try:
        y, m, d = (int(x) for x in str(night).split("-"))
        return max(0, (datetime.date.fromtimestamp(t) - datetime.date(y, m, d)).days)
    except (ValueError, OverflowError, OSError):
        return 0


def day_mark(days):
    """ " +1d" for a heading whose clock is past the night's first midnight (#167), "" on the night's own date."""
    return f" +{days}d" if days and days > 0 else ""


def scene_entry(n, lines, now=None, game_date=None, night=None):
    """One summary as filed: "## <n>. <HH:MM> · <game date>" and its lines. night: the file's date; a summary filed
    past midnight carries its day, "## <n>. <HH:MM> +1d" (#167: the clock alone cannot say so for a night's first)."""
    now = time.time() if now is None else now
    hm = time.strftime("%H:%M", time.localtime(now)) + day_mark(days_on(night, now) if night else 0)
    gd = re.sub(r"\s+", " ", str(game_date or "")).strip()
    return f"## {n}. {hm}" + (f" \u00b7 {gd}" if gd else "") + "\n" + "\n".join(lines) + "\n"


def read_scenes(path):
    """The summaries of one night's file, in order: [{"n", "hm", "plus", "game", "text", "t"}]; t is the real time,
    rebuilt from the file's date, the heading's day ("+1d", plus) and the clock. A heading with no day, as all were
    before #167: a later clock that reads earlier has passed midnight."""
    try:
        with open(path, encoding="utf-8-sig") as f:
            text = f.read().replace("\r\n", "\n")
    except OSError:
        return []
    m = re.search(r"(\d{4}-\d{2}-\d{2})\.md$", os.path.basename(path))
    try:
        base = time.mktime(time.strptime(m.group(1), "%Y-%m-%d")) if m else 0.0
    except ValueError:
        base = 0.0
    out, cur, day, last = [], None, 0, None
    for line in text.split("\n"):
        h = SCENE_HEAD.match(line)
        if h:
            mins = int(h.group(2)) * 60 + int(h.group(3))
            plus = int(h.group(4)) if h.group(4) else 0
            if plus:
                day = plus
            elif last is not None and mins < last:
                day += 1
            last = mins
            t = base + day * 86400 + mins * 60 if base else 0.0
            cur = {"n": int(h.group(1)), "hm": f"{int(h.group(2)):02d}:{h.group(3)}", "plus": plus,
                   "game": (h.group(5) or "").strip(), "lines": [], "t": t}
            out.append(cur)
        elif cur is not None and line.strip() and not line.startswith("#"):
            cur["lines"].append(line.strip())
    for e in out:
        e["text"] = "\n".join(e.pop("lines"))
    return out


def next_number(path):
    s = read_scenes(path)
    return (s[-1]["n"] + 1) if s else 1


def file_scene(folder, night, body, now=None, game_date=None, write=None):
    """File one [note scene] block at the end of that night's file: "ok" or "failed: <why>". write(path, text): how
    the file is written whole (notes.write_whole)."""
    lines, why = scene_lines(body)
    if lines is None:
        return f"failed: {why}"
    path = scene_file(folder, night)
    try:
        with open(path, encoding="utf-8-sig") as f:
            old = f.read().replace("\r\n", "\n")
    except FileNotFoundError:
        old = f"# Scene summaries, {night} (the DM's own; GM only, never shown)\n"
    entry = scene_entry(next_number(path), lines, now, game_date, night)
    new = old.rstrip("\n") + "\n\n" + entry
    if write is None:
        os.makedirs(folder, exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(new)
    else:
        write(path, new)
    return "ok"


def _render(e):
    return (f"## {e['n']}. {e['hm']}{day_mark(e.get('plus'))}" + (f" \u00b7 {e['game']}" if e["game"] else "")
            + "\n" + e["text"])


def tonight_block(folder, rel, night, max_bytes=TONIGHT_BYTES):
    """Tonight's summaries word for word, oldest first, at most max_bytes (past that the oldest go, with a count and
    the file's path); "" when there are none."""
    path = scene_file(folder, night)
    es = read_scenes(path)
    if not es:
        return ""
    where = f"{rel}{night}.md"
    kept, size = [], 0
    for e in reversed(es):
        r = _render(e)
        n = len(r.encode("utf-8")) + 2
        if kept and size + n > max_bytes:
            break
        kept.insert(0, r)
        size += n
    head = TONIGHT_HEAD.format(path=where)
    gone = len(es) - len(kept)
    if gone:
        head += f"\n({gone} older summar{'y' if gone == 1 else 'ies'} of tonight not shown: they are in {where}.)"
    return head + "\n" + "\n\n".join(kept)


def last_night(folder, rel, night):
    """On a night's first prompt: a line pointing at the last earlier night's file, or ""."""
    try:
        names = sorted(n for n in os.listdir(folder) if re.fullmatch(r"\d{4}-\d{2}-\d{2}\.md", n) and n[:-3] < night)
    except OSError:
        return ""
    if not names:
        return ""
    return LAST_NIGHT.format(date=names[-1][:-3], path=f"{rel}{names[-1]}")


def one_line(entry):
    """A filed summary's lines as one line ("(GM)" marks kept where they stand)."""
    return " ".join(l.strip() for l in entry["text"].splitlines() if l.strip())


def scribe_head(entries, max_chars=SCRIBE_HEAD_CHARS):
    """Tonight's summaries for the scribe's notes pass: newest kept, at most max_chars, oldest first; "" for none."""
    kept, size = [], 0
    for e in reversed(entries or []):
        r = f"- {e['hm']}: " + one_line(e)
        if size + len(r) + 1 > max_chars:
            if not kept:
                kept.insert(0, r[:max_chars - 3] + "...")
            break
        kept.insert(0, r)
        size += len(r) + 1
    return "\n".join(kept)


# ---------- the reminder ----------
REMIND_REPLIES = 20
SEAM_MERGE_SECONDS = 90     # seams this close are one (a map change and the hour it took, in one reply)
REMIND = ("[Scene summary, from the DM Helper: {why}, and no scene summary has been written for the scene before it. "
          "In your reply add a [note scene] block: two to four plain lines (where, who, what happened, what changed; "
          "what the players said their PCs did, never a PC's thought or plan). Card anything new you made up that will "
          "last with a [world <slug>] block. Nobody typed this; never mention it to the table.]")
REMIND_LONG = ("[Scene summary, from the DM Helper: {n} replies in this scene and no scene summary yet. In your reply "
               "add a [note scene] block for the scene so far: two to four plain lines. Card anything new you made up "
               "that will last with a [world <slug>] block. Nobody typed this; never mention it to the table.]")
SEAM_WHY = {"scene change": "the table's map changed", "fight end": "a fight ended",
            "time passed": "game time moved an hour or more", "break": "the table went on a break"}


class SceneWatch:
    """When the DM is owed a reminder to write a scene summary. One per mode; kept across conversations."""

    def __init__(self):
        self.last_seam = None     # when the last seam came
        self.summarised = False   # a summary was filed for the scene running since that seam
        self.replies = 0          # DM replies since the last summary
        self.since_seam = 0       # DM replies since the last seam
        self.owed = None          # a seam's name: the scene it ended has no summary, a reminder is due
        self.paying = False       # a reminder rode on this prompt: a summary in its reply is for the scene before

    def reply(self):
        """A DM reply reached the table."""
        self.replies += 1
        self.since_seam += 1

    def seam(self, name, t):
        """A seam: the table's map changed, a fight ended, game time moved an hour or more, a break."""
        if self.last_seam is not None and t - self.last_seam < SEAM_MERGE_SECONDS:
            self.last_seam = t
            return
        self.paying = False
        if not self.summarised and self.since_seam > 0:
            self.owed = name
        self.summarised, self.since_seam, self.last_seam = False, 0, t

    def summary(self):
        """A [note scene] was filed. One owed, or one in the reply to a reminder, is for the scene before; else it is
        this scene's."""
        self.replies = 0
        if self.owed or self.paying:
            self.owed, self.paying = None, False
        else:
            self.summarised = True

    def due(self, roll_pending=False):
        """The reminder line for the next prompt ("" for none), used up. Never while a roll is waiting."""
        self.paying = False       # the reply that answered the last reminder is over: a later summary is its scene's
        if roll_pending:
            return ""
        if self.owed:
            why, self.owed = SEAM_WHY.get(self.owed, self.owed), None
            self.paying = True
            return REMIND.format(why=why)
        if self.replies >= REMIND_REPLIES:
            n, self.replies = self.replies, 0
            return REMIND_LONG.format(n=n)
        return ""

    def view(self):
        return {"last_seam": self.last_seam, "summarised": self.summarised, "replies": self.replies,
                "since_seam": self.since_seam, "owed": self.owed, "paying": self.paying}
