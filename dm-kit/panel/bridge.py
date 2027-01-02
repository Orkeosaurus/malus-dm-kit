"""Malus DM bridge.

Connects the "Talk to the DM" panel in Foundry to Claude Code running in the
background (headless, on Dustin's Claude subscription; no API key).

  pythonw bridge.py          run the bridge (Start Malus does this)

What it answers on http://127.0.0.1:30777, and every system it runs in full: the docstring of bridge_routes.py.

This file holds the settings, the paths and the state every part shares, the DM's core (a conversation, its history,
its start and end) and main(). The rest is split by job (2026-12, brief project-files/briefs/split-bridge-and-fight.md):

  bridge_routes.py    Every address the panel, the players' windows and the PC tests ask: the web server's own part.
  bridge_say.py       A line typed at the DM: in, held for the table (gather.py), sent on; who is at the table; the
                      table hand's state and Check Malus's health block.
  bridge_seat.py      The game with no Gamemaster window open: the hidden login kept in (login_watch.py), the table's lines
                      read on from where the last window stopped, whose the owner's seat is.
  bridge_gate.py      The gatekeeper (gate.py): a typed line sorted before it reaches the DM, the table's chores.
  bridge_rule_zero.py The Rule Zero check (rule_zero.py): what the DM and its desks write is read before the table sees
                      it, and a line that acts for a player character is cut.
  bridge_old_facts.py Old facts (old_records.py, old_facts.py): a question about an earlier session gets the record lines
                      that speak of it, and the DM's answer is held against the records before the table sees it.
  bridge_turns.py     The DM's turns, one at a time: a prompt out, its end waited for, quiet and together turns.
  bridge_prompt.py    What stands around the players' words in a prompt: night, scene, cards, papers, pages, Do lines,
                      Foundry's tracker in a fight (tracker.py).
  bridge_reader.py    Claude Code itself: started, its stream read, the reply cut into beats and shown.
  bridge_overtaken.py A reply the news overtook is not shown; a test's results wait a moment for one another
                      (overtaken.py).
  bridge_dying.py     A character's Death waits for their player's word on Fate: nobody is told dead before it (dying.py).
  bridge_do.py        What a reply asks code to do: `> Do:` lines, XP awards (awards.py), notes and world cards
                      (notes.py).
  bridge_refresh.py   A fresh conversation (refresh.py): its seams, the handover note, the start-up turn.
  bridge_eyes.py      What happens in Foundry (watch.py): events, alerts, the quiet timer, the chat screen, the
                      scribe's rounds.
  bridge_opening.py   The session's start: the ready check (ready.py), session zero before it (session_zero.py), the
                      opening (opening.py); the table on a break and back.
  bridge_fight.py     The fight desk (fight_desk.py): a fight told by its own short conversation.
  bridge_blows.py     Routine blows told by code (blows.py).
  bridge_rolls.py     The roll desk (roll_desk.py): a test's result told by the warm Haiku, or held for the DM.
  bridge_nudges.py    The roll desk's other two jobs: a quiet table, and a watch that goes off.
  bridge_whispers.py  Private whispers: kept from the table, listed for the window that delivers them; a reply's
                      Handout lines.
  bridge_dark_voice.py Corruption whispers (dark_voice.py): when something may whisper to a corrupted PC, and its bargain.
  bridge_handouts.py  The players' papers (handouts.py): listed, moved, read, read aloud.
  bridge_tastes.py    What each player enjoys (tastes.py) and spotlight moments (spotlight.py).
  bridge_records.py   The records the DM Helper and the panel ask for: nemeses, rolled characters, guide parts, world
                      cards, matching by meaning, the Tone line, adventures.
  bridge_sandbox.py   The test sandbox: its reset, findings, the tutorial run, the sandbox check.
  bridge_practice.py  Practice nights (practice.py): the stand-ins started, stopped and shown.
  bridge_magi.py      The MAGI board's feed (magi.py): what each mind is doing, for logs\\magi.json.
  bridge_vote.py      The MAGI vote on big calls (magi_vote.py): held, kept, and told on top of the next reply.
  bridge_stopped.py   The DM stops (dm_stopped.py): the table is told why and when it is back; how much of the
                      Claude plan is used.

The rules of the parts:
  - A part writes every name of the bridge as `B.<name>` (`import bridge as B`), its own ones too: a test that swaps
    `bridge.X`, and main() setting ENGINE, then reach every part. Its own imports are at its top.
  - The DM's methods sit in a part's `...Part` class; DM below is made of them. They call each other through self.
  - Everybody outside (tests, tools) imports bridge, never a part: a part alone cannot be imported first.
  - A new name of a part is added to its import line above DM. A new shared setting goes here, above that block.
  - A part's top level may read a setting of this file, never another part's name.
  - The modules imported below stay, those only a part uses too: tests reach them as `bridge.NT`. A test swaps a name
    inside such a module, never `bridge.NT` itself: a part has its own import of it.
"""
import glob, hashlib, json, os, queue, re, select, shutil, socket, subprocess, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

# Nothing of ours on C: (2026-12-25, brief off-c.md): temporary files on J:, for this and all it starts (the DM's Claude
# Code, the voice, a practice night's windows). Before the imports below: voice.py makes its folder as it loads.
if os.path.isdir(r"J:\Malus"):
    tempfile.tempdir = os.environ["TEMP"] = os.environ["TMP"] = r"J:\Malus\Temp"
    os.makedirs(tempfile.tempdir, exist_ok=True)

HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)                       # the Malus DM folder (CLAUDE.md lives there)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(DM_DIR, "voice"))
import voice  # noqa: E402
import watch as W  # noqa: E402
from beats import split_beats  # noqa: E402
import local_model as L  # noqa: E402
import scribe as S  # noqa: E402
import npc_cards as N  # noqa: E402
import rules_clerk as R  # noqa: E402
import ready as RC  # noqa: E402
import looks as LK  # noqa: E402
import refresh as RF  # noqa: E402
import scene as SC  # noqa: E402
import usage as U  # noqa: E402
import table_hand as TH  # noqa: E402
import gate as G  # noqa: E402
import fight_desk as FD  # noqa: E402
import opening as OP  # noqa: E402
import gather as GA  # noqa: E402
import do_lines as DL  # noqa: E402
import notes as NT  # noqa: E402
import roster as RO  # noqa: E402
import roll_desk as RD  # noqa: E402
import blows as BL  # noqa: E402
import rule_zero as Z  # noqa: E402
import handouts as HO  # noqa: E402
import dark_voice as DV  # noqa: E402
import events as EV  # noqa: E402
import adventures as AD  # noqa: E402
import pages as PG  # noqa: E402
import sandbox_check as SCK  # noqa: E402
import tastes as TS  # noqa: E402
import spotlight as SP  # noqa: E402
import tutorial_run as TU  # noqa: E402
import awards as AW  # noqa: E402
import practice as PR  # noqa: E402
import practice_tastes as PT  # noqa: E402
import rolled as RL  # noqa: E402
import nemeses as NM  # noqa: E402
import quirks as QK  # noqa: E402
import world_cards as WC  # noqa: E402
import tone as TN  # noqa: E402
import meaning as MN  # noqa: E402
import magi as MG  # noqa: E402
import magi_vote as V  # noqa: E402
import awake as AK  # noqa: E402
import login_watch as LW  # noqa: E402
import dm_stopped as DS  # noqa: E402
import origins as OG  # noqa: E402

PORT = 30777


def live_statedir(name):
    """Where the bridge keeps its state (everything in the panel folder that is not a setting): the panel folder when the
    bridge runs, a fresh folder of its own when it is only imported (the panel's unit tests). A test run on the PC used to
    count its turns into the guided tutorial under way there (#213)."""
    return HERE if name == "__main__" else tempfile.mkdtemp(prefix="malus-bridge-test-state-")


STATE_DIR = live_statedir(__name__)
STATE_FILES = {"campaign": os.path.join(STATE_DIR, "state.json"),
               "tutorial": os.path.join(STATE_DIR, "state-tutorial.json")}
