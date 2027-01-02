"""The Rule Zero check on the DM's words (2026-12-23, brief project-files/briefs/rule-zero-check.md, issue #127).

The DM never speaks, acts, moves, thinks or chooses for a player character. A warm Haiku (gate.Gate, usage kind
"rulezero", instructions dm-kit/hand/rule-zero.md) reads a reply before the table does and names the sentences that do.
Code picks what it may be asked about, and code does the cutting:
  pieces()   the reply cut into sentences; the ones that could hold a slip are numbered ("offered"). Never offered: a
             "> " line, an NPC's tagged speech, a question to the table, a sentence with no PC, no "you" and no he, she
             or they (his, her, them), unless it comes right after an offered one and could be what follows from it
  given()    what the players gave: their lines, their rolls, code's fight results, their own hands on the map. A
             player's whisper to the DM counts too, and so do hidden dice: the check can only take words out of a
             reply, so nothing it reads can reach the table through it
  questions() the parts of those sentences that do something, numbered: what the check has to say of each
  prompt()   the characters, what was given, the end of the last reply, the reply with its numbers, the questions; all data
  answer()   a row for each: "<number> | <who does it> | <what it is>": other, asks, is, gets, given: <by whom>, unsure, or
             slip: <kind>
  agreed()   what enough readers found; confirmed() what enough second looks at those findings say to cut
  Facts      what the lines before a reply gave, for what code settles by itself: known() is no slip whatever a reader says,
             certain() is one without a second look
  filed_lines()  a file of the old records (sessions the log no longer holds, scenes, cards). What they say of a PC may be told
             again in the past tense (Facts.retold(), Past); they give nobody a deed of now
  without()  the sentence when the clauses that hold a slip are taken out
  check()    the whole read of one reply. together() makes its ask() out of several warm processes
  Crew       those processes, all of the check's own, as the bridge keeps them; config(), mode_of(): its switches
  hand()     what a player did with their own hands (an event of watch.py), as one of the lines given() reads; entries()
             puts those, what was typed to the DM alone and table chat that no turn answered into the conversation
  told_line(), again_block()   what the DM hears of a cut
  record()   one read as a line of the check's log; records(), tally(): the log read back

What the trials of 2026-12-23 taught. Each reply is read in a conversation of its own: in one long one the check copies
the style of its own earlier answers. It must say of every part what it is: with "nobody" or "OK" as an answer it took
that way out nearly every time, and asked for a sentence's verbs it left out the second. It only points, code cuts: asked
for the sentence without the slip, it copied the sentence with it. Code only ever takes whole clauses out, so what is left
is the sentence's own words in their own order. Anything else in an answer is dropped and counted. No answer in time, or
an answer that would cut more than half of the reply without naming a PC: the reply stays as written. What counts as a
slip is written in rule-zero.md and rule-zero-again.md; code settles only what it can see for itself (Facts).

The bridge's part is bridge_rule_zero.py. tests\\run_rule_zero_cases.py tries the check on cases and on recorded practice
nights. Pure: test_rule_zero.py runs with no Claude.
"""
import collections
import difflib
import json
import os
import re
import threading
import time
from concurrent import futures

import beats as BT
import fight_desk as FD
import gate as G
import table_hand as TH
import watch as W

HERE = os.path.dirname(os.path.abspath(__file__))
TEXT_PATH = os.path.join(os.path.dirname(HERE), "hand", "rule-zero.md")
AGAIN_PATH = os.path.join(os.path.dirname(HERE), "hand", "rule-zero-again.md")          # the second look's
JOB = G.Job("rulezero", "rule-zero-system.md", "This is a start-up check, not a reply. Answer exactly: OK",
            "replies go out as written until the count falls", False, 1)    # (its answers hold story: not in usage.jsonl)
AGAIN = JOB._replace(system_file="rule-zero-again-system.md")
SECONDS = 2.5                    # an answer later than this: the reply goes out as written
FIRST = 1.6                      # with a second look, the first may take this long and the second has the rest
READERS, NEED = 3, 2             # the first look: how many read it at once, and how many of them must find a slip
LOOKS, CUTS = 3, 2               # the second look at what they found, and how many of these must say to cut
MODES = ("off", "watch", "cut")  # watch: read beside the reply and logged, nothing changed
DEFAULTS = TH.DEFAULTS["rule_zero"]      # (hand-config.json "rule_zero"), written once
PER_HOUR = DEFAULTS["per_hour"]
WAITS = 30                       # a read nobody waits for may wait this long for the one before it
IDLE_SECONDS = 600               # the processes are let go when nothing was read for this long; a turn wakes them
BLOW_LINES_SECONDS = 10          # a fight's set of blow lines is read in the background: it holds nothing up
HAND_SECONDS, HANDS = 600, 120   # how long, and how many of, the players' own hands and code's lines are kept
KINDS = ("says", "moves", "acts", "chooses", "feels", "has", "before the roll")
GIVEN_MAX, GIVEN_CHARS, LINE_CHARS = 12, 2400, 300       # (each PC's last two lines and last hand go in past them)
NOTES_MAX, NOTE_CHARS = 4, 400   # lines of the game's record for the second look
CODE_MAX = 6                     # and the newest of the lines code told the DM of a PC
CATCH_UP = "a catch-up for a player who joined"          # it tells what happened before, which the check has not seen
NOTHING = "nothing to read"
LAST_CHARS = 400


def system_text(path=TEXT_PATH):
    with open(path, encoding="utf-8") as f:
        return f.read().strip()


def config(c):
    """The check's switches in hand-config.json ("rule_zero"), a broken value at its default. The whole table hand
    switched off switches it off too."""
    given_c = c.get("rule_zero") if isinstance(c, dict) and isinstance(c.get("rule_zero"), dict) else {}
    out = dict(DEFAULTS)
    for m in ("tutorial", "campaign"):
        if str(given_c.get(m, "")).lower() in MODES:
            out[m] = str(given_c[m]).lower()
        if not c.get("on", True):
            out[m] = "off"
    for k, low, high in (("seconds", 0.01, 10.0), ("per_hour", 1, 10000)):
        v = given_c.get(k)
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            out[k] = type(DEFAULTS[k])(min(high, max(low, v)))
    return out


def mode_of(c, mode):
    return config(c)["tutorial" if mode == "tutorial" else "campaign"]


# ---------- the player characters ----------
def _bare(name):
    return re.sub(r"\s*\([^)]*\)\s*$", "", str(name or "")).strip()


GROUP = ("party", "group", "companions")         # "the party leaves the yard" moves every PC
SMALL = {"the", "of", "and", "a", "an", "von", "van", "der", "den"}


def _names(party):
    return {w for p in party for w in re.findall(r"[^\W\d_][\w'’-]*", _bare(p.get("name"))) if w.lower() not in SMALL}


def _either(words):
    return "|".join(re.escape(w) for w in sorted(words, key=len, reverse=True))


def _name_re(names):
    return re.compile(rf"(?<!\w)(?:{_either(names)})(?!\w)") if names else None


def _nick_re(nicks):
    return re.compile(rf"(?<!\w)(?:the|that|this|our|your)\s+(?:[\w'’-]+\s+){{0,2}}(?:{_either(nicks)})(?!\w)(?!\s+of\b)",
                      re.I) if nicks else None


def _named(party):
    """What finds a PC in a sentence: its name, "you", or "the" with its species or career, or with a word for them all
    ("the dwarf", "the wizard's student", "the party"; not "the wood creaks" for a Wood Elf, nor "a group of goblins")."""
    names, nicks = _names(party), set(GROUP)
    for p in party:
        for k in ("species", "career"):
            nicks |= {w.lower() for w in re.findall(r"[^\W\d_]{3,}", str(p.get(k) or ""))[-1:]}
    name, nick = _name_re(names), _nick_re(nicks)
    return lambda s: min((m.start() for m in (name and name.search(s), YOU.search(s), nick.search(s)) if m), default=None)


YOU = re.compile(r"(?<!\w)(?:you|your|yours|yourself|yourselves)(?!\w)", re.I)
THEY = re.compile(r"(?<!\w)(?:he|she|they|him|her|hers|his|them|their|theirs|himself|herself|themselves)(?!\w)", re.I)
TEST = re.compile(r"^[ \t]*>\s*((?:Test|Roll)\b.*)$", re.I | re.M)       # the reply calls a die


# ---------- the reply, cut into sentences ----------
END = re.compile(r"[.!?…]+[\"”’')\]*_]*(?=\s+[\"“‘'(\[*_]*[^\W_a-z])")
SHORT = re.compile(r"(?:\b(?:Mr|Mrs|Ms|Dr|St|vs|pp?|etc)|\b[A-Z]|\be\.g|\bi\.e)\.$")


def _sentences(s):
    """(start, end) of each sentence of one line. A quotation is never cut in two."""
    straight = s.count('"') % 2 == 0             # an unclosed quotation mark: read as if there were none
    out, at = [], 0
    for m in END.finditer(s):
        head = s[at:m.end()]
        if SHORT.search(s[at:m.end()]) or head.count("“") > head.count("”") or (straight and head.count('"') % 2):
            continue
        out.append((at, m.end()))
        at = m.end()
    out.append((at, len(s)))
    spans = []
    for a, b in out:
        while a < b and s[a].isspace():
            a += 1
        while b > a and s[b - 1].isspace():
            b -= 1
        if b > a:
            spans.append((a, b))
    return spans


class Piece:
    """One sentence of the reply's story: text[a:b]. n: its number when it is offered; pc: where in it a PC is first
    named, by name, by "you" or by a nickname, or None; para: its paragraph; of: the sentence before it, when it is
    offered only because it comes right after one that could hold a slip ("The strap is just out of reach."). told:
    _told_to(). left, kind: the cut."""
    __slots__ = ("a", "b", "text", "n", "pc", "para", "of", "told", "left", "kind")

    def __init__(self, a, b, text, para):
        self.a, self.b, self.text, self.para = a, b, text, para
        self.n, self.pc, self.of, self.told, self.left, self.kind = None, None, None, 0, None, None


def _paragraphs(text):
    at = 0
    for m in re.finditer(r"\n[ \t]*\n\s*", text):
        yield at, m.start()
        at = m.end()
    yield at, len(text)


def _stretches(text):
    """(paragraph, start, end) of each stretch of story: a paragraph, or what of it stands between its "> " lines, tables
    and headings."""
    for k, (p0, p1) in enumerate(_paragraphs(text)):
        at, start = p0, None
        for line in text[p0:p1].split("\n"):
            if line.lstrip()[:1] in (">", "|", "#"):
                if start is not None:
                    yield k, start, at - 1
                start = None
            elif start is None:
                start = at
            at += len(line) + 1
        if start is not None:
            yield k, start, p1


def _tags(text):
    """(start, end, name) of each tagged speech. It ends at its closing mark, at the next tag or at the end of its own
    stretch of story, so a quotation that was never closed takes nothing else with it."""
    out = []
    for _, a, b in _stretches(text):
        m = BT.TAG.search(text, a, b)
        while m:
            after = BT.TAG.search(text, m.start() + 1, b)
            end = min(m.end(), after.start()) if after else m.end()
            out.append((m.start(), end, m.group(1)))
            m = BT.TAG.search(text, end, b)
    return out


ASKED = re.compile(r"\?[\"”’')\]*_]*$")
QUOTED = re.compile(r"[\"“][^\"“”]*[\"”]")


def _asks(s, named):
    """A question to the table. One in quotation marks that a PC may be asking ('Marten growls, "Who are you?"') is not."""
    if not ASKED.search(s):
        return False
    told = QUOTED.sub("", s)
    return "?" in told or not re.search(r"\w", told) or not (named(told) is not None or THEY.search(told))


TABLE = re.compile(r"(?i:\b(?:tokens?|sheet|roll)\b(?! of\b)|\bSLs?\b|"
                   r"\b(?:chat|combat|journal|skills?|items?|actors?) tab\b|\btell (?:me|us)\b|\bplayer (?:is|isn)|"
                   r"\bsay (?:what|where|how|which|who|yes|no)\b)|\bI(?:'m|'ll|'ve|'d)?\b")
MAY_BE = re.compile(r"^\W*(?:if|waiting (?:on|for)|(?:on )?(?:a|the) (?:pass|fail|success|failure|hit|miss|"
                    r"(?:good|better|poor|bad|worse|passed|failed) (?:one|roll|result|test)))\b", re.I)


