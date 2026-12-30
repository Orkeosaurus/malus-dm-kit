"""Malus DM: the scribe (2026-11-17, brief briefs/dm-helper-local-model.md section 3).

Running notes of the story as it is played, and a short story-so-far, written by the DM Helper's
local model (or, when it is off, by the table hand standing in: table_hand.py, 2026-11-21), so nothing
is lost when a game ends without the DM's end-of-session write-up.
The notes are for the DM only: never shown to any player. The campaign log stays the master
record and only the DM writes it.

  feed-<mode>.jsonl     one JSON line per item the bridge saw (player, roll, dm, ooc, facts,
                        whisper_in, whisper_out), written whether or not the model is running
  state.json            how far the feed has been noted, and which dates have a rollup
  notes/<date>.md       the notes, under time headings (another mode: notes/<mode>-<date>.md)
  story-so-far.md       one entry per session date (another mode: story-so-far-<mode>.md)
  story-archive.md      older entries, moved there unchanged when story-so-far passes ~2000 words

Private whispers never go to the model: code writes them into the notes word for word, marked
private. The model's text is only ever a memory aid. No bridge or Foundry imports here; the
model is a call(messages, max_tokens, temperature, timeout) -> str | None handed in.

World cards #114 (2026-12-19): the DM's own scene summaries (dm-kit/scenes/<night>.md, world_cards.py) come in
through scenes(mode, date) -> [summary], handed in. A notes pass then gets them at its head in place of its own
last notes, and the transcript since the last summary only; the story-so-far entry of a night with summaries is
rolled up from them.
Campaign-neutral: no scene, actor, player or plot name lives here.
"""
import glob, json, os, re, threading, time

import world_cards as WC

GAP_HOURS = 6            # a gap this long starts a new session date
MAX_PASS_CHARS = 6000    # transcript text in one notes pass
PRIVATE_CUT = 300
STORY_MAX_WORDS = 2000
STORY_KEEP_WORDS = 1200
TRANSCRIPT_KINDS = ("player", "roll", "dm", "ooc")
BULLET = re.compile(r"^(?:[-*•]|\d+[.)])\s+")

NOTES_SYSTEM = """You are a careful scribe keeping notes on a tabletop roleplaying game for its game master. You get the last notes already written and a new piece of the game's transcript.

Write 3 to 8 short bullets, past tense, about the new transcript only: who did what and where, what was learned, what was promised or owed, what changed hands, and each new non-player character with a few words on who they are.
Rules:
- Only what the transcript says. Never guess what anyone thinks, feels or plans.
- Spell every name exactly as the transcript does.
- Ignore out-of-character talk, except a rules ruling by the game master, noted as "Ruling: ...".
- Each bullet starts with "- ". No heading, no other text."""

ROLLUP_SYSTEM = """You condense a game master's session notes for a tabletop roleplaying game into a short story-so-far entry.
Write one paragraph of at most 150 words, past tense, saying what happened in this session. Then a line "Loose ends:" and up to five bullets starting with "- ": open questions, promises, debts and threats still waiting.
Only what the notes say; spell names as the notes do; never guess what anyone thinks or plans."""

CONDENSE_SYSTEM = """Condense these game notes into at most 10 bullets starting with "- ", keeping every name, place, item and outcome that matters. Only what the notes say."""

EARLIER_SYSTEM = """Condense these older story-so-far entries of a tabletop roleplaying game into one paragraph of at most 150 words, past tense, oldest events first. Only what the entries say; spell names as they do."""

BLOCK_HEAD = ("[Scribe's notes, from the DM Helper's scribe. A memory aid, not canon: campaign-log.md "
              "wins, and the action log is the record. Never read this out.]")


def words(text):
    return len(re.findall(r"\S+", text or ""))


def clean_bullets(answer, limit=1500):
    """The model's bullets as '- ...' lines, or None if the answer is empty, too long or not a list."""
    if not answer or len(answer) > limit:
        return None
    lines = [l.strip() for l in str(answer).splitlines() if l.strip()]
    bullets = [l for l in lines if BULLET.match(l)]
    if not bullets or len(bullets) < 0.7 * len(lines):
        return None
    out = []
    for b in bullets:
        t = BULLET.sub("", b).strip()
        t = re.sub(r"^\[table\]\s*|^\(private[^)]*\)\s*", "", t, flags=re.I)   # code's own marks are code's
        if t:
            out.append("- " + t)
    return out[:12] or None


