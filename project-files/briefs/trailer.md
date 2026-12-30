# Brief: the Malus trailer

Thread "Make a video trailer of the project", 2026-12-27. Dustin: "generate a video trailer of the project so far and
ask me questions". This replaces the trailer plan he dropped on 2026-11-23.

## Where it ended (2026-12-30)

**Finished at cut 2a.** Dustin, 12-30 2:41 AM ET: "i did i like it", "you can end that thread". The trailer is
`malus-trailer-cut2a.mp4` in the project's shared files (`/mnt/project-files/trailer/`): the picture below, cut to the
song (decision 14). The narrator's voice (decision 4) and the real footage (decision 5) were never made; he ended the
build before its PC step, so nothing is owed. The filming tools named under "How it is made"
(`dm-kit/build-test/trailer/`, `tools/test/trailer-record.test.mjs`) are only on branch `claude/project-thread-fzvyur`:
green in the cloud, never run on the PC, not on `main`. A new cut starts from his word, this brief and that branch.

## The goal

One video of 60 to 75 seconds that shows Sable and Riki what the game is: an AI Dungeon Master that runs real WFRP by
the book. An mp4 Dustin sends them himself.

## Decisions (Dustin, 2026-12-27, "recc" to all seven)

1. For Sable and Riki first. Not for public sites: the music is a published game's score.
2. Grim and straight-faced like an old Warhammer intro, one joke at the very end.
3. The pitch is the Dungeon Master (never plays your character, open dice, full lethality, maps on the spot, a
   voice, a memory), not a tour of what was built.
4. The DM's narrator voice reads four or five lines, made on the PC with the free voice (edge-tts).
5. Real footage from Foundry in the second cut, filmed in the test sandbox with no player in: a short fight, a map,
   doors and lights.
6. 60 to 75 seconds.
7. Last card: "MALUS. Three seats. Real rules. Open dice." then "Session one: soon."

Later the same evening, after the first cut:

8. No characters in the trailer ("dont include the characters in the trailer"): no portrait, name or player of the
   three, no wanted poster, no map view with their tokens on it. Footage is filmed without them too.
9. Clear letters ("the font is confusing", "it looks like it will fill you instead of it will kill you"): no
   blackletter and no old-print type. Headlines are Cinzel capitals, sentences EB Garamond.

10. No count of seats ("change the part about 3 seats thats awkward because theres like no limit on the number of
    players"): the early shot says "Take a seat at the table." over a row of empty seats, and the line under the
    title is "Real rules. Open dice. No mercy." (this replaces the first half of decision 7).
11. The MAGI are described ("include a description of the magi brain"): one shot after "The Dungeon Master is a
    machine.": three minds, Melchior the judge, Balthasar the keeper of the rules, Casper the teller of the story;
    when a life hangs on its choice the three vote, two of three decides. In the trailer's own look, not the board's.

12. No "open dice" ("wtf does open dice mean", "thats obvious", "dont include that line", "come up with something
    more cool"; then "the dice do not care is stupid"): the dice shot has no line, only the roll and the Failed
    stamp, and the line under the title is "Every death is earned." (this replaces the rest of decision 7 and the
    title line of decision 10).

13. The world timeline gets a shot ("talk about the timeline in the trailer too"): "The world keeps its own
    timeline." over a strip of days sliding past today's line, "Seven hundred events from the books, each on its
    own day.", then "What you change stays changed." as a later event vanishes. Nothing that is on the timeline is
    shown or named: its events are kept from the players. To stay under 75 seconds the numbers, title and last
    shots are a little shorter.

14. Cut to the song (12-30, his "fetch it"): the theme plays from 10.5 seconds in, so its entry lands on "The
    Dungeon Master is a machine." at 10.6 s; every cut from there sits on a beat (about 1.09 s apart), the title
    and the last lines on the slow drums of its quiet end. 74.4 seconds. The shot of the build's numbers ("Seven
    weeks in the making") is out: the song has no room for it and it was the one shot about the making, not the game.

Music (project chat, same evening): the Shadow of the Horned Rat intro theme, https://youtu.be/KT-GKRxNRk0.

## How it is made

- **The song** is fetched once on the PC (`J:\\warhammer fantasy roleplay\\Malus trailer\\music\\horned-rat-intro.webm`,
  88 s) and kept in the project's shared files (`/mnt/project-files/trailer/music/`), never in the repo. ffmpeg lays it
  under the frames from the page's `SONG_FROM`, with a fade at each end.
- **The picture** is one web page, `project-files/trailer/trailer.html`: every shot is a CSS animation with an
  absolute start time and `window.setTime(t)` steps the page. `film.mjs` (Playwright, in the cloud) films it frame by
  frame; ffmpeg joins picture and sound. The pictures and fonts it uses stay in the project's shared files
  (`/mnt/project-files/trailer/source/`), not in the repo.
- **Footage** comes from the PC: `dm-kit/build-test/trailer/record.mjs` records the hidden Claude login's map while a
  command runs. The commands are `tour.mjs` beside it (slow moves over the sandbox's fixed maps, changes nothing) and
  the tests that already play a fight, the spells and the ships (`effects/test-effects.mjs`, `effects/test-magic.mjs`,
  `sailing/test-sea-map.mjs`). Nothing new touches the world.
- **The voice** is `dm-kit/build-test/trailer/voice.mjs`: the lines in `voice-lines.json`, each made with edge-tts
  off the game (never `voice.py --say`, which plays at the table).
- Footage, voice and music are written to `J:\warhammer fantasy roleplay\Malus trailer\` on the PC and brought to
  the cloud thread with the folder tools. None of it goes in the repo (audio and video stay out).

## Out of scope

- Anything from the tutorial's story or the campaign rehearsal's story (both are kept from Dustin and the players).
- Official book and module art. The cut shows maps the kit made, his ship pictures and the Book of Grudges (an
  example dwarf's, not Gundrik's).
- The three player characters (decision 8).
- A public version. It would need other music and his word.
- Any change to the game, the DM kit's rules or the world.

## What it touches

`project-files/trailer/`, `dm-kit/build-test/trailer/`, `tools/test/trailer-record.test.mjs`. No game file.

## How to check it worked

In the cloud: `node --test tools/test/trailer-record.test.mjs`, `node tools/lint/lint.mjs` on the new scripts.

In the PC step (Foundry up, no player in, no music):
1. `node dm-kit/build-test/trailer/record.mjs --name tour --size 1920x1080 -- node dm-kit/build-test/trailer/tour.mjs`
   ends with `PASS recorded` lines and a file over 1 MB for each part. The tour leaves out the tutorial's maps.
2. The same with `--name fight -- node dm-kit/build-test/effects/test-effects.mjs`, and with the magic and sea tests
   when the fight's file plays.
3. `node dm-kit/build-test/trailer/voice.mjs` ends with one `PASS` line per clip.
4. The cloud thread opens each file with ffprobe, looks at stills, and cuts the second version.

The trailer is done when Dustin says the cut is good.