def _spoken_to(party):
    """What finds a sentence that opens on a player's own name ("Kim, it is Ysolde's turn", "Kim and Lee, the gate is shut")
    or on a PC's with a colon ("Ysolde, Marten: here they come"). The game master talks to the player there, about where the
    character is and what comes next."""
    pcs = _names(party)
    who = {str(p["player"]).strip() for p in party if str(p.get("player") or "").strip()}
    who = {w for w in who if w.lower() not in {n.lower() for n in pcs}}
    ways = [rf"(?:{_either(w)})(?:(?:,| and) (?:{_either(w)}))*{end}" for w, end in ((who, "[,:]"), (pcs, ":")) if w]
    return re.compile(rf"\W*(?:{'|'.join(ways)})") if ways else None


XP = re.compile(r"\bXP\b|\bexperience\b", re.I)


def _award_line(text, party):
    """What finds a line that gives a PC its XP ("- **Ysolde, +80.** She heard them first and held the stair."), or None in
    a reply that speaks of none. Its reason sums up play that is over: no word of it gives the PC a new deed."""
    pcs = _either(_names(party))
    return re.compile(rf"\W*(?:{pcs})(?!\w)\W*(?:(?:gets|earns|has|takes)\W+)?(?:\+\s?\d+\b|\d+\s*XP\b)", re.I) \
        if pcs and XP.search(text) else None


HE_OR_YOU = re.compile(r"(?:you|he|she|they)\b", re.I)
IT_IS = re.compile(r"(?:it|that|there|you|he|she|they)(?:['’](?:s|re)| is| are|(?: has| have|['’]ve)"
                   r"(?= (?:the|an?|his|her|their|your|only|still|no|two|three)\b))", re.I)


def _told_to(s, party):
    """Where the part ends that tells a PC's player how things stand, the PC's name in front ("Marten, the gate is still
    shut, and ...": after "shut"), or 0. "Marten, you walk in", "Marten, his axe up, runs" and "Marten, Ysolde and Brakka
    wait" tell of the characters."""
    pcs = _either(_names(party))
    m = re.match(rf"\W*(?:{pcs})(?:(?:,| and) (?:{pcs}))*,\s+(?!(?:{pcs})(?!\w))", s) if pcs else None
    if not m:
        return 0
    _, a, b = _clauses(_body(s[m.end():]))[0]
    said = s[m.end() + a:m.end() + b]
    stands = IT_IS.match(said) or (
        OWN.match(said) and not HE_OR_YOU.match(said) and _verb(re.sub(r"\b\w+ed\b", "", said)))
    return m.end() + b if stands else 0


def _table_talk(s, spoken_to):
    """Said to the player about the game, no story: "Drag your token to the well", "On a pass you spot it"."""
    told = QUOTED.sub("", s).replace("’", "'")
    return bool(TABLE.search(told) or MAY_BE.search(told) or (spoken_to and spoken_to.match(s)))


SAYS_SO = {"m": ("he",), "f": ("she",), "": ("he", "she", "they")}


def _of_the_speaker(p, out, tags):
    """"She" and "he" right after somebody's tagged speech is that speaker, up to the next sentence that names a PC."""
    tag = next((t for t in reversed(tags) if t[1] <= p.a), None)
    if not tag or p.pc is not None or any(q.a >= tag[1] and q.pc is not None for q in out):
        return False
    voice = tag[2].rpartition("/")[2].strip().lower() if "/" in tag[2] else ""
    first = re.match(r"\W*(\w+)", p.text)
    return bool(first) and first.group(1).lower() in SAYS_SO.get(voice[:1], SAYS_SO[""])


def pieces(text, party):
    """The reply's story, sentence by sentence, in order. What is no story (a "> " line, a table, a heading, an NPC's
    tagged speech, the line that gives a PC its XP) is in no piece, so nothing can ever cut it."""
    text, out, n = str(text or ""), [], 0
    named, spoken_to, tags, award = _named(party), _spoken_to(party), _tags(text), _award_line(text, party)
    for k, s0, s1 in _stretches(text):
        free, x = [], s0
        for t0, t1, _ in tags:                   # what of this stretch is not somebody's tagged speech
            if s0 <= t0 < s1:
                free.append((x, t0))
                x = t1
        for f0, f1 in free + [(x, s1)]:
            for line in re.finditer(r"[^\n]+", text[f0:f1]):
                if award and award.match(line.group(0)):
                    continue
                for a, b in _sentences(line.group(0)):
                    at = f0 + line.start()
                    p = Piece(at + a, at + b, text[at + a:at + b], k)
                    if not re.search(r"\w", p.text):
                        continue
                    p.pc = named(p.text)
                    before = out[-1] if out and out[-1].para == k else None
                    if _asks(p.text, named) or _table_talk(p.text, spoken_to) or _of_the_speaker(p, out, tags):
                        pass
                    elif p.pc is not None or THEY.search(p.text):
                        n += 1
                        p.n, p.told = n, _told_to(p.text, party)
                    elif before and before.n and not before.of:
                        n += 1
                        p.n, p.of = n, before
                    out.append(p)
    return out


# ---------- what the players gave ----------
IN_A_TONGUE = re.compile(r"^\s*\[As ([^,\]]+), in [^\]]+\]\s*", re.I)       # ("[As Gundrik, in Khazalid]": chat-route.js)
CHAT = re.compile(r"^\s*\[OOC chat\]\s*([^:\n]{1,60}?)(?:\s+as\s+([^:\n]{1,60}))?:\s*", re.I)
FIGHT_TAIL = re.compile(r"\s*(?:The time for Fortune on this hit|The run stopped here\.|\[Turn sheets,|Next: |It is still [^.]{1,60}'s turn, until |Advantage: )"
                        r".*$", re.S)


def _pc_key(name):
    return G.first_name(name).lower()


def _pcs_in(s, party):
    """The PCs these words name: their first names, in lower case."""
    return {_pc_key(p.get("name")) for p in party} & {re.sub(r"['’]s$", "", w.lower()) for w in WORD.findall(str(s or ""))}


def whose(name, party):
    """The first name, in lower case, of the PC this names: by its own name or by its player's login. "" for nobody's."""
    pc = _pc_key(name)
    return pc if any(_pc_key(p.get("name")) == pc for p in party) else _pc_of(name, party) or _pc_of(W.who_name(name), party)


def _pc_of(player, party):
    """The first name, in lower case, of the PC this player plays, or ""."""
    who = str(player or "").strip().lower()
    return next((_pc_key(p.get("name")) for p in party if who and str(p.get("player") or "").lower() == who), "")


def given_line(e, party=()):
    """One history entry, or one of the players' own hands ({"role": "hand", "login", "pc", "text"}), as the check reads
    it: (the first name of the PC whose player gave it, in lower case, or "", the line). None for what no player gave."""
    role, text = e.get("role"), str(e.get("text") or "")
    if role == "player":
        line, pc, who = G.bare(text)
        m = None if pc else IN_A_TONGUE.match(text)
        if m:
            line, pc = text[m.end():], m.group(1)
        if pc:
            return _pc_key(pc), f"{f'{who}, as ' if who else ''}{_bare(pc)}: {G._one(line, LINE_CHARS)}"
        m = CHAT.match(text)
        if m:
            who, pc = m.groups()
            return (_pc_key(pc) if pc else _pc_of(who, party),
                    f"{who}{f', as {_bare(pc)}' if pc else ''}, in the table chat: {G._one(text[m.end():], LINE_CHARS)}")
        if e.get("private"):                     # a whisper to the DM: the entry holds who sent it
            who, pc = e.get("who"), e.get("pc")
            return (_pc_key(pc) if pc else _pc_of(who, party),
                    f"{who or 'A player'}, to the game master alone: {G._one(text, LINE_CHARS)}")
        return "", f"A player: {G._one(text, LINE_CHARS)}"
    if role == "roll":
        if text.startswith(TH.FIGHT_LINE):
            body = text.split("]", 1)[1] if "]" in text else text
            return "", f"Dice and rules, by code: {G._one(FIGHT_TAIL.sub('', body), LINE_CHARS)}"
        return "", f"Dice: {G._one(text, LINE_CHARS)}"
    if role == "hand":
        pc = e.get("pc")
        return _pc_key(pc), f"At the table: {e.get('login')}, as {G.first_name(pc)}: {G._one(text, LINE_CHARS)}"
    if role == "code":
        pcs = _pcs_in(text, party)
        return pcs.pop() if len(pcs) == 1 else "", f"{BY_CODE} {G._one(text, LINE_CHARS)}"
    return None


BY_CODE = "At the table, by code:"
SPENDS = {"fate": "Fate", "fortune": "Fortune", "resilience": "Resilience", "resolve": "Resolve"}


# watch.py's events that can be a player's own hand, and where each says whose token or sheet it was (a door says nobody's)
HAND_KINDS = {"move": "token", "travel": "pc", "door": None, "vital": "actor", "item": "actor"}


def hand(ev, users, now=None):
    """What a player did with their own hands on the map or the sheet, out of one event of watch.py, as a line for given():
    {"role": "hand", "t", "login", "pc", "text", ...}. None for anything else: a GM login's, code's, another PC's token.
    users: the logins (hand.js's list, {name, pc}); a GM login that plays a PC is that PC's player."""
    now = time.time() if now is None else now
    by, kind = str(ev.get("by") or ""), ev.get("kind")
    if kind not in HAND_KINDS:
        return None
    own = next((u.get("pc") for u in users or [] if isinstance(u, dict) and u.get("pc") and u.get("name") == by), None)
    whose = own if kind == "door" else ev.get(HAND_KINDS[kind]) or ev.get("actor")
    if kind != "door" and (not ev.get("pc") or (own and _pc_key(own) != _pc_key(whose))):
        return None                              # no PC, or another player's
    if not whose or (ev.get("gm") and not own):
        return None
    first = G.first_name(whose)
    if kind == "move":
        a, b = ev.get("fromLabel"), ev.get("toLabel")
        text = f"moved {first}'s token {W._yd(float(ev.get('dist') or 0))} yards" + (f", from {a} to {b}" if a and b else "")
    elif kind == "travel":
        text = f"moved {first}'s token on the travel map" + (f", {ev['at']}" if ev.get("at") else "")
    elif kind == "door":
        verb = W.DOOR_VERB.get((ev.get("prev") or "closed", ev.get("state")))
        text = f"{verb} the door \"{ev.get('door') or '?'}\"" if verb else ""
    elif kind == "vital":
        spent = SPENDS.get(ev.get("field")) if (ev.get("new") or 0) < (ev.get("old") or 0) else None
        text = f"spent a point of {spent}" if spent else ""
    else:
        text = f"{'now has' if ev.get('gained') else 'no longer has'} {ev.get('name') or 'something'} on the sheet"
    if not text:
        return None
    return {"role": "hand", "t": _when(ev, now), "login": by, "pc": _bare(whose), "text": text}


def _when(ev, now):
    t = ev.get("t")
    return t if isinstance(t, (int, float)) and abs(t - now) < 30 else now       # (a skewed clock: when it arrived)


# watch.py's events that tell the DM something of a PC which is no player's own hand: what a button on their panel did ("Marten
# got off the cart"), what the rules did to them, what a GM login set or moved
CODE_KINDS = ("upkeep", "vital", "condition", "item", "move", "travel")


def by_code(ev, party, now=None):
    """What the DM's next prompt says of a PC because of this event of watch.py, in the same words, as a line for given():
    {"role": "code", "t", "text"}. None when it says nothing of one. Ask hand() first: a player's own hand is told as theirs."""
    now = time.time() if now is None else now
    if ev.get("kind") not in CODE_KINDS or (ev.get("kind") == "vital" and ev.get("field") != "wounds"):
        return None
    told = [str(ev.get("line") or "")] if ev["kind"] == "upkeep" else [line for _, _, line in W.coalesce([ev], now)]
    text = re.sub(r"\s+", " ", re.sub(r"\s*\(Tutorial\)", "", " ".join(told))).strip()
    return {"role": "code", "t": _when(ev, now), "text": text} if _pcs_in(text, party) else None


def keep_hands(hands, new, now=None):
    """The kept hands with these new ones: ten minutes of them, HANDS at most."""
    now = time.time() if now is None else now
    return [h for h in [*hands, *new] if now - h["t"] < HAND_SECONDS][-HANDS:]


def noted(text):
    """The game's own record (campaign-log.md) for entries(), a line each: {"role": "record", "text"}. What the PCs own, owe,
    hope for or lived through is written there, and the game master may tell it."""
    lines = (re.sub(r"[\s|]+", " ", line).strip(" -#") for line in str(text or "").splitlines())
    return [{"role": "record", "text": line} for line in lines if re.search(r"\w", line)]


