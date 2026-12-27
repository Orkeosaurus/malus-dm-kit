"""The fight desk (2026-11-21, brief project-files/briefs/haiku-fights-and-help.md part A, issue #33).
Run in the panel folder:  python -m unittest test_fight_desk -v
The pure parts (fight_desk.py) first, then the bridge with faked Claude Code processes (the harness of
test_refresh): nothing is started, killed, spoken or written outside a temporary folder.
"""
import json
import os
import re
import tempfile
import time
import unittest
from unittest import mock

import fight_desk as FD

HERE = os.path.dirname(os.path.abspath(__file__))
GUIDE = os.path.join(os.path.dirname(HERE), "CLAUDE.md")
HEAD = os.path.join(os.path.dirname(HERE), "fight", "HEAD.md")
CONFIG = os.path.join(HERE, "fight-config.json")

SMALL_GUIDE = """# The guide

## RULE ZERO: never act for a PC
Never.
Not ever.

## Your voice
- Grim.
- **Talk in beats.** Short.
  Pages of one or two sentences.

## Running the table
**Danger, fairly (full lethality)**
- Signs first.
- A way out.

**PC against PC (allowed)**
- It happens.

**Rulings**
- Answer briefly.

## Party size
- **Fights (Dustin).** Two kinds.
  - **Book fights:** as written.
    More of it.
  - **No debuffs.** A creature is weaker only for a reason.
    Never lower Wounds.
  - Open a fight by saying what each group does.
- Prefer investigation.

## Places on the fly (Scene Maker)
| Action | Use |
|---|---|
| `find {}` | Maps. |
| `where {}` | Ways in. |
| `cast {who}` | Foes. |
"""


class Config(unittest.TestCase):
    def test_the_file_in_the_repo(self):
        with open(CONFIG, encoding="utf-8") as f:
            raw = json.load(f)
        self.assertEqual(raw["campaign"], "sonnet")          # campaign fights stay with the DM until Dustin says
        self.assertEqual(raw["tutorial"], "haiku")           # sandbox fights go to the desk
        c = FD.load_config(CONFIG)
        self.assertFalse(FD.desk_on(c, "campaign"))
        self.assertTrue(FD.desk_on(c, "tutorial"))
        self.assertEqual(c["sections"], raw["sections"])
        self.assertEqual(c["leave_out"], raw["leave_out"])
        self.assertEqual(c["look_ups"], raw["look_ups"])
        # the built-in lists (used when the file is broken) are the shipped ones
        self.assertEqual((FD.SECTIONS, FD.LEAVE_OUT, FD.LOOK_UPS), (raw["sections"], raw["leave_out"], raw["look_ups"]))

    def test_missing_or_broken_keeps_every_fight_with_the_dm(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "fight-config.json")
            self.assertFalse(FD.desk_on(FD.load_config(p), "tutorial"))
            with open(p, "w", encoding="utf-8") as f:
                f.write("{not json")
            self.assertFalse(FD.desk_on(FD.load_config(p), "tutorial"))
            with open(p, "w", encoding="utf-8") as f:
                json.dump({"tutorial": "HAIKU", "sections": "## RULE ZERO"}, f)
            c = FD.load_config(p)
            self.assertTrue(FD.desk_on(c, "tutorial"))
            self.assertEqual(c["sections"], FD.SECTIONS)      # a list or the built-in one
            self.assertEqual((c["leave_out"], c["look_ups"]), (FD.LEAVE_OUT, FD.LOOK_UPS))
            with open(p, "w", encoding="utf-8") as f:
                json.dump({"leave_out": [], "look_ups": []}, f)    # an empty list is a choice: nothing left out
            c = FD.load_config(p)
            self.assertEqual((c["leave_out"], c["look_ups"]), ([], []))

    def test_every_section_is_in_the_real_guide(self):
        with open(GUIDE, encoding="utf-8") as f:
            text, missing = FD.cut(f.read(), FD.load_config(CONFIG)["sections"])
        self.assertEqual(missing, [])
        for want in ("## RULE ZERO", "## Combat: you run Foundry's combat tracker", "No debuffs.", "`reveal {who",
                     "**Status.**", "[whisper <PC name>]", "{Otto} \"We're full, I said.\""):
            self.assertIn(want, text)
        for never in ("## The campaign spine", "Gundrik", "Miri", "Lambert", "## Session recaps", "campaign-arc.md",
                      "## Ambient sound", "| `make {place"):
            self.assertNotIn(never, text)                     # no plot, no PC names, no maps and music

    def real_cut(self):
        with open(GUIDE, encoding="utf-8") as f:
            guide = f.read()
        c = FD.load_config(CONFIG)
        with open(HEAD, encoding="utf-8") as f:
            return guide, f.read(), FD.cut(guide, c["sections"], leave_out=c["leave_out"])[0]

    def test_the_start_stays_under_its_limit(self):
        """A fight's first turn on the PC is the fixed part (its system line, its tools), its guide, and the fight's own
        first prompt with the status call. It was 39K against the 30K limit in December (#130): the guide had grown by
        8K tokens with the sections it copies, and the count here was a third too low to see it."""
        guide, head, text = self.real_cut()
        start = FD.start_tokens(head + text)
        self.assertLess(start, FD.START_TOKENS, (
            f"the fight desk would start at about {start} tokens, over its {FD.START_TOKENS} limit. A build made the "
            "sections it copies from the DM's guide longer. In panel/fight-config.json (and its copy in fight_desk.py): a "
            "rule needed now and then goes in a look-up part (look_ups), a line that is not a fight's in leave_out."))
        self.assertGreater(FD.tokens(text), 10_000)          # and it still has its rules

    def test_what_is_left_out_is_in_the_guide_and_not_at_the_desk(self):
        guide, head, text = self.real_cut()
        lines = guide.splitlines()
        for entry in FD.load_config(CONFIG)["leave_out"]:
            i = FD.find(lines, entry)
            self.assertIsNotNone(i, f"leave_out names a line the guide no longer has: {entry}")
            self.assertNotIn(lines[i], text)
        for kept in ("**World rolls go to a player.**", "**Rounds are code's:**", "**`> Move: <who> to <place>",
                     "**`> NPC: <token name", "limits on moves, turn sheets"):
            self.assertIn(kept, text)

    def test_the_look_ups_are_parts_code_can_bring(self):
        import pages as PG
        parts = {p["file"]: p for p in PG.load(FD.KIT_DIR)}
        c = FD.load_config(CONFIG)
        self.assertTrue(c["look_ups"])
        for f in c["look_ups"]:
            self.assertTrue((parts.get(f) or {}).get("event"), f"{f} is not a part with an event in guide/parts.json")
            self.assertNotIn(FD.PART + f, c["sections"])      # brought when needed, or copied whole: never both
        self.assertEqual(FD.lost_look_ups(c["look_ups"], FD.KIT_DIR), [])
        self.assertEqual(FD.lost_look_ups(["guide/rules/deathblow.md", "guide/rules/gone.md"], FD.KIT_DIR),
                         ["guide/rules/gone.md"])


