"""A night of the DM's real token counts (2026-11-20, brief project-files/briefs/dm-fresh-conversations.md).

    python panel\\usage_report.py                the latest night in the log
    python panel\\usage_report.py 2026-11-20     the night that began on that date (06:00 to 06:00 next day)
    python panel\\usage_report.py --all          everything in the log
    add --file <path> to read another usage.jsonl

Reads panel\\logs\\usage.jsonl: the bridge writes one line per DM turn (kind player, roll, raw, alert, quiet,
handover, startup), one per refresh and one per squeeze. It prints, per conversation: turns and requests by
kind, the tokens, the conversation's size (start, peak, average, by hour), each refresh with its sizes before
and after, the tools the DM called, and what the night would cost at API list prices. The DM runs on Dustin's
plan, so the dollars are a yardstick only. A model with no row in PRICES is counted in tokens and left out of
the dollars.

The table hand's calls (2026-11-21, brief project-files/briefs/haiku-small-jobs.md: kinds hand:quiet, hand:reply,
hand:scribe, hand:tastes (issue #77, one a night), one fresh Haiku call each) get their own lines under each conversation: calls by kind,
tokens, failures, the dollars, and how many quiet-table nudges a QUIET answer saved the DM. The gatekeeper's
verdicts (kind "gate", gate.py, issue #35) count with them as the job "gate"; gate_report.py says what they did. So do
the Rule Zero check's reads of the DM's words (kind "rulezero", rule_zero.py, #127: three to six short calls a reply);
the check on its answers about earlier sessions (kind "oldfacts", old_facts.py, #177: three short calls an answer).
Check Malus's own test call to the table hand (kind hand:test, one each run, logged in the campaign) is not play: it
gets one "Check Malus" line of its own after the conversations (seen 2026-12-16: "campaign: 0 turns" on a night
nobody played). It is still Balthasar's and in the night's total.

The fight desk (2026-11-21, brief project-files/briefs/haiku-fights-and-help.md, issue #33) has its own lines too:
its turns (kind "fight:<kind>", "fight:report" for the report) and one "fight" line per fight it told (how it
ended: ended, handback, failed). They give the fights, the desk's turns by kind, each fight's starting size, the
peak, the failures and the dollars; none of it counts as a DM turn.

Changes by code (2026-11-25, brief project-files/briefs/do-lines.md, issue #56): the DM's "> Do:" lines, read from
logs/do.log beside usage.jsonl (one line per line run, one per fix turn, one per table state block): lines run,
ok, failed and refused by form, the failed and refused ones by kind (do_lines.fail_kind, review 2027-01-02: the top
kind is the one to mend), the fix turns (kind "fix" in usage.jsonl) and their cost, the state blocks handed
over, and the requests per player turn, so a night before and a night after read off one report.

The wait at the table (2027-01-02, project review finding 12): logs/waits.jsonl beside usage.jsonl, one line per turn
(usage.wait_record, written by the bridge at each turn's end). For the turns that answered a typed line or a roll: the
seconds from the line's arrival to the DM's first words at the table (median, nine in ten, longest), how much of that
was waiting for its turn, and the medians by kind of turn. Nights before 2027-01-02 have no such lines.

The roll desk (2026-11-25, brief project-files/briefs/haiku-rolls-nudges-alerts.md, issue #54): one line per telling,
kind "roll:tell" (told to the table) or "roll:back" (handed back or refused: the DM answered it, and that turn is a
"roll" turn as before). They give the tellings, the hand-backs with why, the seconds from roll to telling, the
tokens and the dollars; none of it counts as a DM turn. Build 2 (2026-11-26): "roll:nudge" (a quiet table's nudge,
"did" quiet, ask/push told as "tell", dm, bad, woke) and "roll:watch" (a tripped watch, "did" tell, quiet, back, bad):
one line each with what was done and the dollars.

The MAGI (2026-12-16, spec #112, brief project-files/briefs/magi-names.md): each call is named by the mind whose
model ran it (MINDS: Casper 3 is Sonnet, the story DM; Balthasar 2 is Haiku, the table hand, gatekeeper and desks).
Under each mode's heading a "MAGI:" line gives each mind's calls and dollars, and the end gives the night by mind.
Melchior 1, the local model, runs on the PC and costs no Claude usage. The practice stand-ins and judge are outside
the MAGI, and code (blows) is no mind. usage.jsonl is unchanged: its lines already carry the model. The MAGI vote's calls
(kinds "magi:melchior" and "magi:balthasar", bridge_vote.py, #113) belong to the seat that was asked, whichever model holds
it, and have a line of their own.
"""
import datetime as dt
import json
import os
import sys

import do_lines as DL