def session_dates(items, gap_hours=GAP_HOURS):
    """The session date (local, YYYY-MM-DD) of each item: the date of the first item after a gap
    of gap_hours or more, so a game that runs past midnight stays in one file."""
    out, start, prev = [], None, None
    for it in items:
        t = float(it.get("t") or 0) if it else (prev or 0)
        if start is None or prev is None or t - prev >= gap_hours * 3600:
            start = t
        out.append(time.strftime("%Y-%m-%d", time.localtime(start)))
        prev = t
    return out


def render(item):
    """One transcript line for the model (whispers and facts never come here)."""
    k, text = item.get("kind"), str(item.get("text") or "").strip()
    if k == "player":
        return "Player: " + text
    if k == "roll":
        return "Dice: " + text
    if k == "ooc":
        return f"Chat from {item.get('who') or 'a player'} (out of character): {text}"
    if k == "dm":
        lines = []
        for l in text.splitlines():
            if re.match(r"^\s*>\s*\(OOC\)", l, re.I):
                lines.append("[out of character] " + re.sub(r"^\s*>\s*\(OOC\)\s*", "", l, flags=re.I))
            else:
                lines.append(l)
        return "GM: " + "\n".join(lines).strip()
    return ""


def private_line(item):
    text = re.sub(r"\s+", " ", str(item.get("text") or "")).strip()
    if len(text) > PRIVATE_CUT:
        text = text[:PRIVATE_CUT] + "..."
    text = text.replace('"', "'")
    if item.get("kind") == "whisper_in":
        return f'- (private, {item.get("pc") or item.get("who") or "a player"} to the DM) "{text}"'
    to = item.get("to") or []
    to = " and ".join(to) if isinstance(to, list) else str(to)
    return f'- (private, the DM to {to or "a player"}) "{text}"'


SCENES_LEAD = "What has happened tonight, from the game master's own scene summaries (for names and continuity):"


def notes_messages(prior, transcript, scenes=""):
    """scenes: tonight's summaries (world_cards.scribe_head), used at the head in place of the prior notes."""
    if scenes:
        head = f"{SCENES_LEAD}\n{scenes}"
    else:
        head = "Notes already written (for names and continuity):\n" + ("\n".join(prior[-15:]) if prior else "(none yet)")
    return [{"role": "system", "content": NOTES_SYSTEM},
            {"role": "user", "content": f"{head}\n\n"
                                        f"New transcript:\n{transcript}\n\nBullets about the new transcript:"}]


