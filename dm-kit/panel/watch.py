"""DM Helper eyes: the pure parts of the table digest and the alert timing (2026-11-17).

The malus-narrator module's watch.js (on the table GM's Foundry client) posts small JSON
events to the bridge (POST /observe). The bridge keeps them per mode and, just before it
sends the DM a prompt, turns them into a short digest with the functions here. Events a
watch tagged (and a PC reaching 0 Wounds) become alerts, which may give the DM a turn of
its own; AlertScheduler decides when.

Nothing here knows Foundry, Claude or any campaign, so it can be unit-tested anywhere:
    python -m unittest test_watch      (in the panel folder)

Event fields (all optional except kind):
    kind   move | door | vital | condition | item | view | activeScene | presence | pause | chat | upkeep | hold
    t      seconds since the epoch (the browser's clock)
    by     user name of whoever made the change;  gm  true if a GM login made it
    mode   campaign | tutorial | all;  scene  scene name
    alerts [{id, name, note, what}]   watches this event tripped (set by watch.js)
  move      token, pc, hidden, from [x, y], to [x, y] (yards), dist, fromLabel, toLabel
  door      door (label), wallId, state, prev   (open | closed | locked)
  vital     actor, pc, field (wounds, fortune, ...), old, new
  condition actor, pc, name, added (bool)
  item      actor, pc, name, gained (bool)
  view      who, scene;  activeScene  scene;  presence  who, on;  pause  paused
  chat      author, text, screened?   (held table chat, made by the bridge; screened: the local
            model held a line the plain rule would have sent)
  travel    pc, actorId, map, at, from, miles, dir, fromW, toW, mpp, still [{who: [..], at}], apart, table, fight,
            offMap, asPlayer   (a PC's token dropped on a travel map, from travel.js, 2026-11-20: one line per PC,
            the last drop winning, miles and direction from where it stood before the first drop)
  upkeep    line   (a ready-made line from the DM Helper's day engine: an offstage clock step, a
            wage due; sent by upkeep.js through watch.js. Printed as given, ahead of the other
            lines, never dropped by the busy rule, exact duplicates printed once.)
  hold      id, done, line, until   (a hit held for its player, from fight.js through watch.js, #103: the newest
            event of an id is printed, as an upkeep line, only while it is not done and until has not passed)
  chat      machine, private: a card code made in a player's window and whispered to the GM (#103) prints as
            "Card, GM only: <speaker>: <text>"
"""
import json
import math
import os
import re
import time

DEFAULTS = {
    "alerts_on": True,          # the panel's "Alerts: on/off" switch
    "bundle_seconds": 3,        # events this close together make one alert
    "min_gap_seconds": 30,      # at most one alert turn per this long, per mode
    "quiet_minutes": 5,         # the quiet-table nudge; 0 = off
    "zero_wounds_alert": True,  # a PC dropping to 0 Wounds is an alert
    "digest_max_lines": 12,
    "hold_table_chat": True,    # table chat that isn't for the DM waits for the next digest
    "stale_alert_minutes": 10,  # an alert older than this never gets a turn of its own (it still rides along)
    "debug_log_prompts": False,  # write each composed prompt with a DM Helper block to logs/prompts.log
    "npc_cards": True,          # hand the DM the NPC cards (npcs\*.md) of NPCs a prompt names (npc_cards.py)
    "early_beat": True,         # a reply that goes on to use tools shows its story beat first (bridge.py _reader)
    "dark_voice": True,         # Corruption whispers: code tells the DM when something may whisper to a PC (dark_voice.py)
    "guide_parts": True,        # bring the guide's look-ups on the prompt at their moment (pages.py, #89); the list still works
    "speech": True,             # hand the DM how each people and trade talks (speech.py, #206)
}