# Dollars per million tokens, API list prices (2026-11-20; Opus 5.6's looked up 2026-12-24). Sonnet 5.5 is the DM's model. The five-minute cache
# write is the usual 1.25 times input; Claude Code says per request which one it wrote.
PRICES = {
    "sonnet": {"input": 2.00, "output": 10.00, "cache_read": 0.10, "cache_write_1h": 4.00, "cache_write_5m": 2.50},
    "haiku": {"input": 0.10, "output": 0.50, "cache_read": 0.01, "cache_write_1h": 0.20, "cache_write_5m": 0.125},
    "opus": {"input": 4.00, "output": 20.00, "cache_read": 0.20, "cache_write_1h": 8.00, "cache_write_5m": 5.00},
}
# The mind that runs each model (the MAGI, spec #112): a job takes the name of the mind that runs it, so a job moved to
# another model changes name by itself, and a model change is one line here. A model with no row keeps its own name.
MINDS = {"sonnet": "Casper 3 (Sonnet)", "haiku": "Balthasar 2 (Haiku)", "opus": "Melchior's seat (Opus)"}
MELCHIOR = "Melchior 1 (local model)"     # runs on the PC: no Claude usage, no line in usage.jsonl
HAND = "hand:"            # the table hand's kinds (table_hand.py)
WARM = {"gate": "gate", "rulezero": "Rule Zero check", "oldfacts": "old facts check"}      # the warm Haikus of gate.py, counted with them
FIGHT = "fight:"          # the fight desk's turns (fight_desk.py); its close line is kind "fight"
FIGHT_HOW = (("ended", "ended"), ("handback", "handed back"), ("failed", "failed"))
PRACTICE = "practice:"    # practice nights (practice.py, #100): practice:stand-in, practice:judge
BLOW = "blow"             # routine blows told by code (blows.py, #88): one line per attack result, no tokens
VOTE = "magi:"            # a seat's call in a MAGI vote (bridge_vote.py, #113): magi:melchior, magi:balthasar
ROLL = "roll:"            # the roll desk's tellings (roll_desk.py): roll:tell, roll:back
TURN_KINDS = ("player", "roll", "raw", "alert", "quiet", "handover", "startup", "fix")
PLAYER_KINDS = ("player", "roll", "raw")   # a turn that answers someone at the table
NIGHT_STARTS = 6          # a night runs from 06:00 to 06:00, so a game past midnight is one night
HERE = os.path.dirname(os.path.abspath(__file__))
LOG = os.path.join(HERE, "logs", "usage.jsonl")
CHECKS = "checks"         # Check Malus's own table-hand test calls (hand:test): no conversation's
MODE_NAMES = {"campaign": "campaign", "tutorial": "sandbox", CHECKS: "Check Malus"}


def load(path):
    out = []
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            for line in f:
                try:
                    rec = json.loads(line)
                except ValueError:
                    continue
                if isinstance(rec, dict) and isinstance(rec.get("t"), (int, float)):
                    out.append(rec)
    except FileNotFoundError:
        pass
    return out


def night_of(t):
    """The date a moment's night began on."""
    d = dt.datetime.fromtimestamp(t)
    return (d - dt.timedelta(hours=NIGHT_STARTS)).date()


def night_lines(lines, date=None):
    """(the night's date, its lines). No date: the latest night in the log."""
    if not lines:
        return date, []
    if date is None:
        date = night_of(max(l["t"] for l in lines))
    return date, [l for l in lines if night_of(l["t"]) == date]


def price_of(model):
    m = str(model or "sonnet").lower()
    return next((p for k, p in PRICES.items() if k in m), None)


def mind_of(model):
    """The MAGI mind a model's calls belong to, or None for a model with no row in MINDS (or no model)."""
    m = str(model or "").lower()
    return next((n for k, n in MINDS.items() if m and k in m), None)


def _tally_mind(s, rec, total, default=None, seat=None):
    """One call into its mode's tally by mind (the MAGI line): calls and dollars, or unpriced. A line with no model
    counts under default's mind (a DM turn: Sonnet, as price_of has it); with no default it made no call (a desk's
    hourly cap, a telling that never got its turn) and is not counted."""
    model = rec.get("model") or default
    if not model:
        return
    key = mind_of(model) or str(model)
    if seat and not key.startswith(seat):                 # Balthasar's seat on Sonnet is no job of Casper's
        key = f"{seat}'s seat ({next((k.capitalize() for k in PRICES if k in model.lower()), model)})"
    m = s.setdefault("minds", {}).setdefault(key, {"calls": 0, "dollars": 0.0, "unpriced": 0})
    m["calls"] += 1
    if total is None:
        m["unpriced"] += 1
    else:
        m["dollars"] += total


def _mind_dollars(v):
    """A mind's dollars as the MAGI lines say them: unpriced when no call of it had a price."""
    if v["unpriced"] == v["calls"]:
        return "unpriced"
    return f"${v['dollars']:.2f}" + (f" ({v['unpriced']} unpriced)" if v["unpriced"] else "")


def _mind_order(key):
    names = list(MINDS.values())
    return (names.index(key) if key in names else len(names), key)


def cost(rec):
    """API-equivalent dollars of one turn line: (total, {part: dollars}) or (None, {}) with no price."""
    p = price_of(rec.get("model"))
    if p is None:
        return None, {}
    w1h, w5m = rec.get("cache_write_1h"), rec.get("cache_write_5m")
    if not isinstance(w1h, (int, float)) or not isinstance(w5m, (int, float)) or w1h + w5m == 0:
        w1h, w5m = rec.get("cache_write") or 0, 0          # not told which: price it all as one-hour
    parts = {"input": (rec.get("input") or 0) * p["input"], "output": (rec.get("output") or 0) * p["output"],
             "cache read": (rec.get("cache_read") or 0) * p["cache_read"],
             "cache write": w1h * p["cache_write_1h"] + w5m * p["cache_write_5m"]}
    parts = {k: v / 1e6 for k, v in parts.items()}
    return sum(parts.values()), parts


