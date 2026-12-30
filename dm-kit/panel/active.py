"""The active list (campaign memory, Build 2; brief project-files/briefs/campaign-memory.md; map #3, ticket #8,
Dustin's answers 3 and 9 of 2026-11-19).

What a session's first prompt carries in place of the lists of card names: the cards that are in play now, one line
each, built by code from the records and never kept by hand.

    1. the cards at the party's current place (the place card, what is there, the people usually found there)
    2. the cards the last three sessions' write-ups name
    3. the cards the open plot threads name
    then a count of the rest: any card still comes when it is named (the name hand-over is unchanged).

At most 60 lines and 3,000 characters (its share of the start-of-session reading, reading.SHARES): what does not fit
is counted with the rest, in that order, so a long campaign's list is as long as a short one's.

    build(npcs, world, here=None, log="", ...) -> {"block", "listed": [slugs], "rest": n}
    log_parts(log) -> (the newest three write-ups, the open plot threads)

npcs, world: {slug: card} as npc_cards.load and world_cards.load give them. Pure: no files, no Foundry; test_active.py.
"""
import re

import npc_cards as N
import reading as RD
import sessions as SS
import world_cards as WC

MAX_LINES = 60                                             # the whole block, its head and its last line counted
MAX_CHARS = dict(RD.SHARES)["active list"]
KEEP = SS.KEEP
HEADER = ("[Active cards, from the DM Helper: who and what is in play now, by your own records. Yours alone: never read "
          "out or shown. Read a card before you use it.]")
WHAT_CHARS, PLACE_CHARS = 36, 28
ENTRY = re.compile(SS.ENTRY.pattern, re.M)                # a session's head in the log, as sessions.py reads it


def _clip(s, n):
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    return s if len(s) <= n else s[: max(0, n - 3)].rstrip(" ,;:") + "..."


def log_parts(log, keep=KEEP):
    """(the newest `keep` write-ups of the log's "Session log", its "Open plot threads"), each as text. A log whose
    entries have no "### Session <N>" heads gives its whole Session log."""
    writeups, threads = "", ""
    for heading, text in RD.log_sections(log):
        h = heading.strip().lower()
        if h.startswith("session log"):
            starts = [m.start() for m in ENTRY.finditer(text)]
            if starts:
                nums = sorted(((int(m.group(1)), m.start()) for m in ENTRY.finditer(text)), reverse=True)[:keep]
                bounds = starts + [len(text)]
                writeups = "\n".join(text[a:bounds[starts.index(a) + 1]] for _, a in nums)
            else:
                writeups = text
        elif h.startswith("open plot threads"):
            threads = text
    return writeups, threads


def npc_line(c, rel):
    status = [] if c["status"].lower() in ("", "alive") else [c["status"]]
    if not c["met"]:
        status.append("not met" + (f", seen as {_clip(c['seen_as'], 24)}" if c.get("seen_as") else ""))
    parts = [_clip(c["role"], WHAT_CHARS), _clip(c["place"], PLACE_CHARS), ", ".join(status)]
    return f"- {c['name']}: " + "; ".join(p for p in parts if p) + f" [{rel}{c['slug']}.md]"


def world_line(c, rel):
    status = [c["status"]] if c["status"] else []
    if not c["known"]:
        status.append("the party doesn't know of it")
    parts = [_clip(c["about"], WHAT_CHARS), _clip(c["place"], PLACE_CHARS), ", ".join(status)]
    return f"- {c['name']} ({c['kind']}): " + "; ".join(p for p in parts if p) + f" [{rel}{c['slug']}.md]"


def build(npcs, world, here=None, log="", rel_npcs="npcs\\", rel_world="world\\", in_play=None,
          max_lines=MAX_LINES, max_chars=MAX_CHARS):
    npcs = {k: c for k, c in (npcs or {}).items() if not N.out_of_play(c, in_play)}
    world = dict(world or {})
    total = len(npcs) + len(world)
    if not total:
        return {"block": "", "listed": [], "rest": 0}
    writeups, threads = log_parts(log)
    groups, seen = [], set()

    def group(title, picks):
        fresh = []
        for kind, c in picks:
            key = (kind, c["slug"])
            if key not in seen:
                seen.add(key)
                fresh.append((kind, c))
        if fresh:
            groups.append((title, fresh))

    if here and here in world:
        at = [("world", world[here])]
        at += [("world", c) for c in sorted(world.values(), key=lambda c: c["name"].lower())
               if c["slug"] != here and (WC.place_of(c, world) == here       # what is there, a place inside it too
                                         or (c["kind"] == "place" and WC._is(world[here], c["place"])))]
        at += [("npc", npcs[s]) for s in WC.people(here, world, npcs)]
        group(f"Where the party is ({world[here]['name']}):", at)

    def named(text):
        hits = [(pos, "npc", c) for pos, c in _positions(text, npcs)] + [(pos, "world", c) for pos, c in _positions(text, world)]
        return [(k, c) for _, k, c in sorted(hits, key=lambda x: (x[0], x[2]["name"].lower()))]

    group("Named in the last three sessions:", named(writeups))
    group("Named in the open plot threads:", named(threads))
    out, listed, lines = [HEADER], [], 1
    size = len(HEADER) + 160                               # room kept for the last line
    full = False
    for title, picks in groups:
        if full:
            break
        head_done = False
        for kind, c in picks:
            line = npc_line(c, rel_npcs) if kind == "npc" else world_line(c, rel_world)
            cost = len(line) + 1 + (0 if head_done else len(title) + 1)
            if lines + 1 + (0 if head_done else 1) > max_lines - 1 or size + cost > max_chars:
                full = True
                break
            if not head_done:
                out.append(title)
                lines += 1
                head_done = True
            out.append(line)
            lines += 1
            size += cost
            listed.append(c["slug"])
    rest = total - len(listed)
    if not listed:
        out.append(f"No card is tied to where the party is, the last three sessions or the open threads. {total} card"
                   f"{'s' if total != 1 else ''} on file ({rel_npcs}, {rel_world}): any card comes when it is named.")
    elif rest:
        out.append(f"{rest} more card{'s' if rest != 1 else ''} on file ({rel_npcs}, {rel_world}), not listed: any card "
                   "comes when it is named; Grep by name or place for one you need sooner.")
    else:
        out.append("Every card on file is listed.")
    return {"block": "\n".join(out), "listed": listed, "rest": rest}


def _positions(text, cards):
    """[(where its name first stands in the text, card)] for the cards a text names, as npc_cards.match finds them."""
    out = []
    for c in N.match(text or "", cards):
        best = None
        for t in N._terms(c):
            m = N._pattern(t).search(text)
            if m and (best is None or m.start() < best):
                best = m.start()
        out.append((best or 0, c))
    return out
