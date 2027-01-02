"""The fight desk (2026-11-21, brief project-files/briefs/haiku-fights-and-help.md part A, issue #33).

A fight is told by Haiku in a short conversation of its own, and the story DM (Sonnet) gets it back as a
report. The bridge does the routing (bridge.py, "the fight desk"); this file holds the parts that need no
process:

- the desk's own rules: its folder beside the DM kit (FOLDER, as the clerk's is) holds a CLAUDE.md that code
  cuts from the DM's guide at bridge start, by the headings listed in panel\\fight-config.json, under a short
  fixed head (dm-kit\\fight\\HEAD.md). A heading the guide no longer has is named, and the desk stays off
  (the bridge logs it loudly, Check Malus shows it), so the two never drift apart silently.
- its start under START_TOKENS (issue #130, brief project-files/briefs/fight-desk-start.md): what is not a fight's
  is left out of the sections it copies (leave_out), a rule needed now and then comes with its moment (look_ups,
  brought by pages.py as the DM's are), it is shown its own two Foundry tools, and its system line stands in place
  of Claude Code's instructions for a programmer. start_tokens adds it up; a cloud test holds it to the limit.
- the switch per mode (fight-config.json: "haiku" or "sonnet"; changed by Dustin's word only).
- the DM's [fight brief] block (cut from a reply before anyone sees it, like a whisper block), the desk's
  "> Fight: to the DM <reason>" line, the names a fight starts with, a fight between PCs (Sonnet's).
- the prompts: the desk's first, the report it is asked for, and what the DM gets back (a report, or the
  fight so far when the desk failed); the fight's log (panel\\logs\\fight-<mode>-<stamp>.md).

Test: python -m unittest test_fight_desk -v   (in the panel folder)
"""
import json
import os
import re
import time

import refresh as RF
import table_hand as TH

MODEL = TH.MODEL                      # the table hand's model
FOLDER = r"J:\warhammer fantasy roleplay\Malus Fight"    # a sibling of the DM kit: the DM's guide never loads here
TURN_SECONDS = 6 * 60                 # a desk turn longer than this has failed: the DM takes the fight
REPORT_SECONDS = 3 * 60
WARN_TOKENS = 90_000                  # past this a Haiku prompt costs five times as much: a line for the GM logins
LIMIT_TOKENS = 100_000                # past this the fight goes back to the DM at the end of the turn
KEEP_EXCHANGES = 6                    # word for word, both ways
START_TOKENS = 30_000                 # the limit for the desk's first turn (the PC test checks it; practice_checks.py
#                                       and the test scripts read it here)
# What fills that first turn besides its guide, from the PC's usage log and what Claude Code sends (2026-12-23, #130):
FIXED_TOKENS = 3_500                  # Claude Code's own part (its system line, the folder, Read, its two tools): 2.5K, and room
FIRST_TURN_TOKENS = 8_000             # the fight's first prompt and the status call: 7.6K at most in the logs
CHARS_A_TOKEN = 2.6                   # the guide's text on Haiku 5.5 (four, the old guess, was a third too low)
FAILED_MAX_CHARS = 60_000             # the fight so far, given to the DM when the desk failed
KINDS = ("player", "raw", "roll")     # what the desk takes during its fight (a typed line, a whisper, a roll)
# the guided tutorial (issue #101 Build 2): the one line a desk turn carries while a tutorial runs (tutorial_run.desk_line)
TUTORIAL_LINE = ("[Tutorial running. Lessons not yet explained: {lessons}. The first time one of these comes up in what you tell, "
                 "add one plain out-of-character sentence on a `> ` line naming the rule; the tips box on each screen says the rest. "
                 "One at most a reply, never one not listed, and never a reason to make a PC do anything.]")