def summarize(lines):
    """Per mode: what the night's lines add up to."""
    out = {}
    for rec in sorted(lines, key=lambda r: r["t"]):
        kind = rec.get("kind") or "?"
        m = CHECKS if kind == HAND + "test" else rec.get("mode") or "?"
        s = out.setdefault(m, {"turns": 0, "requests": 0, "kinds": {}, "tokens": {"input": 0, "cache_read": 0,
                               "cache_write": 0, "output": 0}, "sizes": [], "refreshes": [], "squeezes": [],
                               "dollars": 0.0, "parts": {}, "unpriced": {}, "tools": {}, "macros": {}, "hours": {},
                               "first": rec["t"], "last": rec["t"], "sources": {}})
        s["last"] = rec["t"]
        if kind.startswith(HAND) or kind in WARM:
            _hand(s, rec, WARM.get(kind) or kind[len(HAND):])
            continue
        if kind.startswith(FIGHT) or kind == "fight":
            _fight(s, rec, kind)
            continue
        if kind.startswith(ROLL):
            _roll(s, rec, kind[len(ROLL):])
            continue
        if kind.startswith(VOTE):
            _vote(s, rec, kind[len(VOTE):].capitalize())
            continue
        if kind == BLOW:                                 # a fight's attack result (#88): told by code, or the holder's
            b = s.setdefault("blows", {"told": 0, "lines": 0, "holder": 0, "why": {}})
            if rec.get("told"):
                b["told"] += 1
                b["lines"] += 1 if rec.get("line") else 0
            else:
                b["holder"] += 1
                why = str(rec.get("why") or "?")
                b["why"][why] = b["why"].get(why, 0) + 1
            continue
        if kind.startswith(PRACTICE):                    # practice nights (#100): stand-ins and the judge, never a DM turn
            pr = s.setdefault("practice", {"calls": {}, "failed": 0, "dollars": 0.0, "unpriced": 0})
            who = kind[len(PRACTICE):]
            pr["calls"][who] = pr["calls"].get(who, 0) + 1
            pr["failed"] += 1 if rec.get("failed") else 0
            total, _ = cost(rec)
            if total is None:
                pr["unpriced"] += 1
            else:
                pr["dollars"] += total
            continue
        if kind == "refresh":
            s["refreshes"].append(rec)
            continue
        if kind == "squeeze":
            s["squeezes"].append(rec)
            continue
        s["turns"] += 1
        n = int(rec.get("requests") or 0)
        s["requests"] += n
        k = s["kinds"].setdefault(kind, [0, 0])
        k[0] += 1
        k[1] += n
        s.setdefault("kind_dollars", {})
        for f in s["tokens"]:
            s["tokens"][f] += int(rec.get(f) or 0)
        src = rec.get("source") or "?"
        s["sources"][src] = s["sources"].get(src, 0) + 1
        if isinstance(rec.get("ctx"), (int, float)) and rec["ctx"] > 0:
            s["sizes"].append((rec["t"], rec["ctx"], kind))
            h = dt.datetime.fromtimestamp(rec["t"]).strftime("%H:00")
            s["hours"].setdefault(h, []).append(rec["ctx"])
        total, parts = cost(rec)
        _tally_mind(s, rec, total, default="sonnet")
        if total is None:
            s["unpriced"][rec.get("model") or "?"] = s["unpriced"].get(rec.get("model") or "?", 0) + 1
        else:
            s["dollars"] += total
            s["kind_dollars"][kind] = s["kind_dollars"].get(kind, 0.0) + total
            for p, v in parts.items():
                s["parts"][p] = s["parts"].get(p, 0.0) + v
        for name, c in (rec.get("tools") or {}).items():
            s["tools"][name] = s["tools"].get(name, 0) + c
        for name, c in (rec.get("macros") or {}).items():
            s["macros"][name] = s["macros"].get(name, 0) + c
        _lookups(s, rec)
        if isinstance(rec.get("lines"), int):           # gather the table (gather.py, #57): bridges from 2026-11-25
            g = s.setdefault("gather", {"lines": 0, "turns": 0, "together": 0, "waits": []})
            if rec["lines"] > 0:
                g["lines"] += rec["lines"]
                g["turns"] += 1
                g["together"] += rec["lines"] > 1
            if isinstance(rec.get("held_ms"), (int, float)) and rec["held_ms"] > 0:
                g["waits"].append(rec["held_ms"] / 1000)
    return out


