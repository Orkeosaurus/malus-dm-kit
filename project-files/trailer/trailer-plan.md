# Malus trailer: script, shot list, capture and edit

Written 22 November 2026 (Eastern) in the thread "Make a trailer for the AI DM", after Dustin's
"how do i make a trailer for the project" and "set it up". This is a plan on paper. Nothing in
Foundry or on the PC was touched to write it, and nothing in the repo's code changes for it.

**DROPPED (Dustin, 23 November 2026, project chat: "remove the trailer").** No shot checks, no shoot, nothing more
is owed. This file and the voice clips on the PC are kept only until he says whether to delete them.

## The idea in one line

The trailer looks like a normal night of Warhammer Fantasy Roleplay in Foundry, and then the voice
that has been narrating says it is the Game Master and that it is not a person. The narrator of the
trailer is the DM's own voice, and every picture is the real game doing a real thing.

- Length: 75 seconds (the brief was 60 to 90).
- Shape: quiet open, the reveal, a run of "what it does", a fight, silence, the DM's question, title.
- Words on screen are few and short, so it reads on a phone.

## Decisions taken here (say so if one is wrong)

1. **Filmed in the test sandbox, never in the campaign.** The sandbox has a bit of everything, its
   people and places are throwaway, and nothing in it is plot. So there are no spoilers for the
   table, and none for Dustin either, who is a player and never sees the campaign's hidden side.
2. **Player view first.** Most shots are recorded from the "Dustin (Player)" login, because that is
   what the game looks like to a player. Two shots use the Gamemaster window.
3. **The narration is original text**, written below. No line from a book is read out.
4. **The narration clips are made with the DM's narrator voice** (`en-GB-RyanNeural`, rate -5%,
   pitch -5Hz, from `dm-kit/voice/cast.json`), so they are clean and the timing is fixed. Live DM
   replies are filmed too and one or two may be kept with their own sound.