HEADER = "[Table since your last reply, from the DM Helper. Facts, not typed by anyone.]"
ALERT_HEADER = "[DM Helper alert. Nobody typed this.]"
ALERT_RIDING_HEADER = "[DM Helper alert, held until now. Nobody typed this.]"
QUIET_TAIL = "If nothing here is worth saying to the table, reply with only: > (quiet)"
QUIET_NUDGE = ("[DM Helper: quiet table. Nobody typed this.]\n"
               "Nobody has typed or moved for {minutes} minutes. If it would help, stir the scene "
               "(your \"Think ahead and keep it lively\" rules: one small push, never acting for a PC).")
# What code knows of a silence without asking anybody (#142): these nudges want a line to the table, so no QUIET_TAIL
FIGHT_NUDGE_PC = ("[DM Helper: quiet table. Nobody typed this.]\n"
                  "The fight has stood on {who}'s turn for {minutes} minutes and nobody has typed or moved. Ask {who} by name now, in "
                  "one or two lines: it is their turn, what stands before them, what do they do. \"done\" or End my turn on the "
                  "banner passes it. Never act for {who}, and never pass the turn for them; only when their player is logged out "
                  "does \"> Combat: next\" move on.")
FIGHT_NUDGE_NPC = ("[DM Helper: quiet table. Nobody typed this.]\n"
                   "The fight has stood on {who}'s turn for {minutes} minutes. That turn is yours: play it now (its lines, then "
                   "\"> Combat: next\"), or write only \"> Combat: next\" when {who} has acted.")
WAITING_NUDGE = ("[DM Helper: quiet table. Nobody typed this.]\n"
                 "Nobody has typed or moved for {minutes} minutes, and your question has had no answer: \"{asked}\" Put it again now, "
                 "shorter and to one player by name, or offer a simple way on. Never answer it for them.")
STOPPED_NUDGE = ("[DM Helper: quiet table. Nobody typed this.]\n"
                 "A player asked to stop or pause {since} minutes ago, and you have played no fight line since. Play nothing on, and call nobody to "
                 "a turn: a fight still on waits on the tracker for next time. If the table has stopped and something of "
                 "guide/session/closing.md is still owed (the questions to each player, the XP lines, the log), do that now. If they play "
                 "on after all, one small push is yours as usual. Otherwise reply with only: > (quiet)")
UNANSWERED_MINUTES = 10     # a question of the DM's without an answer for this long is put again, whatever the table hand thinks
QUIET_LOOKS = 12            # looks at one silence, quiet_minutes apart: after that the table has gone


def minutes(seconds):
    return max(1, int(round(float(seconds) / 60)))



FIELD_NAMES = {"wounds": "Wounds", "fortune": "Fortune", "fate": "Fate", "resolve": "Resolve",
               "resilience": "Resilience", "corruption": "Corruption", "advantage": "Advantage",
               "sin": "Sin"}
DOOR_VERB = {("closed", "open"): "opened", ("locked", "open"): "opened", ("open", "closed"): "closed",
             ("locked", "closed"): "unlocked", ("open", "locked"): "locked", ("closed", "locked"): "locked"}


# ---------- config ----------
def load_config(path):
    """Read watch-config.json, creating it with the defaults if it's missing. Unknown or broken
    values fall back to the defaults, so a bad edit never stops the bridge."""
    cfg = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            data = json.load(f)
        if isinstance(data, dict):
            for k, v in data.items():
                if k in DEFAULTS and (type(v) is type(DEFAULTS[k]) or
                                      (isinstance(DEFAULTS[k], (int, float)) and isinstance(v, (int, float))
                                       and not isinstance(v, bool))):
                    cfg[k] = v
    except FileNotFoundError:
        save_config(path, cfg)
    except Exception:
        pass
    return cfg


def save_config(path, cfg):
    data = {k: cfg.get(k, v) for k, v in DEFAULTS.items()}
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=1)
    os.replace(tmp, path)