def _lookups(s, rec):
    """The guide's look-ups (pages.py, #89): each part's count brought by code and read by the DM, which
    conversations had it, and each conversation's start size (its first turn's context). World cards (#114): the
    cards code brought and the scene summaries filed, from bridges since that build; Build 3: the cards a "Maybe
    meant" line pointed to (no Claude usage: the matcher is local)."""
    if isinstance(rec.get("world_cards"), int) or isinstance(rec.get("scene_notes"), int):
        w = s.setdefault("world", {"cards": 0, "turns": 0, "scenes": 0, "meant": 0})
        w["cards"] += rec.get("world_cards") or 0
        w["turns"] += 1 if rec.get("world_cards") else 0
        w["scenes"] += rec.get("scene_notes") or 0
        w["meant"] += rec.get("meaning") or 0                  # pointed to by meaning (Build 3, meaning.py)
    conv = rec.get("session") or "?"
    convs = s.setdefault("convs", {})
    if conv not in convs and isinstance(rec.get("ctx"), (int, float)):
        convs[conv] = (rec["t"], rec["ctx"])
    lk = s.setdefault("lookups", {})
    for how in ("parts_brought", "parts_read"):
        for f in rec.get(how) or []:
            by = f.get("by") if isinstance(f, dict) else None     # {"file", "by": "words"}: brought by words (#108)
            f = f.get("file") if isinstance(f, dict) else f
            if not f:
                continue
            e = lk.setdefault(f, {"parts_brought": 0, "parts_read": 0, "by_words": 0, "convs": set()})
            e[how] += 1
            if by == "words":
                e["by_words"] += 1
            e["convs"].add(conv)


def lookup_lines(s):
    """The report's look-up lines. A part had in more than half of the conversations (four or more) is named as one
    that costs more out of the guide than in it (the brief's move-back rule: two weeks of real play, Dustin's word)."""
    out = []
    convs = s.get("convs") or {}
    if convs:
        starts = sorted(convs.values())
        out.append(f"  conversation starts: {len(starts)}: " + ", ".join(f"{_hm(t)} {_k(c)}" for t, c in starts))
    w = s.get("world")
    if w:
        out.append(f"  world cards: {w['cards']} brought on {w['turns']} prompt(s); scene summaries filed: {w['scenes']}"
                   + (f"; cards pointed to by meaning: {w['meant']}" if w.get("meant") else ""))
    lk = s.get("lookups") or {}
    if lk:
        n = max(len(convs), 1)
        out.append("  look-ups (brought / read / conversations):")
        for f, e in sorted(lk.items(), key=lambda x: (-len(x[1]["convs"]), x[0])):
            back = " MORE THAN HALF: a candidate to move back" if len(convs) >= 4 and len(e["convs"]) * 2 > n else ""
            words = f" ({e['by_words']} by words)" if e.get("by_words") else ""
            out.append(f"    {f}: {e['parts_brought']}{words} / {e['parts_read']} / {len(e['convs'])} of {len(convs)}{back}")
    return out


def do_summary(lines):
    """Per mode, from do.log's lines: the Do lines run and how they ended, the fix turns, the state blocks."""
    out = {}
    for rec in lines:
        if rec.get("turn") == "test" or str(rec.get("state") or "").startswith("asked by"):
            continue                                    # the PC test's own lines (POST /do) are not the night's
        d = out.setdefault(rec.get("mode") or "?", {"run": 0, "ok": 0, "failed": 0, "refused": 0, "forms": {},
                                                     "fix": {}, "state": 0, "state_missed": 0, "by": {}})
        if "fix_turn" in rec:
            how = str(rec.get("fix_turn") or "?")
            d["fix"][how] = d["fix"].get(how, 0) + 1
        elif "state" in rec:
            d["state" if rec.get("ok") else "state_missed"] += 1
        elif "line" in rec:
            d["run"] += 1
            # do_lines.outcome: a walk that ended at its Run and a change held on Dustin's card are no failures
            o = {"fact": "ok", "held": "held"}.get(DL.outcome(rec.get("result")), DL.outcome(rec.get("result")))
            d[o] = d.get(o, 0) + 1
            if o in ("failed", "refused"):
                kind = ("refused: " if o == "refused" else "") + DL.fail_kind(rec.get("result"))
                d.setdefault("kinds", {})[kind] = d.setdefault("kinds", {}).get(kind, 0) + 1
            form = rec.get("form") or "unread"          # a line the reader refused has no form
            d["forms"][form] = d["forms"].get(form, 0) + 1
            by = rec.get("by") or "dm"
            d["by"][by] = d["by"].get(by, 0) + 1
    return out


def wait_summary(lines):
    """Per mode, from waits.jsonl's lines (usage.wait_record; review 2027-01-02): the waits of the turns that answered a
    typed line or a roll, in seconds. waits: from the line to the first words shown; queued: of that, until its turn
    began; first: from the turn's start to its first words; silent: such turns that showed nothing; by: waits by the
    turn's kind."""
    out = {}
    for rec in lines:
        if not (isinstance(rec.get("lines"), int) and rec["lines"] > 0):
            continue
        w = out.setdefault(rec.get("mode") or "?", {"turns": 0, "waits": [], "queued": [], "first": [], "silent": 0, "by": {}})
        w["turns"] += 1
        if isinstance(rec.get("wait_ms"), (int, float)):
            w["waits"].append(rec["wait_ms"] / 1000)
            w["by"].setdefault(str(rec.get("turn") or "?"), []).append(rec["wait_ms"] / 1000)
            if isinstance(rec.get("queued_ms"), (int, float)):
                w["queued"].append(rec["queued_ms"] / 1000)
            if isinstance(rec.get("first_ms"), (int, float)):
                w["first"].append(rec["first_ms"] / 1000)
        elif "first_ms" not in rec:
            w["silent"] += 1
    return out


