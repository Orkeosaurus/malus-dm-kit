"""The MAGI vote in a practice night (magi_vote.py, issue #113; brief project-files/briefs/magi-vote.md, sandbox check 7).

Two other minds weigh a big call of the DM's. A practice night says how that went: this file is the part of practice.py
that knows it.

  of_run()      a run's votes from the vote log (panel\\logs\\magi-votes.jsonl), and the rulings the DM noted with none
  judge_part()  the judge's question: did the DM play the option that won?
  verdicts()    its answers
  section()     the report's part. A plot vote, and any vote or ruling of the guided tutorial, is a kind and a count: those
                stories are kept from Dustin, who plays them. The judge is not asked about a plot vote, so that no
                finding of its own quotes one.

Pure: test_practice_votes.py runs with no Claude.
"""
import time

import magi_vote as V
import practice_rule_zero as PRZ
import practice_tutorial as PTU

NOTED = "[note ruling]"                         # how a mark of the transcript begins that is a ruling the DM noted (bridge_do)
VERDICTS = ("no", "yes", "not here")            # in the order one half of a long run wins over another
SAYS = {"yes": "the judge: played", "no": "the judge: **not played**", None: "not judged"}
NOUN = {"death": ("death", "deaths"), "ruling": ("ruling", "rulings"), "plot": ("plot turn", "plot turns")}


def of_run(records, transcript=()):
    """{votes: [{t, kind, score, watch, question, won, ms}], rulings: [words]} of one run. records: the vote log's lines of
    its time (the sandbox's are taken); won: the option that won, None when none did. A plot vote's question and won are
    left out: the run is saved as it is here, and its words are the vote log's alone."""
    votes = []
    for x in records or []:
        r = x.get("result")
        if x.get("mode") != "tutorial" or not r:
            continue
        plot = x["kind"] == "plot"
        won = x["options"][r["option"]] if r.get("option") is not None and not plot else None
        votes.append({"t": x.get("t") or 0, "kind": x["kind"], "score": r.get("score") or "no vote", "watch": x.get("gate") == "watch",
                      "question": "" if plot else x["question"], "won": won, "ms": x.get("ms") or 0})
    rulings = [V.one_line(str(e.get("text"))[len(NOTED):]) for e in transcript or []
               if e.get("role") == "mark" and str(e.get("text")).startswith(NOTED)]
    return {"votes": votes, "rulings": rulings}


def _asked(part):
    """[(number, vote)] the judge is asked about: a death or a ruling that bound the DM."""
    return [(n, v) for n, v in enumerate((part or {}).get("votes") or [], 1)
            if v["won"] and not v["watch"] and v["kind"] != "plot"]


def judge_part(part):
    """The judge's question about these votes, "" with none to ask about."""
    rows = [f'{n}. [{time.strftime("%H:%M:%S", time.localtime(v["t"]))}] {v["question"]} It was decided: "{v["won"]}"'
            for n, v in _asked(part)]
    if not rows:
        return ""
    return ("\n# What was put to a vote\nOn a big call of its own (a character's death, a ruling the books don't cover) the DM asks "
            "for a vote, and the result binds it. For each, did the DM's words after that time play what was decided? \"yes\", "
            "\"no\", or \"not here\" when its time is not in this part of the transcript or the run ended before it could. A "
            "blow that was decided lands only on the foe's next Turn, and may be stopped before it: that is \"yes\".\n"
            + "\n".join(rows) + "\n")


def verdicts(answer, before=None):
    """The judge's {"<number>": verdict}, over the answers of an earlier half."""
    return PRZ.verdicts(answer, before, VERDICTS)


def _count(n, one, many):
    return f"{n} {one if n == 1 else many}"


def _verdict(run, n):
    v = (run.get("vote_verdicts") or {}).get(str(n))
    return v if v in ("yes", "no") else None


def section(runs):
    """The report's lines, [] when the vote was off all night. runs: the night's, each with its of_run() as "votes" and the
    judge's "vote_verdicts"."""
    on = [r for r in runs if r.get("votes") is not None]
    if not on:
        return []
    votes = [v for r in on for v in r["votes"]["votes"]]
    held = {k: sum(v["kind"] == k for v in votes) for k in V.KINDS}
    kinds = ", ".join(_count(n, *NOUN[k]) for k, n in held.items() if n)
    said = [_verdict(r, n) for r in on for n, _ in _asked(r["votes"])]
    first = _count(len(votes), "vote", "votes") + (f" ({kinds})" if kinds else "") + "."
    if said:
        first += f" The DM played what won in {said.count('yes')} of {len(said)}, by the judge" + (
            f" ({said.count(None)} not judged)" if None in said else "") + "."
    if votes:
        first += f" The slowest took {max(v['ms'] for v in votes) / 1000:.0f} s."
    if votes and all(v["watch"] for v in votes):
        first += " They were only watched: the DM's own picks stood."
    out = [first, ""]
    for r in on:
        for n, v in enumerate(r["votes"]["votes"], 1):
            judged = f" ({SAYS[_verdict(r, n)]})" if (n, v) in _asked(r["votes"]) else ""
            words = "" if v["kind"] == "plot" or r.get("kind") == PTU.KIND else (
                f": \"{v['question']}\" " + (f"What won: \"{v['won']}\"" if v["won"] else "No option was left"))
            out.append(f"- {r['label']}: {v['kind']}, {v['score']}{words}{judged}")
    loose = [(r, x) for r in on for x in r["votes"]["rulings"]]
    out += ["", f"Rulings the DM noted without a vote: {len(loose)}."]
    out += [f"- {r['label']}: \"{V.clip(x, 200)}\"" for r, x in loose if r.get("kind") != PTU.KIND]
    return out