# ---------- table chat (D6) ----------
CHAT_FOR_DM = re.compile(r"\?|\b(dm|gm|claude|tutor)\b", re.I)
NAMES_DM = re.compile(r"\b(dm|gm|claude|tutor)\b", re.I)    # a line that names the DM always goes


def chat_for_dm(text):
    """The chat screen: True if a table-chat line goes to the DM at once (a question, or it names
    the DM), False if it can wait for the next digest. The fallback when the local model's chat
    screen is off or slow (bridge.py DM.screen)."""
    return bool(CHAT_FOR_DM.search(text or ""))


# ---------- replies ----------
QUIET_REPLY = re.compile(r"^\s*(?:>\s*)?\(\s*quiet\s*\)\s*\.?\s*$|^\s*>\s*quiet\s*\.?\s*$", re.I)


def is_quiet_reply(text):
    """A DM reply that is only "> (quiet)": nothing to say, so nothing is shown or spoken."""
    return bool(QUIET_REPLY.match(str(text or "").replace("`", "")))


# ---------- the table's state: > Table: huddle | break | play (2026-11-18) ----------
TABLE_LINE = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*Table[ \t]*:[ \t]*\**[ \t]*(huddle|break|play)\b[^\n]*$\n?", re.I | re.M)
TABLE_BACK = {"huddle": "[The table is back from the huddle.]", "break": "[The table is back from the break.]"}


def take_table_lines(text):
    """Cut "> Table: huddle|break|play" lines out of a DM reply. Returns (text, last state or None)."""
    found = TABLE_LINE.findall(text or "")
    if not found:
        return text, None
    rest = re.sub(r"\n{3,}", "\n\n", TABLE_LINE.sub("", text)).strip()
    return rest, found[-1].lower()


def open_whisper(text):
    """True while a [whisper ...] block in text has no [/whisper] yet."""
    t = (text or "").lower()
    return len(re.findall(r"\[whisper\b", t)) > t.count("[/whisper]")


# ---------- whose change is it? ----------
def keep_event(ev, spans, now=None, grace=2.0):
    """Player-login events are always kept. A GM-login event is dropped if it happened while this
    mode's DM was busy or within `grace` seconds after a turn ended: that's the DM's own tool call.
    spans: [(start, end_or_None), ...] of DM turns, end None while the turn is still running."""
    if ev.get("kind") in ("upkeep", "hold"):
        return True                  # the DM Helper's own bookkeeping, whoever moved the clock
    if (ev.get("by") or "") == "Claude":
        return False
    if not ev.get("gm"):
        return True
    now = time.time() if now is None else now
    t = ev.get("t")
    if not isinstance(t, (int, float)) or abs(t - now) > 30:
        t = now                      # a missing or skewed clock: judge by when it arrived
    for start, end in spans:
        if start - 0.25 <= t <= (now if end is None else end) + grace:
            return False
    return True


# ---------- digest ----------
def who_name(name):
    """'Dustin (Player)' -> 'Dustin'."""
    return re.sub(r"\s*\(player\)\s*$", "", str(name or "someone"), flags=re.I).strip() or "someone"


def _yd(v):
    v = round(float(v or 0), 1)
    return str(int(v)) if v == int(v) else str(v)


def _q(label):
    return str(label or "?")


UPKEEP = -1      # priority of the DM Helper's upkeep lines: kept first, printed first


