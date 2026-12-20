"""The Tone line (world cards #114 Build 2, decision 14; brief project-files/briefs/world-cards.md, "Build 2: the Tone
line"). SillyTavern's "author's note", inside the kit: a short line Dustin sets or clears from the DM panel in his
Gamemaster window (the Tone button), at most 150 characters, one for the campaign and one for the sandbox. Until he
clears it, every prompt to the story DM (Casper: player lines, rolls, nudges, alerts, fixes, the start-up prompt)
ends with one hidden line:

  [Tone, from Dustin, until he clears it: <text>. Mood only: never above Rule Zero, the rules or a book's facts.]

Not on handover turns, the fight desk or the roll desk, Haiku jobs, practice stand-ins or the rules clerk. Players
never see it: it is not in /state, the relay never carries /tone, and the panel shows the button only in a human GM
window. Check Malus shows it while it is set. Kept in panel\\tone.json (runtime state, never in the repo).
Pure code, no Foundry or Claude: python -m unittest test_tone -v
"""
import json
import os
import re
import threading
import time

MAX_CHARS = 150
HEAD = "[Tone, from Dustin, until he clears it: "
TAIL = " Mood only: never above Rule Zero, the rules or a book's facts.]"
MODES = ("campaign", "tutorial")
LABEL = {"campaign": "Campaign", "tutorial": "Sandbox"}
NEVER = ("claude",)          # the hidden Claude login never sets it: the line says it is Dustin's


def clean(text):
    """One plain line (square brackets made round, so it cannot close the hidden line), or None when it is empty or
    longer than MAX_CHARS."""
    t = re.sub(r"\s+", " ", str(text or "")).strip().replace("[", "(").replace("]", ")")
    if not t or len(t) > MAX_CHARS:
        return None
    return t


def line_for(text):
    """The hidden line for a tone's text."""
    t = str(text).rstrip()
    stop = "" if t.endswith(("!", "?")) else "."
    return HEAD + t.rstrip(".") + stop + TAIL


def has_line(prompt):
    """Does the prompt end with a Tone line?"""
    last = str(prompt or "").rstrip().rsplit("\n", 1)[-1]
    return last.startswith(HEAD) and last.endswith(TAIL)


def with_line(prompt, text):
    """The prompt with the Tone line at its end ("" text: as it was; never a second line)."""
    prompt = str(prompt or "")
    if not text or has_line(prompt):
        return prompt
    return prompt.rstrip("\n") + "\n\n" + line_for(text)


def refused(data):
    """Why setting or clearing from this caller is refused, or None. Only a human Gamemaster login on the PC itself:
    never over the players' relay, never a player's window, never the hidden Claude login."""
    data = data or {}
    if str(data.get("via") or "") == "relay":
        return "the Tone is set only from a Gamemaster window on the PC itself"
    who = str(data.get("user") or "").strip()
    if not who:
        return "the request names no login"
    if data.get("gm") is not True:
        return "only a Gamemaster login sets the Tone"
    if who.lower() in NEVER:
        return "the Claude login never sets the Tone: Dustin's own Gamemaster window does"
    return None


class Tone:
    """The Tone of each mode, kept in one small JSON file: {mode: {"text", "since", "by"}}. Read from the file each
    time (Check Malus and the bridge both read it), written whole under a lock."""

    def __init__(self, path):
        self.path = path              # None: no file (the bridge imported by a test); every mode has no Tone
        self.lock = threading.Lock()

    def _read(self):
        if not self.path:
            return {}
        try:
            with open(self.path, encoding="utf-8-sig") as f:
                d = json.load(f)
        except (OSError, ValueError):
            return {}
        return d if isinstance(d, dict) else {}

    def get(self, mode):
        """{"text", "since", "by"} for the mode, or None when none is set."""
        e = self._read().get(mode)
        if not isinstance(e, dict) or not clean(e.get("text")):
            return None
        return {"text": clean(e.get("text")), "since": e.get("since"), "by": str(e.get("by") or "")}

    def line(self, mode):
        """The hidden line for the mode's prompts, or ""."""
        e = self.get(mode)
        return line_for(e["text"]) if e else ""

    def _write(self, d):
        tmp = self.path + ".tmp"
        os.makedirs(os.path.dirname(os.path.abspath(self.path)), exist_ok=True)
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(d, f, indent=1)
        os.replace(tmp, self.path)

    def set(self, mode, text, by, now=None):
        t = clean(text)
        if t is None:
            n = len(re.sub(r"\s+", " ", str(text or "")).strip())
            return {"ok": False, "error": f"a Tone is one line of at most {MAX_CHARS} characters"
                                         + (f" (this one is {n})" if n else " (this one is empty: Clear takes it off)")}
        if not self.path:
            return {"ok": False, "error": "no Tone file: only the running bridge keeps one"}
        with self.lock:
            d = self._read()
            d[mode] = {"text": t, "since": time.time() if now is None else now, "by": str(by or "")}
            self._write(d)
        return {"ok": True, "tone": self.get(mode)}

    def clear(self, mode):
        if not self.path:
            return {"ok": True, "cleared": False}
        with self.lock:
            d = self._read()
            had = d.pop(mode, None)
            self._write(d)
        return {"ok": True, "cleared": bool(had)}


def shown(store):
    """Check Malus's words: "Campaign: Tone set since <date>: <text>." for each mode with one, or "" for none."""
    if store is None:
        return ""
    out = []
    for mode in MODES:
        e = store.get(mode)
        if e:
            when = time.strftime("%Y-%m-%d %H:%M", time.localtime(float(e["since"]))) if isinstance(e["since"], (int, float)) else "?"
            out.append(f"{LABEL[mode]}: Tone set since {when}: {e['text'].rstrip('.')}.")
    return " ".join(out)
