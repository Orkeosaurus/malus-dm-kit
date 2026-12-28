"""Routine blows told by code (#88 Build 1, brief project-files/briefs/blows-by-code.md).

In a fight a plain hit or a plain miss costs no model turn. fight.js settles every attack and sends its result
with the facts as data and its own verdict (routine, or why not: malus-narrator/blows-engine.js). For a routine
one, with the mode's switch on "code", the bridge tells the table itself: a line the DM wrote for this fight in
a hidden [blow lines] block, its gaps filled, and the facts in one plain sentence. The engine's full result
line waits for the holder's next prompt in a "Told" block. Everything else wakes the holder as before.

This file is the part that needs no process and no Foundry (python -m unittest test_blows -v): the block's
parser, the set of lines and its picker, the telling, the blocks for the next prompt, the order of a reply's
fight lines, the switch. Campaign-neutral: nothing here knows a campaign, a place, a PC or a player.
"""
import json
import os
import re
import time

KINDS = ("hits", "misses", "is hit", "is missed")
GAPS = ("pc", "part", "foe")
MODES = ("code", "dm")
DEFAULTS = {"blows": {"campaign": "dm", "tutorial": "dm"}}
MAX_LINE = 300                       # one sentence: a longer line is cut at a word
PART_GUIDE = "guide/fights/blow-lines.md"

BLOCK = re.compile(r"\[\s*blow\s+lines\s*\](.*?)(?:\[\s*/\s*blow\s+lines\s*\]|\Z)", re.I | re.S)
OPEN = re.compile(r"\[\s*blow\s+lines\s*\]", re.I)
CLOSE = re.compile(r"\[\s*/\s*blow\s+lines\s*\]", re.I)
LINE = re.compile(r"^\s*(?:[-*•]\s*)?(.+?)\s+(is\s+hit|is\s+missed|hits|misses)\s*:\s*(.+?)\s*$", re.I)
GAP = re.compile(r"\{\s*([^{}]*?)\s*\}")
SHEETS = "\n[Turn sheets, from the DM Helper."


# ---------------------------------------------------------------- the switch
def load_config(path):
    """blows-config.json: {"blows": {"campaign": "code" | "dm", "tutorial": ...}}; "dm" for anything else."""
    out = {"blows": dict(DEFAULTS["blows"])}
    try:
        with open(path, encoding="utf-8-sig") as f:
            data = json.load(f)
        for mode in out["blows"]:
            v = str((data.get("blows") or {}).get(mode, "")).strip().lower()
            if v in MODES:
                out["blows"][mode] = v
    except Exception:
        pass
    return out


def switch(cfg, mode, hold=None, now=None):
    """code | dm for this mode: the PC test's own switch (hold: (set, until)) while it lasts, else the file's."""
    now = time.time() if now is None else now
    if hold and now < hold[1] and hold[0] in MODES:
        return hold[0]
    return (cfg.get("blows") or {}).get(mode, "dm")


# ---------------------------------------------------------------- the [blow lines] block
def take_blocks(text):
    """(the text without its [blow lines] blocks, [each block's body]). An unclosed block is cut to the end."""
    found = [m.group(1) for m in BLOCK.finditer(text or "")]
    if not found:
        return text, []
    rest = BLOCK.sub("", text)
    return re.sub(r"\n{3,}", "\n\n", rest).strip("\n"), found


def open_block(text):
    """A [blow lines] block is still being written (never shown in part)."""
    t = text or ""
    return len(OPEN.findall(t)) > len(CLOSE.findall(t))


def _norm(name):
    return re.sub(r"\s+", " ", re.sub(r"[*_`\"“”]", "", str(name or "")).strip().lower()).removeprefix("the ").strip()