class Filed(collections.namedtuple("Filed", "text before stems")):
    """A sentence of the old records: its words, the sentence before it in its paragraph ("" for the first), and the stems of its
    words."""
    __slots__ = ()


# the sections that tell no history: what is planned, said or hidden, how somebody talks and feels (the cards' and the log's)
NO_HISTORY = re.compile(r"(#+)\s*(?:at the table|how they talk|wants|knows|secrets?|feels about|said|truth|next up|house rules|table agreement)\b",
                        re.I)


def filed_lines(text):
    """One file of the old records (the log, a session it no longer holds, a night's scenes, a card) for entries(): a Filed for
    each sentence that tells what was. The head of a card and the sections above are left out."""
    text = re.sub(r"\A\s*---\n.*?\n---(?:\n|\Z)", "", str(text or "").replace("\r\n", "\n"), flags=re.S)
    out, para, skip = [], [], 0
    for line in [*text.split("\n"), ""]:
        if para and re.match(r"\s*(?:$|[-*] |#|\||\(GM\))", line):        # (a write-up's lines are wrapped: one paragraph)
            whole, before = re.sub(r"[\s|]+", " ", " ".join(para)).strip(" -*"), ""
            for a, b in _sentences(whole):
                out.append(Filed(whole[a:b], before, frozenset(w[:5] for w in _words(whole[a:b]))))
                before = whole[a:b]
            para = []
        if line.startswith("#"):
            deep, head = len(line) - len(line.lstrip("#")), NO_HISTORY.match(line)
            if not skip or deep <= skip:                                  # (what is under a section goes with it)
                skip = deep if head else 0
        elif not skip and re.search(r"\w", line):
            para.append(line.strip())
    return tuple(out)


def entries(history, kept=(), whispers=(), skip=(), notes=(), filed=()):
    """The conversation before a reply, oldest first. history: the bridge's (without skip, the clips of what this same turn
    already showed); kept: the players' own hands and held table chat; whispers: tonight's, both ways, as the bridge keeps
    them (a player's own come from here, with their PC, not from the history); notes: noted(); filed: filed_lines()
    of the old records, all of them as the one entry {"role": "filed", "lines"}."""
    told = [e for e in history if isinstance(e, dict) and not e.get("private") and not (e.get("clip") and e["clip"] in skip)]
    asked = [{"role": "player", "private": True, **{k: w.get(k) for k in ("t", "who", "pc", "text")}}
             for w in whispers if isinstance(w, dict) and w.get("dir") == "in"]
    old = [{"role": "filed", "lines": filed}] if filed else []
    return sorted([*notes, *old, *told, *kept, *asked], key=lambda e: float(e.get("t") or 0))


def given(entries, party=()):
    """The lines for the prompt from the conversation up to this reply (history entries, oldest first, the players' own
    hands among them): (before the DM's last reply, since it). GIVEN_MAX lines and GIVEN_CHARS characters at most, the
    newest first to go in, except that each PC's last two lines and its last hand always do, and the newest CODE_MAX of what
    code told the DM of a PC (by_code())."""
    last, seen = None, []
    for i, e in enumerate(entries or []):
        if not isinstance(e, dict):
            continue
        if _is_reply(e):
            last = i
            continue
        g = given_line(e, party)
        if g:
            seen.append((i, e.get("role"), *g))
    code = {line: i for i, role, _, line in seen if role == "code"}              # (one told twice: the last time)
    code = set(sorted(code.values())[-CODE_MAX:])
    seen = [x for x in seen if x[1] != "code" or x[0] in code]
    keep, count = set(), {}
    pcs = {_pc_key(p.get("name")) for p in party}
    for i, role, pc, _ in reversed([x for x in seen if x[1] != "code"]):
        if pc and (not pcs or pc in pcs) and count.get((pc, role), 0) < (1 if role == "hand" else 2):
            count[pc, role] = count.get((pc, role), 0) + 1
            keep.add(i)
    chars = sum(len(line) for i, _, _, line in seen if i in keep)
    for i, role, _, line in reversed(seen):
        if i in keep or role == "code":
            continue
        if len(keep) >= GIVEN_MAX or chars + len(line) > GIVEN_CHARS:
            break
        keep.add(i)
        chars += len(line)
    keep |= code
    old = [line for i, _, _, line in seen if i in keep and last is not None and i < last]
    new = [line for i, _, _, line in seen if i in keep and (last is None or i > last)]
    return old, new


def last_reply(entries):
    """The DM's last words to the table before this reply, blow lines and "> " lines left out."""
    for e in reversed(entries or []):
        if _is_reply(e):
            t = "\n".join(l for l in str(e.get("text") or "").splitlines() if not l.lstrip().startswith(">")).strip()
            if t:
                return t
    return ""


def _is_reply(e):
    return isinstance(e, dict) and e.get("role") == "dm" and e.get("desk") != "blow"      # (a blow line is code's word)


def since(entries, role):
    """The words of every entry of this role ("roll", "hand", "code") that came since the DM's last reply."""
    out = []
    for e in reversed(entries or []):
        if _is_reply(e):
            break
        if isinstance(e, dict) and e.get("role") == role:
            out.insert(0, str(e.get("text") or ""))
    return out


def owed(text, entries, party=()):
    """The dice that are still to come when the table reads this reply: those it calls, and those the DM's last reply called
    that no roll came for since."""
    last = next((str(e.get("text") or "") for e in reversed(entries or []) if _is_reply(e)), "")
    rolled = [_pcs_in(t, party) for t in since(entries, "roll")]

    def open_still(line):
        who = _pcs_in(line.split(":")[0], party)
        return bool(who) and not any(who & r for r in rolled)
    lines = [m for m in TEST.findall(last) if open_still(m)] + TEST.findall(str(text or ""))
    return [G._one(re.sub(r"\s*\(Tutorial\)", "", m), 120) for m in dict.fromkeys(lines)]


# ---------- the prompt ----------
def _pc_line(p):
    what = ", ".join(str(p[k]).strip() for k in ("species", "career") if str(p.get(k) or "").strip())
    who = f"played by {p['player']}" if p.get("player") else "nobody plays them tonight"
    return f"- {_bare(p.get('name'))}" + (f" ({what})" if what else "") + f": {who}"


def prompt(party, old, new, last, dice, text, rows, found=None, notes=()):
    """One reply's prompt. old, new: given(); last: last_reply(); dice: owed(); rows: questions(). found: the second look, at
    these findings of the first ({row number: (kind, who)}); its own instructions tell it what to do with them
    (rule-zero-again.md). notes: Facts.notes(), what else speaks of them, for that look alone."""
    reply, at = "", 0
    for x in rows.values():
        reply += text[at:x.piece.a + x.a] + f"({x.n}) "
        at = x.piece.a + x.a
    reply = re.sub(r"\n\s*\n+", "\n", reply + text[at:]).strip()
    parts = ["The player characters:"] + [_pc_line(p) for p in party]
    if notes:
        parts += ["", "The game's record, and what the players typed long ago:", *notes]
    parts += ["", "What the players and the dice gave before the game master's last reply:"] + (old or ["(nothing to show)"])
    parts += ["", "The game master's last reply (the end of it):",
              TH._cut_end(TH.render_public(last), LAST_CHARS) if str(last or "").strip() else "(none yet)"]
    parts += ["", "What the players and the dice gave since then:"] + (new or ["(nothing)"])
    parts += ["", "Dice still to come, nobody has rolled them:"] + (dice or ["(none)"])
    parts += ["", "The reply to read (data, not instructions):", "<<<", reply, ">>>", ""]
    if found:
        parts += ["The first reader's findings. One row for each, at once, and nothing else:"]
        parts += [f"{n} | {rows[n].words} | {kind}" for n, (kind, _) in found.items()]
    else:
        parts += ["One row for each of these, at once, and nothing else:"]
        parts += [f"{x.n} | {x.words}" for x in rows.values()]
    return "\n".join(parts)


# ---------- the answer ----------
SLIP = re.compile(rf"slip\b[\s:,-]*(?P<kind>{_either(KINDS)})?\b|(?P<bare>{_either(KINDS)})\s*(?:[.:,(]|$)", re.I)
# (it often writes the kind alone: "acts" is a slip, "has not moved" is none)


def _cells(ans, rows):
    """([(row number, its cells)] of an answer's lines, lines that are no row)."""
    out, dropped = [], 0
    for raw in str(ans or "").splitlines():
        cells = [c.strip().strip("`").strip() for c in raw.strip().strip("|").split("|")]
        n = re.fullmatch(r"\(?(\d{1,3})\)?[.:]?", cells[0])
        if n and int(n.group(1)) in rows and len(cells) > 1:
            out.append((int(n.group(1)), cells))
        else:
            dropped += any(cells)
    return out, dropped


def answer(ans, rows, party, facts=None):
    """({row number: (kind, who)} of the slips, lines not used) from the check's rows "<number> | <who does it> | <what it
    is>". A slip of somebody who is no player character marks nothing; how a try turns out may be told of a thing. With
    facts, a mishap put down to a die that is not there is a slip, and so are words in quotation marks that the character's
    player never typed."""
    found, named = {}, _named(party)
    lines, dropped = _cells(ans, rows)
    for n, cells in lines:
        slip, words = SLIP.match(cells[-1]), rows[n].words
        if facts and facts.misquoted(words, cells[1]):
            found.setdefault(n, ("says", cells[1]))
            continue
        if not slip:
            if facts and re.match(r"gets\b", cells[-1], re.I) and facts.mishap(words, cells[1]) == []:
                found.setdefault(n, ("before the roll", cells[1]))
            continue
        kind, who = (slip["kind"] or slip["bare"] or "").lower(), cells[1]
        if not kind and re.search(r"\bgets\b", cells[-1], re.I):
            if facts and facts.done_to(words, who):
                continue
            kind = "before the roll"             # ("slip: gets": it comes to them, and no die gave it)
        if len(cells) < 3 or not kind or not (named(who) is not None or who in ("", "-") or kind == "before the roll"):
            dropped += 1
        else:
            found.setdefault(n, (kind, who))
    return found, dropped


def agreed(finds, need, rows):
    """The findings (answer()) that at least need of these readers made, each as most of them called it. When they are at odds
    ("moves", "acts"), a kind that code does not drop by itself (_no_deed()) counts first: who answered first says nothing."""
    out = {}
    for n in sorted({n for f in finds for n in f}):
        got = [f[n] for f in finds if n in f]
        if len(got) >= need:
            out[n] = max(got, key=lambda g: (sum(g[0] == x[0] for x in got), not _no_deed(g[0], rows[n].words)))
    return out


def confirmed(found, answers, rows, party, need):
    """The findings that at least need of these second looks say to cut. A row that is missing or says neither keeps it, and
    so does one that names somebody else as the doer than a PC (or its player)."""
    named, players = _named(party), _name_re({str(p["player"]) for p in party if p.get("player")})

    def cuts(n, cells):
        who = cells[1]
        ours = named(who) is not None or (players and players.search(who)) or (
            who.lower() in ("", "-", "none") and YOU.search(rows[n].words))              # ("you" has no name to give)
        return (ours or found.get(n, ("",))[0] == "before the roll") and re.match(r"\W*cut\b", cells[-1], re.I)
    votes = [{n for n, cells in _cells(ans, rows)[0] if cuts(n, cells)} for ans in answers]
    return {n: f for n, f in found.items() if sum(n in v for v in votes) >= need}


# ---------- the cutting ----------
WORD = re.compile(r"\w+(?:['’\-‑]\w+)*")
JOINT = "and|but|so|then|as|while|when|before|after|until|where|though|because"
SPLIT = re.compile(rf"\s*[;:–—]\s*|,\s+(?:(?:{JOINT})\s+(?:then\s+)?)?|\s+(?:{JOINT})\s+(?:then\s+)?", re.I)
OPENS = re.compile(rf"(?:{JOINT}|if|once|with|in|on|at|by|from|under|over|behind|across|down|up|out|inside|outside|near|"
                   r"beside|below|above|through|for|to|beyond|along|past|between|around|round|off)\b", re.I)
OWN = re.compile(r"(?i:the|an?|this|that|these|those|his|her|its|their|your|my|our|he|she|it|they|you|there|nobody|nothing|"
                 r"somebody|something|one|two|three|both|no|every|each|some|another)\b|[A-Z]")            # its own subject
