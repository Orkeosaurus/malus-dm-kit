"""Private whispers: kept from the table, listed for the window that delivers them; a reply's Handout lines.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, re, subprocess, sys, time
import voice
import blows as BL
import dark_voice as DV
import do_lines as DL
import handouts as HO
import refresh as RF
import watch as W

import bridge as B


def _load_whispers():
    try:
        with open(B.WHISPER_FILE, encoding="utf-8-sig") as f:
            return json.load(f).get("whispers", [])
    except Exception:
        return []


def _save_whispers(ws):
    tmp = B.WHISPER_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"note": "Private DM whispers, written by the bridge. 'status' says where each got to; "
                           "'done' ones have reached everyone they were for.", "whispers": ws}, f, indent=1)
    os.replace(tmp, B.WHISPER_FILE)


def add_whisper(names, text, mode="campaign", outside=False, bargain=None):
    """Queue a private note for the named PCs/players; the GM's Foundry client delivers it. outside: it comes from outside the
    character (dark_voice.py): shown in its own look, never read aloud. bargain: the act it offers 1 Corruption point for."""
    text, beats = (text, []) if outside else B.shown_beats(text, mode)
    with B.WHISPER_LOCK:
        ws = B._load_whispers()
        wid = time.strftime("w%Y%m%d-%H%M%S") + f"-{len(ws) % 100:02d}"
        w = {"id": wid, "to": names, "text": text, "beats": beats, "clip": "wh-" + wid,
             "t": time.time(), "mode": mode, "status": "queued", "done": names == ["?"],
             **({"voice": True, "bargain": bargain} if outside else {})}
        ws.append(w)
        B._save_whispers(ws)
    B.log(f"whisper {wid} queued for {', '.join(names)}")
    return w


CLIP_WAIT = 30      # seconds a private note waits for its voice: a clip takes 1 to 6, and one that is never made held a note 90 s


def list_whispers():
    """Whispers still on their way, with whichever voice clips exist. A whisper is 'ready' once
    its clips are rendered (or after CLIP_WAIT, so a voice failure never holds it up)."""
    with B.WHISPER_LOCK:
        ws = [w for w in B._load_whispers() if not w.get("done")]
    d = voice.foundry_dir(voice.config())
    voiced = voice.config().get("enabled", True)
    out = []
    for w in ws:
        clips, missing = {}, 0
        for i, b in enumerate(w.get("beats") or []):
            if not voiced or not voice.clean(b.get("say", "")):
                continue
            name = f"{w['clip']}-b{i}.mp3"
            if os.path.exists(os.path.join(d, name)):
                clips[str(i)] = "malus-narrator/" + name
            else:
                missing += 1
        ready = missing == 0 or time.time() - w["t"] > B.CLIP_WAIT
        out.append({k: w[k] for k in ("id", "to", "text", "beats", "mode", "voice", "bargain") if k in w}
                   | {"clips": clips, "ready": ready})
    return out


def write_whisper_status(status, done):
    with B.WHISPER_LOCK:
        ws = B._load_whispers()
        changed = False
        for w in ws:
            new_status = status.get(w["id"], w.get("status"))
            new_done = w.get("done", False) or w["id"] in done
            if new_status != w.get("status") or new_done != w.get("done"):
                w["status"], w["done"], changed = new_status, new_done, True
        if changed:
            B._save_whispers(ws)


class WhispersPart:
    """Methods of bridge.DM. Private whispers: kept from the table, listed for the window that delivers them; a reply's Handout lines."""

    def _keep_private(self, text, raw=""):
        """The answer to a player's private whisper with no [whisper] block in it goes back to that
        player alone: the DM forgot the block, and the table must not hear it. An answer with a block
        is the DM's own split between the whisper and what the others notice, and is left as it is. In a fight the lines it
        is played by stay the table's (#141), and so does the whole answer when it spends a Fate point (raw, the reply as
        written, holds a "> Do: fate" line): the table saw the death, and sees the point spent."""
        pc = self.turn_whisper
        if not pc or not text or re.search(r"\[whisper\b", text, re.I) or W.is_quiet_reply(text):
            return text
        done = [DL.parse(x) for x in DL.take(raw)[1]]
        if any(d.get("form") == "fate" and d["args"]["how"] != "undo" for d in done):
            return text
        text = self._take_table(text)            # a "> Table:" line still sets the table and is never shown
        words, lines = BL.fight_lines(text, self._fight_on())      # the table's fight goes on: its lines are played, and nobody's secret
        if not words:
            return text
        B.log(f"the answer to {pc}'s whisper had no whisper block: it goes to {pc} alone" + (", its fight lines to the table" if lines else ""))
        if lines:
            with self.lock:
                self.do_facts.append(f"- Your answer to {pc}'s private line had no [whisper] block, so {pc}'s player alone read its words. Its "
                                     "fight lines were played. Tell the table now what it must know of it, and whose turn it is.")
        return f"[whisper {pc}]\n{words}\n[/whisper]" + (f"\n\n{lines}" if lines else "")

    def _take_whispers(self, text):
        """Cut [whisper Name] ... [/whisper] blocks out of a DM reply, queue each one for its
        player(s), and return what is left for the whole table."""
        found = list(B.WHISPER_BLOCK.finditer(text))
        if not found:
            return self._take_handouts(text)
        for m in found:
            names = [n.strip() for n in re.split(r",|&|\band\b", m.group(1)) if n.strip()]
            body = self._take_handouts(m.group(2).strip(), names or ["?"])   # a note slipped into a hand
            if not body:
                continue
            if not names:
                self.add("error", "The DM wrote a whisper without saying who it's for, so it was held back. "
                                  "Its text is in panel\\whispers.json.", held=True)   # no failed turn (bridge_magi.py)
                names = ["?"]
            elif DV.marked(body):
                self._take_voice(names, body)     # something outside the character speaks (bridge_dark_voice.py)
                continue
            else:
                self._dark_unmarked(names)
                body = self._rule_zero(body, "whisper", whisper=" and ".join(names))
                if not body:
                    continue                      # nothing left of it: the DM hears so (_rz_settle)
            w = B.add_whisper(names, body, self.mode)
            self._shown_now()                     # a private answer is its player's first words
            if names != ["?"]:
                self.turn_whispers += 1
                self.note_whisper(dir="out", to=names, text=body)
                self.feed("whisper_out", to=names, text=body)
                self._render_beats(w["clip"], w["beats"])
                self.add("note", f"The DM sent {' and '.join(names)} a private note.", secret=True, health=False)   # GM logins only
        return self._take_handouts(re.sub(r"\n{3,}", "\n\n", B.WHISPER_BLOCK.sub("", text)).strip())

    # ---------- papers (handouts.py, brief project-files/briefs/handouts.md, issue #28) ----------
    def _take_handouts(self, text, whisper=None):
        """Cut the "> Handout ..." lines out of a piece of the reply and carry them out now, as it is delivered: the
        paper's holder and readers change in papers.json, and the table's GM window opens it on their screens within
        seconds. Inside a whisper (whisper: its names) a line may name only them. A line that cannot be carried out
        changes nothing at the table; the DM hears why on its next prompt."""
        text, lines = HO.take_lines(text)
        if not lines:
            return text
        if self.turn_kind in RF.KINDS:                # a handover or start-up turn touches nothing at the table
            with self.lock:
                self.do_facts.extend(f"- Handout line not carried out (a handover or start-up reply touches nothing at "
                                     f"the table): \"{x.get('text', '')}\". Give it again when the story reaches it." for x in lines)
            return text
        allowed = None
        if whisper is not None:
            allowed = list(whisper)
            for u in (B.HAND_STATE.get(self.mode) or {}).get("users") or []:   # a whisper may name the player
                if isinstance(u, dict) and u.get("pc") and str(u.get("name", "")).lower() in {w.lower() for w in whisper}:
                    allowed.append(str(u["pc"]))
        facts = B.carry_handouts(self.mode, lines, self._pc_names(), self._roll_party(time.time()), allowed)
        if facts:
            with self.lock:
                self.do_facts.extend(facts)
        return text

    def note_whisper(self, **w):
        """Tonight's whispers, both ways, word for word (a fresh conversation is handed them). In state*.json,
        so a new night starts empty."""
        with self.lock:
            ws = self.state.setdefault("whispers", [])
            ws.append({"t": time.time(), **w})
            del ws[:-200]                         # saved with the next history entry or turn end

    def _render_beats(self, clip, beats):
        """Voice every beat in the background, first beat first, into Data\\malus-narrator."""
        try:
            if not voice.config().get("enabled", True):
                return
            job = [{"clip": f"{clip}-b{i}", "say": b.get("say", "")} for i, b in enumerate(beats)]
            path = os.path.join(voice.TMP, f"{clip}-{self.mode}-beats.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump(job, f)
            subprocess.Popen([sys.executable, voice.__file__, "--render-beats", path],
                             creationflags=0x08000000, close_fds=True)
        except Exception as e:
            B.log(f"beat render error: {e!r}")
