"""Tests for check_malus.py (the parts that need no Foundry): python -m unittest test_check_malus"""
import datetime
import json
import os
import shutil
import tempfile
import time
import unittest

import check_malus as cm

C = {"required_modules": ["malus-narrator", "foundry-tube"], "mcp_module_pattern": "mcp",
     "required_macros": ["DM Helper", "YouTube Music", "Soundscape"], "table_alive_seconds": 150,
     "backup_max_hours": 12}

GOOD = {"foundry": "14.370", "system": {"version": "10.1.2"},
        "modules": {"malus-narrator": {"version": "1.0"}, "foundry-tube": {"version": "1.5.0"},
                    "ninjos-foundry-mcp": {"version": "14.2611.1"}, "wfrp4e-core": {"version": "8.0.1"},
                    "calendaria": {"version": "1"}},
        "macros": ["DM Helper", "YouTube Music", "Soundscape", "Other"], "dmHelperScript": True,
        "paused": False, "audioLocked": False,
        "users": [{"name": "Gamemaster", "gm": True, "active": True},
                  {"name": "Player One", "gm": False, "pc": "Alda", "active": True},
                  {"name": "Player Two", "gm": False, "pc": "Brokk", "active": False}],
        "pcsNoPlayer": ["Corvin"]}


def st_with(h, seen=10):
    return {"health": {"table_seen_seconds": seen, "health": h}}


class WindowsRestart(unittest.TestCase):
    """An update that waits for a restart is told before the game (brief no-windows-stops.md)."""
    def row(self, waiting):
        return cm.check_restart({}, {}, read=lambda: waiting)

    def test_a_waiting_restart_warns_before_the_game(self):
        r = self.row(True)
        self.assertEqual(r["state"], "warn")
        self.assertIn("before you play", r["fix"])

    def test_no_restart_waiting_is_fine_and_says_nothing_of_the_active_hours(self):
        r = self.row(False)
        self.assertEqual((r["state"], r["detail"], r["fix"]), ("ok", "No restart is waiting.", ""))

    def test_no_row_off_windows_and_a_place_on_the_page(self):
        self.assertIsNone(self.row(None))
        self.assertIn("restart", cm.ORDER)


class Inside(unittest.TestCase):
    def test_all_good(self):
        self.assertEqual(cm.check_inside(C, st_with(GOOD))["state"], "ok")

    def test_missing_macro_and_module(self):
        h = dict(GOOD, macros=["DM Helper"], modules={"malus-narrator": {}})
        r = cm.check_inside(C, st_with(h))
        self.assertEqual(r["state"], "fail")
        for bit in ("foundry-tube", "MCP", "YouTube Music", "Soundscape"):
            self.assertIn(bit, r["detail"])

    def test_paused_is_a_warning(self):
        r = cm.check_inside(C, st_with(dict(GOOD, paused=True, audioLocked=True)))
        self.assertEqual(r["state"], "warn")
        self.assertIn("Click once", r["fix"])

    def test_a_login_whose_sound_waits_for_a_click_is_named(self):
        # issue #25 Build 1: each login plays the DM's voice itself, and tells the Gamemaster window (chat-story.js)
        h = dict(GOOD, sounds=[{"name": "Gamemaster", "locked": False, "on": True}, {"name": "Sable", "locked": True, "on": True},
                               {"name": "Riki", "locked": False, "on": False}, {"name": "Late", "locked": None, "on": None}])
        r = cm.check_inside(C, st_with(h))
        self.assertEqual(r["state"], "warn")
        self.assertIn("Sable: sound is waiting for a click", r["detail"])
        self.assertIn("Riki has the DM voice off", r["detail"])
        self.assertNotIn("Gamemaster:", r["detail"])
        self.assertNotIn("Late", r["detail"])
        self.assertIn("Sable", r["fix"])

    def test_recent_music_failure_warns(self):
        h = dict(GOOD, soundscape={"failure": {"t": time.time() * 1000 - 60000, "why": "no internet"}})
        r = cm.check_inside(C, st_with(h))
        self.assertEqual(r["state"], "warn")
        self.assertIn("no internet", r["detail"])
        old = dict(GOOD, soundscape={"failure": {"t": time.time() * 1000 - 8 * 3600e3, "why": "x"}})
        self.assertEqual(cm.check_inside(C, st_with(old))["state"], "ok")

    def test_stale_table_waits(self):
        self.assertEqual(cm.check_inside(C, st_with(GOOD, seen=900))["state"], "wait")
        self.assertEqual(cm.check_gm(C, st_with(GOOD, seen=900))["state"], "wait")
        self.assertEqual(cm.check_gm(C, {"health": None})["state"], "wait")


class TheTablesWindow(unittest.TestCase):
    """The hidden Claude login's window runs the table when no Gamemaster window is in (#135, #168): play needs no more."""
    HIDDEN = dict(GOOD, reportedBy="Claude")

    def test_the_hidden_login_is_enough(self):
        r = cm.check_gm(C, st_with(self.HIDDEN))
        self.assertEqual(r["state"], "ok")
        self.assertIn("hidden Claude login runs the table", r["detail"])
        self.assertIn("Gamemaster window", cm.check_gm(C, st_with(dict(GOOD, reportedBy="Gamemaster")))["detail"])

    def test_nobody_yet_says_what_is_waited_for_and_what_to_do(self):
        r = cm.check_gm(C, st_with(GOOD, seen=900))
        self.assertIn("hidden Claude login", r["detail"])
        self.assertIn("by itself", r["fix"])

    def test_a_login_that_could_not_be_brought_back_is_red(self):
        r = cm.check_gm(C, {**st_with(GOOD, seen=900), "state": {"table_login": "Gone: restart Malus."}})
        self.assertEqual((r["state"], r["detail"]), ("fail", "Gone: restart Malus."))
        self.assertEqual(cm.check_gm(C, {**st_with(self.HIDDEN), "state": {"table_login": None}})["state"], "ok")

    def test_locked_sound_in_a_window_nobody_can_click_in(self):
        r = cm.check_inside(C, st_with(dict(self.HIDDEN, audioLocked=True)))
        self.assertEqual(r["state"], "warn")
        self.assertIn("music", r["detail"])
        self.assertNotIn("click once anywhere", r["fix"].lower())
        self.assertIn("lick once anywhere", cm.check_inside(C, st_with(dict(GOOD, audioLocked=True)))["fix"])


class PlayersAndVersions(unittest.TestCase):
    def test_players(self):
        d = cm.check_players(C, st_with(GOOD))["detail"]
        self.assertIn("Player One (Alda)", d)
        self.assertNotIn("Player Two", d)
        self.assertIn("Corvin", d)

    def test_encounters_on_no_scene_are_named_never_deleted(self):
        self.assertIsNone(cm.check_encounters(C, st_with(GOOD)), "an older module says nothing: no line")
        self.assertIsNone(cm.check_encounters(C, st_with(dict(GOOD, encounters={"sceneless": []}))), "none: no line")
        r = cm.check_encounters(C, st_with(dict(GOOD, encounters={"sceneless": [
            {"id": "CQNrPg92hiP4t6fl", "combatants": 0, "started": False}, {"id": "abc", "combatants": 1, "started": True}]})))
        self.assertEqual(r["state"], "warn")
        self.assertIn("CQNrPg92hiP4t6fl (0 combatants, not started)", r["detail"])
        self.assertIn("abc (1 combatant, started)", r["detail"])
        self.assertIn("backup", r["fix"])
        self.assertIn("encounters", cm.ORDER)

    def test_world_timeline_loaded_and_its_events_counted(self):
        self.assertIsNone(cm.check_world(C, st_with(GOOD)), "an older module says nothing: no line")
        r = cm.check_world(C, st_with(dict(GOOD, world={"build": "world 2026-11-27", "events": 643, "version": 1, "error": None})))
        self.assertEqual((r["state"], r["detail"]), ("ok", "The world timeline is loaded: 643 events."))
        r = cm.check_world(C, st_with(dict(GOOD, world=None)))
        self.assertEqual(r["state"], "warn")
        self.assertIn("not loaded", r["detail"])
        self.assertIn("F5", r["fix"])
        r = cm.check_world(C, st_with(dict(GOOD, world={"events": None, "error": "the timeline file did not load (HTTP 404)"})))
        self.assertEqual(r["state"], "warn")
        self.assertIn("HTTP 404", r["detail"])
        self.assertIn("world", cm.ORDER)

    def test_versions_changed(self):
        st = st_with(GOOD)
        r = cm.check_versions(C, st, {"versions": {"Foundry": "14.360", "foundry-tube": "1.5.0"}})
        self.assertIn("Foundry 14.360 to 14.370", r["detail"])
        self.assertNotIn("calendaria", st["versions"])
        self.assertIn("wfrp4e-core", st["versions"])
        r = cm.check_versions(C, st, {"versions": dict(st["versions"])})
        self.assertIn("nothing updated", r["detail"])

    def test_the_game_system_is_pinned(self):
        """WFRP4e stays on 10.1.2 until its update has a build of its own (Dustin, 2026-12-22)."""
        c = dict(C, system_pin="10.1.2")
        self.assertEqual(cm.check_versions(c, st_with(GOOD), None)["state"], "info")
        r = cm.check_versions(c, st_with(dict(GOOD, system={"version": "10.2.1"})), None)
        self.assertEqual(r["state"], "warn")
        self.assertIn("10.2.1", r["detail"])
        self.assertIn("10.1.2", r["detail"])