SANDBOX_PROMPT = ("SANDBOX MODE. This conversation is the test sandbox, not the campaign. Before anything "
                  "else, read sandbox/SANDBOX.md and follow it: it lists the only ways the sandbox differs "
                  "from CLAUDE.md, and everything else in CLAUDE.md applies here exactly as in the campaign, "
                  "so that a test shows the real thing. SANDBOX.md changes from time to time; if you read an "
                  "older version earlier in this conversation, read it again now. Only ever change sandbox "
                  "things (the '(Tutorial)' copies of the PCs, sandbox scenes, sandbox actors and sandbox "
                  "records), never a real PC, a campaign scene or a campaign record, and give every DM "
                  "Helper, Scene Maker and DM Tools call space: \"sandbox\". RULE ZERO (Dustin's rule): "
                  "NEVER speak, act, think or decide for a player character (any character a player "
                  "controls): no dialogue, actions, expressions or reactions for them. Describe only the "
                  "world, the NPCs and the results of what the players said, then ask what they do. "
                  "One player's 'we' moves only their own PC: ask the others before their PCs go along. Tell no outcome (wound, cut, death, success) before the roll that decides it comes back. "
                  "In a fight code works out and applies every attack (its '[Fight, ...]' lines); other harm "
                  "you name with a '> Damage:' line. Never tell the players to edit a sheet.")
TUTORIAL_PROMPT = SANDBOX_PROMPT      # the old name, kept for anything that still reads it
CAMPAIGN_PROMPT = ("RULE ZERO (Dustin's rule): NEVER speak, act, think or decide for a player "
                   "character (any character a player controls): no dialogue, actions, expressions or "
                   "reactions for them. Describe only the world, the NPCs and the results of "
                   "what the players said, then ask what they do. "
                   "One player's 'we' moves only their own PC: ask the others before their PCs go along. Tell no outcome (wound, cut, death, success) before the roll that decides it comes back.")


def live_logdir(name):
    """The logs folder: logs\\ when the bridge runs (`python bridge.py`: Start Malus, restart-bridge.mjs), a fresh
    folder of its own when it is only imported (the panel's unit tests), so a test run never writes fake lines
    into the live bridge.log, do.log or usage.jsonl (found on the PC 2026-11-27)."""
    if name == "__main__":
        return os.path.join(HERE, "logs")
    return tempfile.mkdtemp(prefix="malus-bridge-test-logs-")


LOGDIR = live_logdir(__name__)
LOG = os.path.join(LOGDIR, "bridge.log")
DM_MODEL = "claude-sonnet-5-5"   # the DM's model (Dustin chose Sonnet on 2026-11-14 to save usage)
# The sandbox DM runs on DM_MODEL too (brief test-sandbox.md): a test shows what the campaign would do.
RESUME_HOURS = 8         # a gap longer than this starts a fresh DM conversation (checked at start-up
                         # and before each prompt, so a bridge left running never carries a night over)
# Set for every DM process (campaign and sandbox). MALUS_PANEL: voice.py's Stop hook stays quiet,
# the bridge speaks. ENABLE_CLAUDEAI_MCP_SERVERS=false (2026-11-18): the DM reads typed text from
# players, so the claude.ai account connectors (Gmail, Google Drive, Microsoft 365, Claude Docs)
# are never loaded for it; foundry-mcp (from ~/.claude.json) is the only MCP server it needs.
DM_ENV = {"MALUS_PANEL": "1", "ENABLE_CLAUDEAI_MCP_SERVERS": "false"}
CLOCK_LINE = "[Clock %H:%M, real time at the table]"   # top of every prompt, both modes (CLAUDE.md, "Table care")
SEA_HEADER = "[The voyage, from the DM Helper. Yours alone: the players' card shows only what they believe.]"   # over sail.js's line (#132)
os.makedirs(LOGDIR, exist_ok=True)

# DM Helper eyes: settings, logs, and what the table's client last said about the game.
WATCH_CONFIG = os.path.join(HERE, "watch-config.json")
ALERT_LOG = os.path.join(LOGDIR, "alerts.log")
PROMPT_LOG = os.path.join(LOGDIR, "prompts.log")
LOCAL_CONFIG = os.path.join(HERE, "local-config.json")
SCREEN_LOG = os.path.join(LOGDIR, "screen.log")
SCRIBE_DIR = os.path.join(STATE_DIR, "scribe")
ENGINE = None    # the local model process (local_model.Engine), made in main()
SCRIBE = None    # the scribe (scribe.Scribe), made in main()
NPC_DIR = os.path.join(DM_DIR, "npcs")
NPCS = None      # the campaign conversation's card recall (npc_cards.Recall), made in main()
# Loaded adventures (issue #55, the table half; adventures.py): the packs, and the DM Helper's copy of which are
# waiting, started or finished (POST /adventures), kept on disk so a restarted bridge knows. Campaign only.
ADVENTURE_DIR = os.path.join(DM_DIR, "adventures")
ADVENTURE_STATE_FILE = os.path.join(STATE_DIR, "state-adventures.json")
NEMESIS_STATE_FILE = os.path.join(STATE_DIR, "state-nemeses.json")   # the DM Helper's copy of the living nemeses (nemeses.py, #98)
NEMESIS_STATE = {"campaign": [], "tutorial": []}
NEMESIS_LOCK = threading.Lock()
ADVENTURE_STATE = {}   # mode -> {slug: {state, part, visited, startedOn}}
ADVENTURE_LOCK = threading.Lock()
# The test sandbox's own files (never the campaign's): cards, handouts, its log, the stocked start, findings
SANDBOX_DIR = os.path.join(DM_DIR, "sandbox")
SANDBOX_NPC_DIR = os.path.join(SANDBOX_DIR, "npcs")
SANDBOX_HANDOUT_DIR = os.path.join(SANDBOX_DIR, "handouts")
SANDBOX_START = os.path.join(SANDBOX_DIR, "start")
SANDBOX_LOG = os.path.join(SANDBOX_DIR, "sandbox-log.md")
# World cards and scene summaries (#114, world_cards.py): what the DM made up that lasts and is not a person, and the
# DM's own two-to-four-line summary of each scene, one file a night. The sandbox keeps its own of each.
WORLD_DIR = os.path.join(DM_DIR, "world")          # the sandbox's: SANDBOX_DIR\\world (world_folder)
SCENE_DIR = os.path.join(DM_DIR, "scenes")         # the sandbox's: SANDBOX_DIR\\scenes (scene_folder)
WORLD_REL = {"campaign": "world\\", "tutorial": "sandbox\\world\\"}
SCENE_REL = {"campaign": "scenes\\", "tutorial": "sandbox\\scenes\\"}


def world_folder(mode):
    """A mode's world cards (read when asked, so a test that moves SANDBOX_DIR moves these too)."""
    return os.path.join(SANDBOX_DIR, "world") if mode == "tutorial" else WORLD_DIR


def scene_folder(mode):
    """A mode's scene summaries, one file a night."""
    return os.path.join(SANDBOX_DIR, "scenes") if mode == "tutorial" else SCENE_DIR


