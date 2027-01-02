"""What the DM's own process may touch (dm_access.py; project review 2027-01-02, finding 2).
Run in the panel folder:  python -m unittest test_dm_access -v
Nothing is started: the bridge's Popen is faked, and its logs folder is a temporary one.
"""
import glob
import json
import os
import re
import tempfile
import threading
import time
import unittest

import bridge as B
import dm_access as DA

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def guide_text():
    """Everything the DM is told: its guide, the guide's parts, the sandbox's file, the procedures."""
    files = [os.path.join(KIT, "CLAUDE.md"), os.path.join(KIT, "sandbox", "SANDBOX.md")]
    files += glob.glob(os.path.join(KIT, "guide", "**", "*.md"), recursive=True)
    files += glob.glob(os.path.join(KIT, "procedures", "*.md"))
    out = {}
    for f in files:
        with open(f, encoding="utf-8") as h:
            out[os.path.relpath(f, KIT).replace(os.sep, "/")] = h.read()
    return out


def rules(cmd, flag):
    """The arguments after a flag, up to the next flag."""
    i = cmd.index(flag) + 1
    j = next((k for k in range(i, len(cmd)) if str(cmd[k]).startswith("--")), len(cmd))
    return cmd[i:j]


class Flags(unittest.TestCase):
    def test_refuses_what_is_not_listed(self):
        f = DA.flags()
        self.assertEqual(f[f.index("--permission-mode") + 1], "dontAsk")
        self.assertNotIn("acceptEdits", f)

    def test_no_shell(self):
        f = DA.flags()
        built = f[f.index("--tools") + 1].split(",")
        self.assertEqual(built, ["Read", "Grep", "Glob", "Edit", "Write", "ToolSearch"])
        for shell in ("Bash", "PowerShell"):
            self.assertNotIn(shell, built)
            self.assertIn(shell, rules(f, "--disallowedTools"))            # by name too, whatever --tools says later
            self.assertFalse([a for a in rules(f, "--allowedTools") if a.startswith(shell)])

    def test_no_whole_server_and_no_bare_edit(self):
        allow = rules(DA.flags(), "--allowedTools")
        self.assertNotIn("mcp__foundry-mcp", allow)                        # the old rule: every Foundry tool
        self.assertFalse([a for a in allow if a.endswith("*") and a.startswith("mcp__")])
        for bare in ("Edit", "Write", "Bash", "WebFetch", "WebSearch", "Agent", "Task"):
            self.assertNotIn(bare, allow)
        self.assertEqual([a for a in allow if a.startswith("mcp__")], DA.own_tools())

    def test_no_foundry_tool_that_deletes_or_moves_time(self):
        for t in (*DA.FOUNDRY_TOOLS, *DA.USED_TOOLS):
            self.assertNotRegex(t, r"delete|remove|clear|purge|destroy|advance-world-time|roll-dice|combat", t)
        self.assertFalse(set(DA.FOUNDRY_TOOLS) & set(DA.USED_TOOLS))

    def test_every_foundry_tool_is_one_the_guide_names(self):
        text = "\n".join(guide_text().values())
        for t in DA.FOUNDRY_TOOLS:
            self.assertIn(f"`{t}`", text, f"{t} is on the DM's list but its guide never names it")

    def test_every_foundry_tool_the_guide_names_is_listed_or_known(self):
        """A build that teaches the DM a new Foundry tool must put it on the list, or the DM is told to call a tool it
        is refused. The names come from the tools offered on the PC (the fight desk's tests hold a sample) and from
        the guide's own words beside them."""
        text = "\n".join(guide_text().values())
        named = set(re.findall(r"`((?:get|list|search|create|update|manage|switch|set|toggle|move|control|execute|"
                               r"advance|delete)-[a-z-]+)`", text))
        not_tools = {"advance-world-time"}                                 # named only to say "never"
        self.assertFalse(sorted(named - set(DA.FOUNDRY_TOOLS) - not_tools))

    def test_writes_are_its_records_only(self):
        allow = rules(DA.flags(), "--allowedTools")
        edits = [a for a in allow if a.startswith("Edit(")]
        self.assertEqual(edits, [f"Edit({p})" for p in DA.WRITES])
        for p in DA.WRITES:
            self.assertTrue(p.startswith("/"), p)                          # from its own folder, never "anywhere"
            self.assertNotIn("..", p)
            self.assertNotRegex(p, r"^/(\*\*|\*)$")
            self.assertNotRegex(p, r"^/(guide|panel/(?!handover/)|foundry|hand|fight|roll|build-test|practice|\.claude)/", p)
            self.assertNotRegex(p, r"\.(py|js|mjs|ps1|cmd)$", p)
        for must in ("/campaign-log.md", "/npcs/**", "/handouts/**", "/world/**", "/table-rules.md", "/voice/cast.json",
                     "/panel/handover/**", "/sandbox/handover.md", "/sandbox/sandbox-log.md"):
            self.assertIn(must, DA.WRITES)

    def test_the_handover_notes_are_writable(self):
        import refresh as RF
        for mode in ("campaign", "tutorial"):
            note = "/" + RF.note_rel(mode).replace("\\", "/")
            self.assertTrue(any(note == p or (p.endswith("/**") and note.startswith(p[:-2])) for p in DA.WRITES), note)

    def test_code_and_guide_are_read_only(self):
        deny = rules(DA.flags(), "--disallowedTools")
        for p in ("/CLAUDE.md", "/guide/**", "/sandbox/SANDBOX.md", "/panel/*.py", "/foundry/**",
                  "/voice/foundry-module/**", "/hand/**", "/.claude/**"):
            self.assertIn(f"Edit({p})", deny)
        self.assertFalse(set(DA.WRITES) & set(DA.READ_ONLY))

    def test_a_rule_is_one_argument(self):
        for a in DA.flags(["mcp__foundry-mcp__delete-scene"]):
            self.assertNotIn(",", a.replace("Read,Grep,Glob,Edit,Write,ToolSearch", ""))