class Cut(unittest.TestCase):
    def test_by_heading_bold_paragraph_bullet_and_row(self):
        text, missing = FD.cut(SMALL_GUIDE, ["## RULE ZERO", "**Danger, fairly", "- **No debuffs.**", "| `where",
                                             "- **Talk in beats.**"])
        self.assertEqual(missing, [])
        self.assertIn("## RULE ZERO: never act for a PC\nNever.\nNot ever.", text)
        self.assertNotIn("## Your voice\n- Grim.", text)                # only the bullet asked for
        self.assertIn("- **Talk in beats.** Short.\n  Pages of one or two sentences.", text)
        self.assertIn("**Danger, fairly (full lethality)**\n- Signs first.\n- A way out.", text)
        self.assertNotIn("PC against PC", text)                         # the bold paragraph stops at the next one
        self.assertIn("  - **No debuffs.** A creature is weaker only for a reason.\n    Never lower Wounds.", text)
        self.assertNotIn("Open a fight", text)                          # the bullet stops at its sibling
        self.assertNotIn("Book fights", text)
        self.assertIn("| `where {}` | Ways in. |", text)
        self.assertNotIn("`cast", text)
        # each piece under the heading it came from, once, in the guide's order
        self.assertLess(text.index("## RULE ZERO"), text.index("## Your voice"))
        self.assertLess(text.index("## Running the table"), text.index("## Party size"))
        self.assertEqual(text.count("## Places on the fly"), 1)

    def test_a_missing_heading_is_named(self):
        text, missing = FD.cut(SMALL_GUIDE, ["## RULE ZERO", "## Combat", "**Psychology"])
        self.assertEqual(missing, ["## Combat", "**Psychology"])
        self.assertIn("## RULE ZERO", text)

    def test_left_out_pieces(self):
        want = ["## Your voice", "- **Fights (Dustin).**"]
        text, missing = FD.cut(SMALL_GUIDE, want, leave_out=["- **No debuffs.**", "- Grim", "- **Gone from the guide"])
        self.assertEqual(missing, [])                                   # a line to leave out that is gone costs nothing
        self.assertNotIn("No debuffs", text)
        self.assertNotIn("Never lower Wounds", text)                    # with the lines under it
        self.assertNotIn("Grim", text)
        self.assertIn("- **Talk in beats.** Short.", text)
        self.assertIn("  - Open a fight by saying what each group does.", text)
        self.assertEqual(FD.cut(SMALL_GUIDE, want), FD.cut(SMALL_GUIDE, want, leave_out=[]))

    def test_overlaps_are_given_once(self):
        text, _ = FD.cut(SMALL_GUIDE, ["## Party size", "- **No debuffs.**"])
        self.assertEqual(text.count("No debuffs."), 1)
        self.assertEqual(text.count("## Party size"), 1)

    def test_build_writes_the_folder(self):
        with tempfile.TemporaryDirectory() as d:
            guide, head, settings = (os.path.join(d, n) for n in ("CLAUDE.md", "HEAD.md", "settings.json"))
            with open(guide, "w", encoding="utf-8") as f:
                f.write(SMALL_GUIDE)
            with open(head, "w", encoding="utf-8") as f:
                f.write("# The fight desk\nThe DM's folder is {dm_dir}.\n")
            with open(settings, "w", encoding="utf-8") as f:
                json.dump({"enabledPlugins": {"grill@x": False}, "hooks": {"Stop": []}}, f)
            folder = os.path.join(d, "Malus Fight")
            got = FD.build(folder, guide, head, ["## RULE ZERO", "| `cast"], r"J:\Malus DM", settings)
            self.assertEqual(got["missing"], [])
            with open(os.path.join(folder, "CLAUDE.md"), encoding="utf-8") as f:
                body = f.read()
            self.assertTrue(body.startswith("# The fight desk\nThe DM's folder is J:\\Malus DM."))
            self.assertIn("## RULE ZERO", body)
            self.assertIn("`cast {who}`", body)
            self.assertEqual(got["tokens"], FD.tokens(body))
            with open(os.path.join(folder, ".claude", "settings.json"), encoding="utf-8") as f:
                self.assertEqual(json.load(f), {"enabledPlugins": {"grill@x": False}})   # the DM's plugins off, no hooks
            got = FD.build(folder, guide, head, ["## RULE ZERO", "## Gone"], r"J:\Malus DM", settings)
            self.assertEqual(got["missing"], ["## Gone"])
            # what it leaves out, and the look-ups code will bring: one that is not in the kit counts as missing
            os.makedirs(os.path.join(d, "guide"))
            with open(os.path.join(d, "guide", "rare.md"), "w", encoding="utf-8") as f:
                f.write("When: rare.\n# Rare\n")
            got = FD.build(folder, guide, head, ["## Your voice"], r"J:\Malus DM", settings, leave_out=["- Grim"],
                           look_ups=["guide/rare.md", "guide/gone.md"])
            self.assertEqual(got["missing"], ["guide/gone.md"])
            with open(os.path.join(folder, "CLAUDE.md"), encoding="utf-8") as f:
                body = f.read()
            self.assertNotIn("Grim", body)
            self.assertNotIn("# Rare", body)


class Lines(unittest.TestCase):
    REPLY = ("Steel rasps from three scabbards.\n\n[fight brief]\nWhere and why: the hub yard, a debt.\n"
             "Each foe (token name): Thug 1, Thug 2: want the coin; run when one falls.\n[/fight brief]\n\n"
             "> Combat: start Thug")

    def test_the_brief_is_cut_out(self):
        text, brief = FD.take_brief(self.REPLY)
        self.assertEqual(text, "Steel rasps from three scabbards.\n\n> Combat: start Thug")
        self.assertTrue(brief.startswith("Where and why: the hub yard"))
        self.assertTrue(brief.endswith("run when one falls."))
        self.assertEqual(FD.take_brief("No brief here.\n> Combat: start"), ("No brief here.\n> Combat: start", None))
        text, brief = FD.take_brief("A.\n[Fight Brief]\nx\n[/fight brief]\nB.\n[fight brief]\ny\n[/fight brief]")
        self.assertEqual((text, brief), ("A.\n\nB.", "x\n\ny"))
        text, brief = FD.take_brief("A.\n[fight brief]\nnever closed")      # never shown, even unclosed
        self.assertEqual((text, brief), ("A.", "never closed"))

    def test_the_hand_back_line(self):
        self.assertEqual(FD.take_handback("> Fight: to the DM they offer to yield"), ("", "they offer to yield"))
        self.assertEqual(FD.take_handback("The thug drops his club.\n>  **Fight:** to the DM  parley\n"),
                         ("The thug drops his club.", "parley"))
        self.assertEqual(FD.take_handback("> Fight: to the DM"), ("", "no reason given"))
        self.assertEqual(FD.take_handback("> Combat: next\nThe fight goes on."), ("> Combat: next\nThe fight goes on.", None))
        # without the "> " (#74: the roll desk's Haiku left it off, 2026-11-25), with and without the bold
        self.assertEqual(FD.take_handback("Fight: to the DM they offer to yield"), ("", "they offer to yield"))
        self.assertEqual(FD.take_handback("The thug drops his club.\n**Fight:** to the DM parley"),
                         ("The thug drops his club.", "parley"))
        self.assertEqual(FD.take_handback("**Fight**: to the DM a stranger arrives"), ("", "a stranger arrives"))
        self.assertEqual(FD.take_handback("The fight: to the death."), ("The fight: to the death.", None))

    def test_the_desk_speaking_of_itself(self):
        self.assertEqual(FD.self_talk("Fight: handing this back"), "Fight:")
        self.assertEqual(FD.self_talk("> **Fight:** over"), "Fight:")
        self.assertEqual(FD.self_talk("The thug yields. I'll pass this to the DM."), "the DM")
        self.assertEqual(FD.self_talk("As the fight desk I stop here."), "fight desk")
        for fine in ("The thug swings at Miri. What do you do?", "The fight: to the death, he snarls.",
                     "> Combat: next", "A dmg roll", "The dmitri blade"):
            self.assertIsNone(FD.self_talk(fine), fine)

    def test_names(self):
        self.assertEqual(FD.start_names("x\n> Combat: start Thug, Bandit 2 and Mutant"), ["Thug", "Bandit 2", "Mutant"])
        self.assertEqual(FD.start_names("> **Combat:** start"), [])
        self.assertIsNone(FD.start_names("> Combat: next"))
        self.assertEqual(FD.order_names("Combat started, round 1. Initiative order: 1. Miri (Tutorial) (14), "
                                        "2. Bandit 1 (12), 3. Gundrik (9). It is Miri (Tutorial)'s turn."),
                         ["Miri (Tutorial)", "Bandit 1", "Gundrik"])
        self.assertEqual(FD.order_names("Combat started. Initiative order: Miri, Bandit."), ["Miri", "Bandit"])
        self.assertEqual(FD.order_names("Gundrik rolled Dodge: 23 against 40."), [])

    def test_a_fight_between_pcs(self):
        pcs = ["Miri (Tutorial)", "Gundrik (Tutorial)"]
        self.assertTrue(FD.pc_fight(["Miri", "Gundrik (Tutorial)"], pcs, ""))
        self.assertFalse(FD.pc_fight(["Miri", "Thug"], pcs, ""))
        self.assertFalse(FD.pc_fight([], pcs, ""))                       # "start" alone: the brief must say
        self.assertTrue(FD.pc_fight([], pcs, "Where and why: Miri turns on Gundrik, PC against PC."))
        self.assertTrue(FD.pc_fight(["Thug"], pcs, "A fight between the PCs, the thug only watches."))
        self.assertFalse(FD.pc_fight(["Miri"], [], ""))                  # nobody known: never guessed a PC