def parse(body):
    """One block's body -> ([{foe, kind, text}], [(the line, why it was refused)]). Blank lines are skipped."""
    lines, refused = [], []
    for raw in (body or "").splitlines():
        s = raw.strip()
        if not s:
            continue
        m = LINE.match(s)
        if not m:
            refused.append((s[:120], 'not "<foe> hits | misses | is hit | is missed: <one sentence>"'))
            continue
        foe, kind, text = m.group(1).strip(" *_`"), re.sub(r"\s+", " ", m.group(2).lower()), m.group(3).strip()
        gaps = [g.lower() for g in GAP.findall(text)]
        bad = [g for g in gaps if g not in GAPS]
        if bad:
            refused.append((s[:120], f"unknown gap {{{bad[0]}}} (only {{pc}}, {{part}}, {{foe}})"))
            continue
        if "part" in gaps and kind in ("misses", "is missed"):
            refused.append((s[:120], "{part} in a miss line: a miss has no hit location"))
            continue
        if re.search(r"\d", GAP.sub("", text)):
            refused.append((s[:120], "a number: code adds the numbers"))
            continue
        if len(text) > MAX_LINE:
            text = text[:MAX_LINE].rsplit(" ", 1)[0]
        lines.append({"foe": foe, "kind": kind, "text": text})
    return lines, refused


class Book:
    """The blow lines of one fight. A line is used once; a later block of the fight adds to it."""

    def __init__(self):
        self.lines = []          # {foe, kind, text, used, turn}
        self.refused = []        # (line, why), until the holder's next prompt names them
        self.short = []          # "<foe> <kind>" that ran out, until the holder's next prompt says so
        self.asked = set()
        self.said_short = set()

    def start(self, turn=None):
        """A reply starts a fight: the lines of earlier fights go; the ones this same turn wrote stay."""
        self.lines = [x for x in self.lines if turn is not None and x.get("turn") == turn]
        self.short, self.said_short = [], set()

    def clear(self):
        self.lines, self.refused, self.short, self.said_short = [], [], [], set()
        self.asked = set()       # foes whose blow met an empty set this fight: the holder is asked for lines once each

    def add(self, bodies, turn=None):
        """Blocks' bodies join the set. -> (how many lines joined, how many were refused)."""
        n = bad = 0
        for body in bodies:
            lines, refused = parse(body)
            for x in lines:
                if any(y["foe"].lower() == x["foe"].lower() and y["kind"] == x["kind"] and y["text"] == x["text"] for y in self.lines):
                    continue                              # the same line twice is one line
                self.lines.append(dict(x, used=False, turn=turn))
                self.said_short.discard(f'{_norm(x["foe"])} {x["kind"]}')
                n += 1
            self.refused.extend(refused)
            bad += len(refused)
        return n, bad

    def pick(self, token, kind):
        """An unused line of this kind for the foe whose token this is (the line's name matches tokens as
        "> Combat: start" does: "Bandit" is every token whose name starts with it; the longest name wins).
        -> its text, used up, or None (and the kind is noted as run out when the set ever had one for it)."""
        t = _norm(token)
        fits = [x for x in self.lines if x["kind"] == kind and t.startswith(_norm(x["foe"])) and _norm(x["foe"])]
        if not fits:
            return None
        best = max(len(_norm(x["foe"])) for x in fits)
        free = [x for x in fits if not x["used"] and len(_norm(x["foe"])) == best] or [x for x in fits if not x["used"]]
        if not free:
            key = f'{_norm(fits[0]["foe"])} {kind}'
            if key not in self.said_short:
                self.said_short.add(key)
                self.short.append(f'{fits[0]["foe"]} {kind}')
            return None
        free[0]["used"] = True
        return free[0]["text"]

    def drop(self, line, why):
        """A line leaves the set before it is used; the holder's next prompt names it with the reason (notice)."""
        if not line["used"] and any(x is line for x in self.lines):
            self.lines = [x for x in self.lines if x is not line]
            self.refused.append((f'{line["foe"]} {line["kind"]}: {line["text"]}', why))

    def left(self):
        """{"<foe> <kind>": lines not used yet}, for GET /blows."""
        out = {}
        for x in self.lines:
            k = f'{x["foe"]} {x["kind"]}'
            out[k] = out.get(k, 0) + (0 if x["used"] else 1)
        return out

    def has_for(self, names):
        """Does the set hold any line for one of these token names?"""
        return any(_norm(n).startswith(_norm(x["foe"])) for n in names or [] for x in self.lines if _norm(x["foe"]))

    def notice(self):
        """What the holder's next prompt says about the set, once: refused lines and kinds that ran out. "" for none."""
        parts = []
        if self.refused:
            parts.append("these lines of your [blow lines] block were refused and are not in the set: "
                         + "; ".join(f'"{l}" ({why})' for l, why in self.refused[:6]))
        if self.short:
            parts.append("no line is left for " + ", ".join(self.short[:8])
                         + ": those blows are told by their facts alone until a [blow lines] block in a reply adds more")
        self.refused, self.short = [], []
        return f"[Blow lines, from the DM Helper: {'. '.join(parts)}.]" if parts else ""


