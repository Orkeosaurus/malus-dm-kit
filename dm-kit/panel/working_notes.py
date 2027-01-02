"""The DM's working notes to itself, kept off the table (2026-12-30, issue #172).

Before a tool call the DM sometimes writes what it is about to do ("Reveal them, then start the fight.", "Nothing was
added. Retrying once."). The bridge shows what a reply has so far when a tool starts, so the table can read the story
while the tools run (bridge_reader.py _early_beat), and those notes went out as told story. take() cuts them, a sentence
at a time:
  - in what the DM wrote before a tool call, any sentence that is about the DM's own work;
  - anywhere in it, a sentence that says the table waits for a roll or a blow's result (#202): code tells that result itself;
  - anywhere in it, a "> " line too, what code says to the DM alone while a hit, a shot or a spell waits on its player, said
    on to the table ("Nothing is told until it comes."): the sentence, or only the end of one; and the DM's books on a blow
    ("Lambert's blow has been told already.");
  - in the rest of the reply only one about a glitch of the machinery ("A glitch had put two of them on top of the
    party ...", "Combat didn't start last time, so I'm starting it again."): there the DM talks to the table, and "I'll set
    the map" or an answer about Foundry is said to them;
  - on a "> " line of its own words (never a line code plays) also the workings of the game: an error's text, a tool's name, a
    tracker that did not start (#202). The line goes; one that speaks to a player loses only those sentences.
Never read: a line code plays, an NPC's tagged or quoted speech, a [block] (a whisper, a note for the records, a brief), a
question, and a sentence that speaks to a player about the machinery ("your token").
The fight desk and the roll desk have a check of their own (fight_desk.py self_talk). What was cut is in bridge.log.
Pure: test_working_notes.py runs with no Claude, on the lines and the story of the practice fight nights of 2026-12-29 and
2026-12-30, of 2027-01-01 and of 2027-01-02.
"""
import re

import rule_zero as RZ

WORDS = re.compile(r"[\w'’-]+")
# what only the DM's side of the screen has. (never a word a story uses by itself: "the guide" may be a man who knows the
# pass, "the map" one of parchment, a sheet lies on a bed; and "make a Dodge roll in Foundry" is said to a player)
MACHINE = re.compile(r"\b(?:DM Helper|Scene Maker|macros?|compendium|stat ?blocks?|tool calls?|(?:actor|token|scene|macro) ?ids?)\b", re.I)
# what went wrong or did not change in the machinery, said to the table
GLITCH = re.compile(r"\bglitch(?:ed|es|y)?\b"
                    r"|^(?:the )?(?:combat|fight|tracker|combat tracker) (?:didn['’]t|did not|never|hasn['’]t|has not) (?:start|began|begin|open|take)\w*\b.*\bI(?:['’]m| am|['’]ll| will)\b"
                    r"|^nothing (?:has |['’]s )?changed(?: (?:here|yet))?[:,.;]? (?:and )?(?:it['’]s|it is) still round \d+\b", re.I)
# the DM saying that it waits for the dice of a blow (third practice night, 2027-01-01: "The table waits for the result.")
WAITING = re.compile(r"\b(?:the )?table (?:is )?(?:waits?|waiting|holds its breath) (?:for|on|until|till)\b[^.!?]*\b(?:rolls?|results?|dice|die|hit|blow|defen[cs]e|attack)\b"
                     r"|^(?:still |now )?waiting (?:for|on) (?:the|a|this|that|his|her|their|its|[A-Z][\w-]*['’]s?) (?:[\w'’-]+ ){0,2}?(?:rolls?|results?|dice|hit|blow|defen[cs]e|attack)\b[^,]*$", re.I)
# the workings of the game on a "> " line: an error as Foundry words it, a tool by its name, a tracker that did not start
WORKINGS = re.compile(r"\bcannot (?:read|set) propert(?:y|ies)\b|\bis not (?:defined|a function|iterable)\b|\bundefined\b|\b(?:Type|Reference|Range)Error\b"
                      r"|\bFoundry (?:has |had )?(?:errored|threw|crashed|failed)\b|`(?:status|refresh|tokens?|say)`"
                      r"|\btracker (?:never|did not|didn['’]t|hasn['’]t|has not) start", re.I)
