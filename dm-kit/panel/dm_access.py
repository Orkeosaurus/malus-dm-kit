"""What the DM's own Claude Code process may touch: its tools and the files it may change (project review 2027-01-02,
finding 2; Dustin agreed to close the shell on 2026-11-19).

It starts as its helpers do (fight_desk.command, rules_clerk, table_hand): with `--permission-mode dontAsk`, so what is
not on a list here is refused, never asked and never let through. Until this build it started with `acceptEdits` and no
list of built-in tools: it had a shell (77 calls in six weeks) that could change the bridge's code, the guide and the
live narrator module, and every Foundry tool, the 14 that delete among them.

- No shell: the built-in tools are BUILT_IN and nothing else.
- Foundry: the tools its guide names (FOUNDRY_TOOLS). Every other MCP tool its process offers is taken out of what it is
  shown (denied_tools), as the fight desk's are.
- Files: it reads as before. It changes only its records (WRITES); its code and its guide are READ_ONLY to it.

A part of bridge.py's DM; bridge_reader.py starts the process with flags().
"""
import json
import os

FOUNDRY = "mcp__foundry-mcp__"

# The built-in tools it has. No Bash or PowerShell, no web, no subagents. ToolSearch stays: without it Claude Code loads
# every MCP tool's description into each prompt instead of finding one when it is needed (Claude Code's MCP page,
# "Configure tool search"), and with it the DM's start is what it was.
BUILT_IN = ("Read", "Grep", "Glob", "Edit", "Write", "ToolSearch")

# The Foundry tools the DM's guide names for its own use (dm-kit/CLAUDE.md and the parts under guide/; test_dm_access
# holds each to a place that names it). None of them deletes: what is removed in Foundry goes through a macro's own
# action, which bins. `advance-world-time` is left out on purpose: the guide says `pass`, never that tool.
FOUNDRY_TOOLS = (
    "execute-macro",                    # the DM Helper, the Scene Maker, DM Tools, YouTube Music
    "list-scenes", "switch-scene", "get-current-scene", "get-scene-image",
    "get-world-info", "get-world-time",
    "search-compendium", "get-compendium-entry-full", "list-compendium-packs",
    "get-character", "manage-actors", "create-actor-from-compendium",
    "toggle-token-condition",
    "list-canvas-elements", "create-canvas-elements", "set-door-state",
    "move-token", "update-document",    # only when a `> Move:` line says code could not run at all
    "control-playlist",
    "create-roll-table", "create-quest-journal", "update-quest-journal",
)

# Foundry tools its guide does not name but it has used in play, mostly on a player's test order in the sandbox (the PC's
# usage log, read 2027-01-02: 29, 27, 25 and 10 calls, the last on January 1). None deletes, rolls a die or runs a fight.
# Left refused on purpose, though it had called them: roll-dice (a die is the DM Helper's `roll`), get-combat,
# list-combats, change-combat-turn, end-combat (the guide: never foundry-mcp's own combat tools), find-path (the Scene
# Maker's `move` walks), delete-tokens, and nine others called once each.
USED_TOOLS = ("wfrp4e-add-items", "search-character-items", "update-token", "get-token-details")

# The files it may change, from its own folder ("/x" is <its folder>/x: Claude Code's rule for a path given on the
# command line). Its records and nothing else: anything not here is refused by the mode.
WRITES = (
    "/campaign-log.md", "/campaign-arc.md", "/table-rules.md", "/chapters.md", "/session-zero.md",
    "/npcs/**", "/npcs-archive/**", "/world/**", "/handouts/**", "/scenes/**", "/sessions/**", "/players/**",
    "/adventures/**",
    "/voice/cast.json",
    "/panel/handover/**",               # its handover note for a fresh conversation (refresh.note_rel)
    "/sandbox/sandbox-log.md", "/sandbox/handover.md",
    "/sandbox/npcs/**", "/sandbox/world/**", "/sandbox/handouts/**", "/sandbox/scenes/**", "/sandbox/findings/**",
)

