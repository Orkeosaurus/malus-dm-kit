"""A character whose wound is Death, and whose player has not said yet what Fate does about it (2027-01-02, issue #230;
brief fifth-night-slips.md in project-files/briefs/).

Code tells the DM that a wound is Death and that Fate can save the character: whether it does, and which way (Core p. 170),
is the player's word alone. The DM told four of seven characters dead first, and once took the choice as passed though the
reply that asked had been held back, so nobody had been asked at all. bridge_dying.py keeps the open choices; this module
knows the words:
  - while a choice is open, a sentence that calls that character dead, says that no Fate was spent or asks the player for a
    last moment is not shown;
  - where nothing is left that asks the player, code asks, in the book's words (question());
  - a turn that ends with nobody asked puts that on top of the DM's next prompt (unasked()).

Pure: test_dying.py. Generic: no campaign, PC or player is named here.
"""
import re

import working_notes as WN

KEEP_S = 30 * 60           # a choice nobody speaks of for this long is no longer held open by code
# fight-words.js deathLine and blowLands: the line says that nobody has chosen, and names the character in the DM's own line for it
OPEN = re.compile(r"\bis Death, and nobody has chosen yet\b.*?\"> Do: fate ([^\",\n]+), another day\"", re.S)
LINE = re.compile(r"^[ \t]*>\s*\**\s*Do\s*\**\s*:\s*fate\s+([^,\n]+),", re.I | re.M)          # the DM's line that carries the choice out
WAYS = re.compile(r"\banother day\b|\bhow did that miss\b", re.I)
# a player's words that settle it: a way, Fate spent or not, or the character let go
SPENDS = re.compile(r"\b(?:spends?|uses?|burns?|takes?|keeps?|saves?|no|without)\b[^.!?]*\bfate\b", re.I)
LETS_GO = re.compile(r"\b(?:lets?|leaves?) (?:me|him|her|them|it|[A-Z][\w-]+)\b[^.!?]*\b(?:die|go|be|stand)\b|\b(?:I|[Hh]e|[Ss]he|[Tt]hey) (?:dies?|lives?|survives?|stays? dead)\b")

_SO = r"(?:(?:now|already|truly|simply|quite|stone|clearly|plainly) )*"
_DEAD = re.compile(rf"(?: (?P<gap>[^.!?\n;:,]{{1,50}}?) and)? {_SO}(?:(?:is|are|was|were|lies|lie|falls?|drops?|goes|stays?|remains?) {_SO}dead"
                   r"|dies|died|(?:has|have) died|(?:is|was|are|were) (?:killed|slain|no more)|breathes? (?:his|her|their) last)\b", re.I)
# a name behind one of these is not who the sentence tells of: "the orc over Lambert falls dead", "the goblin beside him is dead"
ASIDE = re.compile(r"(?:\b(?:over|beside|behind|near|by|with|from|at|on|upon|under|above|below|before|against|to|towards?|of|facing|fighting|holding|past|around"
                   r"|onto|into|like|than|between|about|across|through)|(?<!,)\s\bfor) $", re.I)
ANOTHER = re.compile(r"\b(?:who|that|which|as|while|when|until|where)\b", re.I)        # "Lambert hits the goblin that staggers and dies"
NOT_SPENT = re.compile(r"\bno fate (?:points? )?(?:was|is|were|has been|gets?) (?:spent|used|burned)\b"
                       r"|\b(?:did|does|has|have|do)(?: not|n['’]t) (?:spend|spent|use|used|burn|burned) (?:any |a |the |their |his |her )?fate\b", re.I)
ASKS_ON = re.compile(r"\?\W*$|^\W*pass\b.*\bfine\b", re.I)            # what hangs on a sentence taken out: "What does it look like? "Pass" is always fine."
MAYBE = re.compile(r"\b(?:unless|if|until|would|could|may|might|whether|as good as|all but|nearly|almost|fate)\b|\?\W*$", re.I)


def first(name):
    return str(name or "").split()[0] if str(name or "").strip() else ""


def opened(text):
    """The characters, as the line names them, whose Death this text brings with their player's choice still open."""
    return list(dict.fromkeys(m.strip() for m in OPEN.findall(str(text or ""))))


def settled(text):
    """The first names of those whose choice this reply of the DM's carries out."""
    return {first(m).lower() for m in LINE.findall(str(text or ""))}


