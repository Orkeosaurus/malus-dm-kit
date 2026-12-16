"""A rolled character for recurring NPCs, the bridge's side (issue #96, brief project-files/briefs/npc-quirks.md).

An improvised NPC who gets a card is rolled a small character once, from the books' own tables, by the DM Helper's
`quirks` action in the table GM's window. This file is what the bridge needs for it; pure apart from the card files
it reads and the one line it blanks (no Foundry, no Claude; test_quirks.py):

- notes.py marks a card `rolled: owed` when it files a `[card]` block for an improvised person, and on a first
  `meet` (npc_cards.owed decides).
- Pass.run, before a DM prompt: the `owed` cards of that conversation's own card folder go to the helper as Do lines
  in one chore (the bridge's run_chore). The helper rolls and posts its answer to POST /rolled itself, so rolled.py
  writes the card. No GM window: the cards stay `owed` and are tried at the next prompt. The pass then reads the cards
  again and gives one line a rolled card for the DM Helper's block of that prompt (told_line).
- card_info, GET /quirks?mode=&card=: what the helper must know of a card before it rolls (it cannot read files):
  the name, the actor, the words that say what they are, what is rolled already, and what is taken on the other
  living cards of that space (no doubles).
- clear_owed, POST /quirks {mode, card, clear: true}: the helper found the person is a creature by their actor, so
  the card is owed nothing after all.

A card with any `rolled:` value but `owed` is never rolled by code; whoever writes first wins (rolled.py).
"""
import os
import re

import notes as NT
import npc_cards as N
import rolled as RL

ACTION = "quirks"
UNIQUE = ("trait", "motivation", "ambition", "quirk", "looks", "manner")    # no doubles on these lines
BACKOFF_SECONDS = 300          # after a chore nobody answered, the next prompts do not wait again for this long
WAIT_SECONDS = 12              # how long a prompt waits for the roll (a card not rolled in time is told next prompt)
MAX_TRIES = 3                  # refusals before the pass leaves a card to the DM's own call
MAX_A_PASS = 4                 # owed cards rolled before one prompt; the rest at the next
TOLD = "Rolled by code for {name} ({rel}), true and yours alone, never read out: {lines}. What the table has already seen of them stands."
TOLD_HIRELING = "{name}'s card ({rel}) now carries the lines their hire rolled, yours alone: {lines}."
NO_SPECIES = (' No eyes, hair or Dooming line: code read no species with tables of its own off a token tied to the card. '
              'DM Helper quirks {{card: "{slug}", species: "<species>"}} adds them when it matters.')


def plain(text):
    """A rolled line's text without its book and roll: "Gloomy (Up in Arms p. 116, roll 68)" -> "gloomy"."""
    return re.sub(r"\s+", " ", re.sub(r"\s*\([^()]*\broll \d+[^()]*\)\s*$|\s*\((?:Up in Arms|Core|GM Screen)[^()]*\)\s*$", "",
                                      str(text or ""))).strip().lower()


def _cards(paths):
    return N.load(paths.cards)


def owed_slugs(paths):
    """The slugs whose card says `rolled: owed`, oldest file first."""
    cards = [c for c in _cards(paths).values() if c.get("rolled") == "owed"]
    return [c["slug"] for c in sorted(cards, key=lambda c: (c.get("mtime", 0), c["slug"]))]


def mark_new(paths):
    """A card written from the template by hand (the Write tool, no [card] block, a meet by tool call) has a blank
    `rolled:` line: when it is owed a character (npc_cards.owed), say so on it. A card from before #96 has no such
    line and is left alone: people already in play keep what they are. The slugs marked."""
    done = []
    for c in _cards(paths).values():
        if not c.get("rolled_blank") or not N.owed(c):
            continue
        path = os.path.join(paths.cards, c["slug"] + ".md")
        try:
            new = NT.set_meta(NT._read(path), {"rolled": "owed"})
            if new is not None:
                NT.write_whole(path, new)
                done.append(c["slug"])
        except Exception:
            continue
    return done


def taken(paths, but=None):
    """What the other living cards of this space already hold on the no-doubles lines: {line: [plain text]}."""
    out = {k: [] for k in UNIQUE}
    for c in _cards(paths).values():
        if c["slug"] == but or str(c.get("status") or "alive").strip().lower() != "alive":
            continue
        for label, text in N.rolled_lines(c):
            if label.lower() in out and plain(text) and plain(text) not in out[label.lower()]:
                out[label.lower()].append(plain(text))
    return out