def coalesce(events, now=None):
    """Net the events out into digest lines: [(priority, first_t, line)]. Lower priority = more
    important, kept first when there are too many. now: for a held hit's time (default the clock)."""
    now = time.time() if now is None else now
    events = [e for e in events if isinstance(e, dict) and e.get("kind")]
    # an NPC's routine walking (routines.js, NPC movement Build 2) is no news: a watch it trips still alerts
    events = [e for e in events if not (e.get("routine") and e["kind"] in ("move", "door"))]
    scenes = {e.get("scene") for e in events if e.get("kind") in ("move", "door") and e.get("scene")}
    many_scenes = len(scenes) > 1
    on = lambda e: f" on \"{e['scene']}\"" if many_scenes and e.get("scene") else ""
    groups, order = {}, []

    def group(key, e):
        if key not in groups:
            groups[key] = []
            order.append(key)
        groups[key].append(e)

    for e in events:
        k = e["kind"]
        if k == "move":
            group(("move", e.get("scene"), e.get("tokenId") or e.get("token")), e)
        elif k == "door":
            group(("door", e.get("scene"), e.get("wallId") or e.get("door")), e)
        elif k == "vital":
            group(("vital", e.get("actorId") or e.get("actor")), e)
        elif k == "condition":
            group(("condition", e.get("actorId") or e.get("actor")), e)
        elif k == "item":
            group(("item", e.get("actorId") or e.get("actor")), e)
        elif k == "view":
            group(("view", e.get("who")), e)
        elif k == "activeScene":
            group(("activeScene",), e)
        elif k == "presence":
            group(("presence", e.get("who")), e)
        elif k == "pause":
            group(("pause",), e)
        elif k == "chat":
            group(("chat", id(e)), e)
        elif k == "help":                        # a line the gatekeeper kept from the DM, and what a helper did
            group(("help", id(e)), e)
        elif k == "upkeep":
            group(("upkeep", re.sub(r"\s+", " ", str(e.get("line") or "")).strip()), e)
        elif k == "hold":
            group(("hold", str(e.get("id") or "")), e)
        elif k == "travel":
            group(("travel", e.get("actorId") or e.get("pc")), e)

    out = []
    for key in order:
        es = groups[key]
        k, first, last = key[0], es[0], es[-1]
        t0 = first.get("t") or 0
        if k == "move":
            fx, fy = (first.get("from") or [0, 0])[:2]
            tx, ty = (last.get("to") or [0, 0])[:2]
            net = math.hypot(tx - fx, ty - fy)
            if net < 1:
                continue
            total = sum(float(e.get("dist") or 0) for e in es) or net
            name = last.get("token") or "a token"
            gm = last.get("gm")
            who = who_name(last.get("by"))
            path = f"{_q(first.get('fromLabel'))} -> {_q(last.get('toLabel'))}"
            hid = " (hidden token)" if last.get("hidden") else ""
            if last.get("pc") and not gm:
                line = f"{name} ({who}) walked {_yd(total)} yd{on(last)}: {path}."
            elif gm:
                line = f"The GM ({who}) moved {name}{hid} {_yd(total)} yd{on(last)}: {path}."
            else:
                line = f"{who} moved {name}{hid} {_yd(total)} yd{on(last)}: {path}."
            out.append((4 if last.get("pc") else 7, t0, line))
        elif k == "door":
            start, end = first.get("prev") or "closed", last.get("state") or "?"
            whos = ", ".join(dict.fromkeys(who_name(e.get("by")) for e in es))
            gm = " (GM)" if all(e.get("gm") for e in es) else ""
            label = f"Door \"{last.get('door') or '?'}\"{on(last)}"
            if end == start:
                mid = {e.get("state") for e in es} - {start}
                if not mid:
                    continue
                verb = DOOR_VERB.get((start, next(iter(sorted(mid)))), "changed")
                again = {"opened": "closed again", "unlocked": "locked again", "locked": "unlocked again",
                         "closed": "opened again"}.get(verb, "set back")
                out.append((2, t0, f"{label}: {verb} and {again} by {whos}{gm}."))
            else:
                verb = DOOR_VERB.get((start, end), f"now {end}")
                out.append((2, t0, f"{label}: {verb} by {whos}{gm}."))
        elif k == "vital":
            fields = {}
            for e in es:
                f = e.get("field")
                if f not in fields:
                    fields[f] = [e.get("old"), e.get("new")]
                else:
                    fields[f][1] = e.get("new")
            bits = [f"{FIELD_NAMES.get(f, str(f).title())} {o} -> {n}" for f, (o, n) in fields.items() if o != n]
            if not bits:
                continue
            gm = " (set by the GM)" if all(e.get("gm") for e in es) else ""
            out.append((0, t0, f"{last.get('actor') or '?'}: {', '.join(bits)}{gm}."))
        elif k in ("condition", "item"):
            net = {}
            for e in es:
                n = e.get("name") or "?"
                up = e.get("added") if k == "condition" else e.get("gained")
                net[n] = net.get(n, 0) + (1 if up else -1)
            got = [n for n, v in net.items() if v > 0]
            lost = [n for n, v in net.items() if v < 0]
            if not got and not lost:
                continue
            actor = last.get("actor") or "?"
            if k == "condition":
                parts = ([f"is now {', '.join(got)}"] if got else []) + ([f"no longer {', '.join(lost)}"] if lost else [])
                out.append((1, t0, f"{actor} {'; '.join(parts)}."))
            else:
                parts = ([f"gained {', '.join(got)}"] if got else []) + ([f"lost {', '.join(lost)}"] if lost else [])
                out.append((3, t0, f"{actor} {'; '.join(parts)}."))
        elif k == "view":
            out.append((6, t0, f"{who_name(last.get('who'))} is now looking at scene \"{last.get('scene') or '?'}\"."))
        elif k == "activeScene":
            out.append((6, t0, f"The active scene is now \"{last.get('scene') or '?'}\" (switched by {who_name(last.get('by'))})."))
        elif k == "presence":
            who = who_name(last.get("who"))
            ons = [bool(e.get("on")) for e in es]
            if len(ons) > 1 and ons[-1] == (not ons[0]):       # back as it was before the first one
                line = f"{who} {'logged in and out again' if ons[0] else 'logged out and back in'}."
            else:
                line = f"{who} {'logged in' if ons[-1] else 'logged out'}."
            out.append((6, t0, line))
        elif k == "pause":
            ps = [bool(e.get("paused")) for e in es]
            if len(ps) > 1 and ps[-1] == (not ps[0]):
                continue                         # paused and unpaused again: nothing to say
            out.append((6, t0, f"The game is now {'paused' if ps[-1] else 'unpaused'}."))
        elif k == "upkeep":
            if key[1] and not last.get("urgent"):    # an urgent line is the alert itself: not said twice
                out.append((UPKEEP, t0, key[1]))
        elif k == "hold":                        # a hit held for its player: said while it still waits (#103)
            line = re.sub(r"\s+", " ", str(last.get("line") or "")).strip()
            until = last.get("until")
            up = isinstance(until, (int, float)) and until <= now
            if line and not last.get("done") and not up:
                out.append((UPKEEP, last.get("t") or t0, line))
        elif k == "travel":
            out.append((4, t0, travel_line(first, last)))
        elif k == "help":
            line = re.sub(r"\s+", " ", str(first.get("line") or "")).strip()
            if line:
                out.append((5, t0, line if len(line) <= 220 else line[:220] + "..."))
        elif k == "chat":
            text = re.sub(r"\s+", " ", str(first.get("text") or "")).strip()
            if text:
                text = text if len(text) <= 200 else text[:200] + "..."
                if first.get("machine") and first.get("private"):   # a card code made, whispered to the GM (#103)
                    out.append((5, t0, f"Card, GM only: {str(first.get('author') or 'the game').strip()}: {text}"))
                    continue
                if first.get("machine"):         # a post no person typed (a module's weather, a result card)
                    out.append((5, t0, f"Table: {str(first.get('author') or 'the game').strip()}: {text}"))
                    continue
                mark = " (held: read as player-to-player)" if first.get("screened") else ""
                out.append((5, t0, f"Table chat: {who_name(first.get('author'))}: {text}{mark}"))
    return out


