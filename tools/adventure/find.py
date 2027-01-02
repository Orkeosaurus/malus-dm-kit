#!/usr/bin/env python3
"""Find what a load must account for in one adventure's book text (adventure loader Build 1; brief
project-files/briefs/adventure-loader.md, section 2 "Making a pack", step 1).

    python3 tools/adventure/find.py <book text> [--out <file>] [--lines A-B]
    python3 tools/adventure/find.py <book text> --counts

It reads a PDF book's layout text (pages split by form feeds, two columns side by side on one line),
or a Foundry module's journal text (Build 2: "######## JOURNAL:" and "==== PAGE:" lines, a page being a
journal page counted from 1; it then also lists the journals, the pages' names and every @UUID link:
the module's actors and scenes in the world, and compendium entries of this and other modules)
and gives, as JSON: the pages, headings, every stat block (its name line, the twelve numbers, the
Skills/Traits/Talents/Trappings lines below it, cut into items), every test the text names with its
difficulty, every mention of a handout, a map, a page or another book's title, and every reward line.
Line numbers are the file's own (as grep -n gives them); a page is the PDF page (form feeds + 1).

The output holds BOOK TEXT (names, items, snippets): it is the load thread's session scratch. Never
commit it and never put it in /mnt/project-files/. It is the load's checklist: at the end every stat
block, named test and handout it found is in the pack or in pack.json's "notUsed" with why, and
`node tools/adventure/lint.mjs <pack> --find <this output>` checks that.

--counts prints only how many of each it found (safe to show anyone). GENERIC: it knows no adventure.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("find_dates", os.path.join(HERE, "..", "timeline", "find-dates.py"))
_fd = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_fd)
split_columns = _fd.split_columns              # the timeline's gutter cutter: one page's lines in reading order

VERSION = 1
KEYS = ["m", "ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel", "w"]
HEADER = re.compile(r"\bM\s+WS\s+BS\s+S\s+T\s+I\s+Agi?\s+Dex\s+Int\s+WP\s+Fel\s+W\b")
# one number of the row: digits (a second speed in brackets after them, "1(50)", is dropped: a Flight trait carries
# it), a dash for none, or a footnote mark ("*": the note below gives each creature its own)
NUMBER = re.compile(r"\s*(\d+(?=\(\d+\)(?:\s|$)|\s|$)|[–—−-](?=\s|$)|[*†‡](?=\s|$))(?:\(\d+\))?")
MARKS = "*†‡"
LABEL = re.compile(r"^(Skills|Traits|Talents|Trappings|Optional|Mutations|Spells(?:\s*\([^)]*\))?|Prayers|Blessings|"
                   r"Miracles|Petty Magic|Arcane Magic|Lore)\s*:\s*(.*)$")
LIST_KEYS = {"skills": "skills", "traits": "traits", "talents": "talents", "trappings": "trappings",
             "optional": "optional", "mutations": "mutations"}
DIFF = r"(Very Easy|Very Hard|Easy|Average|Challenging|Difficult|Hard)"
TEST = re.compile(DIFF + r"\s*\(\s*([+\-–−]?\s*\d+)\s*\)\s+((?:Extended\s+)?[A-Z][\w’'/-]*(?:\s+(?:\([^)]{1,40}\)|[A-Z][\w’'/-]*)){0,3}?)\s+[Tt]ests?\b")
OPPOSED = re.compile(r"\bOpposed\s+([A-Z][\w’' ()-]{1,40}?/[A-Z][\w’' ()-]{1,40}?)\s+[Tt]ests?\b")
PLAIN_TEST = re.compile(r"\b([A-Z][\w’']+(?:\s+\([^)]{1,40}\))?)\s+Test\b")
NOT_SKILLS = {"Opposed", "Simple", "Dramatic", "Extended", "Challenging", "Average", "Easy", "Difficult", "Hard", "The",
              "A", "An", "This", "That", "Each", "Any", "Successful", "Failed", "Combat"}
MENTIONS = {
    "handout": re.compile(r"\bhand-?outs?\b", re.I),
    "map": re.compile(r"\b(?:maps?|floor ?plans?|plan of)\b", re.I),
    "page": re.compile(r"\b(?:page|pp?\.)\s*\d+(?:\s*[-–]\s*\d+)?", re.I),
}
REWARD = re.compile(r"@Exp\[\d+|\b\d+\s*(?:XP|experience points?)\b|\b(?:experience|reward)\b|"
                    r"\b\d+\s*(?:gold crowns?|GC|silver shillings?|shillings?|SS|brass pennies|pennies|BP)\b", re.I)
TITLES_FILE = os.path.join(HERE, "book-titles.json")


def segments(line):
    """A layout line -> [(start column, end column, text)], cut at runs of three or more spaces."""
    out = []
    for m in re.finditer(r"\S(?:.*?\S)?(?=\s{3,}|\s*$)", line):
        out.append((m.start(), m.end(), m.group(0)))
    return out


def page_of_lines(raw):
    """-> list of page numbers, one per line (1-based lines; index 0 unused), and the number of pages."""
    pages, p = [0], 1
    for line in raw.split("\n"):
        lead = len(line) - len(line.lstrip("\f"))
        p += lead
        pages.append(p)
        p += line[lead:].count("\f")
    total = raw.count("\f") + 1 - (1 if raw.rstrip("\n").endswith("\f") else 0)
    return pages, max(total, 1)


def in_column(seg, hstart, hend):
    """Does a segment sit in the column of a stat block whose header runs from hstart to hend?"""
    s, e, _ = seg
    return s >= hstart - 15 and s < hend and e > hstart - 2


SPACED = re.compile(r"(?:\b\w\b ){4,}")      # "A R O U G H N I G H T": a letter-spaced running head


def titlelike(text):
    t = text.strip()
    if not t or len(t) > 80 or re.search(r"[.,;:]$", t) or HEADER.search(t) or SPACED.search(t):
        return False
    letters = [c for c in t if c.isalpha()]
    if letters and sum(c.isupper() for c in letters) >= 0.7 * len(letters):
        return True
    words = re.findall(r"[A-Za-z][\w’'-]*", t)
    small = {"of", "the", "and", "a", "an", "in", "on", "at", "to", "for", "with", "von", "van", "der", "die", "das", "de"}
    return bool(words) and len(words) <= 9 and all(w[0].isupper() or w.lower() in small for w in words)


def split_items(text):
    """'A (x, y) 3, B +4; C' -> ['A (x, y) 3', 'B +4', 'C'] (cut at commas and semicolons outside brackets)."""
    out, depth, cur = [], 0, ""
    for ch in text:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        if ch in ",;" and depth == 0:
            if cur.strip():
                out.append(cur.strip())
            cur = ""
        else:
            cur += ch
    if cur.strip():
        out.append(cur.strip())
    return [re.sub(r"\s+", " ", x).strip(" .") for x in out if x.strip(" .")]


ITEM = re.compile(r"^(?P<name>[^()+\d][^()+]*?)(?:\s*\((?P<spec>[^)]*)\))?(?:\s*(?P<value>[+–−-]?\d+\+?))?"
                  r"(?:\s*\((?P<spec2>[^)]*)\))?$")


def parse_item(kind, text):
    """One printed item -> {printed, name, spec?, value?} (value: a skill's total, a talent's times, a trait's rating)."""
    m = ITEM.match(text)
    if not m:
        return {"printed": text, "name": text}
    out = {"printed": text, "name": m.group("name").strip()}
    spec = m.group("spec") or m.group("spec2")
    if spec:
        out["spec"] = spec.strip()
    if m.group("spec") and m.group("spec2"):           # "Ranged (Whip) +6 (6)": what it is, and how far
        out["range"] = m.group("spec2").strip()
    if m.group("value"):
        out["value"] = m.group("value").replace("–", "-").replace("−", "-")
    return out


GROUP = re.compile(r"^(?P<name>[^()]+?)\s*\((?P<in>[^()]+)\)(?:\s*(?P<value>[+–−-]?\d+))?$")
MEMBER = re.compile(r"^(?P<spec>[^\d].*?)\s+(?P<value>[+–−-]?\d+)$")
AFTER = re.compile(r"^(?P<item>.*?[+–−-]?\d\+?)\s+(?P<rest>[A-Z][\w’'-]*:?\s.*)$")
RATED = ("skills", "traits", "talents")        # lists whose items end in a number


def members(text):
    """'Lore (Law 45, Trade 55)' -> ['Lore (Law) 45', 'Lore (Trade) 55']; 'Weapon (Club +7, Sword) +8' -> each its own.
    A book groups several of one skill or trait in one bracket; each is an item of its own. Anything else as it is."""
    m = GROUP.match(text)
    bits = [b.strip() for b in m.group("in").split(",")] if m else []
    got = [MEMBER.match(b) for b in bits]
    if len(bits) < 2 or not any(got) or not (all(got) or m.group("value")):
        return [text]
    return [f"{m.group('name')} ({g.group('spec') if g else b}) {g.group('value') if g else m.group('value')}"
            for b, g in zip(bits, got)]


def with_its_ammunition(text):
    """A weapon printed with its ammunition ('Crossbow with 10 Bolts', 'Sling and 12 Lead Bullets') is two trappings.
    Anything else with a count in it ('Cloak with 3 Pockets') is one thing, as printed."""
    m = re.match(r"^([^\d(][^(]*?)\s+(?:and|with)\s+(\d+\s+(?:[\w’'-]+\s+){0,2}(?:arrow|bolt|bullet|shot|stone|ball)s?)$", text, re.I)
    return list(m.groups()) if m else [text]


def is_prose(text):
    """Words that are no list item: a label ('Special: ...') or a sentence (two or more plain lower-case words outside
    brackets: 'Lore (Tales of the road) 30' after a missing comma is an item)."""
    text = re.sub(r"\([^()]*\)", "", text)
    return bool(re.match(r"^[\w’'-]+:", text)) or len(re.findall(r"(?<![\w’'-])[a-z][a-z’']+(?![\w’'-])", text)) >= 2


def list_items(kind, text):
    """A list's text -> (its items, the prose the book set right after the last one or None)."""
    out, raw = [], split_items(text)
    for n, x in enumerate(raw):
        rest = None
        if kind in RATED:
            m = AFTER.match(x)
            if m and m.group("item").count("(") == m.group("item").count(")") and is_prose(m.group("rest")):
                x, rest = m.group("item"), ", ".join([m.group("rest"), *raw[n + 1:]])
        if x.endswith(")") and x.count(")") > x.count("("):       # a bracket closed twice in print
            x = x[:-1].rstrip()
        apart = members(x) if kind in RATED else with_its_ammunition(x) if kind == "trappings" else [x]
        out.extend(parse_item(kind, y) for y in apart)
        if rest:
            return out, rest
    return out, None


def unfinished(kind, pieces):
    """Does a list so far stop in the middle: after a comma, inside a bracket, or on a skill with no number yet?"""
    s = join_wrapped(pieces)
    return s.endswith(",") or s.count("(") > s.count(")") or (kind == "skills" and bool(s) and not s.rstrip(" .)")[-1:].isdigit())


def join_wrapped(parts):
    s = ""
    for p in parts:
        p = p.strip()
        if s.endswith("-") and p[:1].islower():
            s = s[:-1] + p
        elif s.endswith("/"):                          # "Read/" and "Write" on the next line are one word
            s += p
        else:
            s = (s + " " + p).strip()
    return s


def read_numbers(line, hstart):
    """Twelve numbers starting under the header's M (a footnote mark kept as itself), or None."""
    for m in re.finditer(r"(\d+|[–—−-])", line):
        if hstart - 3 <= m.start() <= hstart + 6:
            vals, pos = [], m.start()
            while len(vals) < 12:
                n = NUMBER.match(line, pos)
                if not n:
                    break
                vals.append(n.group(1))
                pos = n.end()
            return vals if len(vals) == 12 else None
    return None


def stat_blocks(lines, pages):
    """lines: the file's lines (index 0 = line 1). -> list of blocks."""
    out = []
    for i, line in enumerate(lines):
        for h in HEADER.finditer(line):
            hs, he = h.start(), h.end()
            blk = {"line": i + 1, "page": pages[i + 1], "column": hs, "name": None, "name_lines": None,
                   "numbers": None, "lists": {}, "end_line": i + 1, "problems": []}
            # the twelve numbers: on one of the next three lines
            num_line = None
            for j in range(i + 1, min(i + 4, len(lines))):
                vals = read_numbers(lines[j], hs)
                if vals:
                    blk["numbers"] = dict(zip(KEYS, [int(v) if v.isdigit() else None for v in vals]))
                    marked = [k for k, v in zip(KEYS, vals) if v in MARKS]
                    if marked:
                        blk["marked"] = marked
                    num_line = j
                    break
            if num_line is None:
                blk["problems"].append("no row of twelve numbers under the header")
                num_line = i
            # the name: title-like text in the column just above (up to two lines of it)
            got, j, walked = [], i - 1, 0
            while j >= 0 and walked < 6:
                segs = [s for s in segments(lines[j].lstrip("\f")) if in_column(s, hs, he)]
                walked += 1
                if not segs:
                    if got:
                        break
                    j -= 1
                    continue
                text = " ".join(s[2] for s in segs)
                if titlelike(text):
                    got.insert(0, (j + 1, text))
                    if len(got) == 2:
                        break
                    j -= 1
                    continue
                break
            if got:
                blk["name"] = re.sub(r"\s+", " ", " ".join(t for _, t in got)).strip()
                blk["name_lines"] = [got[0][0], got[-1][0]]
            # the lists below
            cur, cur_start, blanks, parts = None, None, 0, {}
            last = num_line
            for j in range(num_line + 1, min(num_line + 31, len(lines))):
                segs = [s for s in segments(lines[j].lstrip("\f")) if hs - 6 <= s[0] <= hs + 14 and s[0] < he]
                if HEADER.search(lines[j]) and any(abs(m.start() - hs) < 20 for m in HEADER.finditer(lines[j])):
                    break
                if not segs:
                    blanks += 1
                    # the two columns' lines need not sit level: a line only the other column has does not end a list
                    # that stops in the middle
                    goes_on = bool(cur and lines[j].strip() and unfinished(cur, parts[cur]))
                    if not goes_on:
                        cur = None
                    if blanks >= (2 if parts and not goes_on else 4):    # up to three before the first list, or in one
                        break
                    continue
                seg = segs[0]
                lab = LABEL.match(seg[2])
                if lab:
                    blanks = 0
                    key = lab.group(1).lower()
                    key = "spells" if key.startswith("spells") or key in ("petty magic", "arcane magic", "lore") else key
                    cur, cur_start = key, seg[0]
                    parts.setdefault(cur, []).append(lab.group(2))
                    last = j
                elif cur and abs(seg[0] - cur_start) <= 4:
                    parts[cur].append(seg[2])
                    blanks = 0
                    last = j
                else:
                    break
            for key, ps in parts.items():
                text = join_wrapped(ps)
                if key == "traits" and re.search(r"\bOptional\s*:", text):
                    text, opt = re.split(r"\bOptional\s*:", text, maxsplit=1)
                    parts_opt = blk["lists"].setdefault("optional", [])
                    parts_opt.extend(parse_item("traits", x) for x in split_items(opt))
                kind = LIST_KEYS.get(key, key)
                items, after = list_items(kind, text)
                blk["lists"].setdefault(kind, []).extend(items)
                if after:
                    blk["after"] = after               # the book's words on the block's rules: the load reads them
            blk["end_line"] = last + 1
            if blk["numbers"] and not blk["lists"]:
                blk["problems"].append("no skills, traits, talents or trappings under the numbers: they may run on in the other column or on the next page")
            if blk["name"] is None:
                blk["problems"].append("no name line above the header")
            out.append(blk)
    return out


def streams(raw):
    """-> [(page, [(lineno, text)])], each page's lines in reading order with its columns cut apart."""
    out, n = [], 1
    for p, page in enumerate(raw.split("\f"), start=1):
        lines = []
        for t in page.split("\n"):
            lines.append((n, t.replace("\t", "    ")))
            n += 1
        n -= 1
        out.append((p, split_columns(lines)))
    return out


def joined(pieces):
    """[(lineno, text)] -> (text joined with spaces, [(offset, lineno)]) so a match can be put back on its line."""
    s, marks = "", []
    for ln, t in pieces:
        if s:
            s += " "
        marks.append((len(s), ln))
        s += t
    return s, marks


def line_at(marks, off):
    ln = marks[0][1] if marks else 1
    for o, l in marks:
        if o > off:
            break
        ln = l
    return ln


def snippet(s, a, b, pad=60):
    return s[max(0, a - pad):min(len(s), b + pad)].strip()


def load_titles():
    try:
        with open(TITLES_FILE, encoding="utf-8") as f:
            return json.load(f)["titles"]
    except (OSError, ValueError, KeyError):
        return []


def running_heads(pages_pieces):
    """Texts that open three or more pages (running heads, folios): not headings."""
    seen = {}
    for p, pieces in pages_pieces:
        for _, t in pieces[:2]:
            k = re.sub(r"\s+", "", t.lower())
            seen.setdefault(k, set()).add(p)
    return {k for k, ps in seen.items() if len(ps) >= 3}


# ---------- a Foundry module's journal text (adventure loader Build 2: module adventures)
#
# tools/premium-module.mjs --text writes a module's journals as "######## JOURNAL: <name>" and "==== PAGE: <name>" lines,
# one paragraph a line, with Foundry's own links left in (@UUID[Actor.<id>]{label}). There a "page" is a journal page,
# numbered in the file's order from 1; a journal's own line belongs to its first page.
JOURNAL = re.compile(r"^######## JOURNAL: (.*?)(?:\s+\[folder: [^\]]*\])?\s*$")   # premium-module.mjs adds "  [folder: X]"
JPAGE = re.compile(r"^==== PAGE: (.*?)\s*$")
LINK = re.compile(r"@UUID\[([^\]]+)\](?:\{([^}]*)\})?")
MODULE_FILE = re.compile(r"^foundry_(.+)\.txt$")


def is_module_text(lines):
    return any(JOURNAL.match(t) for t in lines[:200]) or sum(1 for t in lines if JOURNAL.match(t)) > 0


def module_pages(lines):
    """-> (page per line, 1-based with index 0 unused; the journals; the pages with their names; the page count)."""
    pages, journals, names, n, cur, ahead = [0], [], [], 0, None, False
    for i, t in enumerate(lines, start=1):
        j, pg = JOURNAL.match(t), JPAGE.match(t)
        if j:
            cur = j.group(1)
            journals.append({"line": i, "name": cur})
            ahead = True                # its lines before its first page belong to that page
        if pg:
            n += 1
            ahead = False
            names.append({"page": n, "line": i, "journal": cur, "name": pg.group(1)})
        pages.append(n + 1 if ahead else max(n, 1))
    total = max(n, 1)
    pages = [min(p, total) for p in pages]          # a journal with no pages at the end stays on the last page
    return pages, journals, names, total


def link_of(target, label, line, page, own):
    """One @UUID link: an Actor, Scene, JournalEntry, RollTable of the world (the module's own, imported), a page of
    the same journal (".<id>"), or a compendium entry of a module (Compendium.<module>.<pack>.<id>)."""
    out = {"line": line, "page": page, "label": label}
    parts = target.split(".")
    if target.startswith("."):
        return {**out, "kind": "page", "id": parts[-1]}
    if parts[0] == "Compendium" and len(parts) >= 4:
        mod = parts[1]
        return {**out, "kind": "compendium", "module": mod, "pack": f"{parts[1]}.{parts[2]}", "id": parts[-1], "own": mod == own}
    kinds = {"Actor": "actor", "Scene": "scene", "JournalEntry": "journal", "RollTable": "table", "Item": "item"}
    return {**out, "kind": kinds.get(parts[0], parts[0].lower()), "id": parts[1] if len(parts) > 1 else None}


def find(path, line_range=None):
    # the hash is of the file's own bytes, as the PC step hashes dm-kit/books/<file>; lines are counted as grep -n does
    with open(path, "rb") as f:
        data = f.read()
    sha = hashlib.sha256(data).hexdigest()
    raw = data.decode("utf-8", errors="replace").replace("\r\n", "\n")
    lines = raw.split("\n")
    module = is_module_text(lines)
    own = (MODULE_FILE.match(os.path.basename(path)) or [None, None])[1] if module else None
    if module:
        pages, journals, page_names, total_pages = module_pages(lines)
    else:
        pages, total_pages = page_of_lines(raw)
    lo, hi = line_range or (1, len(lines))
    keep = lambda ln: lo <= ln <= hi
    blocks = [b for b in stat_blocks(lines, pages) if keep(b["line"])]
    squash = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())
    titles = [t for t in load_titles() if squash(t) not in squash(os.path.basename(path))]   # not the book's own title
    if module:
        # each journal page's lines as one stream (no columns, no running heads); links come out of the text first
        byp = {}
        for i, t in enumerate(lines, start=1):
            byp.setdefault(pages[i], []).append((i, LINK.sub(lambda m: m.group(2) or "", t)))
        pp = sorted(byp.items())
        heads = set()
    else:
        pp = streams(raw)
        heads = running_heads(pp)
    tests, mentions, rewards, headings, seen_tests = [], [], [], [], set()
    for p, pieces in pp:
        pieces = [(ln, t) for ln, t in pieces if keep(ln)]
        if not pieces:
            continue
        s, marks = joined(pieces)
        for m in TEST.finditer(s):
            ln = line_at(marks, m.start())
            seen_tests.add((ln, m.start()))
            tests.append({"line": ln, "page": p, "difficulty": m.group(1), "modifier": re.sub(r"\s", "", m.group(2)).replace("–", "-").replace("−", "-"),
                          "skill": re.sub(r"\s+", " ", m.group(3)), "text": snippet(s, m.start(), m.end())})
        for m in OPPOSED.finditer(s):
            tests.append({"line": line_at(marks, m.start()), "page": p, "difficulty": "Opposed", "modifier": None,
                          "skill": re.sub(r"\s+", " ", m.group(1)), "text": snippet(s, m.start(), m.end())})
        covered = [(m.start(), m.end()) for m in list(TEST.finditer(s)) + list(OPPOSED.finditer(s))]
        for m in PLAIN_TEST.finditer(s):
            if m.group(1).split()[0] in NOT_SKILLS or any(a <= m.start() < b for a, b in covered):
                continue
            tests.append({"line": line_at(marks, m.start()), "page": p, "difficulty": None, "modifier": None,
                          "skill": m.group(1), "text": snippet(s, m.start(), m.end())})
        for kind, rx in MENTIONS.items():
            for m in rx.finditer(s):
                mentions.append({"kind": kind, "line": line_at(marks, m.start()), "page": p, "text": snippet(s, m.start(), m.end())})
        low = s.lower()
        for t in titles:
            k = t.lower()
            start = 0
            while True:
                at = low.find(k, start)
                if at < 0:
                    break
                mentions.append({"kind": "book", "title": t, "line": line_at(marks, at), "page": p, "text": snippet(s, at, at + len(k))})
                start = at + len(k)
        for m in REWARD.finditer(s):
            rewards.append({"line": line_at(marks, m.start()), "page": p, "text": snippet(s, m.start(), m.end())})
        if module:
            continue                    # a module's headings are its journals' pages (below)
        for k, (ln, t) in enumerate(pieces):
            if re.sub(r"\s+", "", t.lower()) in heads or SPACED.search(t) or HEADER.search(t):
                continue
            if titlelike(t) and len(t) <= 45 and not re.match(r"^[\d\W]+$", t):
                nxt = pieces[k + 1][1] if k + 1 < len(pieces) else ""
                if nxt and not titlelike(nxt) or k + 1 == len(pieces):
                    headings.append({"line": ln, "page": p, "text": t})
    extra = {}
    if module:
        headings = [{"line": x["line"], "page": x["page"], "text": f'{x["journal"]} > {x["name"]}'} for x in page_names if keep(x["line"])]
        links = []
        for i, t in enumerate(lines, start=1):
            if keep(i):
                links += [link_of(m.group(1), m.group(2), i, pages[i], own) for m in LINK.finditer(t)]
        extra = {"kind": "module", "module": own, "journals": [j for j in journals if keep(j["line"])],
                 "pageNames": [x for x in page_names if keep(x["line"])], "links": links}
    names = {b["line"] for b in blocks}
    headings = [h for h in headings if not any(b["name_lines"] and b["name_lines"][0] <= h["line"] <= b["name_lines"][1] for b in blocks)]
    tests.sort(key=lambda x: x["line"])
    mentions.sort(key=lambda x: (x["line"], x["kind"]))
    rewards.sort(key=lambda x: x["line"])
    return {
        "version": VERSION, "file": os.path.basename(path), "sha256": sha, "lines": len(lines) - (1 if raw.endswith("\n") else 0),
        "pages": total_pages, "range": [lo, hi] if line_range else None,
        "headings": headings, "blocks": blocks, "tests": tests, "mentions": mentions, "rewards": rewards,
        "counts": {**counts_of(blocks, tests, mentions, rewards, headings), **(link_counts(extra["links"]) if module else {})},
        **extra,
    }


