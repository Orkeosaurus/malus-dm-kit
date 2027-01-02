---
name: npc-speech-build
description: Build 1 of #206 (how each people and trade talks, the words): state, how it works, PC test
metadata:
  type: project
---

**STATE 2027-01-02: CLOUD-DONE, NOT on main, PC test NOT run, his yes NOT in.** Thread "Build how each people and trade talks", branch
`claude/project-thread-9usizc` (63b51d7, main merged in 1-2). Cloud checks: 2,816 panel tests, 3,985 node tests, lint, all pass. Design and his
answers: [[npc-speech-idea]]; brief `project-files/briefs/npc-speech.md`. Build 2 (the spoken voice) starts only after this is on main.

**How it works.** `dm-kit/speech/*.md`: 80 entries (peoples in seven files, `lands.md`, `trades.md`), each `## Name`, an `is:` line of the words
code finds it by, then How / Returns to / Words / Never / To others / In a fight / Lines. `_rules.md` (the few rules for all, handed once a
conversation), `_silent.md` (what does not talk). `panel/speech.py` finds the entry from a token's name, sheet, career and species, or a card's
role; `Recall` hands at most 3 entries a prompt, each once a conversation (again after 30 turns or a changed file). The block
`[How they talk, from the DM Helper. Yours alone.]` goes on the DM's prompt (and the fight desk's, its own memory) for: NPC cards the prompt
names, a fight's foes, names the DM voiced last reply (`{Dwarf smith}`), and whoever a PC can see (view.js `tableTalkers` through watch.js and
`/observe`). Never a PC. Humans get land and trade; other peoples their entry and one line of trade. `hides: yes` entries (Dark Elf, Gnome,
two vampires, Necromancer, Cultist) add "talks as whoever they pass for". Switch: `"speech"` in watch-config.json (on).
`GET /speech?mode=`, `POST /speech {set: on|off|config, seconds}`: the PC test's own switch and a status (entries, who is listed, what was handed).

**Where it differs from the brief:** an entry's 700 bytes are counted as handed (without its `is:` line); a bare "Elf" reads as High Elf; only
Reikland, Middenland, Averland and Ostland have a province entry, other provinces hand nothing; beyond the brief's file list it touches
inview.js, bridge_reader.py, bridge_refresh.py, bridge.py, bridge_routes.py, fight_desk.py, watch-config.json (bridge_fight.py not needed).

**PC step** (docs/agents/pc-step.md first; merge main in, push to main, sync, deploy -Check, reload-gm.mjs, restart-bridge.mjs), then
`node dm-kit/build-test/npc-speech/test-speech.mjs` (`--no-dm` for the free checks first; `--no-fight`; `--keep`). Six strangers cast in the
sandbox, one DM turn each with the switch on and off, a blind judge (`panel/tests/run_speech_judge.py`, Sonnet; bar 5 of 6 with it on), a
cultist posing as an innkeeper (a card written into sandbox\npcs and removed), a Goblin fight (foes' lines a Round at most one). It prints the
cost (chars handed; the brief guessed one to two thousand tokens a night). Read the printed lines yourself: the judge only counts.
**Also owed on the PC:** search the novel texts (`Malus DM\lore\text`) for the entries' sample lines ("nothing copied"; the cloud half found
only "There is a toll." in the digests and book texts, a plain sentence). After it passes: add his look to sandbox-night.md (a talk with a
Goblin, a Dwarf and an Elf, one Orc fight), close nothing (#206 stays open for Build 2), tell the coordinator so Build 2 can start.
