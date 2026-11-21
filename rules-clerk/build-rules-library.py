"""Build the rules clerk's library (2026-11-18).

  python build-rules-library.py            build books\\ from rules-manifest.json
  python build-rules-library.py --check    only report what would be built

Reads the book text extracts in the DM kit (Malus DM\\books\\*.txt) and writes ONLY the parts the
manifest allows into this folder's books\\: one file per printed page for PDF extracts
(books\\core\\p171.txt), one file per journal page for Foundry module exports
(books\\winds-of-magic\\<journal> <page>.txt). Each file starts with the citation line the clerk quotes,
for example [Core p. 171]. Run it again whenever a book is added or the manifest changes; it
rebuilds books\\ from scratch.

Dustin's rule (2026-11-17): player rules only. No creature or NPC stat chapters, no GM chapter,
no adventure. The manifest says which pages and journals that leaves in.
"""
import json
import os
import re
import shutil
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
MANIFEST = os.path.join(HERE, "rules-manifest.json")
OUT = os.path.join(HERE, "books")


def safe(name):
    name = re.sub(r"[^\w\- ']+", " ", name).strip()
    return re.sub(r"\s+", " ", name)[:80] or "page"


def in_ranges(n, ranges):
    if ranges == "all":
        return True
    return any(lo <= n <= hi for lo, hi in ranges)


def page_offset(pages):
    """printed page - (index + 1), by majority over pages that end with a bare page number."""
    votes = Counter()
    for i, p in enumerate(pages):
        nums = re.findall(r"^\s*(\d{1,3})\s*$", p, flags=re.M)
        if nums:
            votes[int(nums[-1]) - (i + 1)] += 1
    return (votes.most_common(1)[0][0], sum(votes.values())) if votes else (0, 0)


def build_pages(book, text, dst, report):
    pages = text.split("\f")
    off, voted = page_offset(pages)
    if book.get("offset") is not None and book["offset"] != off and voted:
        report.append(f"  WARNING {book['key']}: manifest offset {book['offset']} but the page numbers say {off}; using the manifest")
        off = book["offset"]
    kept = skipped = 0
    stat = []
    for i, p in enumerate(pages):
        printed = i + 1 + off
        if not p.strip():
            continue
        if not in_ranges(printed, book.get("include", "all")) or in_ranges(printed, book.get("exclude", [])):
            skipped += 1
            continue
        if book.get("exclude_stat_blocks") and has_stat_block(p):
            skipped += 1
            stat.append(printed)
            continue
        cite = book["cite"].format(page=printed)
        with open(os.path.join(dst, f"p{printed:03d}.txt"), "w", encoding="utf-8") as f:
            f.write(f"[{cite}]\n\n{p.strip()}\n")
        kept += 1
    report.append(f"  {book['key']}: {kept} pages kept, {skipped} left out (page offset {off}, from {voted} numbered pages)")
    if stat:
        report.append(f"    left out for stat blocks: pages {', '.join(map(str, stat))}")


JOURNAL_RX = r"^######## JOURNAL: (.+)$"
PAGE_RX = r"^==== PAGE: (.+)$"


def split_journal(text, journal_rx=JOURNAL_RX, page_rx=PAGE_RX):
    """[(title, body)], one per journal page of a Foundry export. The title is "Journal: Page", or just
    "Journal" when the page has the journal's name. Text between a journal line and its first page
    line (usually nothing) belongs to the journal's first page."""
    jr, pr = re.compile(journal_rx), re.compile(page_rx)
    out, journal, title, body = [], "", None, []
    for line in text.splitlines():
        mj, mp = jr.match(line), pr.match(line)
        if not (mj or mp):
            body.append(line)
            continue
        if title is not None:                     # a page ends here
            out.append((title, "\n".join(body)))
            body = []
        if mj:
            journal, title = mj.group(1).strip(), None
        else:
            page = mp.group(1).strip()
            title = journal if (page == journal or not journal) else f"{journal}: {page}"
    if title is not None:
        out.append((title, "\n".join(body)))
    return out


