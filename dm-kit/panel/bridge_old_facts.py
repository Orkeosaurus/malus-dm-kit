"""Old facts (old_records.py, old_facts.py; issue #177, brief project-files/briefs/old-facts-check.md): a player asks what
happened long ago. Code puts the record lines that speak of it on the DM's prompt, keeps what the DM's tools answered this
turn, and has a Haiku hold the DM's answer against both before the table sees it.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import datetime as dt
import os
import re
import time

import gate as G
import old_facts as F
import old_records as R
import rule_zero as Z
import usage_report as UR
import watch as W

import bridge as B


def old_facts_crew():
    """The check's own warm processes (main()). They start with the first question about the past."""
    def make(job):
        return F.gate(usage_log=B.USAGE_LOG, log=B.log, job=job,
                      per_hour=lambda: F.config(B.HAND.cfg() if B.HAND else {})["per_hour"])
    return F.Crew(make, log=B.log)


def old_facts_held(mode):
    """The PC test's own switch for this mode while it lasts: {set, until, plant}, else None."""
    held = B.OLD_FACTS_HOLD.get(mode)
    return held if held and time.time() < held["until"] else None


def old_facts_status():
    """GET /old-facts: the switches, the PC test's own, whether the processes are warm, tonight's counts. Never a word of
    what was read."""
    now, crew = time.time(), B.OLD_FACTS
    since = dt.datetime.combine(UR.night_of(now), dt.time(UR.NIGHT_STARTS)).timestamp()
    held = {m: B.old_facts_held(m) for m in ("tutorial", "campaign")}
    return {"old_facts": F.config(B.HAND.cfg() if B.HAND else {}),
            "held": {m: {"set": h["set"], "until": round(h["until"] - now), "plant": bool(h["plant"])} for m, h in held.items() if h},
            "ready": bool(crew and crew.ready()), "tonight": F.tally(Z.records(B.OLD_FACTS_LOG, since))}


def old_facts_hold(data):
    """POST /old-facts {mode, set: off | search | on, seconds, plant?} (the PC test): this mode's switch for that long,
    whatever hand-config.json says; seconds 0 lets go. plant (the sandbox only): a sentence put to the end of the next
    answer that is read, so that the check has something to find. Never written to a file."""
    m = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if data.get("set") not in F.MODES:
        return {"ok": False, "why": "set is off, search or on"}
    try:
        n = max(0.0, min(3600.0, float(data.get("seconds", 300))))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    plant = str(data.get("plant") or "").strip()
    if plant and m != "tutorial":
        return {"ok": False, "why": "a sentence is planted only in the sandbox"}
    B.OLD_FACTS_HOLD.pop(m, None)
    if n:
        B.OLD_FACTS_HOLD[m] = {"set": data["set"], "until": time.time() + n, "plant": plant}
        if data["set"] == "on" and B.OLD_FACTS is not None:
            B.OLD_FACTS.wake()
    B.log(f"old facts ({m}): {data['set']} for {round(n)} s (PC test)" if n else f"old facts ({m}): the test's switch is lifted")
    return {"ok": True, "mode": m, "set": data["set"] if n else None, "seconds": round(n)}


def mode_records(mode):
    """This mode's record files, searched by code (old_records.Records), made once."""
    if mode not in B.MODE_RECORDS:
        sandbox = mode == "tutorial"
        root, log = (B.SANDBOX_DIR, B.SANDBOX_LOG) if sandbox else (B.DM_DIR, B.CAMPAIGN_LOG)
        B.MODE_RECORDS[mode] = R.Records(root, "sandbox\\" if sandbox else "", os.path.basename(log),
                                        "plan.md" if sandbox else "campaign-arc.md", B.log)
    return B.MODE_RECORDS[mode]