# code's word to the DM alone, said on: a sentence of it, the end of one, and "..., once it lands" after a word that something waits
ALONE = re.compile(r"\bnothing (?:more |else |further )?(?:is|will be|gets) told\b(?! of (?!it\b))(?=.*\b(?:until|till|yet|once)\b)|\b(?:until|till|once)\b.*\bnothing (?:more |else |further )?(?:is|will be|gets) told\b"
                   r"|^tell nothing\b|\bI(?:['’]m| am|['’]ll| will) (?:be )?(?:say|tell)(?:ing)? nothing\b.*\b(?:yet|until|till)\b"
                   r"|^code (?:will |then )?(?:tells?|lands?|rolls?|applies|apply) "
                   # its books on a blow (the fifth night, 2027-01-02): what it has told, what code holds back, what it leaves as it is
                   r"|\b(?:blows?|hits?|shots?|rolls?|results?|attacks?|wounds?|damage) (?:has|have|was|were) (?:already (?:been )?told|(?:been )?told already)[.!…]*$"
                   r"|\b(?:wounds?|damage)\b.*\b(?:never|did not|didn['’]t|has not|hasn['’]t) (?:land(?:ed)?|appl(?:y|ied)|go (?:in|on|through)|gone (?:in|on|through))\b.*\b(?:is|are|was|were) (?:still )?held\b"
                   r"|, so I(?:['’]m| am) (?:leaving|letting) (?:it|that|this)(?: (?:be|alone|stand|there|as it (?:is|stands)))?[.!…]*$"
                   r"|\bround counter (?:is|stays|stands|was) (?:still |only )?(?:open|on|up|running|there)\b", re.I)
TAIL = re.compile(r",? (?:and|so|but) (?:nothing (?:more |else |further )?(?:is|will be) told\b|I(?:['’]m| am) (?:saying|telling) nothing\b"
                  r"|(?:that|the|its|his|her|their) (?:results?|rolls?|dice) (?:is|are) still to come\b).*$", re.I)
WAITS = re.compile(r"(?=.*\b(?:results?|(?:re-?)?rolls?|dice|Fortune)\b).*(?:\bstill (?:to come|open|coming)\b|\b(?:waits?|waiting) (?:on|for)\b)", re.I)
ONCE = re.compile(r"\b(?:once|until|when|as soon as) (?:it|that|the (?:result|roll|dice)) (?:lands?|comes?(?: in)?|is in)\b", re.I)
PLAYED = re.compile(r"^\s*>\s*\**\s*(?:Combat|Attack|Test\b[^:]*|Roll for\b[^:]*|Damage|Heal|Do|Move|NPC|Cast|Channel|Pray|Table|XP|Stakes)\s*\**\s*:", re.I)
# the things the DM works on, said as such
THINGS = r"(?:maps?|tokens?|scenes?|fight|combat|tracker|encounter|ambush|sheets?|foes?|actors?)"
STAGE = r"(?:the|a|an|this|that|its|their|both|all|two|three|four|\d+)?\s*(?:\w+\s+){0,2}?" + THINGS + r"\b"
ON_IT = r"(?:[\w'’-]+\s+){1,7}?(?:to|on|onto|from|off|in|into)\s+(?:the\s+(?:map|scene|tracker|fight)|Foundry)\b"   # "three goblins to the map"
COUNTED = r"(?:the\s+)?(?:two|three|four|five|six|seven|eight|\d+)\s+(?:[\w'’-]+\s+){1,4}?(?:north|south|east|west|beside|behind|around|near)\b"
# a sentence with a verb of its own tells something: "Starting a fight in here would be madness."
TELLS = r"(?!.*\b(?:is|are|was|were|be|has|had|would|will|could|can|might|may|must|means?|takes?|costs?|seems?|looks?|feels?|sounds?|proves?" \
        r"|brings?|makes?|opens?|turns?|breaks?|wakes?|lets?|draws?|gives?|leaves?)\b)"
