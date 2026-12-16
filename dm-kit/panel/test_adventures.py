"""Unit tests for adventures.py: loaded adventures at the table (issue #55, the table half; brief
project-files/briefs/adventure-loader.md, section 4). Made-up packs only. Run in the panel folder:
python -m unittest test_adventures -v
"""
import json
import os
import tempfile
import unittest

import adventures as A


def note(scene, place, part=1, body="## What is here\nA made-up room.\n"):
    return (f"---\nscene: {scene}\npart: {part}\nplace: {place}\nbook: made.txt, lines 1-2, page 1\n"
            f"map: made\nmood: tavern\n---\n{body}")


def make_pack(root, slug, title, scenes, parts=((1, True),), clocks=()):
    d = os.path.join(root, slug)
    os.makedirs(os.path.join(d, "scenes"), exist_ok=True)
    os.makedirs(os.path.join(d, "parts"), exist_ok=True)
    pack = {"version": 1, "slug": slug, "title": title, "edition": "4e", "kind": "book",
            "parts": [{"n": n, "title": f"Part {n}", "file": f"parts/0{n}-p.md", "loaded": ld} for n, ld in parts]}
    with open(os.path.join(d, "pack.json"), "w", encoding="utf-8") as f:
        json.dump(pack, f)
    for i, (sid, place) in enumerate(scenes, 1):
        with open(os.path.join(d, "scenes", f"0{i}-{sid}.md"), "w", encoding="utf-8") as f:
            f.write(note(sid, place))
    with open(os.path.join(d, "clocks.json"), "w", encoding="utf-8") as f:
        json.dump(list(clocks), f)
    return d


STARTED = {"mill": {"state": "started", "part": 1, "visited": [], "startedOn": "12 Brauzeit 2512"}}


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        make_pack(self.root, "mill", "The Mill", [("gate", "The Old Mill"), ("loft", "The Old Mill, loft"),
                                                  ("wheel", "The Old Mill"), ("road", "none")],
                  clocks=[{"name": "Miller", "goal": "g", "source": "p. 1", "steps": [{"text": "t", "trace": "r", "inDays": 1}]}])
        make_pack(self.root, "bog", "The Bog", [("hut", "Witch Hut")])
        self.h = A.Handover(self.root)

    def tearDown(self):
        self.tmp.cleanup()


class Load(Base):
    def test_packs_scenes_and_clocks(self):
        packs = A.load(self.root)
        self.assertEqual(list(packs), ["bog", "mill"])
        mill = packs["mill"]
        self.assertEqual([s["id"] for s in mill["scenes"]], ["gate", "loft", "wheel", "road"])
        self.assertEqual(mill["scenes"][3]["place"], "", "place: none is no place")
        self.assertEqual(mill["clocks"][0]["name"], "Miller")

    def test_served_has_no_paths_or_text(self):
        out = A.served(A.load(self.root))
        s = json.dumps(out)
        self.assertNotIn(self.root, s)
        self.assertNotIn("made-up room", s)
        self.assertEqual(out[1]["scenes"][0], {"id": "gate", "part": 1, "place": "The Old Mill", "file": "scenes/01-gate.md"})

    def test_served_names_a_module_adventures_module(self):
        # the looted gear build (#102) tells a module adventure's own sheets by it: never rolled
        pj = os.path.join(self.root, "bog", "pack.json")
        with open(pj, encoding="utf-8") as f:
            pack = json.load(f)
        pack.update(kind="module", module="wfrp4e-test")
        with open(pj, "w", encoding="utf-8") as f:
            json.dump(pack, f)
        out = {p["slug"]: p for p in A.served(A.load(self.root))}
        self.assertEqual(out["bog"]["module"], "wfrp4e-test")
        self.assertIsNone(out["mill"]["module"], "a book pack names no module")

    def test_a_broken_pack_is_skipped(self):
        os.makedirs(os.path.join(self.root, "broken"))
        with open(os.path.join(self.root, "broken", "pack.json"), "w") as f:
            f.write("{not json")
        logged = []
        self.assertEqual(sorted(A.load(self.root, logged.append)), ["bog", "mill"])
        self.assertTrue(logged)

    def test_no_folder_is_no_packs(self):
        self.assertEqual(A.load(os.path.join(self.root, "nope")), {})