class Backup(unittest.TestCase):
    def test_backup_state(self):
        with tempfile.TemporaryDirectory() as d:
            c = dict(C, backups=d)
            self.assertEqual(cm.backup_state(c), (None, None, 0))
            stamp = lambda ago: "malus-" + time.strftime("%Y-%m-%d_%H%M%S", time.localtime(time.time() - ago))
            old, new = os.path.join(d, stamp(7200)), os.path.join(d, stamp(0))
            os.makedirs(old)
            os.makedirs(new)
            open(os.path.join(new, "x.db"), "w").close()
            path, hours, n = cm.backup_state(c)
            self.assertEqual((os.path.basename(path), n), (os.path.basename(new), 1))
            self.assertLess(hours, 0.1)

    def test_age_from_the_name_not_the_copied_dates(self):
        with tempfile.TemporaryDirectory() as d:
            name = "malus-" + time.strftime("%Y-%m-%d_%H%M%S", time.localtime(time.time() - 600))
            old = os.path.join(d, "malus-2026-01-01_000000")
            os.makedirs(os.path.join(d, name)); os.makedirs(old)
            open(os.path.join(d, name, "x.db"), "w").close()
            os.utime(os.path.join(d, name), (time.time() - 72000, time.time() - 72000))   # robocopy kept old dates
            path, hours, n = cm.backup_state(dict(C, backups=d))
            self.assertEqual(os.path.basename(path), name)
            self.assertLess(hours, 0.5)

    def test_copies_made_in_play(self):
        """tools/play-copy.mjs: a copy counts once it has opened (its copy.json); a last try that failed is red."""
        now = time.mktime((2026, 12, 28, 22, 0, 0, 0, 0, -1))
        with tempfile.TemporaryDirectory() as d:
            c = dict(C, play_backups=os.path.join(d, "play"), play_status=os.path.join(d, "play-copy.json"))
            self.assertEqual(cm.play_state(c, now), ("no copy made in play yet", None))
            for name, ok in (("malus-2026-12-28_210000", True), ("malus-2026-12-28_213000", True),
                             ("malus-2026-12-28_215500.failed", False), ("malus-2026-12-28_215900", False)):
                os.makedirs(os.path.join(c["play_backups"], name))
                if ok:
                    open(os.path.join(c["play_backups"], name, "copy.json"), "w").close()
            self.assertEqual(cm.play_state(c, now), ("2 copies made in play, the newest 30 minutes ago, each opened", None))
            with open(c["play_status"], "w") as f:
                json.dump({"state": "copied", "at": now - 1800}, f)
            self.assertIsNone(cm.play_state(c, now)[1])
            with open(c["play_status"], "w") as f:
                json.dump({"state": "fail", "at": now - 300, "why": "the copy would not open after 3 tries (actors: ...)"}, f)
            words, fix = cm.play_state(c, now)
            self.assertIn("did not open 5 minutes ago (the copy would not open after 3 tries", words)
            self.assertIn("Tell Claude", fix)

    def test_a_play_copy_that_did_not_open_turns_the_row_red(self):
        with tempfile.TemporaryDirectory() as d:
            c = dict(C, backups=os.path.join(d, "start"), play_backups=os.path.join(d, "play"), play_status=os.path.join(d, "s.json"))
            c.pop("offsite", None)
            new = os.path.join(c["backups"], "malus-" + time.strftime("%Y-%m-%d_%H%M%S"))
            os.makedirs(new)
            open(os.path.join(new, "world.json"), "w").close()
            r = cm.check_backup(c, {})
            self.assertEqual(r["state"], "ok")
            self.assertIn("no copy made in play yet.", r["detail"])
            with open(c["play_status"], "w") as f:
                json.dump({"state": "fail", "at": time.time(), "why": "x"}, f)
            self.assertEqual(cm.check_backup(c, {})["state"], "fail")
            os.rename(new, os.path.join(c["backups"], "malus-2026-01-01_000000"))      # an old backup's yellow does not hide it
            self.assertEqual(cm.check_backup(c, {})["state"], "fail")

    def test_a_copy_job_that_stopped_is_named(self):
        now = time.mktime((2026, 12, 28, 22, 0, 0, 0, 0, -1))
        with tempfile.TemporaryDirectory() as d:
            c = dict(C, play_backups=os.path.join(d, "play"), play_status=os.path.join(d, "s.json"))
            os.makedirs(os.path.join(c["play_backups"], "malus-2026-12-28_210000"))
            open(os.path.join(c["play_backups"], "malus-2026-12-28_210000", "copy.json"), "w").close()
            with open(c["play_status"], "w") as f:
                json.dump({"state": "copied", "at": now - 3600, "ran": now - 600}, f)
            self.assertNotIn("last ran", cm.play_state(c, now)[0])
            with open(c["play_status"], "w") as f:
                json.dump({"state": "copied", "at": now - 3600, "ran": now - 3 * 3600}, f)
            self.assertIn("(the copy job last ran 3.0 hours ago)", cm.play_state(c, now)[0])

    def test_words_after_the_date_do_not_make_an_old_backup_new(self):
        """The move to J: (2026-12-23) gave every old copy a new creation time."""
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "malus-2026-11-18_232513-before-map-rebuild"))
            self.assertGreater(cm.backup_state(dict(C, backups=d), now=time.mktime((2026, 12, 23, 0, 0, 0, 0, 0, -1)))[1], 800)


class Offsite(unittest.TestCase):
    """The weekly copy in OneDrive: an emptied (online only) zip is one that uploaded."""
    NOW = time.mktime((2026, 12, 30, 12, 0, 0, 0, 0, -1))

    def state(self, zips, backups=()):
        with tempfile.TemporaryDirectory() as d:
            c = {"offsite": os.path.join(d, "OneDrive"), "backups": os.path.join(d, "J")}
            for name in backups:
                os.makedirs(os.path.join(c["backups"], name))
            os.makedirs(c["offsite"])
            for name, copied_days_ago, _ in zips:
                p = os.path.join(c["offsite"], name)
                open(p, "w").close()
                os.utime(p, (self.NOW - copied_days_ago * 86400,) * 2)
            up = {name for name, _, uploaded in zips if uploaded}
            return cm.offsite_state(c, now=self.NOW, attrs=lambda p: 0x400000 if os.path.basename(p) in up else 0x20)

    def test_uploaded_is_in_order(self):
        words, fix = self.state([("malus-2026-12-22_120000.zip", 7, True), ("malus-2026-12-29_120000.zip", 0.5, True)])
        self.assertIn("from 1 day ago", words)
        self.assertIsNone(fix)

    def test_a_fresh_copy_has_a_day_to_upload(self):
        self.assertIsNone(self.state([("malus-2026-12-29_120000.zip", 0.1, False)])[1])
        self.assertIsNone(self.state([("malus-2026-12-22_120000.zip", 7, True), ("malus-2026-12-29_120000.zip", 0.1, False)])[1])

    def test_a_copy_that_never_left_the_pc_warns(self):
        for zips in ([("malus-2026-12-22_120000.zip", 3, False)],
                     [("malus-2026-12-15_120000.zip", 12, True), ("malus-2026-12-22_120000.zip", 5, False)]):
            words, fix = self.state(zips)
            self.assertIn("OneDrive", words)
            self.assertIn("sign in", fix)

    def test_a_late_weekly_copy_warns(self):
        old = [("malus-2026-12-10_120000.zip", 20, True)]
        self.assertIsNone(self.state(old, ["malus-2026-12-10_120000"])[1], "no newer backup, so nothing was due")
        self.assertIsNone(self.state(old, ["malus-2026-12-30_113000"])[1], "a backup of today has not had its turn")
        self.assertIsNone(self.state(old, ["malus-2026-12-26_120000-before-map"])[1], "a hand-named one is never copied")
        words, fix = self.state(old, ["malus-2026-12-10_120000", "malus-2026-12-26_120000"])
        self.assertIn("late", words)
        self.assertIn("Leave the PC on", fix)

    def test_none_yet_warns_only_once_one_was_due(self):
        self.assertEqual(self.state([], ["malus-2026-12-30_113000"]), ("no copy in OneDrive yet", None))
        self.assertIsNotNone(self.state([], ["malus-2026-12-26_120000"])[1])

    def test_other_files_in_the_folder_are_not_read(self):
        words, fix = self.state([("malus-2026-12-29_120000.zip", 0.5, True), ("malus-old.zip", 90, True)])
        self.assertIn("from 1 day ago", words)
        self.assertIsNone(fix)