class Prompts(unittest.TestCase):
    def test_the_first_prompt(self):
        groups = [[{"role": "player", "text": "[As Miri] I draw.", "t": 1.0}, {"role": "dm", "text": "Steel.", "t": 2.0}]]
        p = FD.intro_prompt("Where and why: the yard.", groups, "[NPC cards, from the DM Helper.]\nOtto")
        for want in ("Where and why: the yard.", "I draw.", "DM (", "Steel.", "[NPC cards", "`status`"):
            self.assertIn(want, p)
        self.assertLess(p.index("[fight brief]"), p.index("I draw."))
        self.assertIn("already answered by the DM", p)      # not for the desk to answer again

    def test_the_sandbox_status_call_is_spelled_out(self):
        # #33's fourth run: the desk called status with scene: "sandbox" and read "Combat: none" mid-fight
        line = FD.command("claude", "tutorial")[-1]
        self.assertIn('args: {action: "status", space: "sandbox"}', line)
        self.assertIn('never scene: "sandbox"', line)

    def test_the_head_says_how_to_name_an_npcs_weapon(self):
        # #33's fourth run: "> Attack: Test Bandit on Gundrik, Knife" refused twice (the Core Human has Weapon, Ranged)
        with open(HEAD, encoding="utf-8") as f:
            head = f.read()
        self.assertIn("write `Weapon`", head)
        self.assertIn("leave the weapon out", head)

    def test_an_attack_line_is_never_sent_twice(self):
        # #33's fifth run: a background Gamemaster window ran each "> Attack:" a minute late (#52), and the desk
        # sent it again while the first still waited for the player's defence
        with open(GUIDE, encoding="utf-8") as f:
            text, _ = FD.cut(f.read(), FD.load_config(CONFIG)["sections"])
        self.assertIn("never send the same attack again before its result comes", text)

    def test_a_foe_at_0_wounds_has_fallen(self):
        # #33's fifth run: the last foe at 0 Wounds "due to yield (brief)" was handed back, not ended
        with open(HEAD, encoding="utf-8") as f:
            head = f.read()
        end = head[head.index("## The end"):]
        self.assertIn("A foe at 0 Wounds has fallen", end)
        self.assertIn("whatever the brief says it does when hurt", end)
        self.assertIn("A foe who yields on its feet is a hand-back", end)

    def test_a_pcs_attack_is_told_by_its_result(self):
        # #33's sixth run: "Gundrik's dagger comes up short and low, aimed at the robber's knife arm" for "I attack"
        with open(GUIDE, encoding="utf-8") as f:
            text, _ = FD.cut(f.read(), FD.load_config(CONFIG)["sections"])
        rule = " ".join(text[text.index("## RULE ZERO"):].split())
        self.assertIn("a PC's attack is told by what the dice gave and what the foe does", rule)
        self.assertIn("never by how the PC moves, aims or looks", rule)

    def test_status_wins_over_the_exchanges(self):
        # #33's sixth run: after a sandbox reset the next fight's desk saw the last fight's end and handed back
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        self.assertIn("where it differs from the exchanges", head)
        self.assertIn("status wins", head)

    def test_a_pc_out_of_the_fight_is_out_of_reach(self):
        # #33's seventh run: a fumble's Oops! "might hit" a hidden, offstage copy two yards away: handed back
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        self.assertIn("A PC who is not in the fight", head)
        self.assertIn("is never in reach of anything in it", head)

    def test_the_desk_never_tells_the_table_its_notes(self):
        # #33's seventh run: "> Sandbox reset: Gundrik is at 14 of 14 Wounds ..." went to the table
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        self.assertIn("Say nothing of status, a reset or the exchanges at the table", head)

    def test_a_fleeing_foe_leaves_the_chase_to_the_players(self):
        # #33's ninth run: "> Test Bandit flees with 3 of 12 Wounds. Nobody is following it, so the fight ends
        # here." decided for Gundrik that he does not chase (Rule Zero)
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        self.assertIn("Whether anyone follows is the players'", head)
        self.assertIn("never say that nobody follows", head)

    def test_the_dm_leaves_a_fleeing_foes_chase_to_the_players(self):
        # #50's first PC step (play-fight.mjs, the DM itself): "It flees the fight, and nobody is following", and
        # the fight ended with no word to the PC's player; the same slip as #33's ninth run
        # guide room #108 Build 2: the tracker's running lines moved to guide/fights/tracker.md, which the desk takes
        # whole under its Look-up parts (the DM has it on "Combat started")
        with open(GUIDE, encoding="utf-8") as f:
            text, _ = FD.cut(f.read(), FD.load_config(CONFIG)["sections"])
        start = text.index("## Combat: you run Foundry's combat tracker")
        self.assertIn("`guide/fights/tracker.md`", text[start:text.find("\n## ", start + 3)])
        combat = " ".join(text[text.index("When: a fight runs"):].split())
        self.assertIn("A foe who flees", combat)
        self.assertIn("Whether anyone follows is the players'", combat)
        self.assertIn("never say that nobody follows", combat)
        self.assertIn("procedures/pursuit.md", combat)

    def test_an_away_players_pc_joins_no_fight_by_itself(self):
        # #50's first PC step: "> Combat: start Test Bandit" put two away players' copies on the tracker, and the DM
        # asked one of them to act first; combat.js now leaves them out and names them
        with open(GUIDE, encoding="utf-8") as f:
            text, _ = FD.cut(f.read(), FD.load_config(CONFIG)["sections"])
        start = text.index("## Combat: you run Foundry's combat tracker")
        combat = " ".join(text[start:text.find("\n## ", start + 3)].split())
        self.assertNotIn("The PCs on the scene always join by themselves", combat)
        self.assertIn("The PCs on the scene who are in the game join by themselves", combat)
        self.assertIn("a PC whose player is away stays out", combat)

    def test_an_unloaded_gun_reloads_instead(self):
        # #50's PC step: an NPC's unloaded Core Pistol from "> Attack:" threw in WFRP4e itself; the engine now spends
        # the Action reloading, and NPCs come into a fight loaded
        with open(GUIDE, encoding="utf-8") as f:
            text, _ = FD.cut(f.read(), FD.load_config(CONFIG)["sections"])
        rules = " ".join(text[text.index("## Rules: how we resolve things"):].split())
        self.assertIn("NPCs come into a fight with their pistols and crossbows loaded", rules)
        self.assertIn("its Action goes on reloading it", rules)

    def test_an_oops_is_the_dms_to_play(self):
        # #50's first PC step: an Oops! of 91 had the Bandit hit itself; the engine only rolls Oops!, so the DM put
        # Stunned on, toggle-token-condition answered "still missing" though it was on, the turn took 6 requests,
        # and the table heard "a known quirk I'm noting for the test log"
        with open(GUIDE, encoding="utf-8") as f:
            guide = f.read()
        c = FD.load_config(CONFIG)
        guide = " ".join(FD.cut(guide, c["sections"], leave_out=c["leave_out"])[0].split())   # the desk's own text, parts too (#108)
        self.assertIn("except an Oops!, which you play", guide)
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        self.assertIn('answers "still missing", the Condition is on: carry on, no second try', head)
        with open(os.path.join(os.path.dirname(HERE), "guide", "tools", "failed-change.md"), encoding="utf-8") as f:
            part = " ".join(f.read().split())                 # its look-up says the rest, with the change that failed (#130)
        self.assertIn("that answer means it is on", part)
        self.assertIn("no read, no second try", part)
        self.assertIn("say nothing of it at the table", part)

    def test_the_head_says_when_to_say_nothing(self):
        # #130's PC step: told that an old attack still waited for its result, the desk read that out to the table
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        self.assertIn("is no beat: answer `> (quiet)` alone, and nothing is shown", head)
        self.assertIn("Never tell the table that something is open, waiting or with the tracker", head)

    def test_the_desk_never_talks_about_itself_at_the_table(self):
        # #33's ninth run: the desk's first reply opened "Its turn, so I'll make the attack."
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        self.assertIn("nothing of yourself or what you are about to do", head)

    def test_the_desk_reads_nothing_at_the_start(self):
        # #33's eighth run: the desk read digests\foundry-auto-modifiers.md in its first turn, and its start
        # came to 31607 tokens (27637 to 28684 without it); the digest is for a test it is unsure of
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        self.assertIn("Read nothing at the start", head)
        self.assertIn("only when a test needs a modifier you are unsure of", head)

    def test_a_test_order_that_started_the_fight_is_done(self):
        # #33's second PC step: the desk handed back at once the sandbox test order the DM had already answered
        line = FD.command("claude", "tutorial")[-1]
        self.assertIn("during your fight", line)
        self.assertIn("already done", line)

    def test_the_report_and_the_blocks_for_the_dm(self):
        r = FD.report_prompt("ended")
        for want in ("nothing you write now is shown", "## Who is hurt, dead, fled or taken", "## Where everyone stands",
                     "## The last beat and the question left hanging"):
            self.assertIn(want, r)
        self.assertIn("they want terms", FD.report_prompt("handback", "they want terms"))
        groups = [[{"role": "dm", "text": "The last thug runs.", "t": 2.0}]]
        b = FD.back_block("ended", "## Who is hurt\nUdo, 3 Wounds.", groups, r"panel\logs\fight-tutorial-x.md")
        for want in ("fight desk", "Udo, 3 Wounds.", "The last thug runs.", r"panel\logs\fight-tutorial-x.md", "over"):
            self.assertIn(want, b)
        b = FD.back_block("handback", "## Where everyone stands\nby the well", groups, "x.md", "they yield")
        self.assertIn("they yield", b)
        self.assertIn("still on", b)
        self.assertIn("unanswered", b)
        f = FD.failed_block("the fight desk took longer than 360 s", groups, "x.md")
        for want in ("took longer than 360 s", "The last thug runs.", "x.md", "status", "still on"):
            self.assertIn(want, f)

    def test_the_command_line(self):
        cmd = FD.command("claude", "tutorial")
        self.assertEqual(cmd[cmd.index("--model") + 1], "claude-haiku-5-5")
        self.assertEqual(cmd[cmd.index("--allowedTools") + 1], "mcp__foundry-mcp,Read")
        self.assertEqual(cmd[cmd.index("--tools") + 1], "Read")                 # no Edit, Write, Bash, Grep
        self.assertNotIn("--resume", cmd)
        # its own instructions in place of Claude Code's for a programmer (#130); CLAUDE.md in its folder still loads
        self.assertNotIn("--append-system-prompt", cmd)
        self.assertEqual(cmd[-2], "--system-prompt")                             # the system line stays last
        self.assertIn("space: \"sandbox\"", cmd[-1])
        self.assertIn("follow CLAUDE.md in your folder", " ".join(cmd[-1].split()))
        self.assertNotIn("sandbox", FD.command("claude", "campaign")[-1])
        self.assertIn("RULE ZERO", FD.command("claude", "campaign")[-1])
        self.assertNotIn("--disallowedTools", cmd)

    def test_the_desk_is_shown_only_its_own_tools(self):
        """By a fixed list, not by the names in its guide: a tool named there once put its description in every fight."""
        offered = ["Bash", "Read", "mcp__foundry-mcp__execute-macro", "mcp__foundry-mcp__move-token",
                   "mcp__foundry-mcp__toggle-token-condition", "mcp__foundry-mcp__search-compendium", "mcp__suno__make-song"]
        deny = FD.denied_tools(offered)
        self.assertEqual(deny, ["mcp__foundry-mcp__move-token", "mcp__foundry-mcp__search-compendium",
                                "mcp__suno__make-song"])                         # built-ins are --tools' (Read only)
        cmd = FD.command("claude", "tutorial", deny=deny)
        self.assertEqual(cmd[cmd.index("--disallowedTools") + 1], ",".join(deny))
        self.assertEqual(cmd[-2], "--system-prompt")
        self.assertEqual(FD.denied_tools(None), [])

    def test_the_head_names_the_desks_tools_and_what_to_do_without_the_others(self):
        with open(HEAD, encoding="utf-8") as f:
            head = " ".join(f.read().split())
        for t in FD.OWN_TOOLS:
            self.assertIn(f"`{t}", head)
        self.assertIn("A tool the guide names that you do not have is the DM's", head)
        self.assertIn("[Look-up, brought by code", head)
        self.assertIn("never a PC's", head)                      # a token moves by its line (the long bullet left out)
        self.assertIn("`cast` with `from:` a way in or a door", head)
        self.assertIn("a `guide\\...` part the guide says to read first", head)


