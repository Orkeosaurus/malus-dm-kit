"""Papers: handouts the DM hands over, and who holds and has read each (issue #28, Build 1;
brief project-files/briefs/handouts.md, parts A to D).

A paper is one handout file, handouts/<id>.json (the sandbox's in sandbox/handouts/). The DM hands
it over with a line in its reply, never shown or spoken:
    > Handout for <PC>: <id>                that PC now holds the paper and reads it
    > Handout shown to <who>: <id>          they read it; the holder does not change
    > Handout gone: <id>, <how>             nobody holds it now (burned, taken by the watch, ...)
<who> is one PC, several ("Miri and Lambert", "Miri, Lambert"), or "everyone" (the PCs whose players are at
the table now). "for" with several names: the first holds it, the rest are shown it; "for everyone" is
"shown to everyone".

A file with no "for" (or an empty one) is PREPARED: nobody has it, and Foundry gets no journal for it until
a line hands it over. A file with "for" works as before: its names are readers, and it has a holder only
when the file says "holder".

Who holds and has read what lives in papers.json beside the files (written here, never by the DM): for each
paper its holder, "held" (it has had a holder), "gone" (how it left the party's hands) and its readers,
each with how they came to read it, a count "n" (the module opens the paper and posts the "You receive"
line again each time it goes up) and when (real time, in-world date, scene).

Build 2 (parts G to J): a player who holds a paper shows or gives it from its open journal (Show to..., Give
to...); the table's GM window carries it out with move() through POST /handout-move, and the DM hears of it in its
next digest with no turn of its own. The GM window also reports which readers' PCs cannot read a paper (Core
p. 142: the Read/Write talent and the paper's language), and note_unreadable() tells the DM once per paper and PC.

Slow mail (issue #183, brief project-files/briefs/slow-mail.md): a player writes a letter in a small form and it becomes a
paper in their PC's hands (letter_file, add_letter; letter-<pc>-<n>.json, its "letter" names the writer, to whom and
where); their Send button tells the DM once (ask_send). The DM Helper's mail (malus-narrator/mail.js) takes a paper
out of the party's hands as it sets out (mail_sent) and breaks the seal of one opened on the way (mail_opened).

Pure apart from the file: bridge.py calls take_lines on each piece of a reply, carry_out for each line,
serve to add the state to what GET /handouts gives the module, and status_text for handouts/status.md.
Test: test_handouts.py."""
import json
import os
import re
import threading
import time

STATE_FILE = "papers.json"
NOT_PAPERS = {"papers", "book-handouts"}          # json files beside the papers that are not papers
LINE = re.compile(r"^[ \t]*>?[ \t]*\**[ \t]*Handout[ \t]+(for|shown[ \t]+to|gone)\b[ \t]*\**[ \t]*(.*?)[ \t]*\**[ \t]*$\n?",
                  re.I | re.M)
EVERYONE = re.compile(r"^(?:everyone|everybody|all|the party|the table|all of them)$", re.I)
ALL_FOR = re.compile(r"^(?:all|everyone|party)$", re.I)
LOCK = threading.Lock()


def first(name):
    """ "Miri" of "Miri Starling" or "Miri Starling (Tutorial)"."""
    n = re.sub(r"\s*\(Tutorial\)\s*$", "", str(name or ""), flags=re.I).strip()
    return (n.split() or [""])[0]


def split_names(who):
    return [n.strip(" .`'\"*") for n in re.split(r",|&|\band\b", str(who or ""), flags=re.I) if n.strip(" .`'\"*")]


def clean_id(s):
    return str(s or "").strip().strip("`'\"* .,;:").removesuffix(".json").strip("`'\"* .,;:")


