"""Old sessions filed whole by code (campaign memory, Build 2; brief project-files/briefs/campaign-memory.md,
decision 6): the log keeps the newest three, an older one goes word for word into its own file, nothing is shortened
and nothing is lost."""
import os
import tempfile
import unittest

import sessions as S

HEAD = """# Malus campaign log

## Current situation
- Location: Varnhold

## XP ledger
| Session | Awarded | Reason |
|---|---|---|
"""
MIDDLE = """
## Table agreement
- Tone: grim

## Stars and wishes
(Per session: each player's star and wish.)
"""
TAIL = """
## Next up (DM prep, not canon)
Players' stated plans:
"""


def entry(n, text=None):
    return f"### Session {n} (2026-01-{n:02d}; {n} Pflugzeit 2513 IC)\n" + (text or f"talk. What happened in session {n},\nover two lines.")


def log_of(ns, extra_stars="", extra_xp="", old_style=""):
    xp = "".join(f"| Session {n} | 100 XP each | session award |\n" for n in ns) + extra_xp
    stars = "".join(f"- Session {n}, Dustin (Gundrik): star: the chase; wish: more of it,\n  in the hills.\n- Session {n}, Sable (Miri): star: the feast; wish: a mystery.\n"
                    for n in ns) + extra_stars
    body = (old_style + "\n\n" if old_style else "") + "\n\n".join(entry(n) for n in ns)
    return (HEAD + xp + MIDDLE + stars + "\n## Session log\n(Newest first.)\n" + body + "\n" + TAIL)