# The shipped lists (panel\fight-config.json holds them; these stand in when that file is broken).
# What its guide is cut from: the start of a line in dm-kit\CLAUDE.md, or "part:<file>" for a look-up part taken whole
# (guide room #108: a fight's running lines).
SECTIONS = [
    "## RULE ZERO", "## Your voice", "- **Strangers by what the eye can tell", "**Danger, fairly",
    "**Fortune, Resolve and Resilience", "**Psychology", "## Rules: how we resolve things",
    "## Combat: you run Foundry's combat tracker", "## Private whispers",
    "- Write narration in plain prose that sounds good spoken", "- Put dice rolls, tests, SL math",
    "- Avoid tables in narration", "- **NPC voices.**", "- **The tag is also the name",
    "A small change in Foundry whose answer", "| `> Do: condition", "| `> Do: hide",
    "- **A change that did not happen**", "- Never mention a line", "- **No debuffs.**", "- Open a fight by saying",
    "- Once blades are out", "- **Dead NPCs", "**Status.**", "| `where", "| `cast", "| `reveal",
    "## NPCs: state and turns", "| `> Move:", "| `> NPC:", "part:guide/fights/tracker.md",
    "part:guide/fights/attacks.md", "part:guide/fights/engaged-advantage.md", "part:guide/fights/npc-turns.md",
    "part:guide/fights/round-end.md", "- **Taking Advantage away", "- **A rabble of ten or more",
    "- **No Weapon trait:**", "- **Helpless:**",
]
# Pieces of those sections that are not a fight's (#130), by the start of a line; a line that is gone costs nothing
LEAVE_OUT = [
    "- If a PC dies, the player chooses", "- XP only by `> Do: xp`", "- After each fight and at each dawn",
    "- Look up anything you aren't sure of", "- **Routines.**", "- **A hireling follows its employer by itself**",
    "- **People who left.**", "- A roster line that ends `Set 2 days ago.`",
]
# The look-up parts code brings the desk with their moment, once a fight (pages.py), in place of a whole copy (#130)
LOOK_UPS = [
    "guide/rules/deathblow.md", "guide/rules/shooting-melee.md", "guide/rules/leap-fall.md",
    "guide/rules/unasked-roll.md", "guide/tools/failed-change.md",
]


def load_config(path):
    """fight-config.json, read fresh each time: {"campaign": "sonnet" | "haiku", "tutorial": ..., "sections": [...],
    "leave_out": [...], "look_ups": [...]}. Missing or broken: every fight stays with the DM."""
    c = {"campaign": "sonnet", "tutorial": "sonnet", "sections": list(SECTIONS), "leave_out": list(LEAVE_OUT),
         "look_ups": list(LOOK_UPS)}
    try:
        with open(path, encoding="utf-8-sig") as f:
            raw = json.load(f)
    except Exception:
        return c
    if not isinstance(raw, dict):
        return c
    for mode in ("campaign", "tutorial"):
        if isinstance(raw.get(mode), str):
            c[mode] = raw[mode].strip().lower()
    for key in ("sections", "leave_out", "look_ups"):
        if isinstance(raw.get(key), list) and all(isinstance(s, str) and s.strip() for s in raw[key]):
            c[key] = list(raw[key])
    return c


def desk_on(c, mode):
    return (c or {}).get(mode) == "haiku"


def tokens(text):
    """A rough count, for the start size."""
    return int(len(text or "") / CHARS_A_TOKEN)


def start_tokens(body):
    """About how big the desk's first turn is with this guide (its CLAUDE.md: the head and the cut)."""
    return FIXED_TOKENS + tokens(body) + FIRST_TURN_TOKENS


# ---------- the cut of the guide ----------
def _indent(line):
    return len(line) - len(line.lstrip(" "))