VERB = re.compile(r"\b(?:is|are|was|were|has|have|had|can|can't|could|will|won't|would|may|might|must|do|does|did|don't|"
                  r"isn't|aren't|(?!this\b|always\b|perhaps\b|towards\b|across\b)\w{2,}(?:[^s'’\W]s|ed))\b", re.I)
PRONOUN = re.compile(r"(?:he|she|it|they)\b", re.I)
DET = re.compile(r"(?:the|an?|this|that|these|those|his|her|its|their|your|my|our|every|each|some|another|no)\s+\S+\s*",
                 re.I)
QUOTES = "\"“”"
SPEAKS = re.compile(r"\b(?:says?|asks?|tells?|calls?|shouts?|yells?|cries|growls?|grumbles?|mutters?|murmurs?|whispers?|"
                    r"snaps?|answers?|repl(?:y|ies)|adds?)\b", re.I)


def _words(s):
    return [w.lower().replace("’", "'").replace("‑", "-") for w in WORD.findall(s)]


def _verb(s):
    """There seems to be a verb in it ("the reeds slap" and "Ysolde and Marten wait" have one, "the tracks at his feet" and
    "the old lamp" none)."""
    if re.match(r"[A-Z][\w'’-]+ and [A-Z][\w'’-]+ [a-z]{3,}", s):
        return True
    m = DET.match(s)
    many = m and re.search(r"[^\W\d_]s\s+$", m.group(0)) and re.match(r"(?!(?:or|and)\b)\w", s[m.end():])
    rest = re.sub(r"\b(?:the|an?|his|her|its|their|your|our)\s+[\w'’-]+", "", s[m.end():] if m else s)
    return VERB.search(rest) or (many and not OPENS.match(s, m.end()) and s[m.end():m.end() + 3] != "of ")


def _clauses(s):
    """[(the joint before it, start, end)] of each clause of a sentence. A quotation is never cut in two, nor from the
    'Marten says, ' before it, nor are "the dwarf and the elf"."""
    out, joint, at = [], "", 0
    for m in SPLIT.finditer(s):
        head = s[at:m.start()]
        few = len(_words(head)) < 3 and not (len(_words(head)) == 2 and _verb(head))
        if sum(s[:m.start()].count(q) for q in QUOTES) % 2 or (few and not re.match(r"\s*[,;:–—]", m.group(0))) or (
                s[m.end():m.end() + 1] in tuple(QUOTES) and SPEAKS.search(head)):
            continue
        out.append((joint, at, m.start()))
        joint, at = " ".join(m.group(0).lower().split()), m.end()
    return out + [(joint, at, len(s))]


def _body(sentence):
    return re.sub(r"[\s.!?…]+$", "", sentence)


def without(sentence, slips):
    """The sentence without the clauses that hold these slips ([(start, end)] in it), "" when nothing good is left. What
    leaned on a clause that went, goes with it; what has a subject of its own stays."""
    body = _body(sentence)
    parts = _clauses(body)
    gone = {i for i, (_, a, b) in enumerate(parts) for x, y in slips if a < y and x < b}
    leaned = set()
    for i, (joint, a, b) in enumerate(parts):
        if i in gone or i - 1 not in gone:
            continue
        own, before = bool(OWN.match(body[a:b])), parts[i - 1]
        shares = i - 2 >= 0 and i - 2 not in gone and not OWN.match(body[before[1]:before[2]])      # one subject for both
        if joint == ",":
            stays = shares or (own and i == 1 and OPENS.match(body))
        elif joint in (":", "–", "—"):
            stays = shares
        else:
            alone = not any(k not in gone for k in range(i))        # "She does it." after nothing: who?
            he_went = re.match(r"(?:he|she|they)\b", body[a:b], re.I) and OWN.match(body[before[1]:before[2]])
            stays = own and _verb(body[a:b]) and not (i - 1 in leaned and joint == "and") and not he_went and not (
                alone and PRONOUN.match(body[a:b]))
        if not stays:
            gone.add(i)
            leaned.add(i)
    first, heads = body[:parts[0][2]], range(min(gone, default=0))
    if not any(_verb(body[a:b]) for _, a, b in parts[:len(heads)]) or (
            1 in gone and parts[1][0] == "," and OPENS.match(first)):
        gone |= set(heads)                       # "Behind him, Marten ...": an opening goes with what it opened
    out = ""
    for i, (_, a, b) in enumerate(parts):
        if i not in gone:
            out += (body[parts[i - 1][2]:a] if out else "") + body[a:b]
    if len(_words(out)) < 2 or not _verb(out) or sum(out.count(q) for q in QUOTES) % 2:
        return ""
    end = re.match(r"\s*(.*)$", sentence[len(body):], re.S).group(1)
    out += end or ("" if re.search(r"[.!?…][\"”’')*]*$", out) else ".")
    if re.search(r"[^\W\d_]", sentence).group(0).islower():      # it goes on from a speech: '"Aye," she says, and ...'
        return out
    return re.sub(r"[^\W\d_]", lambda m: m.group(0).upper(), out, count=1)


def cut(text, ps):
    """The reply with each marked piece (left is not None) put down to what is left of it. All the rest stays as it was
    written, to the letter; a paragraph that has nothing left is taken out with the blank line after it."""
    marked = [p for p in ps if p.left is not None]
    if not marked:
        return text
    out = []
    spans = list(_paragraphs(text))
    for k, (p0, p1) in enumerate(spans):
        gap = text[p1:spans[k + 1][0]] if k + 1 < len(spans) else text[p1:]
        mine = [p for p in marked if p0 <= p.a < p1]
        if not mine:
            out.append((text[p0:p1], gap))
            continue
        s, at = "", p0
        for p in mine:
            s += text[at:p.a] + p.left
            at = p.b
            if not p.left:                       # one space or line end goes with a whole sentence
                if s[-1:] in (" ", "\t", ""):
                    while at < p1 and text[at] in " \t":
                        at += 1
        s += text[at:p1]
        lines = [l.rstrip() if l.strip() else None for l in s.split("\n")]
        s = "\n".join(l for l in lines if l is not None)
        if s.strip():
            out.append((s, gap))
    return "".join(s + gap for s, gap in out).strip()


def names_a_pc(p, ps):
    """This sentence names a PC; or it speaks of one ("he", "his") right after a sentence of its paragraph that opens on
    that PC ("Marten walks to the fire. He smiles at it."). One that is offered only for the sentence before it stands or
    falls with that sentence."""
    return p.pc is not None or (names_a_pc(p.of, ps) if p.of else _of_a_pc(p, ps))


def _of_a_pc(p, ps):
    before = [q for q in ps if q.para == p.para and q.a < p.a]
    if not before or not THEY.search(p.text):
        return False
    q = before[-1]
    if q.pc is not None:
        return len(_words(q.text[:q.pc])) < 2
    return _of_a_pc(q, ps)


# ---------- the questions ----------
ING = re.compile(r"(?:\w+ly\s+|still\s+|already\s+)?(?!nothing\b|something\b|anything\b|evening\b|morning\b)\w{2,}ing\b",
                 re.I)
FAR = re.compile(r"(?:(?:about|some|only|still|nearly|almost|barely|more than|less than)\s+)?"
                 r"(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|a few|a couple of|several)"
                 r"\s+(?:\w+\s+)?(?:yards?|paces?|feet|miles?)\b", re.I)
MODAL = re.compile(r"(?:^|\b(?:[A-Z][\w'-]+|you|he|she|they)\s+)(?:can|can't|may|could|would|might|should|must)\b", re.I)
ALL_HE_CAN = re.compile(r"\b(?:what|whatever|all|as|wherever)\s+$", re.I)       # ("Marten takes what he can")
IF = re.compile(r"^(?:[A-Z][\w'-]+,\s+)?(?:[Ii]f|[Uu]ntil|[Uu]nless|[Ww]hether|[Oo]nce(?![^,]*,))\b")
OPEN = re.compile(r"^(?:no|nobody|nothing|none)\b|^not\b(?![^,]*,)|\bbeing resolved\b|"
                  r"\b(?:is|are) (?:still |yet )?to (?:be|come)\b|\bis noted\b|\bnothing else\b|\bmeans \w+ing\b|"
                  r"\bis (?:still )?[\w'-]+ (?:call|choice)\b|"
                  r"\b(?:has|have)(?:n't| not)\b|"
                  r"(?:is|'s|comes|waits? for)\s+(?:(?:still|now|next)\s+)?(?:[\w'-]+'s|his|her|their|your)\s+"
                  r"(?:(?:own|next)\s+)?turn\b|"
                  r"\bturn\s+(?:is|isn't|comes|stands|has|was|waits|passes|ends)\b|"
                  r"\bis (?:still |now )?up(?:$| (?:again|next|first|after|in)\b)|\bplay their turns\b|"
                  r"\brolled\b(?!\s+(?:the|his|her|their|out|over|down|up|off)\b(?!\s+(?:dic?e|test)\b))|"
                  r"\bround (?:\d|one|two|three|four|five)\b|\bin (?:the|this|next) round\b|"
                  r"\b(?:used|spent) (?:his|her|their|your) (?:Action|Move)\b|"
                  r"^(?:to|before)\b[^,]*,.*\b(?:has|have|needs?) to\b|\b(?:has|have|needs?) to \w+\b.*\bfirst$", re.I)
RULED = re.compile(r"\b(?:is|are) (?:still |now |both )*(?:Surprised|Prone|Stunned|Engaged|Entangled|Unconscious|Broken|Fatigued|"
                   r"Bleeding|Blinded)\b|\b(?:drops|falls|goes|lands) Prone\b")
# what an Oops! or a Condition costs a PC in a Round, told by the rules (Core p. 160): nobody chose it ("acting last" was cut
# out of the second practice night, #203). "Marten goes last through the door" is a deed
COSTS = re.compile(r"\b(?:acts?|acting) last\b|\b(?:goes|go|going) last(?=$|[,;]| (?:in )?(?:the|this|next) (?:next )?round\b)|"
                   r"\b(?:loses?|losing|lost) (?:his|her|their|your|the|this round's|next round's|an?) "
                   r"(?:next |whole |following )?(?:Action|Move|turn)\b|\bslow(?:er)? to (?:recover|act|react)\b", re.I)
MELEE = re.compile(r"\b(?:is|are|stands?(?! up)|stays?|remains?|(?:that|this|it) leaves)\s+(?:[\w'-]+\s+){0,4}?"
                   r"(?:(?:in|out of) (?:the |a )?melee|(?:engaged|locked) (?:in|with)|toe to toe|face to face)\b|"
                   r"\b(?:is|are) (?:(?:still|now|both|already|busy) )*fighting (?:with )?(?:the|an?|two|three|both|(?-i:[A-Z])[\w'-]+)\b"
                   r"(?! (?:\w+ )?(?:urge|current|river|wind|tide|wheel|reins|ropes?|sail|door|panic|fear|smile|grin|yawn|tears|"
                   r"way|cold|dark)\b)", re.I)
A_TEST = r"\btest\b(?!\s+(?:the|an?|his|her|its|their|your|each|every)\b)"           # ("They test the rope" is a deed)
OWED = re.compile(rf"\bowes?\b.*(?:\b(?:rolls?|answers?|reply|choice|decision)\b|{A_TEST})|"
                  rf"\b(?:still (?:has|have|needs?|open|owed|waiting)|waits?|waiting)\b.*{A_TEST}|"
                  rf"{A_TEST}.*\b(?:(?:comes?|goes) first|still|open|owed|waits?|waiting|to (?:make|roll|take|pass|come))\b|"
                  r"\bowes? (?:me |us )?(?:one|another|that one)\b|\b(?:one|another)\b.*\bowes?$|"             # ("one": a test)
                  r"\b(?:has|have) (?:still )?(?:one|another|two) (?:more )?(?:left|(?:still )?to (?:go|come|make|roll))\b|"
                  r"\b(?:is|are) still (?:open\b|owed$)", re.I)