class InPlay(Base):
    def test_in_play_is_every_adventure_but_a_waiting_one(self):
        make_pack(self.root, "mill", "The Mill", [("yard", "The Mill, yard")])
        make_pack(self.root, "road", "The Road", [("ford", "The Ford")])
        packs = A.load(self.root)
        state = {"mill": {"state": "waiting"}, "road": {"state": "finished"}, "gone": {"state": "started"}}
        self.assertEqual(A.in_play(packs, state), {"road", "gone"})
        self.assertEqual(A.in_play(packs, {}), set())                        # no state: every pack waits
        self.assertEqual(A.in_play(packs, state, "the mill - YARD"), {"road", "gone", "mill"})   # on its own map
        self.assertEqual(A.in_play(packs, state, "Somewhere Else"), {"road", "gone"})


class State(unittest.TestCase):
    def test_clean_state_keeps_the_shape(self):
        st = A.clean_state({"mill": {"state": "started", "part": "2", "visited": ["gate", {"x": 1}]},
                            "bad": {"state": "exploded"}, 3: {"state": "started"}, "x": "no"})
        self.assertEqual(st, {"mill": {"state": "started", "part": 2, "visited": ["gate"], "startedOn": ""}})
        self.assertEqual(A.clean_state("junk"), {})


class Arrival(Base):
    def test_arriving_on_a_prepared_map_hands_its_first_scene_once(self):
        b = self.h.block("The Old Mill", [], STARTED)
        self.assertIn(A.HEADER, b)
        self.assertIn("scene: gate", b)
        self.assertIn("adventures\\mill\\scenes\\01-gate.md", b)
        self.assertIn("wheel (adventures\\mill\\scenes\\03-wheel.md)", b, "the other scene at this place, as a path")
        self.assertNotIn("scene: wheel", b, "one in full per prompt")
        self.assertEqual(self.h.block("The Old Mill", [], STARTED), "", "handed once while the table stays there")

    def test_the_scene_name_is_compared_loosely(self):
        self.assertIn("scene: loft", self.h.block("the old mill  LOFT", [], STARTED))

    def test_coming_back_hands_what_was_not_handed(self):
        self.h.block("The Old Mill", [], STARTED)
        self.h.block("Elsewhere", [], STARTED)
        b = self.h.block("The Old Mill", [], STARTED)
        self.assertIn("scene: wheel", b)
        self.assertNotIn("scene: gate", b)

    def test_visited_scenes_come_after_new_ones(self):
        st = {"mill": dict(STARTED["mill"], visited=["gate"])}
        self.assertIn("scene: wheel", self.h.block("The Old Mill", [], st))

    def test_a_changed_file_is_handed_again(self):
        self.h.block("The Old Mill", [], STARTED)
        with open(os.path.join(self.root, "mill", "scenes", "01-gate.md"), "a", encoding="utf-8") as f:
            f.write("\nA note the DM added.\n")
        self.h.block("Elsewhere", [], STARTED)
        b = self.h.block("The Old Mill", [], STARTED)
        self.assertIn("A note the DM added.", b)

    def test_a_waiting_adventure_is_handed_on_arrival_and_says_so(self):
        b = self.h.block("Witch Hut", [], STARTED)
        self.assertIn("scene: hut", b)
        self.assertIn('adventure {op: "start", slug: "bog"}', b)

    def test_a_map_no_pack_knows_gives_nothing(self):
        self.assertEqual(self.h.block("Some Tavern", [], STARTED), "")

    def test_peek_uses_nothing_up(self):
        b = self.h.block("The Old Mill", [], STARTED, peek=True)
        self.assertIn("scene: gate", b)
        self.assertEqual(self.h.block("The Old Mill", [], STARTED), b)


