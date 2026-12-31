"""The fight desk (fight_desk.py): a fight told by its own short conversation.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, re, subprocess, threading, time
import fight_desk as FD
import nemeses as NM
import npc_cards as N
import pages as PG
import refresh as RF
import tone as TN
import usage as U

import bridge as B


def fight_build():
    """Cut the fight desk's guide from the DM's (the bridge's start-up check, and again as each fight opens, so it follows
    the guide as it is). FIGHT_CHECK keeps the result for GET /fight and Check Malus. A heading the guide no longer has
    is logged loudly and keeps every fight with the DM."""
    try:
        c = FD.load_config(B.FIGHT_CONFIG)
        got = FD.build(B.FIGHT_FOLDER, os.path.join(B.DM_DIR, "CLAUDE.md"), B.FIGHT_HEAD, c["sections"], B.DM_DIR,
                       os.path.join(B.DM_DIR, ".claude", "settings.json"), c["leave_out"], c["look_ups"])
        B.FIGHT_CHECK.update(t=time.time(), missing=got["missing"], tokens=got["tokens"], error=None)
    except Exception as e:
        B.FIGHT_CHECK.update(t=time.time(), missing=[], tokens=None, error=f"the fight desk's folder was not made: {e!r}"[:300])
        B.log(f"FIGHT DESK OFF: {B.FIGHT_CHECK['error']}")
        return dict(B.FIGHT_CHECK)
    if B.FIGHT_CHECK["missing"]:
        B.log("FIGHT DESK OFF: the DM's guide no longer has these sections or look-ups of panel\\fight-config.json: "
            + "; ".join(B.FIGHT_CHECK["missing"]) + ". Every fight stays with the DM until the list matches the guide.")
    return dict(B.FIGHT_CHECK)


def fight_hold(mode, setting, seconds):
    """POST /fight {mode, set, seconds}: the PC test's own switch for a while, never written to fight-config.json. It only
    holds a mode's fights with the DM ("sonnet"): putting fights on the desk is fight-config.json's, by Dustin's word."""
    if mode not in B.STATE_FILES or setting != "sonnet":
        return {"ok": False, "error": "mode is campaign or tutorial; set is sonnet (the desk's own switch is fight-config.json)"}
    try:
        seconds = float(seconds)
    except (TypeError, ValueError):
        return {"ok": False, "error": "seconds is a number"}
    if seconds <= 0:
        B.FIGHT_HOLD.pop(mode, None)
        return {"ok": True, "mode": mode, "held": False}
    B.FIGHT_HOLD[mode] = (setting, time.time() + min(seconds, 4 * 3600))
    B.log(f"fight desk switch for {mode} held at {setting} for {int(seconds)} s (the PC test)")
    return {"ok": True, "mode": mode, "setting": setting, "held": True}


def desk_health(failed, how):
    """health= of the line that a fight is back with the DM (test_health_lines.py): code's own words when the desk failed
    or the fight ended; handed back, the line quotes the desk's reason, so the owner's seat reads these instead."""
    return True if failed or how == "ended" else "The fight desk told this fight; it is back with the DM."