class RepoSync(unittest.TestCase):
    def check(self, status, age=60):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "status.json")
            if status is not None:
                t = datetime.datetime.fromtimestamp(time.time() - age).astimezone().isoformat(timespec="seconds")
                with open(path, "w", encoding="utf-8") as f:
                    json.dump(dict(status, time=t), f)
            return cm.check_repo(dict(C, repo_status=path), {})

    def test_green_and_fresh_is_ok(self):
        r = self.check({"state": "green", "message": "Up to date."})
        self.assertEqual(r["state"], "ok")
        self.assertIn("60 seconds ago", r["detail"])

    def test_green_but_stale_says_so(self):
        r = self.check({"state": "green", "message": "Up to date."}, age=3600)
        self.assertEqual(r["state"], "warn")
        self.assertIn("60 minutes ago", r["detail"])

    def test_red_shows_its_message(self):
        r = self.check({"state": "red", "message": "Commit refused, nothing committed: x.dat: 6 MB is over the 5 MB limit"})
        self.assertEqual(r["state"], "warn")
        self.assertIn("6 MB", r["detail"])
        self.assertIn("Tell Claude", r["fix"])

    def test_yellow_is_information(self):
        r = self.check({"state": "yellow", "message": "1 update(s) waiting: game on."})
        self.assertEqual((r["state"], r["detail"]), ("info", "1 update(s) waiting: game on."))

    def test_no_status_file(self):
        self.assertEqual(self.check(None)["state"], "warn")


class Report(unittest.TestCase):
    def rows(self, *states):
        return [cm.result(str(i), f"N{i}", s, "d<b>", "fix it") for i, s in enumerate(states)]

    def test_summary(self):
        self.assertEqual(cm.summary_line(self.rows("ok", "info"), True), ("Ready to play", "ok"))
        self.assertEqual(cm.summary_line(self.rows("ok", "warn"), True)[1], "warn")
        self.assertEqual(cm.summary_line(self.rows("ok", "wait"), False), ("Still checking...", "wait"))
        self.assertEqual(cm.summary_line(self.rows("fail", "wait"), True)[0], "2 things need fixing")

    def test_render(self):
        page = cm.render(self.rows("ok", "wait"), final=True, when="20:00:00")
        self.assertNotIn("refresh", page)
        self.assertIn("1 thing needs fixing", page)
        self.assertIn("d&lt;b&gt;", page)
        self.assertIn('class="fix"', page)
        self.assertIn("refresh", cm.render(self.rows("wait"), final=False))
        self.assertNotIn('class="fix"', cm.render(self.rows("ok"), final=True))



class Hand(unittest.TestCase):
    """The table hand's line: one test call through the bridge, once per check (2026-11-21)."""
    def check(self, st, answer=None, err=None):
        calls = []

        def post(url, body):
            calls.append((url, body))
            if err:
                raise err
            return answer
        return cm.check_hand(dict(C, bridge_url="http://127.0.0.1:30777"), st, post=post), calls

    def test_answered_once_per_check(self):
        st = {"health": {}}
        r, calls = self.check(st, {"ok": True, "answer": "READY", "seconds": 2.4, "on": True})
        self.assertEqual((r["state"], r["detail"]), ("ok", "Answered in 2.4 s."))
        self.assertEqual(calls, [("http://127.0.0.1:30777/hand-test", {"mode": "campaign"})])
        r, calls = self.check(st, {"ok": False, "why": "x"})
        self.assertEqual((r["state"], calls), ("ok", []), "a retry pass reuses the answer")

    def test_switched_off_no_answer_and_bridge_down(self):
        r, _ = self.check({"health": {}}, {"ok": True, "seconds": 1.0, "on": False})
        self.assertIn("switched off", r["detail"])
        r, _ = self.check({"health": {}}, {"ok": False, "why": "the hourly cap is reached"})
        self.assertEqual(r["state"], "warn")
        self.assertIn("the hourly cap is reached", r["detail"])
        self.assertIn("plays fine without it", r["detail"])
        r, _ = self.check({"health": {}}, err=TimeoutError())
        self.assertIn("the bridge didn't answer (TimeoutError)", r["detail"])
        r, calls = self.check({"health": None})
        self.assertEqual((r["state"], calls), ("info", []))


class Gate(unittest.TestCase):
    """The gatekeeper's line (2026-11-21, issue #35): its switches and whether its warm process is ready."""
    def check(self, st, answer=None, err=None):
        def get(url):
            if err:
                raise err
            return answer
        return cm.check_gate(dict(C, bridge_url="http://127.0.0.1:30777"), st, get=get)

    def test_ready_not_ready_off_and_down(self):
        on = {"gate": {"tutorial": "on", "campaign": "watch"}, "ready": True, "hand_alive": True}
        r = self.check({"health": {}}, on)
        self.assertEqual(r["state"], "ok")
        self.assertIn("sandbox on, campaign watch", r["detail"])
        r = self.check({"health": {}}, dict(on, ready=False))
        self.assertEqual(r["state"], "info")
        self.assertIn("go to the DM until it is", r["detail"])
        r = self.check({"health": {}}, {"gate": {"tutorial": "off", "campaign": "off"}, "ready": False})
        self.assertEqual(r["state"], "info")
        self.assertIn("switched off", r["detail"])
        self.assertEqual(self.check({"health": {}}, err=TimeoutError())["state"], "warn")
        self.assertEqual(self.check({"health": None}, on)["state"], "info")


class RuleZero(unittest.TestCase):
    """The Rule Zero check's line (2026-12-23, issue #127): its switches, warm or not, tonight's counts."""
    def check(self, answer=None, err=None, st=None):
        def get(url):
            self.assertTrue(url.endswith("/rule-zero"))
            if err:
                raise err
            return answer
        return cm.check_rule_zero(dict(C, bridge_url="http://127.0.0.1:30777"), st or {"health": {}}, get=get)

    def test_on_watching_off_and_down(self):
        on = {"rule_zero": {"tutorial": "cut", "campaign": "watch"}, "ready": True,
              "tonight": {"read": 31, "cut": 2, "not_read": 1, "ms": 850}}
        r = self.check(on)
        self.assertEqual((r["state"], r["detail"]), ("ok", "Sandbox on, campaign watching only. Warm. Tonight: 31 replies read, 2 cut, "
                                                           "1 not read."))
        r = self.check(dict(on, rule_zero={"tutorial": "watch", "campaign": "watch"}))
        self.assertIn("31 replies read, 2 it would have cut, 1 not read", r["detail"])
        r = self.check(dict(on, ready=False, tonight={"read": 0, "cut": 0, "not_read": 0}))
        self.assertEqual(r["detail"], "Sandbox on, campaign watching only. It warms up with the DM's first turn. Nothing read yet tonight.")
        r = self.check({"rule_zero": {"tutorial": "off", "campaign": "off"}})
        self.assertEqual(r["state"], "info")
        self.assertIn("switched off", r["detail"])
        self.assertEqual(self.check(err=TimeoutError())["state"], "warn")
        self.assertEqual(self.check(on, st={"health": None})["state"], "info")

    def test_it_is_one_of_balthasars_jobs(self):
        self.assertIn("rulezero", cm.ORDER)
        self.assertEqual(cm.MAGI_ROWS["rulezero"], (cm.BALTHASAR, "Rule Zero check"))
        self.assertIn("oldfacts", cm.ORDER)
        self.assertEqual(cm.MAGI_ROWS["oldfacts"], (cm.BALTHASAR, "old facts check"))