def _nine_in_ten(xs):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(len(xs) * 0.9))]


def _wait_lines(w):
    if not w or not w["turns"]:
        return []
    ws = sorted(w["waits"])
    if not ws:
        return [f"  the wait at the table: {w['turns']} turn(s) answered a line or a roll; none has a measured wait"]
    out = [f"  the wait at the table: from a player's line to the DM's first words, median {_median(ws):.1f} s, "
           f"9 in 10 within {_nine_in_ten(ws):.1f} s, longest {ws[-1]:.1f} s ({len(ws)} turn(s)"
           + (f"; {w['silent']} more showed nothing" if w["silent"] else "") + ")"]
    parts = []
    if w["queued"]:
        parts.append(f"waiting for its turn, median {_median(sorted(w['queued'])):.1f} s")
    if w["first"]:
        parts.append(f"the turn's start to its first words, median {_median(sorted(w['first'])):.1f} s")
    by = "; ".join(f"{k} {_median(sorted(v)):.1f} s ({len(v)})" for k, v in sorted(w["by"].items(), key=lambda kv: -len(kv[1])))
    out.append("    of that: " + ", ".join(parts) + (f". By kind, median: {by}" if by else ""))
    return out


def _hand(s, rec, job):
    """One table hand call into its mode's summary (never counted as a DM turn)."""
    h = s.setdefault("hand", {"calls": 0, "jobs": {}, "tokens": {"input": 0, "cache_read": 0, "cache_write": 0, "output": 0},
                              "failed": 0, "dollars": 0.0, "unpriced": 0, "seconds": 0.0, "quiet_saved": 0})
    h["calls"] += 1
    h["jobs"][job] = h["jobs"].get(job, 0) + 1
    for f in h["tokens"]:
        h["tokens"][f] += int(rec.get(f) or 0)
    if rec.get("failed"):
        h["failed"] += 1
    if isinstance(rec.get("seconds"), (int, float)):
        h["seconds"] += rec["seconds"]
    if job == "quiet" and str(rec.get("answer") or "").strip().upper().startswith("QUIET"):
        h["quiet_saved"] += 1
    total, _ = cost(rec)
    _tally_mind(s, rec, total)
    if total is None:
        h["unpriced"] += 1
    else:
        h["dollars"] += total


def _fight(s, rec, kind):
    """One fight desk line into its mode's summary: a turn ("fight:<kind>") or a fight's close ("fight")."""
    f = s.setdefault("fight", {"turns": 0, "kinds": {}, "fights": {}, "starts": [], "peak": 0, "whys": [],
                               "tokens": {"input": 0, "cache_read": 0, "cache_write": 0, "output": 0},
                               "dollars": 0.0, "unpriced": 0})
    if kind == "fight":
        how = rec.get("how") or "?"
        f["fights"][how] = f["fights"].get(how, 0) + 1
        if isinstance(rec.get("start_ctx"), (int, float)) and rec["start_ctx"] > 0:
            f["starts"].append(rec["start_ctx"])
        if how == "failed":
            f["whys"].append(f"{_hm(rec['t'])} {rec.get('why')}")
        return
    f["turns"] += 1
    k = kind[len(FIGHT):]
    f["kinds"][k] = f["kinds"].get(k, 0) + 1
    for t in f["tokens"]:
        f["tokens"][t] += int(rec.get(t) or 0)
    if isinstance(rec.get("ctx"), (int, float)):
        f["peak"] = max(f["peak"], rec["ctx"])
    total, _ = cost(rec)
    _tally_mind(s, rec, total)
    if total is None:
        f["unpriced"] += 1
    else:
        f["dollars"] += total


def _roll(s, rec, how):
    """One roll desk telling into its mode's summary: told ("tell") or the DM's after all ("back"); Build 2's nudges and
    watches ("nudge", "watch") by what was done."""
    if how in ("nudge", "watch"):
        j = s.setdefault("desk_jobs", {}).setdefault(how, {"did": {}, "dollars": 0.0, "unpriced": 0, "whys": []})
        did = str(rec.get("did") or "?")
        j["did"][did] = j["did"].get(did, 0) + 1
        if rec.get("failed"):
            j["whys"].append(f"{_hm(rec['t'])} {rec['failed']}")
        total, _ = cost(rec)
        _tally_mind(s, rec, total)
        if total is None:
            j["unpriced"] += 1
        else:
            j["dollars"] += total
        return
    r = s.setdefault("rolls", {"tell": 0, "back": 0, "rolls": 0, "since": [], "whys": [], "dollars": 0.0, "unpriced": 0,
                               "tokens": {"input": 0, "cache_read": 0, "cache_write": 0, "output": 0}, "peak": 0})
    r[how] = r.get(how, 0) + 1
    r["rolls"] += int(rec.get("rolls") or 0)
    if how == "tell" and isinstance(rec.get("since_roll"), (int, float)):
        r["since"].append(rec["since_roll"])
    if how != "tell":
        r["whys"].append(f"{_hm(rec['t'])} {rec.get('failed') or '?'}")
    for t in r["tokens"]:
        r["tokens"][t] += int(rec.get(t) or 0)
    if isinstance(rec.get("ctx"), (int, float)):
        r["peak"] = max(r["peak"], rec["ctx"])
    total, _ = cost(rec)
    _tally_mind(s, rec, total)
    if total is None:
        r["unpriced"] += 1
    else:
        r["dollars"] += total


