#!/usr/bin/env python3
"""Find every dated passage in book text files, for the world timeline (brief:
project-files/briefs/world-timeline.md, section 2 "Making the data", step 1).

    python3 tools/timeline/find-dates.py --out <candidates.jsonl> FILE...
    python3 tools/timeline/find-dates.py --counts FILE...

One JSON line per dated passage: the file, its book and tier, where it is (a page for PDF text with
form feeds, the journal and page for a Foundry module's journal text, else a line), the line number,
the date as written, a first reading of it, and up to 900 characters around it with the date marked
[[ ]]. The candidates file is BOOK TEXT: keep it in the session's own scratch folder, never in the
repo and never in /mnt/project-files/.

PDF text is layout text: two or three columns side by side on one line. Each page is cut into its
columns first (by the blank gutters running down the page), so a passage reads in order.

2e books are skipped (decision 1: the 2e Storm of Chaos is a different future); --all reads them.
A passage met again in a later file (a Foundry module holding the same book text) is dropped:
files are read in the order given, so put the PDF text first.
"""
import argparse
import bisect
import json
import os
import re
import sys

# file name (lower case, a part of it) -> book title, tier (1 = 4e book or module, 2 = End Times, 3 = novel)
BOOKS = [
    ("wfrp_4theditionrulebook", "WFRP 4e Core Rulebook", 1),
    ("wfrp_errata", "WFRP 4e Core Errata", 1),
    ("wfrp_gmscreen_panels", None, 0),            # the GM screen panels: rules tables, no history
    ("wfrp_gmscreen", "WFRP 4e GM Screen booklet", 1),
    ("upinarms", "Up in Arms", 1),
    ("middenheim-city-of-the-white-wolf", "Middenheim: City of the White Wolf", 1),
    ("cb72423_empire_in_ruins", "Empire in Ruins", 1),
    ("empire_in_ruins_companion", "Empire in Ruins Companion", 1),
    ("death_on_the_reik_companion", "Death on the Reik Companion", 1),
    ("power_behind_the_throne_companion", "Power Behind the Throne Companion", 1),
    ("the_horned_rat", "The Horned Rat Companion", 1),
    ("roughnightsandharddays", "Rough Nights & Hard Days", 1),
    ("nightofblood", "Night of Blood", 1),
    ("iflookscouldkill", "If Looks Could Kill", 1),
    ("oneshotsofthereikland", "One-Shots of the Reikland", 1),
    ("buildingsofthereikland", "Buildings of the Reikland", 1),
    ("foundry_wfrp4e-dwarfs", "Dwarf Bundle (Foundry module)", 1),
    ("foundry_wfrp4e-eis", "Enemy in Shadows (Foundry module)", 1),
    ("foundry_wfrp4e-middenheim", "Middenheim (Foundry module)", 1),
    ("foundry_wfrp4e-soc", "Sea of Claws (Foundry module)", 1),
    ("foundry_wfrp4e-tribes", "Tribes & Tribulations (Foundry module)", 1),
    ("foundry_wfrp4e-up-in-arms", "Up in Arms (Foundry module)", 1),
    ("foundry_wfrp4e-wom", "Winds of Magic (Foundry module)", 1),
    ("foundry_wfrp4e-zoo", "The Imperial Zoo (Foundry module)", 1),
    ("wfrp_2ndeditioncorerulebook", None, -2),
    ("wfrp_ashesofmiddenheim", None, -2),
    ("wfrp_spiresofaltdorf", None, -2),
    ("wfrp_plunderedvaults", None, -2),
    ("_the_lore", None, 2),                       # the End Times "The Lore" volumes, Sigmar's Blood The Lore
    ("_the_end_times_", None, 2),                 # the End Times novels and short stories
]

MONTHS = ["nachexen", "jahrdrung", "pflugzeit", "sigmarzeit", "sommerzeit", "vorgeheim",
          "nachgeheim", "erntezeit", "brauzeit", "kaldezeit", "ulriczeit", "vorhexen"]
FESTS = ["hexenstag", "mitterfruhl", "sonnstill", "geheimnistag", "mittherbst", "mondstille",
         "geheimnisnacht", "hexensnacht"]