DIRS = ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"]


def _compass(a, b):
    ang = (math.degrees(math.atan2(-(b[1] - a[1]), b[0] - a[0])) + 360) % 360
    return DIRS[int(math.floor(ang / 45 + 0.5)) % 8]


def _miles(m):
    if m is None:
        return None
    if m < 1:
        return "under a mile"
    r = int(math.floor(m + 0.5))
    return f"about {r} mile{'' if r == 1 else 's'}"


def _still(at):
    at = str(at or "?")
    return f"still {at}" if re.match(r"^(about|under|some way|open country)", at) else f"still at {at}"


def _yards(m):
    if m is None:
        return None
    y = m * 1760
    if y < 15:
        return "a few yards"
    if y >= 1760:
        return _miles(m)
    return f"about {int(round(y / 10.0)) * 10} yards"


def travel_line(first, last):
    """One PC's drops on a travel map since the last digest, as one line: the last drop wins, and the distance and
    direction run from where the token stood before the first one. A drop on a book town's map (town: true) is a walk
    inside the town: yards when the map has a scale, no road; its points are that map's own, so a run of drops is
    measured only from the first drop on that same town map."""
    town = bool(last.get("town"))
    if bool(first.get("town")) != town or (town and first.get("map") != last.get("map")):
        first = last
    pc = last.get("pc") or last.get("token") or "?"
    who = who_name(last.get("by"))
    gm = last.get("gm") and not last.get("asPlayer")
    on = f"on \"{last.get('map') or last.get('scene') or '?'}\""
    at = str(last.get("at") or "somewhere").strip()
    head = f"The GM ({who}) dragged {pc}'s token {on} {at}" if gm else f"{pc} ({who}) dropped their token {on} {at}"
    a, b, mpp = first.get("fromW"), last.get("toW"), last.get("mpp")
    if isinstance(a, list) and isinstance(b, list) and len(a) == 2 and len(b) == 2:
        miles = math.hypot(b[0] - a[0], b[1] - a[1]) * mpp if isinstance(mpp, (int, float)) else None
        d = _compass(a, b) if (a[0], a[1]) != (b[0], b[1]) else None
        far = (_yards(miles) if town else _miles(miles)) or "some way"
        line = head + (f", {far} {d} of where it stood ({first.get('from') or '?'})." if d else f", back where it stood ({first.get('from') or '?'}).")
    elif first.get("from"):
        line = head + f", from {first.get('from')}."
    else:
        line = head + " (its first place on the travel maps)."
    if town:
        line += " That is inside the town: no road to play."
    if last.get("offMap"):
        line += " That is off the edge of that map: it shows on a wider one."
    still = last.get("still") or []
    if still:
        if len(still) == 1:
            names = still[0].get("who") or []
            lead = "The others' tokens are" if len(names) > 1 else f"{names[0] if names else 'The other'}'s token is"
            line += f" {lead} {_still(still[0].get('at'))}."
        else:
            line += " " + "; ".join(f"{' and '.join(g.get('who') or ['?'])} {_still(g.get('at'))}" for g in still) + "."
    if last.get("apart"):
        line += " That is far from the others: ask before playing a split."
    if last.get("table"):
        line += f" The table is on \"{last['table']}\"."
    if last.get("fight"):
        line += " A fight is running."
    return line