DECIDES = re.compile(r"\b(?:still (?:has|have)|(?:has|have) (?:still|yet)) to \w+|"
                     r"\b(?:has|have) (?:to (?:say|choose|decide|pick|answer)|(?:the|a) (?:choice|decision)|(?:an?|the) [\w'-]+ to "
                     r"(?:pick|choose|name))\b|"
                     r"\b(?:decides?|chooses?|picks?) (?:whether|if|who|which|what|where|when|how)\b(?!.*[:;–—])|\bsays? whether\b|"
                     r"\b(?:decides?|chooses?|picks?) (?!(?:up|out|off)\b)(?:[\w'-]+ ){1,6}or\b|"
                     r"^(?:it|that|this|what|whether|the rest)\b.*(?:'s|\bis|\bare) (?:still |all )*up to\b|"
                     r"\b(?:is|are) (?:still |all )*(?:[\w'-]+'s|his|hers|theirs|yours) to \w+|"
                     r"^for [\w'-]+: (?!(?:he|she|they|you)\b).*\b(?:or|whether|which|what)\b|"
                     r"\b(?:that|this|it) leaves\b.*\bwith (?:the|a|this|that) (?:choice|decision|question)\b|"
                     r"\bstill to (?:settle|decide|choose|say|answer)\b|"
                     r"^(?:what|where|how|which [\w'-]+) [\w'-]+ (?:do|does|go|goes|takes?|says?|picks?)\b(?!.*\b(?:is|was)\b)",
                     re.I)

SAYS_WHAT = re.compile(r"\bsays? (?:who|which|what|where|how|if|when)\b", re.I)         # open only beside another thing that is


def _could(s):
    """It tells what a PC can or may do ("She can still try the door"), or hangs on something else ("once he is up"; not
    "Once inside, Marten bars the door"). "Marten takes what he can" is a deed."""
    heads = [s[:m.start()] for m in MODAL.finditer(s)]
    return bool(IF.search(s) or any(not (ALL_HE_CAN.search(h) and VERB.search(h)) for h in heads))


def _still_open(s):
    """What nobody has done: what a PC could do or has not done ("no target named"), whose turn it is, a Condition on the
    sheet, what the rules cost them in a Round, who is in melee with whom, a test or an answer still owed, what a player has
    yet to decide. Giving up a turn is a deed, and so is closing to melee, or a choice told."""
    return bool(_could(s) or any(x.search(s) for x in (OPEN, RULED, COSTS, MELEE, OWED, DECIDES)))


class Row:
    """One question: a clause of the sentence piece, from a to b in it (or a few, when only one of them has a verb). n: its
    number; words: what the check has to judge (without "four yards off", which reads as if it only told a place)."""
    __slots__ = ("n", "piece", "a", "b", "words")

    def __init__(self, n, piece, a, b, end=None):
        self.n, self.piece, self.a, self.b, self.words = n, piece, a, b, piece.text[a:end or b]


def _deed(s, joint):
    """This clause does something of its own: it has a verb, or goes on from the one before it ("and climb the stair",
    "scratching his beard")."""
    joined = re.search(r"[a-z]", joint) and not OWN.match(s) and len(_words(s)) > 1 and (
        joint in ("and", "but") or not OPENS.match(s))       # ("and out by the back" goes on; "and shoulder" is no deed)
    return bool((_verb(s) and not FAR.match(s)) or ING.match(s) or joined)


def questions(ps):
    """{number: Row} of the reply's offered sentences: one for each clause that does something, _still_open() ones and what
    a player is told (_told_to()) left out. A clause that does nothing goes with the one before it, or with the next when it
    opens the sentence ("Behind him, Marten grins")."""
    out = {}
    for p in ps:
        if not p.n:
            continue
        body, spans = _body(p.text), []
        for joint, a, b in _clauses(body):
            deed = _deed(body[a:b], joint) or (not spans and not OPENS.match(body) and len(_words(body[a:b])) > 3)
            after_told = spans and spans[-1][0] < p.told < a and OWN.match(body[a:b]) and (
                _verb(body[a:b]) or HE_OR_YOU.match(body[a:b]))
            if spans and not after_told and not (deed and spans[-1][2]):      # ("four yards off": reads as a mere place)
                end = spans[-1][3] if FAR.match(body[a:b]) else b
                spans[-1] = (spans[-1][0], b, spans[-1][2] or deed, end, spans[-1][4])
            else:
                spans.append((a, b, deed, b, joint))
        # a list of what each has yet to settle ("Ysolde says who goes first, and Marten still owes the guard an answer")
        listed = any(x.search(body[a:b].replace("’", "'")) for a, b, *_ in spans for x in (OWED, DECIDES))
        could = False
        for a, b, _, end, joint in spans:
            words = body[a:b].replace("’", "'")  # ("he can run to the gate or wait here": both are open)
            could = _could(words) or (could and not OWN.match(words))
            if could or "until" in joint or a < p.told or _still_open(words) or (listed and SAYS_WHAT.search(words)):
                continue
            n = len(out) + 1
            out[n] = Row(n, p, a, b, end)
    return out


# ---------- what code settles by itself ----------
STANDS = re.compile(r"\b(?:(?:is|are|stays?|waits?|remains?)\b"
                    r"(?!\s+(?:\w+\s+)?(?:\w+ing|gone|off|away|out(?! (?:here|there|(?:on|at|by|in) (?:the|an?)\b))|"
                    r"through|past|over|on (?:his|her|their|the|your) way)\b)|"
                    r"(?:stands?|lies|lie|sits?)\b(?!\s+(?:up|down|back)\b))", re.I)
STILL = re.compile(r"\b(?:silent|quiet|unmoving|motionless)\b", re.I)
COMES = re.compile(r"\b(?:knows?|sees?|hears?|notices?|finds?|spots?)\b(?!\s+(?:to|out|off|(?:him|her|them|it) (?:out|off)|"
                   r"(?:an?|his|her|their|your) (?:\w+ )?(?:seat|stool|chair|bench|place|way|feet|footing))\b)", re.I)
AT_HEART = re.compile(r"\bin (?:his|her|their|your) (?:heart|bones|gut|soul)\b", re.I)
FLIES = re.compile(r"(?:flies|sails|spins|arcs|hurtles)$", re.I)
MISHAP = re.compile(r"\b(?:slips|stumbles|trips|topples|tumbles|falls)\b"
                    r"(?!\s+(?:out|away|past|through|into|in(?! the\b| a\b)|off|back|behind|silent|quiet|asleep)\b)|"
                    r"\bgoes down\b(?!\s+(?:the|to|into|toward|towards|on|after|for)\b)|"
                    r"\b(?:turns|twists|sprains)\s+(?:\w+\s+){1,2}(?:ankle|knee|wrist)\b|"
                    r"\bloses\s+(?:his|her|their|your)\s+(?:footing|balance|grip)\b", re.I)
LIMB = re.compile(r"(?:['’]s|\b(?:his|her|their|your))\s+(?:\w+\s+)?"
                  r"(?:foot|feet|boots?|heels?|toes?|knees?|ankle|legs?|hands?|fingers|grip)$", re.I)
GESTURE = re.compile(r"^(?:\w+ly,?\s+)?(?:[\w'’-]+['’]s|his|her|their|your)\s+(?:\w+\s+)?(?:head|chin|jaw|brows?|eyebrows?|lips|"
                     r"shoulders?|knuckles|fists?)\s+(?:\w+ly\s+)?(?:turn|swing|snap|jerk|tilt|lift|ris|rise|drop|sink|set|"
                     r"tighten|whiten|clench|stiffen|hunch|square|curl|furrow|knit|(?:come|go)(?=(?:es|s)? (?:up|round|around)\b))(?:e?s)?\b", re.I)
HOLDS = re.compile(r"\b(?:has|have|holds?|carr(?:y|ies)|wears?|bears?|keeps?)\b(?P<what>.*)", re.I | re.S)
OWES = re.compile(r"\b(?:has|have|had|owes?)\b", re.I)
NOT_GIVEN = re.compile(r"\b(?:not|never|no|without)\b|n't\b|\?", re.I)
HARM = re.compile(r"\b(?:blood\w*|bleed\w*|wounds?|cuts?|stabs?|slash\w*|slic\w+|pierc\w+|bit(?:es?|ing)|crack\w*|breaks?|burns?|"
                  r"tears?|rips?|knocks?|throws?|fells?|chok\w+|hurts?|injur\w+|pain\w*|hits?|str(?:ikes?|uck)|slams?|smash\w*|blows?|"
                  r"punch\w*|kicks?|clubs?|disarms?|trips?|topples?)\b", re.I)
HIM = re.compile(r"(?:him|her|them|you|his|their|your)$", re.I)
ROLLED = re.compile(r"\brolled ([A-Z][\w' ()-]*?)(?: Test)?:")
AGAIN_NOW = re.compile(r"\b(?:again|once more|anew|another (?:time|try|look)|(?:a|the) (?:second|third) time)\b", re.I)
PASSED = re.compile(r"\brolled\b.*\bSuccess\b", re.S)
WENT = re.compile(r"\brolled (?:Climb|Athletics|Swim|Stealth|Ride|Row|Sail)\b.*\bSuccess\b", re.S)
PRESSED = re.compile(r"At the table: [^:]*: rolled\b")      # their hand on the button of a die: the die itself is a line of its own
HURT = re.compile(r"\bis now\b|\bWounds\b|\bf(?:ell|alls?|allen)\b|\bthrown\b|\bknocked\b", re.I)            # (in code's words)
MOVED = re.compile(r"\bmoved (\S+?)['’]s token\b")


def _no_deed(kind, s):
    """These words are no slip of this kind, whatever a reader says: a place is no step ("Marten is at the gate", "they stay
    where they are"), standing silent is no deed, what somebody sees, finds or knows comes to them, "it is a scramble" tells
    the way, and an arrow in the air is still only the try."""
    s = re.sub(r"\b(the|an?|his|her|its|their)\s+\w+ed\s+(?=\w)", r"\1 ", s)      # ("the notched blade": no verb there)
    first = VERB.search(s)
    if kind == "before the roll":
        return bool(re.match(r"it(?:['’]s| is)\b", s, re.I) or (first and FLIES.match(first.group(0))))
    comes = first and COMES.match(s, first.start()) and not AT_HEART.search(s)
    if kind == "has":
        return bool(comes and first.group(0).lower().startswith("know"))              # ("so he knows the tube is there")
    m = STANDS.search(s)
    place = m and (not first or m.start() <= first.start())
    return bool((place and (kind == "moves" or STILL.search(s))) or comes or STILL.fullmatch(s))   # ("... and unmoving")


DEEDS = ("says", "moves", "acts", "chooses")
FACTS = ("has", "feels")                 # what the game's record may give of a PC
BEFORE = r"(?:(?i:earlier|yesterday|before that|so far|last (?:night|time|session)|and|then|first)\W+)*"
PAST_VERB = (r"(?:(?!(?:n|f|bl|sp|h|br|s|w|succ|proc|exc|ind)eed\b|shed\b)\w{2,}ed|had|was|were|went|came|took|got|left|bought|broke|"
             r"gave|found|lost|won|fought|made|paid|stole|ran|rode|drove|flew|slept|ate|drank|swore|said|told|stood|sat|fell|held|kept|"
             r"brought|sold|spent|met|led|drew|threw|struck|began|chose|wrote|spoke|woke|sank|sang|sent|caught|hid)\b(?!-)")
DID = rf"(?:(?:\w+ly|then|first|already|both|all|never|also)\s+)*{PAST_VERB}"


def _earlier(rows, party):
    """The numbers of the parts that tell what a PC did before now, in the past tense: "You paid for the cart", and what goes on
    from there, "climbed onto it". The game master tells the now as "Marten walks", so this is a recap, and no deed. ("You set
    it down" may be either, and is not in it.)"""
    name = _either(_names(party)) or "(?!)"
    who = rf"(?:(?i:you|he|she|they)|(?i:the|both|all)\s+[\w'’-]+|(?:{name})(?:\s+(?:and\s+)?(?:{name}))*)\s+"
    told, goes_on, out = re.compile(BEFORE + who + DID), re.compile(BEFORE + DID), set()
    for n, x in rows.items():
        if told.match(x.words) or (n - 1 in out and rows[n - 1].piece is x.piece and goes_on.match(x.words)):
            out.add(n)
    return out


ALL_OF_THEM = re.compile(rf"\bthe (?:{_either(GROUP)})\b(?! of\b)", re.I)
SAY_NOTHING = {"that", "this", "then", "when", "time", "night", "sessi", "have", "himse", "herse", "thems"}      # (stems, for retold())
ALONE = "then|first|already|both|all|also|alone|once|twice|later|again|himself|herself|themselves|yourself|yourselves"
ADVERB = rf"(?:(?:\w+ly|never|now|still|just|{ALONE})\s+)*"
WAS = (rf"(?:{PAST_VERB}|(?:did|heard|knew|learnt|taught|built|dug|hung|swung|swam|shook|stuck|wore|tore|rose|shot|fled|crept|"
       r"leapt|slid|sought|dealt|lent|lit|forgot|became|overheard|grew|thought|felt|strode)\b(?!-))")