def _piece(lines, i):
    """The lines one entry takes, from line i: a heading to the next heading; a bold paragraph to the next bold
    paragraph or heading; a bullet with the lines indented under it; a table row alone; anything else to the
    next blank line."""
    head = lines[i].strip()
    if head.startswith("## "):
        end = next((j for j in range(i + 1, len(lines)) if lines[j].startswith("## ") or lines[j].startswith("# ")), len(lines))
    elif head.startswith("**"):
        end = next((j for j in range(i + 1, len(lines)) if lines[j].startswith(("**", "## ", "# "))), len(lines))
    elif head.startswith("- "):
        ind = _indent(lines[i])
        end = next((j for j in range(i + 1, len(lines)) if lines[j].strip() and _indent(lines[j]) <= ind), len(lines))
    elif head.startswith("|"):
        end = i + 1
    else:
        end = next((j for j in range(i + 1, len(lines)) if not lines[j].strip()), len(lines))
    while end > i + 1 and not lines[end - 1].strip():
        end -= 1
    return range(i, end)


def find(lines, entry):
    """The line an entry names: the first that starts with it (its indent aside), or None."""
    want = entry.strip()
    return next((n for n, l in enumerate(lines) if l.strip().startswith(want)), None)


KIT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # the DM kit (Malus DM): the parts' home
PART = "part:"   # an entry that takes a look-up part whole (guide room #108): "part:guide/rules/deathblow.md"


def _parts(entries, kit_dir):
    """(the parts' texts for the entries that name one, the ones not read), in the entries' order, each once."""
    out, missing, seen = [], [], set()
    for entry in entries:
        e = entry.strip()
        if not e.startswith(PART) or e in seen:
            continue
        seen.add(e)
        rel = e[len(PART):].strip()
        try:
            kit_dir = kit_dir or KIT_DIR
            if ".." in rel.replace("\\", "/").split("/"):
                raise OSError(rel)
            with open(os.path.join(kit_dir, *rel.replace("\\", "/").split("/")), encoding="utf-8-sig") as f:
                out.append(f.read().strip())
        except OSError:
            missing.append(entry)
    return out, missing


def lost_look_ups(look_ups, kit_dir):
    """The look-up parts the desk counts on that are not in the kit."""
    return [f for f in look_ups if not os.path.isfile(os.path.join(kit_dir, *f.replace("\\", "/").split("/")))]


def cut(guide, entries, kit_dir=None, leave_out=()):
    """(the fight guide, the entries the guide no longer has). Each entry is the start of a line; its piece goes
    under the heading it came from, in the guide's order, each line once. An entry "part:<file>" takes that look-up
    part (kit_dir/<file>, the guide's folder) whole, after the guide's pieces, under its own first line (#108).
    leave_out: pieces taken out of those again, named the same way; one the guide no longer has is no loss."""
    lines = (guide or "").splitlines()
    take, missing = set(), []
    parts, missing_parts = _parts(entries, kit_dir)
    for entry in entries:
        if entry.strip().startswith(PART):
            continue
        i = find(lines, entry)
        if i is None:
            missing.append(entry)
            continue
        take.update(_piece(lines, i))
    for entry in leave_out:
        i = find(lines, entry)
        if i is not None:
            take.difference_update(_piece(lines, i))
    out, heading, shown = [], None, set()
    for n, line in enumerate(lines):
        if line.startswith("## "):
            heading = n
        if n not in take:
            continue
        if heading is not None and heading not in shown and heading not in take:
            out += ["", lines[heading]]
            shown.add(heading)
        if n == heading:
            shown.add(n)
            out.append("")
        if out and line.startswith(("**", "- ")) and out[-1].strip() and n - 1 not in take:
            out.append("")                              # a piece from further down starts a paragraph of its own
        out.append(line)
    if parts:
        out += ["", "## Look-up parts (the guide's own text, moved out of it)"]
        for text in parts:
            out += ["", text]
    return "\n".join(out).strip() + "\n", missing + missing_parts