WORLD_PEEK = {}        # mode -> the peek endpoint's own recall (POST /world-peek), never the DM's
WC_NONE = {"block": "", "npcs": [], "handed": [], "place": None, "wanted": []}
# Matching by meaning (meaning.py, #114 Build 3): a player's own line in other words points to a card, world or NPC, as
# one "[Maybe meant ...]" line after the world block (never its summary). Settings: world-config.json (the switch, read
# on each use). The model loads in the background in main() and is never downloaded by the bridge; MEANING stays None
# in the unit tests, so a test run on the PC never loads it. Runtime state (card vectors, its status): panel\cache\.
WORLD_CONFIG = os.path.join(HERE, "world-config.json")
MEANING_CACHE = os.path.join(STATE_DIR, "cache")
NPC_REL = {"campaign": "npcs\\", "tutorial": "sandbox\\npcs\\"}
MEANING = None
# The Tone line (tone.py, #114 Build 2): Dustin's mood line at the end of every story prompt until he clears it, one a
# mode, kept in panel\tone.json (runtime state). TONE_SEEN: whether the last prompt of each sort carried it (GET /tone,
# the PC test): {mode: {"story" | "startup" | "handover" | "desk": {"t", "kind", "tone"}}}, never a prompt's text.
# Bound to its file only in main(), so a unit test run on the PC never meets a Tone Dustin has set.
TONE_FILE = os.path.join(STATE_DIR, "tone.json")
TONE = TN.Tone(None)
TONE_SEEN = {}
# The guided tutorial (issue #101): its start set and lessons, and the run's record while one runs (tutorial_run.py)
TUTORIAL_DIR = os.path.join(SANDBOX_DIR, "tutorial")
TUTORIAL_RUN_FILE = os.path.join(STATE_DIR, "tutorial-run.json")
TUTORIAL_LOCK = threading.Lock()
CAMPAIGN_LOG = os.path.join(DM_DIR, "campaign-log.md")
FINDINGS_DIR = os.path.join(SANDBOX_DIR, "findings")
NPCS_SANDBOX = None    # the sandbox conversation's card recall, made in main()
FINDINGS_LOCK = threading.Lock()
CLERK = None     # the rules clerk (rules_clerk.Clerk), made in main()
RULES_LOG = os.path.join(LOGDIR, "rules.log")
RULES_STORE = os.path.join(STATE_DIR, "rules.json")
RULES_GAPS = os.path.join(STATE_DIR, "rules-gaps.jsonl")   # questions the books couldn't answer, no names (#109)
TABLE_RULES = os.path.join(DM_DIR, "table-rules.md")
LOOKS = {"campaign": LK.Checker("campaign"), "tutorial": LK.Checker("tutorial")}   # the token-looks safety net
HEALTH = {"t": 0.0, "health": None}   # the last health block from health.js
# seen: last /observe from watch.js (it posts every few seconds); mode: the active scene's ("campaign" or
# "tutorial"), None until a post says; combat: a started fight on the active scene (2026-11-20)
TABLE = {"seen": 0.0, "paused": False, "scene": None, "mode": None, "combat": False}
TABLE_ALIVE_SECONDS = 150    # a hidden GM window's heartbeat timer may only run once a minute
TABLEWATCH = RF.TableWatch()  # the seams the table's state posts show (refresh.py)
CONFIG_LOCK = threading.Lock()
# Fresh conversations (refresh.py): settings, the token log, the refresh records (logs\refresh-<mode>-<stamp>.json)
REFRESH_CONFIG = os.path.join(HERE, "refresh-config.json")
USAGE_LOG = os.path.join(LOGDIR, "usage.jsonl")
MAGI_FILE = os.path.join(LOGDIR, "magi.json")    # Dustin's MAGI board reads it (magi.py, #112 Build 2)
# The table hand (table_hand.py): settings, its log, the chores hand.js runs, what hand.js last said of the table
HAND_CONFIG = os.path.join(HERE, "hand-config.json")
HAND_LOG = os.path.join(LOGDIR, "hand.log")
HAND = None      # the table hand (table_hand.Hand), made in main()
CHORES = TH.Chores(log=lambda m: _append(HAND_LOG, m))
HAND_STATE = {}  # mode -> {t, scene, tokens: [{id, name}], score: {...}} from hand.js (POST /hand-state)
HAND_STATE_SECONDS = 60         # older than this, the bridge doesn't know who is on the map
MUSIC_LIBRARY = os.path.join(DM_DIR, "foundry", "music-library.json")
# The DM stops (dm_stopped.py, #137): how much of the Claude plan is used (GET /claude-plan), and the PC test's own switch
# (POST /dm-stopped: mode -> {stop, until}), sandbox and memory only
CLAUDE_PLAN_LOG = os.path.join(LOGDIR, "claude-plan.log")
CLAUDE_PLAN = DS.ClaudePlan(log=lambda line: _append(CLAUDE_PLAN_LOG, line))
DM_STOP_TEST = {}
# The scribe's stand-in: since when the local model hasn't been ready, whether a stand-in pass is running
STANDIN = {"down_since": None, "on": False, "mode": "campaign", "final_done": set(),
           "hold_local_until": 0}   # the PC test's own switch (POST /hand-test {hold_local}): the scribe sees no local model
# The gatekeeper (gate.py): the warm Haiku that sorts typed lines, its log, when hand.js was last heard from
GATE = None      # G.Gate, made in main()
GATE_LOG = os.path.join(LOGDIR, "gate.log")
# What each player enjoys (tastes.py, issue #77): one note per player in dm-kit/players/, shared by both modes
PLAYERS_DIR = os.path.join(DM_DIR, "players")
TASTES = TS.Notes(PLAYERS_DIR)


def practice_notes():
    """The stand-ins' notes (issue #100 Build 3): players/practice/, beside the players' own."""
    return TS.Notes(os.path.join(TASTES.folder, "practice"), config_path=TASTES.config_path)

TASTES_STATE = os.path.join(STATE_DIR, "state-tastes.json")     # which session dates have been read, and the tries
TASTES_LOG = os.path.join(LOGDIR, "tastes.log")             # never a note's text, never an answer's words
TASTES_TRIED = set()            # (mode, date) tried this bridge run: one try a run, three in all
TASTES_TRIES = 3
TASTES_READ_SECONDS = 120       # as the scribe stand-in's
TASTES_LOCK = threading.Lock()  # one read at a time; the note files
# Spotlight moments (spotlight.py, issue #100 Build 2): the sheet is dm-kit/players/spotlight-<mode>.json, private as
# the notes are (in the DM's prompts only; a log line holds counts, never a name or a kind)
SPOT_LOCK = threading.Lock()    # one change to a sheet at a time
FOUNDRY = "http://localhost:30000"
CLAUDE_LOGIN = os.path.join(HERE, "claude-login.mjs")      # brings the hidden login in (login_watch.py, #168)
TABLE_READ = {}                 # (mode, reader) -> how many replies the table's window has read (bridge_seat.table_replies)
TABLE_LEFT_SECONDS = 600        # a line that waited longer for a table is not done late: the login watch's second try is in
SEAT_TEST = {"owners": [], "until": 0.0}   # the PC test's made-up owners (#168), never written to hand-config.json
SPOT_TEST_TABLE = {}            # the PC test's made-up table for the sandbox: {mode: {login name: PC}}
SPOT_LIVE = False               # set by main(): a bridge imported by a unit test never writes a sheet
HAND_SEEN = {"t": 0.0}          # the last POST /hand-state from any mode: someone is there to post "Table help"
GATE_TAKE_SECONDS = 10          # a Table help chore hand.js hasn't taken in this long: taken back, the line to the DM
GATE_DONE_SECONDS = 45          # one taken and not done in this long (a request waits up to 10 s for music): the DM
GATE_HOLD = {}                  # mode -> (off | watch | on, until): the PC test's own switch (POST /gate {mode, set,
                                # seconds}), never written to hand-config.json, gone when the bridge restarts
