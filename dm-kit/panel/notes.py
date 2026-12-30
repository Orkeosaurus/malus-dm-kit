"""Notes for the records (2026-11-26, brief project-files/briefs/do-lines.md, Build 2, issue #56).

The story DM writes what changed in its records as a short block in its reply instead of an Edit or Write call:

    [note otto]                                   [note log]                      [note ruling]
    Promised the party beds for two nights.       The bridge at Grünburg is out.   Climbing a wet wall: Hard (-20), provisional.
    Why: Miri paid in advance.                    [/note]                          [/note]
    [/note]

    [card hooded-man] ... a whole card in the template's form ... [/card]
    [handout letter-in-coat] {"title": ..., "for": [...], "text": ...} [/handout]

The bridge cuts every block from the reply first, with the Do lines (take), before anything is shown, spoken or kept,
and files it here at once (file_block), in the conversation's own records (Paths: the campaign's or the sandbox's):

- [note <card slug or name>]: the lines go at the end of that card, under "## Notes from play (to file)", with the real
  clock and the game date. npc_cards.summary hands the newest of them over with the card.
- [note log]: under "## To file (notes from play)" at the end of campaign-log.md (the sandbox: "## Notes" in
  sandbox-log.md). [note ruling]: under "## Rulings and improvised facts" (the sandbox: "## Notes", marked a ruling).
- [card <slug>]: a new card, written only when no card of that slug exists ("use a note" otherwise).
- [handout <id>]: the handout's JSON, written to handouts\\<id>.json once it parses (handouts/README.md owns the fields).
- [world <slug>]: a new world card (world cards #114, world_cards.py), written only when no card of that slug exists in
  npcs\\ or world\\ (a slug is unique across both). [note <world card slug or name>] goes under its "Notes from play
  (to file)" as on an NPC card.
- [note scene]: a scene summary, two to four plain lines, at the end of tonight's scenes\\<night>.md (world_cards.py
  file_scene), with the real clock and the game date.
- [note chapter <title>]: a closed chapter's one paragraph, at the end of chapters.md, and the plan file copied whole
  to arc\\ (chapters.py; campaign memory, Build 2). Its result is an "ok: ..." fact for the DM's next prompt.

Code only appends: it never rewrites what the DM wrote. The DM folds the notes into the card's proper sections at its
hourly update (refresh.RECORDS). A block that cannot be filed comes back to the DM as a failed Do line does
(do_lines.fail_block): the result is "ok" or "failed: <why>".

meet (card_lines, set_card_lines): when the Scene Maker's meet answers "Card npcs\\<slug>.md must say: met: true,
token: <key>, seen_as: <words> (not yet: met, token)", code sets the lines it names as not yet there.

Files are written whole to a temporary file and moved into place. Switch: "notes" in panel\\do-config.json ("on" by
default; off: blocks are still cut, never filed, and the DM is told to use its file tools). Pure apart from the
files it writes: no Foundry, no Claude; test_notes.py.
"""
import json
import os
import re
import tempfile
import time

import chapters as CH
import npc_cards as N
import world_cards as WC

# A tag may stand on a line of its own (bold or backticks round it are cut too) or inside a line of prose; a block
# opened inside a line counts only once it is closed ("[note] in brackets" mid-sentence is no block)
OPEN = re.compile(r"(?:^[ \t]*)?[*_`]*\[(note|card|handout|world)[ \t]+([^\]\n]*?)[ \t]*\][*_`]*(?:[ \t]*$\n?)?", re.I | re.M)
CLOSE = r"[ \t]*[*_`]*\[/{kind}\][*_`]*(?:[ \t]*$\n?)?"
OWN_LINE = re.compile(r"^[ \t]*[*_`]*\[(?:note|card|handout|world)[ \t]+[^\]\n]*\][*_`]*[ \t]*$", re.I)
CARD_HEAD = "Notes from play (to file)"            # npc_cards.NOTES_SECTION reads it back
LOG_HEAD = "To file (notes from play)"
RULING_HEAD = "Rulings and improvised facts"
SANDBOX_HEAD = "Notes"
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{0,79}$")
HANDOUT_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$")
OFF = "Notes are switched off tonight: make this change with your file tools (Edit or Write)"
MAX_BODY = 20000