FACT_PRIORITIES = (0, 1, 3)     # Wounds and other vitals, conditions, items


def fact_lines(events):
    """The digest's vital, condition and item lines for these events (the scribe's [table] lines)."""
    return [l for p, _, l in coalesce(events) if p in FACT_PRIORITIES]


def render_digest(events, max_lines=12):
    """The digest block, or "" when nothing worth saying happened."""
    lines = coalesce(events)
    if not lines:
        return ""
    # upkeep lines (clock steps, wages) are always kept and come first, in the order they came;
    # the cap applies to the rest, which keep their importance order and are shown by time
    ups = [i for i in range(len(lines)) if lines[i][0] == UPKEEP]
    rest = [i for i in range(len(lines)) if lines[i][0] != UPKEEP]
    keep = sorted(rest, key=lambda i: (lines[i][0], lines[i][1]))[:max(1, int(max_lines) - len(ups))]
    shown = [lines[i] for i in sorted(ups + keep, key=lambda i: (lines[i][0] != UPKEEP, lines[i][1], i))]
    body = "\n".join(f"- {l[2]}" for l in shown)
    extra = len(lines) - len(shown)
    if extra > 0:
        body += f"\n(+{extra} smaller change{'s' if extra > 1 else ''}; call status)"
    return HEADER + "\n" + body