FIRST = r"(?:now |first |next |then |ok(?:ay)?[,:]? |good[,:]? |right[,:]? )?"
NOTES = [re.compile(p, re.I) for p in (
    # "Setting up the ambush as an order.", "Placing two goblins on the map.", "Creating the actors, then the scene."
    r"^" + FIRST + TELLS + r"(?:setting(?: up)?|placing|putting|moving|adding|removing|loading|updating|starting|revealing|creating|making|casting|"
    r"checking|fixing|opening|pulling up|looking up|saving) (?:" + STAGE + r"|" + ON_IT + r")[^,]*(?:, (?:and )?then [^,]*)?$",
    # "Placing the three road walkers east of the boulders."
    r"^" + FIRST + TELLS + r"(?:placing|adding|creating|spawning) " + COUNTED + r"[^,]*$",
    # "Retrying once.", "Trying that again.", "Trying the other tool."
    r"^(?:re-?trying|trying(?: (?:it|that|this|once))? (?:again|more)|one more try|second try)\b(?:\s+[\w'’-]+){0,4}\s*[.:!…]*$",
    r"^" + FIRST + r"trying (?:the|a|an)(?: \w+)? (?:tool|command|script|call)\b[^,]*$",
    # "Reveal them, then start the fight.", "Start the fight.", "Now place the tokens."
    r"^(?:now |first |next |then |and )?(?:reveal|unhide|spawn)\s+(?:them|him|her|it|the\s+\w+|both|all)\b",
    r"^(?:now |first |next |then |and )?(?:start|begin|set up|load|end|make|place|put|add|move|update)\s+(?:up\s+)?"
    r"the\s+(?:fight|combat|encounter|tracker|tokens?|scene|ambush|map|sheets?)\b",
    # "First the map.", "Now the tokens:"
    r"^(?:first|now|next|then|and then|after that)[,:]?\s+(?:for\s+)?(?:the|their|its)\s+(?:maps?|tokens?|scene|fight|combat|tracker|sheets?|encounter|foes)\s*[.:!…]*$",
    # what a tool answered: "Nothing was added.", "That call failed.", "The add failed, so I do it one at a time."
    r"^(?:nothing|none of (?:it|them)|not all of (?:it|them)) (?:was|were|has been|have been) (?:added|created|updated)\s*[.:!…]*$",
    r"^(?:the|that|this) (?:tool|script|look-?up|request) (?:failed|errored|timed out|did not (?:work|answer)|didn['’]t (?:work|answer)|returned)\b",
    r"^(?:the|that|this) (?:add|call|command|update) (?:errored|timed out|failed)\s*(?:[.:!…]*$|[,;:]\s*(?:so |and )?(?:I|re-?trying|trying)\b)",
    # "Placing the goblins went wrong on the first try, so I'm checking where they landed this time.", "Still placing them."
    r"^(?:placing|moving|putting|setting up|adding|spawning) [^,]{1,60}\b(?:went wrong|failed|(?:didn['’]t|did not) (?:work|take))\b",
    r"^still (?:placing|moving|putting|setting up|loading|adding|creating) [^,]{1,50}$",
    # "The coordinates aren't taking, so I'm moving them to the named spots instead."
    r"^(?:the|those|my) coordinates?\b.*\b(?:n['’]t|not|wrong|off)\b",
    r"\bI(?:['’]m| am) (?:checking|placing|moving|putting|trying|starting) (?:them|it|that|this|where|again)\b.*\b(?:instead|again|this time|landed)\b",
    # "Checking where the goblins actually stand, since the helper still shows them behind a wall."
    r"^" + FIRST + TELLS + r"(?:re-?)?checking (?:where|whether|if|how far|what) [^,]*(?:, (?:since|because|as|so|before|then)\b.*)?$",
    r"\bthe helper (?:still |now )?(?:shows|says|reports|puts|lists|refuses|answers)\b",
    # "Setting out the road and the thieves now: a one-line note first, then the tools.", "Placing the goblins: the first cast ..."
    r"^" + FIRST + r"(?:setting (?:up|out)|placing|putting|moving|adding|starting|loading|casting|building) [^:,.!?]{1,60}: .*"
    r"\b(?:tools?|tokens?|tracker|(?:first|last|second) (?:cast|try) (?:put|set|missed|failed|did)|starting (?:the )?(?:combat|fight)|(?:is|are) placed)\b",
    r"\bI(?:['’]m| am) (?:checking|placing|moving|putting) (?:them|it|that|this|where|both|the)\b.*\b(?:tokens?|so (?:that )?I can|(?:to|at|on) the (?:\w+ )?spots?)\b",
    r"\bI(?:['’]m| am) (?:\w+ing\b[^:?!]* and then )?starting (?:the )?(?:combat|fight|tracker)\b",
    # "Goblins are cast hidden; reveal them, then start combat."
    r"\b(?:is|are) (?:now )?(?:cast|spawned) hidden\b|; (?:now |then )?(?:reveal|unhide) (?:them|him|her|it)\b",
    r"\bas the brief (?:has|says|asks|wants|puts)\b",
    # "Per the guide, a generic foe is ..."
    r"^(?:as )?per the (?:guide|kit|instructions|brief)\b",
)]
# "Let me check the sheet first.", "I'll place the tokens now.", "I'll add three goblins to the map."
PLANS = [re.compile(p, re.I) for p in (
    r"^(?:ok(?:ay)?[,:.]? |good[,:.]? |right[,:.]? |now |first[,:]? )?(?:let me|i['’]ll|i will|i need to|i should|i have to|i['’]m going to|i am going to) (?:now |first |just |quickly )?"
    r"(?:set up|place|put|move|add|remove|load|update|start|reveal|create|make|check|fix|open|pull up|look up|look at|read|find|spawn|get) (?:" + STAGE + r"|" + ON_IT + r")",
    r"^(?:ok(?:ay)?[,:.]? |good[,:.]? |right[,:.]? |now |first[,:]? )?(?:let me|i need to|i should) (?:now |first |just |quickly )?"
    r"(?:look (?:that|this|it) up|try (?:that|this|it)?\s*again|retry|double-check|check (?:the|what the) (?:rules?|guide|book|helper)|read the (?:guide|rules?))\b",
)]
TO_A_PLAYER = re.compile(r"\byou(?:r|rs|['’]\w+)?\b", re.I)
SPEECH = re.compile(r"^\s*(?:>|\{|[\"“«]|\||\*\*?\{)")
BLOCK = re.compile(r"\[\s*(?!/)([a-z][^\]\n]{0,60})\][ \t]*(?:\n|$)", re.I)   # a block opens on a line of its own


