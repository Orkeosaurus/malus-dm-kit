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
   - world_news: the world timeline's news, coming, today and anniversary lines (world-engine.js);
   - fear: Psychology's lines (#91; psych-engine.js startLine and combatPart, psych.js dmText): a fight's start, a
     "> Do: fear" line's answer, a result. The bridge also hands in a code-made "roll" prompt for it.
   Only code-made text is read (the digest and the alerts), never a player's line: no matching on words.
2. Tied to a tool (Build 2). Where the DM calls the DM Helper or the Scene Maker anyway, the answer carries the
   part for that action (parts.json "tool": "DM Helper/hire", "Scene Maker/cast", "DM Helper/world/history" for
   one op only). The macro's loader asks the bridge (GET /part, lookups.js in malus-narrator); the bridge answers
   only for a call it saw the DM make this turn (its own execute-macro, read from the stream), so a Do line, a
   helper or a test that runs the same action is brought nothing and uses nothing up.
3. Opened by the DM from the guide's "Look-ups" table: counted from its Read calls (parts_read).

Bringer: one per DM conversation's memory (one per mode in the bridge). A part is brought once a conversation, and
again only when its file changed. A conversation's first prompt starts the memory over; so do a refresh and a
squeeze (the bridge calls reset()). The fight desk and the roll desk are brought nothing.
"""
import hashlib
import json
import os
import re
import threading

MAX_PART_BYTES = 3072        # the brief's 3 KB: the cap test fails a bigger part; this is only the safety cut
EVENTS = ("session_start", "travel_drop", "light_low", "light_out", "payday", "world_news", "fear")
HEADER = ("[Look-up, brought by code for this moment: {file}. Nobody typed this; it is yours alone. "
          "It is the guide's own text: follow it for what has just happened.]")
TOOL_HEADER = ("[Look-up, brought by code with this answer to your {key} call: {file}. Once a conversation; the "
               "players never see it. It is the guide's own text: follow it for what comes next.]")

# code-made lines that raise a moment (each tested in test_pages.py against the code that writes it)
TRIGGERS = {
    "travel_drop": re.compile(r"\) dropped their token on \"|^(?:- )?The GM \([^)]*\) dragged .+'s token on \"", re.M),
    "light_low": re.compile(r" began to gutter at .+ left now; the flame flickers low on the map\."),
    "light_out": re.compile(r" (?:burnt out|ran dry|faded) at .+; (?:the token is dark|its light is gone)\."),
    "payday": re.compile(r"^(?:- )?Wages: (?:payday tomorrow\.|.+ is owed .+ today, |.+ was not paid on )", re.M),
    "world_news": re.compile(r"^(?:- )?(?:World news \(|World, coming in |World, today, here \(|On this day in \d)", re.M),
    "fear": re.compile(r"Fear and Terror, (?:started by code:|from the DM Helper:)|\b(?:Fear|Terror) \d+, [^:\n]+: [^\n]*"
                       r"(?:tests? Cool|not tested \(|nobody to test)"),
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


def tool_key(macro, action, op=""):
    """"<macro>/<action>[/<op>]", the form parts.json's "tool" uses; "" with no action."""
    action = str(action or "").strip().lower()
    if not action:
        return ""
    op = str(op or "").strip().lower()
    return f"{str(macro or '').strip()}/{action}" + (f"/{op}" if op else "")


def tool_matches(entry, key):
    """A part's tool entry against a call's key: "DM Helper/world" takes every op, "DM Helper/world/history" only
    that one. Macro names compare without case."""
    e, k = str(entry or "").lower(), str(key or "").lower()
    return bool(e) and (k == e or k.startswith(e + "/"))


def macro_call(name, inp):
    """The tool key of one of the DM's tool calls when it is an execute-macro, else ""."""
    if not str(name or "").endswith("execute-macro") or not isinstance(inp, dict):
        return ""
    args = inp.get("args") if isinstance(inp.get("args"), dict) else {}
    return tool_key(inp.get("macroId"), args.get("action"), args.get("op"))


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
        self.lock = threading.Lock()     # the stream's reader and the bridge's /part answer both use it
        self.reset()

    def reset(self):
        with self.lock:
            self.brought = {}   # file -> sha of the text brought (or read by the DM) in this conversation
            self.calls = []     # the DM's macro calls this turn not yet answered: tool keys (macro_call)
            self.test_calls = []  # the PC step's stand-ins (POST /part-test): brought the same, counted nowhere
            self.last_was_test = False

    def saw(self, name, inp):
        """One of the DM's tool calls, from its stream (before the tool runs). An execute-macro is remembered for
        its answer's look-up; a Read of a part counts as brought, so its answer does not bring it again."""
        key = macro_call(name, inp)
        with self.lock:
            if key:
                self.calls.append(key)
            elif name == "Read" and isinstance(inp, dict):
                for f in parts_read([inp.get("file_path")], load(self.kit_dir)):
                    text = self._read(f)
                    if text is not None:
                        self.brought[f] = hashlib.sha1(text.encode("utf-8")).hexdigest()

    def end_turn(self):
        """A turn ended: a call it made that never asked for its look-up is forgotten."""
        with self.lock:
            self.calls = []

    def for_tool(self, macro, action, op=""):
        """(the block for this macro call's answer, the files) when the DM made this call this turn, else ("", []).
        The call is used up either way; a part already brought or read this conversation is not brought again."""
        key = tool_key(macro, action, op)
        with self.lock:
            self.last_was_test = False
            hit = next((c for c in self.calls if c.lower() == key.lower()), None) if key else None
            if hit is not None:
                self.calls.remove(hit)
            else:
                hit = next((c for c in self.test_calls if c.lower() == key.lower()), None) if key else None
                if hit is None:
                    return "", []
                self.test_calls.remove(hit)
                self.last_was_test = True
            out, files = [], []
            for p in load(self.kit_dir):
                if not any(tool_matches(t, key) for t in (p.get("tool") or [])) or p["file"] in files:
                    continue
                text = self._read(p["file"])
                if text is None:
                    continue
                sha = hashlib.sha1(text.encode("utf-8")).hexdigest()
                if self.brought.get(p["file"]) == sha:
                    continue
                self.brought[p["file"]] = sha
                files.append(p["file"])
                out.append(TOOL_HEADER.format(file=p["file"], key=hit) + "\n" + text.strip())
            return "\n\n".join(out), files

    def block(self, texts, first=False, session_start=False):
        """(the block for this prompt, the files brought). texts: the code-made texts this prompt carries (the
        digest, the alerts). first: a conversation's first prompt (the memory starts over). session_start: a
        session's first prompt."""
        if first:
            self.reset()
        with self.lock:
            return self._block(texts, session_start)

    def _block(self, texts, session_start):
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
