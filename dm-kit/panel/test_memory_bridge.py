"""Bridge tests for campaign memory, Build 2 (brief project-files/briefs/campaign-memory.md): old sessions are filed
before a session's first prompt, the scribe's story-so-far comes only while the DM's own write-up is missing, and
GET /reading counts what the DM reads at the start. No Claude, no Foundry.
Run in the panel folder:  python -m unittest test_memory_bridge -v
"""
import os
import time
import unittest

import active as AC
import bridge
import check_malus as cm
import scribe as S
from test_world_cards_bridge import Base

NOTES = "[Scribe's notes, from the DM Helper's scribe."
LOG = """# Malus sandbox log

## Current situation
- Location: The Old Toll Inn

## Open plot threads
- What Udo Brenner wants with the gate. (seen)

## XP ledger
| Session | Awarded | Reason |
|---|---|---|
| Session 5 | 100 XP each | session award |
| Session 1 | 90 XP each | session award |

## Stars and wishes
- Session 5, Sable (Miri): star: the chase; wish: a mystery.
- Session 1, Sable (Miri): star: the inn; wish: a fight.

## Session log
(Newest first.)
### Session 5 (2026-03-01; 5 Pflugzeit 2513 IC)
talk. The newest.

### Session 4 (2026-02-22; 3 Pflugzeit 2513 IC)
talk. Before it.

### Session 3 (2026-02-15; 1 Pflugzeit 2513 IC)
talk. Before that.

### Session 1 (2026-02-01; 20 Jahrdrung 2513 IC)
fight. The first night.

## Next up (DM prep, not canon)
Nothing yet.
"""


class Memory(Base):
    def setUp(self):
        super().setUp()
        with open(bridge.SANDBOX_LOG, "w", encoding="utf-8", newline="") as f:
            f.write(LOG)
        self.sessions = os.path.join(bridge.SANDBOX_DIR, "sessions")

    def log_text(self):
        with open(bridge.SANDBOX_LOG, encoding="utf-8", newline="") as f:
            return f.read()

    # ---------- old sessions ----------
    def test_a_sessions_first_prompt_files_the_sessions_older_than_the_newest_three(self):
        self.dm.state["session_id"] = None
        self.prompt()
        self.assertEqual(os.listdir(self.sessions), ["001-2026-02-01.md"])
        with open(os.path.join(self.sessions, "001-2026-02-01.md"), encoding="utf-8") as f:
            one = f.read()
        self.assertIn("## Write-up\nfight. The first night.\n", one)
        self.assertIn("- Session 1, Sable (Miri): star: the inn; wish: a fight.", one)
        self.assertIn("| Session 1 | 90 XP each | session award |", one)
        after = self.log_text()
        self.assertNotIn("Session 1", after)
        self.assertIn("### Session 3 (2026-02-15", after)
        self.assertEqual(after, LOG.replace("| Session 1 | 90 XP each | session award |\n", "")
                         .replace("- Session 1, Sable (Miri): star: the inn; wish: a fight.\n", "")
                         .replace("\n### Session 1 (2026-02-01; 20 Jahrdrung 2513 IC)\nfight. The first night.\n", ""))

    def test_a_prompt_in_the_middle_of_a_session_moves_nothing(self):
        self.prompt()                                     # the conversation is running, its last turn a minute ago
        self.assertFalse(os.path.exists(self.sessions))
        self.assertEqual(self.log_text(), LOG)

    def test_a_first_prompt_after_a_long_gap_files_them_too(self):
        self.dm.state["last_turn_end"] = time.time() - 30 * 3600
        self.prompt()
        self.assertTrue(os.path.exists(os.path.join(self.sessions, "001-2026-02-01.md")))

    def test_the_switch_turns_it_off_and_the_fight_desk_never_files(self):
        self.dm.state["session_id"] = None
        self.cfg["session_files"] = False
        self.prompt()
        self.assertEqual(self.log_text(), LOG)

    def test_a_log_that_cannot_be_filed_never_stops_the_prompt(self):
        self.dm.state["session_id"] = None
        with open(self.sessions, "w", encoding="utf-8") as f:      # a file where the folder should be
            f.write("in the way")
        self.assertIn("I look around.", self.prompt())
        self.assertEqual(self.log_text(), LOG)

    # ---------- the active list reads the log ----------
    def test_the_active_list_names_who_the_open_threads_name(self):
        self.dm.state["session_id"] = None
        act = self.prompt().split(AC.HEADER)[1].split("\n\n")[0]
        self.assertIn("Named in the open plot threads:\n- Udo Brenner:", act)

    def test_a_sessions_first_prompt_in_a_conversation_that_goes_on_gets_the_list_too(self):
        self.dm.state["last_turn_end"] = time.time() - 30 * 3600       # the same conversation, a week's gap in small
        p = self.prompt()
        self.assertIn(AC.HEADER, p)
        self.assertNotIn("on file (", p.split(AC.HEADER)[0])            # and no list of names before it
        self.dm.state["last_turn_end"] = time.time() - 60
        self.assertNotIn(AC.HEADER, self.prompt())

    # ---------- the scribe's story-so-far ----------
    def scribe(self, night):
        bridge.SCRIBE = S.Scribe(os.path.join(self.tmp, "scribe"), call=lambda m, **k: None)
        os.makedirs(os.path.join(self.tmp, "scribe", "notes"), exist_ok=True)
        with open(bridge.SCRIBE.notes_path("tutorial", night), "w", encoding="utf-8") as f:
            f.write("- 21:00 The party reached the inn.\n")
        self.dm.scribed = lambda: True
        self.dm.state["session_id"] = None

    def test_the_scribes_notes_come_while_the_last_night_has_no_write_up(self):
        self.scribe("2026-03-08")                         # a night after session 5's date: its write-up was missed
        self.assertIn(NOTES, self.prompt())

    def test_the_scribes_notes_stay_away_once_the_write_up_is_in_the_log(self):
        self.scribe("2026-03-01")                         # session 5 is that night's write-up
        self.assertNotIn(NOTES, self.prompt())
        self.scribe("2026-02-27")
        self.assertNotIn(NOTES, self.prompt())

    def test_a_log_with_no_session_heads_gets_the_notes_as_before(self):
        with open(bridge.SANDBOX_LOG, "w", encoding="utf-8") as f:
            f.write("# Malus sandbox log\n\n## Notes\n- nothing\n")
        self.scribe("2026-03-01")
        self.assertIn(NOTES, self.prompt())

    # ---------- GET /reading ----------
    def test_the_reading_is_counted_by_part_with_the_active_list_and_the_tables_state(self):
        r = bridge.reading_get("tutorial")
        self.assertTrue(r["ok"])
        self.assertEqual(r["state"], "ok")
        parts = {p["name"]: p for p in r["parts"]}
        self.assertGreater(parts["three sessions"]["chars"], 300)
        self.assertGreater(parts["active list"]["chars"], len(AC.HEADER))
        self.assertEqual(parts["status answers"]["chars"], 0)
        self.assertFalse(r["status_seen"])
        self.assertEqual(r["sessions_filed"], 0)
        self.assertEqual(r["active"]["listed"] + r["active"]["rest"], 5)
        self.dm._fetch_state = lambda why: "[Table state, a map change]"
        self.dm.do_state_due = "the players' map changed"
        self.prompt()                                     # the state after a map change is not the start's reading
        self.assertFalse(bridge.reading_get("tutorial")["status_seen"])
        self.dm.state["session_id"] = None
        self.dm._fetch_state = lambda why: "[Table state, from the DM Helper's status, read just now]\n" + "x" * 500
        self.prompt()
        r = bridge.reading_get("tutorial")
        self.assertTrue(r["status_seen"])
        self.assertGreater({p["name"]: p for p in r["parts"]}["status answers"]["chars"], 500)
        self.assertEqual(r["sessions_filed"], 1)
        self.assertEqual(r["total"], sum(p["chars"] for p in r["parts"]))

    def test_a_part_over_its_share_is_named_and_nothing_else_happens(self):
        with open(os.path.join(bridge.SANDBOX_DIR, "plan.md"), "w", encoding="utf-8") as f:
            f.write("p" * 15000)
        r = bridge.reading_get("tutorial")
        self.assertEqual((r["state"], r["over"]), ("warn", ["plan"]))
        self.assertIn("over its share: plan", r["detail"])