def take_lines(text):
    """Cut the handout lines out of a piece of a reply: (text left, [line]). A line is
    {op: "for" | "shown" | "gone", who: [names] | "everyone", id, how, text}; one it cannot read
    has "bad" (why), and is cut all the same (it is never shown)."""
    found = []

    def cut(m):
        op = re.sub(r"\s+", " ", m.group(1).lower())
        op = "shown" if op.startswith("shown") else op
        rest = m.group(2).strip()
        line = {"op": op, "text": m.group(0).strip(), "who": [], "id": "", "how": ""}
        if op == "gone":
            body = rest.lstrip(":").strip()
            hid, _, how = body.partition(",")
            line["id"], line["how"] = clean_id(hid), how.strip(" .")
        else:
            who, sep, hid = rest.rpartition(":")
            if not sep:
                line["bad"] = "it has no \": <id>\""
            else:
                line["id"] = clean_id(hid)
                names = split_names(who)
                line["who"] = "everyone" if len(names) == 1 and EVERYONE.match(names[0]) else names
                if not names:
                    line["bad"] = "it names nobody"
        if not line.get("bad") and not re.fullmatch(r"[\w-]+", line["id"] or ""):
            line["bad"] = "it names no paper"
        found.append(line)
        return ""

    out = LINE.sub(cut, text or "")
    if found:
        out = re.sub(r"\n{3,}", "\n\n", out).strip()
    return out, found


# ---------- the state file ----------
def load(folder):
    try:
        with open(os.path.join(folder, STATE_FILE), encoding="utf-8-sig") as f:
            data = json.load(f)
        return data if isinstance(data.get("papers"), dict) else {"papers": {}}
    except (OSError, ValueError, AttributeError):
        return {"papers": {}}


def save(folder, state):
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, STATE_FILE)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=1, ensure_ascii=False)
        f.write("\n")
    os.replace(tmp, path)


def for_names(h):
    """An old file's "for" names (not "all")."""
    return [str(n) for n in (h.get("for") or []) if str(n).strip() and not ALL_FOR.match(str(n).strip())]


def is_all(h):
    return any(ALL_FOR.match(str(n).strip()) for n in (h.get("for") or []))


def title_of(h, hid):
    return str((h or {}).get("title") or hid)


