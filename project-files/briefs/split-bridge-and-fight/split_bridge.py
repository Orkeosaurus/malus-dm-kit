"""Cuts dm-kit/panel/bridge.py into its parts, word for word (brief project-files/briefs/split-bridge-and-fight.md, Build 1).

Run from the clone's top folder (Python 3.12 or newer):
  python3 project-files/briefs/split-bridge-and-fight/split_bridge.py            says what goes where, writes nothing
  python3 project-files/briefs/split-bridge-and-fight/split_bridge.py --write    writes the parts and the new bridge.py
  python3 project-files/briefs/split-bridge-and-fight/same_code.py <old bridge.py>    proves they hold the old code

Every name that was a top-level name of bridge.py is written `B.<name>` in a part, its own ones too, and the `global`
lines go: a test that swaps `bridge.X`, and the bridge setting ENGINE in main(), reach every part. Nothing else changes.
A name no part claims stops it (UNASSIGNED): a build that landed since added it; give it a part in PARTS.
"""
import ast
import collections
import dis
import os
import sys
import textwrap
import types

PANEL = os.path.join("dm-kit", "panel")
WIDTH = 118
# part -> what it holds, its class of DM methods, the methods and the functions ("from..to" in the old file's order).
# Constants between moved functions go with the function below them.
PARTS = collections.OrderedDict([
    ("bridge_routes", ("Every address the panel, the players' windows and the PC tests ask: the web server's own part.", None,
                       "", "peer_gone Handler")),
    ("bridge_say", ("A line typed at the DM: in, held for the table (gather.py), sent on; who is at the table; the table hand's "
                     "state and Check Malus's health block.", "SayPart",
                    "say _extra..gather_status", "gather_hold last_reply_seconds..is_owner")),
    ("bridge_gate", ("The gatekeeper (gate.py): a typed line sorted before it reaches the DM, the table's chores.", "GatePart",
                     "gate_mode.._gate_log", "gate_system..gate_status gate_hold..gate_kill")),
    ("bridge_turns", ("The DM's turns, one at a time: a prompt out, its end waited for, quiet and together turns.", "TurnsPart",
                      "_worker.._end_quiet_turn", "")),
    ("bridge_prompt", ("What stands around the players' words in a prompt: night, scene, cards, papers, pages, Do lines.",
                       "PromptPart", "_roster_block _night.._meet_card _session_first.._fetch_state _compose.._nemesis_block", "")),
    ("bridge_reader", ("Claude Code itself: started, its stream read, the reply cut into beats and shown.", "ReaderPart",
                       "_start.._take_table", "unique_clip..shown_beats")),
    ("bridge_do", ("What a reply asks code to do: `> Do:` lines, XP awards (awards.py), notes and world cards (notes.py).",
                   "DoPart", "_take_do.._note_paths _take_notes.._fix_prompt", "_told_off..do_status")),
    ("bridge_refresh", ("A fresh conversation (refresh.py): its seams, the handover note, the start-up turn.", "RefreshPart",
                        "facts..mark_scene _scribe_block.._recover", "")),
    ("bridge_eyes", ("What happens in Foundry (watch.py): events, alerts, the quiet timer, the chat screen, the scribe's rounds.",
                     "EyesPart",
                     "observe..quiet_check _context..screen", "observe..scribe_loop scribe_model")),
    ("bridge_opening", ("The session's start: the ready check (ready.py), the opening (opening.py); the table on a break and back.",
                         "OpeningPart",
                        "ready_op.._ready_events _opening_dir..back_to_play", "")),
    ("bridge_fight", ("The fight desk (fight_desk.py): a fight told by its own short conversation.", "FightPart",
                      "desk_setting..desk_status", "fight_build..fight_hold")),
    ("bridge_blows", ("Routine blows told by code (blows.py).", "BlowsPart", "blow_switch..blow_view",
                      "blows_status..blows_hold")),
    ("bridge_rolls", ("The roll desk (roll_desk.py): a test's result told by the warm Haiku, or held for the DM.", "RollsPart",
                      "roll_cfg..roll_desk_on desk_jobs.._roll_said _roll_forget.._roll_failed",
                      "roll_system..roll_status roll_hold")),
    ("bridge_nudges", ("The roll desk's other two jobs: a quiet table, and a watch that goes off.", "NudgesPart",
                       "nudge_desk_on..watch_desk_on _quiet_reply.._watch_tell", "")),
    ("bridge_whispers", ("Private whispers: kept from the table, listed for the window that delivers them; a reply's Handout lines.",
                         "WhispersPart",
                         "_keep_private.._render_beats", "_load_whispers.._save_whispers add_whisper..write_whisper_status")),
    ("bridge_handouts", ("The players' papers (handouts.py): listed, moved, read, read aloud.", None, "",
                         "poster_module.._write_handout_status handout_line")),
    ("bridge_tastes", ("What each player enjoys (tastes.py) and spotlight moments (spotlight.py).", "TastesPart",
                       "_take_spot..spot_op tastes_op.._tastes_events", "tastes_log..tastes_status")),
    ("bridge_records", ("The records the DM Helper and the panel ask for: nemeses, rolled characters, guide parts, world "
                        "cards, matching by meaning, the Tone line, adventures.", None, "",
                        "nemeses_load_state..round_end_line adventures_load_state..adventures_post")),
    ("bridge_sandbox", ("The test sandbox: its reset, findings, the tutorial run, the sandbox check.", None, "",
                        "action_log_tail..sandbox_check_op")),
    ("bridge_practice", ("Practice nights (practice.py): the stand-ins started, stopped and shown.", None, "",
                         "practice_log..practice_page")),
])
STAY = {"DMS", "PRACTICE", "PRACTICE_PROC", "dm_for", "main"}          # below DM in the old file, and stay in bridge.py
# DM's own core: what a conversation is, its history, its start and end
CORE = {"__init__", "__getattr__", "_make_gather", "_fresh_init", "_load", "forget_opening", "_carried", "_stale", "fresh_if_stale",
        "_archive", "_save", "add", "snapshot", "live", "kill", "new_session"}