class Log(unittest.TestCase):
    def test_the_whole_fight_word_for_word(self):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "fight-tutorial-x.md")
            hist = [{"role": "roll", "text": "Combat started.", "t": time.time()},
                    {"role": "dm", "text": "The thug swings.", "t": time.time()},
                    {"role": "note", "text": "The DM sent Miri a private note.", "t": time.time(), "secret": True}]
            calls = [("Read", {"file_path": "C:\\x\\npcs\\udo.md"}), ("mcp__foundry-mcp__execute-macro", {"args": "y" * 900})]
            FD.write_log(path, "tutorial", "Where and why: the yard.", hist, "ended", report="## Who is hurt\nnobody",
                         calls=calls)
            with open(path, encoding="utf-8") as f:
                body = f.read()
            for want in ("Where and why: the yard.", "Combat started.", "The thug swings.", "## Who is hurt\nnobody", "ended",
                         "## The desk's tool calls", '- Read {"file_path": "C:\\\\x\\\\npcs\\\\udo.md"}'):
                self.assertIn(want, body)
            self.assertNotIn("y" * 600, body)           # a long input is cut


# ---------------------------------------------------------------- the bridge, with faked Claude Code processes
import queue  # noqa: E402
import threading  # noqa: E402

import bridge as B  # noqa: E402
import npc_cards as N  # noqa: E402
import refresh as RF  # noqa: E402
import tone as TN  # noqa: E402


def usage(ctx, out=50):
    return {"input_tokens": 3, "cache_read_input_tokens": ctx - 1003 - out, "cache_creation_input_tokens": 1000,
            "output_tokens": out}


def said(proc, text, ctx=20_000):
    proc.n += 1
    return {"type": "assistant", "session_id": proc.sid, "parent_tool_use_id": None,
            "message": {"id": f"m-{proc.pid}-{proc.n}", "model": proc.model,
                        "content": [{"type": "text", "text": text}], "usage": usage(ctx)}}


def tool(proc, name="mcp__foundry-mcp__execute-macro"):
    proc.n += 1
    return {"type": "assistant", "session_id": proc.sid, "parent_tool_use_id": None,
            "message": {"id": f"m-{proc.pid}-{proc.n}", "model": proc.model,
                        "content": [{"type": "tool_use", "id": f"t-{proc.n}", "name": name,
                                     "input": {"macroId": "DM Helper", "args": {"action": "status"}}}],
                        "usage": usage(20_000)}}


def result(proc, error=False, text="done"):
    return {"type": "result", "session_id": proc.sid, "is_error": error, "result": text, "num_turns": 1,
            "usage": usage(1000)}


class Proc:
    """A Claude Code process: the DM's (Sonnet) or the fight desk's (Haiku). Each prompt gets what the test's script says."""
    def __init__(self, test, pid, cmd, cwd):
        self.test, self.pid, self.cmd, self.cwd = test, pid, cmd, cwd
        self.model = cmd[cmd.index("--model") + 1]
        self.desk = self.model == FD.MODEL
        self.sid = f"{'desk' if self.desk else 'dm'}-{pid}"
        self.q, self.alive, self.prompts, self.n = queue.Queue(), True, [], 0
        self.stdin = self
        self.stdout = iter(self.q.get, None)

    def write(self, line):
        prompt = json.loads(line)["message"]["content"]
        self.prompts.append(prompt)
        threading.Thread(target=self._answer, args=(prompt,), daemon=True).start()

    def _answer(self, prompt):
        for ev in (self.test.desk_script if self.desk else self.test.dm_script)(self, prompt):
            if ev == "die":
                self.end()
            elif isinstance(ev, (int, float)):
                time.sleep(ev)
            elif self.alive:
                self.q.put(json.dumps(ev) + "\n")

    def flush(self):
        pass

    def poll(self):
        return None if self.alive else 0

    def wait(self):
        return 0

    def end(self):
        if self.alive:
            self.alive = False
            self.q.put(None)


_TMP = tempfile.TemporaryDirectory()
_SAVED = {}
PATHS = ("LOG", "LOGDIR", "USAGE_LOG", "REFRESH_CONFIG", "WATCH_CONFIG", "LOCAL_CONFIG", "ALERT_LOG", "PROMPT_LOG",
         "SCREEN_LOG", "WHISPER_FILE", "HANDOVER_DIR", "SANDBOX_DIR", "FIGHT_CONFIG", "FIGHT_FOLDER", "HAND_LOG", "GATE_LOG")
BRIEF = ("[fight brief]\nWhere and why: the hub yard, Udo's debt.\nEach foe (token name): Thug 1: wants the coin; runs when "
         "hurt.\nSays if asked: Udo sent him. / Never gives away: who pays Udo.\nStakes and what could change the story: "
         "the debt.\nTerrain that matters: the well.\nWarnings already given, risks already named: told it can kill.\n"
         "[/fight brief]")
STARTED = "Combat started, round 1. Initiative order: 1. Thug 1 (14), 2. Miri (Tutorial) (9). It is Thug 1's turn."
REPORT = "## Who is hurt, dead, fled or taken\nThug 1 fled, 4 Wounds down.\n## Where everyone stands\nMiri by the well."


def setUpModule():
    for name in PATHS + ("STATE_FILES", "NPCS", "NPCS_SANDBOX", "SCRIBE", "ENGINE", "HAND", "GATE"):
        _SAVED[name] = getattr(B, name)
    for name in PATHS:
        setattr(B, name, os.path.join(_TMP.name, os.path.basename(getattr(B, name))))
    B.STATE_FILES = {"campaign": os.path.join(_TMP.name, "state.json"), "tutorial": os.path.join(_TMP.name, "state-t.json")}
    B.SCRIBE = B.ENGINE = B.HAND = B.GATE = None
    _SAVED["Popen"], _SAVED["run"] = B.subprocess.Popen, B.subprocess.run
    _SAVED["_worker"] = B.DM._worker
    _SAVED["TURN_SECONDS"], _SAVED["REPORT_SECONDS"] = FD.TURN_SECONDS, FD.REPORT_SECONDS
    _SAVED["HAND_STATE"] = dict(B.HAND_STATE)


def tearDownModule():
    for name, value in _SAVED.items():
        if name in ("Popen", "run"):
            setattr(B.subprocess, name, value)
        elif name == "_worker":
            B.DM._worker = value
        elif name in ("TURN_SECONDS", "REPORT_SECONDS"):
            setattr(FD, name, value)
        elif name == "HAND_STATE":
            B.HAND_STATE.clear()
            B.HAND_STATE.update(value)
        else:
            setattr(B, name, value)
    _TMP.cleanup()