# ---------- carrying a line out ----------
def carry_out(state, line, files, pcs=None, present=None, where=None, allowed=None, other_ids=None, now=None):
    """Carry one line out on state (changed in place). files: {id: served file} of this mode's papers;
    pcs: the party's PC names (first names; None or empty: not known, names are taken as written);
    present: the PCs whose players are at the table now (for "everyone"); where: {date, scene} the GM
    window last reported; allowed: inside a whisper, the names the whisper is for; other_ids: the other
    mode's paper ids. Returns (ok, facts): facts are lines for the DM's next digest."""
    hid = line.get("id") or ""
    shown = f"\"{line.get('text', '')}\""
    if line.get("bad"):
        return False, [f"- Handout line not carried out: {shown}: {line['bad']}."]
    h = files.get(hid)
    if h is None:
        if hid in (other_ids or ()):
            return False, [f"- Handout line not carried out: \"{hid}\" is a paper of the other table (the sandbox "
                           f"and the campaign keep their own)."]
        prepared = sorted(k for k, f in files.items() if f.get("prepared"))
        return False, [f"- Handout line not carried out: no paper \"{hid}\""
                       + (f" (prepared: {', '.join(prepared)})." if prepared else " (no paper is prepared).")]
    if h.get("error"):
        return False, [f"- Handout line not carried out: the file \"{hid}\" has a problem: {h['error']}"]
    if line["op"] != "gone" and not (h.get("text") or h.get("src") or h.get("image") or h.get("map") or ledger_rows(h)):
        return False, [f"- Handout line not carried out: \"{hid}\" has no \"text\", picture or \"map\" yet."]

    known = {first(p).lower(): first(p) for p in (pcs or []) if first(p)}

    def pc(n):
        f = first(n)
        if not known:
            return f[:1].upper() + f[1:] if f else None
        return known.get(f.lower())

    title = title_of(h, hid)
    stamp = {"at": time.strftime("%Y-%m-%d %H:%M", time.localtime(now or time.time()))}
    for k in ("date", "scene"):
        if (where or {}).get(k):
            stamp[k] = str(where[k])
    facts = []

    if line["op"] == "gone":
        p = state["papers"].get(hid) or {}
        if not p.get("readers") and not for_names(h) and not h.get("holder") and not is_all(h) and not h.get("pinned"):
            return False, [f"- Handout line not carried out: nobody has \"{title}\" yet (it is still prepared)."]
        if allowed is not None:                      # a whisper takes a paper only from someone it is for
            ok = {first(a).lower() for a in allowed} | {a.lower() for a in allowed}
            who = [first(x) for x in ([p.get("holder") or h.get("holder")] + list(p.get("readers") or {}) + for_names(h)) if x]
            if not any(w.lower() in ok for w in who):
                return False, [f"- Handout line not carried out: {shown}: \"{title}\" is not with anyone its whisper is for."]
        p = state["papers"].setdefault(hid, {"holder": h.get("holder"), "held": False, "gone": None, "readers": {}})
        was = p.get("holder")
        p["holder"], p["held"], p["gone"] = None, True, line.get("how") or "gone"
        p.setdefault("log", []).append({**stamp, "what": f"gone: {p['gone']}" + (f" (was in {was}'s hands)" if was else "")})
        del p["log"][:-30]
        return True, facts

    if line["who"] == "everyone":
        names = sorted({first(n) for n in (present or []) if first(n)})
        if not names:
            return False, [f"- Handout line not carried out: {shown}: no player is at the table now."]
        op, holder = "shown", None
        if line["op"] == "for":
            facts.append(f"- \"{title}\" was shown to everyone ({', '.join(names)}); nobody holds it.")
    else:
        names, wrong = [], []
        for n in line["who"]:
            (names.append(pc(n)) if pc(n) else wrong.append(n))
        if wrong:
            return False, [f"- Handout line not carried out: {shown}: " + " and ".join(f"\"{w}\"" for w in wrong)
                           + (" is" if len(wrong) == 1 else " are") + " no PC of this party"
                           + (f" ({', '.join(sorted(known.values()))})." if known else ".")]
        names = list(dict.fromkeys(names))
        op = line["op"]
        holder = names[0] if op == "for" else None
        if op == "for" and len(names) > 1:
            facts.append(f"- \"{title}\": {names[0]} holds it; {', '.join(names[1:])} "
                         f"{'was' if len(names) == 2 else 'were'} shown it.")
    if allowed is not None:
        ok = {first(a).lower() for a in allowed} | {a.lower() for a in allowed}
        outside = [n for n in names if n.lower() not in ok]
        if outside:
            return False, [f"- Handout line not carried out: {shown} names {', '.join(outside)}, who "
                           f"{'is' if len(outside) == 1 else 'are'} not in its whisper."]

    p = state["papers"].setdefault(hid, {"holder": h.get("holder"), "held": bool(h.get("holder")), "gone": None,
                                          "readers": {}})
    if holder:
        was = p.get("holder")
        if was and was != holder:
            facts.append(f"- \"{title}\" was in {was}'s hands; now {holder} holds it.")
        p["holder"], p["held"], p["gone"] = holder, True, None
    for n in names:
        r = p["readers"].setdefault(n, {"n": 0})
        r["n"] = int(r.get("n") or 0) + 1
        r["t"] = round(now or time.time(), 3)        # the module opens it again when this changes
        r["how"] = "handed by the DM" if n == holder else "shown by the DM"
        r.update(stamp)
    p.setdefault("log", []).append({**stamp, "what": (f"in {holder}'s hands" if holder else "shown")
                                    + (f"; read by {', '.join(names)}")})
    del p["log"][:-30]
    return True, facts


