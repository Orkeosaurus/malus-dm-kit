"""The DM's working notes to itself, kept off the table (2026-12-30, issue #172).

Before a tool call the DM sometimes writes what it is about to do ("Reveal them, then start the fight.", "Nothing was
added. Retrying once."). The bridge shows what a reply has so far when a tool starts, so the table can read the story
while the tools run (bridge_reader.py _early_beat), and those notes went out as told story. take() cuts them, a sentence
at a time:
  - in what the DM wrote before a tool call, any sentence that is about the DM's own work;
  - in the rest of the reply only one about a glitch of the machinery ("A glitch had put two of them on top of the
    party ..."): there the DM talks to the table, and "I'll set the map" or an answer about Foundry is said to them.
Never read: a "> " line (code's, or out of character), an NPC's tagged or quoted speech, a [block] (a whisper, a note for
the records, a brief), a question, and a sentence that speaks to a player about the machinery ("your token").
The fight desk and the roll desk have a check of their own (fight_desk.py self_talk). What was cut is in bridge.log.
Pure: test_working_notes.py runs with no Claude, on the lines of the practice fight night of 2026-12-29 and on its story.
"""
import re

import rule_zero as RZ

WORDS = re.compile(r"[\w'’-]+")
# what only the DM's side of the screen has. (never a word a story uses by itself: "the guide" may be a man who knows the
# pass, "the map" one of parchment, a sheet lies on a bed, and Nuln has foundries)
MACHINE = re.compile(r"\b(?:DM Helper|Scene Maker|macros?|compendium|stat ?blocks?|tool calls?|(?:actor|token|scene|macro) ?ids?"
                     r"|(?:in|to|from|on) Foundry(?!['’]?s? [A-Z]))\b", re.I)
GLITCH = re.compile(r"\bglitch(?:ed|es|y)?\b", re.I)
# the things the DM works on, said as such
STAGE = r"(?:the|a|an|this|that|its|their|both|all|two|three|four|\d+)?\s*(?:\w+\s+){0,2}?" \
        r"(?:maps?|tokens?|scenes?|fight|combat|tracker|encounter|ambush|sheets?|order|foes?|actors?|goblins? on the map)\b"
NOTES = [re.compile(p, re.I) for p in (
    # "Setting up the ambush as an order.", "Placing two goblins on the map."
    r"^(?:now |first |next |then |ok(?:ay)?[,:]? |good[,:]? |right[,:]? )?(?:setting(?: up)?|placing|putting|moving|adding|removing|loading|"
    r"updating|starting|revealing|creating|making|casting|checking|fixing|opening|pulling up|looking up|saving) " + STAGE + r"[^,]*$",
    # "Retrying once.", "Trying that again."
    r"^(?:re-?trying|trying(?: (?:it|that|this|once))? (?:again|more)|one more try|second try)\b(?:\s+[\w'’-]+){0,4}\s*[.:!…]*$",
    # "Reveal them, then start the fight.", "Start the fight.", "Now place the tokens."
    r"^(?:now |first |next |then |and )?(?:reveal|unhide|spawn)\s+(?:them|him|her|it|the\s+\w+|both|all)\b",
    r"^(?:now |first |next |then |and )?(?:start|begin|set up|open|load|end|make|place|put|add|move|update|check)\s+(?:up\s+)?"
    r"the\s+(?:fight|combat|encounter|tracker|tokens?|scene|ambush|map|sheets?)\b",
    # "First the map.", "Now the tokens:"
    r"^(?:first|now|next|then|and then|after that)[,:]?\s+(?:for\s+)?(?:the|their|its)\s+(?:maps?|tokens?|scene|fight|combat|tracker|sheets?|encounter|foes)\s*[.:!…]*$",
    # what a tool answered: "Nothing was added.", "That call failed."
    r"^(?:nothing|none of (?:it|them)|not all of (?:it|them)) (?:was|were|has been|have been|got) (?:added|created|updated|placed|saved|loaded)\s*[.:!…]*$",
    r"^(?:the|that|this) (?:call|tool|script|request|command|lookup|look-up|search) (?:failed|errored|timed out|did not|didn['’]t|came back|returned|worked|went through)\b",
    # "Per the guide, a generic foe is ..."
    r"\b(?:per|as per) the (?:guide|rules|book|kit|instructions|brief)\b",
)]
# "Let me check the sheet first.", "I'll place the tokens now."
PLANS = [re.compile(p, re.I) for p in (
    r"^(?:ok(?:ay)?[,:.]? |good[,:.]? |right[,:.]? |now |first[,:]? )?(?:let me|i['’]ll|i will|i need to|i should|i have to|i['’]m going to|i am going to) (?:now |first |just |quickly )?"
    r"(?:set up|place|put|move|add|remove|load|update|start|reveal|create|make|check|fix|open|pull up|look up|look at|read|find|spawn|get) " + STAGE,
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
    return bool(GLITCH.search(s)) or bool(before_tool) and bool(MACHINE.search(s) or any(p.search(s) for p in NOTES + PLANS))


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


def take(text, before_tool=True):
    """(the text without the DM's notes to itself, [the notes])."""
    text = str(text or "")
    keep, cut, blocks = [], [], _blocks(text)
    at = 0
    for line in text.splitlines(keepends=True):
        a, at = at, at + len(line)
        if not line.strip() or SPEECH.match(line) or any(x < at and a < y for x, y in blocks):
            keep.append(line)
            continue
        spans = RZ._sentences(line)
        gone = [(x, y) for x, y in spans if is_note(line[x:y], before_tool)]
        if not gone:
            keep.append(line)
            continue
        cut += [line[x:y] for x, y in gone]
        left = " ".join(line[x:y] for x, y in spans if (x, y) not in gone)
        if left:
            keep.append(left + "\n" * line.endswith("\n"))
    if not cut:
        return text, []
    return re.sub(r"\n{3,}", "\n\n", "".join(keep)).strip(), cut