class DeskCase(unittest.TestCase):
    MODE = "tutorial"

    def setUp(self):
        for name in ("LOGDIR", "HANDOVER_DIR", "SANDBOX_DIR"):
            os.makedirs(getattr(B, name), exist_ok=True)
        for f in list(B.STATE_FILES.values()) + [B.USAGE_LOG]:
            if os.path.exists(f):
                os.remove(f)
        for n in os.listdir(B.LOGDIR):
            if n.startswith("fight-"):
                os.remove(os.path.join(B.LOGDIR, n))
        self.set_config(tutorial="haiku")
        B.FIGHT_HOLD.clear()
        self.npcs = os.path.join(_TMP.name, "npcs")
        os.makedirs(self.npcs, exist_ok=True)
        with open(os.path.join(self.npcs, "udo-brenner.md"), "w", encoding="utf-8") as f:
            f.write("---\nname: Udo Brenner\naliases: [Udo]\nplace: hub inn\nmet: true\n---\n## Wants\nHis coin.\n")
        B.NPCS = B.NPCS_SANDBOX = N.Recall(self.npcs)
        B.TABLE.update(seen=time.time(), paused=False, scene="Hub", mode=None, combat=False)
        B.TABLEWATCH = RF.TableWatch()
        B.HAND_STATE.clear()
        B.HAND_STATE[self.MODE] = {"t": time.time(), "users": [{"id": "u1", "name": "Sable", "pc": "Miri (Tutorial)"},
                                                              {"id": "u2", "name": "Dustin", "pc": "Gundrik (Tutorial)"}]}
        self.procs, self.cwds = [], []
        self.desk_answers = []          # what the desk answers, in order (each a list of events, or a callable)
        self.dm_brief = True
        self.dm_slow = 0                # seconds the DM takes over a failed fight's prompt
        self.report_fails = False
        self.kill_lag = 0               # seconds before a killed process stops writing (what it had buffered)
        self.offered = None             # the tool names the DM's process says it has (its init event)

        def popen(cmd, **kw):
            kw.get("stderr") and kw["stderr"].close()
            p = Proc(self, 7000 + len(self.procs), cmd, kw.get("cwd"))
            self.procs.append(p)
            return p

        def run(cmd, **kw):
            pid = int(cmd[-1])
            for p in self.procs:
                if p.pid == pid:
                    threading.Timer(self.kill_lag, p.end).start() if self.kill_lag else p.end()
        B.subprocess.Popen, B.subprocess.run = popen, run
        self.d = B.DM(self.MODE)
        self.d._render_beats = lambda clip, beats: None
        self.d.state.update(session_id="dm-sess", last_used=time.time() - 60,
                            history=[{"role": "player", "text": "[As Miri (Tutorial), played by Sable] I ask Udo for my coin.",
                                      "t": time.time() - 120},
                                     {"role": "dm", "text": "{Udo} \"Coin? Ask my friend.\" A thug steps up.", "t": time.time() - 110}],
                            ctx=40_000, ctx_base=30_000)
        self.d._save()

    def tearDown(self):
        for p in self.procs:
            p.end()

    def set_config(self, **kw):
        c = {"campaign": "sonnet", "tutorial": "haiku", "sections": FD.SECTIONS}
        c.update(kw)
        with open(B.FIGHT_CONFIG, "w", encoding="utf-8") as f:
            json.dump(c, f)

    # ----- the scripts
    def dm_script(self, proc, prompt):
        init = [{"type": "system", "subtype": "init", "session_id": proc.sid, "tools": self.offered}] if self.offered else []
        return init + self._dm_answer(proc, prompt)

    def _dm_answer(self, proc, prompt):
        if self.dm_slow and "The fight desk failed" in prompt:
            return [self.dm_slow, said(proc, f"The DM answers: {prompt[-60:]}", 42_000), result(proc)]
        if prompt.rstrip().endswith("I draw my knife."):
            text = "Steel rasps from the thug's belt.\n\n" + (BRIEF + "\n\n" if self.dm_brief else "") + "> Combat: start Thug"
            return [said(proc, text, 41_000), result(proc)]
        return [said(proc, f"The DM answers: {prompt[-60:]}", 42_000), result(proc)]

    def desk_script(self, proc, prompt):
        if "[Fight report." in prompt:
            if self.report_fails:
                return [result(proc, error=True, text="overloaded")]
            return [said(proc, REPORT, 25_000), result(proc)]
        step = self.desk_answers.pop(0) if self.desk_answers else "The thug circles. What do you do, Miri?"
        if callable(step):
            return step(proc, prompt)
        if isinstance(step, str):
            return [said(proc, step, 21_000), result(proc)]
        return step

    # ----- driving it
    def wait(self, pred, what, seconds=5):
        for _ in range(int(seconds / 0.02)):
            if pred():
                return
            time.sleep(0.02)
        self.fail(f"timed out waiting: {what}")

    def idle(self):
        self.wait(lambda: not self.d.busy and self.d.inbox.empty(), "the turn to end")
        time.sleep(0.05)
        self.wait(lambda: not self.d.busy and self.d.inbox.empty(), "the turn to end")

    def say(self, text, kind="player"):
        self.d.say(text, kind)
        self.idle()

    def desks(self):
        return [p for p in self.procs if p.desk]

    def dms(self):
        return [p for p in self.procs if not p.desk]

    def dm_texts(self):
        return [e["text"] for e in self.d.state["history"] if e["role"] == "dm"]

    def open_fight(self):
        self.say("[As Miri (Tutorial), played by Sable] I draw my knife.")
        self.say(STARTED, "roll")

    def usage_kinds(self):
        if not os.path.exists(B.USAGE_LOG):
            return []
        with open(B.USAGE_LOG, encoding="utf-8") as f:
            return [json.loads(l)["kind"] for l in f if l.strip()]

    def assert_failed_back(self, why, line):
        self.assertIsNone(self.d.desk)
        prompt = self.dms()[0].prompts[-1]
        for want in (f"The fight desk failed ({why}", "still on", "status", "Combat started", "The thug swings.", line):
            self.assertIn(want, prompt)
        self.assertNotIn("[Fight report.", "".join(self.desks()[0].prompts))     # no report after a failure
        self.assertTrue(self.dm_texts()[-1].startswith("The DM answers:"))
        self.assertFalse(any(e["role"] == "error" for e in self.d.state["history"]))
        notes = [e["text"] for e in self.d.state["history"] if e["role"] == "note"]
        self.assertTrue(any("the desk failed" in n for n in notes))
        self.assertTrue(all(e.get("secret") for e in self.d.state["history"] if e["role"] == "note"))