# The Rule Zero check on the DM's words (rule_zero.py, #127): its warm Haikus, its log (it holds story: no page shows its
# lines), the PC test's own switch (POST /rule-zero), never written to hand-config.json, gone when the bridge restarts
RULE_ZERO = None                # Z.Crew, made in main()
RULE_ZERO_LOG = os.path.join(LOGDIR, "rule-zero.log")
RULE_ZERO_HOLD = {}             # mode -> {set: off | watch | cut, limit: seconds or None, until}
# Old facts (old_records.py, old_facts.py, #177): the check's warm Haikus, its log (it holds story: no page shows its lines),
# the PC test's own switch (POST /old-facts), each mode's record files as code searches them
OLD_FACTS = None                # F.Crew, made in main()
OLD_FACTS_LOG = os.path.join(LOGDIR, "old-facts.log")
OLD_FACTS_HOLD = {}             # mode -> {set: off | search | on, until, plant: a sentence for the next answer}
MODE_RECORDS = {}               # mode -> its record files, R.Records (bridge_old_facts.mode_records)
# The MAGI vote on big calls (magi_vote.py, #113): its settings, its log (whole votes, plot secrets among them: no page and
# no report quotes a plot vote from it), the PC test's own switch (POST /magi), gone when the bridge restarts
MAGI_CONFIG = V.CONFIG_PATH
VOTE_LOG = os.path.join(LOGDIR, "magi-votes.jsonl")
VOTE_HOLD = {}                  # mode -> {set: off | watch | on, limit: seconds or None, minds, until}
# The fight desk (fight_desk.py): its switch and the guide's sections, its fixed head, its folder, the start-up check
FIGHT_CONFIG = os.path.join(HERE, "fight-config.json")
FIGHT_HEAD = os.path.join(DM_DIR, "fight", "HEAD.md")
FIGHT_FOLDER = FD.FOLDER
FIGHT_CHECK = {"t": None, "missing": [], "tokens": None, "error": None}   # the last build of the desk's folder
FIGHT_HOLD = {}                 # mode -> (haiku | sonnet, until): the PC test's own switch (POST /fight {mode, set,
                                # seconds}), never written to fight-config.json, gone when the bridge restarts
PENDING_SECONDS = 600           # a brief whose fight never sent a message in this long is dropped
# The session opening (opening.py): its settings; how long the clip may take to render before the words go unvoiced
OPENING_CONFIG = os.path.join(HERE, "opening-config.json")
OPENING_RENDER_SECONDS = 30
LOST = re.compile(r"no conversation found|could not (?:find|resume)|session[^\n]{0,40}not found", re.I)
# Gather the table (gather.py): its settings, its log, the PC test's own switch
GATHER_CONFIG = os.path.join(HERE, "gather-config.json")
GATHER_LOG = os.path.join(LOGDIR, "gather.log")
GATHER_HOLD = {}                # mode -> {"set": {wait_seconds?, fight?}, "until": t}: the PC test's own switch (POST
                                # /gather {mode, set, seconds}), never written to gather-config.json, gone at a restart
# Do lines (do_lines.py): their settings and log, the PC test's own switch, the counts and last results for GET /do
DO_CONFIG = DL.CONFIG_PATH
DO_LOG = os.path.join(LOGDIR, "do.log")
DO_HOLD = {}                    # mode -> ({lines?, state?}, until): the PC test's own switch (POST /do {mode, set,
                                # seconds}), never written to do-config.json, gone at a restart
DO_STATS = {}                   # mode -> {counts..., "last": [recent results], "last_failure": {...}}
# XP by the book (awards.py, issue #97): one open proposal per mode, on disk beside the other runtime state (out of the
# repo: state-*.json), and the log of every approval
AWARDS = {}                     # mode -> AW.Book
AWARDS_LOCK = threading.Lock()  # one approval at a time
AWARDS_LOG = os.path.join(LOGDIR, "awards.log")


def awards_path(mode):
    return os.path.join(STATE_DIR, f"state-awards-{'tutorial' if mode == 'tutorial' else 'campaign'}.json")


def awards_book(mode):
    m = "tutorial" if mode == "tutorial" else "campaign"
    if m not in AWARDS:
        AWARDS[m] = AW.Book(awards_path(m))
    return AWARDS[m]
# why every line of a chore failed (do_lines.UNFIXABLE: no fix turn for the first two)
DO_WHY = {"elsewhere": "the players are on the other space's scene now: nothing was changed",
          "unreachable": "no Gamemaster window is taking changes now (the table's window is closed, or not on this "
                         "space's map): nothing was changed",
          "no answer": "the table's window took the change and did not answer in {s} s: check it before you make it again"}


ROLL_CONFIG = RD.CONFIG
ROLL_LOG = os.path.join(LOGDIR, "roll-desk.log")
ROLL_DESK = None                # RD.Desk, made in main(): one warm Haiku for both modes, one telling at a time
ROLL_CHECK = {"t": None, "missing": [], "tokens": None, "error": None}   # the last cut of the desk's instructions
DESK_KINDS = ("nudgedesk", "watchdesk")   # Build 2's desk turns: unprompted, not shown as the DM thinking
BLOWS_CONFIG = os.path.join(HERE, "blows-config.json")   # routine blows told by code (blows.py, #88): code | dm per mode
BLOWS_LOG = os.path.join(LOGDIR, "blows.log")
BLOW_HOLD = {}                  # mode -> (set, until[, mute]): the PC test's own switch (POST /blows), memory only.
                                # mute: what the fight engine sends for the holder is kept for the test, no turn made
ROLL_HOLD = {}                  # mode -> {set?, wait?, timeout?, until}: the PC test's own switch (POST /rolldesk),
                                # memory only; it can hold a mode with the DM, never switch one on

HANDOVER_DIR = os.path.join(STATE_DIR, "handover")    # the campaign's note; the sandbox's lives in SANDBOX_DIR


def note_path(mode):
    """Where this mode's DM writes its handover note: panel\\handover\\campaign.md, sandbox\\handover.md
    (refresh.note_rel says the same from the DM's folder). Module paths, so a test can point them elsewhere."""
    return os.path.join(SANDBOX_DIR, "handover.md") if mode == "tutorial" else os.path.join(HANDOVER_DIR, "campaign.md")


def archive_note(mode, why="archived"):
    """Move a mode's handover note into panel\\logs (a new night, New session, a sandbox reset): a fresh
    conversation is never handed an old night's note. Returns the new path or None."""
    p = note_path(mode)
    if not os.path.isfile(p):
        return None
    dst = os.path.join(LOGDIR, time.strftime(f"handover-{mode}-%Y-%m-%d_%H%M%S-{why}.md",
                                             time.localtime(os.path.getmtime(p))))
    try:
        os.replace(p, dst)
        return dst
    except OSError as e:
        log(f"handover note not archived ({mode}): {e!r}")
        return None


def cfg():
    with CONFIG_LOCK:
        return W.load_config(WATCH_CONFIG)


def set_cfg(**changes):
    with CONFIG_LOCK:
        c = W.load_config(WATCH_CONFIG)
        c.update(changes)
        W.save_config(WATCH_CONFIG, c)
        return c


def lcfg():
    return L.load_config(LOCAL_CONFIG)


def wake_local():
    """Someone talked to the DM: the local model starts (in the background) if it is off."""
    if ENGINE is not None:
        threading.Thread(target=ENGINE.ensure, daemon=True).start()