class Paths:
    """Where one conversation's records live: the campaign's, or the sandbox's (sandbox=True). world, scenes: the
    world cards' and the scene summaries' folders (#114); None leaves them out (world blocks then fail)."""

    def __init__(self, cards, log, handouts, sandbox=False, world=None, scenes=None):
        self.cards, self.log, self.handouts, self.sandbox = cards, log, handouts, sandbox
        self.world, self.scenes = world, scenes

    def card_rel(self, slug):
        return ("sandbox\\npcs\\" if self.sandbox else "npcs\\") + f"{slug}.md"

    def world_rel(self, slug=""):
        return ("sandbox\\world\\" if self.sandbox else "world\\") + (f"{slug}.md" if slug else "")

    def scene_rel(self, night=""):
        return ("sandbox\\scenes\\" if self.sandbox else "scenes\\") + (f"{night}.md" if night else "")

    def rel_of(self, folder, slug):
        return self.world_rel(slug) if folder == self.world else self.card_rel(slug)


def switched_on(config_path):
    """The "notes" switch in do-config.json: on unless it says off (or false)."""
    try:
        with open(config_path, encoding="utf-8-sig") as f:
            v = (json.load(f) or {}).get("notes", "on")
    except Exception:
        return True
    return not (v is False or str(v).strip().lower() == "off")


# ---------- cutting the blocks out ----------
def _next_block(text, start, kind, close):
    """Where the next block opens on a line of its own after `start`, when the block opened before `start` was never
    closed: it has no close at all, or the close found is the close of a later block of its own kind (blocks of one
    kind never sit inside each other). None when the block has its own close: a block of another kind inside it stays
    part of its body, as before."""
    end = close.start() if close else len(text)
    first = None
    for m in OPEN.finditer(text, start):
        line = text[text.rfind("\n", 0, m.start()) + 1:].split("\n", 1)[0]
        if not OWN_LINE.match(line):
            continue
        if close and m.start() >= end:
            break
        if first is None:
            first = m.start()
        if not close or m.group(1).lower() == kind:
            return first
    return None


def take(text):
    """(the text without its blocks, [{"kind", "target", "body", "text", "open"}]) in order. A block opened on a line of
    its own and never closed runs to the next block that opens on a line of its own, or to the end of the text: it is
    cut all the same (half a note is never shown) and marked open, so it is not filed and the DM hears of it; the
    block after it is its own block. Blank lines left behind fold to one."""
    text = str(text or "")
    found, keep, pos = [], [], 0
    while True:
        m = OPEN.search(text, pos)
        if not m:
            keep.append(text[pos:])
            break
        kind, target = m.group(1).lower(), m.group(2).strip()
        c = re.compile(CLOSE.format(kind=kind), re.I | re.M).search(text, m.end())
        line = text[text.rfind("\n", 0, m.start()) + 1:].split("\n", 1)[0]
        nxt = _next_block(text, m.end(), kind, c)
        if (not c or nxt is not None) and not OWN_LINE.match(line):
            keep.append(text[pos:m.end()])            # "[card x]" inside a sentence and never closed: no block
            pos = m.end()
            continue
        keep.append(text[pos:m.start()])
        if nxt is not None:                           # its close was forgotten and another block follows: it ends there
            found.append({"kind": kind, "target": target, "body": text[m.end():nxt].strip(),
                          "text": f"[{kind} {target}]", "open": True})
            pos = nxt
            continue
        body = text[m.end():c.start()] if c else text[m.end():]
        found.append({"kind": kind, "target": target, "body": body.strip(), "text": f"[{kind} {target}]", "open": not c})
        pos = c.end() if c else len(text)
        if not c:
            break
    if not found:
        return text, []
    rest = re.sub(r"[ \t]+\n", "\n", "".join(keep))
    rest = re.sub(r"(?<=\S)[ \t]{2,}(?=\S)", " ", rest)          # where a block was cut from inside a line
    rest = re.sub(r"\n{3,}", "\n\n", rest).strip()
    return rest, found