# Never changed by it, whatever a later list allows: a deny rule wins over every allow rule and holds in every mode.
READ_ONLY = (
    "/CLAUDE.md", "/guide/**", "/sandbox/SANDBOX.md", "/players-guide.md",
    "/panel/*.py", "/panel/*.json", "/panel/*.ps1", "/panel/*.mjs",
    "/foundry/**", "/hand/**", "/fight/**", "/roll/**", "/procedures/**", "/digests/**",
    "/voice/*.py", "/voice/*.cmd", "/voice/*.ps1", "/voice/voice-config.json", "/voice/foundry-module/**",
    "/build-test/**", "/practice/**", "/books/**", "/lore/**", "/.claude/**",
)

SHELLS = ("Bash", "PowerShell")         # denied by name as well: gone even if a later edit widens BUILT_IN


def own_tools():
    """The full names of the Foundry tools it may call."""
    return [FOUNDRY + t for t in (*FOUNDRY_TOOLS, *USED_TOOLS)]


def denied_tools(offered):
    """The MCP tools it is not shown, from the tool names its processes have offered (their init events): every one but
    its own. A tool that is not shown is not described in its prompt and cannot be called."""
    own = set(own_tools())
    return sorted({str(t) for t in offered or [] if str(t).startswith("mcp__") and str(t) not in own})


def allowed():
    """What runs without asking. Under dontAsk everything else is refused."""
    return [*own_tools(), "Read", "Grep", "Glob", "ToolSearch", *(f"Edit({p})" for p in WRITES)]


def denied(offered=None):
    """The deny rules: the shells, its code and its guide, and the MCP tools that are not its own."""
    return [*SHELLS, *(f"Edit({p})" for p in READ_ONLY), *denied_tools(offered)]


def flags(offered=None):
    """The part of the DM's command line that says what it may do. One argument per rule: a path may hold a comma."""
    return ["--permission-mode", "dontAsk",           # anything not allowed below is refused, never asked
            "--tools", ",".join(BUILT_IN),            # no Bash, no PowerShell
            "--allowedTools", *allowed(),
            "--disallowedTools", *denied(offered)]


def shown(cmd):
    """The command line for the log: the long lists as counts."""
    out, skip = [], None
    for a in cmd:
        if a in ("--allowedTools", "--disallowedTools"):
            skip = [a, 0]
            out.append(skip)
        elif skip is not None and not str(a).startswith("--"):
            skip[1] += 1
        else:
            skip = None
            out.append(a)
    return " ".join(f"{a[0]} <{a[1]} rules>" if isinstance(a, list) else str(a) for a in out)


# ---------- the offered tools, kept between starts ----------
# The DM's first process after a bridge start must already be shown only its own tools, and the names to hide come from
# a process's init event. So the last list heard is kept beside the logs (never in git).
FILE = "dm-offered-tools.json"


def load_offered(logdir):
    try:
        with open(os.path.join(logdir, FILE), encoding="utf-8") as f:
            got = json.load(f)
        return sorted({str(t) for t in got}) if isinstance(got, list) else None
    except (OSError, ValueError):
        return None


def save_offered(logdir, offered):
    tmp = os.path.join(logdir, FILE + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(sorted(offered), f)
    os.replace(tmp, os.path.join(logdir, FILE))


def strays(used):
    """From tool names the DM has called (usage.jsonl's `tools`): those it could no longer call, with their counts.
    The PC step reads this before the build goes live, so a tool it really needs is put on a list first."""
    ok = set(own_tools()) | set(BUILT_IN)
    out = {}
    for name in used or []:
        if str(name) not in ok:
            out[str(name)] = out.get(str(name), 0) + 1
    return dict(sorted(out.items(), key=lambda kv: (-kv[1], kv[0])))
