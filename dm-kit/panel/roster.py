"""Who is here (2026-11-26, issue #24, brief project-files/briefs/npc-state-movement.md, section 3).

The table GM's window (malus-narrator/npc.js) posts the players' scene's NPCs to the bridge (POST /roster) whenever
the list changes, at most once every two seconds: one entry per line, already folded (a group that acts together
shares one line) and sorted nearest to the PCs first, each with
    key    what makes it the same line: who, the room, doing, next, hidden, watched (not the yards, which change
           every time a PC takes a step)
    line   the words, built by npc-rules.js rosterLine
    by     who changed it last: "dm" (the DM's own line or tool), "gm" (the GM's hand), "trigger", "routine" (an NPC's
           routine walking, Build 2), "fight" (a fight stopped its routine, Build 2), "other"
and the tokens with no state yet ({key, name, place}).

The bridge puts the block in the DM's prompt, after the digest and before the NPC cards:
  - the whole list on a conversation's first prompt, when the players' scene changed, and after a rebuild (full);
  - else only the lines changed by anything other than the DM's own hand or a routine the DM set (Build 2: a timed
    step tells itself in the digest, a follow or a beat is the DM's own plan) since the last block;
  - never more than twelve lines (nearest first), then "(+N more: call status)";
  - the tokens with no state named once per visit to a scene, in one line, so the DM sets them;
  - nothing when nothing changed.
It is the DM's own memory of the room: hidden from every player, like the digest. Pure: no Foundry, no Claude;
test_roster.py.
"""
import threading

HEADER = "[Who is here, from the DM Helper. Yours alone: never read out or shown.]"
MAX_LINES = 12
MAX_LINE = 200
SET_THEM = "set doing and next for them with a > NPC: line"
QUIET_BY = ("dm", "routine")      # changes that are no news to the DM


def _clean(s, n=MAX_LINE):
    t = " ".join(str(s or "").split())
    return t if len(t) <= n else t[: n - 1].rstrip() + "…"


class Roster:
    """One per mode (the campaign and the sandbox each have their own)."""

    def __init__(self):
        self.lock = threading.Lock()
        self.scene = None          # the scene id of the last post
        self.scene_name = ""
        self.entries = []          # [{key, line, by, yards}]
        self.stateless = []        # [{key, name, place}]
        self.full_due = False      # a post said: hand the whole list (a rebuild)
        self.handed = None         # the keys of the lines handed with the last block; None: never handed
        self.handed_scene = None
        self.named = set()         # stateless keys named on this visit to the scene

    def post(self, scene, scene_name, entries, stateless=None, full=False):
        """Take a post from npc.js. False (and the last post kept) when it is not a list of entries."""
        if not isinstance(entries, list) or (stateless is not None and not isinstance(stateless, list)):
            return False
        ok = []
        for x in entries:
            if isinstance(x, dict) and x.get("key") and x.get("line"):
                ok.append({"key": str(x["key"]), "line": _clean(x["line"]), "by": str(x.get("by") or "other"),
                           "yards": x.get("yards")})
        sl = [{"key": str(x.get("key") or x.get("name")), "name": _clean(x.get("name"), 60), "place": _clean(x.get("place"), 60)}
              for x in (stateless or []) if isinstance(x, dict) and (x.get("key") or x.get("name"))]
        with self.lock:
            self.scene, self.scene_name = scene, scene_name or ""
            self.entries, self.stateless = ok, sl
            self.full_due = self.full_due or bool(full)
        return True

    def peek(self):
        """What the last post holds, without handing anything (GET /roster, for the PC step's test)."""
        with self.lock:
            return {"scene": self.scene, "sceneName": self.scene_name, "lines": [x["line"] for x in self.entries],
                    "by": [x["by"] for x in self.entries], "stateless": [s["name"] for s in self.stateless]}

    def block(self, first=False):
        """The block for this prompt ("" when there is nothing to hand). Marks what it handed."""
        with self.lock:
            if self.scene is None:
                return ""
            new_visit = self.handed_scene != self.scene
            whole = first or new_visit or self.full_due or self.handed is None
            if new_visit:
                self.named = set()
            if whole:
                lines = [x["line"] for x in self.entries]
            else:
                lines = [x["line"] for x in self.entries if x["key"] not in self.handed and x["by"] not in QUIET_BY]
            fresh = [s for s in self.stateless if whole or s["key"] not in self.named]
            if whole:
                self.named = set()
                fresh = list(self.stateless)
            self.handed = {x["key"] for x in self.entries}
            self.handed_scene = self.scene
            self.full_due = False
            for s in fresh:
                self.named.add(s["key"])
        out = [f"- {l}" for l in lines[:MAX_LINES]]
        if len(lines) > MAX_LINES:
            out.append(f"- (+{len(lines) - MAX_LINES} more: call status)")
        if fresh:
            names = ", ".join(f"{s['name']} ({s['place']})" if s["place"] else s["name"] for s in fresh[:MAX_LINES])
            more = f", and {len(fresh) - MAX_LINES} more" if len(fresh) > MAX_LINES else ""
            out.append(f"- No state yet: {names}{more}: {SET_THEM}.")
        return f"{HEADER}\n" + "\n".join(out) if out else ""
