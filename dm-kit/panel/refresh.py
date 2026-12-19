"""Fresh conversations in one night (2026-11-20, brief project-files/briefs/dm-fresh-conversations.md).

Every request to the DM re-sends its whole conversation, so a long night costs more each hour. The
bridge (bridge.py DM._refresh) therefore starts a fresh DM conversation by itself, at a quiet
moment, once the conversation has grown about 90K tokens: the outgoing DM brings the records up to
date and writes a handover note, and the fresh one starts from that note, the last ten exchanges
and tonight's whispers, word for word. The table notices nothing.

This file is the pure part: the settings, when a refresh is due, the seams and the blocks, what the
table's state posts say (TableWatch), the prompts, the last exchanges, and the check on the note.
Nothing here knows Foundry, Claude or a campaign. Test: python -m unittest test_refresh -v
"""
import json
import os
import re
import time

DEFAULTS = {
    "on": True,                       # refresh by itself; POST /refresh works either way
    "grow_tokens": 90000,             # due once the conversation grew this much since its start-up turn ended
    "hard_grow_tokens": 180000,       # no seam needed past this: the next idle moment no block forbids
    "quiet_seconds": 120,             # a seam: this long with nobody typing or rolling and the DM silent
    "break_share": 0.5,               # at a break this share of grow_tokens is enough
    "keep_exchanges": 10,             # exchanges handed over word for word
    "handover_timeout_seconds": 180,  # the handover turn, and the start-up turn, must end inside this
    "retry_minutes": 10,              # after a failed try, not again before this
    "max_failures": 2,                # failed tries in a row before it stops for the night
}
WHISPER_SECONDS = 120     # a private whisper exchange this recent blocks a refresh
TIME_SEAM_SECONDS = 3600  # game time moving this much is a seam
ACTIVE_SECONDS = 3600     # nobody has typed, rolled or moved for this long: the table has stopped, no refresh
MIN_NOTE_CHARS = 500      # a shorter handover note is not accepted
BASE_GUESS = 80000        # a conversation from before this build has no measured start: assume this
WHISPERS_MAX_CHARS = 12000

SEAMS = ("break", "fight end", "scene change", "time passed", "quiet")
KINDS = ("handover", "startup")   # unprompted turns: no history entry, nothing shown or spoken


# ---------- settings ----------
def load_config(path):
    """refresh-config.json, read on each use; made with the defaults if missing. A bad value falls back
    to its default, so a bad edit never stops the bridge."""
    c = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            data = json.load(f)
        if isinstance(data, dict):
            for k, v in data.items():
                d = DEFAULTS.get(k)
                if d is None:
                    continue
                if isinstance(d, bool):
                    if isinstance(v, bool):
                        c[k] = v
                elif isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0:
                    c[k] = v
    except FileNotFoundError:
        try:
            tmp = path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(DEFAULTS, f, indent=1)
            os.replace(tmp, path)
        except Exception:
            pass
    except Exception:
        pass
    return c


# ---------- what a DM reply says ----------
ROLL_ASK = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*(?:Test\b|Roll[ \t]+for\b|Combat[ \t]*:[ \t]*start\b)", re.I | re.M)
FIGHT_END = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*Combat[ \t]*:[ \t]*end\b", re.I | re.M)
FIGHT_START = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*Combat[ \t]*:[ \t]*start\b", re.I | re.M)
FIGHT_SAID_SECONDS = 3 * 3600   # a fight the DM started and never ended stops counting after this
READY = re.compile(r"\(\s*(?:ready|handover written)\s*\)", re.I)


def asks_for_roll(text):
    """The reply asked for a roll the table hasn't made yet: a test, a world roll, or a fight starting."""
    return bool(ROLL_ASK.search(str(text or "")))


def ends_fight(text):
    return bool(FIGHT_END.search(str(text or "")))


def starts_fight(text):
    return bool(FIGHT_START.search(str(text or "")))


# ---------- when ----------
def growth(ctx, base):
    if not isinstance(ctx, (int, float)) or not isinstance(base, (int, float)):
        return None
    return max(0, ctx - base)