# ---------- players show and give (Build 2, part I) ----------
def move(state, hid, op, by, to, files, pcs=None, player=None, where=None, now=None):
    """A player's Show to... or Give to... on a paper their PC holds, carried out on state (changed in place).
    op: "show" | "give"; by: the PC who holds it; to: the PC (or PCs) shown or given it; files: {id: served file};
    pcs: the party's PC names (None or empty: taken as written); player: the login that pressed it, for the DM's
    line. Returns (ok, why_or_facts): when ok, the facts for the DM's next digest; when not, the reason for the
    player's window."""
    if op not in ("show", "give"):
        return False, f"no such move \"{op}\""
    h = files.get(hid)
    if h is None or h.get("error"):
        return False, "that paper is not there any more"
    title = title_of(h, hid)
    p = state["papers"].get(hid)
    holder = (p or {}).get("holder") if p else h.get("holder")
    if not holder or first(holder).lower() != first(by).lower():
        return False, f"{first(by) or 'that character'} does not hold \"{title}\" now"
    known = {first(n).lower(): first(n) for n in (pcs or []) if first(n)}
    names = []
    for n in ([to] if isinstance(to, str) else list(to or [])):
        f = first(n)
        name = known.get(f.lower()) if known else (f[:1].upper() + f[1:] if f else None)
        if not name:
            return False, f"\"{n}\" is no PC of this party"
        if name.lower() == first(holder).lower():
            return False, "they hold it already"
        names.append(name)
    names = list(dict.fromkeys(names))
    if not names:
        return False, "it names nobody"
    if op == "give" and len(names) > 1:
        return False, "a paper is given to one PC"
    if p is None:
        p = state["papers"].setdefault(hid, {"holder": holder, "held": True, "gone": None, "readers": {}})
    stamp = {"at": time.strftime("%Y-%m-%d %H:%M", time.localtime(now or time.time()))}
    for k in ("date", "scene"):
        if (where or {}).get(k):
            stamp[k] = str(where[k])
    by_name = first(holder)
    how = ("given by " if op == "give" else "shown by ") + by_name
    for n in names:
        r = p["readers"].setdefault(n, {"n": 0})
        r["n"] = int(r.get("n") or 0) + 1
        r["t"] = round(now or time.time(), 3)
        r["how"] = how
        r.update(stamp)
    p["readers"].setdefault(by_name, {"n": 0, "t": 0, "how": "held it"})
    who = f"{by_name} ({player})" if player else by_name
    if op == "give":
        p["holder"], p["held"], p["gone"] = names[0], True, None
        fact = f"- {who} gave \"{title}\" to {names[0]}, who holds it now (no turn was taken for it)."
    else:
        fact = f"- {who} showed \"{title}\" to {', '.join(names)} (no turn was taken for it)."
    p.setdefault("log", []).append({**stamp, "what": f"{how} to {', '.join(names)}"})
    del p["log"][:-30]
    return True, [fact]


def note_unreadable(state, hid, pcs, title, language):
    """The GM window found readers whose PCs cannot read a paper (Build 2, part G): the DM is told once per paper
    and PC. pcs: their names. Returns the facts (empty when all were told before). Changes state in place."""
    p = state["papers"].setdefault(hid, {"holder": None, "held": False, "gone": None, "readers": {}})
    told = p.setdefault("cannotRead", [])
    new = [first(n) for n in pcs if first(n) and first(n) not in told]
    new = list(dict.fromkeys(new))
    if not new:
        return []
    told.extend(new)
    lang = f" ({language})" if language else ""
    return [f"- \"{title}\"{lang}: {' and '.join(new)} cannot read it."]


# ---------- slow mail (#183): a player's own letter, and a paper that travels ----------
LETTER_MAX = 3000
NAME_MAX = 60


def _name(s):
    """A name a player typed (to whom, where, who wrote it down), fit for a title, a fact and a Do line's JSON."""
    return re.sub(r"\s+", " ", re.sub(r"[\x00-\x1f<>&\"`{}\[\]\\]", " ", str(s or ""))).strip(" .,;:")[:NAME_MAX].strip()


def letter_file(pc, to, at, text, penned=None, language=None):
    """A player's letter as a paper file: (file, None) or (None, why not, for their window). The words stay the player's
    own; only what Foundry would run as a link or a roll is broken up. penned: who wrote it down for a PC who cannot."""
    to, at, penned = _name(to), _name(at), _name(penned)
    words = re.sub(r"[\x00-\x08\x0b-\x1f]", "", str(text or "").replace("\r\n", "\n").replace("\r", "\n")).strip()
    if not to:
        return None, "say to whom it goes"
    if not at:
        return None, "say where they are"
    if not words:
        return None, "it has no words yet"
    if len(words) > LETTER_MAX:
        return None, f"it is {len(words)} characters long; a letter holds {LETTER_MAX}"
    words = re.sub(r"@(\w+)\[", r"@\1 [", re.sub(r"\[(?=\[)", "[ ", words))
    out = {"title": f"Letter to {to}", "style": "letter", "text": words,
           "letter": {"by": first(pc), "to": to, "at": at, **({"penned": penned} if penned else {})}}
    if _name(language):
        out["language"] = _name(language)
    return out, None


def letter_id(pc, taken):
    """The next free id of a PC's letters: letter-miri-1, letter-miri-2, ... taken: every id there is or was."""
    who = re.sub(r"[^a-z0-9]+", "-", first(pc).lower()).strip("-") or "pc"
    nums = [int(m.group(1)) for m in (re.fullmatch(rf"letter-{re.escape(who)}-(\d+)", str(t)) for t in taken) if m]
    return f"letter-{who}-{max(nums, default=0) + 1}"