def _vote(s, rec, seat):
    """One seat's call in a MAGI vote (never a DM turn)."""
    v = s.setdefault("votes", {}).setdefault(seat, {"calls": 0, "failed": 0, "seconds": 0.0, "dollars": 0.0, "unpriced": 0})
    v["calls"] += 1
    v["failed"] += 1 if rec.get("failed") else 0
    v["seconds"] += rec["seconds"] if isinstance(rec.get("seconds"), (int, float)) else 0.0
    total, _ = cost(rec)
    _tally_mind(s, rec, total, seat=seat)
    if total is None:
        v["unpriced"] += 1
    else:
        v["dollars"] += total


def _k(n):
    return f"{n / 1e6:.2f}M" if n >= 1e6 else f"{round(n / 1000)}K"


def _median(xs):
    n = len(xs)
    return (xs[n // 2] if n % 2 else (xs[n // 2 - 1] + xs[n // 2]) / 2) if n else 0.0


def _hm(t):
    return dt.datetime.fromtimestamp(t).strftime("%H:%M")


def _magi_lines(s, by_mind):
    """A mode's "MAGI:" line, its calls added to the night's by_mind."""
    minds = s.get("minds") or {}
    for k, v in minds.items():
        total = by_mind.setdefault(k, {"calls": 0, "dollars": 0.0, "unpriced": 0})
        for field in total:
            total[field] += v[field]
    if not minds:
        return []
    return ["  MAGI: " + "; ".join(f"{k} {v['calls']} call(s), {_mind_dollars(v)}"
                                   for k, v in sorted(minds.items(), key=lambda kv: _mind_order(kv[0])))]


def _checks_line(s):
    """Check Malus's own test calls to the table hand: one line, not a conversation."""
    h = s["hand"]
    return (f"{MODE_NAMES[CHECKS]}: {h['calls']} test call(s) to the table hand, {_hm(s['first'])} to {_hm(s['last'])}"
            + (f", {h['failed']} failed" if h["failed"] else "") + f"; API-equivalent ${h['dollars']:.2f}"
            + (f" ({h['unpriced']} call(s) unpriced)" if h["unpriced"] else ""))


def render(summary, title, do=None, waits=None):
    lines = [title]
    do, waits = do or {}, waits or {}
    if not summary and not do:
        return title + "\n(no lines: nothing was logged for this night)"
    grand = 0.0
    by_mind = {}          # the night by mind, across the modes (the MAGI)
    outside = None        # the practice stand-ins and judge, outside the MAGI
    for mode in sorted(set(summary) | set(do), key=lambda m: (m == CHECKS, m != "campaign", m)):
        if mode == CHECKS:
            h = summary[mode]["hand"]
            lines += ["", _checks_line(summary[mode]), *_magi_lines(summary[mode], by_mind)]
            grand += h["dollars"]
            continue
        s = summary.get(mode) or {"turns": 0, "requests": 0, "kinds": {}, "tokens": {"input": 0, "cache_read": 0,
                                  "cache_write": 0, "output": 0}, "sizes": [], "refreshes": [], "squeezes": [],
                                  "dollars": 0.0, "parts": {}, "unpriced": {}, "tools": {}, "macros": {}, "hours": {},
                                  "first": 0, "last": 0, "sources": {}}
        lines.append("")
        lines.append(f"{MODE_NAMES.get(mode, mode)}: {s['turns']} turns, {s['requests']} requests, "
                     f"{_hm(s['first'])} to {_hm(s['last'])}")
        lines += _magi_lines(s, by_mind)
        kinds = ", ".join(f"{k} {v[0]} ({v[1]} req)" for k, v in sorted(s["kinds"].items(), key=lambda x: -x[1][0]))
        lines.append(f"  by kind: {kinds}")
        t = s["tokens"]
        lines.append(f"  tokens: cache read {_k(t['cache_read'])}, cache written {_k(t['cache_write'])}, "
                     f"input {_k(t['input'])}, output {_k(t['output'])}")
        if s["sources"].get("result"):
            lines.append(f"  ({s['sources']['result']} turn(s) had only the result's totals: no size for them)")
        if s["sizes"]:
            sizes = [c for _, c, _ in s["sizes"]]
            lines.append(f"  size: first {_k(sizes[0])}, peak {_k(max(sizes))}, average {_k(sum(sizes) / len(sizes))}")
            lines.append("  by hour: " + "; ".join(f"{h} {len(v)} turns, avg {_k(sum(v) / len(v))}, peak {_k(max(v))}"
                                                   for h, v in sorted(s["hours"].items())))
        lines.append(f"  refreshes: {sum(1 for r in s['refreshes'] if r.get('ok'))} done, "
                     f"{sum(1 for r in s['refreshes'] if not r.get('ok'))} failed")
        for r in s["refreshes"]:
            if r.get("ok"):
                lines.append(f"    {_hm(r['t'])} {r.get('why')}/{r.get('reason')}: {_k(r.get('before') or 0)} -> "
                             f"{_k(r.get('after') or 0)} in {r.get('seconds')} s")
            else:
                lines.append(f"    {_hm(r['t'])} failed ({r.get('reason')}): {r.get('failed')}")
        if s["squeezes"]:
            lines.append(f"  squeezed by Claude Code: {len(s['squeezes'])} time(s), at "
                         + ", ".join(_hm(q["t"]) for q in s["squeezes"]))
        if s["tools"]:
            top = sorted(s["tools"].items(), key=lambda x: -x[1])
            lines.append("  tools: " + ", ".join(f"{n.replace('mcp__foundry-mcp__', '')} {c}" for n, c in top))
        if s["macros"]:
            top = sorted(s["macros"].items(), key=lambda x: -x[1])
            lines.append("  macros: " + ", ".join(f"{n} {c}" for n, c in top))
        lines += lookup_lines(s)
        pt = [v for k, v in s["kinds"].items() if k in PLAYER_KINDS]
        if pt:
            n_t, n_r = sum(v[0] for v in pt), sum(v[1] for v in pt)
            lines.append(f"  requests per player turn: {n_r / n_t:.2f} ({n_r} in {n_t})")
        d = do.get(mode)
        fixes = s["kinds"].get("fix")
        if d or fixes:
            d = d or {"run": 0, "ok": 0, "failed": 0, "refused": 0, "forms": {}, "fix": {}, "state": 0, "state_missed": 0, "by": {}}
            forms = ", ".join(f"{k} {v}" for k, v in sorted(d["forms"].items(), key=lambda x: -x[1]))
            desk = d["by"].get("desk")
            lines.append(f"  changes by code: {d['run']} Do line(s), {d['ok']} ok, {d['failed']} failed, "
                         f"{d['refused']} refused" + (f" ({forms})" if forms else "")
                         + (f", {desk} from the fight desk" if desk else ""))
            if d.get("held"):
                lines.append(f"    held on Dustin's card: {d['held']} (no failure)")
            kinds = sorted((d.get("kinds") or {}).items(), key=lambda kv: (-kv[1], kv[0]))
            if kinds:
                lines.append("    failed and refused by kind: " + "; ".join(f"{n} x {k}" for k, n in kinds[:8])
                             + (f"; and {sum(n for _, n in kinds[8:])} more of {len(kinds) - 8} kind(s)" if len(kinds) > 8 else ""))
            fd = s.get("kind_dollars", {}).get("fix", 0.0)
            hows = ", ".join(f"{k} {v}" for k, v in sorted(d["fix"].items()))
            lines.append(f"    fix turns: {fixes[0] if fixes else 0} ({fixes[1] if fixes else 0} req, ${fd:.2f})"
                         + (f": {hows}" if hows else ""))
            lines.append(f"    table state handed over: {d['state']} time(s)"
                         + (f", {d['state_missed']} not in time" if d["state_missed"] else ""))
        g = s.get("gather")
        if g:
            lines.append(f"  lines per DM turn: {g['lines']} line(s) and roll(s) in {g['turns']} turn(s), "
                         f"{g['lines'] - g['turns']} turn(s) saved ({g['together']} answered several together)")
            w = sorted(g["waits"])
            lines.append(f"    held: {len(w)} turn(s)" + (f", longest wait {w[-1]:.1f} s, median {_median(w):.1f} s"
                                                         if w else ""))
        lines += _wait_lines(waits.get(mode))
        p = s["parts"]
        lines.append(f"  API-equivalent: ${s['dollars']:.2f} (cache read ${p.get('cache read', 0):.2f}, cache write "
                     f"${p.get('cache write', 0):.2f}, input ${p.get('input', 0):.2f}, output ${p.get('output', 0):.2f})")
        for model, n in s["unpriced"].items():
            lines.append(f"  {n} turn(s) on {model}: no price in PRICES, left out of the dollars")
        grand += s["dollars"]
        h = s.get("hand")
        if h:
            t = h["tokens"]
            jobs = ", ".join(f"{k} {v}" for k, v in sorted(h["jobs"].items(), key=lambda x: -x[1]))
            lines.append(f"  table hand: {h['calls']} call(s) ({jobs}), {h['failed']} failed, "
                         f"average {h['seconds'] / h['calls']:.1f} s")
            lines.append(f"    tokens: cache written {_k(t['cache_write'])}, cache read {_k(t['cache_read'])}, "
                         f"input {_k(t['input'])}, output {_k(t['output'])}; API-equivalent ${h['dollars']:.2f}"
                         + (f" ({h['unpriced']} call(s) unpriced)" if h["unpriced"] else ""))
            if h["jobs"].get("quiet"):
                lines.append(f"    quiet table: {h['quiet_saved']} of {h['jobs']['quiet']} nudge(s) answered QUIET, "
                             f"so the DM had no turn for them")
            grand += h["dollars"]
        for seat, v in sorted((s.get("votes") or {}).items(), reverse=True):
            lines.append(f"  MAGI vote, {seat}'s seat: {v['calls']} call(s), {v['failed']} failed, average "
                         f"{v['seconds'] / v['calls']:.1f} s; API-equivalent {_mind_dollars(v)}")
            grand += v["dollars"]
        pr = s.get("practice")
        if pr:
            calls = ", ".join(f"{k} {v}" for k, v in sorted(pr["calls"].items()))
            lines.append(f"  practice: {calls}, {pr['failed']} failed; API-equivalent ${pr['dollars']:.2f}"
                         + (f" ({pr['unpriced']} call(s) unpriced)" if pr["unpriced"] else ""))
            grand += pr["dollars"]
            outside = (outside or 0.0) + pr["dollars"]
        f = s.get("fight")
        if f:
            t = f["tokens"]
            hows = ", ".join(f"{name} {f['fights'].get(how, 0)}" for how, name in FIGHT_HOW)
            kinds = ", ".join(f"{k} {v}" for k, v in sorted(f["kinds"].items(), key=lambda x: -x[1]))
            lines.append(f"  fight desk: {sum(f['fights'].values())} fight(s) ({hows}), {f['turns']} turn(s)"
                         + (f" ({kinds})" if kinds else ""))
            lines.append(f"    size: start {', '.join(_k(c) for c in f['starts']) or 'none'}; peak {_k(f['peak'])}")
            lines.append(f"    tokens: cache read {_k(t['cache_read'])}, cache written {_k(t['cache_write'])}, "
                         f"input {_k(t['input'])}, output {_k(t['output'])}; API-equivalent ${f['dollars']:.2f}"
                         + (f" ({f['unpriced']} turn(s) unpriced)" if f["unpriced"] else ""))
            for why in f["whys"]:
                lines.append(f"    failed: {why}")
            grand += f["dollars"]
        b = s.get("blows")
        if b:
            n = b["told"] + b["holder"]
            why = ", ".join(f"{k} {v}" for k, v in sorted(b["why"].items(), key=lambda kv: -kv[1])[:6])
            lines.append(f"  blows by code: {b['told']} of {n} attack result(s) told by code with no model turn"
                         f" ({b['lines']} in the DM's own line, {b['told'] - b['lines']} by the facts alone); "
                         f"{b['holder']} woke the holder" + (f" ({why})" if why else ""))
        r = s.get("rolls")
        if r:
            t = r["tokens"]
            since = sorted(r["since"])
            lines.append(f"  roll desk: {r['tell']} told ({r['rolls']} result(s) in all), {r['back']} back to the DM"
                         + (f"; roll to telling median {_median(since):.1f} s, longest {since[-1]:.1f} s" if since else ""))
            lines.append(f"    tokens: cache read {_k(t['cache_read'])}, cache written {_k(t['cache_write'])}, "
                         f"input {_k(t['input'])}, output {_k(t['output'])}; peak {_k(r['peak'])}; "
                         f"API-equivalent ${r['dollars']:.2f}"
                         + (f" ({r['unpriced']} unpriced)" if r["unpriced"] else ""))
            for why in r["whys"][:10]:
                lines.append(f"    back: {why}")
            grand += r["dollars"]
        for job, j in sorted((s.get("desk_jobs") or {}).items()):
            name = {"nudge": "quiet nudges", "watch": "tripped watches"}.get(job, job)
            did = ", ".join(f"{n} {k}" for k, n in sorted(j["did"].items()))
            lines.append(f"  roll desk {name}: {did}; API-equivalent ${j['dollars']:.2f}"
                         + (f" ({j['unpriced']} unpriced)" if j["unpriced"] else ""))
            for why in j["whys"][:10]:
                lines.append(f"    not told: {why}")
            grand += j["dollars"]
    lines.append("")
    if by_mind:
        lines.append("By mind, API-equivalent: " + "; ".join(f"{k} {_mind_dollars(by_mind[k])}"
                                                             for k in sorted(by_mind, key=_mind_order)))
    lines.append(f"{MELCHIOR}: runs on the PC, so its work costs no Claude usage.")
    if outside is not None:
        lines.append(f"Outside the MAGI: practice ${outside:.2f}")
    lines.append(f"Night total, API-equivalent: ${grand:.2f}")
    return "\n".join(lines)


def main(argv):
    path = LOG
    if "--file" in argv:
        i = argv.index("--file")
        path = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    lines = load(path)
    if "--all" in argv:
        title = f"Everything in {path}"
        chosen = lines
    else:
        date = None
        for a in argv:
            try:
                date = dt.date.fromisoformat(a)
            except ValueError:
                pass
        date, chosen = night_lines(lines, date)
        title = (f"Night of {date} ({NIGHT_STARTS:02d}:00 to {NIGHT_STARTS:02d}:00), {path}" if date
                 else f"{path}: no lines yet")
    do = load(os.path.join(os.path.dirname(os.path.abspath(path)), "do.log"))
    if "--all" not in argv:
        do = [r for r in do if date is not None and night_of(r["t"]) == date]
    waits = load(os.path.join(os.path.dirname(os.path.abspath(path)), "waits.jsonl"))
    if "--all" not in argv:
        waits = [r for r in waits if date is not None and night_of(r["t"]) == date]
    print(render(summarize(chosen), title, do_summary(do), wait_summary(waits)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