def open_seam(seams, table_state, last_activity, last_reply_end, c, now):
    """The seam the conversation is at now, or None: a break, a fight just ended, a scene change,
    game time passing (each recorded since the last turn began), or quiet_seconds of nobody typing or
    rolling and the DM silent."""
    if table_state == "break":
        return "break"
    for s in ("fight end", "scene change", "time passed"):
        if s in (seams or {}):
            return s
    q = c["quiet_seconds"]
    if q and now - max(last_activity or 0, last_reply_end or 0) >= q:
        return "quiet"
    return None


def blocks(f, now):
    """Why no refresh may happen now (empty: none). Holds at any size, and for an asked refresh too."""
    out = []
    if not f.get("idle"):
        out.append("a turn is running or waiting")
    if f.get("fight"):
        out.append("a fight is on")
    if f.get("table_state") == "huddle":
        out.append("the table is in a huddle")
    if f.get("table_state") == "ready":       # ready.py: the "everyone's ready" turn must not wait on a refresh
        out.append("a ready check is open")
    if f.get("roll_pending"):
        out.append("a roll was asked for and has not come back")
    if f.get("held"):                          # gather.py: players' lines wait for another player to finish typing
        out.append("lines held")
    w = f.get("last_whisper_t")
    if w and now - w < WHISPER_SECONDS:
        out.append("a private whisper exchange is under way")
    return out


def decide(f, c, now):
    """Whether to refresh now: the reason ("asked", "hard line" or a seam), or None.
    f: idle, fight, table_state, roll_pending, last_whisper_t, seams {name: t}, last_activity,
    last_reply_end, ctx, base, asked, failures, last_fail_t, has_conversation, elsewhere (the table's
    active scene belongs to the other mode: only an asked refresh goes ahead), stale (unused for more than
    the 8-hour rule: never, not even asked)."""
    if not f.get("has_conversation"):
        return None
    if f.get("stale"):
        return None                       # an earlier night's: the next message starts a fresh conversation anyway
    if blocks(f, now):
        return None
    if f.get("asked"):
        return "asked"
    if not c["on"]:
        return None
    if f.get("elsewhere"):
        return None                       # the table is on the other mode's scene: no next request may come tonight
    if now - (f.get("last_activity") or 0) >= ACTIVE_SECONDS:
        return None                       # the table has stopped (or the bridge has just started): no next request yet
    if f.get("failures", 0) >= c["max_failures"]:
        return None                       # stopped for the night
    if f.get("failures") and now - (f.get("last_fail_t") or 0) < c["retry_minutes"] * 60:
        return None
    g = growth(f.get("ctx"), f.get("base"))
    if g is None:
        return None
    if g >= c["hard_grow_tokens"]:
        return "hard line"
    seam = open_seam(f.get("seams"), f.get("table_state"), f.get("last_activity"), f.get("last_reply_end"), c, now)
    if seam == "break" and g >= c["grow_tokens"] * c["break_share"]:
        return "break"
    if seam and g >= c["grow_tokens"]:
        return seam
    return None


# ---------- what the table's state posts say (watch.js, every few seconds) ----------
SPACE_MODE = {"sandbox": "tutorial", "campaign": "campaign"}


def post_mode(st):
    """The mode of the table's active scene from a state post: "mode" (2026-11-20), else the older "space"."""
    m = (st or {}).get("mode")
    if m in ("campaign", "tutorial"):
        return m
    return SPACE_MODE.get((st or {}).get("space"))