def _stamp(where, now):
    out = {"at": time.strftime("%Y-%m-%d %H:%M", time.localtime(now or time.time()))}
    out.update({k: str(where[k]) for k in ("date", "scene") if (where or {}).get(k)})
    return out


def _wrote_down(letter, pc):
    who = (letter or {}).get("penned")
    return f" {pc} cannot write: the player says {who} set it down, so {who} knows the words (yours to allow)." if who else ""


def add_letter(state, hid, h, pc, player=None, where=None, now=None):
    """A player's new letter (letter_file's) is in its writer's hands and read by them, and opens nowhere by itself ("self").
    Changes state in place; returns the facts for the DM's next digest."""
    name, stamp = first(pc), _stamp(where, now)
    state["papers"][hid] = {"holder": name, "held": True, "gone": None, "log": [{**stamp, "what": f"written by {name}"}],
                            "readers": {name: {"n": 1, "t": 0, "how": "wrote it", "self": True, **stamp}}}
    who, to = f"{name} ({player})" if player else name, h["letter"]
    return [f"- {who} wrote \"{title_of(h, hid)}\" (paper {hid}) to {to['to']} in {to['at']}; they hold it, not sent yet "
            f"(no turn was taken for it).{_wrote_down(to, name)}"]


def ask_send(state, hid, by, files, player=None, now=None):
    """A player's Send on a letter their PC holds: (True, facts for the DM) or (False, why). The DM is told once, and nothing
    travels until the DM's own mail line."""
    h = files.get(hid)
    if h is None or h.get("error") or not isinstance(h.get("letter"), dict):
        return False, "that letter is not there any more"
    p = state["papers"].get(hid) or {}
    name = first(by)
    if not p.get("holder") or first(p["holder"]).lower() != name.lower():
        return False, f"{name or 'that character'} does not hold \"{title_of(h, hid)}\" now"
    if p.get("asked"):
        return False, "the DM has been told already"
    p["asked"] = round(now or time.time(), 3)
    to = h["letter"]
    line = json.dumps({"op": "send", "paper": hid, "to": to.get("to", ""), "at": to.get("at", ""), "by": "post"}, ensure_ascii=False)
    who = f"{name} ({player})" if player else name
    return True, [f"- {who} wants to send \"{title_of(h, hid)}\" to {to.get('to')} in {to.get('at')} (they pressed Send; no turn was taken for "
                  f"it). It is still in their hands: settle in play how it goes and what that costs, then "
                  f"> Do: DM Helper mail {line}{_wrote_down(to, first(to.get('by')))}"]


def mail_look(state, hid, files):
    """What the DM Helper's mail must know of a paper: {ok, title, text, by, holder, gone, prepared, pinned} or {ok: False, why}."""
    h = files.get(hid)
    if h is None:
        prepared = sorted(k for k, f in files.items() if f.get("prepared"))
        return {"ok": False, "why": f"there is no paper \"{hid}\"" + (f" (prepared: {', '.join(prepared)})" if prepared else "")}
    if h.get("error"):
        return {"ok": False, "why": f"the file \"{hid}\" has a problem: {h['error']}"}
    return {"ok": True, "title": title_of(h, hid), "text": str(h.get("text") or ""), "by": (h.get("letter") or {}).get("by"),
            "holder": h.get("holder"), "gone": h.get("gone"), "prepared": bool(h.get("prepared")), "pinned": bool(h.get("pinned"))}


def mail_sent(state, hid, to, at, files, where=None, now=None):
    """The DM sent a paper: one the party held leaves their hands, and its readers see "sent to X in Y" on it. A prepared
    one (an NPC's) stays prepared, so nothing of it is in Foundry while it travels, and one the party sent before says
    nothing new (its readers would learn it is coming back). Changes state in place."""
    h = files.get(hid) or {}
    if h.get("prepared") or h.get("gone"):
        return
    p = state["papers"].setdefault(hid, {"holder": h.get("holder"), "held": True, "gone": None, "readers": {}})
    p["holder"], p["held"], p["gone"] = None, True, f"sent to {_name(to)} in {_name(at)}"
    p.setdefault("log", []).append({**_stamp(where, now), "what": f"gone: {p['gone']}"})
    del p["log"][:-30]