class Vote(unittest.TestCase):
    """The MAGI vote's line (2026-12-24, issue #113): its switches and tonight's votes by kind, never a word of one."""
    def check(self, answer=None, err=None, st=None):
        def get(url):
            self.assertTrue(url.endswith("/magi"))
            if err:
                raise err
            return answer
        return cm.check_vote(dict(C, bridge_url="http://127.0.0.1:30777"), st or {"health": {}}, get=get)

    def test_on_watching_off_and_down(self):
        none = {"death": 0, "ruling": 0, "plot": 0}
        on = {"magi": {"tutorial": "on", "campaign": "watch"}, "tonight": {"tutorial": none, "campaign": none}}
        r = self.check(on)
        self.assertEqual((r["state"], r["detail"]), ("ok", "Sandbox on, campaign watching only. No vote yet tonight."))
        r = self.check(dict(on, tonight={"tutorial": {"death": 1, "ruling": 2, "plot": 0}, "campaign": {"death": 0, "ruling": 1, "plot": 1}}))
        self.assertIn("Voted on tonight: 1 death, 3 rulings, 1 plot turn.", r["detail"])
        r = self.check({"magi": {"tutorial": "off", "campaign": "off"}})
        self.assertEqual(r["state"], "info")
        self.assertIn("the DM decides big calls alone", r["detail"])
        self.assertEqual(self.check(err=TimeoutError())["state"], "warn")
        self.assertEqual(self.check(on, st={"health": None})["state"], "info")
        self.assertIn("vote", cm.ORDER)


class Gather(unittest.TestCase):
    """The gather line (2026-11-25, issue #57): the wait setting and the last hold, from the files."""
    def test_the_setting_and_the_last_hold(self):
        with tempfile.TemporaryDirectory() as d:
            log = os.path.join(d, "gather.log")
            r = cm.check_gather(C, {}, logfile=log)                     # the repo's own config
            self.assertEqual(r["state"], "ok")
            self.assertIn("waits up to 15 s for a player still typing", r["detail"])
            self.assertIn("No hold yet.", r["detail"])
            with open(log, "w", encoding="utf-8") as f:
                f.write(json.dumps({"t": 1_764_000_000, "mode": "tutorial", "lines": 2, "why": "everyone has a line in",
                                    "ms": 3200}) + "\nnot json\n")
            r = cm.check_gather(C, {}, logfile=log)
            self.assertIn("(sandbox), 2 line(s), let go after 3.2 s (everyone has a line in).", r["detail"])
            cfg = os.path.join(d, "gather-config.json")
            with open(cfg, "w", encoding="utf-8") as f:
                json.dump({"wait_seconds": 0}, f)
            r = cm.check_gather(C, {}, config=cfg, logfile=log)
            self.assertEqual(r["state"], "info")
            self.assertIn("The wait is off", r["detail"])
            self.assertIsNone(cm.check_gather(C, {}, config=os.path.join(d, "none.json")))
        self.assertIn("gather", cm.ORDER)


class DoLines(unittest.TestCase):
    """The Do lines' line (2026-11-25, issue #56): the switches and the last line that did not happen, from the files."""
    def test_the_switches_and_the_last_failure(self):
        with tempfile.TemporaryDirectory() as d:
            log = os.path.join(d, "do.log")
            r = cm.check_do(C, {}, logfile=log)                         # the repo's own config
            self.assertEqual(r["state"], "ok")
            self.assertIn("run by code; the table's state goes with", r["detail"])
            self.assertIn("None has failed yet.", r["detail"])
            with open(log, "w", encoding="utf-8") as f:
                for rec in ({"t": 1_764_000_000, "mode": "tutorial", "line": "> Do: door cellar hatch, open",
                             "result": "failed: no door \"cellar hatch\" on this map"},
                            {"t": 1_764_000_100, "mode": "tutorial", "line": "> Do: hide Bandit 2", "result": "ok"},
                            {"t": 1_764_000_200, "mode": "tutorial", "state": "new conversation", "ok": False}):
                    f.write(json.dumps(rec) + "\n")
                f.write("not json\n")
            r = cm.check_do(C, {}, logfile=log)
            self.assertIn("(sandbox), > Do: door cellar hatch, open: failed: no door", r["detail"])
            cfg = os.path.join(d, "do-config.json")
            with open(cfg, "w", encoding="utf-8") as f:
                json.dump({"lines": "off", "state": "off"}, f)
            r = cm.check_do(C, {}, config=cfg, logfile=log)
            self.assertEqual(r["state"], "info")
            self.assertIn("Do lines are off", r["detail"])
            self.assertIn("(state off)", r["detail"])
            self.assertIsNone(cm.check_do(C, {}, config=os.path.join(d, "none.json")))
        self.assertIn("do", cm.ORDER)


class Marks(unittest.TestCase):
    """Maps opened as places with no marks (token placement, 2026-11-26)."""
    def test_unmarked_places_are_listed(self):
        with tempfile.TemporaryDirectory() as d:
            cat = os.path.join(d, "map-catalogue.json")
            with open(cat, "w", encoding="utf-8") as f:
                json.dump({"maps": [{"id": "inn", "marks": {"rooms": []}}, {"id": "mill"}]}, f)
            starts = os.path.join(d, "starts")
            os.mkdir(starts)
            def keep(name, flag):
                with open(os.path.join(starts, name + ".json"), "w", encoding="utf-8") as f:
                    json.dump({"scene": {"name": name, "flags": {"world": {"sceneMaker": flag}}}}, f)
            keep("The Bell", {"place": "The Bell", "map": "inn"})
            r = cm.check_marks(C, {}, starts=starts, catalogue=cat)
            self.assertEqual(r["state"], "ok")
            keep("Old Mill", {"place": "Old Mill", "map": "mill"})
            keep("The Burrow", {"place": "The Burrow", "map": "made:cave", "rec": {}})
            keep("Built", {"place": "Built", "map": "built:room"})
            with open(os.path.join(starts, "Old Mill.before.json"), "w", encoding="utf-8") as f:
                f.write("{}")
            r = cm.check_marks(C, {}, starts=starts, catalogue=cat)
            self.assertEqual(r["state"], "info")
            self.assertIn("mill (Old Mill)", r["detail"])
            self.assertNotIn("The Burrow", r["detail"])
            self.assertNotIn("Built", r["detail"])
            self.assertIsNone(cm.check_marks(C, {}, starts=os.path.join(d, "none"), catalogue=cat))
        self.assertIn("marks", cm.ORDER)

    def test_a_floor_is_marked_by_its_own_marks(self):
        """Build 2 (2026-11-27): another floor of a ready map is another picture with marks of its own."""
        with tempfile.TemporaryDirectory() as d:
            cat = os.path.join(d, "map-catalogue.json")
            src = {"pack": "p", "id": "g"}
            with open(cat, "w", encoding="utf-8") as f:
                json.dump({"maps": [{"id": "inn", "source": src, "marks": {"rooms": []}, "floors": [
                    {"name": "ground", "source": src}, {"name": "upper", "source": {"pack": "p", "id": "u"}, "marks": {"rooms": []}},
                    {"name": "cellar", "source": {"pack": "p", "id": "c"}}]}]}, f)
            starts = os.path.join(d, "starts")
            os.mkdir(starts)
            def keep(name, flag):
                with open(os.path.join(starts, name + ".json"), "w", encoding="utf-8") as f:
                    json.dump({"scene": {"name": name, "flags": {"world": {"sceneMaker": flag}}}}, f)
            keep("The Bell", {"place": "The Bell", "map": "inn", "floor": "ground"})
            keep("The Bell upstairs", {"place": "The Bell upstairs", "map": "inn", "floor": "upper"})
            self.assertEqual(cm.check_marks(C, {}, starts=starts, catalogue=cat)["state"], "ok")
            keep("The Bell cellar", {"place": "The Bell cellar", "map": "inn", "floor": "cellar"})
            r = cm.check_marks(C, {}, starts=starts, catalogue=cat)
            self.assertEqual(r["state"], "info")
            self.assertIn("inn, cellar (The Bell cellar)", r["detail"])
            self.assertNotIn("upstairs", r["detail"])


