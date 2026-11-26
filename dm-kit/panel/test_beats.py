"""Tests for beats.split_beats (issue #25 Build 1: a reply becomes chat messages, one per paragraph and one per
NPC line, so each beat says which paragraph it came from)."""
import unittest

from beats import split_beats


class Paragraphs(unittest.TestCase):
    def test_each_beat_names_its_paragraph(self):
        text = ('The gate creaks open. Rain runs off the eaves.\n\n'
                '{Otto} "Papers, please." He holds out a hand.\n'
                '> Test: Gundrik, Charm\n\n'
                'Behind him a dog barks.')
        beats = split_beats(text)
        self.assertEqual([(b["para"], b["speaker"]) for b in beats],
                         [(0, None), (1, "Otto"), (1, None), (2, None)])
        self.assertEqual(beats[2]["rules"], "Test: Gundrik, Charm")

    def test_a_long_paragraph_cut_in_pages_keeps_one_number(self):
        long = " ".join(f"Sentence number {i} runs on for a while here." for i in range(12))
        beats = split_beats(long + "\n\nShort.")
        self.assertGreater(len(beats), 2)
        self.assertEqual({b["para"] for b in beats[:-1]}, {0})
        self.assertEqual(beats[-1]["para"], 1)


if __name__ == "__main__":
    unittest.main()