class Row(unittest.TestCase):
    """Check Malus: "Start-of-session reading" (never red)."""
    OK = {"ok": True, "state": "ok", "total": 21000, "limit": 60000, "over": [], "status_seen": True,
          "parts": [{"name": "plan", "chars": 9000, "share": 14000, "over": False}]}

    def check(self, st, answer=None, err=None, kit=None):
        def get(url):
            self.url = url
            if err:
                raise err
            return answer
        return cm.check_reading({"bridge_url": "http://127.0.0.1:30777"}, st, get=get, kit=kit)

    def test_green_under_every_share(self):
        r = self.check({"health": {}}, self.OK)
        self.assertEqual((r["state"], r["name"]), ("ok", "Start-of-session reading"))
        self.assertEqual(r["detail"], "21,000 of 60,000 characters, every part within its share.")
        self.assertTrue(self.url.endswith("/reading?mode=campaign"))
        self.assertIn("reading", cm.ORDER)

    def test_yellow_names_the_part_that_is_over_and_never_red(self):
        over = dict(self.OK, state="warn", over=["plan"], parts=[{"name": "plan", "chars": 16322, "share": 14000, "over": True}])
        r = self.check({"health": {}}, over)
        self.assertEqual(r["state"], "warn")
        self.assertIn("Over its share: plan is 16,322 of 14,000.", r["detail"])
        self.assertIn("Nothing to do before play", r["fix"])

    def test_the_tables_state_not_yet_seen_is_said(self):
        r = self.check({"health": {}}, dict(self.OK, status_seen=False))
        self.assertIn("counted once a session has started", r["detail"])

    def test_with_the_bridge_down_the_files_alone_are_counted(self):
        import tempfile
        with tempfile.TemporaryDirectory() as kit:
            with open(os.path.join(kit, "campaign-log.md"), "w", encoding="utf-8") as f:
                f.write("# Log\n\n## Current situation\n- Here.\n")
            for st, kw in (({"health": None}, {}), ({"health": {}}, {"err": TimeoutError()}), ({"health": {}}, {"answer": {"ok": False}})):
                r = self.check(st, kit=kit, **kw)
                self.assertEqual(r["state"], "ok")
                self.assertIn("the files alone", r["detail"])
            with open(os.path.join(kit, "campaign-arc.md"), "w", encoding="utf-8") as f:
                f.write("p" * 14001)
            r = self.check({"health": None}, kit=kit)
            self.assertEqual(r["state"], "warn")
            self.assertIn("plan is 14,001 of 14,000", r["detail"])


if __name__ == "__main__":
    unittest.main()