HEAD = '''"""Malus DM bridge.

Connects the "Talk to the DM" panel in Foundry to Claude Code running in the
background (headless, on Dustin's Claude subscription; no API key).

  pythonw bridge.py          run the bridge (Start Malus does this)

What it answers on http://127.0.0.1:30777, and every system it runs in full: the docstring of bridge_routes.py.

This file holds the settings, the paths and the state every part shares, the DM's core (a conversation, its history,
its start and end) and main(). The rest is split by job (2026-12, brief project-files/briefs/split-bridge-and-fight.md):

{map}

The rules of the parts:
  - A part writes every name of the bridge as `B.<name>` (`import bridge as B`), its own ones too: a test that swaps
    `bridge.X`, and main() setting ENGINE, then reach every part. Its own imports are at its top.
  - The DM's methods sit in a part's `...Part` class; DM below is made of them. They call each other through self.
  - Everybody outside (tests, tools) imports bridge, never a part: a part alone cannot be imported first.
  - A new name of a part is added to its import line above DM. A new shared setting goes here, above that block.
  - A part's top level may read a setting of this file, never another part's name.
  - The modules imported below stay, those only a part uses too: tests reach them as `bridge.NT`. A test swaps a name
    inside such a module, never `bridge.NT` itself: a part has its own import of it.
"""'''


def fail(why):
    print("FAIL " + why)
    sys.exit(1)


def names_of(node):
    if isinstance(node, (ast.FunctionDef, ast.ClassDef)):
        return [node.name]
    if isinstance(node, ast.Assign):
        return [x.id for t in node.targets for x in ast.walk(t) if isinstance(x, ast.Name)]
    return []


def spread(spec, order):
    """'a..b c' -> every name from a to b in the old file's order, and c (passed over and named when it is gone)."""
    out = []
    for r in spec.split():
        a, _, b = r.partition("..")
        if not b and a not in order:
            print(f"not in the file, passed over: {a}")
            continue
        for x in (a, b or a):
            if x not in order:
                fail(f"a range in PARTS begins or ends at {x}, which bridge.py no longer has: name its neighbour there")
        out += order[order.index(a):order.index(b or a) + 1]
    return out


