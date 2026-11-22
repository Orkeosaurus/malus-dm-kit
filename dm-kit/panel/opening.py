"""The session opening: a spoken "Previously..." (issue #27, brief project-files/briefs/session-opening.md;
Dustin's six answers "recc", 2026-11-20).

After each session the DM writes the recap page handouts/recap-<date>.json (sandbox: sandbox/handouts/), and in
the same file a short "previously": 60 to 90 words for the narrator. When the next session's ready check closes
(the reason names the session's start), the bridge plays it: a title card, then the narrator reads the words as
one clip while they show in the table's log, the opening theme under both. No DM turn is spent; the DM's prompt
says what the table heard, and its reply waits until the clip has ended.

Pure logic, no threads and no Foundry: bridge.py drives a Run with the clock and does the voice. Settings in
opening-config.json, read on each use. Campaign-neutral: nothing here knows a place, a PC or a player.
Test: test_opening.py."""
import glob
import json
import os
import re

DEFAULTS = {"on": True, "card_seconds": 5, "max_words": 120, "hold_seconds": 75}
MIN_WORDS = 20                   # fewer than this is not an opening (a stub, a forgotten field)
WORDS_PER_SECOND = 2.5           # the clip's length when the clip itself can't be measured
CLIP_SLACK = 1.5                 # Foundry picks the clip up within a second of the bridge publishing it
RECAP_FILE = re.compile(r"^recap-(\d{4}-\d{2}-\d{2})(?:[-_][\w-]*)?\.json$", re.I)
TITLE = re.compile(r"^\s*Session\s+(\d+)\s*[:.\-–—]\s*(.+?)\s*$", re.I)
BLOCK = ("[The opening has just played to the table: a title card, then the narrator reading this, word for word: "
         "\"{text}\" The table has heard it. Do not recap again.]")


def load_config(path):
    c = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            got = json.load(f)
        if isinstance(got, dict):
            c.update({k: v for k, v in got.items() if k in DEFAULTS})
    except Exception:
        pass
    c["on"] = c["on"] is True
    for k, lo in (("card_seconds", 0), ("max_words", MIN_WORDS), ("hold_seconds", 0)):
        try:
            c[k] = max(lo, float(c[k]) if k != "max_words" else int(c[k]))
        except (TypeError, ValueError):
            c[k] = DEFAULTS[k]
    return c


# ---------- the text ----------
WHISPER = re.compile(r"\[whisper\b[^\]]*\].*?(?:\[/whisper\]|$)", re.S | re.I)
TAG = re.compile(r"\{[^{}]{1,60}\}\s*[:,-]?\s*")