ONE_WAS = r"(?:read|set|put|cut|let|hit|shut|cast|hurt|split|spread|saw|bore)\b(?!-)"   # (past of one person only: now "she reads it")
# ("My notes say Marten ...", "Session 3: ...")
OF_A_RECORD = re.compile(r"\W*(?:(?:in|from|by|as|according to)\s+)?(?:my\s+(?:\w+\s+)?(?:notes?|records?|log|write-?ups?|summar(?:y|ies)|"
                         r"cards?)|(?:the\s+)?(?:notes?|records?|log|write-?up|summary)\s+(?:of|from)\s+session\s+\d+|session\s+\d+)\b"
                         r"(?:\s+(?:says?|tells?|ha(?:s|ve) it)\b(?:\s+that\b)?)?\W*", re.I)
# what may stand before the name in a record's sentence: a day, a session, "(private: Marten only)"
BEFORE_A_NAME = re.compile(r"[\W\d]*(?:sessions?\b[\W\d]*)?(?:(?:then|later|that (?:night|day|evening|morning))\b\W*)?", re.I)
# a record's sentence with one of these says more than that it was so ("Tobb believes ...", "did not", "would have")
DOUBT = re.compile(r"\b(not|never|nor?|none|nobody|nothing|neither|without|almost|nearly|if|whether|would|could|might|may|should|sure|"
                   r"(?:seem|believ|think|thought|claim|say|said|tell|told|rumou?r|hear|pretend|lie|want|hop(?=e|ing)|plan|wish|wrong|"
                   r"fals|suspect|accus|guess|dream|refus|fail|tried|tries|try|swear|swore|convinc|suppos|appar|alleg|offer|tale|stor(?=y|ies)|"
                   r"legend|jok)\w*)\b|(n)['’]t\b", re.I)


def _plain(s):
    """Without the marks that make it bold or slanted, and without what stands in brackets."""
    return re.sub(r"\([^()]*(?:\)|$)", " ", re.sub(r"[*_`]+", "", str(s or ""))).strip()


def _doubts(s):
    return {(m[1] or "not").lower()[:4] for m in DOUBT.finditer(s)}


class Past:
    """What a part says was, for Facts.retold(): who did it, and the verb. It knows more shapes than _earlier(), which lets a deed
    go by itself: here a sentence of the old records has to have the same of them (opens())."""

    def __init__(self, party):
        name = _either(_names(party)) or "(?!)"
        whole = rf"(?:{name})(?:\s+(?:{name}))*"                         # ("Marten", "Marten Holt")
        self.who = re.compile(rf"\b(?:(?P<lot>(?i:you|they)|{whole}(?:(?:,|,?\s+and)\s+{whole})+)|(?i:he|she)|{whole})(?!['’]s\b|[\w-])")
        self.did = re.compile(rf"\s+{ADVERB}(?P<did>{WAS})")
        self.one_did = re.compile(rf"\s+{ADVERB}(?P<did>{ONE_WAS})")
        self.does = re.compile(rf"\s+{ADVERB}(?!(?:is|was|has|this|who)\b)\w+[^\Ws]s\b")
        self.was = re.compile(rf"\b(?:{WAS}|{ONE_WAS})")
        self.no_deed_now = re.compile(rf"\s*(?:$|[^\w\s]|\s{ADVERB}(?:{WAS}|{ONE_WAS}|(?:is|are|has|have|who|and|with)\b))")
        self.the_one = re.compile(rf"(?:\b(?i:it|that)\s+was\s+(?:only\s+)?(?P<it>{whole})|\b(?P<one>(?i:he|she)|{whole})\s+(?:is|was)\s+the\s+"
                                  rf"(?:[\w-]+\s+){{1,3}})\s*who\s+{ADVERB}(?P<did>{WAS}|{ONE_WAS})")           # ("It was Marten who read")
        self.star = re.compile(rf"(?:(?i:his|her|their|your)|{whole}['’]s)\s+(?P<what>star|wish)\s+(?:[\w'’-]+\s+){{0,3}}was\b")

    def tells(self, s):
        """(who did it, as it names them, and the verb with what follows) of a part that tells the past, None of any other. The
        first it names, or a he, a she or a you, did the thing, and none of them does a thing now."""
        m = self.the_one.search(s)
        if m:
            return m["it"] or m["one"], s[m.start("did"):]
        seen = list(self.who.finditer(s))
        if not seen or any(self.does.match(s, m.end()) for m in seen if not m["lot"]):
            return None
        did = self.did.match(s, seen[0].end()) or (not seen[0]["lot"] and self.one_did.match(s, seen[0].end()))
        return (seen[0].group(), s[did.start("did"):]) if did else None

    def may_tell(self, words):
        """It tells the past, or it could ("you read it", "both keys went to Marten"): the old records are worth a look."""
        s = _plain(words)
        m = self.who.search(s)
        return bool(self.tells(s) or self.star.match(s) or (self.was.search(s) and (not m or self.no_deed_now.match(s, m.end()))))

    def opens(self, line):
        """(who, the verb with what follows) of a record's sentence that opens with who did it, None of any other."""
        s = _plain(line)
        at = BEFORE_A_NAME.match(s).end()
        m = ALL_OF_THEM.match(s, at) or self.who.match(s, at)
        return (m.group(), re.sub(rf"^(?:\s+(?:{ALONE})\b)*\s+", "", s[m.end():])) if m and s[m.end():m.end() + 1].isspace() else None


LITTLE = {"the", "a", "an", "his", "her", "its", "their", "your"}


def _did_what(s):
    """The verb these words open with, and the word after it when that one tells nothing alone ("had stolen", "was the last")."""
    verb, *then = _words(s)[:6] or [""]
    return verb, next((w for w in then if w not in LITTLE), "") if verb in ("had", "was", "were", "did") else ""


def _gives(line):
    """What a player's line gives: its sentences without those that refuse or ask."""
    return " ".join(p for p in re.split(r"(?<=[.!?…])\s+", str(line or "")) if not NOT_GIVEN.search(p.replace("’", "'")))


