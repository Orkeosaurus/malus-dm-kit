"""The guided tutorial's run record, its line on the sandbox DM's prompt, and its report (issue #101 Build 1,
brief project-files/briefs/tutorial-adventure.md in the repo).

Pure: the record is a dict the bridge keeps in panel\\tutorial-run.json, the lessons and beats are
sandbox\\tutorial\\tutorial.json (passed in as T), and every time is passed in as seconds. Lesson and beat ids
are generic ("talk", "cellar"): nothing here names the story, so the report can be read by anyone.

The record:
  started   when the run started (s)          host       the login in the Gamemaster window
  claims    {login: character}                beats      [{id, at}] in the order the DM marked them
  taught    {lesson: {login or "*": {at, turn}}}          seen  {lesson: {login or "*": {at, turn}}}
  deaths    [{user, actor, at}]               turns      the sandbox DM's turns since the start
"""

TABLE = "*"           # a lesson told to the whole table (per: "table"), or a per-player one told to everyone at once


def new_run(T, now, host=None, claims=None):
    return {"started": now, "host": host, "claims": dict(claims or {}), "played": sorted(claims or {}), "beats": [], "taught": {}, "seen": {},
            "deaths": [], "turns": 0}


def reset(run, T, now, claims=True):
    """The run back at its start: claims kept unless claims=False (Sandbox setup tutorial reset)."""
    return new_run(T, now, host=run.get("host"), claims=run.get("claims") if claims else None)


def players(run):
    return sorted(run.get("claims") or {})


def claim(run, user, actor):
    """One character per login, one login per character. Returns (ok, why)."""
    for u, a in (run.get("claims") or {}).items():
        if a == actor and u != user:
            return False, f"{actor} is already {u}'s"
    run.setdefault("claims", {})[user] = actor
    if user not in run.setdefault("played", []):
        run["played"].append(user)
    return True, f"{user} plays {actor}"


def release(run, user):
    return (run.get("claims") or {}).pop(user, None)


def death(run, user, now):
    """A claimed character died: recorded, and the login is free to pick again."""
    actor = release(run, user)
    run.setdefault("deaths", []).append({"user": user, "actor": actor, "at": now})
    return actor


def turn(run):
    run["turns"] = int(run.get("turns") or 0) + 1
    return run["turns"]


def _lesson(T, lid):
    return next((l for l in T.get("lessons") or [] if l.get("id") == lid), None)


def _beat_ids(T):
    return [b["id"] for b in T.get("beats") or []]


def current_beat(run, T):
    marked = run.get("beats") or []
    return marked[-1]["id"] if marked else (_beat_ids(T) or [None])[0]


def mark_beat(run, T, bid, now):
    if bid not in _beat_ids(T):
        return False, f'no beat "{bid}" (beats: {", ".join(_beat_ids(T))})'
    if current_beat(run, T) == bid and run.get("beats"):
        return True, f"beat {bid} already marked"
    run.setdefault("beats", []).append({"id": bid, "at": now})
    return True, f"beat {bid} started"


def _mark(run, T, key, lid, who, now):
    les = _lesson(T, lid)
    if not les:
        return False, f'no lesson "{lid}"'
    who = TABLE if (not who or les.get("per") != "player") else who
    got = run.setdefault(key, {}).setdefault(lid, {})
    if who not in got:
        got[who] = {"at": now, "turn": int(run.get("turns") or 0)}
    return True, f"{lid}: {'the table' if who == TABLE else who}"


def mark_lesson(run, T, lid, who, now):
    """The DM's mark that it explained a lesson (a `> Do: Sandbox setup tutorial {"op": "lesson"}` line)."""
    return _mark(run, T, "taught", lid, who, now)


def mark_seen(run, T, lid, who, now):
    """Code saw a lesson's signal for that login (Build 2 wires the signals; the op is here from Build 1)."""
    return _mark(run, T, "seen", lid, who, now)


def _audience(run, les, ever=False):
    if les.get("track") == "host":
        return [run["host"]] if run.get("host") else []
    return sorted(run.get("played") or []) if ever else players(run)


def _still_to(run, les, ever=False):
    """The logins a lesson is still owed to ([] when done); a table lesson owes the whole audience or nobody.
    ever: everyone who played in this run (the report), not only who holds a character now (the prompt)."""
    got = (run.get("taught") or {}).get(les["id"]) or {}
    aud = _audience(run, les, ever)
    if TABLE in got:
        return []
    if les.get("per") != "player":
        return aud
    return [u for u in aud if u not in got]