def is_note(s, before_tool):
    """Is this sentence the DM's note to itself?"""
    s = " ".join(str(s or "").replace("*", " ").replace("_", " ").split())
    if not s or s.endswith("?") or len(WORDS.findall(s)) > 40:
        return False
    if TO_A_PLAYER.search(s):
        return bool(before_tool) and any(p.search(s) for p in PLANS)
    return bool(GLITCH.search(s) or WAITING.search(s)) or bool(before_tool) and bool(MACHINE.search(s) or any(p.search(s) for p in NOTES + PLANS))


def only_waits(text):
    """Does it say nothing but that the table waits for the dice of a blow?"""
    left, cut = take(text, False)
    return bool(cut) and not left and all(WAITING.search(" ".join(s.replace("*", " ").split())) for s in cut)


def _own(line):
    """(the mark a line of the DM's own words begins with, its words), or None for one that is never read."""
    if PLAYED.match(line):
        return None
    m = re.match(r"\s*>\s*(?:\([^)\n]{1,20}\)\s*)?", line)
    head, body = (line[:m.end()], line[m.end():]) if m else ("", line)
    return None if SPEECH.match(body) else (head, body)


def _said(line, head, body, judge):
    """(the line without what judge picks of its sentences, [those]). judge([sentence]) -> [what goes of it: all, its end, or ""]."""
    said = [body[x:y] for x, y in RZ._sentences(body)]
    gone = judge(said)
    if not any(gone):
        return line, []
    left = " ".join(w if not g else w[:-len(g)].rstrip(" ,;") + "." for w, g in zip(said, gone) if w != g)
    return (head + left + "\n" * line.endswith("\n") if left else ""), [g.strip(" ,") for g in gone if g]