def mail_opened(state, hid, files):
    """Someone opened a travelling paper: its seal is broken when it comes. Only on a paper nobody has read yet: a player's own
    copy never says so (they have not heard of it). Changes state in place; returns whether the paper will show it."""
    if not (files.get(hid) or {}).get("prepared"):
        return False
    state["papers"].setdefault(hid, {"holder": None, "held": False, "gone": None, "readers": {}})["broken"] = True
    return True


# ---------- Build 3, part M: a pinned paper read by whoever opens it ----------
def read_pinned(state, hid, pc, files, player=None, where=None, now=None):
    """A player opened a paper pinned on a map: their PC is now a reader (it opened on their own screen, so nothing
    pops up: t 0, "self"). The DM is told once, the first time that PC reads it. Changes state in place; returns
    the facts. A paper that is no longer pinned (someone holds it, or it is gone) changes nothing."""
    h = files.get(hid)
    name = first(pc)
    if not h or h.get("error") or not h.get("pinned") or not name:
        return []
    p = state["papers"].setdefault(hid, {"holder": None, "held": False, "gone": None, "readers": {}})
    if any(first(k).lower() == name.lower() for k in p["readers"]):
        return []
    stamp = {"at": time.strftime("%Y-%m-%d %H:%M", time.localtime(now or time.time()))}
    for k in ("date", "scene"):
        if (where or {}).get(k):
            stamp[k] = str(where[k])
    scene = (h.get("pin") or {}).get("scene") or "a map"
    p["readers"][name] = {"n": 1, "t": 0, "how": f"read it where it was pinned on \"{scene}\"", "self": True, **stamp}
    p.setdefault("log", []).append({**stamp, "what": f"read by {name} where it was pinned"})
    del p["log"][:-30]
    who = f"{name} ({player})" if player else name
    return [f"- {who} read \"{title_of(h, hid)}\" (pinned on \"{scene}\")."]


# ---------- Build 3: what a file may say about its look, its map and its pin ----------
STYLES = {"letter", "chronicle", "broadsheet", "note", "bill", "ledger", "page"}
HANDS = {"neat", "rough"}
SEALS = {"red", "black", "green"}
LOOKS = {"sketch", "plain"}


def _place(x):
    return (isinstance(x, str) and x.strip()) or (isinstance(x, list) and len(x) == 2
                                                  and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in x))


def ledger_rows(h):
    """A ledger's rows, when it is a ledger with any (a ledger may have rows and no text)."""
    rows = h.get("rows")
    return rows if str(h.get("style") or "").strip().lower() == "ledger" and isinstance(rows, list) and rows else []


def file_problem(h):
    """What is wrong with a paper file's style, hand, seal, rows, map or pin, in a few words, or None."""
    style = str(h.get("style") or "letter").strip().lower()
    if style not in STYLES:
        return f"\"style\" must be one of {', '.join(sorted(STYLES))}"
    if h.get("hand") is not None and str(h["hand"]).strip().lower() not in HANDS:
        return "\"hand\" must be \"neat\" or \"rough\""
    seal = h.get("seal")
    if seal is not None and not (str(seal).strip().lower() in SEALS or re.match(r"^(icons|systems|modules|worlds)/\S+\.(svg|webp|png)$", str(seal).strip(), re.I)):
        return "\"seal\" must be red, black, green or a Foundry icon path (icons/svg/skull.svg)"
    rows = h.get("rows")
    if rows is not None and not (isinstance(rows, list) and all(isinstance(r, list) and r for r in rows)):
        return "\"rows\" must be a list of rows, each a list of cells: [[\"12 bolts of cloth\", \"4 GC\"]]"
    m = h.get("map")
    if m is not None:
        if not isinstance(m, dict) or not str(m.get("of") or "").strip():
            return "\"map\" needs \"of\": a travel map's name or id"
        if m.get("around") is not None and not _place(m["around"]):
            return "\"map.around\" must be a place name or [x, y] per cent"
        if m.get("miles") is not None and not (isinstance(m["miles"], (int, float)) and 0 < m["miles"] <= 2000):
            return "\"map.miles\" must be a number of miles above 0"
        if m.get("look") is not None and str(m["look"]).strip().lower() not in LOOKS:
            return "\"map.look\" must be \"sketch\" or \"plain\""
        for k in m.get("marks") or []:
            if not isinstance(k, dict) or not _place(k.get("at")):
                return "each of \"map.marks\" needs \"at\": a place name or [x, y] per cent"
    pin = h.get("pin")
    if pin is not None:
        if not isinstance(pin, dict) or not str(pin.get("scene") or "").strip():
            return "\"pin\" needs \"scene\": the scene's name"
        if not _place(pin.get("at")):
            return "\"pin.at\" must be a spot or way in from the Scene Maker's where, or [x, y] yards"
    return None


