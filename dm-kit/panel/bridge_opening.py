"""The session's start: the ready check (ready.py), session zero before it (session_zero.py), the opening (opening.py); the
table on a break and back.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, subprocess, sys, threading, time
import voice
import awake as AK
import opening as OP
import ready as RC
import session_zero as SZ
import watch as W

import bridge as B


class OpeningPart:
    """Methods of bridge.DM. The session's start: the ready check (ready.py), session zero before it (session_zero.py), the
    opening (opening.py); the table on a break and back."""

    zero_tries = None

    # ---------- the ready check (ready.py) ----------
    def ready_op(self, data):
        """POST /ready: {op: start | answer | expect | anyway | cancel, ...}. Returns the answer for the panel."""
        op, now = str(data.get("op") or ""), time.time()
        rid = data.get("id")
        if op == "start":
            self.ready.start(data.get("reason"), data.get("by") or "the GM", now)
            if data.get("test"):                   # a build test (dm-kit/build-test/ready-check): the DM never hears it
                self.ready.cur["test"] = True
            self.set_table("ready", data.get("by") or "the GM")
            B.log(f"ready check ({self.mode}) started by {data.get('by') or 'the GM'}")
        elif op == "answer":
            self._ready_events(self.ready.answer(rid, data.get("user_id"), data.get("user"), data.get("answer"), now))
        elif op == "expect":
            self._ready_events(self.ready.expect(rid, data.get("people"), now, data.get("fortune")))
        elif op == "anyway":
            self._ready_events(self.ready.anyway(data.get("by"), now))
        elif op == "cancel":
            self.ready.cancel(now)
            if self.state.get("table_state") == "ready":
                self.set_table("play", data.get("by") or "the GM")
        else:
            return {"ok": False, "error": f"no such ready check op: {op!r}"}
        return {"ok": True, "ready": self.ready.view(now)}

    def _ready_events(self, events):
        """What the ready check says to do: the check closed (the table plays on; the DM hears it), or a nudge. The
        session-start check's close plays the opening (opening.py), and the DM's prompt says what the table heard."""
        test = bool((self.ready.cur or {}).get("test"))
        for kind, prompt in events or []:
            if kind in ("done", "anyway") and self.state.get("table_state") == "ready":
                self.set_table("play", "the ready check")
            B.log(f"ready check ({self.mode}): {kind}{' (a test: the DM is not told)' if test else ''}")
            if test:
                continue
            starts = kind in ("done", "anyway") and RC.is_session_start((self.ready.cur or {}).get("reason"))
            if starts and self.session_zero():     # the Gamemaster's own check: the DM's waits (_take_table)
                prompt = prompt + "\n" + SZ.FIRST
                B.log(f"session zero ({self.mode}): owed: no opening, the DM is sent there")
            elif starts:
                run, _ = self._opening_begin(time.time())
                if run is not None:
                    prompt = prompt + "\n" + OP.dm_block(run.text)
                    B.log(f"opening ({self.mode}) {run.id}: the DM's prompt carries {OP.dm_block(run.text)}")
            if kind in ("done", "anyway") and self.ready.fortune_note():   # Fortune back at a session's start (#90)
                prompt = prompt + "\n" + self.ready.fortune_note()
            if kind == "nudge":                    # someone still missing: what its lines mean rides on the DM's next
                with self.lock:                    # prompt (guide room Build 3); a check's close says "play on" itself
                    self.page_events.add("ready_check")
            self.gather.then(("raw", prompt), "a ready check's word", time.time())   # the held lines go first

    # ---------- session zero before the first scene (session_zero.py, issue #140) ----------
    def session_zero(self):
        """The block for the DM's prompt while session zero is owed and a player is logged in; "" otherwise."""
        if self.mode != "campaign":
            return ""
        st = B.HAND_STATE.get(self.mode) or {}
        if time.time() - float(st.get("t") or 0) > B.HAND_STATE_SECONDS or not AK.players_in([st]):
            return ""
        return SZ.block(B.vote_read(B.CAMPAIGN_LOG))

    def _session_zero_first(self, why):
        """The DM's own ready check while session zero is owed: not opened, and the DM hears why at once (twice in ten
        minutes at most: its next prompt says it anyway)."""
        if not SZ.refuses(why) or not self.session_zero():
            return False
        if self.zero_tries is None:
            self.zero_tries = SZ.Tries()
        now = time.time()
        tell = self.zero_tries.tell(now)
        B.log(f"session zero ({self.mode}): owed: the DM's ready check is not opened{'' if tell else ' (not told again)'}")
        if tell:
            self.gather.then(("raw", SZ.REFUSED), "session zero comes first", now)
        return True

    # ---------- the session opening (opening.py, issue #27) ----------
    def _opening_dir(self):
        return B.SANDBOX_HANDOUT_DIR if self.mode == "tutorial" else B.HANDOUT_DIR

    def _opening_begin(self, now, rid=None, force=False, tracks=None):
        """The card goes up now (the table GM's window reads /state), the words follow after card_seconds (tick).
        force (POST /opening): played before or not, and with the switch off; tracks: its test tracks for the theme.
        Returns (run, why not)."""
        c = OP.load_config(B.OPENING_CONFIG)
        if not c["on"] and not force:
            B.log(f"opening ({self.mode}): switched off (opening-config.json); nothing plays")
            return None, "the opening is switched off (opening-config.json)"
        with self.lock:
            if self.opening is not None:
                return None, "an opening is playing now"
            played = None if force else self.state.get("opening_played")
        rec = OP.pick(self._opening_dir(), played, c["max_words"], log=B.log, rid=rid)
        if rec is None:
            if rid:
                why = f"no recap {rid} with a usable \"previously\""
            elif played and OP.pick(self._opening_dir(), None, c["max_words"]):
                why = "the newest recap's opening has played already"
            else:
                why = "no recap with a usable \"previously\" yet"
            B.log(f"opening ({self.mode}): nothing to play: {why}")
            return None, why
        folder = rec.get("folder") or "Recaps"
        run = OP.Run(rec, now, c, folder=B.sandbox_folder(folder) if self.mode == "tutorial" else folder)
        run.clip = time.strftime("opening-%Y%m%d-%H%M%S", time.localtime(now)) + f"-{self.mode}"
        run.tracks = tracks or None
        with self.lock:
            self.opening = run
            self.state["opening_played"] = rec["id"]
            self._save()
        B.log(f"opening ({self.mode}) {run.id}: {rec['id']} ({OP.words(rec['text'])} words), card {run.card['title']!r} "
            f"/ {run.card['text']!r}")
        self._opening_render(run)
        return run, ""

    def _opening_render(self, run):
        """Voice the words as one clip in the background while the card is up (voice.py --render-beats, one item)."""
        try:
            if not voice.config().get("enabled", True):
                return
            path = os.path.join(voice.TMP, f"{run.clip}-job.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump([{"clip": run.clip, "say": run.text}], f)
            subprocess.Popen([sys.executable, voice.__file__, "--render-beats", path],
                             creationflags=0x08000000, close_fds=True)
        except Exception as e:
            B.log(f"opening render error: {e!r}")

    def _opening_tick(self, now):
        run = self.opening
        if run is None:
            return
        if run.due_to_speak(now):
            run.speak(now)
            self.add("opening", run.entry_text(), clip=run.clip, opening=True, title=run.recap["title"],
                     recap=run.recap["id"])
            self.feed("opening", text=run.text)    # the scribe's feed: marked as the opening, never tonight's story
            threading.Thread(target=self._opening_voice, args=(run,), daemon=True).start()
        elif run.over(now):
            self._opening_end(run, "the clip has ended" if run.clip_at else "its words' time has passed")

    def _opening_clip(self, clip):
        return os.path.join(voice.foundry_dir(voice.config()), clip + ".mp3")

    def _opening_voice(self, run):
        """The clip rendered while the card was up goes out as one clip, read to its end (the dialogue box never pages
        it). Voice off or the clip late: the words still show, and the opening lasts as long as they take to read."""
        try:
            if not voice.config().get("enabled", True):
                B.log(f"opening ({self.mode}): the voice is off; the words show unspoken")
                return
            path = self._opening_clip(run.clip)
            end = time.time() + B.OPENING_RENDER_SECONDS
            while not os.path.exists(path):
                if self.opening is not run:
                    B.log(f"opening ({self.mode}): it was over before its clip came ({run.clip}); the words showed unspoken")
                    return
                if time.time() > end:
                    B.log(f"opening ({self.mode}): its clip never appeared ({run.clip}); the words show unspoken")
                    return
                time.sleep(0.25)
            secs = OP.mp3_seconds(path)
            if self.opening is not run:
                B.log(f"opening ({self.mode}): it was over before its clip came ({run.clip}); the words showed unspoken")
                return
            if not voice.replay(run.clip):
                B.log(f"opening ({self.mode}): its clip could not be played ({run.clip})")
                return
            run.clip_started(time.time(), secs)
            B.log(f"opening ({self.mode}): the clip plays ({secs if secs else '?'} s)")
        except Exception as e:
            B.log(f"opening voice error ({self.mode}): {e!r}")

    def _opening_end(self, run, why):
        with self.lock:
            if self.opening is not run:
                return
            self.opening = None
        B.log(f"opening ({self.mode}) {run.id} over: {why}")

    def opening_hush(self, now=None):
        """Hush (POST /stop-voice) stops the opening's clip as it stops any other: the opening is over with it. A Hush
        while the card is up is for what spoke before it (the ready check's last line): the opening's clip still plays."""
        t, run = time.time() if now is None else now, self.opening
        if run is not None and run.clip_at is not None:
            run.ends = min(run.ends or t, t)

    def opening_hold(self):
        """A reply that comes while the opening plays waits until its clip has ended (at most hold_seconds from the
        card), so the two voices never overlap. On the reader thread, before anything of the reply is used."""
        run = self.opening
        if run is None or not run.holding(time.time()):
            return
        t0 = time.time()
        B.log(f"opening ({self.mode}): the DM's reply waits for the opening's clip")
        while True:
            run = self.opening
            if run is None or not run.holding(time.time()):
                break
            time.sleep(0.25)
        B.log(f"opening ({self.mode}): the DM's reply goes out after {time.time() - t0:.1f} s")

    def opening_op(self, data):
        """POST /opening {id?, tell?, tracks?}: play it now, played before or not. tracks (the PC test's own, video ids
        or links): the theme plays these instead of the music library's. Returns the answer."""
        rid = str(data.get("id") or "").strip() or None
        tracks = data.get("tracks")
        tracks = [str(t).strip() for t in tracks[:5] if str(t).strip()] if isinstance(tracks, list) else None
        run, why = self._opening_begin(time.time(), rid=rid, force=True, tracks=tracks)
        if run is None:
            return {"ok": False, "error": why}
        if data.get("tell", True) is not False:
            self.prefix.append(OP.dm_block(run.text))   # the DM's next prompt says what the table heard
        return {"ok": True, "opening": run.view()}

    def set_table(self, st, by):
        with self.lock:
            if self.state.get("table_state", "play") == st:
                return
            self.state["table_state"] = st
            self._save()
        if st == "break":
            self.stop_at = max(self.stop_at, self.turn_began if by == "the DM" else time.time())   # older replies' fight lines are dropped
            self.stop_stands = 0.0                        # (a break's own state holds the nudges, and play goes on after it)
            self.scene_watch.seam("break", time.time())   # a seam: the scene before is owed its summary (#114)
        B.log(f"table state ({self.mode}): {st} (by {by})")

    def back_to_play(self, text):
        """A player spoke to the DM: a huddle or break is over. Returns the prompt text to queue."""
        st = self.state.get("table_state", "play")
        if st == "play":
            return text
        if st == "ready":                          # a ready check stays open until everyone is ready
            note = self.ready.player_note()
            if note:
                with self.lock:                    # what its lines mean rides on this prompt (guide room Build 3)
                    self.page_events.add("ready_check")
            return f"{note}\n{text}" if note else text
        if st == "huddle":
            with self.lock:                        # the table back from a huddle: play on from the NPC's last line
                self.page_events.add("huddle_back")
        self.set_table("play", "a player")
        return W.TABLE_BACK.get(st, "") + "\n" + text