class FileOlder(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.log = os.path.join(self.tmp.name, "campaign-log.md")
        self.dir = os.path.join(self.tmp.name, "sessions")

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, text):
        with open(self.log, "w", encoding="utf-8", newline="") as f:
            f.write(text)

    def read(self, path=None):
        with open(path or self.log, encoding="utf-8", newline="") as f:
            return f.read()

    def test_the_log_keeps_the_newest_three_and_an_older_session_goes_whole_into_its_file(self):
        self.write(log_of([6, 5, 4, 3, 2]))
        r = S.file_older(self.log, self.dir)
        self.assertEqual(r["moved"], [3, 2])
        self.assertEqual(r["left"], [])
        self.assertEqual(self.read(), log_of([6, 5, 4]))                     # as if the DM had only ever written three
        self.assertEqual(sorted(os.listdir(self.dir)), ["002-2026-01-02.md", "003-2026-01-03.md"])
        self.assertEqual(self.read(os.path.join(self.dir, "003-2026-01-03.md")),
                         "# Session 3 (2026-01-03; 3 Pflugzeit 2513 IC)\n\n## Write-up\ntalk. What happened in session 3,\nover two lines.\n\n"
                         "## Stars and wishes\n- Session 3, Dustin (Gundrik): star: the chase; wish: more of it,\n  in the hills.\n"
                         "- Session 3, Sable (Miri): star: the feast; wish: a mystery.\n\n"
                         "## XP\n| Session | Awarded | Reason |\n|---|---|---|\n| Session 3 | 100 XP each | session award |\n")

    def test_run_again_it_does_nothing(self):
        self.write(log_of([6, 5, 4, 3, 2]))
        S.file_older(self.log, self.dir)
        log, three = self.read(), self.read(os.path.join(self.dir, "003-2026-01-03.md"))
        r = S.file_older(self.log, self.dir)
        self.assertEqual((r["moved"], r["left"]), ([], []))
        self.assertEqual(self.read(), log)
        self.assertEqual(self.read(os.path.join(self.dir, "003-2026-01-03.md")), three)

    def test_three_sessions_or_fewer_move_nothing_and_no_folder_is_made(self):
        self.write(log_of([3, 2, 1]))
        self.assertEqual(S.file_older(self.log, self.dir)["moved"], [])
        self.assertEqual(self.read(), log_of([3, 2, 1]))
        self.assertFalse(os.path.exists(self.dir))

    def test_keep_says_how_many_stay(self):
        self.write(log_of([6, 5, 4, 3, 2]))
        self.assertEqual(S.file_older(self.log, self.dir, keep=4)["moved"], [2])
        self.assertEqual(self.read(), log_of([6, 5, 4, 3]))

    def test_a_session_with_no_stars_and_no_xp_gets_a_file_with_its_write_up_alone(self):
        self.write(log_of([6, 5, 4]).replace(entry(4), entry(4) + "\n\n" + entry(1, "fight. The first night.")))
        self.assertEqual(S.file_older(self.log, self.dir)["moved"], [1])
        self.assertEqual(self.read(os.path.join(self.dir, "001-2026-01-01.md")), "# Session 1 (2026-01-01; 1 Pflugzeit 2513 IC)\n\n## Write-up\nfight. The first night.\n")
        self.assertEqual(self.read(), log_of([6, 5, 4]))

    def test_a_line_it_cannot_place_stays_in_the_log(self):
        stray = "- Session 1, Riki (Lambert): star: the storm; wish: a quiet night.\n"       # session 1 has no entry and no file
        old = "A paragraph with no head above it, about the first night at the inn."         # no head: not an entry code knows
        self.write(log_of([6, 5, 4, 3], extra_stars=stray, extra_xp="| Sessions 1 to 2 | about 200 XP | condensed |\n", old_style=old))
        r = S.file_older(self.log, self.dir)
        self.assertEqual(r["moved"], [3])
        after = self.read()
        self.assertIn(stray, after)
        self.assertIn("| Sessions 1 to 2 | about 200 XP | condensed |\n", after)
        self.assertIn(old, after)
        self.assertEqual(after, log_of([6, 5, 4], extra_stars=stray, extra_xp="| Sessions 1 to 2 | about 200 XP | condensed |\n", old_style=old))

    def test_a_late_row_for_a_session_already_filed_joins_its_file(self):
        self.write(log_of([6, 5, 4, 3]))
        S.file_older(self.log, self.dir)
        late_xp = "| Session 3 | Gundrik +25 XP | approved late |\n"
        late_star = "- Session 3, Riki (Lambert): star: the storm; wish: a quiet night.\n"
        self.write(log_of([6, 5, 4], extra_stars=late_star, extra_xp=late_xp))
        r = S.file_older(self.log, self.dir)
        self.assertEqual((r["moved"], r["joined"], r["left"]), ([], [3], []))
        self.assertEqual(self.read(), log_of([6, 5, 4]))
        three = self.read(os.path.join(self.dir, "003-2026-01-03.md"))
        self.assertTrue(three.endswith("| Session 3 | 100 XP each | session award |\n| Session 3 | Gundrik +25 XP | approved late |\n"))
        self.assertIn("- Session 3, Sable (Miri): star: the feast; wish: a mystery.\n- Session 3, Riki (Lambert): star: the storm; wish: a quiet night.\n\n## XP", three)

    def test_a_late_line_that_reads_the_same_as_one_already_filed_is_still_added(self):
        """Review, 2026-12-27: the same award twice is two awards; a look-alike line is never dropped as a repeat."""
        self.write(log_of([6, 5, 4, 3]))
        S.file_older(self.log, self.dir)
        again = "| Session 3 | 100 XP each | session award |\n"
        star = "- Session 3, Sable (Miri): star: the feast; wish: a mystery.\n"
        self.write(log_of([6, 5, 4], extra_stars=star, extra_xp=again))
        r = S.file_older(self.log, self.dir)
        self.assertEqual(r["joined"], [3])
        three = self.read(os.path.join(self.dir, "003-2026-01-03.md"))
        self.assertEqual(three.count(again), 2)
        self.assertEqual(three.count(star), 2)
        self.assertEqual(self.read(), log_of([6, 5, 4]))

    def test_a_late_line_joins_a_file_with_windows_line_ends_under_its_own_headings(self):
        self.write(log_of([6, 5, 4, 3]))
        S.file_older(self.log, self.dir)
        path = os.path.join(self.dir, "003-2026-01-03.md")
        crlf = self.read(path).replace("\n", "\r\n")
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(crlf)
        self.write(log_of([6, 5, 4], extra_xp="| Session 3 | Gundrik +25 XP | approved late |\n"))
        self.assertEqual(S.file_older(self.log, self.dir)["joined"], [3])
        three = self.read(path)
        self.assertEqual(three.count("## XP"), 1)
        self.assertTrue(three.endswith("| Session 3 | 100 XP each | session award |\n| Session 3 | Gundrik +25 XP | approved late |\n"))

    def test_a_sub_heading_of_the_dms_own_inside_a_write_up_goes_with_its_session(self):
        text = log_of([6, 5, 4, 3]).replace(entry(3), entry(3) + "\n\n### Aftermath\nThe mill burned in the night.")
        self.write(text)
        self.assertEqual(S.file_older(self.log, self.dir)["moved"], [3])
        self.assertEqual(self.read(), log_of([6, 5, 4]))
        self.assertIn("over two lines.\n\n### Aftermath\nThe mill burned in the night.\n\n## Stars and wishes", self.read(os.path.join(self.dir, "003-2026-01-03.md")))

    def test_two_entries_with_one_number_go_into_one_file_and_a_second_run_does_nothing(self):
        twin = "### Session 3 (2026-01-03; later that night)\nfight. The second half."
        self.write(log_of([6, 5, 4, 3]).replace(entry(3), entry(3) + "\n\n" + twin))
        r = S.file_older(self.log, self.dir)
        self.assertEqual((r["moved"], r["left"]), ([3], []))
        self.assertEqual(self.read(), log_of([6, 5, 4]))
        self.assertIn("over two lines.\n\n" + twin + "\n\n## Stars and wishes", self.read(os.path.join(self.dir, "003-2026-01-03.md")))
        r = S.file_older(self.log, self.dir)
        self.assertEqual((r["moved"], r["joined"], r["left"]), ([], [], []))

    def test_a_head_or_line_that_names_no_single_session_is_no_sessions(self):
        odd = "### Session 2.5 (an interlude)\nA letter came."
        text = log_of([6, 5, 4, 3], extra_stars="- Session 1-2, Riki (Lambert): star: both nights.\n").replace(entry(3), entry(3) + "\n\n" + odd)
        self.write(text)
        r = S.file_older(self.log, self.dir)
        self.assertEqual(r["moved"], [3])
        self.assertEqual(os.listdir(self.dir), ["003-2026-01-03.md"])            # no file "002": 2.5 is no session
        self.assertIn(odd, self.read(os.path.join(self.dir, "003-2026-01-03.md")))    # it stood under session 3
        self.assertIn("- Session 1-2, Riki (Lambert): star: both nights.\n", self.read())

    def test_a_star_wrapped_onto_a_line_with_no_indent_goes_whole(self):
        long = "- Session 3, Riki (Lambert): star: the storm on the pass;\nwish: a quiet night by a fire.\n"
        self.write(log_of([6, 5, 4, 3], extra_stars=long))
        S.file_older(self.log, self.dir)
        self.assertIn(long, self.read(os.path.join(self.dir, "003-2026-01-03.md")))
        self.assertEqual(self.read(), log_of([6, 5, 4]))

    def test_keep_nothing_moves_every_session(self):
        self.write(log_of([2, 1]))
        self.assertEqual(S.file_older(self.log, self.dir, keep=0)["moved"], [2, 1])
        self.assertNotIn("### Session", self.read())

    def test_the_newest_date_and_the_heads(self):
        self.write(log_of([6, 5, 4]))
        self.assertEqual(S.newest_date(self.log), "2026-01-06")
        self.assertEqual(S.heads(self.read())[5], "Session 5 (2026-01-05; 5 Pflugzeit 2513 IC)")
        self.write(log_of([6]).replace("(2026-01-06; ", "(6 January; "))
        self.assertIsNone(S.newest_date(self.log))
        self.assertIsNone(S.newest_date(self.log + ".none"))

    def test_a_file_that_is_there_with_other_words_is_never_written_over(self):
        os.makedirs(self.dir)
        with open(os.path.join(self.dir, "003-2026-01-03.md"), "w", encoding="utf-8") as f:
            f.write("# Session 3 (2026-01-03; 3 Pflugzeit 2513 IC)\n\n## Write-up\nSomething else entirely.\n")
        self.write(log_of([6, 5, 4, 3, 2]))
        r = S.file_older(self.log, self.dir)
        self.assertEqual(r["moved"], [2])
        self.assertEqual([x["n"] for x in r["left"]], [3])
        self.assertIn(entry(3), self.read())                                   # the entry is still in the log
        self.assertIn("Something else entirely.", self.read(os.path.join(self.dir, "003-2026-01-03.md")))

    def test_a_run_cut_off_after_the_file_was_written_finishes_without_writing_twice(self):
        self.write(log_of([6, 5, 4, 3]))
        S.file_older(self.log, self.dir)
        three = self.read(os.path.join(self.dir, "003-2026-01-03.md"))
        self.write(log_of([6, 5, 4, 3]))                                       # the log as it was before the cut
        r = S.file_older(self.log, self.dir)
        self.assertEqual((r["moved"], r["left"]), ([3], []))
        self.assertEqual(self.read(), log_of([6, 5, 4]))
        self.assertEqual(self.read(os.path.join(self.dir, "003-2026-01-03.md")), three)

    def test_nothing_is_cut_when_the_file_cannot_be_written(self):
        with open(self.dir, "w", encoding="utf-8") as f:                       # a file where the folder should be
            f.write("in the way")
        self.write(log_of([6, 5, 4, 3]))
        r = S.file_older(self.log, self.dir)
        self.assertEqual(r["moved"], [])
        self.assertEqual([x["n"] for x in r["left"]], [3])
        self.assertEqual(self.read(), log_of([6, 5, 4, 3]))

    def test_windows_line_ends_are_kept(self):
        self.write(log_of([6, 5, 4, 3]).replace("\n", "\r\n"))
        self.assertEqual(S.file_older(self.log, self.dir)["moved"], [3])
        self.assertEqual(self.read(), log_of([6, 5, 4]).replace("\n", "\r\n"))
        self.assertIn("## Write-up\ntalk. What happened in session 3,\nover two lines.\n", self.read(os.path.join(self.dir, "003-2026-01-03.md")))

    def test_a_log_with_no_session_log_or_no_file_at_all_is_left_alone(self):
        self.assertEqual(S.file_older(self.log, self.dir), {"moved": [], "joined": [], "left": [], "kept": []})
        self.write("# A log\n\n## Now\nNothing here.\n")
        self.assertEqual(S.file_older(self.log, self.dir)["moved"], [])
        self.assertEqual(self.read(), "# A log\n\n## Now\nNothing here.\n")

    def test_a_head_with_no_date_files_by_number_alone(self):
        self.write(log_of([6, 5, 4]).replace(entry(4), entry(4) + "\n\n### Session 1 (the first night)\ntravel. The road in."))
        self.assertEqual(S.file_older(self.log, self.dir)["moved"], [1])
        self.assertEqual(self.read(os.path.join(self.dir, "001.md")), "# Session 1 (the first night)\n\n## Write-up\ntravel. The road in.\n")


if __name__ == "__main__":
    unittest.main()