class OldFactsPart:
    """Methods of bridge.DM. What the DM tells of an earlier session."""

    def old_facts_cfg(self):
        """(off | search | on, the seconds an answer may be held) for this mode, or the PC test's own switch while it lasts."""
        c, held = B.HAND.cfg() if B.HAND else {}, B.old_facts_held(self.mode)
        what = held["set"] if held else F.mode_of(c, self.mode)
        return ("search" if what == "on" and B.OLD_FACTS is None else what), F.config(c)["seconds"]

    def _of_forget(self):
        self.of_owed = None

    # ---------- before the DM answers ----------
    def _of_back(self, words):
        """These words of a player's ask about an earlier session, not about what the table heard just now. In a talk about
        one ("and who was with us?") every question is."""
        now = None
        if not self.of["back"]:
            with self.lock:
                now = R.stems(" ".join(str(e.get("text") or "") for e in self.state["history"][-12:]
                                       if isinstance(e, dict) and e.get("role") in ("dm", "roll")))
        return R.reaches_back(words, now)

    def _of_block(self, text):
        """The record lines that speak of what a player's line asks about the past, for the DM's prompt ("" for none)."""
        try:
            what = self.old_facts_cfg()[0]
            words = F.asked(text)[0]
            if what == "off" or not self._of_back(words):
                return ""
            if what == "on":
                B.OLD_FACTS.wake()
            t0 = time.monotonic()
            pcs = {w for n in self._pc_names() for w in R.stems(n)}
            got = R.search(B.mode_records(self.mode), words, skip=pcs)
            B.log(f"old records ({self.mode}): {len(got)} line(s) for a question about the past, {round((time.monotonic() - t0) * 1000)} ms")
            return R.block(got)
        except Exception as e:
            B.log(f"old records ({self.mode}) not searched: {e!r}")
            return ""

    def _of_prompt(self, prompt):
        """A turn begins: what is asked in it, by whom, whether it reaches back, and what code told the DM with it. An answer
        written again, by this check or the Rule Zero check, answers the same words."""
        if self.of_again or self.rz_again:
            return
        words, asker = F.asked(prompt)
        self.of = {"question": words, "asker": asker, "back": self._of_back(words), "touched": False, "kept": [], "chars": 0,
                   "prompt": str(prompt or "")}

    def _of_reads(self):
        """This turn answers a player's words, and the check is on for it."""
        return bool(self.of["question"] and self.turn_kind in F.TURNS and self.turn_desk is None and self.old_facts_cfg()[0] == "on")

    def _of_waits(self):
        """This turn's answer is about the past and will be read: its first words wait for the rest."""
        try:
            return self._of_reads() and bool(self.of["back"] or self.of["touched"] or self.of_again)
        except Exception as e:
            B.log(f"old facts ({self.mode}): {e!r}")
            return False

    def _of_tool(self, name, args):
        """The DM calls a tool: one that looks into old records has its answer read."""
        if F.looked_up(name, args) and not self.of["touched"]:
            self.of["touched"] = True
            if self._of_reads():
                B.OLD_FACTS.wake()                   # warm by the time the answer is written

    def _of_result(self, ev):
        """What the DM's tools answered this turn (the DM Helper's lists, a paper): records the files do not hold. The record
        files themselves are searched where they stand."""
        try:
            for c in (ev.get("message") or {}).get("content") or []:
                if not isinstance(c, dict) or c.get("type") != "tool_result" or self.of["chars"] >= F.KEEP_ALL:
                    continue
                name, args = (self.tools or {}).get(c.get("tool_use_id"), ("", None))
                args = args if isinstance(args, dict) else {}
                if name in ("Read", "Grep", "Glob", "Edit", "Write") and "handouts" not in str(args.get("file_path") or args.get("path") or ""):
                    continue
                body = c.get("content")
                if isinstance(body, list):
                    body = "\n".join(x.get("text", "") for x in body if isinstance(x, dict))
                body = str(body or "")[:F.KEEP]
                inner = args.get("args") if isinstance(args.get("args"), dict) else {}
                where = f"DM Helper: {inner['action']}" if inner.get("action") else name.replace("mcp__foundry-mcp__", "")
                self.of["kept"].append((where, body))
                self.of["chars"] += len(body)
        except Exception as e:
            B.log(f"old facts ({self.mode}): a tool's answer was not kept: {e!r}")

    # ---------- the answer ----------
    def _of_extra(self):
        """What an answer may rest on that stands in no record file, as Lines: this turn's tool answers, the blocks code put on
        the prompt, what the table heard and did tonight."""
        out = []
        for where, body in self.of["kept"]:
            out += [R.Line(where, "", s, "tool") for s in re.split(r"\\n|\n", body) if R.stems(s)]
        prompt = re.sub(re.escape(R.HEAD[:30]) + r".*?" + re.escape(R.TAIL[-20:]), "", self.of["prompt"], flags=re.S)
        mine = prompt.replace(self.of["question"], "") + "\n" + str(self.reading_status or "")
        out += [R.Line("the DM's own lists", "", s, "tool") for s in mine.splitlines() if R.stems(s) and not s.startswith("[As ")]
        with self.lock:
            told = [e for e in self.state["history"] if isinstance(e, dict) and not e.get("private") and not e.get("secret")][-F.TONIGHT:]
            whispers = list(self.state.get("whispers") or [])[-F.TONIGHT:]
        who = {"dm": "the game master said", "player": "a player said", "roll": "the dice"}
        for e in told:
            if e.get("role") in who and str(e.get("text") or "") not in self.of["prompt"]:
                out += [R.Line("tonight at the table", who[e["role"]], s, "tool") for s in R.sentences(e.get("text")) if R.stems(s)]
        for w in whispers:
            if isinstance(w, dict) and w.get("dir") == "out":
                out += [R.Line("tonight, in a whisper", "", f"(private: {' and '.join(w.get('to') or ['?'])} only) {s}", "tool")
                        for s in R.sentences(w.get("text")) if R.stems(s)]
        return out

    def _old_facts(self, text):
        """The DM's whole reply, before anything of it is filed, run or shown. -> the words to go on with: themselves; "" when
        the DM writes them again (of_owed); on that second try, themselves without what is still wrong. Raises only TurnGone."""
        try:
            if self.of_passed or not self._of_reads() or W.is_quiet_reply(text):
                return text
            question, asker = self.of["question"], self.of["asker"]
            why = "its second try" if self.of_again else F.due(question, self.of["back"], self.of["touched"], text)
            if not why:
                return text
            held = B.old_facts_held(self.mode) or {}
            plant, held["plant"] = held.get("plant"), ""
            read = f"{text}\n\n{plant}" if plant else text
            turn = self._rz_turn_now()
            r = B.OLD_FACTS.read(read, question, asker, self._rz_party(), B.mode_records(self.mode), self._of_extra(), self.mode,
                                 self.old_facts_cfg()[1])
            if self._rz_turn_now() != turn:
                raise B.TurnGone("the turn ended while its answer was held against the records: not shown")
            out, did = text, None
            if r["found"]:
                rest, cut = F.without(text, r["found"])
                if self.of_again or self.rz_again:
                    out, did = (rest, "cut") if cut else (text, "as written")
                else:
                    shown = "\n\n".join(self.turn_text[:self.delivered]).strip()      # (an early whisper or Do line counts)
                    self.turn_text = self.turn_text[:self.delivered]
                    self.of_owed = {"item": self._item("raw", F.again_block(r["found"], shown, self.turn_whisper), self.turn_whisper),
                                    "first": rest if cut else text, "whisper": self.turn_whisper}
                    self.turn_outcome = "checked"
                    out, did = "", "again"
            G.log_line(B.OLD_FACTS_LOG, F.record(r, read, mode=self.mode, due=why, question=G._one(question, 400), asker=asker, did=did,
                                                 planted=bool(plant) or None))
            if r["found"] or r["why"] not in (None, F.NOTHING):
                B.log(f"old facts ({self.mode}): {did or 'not read'}: " + (r["why"] or ", ".join(f["kind"] for f in r["found"])) + f", {r['ms']} ms")
            return out
        except B.TurnGone:
            raise
        except Exception as e:
            B.log(f"old facts ({self.mode}) error: {e!r}")
            return text

    def _of_write_again(self):
        """On the worker, right after a turn: an answer that was held back is written again before any line that waits, one time.
        When that turn brings nothing (the DM stopped, or had no more to say), the first answer is shown without what was wrong."""
        owed = self.of_owed
        if owed is None:
            return
        self.of_again, self.of_owed, state = True, None, self.state
        try:
            self._one(owed["item"])
            if (self.state is state and self.turn_outcome in (None, "nothing", "quiet", "error") and self.rz_owed is None
                    and not self.turn_public and not self.turn_whispers):
                B.log(f"old facts ({self.mode}): the second try brought nothing: the first answer is shown, without what was wrong")
                self._of_show(owed["first"], owed["whisper"])
        finally:
            self.of_again, self.of_owed = False, None

    def _of_show(self, text, whisper):
        """This reply of the DM's goes the way of any reply, with no DM turn and no second read."""
        c = B.cfg()
        self._begin_turn("raw", whisper)
        self.turn_text, self.of_passed = [text], True
        try:
            self._reply_done({})
        except Exception as e:
            B.log(f"old facts ({self.mode}): the first answer could not be shown: {e!r}")
        finally:
            self.of_passed = False
        self._end_turn("raw", c)