class TableWatch:
    """The active scene's mode, whether a fight is on there, and the seams the posts show."""

    def __init__(self):
        self.mode = None
        self.scene = None
        self.combat = False
        self.combat_known = False
        self.world_time = None
        self.time_mark = None

    def fight(self, mode):
        return bool(self.combat and self.mode == mode)

    def update(self, st, now=None):
        """Read one state post. Returns [(mode or "all", seam)]."""
        st = st if isinstance(st, dict) else {}
        out = []
        mode = post_mode(st) or self.mode
        scene = st.get("scene")
        if scene and self.scene is not None and scene != self.scene:
            out.append(("all", "scene change"))
        if scene:
            self.scene = scene
        if "combat" in st:
            on = bool(st["combat"])
            if self.combat and not on and self.mode:
                out.append((self.mode, "fight end"))
            self.combat, self.combat_known = on, True
        wt = st.get("worldTime")
        if isinstance(wt, (int, float)) and not isinstance(wt, bool):
            if self.time_mark is None or mode != self.mode:
                self.time_mark = wt            # each space keeps its own calendar: a switch is no time passing
            elif abs(wt - self.time_mark) >= TIME_SEAM_SECONDS:
                out.append((mode, "time passed"))
                self.time_mark = wt
            self.world_time = wt
        self.mode = mode
        return out


# ---------- the last exchanges and tonight's whispers ----------
def _hm(t):
    try:
        return time.strftime("%H:%M", time.localtime(float(t)))
    except Exception:
        return "?"


def exchanges(history, n, drop_unanswered=False):
    """The last n exchanges of the panel history: each is the player and roll entries since the DM's
    reply before, and the DM's reply (a reply shown in two parts counts once). Notes and errors are left
    out. drop_unanswered: leave out player entries after the last DM reply (the next prompt carries them)."""
    groups, cur = [], []
    for e in history or []:
        if not isinstance(e, dict):
            continue
        role = e.get("role")
        if role in ("player", "roll"):
            cur.append(e)
        elif role == "dm":
            if e.get("follows") and groups and not cur:
                groups[-1].append(e)
            else:
                cur.append(e)
                groups.append(cur)
                cur = []
    if cur and not drop_unanswered:
        groups.append(cur)
    return groups[-n:] if n > 0 else []


def _entry_line(e):
    role, text = e.get("role"), str(e.get("text") or "").strip()
    at = _hm(e.get("t"))
    if role == "dm":
        return f"DM ({at}): {text}"
    if role == "roll":
        return f"Roll ({at}): {text}"
    if e.get("private"):
        return f"Player, PRIVATE from {e.get('who') or 'a player'} to the DM ({at}): {text}"
    return f"Player ({at}): {text}"


def render_exchanges(groups):
    if not groups:
        return ""
    parts = ["[The last exchanges, word for word, from the panel's record. The table saw the DM lines "
             "(whispers are cut out of them, see below); a PRIVATE line was seen only by its sender.]"]
    for i, g in enumerate(groups, 1):
        parts.append(f"--- exchange {i} of {len(groups)} ---")
        parts += [_entry_line(e) for e in g]
    return "\n".join(parts)


def render_whispers(ws, max_chars=WHISPERS_MAX_CHARS):
    """Tonight's whispers both ways, newest kept when there are too many."""
    lines = []
    for w in ws or []:
        if not isinstance(w, dict) or not str(w.get("text") or "").strip():
            continue
        text = str(w["text"]).strip()
        if w.get("dir") == "in":
            lines.append(f"- {_hm(w.get('t'))}, {w.get('who') or w.get('pc') or 'a player'} to you, privately: {text}")
        else:
            to = " and ".join(w.get("to") or ["?"])
            lines.append(f"- {_hm(w.get('t'))}, you to {to}, privately: {text}")
    if not lines:
        return ""
    kept, size = [], 0
    for l in reversed(lines):
        if kept and size + len(l) > max_chars:
            break
        kept.append(l)
        size += len(l)
    kept.reverse()
    head = ("[Tonight's whispers, both ways, word for word. Each was for that one PC's player: keep it from "
            "the others.]")
    more = len(lines) - len(kept)
    if more:
        head += f"\n({more} older whisper{'s' if more != 1 else ''} not shown: they are in panel\\whispers.json and the action log.)"
    return head + "\n" + "\n".join(kept)


# ---------- the files ----------
def note_rel(mode):
    """The handover note's path from the DM's folder (as the DM writes it)."""
    return "sandbox/handover.md" if mode == "tutorial" else "panel/handover/campaign.md"


