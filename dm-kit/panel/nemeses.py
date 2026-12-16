"""Nemesis traits for Orc and Goblin leaders (issue #98 Build 1): the bridge's copy of each living leader's line.

The DM Helper keeps the record in Foundry (the space's DM Helper journal) and posts a copy here after each change
(POST /nemeses, as it does for adventures). The bridge hands the DM a leader's line, after the NPC cards block,
whenever a prompt names him or one of his aliases (his tribe's or his forces' names): the traits, his assets, his
Luck, a week free of Animosity, what the party knows. Nothing else carries it: not every prompt, not the digest.
It is the GM's secret: the block is never read out or shown, and nothing here is ever sent to a player.
"""
import re

import npc_cards as N

HEADER = "[Nemesis traits, from the DM Helper. Yours alone: never read out, quoted or shown; the party learns them in play.]"
MAX_LEADERS = 40
MAX_LINE = 900
REHAND_TURNS = 12
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{0,79}$")


# A lost defence held for a leader's Fortune (Build 2): the fight engine's line to the holder starts with this
# (nemesis-engine.js holdLine; test_nemeses.py keeps the two in step). The bridge lets the hit land when the reply to
# that prompt has ended: a "> Do: luck" line of the reply has run by then, and without one the dice stand.
HOLD_MARK = "Held for a nemesis's Fortune:"
PASS_LINE = {"form": "luck", "args": {"pass": True}, "n": 1, "text": "(code) a reply ended: a hit held for a nemesis's Fortune lands unless a luck line took it"}


def clean(raw):
    """The helper's list as the bridge keeps it: [{id, name, aliases, card, line}], bad entries left out."""
    out = []
    for r in raw if isinstance(raw, list) else []:
        if not isinstance(r, dict):
            continue
        name, line = str(r.get("name") or "").strip()[:120], " ".join(str(r.get("line") or "").split())[:MAX_LINE]
        if not name or not line:
            continue
        aliases = [str(a).strip()[:120] for a in (r.get("aliases") if isinstance(r.get("aliases"), list) else []) if str(a).strip()][:12]
        card = str(r.get("card") or "").strip().lower()
        out.append({"id": str(r.get("id") or name)[:40], "name": name, "aliases": aliases,
                    "card": card if SLUG.match(card) else "", "line": line})
        if len(out) >= MAX_LEADERS:
            break
    return out


def named(text, leaders):
    """The leaders whose name or an alias appears in the text as a whole word or phrase, in the order they first appear."""
    found = []
    for r in leaders:
        best = None
        for term in [r["name"]] + list(r.get("aliases") or []):
            if len(term) < 3:
                continue
            m = N._pattern(term).search(text or "")
            if m and (best is None or m.start() < best):
                best = m.start()
        if best is not None:
            found.append((best, r["name"].lower(), r))
    return [r for _, _, r in sorted(found, key=lambda x: (x[0], x[1]))]


def entry(r, sandbox=False):
    folder = "sandbox\\npcs\\" if sandbox else "npcs\\"
    tail = (f" Card: {folder}{r['card']}.md" if r.get("card")
            else f" No card yet: write one, then DM Helper nemesis {{op: \"card\", name: \"{r['name']}\", card: \"<its slug>\"}}.")
    return "- " + r["line"] + tail


class Recall:
    """What one conversation has been handed: a leader's line comes again only when it changed, or after
    REHAND_TURNS prompts (as a card's summary does)."""

    def __init__(self, rehand_turns=REHAND_TURNS):
        self.rehand_turns = rehand_turns
        self.reset()

    def reset(self):
        self.turn = 0
        self.handed = {}        # id -> (line, turn)

    def block(self, texts, leaders, first=False, sandbox=False, peek=False):
        """The block for the next prompt ("" when it names no leader). first: a new conversation, the memory
        starts over. peek: what it would be, with nothing remembered (the PC test)."""
        if first and not peek:
            self.reset()
        if not peek:
            self.turn += 1
        out = []
        for r in named("\n".join(t for t in texts if t), leaders or []):
            prev = self.handed.get(r["id"])
            if not peek and prev and prev[0] == r["line"] and self.turn - prev[1] < self.rehand_turns:
                continue
            out.append(entry(r, sandbox))
            if not peek:
                self.handed[r["id"]] = (r["line"], self.turn)
        return "\n".join([HEADER] + out) if out else ""
