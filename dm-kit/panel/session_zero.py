"""Session zero is finished before the first scene (issue #140, brief project-files/briefs/rehearsal-fixes.md, part 2).

The campaign rehearsal of 2026-12-26 opened its story with session zero half done and nothing of it written down. The only
record of a session zero is the "Table agreement" section of campaign-log.md, which the DM fills in from what the players
said (session-zero.md, part 6). While that section still holds its "Not set yet" line, or one of FIELDS stands empty, session
zero is owed:
  - every prompt of the DM's with the players at the table carries block() on top (bridge_prompt.py);
  - the DM's own ready check is refused (bridge_opening.py), but for one after a break, and the DM hears REFUSED at once;
  - a ready check the Gamemaster started closes with FIRST instead of the opening.
Only in the campaign, never in the sandbox. Code never writes the agreement, and a log with no such section owes nothing.
Pure: the bridge gives the log's text. Test: test_session_zero.py."""
import re

from magi_vote import section

NOT_SET = re.compile(r"not set yet", re.I)
# the lines a session zero always fills, whatever the table says ("no lines, no veils" is a fair answer, so those two are not here)
FIELDS = (("Tone", "the tone and the mix"), ("Why the PCs stay together", "why the PCs stay together"),
          ("Covers these players", "who took part"))
TRIES = 2                  # the DM hears a refused check this often ...
TRIES_SECONDS = 600        # ... in this long; after that the block on its next prompt says it
AFTER_BREAK = re.compile(r"\b(?:break|back)\b", re.I)
STARTS = re.compile(r"\bsession\b.*\b(?:starts?|opens?|begins?)\b|\b(?:start|open|begin)\w* .*\bsession\b", re.I)

BLOCK = ("[Session zero is not finished: \"Table agreement\" in `campaign-log.md` still lacks {missing}. Made by code, nobody "
         "typed this. The story waits for it. Go on with `session-zero.md` (read it if it is not in this conversation): one question "
         "at a time, to one player by name; ask again what nobody has answered; write each answer into the agreement as it comes, "
         "and delete its \"Not set yet\" line when all of it is there. Until then: no scene, no narration, no map, no ready check "
         "(code refuses it). A table that wants to skip a part says so, and you write that down in its place. A question about "
         "preparing or setting up is answered as asked.]")
REFUSED = ("[Ready check not opened: session zero comes first; the block above says what is still missing. Nobody typed this, and "
           "the table saw no check. Write down what is already settled, then ask the next question by name.]")
FIRST = "[Session zero comes before the session's opening: start it, or go on where it stopped. Never open a scene now.]"


def missing(log_text):
    """What the table agreement still lacks, in words, [] when session zero is done (or the log has no such section)."""
    text = section(log_text, "Table agreement")
    if not text.strip():
        return []
    out = []
    for label, words in FIELDS:
        m = re.search(rf"^[-*][ \t]+\**{re.escape(label)}[^:\n]*:\**[ \t]*(.*(?:\n[ \t]+\S.*)*)", text, re.M | re.I)
        if m and not m.group(1).strip(" \t\r\n*_."):
            out.append(words)
    if NOT_SET.search(text):
        out = out or ["your word that it is done (its \"Not set yet\" line still stands)"]
    return out


def _list(words):
    return words[0] if len(words) == 1 else ", ".join(words[:-1]) + " and " + words[-1]


def block(log_text):
    """The block for the top of the DM's prompt, "" when nothing is owed."""
    gone = missing(log_text)
    return BLOCK.format(missing=_list(gone)) if gone else ""


def refuses(reason):
    """A ready check of the DM's that waits for session zero: any but the one after a break ("back from the break", but not
    "session 2 starts, welcome back")."""
    reason = str(reason or "")
    return bool(STARTS.search(reason)) or not AFTER_BREAK.search(reason)


class Tries:
    """How often the DM was told in a turn of its own that its check was refused."""

    def __init__(self):
        self.at = []

    def tell(self, now):
        self.at = [t for t in self.at if now - t < TRIES_SECONDS]
        if len(self.at) >= TRIES:
            return False
        self.at.append(now)
        return True