def clean(text):
    """The words the narrator reads: one voice, no whisper block, no `> ` line, no {Name} tag, no markdown."""
    text = WHISPER.sub(" ", str(text or ""))
    lines = [l for l in text.splitlines() if not l.strip().startswith(">")]
    text = TAG.sub("", " ".join(lines))
    text = re.sub(r"[*_`~#]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def words(text):
    return len(re.findall(r"[^\W_][\w'’-]*", str(text or "")))


def seconds_for(text):
    """How long the narrator takes over these words, when the clip can't say."""
    return max(3.0, words(text) / WORDS_PER_SECOND)


# ---------- which recap ----------
def recaps(handout_dir):
    """This mode's recap files, newest first: by the date in the name, then the one written last."""
    out = []
    for path in glob.glob(os.path.join(handout_dir, "recap-*.json")):
        m = RECAP_FILE.match(os.path.basename(path))
        if not m:
            continue
        try:
            mt = os.path.getmtime(path)
        except OSError:
            continue
        out.append((m.group(1), mt, os.path.basename(path), path))
    out.sort(reverse=True)
    return [p for *_, p in out]


def read_recap(path, max_words):
    """(recap, why not). recap: {id, path, title, text, folder} when its "previously" is usable."""
    rid = os.path.splitext(os.path.basename(path))[0]
    try:
        with open(path, encoding="utf-8-sig") as f:
            h = json.load(f)
    except Exception as e:
        return None, f"{rid}: does not parse ({type(e).__name__})"
    if not isinstance(h, dict):
        return None, f"{rid}: not a handout"
    raw = h.get("previously")
    if not isinstance(raw, str):
        return None, f"{rid}: no \"previously\" text"
    text = clean(raw)
    n = words(text)
    if n < MIN_WORDS:
        return None, f"{rid}: \"previously\" has {n} words, fewer than {MIN_WORDS}"
    if n > max_words:
        return None, f"{rid}: \"previously\" has {n} words, more than {max_words}"
    title = str(h.get("title") or "").strip() or rid
    return {"id": rid, "path": path, "title": title, "text": text, "folder": str(h.get("folder") or "Recaps").strip()}, ""


def pick(handout_dir, played=None, max_words=DEFAULTS["max_words"], log=None, rid=None):
    """The opening to play: the newest recap of this mode with a usable "previously", or None. None too when that
    one is the one already played (played: state["opening_played"]), so a second ready check the same night plays
    nothing. rid: that recap and no other, played or not (POST /opening)."""
    for path in recaps(handout_dir):
        name = os.path.splitext(os.path.basename(path))[0]
        if rid and name != rid:
            continue
        got, why = read_recap(path, max_words)
        if got is None:
            if log:
                log(f"opening: {why}; skipped")
            if rid:
                return None
            continue
        if not rid and got["id"] == played:
            return None
        return got
    return None


# ---------- what the table sees and the DM is told ----------
def card(title):
    """The title card: "Session 3: Ashes at the mill" gives "Session 4" over "Previously: Ashes at the mill"."""
    m = TITLE.match(str(title or ""))
    if m:
        return {"title": f"Session {int(m.group(1)) + 1}", "text": f"Previously: {m.group(2)}"}
    return {"title": "Previously", "text": str(title or "").strip()}


def journal_line(title, folder="Recaps"):
    return f"> The full account is in the Journal under {folder}: \"{title}\"."


def dm_block(text):
    return BLOCK.format(text=text)


# ---------- how long the clip is ----------
_BITRATES = {1: (0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320),     # MPEG-1 Layer III
             2: (0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160)}         # MPEG-2 and 2.5 Layer III
_RATES = {3: (44100, 48000, 32000), 2: (22050, 24000, 16000), 0: (11025, 12000, 8000)}


def _frame(b, i):
    """(length in bytes, seconds) of the Layer III frame whose header starts at b[i], or None."""
    if i + 4 > len(b) or b[i] != 0xFF or (b[i + 1] & 0xE0) != 0xE0:
        return None
    ver, layer = (b[i + 1] >> 3) & 3, (b[i + 1] >> 1) & 3
    bri, sri, pad = b[i + 2] >> 4, (b[i + 2] >> 2) & 3, (b[i + 2] >> 1) & 1
    if ver == 1 or layer != 1 or bri in (0, 15) or sri == 3:
        return None
    rate = _RATES[ver][sri]
    kbps = _BITRATES[1 if ver == 3 else 2][bri]
    if ver == 3:
        return 144000 * kbps // rate + pad, 1152 / rate
    return 72000 * kbps // rate + pad, 576 / rate


def mp3_seconds(path):
    """The length of an MP3 clip, counted frame by frame (a clip is several voices' MP3s joined end to end, so the
    frames may differ), or None when it can't be read."""
    try:
        with open(path, "rb") as f:
            b = f.read()
    except OSError:
        return None
    i, total, frames = 0, 0.0, 0
    while i + 4 <= len(b):
        if b[i:i + 3] == b"ID3" and i + 10 <= len(b):        # a tag in front of a voice's part
            size = (b[i + 6] & 0x7F) << 21 | (b[i + 7] & 0x7F) << 14 | (b[i + 8] & 0x7F) << 7 | (b[i + 9] & 0x7F)
            i += 10 + size
            continue
        fr = _frame(b, i)
        if fr is None:
            i += 1
            continue
        i += fr[0]
        total += fr[1]
        frames += 1
    return round(total, 2) if frames else None


# ---------- one opening, as it plays ----------
class Run:
    """An opening from the moment the card goes up: card (card_seconds), then the words and the clip, then over.
    The bridge calls speak() when due_to_speak(), clip_started() when the clip goes out, and ends it when over()."""

    def __init__(self, recap, now, c, sandbox=False):
        self.recap = recap
        self.id = f"op-{int(now * 1000)}"
        self.started = now
        self.card_seconds = float(c["card_seconds"])
        self.hold_until = now + float(c["hold_seconds"])
        self.card = dict(card(recap["title"]), seconds=self.card_seconds)
        self.folder = recap.get("folder") or "Recaps"
        if sandbox and not self.folder.lower().startswith("sandbox"):
            self.folder = "Sandbox " + self.folder[0].lower() + self.folder[1:]
        self.spoke = None          # when the words went out
        self.ends = None           # when the clip is over (an estimate until the clip is measured)
        self.clip_at = None        # when the clip went out to Foundry
        self.tracks = None         # POST /opening's test tracks for the theme (None: the music library's own)

    @property
    def text(self):
        return self.recap["text"]

    def entry_text(self):
        """The words as the table's log shows them, with the journal line (shown, never spoken) last."""
        return self.text + "\n\n" + journal_line(self.recap["title"], self.folder)

    def view(self):
        """The opening as every panel sees it in /state while it plays."""
        v = {"id": self.id, "recap": self.recap["id"], "card": dict(self.card), "theme": True,
             "speaking": self.spoke is not None}
        if self.tracks:
            v["tracks"] = list(self.tracks)
        return v

    def due_to_speak(self, now):
        return self.spoke is None and now - self.started >= self.card_seconds

    def speak(self, now):
        self.spoke = now
        self.ends = now + seconds_for(self.text) + CLIP_SLACK

    def clip_started(self, now, seconds=None):
        """The clip went out to Foundry; seconds: its measured length (None: the words' estimate)."""
        self.clip_at = now
        self.ends = now + (seconds if seconds else seconds_for(self.text)) + CLIP_SLACK

    def over(self, now):
        return self.spoke is not None and now >= (self.ends or now)

    def holding(self, now):
        """The DM's reply waits while this is true: until the clip has ended, at most hold_seconds from the card."""
        return now < self.hold_until and not self.over(now)