# ---------- alerts ----------
def alert_items(events, zero_wounds=True):
    """One record per alert in these (already kept) events: {line, kind: "watch" | "zero", name, what, note, mine, pc}.
    pc: the PC whose doing tripped it, when the event says (a PC's token moved, a PC's sheet changed). The roll desk
    (Build 2) reads them; the DM gets the lines."""
    out = []
    for e in events:
        if not isinstance(e, dict):
            continue
        pc = (e.get("token") or e.get("actor")) if e.get("pc") else None
        tags = e.get("alerts") or ([e["alert"]] if isinstance(e.get("alert"), dict) else [])
        for a in tags:
            if not isinstance(a, dict):
                continue
            name = a.get("name") or a.get("id") or "?"
            line = f"Watch \"{name}\" tripped: {str(a.get('what') or 'it happened').rstrip('.')}."
            if a.get("note"):
                line += f" Your note: {a['note']}"
            out.append({"line": line, "kind": "watch", "id": a.get("id"), "name": name, "what": a.get("what") or "",
                        "note": a.get("note") or "", "mine": a.get("mine") is True, "pc": pc})
        if (zero_wounds and e.get("kind") == "vital" and e.get("field") == "wounds" and e.get("pc")
                and isinstance(e.get("old"), (int, float)) and isinstance(e.get("new"), (int, float))
                and e["old"] > 0 >= e["new"]):
            out.append({"line": f"{e.get('actor') or 'A PC'} is down to 0 Wounds (was {e['old']}).", "kind": "zero",
                        "pc": pc})
        # a ready-made line the DM must have at once (watch.js tell: a PC falling to Chaos, #82): the DM's own, never the desk's
        if e.get("kind") == "upkeep" and e.get("urgent") and str(e.get("line") or "").strip():
            out.append({"line": re.sub(r"\s+", " ", str(e["line"])).strip(), "kind": "urgent", "id": None,
                        "name": str(e.get("urgent")), "what": "", "note": "", "mine": True, "pc": None})
    return out


def alert_lines(events, zero_wounds=True):
    """Alert lines for these (already kept) events: watches they tripped, and PCs dropping to 0 Wounds."""
    return [a["line"] for a in alert_items(events, zero_wounds)]


def compose_alert_prompt(alerts, digest, riding=False):
    head = ALERT_RIDING_HEADER if riding else ALERT_HEADER
    parts = [head + "\n" + "\n".join(f"- {a}" for a in alerts)] if alerts else []
    if digest:
        parts.append(digest)
    return "\n".join(parts)


