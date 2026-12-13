"""The one route by which code writes what it rolled for an NPC onto their card (rolled character #96, nemesis
traits #98). A DM Helper answer carries one line a card:

    Card npcs\\<slug>.md rolled: <value>; lines: <Label>: <text> | <Label>: <text>; drop: <Label>, <Label>

("sandbox\\npcs\\" for the sandbox's cards; "; lines: ..." and "; drop: ..." are optional.) The bridge hands every
helper answer to apply(): it sets the frontmatter line `rolled:` and writes each line as "- <Label>: <text>" under
the card's "## Rolled" section. A line with the same Label is replaced; every other line there, and every other
section, is left as it is, so each build keeps to its own Labels. Only code writes that section, and no player
ever sees it (npc_cards.public passes only "Players know"). Whoever writes first wins: apply() writes a card whose
`rolled:` is blank, `owed` or already the answer's value, and refuses any other, saying so.
"""
import os
import re

import notes as NT

VALUES = ("owed", "character", "hireling", "nemesis", "none")
HEADING = "Rolled"
BEFORE = "Players know"
LINE = re.compile(r"^Card (sandbox\\npcs\\|npcs\\)([a-z0-9][a-z0-9-]*)\.md rolled: ([a-z]+)((?:; (?:lines|drop): .*?)*)\s*$",
                  re.I | re.M)
PIECE = re.compile(r"; (lines|drop): (.*?)(?=; (?:lines|drop): |$)", re.I)


def line(slug, value, lines=(), drops=(), sandbox=False):
    """The answer line for one card (what the helper prints; kept here so the form has one home and one test)."""
    out = f"Card {'sandbox' + chr(92) if sandbox else ''}npcs\\{slug}.md rolled: {value}"
    if lines:
        out += "; lines: " + " | ".join(f"{k}: {v}" for k, v in lines)
    if drops:
        out += "; drop: " + ", ".join(drops)
    return out


def parse(answer):
    """[(slug, value, [(label, text)], [drop label], sandbox?)] for each card line in a helper answer. A line with a
    value that is none of VALUES, or a piece that does not read as "<Label>: <text>", is left out whole."""
    out = []
    for m in LINE.finditer(str(answer or "")):
        value = m.group(3).lower()
        if value not in VALUES:
            continue
        lines, drops, ok = [], [], True
        for kind, body in PIECE.findall(m.group(4) or ""):
            if kind.lower() == "drop":
                drops += [d.strip() for d in body.split(",") if d.strip()]
                continue
            for part in body.split(" | "):
                label, sep, text = part.partition(": ")
                if not sep or not label.strip() or not text.strip():
                    ok = False
                    break
                lines.append((label.strip(), text.strip()))
        if ok:
            out.append((m.group(2).lower(), value, lines, drops, m.group(1).lower().startswith("sandbox")))
    return out


def _section(src):
    """(index of the "## Rolled" line or None, index one past the section's last line)."""
    at = next((i for i, l in enumerate(src) if re.match(r"^##\s+rolled\s*$", l, re.I)), None)
    if at is None:
        return None, None
    end = next((i for i in range(at + 1, len(src)) if re.match(r"^#{1,2}\s", src[i])), len(src))
    return at, end


def _label(l):
    m = re.match(r"^-\s+([^:]+):", l)
    return m.group(1).strip().lower() if m else None


def write(text, value, lines=(), drops=()):
    """The card with `rolled: <value>` in its frontmatter and these lines under "## Rolled". None when the card has
    no frontmatter, the value is none of VALUES, or a label or text would break the line form (a newline, " | ",
    "; lines: ", "; drop: ", a colon in a label)."""
    if value not in VALUES:
        return None
    for k, v in lines:
        if not k.strip() or not str(v).strip() or ":" in k or re.search(r"\n| \| |; (lines|drop): ", f"{k}{v}"):
            return None
    out = NT.set_meta(text, {"rolled": value})
    if out is None:
        return None
    if not lines and not drops:
        return out
    src = out.split("\n")
    at, end = _section(src)
    gone = {d.strip().lower() for d in drops}
    fresh = [f"- {k.strip()}: {str(v).strip()}" for k, v in lines]
    if at is None:
        if not lines:
            return out
        before = next((i for i, l in enumerate(src) if re.match(rf"^##\s+{re.escape(BEFORE)}\s*$", l, re.I)), None)
        if before is None:
            body = out.rstrip("\n")
            return (body + "\n\n" if body else "") + f"## {HEADING}\n" + "\n".join(fresh) + "\n"
        gap = [] if before == 0 or not src[before - 1].strip() else [""]
        return "\n".join(src[:before] + gap + [f"## {HEADING}"] + fresh + [""] + src[before:])
    last = end
    while last > at + 1 and not src[last - 1].strip():
        last -= 1
    body = [l for l in src[at + 1:last] if _label(l) not in gone]
    for (k, _), new in zip(lines, fresh):
        hit = next((i for i, l in enumerate(body) if _label(l) == k.strip().lower()), None)
        if hit is None:
            body.append(new)
        else:
            body[hit] = new
    joined = "\n".join(src[:at + 1] + body + src[last:])
    return joined if joined.endswith("\n") else joined + "\n"


def read(text):
    """(the frontmatter's rolled value or "", [(label, text)] under "## Rolled")."""
    m = re.match(r"\s*---\s*\n(.*?)\n---\s*(?:\n|$)", text or "", re.S)
    value = ""
    if m:
        mm = re.search(r"^rolled\s*:([^#\n]*)", m.group(1), re.I | re.M)
        value = mm.group(1).strip().lower() if mm else ""
    src = (text or "").split("\n")
    at, end = _section(src)
    lines = []
    for l in (src[at + 1:end] if at is not None else []):
        mm = re.match(r"^-\s+([^:]+):\s*(.*)$", l)
        if mm:
            lines.append((mm.group(1).strip(), mm.group(2).strip()))
    return value, lines


def apply(answer, paths):
    """Write every card line of a helper answer onto paths' own cards (a line naming the other space's folder
    writes nothing). A short line for the DM, or None when nothing was written. Never raises."""
    said = []
    try:
        todo = parse(answer)
    except Exception:
        return None
    for slug, value, lines, drops, sandbox in todo:
        if sandbox != bool(paths.sandbox):
            continue
        rel = paths.card_rel(slug)
        path = os.path.join(paths.cards, slug + ".md")
        try:
            old = NT._read(path)
            has = read(old)[0]
            if has not in ("", "owed", value):
                said.append(f"code did NOT write {rel}: it already says rolled: {has}, and whoever wrote first wins")
                continue
            new = write(old, value, lines, drops)
            if new is None:
                said.append(f"code could NOT write {rel} (rolled: {value}): the card has no frontmatter or the line does not fit")
                continue
            NT.write_whole(path, new)
        except FileNotFoundError:
            said.append(f"code could NOT write {rel} (rolled: {value}): there is no such card yet")
            continue
        except Exception as e:
            said.append(f"code could NOT write {rel} (rolled: {value}): {e.__class__.__name__}")
            continue
        what = ", ".join(k for k, _ in lines)
        said.append(f"code set {rel}: rolled: {value}" + (f" and its Rolled line{'s' if len(lines) > 1 else ''} ({what})" if what else "")
                    + ("; dropped " + ", ".join(drops) if drops else ""))
    return "; ".join(said) or None