def global_uses(src, path, tops):
    """line -> {column: name} for every use of a top-level name, from the compiled code (so a local of the same name is
    never taken for it)."""
    rows = [line.encode() for line in src.split("\n")]
    uses = collections.defaultdict(dict)
    ops = {"LOAD_GLOBAL", "STORE_GLOBAL", "DELETE_GLOBAL", "LOAD_NAME"}

    def walk(code, top):
        own = set() if top else {i.argval for i in dis.get_instructions(code) if i.opname == "STORE_NAME"}   # a class's own
        for i in dis.get_instructions(code):
            if i.opname not in ops or i.argval in own:
                continue
            p, name = i.positions, i.argval.encode()
            if p and p.lineno and p.col_offset is not None and rows[p.lineno - 1][p.col_offset:p.col_offset + len(name)] == name:
                uses[p.lineno][p.col_offset] = i.argval
            elif i.argval in tops:
                fail(f"could not place {i.argval} on line {p and p.lineno}")
        for c in code.co_consts:
            if isinstance(c, types.CodeType):
                walk(c, False)
    walk(compile(src, path, "exec"), True)
    return rows, uses


def wrapped(start, names, end=""):
    """'from x import (a, b,' over as many lines as it takes."""
    return textwrap.fill(f"{start}{', '.join(names)}{end}", WIDTH, subsequent_indent="    ", break_long_words=False,
                         break_on_hyphens=False)