5. **Footage, voice clips and the finished video stay out of the repo** (the commit guard refuses
   audio and big files anyway). They live on the PC in `J:\warhammer fantasy roleplay\Malus trailer\`.
6. **Nothing is built for this.** Every shot uses a feature that is live on `main` today. Features
   that are still waiting (the spoken "Previously...", the story in Foundry's own chat) are left out.

## Friends first (Dustin, 2026-11-22)

Dustin chose "Friends first": the first cut is for friends, with all fourteen shots as written. A
public cut can come later from the same footage; the right-hand column and the "Public cut" column of
the shot list say what it would change.

| | Friends only | Public (YouTube, Reddit, Discord servers) |
| --- | --- | --- |
| Book art full screen (the Reikland travel map, the GM screen art, book handouts) | Fine | Leave out. The swaps are marked in the shot list. |
| Core token pictures, small, on the map | Fine | My reading: fine in passing, like any actual-play video. The three PC portraits are Dustin's own woodcuts. |
| The inn map (a fan-made Enemy in Shadows map) | Fine | Prefer the made maps (cave, hold, village, pass). If the inn stays, credit its maker. |
| Player names in Foundry's player list | Fine if Sable and Riki do not mind | Crop the bottom left corner, or ask them first. |
| The address bar and the invite address | Never on screen | Never on screen. Record with the browser in full screen (F11). |
| Music | Any track from the playlist | A free recording only (see Music). Label recordings get claimed. |
| End card | Title only | Add "Unofficial fan project. Not endorsed by Games Workshop or Cubicle 7." |

Two cautions on the public column, both stated as my reading and not as legal advice. Games
Workshop tightened its fan-content rules in 2021 (aimed at fan films and animations; gameplay videos
are still everywhere), and Cubicle 7 and Forgotten Adventures each have their own terms. Read those
three pages before a public upload. The free narrator voice is Microsoft's: fine for a hobby video,
check its terms before making money from one.

## The narration (eight clips, 78 words)

| Clip | Words |
| --- | --- |
| VO1 | Rain on the road. One lamp still burning at the Old Toll Inn. |
| VO2 | I am your Game Master. I am not a person. |
| VO3 | I build the roads you walk. I light the lamps. I speak for everyone you meet. |
| VO4 | I know the rules. The dice fall in the open. |
| VO5 | I remember who you trusted. And who you owe. |
| VO6 | I will warn you once. |
| VO7 | The one thing I will never do is choose for you. |
| VO8 | So. What do you do? |

The clips were made on the PC on 22 November 2026 and are in
`J:\warhammer fantasy roleplay\Malus trailer\voice\` (outside the repo): `vo1.mp3` to `vo8.mp3`, plus slower
takes `vo2-slow.mp3`, `vo6-slow.mp3` and `vo8-slow.mp3`. Lengths, worked out from the file sizes: VO1 5.4 s,
VO2 4.4 s, VO3 7.2 s, VO4 4.4 s, VO5 4.3 s, VO6 2.3 s, VO7 3.5 s, VO8 3.3 s. Each fits its slot in the script.
Keep the footage in `J:\warhammer fantasy roleplay\Malus trailer\` too: the C: drive is short of room.

VO7 is the table's first rule (the DM never speaks, acts, thinks or chooses for a player
character), and VO8 is what the DM really asks at the end of a reply.

## The script, second by second

| Time | Picture | Words on screen | Sound |
| --- | --- | --- | --- |
| 0:00 to 0:04 | Black | "Three players. One table." | Rain and inn murmur from the game. No music. |
| 0:04 to 0:10 | Shot 1: the game's title card, then the inn at night in the rain, three tokens at the gate | (the title card itself) | VO1 |
| 0:10 to 0:15 | Shot 2: the Talk to the DM panel, a player's line typed, the DM's answer arriving | | The DM's live voice if the take is good, else rain |
| 0:15 to 0:21 | Shot 3: the GM screen with nobody behind it (public: black) | "The Game Master is an AI." | VO2. Music starts, quiet, on "not a person". |
| 0:21 to 0:26 | Shot 4: a token dragged along the travel map, the dotted trail behind it. Then Shot 5: a cave that was not there a moment ago, lantern light round the tokens | "It builds the map." | VO3, first sentence |
| 0:26 to 0:29 | Shot 6: a lamp blown out, the room goes dark, the lamp relit | | VO3, second sentence |
| 0:29 to 0:34 | Shot 7: the innkeeper answers in her own voice | "Every voice but yours." | VO3, third sentence, then two seconds of her live voice |
| 0:34 to 0:40 | Shot 8: a gold Roll button, a click, the test card with its result. A one second flash of Shot 9, the rules clerk's answer with a page number | "Real rules. Open dice." | VO4 |
| 0:40 to 0:45 | Shot 10: a stranger's token changes to a face once the party knows her. Then Shot 11: the "People you've met" journal | | VO5 |
| 0:45 to 0:50 | Shot 12: night and rain on the High Road, then shapes on the ridge | | VO6. Music climbs. |
| 0:50 to 1:00 | Shot 13: the fight. Eight to ten cuts of about a second: the round banner, a turn card, an attack roll, wounds dropping, a critical | | Music only, loud |
| 1:00 to 1:05 | Black | | Music stops dead. VO7 in silence. |
| 1:05 to 1:09 | Shot 14: one token in the dark with a lantern, then the empty box where a player types | | VO8 |
| 1:09 to 1:15 | Title card | "MALUS" then "An AI Dungeon Master for Warhammer Fantasy Roleplay" then "Foundry VTT. Built with Claude." | Rain again, fading |

## The shot list

Every shot is staged by typing to the sandbox DM, either as a player line or as an out-of-character
order (the sandbox takes orders like "make it night and raining" from any player). Record each shot
as its own file. Start recording, count five seconds, do the thing, count five more, stop. The spare
seconds are where the cuts go.

"Player" means the "Play Malus (Player)" shortcut, playing Gundrik's sandbox copy. "GM" means the
Gamemaster window in the Foundry app.

| Shot | Where | Record | What to type or do | What must be seen | Public cut |
| --- | --- | --- | --- | --- | --- |
| 1 | The Old Toll Inn | Player | Order: "make it evening and raining at the inn and show the title card for the Old Toll Inn" | The title card, then rain over the inn | Keep, with a credit for the map's maker, or use shot 5's cave as the opening |
| 2 | The Old Toll Inn | Player | In the panel: "I push the door open and look for the innkeeper." | The line going in and the answer coming back. Zoom on the panel in the edit. | Keep |
| 3 | Scene "GM Screen (player side)" | Player | Order: "put the GM screen up" | The painted screen filling the view, nobody behind it. Order "take the screen down" after. | Leave out. Use black with the words. |
| 4 | The travel map | Player | "Show us the map." Then drag your own token to a town a day away. | The token moving and the dotted trail | Leave out. Use "We walk to Kettleford" and the village street appearing. |
| 5 | The Drip Cave | Player | "We go into the Drip Cave, I carry a lantern." | The cave opening, darkness, the lantern's circle of light | Keep |
| 6 | The inn's store room | Player | "I blow out the lamp." Wait. "I light it again." | The room going black and coming back | Keep |
| 7 | The Old Toll Inn | Player | "I ask Marta what the news on the road is." | Marta's name on her words, her own voice | Keep |
| 8 | Anywhere | Player | "I search the room." Then click the gold Roll button. | The button, the click, the WFRP test card and its result | Keep |
| 9 | Anywhere | Player | In chat: `/rules how does a critical wound work` | The private answer with a page number | Keep |
| 10 | The Old Toll Inn | Player | Order: "bring a stranger in out of the rain." Record. Then: "I buy her a drink and ask her name." | The token's picture changing once she is known | Keep |
| 11 | Journal | Player | Open "People you've met (Sandbox)". | The page with the people met | Keep |
| 12 | The High Road | Player | "We go up the High Road." Order: "make it night and raining." Then order: "put six orcs on the ridge, hidden, and let us spot them." | Weather and dark, then the orcs appearing | Keep |
| 13 | The High Road | Player, then GM for two cuts | Order: "start the fight." Play three or four rounds for real. | The round banner, a turn card, an attack, damage, a critical if one comes | Keep. Fold the GM screen strip first (its fold button) so the screen art is not in frame. |
| 14 | The Drip Cave | Player | Stand one token alone with the lantern. Click into the panel's text box and type nothing. | The light, then the waiting cursor | Keep |

Things worth a second take: shot 5 (the cave appearing is the best single picture), shot 10 (the
token swap is quick, so record it twice) and shot 13 (record the whole fight in one long file and
pick moments later).

Spare shots if any of the above falls flat: a door forced open, a ready check with all three names,
a speech bubble over a token, a handout held up to the table, the weather changing over a village.

## Capture (OBS Studio, free)

Set up once:

1. Settings, Video: base and output size 1920x1080, 60 frames a second.
2. Settings, Output, Advanced, Recording: format MKV (a crash cannot ruin it), encoder NVIDIA NVENC
   H.264 (or x264 if that is not offered), rate control CQP, level 18.
3. Sources: add a Window Capture for the player's Chrome window with capture method "Windows 10
   (1903 and up)". Add a second scene with a Window Capture of the Foundry app for the two GM cuts.
4. Audio mixer: mute Mic/Aux. Leave Desktop Audio on. That records the DM's voice and the game's
   ambience exactly as played.
5. Settings, Hotkeys: set keys for start and stop, so OBS never has to be in front.

Before each sitting:

- Windows "Do not disturb" on, so no notification lands in a take.
- Player window in full screen (F11), browser zoom at 110 to 125% so words read on a phone.
- Turn the YouTube music down to nothing in the window being recorded (the TV button's volume).
  The trailer's music goes on in the edit, and game music under it would clash. Ambience and voice
  stay on.
- Record ten seconds and play it back. Listen for the DM's voice doubling (the Gamemaster window and
  the player window are on one PC). If it doubles, mute the browser tab that is not being recorded.
- Run Check Malus and make sure it is green.

After each sitting: File, Remux Recordings, to turn the MKV files into MP4 for the editor. Name the
files by shot and take, for example `05-cave-take2.mp4`.

What a sitting costs: about 20 to 25 DM turns for all fourteen shots (my estimate), on the DM's
usual model. Say "reset" to the sandbox DM before the first shot and again when done, so the
sandbox is back as it started.

## Edit (DaVinci Resolve, free; CapCut works too)

Resolve is the pick: free, no watermark, and it exports 1080p. CapCut is quicker to learn, but
check that the export has no watermark and delete the end clip it adds; some of its fonts and
effects are paid.

1. New project. In Project Settings set the timeline to 1920x1080 at 30 frames a second before
   bringing anything in (Resolve locks the frame rate after the first clip). Footage shot at 60 can
   then be slowed to half speed and stay smooth, which suits the token moves.
2. Bring in the MP4 files, the eight voice clips and the music.
3. Music first. Put it on audio track 2. Play it and press M on each strong beat to drop markers.
4. Voice next. Put VO1 to VO8 on audio track 1 at the times in the script.
5. Pictures last. Cut each shot to fit its slot, and let cuts land on the markers. In the fight,
   one cut per beat.
6. Zoom in where words matter (the panel, the Roll button, the test card): select the clip, open the
   Inspector, and use Zoom and Position. Words should fill a third of the frame.
7. Words on screen: Titles, Text. White, centred, one line. A free old-style typeface suits it:
   IM Fell English or Cinzel, both free from Google Fonts.
8. Sound levels: voice peaking around -6 dB. Music around -18 dB while a voice clip plays, and up
   to about -8 dB in the fight. Drag the line on the music clip, or Alt-click it to add points.
9. Cut the music dead at 1:00, on its crash. The silence under VO7 is the best second in the trailer.
10. Deliver page: the YouTube 1080p preset, or H.264 MP4 at 1080p. For friends, an unlisted YouTube
    link or a Drive link is easier than squeezing under a chat app's upload limit.

A first rough cut should take an evening. Watch it once on a phone with the sound low: if the words
on screen and the voice still land, it works.

## Music

**The pick: Holst, "Mars, the Bringer of War".** It is on the "foundry" playlist (tagged battle,
heavy). It starts as a quiet, marching pulse and climbs to a crash, which is the shape of this
trailer. And Holst's music itself is out of copyright, so a free recording can be used in both cuts.

- Use the quiet opening pulse from 0:15, and time the cut so the first great crash lands at 1:00.
  On most recordings that crash is about two minutes in; find it by ear. One hidden cut in the
  music, under VO6, is enough to make the lengths fit.
- Which file: the recordings on the playlist belong to record labels, and YouTube will claim a
  public video that uses one. Wikimedia Commons has a recording of Mars ("Holst- mars.ogg"); read the
  licence line on its page and use that one for both cuts. If it does not suit, YouTube's own Audio
  Library has free tracks.
- The first four seconds and the last six have no music, only the game's own rain and inn sound
  from the footage.

Other picks from the playlist, for a friends-only cut made from a copy Dustin owns:

| Track | The trailer it makes |
| --- | --- |
| Riddle of Steel / Riders of Doom (Conan) | Louder and more heroic, with a choir |
| Main Title (The Shining) | A horror trailer; pairs with the orcs on the ridge |
| Death Rides a Horse | A rogues' trailer with a grin |
| Uncut Gems (Gundrik's deal theme) | A comedy cut about one dwarf fence |

## The staging step (later, on Dustin's word only)

Dustin said "go" on 22 November 2026. The voice clips were made at once, off Foundry. Jobs 2 and 3 wait
until the other threads' tests are off the PC.

When Dustin says go, the shoot is his to do, with OBS running: the sandbox DM stages every shot from
the lines above. A thread can help in three ways, each a small PC job and none of them a build:

1. DONE 22 November 2026 (see The narration). Make the eight narration clips with the narrator's voice and save them beside the footage. The
   voice script is `dm-kit/voice/voice.py`; the plain route is the `edge-tts` command that comes with
   it: `edge-tts --voice en-GB-RyanNeural --rate=-5% --pitch=-5Hz --text "<line>" --write-media vo1.mp3`.
   Make VO2, VO6 and VO8 a second time at `--rate=-15%` so there is a slower take to choose from.
2. Check that each of the fourteen shots works in the sandbox as written, and change the wording
   of any that does not, before Dustin spends an evening on it.
3. Rehearse shot 13 once, so the fight has orcs in frame and not behind a cliff.

While Dustin is logged in as a player the sync job holds new builds off, so the game will not
change under a take.

## How to tell it worked

- It runs 60 to 90 seconds and someone who has never seen Foundry understands in the first 20
  seconds that the Game Master is an AI.
- Every picture is the live game, unedited apart from cuts, zooms and speed.
- Nothing from the campaign is in it: no campaign scene, log, NPC card or handout.
- For a public cut: no book page or book map full screen, no address, no player's name without
  their yes, a free music file, and the fan-project line on the end card.

## Out of scope

- New features, new art, or any change to Foundry, the DM kit or the world for the trailer's sake.
- A voice-over by a person, a face cam, or animated titles.
- Posting it anywhere. Dustin posts it, or says where.
