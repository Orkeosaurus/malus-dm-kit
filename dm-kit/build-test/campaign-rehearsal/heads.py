"""The rehearsal's stand-ins and the practice nights' checks, for play.mjs (brief project-files/briefs/campaign-rehearsal.md,
decision 4). One JSON object a line in, one a line out, matched by "id"; every request runs on its own thread, so three
players may think at once.

    {"id", "op": "cast", "cast": [{"login", "pc"}]}                             plain newcomers, one a login
    {"id", "op": "goals", "goals": ["...{pc}...{login}..."]}                    what each wants in this part of the evening
    {"id", "op": "turn", "login", "seen", "sheet", "buttons", "note"}           -> {"action", "why"?}
    {"id", "op": "did", "login", "action", "result"}
    {"id", "op": "checks", "rec": {...}}                                        -> {"findings", "text", "dollars"}  (practice_checks.py)

The heads are the practice nights' own (panel/stand_in.py, practice/HEAD.md, types/plain.md, its model); nothing here writes a file.
--fake: no model is called, each turn answers {"wait": 1} (the cloud test).
"""
import json
import os
import sys
import threading

PANEL = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "panel")
sys.path.insert(0, PANEL)
import practice as PR  # noqa: E402
import practice_checks as PC  # noqa: E402
import stand_in as SI  # noqa: E402
import table_hand as TH  # noqa: E402

# what a campaign evening is checked for, beside practice_checks.ALWAYS
CHECKS = {"checks": ["lines", "damage-once", "rounds", "prone-cause", "test-named", "late-lines"]}
OUT = threading.Lock()


class Table:
    def __init__(self, call, model, timeout=60):
        self.call, self.model, self.timeout = call, model, timeout
        self.heads = {}
        self.lock = threading.Lock()

    def cast(self, cast):
        plain = SI.load_types()["plain"]
        pcs = [c["pc"] for c in cast]
        self.heads = {c["login"]: SI.StandIn(c["login"], c["pc"], plain, others=[p for p in pcs if p != c["pc"]]) for c in cast}
        return {"cast": list(self.heads)}

    def goals(self, goals):
        with self.lock:
            for h in self.heads.values():
                h.goals = [g.replace("{pc}", SI.first_name(h.pc)).replace("{login}", h.login) for g in goals]
        return {}

    def turn(self, login, seen=(), sheet="", buttons=(), note=""):
        h = self.heads[login]
        with self.lock:
            system, prompt = h.system(), h.prompt(seen, sheet, buttons, note)
        try:
            answer, _ = self.call(system, prompt, self.timeout, self.model)
        except Exception as e:
            return {"action": {"wait": 20}, "why": f"no answer: {e!r}"[:200]}
        action, why = SI.parse(answer, buttons)
        return {"action": action or {"wait": 20}, **({"why": why} if why else {})}

    def did(self, login, action, result=""):
        with self.lock:
            self.heads[login].did(action, result)
        return {}

    @staticmethod
    def checks(rec):
        findings, names = PC.run_checks(rec, CHECKS)
        # by the tokens: a usage line's own total_cost_usd counts on from the first turn of its conversation
        dollars = sum(m["dollars"] for m in PR.cost_of(rec.get("usage"), 0, float("inf")).values())
        return {"findings": findings, "checks": names, "dollars": round(dollars, 2), "text": PR.transcript_text(rec.get("transcript"), rec.get("actions"), rec.get("events"))}


def main(argv):
    fake = "--fake" in argv
    model = PR.load_config()["stand_in_model"]
    call = (lambda *_: ('{"wait": 1}', {})) if fake else (
        lambda system, prompt, timeout, m: TH.run_claude(system, prompt, timeout, model=m, effort="low"))
    table = Table(call, model)

    def answer(req):
        op = req.pop("op", None)
        rid = req.pop("id", None)
        try:
            if op not in ("cast", "goals", "turn", "did", "checks"):
                raise ValueError(f"no such op: {op!r}")
            out = {"ok": True, **getattr(table, op)(**req)}
        except Exception as e:
            out = {"ok": False, "why": repr(e)[:300]}
        with OUT:
            sys.stdout.write(json.dumps({"id": rid, **out}) + "\n")
            sys.stdout.flush()

    for line in sys.stdin:
        if not line.strip():
            continue
        req = json.loads(line)
        if req.get("op") == "turn":
            threading.Thread(target=answer, args=(req,), daemon=True).start()
        else:
            answer(req)                 # in the order it came: a turn's news before the next turn


if __name__ == "__main__":
    for s in (sys.stdin, sys.stdout):
        s.reconfigure(encoding="utf-8")
    main(sys.argv[1:])
