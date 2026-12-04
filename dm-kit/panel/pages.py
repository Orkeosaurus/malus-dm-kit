"""Look-ups brought by code: the guide's short parts on the DM's prompt at the moment they are needed (guide
look-ups #89, Build 1; brief project-files/briefs/guide-lookups.md).

Pure code, no Foundry or Claude dependency (python -m unittest test_pages -v). The guide (dm-kit/CLAUDE.md) keeps
what matters on every turn; how-to needed only now and then lives in parts, dm-kit/guide/<subject>/<part>.md, each
3 KB at most, listed with the procedures in dm-kit/guide/parts.json. A part reaches the DM three ways:

1. Tied to an event (here). Where code raises the moment, the part rides on that prompt, so the steps arrive with
   the news and cost no extra request. The events are things the bridge already knows:
   - session_start: a session's first prompt (the bridge's own test, as for the table's state);
   - travel_drop: the digest's line for a PC's token dropped (or the GM's drag) on a travel map (watch.travel_line);
   - light_low, light_out: the lights' digest lines (malus-narrator lights-engine.js eventLine);
   - payday: the DM Helper's `Wages:` lines (payday tomorrow, owed today, not paid);
   - world_news: the world timeline's news, coming, today and anniversary lines (world-engine.js).
   Only code-made text is read (the digest and the alerts), never a player's line: no matching on words.
2. Tied to a tool (Build 2): the helper's answer carries it.
3. Opened by the DM from the guide's "Look-ups" table: counted from its Read calls (parts_read).

Bringer: one per DM conversation's memory (one per mode in the bridge). A part is brought once a conversation, and
again only when its file changed. A conversation's first prompt starts the memory over; so do a refresh and a
squeeze (the bridge calls reset()). The fight desk and the roll desk are brought nothing.
"""
import hashlib
import json
import os
import re

MAX_PART_BYTES = 3072        # the brief's 3 KB: the cap test fails a bigger part; this is only the safety cut
EVENTS = ("session_start", "travel_drop", "light_low", "light_out", "payday", "world_news")
HEADER = ("[Look-up, brought by code for this moment: {file}. Nobody typed this; it is yours alone. "
          "It is the guide's own text: follow it for what has just happened.]")

# code-made lines that raise a moment (each tested in test_pages.py against the code that writes it)
TRIGGERS = {
    "travel_drop": re.compile(r"\) dropped their token on \"|^(?:- )?The GM \([^)]*\) dragged .+'s token on \"", re.M),
    "light_low": re.compile(r" began to gutter at .+ left now; the flame flickers low on the map\."),
    "light_out": re.compile(r" (?:burnt out|ran dry|faded) at .+; (?:the token is dark|its light is gone)\."),
    "payday": re.compile(r"^(?:- )?Wages: (?:payday tomorrow\.|.+ is owed .+ today, |.+ was not paid on )", re.M),
    "world_news": re.compile(r"^(?:- )?(?:World news \(|World, coming in |World, today, here \(|On this day in \d)", re.M),
}


def load(kit_dir):
    """parts.json's parts: [{file, when, event}]; [] when it is missing or broken (nothing is brought then)."""
    try:
        with open(os.path.join(kit_dir, "guide", "parts.json"), encoding="utf-8-sig") as f:
            data = json.load(f)
        return [p for p in data.get("parts", []) if isinstance(p, dict) and p.get("file")]
    except Exception:
        return []


def events_in(texts):
    """The events these code-made texts raise, in EVENTS order (no repeats)."""
    joined = "\n".join(t for t in texts if t)
    return [e for e in EVENTS if e in TRIGGERS and TRIGGERS[e].search(joined)]


def _norm(path):
    return str(path or "").replace("\\", "/")


def parts_read(paths, parts):
    """The parts (files as parts.json names them) among the paths the DM's Read calls opened, in order, no repeats."""
    out = []
    files = [p["file"] for p in parts]
    for path in paths or []:
        n = _norm(path)
        for f in files:
            if (n == f or n.endswith("/" + f)) and f not in out:
                out.append(f)
    return out


class Bringer:
    """What one DM conversation has been brought."""

    def __init__(self, kit_dir, log=None):
        self.kit_dir, self.log = kit_dir, log
        self.reset()

    def reset(self):
        self.brought = {}       # file -> sha of the text brought in this conversation

    def block(self, texts, first=False, session_start=False):
        """(the block for this prompt, the files brought). texts: the code-made texts this prompt carries (the
        digest, the alerts). first: a conversation's first prompt (the memory starts over). session_start: a
        session's first prompt."""
        if first:
            self.reset()
        events = (["session_start"] if session_start else []) + [e for e in events_in(texts) if e != "session_start"]
        if not events:
            return "", []
        parts = load(self.kit_dir)
        out, files = [], []
        for ev in events:
            for p in parts:
                if ev not in (p.get("event") or []) or p["file"] in files:
                    continue
                text = self._read(p["file"])
                if text is None:
                    continue
                sha = hashlib.sha1(text.encode("utf-8")).hexdigest()
                if self.brought.get(p["file"]) == sha:
                    continue
                self.brought[p["file"]] = sha
                files.append(p["file"])
                out.append(HEADER.format(file=p["file"]) + "\n" + text.strip())
        return "\n\n".join(out), files

    def _read(self, rel):
        try:
            with open(os.path.join(self.kit_dir, *rel.split("/")), encoding="utf-8-sig") as f:
                text = f.read()
        except Exception as e:
            if self.log:
                self.log(f"look-up {rel}: not read ({e!r})")
            return None
        b = text.encode("utf-8")
        if len(b) > MAX_PART_BYTES:
            text = b[:MAX_PART_BYTES].decode("utf-8", "ignore") + "\n(cut: the part is over 3 KB; read the file)"
        return text
