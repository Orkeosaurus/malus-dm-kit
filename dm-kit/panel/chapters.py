"""The chapters page and the old plans (campaign memory, Build 2; brief project-files/briefs/campaign-memory.md,
decisions 7 and 8; Dustin 2026-12-26).

When a chapter of the campaign closes, the DM writes one block in its reply:

    [note chapter The Salt Road]
    One paragraph, at most 80 words, of what happened and how it ended.
    [/note]

notes.py hands it here. Code files the paragraph at the end of chapters.md, under a head with the chapter's number, the
sessions it covers and their in-world dates, and in the same step copies the plan file whole to arc\\<NN>-<slug>.md,
so the DM can write the next adventure's plan over it and nothing of the old one is lost. The paragraph is filed word
for word; one over 80 words is refused, never shortened. A chapter is written once.

    file_chapter(title, body, log_path, sandbox=False, game_date=None) -> "ok: <what code did and what is the DM's now>"
                                                                           or "failed: <why>"
    places(log_path, sandbox=False) -> {"chapters", "plan", "arc", "sessions"}: the files beside that log

The sessions a chapter covers run from the one after the last chapter's to the newest on record (the log's entries
and the files in sessions\\, read by their heads, "Session <N> (<real date>; <in-world dates>)").
"""
import os
import re

import sessions as SS

MAX_WORDS = 80
HEAD = "# Chapters\n\nOne paragraph for each finished chapter, written once when it closed.\n"
# a chapter's head as this file writes it; the dates may hold brackets of their own ("13 Pflugzeit (Festag)")
CHAPTER = re.compile(r"^## (\d+)\. (.*?)(?: \((?:sessions? (\d+)(?: to (\d+))?|closed)\b.*\))?\s*$")
OPEN_HEAD = "## Still open from before"


def places(log_path, sandbox=False):
    base = os.path.dirname(os.path.abspath(log_path))
    return {"chapters": os.path.join(base, "chapters.md"),
            "plan": os.path.join(base, "plan.md" if sandbox else "campaign-arc.md"),
            "arc": os.path.join(base, "arc"), "sessions": os.path.join(base, "sessions")}


def _read(path):
    try:
        with open(path, encoding="utf-8", newline="") as f:
            return f.read()
    except OSError:
        return None


def _write(path, text):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    SS._write(path, text)


def slug_of(title):
    return re.sub(r"[^a-z0-9]+", "-", str(title).lower()).strip("-")[:60].strip("-") or "chapter"


def chapters(text):
    """The chapters a page holds: [{"n", "title", "from", "to"}] (from, to: None when the head names no sessions)."""
    out = []
    for line in (text or "").replace("\r\n", "\n").split("\n"):
        m = CHAPTER.match(line)
        if m:
            a = int(m.group(3)) if m.group(3) else None
            out.append({"n": int(m.group(1)), "title": m.group(2).strip(), "from": a,
                        "to": int(m.group(4)) if m.group(4) else a})
    return out


def sessions_on_record(log_path, folder):
    """{N: its in-world dates ("" when its head gives none)} for every session with a head in the log's Session log
    or a file in sessions\\ (sessions.py reads both)."""
    found = {}

    def dates(n, head):
        m = re.search(r"\((.*)\)\s*$", head)
        inside = m.group(1) if m else ""
        found.setdefault(n, inside.split(";", 1)[1].strip() if ";" in inside else "")

    for n, head in SS.heads(_read(log_path) or "").items():
        dates(n, head)
    try:
        names = sorted(os.listdir(folder))
    except OSError:
        names = []
    for name in names:
        if SS.FILE_NAME.match(name):
            first = (_read(os.path.join(folder, name)) or "").split("\n", 1)[0].rstrip("\r")
            m = SS.FILE_HEAD.match(first)
            if m:
                dates(int(m.group(1)), first)
    return found


def _span(found, a, b):
    """The in-world dates from session a's first day to session b's last, "" when the heads give none."""
    first, last = found.get(a, "").split(" to ")[0].strip(), found.get(b, "").split(" to ")[-1].strip()
    if first and last:
        return first if first == last else f"{first} to {last}"
    return first or last


def file_chapter(title, body, log_path, sandbox=False, game_date=None):
    title = re.sub(r"\s+", " ", str(title or "")).strip().strip(".")
    para = re.sub(r"\s+", " ", str(body or "")).strip()
    rel = "sandbox\\" if sandbox else ""
    if not title:
        return "failed: the chapter has no title: write [note chapter <its title>]"
    if not para:
        return "failed: the chapter's paragraph is empty"
    words = len(para.split())
    if words > MAX_WORDS:
        return (f"failed: a chapter's paragraph is at most {MAX_WORDS} words and yours has {words}: nothing was filed. "
                "Write the block again, shorter (the sessions themselves are kept whole, so nothing is lost)")
    p = places(log_path, sandbox)
    page = _read(p["chapters"])
    have = chapters(page)
    if any(c["title"].lower() == title.lower() for c in have):
        return (f"failed: {rel}chapters.md already has a chapter called \"{title}\": a chapter is written once. "
                "Change that page with your file tools if it is wrong")
    n = max((c["n"] for c in have), default=0) + 1
    found = sessions_on_record(log_path, p["sessions"])
    after = max((c["to"] for c in have if c["to"]), default=0)
    mine = sorted(s for s in found if s > after)
    if mine:
        a, b = mine[0], mine[-1]
        span = _span(found, a, b)
        covers = (f"session {a}" if a == b else f"sessions {a} to {b}") + (f"; {span}" if span else "")
    else:
        gd = re.sub(r"\s+", " ", str(game_date or "")).strip()
        covers = "closed " + gd if gd else "closed"
    # the plan first, whole: only when it is safely kept does the chapter close
    plan, kept = _read(p["plan"]), ""
    plan_rel = rel + os.path.basename(p["plan"])
    if plan is not None and plan.strip():
        name = f"{n:02d}-{slug_of(title)}.md"
        dest = os.path.join(p["arc"], name)
        old = _read(dest)
        if old is not None and old != plan:
            return (f"failed: {rel}arc\\{name} is already there with other words, so the plan was not copied and the "
                    "chapter was not filed: look at that file first")
        if old is None:
            _write(dest, plan)
        if _read(dest) != plan:
            return f"failed: {rel}arc\\{name} did not read back as written: nothing was filed"
        kept = (f"the plan is kept whole as {rel}arc\\{name}. Now write the next adventure's plan into {plan_rel} in its "
                f"place, under the same rules, with \"{OPEN_HEAD}\" at its top for what this chapter left unsettled")
    else:
        kept = f"there was no {plan_rel} to keep"
    # the page as it is, to the byte, and the new chapter after it in the page's own line ends: code only appends
    page = page if page and page.strip() else HEAD
    eol = "\r\n" if "\r\n" in page else "\n"
    gap = "" if page.endswith(eol * 2) else eol if page.endswith(eol) else eol * 2
    _write(p["chapters"], f"{page}{gap}## {n}. {title} ({covers}){eol}{para}{eol}")
    return f"ok: chapter {n}, \"{title}\" ({covers}), is on {rel}chapters.md; {kept}"
