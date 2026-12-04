When: between scenes, tagging Dustin's new tracks; Dustin asks for a kind of music or switches the score; a scene's arrival cue.
# The score: tags, a kind Dustin asks for, his switch (from the guide)
| What | args |
|---|---|
| Tracks with no tags, and tags nobody confirmed | `{action: "score", untagged: true}` |
| Tag a track you know | `{action: "score", tag: "<video id>", cues: ["peace"], voice: "none", weight: "mid"}` |
| What play has tagged or corrected (for Claude to fold into the library) | `{action: "score", kept: true}` |
| A cue for this scene's arrival, or none | `{action: "score", keep: "court"}`; `keep: false` for none |
| A kind of music Dustin asks for | `{action: "score", want: "skaven"}` (holds the score until stopped) |
| Dustin's switch for the score | `{action: "score", hold: true}`; `hold: false` turns it back on |
- **Tracks with no tags (2026-11-27, #38).** Dustin adds tracks to his playlist; one with no tags
  plays only when asked, and the soundscape line in `status` says how many there are. Between
  scenes, never mid-scene, `untagged` lists them with title and artist. Tag only a piece you know
  from its title and artist (what it is, whether it has words or harsh vocals); leave the rest
  untagged. `cues` from the score's list, `voice` none | choir | words | harsh, `weight` soft | mid |
  heavy (heavy plays by itself only in fights). Words and harsh vocals play only when asked: code
  sees to that. The same `tag` call puts a track's tags right, a `wrong` one included. Tags made in
  play are kept and win over the library's.