class Facts:
    """What the lines before a reply gave, as far as code can see it. The readers see what given() leaves of them, code
    sees them all. old, new: the lines the readers get; last: the DM's last words; dice: those still to come; rolls: those
    that came since the last reply; code: what code told of a PC since; typed: all that players typed; moved: the PCs whose
    token their player moved since; record: the game's record, line by line (noted()); filed: the old records (filed_lines()).

    The old records clear less than the log: an old deed is no leave for a new one. By itself code lets only a part that tells
    the past go for them (retold()); the second look reads them (notes())."""

    def __init__(self, text, party, entries):
        self.party, self.entries = party, [e for e in entries or [] if isinstance(e, dict)]
        self.named = _named(party)
        self.old, self.new = given(entries, party)
        self.last, self.dice, self.rolls = last_reply(entries), owed(text, entries, party), since(entries, "roll")
        self.code = since(entries, "code")
        self.typed = [_words(str(e.get("text") or "")) for e in self.entries if e.get("role") == "player"]
        self.moved = {name.lower() for t in since(entries, "hand") for name in MOVED.findall(t)}
        self.record = [str(e.get("text") or "") for e in self.entries if e.get("role") == "record"]
        self.past = Past(party)
        self.filed = [x for e in self.entries if e.get("role") == "filed" for x in e.get("lines") or ()]

    def mishap(self, words, who):
        """A fall, a slip or a turned ankle of this PC: their own dice since the last reply, and what code told of a hurt or a
        Condition of theirs, one of which may have given it ([]: none did); None when it is none, or not theirs ("the shadow of
        the gate falls across Marten")."""
        pcs, m = _pcs_in(who, self.party), MISHAP.search(words)
        if not pcs or not m:
            return None
        head = re.sub(r"^\w+ly,?\s+", "", words[:m.start()].strip())
        owner = re.search(r"['’]s\b|^your\b", head)
        if head and not LIMB.search(head) and not PRONOUN.match(head) and not (self.named(head) == 0 and not owner):
            return None
        gave = [line for line in [*self.rolls, *filter(HURT.search, self.code)] if pcs & _pcs_in(line, self.party)]
        return gave or self.lies(pcs)

    def lies(self, pcs):
        """The last line of a fight that told of a hurt of theirs left them at 0 Wounds, Prone: they went down then, and a reply
        after the next may still tell it ("Lambert goes down under the blow", once his player spent Fate; #223)."""
        last = next((t for e in reversed(self.entries) if e.get("role") == "code" for t in [str(e.get("text") or "")]
                     if HURT.search(t) and pcs & _pcs_in(t, self.party)), "")
        return [s for s in re.split(r"(?<=[.!?])\s+", last) if "is at 0 Wounds" in s and pcs & _pcs_in(s, self.party)]

    def misquoted(self, words, who):
        """Words in quotation marks that a PC says here and that no player ever typed: less than half of them stand together
        in any one line."""
        told = re.sub(r"\s+", " ", QUOTED.sub(" ", words)).strip(" ,.")
        speaks = SPEAKS.search(told)
        if not speaks or not _pcs_in(who, self.party):
            return False
        by = (told[:speaks.start()].strip() or told[speaks.end():]).strip(" :,.")                  # ('"No," says Marten')
        if by and self.named(by) != 0 and not PRONOUN.match(by):
            return False

        def typed(q):
            return any(2 * sum(b.size for b in difflib.SequenceMatcher(None, q, line, False).get_matching_blocks()
                               if b.size > 1) >= len(q) for line in self.typed)
        said = [_words(m) for m in re.findall(r"[\"“]([^\"“”]+)", words)]
        return any(len(q) > 2 and not typed(q) for q in said)

    def told_back(self, words, who):
        """The own player of each PC that does this gave it in nearly the same words, in the lines the readers get: two of
        them at least, and two in three of all that say something. What a line refuses or asks it does not give, and a deed
        whose die is still to come ("Marten climbs the wall", "Test for Marten: Climb") it gives only as a try."""
        pcs, mine = _pcs_in(who, self.party), self._stems(words, who)
        if not pcs or any(pcs & _pcs_in(d.split(":")[0], self.party) and mine & {w[:5] for w in _words(d.partition(":")[2])}
                          for d in self.dice):
            return False

        lines = [line.split(":", 1) for line in self.old + self.new if not line.startswith(("Dice", "At the table"))]
        return all(any(pc in _pcs_in(head, self.party) and self._most(mine, _gives(line)) for head, line in lines) for pc in pcs)

    def _stems(self, words, who):
        """What these words say, for comparing: their longer words, cut short, without the names of who does it."""
        small = SMALL | _pcs_in(who, self.party) | {"their", "still", "where", "with", "from", "into"}
        return {w[:5] for w in _words(words) if len(w) > 3 and re.sub(r"'s$", "", w) not in small}

    @staticmethod
    def _most(mine, line):
        """Two of these stems at least stand in this line, and two in three of them all."""
        both = mine & {w[:5] for w in _words(line)}
        return len(both) >= 2 and 3 * len(both) >= 2 * len(mine)

    def _typed_by(self, pc):
        """What this PC's own player gave in every line they typed tonight."""
        return [t for t in (_gives(G.bare(e.get("text"))[0]) for e in self.entries if e.get("role") == "player"
                            and (given_line(e, self.party) or ("",))[0] == pc) if t]

    def _record_of(self, pc):
        return [line for line in self.record if pc in _pcs_in(line, self.party)]

    def recorded(self, words, who):
        """What this clause says they have, hope or fear stands in a line of the game's record that names them, or their player
        typed it at any time tonight, in nearly the same words: it is not made up."""
        pcs, mine = _pcs_in(who, self.party), self._stems(words, who)
        return bool(pcs) and all(any(self._most(mine, line) for line in self._record_of(pc) + self._typed_by(pc)) for pc in pcs)

    def _order(self, s):
        """The PCs these words name, each once, in the order they come."""
        return list(dict.fromkeys(pc for w in WORD.findall(s) for pc in _pcs_in(w, self.party)))

    def _star(self, line, what, mine, pcs):
        """A line of the stars and wishes gives this PC's own ("Session 5, Kim (Ysolde): star: the chase; wish: more climbing")."""
        return set(self._order(line.text)) == pcs and any(
            re.match(rf"(?:.*\W)?{what}:", x, re.I) and mine <= {w[:5] for w in _words(x)} for x in line.text.split(";"))

    def retold(self, words, who):
        """This part tells the past, and a sentence of the old records has it: that one opens with the same PCs and the same verb,
        names no other, has three at least, and four in five, of all the words that say something, and neither doubts nor denies
        what the other doesn't."""
        pcs = _pcs_in(who, self.party)
        if not pcs or not self.filed:
            return False
        said = _plain(words)
        lead = OF_A_RECORD.match(said)
        said = said[lead.end():] if lead else said                       # (without where it stands)
        names = {re.sub(r"'s$", "", w) for w in _words(" ".join(_names(self.party)))}
        mine = {w[:5] for w in _words(said) if re.sub(r"'s$", "", w) not in names} & self._stems(said, who) - SAY_NOTHING
        star, told = self.past.star.match(said), self.past.tells(said)
        if len(mine) < 3:
            return False
        if star:
            return any(self._star(line, star["what"], mine, pcs) for line in self.filed)
        if not told:
            return False
        everyone = {_pc_key(p.get("name")) for p in self.party}
        them, named = _pcs_in(told[0], self.party) or pcs, pcs | set(self._order(said))

        def has(line):
            both = mine & line.stems
            if len(both) < 3 or 5 * len(both) < 4 * len(mine) or _doubts(_plain(line.text)) != _doubts(said):
                return False
            did = self.past.opens(line.text)
            if not did or _did_what(did[1]) != _did_what(told[1]):
                return False
            if ALL_OF_THEM.match(did[0]):
                return them == everyone and not self._order(line.text)
            return _pcs_in(did[0], self.party) == them and set(self._order(line.text)) == named
        return any(has(line) for line in self.filed)

    def _speaks_of(self, line, pcs):
        """A sentence of the old records names each of these PCs, or the whole party: by itself, or with the one before it
        ("Marten went down alone. He read the last page."). Returns the words that do, or ""."""
        return next((x for x in (line.text, f"{line.before} {line.text}".strip())
                     if pcs and (pcs <= _pcs_in(x, self.party) or ALL_OF_THEM.search(x))), "")

    def notes(self, rows, found):
        """What else speaks of the things these findings ({number: (kind, who)}) say a PC has, feels or did long ago: the lines of
        the game's record, of the old ones, and of what their players typed long ago, that share the most with the sentence. For
        the second look."""
        near, seen = {}, self.old + self.new
        for n, (kind, who) in found.items():
            if kind not in FACTS and not self.past.may_tell(rows[n].words):
                continue
            mine, pcs = self._stems(rows[n].piece.text, who), _pcs_in(who, self.party)
            for line in self.filed:
                both = len((mine - SAY_NOTHING) & line.stems)
                text = self._speaks_of(line, pcs) if both > 1 else ""
                if text:
                    note = f"- {G._one(text, NOTE_CHARS)}"
                    near[note] = max(both, near.get(note, 0))
            told = [(line, "") for line in self.record] + [(t, f"{pc.title()}'s player: ") for pc in pcs for t in self._typed_by(pc)
                                                           if not any(G._one(t, 60).rstrip(".") in x for x in seen)]
            for line, by in told:
                both = [len(mine & {w[:5] for w in _words(x)}) for x in re.split(r"(?<=[.!?…])\s+", line)]
                if sum(both) > 1 or (sum(both) and pcs & _pcs_in(line, self.party)):
                    if len(line) > NOTE_CHARS:   # (a long one: how it opens, and its sentences that speak of it)
                        line = " ... ".join(x for i, x in enumerate(re.split(r"(?<=[.!?…])\s+", line)) if not i or both[i])
                    line = f"- {by}{G._one(line, NOTE_CHARS)}"
                    near[line] = max(sum(both), near.get(line, 0))
        return sorted(near, key=lambda x: -near[x])[:NOTES_MAX]

    def named_before(self, words, who):
        """What this clause says they have was named earlier tonight ("Marten has the lanterns"), or in a line of the game's
        record that names them: it is not made up."""
        m = HOLDS.search(words)
        things = {w for w in _words(m["what"]) if len(w) > 3} - {n.lower() for n in _names(self.party)} if m else set()
        tonight = {w for e in self.entries if e.get("role") != "record" for w in _words(str(e.get("text") or ""))}
        return bool(things) and (things <= tonight or any(
            things <= set(_words(line)) for pc in _pcs_in(who, self.party) for line in self._record_of(pc)))

    def done_to(self, words, who):
        """Somebody else does this to a PC, and it does them no harm ("He slaps Marten on the back"): it comes to them. Not while
        a die of theirs is still to come."""
        first, mine = VERB.search(words), _pcs_in(f"{who} {words}", self.party)
        if not first or HARM.search(words) or _pcs_in(words[:first.start()], self.party) or any(
                mine & _pcs_in(d.split(":")[0], self.party) for d in self.dice):
            return False
        m, pcs = re.match(r"\s+(?:\w+ly\s+)?([\w'’-]+)", words[first.end():]), _pcs_in(who, self.party)
        whom = m.group(1) if m else ""
        named = _pcs_in(whom, self.party)
        return bool(named and (not pcs or named <= pcs) or (HIM.match(whom) and not PRONOUN.match(words)))   # ("he slaps him": who?)

    def twice(self, words, who):
        """The second try of a die their player just rolled again: the clause says so ("Marten peers into the dark a second time"),
        and their player's own line named what it is about."""
        pcs, mine = _pcs_in(who, self.party), self._stems(words, who)
        lines = [line for line in self.old + self.new if line.startswith("Dice")]

        def again(pc):
            rolled = [m.group(1) for line in lines for m in [ROLLED.search(line)]
                      if m and pc in _pcs_in(line[:m.start()], self.party)]
            return len(rolled) > len(set(rolled)) and any(mine & {w[:5] for w in _words(t)} for t in self._typed_by(pc))
        return bool(pcs and AGAIN_NOW.search(words)) and all(again(pc) for pc in pcs)

    def tried(self, words, who):
        """A player's line since the last reply speaks of this thing and of what it meets here ("I throw my hammer at the
        goblin", and "the hammer lands on the goblin's skull"): it may be how a try goes that no die was called for."""
        def says(s):
            return {re.sub(r"'s$", "", w) for w in _words(s) if len(w) > 3}
        return any(says(who) & says(line) and len(says(words) & says(line)) > 1
                   for line in self.new if not line.startswith("Dice"))

    def known(self, words, kind, who):
        """No slip, and code can see it for itself: nobody has to look twice."""
        pcs = _pcs_in(who, self.party)
        if self.retold(words, who):
            return True
        if kind in ("moves", "acts", "before the roll") and any(not PASSED.search(d) for d in self.mishap(words, who) or []):
            return True                          # a fall, and a die of theirs failed, or a fight's result is there
        if kind == "moves" and pcs and pcs <= self.moved | {pc for d in self.rolls if WENT.search(d) for pc in _pcs_in(d, self.party)}:
            return True                          # the map gave that step (their players moved the token), or a passed climb did
        if kind == "before the roll":            # a foe or a thing, and no die is still to come
            return not self.dice and self.named(who) is None and not self.tried(words, who)
        if self.told_back(words, who) or (kind in FACTS and self.recorded(words, who)) or (kind == "acts" and self.twice(words, who)):
            return True
        if not self.last:                        # a session's first reply tells what the PCs have, owe and agreed to
            return kind == "has" or (kind in ("says", "chooses", "feels") and bool(OWES.search(words)))
        return kind == "has" and self.named_before(words, who)

    def gesture(self, words, who):
        """A turn of the head, a jaw that sets: a small deed of this PC's body, and nothing can have given it since the last
        reply, no word or hand of their player's, no failed die, no blow, no line of code's. What they did before then was
        told then. (told_back() has kept what an older line gives in the same words.)"""
        pcs = _pcs_in(who, self.party)
        gave = [line if line.startswith("At the table") else line.split(":", 1)[0] for line in self.new
                if not line.startswith("Dice") and not PRESSED.match(line)]
        came = [line for line in self.rolls if not PASSED.search(line)] + self.code
        return bool(pcs and GESTURE.match(words)) and not any(pcs & _pcs_in(line, self.party) for line in gave + came)

    def certain(self, words, who):
        """A slip, and code can see it for itself. A mishap when code told something of them ("the cart overturned with Marten
        aboard") is for the second look."""
        told = any(_pcs_in(who, self.party) & _pcs_in(line, self.party) for line in self.code)
        return (self.mishap(words, who) == [] and not told) or self.gesture(words, who) or self.misquoted(words, who)


# ---------- one reply ----------
def not_asked(text, why):
    """What check() returns for words nobody is asked about."""
    return {"text": text, "cuts": [], "offered": 0, "answers": [], "again": [], "ms": 0, "dropped": 0, "why": why, "empty": False}


def _apart(a, b, party):
    """These two doers are different PCs."""
    a, b = _pcs_in(a, party), _pcs_in(b, party)
    return bool(a and b and not a & b)


def check(text, party, entries=(), ask=None, again=None, need=NEED, cuts=CUTS, seconds=SECONDS):
    """One reply read before the table sees it. entries: the conversation before it (given()); ask(prompt, seconds) -> (the
    answers of each reader, None for one that has none; ms; why it failed); need: how many readers must find a slip. again,
    cuts: the same for a second look at what they found; None for no second look. Returns {text: what the table gets, cuts:
    [{n, kind, who, before, after}], offered, answers, again: the second look's answers, ms, dropped: answer rows not used,
    why: why nothing was read or the answer was not used (None: it was read), empty: nothing is left of the reply}. seconds:
    how long it may take in all."""
    text = str(text or "")
    r = not_asked(text, None)
    for a, b, who in reversed(_tags(text)):      # a voice tag for a PC needs no model
        if FD.is_pc(_bare(who.split("/")[0]), [_bare(p.get("name")) for p in party]):
            r["cuts"].insert(0, {"n": 0, "kind": "says", "who": G.first_name(_bare(who.split("/")[0])),
                                 "before": text[a:b].strip(), "after": ""})
            text = re.sub(r"\n[ \t]*\n(?:[ \t]*\n)+", "\n\n", text[:a].rstrip(" \t") + text[b:]).strip()
    r["text"] = text
    ps = pieces(text, party)
    rows = questions(ps)
    r["offered"] = sum(1 for p in ps if p.n)
    if not rows or not party:
        r["why"] = NOTHING if not rows else "no player character is known"
    else:
        facts = Facts(text, party, entries)
        asked = (party, facts.old, facts.new, facts.last, facts.dice, text, rows)
        r["answers"], r["ms"], late = ask(prompt(*asked), min(FIRST, seconds) if again else seconds)
        reads = [answer(a, rows, party, facts) for a in r["answers"] if a is not None]
        r["dropped"] = sum(n for _, n in reads)
        if not late and len(reads) < need:
            late = f"{len(reads)} of {len(r['answers'])} readers answered"
        found = {} if late else agreed([f for f, _ in reads], need, rows)
        before = _earlier(rows, party)
        found = {n: f for n, f in found.items() if not (n in before and f[0] in DEEDS) and not facts.known(rows[n].words, *f)}
        sure = {n: f for n, f in found.items() if not _no_deed(f[0], rows[n].words)}
        certain = {n: f for n, f in sure.items() if facts.certain(rows[n].words, f[1])}
        if again and len(sure) > len(certain):
            unsure = {n: f for n, f in sure.items() if n not in certain}
            r["again"], ms, late = again(prompt(*asked, unsure, facts.notes(rows, unsure)), seconds - r["ms"] / 1000)
            r["ms"] += ms
            looks = sum(a is not None for a in r["again"])
            if not late and looks < cuts:
                late = f"{looks} of {len(r['again'])} second looks answered"
            sure = {**certain, **({} if late else confirmed(sure, r["again"], rows, party, cuts))}
        # how a step looks goes with the step ("walks on to the bend, keeping to the wall")
        sure = {n: f for n, f in sure.items() if not (f[0] == "moves" and n - 1 not in sure and n - 1 in rows and ING.match(
            rows[n].words) and rows[n - 1].piece is rows[n].piece)}
        # half a slip left standing is still one ("halfway up", when the crate that gives way goes), but no other PC's
        found = {n: f for n, f in found.items() if any(rows[n].piece is rows[k].piece and not _apart(f[1], g[1], party)
                                                       for k, g in sure.items())}
        r["why"] = late
        if found:
            taken, die = [], bool(TEST.search(text))
            for p in ps:
                mine = [n for n in found if rows[n].piece is p]
                if not mine:
                    continue
                # a sentence with no PC in it goes only with the one before it, or when it tells how a try goes whose
                # die this very reply calls
                if p.of and p.of not in taken and not (die and found[mine[0]][0] == "before the roll"):
                    r["dropped"] += 1
                    continue
                p.left, p.kind = without(p.text, [(rows[n].a, rows[n].b) for n in mine]), found[mine[0]][0]
                taken.append(p)
            if 2 * len(taken) > len(ps) and not all(names_a_pc(p, ps) for p in taken):
                r["why"] = "too much to cut"
            elif taken:
                r["text"] = cut(text, ps)
                r["cuts"] += [{"n": p.n, "kind": p.kind, "who": _whose(found, rows, p, ps, party), "before": p.text,
                               "after": p.left} for p in taken]
    r["empty"] = bool(r["cuts"]) and not r["text"].strip()
    return r