def build(folder, guide_path, head_path, entries, dm_dir, settings_src=None, leave_out=(), look_ups=()):
    """Write the desk's folder: CLAUDE.md (the head, then the cut) and .claude\\settings.json (the DM folder's plugins
    switched off, as for the DM; no hooks). {"path", "missing", "tokens"}; raises when a file cannot be read or written.
    A look-up part it counts on that is not in the kit is missing too: nothing else would give the desk that rule."""
    with open(guide_path, encoding="utf-8") as f:
        guide = f.read()
    with open(head_path, encoding="utf-8") as f:
        head = f.read().replace("{dm_dir}", dm_dir)
    kit = os.path.dirname(os.path.abspath(guide_path))
    text, missing = cut(guide, entries, kit, leave_out)
    missing += lost_look_ups(look_ups, kit)
    body = head.rstrip() + "\n\n" + text
    os.makedirs(os.path.join(folder, ".claude"), exist_ok=True)
    path = os.path.join(folder, "CLAUDE.md")
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(body)
    os.replace(tmp, path)
    plugins = {}
    try:
        with open(settings_src, encoding="utf-8-sig") as f:
            plugins = json.load(f).get("enabledPlugins") or {}
    except Exception:
        pass
    with open(os.path.join(folder, ".claude", "settings.json"), "w", encoding="utf-8") as f:
        json.dump({"enabledPlugins": plugins}, f, indent=1)
    return {"path": path, "missing": missing, "tokens": tokens(body)}


# ---------- the lines in a reply ----------
BRIEF = re.compile(r"\[\s*fight\s+brief\s*\](.*?)(?:\[\s*/\s*fight\s+brief\s*\]|\Z)", re.I | re.S)
HANDBACK = re.compile(r"^[ \t]*(?:>[ \t]*)?\**[ \t]*Fight[ \t]*\**[ \t]*:[ \t]*\**[ \t]*to[ \t]+the[ \t]+DM\b[ \t:,-]*(.*)$", re.I | re.M)
# The desk speaking of itself in a telling (#74, as the roll desk's SELF, 434c5c0): a "Fight:" label, "fight desk",
# "the DM". The table must never read it, so a telling that still has one goes back to the DM like a hand-back.
SELF = re.compile(r"^[ \t]*(?:>[ \t]*)?\**[ \t]*Fight[ \t]*\**[ \t]*:|\bfight[ \t]+desk\b|\bthe[ \t]+DM\b", re.I | re.M)
START = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*Combat[ \t]*:[ \t]*\**[ \t]*start\b(.*)$", re.I | re.M)
ORDER = re.compile(r"Initiative order(?: now)?:\s*(.*?)\.(?:\s+It is\b|\s*$)", re.I | re.S)
PC_FIGHT = re.compile(r"\b(?:PC|player)s?\s+(?:against|vs\.?|versus|on)\s+(?:PC|player|each other)|\bbetween\s+(?:the\s+)?"
                      r"(?:PCs|player characters|players)\b", re.I)


def _tidy(text):
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def take_brief(text):
    """(the reply without its [fight brief] blocks, the brief or None). An unclosed block runs to the end: never shown."""
    found = [m.group(1).strip() for m in BRIEF.finditer(text or "")]
    if not found:
        return text, None
    return _tidy(BRIEF.sub("", text)), "\n\n".join(b for b in found if b) or None


def open_brief(text):
    """A [fight brief] block opened and not yet closed (an early beat waits for the rest)."""
    t = text or ""
    return len(re.findall(r"\[\s*fight\s+brief\s*\]", t, re.I)) > len(re.findall(r"\[\s*/\s*fight\s+brief\s*\]", t, re.I))


def take_handback(text):
    """(the reply without the hand-back line, the reason or None)."""
    m = HANDBACK.search(text or "")
    if not m:
        return text, None
    reason = " ".join(m.group(1).replace("*", " ").split()) or "no reason given"
    return _tidy(HANDBACK.sub("", text)), reason


def self_talk(text):
    """The words where a telling speaks of the desk or the DM ("Fight:", "fight desk", "the DM"), or None."""
    m = SELF.search(text or "")
    return " ".join(m.group(0).replace("*", " ").replace(">", " ").split()) if m else None


def _names(s):
    return [n.strip(" .*") for n in re.split(r",|\band\b|&", s or "") if n.strip(" .*")]


def start_names(text):
    """The names after "> Combat: start" ([] for start alone: every visible token), None with no start line."""
    m = START.search(text or "")
    if not m:
        return None
    return _names(m.group(1).lstrip(" :-*"))