class Names(Base):
    def test_a_line_naming_a_started_place_hands_it(self):
        b = self.h.block(None, ["[As Miri] I head for the old mill."], STARTED)
        self.assertIn("scene: gate", b)

    def test_the_longer_name_wins(self):
        b = self.h.block(None, ["We climb to the Old Mill, loft."], STARTED)
        self.assertIn("scene: loft", b)
        self.assertNotIn("scene: gate", b)

    def test_a_waiting_adventure_is_never_handed_by_name(self):
        self.assertEqual(self.h.block(None, ["the witch hut sounds fun"], STARTED), "")

    def test_the_dms_own_reply_names_a_place_for_the_next_prompt(self):
        self.h.heard("The road bends towards the Old Mill.")
        self.assertIn("scene: gate", self.h.block(None, [], STARTED))
        self.h.heard("Nothing here.")
        self.assertEqual(self.h.block(None, [], STARTED), "")


class FirstPrompt(Base):
    def test_lists_only_started_adventures_with_part_and_visited(self):
        st = {"mill": dict(STARTED["mill"], visited=["gate"]), "bog": {"state": "waiting", "part": 1, "visited": []}}
        b = self.h.block(None, [], st, first=True)
        self.assertIn(A.LIST_HEADER, b)
        self.assertIn("- The Mill (adventures\\mill): part 1 of 1, started 12 Brauzeit 2512.", b)
        self.assertIn("adventures\\mill\\outline.md, adventures\\mill\\parts\\01-p.md", b)
        self.assertIn("Scenes visited: adventures\\mill\\scenes\\01-gate.md.", b)
        self.assertNotIn("The Bog", b)

    def test_nothing_started_lists_nothing(self):
        self.assertEqual(self.h.block(None, [], {}, first=True), "")

    def test_a_new_conversation_hands_the_scene_again(self):
        self.h.block("The Old Mill", [], STARTED)
        b = self.h.block("The Old Mill", [], STARTED, first=True)
        self.assertIn("scene: gate", b)

    def test_a_start_or_new_part_mid_conversation_says_what_to_read(self):
        self.h.block(None, [], {}, first=True)
        b = self.h.block(None, [], STARTED)
        self.assertIn("Adventure The Mill is now at part 1", b)
        self.assertIn("adventures\\mill\\parts\\01-p.md", b)
        self.assertNotIn("now at part", self.h.block(None, [], STARTED))

    def test_long_parts_say_how_far_they_are_loaded(self):
        make_pack(self.root, "saga", "The Saga", [("a", "Hall")], parts=((1, True), (2, True), (3, False)))
        st = {"saga": {"state": "started", "part": 1, "visited": []}}
        self.assertIn("part 1 of 3, loaded to part 2", self.h.block(None, [], st, first=True))

    def test_the_last_part_loaded_is_dustins_word_away(self):
        """Build 3: in the last part loaded, with more in the outline, the DM is told the next part is Dustin's word."""
        make_pack(self.root, "saga", "The Saga", [("a", "Hall")], parts=((1, True), (2, False)))
        st = {"saga": {"state": "started", "part": 1, "visited": []}}
        first = self.h.block(None, [], st, first=True)
        self.assertIn("part 1 of 2, the last part loaded", first)
        self.assertIn('"load the next part"', first)
        self.assertNotIn("loaded to part", first)
        # every part loaded: nothing to say
        make_pack(self.root, "saga", "The Saga", [("a", "Hall")], parts=((1, True), (2, True)))
        st2 = {"saga": {"state": "started", "part": 2, "visited": []}}
        self.assertNotIn("last part loaded", A.Handover(self.root).block(None, [], st2, first=True))
        # moved to the last loaded part mid-conversation
        make_pack(self.root, "saga", "The Saga", [("a", "Hall")], parts=((1, True), (2, True), (3, False)))
        h = A.Handover(self.root)
        h.block(None, [], st, first=True)
        moved = h.block(None, [], {"saga": {"state": "started", "part": 2, "visited": []}})
        self.assertIn("now at part 2", moved)
        self.assertIn("the last part loaded", moved)

    def test_last_loaded(self):
        pack = {"parts": [{"n": 1, "loaded": True}, {"n": 2, "loaded": True}, {"n": 3, "loaded": False}]}
        # part 3 is past the last loaded (the DM Helper never moves there): still a next part to load
        self.assertEqual([A.last_loaded(pack, n) for n in (1, 2, 3)], [False, True, True])
        self.assertFalse(A.last_loaded({"parts": [{"n": 1, "loaded": True}]}, 1))


if __name__ == "__main__":
    unittest.main()