class Scribe:
    def __init__(self, root, call, log=None, now=time.time, scenes=None):
        """scenes(mode, date) -> that night's scene summaries (world_cards.read_scenes), or None for none."""
        self.root, self.call, self.now = root, call, now
        self.scenes_of = scenes
        self.log = log or (lambda m: None)
        self.lock = threading.RLock()       # the files; held only for quick reads and writes, never a model call
        self.pass_lock = threading.Lock()   # one notes pass at a time (the model call runs under this one only)
        self.gen = {}                       # mode -> count of forgets, so a pass that outlived one is dropped
        self.force = set()          # modes with "New" pressed: note everything pending
        os.makedirs(os.path.join(root, "notes"), exist_ok=True)

    # ---------- paths ----------
    def feed_path(self, mode):
        return os.path.join(self.root, f"feed-{mode}.jsonl")

    def notes_path(self, mode, date):
        return os.path.join(self.root, "notes", (f"{date}.md" if mode == "campaign" else f"{mode}-{date}.md"))

    def story_path(self, mode):
        return os.path.join(self.root, "story-so-far.md" if mode == "campaign" else f"story-so-far-{mode}.md")

    def archive_path(self, mode):
        return os.path.join(self.root, "story-archive.md" if mode == "campaign" else f"story-archive-{mode}.md")

    # ---------- feed and state ----------
    def append(self, mode, kind, **fields):
        item = {"t": round(self.now(), 3), "kind": kind, **fields}
        with self.lock:
            with open(self.feed_path(mode), "a", encoding="utf-8") as f:
                f.write(json.dumps(item, ensure_ascii=False) + "\n")

    def read_feed(self, mode):
        try:
            with open(self.feed_path(mode), encoding="utf-8") as f:
                raw = f.read().splitlines()
        except FileNotFoundError:
            return []
        out = []
        for line in raw:
            try:
                it = json.loads(line)
                out.append(it if isinstance(it, dict) else None)
            except Exception:
                out.append(None)
        return out

    def _state(self):
        try:
            with open(os.path.join(self.root, "state.json"), encoding="utf-8") as f:
                st = json.load(f)
        except Exception:
            st = {}
        st.setdefault("pointers", {})
        st.setdefault("rollups", {})
        return st

    def _save_state(self, st):
        p = os.path.join(self.root, "state.json")
        with open(p + ".tmp", "w", encoding="utf-8") as f:
            json.dump(st, f, indent=1)
        os.replace(p + ".tmp", p)

    def pending(self, mode):
        """(items not yet noted, their dates, the pointer)"""
        items = self.read_feed(mode)
        dates = session_dates(items)
        p = int(self._state()["pointers"].get(mode, 0))
        return items, dates, min(p, len(items))

    def pending_chars(self, mode):
        items, _, p = self.pending(mode)
        return sum(len(str(it.get("text") or "")) + sum(len(x) for x in it.get("lines") or [])
                   for it in items[p:] if it)

    def due(self, mode, chunk_chars, idle_minutes):
        items, _, p = self.pending(mode)
        rest = [it for it in items[p:] if it]
        if not rest:
            self.force.discard(mode)
            return False
        if mode in self.force:
            return True
        size = sum(len(str(it.get("text") or "")) for it in rest)
        return size >= chunk_chars or self.now() - float(rest[-1].get("t") or 0) >= idle_minutes * 60

    # ---------- notes ----------
    def prior_bullets(self, mode, date):
        """Bullets already in that date's notes, without private lines (which never go to the model)."""
        try:
            with open(self.notes_path(mode, date), encoding="utf-8") as f:
                lines = f.read().splitlines()
        except FileNotFoundError:
            return []
        return [l for l in lines if l.startswith("- ") and not l.startswith("- (private")]

    def scenes(self, mode, date):
        """That night's scene summaries, [] when none or the reader fails (the scribe carries on as before)."""
        if not self.scenes_of or not date:
            return []
        try:
            return list(self.scenes_of(mode, date) or [])
        except Exception as e:
            self.log(f"scribe ({mode}): scene summaries could not be read ({e})")
            return []

    def bullets_after(self, mode, date, since):
        """The bullets (private lines left out) of that date's passes that ended at or after `since` (epoch), for
        what the DM's scene summaries do not cover yet. A pass's time is its "### HH:MM to HH:MM" head, rebuilt from
        the date and the head's day ("+1d": its end is past the night's first midnight, #167). A head with no day, as
        all were before: a clock that goes back has passed midnight."""
        try:
            with open(self.notes_path(mode, date), encoding="utf-8") as f:
                lines = f.read().splitlines()
        except FileNotFoundError:
            return []
        try:
            base = time.mktime(time.strptime(date, "%Y-%m-%d"))
        except ValueError:
            return []
        out, keep, day, last = [], False, 0, None
        for l in lines:
            m = re.match(r"^### (\d\d):(\d\d) to (\d\d):(\d\d)(?: \+(\d+)d)?", l)
            if m:
                a, b = int(m.group(1)) * 60 + int(m.group(2)), int(m.group(3)) * 60 + int(m.group(4))
                if last is not None and a < last:
                    day += 1
                end_day = int(m.group(5)) if m.group(5) else day + (1 if b < a else 0)
                last = b
                day = end_day
                keep = base + end_day * 86400 + b * 60 >= since - 59        # the head is to the minute
            elif keep and l.startswith("- ") and not l.startswith("- (private"):
                out.append(l)
        return out

    def note_pass(self, mode):
        """Note the next chunk of the feed. Returns True if the pointer moved, False if nothing
        was pending, the model did not answer (the chunk waits for next time) or the mode's notes
        were forgotten meanwhile.
        The model call runs without self.lock, so append() (the bridge's feed, on every player line)
        never waits for it: the chunk is read under the lock, the model asked unlocked, and the
        notes written and the pointer moved under the lock again. Lines appended meanwhile sit after
        the chunk's end and wait for the next pass (2026-11-26)."""
        with self.pass_lock:
            with self.lock:
                items, dates, p = self.pending(mode)
                if p >= len(items):
                    return False
                gen = self.gen.get(mode, 0)
                end, size, date = p, 0, None
                while end < len(items):
                    it = items[end]
                    if it is not None:
                        if date is None:
                            date = dates[end]
                        elif dates[end] != date:
                            break
                        n = len(render(it)) if it.get("kind") in TRANSCRIPT_KINDS else 0
                        if size and size + n > MAX_PASS_CHARS:
                            break
                        size += n
                    end += 1
                chunk = [it for it in items[p:end] if it]
                if not chunk:
                    self._move(mode, end)
                    return True
                scenes = self.scenes(mode, date)
                since = scenes[-1]["t"] if scenes else 0         # the transcript since the last summary only
                told = [it for it in chunk if it.get("kind") in TRANSCRIPT_KINDS
                        and not (since and float(it.get("t") or 0) < since)]
                transcript = "\n".join(render(it) for it in told).strip()
                msgs = (notes_messages(self.prior_bullets(mode, date), transcript, WC.scribe_head(scenes))
                        if transcript else None)
                covered = bool(scenes) and not transcript and any(
                    it.get("kind") in TRANSCRIPT_KINDS for it in chunk)
            bullets = []
            if msgs:
                answered = False
                for _ in range(2):
                    ans = self.call(msgs, max_tokens=500, temperature=0.2, timeout=180)
                    if ans is None:
                        continue
                    answered = True
                    bullets = clean_bullets(ans)
                    if bullets:
                        break
                if not answered:
                    return False
                bullets = bullets or ["- (not summarised; see the feed)"]
            with self.lock:
                if self.gen.get(mode, 0) != gen or self.pending(mode)[2] != p:
                    self.log(f"scribe ({mode}): a notes pass was dropped (the notes were reset while it ran)")
                    return False
                facts = [f"- [table] {l}" for it in chunk if it.get("kind") == "facts" for l in it.get("lines") or []]
                private = [private_line(it) for it in chunk if it.get("kind") in ("whisper_in", "whisper_out")]
                t0, t1 = float(chunk[0].get("t") or 0), float(chunk[-1].get("t") or 0)
                head = (f"### {time.strftime('%H:%M', time.localtime(t0))} to {time.strftime('%H:%M', time.localtime(t1))}"
                        + WC.day_mark(WC.days_on(date, t1)))     # (its end's day: bullets_after)
                path = self.notes_path(mode, date)
                new = not os.path.exists(path)
                with open(path, "a", encoding="utf-8") as f:
                    if new:
                        f.write(f"# Scribe's notes, {date} (the DM Helper's scribe; GM only, not canon)\n\n")
                    mark = ([f"(covered by the DM's scene summaries, to {scenes[-1]['hm']})"] if covered else [])
                    f.write(head + "\n" + "\n".join(mark + bullets + facts + private) + "\n\n")
                self._move(mode, end)
            self.log(f"scribe ({mode}): noted {len(chunk)} item(s) into {os.path.basename(path)}"
                     + (f", {len(scenes)} scene summar{'y' if len(scenes) == 1 else 'ies'} at its head"
                        + (" (covered: no model call)" if covered else "") if scenes else ""))
            return True

    def _move(self, mode, end):
        st = self._state()
        st["pointers"][mode] = end
        self._save_state(st)

    def work(self, mode, chunk_chars=3000, idle_minutes=10, final=False):
        """Run the notes passes that are due (all of them when final or forced), then any rollup
        that is missing. Returns True if nothing is left pending."""
        while final or self.due(mode, chunk_chars, idle_minutes):
            items, _, p = self.pending(mode)
            if p >= len(items):
                break
            if not self.note_pass(mode):
                return False
        self.force.discard(mode)
        for date in self.rollups_due(mode, include_latest=final):
            if not self.rollup(mode, date):
                return False
        return True

    # ---------- rollup and story-so-far ----------
    def note_dates(self, mode):
        d = os.path.join(self.root, "notes")
        pat = re.compile(r"^(\d{4}-\d{2}-\d{2})\.md$" if mode == "campaign" else rf"^{re.escape(mode)}-(\d{{4}}-\d{{2}}-\d{{2}})\.md$")
        return sorted(m.group(1) for m in (pat.match(n) for n in os.listdir(d)) if m)

    def rollups_due(self, mode, include_latest=False):
        """Dates whose notes changed since their rollup (or have none). The latest date waits for
        the end of the night (include_latest), any earlier one is due at once."""
        dates = self.note_dates(mode)
        st = self._state()["rollups"]
        out = []
        for i, d in enumerate(dates):
            if i == len(dates) - 1 and not include_latest:
                continue
            n, sc = len(self.prior_bullets(mode, d)), len(self.scenes(mode, d))
            was = st.get(f"{mode}:{d}", {})
            if (n or sc) and (was.get("n") != n or was.get("s", 0) != sc):
                out.append(d)
        return out

    def rollup(self, mode, date):
        """The story-so-far entry for a date: from the DM's scene summaries when that night has any (world cards
        #114), else from the scribe's bullets."""
        bullets = self.prior_bullets(mode, date)
        scenes = self.scenes(mode, date)
        source = ["- " + WC.one_line(e) for e in scenes] if scenes else bullets
        if not source:
            return True
        lead = ", from the game master's own scene summaries" if scenes else ""
        text = "\n".join(source)
        if len(text) > 5000:                       # too long for one call: condense in halves first
            half = len(source) // 2
            parts = []
            for part in (source[:half], source[half:]):
                ans = self.call([{"role": "system", "content": CONDENSE_SYSTEM},
                                 {"role": "user", "content": "\n".join(part)}], max_tokens=500, temperature=0.2, timeout=180)
                got = clean_bullets(ans, limit=2500)
                if not got:
                    return False
                parts += got
            text = "\n".join(parts)
        ans = None
        for _ in range(2):
            ans = self.call([{"role": "system", "content": ROLLUP_SYSTEM},
                             {"role": "user", "content": f"Session notes ({date}){lead}:\n{text}"}],
                            max_tokens=450, temperature=0.2, timeout=180)
            entry = self._entry(ans)
            if entry:
                break
        else:
            return False
        self._put_entry(mode, date, entry)
        st = self._state()
        st["rollups"][f"{mode}:{date}"] = {"n": len(bullets), "s": len(scenes), "t": round(self.now())}
        self._save_state(st)
        self.log(f"scribe ({mode}): story-so-far entry for {date}")
        self._archive_if_long(mode)
        return True

    @staticmethod
    def _entry(ans):
        """Paragraph (cut to 150 words) and up to five loose ends, or None."""
        if not ans or len(ans) > 3000:
            return None
        parts = re.split(r"\n\s*\**\s*loose ends\s*:?\s*\**\s*\n?", ans.strip(), maxsplit=1, flags=re.I)
        para = re.sub(r"\s+", " ", parts[0]).strip()
        if not para or BULLET.match(para):
            return None
        w = para.split()
        if len(w) > 150:
            para = " ".join(w[:150]).rstrip(",;:") + "..."
        ends = []
        if len(parts) > 1:
            ends = [("- " + BULLET.sub("", l.strip()).strip()) for l in parts[1].splitlines() if BULLET.match(l.strip())][:5]
        return para + ("\n\nLoose ends:\n" + "\n".join(ends) if ends else "")

    def entries(self, mode):
        """[(heading, body)] from story-so-far, in file order."""
        try:
            with open(self.story_path(mode), encoding="utf-8") as f:
                text = f.read()
        except FileNotFoundError:
            return []
        out = []
        for m in re.finditer(r"^## (.+?)\n(.*?)(?=^## |\Z)", text, re.S | re.M):
            out.append((m.group(1).strip(), m.group(2).strip()))
        return out

    def _write_entries(self, mode, entries):
        earlier = [e for e in entries if e[0] == "Earlier"]
        dated = sorted((e for e in entries if e[0] != "Earlier"), key=lambda e: e[0])
        body = "".join(f"## {h}\n{b}\n\n" for h, b in earlier[:1] + dated)
        head = "# Story so far (the DM Helper's scribe; GM only, a memory aid, not canon: campaign-log.md wins)\n\n"
        p = self.story_path(mode)
        with open(p + ".tmp", "w", encoding="utf-8") as f:
            f.write(head + body)
        os.replace(p + ".tmp", p)

    def _put_entry(self, mode, date, body):
        es = [e for e in self.entries(mode) if e[0] != date] + [(date, body)]
        self._write_entries(mode, es)

    def _archive_if_long(self, mode):
        es = self.entries(mode)
        if sum(words(b) for _, b in es) <= STORY_MAX_WORDS:
            return
        dated = sorted((e for e in es if e[0] != "Earlier"), key=lambda e: e[0])
        earlier = [e for e in es if e[0] == "Earlier"]
        moved, keep = list(earlier), list(dated)
        while keep and sum(words(b) for _, b in keep) > STORY_KEEP_WORDS and len(keep) > 1:
            moved.append(keep.pop(0))
        if not moved:
            return
        src = "\n\n".join(f"{h}:\n{b.split('Loose ends:')[0].strip()}" for h, b in moved)
        ans = self.call([{"role": "system", "content": EARLIER_SYSTEM}, {"role": "user", "content": src}],
                        max_tokens=400, temperature=0.2, timeout=180)
        para = re.sub(r"\s+", " ", ans or "").strip()
        if not para or len(para) > 2000:
            return                                  # try again after the next rollup
        with open(self.archive_path(mode), "a", encoding="utf-8") as f:
            for h, b in moved:
                f.write(f"## {h}\n{b}\n\n")
        self._write_entries(mode, [("Earlier", para)] + keep)
        self.log(f"scribe ({mode}): moved {len(moved)} older entr{'y' if len(moved) == 1 else 'ies'} to the archive")

    # ---------- a sandbox reset ----------
    def forget(self, mode, dest):
        """A sandbox reset: move every file of this mode's notes (feed, dated notes, story so far, archive) into
        dest and start its pointer and rollups over, so its next conversation is handed no old notes. Nothing is
        deleted. Returns the names moved. The campaign's notes are never forgotten (ValueError)."""
        if mode == "campaign":
            raise ValueError("the campaign's notes are never forgotten")
        with self.lock:
            self.gen[mode] = self.gen.get(mode, 0) + 1     # a notes pass running now is dropped when it comes back
            paths = [self.feed_path(mode), self.story_path(mode), self.archive_path(mode),
                     *glob.glob(os.path.join(self.root, "notes", f"{mode}-*.md"))]
            moved = []
            for p in paths:
                if os.path.exists(p):
                    os.makedirs(dest, exist_ok=True)
                    os.replace(p, os.path.join(dest, os.path.basename(p)))
                    moved.append(os.path.basename(p))
            st = self._state()
            st["pointers"].pop(mode, None)
            st["rollups"] = {k: v for k, v in st["rollups"].items() if not k.startswith(f"{mode}:")}
            self._save_state(st)
            self.force.discard(mode)
        if moved:
            self.log(f"scribe ({mode}): notes moved aside ({', '.join(moved)})")
        return moved

    # ---------- the block for a new conversation ----------
    def block(self, mode, max_words=300, tonight=None):
        """What a new conversation's first prompt carries, or "" when there are no notes.
        tonight: (night date, time of its last scene summary) when the prompt carries tonight's summaries (world cards
        #114): that night's notes not yet rolled up are then only those after the last summary."""
        es = [e for e in self.entries(mode)]
        dated = sorted((e for e in es if e[0] != "Earlier"), key=lambda e: e[0])
        ordered = [e for e in es if e[0] == "Earlier"][:1] + dated
        picked, total = [], 0
        for h, b in reversed(ordered):
            w = words(b)
            if picked and total + w > max_words:
                break
            if not picked and w > max_words:
                b = " ".join(b.split()[:max_words]) + "..."
                w = max_words
            picked.insert(0, (h, b))
            total += w
        parts = [f"{h}: {b}" for h, b in picked]
        dates = self.note_dates(mode)
        latest = dates[-1] if dates else None
        if latest:
            st = self._state()["rollups"].get(f"{mode}:{latest}", {})
            bl = self.prior_bullets(mode, latest)
            if tonight and tonight[0] == latest:
                bl = self.bullets_after(mode, latest, tonight[1])
                if bl:
                    parts.append(f"Notes from {latest} after your last scene summary:\n" + "\n".join(bl[-40:]))
            elif bl and st.get("n") != len(bl):
                parts.append(f"Notes from {latest}, not yet rolled up:\n" + "\n".join(bl[-40:]))
        if not parts:
            return ""
        rel = lambda p: "panel\\scribe\\" + os.path.relpath(p, self.root).replace("/", "\\")
        where = (f"Full notes: {rel(self.notes_path(mode, latest))} and {rel(self.story_path(mode))}" if latest
                 else f"Full notes: {rel(self.story_path(mode))}")
        return BLOCK_HEAD + "\n" + "\n\n".join(parts) + "\n" + where
