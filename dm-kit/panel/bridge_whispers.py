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
import rule_zero as Z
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


def add_whisper(names, text, mode="campaign", voice=False, bargain=None):
    """Queue a private note for the named PCs/players; the GM's Foundry client delivers it. voice: it comes from outside the
    character (dark_voice.py): shown in its own look, never read aloud. bargain: the act it offers 1 Corruption point for."""
    text, beats = (text, []) if voice else B.shown_beats(text, mode)
    with B.WHISPER_LOCK:
        ws = B._load_whispers()
        wid = time.strftime("w%Y%m%d-%H%M%S") + f"-{len(ws) % 100:02d}"
        w = {"id": wid, "to": names, "text": text, "beats": beats, "clip": "wh-" + wid,
             "t": time.time(), "mode": mode, "status": "queued", "done": names == ["?"],
             **({"voice": True, "bargain": bargain} if voice else {})}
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


def dark_rows(mode):
    """The PCs with Corruption whose players are in, as the table's window last reported them (dark-voice.js); [] when it has gone
    quiet."""
    st = B.HAND_STATE.get(mode) or {}
    return st.get("dark") or [] if time.time() - float(st.get("t") or 0) < B.HAND_STATE_SECONDS else []


def dark_sheet(mode):
    """This session's count of Corruption whispers; the caller holds B.DARK_LOCK."""
    return DV.Sheet(B.DARK_FILE, mode, gap_seconds=float(B.do_cfg(mode)["session_gap_hours"]) * 3600)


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
                self._take_voice(names, body)     # something outside the character speaks (dark_voice.py)
                continue
            else:
                body = self._rule_zero(body, "whisper", whisper=" and ".join(names))
                if not body:
                    continue                      # nothing left of it: the DM hears so (_rz_settle)
            w = B.add_whisper(names, body, self.mode)
            if names != ["?"]:
                self.turn_whispers += 1
                self.note_whisper(dir="out", to=names, text=body)
                self.feed("whisper_out", to=names, text=body)
                self._render_beats(w["clip"], w["beats"])
                self.add("note", f"The DM sent {' and '.join(names)} a private note.", secret=True, health=False)   # GM logins only
        return self._take_handouts(re.sub(r"\n{3,}", "\n\n", B.WHISPER_BLOCK.sub("", text)).strip())

    # ---------- Corruption whispers (dark_voice.py, brief project-files/briefs/corruption-whispers.md, issue #187) ----------
    def _dark_line(self, kind):
        """[the line that says something may whisper to a PC now], or []: on a player's own prompt at a quiet moment alone.
        No fight, no test waiting, no private talk or bargain open with that player. Never holds a prompt up."""
        try:
            rows = B.dark_rows(self.mode)
            if (kind != "player" or not rows or not B.cfg()["dark_voice"] or self.state.get("table_state", "play") != "play"
                    or self.desk is not None or self.desk_pending is not None or self.roll_pending or self._fight_on()
                    or (self.mode == "tutorial" and B.tutorial_load() is not None) or self.session_zero()):
                return []
            now = time.time()
            with self.lock:
                recent = [w for w in self.state.get("whispers") or [] if now - float(w.get("t") or 0) < DV.TALK]
            heard = [n for w in recent for n in [w.get("pc"), *(w.get("to") or [])] if n]
            talking = {DV.key((DV.row_of(rows, n) or {"pc": n})["pc"]) for n in heard}
            with B.DARK_LOCK:
                row = B.dark_sheet(self.mode).due(rows, now, talking)
            if row is None:
                return []
            B.log(f"Corruption whispers ({self.mode}): the DM may write one now")
            return [DV.nudge(row, row["bargain"])]
        except Exception as e:
            B.log(f"Corruption whispers ({self.mode}) error: {e!r}")
            return []

    def _dark_tell(self, line):
        with self.lock:
            self.do_facts.append(line)

    def _take_voice(self, names, body):
        """A [whisper <PC>] block with a "Voice:" or "Bargain:" line: sent to that player alone, in its own look and without a
        sound, when code asked for one; what it says of the character's own mind is cut first."""
        now, name = time.time(), " and ".join(names)
        row = DV.row_of(B.dark_rows(self.mode), names[0])
        pc = row["pc"] if row else names[0]
        with B.DARK_LOCK:
            sheet = B.dark_sheet(self.mode)
            asked, offered = sheet.asked(pc, now), sheet.offered(pc)
        why = (DV.NOT_ONE if len(names) != 1 else DV.SWITCHED_OFF if row and row["off"] else None if asked else DV.NOT_ASKED)
        if why:
            B.log(f"Corruption whispers ({self.mode}): one was not sent")
            return self._dark_tell(DV.not_sent(name, why))
        words, act = DV.take(body)
        party = self._rz_party()
        words, cuts = Z.outside(words, party, DV.first(pc))
        if cuts and not words:
            act = ""
        elif act and offered:
            act = ""
            self._dark_tell(DV.no_bargain(name))
        elif act:
            act, bad = Z.outside(act, party, DV.first(pc))
            cuts += bad
        if not words and not cuts:
            return self._dark_tell(DV.not_sent(name, DV.NO_WORDS))
        if cuts:
            self.turn_cuts.append({"cuts": cuts, "whisper": name, "empty": not words})
        words = self._rule_zero(words, "whisper", whisper=name) if words else ""
        if not words:
            return                                # the DM hears so (_rz_settle)
        B.add_whisper(names, words, self.mode, voice=True, bargain=act or None)
        with B.DARK_LOCK:
            B.dark_sheet(self.mode).sent(pc, now, bargain=bool(act))
        self.turn_whispers += 1
        told = f"Voice: {words}" + (f"\nBargain: {act}" if act else "")
        self.note_whisper(dir="out", to=names, text=told)
        self.feed("whisper_out", to=names, text=told)
        B.log(f"Corruption whispers ({self.mode}): a voice to {name}{', with a bargain' if act else ''}")
        self.add("note", f"The DM sent {name} a private note.", secret=True, health=False)   # GM logins only

    def dark_op(self, data):
        """POST /dark-voice {mode, op}: state (the session's count); for the PC test, in the sandbox only: ask (code's own ask
        for {pc} stands now), shift ({minutes}: the session's clock moved on) and reset."""
        op, now = str(data.get("op") or "state"), time.time()
        if op not in ("state", "ask", "shift", "reset") or (op != "state" and self.mode != "tutorial"):
            return {"ok": False, "error": "op is state, or in the sandbox ask, shift or reset"}
        with B.DARK_LOCK:
            sheet = B.dark_sheet(self.mode)
            if op == "ask":
                sheet.ask(str(data.get("pc") or ""), now)
            elif op == "shift":
                sheet.shift(float(data.get("minutes") or 0) * 60)
            elif op == "reset":
                sheet.forget()
            return {"ok": True, "session": sheet.load(), "rows": B.dark_rows(self.mode)}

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