class AlertScheduler:
    """When to give one mode's DM an unprompted turn. All times are seconds; the bridge passes `now`.

    - Alerts within bundle_seconds of the first one go out together.
    - At most one alert turn per min_gap_seconds.
    - While the DM is busy or a message is queued, no turn is added: the alerts ride at the top of
      the next prompt. If no prompt has come min_gap_seconds after the DM went idle, they get
      their own turn after all (so an alert is never lost to a silent table).
    - Only while the session is live, the game unpaused, alerts on and the table's client posting.
    - The quiet nudge: once per silence, when nobody has typed or acted for quiet_minutes since the
      DM's last word. Armed only by player activity. A look that sends no nudge comes back quiet_minutes
      later (look_again, #142): a table once found thinking was never looked at again, 25 minutes long.
    """

    def __init__(self):
        self.pending = []           # [(t, line)] not yet given to the DM
        self.meta = {}              # line -> its alert_items record (the roll desk's watches, Build 2)
        self.first_at = None
        self.last_turn = -1e18      # when the last alert/quiet turn was sent
        self.hold_until = 0.0       # alerts that arrived while busy wait for a prompt until then
        self.arrived_busy = False
        self.quiet_armed = False
        self.last_activity = 0.0
        self.last_reply_end = 0.0
        self.looks = 0              # looks at this silence so far
        self.looked_at = 0.0        # when the last one was over
        self.silent_from = None     # when this silence began, kept from its first look on

    # --- inputs ---
    def add(self, lines, now, busy=False, items=None):
        if not lines:
            return
        for it in items or ():
            if isinstance(it, dict) and it.get("line"):
                self.meta[it["line"]] = it
        if not self.pending:
            self.first_at = now
        self.pending += [(now, l) for l in lines]
        if busy:
            self.arrived_busy = True

    def activity(self, now):
        """A player typed, rolled or acted."""
        self.last_activity = now
        self.quiet_armed = True
        self.looks, self.looked_at, self.silent_from = 0, 0.0, None

    def silence(self, now):
        """Seconds since anybody typed or acted, or since the DM's last word before the silence."""
        return now - (self.silent_from if self.silent_from is not None else max(self.last_activity, self.last_reply_end))

    def look_again(self, now):
        """The look sent no nudge: the next one comes quiet_minutes from now."""
        if self.quiet_armed or self.looks >= QUIET_LOOKS:   # armed: somebody has acted meanwhile
            return
        self.quiet_armed, self.looked_at = True, now

    def turn_ended(self, now, cfg):
        self.last_reply_end = now
        if self.arrived_busy and self.pending:
            self.hold_until = now + cfg["min_gap_seconds"]
        self.arrived_busy = False

    def take(self):
        """Hand every pending alert to the prompt being sent now."""
        lines = [l for _, l in self.pending]
        self.pending, self.first_at, self.arrived_busy, self.hold_until = [], None, False, 0.0
        self.meta = {}
        return lines

    def peek(self):
        """[(line, its record or None)] of the pending alerts, left pending."""
        return [(l, self.meta.get(l)) for _, l in self.pending]

    # --- decision ---
    def decide(self, now, cfg, idle, live, paused, table_alive, table_state="play", alerts=True):
        """None, "alert" or "quiet": whether the bridge should queue an unprompted turn now.
        In a huddle or a break (table_state) alerts still fire but the quiet nudge does not. alerts=False: they wait
        for somebody else (the fight desk has the fight), and hold no nudge back."""
        if not idle or self.arrived_busy:
            return None
        if not (live and not paused and cfg["alerts_on"] and table_alive):
            return None
        if now < self.last_turn + cfg["min_gap_seconds"]:
            return None
        fresh = [t for t, _ in self.pending if alerts and now - t <= cfg["stale_alert_minutes"] * 60]
        if fresh:                           # (stale ones get no turn of their own; they ride along later)
            if now >= max(min(fresh) + cfg["bundle_seconds"], self.hold_until):
                return "alert"
            return None
        q = cfg["quiet_minutes"]
        if q and q > 0 and self.quiet_armed and table_state == "play":
            if now - max(self.last_activity, self.last_reply_end, self.looked_at) >= q * 60:
                return "quiet"
        return None

    def fired(self, kind, now):
        self.last_turn = now
        if kind == "quiet":
            if self.silent_from is None:
                self.silent_from = max(self.last_activity, self.last_reply_end)
            self.quiet_armed = False
            self.looks += 1