class Desk(DeskCase):
    def test_a_brief_starts_the_desk_and_is_never_shown(self):
        self.say("[As Miri (Tutorial), played by Sable] I draw my knife.")
        self.assertTrue(self.dm_texts()[-1].startswith("Steel rasps"))
        self.assertNotIn("fight brief", self.dm_texts()[-1])
        self.assertNotIn("Udo sent him", json.dumps(self.d.state["history"]))
        self.assertIn("> Combat: start Thug", self.dm_texts()[-1])
        self.assertTrue(self.d.desk_status()["pending"])
        self.say(STARTED, "roll")
        self.assertEqual(len(self.desks()), 1)
        desk = self.desks()[0]
        self.assertEqual(desk.cwd, B.FIGHT_FOLDER)
        self.assertEqual(desk.cmd[desk.cmd.index("--allowedTools") + 1], "mcp__foundry-mcp,Read")
        first = desk.prompts[0]
        for want in ("[Clock", "[Fight desk: a fight starts", "Where and why: the hub yard", "Never gives away: who pays Udo.",
                     "I ask Udo for my coin.", "I draw my knife.", "Steel rasps", "[NPC cards", "Udo Brenner", "Combat started"):
            self.assertIn(want, first)
        self.assertLess(first.index("[Clock"), first.index("[Fight desk"))
        self.assertEqual(first.count("Combat started"), 1)       # the message itself, not again in the exchanges
        self.assertEqual(len(self.dms()[0].prompts), 1)          # the DM was not asked
        self.assertEqual(self.dm_texts()[-1], "The thug circles. What do you do, Miri?")
        with open(os.path.join(B.FIGHT_FOLDER, "CLAUDE.md"), encoding="utf-8") as f:
            guide = f.read()
        self.assertTrue(guide.startswith("# You are the fight desk"))
        self.assertIn("## Combat: you run Foundry's combat tracker", guide)
        self.assertNotIn("## The campaign spine", guide)

    def test_no_brief_keeps_the_dm(self):
        self.dm_brief = False
        self.open_fight()
        self.assertEqual(self.desks(), [])
        self.assertIn("Combat started", self.dms()[0].prompts[-1])

    def test_the_switch_off_keeps_the_dm(self):
        self.set_config(tutorial="sonnet")
        self.open_fight()
        self.assertEqual(self.desks(), [])
        self.assertNotIn("fight brief", self.dm_texts()[1])      # cut all the same
        self.assertIn("Combat started", self.dms()[0].prompts[-1])

    def test_the_pc_tests_own_switch(self):
        self.assertTrue(B.fight_hold(self.MODE, "sonnet", 60)["held"])
        self.assertEqual(self.d.desk_setting(), "sonnet")
        self.open_fight()
        self.assertEqual(self.desks(), [])
        self.assertFalse(B.fight_hold(self.MODE, "sonnet", 0)["held"])
        self.assertEqual(self.d.desk_setting(), "haiku")
        self.assertFalse(B.fight_hold(self.MODE, "opus", 60)["ok"])
        self.assertFalse(B.fight_hold("campaign", "haiku", 60)["ok"])    # never the campaign onto the desk by a call
        self.assertFalse(B.fight_hold(self.MODE, "haiku", 60)["ok"])

    def test_a_fight_between_pcs_keeps_the_dm(self):
        self.say("[As Miri (Tutorial), played by Sable] I draw my knife.")
        self.d.desk_pending = None
        self.d._desk_offer("> Combat: start Gundrik", "Where and why: the yard.")   # every name a PC
        self.assertIsNone(self.d.desk_pending)
        self.d._desk_offer("> Combat: start Thug", "Miri turns on Gundrik: PC against PC.")
        self.assertIsNone(self.d.desk_pending)
        self.d._desk_offer("> Combat: start", "Where and why: the yard.")
        self.assertIsNotNone(self.d.desk_pending)                 # "start" alone, the order decides
        self.say("Combat started, round 1. Initiative order: 1. Gundrik (Tutorial) (12), 2. Miri (Tutorial) (9). "
                 "It is Gundrik (Tutorial)'s turn.", "roll")
        self.assertEqual(self.desks(), [])
        self.assertIn("Combat started", self.dms()[0].prompts[-1])

    def test_a_missing_heading_keeps_the_dm_and_says_so(self):
        self.set_config(sections=FD.SECTIONS + ["## The Old Combat Rules"])
        self.open_fight()
        self.assertEqual(self.desks(), [])
        self.assertEqual(B.FIGHT_CHECK["missing"], ["## The Old Combat Rules"])
        self.assertEqual(self.d.desk_status()["check"]["missing"], ["## The Old Combat Rules"])
        with open(B.LOG, encoding="utf-8") as f:
            self.assertIn("FIGHT DESK OFF", f.read())

    def test_routing_during_the_fight_and_back_after(self):
        twice = lambda proc: (lambda t: [t, t])(tool(proc))      # the same block twice: one call
        self.desk_answers = [lambda proc, prompt: [*twice(proc), said(proc, "The thug swings at Miri.\n> Attack: Thug 1 on "
                                                                      "Miri (Tutorial)", 21_000), result(proc)],
                             "Miri's knife bites.\n> Combat: next",
                             "The thug staggers. What do you do, Miri?",
                             "[whisper Miri (Tutorial)]\nHe is off balance: you could.\n[/whisper]",
                             "The thug bolts for the gate.\n> Combat: remove Thug 1\n> Combat: end"]
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I dodge.")
        self.say("[Fight, from the DM Helper.] Miri hit Thug 1: 4 damage.", "roll")
        self.d.say("psst, can I trip him?", "whisper", who="Sable", pc="Miri (Tutorial)", in_log=True, user_id="u1")
        self.idle()
        self.say("[As Miri (Tutorial), played by Sable] I trip him.")
        desk = self.desks()[0]
        self.assertEqual(len(desk.prompts), 6)                    # five messages and the report
        self.assertIn("I dodge.", desk.prompts[1])
        self.assertIn("[Roll made in Foundry] [Fight, from the DM Helper.]", desk.prompts[2])
        self.assertIn("psst, can I trip him?", desk.prompts[3])
        self.assertIn("I trip him.", desk.prompts[4])
        self.assertIn("[Fight report.", desk.prompts[5])
        self.assertNotIn("He is off balance", self.dm_texts())    # the desk's whisper went to Miri alone
        self.assertEqual(len(self.dms()[0].prompts), 1)           # the DM saw none of it
        self.assertFalse(desk.alive)                              # the desk's process ended with its fight
        self.assertIsNone(self.d.desk)
        self.assertNotIn(REPORT, json.dumps(self.d.state["history"]))   # the report is never shown
        self.say("[As Miri (Tutorial), played by Sable] I wipe my knife and look at Udo.")
        back = self.dms()[0].prompts[-1]
        for want in ("[The fight desk's report.", "it is over", "Thug 1 fled, 4 Wounds down.", "Miri by the well.",
                     "The thug bolts for the gate.", "I dodge.", "fight-tutorial-", "I wipe my knife"):
            self.assertIn(want, back)
        self.assertLess(back.index("[The fight desk's report."), back.index("I wipe my knife"))
        self.assertEqual(len(self.desks()), 1)                    # never resumed, nothing new started
        log = [n for n in os.listdir(B.LOGDIR) if n.startswith("fight-tutorial-")]
        self.assertEqual(len(log), 1)
        with open(os.path.join(B.LOGDIR, log[0]), encoding="utf-8") as f:
            body = f.read()
        for want in ("Udo sent him", "Combat started", "I dodge.", "The thug bolts", "Thug 1 fled", "the fight ended",
                     "## The desk's tool calls", 'mcp__foundry-mcp__execute-macro {"macroId": "DM Helper"'):
            self.assertIn(want, body)          # (it keeps no transcript: the PC test reads its calls here)
        self.assertEqual(body.count("- mcp__foundry-mcp__execute-macro"), 1)
        kinds = self.usage_kinds()
        self.assertIn("fight:roll", kinds)
        self.assertIn("fight:player", kinds)
        self.assertIn("fight:raw", kinds)
        self.assertIn("fight:report", kinds)
        self.assertEqual(kinds.count("fight"), 1)
        self.assertEqual(self.d.state["ctx"], 42_000)             # the desk's turns never changed the DM's size

    def test_a_fight_log_on_another_drive_than_the_kit_still_reaches_the_dm(self):
        with mock.patch.object(os.path, "relpath", side_effect=ValueError("path is on mount 'J:', start on mount 'C:'")):
            self.test_routing_during_the_fight_and_back_after()

    def test_a_hand_back(self):
        self.desk_answers = ["The thug swings.\n> Attack: Thug 1 on Miri (Tutorial)",
                             "> Fight: to the DM they offer to yield"]
        self.open_fight()
        before = len(self.dm_texts())
        self.say("[As Miri (Tutorial), played by Sable] We yield, what do you want?")
        texts = self.dm_texts()
        self.assertEqual(len(texts), before + 1)                  # one answer, the DM's
        self.assertTrue(texts[-1].startswith("The DM answers:"))
        self.assertNotIn("Fight: to the DM", json.dumps(self.d.state["history"]))
        self.assertNotIn("yield", " ".join(texts[:-1]))
        prompt = self.dms()[0].prompts[-1]
        for want in ("handed the fight back to you: they offer to yield", "still on", "unanswered", "Thug 1 fled",
                     "We yield, what do you want?"):
            self.assertIn(want, prompt)
        self.assertEqual(prompt.count("We yield, what do you want?"), 1)
        self.assertIsNone(self.d.desk)
        self.say("[As Miri (Tutorial), played by Sable] I lower my knife.")
        self.assertEqual(len(self.desks()[0].prompts), 3)         # the start, the yield, the report; then the DM's
        self.assertIn("I lower my knife.", self.dms()[0].prompts[-1])

    def test_a_hand_back_after_a_tool_call_shows_nothing(self):
        self.desk_answers = [lambda proc, prompt: [tool(proc), said(proc, "> Fight: to the DM a stranger arrives"),
                                                   result(proc)]]
        self.open_fight()
        self.assertNotIn("stranger arrives", json.dumps([e for e in self.d.state["history"] if e["role"] != "note"]))
        self.assertTrue(self.dm_texts()[-1].startswith("The DM answers:"))

    def test_a_hand_back_without_its_marker_shows_nothing(self):
        self.desk_answers = ["The thug swings.\n> Attack: Thug 1 on Miri (Tutorial)",
                             "Fight: to the DM they offer to yield"]          # no "> " (#74)
        self.open_fight()
        before = len(self.dm_texts())
        self.say("[As Miri (Tutorial), played by Sable] We yield, what do you want?")
        texts = self.dm_texts()
        self.assertEqual(len(texts), before + 1)
        self.assertTrue(texts[-1].startswith("The DM answers:"))
        self.assertNotIn("to the DM", json.dumps(self.d.state["history"]))
        self.assertIn("handed the fight back to you: they offer to yield", self.dms()[0].prompts[-1])

    def test_a_telling_that_speaks_of_the_dm_goes_back(self):
        self.desk_answers = ["The thug swings.\n> Attack: Thug 1 on Miri (Tutorial)",
                             lambda proc, prompt: [said(proc, "He lowers his club. I'll leave this one to the DM."),
                                                   tool(proc), result(proc)]]
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] What do you want?")
        self.assertNotIn("leave this one", json.dumps([e for e in self.d.state["history"] if e["role"] != "note"]))
        self.assertTrue(self.dm_texts()[-1].startswith("The DM answers:"))
        self.assertIn('its telling spoke of itself ("the DM")', self.dms()[0].prompts[-1])
        self.assertIsNone(self.d.desk)

    def test_an_error_hands_back_with_the_fight_so_far(self):
        self.desk_answers = ["The thug swings.", lambda proc, prompt: [result(proc, error=True, text="overloaded")]]
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I stab him.")
        self.assert_failed_back("its turn ended in an error", "I stab him.")

    def test_a_timeout_hands_back(self):
        FD.TURN_SECONDS = 0.3
        self.desk_answers = ["The thug swings.", lambda proc, prompt: [2.0, said(proc, "Too late."), result(proc)]]
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I stab him.")
        FD.TURN_SECONDS = _SAVED["TURN_SECONDS"]
        self.assert_failed_back("it took longer than 0.3 s", "I stab him.")
        time.sleep(2.0)
        self.assertNotIn("Too late.", self.dm_texts())             # a late answer is never shown

    def test_a_dying_process_hands_back(self):
        self.desk_answers = ["The thug swings.", ["die"]]
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I stab him.")
        self.assert_failed_back("its process stopped", "I stab him.")

    def test_a_killed_desk_hands_back_with_no_message_lost(self):
        self.desk_answers = ["The thug swings."]
        self.open_fight()
        self.d._desk_kill(self.d.desk)                            # POST /fight {kill: true}
        self.say("[As Miri (Tutorial), played by Sable] I stab him.")
        self.assert_failed_back("its process stopped", "I stab him.")

    def test_the_90k_line_and_the_100k_hand_back(self):
        self.desk_answers = [lambda proc, prompt: [said(proc, "The thug swings.", 95_000), result(proc)],
                             lambda proc, prompt: [said(proc, "The thug swings again.", 99_000), result(proc)],
                             lambda proc, prompt: [said(proc, "Miri's knife bites.", 101_000), result(proc)]]
        self.open_fight()
        notes = [e for e in self.d.state["history"] if e["role"] == "note"]
        self.assertEqual(len(notes), 1)
        self.assertIn("95K", notes[0]["text"])
        self.assertTrue(notes[0]["secret"])
        self.say("[As Miri (Tutorial), played by Sable] I dodge.")
        self.assertEqual(len([e for e in self.d.state["history"] if e["role"] == "note"]), 1)   # once
        self.assertIsNotNone(self.d.desk)
        self.say("[As Miri (Tutorial), played by Sable] I stab him.")
        self.assertTrue(self.dm_texts()[-1].startswith("Miri's knife bites."))   # the desk's answer stands
        self.assertIsNone(self.d.desk)
        self.say("[As Miri (Tutorial), played by Sable] I stab him again.")
        prompt = self.dms()[0].prompts[-1]
        self.assertIn("passed 100K", prompt)
        self.assertIn("Miri's knife bites.", prompt)
        self.assertEqual(len(self.desks()[0].prompts), 3)

    def test_alerts_and_nudges_wait_for_the_dm(self):
        self.open_fight()
        now = time.time()
        self.d.sched.add(["Thug 1 stepped into the cellar."], now - 60, busy=False)
        c = dict(B.cfg(), alerts_on=True, min_gap_seconds=0, bundle_seconds=0, quiet_minutes=0.01)
        self.d.sched.last_activity = self.d.sched.last_reply_end = now - 3600
        self.d.tick(now, c)
        self.assertTrue(self.d.inbox.empty())                     # no alert or nudge turn during the desk's fight
        self.say("[As Miri (Tutorial), played by Sable] I dodge.")
        self.assertNotIn("stepped into the cellar", self.desks()[0].prompts[-1])
        self.assertTrue(self.d.sched.pending)                     # still held for the DM

    def test_a_silent_fight_goes_to_the_desk(self):
        self.open_fight()
        mode, now = self.d.mode, time.time()
        B.HAND_STATE[mode] = {"t": now, "users": [], "tokens": [],
                              "fight": {"round": 1, "turn": "Miri", "pc": True, "next": "Thug", "nextPC": False}}
        self.addCleanup(B.HAND_STATE.pop, mode, None)
        c = dict(B.cfg(), alerts_on=True, min_gap_seconds=0, quiet_minutes=5)
        self.d.sched.activity(now - 301)
        self.d.sched.last_reply_end = now - 301
        self.d.sched.add(["Thug 1 is down to 0 Wounds."], now - 100, busy=False)     # held for the DM, and holds no nudge back
        n = len(self.desks()[0].prompts)
        with mock.patch.dict(B.TABLE, {"seen": now, "mode": None, "paused": False}):
            self.d.tick(now, c)
            self.d.tick(now + 1, c)
        end = time.time() + 5
        while len(self.desks()[0].prompts) == n and time.time() < end:
            time.sleep(0.01)
        self.assertEqual(len(self.desks()[0].prompts), n + 1, "one nudge a silence")
        self.assertIn("The fight has stood on Miri's turn for 5 minutes", self.desks()[0].prompts[-1])

    def test_a_new_session_drops_the_desk(self):
        self.open_fight()
        desk = self.desks()[0]
        self.d.new_session()
        self.assertIsNone(self.d.desk)
        self.assertFalse(desk.alive)
        self.assertEqual(self.d.prefix, [])

    def test_the_desk_is_shown_only_its_own_tools_from_the_dms_list(self):
        self.offered = ["Bash", "Read", "mcp__foundry-mcp__execute-macro", "mcp__foundry-mcp__move-token",
                        "mcp__foundry-mcp__get-world-info", "mcp__suno__make-song"]
        self.open_fight()
        cmd = self.desks()[0].cmd
        deny = cmd[cmd.index("--disallowedTools") + 1].split(",")
        self.assertEqual(deny, ["mcp__foundry-mcp__get-world-info", "mcp__foundry-mcp__move-token", "mcp__suno__make-song"])
        self.assertEqual(self.d.desk_status()["desk"]["hidden_tools"], 3)

    def test_with_no_list_from_the_dm_the_desk_is_shown_every_tool(self):
        self.open_fight()
        self.assertNotIn("--disallowedTools", self.desks()[0].cmd)
        self.assertEqual(self.d.desk_status()["desk"]["hidden_tools"], 0)

    def test_get_fight(self):
        self.open_fight()
        st = self.d.desk_status()
        self.assertEqual(st["setting"], "haiku")
        self.assertEqual(st["desk"]["turns"], 1)
        self.assertEqual(st["desk"]["start_ctx"], 21_000)
        self.assertEqual(st["check"]["missing"], [])
        self.assertGreater(st["check"]["tokens"], 3000)



