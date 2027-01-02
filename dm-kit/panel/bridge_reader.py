"""Claude Code itself: started, its stream read, the reply cut into beats and shown.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, re, subprocess, threading, time
import voice
from beats import split_beats
import blows as BL
import dm_access as DA
import events as EV
import fight_desk as FD
import notes as NT
import npc_cards as N
import pages as PG
import ready as RC
import refresh as RF
import roll_desk as RD
import scene as SC
import table_hand as TH
import tastes as TS
import usage as U
import watch as W
import working_notes as WN

import bridge as B


HUB = EV.Hub()             # news for the Gamemaster window, GET /events (issue #25 Build 1)
CLIPS_LOCK = threading.Lock()
CLIPS_USED = []            # the last DM messages' clip names, both modes: each message gets its own (chat-story.js posts by it)


def unique_clip(base):
    """A DM message's clip name, never one a message in the last while already has (two in one second)."""
    with B.CLIPS_LOCK:
        clip, n = base, 2
        while clip in B.CLIPS_USED:
            n += 1
            clip = f"{base}-{n}"
        B.CLIPS_USED.append(clip)
        del B.CLIPS_USED[:-50]
        return clip


def voiced_beats(beats):
    """The beats of a message that get a voice clip (<clip>-b<n>.mp3): those with words to say, while the voice is on.
    Each login waits for these clips only (malus-narrator/story.js)."""
    try:
        if not voice.config().get("enabled", True):
            return []
    except Exception:
        return []
    return [i for i, b in enumerate(beats) if voice.clean(b.get("say", ""))]


def shown_beats(text, mode):
    """A DM message and its beats as the table reads them: a stranger's voice tag shows their looks, not
    their name (npc_cards.shown)."""
    try:
        cards = N.load_cached(B.SANDBOX_NPC_DIR if mode == "tutorial" else B.NPC_DIR, B.log)
    except Exception as e:
        B.log(f"NPC cards unread for the voice tags: {e!r}")
        cards = {}
    return N.shown(text, split_beats(text), cards)


