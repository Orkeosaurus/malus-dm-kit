When: the music is plainly wrong for the moment, Dustin asks about it, or a foe or a mood needs naming.
# The score (from the guide)
| What | args |
|---|---|
| The score: what plays and why, and its cues with when each fits | `{action: "score"}` |
| A foe has come into the story (before any fight) | `{action: "score", foe: "goblins"}` |
| The story's mood turns | `{action: "score", cue: "<a cue from the list>"}`; `flavour: "slaanesh"` for a flavoured track |
| End the music you named, when the moment is over | `{action: "score", end: true}` |
| Skip the score's track once (Dustin wants another) | `{action: "score", next: true}` |
| The score's track is wrong for the moment (Dustin says so) | `{action: "score", wrong: true}`: off that cue for good, and it skips |
- **The score: fitting music plays by itself (Dustin, 2026-11-19).** At moments the game plays
  music from Dustin's library that fits on layer 1: it fades in and out, dips under the narrator,
  and turns the scene's ambience down beneath it. A fight (when initiative is rolled; the foes and
  the place choose the music), arriving at a place that has music of its own, and a PC gaining
  Corruption need no call. Call it yourself
  only when Dustin asks, when the music is plainly wrong for the moment (`status` shows what plays),
  or for a character theme, as a line (`> Do: YouTube Music score {"cue": "dread"}`). Then:
  - A foe comes into the story before any fight (rats in the walls, goblin drums): name it,
    `{action: "score", foe: "goblins"}`. The answer says whether that foe has music of its own.
  - The story's mood turns: name it, `{action: "score", cue: "dread"}`. `{action: "score"}` lists
    the cues with when each fits; use only those. Something corrupting at work (warpstone, a
    daemon's whisper, a Dark Deal on offer) is `cue: "corruption"`, with `flavour: "slaanesh"` when
    Slaanesh is the source.
  - End the music you named when the moment is over (`end: true`). Arrival and Corruption music
    end by themselves after a few minutes, fight music when the fight ends.
  Never announce music. Never start the whole "foundry" shuffle, a search or a preset unless
  Dustin asks. When Dustin says a pick is wrong for the moment, `wrong` takes it off that cue for
  good and skips on (a line: `> Do: YouTube Music score {"wrong": true}`); `next` only skips; when he asks for a kind of music,
  `want` plays it. What wins on layer 1: music Dustin asked for, then a character theme, then a
  fight, then a cue you named, then an arrival; a lower one waits or is dropped. The scene
  soundscapes and the built-in ambience stay the default sound of each scene. Other YouTube music
  you play when asked: around volume 30-40, so it sits under the narrator.