# ---------- what the module is served ----------
def serve(h, state):
    """One served file with its paper state: prepared, holder, held, gone, readers [{pc, n, t, how}]
    (t: when it last went up to them; 0 for an old file's "for").
    An old file's "for" names are readers with n 0 (the module shows them as it always has)."""
    if h.get("error"):
        return h
    p = (state.get("papers") or {}).get(h.get("id")) or {}
    readers = [{"pc": k, "n": int(v.get("n") or 0), "t": v.get("t") or 0, "how": v.get("how", ""),
                **({"self": True} if v.get("self") else {})} for k, v in (p.get("readers") or {}).items()]
    have = {first(r["pc"]).lower() for r in readers}
    for n in for_names(h) + ([str(h["holder"])] if h.get("holder") and not p else []):
        if first(n).lower() not in have:
            readers.append({"pc": n, "n": 0, "t": 0, "how": "the file's \"for\""})
            have.add(first(n).lower())
    out = dict(h)
    holder = p.get("holder") if p else (str(h["holder"]) if h.get("holder") else None)
    held = bool(p.get("held") or holder)
    pinned = isinstance(h.get("pin"), dict) and not held     # out in the world until someone holds it (Build 3, part M)
    # a pinned paper that went before anyone read it is not prepared again: it was out (the module takes its pin down)
    out.update(readers=readers, holder=holder, held=held, gone=p.get("gone"), pinned=pinned,
               prepared=not readers and not is_all(h) and not isinstance(h.get("pin"), dict), cannotRead=list(p.get("cannotRead") or []),
               asked=bool(p.get("asked")), broken=bool(p.get("broken")))
    return out


# ---------- handouts/status.md ----------
def status_text(files, journal=None, updated=None):
    """The DM's readable copy: one line per paper. files: served papers (serve's output, local ids);
    journal: {id: what the GM window said of its journal}."""
    lines = []
    for h in sorted(files, key=lambda x: x.get("id", "")):
        hid = h.get("id", "")
        if h.get("error"):
            lines.append(f"- **{hid}**: the file has a problem: {h['error']}")
            continue
        t = f"- **{hid}** \"{title_of(h, hid)}\": "
        if h.get("prepared"):
            lines.append(t + "prepared; nobody has it yet (hand it over with a line).")
            continue
        parts = []
        if is_all(h):
            parts.append("for everyone")
        if h.get("pinned"):
            parts.append(f"pinned on \"{(h.get('pin') or {}).get('scene', '?')}\" for anyone to find")
        if h.get("holder"):
            parts.append(f"in {h['holder']}'s hands")
        elif h.get("gone"):
            parts.append(f"no longer in the party's hands: {h['gone']}")
        if h.get("readers"):
            parts.append("read by " + ", ".join(f"{r['pc']} ({r['how']})" for r in h["readers"]))
        if h.get("cannotRead"):
            parts.append("cannot read it: " + ", ".join(h["cannotRead"]))
        if isinstance(h.get("notes"), dict) and h["notes"]:
            parts.append("a note for " + ", ".join(str(k) for k in h["notes"]))
        j = (journal or {}).get(hid)
        if j:
            parts.append(str(j).rstrip("."))
        lines.append(t + "; ".join(parts) + ".")
    have = {h.get("id") for h in files}
    for hid, j in sorted((journal or {}).items()):     # a journal whose file is gone: what the GM window says of it
        if hid not in have:
            lines.append(f"- **{hid}**: {j}")
    return ("# Handout status (written by the panel; don't edit)\n\n"
            + (f"Updated {updated}\n\n" if updated else "") + "\n".join(lines) + ("\n" if lines else ""))
