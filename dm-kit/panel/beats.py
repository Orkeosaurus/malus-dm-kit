"""Cut a DM reply into dialogue-box "beats" (visual-novel pages).

Each paragraph is a beat; long narration is split at sentence ends; every tagged NPC
line ({Name} "words") becomes its own beat with a speaker name. Lines starting with ">"
(dice and rules) ride along on the beat before them, shown but not spoken. Each beat carries "para", the
paragraph it came from (issue #25 Build 1: a paragraph is one chat message, an NPC line its own).
"""
import re

TAG = re.compile(r"\{([^{}]{1,60})\}\s*[:,-]?\s*([\"“])(.+?)([\"”]|$)", re.S)
BEAT_CHARS = 170
SENTENCE = re.compile(r"(?<=[.!?…])\s+(?=[A-Z\"“'(])")


def _chunks(text, limit=BEAT_CHARS):
    out, cur = [], ""
    for sent in SENTENCE.split(text):
        if cur and len(cur) + len(sent) > limit:
            out.append(cur)
            cur = sent
        else:
            cur = f"{cur} {sent}".strip()
    if cur:
        out.append(cur)
    return out


def split_beats(text):
    """Return [{"speaker", "text", "say", "para", "rules"?}]; "say" is what the voice reads."""
    beats = []
    for n, para in enumerate(re.split(r"\n\s*\n", text.strip())):
        lines = [l.strip() for l in para.split("\n") if l.strip()]
        rules = [l.lstrip(">").strip() for l in lines if l.startswith(">")]
        body = " ".join(re.sub(r"^#+\s*", "", l) for l in lines
                        if not l.startswith(">") and not l.startswith("|"))
        first = len(beats)
        pos = 0
        for m in TAG.finditer(body):
            for c in _chunks(body[pos:m.start()].strip()):
                beats.append({"speaker": None, "text": c, "say": c})
            name = m.group(1).strip()
            quote = m.group(2) + m.group(3).strip() + (m.group(4) or "")
            beats.append({"speaker": name.split("/")[0].strip(), "text": quote,
                          "say": "{%s} %s" % (name, quote)})
            pos = m.end()
        for c in _chunks(body[pos:].strip()):
            beats.append({"speaker": None, "text": c, "say": c})
        if rules:
            if len(beats) > first:
                beats[-1]["rules"] = "\n".join(rules)
            else:
                beats.append({"speaker": None, "text": "", "say": "", "rules": "\n".join(rules)})
        for b in beats[first:]:
            b["para"] = n
    return beats
