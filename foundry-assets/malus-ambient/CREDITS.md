# Malus ambient sounds

All files are CC0 (public domain) from OpenGameArt.org, downloaded 2026-11-14. No credit is
required; it is listed here so you know where each came from.

| File | Source page | Author |
|---|---|---|
| storm/rain-thunder.ogg | https://opengameart.org/content/rain-long-thunder | WuxiaScrub |
| storm/wind.ogg | https://opengameart.org/content/windy-ambient-noise | Some Weirdo |
| storm/tree-creak.ogg | https://opengameart.org/content/tree-creaking | AntumDeluge |
| inn/fireplace.wav (boosted 6x) | https://opengameart.org/content/fireplace-sound-loop | PagDev |
| inn/fire-crackle.ogg | https://opengameart.org/content/fire-crackling | AntumDeluge |
| inn/old-tower-inn-loop.wav | https://opengameart.org/content/medieval-the-old-tower-inn | RandomMind |
| inn/tavern-tune.ogg | https://opengameart.org/content/tavern-0 | yd |
| cellar/basement-drips.wav (from atmo.mp3, boosted 2.5x) | https://opengameart.org/content/dripping-water-loop | Independent.nu (submitted by qubodup) |
| cellar/ancient-caverns.ogg | https://opengameart.org/content/ancient-caverns-horror-ambient-loop | congusbongus |
| cellar/lurking-evil.ogg | https://opengameart.org/content/a-lurking-evil-horror-ambience | congusbongus |
| combat/medieval-battle.mp3 | https://opengameart.org/content/medieval-battle | RandomMind |
| combat/medieval-standoff.wav (24-bit converted to 16-bit) | https://opengameart.org/content/medieval-standoff | Umplix |

## Background sounds (spec #174), picked 2026-12-30

All CC0 from OpenGameArt.org. `node tools/fetch-sounds.mjs files` downloads them and checks each against the sha256 in
`dm-kit/foundry/sound-beds.json`, which is the list that counts. No file was changed after the download but the two marked "made": the tool puts
those together out of the download (`make` in the data). Each was judged by a listening model before it was picked (`tools/judge-sounds.py`; what it heard is in the data).

| File | Source page | Author |
|---|---|---|
| beds/autumn-forest.mp3 (from the pack: 08_Autumn_Forest_Morasko.mp3) | https://opengameart.org/content/cc0-nature-rain-water-ambiences-11-long-field-recordings-%C2%B7-52-min | yorgen (AustralWaves) |
| beds/river.mp3 (from the pack: 02_River_High_Flow.mp3) | https://opengameart.org/content/cc0-nature-rain-water-ambiences-11-long-field-recordings-%C2%B7-52-min | yorgen (AustralWaves) |
| beds/surf.mp3 (from the pack: 05_Ocean_Surf_Chuburna.mp3) | https://opengameart.org/content/cc0-nature-rain-water-ambiences-11-long-field-recordings-%C2%B7-52-min | yorgen (AustralWaves) |
| beds/night-river.mp3 (from the pack: 09_Night_River_Crickets_Frogs.mp3) | https://opengameart.org/content/cc0-nature-rain-water-ambiences-11-long-field-recordings-%C2%B7-52-min | yorgen (AustralWaves) |
| beds/birds.ogg | https://opengameart.org/content/ambient-bird-sounds | isaiah658 |
| beds/crickets.mp3 | https://opengameart.org/content/crickets-ambient-noise-loopable | Wolfgang_ |
| beds/trot.ogg | https://opengameart.org/content/horse-trotting | EZduzziteh |
| shots/bird-call.wav | https://opengameart.org/content/bird-chirping-sounds | syncopika |
| named/thunderclap.ogg (from the pack: sfx100v2_thunder_01.ogg) | https://opengameart.org/content/100-cc0-sfx-2 | rubberduck |
| named/crow.wav | https://opengameart.org/content/crow-caw | zeroisnotnull |
| named/crowd.ogg | https://opengameart.org/content/crowd-shoutingspeaking-ambience | StarNinjas |
| beds/rain.ogg (from the pack: 4.ogg) | https://opengameart.org/content/rain-loopable | Ylmir |
| beds/steam.ogg (from the pack: sfx100v2_loop_ambient_01.ogg) | https://opengameart.org/content/100-cc0-sfx-2 | rubberduck |
| shots/gust.ogg (from the pack: gust.ogg) | https://opengameart.org/content/25-sounds-from-avalanche-minigame | fvcalderan |
| named/howl.ogg (from the pack: howl.ogg) | https://opengameart.org/content/25-sounds-from-avalanche-minigame | fvcalderan |
| shots/wood-creak.ogg (from the pack: sfx100v2_wood_02.ogg) | https://opengameart.org/content/100-cc0-sfx-2 | rubberduck |
| shots/gull.wav | https://opengameart.org/content/solo-seagull-sound-effects | Rango Mango |
| named/scream.wav | https://opengameart.org/content/girly-scream | KasunL |
| named/door-close.wav (from the pack: door_close.wav) | https://opengameart.org/content/various-sound-effects | laleksic |
| spots/fire.wav (made: fire.wav six times louder, one channel) | https://opengameart.org/content/fireplace-sound-loop | PagDev |
| spots/drips.wav (made: ten single drops over 23 seconds, water-drop-02.wav and water-drop-03.wav from the pack) | https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx | Vehicle |
| spots/mill-wheel.wav (from the pack: as_r_waterfall.wav) | https://opengameart.org/content/nhfea-sound | Roars Games |

Fourteen more sounds (a rooster, a cow, a horse, a growl, applause, a church bell, burps, a hiccup, a cough, talk, coins)
are not in this folder: the game plays them straight out of the WFRP4e - Sounds pack (`Data/modules/wfrp4e-sounds`,
https://github.com/nPocToI4eJI/wfrp4e-sounds; its page says its sounds are from Freesound, CC0, and Pixabay). Which
file is which is in `sound-beds.json` (`pack`).

## Fight sounds (spec #174, Build 2), picked 2026-12-31

What the WFRP4e - Sounds pack has nothing for: a gun and a cannon. CC0 from OpenGameArt.org, fetched and checked by the
same tool; the list that counts is `FETCH` in the narrator module's `effects-sounds.js`. Judged the same way. Every other
sound of a fight, a spell or a prayer is played straight out of the pack.

| File | Source page | Author |
|---|---|---|
| fights/gun-1.ogg (from the pack: bang_06.ogg) | https://opengameart.org/content/25-cc0-bang-firework-sfx | rubberduck |
| fights/gun-2.ogg (from the pack: bang_01.ogg) | https://opengameart.org/content/25-cc0-bang-firework-sfx | rubberduck |
| fights/gun-3.ogg (from the pack: fw_06.ogg) | https://opengameart.org/content/25-cc0-bang-firework-sfx | rubberduck |
| fights/cannon.ogg | https://opengameart.org/content/cannon-fire | Thimras |