def order_names(text):
    """The names in combat.js's "Initiative order: 1. Brida (14), 2. Bandit 1 (12)" ([] when there is none)."""
    m = ORDER.search(text or "")
    if not m:
        return []
    out = []
    for part in m.group(1).split(","):
        part = re.sub(r"^\s*\d+\.\s*", "", part)
        part = re.sub(r"\s*\(\s*-?\d+(?:\.\d+)?\s*\)\s*$", "", part).strip()
        if part:
            out.append(part)
    return out


def _key(name):
    return re.sub(r"\s*\(tutorial\)\s*$", "", str(name or ""), flags=re.I).strip().lower()


def is_pc(name, pcs):
    k = _key(name)
    return bool(k) and any(k in (_key(p), _key(p).split()[0] if _key(p) else "") for p in pcs or [])


def pc_fight(names, pcs, brief):
    """A fight between PCs is the DM's from the start: every name is a PC, or the brief says so."""
    if PC_FIGHT.search(brief or ""):
        return True
    return bool(names) and bool(pcs) and all(is_pc(n, pcs) for n in names)


# ---------- the process ----------
RULE_ZERO = ("RULE ZERO (Dustin's rule): NEVER speak, act, think or decide for a player character (any character a "
             "player controls): no dialogue, actions, expressions or reactions for them. Describe only the world, the "
             "NPCs and the results of what the players said, then ask what they do. "
             "One player's 'we' moves only their own PC: ask the others before their PCs go along. Tell no outcome (wound, cut, death, success) before the roll that decides it comes back. You are the fight desk: follow "
             "CLAUDE.md in your folder, and hand the fight back with '> Fight: to the DM <reason>' when it stops being "
             "only a fight.")
SANDBOX = (" SANDBOX MODE: this fight is in the test sandbox. Only ever change sandbox things (the '(Tutorial)' copies "
           "of the PCs, sandbox scenes and sandbox actors), never a real PC or a campaign scene, and give every DM "
           "Helper, Scene Maker and DM Tools call space: \"sandbox\" (the status call is execute-macro {macroId: "
           "\"DM Helper\", args: {action: \"status\", space: \"sandbox\"}}; never scene: \"sandbox\", which names a "
           "map). A player's out-of-character order about the state of the game (a test order: change a sheet, add "
           "foes, reset) that comes during your fight is not a fight: hand it back. An order in the exchanges your "
           "first prompt carries is already done by the DM: if it asked for this fight, the fight is what it asked "
           "for, so tell it.")


FOUNDRY = "mcp__foundry-mcp__"
# The Foundry tools the desk is shown, named in its head: the DM Helper and the Scene Maker, and a Condition whose line
# failed. Everything else it changes by a line, or the fight is the DM's. A fixed list (#130): each tool puts its
# description in every prompt, and a tool the DM's guide only mentioned cost every fight up to 2K tokens. In 36 logged
# fights the desk needed none of the others and strayed into them 23 times.
OWN_TOOLS = ("execute-macro", "toggle-token-condition")


def denied_tools(offered):
    """The MCP tools the desk is not shown, from the tool names the DM's process offers (its init event): every one but
    its own two. With the DM's whole list the desk's first turn was 80K, not 30K (#33's first PC step, 2026-11-23).
    Built-in tools are --tools' (Read only)."""
    own = {FOUNDRY + t for t in OWN_TOOLS}
    return [t for t in offered or [] if str(t).startswith("mcp__") and t not in own]


def command(exe, mode, deny=None):
    """The desk's Claude Code command line: Haiku, stream-json like the DM, Foundry and Read only, never resumed. Its
    system line stands in place of Claude Code's own (3.6K tokens on editing files, memory and git, #130); the
    CLAUDE.md in its folder loads all the same.
    deny: the MCP tools it is not shown (denied_tools); the system line stays last."""
    return [exe, "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
            "--model", MODEL,
            "--tools", "Read",                       # no Edit, Write, Bash or Grep: it changes no record
            "--allowedTools", "mcp__foundry-mcp,Read",
            *(["--disallowedTools", ",".join(deny)] if deny else []),   # removed from what it is shown
            "--permission-mode", "dontAsk",          # anything not allowed above is refused, never asked
            "--disable-slash-commands",              # no skills or commands
            "--no-session-persistence",              # one fight, never resumed
            "--system-prompt", RULE_ZERO + (SANDBOX if mode == "tutorial" else "")]