class Adventures(unittest.TestCase):
    """Long books loaded by part (adventure loader Build 3, issue #55): yellow when a started adventure is in its last
    part loaded and its outline has more; never a part's title."""
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name
        self.state = os.path.join(self.dir, "state-adventures.json")

    def tearDown(self):
        self.tmp.cleanup()

    def pack(self, slug, title, loaded):
        os.makedirs(os.path.join(self.dir, slug), exist_ok=True)
        with open(os.path.join(self.dir, slug, "pack.json"), "w", encoding="utf-8") as f:
            json.dump({"slug": slug, "title": title, "parts": [{"n": i + 1, "title": f"Secret part {i + 1}", "loaded": ld}
                                                              for i, ld in enumerate(loaded)]}, f)

    def started(self, **parts):
        with open(self.state, "w", encoding="utf-8") as f:
            json.dump({"campaign": {k: {"state": "started", "part": n} for k, n in parts.items()},
                       "tutorial": {"saga": {"state": "started", "part": 1}}}, f)

    def check(self):
        return cm.check_adventures(C, {}, folder=self.dir, state_file=self.state)

    def test_nothing_started_says_nothing(self):
        self.assertIsNone(self.check(), "no state file")
        self.pack("saga", "The Made-up Saga", [True, False])
        with open(self.state, "w", encoding="utf-8") as f:
            json.dump({"campaign": {"saga": {"state": "waiting", "part": 1}}}, f)
        self.assertIsNone(self.check())

    def test_the_last_part_loaded_is_yellow(self):
        self.pack("saga", "The Made-up Saga", [True, True, False])
        self.started(saga=2)
        r = self.check()
        self.assertEqual(r["state"], "warn")
        self.assertIn("The next part of The Made-up Saga is not loaded", r["detail"])
        self.assertIn("part 2 of 3", r["detail"])
        self.assertIn('"load the next part"', r["fix"])
        self.assertNotIn("Secret part", r["detail"] + r["fix"])

    def test_a_part_ahead_or_every_part_loaded_is_fine(self):
        self.pack("saga", "The Made-up Saga", [True, True, False])
        self.pack("short", "The Made-up Night", [True])
        self.started(saga=1, short=1)
        r = self.check()
        self.assertEqual(r["state"], "ok")
        self.assertIn("The Made-up Saga, part 1 of 3", r["detail"])
        self.assertIn("The Made-up Night, part 1 of 1", r["detail"])

    def test_a_started_pack_gone_from_the_kit(self):
        self.started(gone=1)
        r = self.check()
        self.assertEqual(r["state"], "warn")
        self.assertIn("gone", r["detail"])

    def test_a_missing_pack_hides_no_other_line(self):
        self.pack("saga", "The Made-up Saga", [True, False])
        self.pack("short", "The Made-up Night", [True])
        self.started(saga=1, gone=1, short=1)
        r = self.check()
        self.assertEqual(r["state"], "warn")
        self.assertIn("The next part of The Made-up Saga is not loaded", r["detail"])
        self.assertIn("not in the DM kit: gone", r["detail"])
        self.assertIn("The Made-up Night, part 1 of 1", r["detail"])
        self.assertIn('"load the next part"', r["fix"])

    def test_in_the_order_before_players(self):
        self.assertLess(cm.ORDER.index("adventures"), cm.ORDER.index("players"))


class Fight(unittest.TestCase):
    """The fight desk's line (2026-11-21, issue #33): its sections are all in the guide, and where fights go."""
    def test_the_real_files_and_a_missing_heading(self):
        r = cm.check_fight(C, {})
        self.assertEqual(r["state"], "ok")
        self.assertIn("sandbox fights go to the fight desk, campaign fights to the DM", r["detail"])
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "fight-config.json")
            with open(p, "w", encoding="utf-8") as f:
                json.dump({"campaign": "sonnet", "tutorial": "haiku", "sections": ["## RULE ZERO", "## Gone Rules"]}, f)
            r = cm.check_fight(C, {}, config=p)
            self.assertEqual(r["state"], "warn")
            self.assertIn('"## Gone Rules"', r["detail"])
            self.assertIn("every fight stays with the DM", r["detail"])
            self.assertIsNone(cm.check_fight(C, {}, config=os.path.join(d, "none.json")))
            r = cm.check_fight(C, {}, head=os.path.join(d, "HEAD.md"))          # the desk's own head is gone
            self.assertEqual((r["state"], "HEAD.md" in r["detail"]), ("warn", True))

    def test_the_bridge_could_not_make_the_folder(self):
        c, st = dict(C, bridge_url="http://b"), {"health": {}}
        bad = {"check": {"t": 1, "missing": [], "error": "the fight desk's folder was not made: PermissionError()"}}
        r = cm.check_fight(c, st, get=lambda url: bad)
        self.assertEqual(r["state"], "warn")
        self.assertIn("PermissionError", r["detail"])
        self.assertIn("every fight stays with the DM", r["detail"])
        good = {"check": {"t": 1, "missing": [], "error": None}}
        self.assertEqual(cm.check_fight(c, st, get=lambda url: good)["state"], "ok")
        self.assertEqual(cm.check_fight(c, st, get=lambda url: 1 / 0)["state"], "ok")     # no answer: the files say


class Rolls(unittest.TestCase):
    """The roll desk's line (2026-11-25, issue #54): its sections are all in the guide, its head is there, where rolls go."""
    def test_the_real_files_a_missing_heading_and_a_missing_head(self):
        r = cm.check_rolls(C, {})
        self.assertEqual(r["state"], "ok")
        self.assertIn("sandbox rolls go to the roll desk, campaign rolls to the DM", r["detail"])
        self.assertIn("rolls", cm.ORDER)
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "roll-config.json")
            with open(p, "w", encoding="utf-8") as f:
                json.dump({"rolls": {"tutorial": "haiku"}, "sections": ["## RULE ZERO", "## Gone Rules"]}, f)
            r = cm.check_rolls(C, {}, config=p)
            self.assertEqual(r["state"], "warn")
            self.assertIn('"## Gone Rules"', r["detail"])
            self.assertIn("every roll goes to the DM", r["detail"])
            self.assertIsNone(cm.check_rolls(C, {}, config=os.path.join(d, "none.json")))
            r = cm.check_rolls(C, {}, head=os.path.join(d, "HEAD.md"))
            self.assertEqual((r["state"], "HEAD.md" in r["detail"]), ("warn", True))

    def test_the_bridge_could_not_cut_it(self):
        c, st = dict(C, bridge_url="http://b"), {"health": {}}
        bad = {"check": {"t": 1, "missing": ["## Narrator voice"], "error": None}}
        r = cm.check_rolls(c, st, get=lambda url: bad)
        self.assertEqual(r["state"], "warn")
        self.assertIn("## Narrator voice", r["detail"])
        self.assertEqual(cm.check_rolls(c, st, get=lambda url: {"check": {"missing": [], "error": None}})["state"], "ok")
        self.assertEqual(cm.check_rolls(c, st, get=lambda url: 1 / 0)["state"], "ok")

class Ranges(unittest.TestCase):
    # weapon ranges #81: Range Finder at the pin and the band fix, from the Gamemaster window's health report
    OK = {"version": 1, "gapFix": True, "gapFixWhy": None, "adapter": True, "pinned": "1.0.3",
          "rangeFinder": {"version": "1.0.3", "active": True}}

    def test_older_module_says_nothing(self):
        self.assertIsNone(cm.check_ranges(C, st_with(GOOD)))

    def test_all_in_place(self):
        r = cm.check_ranges(C, st_with(dict(GOOD, ranges=self.OK)))
        self.assertEqual(r["state"], "ok")
        self.assertIn("1.0.3", r["detail"])

    def test_off_or_wrong_version_or_no_fix_warns(self):
        r = cm.check_ranges(C, st_with(dict(GOOD, ranges=dict(self.OK, rangeFinder={"version": "1.0.3", "active": False}))))
        self.assertEqual(r["state"], "warn")
        self.assertIn("Range Finder is off", r["detail"])
        r = cm.check_ranges(dict(C, range_finder="1.0.3"), st_with(dict(GOOD, ranges=dict(self.OK, rangeFinder={"version": "1.1.0", "active": True}))))
        self.assertIn("not the pinned 1.0.3", r["detail"])
        r = cm.check_ranges(C, st_with(dict(GOOD, ranges=dict(self.OK, adapter=False))))
        self.assertIn("WFRP4e piece", r["detail"])
        r = cm.check_ranges(C, st_with(dict(GOOD, ranges=dict(self.OK, gapFix=False, gapFixWhy="the system changed"))))
        self.assertIn("band fix is not in place (the system changed)", r["detail"])
        r = cm.check_ranges(C, st_with(dict(GOOD, ranges=None)))
        self.assertEqual(r["state"], "warn")