def note_ok(path, since):
    """(accepted?, why not). The note must be newer than the handover turn's start and at least
    MIN_NOTE_CHARS long."""
    try:
        if not os.path.isfile(path):
            return False, "no note was written" if not os.path.exists(path) else "the note path is not a file"
        if os.path.getmtime(path) < since - 1:
            return False, "the note is older than the handover"
        with open(path, encoding="utf-8", errors="replace") as f:
            n = len(f.read().strip())
        if n < MIN_NOTE_CHARS:
            return False, f"the note is too short ({n} characters)"
        return True, ""
    except Exception as e:
        return False, f"the note could not be read ({e.__class__.__name__})"


def read_note(path, max_age_seconds, now=None):
    """Tonight's note, or "" when there is none or it is older than max_age_seconds."""
    now = time.time() if now is None else now
    try:
        if not os.path.isfile(path) or now - os.path.getmtime(path) > max_age_seconds:
            return ""
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read().strip()
    except Exception:
        return ""


# ---------- the prompts ----------
NOTE_HEADINGS = """\
## Now
Place, in-game date and hour, weather and light; the real clock time the session began and the last break.
## On the table
The scene that is up, what is hidden on it and why, sound you set by hand.
## Who is here
Each NPC present: what they just said, what they want right now, what they hide, how they stand to each PC, their card path.
## Each PC
Where they are, what their player last said they do, what they are in the middle of, what was asked of them and not answered. Facts only, never a feeling or an intention.
## The question on the table
The last thing you asked, and of whom.
## This scene so far
Two to four lines for the scene still running (tonight's earlier scenes are in your scene summaries).
## Promises, threats, deals and lies made tonight
With where each is now recorded.
## Rolls
Banked results, hidden rolls made and what they showed, anything pending.
## Secrets in play
What each PC alone knows from tonight; what none of them knows yet.
## Rulings and made-up facts tonight
Names, prices, with where each is recorded.
## Spotlight
Who acted last, who has had least.
## Your next moves
The complication you had ready, watches armed, a clock about to move.
## Unfinished
Any tool work begun and not done."""

# The tidy-up of the notes code filed from the DM's [note] blocks (do-lines Build 2, notes.py): rough until folded here
FOLD = {
    "campaign": ("; fold each card's \"Notes from play (to file)\" into its proper sections and empty it, and file "
                 "the lines under \"To file (notes from play)\" at the end of `campaign-log.md` where they belong, then "
                 "empty that section too"),
    "tutorial": ("; fold each sandbox card's \"Notes from play (to file)\" into its proper sections and empty it, and "
                 "tidy the notes code filed under \"Notes\" in `sandbox/sandbox-log.md`"),
}
RECORDS = {
    "campaign": ("`campaign-log.md` (Current Situation, open plot threads, \"Rulings and improvised facts\"), "
                 "the NPC cards that changed tonight (`npcs/`) and the open accounts (DM Helper `accounts`)" + FOLD["campaign"]),
    "tutorial": ("`sandbox/sandbox-log.md` (\"Now\" and \"Notes\"), the sandbox NPC cards that changed tonight "
                 "(`sandbox/npcs/`) and the open accounts (DM Helper `accounts` with `space: \"sandbox\"`)" + FOLD["tutorial"]),
}
READING = {
    "campaign": "read `campaign-log.md` and `campaign-arc.md` in full, and call the DM Helper's `status`",
    "tutorial": ("read `sandbox/SANDBOX.md` and `sandbox/sandbox-log.md` in full, and call the DM Helper's "
                 "`status` with `space: \"sandbox\"`"),
}
# With the table's state handed over (do-lines Build 1, decision 5), the start-up prompt does not ask for status
READING_WITH_STATE = {
    "campaign": "read `campaign-log.md` and `campaign-arc.md` in full (the DM Helper's `status` is below: do not call it)",
    "tutorial": ("read `sandbox/SANDBOX.md` and `sandbox/sandbox-log.md` in full (the DM Helper's `status` is below: "
                 "do not call it)"),
}