def open_block(text):
    """A block still being written (opened, not closed): the early beat waits rather than show half of it."""
    return any(b.get("open") for b in take(text)[1])


# ---------- files ----------
def write_whole(path, text):
    """Write the file whole to a temporary file beside it, then move it into place."""
    folder = os.path.dirname(path) or "."
    os.makedirs(folder, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".tmp-", suffix=os.path.splitext(path)[1], dir=folder)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        os.replace(tmp, path)
    except BaseException:
        try:
            os.remove(tmp)
        except OSError:
            pass
        raise


def _read(path):
    with open(path, encoding="utf-8-sig") as f:
        return f.read().replace("\r\n", "\n")


def append_under(text, heading, lines):
    """The text with lines added at the end of the "## <heading>" section (before its trailing blank lines); a new
    section at the end of the text when there is none. Nothing else changes."""
    src = text.split("\n")
    want = heading.strip().lower()
    at = next((i for i, l in enumerate(src) if re.match(r"^##\s+(.+?)\s*$", l)
               and re.match(r"^##\s+(.+?)\s*$", l).group(1).strip().lower() == want), None)
    if at is None:
        body = text.rstrip("\n")
        return (body + "\n\n" if body else "") + f"## {heading}\n" + "\n".join(lines) + "\n"
    end = next((i for i in range(at + 1, len(src)) if re.match(r"^#{1,2}\s", src[i])), len(src))
    ins = end
    while ins > at + 1 and not src[ins - 1].strip():
        ins -= 1
    out = src[:ins] + lines + src[ins:]
    joined = "\n".join(out)
    return joined if joined.endswith("\n") else joined + "\n"


def stamp(game_date=None, now=None):
    """"2026-11-26 21:40, 13 Brauzeit 2512 IC": the real clock, and the game date when the table has told it."""
    t = time.strftime("%Y-%m-%d %H:%M", time.localtime(time.time() if now is None else now))
    gd = re.sub(r"\s+", " ", str(game_date or "")).strip()
    return f"{t}, {gd}" if gd else t


def entry(body, when, mark=""):
    """The note as one bullet: "- <when>: <first line>", later lines under it."""
    lines = [l.strip() for l in str(body or "").splitlines() if l.strip()]
    lines = [re.sub(r"^[-*]\s+", "", l) for l in lines]
    head = f"- {when}: {mark}{lines[0]}"
    return [head] + [f"  {l}" for l in lines[1:]]


def _bullets(text, heading):
    """How many "- " notes stand under a "## <heading>" of a markdown text (0 when it is missing or empty)."""
    m = re.search(rf"^##[ \t]+{re.escape(heading)}[ \t]*$", text or "", re.M | re.I)
    if not m:
        return 0
    body = re.split(r"^#{1,2}[ \t]", text[m.end():], maxsplit=1, flags=re.M)[0]
    return sum(1 for line in body.splitlines() if re.match(r"^\s*[-*]\s+", line))


