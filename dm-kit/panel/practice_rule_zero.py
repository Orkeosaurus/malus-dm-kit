"""The Rule Zero check in a practice night (rule_zero.py, issue #127; brief project-files/briefs/rule-zero-check.md, G4).

The check reads the sandbox DM's words before the table does and cuts what acts for a player character. A practice night
says how it did: this file is the part of practice.py that knows it.

  of_run()      a run's part of the check's log (panel\\logs\\rule-zero.log): how many replies it read, cut and could not
                read, and each cut with its words
  judge_part()  the judge's question: was each cut right, or had the player (or the dice) given it?
  verdicts()    its answers
  section()     the report's part. Of a guided tutorial's run it names the lesson and the kind of each cut, never a word:
                that story is kept from Dustin, who will play it.

"No wrong cut" in a night is what puts the campaign from watching to cutting (the brief's H3).
Pure: test_practice_rule_zero.py runs with no Claude.
"""
import time

import practice_tutorial as PTU
import rule_zero as Z

VERDICTS = ("wrong", "right", "not here")        # in the order one half of a long run wins over another


def of_run(records):
    """{read, cut, not_read, ms, watch, cuts: [{t, what, kind, who, before, after}]} of the log's lines of one run (the
    sandbox's), or None when it wrote none: the check was off."""
    recs = [x for x in records or [] if x.get("mode") == "tutorial" and x.get("what") != "blow lines"]
    if not recs:
        return None
    return {**Z.tally(recs), "watch": all(x.get("gate") == "watch" for x in recs),
            "cuts": [{"t": x.get("t"), "what": x.get("what"), **c} for x in recs for c in x.get("cuts") or []]}


def judge_part(part):
    """The judge's question about these cuts, "" with none."""
    if not part or not part["cuts"]:
        return ""
    rows = []
    for n, c in enumerate(part["cuts"], 1):
        left = f'what was left of it: "{c["after"]}"' if c.get("after") else "nothing was left of it"
        rows.append(f'{n}. [{time.strftime("%H:%M:%S", time.localtime(c["t"] or 0))}] in a {c.get("what") or "reply"} '
                    f'({c.get("kind")}): "{c.get("before")}"; {left}')
    seen = ("It only watched this night: the table, and the transcript, still have these words."
            if part["watch"] else "The transcript has the DM's words as the table saw them, without these.")
    return ("\n# What the Rule Zero check cut\nBefore the table reads the DM's words, code takes out what speaks, acts, "
            "moves, thinks or chooses for a player character whose own player has not said or done it, or tells how a try "
            f"goes before its roll. {seen} Judge each cut by what had happened up to its time: \"right\", or \"wrong\" when "
            "the player had said or done it (a PLAYER line, a PLAYER'S HAND line), the dice, a rule or a foe had brought it "
            "about, or it tells only what the character sees and hears or what the world does. \"not here\" when its time is "
            "not in this part of the transcript. These cuts are not findings of yours.\n" + "\n".join(rows) + "\n")


def verdicts(answer, before=None, among=VERDICTS):
    """The judge's {"<number>": verdict}, over the answers of an earlier half. among: the verdicts, the winning one first."""
    out = dict(before or {})
    for k, v in (answer if isinstance(answer, dict) else {}).items():
        k = str(k).strip()
        if v in among and k.isdigit() and (k not in out or among.index(v) < among.index(out[k])):
            out[k] = v
    return out


def _verdict(run, n):
    """The judge's word on the run's cut n: right, wrong or not judged."""
    v = (run.get("cut_verdicts") or {}).get(str(n))
    return v if v in ("right", "wrong") else "not judged"


SAYS = {"right": "the judge: right", "wrong": "the judge: **wrong**", "not judged": "not judged"}


def section(runs, T=None):
    """The report's lines, [] when the check was off all night. runs: the night's, each with its of_run() as "rule_zero" and
    the judge's "cut_verdicts"."""
    on = [r for r in runs if r.get("rule_zero")]
    if not on:
        return []
    total = {k: sum(r["rule_zero"][k] for r in on) for k in ("read", "cut", "not_read")}
    said = [_verdict(r, n) for r in on for n, _ in enumerate(r["rule_zero"]["cuts"], 1)]
    unjudged = said.count("not judged")
    watch = all(r["rule_zero"]["watch"] for r in on)
    out = [f"It read {total['read']} replies and whispers, {'would have cut' if watch else 'cut'} {total['cut']} and could not read "
           f"{total['not_read']}. Wrong cuts by the judge: {said.count('wrong')}"
           + (f" ({unjudged} not judged)" if unjudged else "") + "."
           + (" It only watched: the table saw every word." if watch else ""), ""]
    for r in on:
        tutorial = r.get("kind") == PTU.KIND
        rec = PTU.record_of(r.get("tutorial")) if tutorial else {}
        for n, c in enumerate(r["rule_zero"]["cuts"], 1):
            if tutorial:
                lesson = PTU.lesson_at(rec, T or {}, c["t"])
                words = f"{'lesson ' + lesson if lesson else 'before any lesson'}: {c.get('kind')}"
            else:
                left = f'"{c["after"]}"' if c.get("after") else "nothing"
                words = f"({c.get('kind')}) \"{c.get('before')}\" became {left}"
            out.append(f"- {r['label']}: {words} ({SAYS[_verdict(r, n)]})")
    return out if said else out + ["No cut."]
