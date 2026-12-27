"""The start-of-session reading, counted (reading.py; brief project-files/briefs/campaign-memory.md)."""
import os
import tempfile
import unittest

import reading as R

LOG = """# A log

Read before play.

## Current situation
- Date: today
- Location: here

## Player character(s)
| Name | Player |
|---|---|
| A | a |

## Gundrik's secret (revealed in play)
- Nothing yet.

## NPCs met
One card per NPC.

## Open plot threads
- Who did it (seen)

## XP ledger
| Session | Awarded | Reason |

## Table agreement
- Tone: grim

## Rulings and improvised facts
(none waiting)

## Stars and wishes
- Session 3, a: star x; wish y

## Session log
### Session 3 (2026-01-03; 1 to 2 Brauzeit)
talk. Things happened.

## Next up (DM prep, not canon)
Players' stated plans:
### Secrets and clues
- one
"""


class Sections(unittest.TestCase):
    def test_every_character_of_the_log_is_counted_once(self):
        got = R.measure(LOG)
        self.assertEqual(sum(s["chars"] for s in got["sections"]), len(LOG) + 1)
        self.assertEqual(got["total"], len(LOG) + 1)

    def test_each_section_goes_to_its_part(self):
        parts = {s["heading"]: s["part"] for s in R.measure(LOG)["sections"]}
        self.assertEqual(parts["Current situation"], "situation and party")
        self.assertEqual(parts["Player character(s)"], "situation and party")
        self.assertEqual(parts["Gundrik's secret (revealed in play)"], "situation and party")
        self.assertEqual(parts["Table agreement"], "situation and party")
        self.assertEqual(parts["Open plot threads"], "open threads")
        self.assertEqual(parts["XP ledger"], "three sessions")
        self.assertEqual(parts["Stars and wishes"], "three sessions")
        self.assertEqual(parts["Session log"], "three sessions")
        self.assertEqual(parts["Next up (DM prep, not canon)"], "prep")

    def test_what_belongs_to_no_part_counts_against_the_spare(self):
        parts = {s["heading"]: s["part"] for s in R.measure(LOG)["sections"]}
        self.assertEqual(parts[""], "spare")                       # what stands before the first heading
        self.assertEqual(parts["NPCs met"], "spare")
        self.assertEqual(parts["Rulings and improvised facts"], "spare")

    def test_a_third_level_heading_stays_in_its_section(self):
        heads = [s["heading"] for s in R.measure(LOG)["sections"]]
        self.assertNotIn("Secrets and clues", heads)
        self.assertNotIn("Session 3 (2026-01-03; 1 to 2 Brauzeit)", heads)

    def test_windows_line_ends_count_as_one(self):
        self.assertEqual(R.measure(LOG.replace("\n", "\r\n"))["total"], R.measure(LOG)["total"])


class Shares(unittest.TestCase):
    def test_the_shares_add_up_to_the_limit(self):
        self.assertEqual(sum(share for _, share in R.SHARES), R.LIMIT)

    def test_the_other_parts_are_counted_whole(self):
        got = R.measure(LOG, plan="p" * 100, chapters="c" * 50, active="a" * 20, status="s" * 10)
        by = {p["name"]: p["chars"] for p in got["parts"]}
        self.assertEqual((by["plan"], by["story so far"], by["active list"], by["status answers"]), (100, 50, 20, 10))
        self.assertEqual(got["state"], "ok")
        self.assertEqual(got["over"], [])

    def test_a_part_over_its_share_is_named_and_nothing_else_happens(self):
        got = R.measure(LOG, plan="p" * 14001)
        self.assertEqual(got["over"], ["plan"])
        self.assertEqual(got["state"], "warn")
        self.assertIn("over its share: plan", R.detail(got))
        self.assertIn("- plan: 14,001 of 14,000 OVER its share", R.lines(got))

    def test_over_the_limit_with_every_part_within_its_share_cannot_happen_but_is_still_a_warning(self):
        got = R.measure("", plan="p" * 14000, status="s" * 10000)
        self.assertEqual(got["state"], "ok")
        got["total"] = R.LIMIT + 1
        self.assertIn("over the limit", R.lines(got)[0])


class Files(unittest.TestCase):
    def test_a_mode_reads_its_own_files_and_a_missing_one_counts_nothing(self):
        with tempfile.TemporaryDirectory() as kit:
            os.makedirs(os.path.join(kit, "sandbox"))
            with open(os.path.join(kit, "campaign-log.md"), "w", encoding="utf-8") as f:
                f.write("## Current situation\ncampaign\n")
            with open(os.path.join(kit, "campaign-arc.md"), "w", encoding="utf-8") as f:
                f.write("the plan")
            with open(os.path.join(kit, "sandbox", "sandbox-log.md"), "w", encoding="utf-8") as f:
                f.write("## Now\nsandbox\n")
            campaign, sandbox = R.measure_files(kit), R.measure_files(kit, sandbox=True)
        by = lambda got: {p["name"]: p["chars"] for p in got["parts"]}
        self.assertEqual(by(campaign)["plan"], 8)
        self.assertEqual(by(campaign)["story so far"], 0)
        self.assertEqual(by(sandbox)["plan"], 0)
        self.assertEqual(by(sandbox)["spare"], len("## Now\nsandbox\n") + 1)   # the sandbox's own log has no part


if __name__ == "__main__":
    unittest.main()