def waiting(paths):
    """What the handover must fold, by name: each card with notes under "Notes from play (to file)" (NPC cards, then
    world cards), and (the campaign) the log's "To file" lines, e.g. ["npcs\\otto.md (2)", "world\\mill.md (1)",
    'campaign-log.md "To file ..." (1)']. Code files notes the DM never saw written, so the handover prompt names them
    (PC step, 2026-11-26)."""
    out = []
    for folder in (paths.cards, paths.world):
        if not folder:
            continue
        try:
            names = sorted(os.listdir(folder))
        except OSError:
            names = []
        for name in names:
            if not name.endswith(".md") or name.startswith("_") or name.lower() == "readme.md":
                continue
            try:
                with open(os.path.join(folder, name), encoding="utf-8-sig") as f:
                    n = _bullets(f.read(), CARD_HEAD)
            except OSError:
                continue
            if n:
                out.append(f"{paths.rel_of(folder, name[:-3])} ({n})")
    if not paths.sandbox:
        try:
            with open(paths.log, encoding="utf-8-sig") as f:
                n = _bullets(f.read(), LOG_HEAD)
        except OSError:
            n = 0
        if n:
            out.append(f'{os.path.basename(paths.log)} "{LOG_HEAD}" ({n})')
    return out


def find_card(target, folder, world=None):
    """(path, None) for the card a note names (its slug, or its name or an alias as a whole), an NPC card in folder or a
    world card in world (#114), else (None, why). A name on cards in both folders, or on two cards, is no answer."""
    t = re.sub(r"\s+", " ", str(target or "")).strip().strip("\"'").strip()
    if not t:
        return None, "the block names no card"
    slug = re.sub(r"\.md$", "", t.lower().replace("\\", "/").split("/")[-1])
    folders = [f for f in (folder, world) if f]
    if SLUG.match(slug) and not slug.startswith("_"):
        for d in folders:
            if os.path.isfile(os.path.join(d, slug + ".md")):
                return os.path.join(d, slug + ".md"), None
    low = t.lower()
    hits = [c for c in N.load(folder).values() if low == c["name"].lower() or low in (a.lower() for a in c["aliases"])]
    if world:
        hits += [c for c in WC.load(world).values() if low == c["name"].lower() or low in (a.lower() for a in c["aliases"])]
    if len(hits) == 1:
        return hits[0]["path"], None
    if hits:
        return None, f'"{t}" is on {len(hits)} cards ({", ".join(sorted(c["slug"] for c in hits))}): name the card by its slug'
    return None, (f'no card "{t}": make one with a [card <slug>] block (a person) or a [world <slug>] block (a place, '
                  "group, thing, lore or ruling), or name the card by its slug")


def _note(block, paths, when, night=None, now=None, game_date=None):
    target = block["target"].lower()
    if not block["body"].strip():
        return "failed: the note is empty"
    if (target == "chapter" or target.startswith("chapter ")) and not find_card(block["target"], paths.cards, paths.world)[0]:
        # a chapter closed (campaign memory, chapters.py); a card of that very name ("Chapter House") still gets its note
        return CH.file_chapter(block["target"][len("chapter"):], block["body"], paths.log, sandbox=paths.sandbox,
                               game_date=game_date)
    if target == "scene":                     # a scene summary (#114): tonight's scenes\\<night>.md
        if not paths.scenes:
            return "failed: scene summaries have no folder here"
        night = night or time.strftime("%Y-%m-%d", time.localtime(time.time() if now is None else now))
        return WC.file_scene(paths.scenes, night, block["body"], now=now, game_date=game_date, write=write_whole)
    if target in ("log", "ruling"):
        path = paths.log
        if paths.sandbox:
            heading, mark = SANDBOX_HEAD, ("Ruling: " if target == "ruling" else "")
        else:
            heading, mark = (RULING_HEAD if target == "ruling" else LOG_HEAD), ""
        try:
            text = _read(path)
        except FileNotFoundError:
            return f"failed: there is no {os.path.basename(path)} to note in"
        write_whole(path, append_under(text, heading, entry(block["body"], when, mark)))
        return "ok"
    path, why = find_card(block["target"], paths.cards, paths.world)
    if not path:
        return f"failed: {why}"
    write_whole(path, append_under(_read(path), CARD_HEAD, entry(block["body"], when)))
    return "ok"