SEASONS = {"spring": "spring", "summer": "summer", "autumn": "autumn", "fall": "autumn", "winter": "winter"}
PARTS = {"early": "early", "mid": "mid", "middle": "mid", "late": "late"}

MONTH_RE = r"(?P<mo>" + "|".join(MONTHS) + r")"
FEST_RE = r"(?P<fe>" + "|".join(f.replace("u", "[uü]") for f in FESTS) + r")"
IC = r"\s?I\.?\s?C\b\.?"
YR = r"(?P<y>-?\d{1,4})"
DASH = r"\s*(?:-|–|—|to|until)\s*"
NOT_UNIT = (r"(?!\s*(?:crowns|gc|gold|silver|shillings|pennies|ss|bp|xp|men|soldiers|troops|warriors|"
            r"strong|people|souls|miles|yards|feet|ft|years|year-old|times|percent|%|pages?|words))")
SEASON_RE = r"(?:(?P<pt>early|mid|middle|late)[\s-]+(?:in\s+)?(?:the\s+)?)?(?P<se>spring|summer|autumn|fall|winter)"

PATTERNS = [   # most specific first; a span taken by one is not matched again by a later one
    ("dmy", r"\b(?P<d>\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?" + MONTH_RE + r"\s*,?\s*(?:in\s+)?(?:the\s+year\s+)?" + YR + r"(?:" + IC + r")?"),
    ("my", r"\b" + MONTH_RE + r"\s*,?\s*(?:of\s+)?(?:the\s+year\s+)?" + YR + r"(?:" + IC + r")?" + NOT_UNIT),
    ("fy", r"\b" + FEST_RE + r"\s*,?\s*(?:of\s+)?(?:the\s+year\s+)?" + YR + r"(?:" + IC + r")?" + NOT_UNIT),
    ("srange", r"\b" + SEASON_RE + r"\s*(?:of\s+)?(?:the\s+year\s+)?,?\s*" + YR + DASH
               + r"(?:(?P<pt2>early|mid|middle|late)[\s-]+)?(?P<se2>spring|summer|autumn|fall|winter)\s*(?:of\s+)?,?\s*(?P<y2>\d{3,4})"),
    ("sy", r"\b" + SEASON_RE + r"\s*(?:of\s+)?(?:the\s+year\s+)?,?\s*(?:in\s+)?" + YR + r"(?:" + IC + r")?" + NOT_UNIT),
    ("py", r"\b(?P<pt>early|mid|middle|late)[\s-]+(?:in\s+)?(?:the\s+year\s+)?" + YR + r"(?:" + IC + r")?" + NOT_UNIT),
    ("range", r"(?P<c>\bc(?:a|irca)?\.?\s*)?(?<![\d.])" + YR + DASH + r"(?P<y2>-?\d{1,4})" + IC),
    ("ic", r"(?P<c>\bc(?:a|irca)?\.?\s*|\b(?:around|about)\s+)?(?<![\d.])" + YR + IC),
    ("c", r"\bc\.\s*" + YR + r"\b" + NOT_UNIT),
    ("bare", r"\b(?:in|by|since|until|till|before|after|during|around|circa|from|the year|year)\s+(?:the\s+year\s+)?"
             r"(?P<y>2[0-5]\d\d|1\d\d\d)\b(?!\s*(?:IC|I\.C))" + NOT_UNIT),
]
COMPILED = [(k, re.compile(p, re.I)) for k, p in PATTERNS]

WINDOW = 900
BEFORE = 300


def book_of(path):
    name = os.path.basename(path).lower()
    for key, title, tier in BOOKS:
        if key in name:
            return title or pretty(path), tier
    return pretty(path), 3


def pretty(path):
    stem = os.path.splitext(os.path.basename(path))[0]
    return stem.replace("_s_", "'s ").replace("_", " ").strip()


