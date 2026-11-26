"""Token looks: the safety net (token art for known characters, Build 1, 2026-11-20).

Brief: project-files/briefs/token-art-known.md in the repo. When someone stops being a stranger, the DM does two
things in the same reply: Scene Maker `meet` (the token) and the NPC card (`met: true`, `token:`, `seen_as`).
This catches a missed half. The Malus Narrator module's looks.js reports the tied tokens (POST /looks-report);
just before each DM prompt the bridge asks lines() for what does not agree, and the lines ride in the DM Helper's
block:
  - a token shown as known whose card is missing, or whose card says met: false;
  - a card that turned met: true since the last prompt with no token tied to it;
  - (Build 2, 2026-11-26) named people of a book on a map with no card, shown as strangers by the sync: one line a map
    with the real names (the DM's eyes only), so the DM can meet {known: true} anyone the party already knows.
Each line is said once, and again only if it still stands REPEAT_TURNS prompts later.

Pure: no Foundry, no Claude, no files. Unit tests: test_looks.py.
"""
import time

REPEAT_TURNS = 20
REPORT_STALE = 10 * 60      # a report older than this (the table's window closed) says nothing


def card_dir(mode):
    return "sandbox\\npcs\\" if mode == "tutorial" else "npcs\\"


class Checker:
    """One per mode (campaign, tutorial). report() takes what looks.js sends; lines() is asked once per prompt."""

    def __init__(self, mode="campaign", repeat_turns=REPEAT_TURNS):
        self.mode = mode
        self.repeat_turns = repeat_turns
        self.tokens = None          # the last report: [{scene, token, id, slug, known, meet, how}]
        self.report_at = 0.0
        self.prev_met = None        # the met cards at the last prompt (None: none seen yet)
        self.turn = 0
        self.said = {}              # line key -> the turn it was said
        self.untied = set()         # cards that turned met: true with no token tied, while that still stands
        self.times = {}             # line key -> how often it was said

    def report(self, tokens, now=None):
        self.tokens = [t for t in (tokens or []) if isinstance(t, dict)]
        self.report_at = time.time() if now is None else now

    def lines(self, cards, now=None):
        """The lines for this prompt (maybe []). cards: npc_cards.load() of this mode's folder."""
        now = time.time() if now is None else now
        self.turn += 1
        met = {s for s, c in cards.items() if c.get("met")}
        fresh = self.tokens is not None and now - self.report_at < REPORT_STALE
        out = []
        if fresh:
            d = card_dir(self.mode)
            named = {}
            for t in self.tokens:
                if t.get("how") == "named" and not t.get("known") and t.get("named"):
                    named.setdefault(t.get("scene") or "?", []).append(t)
            for scene in sorted(named):
                ts = sorted(named[scene], key=lambda t: str(t.get("id")))
                who = "; ".join(f"\"{t.get('token') or 'Stranger'}\" [{t.get('id')}] is {t.get('named')}" for t in ts)
                out.append((f"named:{scene}:" + ",".join(str(t.get("id")) for t in ts),
                            f"On \"{scene}\", named people of the book with no NPC card show as strangers: {who}. "
                            f"If the party already knows one: meet {{who: \"<id>\", known: true}}; card each when the party meets them."))
            for t in self.tokens:
                if not t.get("known"):
                    continue
                slug, name, scene = t.get("slug"), t.get("token") or "?", t.get("scene") or "?"
                if not slug or slug not in cards:
                    out.append((f"nocard:{t.get('id')}",
                                f"Token \"{name}\" on \"{scene}\" is shown as known but has no NPC card"
                                + (f" ({d}{slug}.md is not on file)" if slug else "")
                                + f": make the card with met: true, or meet {{who: \"{name}\", known: false}} if that was a mistake."))
                elif not cards[slug].get("met"):
                    out.append((f"unmet:{slug}:{t.get('id')}",
                                f"Token \"{name}\" on \"{scene}\" is shown as known, but its card {d}{slug}.md says met: false: "
                                f"set met: true (or meet {{who: \"{name}\", known: false}} if that was a mistake)."))
            tied = {t.get("slug") for t in self.tokens if t.get("slug")}
            if self.prev_met is not None:
                self.untied |= met - self.prev_met
            self.untied = {s for s in self.untied if s in met and s not in tied}
            for slug in sorted(self.untied):
                n = cards[slug].get("name") or slug
                out.append((f"untied:{slug}",
                            f"Card {d}{slug}.md is now met: true but no token is tied to it: if {n} is on a map, "
                            f"meet {{who: \"<their token's name>\", card: \"{slug}\"}}."))
        if fresh or self.prev_met is None:
            self.prev_met = met
        said = []
        for key, line in out:
            last = self.said.get(key)
            if last is not None and self.turn - last < self.repeat_turns:
                continue
            if key.startswith("untied:") and self.times.get(key, 0) >= 2:
                continue                  # someone met with no map: said once, and once more 20 prompts later
            self.said[key] = self.turn
            self.times[key] = self.times.get(key, 0) + 1
            said.append(line)
        # what no longer stands is forgotten, so it is said again if it comes back
        keys = {k for k, _ in out}
        for k in [k for k in self.said if fresh and k not in keys]:
            del self.said[k]
            self.times.pop(k, None)
        return said