def handover_prompt(mode, clock="", waiting=()):
    """waiting: what code filed and the DM must fold (notes.waiting), named so no card is missed."""
    note = note_rel(mode)
    fold = (f"   These have notes to fold now: {'; '.join(waiting)}." if waiting else "")
    return "\n".join(x for x in (clock,
        "[Handover. Nobody typed this, and nobody at the table sees your answer.]",
        "This conversation is about to be refreshed to save usage: in a minute a fresh conversation takes over "
        "and the same night carries on. Nothing is said to the table, now or then.",
        f"1. First bring the records up to date, as in the hourly update: {RECORDS.get(mode, RECORDS['campaign'])}.",
        fold,
        f"2. Then write the handover note for the fresh you with the Write tool to `{note}` (replace what is there). "
        "It is GM only, at most about 6 KB, facts in plain lines under these headings:",
        NOTE_HEADINGS,
        "3. Then answer only: > (handover written)",
        "Write nothing for the table and call nothing the table would see or hear (no narration, scene, sound, "
        "music, handout or chat). Rule Zero holds in the note too: what the players said and did, never a PC's "
        "thought, feeling or plan.") if x)


def startup_prompt(mode, note, groups, whispers, why="refresh", clock="", extras=(), state="", tonight=""):
    """The fresh conversation's first prompt. why: "refresh" (the bridge's own handover) or "lost"
    (the last conversation could not be resumed). state: the table's state block (do_lines.state_block), or "" when
    the status did not come in time (then the prompt asks the DM to call it, as before). tonight: tonight's scene
    summaries word for word (world_cards.tonight_block, world cards #114), right after the note."""
    reading = (READING_WITH_STATE if state else READING)
    if why == "lost":
        head = ("[Fresh conversation, same night: the last one could not be resumed. Nobody typed this, and "
                "nobody at the table sees your answer.]")
    else:
        head = ("[Fresh conversation, same night. Nobody typed this, and nobody at the table sees your answer.]\n"
                "Your last conversation grew long, so it was refreshed to save usage. You wrote the handover note "
                "below a minute ago.")
    body = [clock, head,
            "The night is carrying on: this is NOT a new session. Before the next message, "
            f"{reading.get(mode, reading['campaign'])}.",
            "Do NOT give a recap, reset Fortune, run session zero, open the session or the recap handout, describe the scene again "
            "or mention any of this to the table. Your next reply carries on from the last exchange below as if "
            "nothing had happened.",
            "Trust the note and the records over a guess. If something the players ask about is in neither, say "
            "\"I don't have that in my notes\" out of character rather than invent it.",
            "Then answer only: > (ready)"]
    if note:
        body.append(f"[Tonight's handover note, from {note_rel(mode)}]\n{note}")
    else:
        body.append("[There is no handover note from tonight: the records, the exchanges below and status are "
                    "what you have.]")
    if tonight:
        body.append(tonight)
    ex = render_exchanges(groups)
    if ex:
        body.append(ex)
    wh = render_whispers(whispers)
    if wh:
        body.append(wh)
    body += [x for x in extras if x]
    if state:
        body.append(state)
    return "\n\n".join(x for x in body if x)


def squeeze_block(mode, note_exists, groups):
    """On the next prompt after Claude Code squeezed (compacted) the conversation by itself."""
    plan = "`sandbox/SANDBOX.md`" if mode == "tutorial" else "`campaign-arc.md`"
    lines = ["[Your conversation was just squeezed: Claude Code condensed it to make room, so what you remember of "
             "tonight may now be a summary. Nobody typed this.]",
             f"Before you answer: read {plan} again"
             + (f", read tonight's handover note `{note_rel(mode)}`" if note_exists else "")
             + ", and call the DM Helper's `status`" + (" with `space: \"sandbox\"`" if mode == "tutorial" else "")
             + ". Then answer the message below as usual."]
    ex = render_exchanges(groups)
    if ex:
        lines.append(ex)
    return "\n".join(lines)


NOT_REFRESHED = ("[Nobody typed this: the refresh did not happen, so this conversation simply carries on. "
                 "Answer as usual.]")


def k(n):
    return f"{round((n or 0) / 1000)}K"