def reading(kind, m):
    g = m.groupdict()
    out = {}
    try:
        out["y"] = int(g["y"].replace(" ", ""))
    except (TypeError, ValueError, KeyError):
        return None
    if kind == "dmy":
        out["m"] = MONTHS.index(g["mo"].lower()) + 1
        out["d"] = int(g["d"])
    elif kind == "my":
        out["m"] = MONTHS.index(g["mo"].lower()) + 1
    elif kind == "fy":
        out["fest"] = g["fe"].lower().replace("ü", "u")
    elif kind in ("sy", "srange"):
        out["season"] = SEASONS[g["se"].lower()]
        if g.get("pt"):
            out["part"] = PARTS[g["pt"].lower()]
        if kind == "srange":
            out["y2"] = int(g["y2"])
            out["season2"] = SEASONS[g["se2"].lower()]
            if g.get("pt2"):
                out["part2"] = PARTS[g["pt2"].lower()]
    elif kind == "py":
        out["part"] = PARTS[g["pt"].lower()]
    elif kind == "range":
        out["y2"] = int(g["y2"])
    if g.get("c") or kind == "c":
        out["approx"] = True
    return out


def plausible(r, kind):
    y = r["y"]
    if kind in ("bare", "my", "fy", "sy", "py", "dmy", "srange") and not (-3000 <= y <= 2600):
        return False
    if kind in ("my", "fy", "sy", "py") and abs(y) < 100:    # "Sigmarzeit 12" is a day, not a year
        return False
    if not (-6000 <= y <= 2600):
        return False
    if "y2" in r:
        y2 = r["y2"]
        if 0 <= y2 < 100 and y >= 100 and kind == "range":   # "2516-17 IC"
            y2 = (y // 100) * 100 + y2
            r["y2"] = y2
        if y2 < y or y2 - y > 3000:
            return False
    if "d" in r and not (1 <= r["d"] <= 33):
        return False
    return True


# ---------- reading a file into ordered pieces (line number, text, where) ----------

def split_columns(lines):
    """lines: [(lineno, text)] of one page -> [(lineno, text)] in reading order, columns cut apart."""
    body = [t for _, t in lines if t.strip()]
    if len(body) < 8:
        return [(n, t.strip()) for n, t in lines if t.strip()]
    width = max(len(t) for t in body)
    occ = [0] * (width + 1)
    for t in body:
        for i, ch in enumerate(t):
            if not ch.isspace():
                occ[i] += 1
    total = sum(occ) or 1
    thr = max(1, int(len(body) * 0.06))
    cuts, x = [], 0
    while x < width:
        if occ[x] <= thr:
            s = x
            while x < width and occ[x] <= thr:
                x += 1
            if x - s >= 3 and sum(occ[:s]) >= 0.12 * total and sum(occ[x:]) >= 0.12 * total:
                cuts.append(s + (x - s) // 2)
        else:
            x += 1
    if not cuts:
        return [(n, re.sub(r"[ \t]+", " ", t).strip()) for n, t in lines if t.strip()]
    out, band = [], []

    def flush():
        for c in range(len(cuts) + 1):
            for n, segs in band:
                s = segs[c].strip()
                if s:
                    out.append((n, re.sub(r"[ \t]+", " ", s)))
        band.clear()

    for n, t in lines:
        if not t.strip():
            continue
        if any(c < len(t) and not t[c].isspace() for c in cuts):
            flush()                                   # a line across the gutter (a heading): its own piece
            out.append((n, re.sub(r"[ \t]+", " ", t).strip()))
            continue
        edges = [0] + cuts + [max(len(t), cuts[-1]) + 1]
        band.append((n, [t[edges[i]:edges[i + 1]] for i in range(len(edges) - 1)]))
    flush()
    return out


MARKUP = [(re.compile(r"@\w+\[[^\]]*\]\{([^}]*)\}"), r"\1"), (re.compile(r"@\w+\[[^\]]*\]"), ""),
          (re.compile(r"<[^>]{1,80}>"), " ")]


def clean(s):
    for rx, rep in MARKUP:
        s = rx.sub(rep, s)
    return s


def pieces(path):
    """-> list of (lineno, text, where) in reading order."""
    with open(path, encoding="utf-8", errors="replace") as f:
        raw = f.read()
    out = []
    if "\f" in raw:
        n = 1
        for p, page in enumerate(raw.split("\f"), start=1):
            lines = []
            for t in page.split("\n"):
                lines.append((n, t.replace("\t", "    ")))
                n += 1
            n -= 1                                   # the form feed is not a line break
            for ln, t in split_columns(lines):
                out.append((ln, t, f"p. {p}"))
        return out
    journal, page, printed = None, None, None
    for n, t in enumerate(raw.split("\n"), start=1):
        marks = re.findall(r"\[p(\d{1,3})\]", t)          # the End Times volumes print "[p12]" page marks
        if marks:
            printed = int(marks[-1])
        m = re.match(r"^#+ JOURNAL: (.*)$", t)
        if m:
            journal, page = m.group(1).strip(), None
            continue
        m = re.match(r"^=+ PAGE: (.*)$", t)
        if m:
            page = m.group(1).strip()
            continue
        if not t.strip():
            continue
        where = f"p. {printed}, line {n}" if printed else f"line {n}"
        if journal:
            where = f"journal \"{journal}\"" + (f", page \"{page}\"" if page and page != journal else "")
        out.append((n, clean(t).strip(), where))
    return out


def norm_words(s, n=12):
    return " ".join(re.findall(r"[a-z]+", s.lower())[:n])


def find(path, seen, start_id=0):
    book, tier = book_of(path)
    ps = pieces(path)
    text = "\n".join(t for _, t, _ in ps)
    starts, pos = [], 0
    for _, t, _ in ps:
        starts.append(pos)
        pos += len(t) + 1
    taken = []                                       # spans already matched
    found = []
    for kind, rx in COMPILED:
        for m in rx.finditer(text):
            a, b = m.span()
            if any(a < tb and b > ta for ta, tb in taken):
                continue
            r = reading(kind, m)
            if r is None or not plausible(r, kind):
                continue
            taken.append((a, b))
            found.append((a, b, kind, r))
    found.sort()
    out = []
    for a, b, kind, r in found:
        i = bisect.bisect_right(starts, a) - 1
        ln, _, where = ps[i]
        lo = max(0, a - BEFORE)
        hi = min(len(text), lo + WINDOW)
        win = text[lo:a] + "[[" + text[a:b] + "]]" + text[b:hi]
        win = re.sub(r"[ \t]+", " ", win).strip()
        near = text[max(0, a - 150):b + 150].lower()
        if kind in ("bare", "py") and 1950 <= r["y"] <= 2030 and re.search(
                r"publish|edition|games workshop|black library|hogshead|cubicle|copyright|released|printed|ebook|isbn", near):
            continue                                 # a real-world year: when the book came out
        key = (r.get("y"), norm_words(text[b:b + 200]))
        if key in seen and seen[key] != path:
            continue                                 # the same passage in an earlier file
        seen.setdefault(key, path)
        out.append({"id": f"c{start_id + len(out) + 1:05d}", "file": os.path.basename(path), "book": book,
                    "tier": tier, "ref": where, "line": ln, "date": re.sub(r"\s+", " ", text[a:b]).strip(),
                    "kind": kind, "reading": r, "text": win})
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("files", nargs="+")
    ap.add_argument("--out", help="write the candidates here (JSON lines)")
    ap.add_argument("--counts", action="store_true", help="print the count per source")
    ap.add_argument("--all", action="store_true", help="read 2e books too")
    a = ap.parse_args(argv)
    seen, everything, counts = {}, [], []
    for path in a.files:
        book, tier = book_of(path)
        if tier < 0 and not a.all:
            counts.append((os.path.basename(path), "skipped (2e)"))
            continue
        if tier == 0:
            counts.append((os.path.basename(path), "skipped (no history)"))
            continue
        got = find(path, seen, len(everything))
        everything.extend(got)
        counts.append((os.path.basename(path), len(got)))
    if a.out:
        with open(a.out, "w", encoding="utf-8") as f:
            for c in everything:
                f.write(json.dumps(c, ensure_ascii=False) + "\n")
    if a.counts or not a.out:
        for name, n in counts:
            print(f"{n!s:>8}  {name}")
        print(f"{len(everything):>8}  in all")
    return 0


if __name__ == "__main__":
    sys.exit(main())