def _taken(slug, paths):
    """The card a slug already names, NPC or world (a slug is unique across both folders, #114), else None."""
    if os.path.exists(os.path.join(paths.cards, slug + ".md")):
        return paths.card_rel(slug)
    if paths.world and os.path.exists(os.path.join(paths.world, slug + ".md")):
        return paths.world_rel(slug)
    return None


def _card(block, paths):
    slug = block["target"].strip().lower()
    slug = re.sub(r"\.md$", "", slug)
    if not SLUG.match(slug):
        return f'failed: "{block["target"]}" is no card slug (lower case letters, digits and hyphens: "rolf-brandt")'
    path = os.path.join(paths.cards, slug + ".md")
    taken = _taken(slug, paths)
    if taken:
        return f"failed: {taken} exists already: use a [note {slug}] block" + (
            "" if taken == paths.card_rel(slug) else " for it, or another slug for this person")
    body = block["body"].strip() + "\n"
    if not re.search(r"^##\s", body, re.M):
        return "failed: the card has no sections: copy the template's form, from --- to \"## Players know\""
    try:
        card = N.parse(body, path)
    except Exception as e:
        return f"failed: the card does not read as a card ({e}): copy the template's form, from --- to \"## Players know\""
    if N.owed(card):                 # an improvised person gets a rolled character at the next prompt (#96)
        body = set_meta(body, {"rolled": "owed"}) or body
    write_whole(path, body)
    return "ok"


def _world(block, paths):
    """A new world card (#114): only when no card of that slug exists in npcs\\ or world\\."""
    if not paths.world:
        return "failed: world cards have no folder here: use the Write tool"
    slug = re.sub(r"\.md$", "", block["target"].strip().lower())
    if not SLUG.match(slug):
        return f'failed: "{block["target"]}" is no card slug (lower case letters, digits and hyphens: "the-crooked-mill")'
    taken = _taken(slug, paths)
    if taken:
        return f"failed: {taken} exists already: use a [note {slug}] block" + (
            "" if taken == paths.world_rel(slug) else " for it, or another slug for this card")
    body = block["body"].strip() + "\n"
    form = "copy world\\_template.md's form, from --- to \"## Players know\", leaving out the sections its kind does not use"
    if not re.search(r"^##\s", body, re.M):
        return f"failed: the card has no sections: {form}"
    path = os.path.join(paths.world, slug + ".md")
    try:
        WC.parse(body, path)
    except Exception as e:
        return f"failed: the card does not read as a world card ({e}): {form}"
    write_whole(path, body)
    return "ok"


def _handout(block, paths):
    hid = re.sub(r"\.json$", "", block["target"].strip(), flags=re.I)
    if not HANDOUT_ID.match(hid) or hid.startswith("_"):
        return f'failed: "{block["target"]}" is no handout id (letters, digits, - and _)'
    raw = block["body"].strip()
    raw = re.sub(r"^```[a-z]*\s*\n?|\n?```\s*$", "", raw, flags=re.I).strip()
    try:
        data = json.loads(raw)
    except ValueError as e:
        return f"failed: the handout's JSON does not parse ({e})"
    if not isinstance(data, dict):
        return "failed: a handout is one JSON object ({...})"
    if not (data.get("title") or data.get("book")):
        return "failed: the handout has no title (or book) (handouts/README.md)"
    write_whole(os.path.join(paths.handouts, hid + ".json"), json.dumps(data, indent=1, ensure_ascii=False) + "\n")
    return "ok"


