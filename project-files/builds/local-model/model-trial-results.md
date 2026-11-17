# Local model trial, 2026-11-17 (DM Helper chat screen + scribe)

PC: RTX 5060 8151 MiB, Foundry open. KoboldCpp 1.123.1 on port 5002, 8192 context, all layers on the GPU, flash attention, 8-bit KV cache. Raw results on the PC: `J:\warhammer fantasy roleplay\build-test\model-trial\`.

| | Gemma 4 E4B Q4_K_M | Qwen 3.5 4B Q4_K_M |
|---|---|---|
| File | 4,977,171,584 bytes | 3,013,027,808 bytes |
| Video memory it needs (loaded minus idle) | about 3,950 MiB | about 3,470 to 3,560 MiB |
| Load | 29 s | 21 to 67 s |
| Writing speed | 51 tokens/s | 79 tokens/s |
| Needs special flags | no (KoboldCpp's own Gemma 4 adapter) | yes: `--jinja --jinja_kwargs {"enable_thinking": false}`, else it "thinks" and every short answer comes back empty |
| Chat screen, 42 cases | pass: 13/13 table talk held, no DM line missed, 41/42 as expected, median 100 ms, max 185 ms | pass (with the flags): 13/13 held, none missed, 40/42, median 141 ms, max 253 ms |
| Scribe notes, two real transcripts (every bullet read against the transcript) | 38 bullets, about 5 wrong, all in the rowdy tutorial (who punched whom, who was apologised to) | 48 bullets, about 6 wrong or embellished |
| Story-so-far entries | literal; 2 wrong statements | more flourish and invention, once the opposite of what was said; a "- - " formatting slip |

Rule from the brief: both pass the screen; then fewer unsupported lines wins; on a tie, less video memory. Verdict: **Gemma 4 E4B**, for the more literal notes and the faster screen, with no thinking workaround. It costs about 0.4 GB more video memory, so it runs with a smaller batch size (`--batchsize 128`).

## Gemma with `--batchsize 128` (the kept setting)

Needs about 3,525 MiB (idle 3,294, loaded 6,819 of 8,151), 53 tokens/s; chat screen still passes (13/13 held, none missed, 41/42, median 99 ms, max 213 ms); scribe transcripts in 39 s. The GPU compute buffer drops from 569 to 143 MiB. Launch line: `--usecublas --gpulayers 99 --contextsize 8192 --flashattention --quantkv 1 --batchsize 128 --skiplauncher --quiet`, `min_free_vram_mb` 3850 (need plus 300).

## Live test in the DM Helper (tutorial mode, 2026-11-17 11:21 to 11:28 PC time)

All passed: 75 unit tests on the PC's Python 3.10; no model process until the first message, ready 27 s after it; a table-talk question held with the safety mark (200 ms), a DM-directed line without "?" sent (74 ms); notes written during play, the test whisper in them word for word; after New the first prompt carried the scribe block (2,134 chars); idle stop after 2 minutes wrote the rollup, stopped the server and gave the video memory back (6,835 to 3,299 MiB used); the next message started it again in 23 s; the Scribe switch stopped it; the guard (min free set to 99999) gave "unavailable" with the reason and chat fell back to the plain rule. Frame timing in the hidden Foundry client while the model was writing flat out (GPU 74% average): 58.8 fps, p95 22.4 ms, the same as with no model (58.5 fps, 22.2 ms). Nothing ever on port 5001. Not checked: a real night with three people talking; how panning feels to a person.