def _append(path, msg):
    try:
        with open(path, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except Exception:
        pass

# Player handouts: the DM writes handouts\<id>.json (see handouts\README.md); the panel on the
# GM's Foundry turns each into a journal entry that only the named players can see.
HANDOUT_DIR = os.path.join(DM_DIR, "handouts")
FOUNDRY_DATA = r"B:\Malus\FoundryVTT\Data"
WORLD_HANDOUTS = os.path.join(FOUNDRY_DATA, "worlds", "malus", "handouts")
WORLD_HANDOUTS_URL = "worlds/malus/handouts/"
ACTION_LOG_DIR = os.path.join(FOUNDRY_DATA, "malus-log")     # log.js's files: the record a bug report points at

# Private whispers to one player (see bridge_routes.py's docstring). An unclosed block runs to the end of the
# reply, so a forgotten [/whisper] never leaks a secret to the table; or to the next [whisper ...], so the next
# player's secret never goes to this one (test_whisper_blocks.py; roll_desk.WHISPER is the same pattern).
WHISPER_FILE = os.path.join(STATE_DIR, "whispers.json")
WHISPER_BLOCK = re.compile(r"\[whisper\s*(?:to\s+)?([^\]]*)\]\s*(.*?)\s*(?:\[/whisper\]|(?=\[whisper\b)|$)", re.S | re.I)
WHISPER_LOCK = threading.Lock()
DARK_FILE = os.path.join(STATE_DIR, "state-dark-voice.json")    # Corruption whispers (dark_voice.py, #187): each session's count
DARK_LOCK = threading.Lock()
WHISPER_PROMPT = ("[Private whisper from {who}. Only you and {pc}'s player can see it; the other players "
                  "must not learn it. Answer {pc} inside a [whisper {pc}] ... [/whisper] block. Everything "
                  "outside a whisper block is read aloud to the whole table, so leave nothing outside it "
                  "unless the others would notice something too.]\n{text}")

TOOL_STATUS = {
    "Read": "reading the campaign log", "Grep": "looking up the rules", "Glob": "looking through the books",
    "Edit": "writing in the campaign log", "Write": "writing in the campaign log",
}


def log(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except Exception:
        pass


# Who the bridge answers: the game's own pages and programs on this PC, no other web page (origins.py, review item 24).
ORIGINS = OG.from_config(os.path.join(HERE, "check-config.json"), PORT)
REFUSED_LOG = os.path.join(LOGDIR, "refused-origins.log")


def origin_refused(msg):
    try:
        if os.path.getsize(REFUSED_LOG) > 1_000_000:      # a page that keeps asking does not fill the disk
            return
    except OSError:
        pass
    _append(REFUSED_LOG, msg)


def claude_exe():
    for c in (shutil.which("claude"), os.path.expanduser(r"~\.local\bin\claude.exe")):
        if c and os.path.exists(c):
            return c
    return "claude"


# The parts (the map is at the top). `python bridge.py` runs this file as __main__: without this line a part's
# `import bridge` would run the whole file a second time, with a second DM in it.
sys.modules["bridge"] = sys.modules[__name__]
from bridge_routes import peer_gone, Handler  # noqa: E402
from bridge_say import (last_reply_seconds, last_player_line, awake_for, health, hand_status, HAND_TEST_SYSTEM, hand_test, hand_capped, hand_alive,
    _hand_states, hand_user, is_owner, who_asks, gather_hold,
    SayPart)  # noqa: E402
from bridge_seat import (TABLE_READERS, table_heard, foundry_up, login_start, login_back, table_replies, owners_listed, for_the_owner,
    seat_test)  # noqa: E402
from bridge_gate import gate_system, gate_status, gate_hold, gate_kill, GatePart  # noqa: E402
from bridge_rule_zero import (TurnGone, rule_zero_crew, rule_zero_held, rule_zero_status, rule_zero_hold, rule_zero_kill,  # noqa: E402
                              read_record, read_filed, old_records, RuleZeroPart)
from bridge_old_facts import (old_facts_crew, old_facts_held, old_facts_status, old_facts_hold, mode_records,  # noqa: E402
                              OldFactsPart)
from bridge_turns import TurnsPart  # noqa: E402
from bridge_prompt import PromptPart  # noqa: E402
from bridge_reader import (HUB, CLIPS_LOCK, CLIPS_USED, unique_clip, voiced_beats, shown_beats, ReaderPart)  # noqa: E402
from bridge_do import _told_off, do_cfg, do_count, do_record, do_hold, do_status, DoPart  # noqa: E402
from bridge_refresh import RefreshPart  # noqa: E402
from bridge_eyes import scribe_model, observe, alert_loop, scribe_step, scribe_loop, EyesPart  # noqa: E402
from bridge_opening import OpeningPart  # noqa: E402
from bridge_fight import fight_build, fight_hold, desk_health, FightPart  # noqa: E402
from bridge_blows import blows_status, blows_hold, BlowsPart  # noqa: E402
from bridge_rolls import roll_system, roll_build, roll_ok, roll_status, roll_hold, RollsPart  # noqa: E402
from bridge_nudges import NudgesPart  # noqa: E402
from bridge_whispers import (_load_whispers, _save_whispers, add_whisper, list_whispers, write_whisper_status,
    CLIP_WAIT, WhispersPart)  # noqa: E402
from bridge_dark_voice import dark_rows, dark_sheet, DarkVoicePart  # noqa: E402
from bridge_handouts import (poster_module, SANDBOX_PREFIX, sandbox_folder, LIST_LOCK, _papers, _papers_unlocked,
    PAPER_WHERE, carry_handouts, list_handouts, _list_handouts, BOOK_HANDOUTS, book_handout, handout_move,
    _paper_files, handout_read, handout_letter, _write_letter, _ask_letter, handout_mail, VOICE_RENDERS, VOICE_WAIT,
    VOICE_LOCK, paper_voice_text, handout_voice, note_unreadable, write_handout_status, _write_handout_status,
    handout_line)  # noqa: E402
from bridge_tastes import (tastes_log, tastes_players, practice_on, notes_for, tastes_block, spot_on, spot_players,
    spot_sheet, _spot_counts, spot_story, spot_line, _tastes_state, _tastes_save_state, tastes_due, tastes_read,
    tastes_loop, tastes_status, TastesPart)  # noqa: E402
from bridge_records import (nemeses_load_state, nemeses_get, nemeses_post, _card_paths, rolled_get, rolled_post,
    part_test, part_get, round_end_line, adventures_load_state, meaning_items, meaning_all_cards, meaning_pick,
    meaning_status, meaning_post, world_get, reading_get, known_get, tone_get, tone_post, world_peek, adventures_in_play,
    adventures_get, adventures_post)  # noqa: E402
from bridge_sandbox import (FACT_SKIP, FINDING_NUM, action_log_tail, next_finding_number, add_finding,
    _copy_tree_files, SANDBOX_KEEP_OUT, _tutorial_files_kept_out, sandbox_reset, tutorial_load, tutorial_lessons,
    _tutorial_save, tutorial_op, _tutorial_kept, tutorial_prompt_line, tutorial_desk_line, sandbox_check_op)  # noqa: E402
from bridge_practice import (PRACTICE_LOG, PRACTICE_WINDOWS, practice_log, practice_call, practice_commit,
    practice_running, practice_setting_up, practice_refuse, PRACTICE_REFUSED, PracticeTutorial, PracticeTastes, practice_fresh,
    practice_start, practice_op, PRACTICE_IDS, practice_save_logins, practice_ids, practice_page)  # noqa: E402
from bridge_magi import (FAILED_SECONDS, _magi_turns, _magi_vote, _magi_voting, _magi_melchior, _magi_balthasar,
    _magi_emergencies, magi_look, magi_loop)  # noqa: E402
from bridge_vote import (CLERK_SOURCE, VOTE_MINDS, vote_run, vote_stand_in, vote_read, vote_held, vote_hold, vote_records, vote_status, VotePart)  # noqa: E402

from bridge_stopped import (STOP_TOLD_SECONDS, STOP_SHOWN_SECONDS, STATUS_TROUBLE, UNASKED, claude_plan, dm_stop_hold,
    StoppedPart)  # noqa: E402
from bridge_overtaken import OvertakenPart  # noqa: E402
from bridge_dying import DyingPart  # noqa: E402


class DM(SayPart, GatePart, RuleZeroPart, OldFactsPart, TurnsPart, PromptPart, ReaderPart, OvertakenPart, DyingPart, DoPart, RefreshPart, EyesPart, OpeningPart, FightPart,
    BlowsPart, RollsPart, NudgesPart, WhispersPart, DarkVoicePart, TastesPart, VotePart, StoppedPart):
    def __init__(self, mode="campaign"):
        self.mode = mode
        self.state_file = STATE_FILES[mode]
        self.lock = threading.RLock()
        self.inbox = queue.Queue()
        self.gather = self._make_gather()   # the hold and the typing signal (gather.py): every put to the inbox for a
        self.proc = None                    # typed line goes through it
        self.busy = False
        self.status = "ready"
        self.turn_text = []
        self.turn_done = threading.Event()
        # DM Helper eyes (watch.py): table events since the DM last spoke, its turns, alert timing
        self.ev_lock = threading.Lock()
        self.events = []
        self.spans = []           # [start, end or None] of recent DM turns: GM-login changes in them are the DM's own
        self.sched = W.AlertScheduler()
        self.turn_kind = None     # "alert" / "quiet" turns are unprompted: no history entry, not shown as busy
        self.turn_whisper = None  # the PC whose private whisper this turn answers (_keep_private)
        self.turn_alerts = []
        self.turn_outcome = None
        self.recent_chat = []     # (t, author, text) of recent table chat, held or sent, for the chat screen
        self.ready = RC.ReadyCheck()   # the ready check (ready.py): "> Table: ready check" or the GM's button
        self._fresh_init()
        self.state = self._load()
        if not any(e.get("role") == "dm" for e in self.state["history"]):
            self.mark_scene(SC.NEW_SESSION)        # a session with no opening yet (a resumed one has had it)
        self.delivered = 0        # turn_text parts already shown this turn (the early beat)
        self.tooled = 0           # turn_text parts a tool call followed (working_notes.py)
        self.early_sent = False
        threading.Thread(target=self._worker, daemon=True).start()

    # Fresh conversations (refresh.py): what the bridge keeps between turns to know when to refresh. Runtime
    # only; the sizes, failures and tonight's whispers live in self.state (state*.json). Made on first use too,
    # so a DM built without __init__ (the unit tests) has them.
    _FRESH = {
        "seams": dict,                     # seam name -> when, since the last turn began
        "roll_pending": lambda: False,     # the last DM reply asked for a roll that hasn't come back
        "fight_said": lambda: None,        # when the DM's "> Combat: start" was, until its "> Combat: end"
        "refresh_asked": lambda: False,    # POST /refresh: at the next moment no block forbids
        "refresh_keep": lambda: None,      # POST /refresh's own number of exchanges to carry (None: the setting's)
        "prefix": list,                    # blocks for the top of the next prompt ("the refresh did not happen")
        "sea_told": str,                   # the voyage's line as this conversation last had it (sail.js, #132)
        "squeezed": lambda: False,         # Claude Code compacted the conversation by itself
        "rebase": lambda: False,           # measure the start again at the end of this turn (after a squeeze)
        "lost": lambda: False,             # the conversation could not be resumed
        "resumed": lambda: False,          # the running process was started with --resume
        "turn_proc": lambda: None,         # the process the current turn was sent to
        "turn_new_conv": lambda: False,
        "stopped": lambda: None,           # the DM can't answer: {kind, until, strip, t, told} (bridge_stopped.py, #137)
        "turn_limit": lambda: None,        # what Claude Code said of the plan's limits this turn, and the error it ended in
        "turn_error": lambda: None,
        "turn_reply": str,                 # a handover or start-up turn's own answer (never delivered)
        "meter": U.TurnMeter,
        "last_refresh": lambda: None,      # the last refresh record, for GET /refresh
        # the table hand (table_hand.py): what this turn delivered to the table [(clip, text)], the after-reply
        # runner (one call at a time per mode), and the quiet checks under way
        "turn_public": list,
        "reply_runner": lambda: None,
        "quiet_checking": lambda: False,
        "scene_due": lambda: None,         # why the table must be told what the characters see (scene.py), or None
        "scene_since": float,              # when it was set
        "scene_place": lambda: None,       # the map it is for, when it is a new map
        "scene_asked": lambda: None,       # the reason this turn's prompt carried (only its reply answers it)
        "story_at": float,                 # when a reply with story in it last went out (scene.py)
        "told_place": lambda: None,        # the map the table was last told about
        "turn_began": float,
        "stop_at": float,                  # when a player asked to stop, or the DM's break began: fight lines of a reply begun earlier are dropped
        "stop_unheard": bool,              # ... in a whisper the DM has not been given yet
        "stop_stands": float,              # when a player asked to stop, 0 once a later reply plays the fight on: until then no nudge does
        "arrivals": SC.Arrivals,           # players who joined mid-session: a private catch-up on the next turn
        # the gatekeeper (gate.py): the lines in order, who last typed when, watched lines waiting for the DM's reply
        "sorter": lambda: None,
        "gate_spoke": dict,
        "gate_watch": list,
        "gate_n": int,
        "gate_open": dict,                 # gid -> the line, while hand.js runs its request (gate_done)
        # the Rule Zero check (rule_zero.py): the players' own hands, held chat and what code told of a PC, of the last ten
        # minutes, whom this turn's prompt asks a catch-up for (their PCs), what the check cut from this turn's words [{cuts,
        # whisper, empty}], the whispers this turn sent, whether it wrote blow lines, the seconds
        # its whispers were held so far, the lines that tell a reply's writer what was cut [(its fight desk or None, line)],
        # the item that has a reply written again of which nothing was left, and whether this turn is that second try
        "rz_kept": list,
        "turn_joined": list,
        "turn_cuts": list,
        "turn_whispers": int,
        "turn_blow_lines": lambda: False,
        "rz_spent": float,
        "rz_told": list,
        "rz_owed": lambda: None,
        "rz_again": lambda: False,
        # old facts (bridge_old_facts.py): what this turn asks, by whom, whether it reaches back, whether the DM looked into old
        # records, what its tools answered and its prompt; an answer to be written again {item, first, whisper}, whether this
        # turn is that second try, and whether its words were read already
        "of": lambda: {"question": "", "asker": "", "back": False, "touched": False, "kept": [], "chars": 0, "prompt": ""},
        "of_owed": lambda: None,
        "of_again": lambda: False,
        "of_passed": lambda: False,
        # Corruption whispers (bridge_dark_voice.py): lines for the DM's own next prompt, whom this prompt asked a voice for
        "dark_told": list,
        "dark_asked": lambda: None,
        # the MAGI vote (bridge_vote.py): the one that runs {shown: the table may know, on}, the last one as the MAGI board
        # shows it, the "> MAGI" lines waiting for the next reply, the rulings voted on in this conversation
        "vote_now": lambda: None,
        "vote_board": lambda: None,
        "vote_lines": list,
        "vote_ruled": list,
        # the fight desk (fight_desk.py): the fight it tells, a fight the DM's last reply handed it, the brief this
        # turn's reply carried, the desk this turn went to (None: the DM), the last fight's record (GET /fight)
        "desk": lambda: None,
        "desk_pending": lambda: None,
        "turn_brief": lambda: None,
        "turn_desk": lambda: None,
        "desk_last": lambda: None,
        # the session opening (opening.py): the one playing now (an OP.Run), or None
        "opening": lambda: None,
        # gather the table (gather.py): how many typed lines and rolls this turn answers, how long the first waited
        "turn_lines": int,
        "turn_held_ms": lambda: None,
        "recover_lines": lambda: (0, None),
        # Do lines (do_lines.py): failed lines waiting for the next prompt (or a fix turn), the "ok: ..." facts for it,
        # failures that came while the turn that wrote them still ran, why the next prompt gets the table's state,
        # and a count of turns (a line's results know which turn wrote it)
        "do_fails": list,
        "do_facts": list,
        "do_told_off": lambda: False,      # the DM was told Do lines are off: the next prompt once they are on says so
        "do_pending": list,
        "do_state_due": lambda: None,
        "turn_seq": int,
        # NPC state (roster.py, issue #24): the "Who is here" list npc.js posts, and the turn whose reply had "> NPC:" or
        # "> Move:" lines (its history entries carry doSeq, so combat.js and fight.js wait for those lines to run first)
        "roster": RO.Roster,
        # loaded adventures (adventures.py, issue #55): the scene notes this conversation has been handed
        "adventures": lambda: AD.Handover(ADVENTURE_DIR, log=log),
        # the guide's look-ups (pages.py, #89): the parts this conversation has been brought, and this turn's
        "pages": lambda: PG.Bringer(DM_DIR, log=log),
        "turn_parts": list,
        "page_events": set,                # events the bridge knew itself, for the next prompt's look-ups (#108)
        "turn_do_seq": lambda: None,
        # the roll desk (roll_desk.py): the open tests of the DM's last reply that asked for any, the ones it closed (a
        # late roll of one goes to the DM, never "unasked"), that reply's raw text (the unasked roll's guard), rolls that
        # came while a turn ran (routed when it ends), what the desk told since the DM's last prompt (the Told block),
        # when each player was last told a roll wasn't asked for, a conversation told the desk is on, and counts
        "roll_tests": list,
        "roll_old": list,
        "roll_last_dm": lambda: None,
        "roll_parked": list,
        "roll_told": list,
        "blow_book": BL.Book,              # this fight's blow lines (blows.py, #88)
        "blow_told": list,                 # {said, result}: routine blows code told since the holder's last prompt
        "blow_ask": lambda: False,         # a fight started with no line in the set: the next prompt asks for some
        "blow_muted": list,                # the PC test's mute: the lines the holder would have got (GET /blows)
        "blow_last": list,                 # the last five tellings (GET /blows)
        "blow_counts": dict,               # told, lines, dm: since the bridge started (GET /blows)
        "turn_orders": lambda: None,       # this piece of the reply's fight lines in the order written, for its entry
        # a reply the news overtook (bridge_overtaken.py, #201): the tests the DM asked for [{..., rolled, held, since}], the texts
        # of their results, whether this turn answers one, whether the last reply was held back, when this turn's early
        # beat started a fight
        "asked": list,
        "asked_news": list,
        "turn_asked": lambda: False,
        "held_back": lambda: False,
        "start_shown_at": float,
        "lines_out": list,                 # fight lines given to the table, {t, lines}, until its window has played them (#234)
        "dying": dict,                     # whose Death waits for their player's word on Fate (bridge_dying.py, #230)
        "roll_posted": dict,
        "roll_said_pending": lambda: False,
        "roll_n": int,
        "roll_counts": dict,
        "turn_who": list,                  # the PCs whose roll the desk tells now (the MAGI board)
        # Build 2: the DM's [if quiet] list for this mode ({pushes, used, t}; dropped on a new scene or a fight)
        "quiet_list": lambda: None,
        "tastes_q": lambda: TS.Quiz(),      # the quiz and the tastes check (tastes.py, issue #77)
        # world cards and scene summaries (world_cards.py, #114): the cards this conversation has been brought (made on
        # first use, _world), when a scene summary is owed (kept across conversations), and this turn's counts
        "world_rec": lambda: None,
        "scene_watch": WC.SceneWatch,
        "turn_world": list,
        "turn_scenes": int,
        "turn_meaning": int,                # cards a "Maybe meant" line pointed to this turn (meaning.py, Build 3)
        # campaign memory (reading.py): the table's state as the last first prompt carried it, for GET /reading
        "reading_status": lambda: "",
    }

    def __getattr__(self, name):
        if name == "gather":                  # a DM built without __init__ (the unit tests) gets one too
            value = self._make_gather()
            object.__setattr__(self, name, value)
            return value
        make = DM._FRESH.get(name)
        if make is None:
            raise AttributeError(name)
        value = make()
        object.__setattr__(self, name, value)
        return value

    def _make_gather(self):
        return GA.Gather(lambda item: self.inbox.put(item), log=lambda m: log(f"gather ({self.mode}): {m}"),
                         write=lambda rec: GA.log_line(GATHER_LOG, dict(rec, mode=self.mode)))

    def _fresh_init(self):
        for name, make in self._FRESH.items():
            setattr(self, name, make())

    # ---------- saved state ----------
    def _load(self):
        st = {"session_id": None, "last_used": 0, "history": []}
        try:
            with open(self.state_file, encoding="utf-8") as f:
                st.update(json.load(f))
        except Exception:
            pass
        if self._stale(st):
            self._archive(st)
            st = {"session_id": None, "last_used": 0, "history": [], **self._carried(st)}
        return st

    def forget_opening(self):
        """The sandbox reset: no recap's opening has played. True when one had."""
        with self.lock:
            if self.state.pop("opening_played", None) is None:
                return False
            self._save()
        return True

    @staticmethod
    def _carried(st):
        """What a new night's state keeps from the old one: the recap whose opening played (each plays once)."""
        return {"opening_played": st["opening_played"]} if st.get("opening_played") else {}

    @staticmethod
    def _stale(st, now=None):
        """The 8-hour rule: a conversation unused for more than RESUME_HOURS belongs to an earlier night."""
        return (time.time() if now is None else now) - st.get("last_used", 0) > RESUME_HOURS * 3600

    def fresh_if_stale(self, now=None):
        """The 8-hour rule again before each prompt (2026-11-19, map #3): start-up is not enough,
        because Start Malus leaves a running bridge alone, so one conversation would carry on into
        the next night and fill up mid-play. A conversation unused for more than RESUME_HOURS is
        archived and a fresh one started, as _load() does at start-up, and the Claude Code process
        still holding the old one is ended. Never during a turn. Returns True when it started fresh."""
        now = time.time() if now is None else now
        with self.lock:
            if self.busy or not self.inbox.empty() or self._held():
                return False
            if not (self.state.get("session_id") or self.state.get("history")) or not self._stale(self.state, now):
                return False
            hours = (now - self.state.get("last_used", 0)) / 3600
            self.kill()                           # the old process holds the old conversation in memory
            self._archive(self.state)
            self.seams, self.roll_pending, self.prefix, self.squeezed, self.fight_said = {}, False, [], False, None
            self.refresh_asked, self.refresh_keep = False, None
            self.do_fails, self.do_facts, self.do_pending = [], [], []      # an earlier night's lines are gone
            self.dark_told, self.dark_asked = [], None
            self.do_told_off = False
            self._roll_forget()
            self._blow_forget()
            self._rz_forget()
            self._of_forget()
            self._vote_forget()
            self.scene_watch = WC.SceneWatch()    # no scene of an earlier night is owed a summary (#114)
            self.state = {"session_id": None, "last_used": now, "history": [], **self._carried(self.state)}
            self._save()
        log(f"{self.mode}: {hours:.1f} h since the DM was last used (over {RESUME_HOURS} h): "
            "conversation archived to panel\\logs, a fresh one starts with this prompt")
        self.mark_scene(SC.NEW_SESSION)
        return True

    def _archive(self, st):
        if st.get("history") or st.get("session_id"):
            archive_note(self.mode)              # tonight's handover note goes with tonight's conversation
        if st.get("history"):
            prefix = "session-" if self.mode == "campaign" else f"{self.mode}-"
            name = time.strftime(prefix + "%Y-%m-%d_%H%M%S.json", time.localtime(st.get("last_used") or time.time()))
            with open(os.path.join(LOGDIR, name), "w", encoding="utf-8") as f:
                json.dump(st, f, indent=1)

    def _save(self):
        tmp = self.state_file + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.state, f, indent=1)
        os.replace(tmp, self.state_file)

    def add(self, role, text, **extra):
        """A line of the table's one history. secret=True: Gamemaster logins only, and then health= says what the owner's
        seat reads of it (private.js, #168): True the line, words of code's own instead, or False, a story line."""
        with self.lock:
            entry = {"role": role, "text": text, "t": time.time(), **extra}
            self.state["history"].append(entry)
            self.state["last_used"] = time.time()
            self._save()
            count = len(self.state["history"])
        if role == "dm" or (role == "error" and extra.get("clip")):   # the Gamemaster window posts it in Foundry's chat
                             # at once (GET /events, chat-story.js; that the DM has stopped, dm-stopped.js)
            HUB.publish("reply", mode=self.mode, count=count)
        if self.mode == "tutorial" and PRACTICE is not None:   # a practice night's transcript and DM turns (#100)
            PRACTICE.entry(entry)
        return entry

    def snapshot(self, since=0):
        with self.lock:
            h = self.state["history"]
            # an unprompted turn (alert, quiet, handover, start-up) isn't shown as the DM thinking: watches and
            # refreshes are invisible. A player who writes during a refresh sees "the DM is checking its notes".
            silent = self.turn_kind in ("alert", "quiet", "fix") + DESK_KINDS + RF.KINDS and self.inbox.empty()
            busy = (self.busy and not silent) or not self.inbox.empty() or self.of_owed is not None or self.of_again
            status = "checking its notes" if self.turn_kind in RF.KINDS else self.status
            waiting = (self.gather.waiting(time.time(), self.gather_cfg()["typing_fresh_seconds"])   # gather.py
                       or self._roll_wait_view())                       # the roll desk's wait for a test's rollers
            return {"busy": busy, "status": status if busy else "ready", "waiting": waiting, "stopped": self._stop_view(),
                    "count": len(h), "history": h[since:], "session": self.state.get("session_id"), "stopAt": self.stop_at,
                    "alerts_on": cfg()["alerts_on"], "scribe_on": lcfg()["enabled"],
                    "local": ENGINE.status() if ENGINE else {"state": "off", "reason": ""},
                    "table": {"seen_ago": round(time.time() - TABLE["seen"], 1), "paused": TABLE["paused"],
                              "state": self.state.get("table_state", "play")},
                    "ready": self.ready.view(time.time()),
                    "voting": bool((self.vote_now or {}).get("shown")),       # "The MAGI are voting..." (never a plot vote)
                    "tastes": self.tastes_q.view(),      # who is asked and who answered: never a note's text
                    **for_the_owner(),                    # the owner's seat (#168)
                    "mode": self.mode, "opening": self.opening.view() if self.opening is not None else None}

    # ---------- DM Helper eyes ----------
    def live(self):
        """A session is under way: the DM has a conversation, has spoken in it, and someone has
        said something in the last two hours (a game left overnight isn't under way)."""
        with self.lock:
            return (bool(self.state.get("session_id")) and time.time() - self.state.get("last_used", 0) < 2 * 3600
                    and any(e["role"] == "dm" for e in self.state["history"]))

    tools = None     # tool_use id -> (name, input), this process's calls (for tool-error findings)
    offered = None   # the tool names the DM's processes said they have (their init events): the desk's are cut from it
    turn_whisper = None
    turn_private = ""   # ... and that whisper's own words (bridge_dying.py)

    def kill(self):
        p, self.proc = self.proc, None
        if p and p.poll() is None:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)

    def new_session(self):
        self.turn_outcome = "dropped"             # (a turn that runs ends here, and nobody is told that the DM stopped)
        self.kill()
        voice.stop_speaking()
        with self.lock:
            self._archive(self.state)
            self.state = {"session_id": None, "last_used": time.time(), "history": [], **self._carried(self.state)}
            self._save()
            self.opening = None                    # an opening still playing ends with the old conversation
        with self.ev_lock:                        # the new DM starts from status, not old news
            self.events = []
        self.sched = W.AlertScheduler()
        self.ready.cancel(time.time())
        self.seams, self.roll_pending, self.prefix, self.squeezed, self.refresh_asked = {}, False, [], False, False
        self.fight_said = None
        self.stop_stands = 0.0
        self.do_fails, self.do_facts, self.do_pending = [], [], []
        self.dark_told, self.dark_asked = [], None
        self.do_told_off = False
        self._roll_forget()
        self._blow_forget()
        self._rz_forget()
        self._of_forget()
        self._vote_forget()
        self.scene_watch = WC.SceneWatch()        # no scene of the night that ended is owed a summary (#114)
        self.stopped = self.stopped if self.stopped and self.stopped["kind"] in DS.LASTING else None
        self._desk_drop("a new session")
        self.mark_scene(SC.NEW_SESSION)
        if SCRIBE is not None:
            SCRIBE.force.add(self.mode)            # note everything pending from the night that ended