def untaught(run, T, track="player", beat=None):
    """[(lesson id, [logins still owed])] for the lessons due by the current beat (or `beat`), in tutorial.json's order."""
    ids = _beat_ids(T)
    at = beat or current_beat(run, T)
    upto = ids.index(at) if at in ids else len(ids) - 1
    out = []
    for les in T.get("lessons") or []:
        if les.get("track", "player") != track:
            continue
        if les.get("beat") in ids and ids.index(les["beat"]) > upto:
            continue
        owed = _still_to(run, les)
        if owed:
            out.append((les["id"], owed))
    return out


def _planned_end(T, bid):
    total = 0
    for b in T.get("beats") or []:
        total += int(b.get("minutes") or 0)
        if b["id"] == bid:
            return total
    return total


def prompt_line(run, T, now):
    """The one line the sandbox DM's prompt carries while a tutorial runs."""
    ids = _beat_ids(T)
    bid = current_beat(run, T)
    played = int((now - run.get("started", now)) // 60)
    due = _planned_end(T, bid)
    if played > due:
        ahead = (T.get("beats") or [])[ids.index(bid) + 1:] if bid in ids else []
        keep = ", ".join(b["id"] for b in ahead if b.get("cut") is False)
        pace = (f"{played - due} minutes behind (this beat was planned to end at {due}): play the next beats in their "
                f"short form" + (f", but never cut {keep}" if keep else ""))
    else:
        pace = f"on plan (this beat ends at {due} of {T.get('plan')})"
    told = []
    for lid, owed in untaught(run, T):
        les = _lesson(T, lid)
        told.append(f"{lid} (" + ("the table" if les.get("per") != "player" else ", ".join(owed)) + ")")
    host = [lid for lid, _ in untaught(run, T, track="host")]
    parts = [f"[Tutorial running: read sandbox/tutorial/TUTORIAL.md and story/outline.md first, then only this beat's "
             f"notes. Now: beat {bid} ({ids.index(bid) + 1 if bid in ids else '?'} of {len(ids)}), "
             f"{played} real minutes played, {pace}.",
             "Not yet taught: " + ("; ".join(told) if told else "none due") + "."]
    if host and run.get("host"):
        parts.append(f"Host only ({run['host']}): " + ", ".join(host) + ".")
    return " ".join(parts) + "]"


def report(run, T, now):
    """For each lesson who saw its signal, who was told and how many turns later, and what never came up; real time
    per beat; deaths. JSON-ready, no story names."""
    start = run.get("started", now)
    lessons, must = [], []
    for les in T.get("lessons") or []:
        seen = (run.get("seen") or {}).get(les["id"]) or {}
        taught = (run.get("taught") or {}).get(les["id"]) or {}
        rows = []
        for who, t in taught.items():
            first = seen.get(who) or seen.get(TABLE)
            rows.append({"who": "the table" if who == TABLE else who,
                         "turns_later": (t["turn"] - first["turn"]) if first else None})
        owed = _still_to(run, les, ever=True)
        lessons.append({"id": les["id"], "track": les.get("track", "player"), "per": les.get("per"),
                        "must": bool(les.get("must")), "seen": sorted("the table" if w == TABLE else w for w in seen),
                        "taught": rows, "not_taught": owed, "never_came_up": not seen and not taught})
        if les.get("must") and owed:
            must.append(les["id"])
    marked = run.get("beats") or []
    beats = []
    for b in T.get("beats") or []:
        i = next((k for k, m in enumerate(marked) if m["id"] == b["id"]), None)
        if i is None:
            mins = None
        else:
            end = marked[i + 1]["at"] if i + 1 < len(marked) else now
            mins = int((end - marked[i]["at"]) // 60)
        beats.append({"id": b["id"], "planned": b.get("minutes"), "minutes": mins})
    deaths = [{"user": d["user"], "actor": d["actor"], "minute": int((d["at"] - start) // 60)}
              for d in run.get("deaths") or []]
    return {"minutes": int((now - start) // 60), "plan": T.get("plan"), "claims": dict(run.get("claims") or {}),
            "turns": int(run.get("turns") or 0), "lessons": lessons, "beats": beats, "deaths": deaths,
            "must_untaught": must}


def report_text(rep):
    """The report in a few plain lines (the macro's answer; Build 2 makes it a journal page)."""
    out = [f"Tutorial report: {rep['minutes']} real minutes of {rep['plan']} planned, {rep['turns']} DM turns."]
    out.append("Beats: " + "; ".join(f"{b['id']} {b['minutes'] if b['minutes'] is not None else '-'}/{b['planned']} min"
                                     for b in rep["beats"]))
    for l in rep["lessons"]:
        if l["never_came_up"]:
            state = "never came up"
        else:
            def when(n):
                return "" if n is None else " (before the signal)" if n < 0 else f" ({n} turns after the signal)"
            told = ", ".join(t["who"] + when(t["turns_later"]) for t in l["taught"]) or "nobody"
            state = f"told to {told}" + (f"; not to {', '.join(l['not_taught'])}" if l["not_taught"] else "")
            if l["seen"]:
                state += f"; signal seen by {', '.join(l['seen'])}"
        out.append(f"- {l['id']}{' (host)' if l['track'] == 'host' else ''}: {state}")
    if rep["deaths"]:
        out.append("Deaths: " + "; ".join(f"{d['actor']} ({d['user']}) at minute {d['minute']}" for d in rep["deaths"]))
    if rep["must_untaught"]:
        out.append("Must lessons not fully taught: " + ", ".join(rep["must_untaught"]))
    return "\n".join(out)


def desk_line(run, T, template):
    """The fight desk's or the roll desk's one line while a tutorial runs (Build 2): the player lessons due and not yet
    explained, in the desk's own template ({lessons}); "" when none is owed."""
    told = []
    for lid, owed in untaught(run, T):
        les = _lesson(T, lid)
        told.append(f"{lid}: {les.get('teaches', lid)} (" + ("the table" if les.get("per") != "player" else ", ".join(owed)) + ")")
    return template.format(lessons="; ".join(told)) if told else ""


def _h(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def report_html(rep, title="Tutorial report"):
    """The report as a journal page for the host (Journal > Sandbox): the same facts as report_text, no story names."""
    out = [f"<h2>{_h(title)}</h2>",
           f"<p>{rep['minutes']} real minutes of {rep['plan']} planned; {rep['turns']} DM turns.</p>"]
    if rep.get("claims"):
        out.append("<p>Who played whom: " + _h(", ".join(f"{u}: {a}" for u, a in sorted(rep["claims"].items()))) + "</p>")
    out.append("<h3>Beats</h3><table><tr><th>Beat</th><th>Minutes</th><th>Planned</th></tr>"
               + "".join(f"<tr><td>{_h(b['id'])}</td><td>{'-' if b['minutes'] is None else b['minutes']}</td>"
                         f"<td>{b['planned']}</td></tr>" for b in rep["beats"]) + "</table>")
    rows = []
    for l in rep["lessons"]:
        if l["never_came_up"]:
            told, state = "", "never came up"
        else:
            told = ", ".join(t["who"] + ("" if t["turns_later"] is None else f" ({t['turns_later']} turns after)")
                             for t in l["taught"]) or "nobody"
            state = ("not told to " + ", ".join(l["not_taught"])) if l["not_taught"] else "done"
        rows.append(f"<tr><td>{_h(l['id'])}{' (host)' if l['track'] == 'host' else ''}{' *' if l['must'] else ''}</td>"
                    f"<td>{_h(', '.join(l['seen']) or '-')}</td><td>{_h(told or '-')}</td><td>{_h(state)}</td></tr>")
    out.append("<h3>Lessons</h3><p>* a lesson the tutorial must teach. Seen: the tip showed (code saw its moment). "
               "Told: the DM explained it.</p><table><tr><th>Lesson</th><th>Seen by</th><th>Told to</th><th>State</th></tr>"
               + "".join(rows) + "</table>")
    if rep["deaths"]:
        out.append("<h3>Deaths</h3><p>" + _h("; ".join(f"{d['actor']} ({d['user']}) at minute {d['minute']}"
                                                         for d in rep["deaths"])) + "</p>")
    if rep["must_untaught"]:
        out.append("<p><b>Must lessons not fully taught:</b> " + _h(", ".join(rep["must_untaught"])) + "</p>")
    return "\n".join(out)