class Desk:
    """One fight's conversation, held by the bridge's DM for its mode while the desk tells the fight."""

    def __init__(self, mode, brief, at, cards=None, now=None):
        self.mode, self.brief, self.at, self.cards = mode, brief, at, cards   # at: the history index after the DM's start
        self.t0 = time.time() if now is None else now
        self.id = time.strftime("fight-%H%M%S", time.localtime(self.t0))
        self.proc = None
        self.session = None
        self.turns = 0
        self.ctx = None            # its conversation's size after the last turn
        self.start_ctx = None      # after its first turn (the PC test: under START_TOKENS)
        self.intro = None          # what its first prompt carries above the message
        self.warned = False        # the 90K line went to the GM logins
        self.ended = False         # its "> Combat: end"
        self.back = None           # its hand-back reason
        self.closed = False
        self.calls = {}            # tool_use id -> (name, input) of each call it made, for its fight log (no transcript)
        self.hidden_tools = 0      # the MCP tools it was not shown (denied_tools)
        self.pages = None          # the look-ups code brings it (a pages.Bringer of its config's look_ups; bridge_fight.py)
        self.speech_rec = None     # the speech entries it was handed, its own memory for this fight (speech.py, #206)

    def view(self, now=None):
        now = time.time() if now is None else now
        return {"id": self.id, "turns": self.turns, "ctx": self.ctx, "start_ctx": self.start_ctx,
                "seconds": round(now - self.t0, 1), "alive": bool(self.proc is not None and self.proc.poll() is None),
                "ended": self.ended, "back": self.back, "warned": self.warned, "hidden_tools": self.hidden_tools}


# ---------- the prompts ----------
def intro_prompt(brief, groups, cards=""):
    """What the desk's first prompt carries above the message that started the fight."""
    parts = ["[Fight desk: a fight starts, and it is yours from the first blow to the last. Nobody typed this part. "
             "Below: the DM's fight brief, the last exchanges word for word (already answered by the DM: they are how "
             "the fight came about, not for you to answer again), and the message to answer. Call the DM Helper's "
             "`status` first, then answer the message as the DM would.]",
             "[fight brief]\n" + (brief or "(the DM wrote none)").strip() + "\n[/fight brief]"]
    ex = RF.render_exchanges(groups)
    if ex:
        parts.append(ex)
    if cards:
        parts.append(cards)
    return "\n\n".join(parts)


REPORT_HEADINGS = ("## Who is hurt, dead, fled or taken", "## What was said that matters", "## Promises and threats",
                   "## Critical Wounds and lasting injuries", "## Dropped, broken or taken", "## Where everyone stands",
                   "## The last beat and the question left hanging")


def report_prompt(why, reason=""):
    """The report the desk is asked for when the fight ends or it hands back (a turn nobody sees)."""
    how = (f"The fight is over: {reason or 'your > Combat: end'}." if why == "ended" else
           f"You handed the fight back to the DM ({reason}); it goes on with the DM.")
    return ("[Fight report. Nobody typed this, and nothing you write now is shown or spoken. " + how + " The story DM "
            "carries on from your last beat and writes the records from what you write now. Facts only, from this fight "
            "(call `status` if you are unsure of Wounds or Conditions), nothing a PC thought or felt. Use these headings "
            "and write nothing else:\n" + "\n".join(REPORT_HEADINGS) + "]")


def _fight_path(path):
    return f"The whole fight, word for word, is in {path} (Read it for any detail)." if path else ""