class Practice(unittest.TestCase):
    def test_practice_line(self):
        import tempfile, shutil
        d = tempfile.mkdtemp()
        try:
            r = cm.check_practice({}, {}, logdir=d)
            self.assertIn("No practice night has run yet", r["detail"])
            with open(os.path.join(d, "practice-last.json"), "w") as f:
                json.dump({"date": "2026-12-09", "runs": 4, "breaks": 2, "why": "the cap", "report": "x.md", "dollars": 7.5}, f)
            r = cm.check_practice({}, {}, logdir=d)
            self.assertEqual(r["state"], "ok")
            self.assertIn("4 run(s), 2 break(s)", r["detail"])
        finally:
            shutil.rmtree(d)


class ClaudePlan(unittest.TestCase):
    """How much of the Claude plan is used (dm_stopped.py, bridge_stopped.py; issue #137)."""

    def row(self, plan, st=None, **c):
        self.asked = []

        def post(url, body, timeout=40):
            self.asked.append(url)
            return {"ok": True, "seconds": 1.2}

        def get(url, timeout=5):
            self.asked.append(url)
            if isinstance(plan, Exception):
                raise plan
            return {"plan": plan, "stopped": {}}
        st = {"health": {}} if st is None else st
        return cm.check_plan(dict(C, bridge_url="http://b", plan_warn_percent=80, **c), st, get=get, post=post)

    def plan(self, five, week, out=None, warned=False):
        now = time.time()
        return {"t": now, "out": out, "windows": [
            {"window": "five_hour", "name": "5-hour", "used": five, "resets": now + 2700, "warn": warned},
            {"window": "seven_day", "name": "weekly", "used": week, "resets": now + 3 * 86400, "warn": False}]}

    def test_plenty_left(self):
        r = self.row(self.plan(31, 62))
        self.assertEqual(r["state"], "ok")
        self.assertRegex(r["detail"], r"^Used: 5-hour 31% \(resets (tomorrow )?at .*\), weekly 62% \(resets .+ at .+\)\.$")

    def test_the_small_call_is_made_first_and_only_once_for_both_rows(self):
        st = {"health": {}}
        self.row(self.plan(31, 62), st)
        self.assertEqual(self.asked, ["http://b/hand-test", "http://b/claude-plan"])
        self.row(self.plan(31, 62), st)
        self.assertEqual(self.asked, ["http://b/claude-plan"])
        self.assertEqual(cm.check_hand(dict(C, bridge_url="http://b"), st, post=None)["state"], "ok")

    def test_close_to_a_limit(self):
        for plan in (self.plan(80, 10), self.plan(10, 93), self.plan(75, 10, warned=True)):
            r = self.row(plan)
            self.assertEqual(r["state"], "warn")
            self.assertIn("Close to", r["detail"])
            self.assertTrue(r["fix"])
        self.assertEqual(self.row(self.plan(79, 79))["state"], "ok")

    def test_a_limit_is_reached(self):
        r = self.row(self.plan(100, 62, out={"window": "five_hour", "name": "5-hour", "until": time.time() + 2700}))
        self.assertEqual(r["state"], "fail")
        self.assertRegex(r["detail"], r"^The 5-hour limit is reached: the DM can't answer until it resets (tomorrow )?at ")
        self.assertIn("fail", cm.magi_row({"bridge": cm.result("bridge", "x", "ok", ""), "plan": r}, standin=False)["state"])

    def test_not_known(self):
        self.assertEqual(self.row(None)["state"], "info")
        self.assertEqual(self.row(OSError())["state"], "warn")
        self.assertEqual(self.row(None, st={"health": None})["state"], "info")
        self.assertEqual(self.asked, [])

    def test_a_share_heard_long_ago_says_so(self):
        plan = self.plan(31, 62)
        plan["t"] -= 2 * 3600
        self.assertIn("(heard 2 hours ago)", self.row(plan)["detail"])

    def test_it_stands_under_the_sign_in(self):
        self.assertEqual(cm.ORDER.index("plan"), cm.ORDER.index("claude") + 1)
        self.assertEqual(cm.load_config()["plan_warn_percent"], 80)


if __name__ == "__main__":
    unittest.main()


class Music(unittest.TestCase):
    """The score's tags (issue #38): a yellow line at most, never red."""
    def test_nothing_until_the_playlist_is_read(self):
        self.assertIsNone(cm.check_music(C, st_with(GOOD)))
        self.assertIsNone(cm.check_music(C, {"health": None}))

    def test_all_tagged(self):
        h = dict(GOOD, soundscape={"tags": {"untagged": 0, "unconfirmed": 0, "playlist": "foundry"}})
        self.assertEqual(cm.check_music(C, st_with(h))["state"], "ok")

    def test_untagged_and_unconfirmed_are_yellow(self):
        h = dict(GOOD, soundscape={"tags": {"untagged": 3, "unconfirmed": 25, "playlist": "foundry"}})
        r = cm.check_music(C, st_with(h))
        self.assertEqual(r["state"], "warn")
        self.assertIn('3 tracks in "foundry" have no tags', r["detail"])
        self.assertIn("25 tagged tracks are not confirmed", r["detail"])
        h = dict(GOOD, soundscape={"tags": {"untagged": 1, "unconfirmed": 0, "playlist": "foundry"}})
        self.assertIn('1 track in "foundry" has no tags', cm.check_music(C, st_with(h))["detail"])

    def test_in_the_order(self):
        self.assertIn("music", cm.ORDER)


class Cards(unittest.TestCase):
    """World cards and scene summaries (#114): cards on file per mode, the last night's summaries, lint as yellow."""

    def test_the_kit_as_it_is(self):
        r = cm.check_cards({}, {})
        self.assertIn(r["state"], ("ok", "warn"), r)  # the sandbox DM's own cards come and go (PC run 3, 12-19)
        self.assertRegex(r["detail"], r"Cards on file: \d+ in the campaign, \d+ in the sandbox")
        self.assertLess(cm.ORDER.index("lookups"), cm.ORDER.index("cards"))

    def test_counts_summaries_and_lints(self):
        import tempfile
        with tempfile.TemporaryDirectory() as kit:
            for sub in ("world", "npcs", "scenes", os.path.join("sandbox", "world"), os.path.join("sandbox", "npcs")):
                os.makedirs(os.path.join(kit, sub))
            with open(os.path.join(kit, "world", "the-key.md"), "w", encoding="utf-8") as f:
                f.write("---\nname: The key\nkind: thing\nwords: [key]\nabout: A key\n---\n")
            with open(os.path.join(kit, "scenes", "2026-12-01.md"), "w", encoding="utf-8") as f:
                f.write("# Scene summaries\n\n## 1. 20:00\nAt the inn.\n\n## 2. 21:10\nOn the road.\n")
            os.makedirs(os.path.join(kit, "sandbox", "scenes"))
            with open(os.path.join(kit, "sandbox", "scenes", "2026-12-03.md"), "w", encoding="utf-8") as f:
                f.write("# Scene summaries\n\n## 1. 19:00\nAt the hub.\n")
            r = cm.check_cards({}, {}, kit=kit)
            self.assertEqual(r["state"], "warn")
            self.assertIn("1 in the campaign, 0 in the sandbox", r["detail"])
            self.assertIn("scene summaries: 2 on the campaign's last night played (2026-12-01), "
                          "1 on the sandbox's last night played (2026-12-03)", r["detail"])
            self.assertIn("campaign: the-key.md: its words never count", r["detail"])


class ToneRow(unittest.TestCase):
    """The Tone line (#114 Build 2, tone.py): a row only while one is set, with its date and words."""

    def test_a_row_only_while_one_is_set(self):
        import tempfile
        import time
        import tone as TN
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "tone.json")
            self.assertIsNone(cm.check_tone({}, {}, path=path))
            store = TN.Tone(path)
            since = time.mktime((2026, 12, 20, 21, 5, 0, 0, 0, -1))
            store.set("tutorial", "Bleak and wet", "Dustin", now=since)
            r = cm.check_tone({}, {}, path=path)
            self.assertEqual(r["state"], "info")
            self.assertEqual(r["name"], "Tone line")
            self.assertIn("Sandbox: Tone set since 2026-12-20 21:05: Bleak and wet.", r["detail"])
            self.assertNotIn("Campaign", r["detail"])
            store.clear("tutorial")
            self.assertIsNone(cm.check_tone({}, {}, path=path))
        self.assertLess(cm.ORDER.index("cards"), cm.ORDER.index("tone"))
        self.assertIn("tone", cm.ORDER)