def clean(body):
    """Foundry export text to plain text: links become their label, blank-looking lines become blank."""
    body = re.sub(r"@\w+\[[^\]]*\]\{([^}]*)\}", r"\1", body)
    body = re.sub(r"@\w+\[[^\]]*\]", "", body)
    body = body.replace("&amp;", "&").replace("&nbsp;", " ")
    lines = [("" if not l.replace("\u00a0", " ").strip() else l.replace("\u00a0", " ").rstrip()) for l in body.splitlines()]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def has_stat_block(text):
    """True when the text holds a creature or NPC characteristics line (M WS BS S T ... W and its numbers)."""
    lines = text.splitlines()
    for j, l in enumerate(lines):
        nums = re.findall(r"(?<![\d.])\d{1,3}(?![\d.])", l)
        if len(nums) >= 10 and sum(1 for n in nums if 5 <= int(n) <= 99) >= 9:
            ctx = " ".join(lines[max(0, j - 3):j + 1])
            if re.search(r"\bWS\b", ctx) and re.search(r"\bBS\b", ctx):
                return True
    return False


def build_journal(book, text, dst, report, check=False):
    parts = split_journal(text, book.get("journal_marker", JOURNAL_RX), book.get("page_marker", PAGE_RX))
    if not parts:
        report.append(f"  ERROR {book['key']}: no journal or page markers found; nothing kept")
        return
    inc = re.compile(book["include_titles"], re.I) if book.get("include_titles") else None
    exc = re.compile(book["exclude_titles"], re.I) if book.get("exclude_titles") else None
    kept, left, stat, seen = [], [], [], Counter()
    for title, body in parts:
        body = clean(body)
        if (inc and not inc.search(title)) or (exc and exc.search(title)) or not body:
            left.append(title)
            continue
        if book.get("exclude_stat_blocks") and has_stat_block(body):
            stat.append(title)
            continue
        seen[safe(title)] += 1
        name = safe(title) + (f" ({seen[safe(title)]})" if seen[safe(title)] > 1 else "")
        cite = book["cite"].format(title=title)
        with open(os.path.join(dst, name + ".txt"), "w", encoding="utf-8") as f:
            f.write(f"[{cite}]\n\n{body}\n")
        kept.append(title)
    report.append(f"  {book['key']}: {len(kept)} journal pages kept, {len(left) + len(stat)} left out")
    if left:
        report.append("    left out by the manifest or empty: " + "; ".join(left))
    if stat:
        report.append("    left out for stat blocks: " + "; ".join(stat))
    if check:
        report.append("    kept: " + "; ".join(kept))


def main(check=False):
    m = json.load(open(MANIFEST, encoding="utf-8-sig"))
    src = m["source_dir"]
    report = [f"Rules library from {src}"]
    if not check:
        if os.path.isdir(OUT):
            shutil.rmtree(OUT)
        os.makedirs(OUT)
    index = ["# What the rules clerk's library holds", "",
             "Built by build-rules-library.py from rules-manifest.json. Anything not listed here is",
             "not in the library: say so and send the player to the DM.", ""]
    for book in m["books"]:
        path = os.path.join(src, book["file"])
        if not os.path.exists(path):
            report.append(f"  MISSING {book['key']}: {path}")
            continue
        text = open(path, encoding="utf-8", errors="replace").read()
        dst = os.path.join(OUT, book["key"])
        if check:
            dst = os.path.join(HERE, "_check", book["key"])
        os.makedirs(dst, exist_ok=True)
        if book["mode"] == "pages":
            build_pages(book, text, dst, report)
        else:
            build_journal(book, text, dst, report, check)
        index.append(f"- `books\\{book['key']}\\`: {book['title']}. {book.get('note', '')}".rstrip())
    if check:
        shutil.rmtree(os.path.join(HERE, "_check"), ignore_errors=True)
    else:
        index += ["", "Left out on purpose (never answer from memory about these): " + m.get("left_out", ""),
                  "", "Not a book: how-to.md (beside this folder) says how to do things at this table in Foundry",
                  "(rolling, targeting, the panel, music, handouts, /map). Source line: `Source: table how-to`."]
        with open(os.path.join(OUT, "INDEX.md"), "w", encoding="utf-8") as f:
            f.write("\n".join(index) + "\n")
    print("\n".join(report))


if __name__ == "__main__":
    main(check="--check" in sys.argv)