# when the desk's answer to the message going to the DM had begun at the table (an early beat) before it came back
CUT = ("Its answer to the message below had already begun at the table (the last DM lines above) when the fight came "
       "back: carry on from there, without telling that part again.")


def _so_far(groups, max_chars=FAILED_MAX_CHARS):
    """Exchanges, word for word, cut from the front past max_chars (the fight's file has the start)."""
    ex = RF.render_exchanges(groups)
    if len(ex) > max_chars:
        ex = "(The start of the fight is in the file named above.)\n" + ex[-max_chars:]
    return ex


def back_block(why, report, groups, path, reason="", cut=False):
    """The top of the DM's next prompt after the desk's fight (why: "ended" or "handback"; reason: how it ended, or why
    it came back). With no report, groups is the whole fight. cut: the desk's answer to the message had begun."""
    if why == "ended":
        head = ("[The fight desk's report. Nobody typed this. The fight since your fight brief was told at the table by "
                f"the fight desk in your voice, and it is over ({reason or 'its > Combat: end'}). Carry on from its last "
                "beat. Cards, the log and accounts are yours to write as usual. " + _fight_path(path))
    else:
        head = ("[The fight desk's report. Nobody typed this. The fight since your fight brief was told at the table by "
                f"the fight desk in your voice, and it handed the fight back to you: {reason}. The fight is still on and "
                "it is yours to finish. The message below caused it and is unanswered: answer it. " + _fight_path(path))
    head = (head + (" " + CUT if cut else "")).strip() + "]"
    parts = [head, (report or "(The fight desk wrote no report: the whole fight is below, word for word.)").strip()]
    ex = _so_far(groups)
    if ex:
        parts.append(ex)
    return "\n\n".join(parts)


def failed_block(why, groups, path, max_chars=FAILED_MAX_CHARS, cut=False):
    """The top of the DM's next prompt when the desk failed: the fight so far, word for word, and no report."""
    head = (f"[The fight desk failed ({why}), so the fight is yours again, still on. Nobody typed this. Below, word for "
            "word, is the fight since your fight brief as the table saw it. Call the DM Helper's `status`, then carry on "
            "from the last beat. " + _fight_path(path) + (" " + CUT if cut else "")).strip() + "]"
    return "\n\n".join(x for x in (head, _so_far(groups, max_chars)) if x)


# ---------- the fight's log ----------
def log_path(logdir, mode, t=None):
    return os.path.join(logdir, time.strftime(f"fight-{mode}-%Y-%m-%d_%H%M%S.md", time.localtime(t or time.time())))


CALL_CHARS = 400   # a tool call's input in the fight log, at most


def write_log(path, mode, brief, history, how, report=None, calls=None):
    """panel\\logs\\fight-<mode>-<stamp>.md: the brief, every exchange of the fight as the panel holds it, how it went
    back, the report, and the desk's tool calls (the desk keeps no transcript: the PC test reads them here)."""
    lines = [f"# Fight ({mode}), {time.strftime('%Y-%m-%d %H:%M')}", "", f"Back to the DM: {how}", "", "## The brief", "",
             (brief or "(none)").strip(), "", "## The fight, word for word", ""]
    for e in history or []:
        role = e.get("role")
        if role not in ("player", "roll", "dm", "note", "error"):
            continue
        who = {"dm": "DM", "roll": "Roll", "note": "Note", "error": "Error"}.get(role, "Player")
        if e.get("private"):
            who = f"Player, PRIVATE from {e.get('who') or 'a player'}"
        lines.append(f"**{who}** ({RF._hm(e.get('t'))}): {str(e.get('text') or '').strip()}")
        lines.append("")
    if report:
        lines += ["## The report", "", report.strip(), ""]
    if calls:
        lines += ["## The desk's tool calls", ""]
        for name, args in calls:
            text = json.dumps(args, ensure_ascii=False) if args is not None else ""
            lines.append(f"- {name} {text[:CALL_CHARS] + (' ...' if len(text) > CALL_CHARS else '')}".rstrip())
        lines.append("")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    return path