def file_block(block, paths, game_date=None, now=None, on=True, night=None):
    """File one block. "ok" or "failed: <why>". Never raises. night: the date tonight began, for [note scene] (the
    bridge reads it from the night's history; None: today's date)."""
    if block.get("open"):
        return (f"failed: no [/{block['kind']}] closed it, so nothing was filed and everything after it in your reply "
                "was cut too (never shown): write the block again, closed, and say again what the table missed")
    if not on:
        return "failed: " + OFF
    if len(block.get("body") or "") > MAX_BODY:
        return f"failed: the block is over {MAX_BODY} characters"
    try:
        if block["kind"] == "note":
            return _note(block, paths, stamp(game_date, now), night=night, now=now, game_date=game_date)
        if block["kind"] == "card":
            return _card(block, paths)
        if block["kind"] == "world":
            return _world(block, paths)
        if block["kind"] == "handout":
            return _handout(block, paths)
        return f'failed: "{block["kind"]}" is no block'
    except Exception as e:
        return f"failed: could not write it ({e.__class__.__name__}: {e})"


# ---------- meet: the card lines code sets ----------
CARD_LINE = re.compile(r"Card (sandbox\\npcs\\|npcs\\)?([a-z0-9][a-z0-9-]*)\.md must say: (.+?)(?: \((not yet: [^)]*|it does)\))?\.?\s*$",
                       re.I | re.M)


def card_lines(answer):
    """(slug, {key: value}, sandbox?) for what meet's answer says the card must still say, or None. Only the lines it names as
    not yet there ("(not yet: met, token)"); "(it does)" or no such line is None. A token "(leave it blank ...)" is ""."""
    m = CARD_LINE.search(str(answer or ""))
    if not m or not m.group(4) or not m.group(4).lower().startswith("not yet"):
        return None
    todo = {k.strip().lower() for k in m.group(4)[len("not yet:"):].split(",") if k.strip()}
    vals = {}
    for part in re.split(r",\s*(?=(?:met|token|seen_as):)", m.group(3)):
        k, _, v = part.partition(":")
        k, v = k.strip().lower(), v.strip()
        if k == "token" and v.startswith("("):
            v = ""
        if k in todo:
            vals[k] = v
    if not vals:
        return None
    return (m.group(2).lower(), vals, (m.group(1) or "").lower().startswith("sandbox"))


def set_meta(text, values):
    """The card with these frontmatter lines set (a "# comment" after a value is kept); a missing one goes in before
    the closing ---. Nothing else changes. None when the card has no frontmatter."""
    m = re.match(r"(\s*---\s*\n)(.*?)(\n---\s*(?:\n|$))", text, re.S)
    if not m:
        return None
    head = m.group(2).split("\n")
    for k, v in values.items():
        rx = re.compile(rf"^({re.escape(k)}\s*:)([^#\n]*?)(\s+#.*)?$", re.I)
        for i, line in enumerate(head):
            mm = rx.match(line)
            if mm:
                val = f" {v}" if v else ""
                pad = mm.group(3) or ""
                head[i] = f"{mm.group(1)}{val}{pad}"
                break
        else:
            head.append(f"{k}: {v}".rstrip())
    return text[:m.start(2)] + "\n".join(head) + text[m.end(2):]


def set_card_lines(answer, paths):
    """Set the card lines meet's answer names as not yet there, on paths' own cards (an answer naming the other
    space's folder sets nothing). A short line for the DM ("code set ..."), or None when there was nothing to set (or
    no such card). Never raises."""
    got = card_lines(answer)
    if not got or got[2] != bool(paths.sandbox):
        return None
    slug, vals, _ = got
    rel = paths.card_rel(slug)
    path = os.path.join(paths.cards, slug + ".md")
    try:
        old = _read(path)
        if str(vals.get("met") or "").lower() == "true":      # a first meet: an improvised person is owed a roll (#96)
            try:
                if N.owed(N.parse(old, path)):
                    vals = {**vals, "rolled": "owed"}
            except Exception:
                pass
        new = set_meta(old, vals)
        if new is None:
            return None
        write_whole(path, new)
    except Exception:
        return None
    shown = ", ".join(f"{k}: {v}" if v else f"{k}: (blank)" for k, v in vals.items())
    return f"code set {rel}: {shown}; its \"Players know\" is still yours to write"