class ReaderPart:
    """Methods of bridge.DM. Claude Code itself: started, its stream read, the reply cut into beats and shown."""

    # ---------- Claude Code process ----------
    def _start(self):
        if self.offered is None:                    # the last tool list a DM process gave, kept between bridge starts
            self.offered = DA.load_offered(B.LOGDIR)
        # no shell, its own Foundry tools, its records only: anything else is refused, never asked (dm_access.py)
        cmd = [B.claude_exe(), "-p", "--input-format", "stream-json", "--output-format", "stream-json",
               "--verbose", *DA.flags(self.offered),
               "--model", B.DM_MODEL]
        if not self.offered:
            B.log(f"{self.mode}: the DM's tool list is not known yet, so it is shown every Foundry tool this once "
                  "(it can still call only its own)")
        cmd += ["--append-system-prompt", B.SANDBOX_PROMPT if self.mode == "tutorial" else B.CAMPAIGN_PROMPT]
        self.resumed = bool(self.state.get("session_id"))
        if self.resumed:
            cmd += ["--resume", self.state["session_id"]]
        env = dict(os.environ, **B.DM_ENV)          # see DM_ENV: quiet Stop hook, no claude.ai connectors
        B.log(f"starting ({self.mode}): " + " ".join(f"{k}={v}" for k, v in B.DM_ENV.items()) + " " + DA.shown(cmd))
        self.proc = subprocess.Popen(cmd, cwd=B.DM_DIR, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=open(os.path.join(B.LOGDIR, "claude-stderr.log"), "a", encoding="utf-8"),
                                     text=True, encoding="utf-8", bufsize=1, creationflags=0x08000000)
        threading.Thread(target=self._reader, args=(self.proc,), daemon=True).start()

    def _tool_errors(self, ev):
        """Sandbox only: a DM tool call that came back as an error is saved as a finding by code,
        not by the DM's memory (brief test-sandbox.md, "The bug command")."""
        try:
            for c in (ev.get("message") or {}).get("content", []) or []:
                if not isinstance(c, dict) or c.get("type") != "tool_result":
                    continue
                body = c.get("content")
                if isinstance(body, list):
                    body = " ".join(x.get("text", "") for x in body if isinstance(x, dict))
                body = str(body or "").strip()
                if not (c.get("is_error") or re.match(r"^(Error|Failed)\b", body)):
                    continue
                name, args = (self.tools or {}).get(c.get("tool_use_id"), ("a tool", None))
                first = next((l.strip() for l in body.splitlines() if l.strip()), "(no text)")[:300]
                call = name.replace("mcp__foundry-mcp__", "")
                if isinstance(args, dict) and args.get("macroId"):
                    call += f" {args['macroId']}" + (f" {args.get('args', {}).get('action')}" if isinstance(args.get("args"), dict) and args["args"].get("action") else "")
                n = B.add_finding("tool error", f"{call}: {first}", who="the sandbox DM", mode=self.mode)
                B.log(f"tool error saved as finding #{n}: {call}")
        except Exception as e:
            B.log(f"tool error finding failed: {e!r}")

    def _reader(self, proc, desk=None):
        """One Claude Code process's stream: the DM's, or the fight desk's (desk: its fight_desk.Desk). The desk's turns
        reach the table the same way; its errors, size and end are the fight desk's own (_desk_item)."""
        if self.tools is None:
            self.tools = {}
        for line in proc.stdout:
            try:
                ev = json.loads(line)
            except Exception:
                continue
            t = ev.get("type")
            if desk is not None and ev.get("session_id"):
                desk.session = ev["session_id"]
            if ev.get("session_id") and proc is self.proc and not (t == "result" and ev.get("is_error") and ev.get("num_turns") == 0):
                with self.lock:   # (a process the bridge has already ended never changes the conversation)
                    if self.state.get("session_id") != ev["session_id"]:
                        self.state["session_id"] = ev["session_id"]
                        self._save()
            if desk is not None and (desk.closed or self.turn_proc is not proc):
                if t == "result":                # what a closed desk still had buffered: never the DM's turn's text,
                    B.log(f"fight desk ({self.mode}): a late answer from a closed fight desk, not shown")   # beats or count
                continue
            if t == "rate_limit_event" or (t == "system" and ev.get("subtype") == "api_retry"):
                try:                              # (never the end of this thread: the turn would wait 15 minutes)
                    (self._limits_heard if t == "rate_limit_event" else self._trying_again)(ev)
                except Exception as e:
                    B.log(f"{t} not read ({self.mode}): {e!r}")
            elif t == "assistant":
                self.meter.feed(ev)
                if self.status == B.STATUS_TROUBLE:
                    self.status = "thinking"
                for c in (ev.get("message") or {}).get("content", []):
                    if c.get("type") == "text" and c.get("text", "").strip():
                        self.turn_text.append(c["text"])
                    elif c.get("type") == "tool_use":
                        n = c.get("name", "")
                        if desk is None and c.get("id") not in self.tools:
                            self.pages.saw(n, c.get("input"))   # its answer's look-up (pages.py, #89 Build 2)
                            self._of_tool(n, c.get("input"))    # it looks into old records (bridge_old_facts.py)
                        self.tools[c.get("id")] = (n, c.get("input"))
                        if desk is not None:            # (by id: a block can come twice)
                            desk.calls[c.get("id")] = (n, c.get("input"))
                        self.tooled = len(self.turn_text)
                        self._early_beat()
                        if self.turn_kind not in RF.KINDS:
                            self.status = ("checking Foundry" if n.startswith("mcp__foundry") else
                                           B.TOOL_STATUS.get(n, "thinking"))
            elif t == "user":
                if desk is None:
                    self._of_result(ev)
                if self.mode == "tutorial":
                    self._tool_errors(ev)
            elif t == "system" and ev.get("subtype") == "init":
                if desk is None and ev.get("tools"):          # (an MCP server that connects late is in a later one)
                    was = self.offered
                    self.offered = sorted(set(was or []) | {str(x) for x in ev["tools"]})
                    if self.offered != was:                     # kept for the next start (dm_access.load_offered)
                        try:
                            DA.save_offered(B.LOGDIR, self.offered)
                        except OSError as e:
                            B.log(f"the DM's tool list was not saved: {e!r}")
            elif t == "system" and ev.get("subtype") == "compact_boundary":
                if desk is None:
                    self._squeezed(ev)
                else:
                    B.log(f"fight desk ({self.mode}): Claude Code squeezed its conversation")
            elif t == "result":
                self._metered(ev, desk)
                if ev.get("is_error"):
                    self.turn_error = ev
                else:
                    self._dm_answered()
                if self.turn_kind in RF.KINDS:            # a handover or start-up turn: nothing reaches the table
                    self.turn_reply = "\n\n".join(self.turn_text).strip() or str(ev.get("result") or "").strip()
                    self.turn_outcome = "error" if ev.get("is_error") else "ok"
                    if ev.get("is_error"):
                        why = str(ev.get("result") or "") or " ".join(map(str, ev.get("errors") or [])) or "unknown error"
                        if desk is None and self.resumed and B.LOST.search(why):
                            self.lost = True
                        B.log(f"{'fight desk ' if desk else ''}{self.turn_kind} turn ({self.mode}) ended in an error: {why[:300]}")
                    if self.turn_proc is proc:
                        self.turn_done.set()
                    continue
                if desk is None and ev.get("is_error") and self.resumed:
                    why = str(ev.get("result") or "") + " " + " ".join(map(str, ev.get("errors") or []))
                    if B.LOST.search(why):                   # the conversation is gone: the worker starts a fresh one
                        self.lost = True
                        self.turn_outcome = "error"
                        B.log(f"{self.mode}: the conversation could not be resumed ({why.strip()[:200]})")
                        self.kill()                          # (before the turn ends: never the next one's process)
                        if self.turn_proc is proc:
                            self.turn_done.set()
                        continue
                try:
                    self._reply_done(ev, desk)
                except B.TurnGone as e:                       # (the worker went on, or waits for this process to end)
                    B.log(f"{'fight desk ' if desk else ''}({self.mode}): {e}")
                    continue
                self.turn_done.set()
        B.log(f"{'the fight desk' if desk else 'claude'} exited with {proc.wait()}")
        if self.proc is proc:
            self.proc = None
        if desk is not None and desk.proc is proc:
            desk.proc = None
        if self.turn_proc in (proc, None):     # never wake a turn that went to a newer process (a refresh)
            self.turn_done.set()

    def _reply_done(self, ev, desk=None):
        """The turn's result is here: what it wrote is taken apart, shown, and acted on. Raises TurnGone when the turn ended
        while the Rule Zero check read its words: then nothing of it may touch the turn that runs now."""
        if desk is None and not ev.get("is_error"):
            self.opening_hold()                # the opening's clip is read to its end first (opening.py)
        raw = "\n\n".join(self.turn_text).strip()
        text = "\n\n".join(self.turn_text[self.delivered:]).strip()
        if text and desk is None and not ev.get("is_error"):
            text = self._without_working_notes()   # what the DM said to itself between its tools (#172)
        elif not text and not self.delivered:
            text = (ev.get("result") or "").strip()
        if not text and self.turn_text and desk is None and not ev.get("is_error"):
            self.turn_outcome = "spoke" if self.early_sent else "nothing"     # (all of it shown early, or working notes)
        if text and not ev.get("is_error"):
            self._fight_wait(text)                 # its early beat started a fight: the rest is written for one (#201)
            why = self._overtaken(text)
            left = "" if why else self._trimmed(text)
            if not left:                       # what came in meanwhile makes it wrong: the next turn answers
                raw, left = self._hold_back(text, why or "what came in made all of it wrong"), ""
            text = self._not_dead_yet(left)    # nobody is told dead while their player chooses about Fate (#230)
        if text and not ev.get("is_error"):
            text = self._old_facts(text)       # an answer about an earlier session is held against the records
            if not text:                       # the DM writes it again as soon as this turn ends (_of_write_again)
                raw = "\n\n".join(self.turn_text).strip()
        if text and not ev.get("is_error"):
            text = self._take_notes(text)      # notes for the records first: cut, and filed (notes.py)
            text = self._take_do(text)         # then Do lines: cut, and run by code (do_lines.py)
            text = self._take_roll_briefs(text)   # then roll briefs, never shown (roll_desk.py)
        if desk is not None and not ev.get("is_error"):
            if desk.back is None:
                desk.back = FD.take_handback(raw or text)[1]
            if desk.back is None and self.turn_kind in FD.KINDS:   # a telling, not its report (#74)
                said = FD.self_talk(text)
                desk.back = f'its telling spoke of itself ("{said}")' if said else None
            if desk.back:                          # nothing of a hand-back reply is shown: the DM answers
                B.log(f"fight desk ({self.mode}) hands the fight back: {desk.back}")
                text = ""
                self.turn_outcome = "handback"
        if text and not ev.get("is_error"):
            text = self._keep_private(text, raw)   # a whisper's answer without a block stays private
            text = self._take_whispers(text)   # private notes never reach the table
            text = self._take_table(text)
            if W.is_quiet_reply(text):         # "> (quiet)": the DM chose to say nothing
                text = ""
                self.turn_outcome = "quiet"
            else:
                self.turn_outcome = "spoke" if (text or self.early_sent) else "nothing"
        if ev.get("is_error") and desk is not None:
            self.turn_outcome = "error"             # the fight goes back to the DM (_desk_item)
            B.log(f"fight desk ({self.mode}) turn ended in an error: {str(ev.get('result') or '')[:300]}")
        elif ev.get("is_error"):
            self.turn_outcome = "error"
            self._dm_failed(self.turn_kind)
            with self.lock:   # a session that never got a reply can't be resumed
                if not any(e["role"] == "dm" for e in self.state["history"]):
                    self.state["session_id"] = None
                    self._save()
            self.kill()                             # (before the turn ends: never the next one's process)
        elif text and not self._deliver(text, follows=self.early_sent) and not self.early_sent:
            self.turn_outcome = "nothing"           # (the Rule Zero check left nothing of it)
        if not ev.get("is_error") and self.turn_outcome != "handback":
            self._read_reply(NT.take(raw)[0], desk)   # (a note block is no story)
            self._after_reply()
            self._rz_settle()
            if self.turn_kind in ("player", "raw", "roll") and self.turn_outcome not in ("overtaken", "checked"):
                self._gate_watched()

    def _read_reply(self, raw, desk=None):
        """What a finished reply means for a refresh: an open roll, a fight ended (a seam). The DM's "> Combat: start"
        with a fight brief hands the fight to the fight desk; the desk's "> Combat: end" ends its fight (no seam: the
        DM's next prompt carries the report first)."""
        try:
            if not raw or W.is_quiet_reply(raw):
                return                                   # nothing new asked: an earlier open roll stays open
            self.roll_pending = RF.asks_for_roll(raw)
            self._ask_reply(raw)
            if desk is not None:
                if RF.ends_fight(raw):
                    desk.ended = True
                    self.fight_said = None
                    self.blow_book.clear()               # the fight's blow lines go with it (#88)
                return
            self._roll_reply(raw)                        # the roll desk: this reply's tests and roll briefs
            brief, self.turn_brief = self.turn_brief, None
            if RF.starts_fight(raw):
                self.fight_said = time.time()
                self._desk_offer(raw, brief)
            if RF.ends_fight(raw):
                self.seams["fight end"] = time.time()
                self.scene_watch.seam("fight end", self.seams["fight end"])
                self.fight_said = None
                self.blow_book.clear()                   # the fight's blow lines go with it (#88)
        except Exception as e:
            B.log(f"reply check error: {e!r}")

    # ---------- the table hand after each reply (table_hand.py): the score's mood, people now known ----------
    def _fight_on(self):
        try:
            return bool(self.facts()["fight"])
        except Exception:
            return bool(B.TABLE.get("combat"))

    def _after_reply(self):
        """A reply reached the table: hand its public text to the table hand (one call at a time per mode).
        Runs on the reader thread, so it only gathers and hands over; the call itself runs elsewhere."""
        try:
            if B.HAND is None or not self.turn_public:
                return
            c = B.HAND.cfg()
            reply = "\n\n".join(t for _, t in self.turn_public)
            why = TH.reply_skip(reply, self.turn_kind, self.turn_whisper, self._fight_on(), c)
            if why:
                B.HAND.write_log(self.mode, "reply", None, f"skipped: {why}", None)
                return
            clips = {clip for clip, _ in self.turn_public}
            players, before = [], ""
            with self.lock:
                for e in reversed(self.state["history"]):
                    if e.get("role") == "dm" and e.get("clip") in clips:
                        continue
                    if e.get("role") == "dm":
                        before = str(e.get("text") or "")
                        break
                    if e.get("role") in ("player", "roll") and not TH.dm_only(e):
                        players.insert(0, str(e.get("text") or ""))
            if self.reply_runner is None:
                self.reply_runner = TH.ReplyRunner(self._reply_job, log=B.log)
            self.reply_runner.submit({"players": players[-4:], "reply": reply, "before": before, "t": time.time()})
        except Exception as e:
            B.log(f"table hand after-reply error ({self.mode}): {e!r}")

    def _reply_job(self, items):
        """One after-reply call for these replies (the newest two at most), then the chores it asks for."""
        c = B.HAND.cfg()
        players = [p for it in items for p in it["players"]]
        reply = "\n\n".join(it["reply"] for it in items)
        before = items[0]["before"]
        if self._fight_on():
            B.HAND.write_log(self.mode, "reply", None, "skipped: a fight is on", None)
            return
        st = B.HAND_STATE.get(self.mode) or {}
        if not st or time.time() - st.get("t", 0) >= B.HAND_STATE_SECONDS:
            # hand.js on the table GM's window says nothing for this mode (the table is on the other one's scene, or
            # that window runs an older module): nobody would run the chores, and the score's switch is not known
            B.HAND.write_log(self.mode, "reply", None, "skipped: the table's window has not reported this mode's map lately", None)
            return
        score = st.get("score") or {}
        held = bool(score.get("hold"))
        music = bool(c["music"]) and not held                # Dustin holds the score, or asked for music
        tokens = [str(t.get("name")) for t in (st.get("tokens") or []) if t.get("name")]
        names = bool(c["names"]) and bool(tokens)
        try:
            with open(B.MUSIC_LIBRARY, encoding="utf-8") as f:
                cues, words = TH.cue_menu(json.load(f))
        except Exception as e:
            B.log(f"table hand: music library not read: {e!r}")
            cues, words, music = {}, {}, False
        if not (music or names):
            B.HAND.write_log(self.mode, "reply", None, "skipped: " + ("the score is held and nobody is on the map"
                                                                  if held else "no music menu and nobody on the map"), None)
            return
        playing = score.get("cue") and f"{score['cue']} ({score.get('level') or 'story'}, named by "\
                  f"{'the helper' if score.get('by') == 'hand' else 'the game'})"
        prompt = TH.reply_prompt(players, reply, before, cues, words, playing, tokens, music=music, names=names)
        ans, secs = B.HAND.ask("reply", prompt, mode=self.mode)
        got = TH.parse_reply(ans, cues, words, tokens, reply, music=music, names=names)
        B.HAND.off_menu += got["off"]
        did = []
        m = got["music"]
        if m and not self._fight_on():
            args = {"cue": m[1]} if m[0] == "cue" else {"foe": m[1]} if m[0] == "foe" else {"end": True}
            B.CHORES.add(self.mode, "score", args, why="after a reply")
            did.append(f"score {json.dumps(args)}")
        by_name = {}
        for t in st.get("tokens") or []:
            by_name.setdefault(str(t.get("name")), []).append(t.get("id"))
        for tok, name in got["met"]:
            B.CHORES.add(self.mode, "meet", {"who": tok, "id": (by_name.get(tok) or [None])[0], "name": name},
                       why="a name said at the table")
            did.append(f"meet {tok!r} as {name!r}")
        if got["off"]:
            did.append(f"{got['off']} line(s) off the menu thrown away")
        B.HAND.write_log(self.mode, "reply", ans, "; ".join(did) or "nothing to do", secs)

    def _metered(self, ev, desk=None):
        """The turn's real token counts: one line in logs\\usage.jsonl, and the conversation's size. A fight desk turn
        is "fight:<kind>" ("fight:report" for its report) and changes only the desk's own size."""
        try:
            rec = self.meter.finish(ev)
            reads = list(getattr(self.meter, "reads", None) or [])
            self.meter = U.TurnMeter()
            if desk is not None:
                kind = "fight:report" if self.turn_kind == "handover" else f"fight:{self.turn_kind or '?'}"
                if rec.get("ctx"):
                    desk.ctx = rec["ctx"]
                    if desk.start_ctx is None:
                        desk.start_ctx = rec["ctx"]
                U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": kind, "session": desk.session, "desk": desk.id,
                                       **rec, "base": desk.start_ctx})
                return
            kind = self.turn_kind or "?"
            with self.lock:
                rec = {"mode": self.mode, "kind": kind, "session": self.state.get("session_id"), **rec,
                       "lines": self.turn_lines}             # gather.py: typed lines and rolls this turn answered
                # the guide's look-ups (pages.py, #89): parts code put on this turn's prompt, parts the DM opened itself
                rec["parts_brought"], self.turn_parts = list(self.turn_parts), []
                self.pages.end_turn()
                rec["parts_read"] = PG.parts_read(reads, PG.load(B.DM_DIR))
                # world cards (#114): the cards code brought on this turn's prompt, the scene summaries it filed
                rec["world_cards"], self.turn_world = len(self.turn_world), []
                rec["scene_notes"], self.turn_scenes = self.turn_scenes, 0
                if self.turn_meaning:
                    rec["meaning"] = self.turn_meaning                # cards pointed to by meaning (Build 3)
                self.turn_meaning = 0
                if self.turn_held_ms is not None:
                    rec["held_ms"] = self.turn_held_ms        # how long the first of them waited in the hold
                ctx = rec.get("ctx")
                if ctx:
                    self.state["ctx"] = ctx
                    if kind == "startup" or self.turn_new_conv or self.rebase:
                        self.state["ctx_base"] = ctx      # the start of a conversation, or what is left after a squeeze
                        self.rebase = False
                    elif self.state.get("ctx_base") is None:
                        self.state["ctx_base"] = min(ctx, RF.BASE_GUESS)   # from before this build: a usual start
                    self._save()
                rec["base"] = self.state.get("ctx_base")
            U.log_line(B.USAGE_LOG, rec)
        except Exception as e:
            B.log(f"usage log error: {e!r}")

    def _squeezed(self, ev):
        """Claude Code compacted the conversation by itself (issue #13's net): log it, hand the cards over
        again, and put the plan, the note and the last exchanges on the next prompt."""
        meta = ev.get("compact_metadata") or {}
        B.log(f"{self.mode}: Claude Code squeezed the conversation ({meta.get('trigger', '?')}, "
            f"{RF.k(meta.get('pre_tokens'))} before)")
        U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": "squeeze", "session": self.state.get("session_id"),
                               "trigger": meta.get("trigger"), "pre_tokens": meta.get("pre_tokens")})
        rec = B.NPCS if self.mode == "campaign" else B.NPCS_SANDBOX
        if rec is not None:
            rec.reset()
        self.adventures.reset()                    # the scene notes go again too
        self.pages.reset()                         # and the look-ups
        self._world().reset()                      # and the world cards (#114)
        self.sea_told = ""                         # and the voyage's line (#132)
        self.squeezed = True
        self.rebase = True

    def _deliver(self, text, follows=False, mark=None):
        """One DM message to the table: the history (the Gamemaster window posts it in Foundry's chat, and every
        login plays its clips itself: issue #25 Build 1, chat-story.js), the scribe, the voice clips. A message that
        follows an early beat of the same turn is marked "follows" (its tests join the early beat's). "voiced" lists
        the beats with a clip, so no login waits for one that is never made. mark: more fields on its history entry
        (the roll desk's telling: desk "roll"). The Rule Zero check reads it first (not a blow line: code's own words).
        -> the words as they were shown, "" when the check left nothing of them: then nothing is posted."""
        name = time.strftime("dm-%Y%m%d-%H%M%S") + ("-2" if follows else "")
        clip, voicing = B.unique_clip(name), False
        desk = (mark or {}).get("desk")
        told = self._vote_top(desk)                 # code's "> MAGI" lines: on top, and never the Rule Zero check's to read
        top = "".join(line + "\n\n" for line in told)
        if desk != "blow":
            if self.rule_zero_cfg()[0] == "cut":    # the voice does not wait for the check: these clips are used when
                self._render_beats(clip, B.shown_beats(top + text, self.mode)[1])     # nothing is cut, and never named otherwise
                voicing = True
            kept = self._rule_zero(text, desk or ("fight" if self.turn_desk is not None else "reply"))
            if not kept:
                self.turn_orders = None
                return ""
            if kept != text:
                text, clip, voicing = kept, B.unique_clip(name), False
        text, beats = B.shown_beats(top + text, self.mode)
        self._vote_told(told)
        seq = self.turn_do_seq if self.turn_do_seq is not None and self.turn_do_seq == self.turn_seq else None
        voiced = B.voiced_beats(beats)
        orders, self.turn_orders = self.turn_orders, None    # this piece's fight lines, played in the order written (#88)
        if orders and self.turn_began > self.stop_at and any(o["line"].lower() != "> combat: end" for o in orders):
            self.stop_stands = 0.0                           # the fight goes on: an earlier stop is over (bridge_eyes.py)
        # began: when this turn started, so the fight engine can tell a "> Damage:" written before a held hit landed (#103)
        entry = self.add("dm", text, clip=clip, beats=beats, voiced=voiced, began=getattr(self, "turn_began", None) or None,
                 **({"follows": True} if follows else {}),
                 **({"doSeq": seq} if seq is not None else {}), **({"orders": orders} if orders else {}), **(mark or {}))
        if orders:
            with self.lock:                                  # until the table has played them, the next turn is told of them (#234)
                self.lines_out.append({"t": entry["t"], "lines": [o["line"] for o in orders]})
        if SC.has_story(text):
            self.story_at = time.time()
            if B.TABLE.get("mode") in (None, self.mode) and SC.new_place(B.TABLE.get("scene")):
                self.told_place = B.TABLE.get("scene")
            answers = self.scene_asked == self.scene_due or (self.scene_place and self.scene_since >= self.turn_began)
            if self.scene_due and answers:
                self.scene_due = self.scene_place = None    # the table has been told what the characters see
                B.log(f"scene set ({self.mode})")
        self.turn_public.append((clip, text))     # what the table read this turn (the table hand's after-reply job)
        if SC.has_story(text):
            B.spot_story(self.mode)                  # the night's first story reply starts the spotlight's clock
        if self.mode == "campaign":
            self.adventures.heard(text)           # a place it names hands that scene's notes on the next prompt
        self._world().heard(text)                 # a world card it names comes on the next prompt (#114)
        if not follows and not mark:
            self.scene_watch.reply()              # one more reply in this scene (the scene summary's reminder)
        self.feed("dm", text=text)
        if not voicing:
            self._render_beats(clip, beats)
        return text

    def _cut_working_notes(self, text, before_tool):
        text, cut = WN.take(text, before_tool)
        for note in cut:
            B.log(f"the DM's working note ({self.mode}), not shown: {note[:200]}")
        return text

    def _without_working_notes(self):
        """What the finished reply has left to show, without the DM's notes to itself (working_notes.py): the texts a tool
        call followed are read for all of them, the last one only for a word about a glitch."""
        at = max(self.delivered, self.tooled)
        early = "\n\n".join(self.turn_text[self.delivered:at]).strip()
        last = "\n\n".join(self.turn_text[at:]).strip()
        whole = WN.open_block(early)                 # (a block a tool call interrupted: the rest of it follows)
        early = self._cut_working_notes(early, True)
        if not whole:
            kept = WN.take(last, False)[0]
            if kept or early or self.early_sent:     # (a reply that is nothing else is still the table's answer)
                last = self._cut_working_notes(last, False)
            elif self.turn_kind == "roll" and WN.only_waits(last):
                B.log(f"the DM only waits for a blow's dice ({self.mode}), not shown: {last[:200]}")
                last = "> (quiet)"                   # code tells how the blow ends (#202)
        return "\n\n".join(t for t in (early, last) if t)

    def _early_beat(self):
        """A tool call is starting: show the text the turn already has (the story beat and the
        question) now, so the table reads it while the tools run. Players' turns only (the chat
        keeps the order), never inside an open whisper block."""
        try:
            if (self.early_sent or self.turn_kind in ("alert", "quiet", "fix") + RF.KINDS or self.turn_whisper
                    or not B.cfg().get("early_beat", True)):   # a whisper's answer waits: it may all be private
                return
            if self.opening is not None and self.opening.holding(time.time()):
                return                               # the opening is being read: the whole reply goes out after it
            if self._of_waits():
                return                               # an answer about the past is read whole (bridge_old_facts.py)
            parts = self.turn_text[self.delivered:]
            raw = "\n\n".join(parts).strip()
            if not raw or W.open_whisper(raw) or W.is_quiet_reply(raw):
                return
            desk = self.turn_desk
            if desk is not None and (desk.back or FD.take_handback(raw)[1] or FD.self_talk(raw)):
                return                               # a hand-back reply is never shown (the reader sets desk.back), nor the
                                                     # desk speaking of itself: the reader hands that back too (#74)
            if FD.open_brief(raw) or RD.open_brief(raw) or RD.open_quiet(raw) or NT.open_block(raw) or BL.open_block(raw):
                return                               # a fight or roll brief, or a note, still being written: never shown in part
            if self._overtaken(raw):
                return                               # the news makes it wrong already: the reader holds the reply back (#201)
            left = self._not_dead_yet(self._trimmed(raw))
            if not left:
                return                               # (the reader sees to it)
            self.delivered = len(self.turn_text)
            wrote, raw = raw, left
            if desk is None:
                raw = self._cut_working_notes(raw, True)     # (a note alone: the next text can still be the early beat)
            text = self._take_table(self._take_whispers(self._take_roll_briefs(self._take_do(self._take_notes(raw)))))
            if text and not W.is_quiet_reply(text):
                B.log(f"early beat ({self.mode}): {len(text)} chars before the tools")
                self.early_sent = bool(self._deliver(text))    # (nothing of it shown: what follows stands alone)
                if desk is None:
                    self._early_out(wrote)
        except Exception as e:
            B.log(f"early beat error: {e!r}")

    def _take_table(self, text):
        """"> Table: huddle | break | play" lines set the table state and are never shown or spoken; so is the DM's
        [fight brief] block (kept for _read_reply when the reply starts a fight; one from the fight desk is dropped)."""
        text = self._take_roll_briefs(text)          # (a second net: the reader cuts them before the whispers)
        text = self._take_blow_lines(text)           # the [blow lines] block joins the fight's set, never shown (#88)
        text, brief = FD.take_brief(text)
        if brief and self.turn_desk is None:
            self.turn_brief = brief if not self.turn_brief else self.turn_brief + "\n\n" + brief
        elif brief:
            B.log(f"fight desk ({self.mode}) wrote a fight brief: dropped, never shown")
        text, st = W.take_table_lines(text)
        if st:
            self.set_table(st, "the DM")
        text, why = RC.take_ready_line(text)
        if why is not None and not self._session_zero_first(why):
            ok, no = self.ready.start(why, "the DM", time.time(), from_dm=True)
            if ok:
                self.set_table("ready", "the DM")
                B.log(f"ready check ({self.mode}) started by the DM: {why or '(no reason)'}")
            else:
                B.log(f"ready check ({self.mode}) from the DM ignored: {no}")
        text, tq = TS.take_quiz_lines(text)
        if tq:
            if not B.TASTES.cfg()["on"]:
                B.tastes_log(f"{self.mode}: a {tq} line from the DM ignored (tastes are switched off)")
            else:
                ok, no = self.tastes_q.start(tq, "the DM", time.time())
                if ok:
                    self.set_table("ready", "the DM")   # while it is open: no quiet nudge, as a ready check
                B.tastes_log(f"{self.mode}: {tq} {'opened by the DM' if ok else 'from the DM ignored: ' + no}")
        return self._take_spot(text)