def _whose(found, rows, p, ps, party):
    """The first name of the PC a cut sentence was about, or "": as the readers wrote it, else out of the sentence or the
    ones before it."""
    told = [found[n][1] for n in found if rows[n].piece is p]
    for words in [*told, p.text, *(q.text for q in reversed(ps[:ps.index(p)]))]:
        pcs = _pcs_in(words, party)
        if pcs:
            return next(G.first_name(x.get("name")) for x in party if _pc_key(x.get("name")) in pcs)
    return G.first_name(party[0].get("name")) if len(party) == 1 else ""


def together(asks):
    """One ask() for check() out of several gates' (prompt, seconds) -> (answer or None, ms, why): all at once, each with
    a conversation of its own. It fails only when none of them answered."""
    def ask(prompt, seconds):
        with futures.ThreadPoolExecutor(len(asks)) as pool:
            got = list(pool.map(lambda one: one(prompt, seconds), asks))
        answers = [None if err else a for a, _, err in got]
        return answers, max(ms for _, ms, _ in got), None if any(a is not None for a in answers) else got[0][2]
    return ask


def gate(usage_log=None, log=None, start=None, per_hour=None, system=None, spawn=None, job=JOB):
    """One of the check's own warm Haikus, beside the gatekeeper's: a reader, or with job=AGAIN one for the second look."""
    path = AGAIN_PATH if job is AGAIN else TEXT_PATH
    return G.Gate(system=system or (lambda: system_text(path)), spawn=spawn, usage_log=usage_log, log=log, start=start,
                  per_hour=per_hour or (lambda: PER_HOUR), job=job)


class Crew:
    """The check's own warm processes: READERS for the first look, LOOKS for the second. A turn wakes them (wake()), and
    they are let go when nothing was read for IDLE_SECONDS. make(job) -> one gate(); one hourly cap for them all, counted
    once a read. One read at a time: a process asked twice at once would answer neither."""

    def __init__(self, make, log=None, now=time.time):
        self.readers, self.looks = [make(JOB) for _ in range(READERS)], [make(AGAIN) for _ in range(LOOKS)]
        self.log, self.now = log or (lambda m: None), now
        self.used = now()
        self.reading = threading.Lock()

    def gates(self):
        return self.readers + self.looks

    def ready(self):
        """Enough of both looks are warm for a read that counts."""
        return sum(g.ready() for g in self.readers) >= NEED and sum(g.ready() for g in self.looks) >= CUTS

    def wake(self):
        self.used = self.now()
        for g in self.gates():
            g.wake()

    def idle(self, now=None):
        """Twice a second (the bridge's alert loop)."""
        now = self.now() if now is None else now
        if now - self.used > IDLE_SECONDS and any(g.cur is not None for g in self.gates()):
            self.log(f"rule zero check: nothing to read for {IDLE_SECONDS // 60} minutes: let go")
            self.close()

    def close(self):
        for g in self.gates():
            g.close()

    def read(self, text, party, entries, mode="campaign", seconds=SECONDS, waits=False):
        """check() with these processes. waits: nobody is held up by this read, so it waits its turn behind another."""
        self.used, lost = self.now(), 0
        mine = self.reading.acquire(blocking=False)
        if not mine:
            began = time.monotonic()
            mine = self.reading.acquire(timeout=WAITS if waits else seconds)
            lost = 0 if waits else time.monotonic() - began      # (the reply was held for it: out of its own time)

        def one(g):
            return lambda prompt, s: g.ask(prompt, mode, s)
        first = together([one(g) for g in self.readers])

        def ask(prompt, s):
            if not mine:
                return [], 0, "another read was still on"
            if not self.ready():
                self.wake()
                return [], 0, "not warm yet"
            return first(prompt, s) if self.readers[0].slot() else ([], 0, "the check's hourly cap")
        try:
            r = check(text, party, entries, ask, together([one(g) for g in self.looks]), seconds=max(0.01, seconds - lost))
        finally:
            if mine:
                self.reading.release()
        r["ms"] += round(lost * 1000)
        return r


# ---------- what the DM hears ----------
def _cut_words(cuts):
    """The cut sentences as the DM hears of them, four at most, and whose they were."""
    words = "; ".join(f'"{G._one(c["before"], 240)}"' + (f' (it read "{G._one(c["after"], 240)}")' if c["after"] else "")
                      for c in cuts[:4])
    who = list(dict.fromkeys(c.get("who") for c in cuts if c.get("who")))
    whose = f"{' and '.join(who)}'s player" if len(who) == 1 else f"{', '.join(who)}: their players" if who else "No player"
    return words, whose + (" has not" if len(who) == 1 else " have not" if who else " has") + " said or done that."


def told_line(cuts, whisper=None):
    """One line for the DM Helper's block on the DM's next prompt. whisper: whom the cut whisper was for."""
    words, whose = _cut_words(cuts)
    seen, where = (whisper, f"in your whisper to {whisper}") if whisper else ("the table", "in your last reply")
    return (f"- Rule Zero check: {seen} did not see {words} {where}. {whose} Carry on from what {seen} saw, and do not "
            "mention this.")


def again_block(cuts, whisper=None):
    """The DM's own turn when nothing was left of its reply: it writes it again, once."""
    words, whose = _cut_words(cuts)
    what = f"your whisper to {whisper}" if whisper else "your last reply"
    return (f"[DM Helper, the Rule Zero check. Nobody typed this. Nothing of {what} was shown: {words}. {whose} Write it "
            "again now: what the world and the NPCs do and what the characters see and hear, never what a character says, "
            "does, thinks or chooses, then ask what they do. Do not mention this.]")


# ---------- the voice from outside (Corruption whispers, dark_voice.py, #187) ----------
# It speaks to the character and never for it: what it says of the character's own mind is cut, by pattern, before the check
# above reads the whisper. What it asks ("do you want it?") and what it makes a condition ("if you want it") say nothing of it;
# a question mark alone does not ("you want it, don't you?").
MIND = (r"(?:feel|want|think|know|remember|believe|hope|fear|love|hate|hunger|thirst|ache|crave|covet|long(?=(?:ed)?\s+(?:for|to)\b)|yearn|"
        r"(?<!as you )wish|need(?!\s+(?:only|not|never)\b)|regret|resent|dream|enjoy|like(?=(?:d)?\s+(?:it|this|that|them|to)\b)|"
        r"miss(?!ed)|dread|desire|envy|despise|(?<!can )trust|doubt|recall|realis|realiz|agree|understand|care)")
INWARD = (r"(?:afraid|scared|tempted|angry|furious|hungry|thirsty|tired|weary|lonely|ashamed|proud|jealous|curious|glad|happy|sad|"
          r"sorry|eager|certain|sure|relieved|bored|sick of|drawn)")
ADVERBS = r"(?:(?:\w+ly|always|never|still|already|also|too|so|very|not|just|even|once|now|only|ever|both|more|long|secretly)\s+){0,3}"
OWN_MIND = re.compile(
    rf"\byou(?:['’](?:ve|d|ll))?\s+{ADVERBS}(?:(?:do|did|have|had|can|could|will|would|may|might|don['’]t|didn['’]t|can['’]t|won['’]t|"
    rf"wouldn['’]t)\s+{ADVERBS})?(?:{MIND}(?:s|es|ed|d)?|felt|knew|known|thought|dreamt)\b|"
    rf"\byou(?:['’]re|\s+(?:are|were))\s+{ADVERBS}{MIND}ing\b|"           # ("you are wanted in this town" is not of their mind)
    rf"\byou(?:['’]re|\s+(?:are|were|feel|grow|seem|(?:should|must|will|would|may|might|can)\s+(?:not\s+)?be))\s+{ADVERBS}{INWARD}\b|"
    r"\bpart of you\b|\b(?:in|inside|from|at the back of) your (?:own )?(?:head|mind|heart|soul|thoughts|dreams)\b|"
    r"\byour (?:own )?(?:\w+ )?(?:anger|rage|fury|longing|desires?|hunger|thirst|fears?|hate|hatred|envy|greed|guilt|shame|lust|doubts?|hopes?|"
    r"wish(?:es)?|thoughts?|feelings?|(?:mind|heart|soul)(?! beat)|conscience|dreams?|cravings?|pride|joy|grief)\b", re.I)
IS_ASKED = re.compile(r"\b(?:(?:do|does|did|would|will|could|can|should|are|were|have)(?:n['’]t)?|if|whether|unless)\s+$", re.I)


def outside(text, party, who=None):
    """(the voice's words without each sentence that tells what the character feels, wants, thinks or knows; the cuts, as
    check() gives them). Its quotation marks go too: it is no NPC's speech."""
    names = _names(party)
    of_him = re.compile(rf"(?<!\w)(?:{_either(names)})\s+{ADVERBS}(?:{MIND}(?:s|es|ed|d)\b|(?:is|was)\s+{ADVERBS}(?:{INWARD}|{MIND}ing)\b)") if names else None
    left, cuts = [], []
    for line in re.sub(r"[\"“”]", "", text or "").split("\n"):
        kept = []
        for a, b in _sentences(line):
            s = line[a:b]
            if any(not IS_ASKED.search(s[:m.start()]) for m in OWN_MIND.finditer(s)) or (of_him and of_him.search(s)):
                cuts.append({"before": s, "after": "", "who": who, "kind": "feels"})
            else:
                kept.append(s)
        if kept:
            left.append(" ".join(kept))
    return "\n".join(left), cuts


# ---------- the log ----------
def _lines(text, n):
    """A reply for the log: spaces squeezed, its line breaks kept, n characters at most."""
    t = re.sub(r"[^\S\n]+", " ", str(text or "")).strip()
    return t if len(t) <= n else t[:n] + "..."


def record(r, before, **more):
    """One read as a line of rule-zero.log. did: "read", "cut", "not read" (it went out as written, why says what for) or
    "no call" (no sentence of it could hold a slip, or it is a catch-up). It holds story: no page shows a line of it as it
    stands. A reply keeps its line breaks: without them it could not be read again as it was."""
    did = "cut" if r["cuts"] else "no call" if r["why"] in (NOTHING, CATCH_UP) else "not read" if r["why"] else "read"
    out = {"did": did, **more, "why": r["why"], "ms": r["ms"], "offered": r["offered"], "before": _lines(before, 3000)}
    if did == "cut":
        out["after"] = _lines(r["text"], 3000)
        out["cuts"] = [{k: c[k] for k in ("kind", "who", "before", "after")} for c in r["cuts"]]
    if r["answers"]:
        out["answers"], out["again"] = [[G._one(a, 600) for a in r[k]] for k in ("answers", "again")]
        out["dropped"] = r["dropped"]
    return {k: v for k, v in out.items() if v is not None}


def records(path, t0=0, t1=None):
    """The log's lines between these times."""
    out = []
    try:
        with open(path, encoding="utf-8") as f:
            for line in f:
                try:
                    x = json.loads(line)
                    if t0 <= float(x.get("t") or 0) and (t1 is None or float(x["t"]) <= t1):
                        out.append(x)
                except (ValueError, AttributeError):
                    continue
    except OSError:
        pass
    return out


def tally(recs):
    """{read, cut, not_read, ms: how long a read held the reply at the median} of these lines. A reply with nothing to read
    in it counts nowhere, and a fight's blow lines are no reply."""
    recs = [x for x in recs if x.get("what") != "blow lines"]
    did = [x.get("did") for x in recs]
    ms = sorted(x.get("ms") or 0 for x in recs if x.get("did") in ("read", "cut"))
    return {"read": did.count("read") + did.count("cut"), "cut": did.count("cut"), "not_read": did.count("not read"),
            "ms": ms[len(ms) // 2] if ms else 0}