def link_counts(links):
    """How many links of each kind, and each other module's compendium links by module id (names of modules only)."""
    by, mods = {}, {}
    for x in links:
        by[x["kind"]] = by.get(x["kind"], 0) + 1
        if x["kind"] == "compendium" and not x["own"]:
            mods[x["module"]] = mods.get(x["module"], 0) + 1
    return {"links": by, "otherModules": mods}


def counts_of(blocks, tests, mentions, rewards, headings):
    by = {}
    for m in mentions:
        by[m["kind"]] = by.get(m["kind"], 0) + 1
    return {"headings": len(headings), "blocks": len(blocks), "blocks_named": sum(1 for b in blocks if b["name"]),
            "blocks_with_problems": sum(1 for b in blocks if b["problems"]),
            "tests": len(tests), "tests_with_difficulty": sum(1 for t in tests if t["difficulty"] and t["difficulty"] != "Opposed"),
            "mentions": by, "rewards": len(rewards)}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("book")
    ap.add_argument("--out")
    ap.add_argument("--lines", help="A-B: only this part of the file (a long book's part)")
    ap.add_argument("--counts", action="store_true", help="print the counts only")
    a = ap.parse_args(argv)
    rng = None
    if a.lines:
        m = re.match(r"^(\d+)-(\d+)$", a.lines)
        if not m:
            ap.error("--lines is A-B")
        rng = (int(m.group(1)), int(m.group(2)))
    res = find(a.book, rng)
    if a.counts:
        print(json.dumps({"file": res["file"], "lines": res["lines"], "pages": res["pages"], **res["counts"]}, indent=1))
        return 0
    text = json.dumps(res, indent=1, ensure_ascii=False)
    if a.out:
        with open(a.out, "w", encoding="utf-8") as f:
            f.write(text)
        print(json.dumps({"file": res["file"], "lines": res["lines"], "pages": res["pages"], **res["counts"]}), file=sys.stderr)
    else:
        print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
