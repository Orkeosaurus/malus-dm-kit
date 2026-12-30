---
name: sound-judging-rule
description: Dustin's rule: a sound-labelling model judges every sound file before it is used; how to run it
metadata:
  type: project
---

**RULE (Dustin, 2026-12-30 3:20 AM ET, thread "Add background sounds to the game"): "have it judge every sound", "note
that as a rule".** Claude cannot hear. So every sound file that goes into the game (a picked ambient file, a pack's
sounds, a named sound, later builds' files too) is first run through a sound-labelling model, and a file the model
does not hear as what its name says is replaced or told to Dustin plainly. The model's word is a check, not a taste:
whether it sounds good stays with his ears (the "Sounds" macro).

How (cloud, 12-30): YAMNet (521 AudioSet labels), the small tflite file from
`https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite`, labels from
`raw.githubusercontent.com/tensorflow/models/master/research/audioset/yamnet/yamnet_class_map.csv`; `pip install
ai-edge-litert numpy`; ffmpeg turns each file into 16 kHz mono; normalise quiet files first. Both hosts are on the
cloud's allowed list. It labels in windows of about a second: read the top labels and the share of windows with
Speech, Music or Vehicle.

What it caught on its first run: a "steamboat engine" that is a train with a horn, a "horn" that is synthesizer music,
a "bell" that is a bicycle bell, a "scream" that is a whoosh.

Related: [[background-sounds-build]], [[module-vetting]]