def answers(text, asked=False):
    """Is this their player's word on it? A question never is ("Where is the button?"); once they were asked any plain line is."""
    text = str(text or "").strip()
    plain = [s for s in re.split(r"(?<=[.!?])[\"”')]*\s+|\n", text) if not re.search(r"\?\W*$", s)]
    return any(WAYS.search(s) or SPENDS.search(s) or LETS_GO.search(s) for s in plain) or bool(asked and text and "?" not in text)


def asks(text, names=()):
    """Does it put the choice to somebody: a way named, or a question or an offer about Fate? A line of the DM's for code does not
    count. names: where several choices are open, whose this is (the line must name the character or their player)."""
    who = [re.compile(rf"\b{re.escape(first(n))}\b", re.I) for n in names if first(n)]
    return any((WAYS.search(s) or re.search(r"\bfate\b", s, re.I) and re.search(r"\?|\byou (?:may|can|could) (?:spend|use|burn)\b|\bchoice is\b", s, re.I))
               and (not who or any(w.search(s) for w in who))
               for s in str(text or "").split("\n") if not LINE.match(s))


def _dead(s, who):
    """Is one of these (a pattern) told dead here, as the one the sentence tells of?"""
    for m in re.finditer(rf"\b(?:{who})\b(?!['’])", s, re.I):
        d = None if ASIDE.search(s[:m.start()]) else _DEAD.match(s, m.end())
        if d and not ANOTHER.search(d.group("gap") or ""):
            return True
    return False


def told_dead(sentence, pc, last=False):
    """Does this sentence take the death as done? last: the character it speaks of by "he", "she" or "they" is this one."""
    s, n = str(sentence or ""), re.escape(first(pc))
    if re.search(rf"\b{n}['’]s (?:very )?(?:last|final|dying) (?:moments?|breaths?|words?|thoughts?)\b", s, re.I) or NOT_SPENT.search(s):
        return True
    if MAYBE.search(s):
        return False
    return _dead(s, n + ("|he|she|they" if last else "")) or bool(
        re.search(rf"\b(?:kills?|killed|slays?|slew)\b (?:\w+ )?{n}\b(?!['’])|\b{n}['’]s (?:corpse|dead body)\b", s, re.I))


def cut(text, pcs, names=()):
    """(the text without the sentences that take the death of one of these as done, [those]). names: every character there is,
    so that "he" after a sentence about another one is not read as this one."""
    firsts = [first(p) for p in pcs]
    others = {first(n).lower() for n in names} | {f.lower() for f in firsts}

    def judge(said):
        gone, last = [], ""
        for s in said:
            here = [w for w in re.findall(r"[\w'’-]+", s) if re.sub(r"['’]s$", "", w).lower() in others]
            if here:
                last = re.sub(r"['’]s$", "", here[-1]).lower()
            gone.append(any(told_dead(s, f, last == f.lower()) for f in firsts) or bool(gone and gone[-1]) and bool(ASKS_ON.search(s)))
        return gone
    return WN.without(text, judge)


def question(pc, player=""):
    """What code asks in the DM's place, on a line of the table's own."""
    n = first(pc)
    return (f"> By the dice {n}'s wound is Death, and Fate can still save them. {player or n}, the choice is yours alone: Die Another Day ({n} lives, and is "
            f"out of this encounter), How Did That Miss? (the blow never landed, and {n} fights on), or no Fate. Say which in the chat.")


def cut_note(pcs, gone, asked=False):
    """On top of the DM's next prompt, when sentences were taken out."""
    who = " and ".join(first(p) for p in pcs)
    return (f"[Of your last reply these words were NOT shown, for nobody has chosen yet whether Fate saves {who}: \"{' '.join(gone)}\" "
            + ("Code put the choice to the player in your place. " if asked else "")
            + "Until they answer nobody is dead, and nobody is asked for a last moment. Do not tell the table about this.]")


def unasked(pc, player=""):
    """On top of the DM's next prompt, when a turn ended and nobody had put the choice to the player."""
    n = first(pc)
    return (f"[{n}'s wound is Death, and {player or 'their player'} has NOT been asked yet about Fate: nothing they could read named it. {n} is not dead. Ask them "
            "now, in this reply, whether Fate saves them and which way: Die Another Day, or How Did That Miss? (Core p. 170).]")