class FightPart:
    """Methods of bridge.DM. The fight desk (fight_desk.py): a fight told by its own short conversation."""

    # ---------- the fight desk (fight_desk.py, brief haiku-fights-and-help.md part A) ----------
    def desk_setting(self):
        """haiku | sonnet for this mode: the PC test's own switch while it lasts, else fight-config.json."""
        held = B.FIGHT_HOLD.get(self.mode)
        if held and time.time() < held[1]:
            return held[0]
        return "haiku" if FD.desk_on(FD.load_config(B.FIGHT_CONFIG), self.mode) else "sonnet"

    def _pc_names(self, extra=None):
        """The PCs as the table's window last said (who plays which PC), and those an "In view" block names."""
        names = [str(u.get("pc")) for u in (B.HAND_STATE.get(self.mode) or {}).get("users") or []
                 if isinstance(u, dict) and u.get("pc")]
        for v in (extra or {}).get("views") or []:
            m = re.match(r"\s*\[In view of (.+?), from", str(v))
            if m:
                names.append(m.group(1))
        return names

    def _desk_offer(self, raw, brief):
        """The DM's reply started a fight: with a fight brief, the mode's switch on "haiku" and not a fight between PCs,
        the fight desk takes it from the next message (the initiative message, as a rule)."""
        if not brief:
            B.log(f"fight desk ({self.mode}): the DM's fight came with no brief, so the DM tells it")
            return
        setting = self.desk_setting()
        if setting != "haiku":
            B.log(f"fight desk ({self.mode}): the switch is on {setting}, so the DM tells this fight")
            return
        names = FD.start_names(raw) or []
        if FD.pc_fight(names, self._pc_names(), brief):
            B.log(f"fight desk ({self.mode}): a fight between PCs is the DM's ({', '.join(names) or 'the brief says so'})")
            return
        with self.lock:
            at = len(self.state["history"])
        self.desk_pending = {"brief": brief, "names": names, "t": time.time(), "at": at}
        B.log(f"fight desk ({self.mode}): the DM's brief came with '> Combat: start {', '.join(names)}': the desk takes "
            "the fight from the next message")

    def _desk_open(self, kind, text, extra):
        """The first message of the desk's fight: make its folder from the guide as it is now and its first prompt's top.
        None (the DM keeps the fight, this message included) when every combatant is a PC or the folder failed."""
        p, self.desk_pending = self.desk_pending, None
        if p is None:
            return None
        names = FD.order_names(text) if kind == "roll" else []
        if names and FD.pc_fight(names, self._pc_names(extra), ""):
            B.log(f"fight desk ({self.mode}): every combatant is a PC ({', '.join(names)}): the DM tells this fight")
            return None
        got = B.fight_build()
        if got.get("error") or got.get("missing"):
            B.log(f"fight desk ({self.mode}): NOT STARTED, the DM tells this fight: "
                + (got.get("error") or "the guide no longer has " + "; ".join(got["missing"])))
            return None
        base = B.NPCS if self.mode == "campaign" else B.NPCS_SANDBOX
        cards = N.Recall(base.folder, B.log, rel=B.NPC_REL[self.mode]) if base is not None else None
        desk = FD.Desk(self.mode, p["brief"], p["at"], cards)
        desk.pages = PG.Bringer(B.DM_DIR, B.log, only=FD.load_config(B.FIGHT_CONFIG)["look_ups"])
        with self.lock:
            groups = RF.exchanges(self.state["history"], FD.KEEP_EXCHANGES, drop_unanswered=True)
        texts = [p["brief"]] + [str(e.get("text") or "") for g in groups for e in g]
        block = self._npc_block(texts, B.cfg(), cards) if cards is not None else ""
        desk.intro = FD.intro_prompt(p["brief"], groups, block)
        self.desk = desk
        B.log(f"fight desk ({self.mode}): takes the fight ({desk.id}; its guide {got.get('tokens')} tokens)")
        return desk

    def _desk_item(self, kind, text, whisper_pc, extra, c):
        """A player line, whisper or roll during the desk's fight: the desk answers it, or hands it to the DM with the
        fight's report (or the fight so far when the desk failed). False: the worker gives it to the DM as usual (with
        the report on top when the tracker's fight ended without the desk's "> Combat: end")."""
        desk = self.desk
        if desk is not None and self.seams.get("fight end", 0) > desk.t0:
            B.log(f"fight desk ({self.mode}): the combat tracker's fight ended without its '> Combat: end'")
            self._desk_close(desk, how="ended", why="the combat tracker has no fight any more",
                             report=self._desk_report(desk, "ended", "the combat tracker has no fight any more"))
            return False
        desk = desk or self._desk_open(kind, text, extra)
        if desk is None:
            return False
        try:
            prompt = self._compose(kind, text, c, extra, desk=desk)
        except Exception as e:                    # never lose a player's message to the helper
            B.log(f"fight desk compose error: {e!r}")
            prompt = time.strftime(B.CLOCK_LINE) + "\n" + (text if kind in ("player", "raw") else f"[Roll made in Foundry] {text}")
        blows = self._blow_block()                # the routine blows code told since the holder's last prompt (#88)
        if blows:
            clock, _, rest = prompt.partition("\n")
            prompt = f"{clock}\n{blows}\n\n{rest}" if rest else f"{blows}\n\n{clock}"
        body = prompt
        if desk.intro:
            clock, _, rest = prompt.partition("\n")
            prompt = f"{clock}\n{desk.intro}\n\n{rest}" if rest else f"{desk.intro}\n\n{clock}"
            desk.intro = None
        res = self._desk_turn(desk, kind, prompt, whisper_pc, c)
        cut = self.early_sent                     # its answer had begun at the table: the DM must not tell it twice
        if res != "ok":
            self._desk_close(desk, cut=cut, failed={"error": "its turn ended in an error",
                                                    "timeout": f"it took longer than {FD.TURN_SECONDS} s",
                                                    "died": "its process stopped",
                                                    "empty": "it gave no answer"}.get(res, res))
            self._dm_turn(kind, self._with_prefix(body, c), whisper_pc, c)    # the DM answers the same message
            return True
        if desk.back:
            self._desk_close(desk, how="handback", cut=cut, report=self._desk_report(desk, "handback", desk.back))
            self._dm_turn(kind, self._with_prefix(body, c), whisper_pc, c)
            return True
        if desk.ended:
            self._desk_close(desk, how="ended", report=self._desk_report(desk, "ended"))
            return True
        ctx = desk.ctx or 0
        if ctx >= FD.LIMIT_TOKENS:
            self._desk_close(desk, failed=f"its conversation passed {RF.k(FD.LIMIT_TOKENS)}")
        elif ctx >= FD.WARN_TOKENS and not desk.warned:
            desk.warned = True
            self.add("note", f"The fight desk's conversation is at {RF.k(ctx)}: past {RF.k(FD.WARN_TOKENS)} each turn costs "
                             f"five times as much, and past {RF.k(FD.LIMIT_TOKENS)} the DM takes the fight back.",
                     secret=True, health=True)
            B.log(f"fight desk ({self.mode}): {RF.k(ctx)}, the GM logins were told")
        return True

    def _with_prefix(self, prompt, c):
        """A prompt composed for the desk, given to the DM: its waiting blocks go under the clock line, and the look-ups
        their heads bring after them (the desk's hand-back or failure: a fight's running lines, guide room #108 B2)."""
        pre = self._take_prefix()
        if pre:
            self._fight_events(pre)
        looks_up = self._pages_block([], c) if pre else ""
        pre = "\n\n".join(x for x in (pre, looks_up) if x)
        if not pre:
            return prompt
        clock, _, rest = prompt.partition("\n")
        return f"{clock}\n{pre}\n\n{rest}" if rest else f"{pre}\n\n{clock}"

    def _desk_turn(self, desk, kind, prompt, whisper_pc, c):
        """One turn of the fight desk's that the table sees. "ok" (its answer was shown, or it handed back), "error",
        "timeout" or "died" (the fight goes back to the DM)."""
        self._begin_turn(kind, whisper_pc)
        with self.lock:
            self.turn_desk = desk
        res = "died"
        self._rz_prompt(prompt)
        self.turn_luck = NM.HOLD_MARK in str(prompt or "")
        try:
            if desk.proc is None or desk.proc.poll() is not None:
                if desk.turns:
                    raise RuntimeError("the fight desk's process is gone (its conversation with it)")
                self._desk_start(desk)
            desk.turns += 1
            prompt = TN.unforged(prompt)           # the fight desk never gets the Tone line (#114 Build 2),
            self._tone_seen("desk", kind, TN.HEAD in prompt)   # nor a look-alike a player typed
            self._prompt_to(desk.proc, prompt)
            if not self.turn_done.wait(FD.TURN_SECONDS):
                res = "timeout"
            elif self.turn_outcome is None:       # no answer: its process ended, or it answered with nothing
                res = "died" if desk.proc is None or desk.proc.poll() is not None else "empty"
            else:
                res = "error" if self.turn_outcome == "error" else "ok"
        except Exception as e:
            B.log(f"fight desk ({self.mode}): {e!r}")
        finally:
            self._end_turn(kind, c)
        return res

    def _desk_start(self, desk):
        # shown only its own tools: the MCP tools the DM's process has, less the desk's two (fight_desk.OWN_TOOLS)
        deny = FD.denied_tools(self.offered)
        if not self.offered:
            B.log(f"fight desk ({self.mode}): the DM's tool list is not known yet, so the desk is shown every tool")
        desk.hidden_tools = len(deny)
        cmd = FD.command(B.claude_exe(), self.mode, deny=deny)
        env = dict(os.environ, **B.DM_ENV)          # as the DM's: quiet Stop hook, no claude.ai connectors
        shown = [f"<{len(deny)} tools>" if i and cmd[i - 1] == "--disallowedTools" else a for i, a in enumerate(cmd[:-1])]
        B.log(f"fight desk ({self.mode}): starting {' '.join(shown)} <system line>")
        desk.proc = subprocess.Popen(cmd, cwd=B.FIGHT_FOLDER, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=open(os.path.join(B.LOGDIR, "fight-stderr.log"), "a", encoding="utf-8"),
                                     text=True, encoding="utf-8", bufsize=1, creationflags=0x08000000)
        threading.Thread(target=self._reader, args=(desk.proc, desk), daemon=True).start()

    def _desk_kill(self, desk):
        p, desk.proc = desk.proc, None
        if p is not None and p.poll() is None:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)

    def _desk_report(self, desk, why, reason=""):
        """The desk's report for the DM (a turn nobody sees). None when it failed."""
        res = self._quiet_turn("handover", self._rz_report_top(desk) + FD.report_prompt(why, reason), FD.REPORT_SECONDS, desk=desk)
        reply = self.turn_reply
        self._end_quiet_turn()
        if res != "done" or not reply.strip():
            B.log(f"fight desk ({self.mode}): no report ({res})")
            return None
        return reply.strip()

    def _desk_close(self, desk, how=None, report=None, failed=None, why=None, cut=False):
        """The fight goes back to the DM: the fight's log, the block for the DM's next prompt, a line for the GM logins."""
        desk.closed = True
        self._desk_kill(desk)
        if self.desk is desk:
            self.desk = None
        with self.lock:
            hist = list(self.state["history"][desk.at:]) if desk.at <= len(self.state["history"]) else []
            last = RF.exchanges(self.state["history"], FD.KEEP_EXCHANGES, drop_unanswered=True)
        said = (f"the desk failed: {failed}" if failed else "the fight ended" if how == "ended"
                else f"handed back: {desk.back}")
        path = FD.log_path(B.LOGDIR, self.mode, desk.t0)
        try:
            FD.write_log(path, self.mode, desk.brief, hist, said, report, calls=list(desk.calls.values()))
            try:
                rel = os.path.relpath(path, B.DM_DIR)
            except ValueError:                    # the log is on another drive than the kit: its whole path
                rel = path
        except Exception as e:
            B.log(f"fight log not written: {e!r}")
            rel = None
        whole = RF.exchanges(hist, 10_000, drop_unanswered=True)
        if failed:
            block = FD.failed_block(failed, whole, rel, cut=cut)
        else:                                     # no report: the whole fight, word for word, as after a failure
            block = FD.back_block(how, report, last if report else whole, rel, why or desk.back or "", cut=cut)
        with self.lock:
            self.prefix.append(block)
        rec = {"mode": self.mode, "kind": "fight", "desk": desk.id, "how": "failed" if failed else how, "why": failed or why or desk.back,
               "turns": desk.turns, "start_ctx": desk.start_ctx, "ctx": desk.ctx, "report": bool(report),
               "seconds": round(time.time() - desk.t0, 1), "log": rel}
        self.desk_last = dict(rec, at=time.strftime("%Y-%m-%d %H:%M:%S"))
        U.log_line(B.USAGE_LOG, rec)
        self.add("note", f"The fight desk told this fight; it is back with the DM ({said}).", secret=True, health=B.desk_health(failed, how))
        B.log(f"fight desk ({self.mode}): back to the DM, {said}; {desk.turns} turns, {RF.k(desk.ctx)}; log {rel}")

    def _desk_drop(self, why):
        """A new session: the desk's fight, and a brief waiting for one, are dropped (nothing goes to the DM)."""
        desk, self.desk, self.desk_pending = self.desk, None, None
        if desk is not None:
            desk.closed = True
            self._desk_kill(desk)
            B.log(f"fight desk ({self.mode}): dropped ({why})")

    def desk_status(self):
        """GET /fight: the switch, a brief waiting, the desk's fight now, the last one, the folder's check."""
        p = self.desk_pending
        held = B.FIGHT_HOLD.get(self.mode)
        return {"mode": self.mode, "setting": self.desk_setting(),
                "held": bool(held and time.time() < held[1]), "pending": bool(p),
                "desk": self.desk.view() if self.desk else None, "last": self.desk_last, "check": dict(B.FIGHT_CHECK)}