def card_info(paths, slug):
    """GET /quirks: what the helper needs of one card. {"ok": False, "why"} for no slug; {"exists": False} for no card."""
    slug = str(slug or "").strip().lower()
    if not NT.SLUG.match(slug):
        return {"ok": False, "why": "card is a card's slug (lower case letters, digits and hyphens)"}
    path = os.path.join(paths.cards, slug + ".md")
    try:
        text = NT._read(path)
        card = N.parse(text, path)
    except OSError:
        return {"ok": True, "exists": False, "slug": slug, "rel": paths.card_rel(slug)}
    except Exception as e:
        return {"ok": False, "why": f"{paths.card_rel(slug)} does not read as a card ({e})"}
    value, lines = RL.read(text)
    return {"ok": True, "exists": True, "slug": slug, "rel": paths.card_rel(slug), "sandbox": bool(paths.sandbox),
            "name": card["name"], "aliases": card["aliases"], "role": card["role"], "seen_as": card["seen_as"],
            "actor": "" if card["actor"].startswith("<") else card["actor"], "source": card["source"],
            "status": card["status"], "met": card["met"], "value": value, "lines": [list(l) for l in lines],
            "improvised": card["source"].strip().lower().startswith("improvised"),
            "creature_words": N.creature_words(card),
            "taken": taken(paths, but=slug)}


def do_line(slug):
    """The Do line that has the helper roll one owed card."""
    return f'> Do: DM Helper {ACTION} {{"card": "{slug}", "owed": true}}'


def told_line(paths, slug):
    """The DM's line for a card code has just rolled, or None (no card, or no lines on it)."""
    path = os.path.join(paths.cards, slug + ".md")
    try:
        text = NT._read(path)
        card = N.parse(text, path)
    except Exception:
        return None
    value, lines = RL.read(text)
    if value not in ("character", "hireling") or not lines:
        return None
    mine = [(k, v) for k, v in lines if not k.lower().startswith("nemesis")]
    if not mine:
        return None
    form = TOLD_HIRELING if value == "hireling" else TOLD
    line = "- " + form.format(name=card["name"], rel=paths.card_rel(slug), lines="; ".join(f"{k}: {v}" for k, v in mine))
    if value == "character" and not any(k.lower() in ("eyes", "hair", "feature", "dooming") for k, _ in mine):
        line += NO_SPECIES.format(slug=slug)
    return line


def clear_owed(paths, slug):
    """Take `owed` off a card the helper will not roll (a creature by its actor): the line goes, never "none",
    so the nemesis build may still write its own. True when the card was changed."""
    path = os.path.join(paths.cards, slug + ".md")
    try:
        text = NT._read(path)
        if RL.read(text)[0] != "owed":
            return False
        # the whole line goes: a blank one would be marked owed again by mark_new; rolled.py puts the line back
        new, n = re.subn(r"(?mi)^rolled[ \t]*:[ \t]*owed[^\n]*\n", "", text, count=1)
        if not n:
            return False
        NT.write_whole(path, new)
        return True
    except Exception:
        return False


class Pass:
    """The owed pass of one DM conversation's mode. run() before a prompt: the lines to tell the DM (may be [])."""

    def __init__(self, log=None):
        self.log = log or (lambda s: None)
        self.seen = set()          # slugs seen owed and not yet told: a roll that lands after the wait is still told
        self.after = 0.0           # no chore before this time (a chore nobody answered)
        self.tries = {}            # slug -> refusals: after MAX_TRIES the card waits for the DM's own call

    def run(self, paths, blocked, run_chore, now):
        """paths: the conversation's own records. blocked: why no change can reach the table now, or None.
        run_chore(lines, wait) -> one result a line ("ok: ...", "failed: ..."), or None when nobody answered.
        Never raises."""
        try:
            return self._run(paths, blocked, run_chore, now)
        except Exception as e:
            self.log(f"quirks: the owed pass failed: {e!r}")
            return []

    def _run(self, paths, blocked, run_chore, now):
        marked = mark_new(paths)
        if marked:
            self.log(f"quirks: marked owed (a card written by hand): {', '.join(marked)}")
        owed = owed_slugs(paths)
        if not owed and not self.seen:
            return []
        self.seen.update(owed)
        todo = [s for s in owed if self.tries.get(s, 0) < MAX_TRIES][:MAX_A_PASS]
        if todo and blocked is None and now >= self.after:
            res = run_chore([do_line(s) for s in todo], WAIT_SECONDS)
            if res is None:
                self.after = now + BACKOFF_SECONDS
                self.log(f"quirks: nobody answered for {', '.join(todo)}: they stay owed; no wait for {BACKOFF_SECONDS} s")
            else:
                for slug, r in zip(todo, res):
                    if not str(r or "").lower().startswith("ok"):
                        self.tries[slug] = self.tries.get(slug, 0) + 1
                        last = " (not tried again by itself: the DM's own quirks call still rolls it)" if self.tries[slug] >= MAX_TRIES else ""
                        self.log(f"quirks: {slug} stays owed{last}: {str(r)[:200]}")
        out = []
        still = set(owed_slugs(paths))
        for slug in sorted(self.seen - still):
            line = told_line(paths, slug)
            if line:
                out.append(line)
            self.seen.discard(slug)
        return out