# ---------------------------------------------------------------- the telling
def first_name(name):
    """The PC's name as the table says it: the token's name without "(Tutorial)", its first word."""
    n = re.sub(r"\s*\(tutorial\)\s*$", "", str(name or "").strip(), flags=re.I)
    return (n.split() or [n])[0] if n else "someone"


def shown(who):
    """A fighter's name in a telling: a PC by first name, anyone else by the token's own name."""
    return first_name(who.get("name")) if who.get("pc") else str(who.get("name") or "someone")


def kind_of(blow):
    """(the foe's token name, the line kind, the PC's name) for a blow between a PC and a foe; None for a blow no
    line kind fits (an NPC on an NPC: told by its facts alone)."""
    a, d = blow.get("attacker") or {}, blow.get("defender") or {}
    if a.get("pc") == d.get("pc"):
        return None
    if d.get("pc"):
        return str(a.get("name") or ""), "hits" if blow.get("hit") else "misses", first_name(d.get("name"))
    return str(d.get("name") or ""), "is hit" if blow.get("hit") else "is missed", first_name(a.get("name"))


def fill(text, blow):
    """A line with its gaps filled. A hit line may leave {part} out."""
    k = kind_of(blow)
    foe, pc = (k[0], k[2]) if k else ("", "")
    vals = {"pc": pc, "part": str(blow.get("part") or "body"), "foe": foe}
    out = GAP.sub(lambda m: vals.get(m.group(1).lower(), ""), text)
    return re.sub(r"\s{2,}", " ", out).strip()


def facts(blow, alone=False):
    """The facts in one plain sentence, on a "> " line (shown, not spoken). A PC's Wounds lost and left as numbers; a
    foe's lost only (what a foe has left is the holder's alone). alone: no line was told, so it says the blow too.
    A miss told by a line needs no facts: "" then."""
    a, d = blow.get("attacker") or {}, blow.get("defender") or {}
    an, dn = shown(a), shown(d)
    if not blow.get("hit"):
        return f"> {an}'s {'shot at' if blow.get('ranged') else 'attack on'} {dn} misses." if alone else ""
    lost = int(blow.get("lost") or 0)
    part = str(blow.get("part") or "body")
    left = f", {int(blow['after'])} left" if d.get("pc") and blow.get("after") is not None else ""
    took = f"{lost} Wound{'' if lost == 1 else 's'} lost{left}" if lost else f"no Wounds lost: armour and Toughness took it{left}"
    if alone:
        return f"> {an} hits {dn}, {part}: {took}."
    return f"> {dn}, {part}: {took}."


def telling(blow, line=None):
    """What the table reads and hears for one routine blow: the line (if one is left) and the facts."""
    if line:
        f = facts(blow)
        return fill(line, blow) + (f"\n\n{f}" if f else "")
    return facts(blow, alone=True)


def sample(line, pc):
    """A line of the set filled in as if that blow had just happened to (or from) this PC, and what the dice would say:
    the Rule Zero check reads it before it is ever told."""
    foe, kind = {"name": line["foe"]}, line["kind"]
    a, d = (foe, {"name": pc, "pc": True}) if kind in ("hits", "misses") else ({"name": pc, "pc": True}, foe)
    hit = kind in ("hits", "is hit")
    said = f"{shown(a)} {'hits' if hit else 'misses'} {shown(d)}" + (" in the left arm." if hit else ".")
    return fill(line["text"], {"attacker": a, "defender": d, "hit": hit, "part": "left arm"}), said


def result_text(text):
    """The engine's result line without its turn sheets (they come fresh with the holder's own turn)."""
    t = str(text or "")
    k = t.find(SHEETS)
    return (t if k < 0 else t[:k]).strip()


TOLD_HEAD = ("[Told to the table by code, blows: each routine hit or miss below was told at once, in the words shown, "
             "and applied. Never tell or apply any of it again; carry on from the last.]")