class MeaningRow(unittest.TestCase):
    """Matching by meaning (#114 Build 3, meaning.py): the switch, and the bridge's last status file."""

    def setUp(self):
        import tempfile
        self.tmp = tempfile.mkdtemp()
        self.cache = os.path.join(self.tmp, "cache")
        self.cfg = os.path.join(self.tmp, "world-config.json")
        os.makedirs(self.cache)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def row(self, conf=None, status=None, installed=True):
        with open(self.cfg, "w", encoding="utf-8") as f:
            json.dump(conf or {}, f)
        path = os.path.join(self.cache, "meaning-status.json")
        if status is not None:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(status, f)
        elif os.path.exists(path):
            os.remove(path)                                             # the bridge has written none
        return cm.check_meaning({}, {}, cache=self.cache, config=self.cfg, installed=installed)

    def test_off(self):
        r = self.row({"meaning": False})
        self.assertEqual((r["state"], r["name"]), ("info", "Meaning match"))
        self.assertIn("Off in world-config.json", r["detail"])

    def test_ready_with_the_test_files_result(self):
        r = self.row(status={"state": "ready", "model": "BAAI/bge-small-en-v1.5", "threshold": 0.812, "pinned": False,
                             "paraphrases": [16, 20], "ordinary": [0, 20], "last_ms": 11.6, "skips": 0})
        self.assertEqual(r["state"], "ok")
        self.assertIn("threshold 0.812 from the test file; 16 of 20 test paraphrases found, 0 of 20 ordinary lines "
                      "matched; last prompt 12 ms.", r["detail"])

    def test_too_few_paraphrases_is_yellow(self):
        r = self.row(status={"state": "ready", "model": "m", "threshold": 0.9, "paraphrases": [9, 20], "ordinary": [0, 20]})
        self.assertEqual(r["state"], "warn")

    def test_not_installed_or_failed_is_yellow_and_names_still_work(self):
        r = self.row(status={"state": "missing", "error": "fastembed is not installed in this Python"})
        self.assertEqual(r["state"], "warn")
        self.assertIn("install-meaning.mjs", r["fix"])
        self.assertIn("by name only", r["detail"])
        self.assertEqual(self.row(status={"state": "failed", "error": "bad onnx"})["state"], "warn")
        self.assertEqual(self.row(installed=False)["state"], "warn")
        self.assertEqual(self.row(installed=True)["state"], "info")      # installed, not loaded yet

    def test_its_place_and_no_magi_row(self):
        self.assertLess(cm.ORDER.index("cards"), cm.ORDER.index("meaning"))
        self.assertLess(cm.ORDER.index("meaning"), cm.ORDER.index("tone"))
        self.assertNotIn("meaning", cm.MAGI_ROWS)


class Lookups(unittest.TestCase):
    """The guide's look-ups (#89): every part guide/parts.json lists is there."""

    def test_the_kit_as_it_is(self):
        r = cm.check_lookups({}, {})
        self.assertEqual(r["state"], "ok", r)
        self.assertIn("look-ups there", r["detail"])
        self.assertIn("lookups", cm.ORDER)

    def test_a_missing_part_is_red_and_no_list_is_yellow(self):
        import tempfile
        with tempfile.TemporaryDirectory() as kit:
            self.assertEqual(cm.check_lookups({}, {}, kit=kit)["state"], "warn")
            os.makedirs(os.path.join(kit, "guide"))
            with open(os.path.join(kit, "guide", "parts.json"), "w", encoding="utf-8") as f:
                json.dump({"parts": [{"file": "guide/lights/low.md", "when": "x", "event": []}]}, f)
            r = cm.check_lookups({}, {}, kit=kit)
            self.assertEqual(r["state"], "fail")
            self.assertIn("guide/lights/low.md", r["detail"])


class RulesClerk(unittest.TestCase):
    """The Rules clerk line: library count, questions the books couldn't answer (14 days, newest five, never red),
    and a warning when a one-click answer could not be made (#109)."""

    def setUp(self):
        self.d = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.d, "books", "core"))
        for name in ("p1.txt", "p2.txt"):
            open(os.path.join(self.d, "books", "core", name), "w").close()
        with open(os.path.join(self.d, "CLAUDE.md"), "w") as f:
            f.write("clerk")
        self.gaps = os.path.join(self.d, "rules-gaps.jsonl")
        self.c = {"rules_dir": self.d, "rules_gaps": self.gaps}
        self.today = datetime.date(2026, 12, 15)

    def write_gaps(self, rows):
        with open(self.gaps, "w", encoding="utf-8") as f:
            for date, q in rows:
                f.write(json.dumps({"date": date, "question": q}) + "\n")

    def test_ready_with_no_gaps(self):
        r = cm.check_rules(self.c, {}, today=self.today)
        self.assertEqual(r["state"], "ok")
        self.assertIn("2 rulebook pages", r["detail"])
        self.assertNotIn("couldn't answer", r["detail"])

    def test_gaps_of_the_last_14_days_newest_five_never_red(self):
        rows = [("2026-11-20", "too old"), ("2026-12-01", "15 days back"), ("2026-12-02", "Q1"), ("2026-12-03", "Q2"),
                ("2026-12-04", "Q3"), ("2026-12-05", "Q4"), ("2026-12-06", "Q5"), ("2026-12-15", "Q6")]
        self.write_gaps(rows)
        r = cm.check_rules(self.c, {}, today=self.today)
        self.assertEqual(r["state"], "ok")
        self.assertIn("6 questions the books couldn't answer in the last 14 days", r["detail"])
        for q in ("Q2", "Q3", "Q4", "Q5", "Q6"):
            self.assertIn(q, r["detail"])
        self.assertNotIn("Q1", r["detail"])
        self.assertNotIn("too old", r["detail"])
        self.assertNotIn("15 days back", r["detail"])
        self.assertLess(r["detail"].index("Q6"), r["detail"].index("Q5"), "newest first")

    def test_one_gap_reads_as_one(self):
        self.write_gaps([("2026-12-15", "How do I play a game of Blood Bowl?")])
        r = cm.check_rules(self.c, {}, today=self.today)
        self.assertIn("1 question the books couldn't answer", r["detail"])

    def test_a_bad_line_is_skipped(self):
        with open(self.gaps, "w", encoding="utf-8") as f:
            f.write("not json\n" + json.dumps({"date": "2026-12-15", "question": "Q"}) + "\n")
        r = cm.check_rules(self.c, {}, today=self.today)
        self.assertIn("1 question the books couldn't answer", r["detail"])

    def test_a_failed_one_click_answer_warns(self):
        with open(os.path.join(self.d, "quick-answers.json"), "w", encoding="utf-8") as f:
            json.dump({"answers": {}, "failed": {"turn": {"question": "What can I do on my turn?", "why": "the clerk said FOR THE DM"}}}, f)
        self.write_gaps([("2026-12-15", "Q")])
        r = cm.check_rules(self.c, {}, today=self.today)
        self.assertEqual(r["state"], "warn")
        self.assertIn("What can I do on my turn?", r["detail"])
        self.assertIn("FOR THE DM", r["detail"])

    def test_missing_library_still_fails(self):
        self.write_gaps([("2026-12-15", "Q")])
        os.remove(os.path.join(self.d, "CLAUDE.md"))
        self.assertEqual(cm.check_rules(self.c, {}, today=self.today)["state"], "fail")