class Quiet(DeskCase):
    def test_a_quiet_answer_shows_nothing_and_keeps_the_fight(self):
        self.open_fight()
        told = len(self.dm_texts())
        self.desk_answers = ["> (quiet)"]
        self.say('[Fight, from the DM Helper.] "> Attack: Thug on Miri" has no result after 5 minutes: it is still open.', "roll")
        self.assertEqual(len(self.dm_texts()), told)
        self.assertIsNotNone(self.d.desk)                               # no failure, no hand-back
        self.assertEqual(len(self.desks()), 1)


class LookUps(DeskCase):
    """The desk's rare rules come with the moment (#130), as the DM's look-ups do (pages.py): once a fight, from code's own
    lines and players' words, only the parts its config lists, and never counted as brought to the DM."""
    BLOW = ("[Fight, from the DM Helper.] Miri attacked Thug: hit. Thug has fallen. Deathblow (Core p. 160, on at this "
            "table): 2 left. Next: Miri's turn.")
    HEADS = re.compile(r"\[Look-up, brought by code[^:\]]*: ([\w/.-]+)\.")

    def brought(self, prompt):
        return self.HEADS.findall(prompt)

    def last(self):
        return self.desks()[-1].prompts[-1]

    def test_a_deathblow_brings_its_rule_once_a_fight(self):
        self.open_fight()
        self.assertEqual(self.brought(self.last()), [])                 # nothing at the start: the desk's guide has a
        self.say(self.BLOW, "roll")                                     # fight's running lines
        self.assertEqual(self.brought(self.last()), ["guide/rules/deathblow.md"])
        self.assertIn("up to its Weapon Skill Bonus times this Turn", self.last())
        self.assertLess(self.last().index("Look-up, brought"), self.last().index("Miri attacked Thug"))
        self.say(self.BLOW, "roll")
        self.assertEqual(self.brought(self.last()), [])
        self.assertEqual(self.d.pages.brought, {})                      # the DM's own look-ups are untouched
        self.assertEqual(self.d.turn_parts, [])

    def test_a_new_fight_starts_over(self):
        self.desk_answers = ["The thug falls.\n\n> Combat: end"]
        self.open_fight()
        self.open_fight()
        self.say(self.BLOW, "roll")
        self.assertEqual(self.brought(self.last()), ["guide/rules/deathblow.md"])

    def test_a_players_words_bring_the_leap(self):
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I jump down from the wall onto him.")
        self.assertEqual(self.brought(self.last()), ["guide/rules/leap-fall.md"])

    def test_only_the_desks_own_parts(self):
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I pray to Taal in the dark.")   # sin.md and darkness.md are the DM's
        self.assertEqual(self.brought(self.last()), [])

    def test_a_roll_nobody_called(self):
        self.open_fight()
        with self.d.lock:
            self.d.page_events |= {"unasked_roll", "ready_check"}
        self.say("Miri rolled Athletics: 23 against 40, +2 SL, Success.", "roll")
        self.assertEqual(self.brought(self.last()), ["guide/rules/unasked-roll.md"])
        self.assertEqual(self.d.page_events, {"unasked_roll", "ready_check"})   # both wait for the DM: it may hand this back
        self.say("Miri rolled Climb: 23 against 40, +2 SL, Success.", "roll")
        self.assertEqual(self.brought(self.last()), [])                 # once a fight

    def test_a_change_that_failed_brings_what_to_do_about_it(self):
        self.open_fight()
        with self.d.lock:
            self.d.do_fails.append({"text": "> Do: condition Bandti, Prone", "result": "failed: no token"})
        self.say("I stab him.")
        self.assertIn('"> Do: condition Bandti, Prone": no token', self.last())
        self.assertEqual(self.brought(self.last()), ["guide/tools/failed-change.md"])

    def test_the_switch_holds_for_the_desk_too(self):
        self.open_fight()
        with mock.patch.object(B, "cfg", return_value={**B.cfg(), "guide_parts": False}):
            self.say(self.BLOW, "roll")
        self.assertEqual(self.brought(self.last()), [])

    def test_a_part_the_desk_read_itself_still_comes_with_its_moment(self):
        """Its folder is not the kit: a Read of "guide/rules/..." there finds nothing, so a Read never uses a look-up up."""
        self.open_fight()

        def opens(proc, prompt):
            ev = tool(proc, "Read")
            ev["message"]["content"][0]["input"] = {"file_path": "guide/rules/leap-fall.md"}
            return [ev, said(proc, "He waits.", 21_000), result(proc)]
        self.desk_answers = [opens]
        self.say("[As Miri (Tutorial), played by Sable] I wait.")
        self.say("[As Miri (Tutorial), played by Sable] I leap over the bench.")
        self.assertEqual(self.brought(self.last()), ["guide/rules/leap-fall.md"])

    def test_a_hand_back_brings_the_dm_the_same_rule(self):
        self.open_fight()
        with self.d.lock:
            self.d.page_events.add("unasked_roll")
        self.desk_answers = ["> Fight: to the DM a parley"]
        self.say("Miri rolled Charm: 23 against 40, +2 SL, Success.", "roll")
        self.assertEqual(self.brought(self.desks()[-1].prompts[-2]), ["guide/rules/unasked-roll.md"])   # the last: its report
        self.assertIn("guide/rules/unasked-roll.md", self.brought(self.dms()[-1].prompts[-1]))

    def test_a_part_that_is_gone_keeps_the_dm_and_says_so(self):
        self.set_config(look_ups=["guide/rules/gone.md"])
        self.open_fight()
        self.assertEqual(self.desks(), [])
        self.assertIn("guide/rules/gone.md", self.d.desk_status()["check"]["missing"])


