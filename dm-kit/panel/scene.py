"""What the DM is told about what the players see (issue #25, Build 3, 2026-11-21; brief
project-files/briefs/dm-in-chat.md, "Build 3: the DM says what the players see").

- The "In view" block: made by the Malus Narrator module (inview.js) from the sender's own Foundry screen, it rides
  on that player's line. Here it is only checked and kept short.
- The scene mark: per DM conversation, "the table has not been told what the characters see here", with its reason.
  While it stands each prompt carries SET_SCENE; a reply with story in it (not only "> " lines) clears it.
- A late player: someone who logs in while a session is running, after AWAY_SECONDS or more away (an F5 does not
  count), gets a private catch-up asked for on the next turn (JOINED).
Pure: no Foundry, no Claude Code. Tested by test_scene_view.py through the bridge.
"""
import re

SET_SCENE = ("[Set the scene first: {why}. The table has not been told what the characters see here: who is in sight "
             "and the ways out come from the In view block's lines above its last line, \"Hidden from\", which is yours "
             "alone, as is anyone status or where marks out of every PC's sight. Table business "
             "(music, settings, how-to) does not need it: answer that and leave the scene for the first line spoken or "
             "done in the game.]")
VIEW_HEAD = "[In view of "
VIEW_MAX = 1500          # inview.js keeps a block near 900 characters; anything longer is cut, never passed on whole


def clean_view(v):
    """An "In view" block as the module made it, or "" for anything else."""
    v = str(v or "").strip()
    if not v.startswith(VIEW_HEAD):
        return ""
    return v if len(v) <= VIEW_MAX else v[:VIEW_MAX].rsplit("\n", 1)[0]

# why the scene is due (the mark's reason, in SET_SCENE)
NEW_SESSION = "a new session, and nothing has been told in it yet"
RESET = "the sandbox has just been reset"
NEW_MAP = 'the table is on a new map, "{scene}"'
FIGHT = "a fight has started"
OPENINGS = (NEW_SESSION, RESET)       # the session's opening: it covers everyone at the table, late joiners too


def has_story(text):
    """A reply the table reads as story: some line that is not a "> " line (rules, OOC answers, machine lines)."""
    return any(l.strip() and not l.strip().startswith(">") for l in str(text or "").splitlines())


GM_SCREEN = re.compile(r"^\s*GM Screen\b", re.I)


def new_place(scene):
    """A switch to this scene is a new place to describe: any map but the GM screen's (shown for the recap, a break
    and the end of the night)."""
    return bool(scene) and not GM_SCREEN.match(str(scene))


FIGHT_STARTED = re.compile(r"^\s*Combat started\b")      # combat.js's word to the DM when initiative is rolled


def table_views(views, mode, table_mode, pcs=None):
    """The "In view" block of each PC on the table's active scene (posted by watch.js with the table's state), for a
    turn that needs everyone's (a fight starting), or only those pcs' (a catch-up). Only the conversation of the space
    the table is in gets them."""
    if mode != table_mode or not isinstance(views, dict):
        return []
    first = lambda n: (str(n).split() or [""])[0].lower()          # "Miri" is the "Miri Starling" of the views
    want = None if pcs is None else {first(p) for p in pcs}
    return [v for v in (clean_view(b) for pc, b in sorted(views.items()) if want is None or first(pc) in want) if v]


AWAY_SECONDS = 600       # a login after less time away than this is a reload (F5), not someone joining
JOINED = ("[{pc} ({player}) has just joined. Give them a private catch-up in a whisper block: where the party is, who "
          "{pc} can see (the lines above \"Hidden from\" in {pc}'s In view block below), what has happened since the session "
          "began. Three to five lines.]")
JOINED_LINE = re.compile(r"^\[(\S.*?) \(.*\) has just joined\. Give them a private catch-up ", re.M)


def joined_in(prompt):
    """The PCs a prompt asks a catch-up for, as its JOINED lines name them."""
    return JOINED_LINE.findall(str(prompt or ""))


class Arrivals:
    """Who comes to the table while a session runs. A login is a catch-up due unless that player was away for less
    than AWAY_SECONDS. running: a session is under way and its opening has been told (before that, the opening
    covers everyone). The lines ride on the next turn (take); they never make a turn of their own."""

    def __init__(self):
        self.left, self.due = {}, []

    def presence(self, who, pc, on, t, running):
        if not who:
            return
        if not on:
            self.left[who] = t
            return
        gone = self.left.pop(who, None)
        if running and (gone is None or t - gone >= AWAY_SECONDS) and all(w != who for w, _ in self.due):
            self.due.append((who, pc or who))

    def opening(self):
        """The session's opening is due: it covers everyone already waiting for a catch-up."""
        self.due = []

    def take(self):
        """The catch-up lines due, and the PCs they are for."""
        due, self.due = self.due, []
        return [JOINED.format(pc=pc, player=who) for who, pc in due], [pc for _, pc in due]