DMS = {}


# ---------- practice nights (practice players, issue #100 Build 1; practice.py, dm-kit/practice/windows.mjs) ----------
PRACTICE = None                 # PR.Night while one is on or has just ended (made per night)
PRACTICE_PROC = None            # windows.mjs, started by the button

# ---------- the PC kept awake while a game is on (awake.py) ----------
AWAKE = AK.Keeper(lambda: awake_for(), log=log)       # main() starts it
AWAKE_TABLE = AK.Table()
# ... and the hidden login kept in, so a game goes on with no Gamemaster window (login_watch.py, #168)
LOGIN_WATCH = LW.Watch(lambda: table_heard(), lambda: foundry_up(), lambda: login_start(), lambda: login_back(), log=log)   # main() starts it


def dm_for(mode):
    return DMS.get(mode) or DMS["campaign"]


def main():
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        log("bridge already running")
        return
    global ENGINE, SCRIBE, NPCS, NPCS_SANDBOX, CLERK, HAND, GATE, RULE_ZERO, OLD_FACTS, ROLL_DESK, SPOT_LIVE, MEANING
    SPOT_LIVE = True                              # the real bridge: the spotlight's sheets are kept (spotlight.py)
    TONE.path = TONE_FILE                         # the real bridge: Dustin's Tone line (tone.py, #114 Build 2)
    lcfg()                                        # writes local-config.json with the defaults if it's new
    ENGINE = L.Engine(LOCAL_CONFIG, log=log)      # adopts a model server an earlier bridge started
    HAND = TH.Hand(HAND_CONFIG, usage_log=USAGE_LOG, hand_log=HAND_LOG, log=log, on_cap=hand_capped,
                   heard=lambda info: CLAUDE_PLAN.heard(info, time.time()))
    HAND.cfg()                                    # writes hand-config.json with the defaults if it's new
    GATE = G.Gate(system=gate_system, usage_log=USAGE_LOG, log=lambda m: (log(m), _append(HAND_LOG, m)),
                  per_hour=lambda: G.config(HAND.cfg() if HAND else {})["per_hour"])
    RULE_ZERO = rule_zero_crew()                  # no process runs before the first turn of a mode that has it on
    OLD_FACTS = old_facts_crew()                  # nor here, before the first question about an earlier session
    SCRIBE = S.Scribe(SCRIBE_DIR, call=scribe_model, log=log,   # the local model, or the table hand standing in
                      scenes=lambda mode, date: WC.read_scenes(WC.scene_file(scene_folder(mode), date)))
    NPCS = N.Recall(NPC_DIR, log=log)
    NPCS_SANDBOX = N.Recall(SANDBOX_NPC_DIR, log=log, rel=NPC_REL["tutorial"])
    adventures_load_state()                       # which adventures are started, as the DM Helper last said
    nemeses_load_state()                          # the living nemeses' lines, as the DM Helper last said
    CLERK = R.Clerk(RULES_STORE, log=lambda m: _append(RULES_LOG, m), table_rules_src=TABLE_RULES, gaps=RULES_GAPS)
    ROLL_DESK = RD.Desk(system=roll_system, log=lambda m: (log(m), RD.log_line(ROLL_LOG, {"note": m})),
                        per_hour=lambda: RD.load_config(ROLL_CONFIG)["per_hour"])
    roll_build()                                  # the roll desk's instructions, cut from the guide (its start-up check)
    DMS["campaign"] = DM("campaign")
    DMS["tutorial"] = DM("tutorial")
    cfg()                                         # writes watch-config.json with the defaults if it's new
    RF.load_config(REFRESH_CONFIG)                # and refresh-config.json
    fight_build()                                 # the fight desk's guide, cut from the DM's (its start-up check)
    MEANING = MN.Host(DM_DIR, WORLD_CONFIG, MEANING_CACHE, WC.load, N.load, cards_now=meaning_all_cards, log=log)
    MEANING.start()                               # matching by meaning (#114 Build 3): the model loads in the background
    AWAKE.start()                                 # no sleep while a player is in the game (awake.py)
    LOGIN_WATCH.start()                           # the hidden login comes back by itself (login_watch.py)
    threading.Thread(target=alert_loop, daemon=True).start()
    threading.Thread(target=scribe_loop, daemon=True).start()
    threading.Thread(target=tastes_loop, daemon=True).start()   # the night's read of what each player enjoys (#77)
    threading.Thread(target=magi_loop, daemon=True).start()     # what each of the MAGI is doing, for the board (#112)
    log(f"bridge listening on {PORT}, claude = {claude_exe()}")
    srv.serve_forever()


if __name__ == "__main__":
    main()