class Review(DeskCase):
    """The code review's findings (2026-11-21): each one a test."""
    def test_a_closed_desks_late_words_never_reach_the_dm(self):
        FD.TURN_SECONDS, self.dm_slow, self.kill_lag = 0.3, 1.0, 1.5
        self.desk_answers = ["The thug swings.", lambda proc, prompt: [0.6, said(proc, "Too late."), result(proc)]]
        try:
            self.open_fight()
            self.d.say("[As Miri (Tutorial), played by Sable] I stab him.")
            self.wait(lambda: any("The DM answers" in t for t in self.dm_texts()), "the DM's answer", 5)
            self.idle()
        finally:
            FD.TURN_SECONDS = _SAVED["TURN_SECONDS"]
        self.assertFalse(any("Too late." in t for t in self.dm_texts()))
        kinds = self.usage_kinds()
        self.assertEqual(kinds[kinds.index("fight") + 1:], ["player"])     # the DM's own line, nothing of the desk's

    def test_a_beat_shown_before_a_failure_is_not_told_twice(self):
        self.desk_answers = ["The thug swings.", lambda proc, prompt: [said(proc, "The thug lunges at Miri."), tool(proc), "die"]]
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I stab him.")
        self.assertIn("The thug lunges at Miri.", self.dm_texts())               # shown early, before the tool
        prompt = self.dms()[0].prompts[-1]
        self.assertIn("without telling that part again", prompt)
        self.assertIn("The thug lunges at Miri.", prompt)

    def test_a_beat_shown_before_a_hand_back_is_not_told_twice(self):
        self.desk_answers = [lambda proc, prompt: [said(proc, "The thug drops his blade."), tool(proc),
                                                   said(proc, "> Fight: to the DM he yields"), result(proc)]]
        self.open_fight()
        prompt = self.dms()[0].prompts[-1]
        self.assertIn("he yields", prompt)
        self.assertIn("without telling that part again", prompt)

    def test_a_compose_error_keeps_the_message_whole(self):
        orig = self.d._compose

        def compose(kind, text, c, extra, desk=None):
            if desk is not None:
                raise RuntimeError("a broken digest")
            return orig(kind, text, c, extra)
        self.d._compose = compose
        self.say("[As Miri (Tutorial), played by Sable] I draw my knife.")
        self.say("[As Miri (Tutorial), played by Sable] I lunge.\nAnd shout.")
        first = self.desks()[0].prompts[0]
        self.assertIn("I lunge.\nAnd shout.", first)                          # the intro never splits it
        self.assertLess(first.index("[fight brief]"), first.index("I lunge."))
        self.assertTrue(first.startswith("[Clock "))

    def test_no_report_gives_the_dm_the_whole_fight(self):
        self.report_fails = True
        self.desk_answers = [f"Blow {i}." for i in range(1, 8)] + ["The thug runs.\n> Combat: end"]
        self.open_fight()
        for i in range(1, 8):
            self.say(f"[As Miri (Tutorial), played by Sable] I strike {i}.")
        self.say("[As Miri (Tutorial), played by Sable] I wipe my knife.")
        back = self.dms()[0].prompts[-1]
        for want in ("[The fight desk's report.", "wrote no report", "Combat started", "I strike 1.", "The thug runs."):
            self.assertIn(want, back)

    def test_a_fight_ended_on_the_tracker_goes_back_with_the_report(self):
        self.open_fight()
        self.d.seams["fight end"] = time.time()          # the table's window: the tracker has no fight any more
        self.say("[As Miri (Tutorial), played by Sable] I wipe my knife.")
        self.assertIsNone(self.d.desk)
        self.assertIn("[Fight report.", self.desks()[0].prompts[-1])
        back = self.dms()[0].prompts[-1]
        for want in ("[The fight desk's report.", "it is over", "Thug 1 fled", "I wipe my knife."):
            self.assertIn(want, back)
        self.assertEqual(self.d.desk_last["how"], "ended")

    def test_a_lost_conversation_after_a_hand_back_is_recovered(self):
        self.desk_answers = [lambda proc, prompt: [said(proc, "> Fight: to the DM a parley"), result(proc)]]
        orig, got = self.d._turn, []

        def turn(kind, prompt, whisper_pc, c):
            orig(kind, prompt, whisper_pc, c)
            if "[The fight desk's report." in prompt:
                self.d.lost = True                            # the DM's conversation could not be resumed
        self.d._turn = turn
        self.d._recover = lambda kind, prompt, whisper_pc, c: (got.append(prompt), setattr(self.d, "lost", False))
        self.open_fight()
        self.assertEqual(len(got), 1)
        self.assertIn("[The fight desk's report.", got[0])           # the same prompt, its report and all

    def test_an_empty_answer_goes_to_the_dm(self):
        self.desk_answers = ["The thug swings.", lambda proc, prompt: [result(proc, text="")]]
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I stab him.")
        self.assert_failed_back("it gave no answer", "I stab him.")



class ToneNeverAtTheDesk(DeskCase):
    """The Tone line (tone.py, world cards #114 Build 2) ends the story DM's prompts, never the fight desk's."""

    def setUp(self):
        super().setUp()
        self.saved_tone = B.TONE
        B.TONE = TN.Tone(os.path.join(_TMP.name, "tone.json"))
        B.TONE_SEEN.clear()
        B.tone_post({"mode": self.MODE, "text": "Grim", "user": "Dustin", "gm": True})

    def tearDown(self):
        B.tone_post({"mode": self.MODE, "clear": True, "user": "Dustin", "gm": True})
        B.TONE = self.saved_tone
        B.TONE_SEEN.clear()
        super().tearDown()

    def _dm_answer(self, proc, prompt):            # the knife line is no longer the prompt's last
        if "I draw my knife." in prompt:
            return [said(proc, "Steel rasps.\n\n" + BRIEF + "\n\n> Combat: start Thug", 41_000), result(proc)]
        return super()._dm_answer(proc, prompt)

    def test_the_dm_gets_it_and_the_desk_never(self):
        self.open_fight()
        self.say("[As Miri (Tutorial), played by Sable] I stab him.")
        self.assertTrue(self.dms()[0].prompts[0].endswith(TN.line_for("Grim")))
        self.assertEqual(len(self.desks()), 1)
        for p in self.desks()[0].prompts:
            self.assertNotIn(TN.HEAD, p)
        seen = B.TONE_SEEN[self.MODE]
        self.assertTrue(seen["story"]["tone"])
        self.assertFalse(seen["desk"]["tone"])

# ---------- the GM guide reread (#87, 2026-12-03) ----------
class TestGMGuideFightLines(unittest.TestCase):
    NEW = ["- **Taking Advantage away", "- **A rabble of ten or more", "- **No Weapon trait:**", "- **Helpless:**"]

    def test_the_four_fight_lines_are_copied_and_the_shipped_list_matches(self):
        self.assertEqual(FD.load_config(CONFIG)["sections"][-4:], self.NEW)
        self.assertEqual(FD.SECTIONS[-4:], self.NEW)
        with open(GUIDE, encoding="utf-8") as f:
            text, missing = FD.cut(f.read(), FD.load_config(CONFIG)["sections"])
        self.assertEqual(missing, [])
        for want in ("Taking Advantage away", "Swarms (Core p. 342)", "No Weapon trait:", "Helpless:"):
            self.assertIn(want, text)

    def test_the_copied_text_grew_by_at_most_1_kb(self):
        with open(GUIDE, encoding="utf-8") as f:
            guide = f.read()
        now = FD.load_config(CONFIG)["sections"]
        old = [s for s in now if s not in self.NEW]
        grew = len(FD.cut(guide, now)[0].encode()) - len(FD.cut(guide, old)[0].encode())
        self.assertLessEqual(grew, 1024, grew)


if __name__ == "__main__":
    unittest.main()
