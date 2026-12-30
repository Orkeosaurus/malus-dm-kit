"""The chapters page and the old plans (campaign memory, Build 2, decisions 7 and 8): a closed chapter gets one
paragraph on chapters.md with its sessions and dates, and its plan is kept whole in arc\\ before anything else."""
import os
import tempfile
import unittest

import chapters as C
import notes as NT

LOG = """# Malus campaign log

## Session log
### Session 12 (2026-03-01; 3 Pflugzeit 2513 IC to 5 Pflugzeit 2513 IC)
talk. The newest.

### Session 11 (2026-02-22; 1 Pflugzeit 2513 IC)
fight. The one before.
"""
PARA = "The party took the salt road north, lost the mule at the ford and found the toll house burned. Ilse Brandt paid them in promises."


class FileChapter(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.kit = self.tmp.name
        self.log = os.path.join(self.kit, "campaign-log.md")
        self.put("campaign-log.md", LOG)
        self.put("campaign-arc.md", "# The Salt Road\n\nThe truth: the toll keeper did it.\n")
        self.put("sessions/009-2026-02-08.md", "# Session 9 (2026-02-08; 20 Jahrdrung 2513 IC to 22 Jahrdrung 2513 IC)\n\n## Write-up\ntravel. Old.\n")
        self.put("sessions/010-2026-02-15.md", "# Session 10 (2026-02-15; 30 Jahrdrung 2513 IC)\n\n## Write-up\ntalk. Older.\n")

    def tearDown(self):
        self.tmp.cleanup()

    def put(self, rel, text):
        path = os.path.join(self.kit, *rel.split("/"))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(text)

    def get(self, rel):
        with open(os.path.join(self.kit, *rel.split("/")), encoding="utf-8", newline="") as f:
            return f.read()

    def test_the_first_chapter_makes_the_page_with_its_sessions_and_dates_and_keeps_the_plan_whole(self):
        r = C.file_chapter("The Salt Road", PARA, self.log)
        self.assertEqual(self.get("chapters.md"), C.HEAD + "\n## 1. The Salt Road (sessions 9 to 12; 20 Jahrdrung 2513 IC to 5 Pflugzeit 2513 IC)\n" + PARA + "\n")
        self.assertEqual(self.get("arc/01-the-salt-road.md"), self.get("campaign-arc.md"))
        self.assertTrue(r.startswith('ok: chapter 1, "The Salt Road" (sessions 9 to 12; '), r)
        self.assertIn("arc\\01-the-salt-road.md", r)
        self.assertIn('"## Still open from before"', r)
        self.assertIn("campaign-arc.md", r)

    def test_the_next_chapter_starts_after_the_last_one_and_goes_at_the_end(self):
        C.file_chapter("The Salt Road", PARA, self.log)
        self.put("campaign-arc.md", "# The Drowned Bell\n\nA new plan.\n")
        self.put("campaign-log.md", LOG.replace("### Session 12", "### Session 14 (2026-03-15; 9 Pflugzeit 2513 IC)\ntalk. Later.\n\n### Session 13 (2026-03-08; 7 Pflugzeit 2513 IC)\ntalk. Later.\n\n### Session 12"))
        r = C.file_chapter("The Drowned Bell", "A bell rang under the lake. They cut its rope.", self.log)
        self.assertTrue(r.startswith("ok: chapter 2"), r)
        page = self.get("chapters.md")
        self.assertTrue(page.endswith("\n## 2. The Drowned Bell (sessions 13 to 14; 7 Pflugzeit 2513 IC to 9 Pflugzeit 2513 IC)\nA bell rang under the lake. They cut its rope.\n"))
        self.assertIn("## 1. The Salt Road (sessions 9 to 12;", page)
        self.assertEqual(self.get("arc/02-the-drowned-bell.md"), "# The Drowned Bell\n\nA new plan.\n")
        self.assertEqual(self.get("arc/01-the-salt-road.md"), "# The Salt Road\n\nThe truth: the toll keeper did it.\n")
        self.assertEqual([(c["n"], c["from"], c["to"]) for c in C.chapters(page)], [(1, 9, 12), (2, 13, 14)])

    def test_a_paragraph_over_eighty_words_is_refused_and_nothing_is_written(self):
        r = C.file_chapter("The Salt Road", " ".join(["word"] * 81), self.log)
        self.assertTrue(r.startswith("failed: a chapter's paragraph is at most 80 words and yours has 81"), r)
        self.assertFalse(os.path.exists(os.path.join(self.kit, "chapters.md")))
        self.assertFalse(os.path.exists(os.path.join(self.kit, "arc")))
        self.assertTrue(C.file_chapter("The Salt Road", " ".join(["word"] * 80), self.log).startswith("ok: "))

    def test_a_chapter_is_written_once(self):
        C.file_chapter("The Salt Road", PARA, self.log)
        before = self.get("chapters.md")
        r = C.file_chapter("the salt road", "Another telling.", self.log)
        self.assertTrue(r.startswith("failed: chapters.md already has a chapter called"), r)
        self.assertEqual(self.get("chapters.md"), before)

    def test_the_paragraph_is_filed_word_for_word_on_one_line(self):
        C.file_chapter("The Salt Road", "First line,\nsecond line.\n\nA third.", self.log)
        self.assertTrue(self.get("chapters.md").endswith(")\nFirst line, second line. A third.\n"))

    def test_an_old_plan_already_there_with_other_words_stops_the_chapter(self):
        self.put("arc/01-the-salt-road.md", "Something else.\n")
        r = C.file_chapter("The Salt Road", PARA, self.log)
        self.assertTrue(r.startswith("failed: arc\\01-the-salt-road.md is already there with other words"), r)
        self.assertFalse(os.path.exists(os.path.join(self.kit, "chapters.md")))
        self.assertEqual(self.get("arc/01-the-salt-road.md"), "Something else.\n")

    def test_no_plan_file_and_no_session_on_record_still_files_the_chapter(self):
        os.remove(os.path.join(self.kit, "campaign-arc.md"))
        self.put("campaign-log.md", "# Log\n\n## Session log\n(Newest first.)\n")
        for name in os.listdir(os.path.join(self.kit, "sessions")):
            os.remove(os.path.join(self.kit, "sessions", name))
        r = C.file_chapter("Prologue", "They met at the inn.", self.log, game_date="12 Brauzeit 2512 IC")
        self.assertEqual(r, 'ok: chapter 1, "Prologue" (closed 12 Brauzeit 2512 IC), is on chapters.md; there was no campaign-arc.md to keep')
        self.assertTrue(self.get("chapters.md").endswith("\n## 1. Prologue (closed 12 Brauzeit 2512 IC)\nThey met at the inn.\n"))
        self.assertEqual(C.chapters(self.get("chapters.md")), [{"n": 1, "title": "Prologue", "from": None, "to": None}])

    def test_dates_with_brackets_of_their_own_are_still_read_back(self):
        """Review, 2026-12-27: a head code wrote must be a head code can read, or a chapter is written twice."""
        self.put("campaign-log.md", LOG.replace("5 Pflugzeit 2513 IC)", "5 Pflugzeit 2513 IC (Festag))"))
        C.file_chapter("The Salt Road", PARA, self.log)
        self.assertIn("to 5 Pflugzeit 2513 IC (Festag))\n", self.get("chapters.md"))
        self.assertEqual([(c["title"], c["from"], c["to"]) for c in C.chapters(self.get("chapters.md"))], [("The Salt Road", 9, 12)])
        self.assertTrue(C.file_chapter("The Salt Road", "Again.", self.log).startswith("failed: chapters.md already has"))

    def test_the_page_is_only_added_to_whatever_its_line_ends(self):
        page = "\ufeff# Chapters\r\n\r\nThe DM's own note at the top.\r\n"
        self.put("chapters.md", page)
        C.file_chapter("The Salt Road", PARA, self.log)
        got = self.get("chapters.md")
        self.assertTrue(got.startswith(page + "\r\n## 1. The Salt Road (sessions 9 to 12; "))
        self.assertTrue(got.endswith(")\r\n" + PARA + "\r\n"))

    def test_a_session_head_outside_the_session_log_is_not_a_session_on_record(self):
        self.put("campaign-log.md", LOG + "\n## Next up (DM prep, not canon)\n### Session 13 (planned)\nIdeas.\n")
        C.file_chapter("The Salt Road", PARA, self.log)
        self.assertIn("(sessions 9 to 12;", self.get("chapters.md"))

    def test_one_session_and_a_head_without_dates(self):
        C.file_chapter("The Salt Road", PARA, self.log)
        self.put("campaign-log.md", LOG.replace("### Session 12", "### Session 13\ntalk. No dates in its head.\n\n### Session 12"))
        C.file_chapter("An Evening", "One night only.", self.log)
        self.assertTrue(self.get("chapters.md").endswith("\n## 2. An Evening (session 13)\nOne night only.\n"))

    def test_the_sandbox_keeps_its_own_page_plan_and_folder(self):
        box = os.path.join(self.kit, "sandbox")
        self.put("sandbox/sandbox-log.md", LOG)
        self.put("sandbox/plan.md", "The test's plan.\n")
        r = C.file_chapter("The Heron Stair", "They were hired together.", os.path.join(box, "sandbox-log.md"), sandbox=True)
        self.assertIn("is on sandbox\\chapters.md", r)
        self.assertIn("sandbox\\arc\\01-the-heron-stair.md", r)
        self.assertIn("into sandbox\\plan.md", r)
        self.assertEqual(self.get("sandbox/arc/01-the-heron-stair.md"), "The test's plan.\n")
        self.assertIn("## 1. The Heron Stair (sessions 11 to 12; 1 Pflugzeit 2513 IC to 5 Pflugzeit 2513 IC)", self.get("sandbox/chapters.md"))
        self.assertFalse(os.path.exists(os.path.join(self.kit, "chapters.md")))


class NoteBlock(unittest.TestCase):
    """notes.py hands a [note chapter <title>] block to chapters.py; the reply never shows it."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.kit = self.tmp.name
        self.log = os.path.join(self.kit, "campaign-log.md")
        with open(self.log, "w", encoding="utf-8") as f:
            f.write(LOG)
        self.paths = NT.Paths(os.path.join(self.kit, "npcs"), self.log, os.path.join(self.kit, "handouts"))

    def tearDown(self):
        self.tmp.cleanup()

    def test_the_block_is_cut_from_the_reply_and_filed_as_a_chapter(self):
        rest, blocks = NT.take("The gate closes behind you.\n\n[note chapter The Salt Road]\n" + PARA + "\n[/note]\n\nWhat do you do?")
        self.assertEqual(rest, "The gate closes behind you.\n\nWhat do you do?")
        r = NT.file_block(blocks[0], self.paths)
        self.assertTrue(r.startswith('ok: chapter 1, "The Salt Road" (sessions 11 to 12;'), r)
        with open(os.path.join(self.kit, "chapters.md"), encoding="utf-8") as f:
            self.assertIn(PARA, f.read())

    def test_a_chapter_with_no_title_is_refused_and_a_card_called_chapter_is_not_meant(self):
        _, blocks = NT.take("[note chapter]\nWords.\n[/note]")
        self.assertTrue(NT.file_block(blocks[0], self.paths).startswith("failed: the chapter has no title"))

    def test_a_card_whose_name_starts_with_chapter_still_gets_its_note(self):
        os.makedirs(os.path.join(self.kit, "npcs"))
        os.makedirs(os.path.join(self.kit, "world"))
        with open(os.path.join(self.kit, "world", "chapter-house.md"), "w", encoding="utf-8") as f:
            f.write("---\nname: Chapter House\nkind: place\n---\n## Players know\nA grey hall.\n")
        paths = NT.Paths(os.path.join(self.kit, "npcs"), self.log, os.path.join(self.kit, "handouts"), world=os.path.join(self.kit, "world"))
        _, blocks = NT.take("[note Chapter House]\nThe knights have left.\n[/note]")
        self.assertEqual(NT.file_block(blocks[0], paths), "ok")
        self.assertFalse(os.path.exists(os.path.join(self.kit, "chapters.md")))
        with open(os.path.join(self.kit, "world", "chapter-house.md"), encoding="utf-8") as f:
            self.assertIn("The knights have left.", f.read())

    def test_notes_switched_off_files_no_chapter(self):
        _, blocks = NT.take("[note chapter The Salt Road]\nWords.\n[/note]")
        self.assertTrue(NT.file_block(blocks[0], self.paths, on=False).startswith("failed: Notes are switched off"))
        self.assertFalse(os.path.exists(os.path.join(self.kit, "chapters.md")))


if __name__ == "__main__":
    unittest.main()