def told_block(entries):
    """The block for the holder's next prompt: each telling with the engine's full result line."""
    out = [TOLD_HEAD]
    for i, e in enumerate(entries, 1):
        said = " ".join(str(e.get("said") or "").split())
        out.append(f'{i}. Told: "{said}"\n   Result: {result_text(e.get("result"))}')
    return "\n".join(out)


def ask_lines(names, kit_dir=None):
    """The line that rides on the "Combat started" message when the set has no line for the fight's foes, with the
    guide's part on how to write them (kit_dir: the DM's folder; without it the line only names the part)."""
    who = ", ".join(names[:8]) if names else "this fight's foes"
    how = ""
    if kit_dir:
        try:
            with open(os.path.join(kit_dir, *PART_GUIDE.split("/")), encoding="utf-8") as f:
                how = f.read().strip()
        except OSError:
            how = ""
    return (f"[Blow lines, from the DM Helper: the set has no line for {who}. Put a [blow lines] block in your next "
            f"reply (how: {PART_GUIDE}{', below' if how else ''}), or their routine blows are told by their facts alone.]"
            + (f"\n{how}" if how else ""))


# ---------------------------------------------------------------- a reply's fight lines, in the order written
_MARK = r"[ \t]*[*_`]*[ \t]*>[ \t]*[*_`]*[ \t]*"
_KINDS = "Attack|Damage|Combat|Move|Cast|Channel|Pray"
ORDER = re.compile(rf"^{_MARK}({_KINDS})[ \t]*[*_`]*[ \t]*:[ \t]*(.*?)[ \t]*$", re.I | re.M)
WHISPER = re.compile(r"\[\s*whisper\b[^\]]*\].*?(?:\[\s*/\s*whisper\s*\]|\Z)", re.I | re.S)


def orders(text):
    """The reply's "> Move:", "> Attack:", "> Damage:", "> Combat:", "> Cast:", "> Channel:" and "> Pray:" lines (magic
    #93) in the order written, as [{k, line}]. A Move before the first of the others is left out: it runs with the
    reply's Do lines, as ever. [] when the reply has none but Moves. Lines inside a whisper block are not orders."""
    out, seen = [], False
    for m in ORDER.finditer(WHISPER.sub("", text or "")):
        k = m.group(1).lower()
        if k == "move" and not seen:
            continue
        if k != "move":
            seen = True
        body = re.sub(r"[*_`]+", "", m.group(2)).strip()
        out.append({"k": k, "line": f"> {m.group(1).capitalize()}: {body}"})
    return out if seen else []


PLAYED = re.compile(rf"^{_MARK}(?:{_KINDS}|Heal)[ \t]*[*_`]*[ \t]*:.*$", re.I | re.M)
PLAYED_ON = re.compile(rf"{PLAYED.pattern}|^{_MARK}Test\b[^:\n]*:[ \t*_`]*Attack\s+on\b.*$", re.I | re.M)


def fight_lines(text, fight):
    """(the reply's words, its lines that a fight is played by: orders()'s, "> Heal:" and, while one is on (fight), a PC's
    "> Test for ...: Attack on"). An answer kept for one player (bridge_whispers.py) keeps the words alone: the fight is the
    whole table's, a knife in the dark outside one is not."""
    lines = PLAYED_ON if fight else PLAYED
    return re.sub(r"\n{3,}", "\n\n", lines.sub("", text or "")).strip(), "\n".join(m.group(0).strip() for m in lines.finditer(text or ""))


def own_moves(order_list):
    """The Move lines among the orders (the fight engine plays them in their place), as their bodies, normalised."""
    return [_norm(o["line"].split(":", 1)[1]) for o in order_list if o["k"] == "move"]


def keep_do(lines, order_list):
    """A reply's Do, NPC and Move lines (do_lines.take) without the Moves the fight engine plays itself."""
    own = own_moves(order_list)
    kept = []
    for line in lines:
        m = ORDER.match(line)
        if m and m.group(1).lower() == "move":
            body = _norm(m.group(2))
            if body in own:
                own.remove(body)
                continue
        kept.append(line)
    return kept


# ---------------------------------------------------------------- the log
def log_line(path, rec):
    try:
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(dict({"at": time.strftime("%Y-%m-%d %H:%M:%S")}, **rec), ensure_ascii=False) + "\n")
    except OSError:
        pass