class Hidden(unittest.TestCase):
    OFFERED = ["Bash", "Read", "mcp__foundry-mcp__execute-macro", "mcp__foundry-mcp__move-token",
               "mcp__foundry-mcp__delete-scene", "mcp__foundry-mcp__delete-actor", "mcp__suno__make-song"]

    def test_every_mcp_tool_but_its_own(self):
        self.assertEqual(DA.denied_tools(self.OFFERED),
                         ["mcp__foundry-mcp__delete-actor", "mcp__foundry-mcp__delete-scene", "mcp__suno__make-song"])
        self.assertEqual(DA.denied_tools(None), [])

    def test_in_the_command(self):
        deny = rules(DA.flags(self.OFFERED), "--disallowedTools")
        self.assertIn("mcp__foundry-mcp__delete-scene", deny)
        self.assertNotIn("mcp__foundry-mcp__execute-macro", deny)
        self.assertNotIn("Read", deny)

    def test_shown_in_the_log_as_counts(self):
        line = DA.shown(["claude", "-p", *DA.flags(self.OFFERED), "--model", "m"])
        self.assertRegex(line, r"--allowedTools <\d+ rules> --disallowedTools <\d+ rules> --model m$")
        self.assertIn("--permission-mode dontAsk", line)
        self.assertNotIn("delete-scene", line)

    def test_kept_between_starts(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertIsNone(DA.load_offered(d))
            DA.save_offered(d, self.OFFERED)
            self.assertEqual(DA.load_offered(d), sorted(self.OFFERED))
            with open(os.path.join(d, DA.FILE), "w", encoding="utf-8") as f:
                f.write("{not json")
            self.assertIsNone(DA.load_offered(d))

    def test_strays(self):
        used = ["Bash", "Bash", "Read", "mcp__foundry-mcp__execute-macro", "mcp__foundry-mcp__delete-scene", "PowerShell"]
        self.assertEqual(DA.strays(used), {"Bash": 2, "PowerShell": 1, "mcp__foundry-mcp__delete-scene": 1})


class FakeProc:
    pid = 0

    def __init__(self, lines=()):
        self.stdout = iter(lines)

    def wait(self):
        return 0

    def poll(self):
        return 0


class Start(unittest.TestCase):
    """The bridge's DM starts with those flags, in both modes, and keeps the tool list it hears."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.saved = (B.LOG, B.LOGDIR, B.subprocess.Popen)
        B.LOG = os.path.join(self.tmp.name, "bridge.log")
        B.LOGDIR = self.tmp.name
        self.calls = []

        def fake_popen(cmd, **kw):
            kw.get("stderr") and kw["stderr"].close()
            self.calls.append((cmd, kw))
            return FakeProc()
        B.subprocess.Popen = fake_popen

    def tearDown(self):
        B.LOG, B.LOGDIR, B.subprocess.Popen = self.saved
        self.tmp.cleanup()

    def dm(self, mode):
        d = B.DM.__new__(B.DM)           # no worker thread, no state file
        d.mode, d.lock, d.turn_done, d.proc = mode, threading.RLock(), threading.Event(), None
        d.state = {"session_id": None, "last_used": time.time(), "history": []}
        return d

    def test_both_modes(self):
        for mode in ("campaign", "tutorial"):
            d = self.dm(mode)
            d._start()
            cmd, kw = self.calls[-1]
            self.assertEqual(cmd[cmd.index("--permission-mode") + 1], "dontAsk", mode)
            self.assertEqual(cmd[cmd.index("--tools") + 1], "Read,Grep,Glob,Edit,Write,ToolSearch", mode)
            self.assertNotIn("acceptEdits", cmd)
            self.assertNotIn("mcp__foundry-mcp,Read,Grep,Glob,Edit,Write", cmd)
            self.assertEqual(cmd[cmd.index("--model") + 1], B.DM_MODEL)
            self.assertEqual(cmd[-2], "--append-system-prompt")            # the flags took nothing after them
            self.assertEqual(kw["cwd"], B.DM_DIR)
        with open(B.LOG, encoding="utf-8") as f:
            log = f.read()
        self.assertIn("--permission-mode dontAsk", log)
        self.assertIn("not known yet", log)

    def test_the_first_start_after_a_bridge_start_hides_what_the_last_one_heard(self):
        DA.save_offered(B.LOGDIR, Hidden.OFFERED)
        d = self.dm("campaign")
        d._start()
        cmd, _ = self.calls[-1]
        self.assertIn("mcp__foundry-mcp__delete-scene", rules(cmd, "--disallowedTools"))
        self.assertEqual(d.offered, sorted(Hidden.OFFERED))
        with open(B.LOG, encoding="utf-8") as f:
            self.assertNotIn("not known yet", f.read())

    def test_an_init_event_is_kept_for_the_next_start(self):
        d = self.dm("tutorial")
        d.tools, d.offered = None, None
        init = json.dumps({"type": "system", "subtype": "init", "tools": Hidden.OFFERED})
        d._reader(FakeProc([init + "\n"]))
        self.assertEqual(DA.load_offered(B.LOGDIR), sorted(Hidden.OFFERED))
        # a later process, started with the hidden tools gone from its list, never shrinks what is known
        init = json.dumps({"type": "system", "subtype": "init", "tools": ["Read", "mcp__foundry-mcp__execute-macro"]})
        d._reader(FakeProc([init + "\n"]))
        self.assertEqual(DA.load_offered(B.LOGDIR), sorted(Hidden.OFFERED))
        self.assertEqual(d.offered, sorted(Hidden.OFFERED))                # the fight desk's own list is cut from it


if __name__ == "__main__":
    unittest.main()