def split(path):
    with open(path, encoding="utf-8") as f:
        src = f.read()
    tree = ast.parse(src)
    body, lines = tree.body, src.split("\n")
    dm = next(n for n in body if isinstance(n, ast.ClassDef) and n.name == "DM")
    if dm.bases:
        fail("bridge.py is split already (DM has parts)")
    methods = [n.name for n in dm.body if isinstance(n, ast.FunctionDef)]
    tops = {x for n in body for x in names_of(n)}
    below = [x for n in body if n.lineno > dm.end_lineno for x in names_of(n)]          # the settings above DM all stay
    everything = [x for n in body for x in names_of(n)]

    home, m_home = {}, {}
    for part, (_, _, ms, fs) in PARTS.items():
        for spec, order, into in ((ms, methods, m_home), (fs, everything, home)):
            for x in spread(spec, order):
                if x in STAY and into is home:
                    continue
                if x in into:
                    fail(f"{x} is claimed by {into[x]} and {part}")
                into[x] = part
    waiting = []                                      # a constant goes with the next function that has a home
    for n in (n for n in body if n.lineno > dm.end_lineno):
        for x in names_of(n):
            if x in STAY:
                continue
            if isinstance(n, ast.Assign) and x not in home:
                waiting.append(x)
            elif x in home:
                home.update({w: home[x] for w in waiting})
                waiting = []
    lost = [x for x in below if x not in home and x not in STAY] + [f"DM.{x}" for x in methods if x not in m_home and x not in CORE]
    if lost:
        fail("UNASSIGNED " + ", ".join(lost))

    modules = {}                                      # the old file's imports: name -> the line that makes it
    for n in body:
        if isinstance(n, (ast.Import, ast.ImportFrom)):
            for a in n.names:
                modules[a.asname or a.name] = (n.module if isinstance(n, ast.ImportFrom) else None, a.name)
    rows, uses = global_uses(src, path, tops)
    drop = {n.lineno for n in ast.walk(tree) if isinstance(n, ast.Global)}

    def text(first, last, used):
        out = []
        for no in range(first, last + 1):
            if no in drop:
                continue
            row = rows[no - 1]
            for col in sorted(uses.get(no, {}), reverse=True):
                name = uses[no][col]
                if name in tops:
                    row = row[:col] + b"B." + row[col:]
                elif name in modules:
                    used.add(name)
            out.append(row.decode())
        return out

    def with_lead(nodes, floor):
        """(node, its first line with the comments above it)"""
        last = floor
        for n in nodes:
            yield n, last + 1
            last = n.end_lineno

    files, moved, sizes = {}, set(), {}
    for part, (what, cls, _, _) in PARTS.items():
        used, loose, meths = set(), [], []
        for n, first in with_lead(body, 0):
            if names_of(n) and all(home.get(x) == part for x in names_of(n)):
                loose += text(first, n.end_lineno, used)
                moved |= set(range(first, n.end_lineno + 1))
        for n, first in with_lead(dm.body, dm.lineno):
            if isinstance(n, ast.FunctionDef) and m_home.get(n.name) == part:
                meths += text(first, n.end_lineno, used)
                moved |= set(range(first, n.end_lineno + 1))
        head = [f'"""{what}', "", "A part of bridge.py, which holds the map and the rules of the parts."]
        if part == "bridge_routes":
            old = ast.get_docstring(tree, clean=False).split("\n")
            at = next(i for i, x in enumerate(old) if x.startswith("The panel talks to"))
            head += [""] + lines[body[0].lineno - 1 + at:body[0].end_lineno]           # the API and the systems, as they stood
        else:
            head += ['"""']
        for own in (False, True):                     # Python's own modules first, then the kit's
            use = [m for m in sorted(used) if ((modules[m][0] or modules[m][1]).split(".")[0] not in sys.stdlib_module_names) is own]
            plain = [m for m in use if modules[m] == (None, m)]
            head += ["import " + ", ".join(plain)] if plain else []
            froms = collections.defaultdict(list)
            for m in use:
                frm, name = modules[m]
                if frm or name != m:
                    froms[frm or name].append(name if frm else f"as {m}")
            head += [f"import {x} {ns[0]}" if ns[0].startswith("as ") else f"from {x} import {', '.join(ns)}" for x, ns in sorted(froms.items())]
        head += ["", "import bridge as B"]
        while loose and not loose[0].strip():
            loose.pop(0)
        out = head + (["", ""] + loose if loose else [])
        if cls:
            out += ["", "", f"class {cls}:", f'    """Methods of bridge.DM. {what}"""'] + ([] if not meths[0].strip() else [""]) + meths
        files[part] = "\n".join(out).rstrip("\n") + "\n"
        sizes[part] = (files[part].count("\n"), sum(1 for x in methods if m_home.get(x) == part), sum(1 for x in home.values() if x == part))

    block = ["# The parts (the map is at the top). `python bridge.py` runs this file as __main__: without this line a part's",
             "# `import bridge` would run the whole file a second time, with a second DM in it.",
             'sys.modules["bridge"] = sys.modules[__name__]']
    for part, (_, cls, _, _) in PARTS.items():
        names = [x for x in everything if home.get(x) == part] + ([cls] if cls else [])
        one = f"from {part} import {', '.join(names)}  # noqa: E402"
        block += [one] if len(one) <= WIDTH else [wrapped(f"from {part} import (", names, ")") + "  # noqa: E402"]
    block += ["", "", wrapped("class DM(", [c for _, c, _, _ in PARTS.values() if c], "):")]
    wide = max(len(p) for p in PARTS) + 3
    the_map = "\n".join(textwrap.fill(f"  {p + '.py':{wide + 2}}{what}", WIDTH, subsequent_indent=" " * (wide + 4))
                        for p, (what, _, _, _) in PARTS.items())
    main = HEAD.format(map=the_map).split("\n")
    for no in range(body[0].end_lineno + 1, len(lines) + 1):
        if no == dm.lineno:
            main += block
        elif no not in moved:
            main.append(lines[no - 1])
    files["bridge"] = "\n".join(main)
    sizes["bridge"] = (files["bridge"].count("\n"), len(CORE), len(everything) - len(home))
    return files, sizes, len(lines) - 1


if __name__ == "__main__":
    old = os.path.join(PANEL, "bridge.py")
    new, size, was = split(old)
    for name, (n_lines, n_methods, n_names) in size.items():
        print(f"{name + '.py':20} {n_lines:5} lines {n_methods:4} of DM's methods {n_names:4} other names")
    print(f"{sum(s[0] for s in size.values())} lines in {len(size)} files, from {was} in one")
    if "--write" in sys.argv:
        for name, words in new.items():
            with open(os.path.join(PANEL, name + ".py"), "w", encoding="utf-8", newline="\n") as f:
                f.write(words)