def _aside(said):
    """What goes of each sentence of a "> " line: the workings of the game, and code's word to the DM alone."""
    return [s if WORKINGS.search(s) else g for s, g in zip(said, _alone(said))]


def _alone(said):
    """What goes of each sentence: code's word to the DM alone. One that speaks to a player ("until you choose") stays."""
    out = []
    for i, s in enumerate(said):
        tail = TAIL.search(s)
        if s.endswith("?") or TO_A_PLAYER.search(tail.group() if tail else s):
            out.append("")
            continue
        whole = (ALONE.search(s) and not (tail and not re.match(r"(?:code|tell) ", s, re.I)) or i and WAITS.search(said[i - 1]) and ONCE.search(s))
        out.append(s if whole else tail.group() if tail else "")
    return out


def _blocks(text):
    """[(start, end)] of the [blocks] in it, tags and all. One that never closes runs to the end."""
    out, at = [], 0
    while True:
        m = BLOCK.search(text, at)
        if not m:
            return out
        word = re.escape(m.group(1).split()[0])
        end = re.compile(r"\[\s*/\s*" + word + r"[^\]\n]*\]", re.I).search(text, m.end())
        if not end and not re.match(r"(?:whisper|note|fight brief|roll brief|blow lines|scene|card)", m.group(1), re.I):
            at = m.end()                                # "[hidden]" and the like: a mark, no block
            continue
        at = end.end() if end else len(text)
        out.append((m.start(), at))


def open_block(text):
    """Does it end inside a [block]? Then what follows is that block's, and is left alone."""
    b = _blocks(text or "")
    return bool(b) and b[-1][1] == len(text or "") and not re.search(r"\[\s*/[^\]\n]*\]\s*$", text or "")


def _walk(text, read):
    """(the text with each line as read((mark, words), line) leaves it, [what went]). Never read: a line code plays, one
    inside a [block], an NPC's speech."""
    text = str(text or "")
    keep, cut, blocks = [], [], _blocks(text)
    at = 0
    for line in text.splitlines(keepends=True):
        a, at = at, at + len(line)
        own = None if not line.strip() or any(x < at and a < y for x, y in blocks) else _own(line)
        left, gone = read(own, line) if own else (line, [])
        cut += gone
        keep += [left] * bool(left)
    if not cut:
        return text, []
    return re.sub(r"\n{3,}", "\n\n", "".join(keep)).strip(), cut


def without(text, judge):
    """(the text without the sentences judge picks, [those]). judge([the sentences of a line]) -> [does it go?]"""
    return _walk(text, lambda own, line: _said(line, *own, lambda said: [s if g else "" for s, g in zip(said, judge(said))]))


def take(text, before_tool=True):
    """(the text without the DM's notes to itself, [the notes])."""
    def read(own, line):
        head, body = own
        if head and WORKINGS.search(body) and not TO_A_PLAYER.search(body) and "?" not in body:
            return "", [body.strip()]                   # an aside about the workings that speaks to nobody: all of it
        if head:
            return _said(line, head, body, _aside)
        return _said(line, head, body, lambda said: [s if is_note(s, before_tool) else g for s, g in zip(said, _alone(said))])
    return _walk(text, read)