class Magi(unittest.TestCase):
    """The MAGI board (spec #112, brief project-files/briefs/magi-names.md): a first row built from the rows the check
    already made, no new calls. Melchior 1 is the local model, Balthasar 2 the Haiku jobs, Casper 3 the Sonnet DM."""

    def rows(self, **states):
        base = {"local": "info", "hand": "ok", "gate": "ok", "rules": "ok", "rolls": "ok", "fight": "ok",
                "claude": "ok", "bridge": "ok", "foundry": "ok"}
        base.update(states)
        return {k: cm.result(k, f"Row {k}", s, "d") for k, s in base.items() if s is not None}

    def test_local_off_balthasar_stands_in(self):
        r = cm.magi_row(self.rows())
        self.assertEqual((r["id"], r["name"], r["state"]), ("magi", "MAGI", "ok"))
        self.assertEqual(r["detail"], "MELCHIOR 1 off: Balthasar standing in · BALTHASAR 2 ready · CASPER 3 ready.")

    def test_local_ready(self):
        r = cm.magi_row(self.rows(local="ok"))
        self.assertEqual((r["state"], r["detail"]), ("ok", "MELCHIOR 1 ready · BALTHASAR 2 ready · CASPER 3 ready."))

    def test_no_local_config_is_off(self):
        r = cm.magi_row(self.rows(local=None))
        self.assertTrue(r["detail"].startswith("MELCHIOR 1 off: Balthasar standing in · "), r["detail"])
        self.assertEqual(r["state"], "ok", "Melchior off is no trouble: the DM plays fine without it")

    def test_no_stand_in_when_its_switches_are_off_or_the_hand_cannot(self):
        self.assertTrue(cm.magi_row(self.rows(), standin=False)["detail"].startswith("MELCHIOR 1 off · BALTHASAR 2 ready"))
        r = cm.magi_row(self.rows(hand="warn"))
        self.assertTrue(r["detail"].startswith("MELCHIOR 1 off · BALTHASAR 2 trouble (table hand)"), r["detail"])
        with tempfile.TemporaryDirectory() as d:
            self.assertTrue(cm.standin_switches(d), "no files: the defaults, all on")
            with open(os.path.join(d, "hand-config.json"), "w", encoding="utf-8") as f:
                json.dump({"on": True, "scribe_standin": False}, f)
            self.assertFalse(cm.standin_switches(d))
            with open(os.path.join(d, "hand-config.json"), "w", encoding="utf-8") as f:
                json.dump({"on": True}, f)
            with open(os.path.join(d, "local-config.json"), "w", encoding="utf-8") as f:
                json.dump({"enabled": True, "scribe": False}, f)
            self.assertFalse(cm.standin_switches(d), "the Scribe's notes off: nobody keeps them")
            self.assertEqual(sorted(os.listdir(d)), ["hand-config.json", "local-config.json"], "nothing written")
        self.assertTrue(cm.standin_switches(), "the kit's own settings")

    def test_a_haiku_row_in_warn_is_balthasar_trouble(self):
        r = cm.magi_row(self.rows(rules="warn", rolls="warn"))
        self.assertEqual(r["state"], "warn")
        self.assertIn("BALTHASAR 2 trouble (rules clerk, roll desk)", r["detail"])
        self.assertIn("MELCHIOR 1 off: Balthasar standing in", r["detail"])
        self.assertIn("CASPER 3 ready", r["detail"])
        self.assertTrue(r["fix"])

    def test_a_switched_off_job_is_not_trouble(self):
        r = cm.magi_row(self.rows(gate="info", hand="info"))
        self.assertEqual((r["state"], "BALTHASAR 2 ready" in r["detail"]), ("ok", True))

    def test_claude_signed_out_is_casper_trouble_a_warning_is_not(self):
        r = cm.magi_row(self.rows(claude="fail"))
        self.assertEqual(r["state"], "fail")
        self.assertIn("CASPER 3 trouble (Claude sign-in)", r["detail"])
        self.assertIn("BALTHASAR 2 ready", r["detail"])
        r = cm.magi_row(self.rows(claude="warn"))           # signed in, running out in 2 days
        self.assertEqual((r["state"], "CASPER 3 ready" in r["detail"]), ("ok", True))

    def test_the_bridge_down_is_all_three_off(self):
        r = cm.magi_row(self.rows(bridge="wait", hand="info", gate="info"))
        self.assertEqual(r["state"], "wait")
        self.assertTrue(r["detail"].startswith("MELCHIOR 1 off · BALTHASAR 2 off · CASPER 3 off."), r["detail"])
        self.assertIn("isn't running", r["detail"])
        final = cm.render([r], final=True)
        self.assertIn('<div class="row fail">', final, "a wait left at the end is red, as on every row")

    def test_trouble_wins_over_off(self):
        r = cm.magi_row(self.rows(bridge="wait", claude="fail", fight="warn"))
        self.assertTrue(r["detail"].startswith("MELCHIOR 1 off · BALTHASAR 2 trouble (fight desk)"), "no stand-in: no bridge")
        self.assertIn("CASPER 3 trouble (Claude sign-in)", r["detail"])
        self.assertEqual(r["state"], "fail")

    def test_first_on_the_page_and_never_counted_twice(self):
        res = self.rows(claude="fail")
        page = cm.board(res, standin=True)
        self.assertEqual(page[0]["id"], "magi")
        self.assertEqual([r["id"] for r in page[1:]], [k for k in cm.ORDER if k in res])
        self.assertEqual(cm.summary_line(page, True), ("1 thing needs fixing", "fail"))
        self.assertEqual(cm.summary_line(cm.board(self.rows(), standin=True), True), ("Ready to play", "ok"))
        self.assertNotIn("magi", cm.ORDER, "row ids stay: the board is made from them, not run")

    def test_each_mind_in_front_of_its_rows_on_the_page_only(self):
        res = self.rows()
        names = {r["id"]: r["name"] for r in cm.board(res, standin=True)}
        self.assertEqual((names["local"], names["hand"], names["gate"], names["rules"], names["rolls"], names["fight"],
                          names["claude"]),
                         ("Melchior 1: Row local", "Balthasar 2: Row hand", "Balthasar 2: Row gate",
                          "Balthasar 2: Row rules", "Balthasar 2: Row rolls", "Balthasar 2: Row fight",
                          "Casper 3: Row claude"))
        self.assertEqual((names["bridge"], names["foundry"]), ("Row bridge", "Row foundry"), "no mind: no name")
        self.assertEqual(res["claude"]["name"], "Row claude", "the check's own row is not changed")

    def test_check_last_keeps_no_magi_row_and_no_names(self):
        """The DM reads check-last.json at a session's start and tells the table a red row: the names stay off it."""
        res = self.rows(claude="fail")
        with tempfile.TemporaryDirectory() as d:
            report, last = cm.REPORT, cm.LAST
            cm.REPORT, cm.LAST = os.path.join(d, "check-report.html"), os.path.join(d, "check-last.json")
            try:
                cm.write(res, True, {})
                with open(cm.LAST, encoding="utf-8") as f:
                    saved = json.load(f)["results"]
                with open(cm.REPORT, encoding="utf-8") as f:
                    page = f.read()
            finally:
                cm.REPORT, cm.LAST = report, last
        self.assertEqual([r["id"] for r in saved], [k for k in cm.ORDER if k in res])
        self.assertNotIn("Casper", json.dumps(saved))
        self.assertNotIn("MAGI", json.dumps(saved))
        self.assertIn("CASPER 3 trouble", page)
        self.assertIn("Casper 3: Row claude", page)


class Wording(unittest.TestCase):
    """Slips the MAGI names PC step saw on the page (12-16): a row's words read right, and a long detail is cut at a
    word with "...", never mid-quote."""
    def test_clip_cuts_at_a_word(self):
        self.assertEqual(cm.clip("short", 80), "short")
        s = 'failed: no token named "Bandit 7" on the players\' map; did you mean "Bandit 2" or "Bandit 3"?'
        for n in range(20, len(s)):
            out = cm.clip(s, n)
            self.assertTrue(out.endswith("..."), out)
            self.assertLessEqual(len(out), n + 3)
            self.assertTrue(s.startswith(out[:-3]), out)
            self.assertNotIn(out[-4], " ,;:(\"'", out)

    def test_the_last_failed_do_line_is_cut_at_a_word(self):
        with tempfile.TemporaryDirectory() as d:
            log = os.path.join(d, "do.log")
            with open(log, "w", encoding="utf-8") as f:
                f.write(json.dumps({"t": 1_764_000_000, "mode": "campaign", "line": "> Do: hide Bandit 7",
                                    "result": "failed: no token named \"Bandit 7\" on the players' map; it may be on "
                                              "another scene, or its name changed; did you mean \"Bandit 2\" or "
                                              "\"Bandit 3\"?"}) + "\n")
            r = cm.check_do(C, {}, logfile=log)
        self.assertTrue(r["detail"].endswith("..."), r["detail"])
        self.assertNotIn('or "...', r["detail"])

    def test_action_log_and_gamemaster_rows_read_right(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "malus-log"))
            p = os.path.join(d, "malus-log", "2026-12-16.md")
            open(p, "w").close()
            old = time.time() - 22 * 60
            os.utime(p, (old, old))
            st = {"health": {"table_seen_seconds": 20, "health": {"ok": True}}}
            r = cm.check_action_log(dict(C, foundry_data=d, action_log_minutes=5), st)
        self.assertEqual(r["state"], "warn")
        self.assertEqual(r["detail"], "Last written 22 minutes ago, although the Gamemaster is on.")
        r = cm.check_gm(C, st)
        self.assertEqual(r["detail"], "The Gamemaster window is connected (it last checked in 20 seconds ago).")
