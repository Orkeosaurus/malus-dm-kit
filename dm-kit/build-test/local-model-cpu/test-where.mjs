// Gemma on the processor when the graphics card is full (2026-11-20, thread "Get Gemma loading reliably during
// games"): the PC step's live test. It runs test-where.py with the bridge's own Python, which:
//   A. says what holds the graphics card now (nvidia-smi and Windows' per-process GPU memory counters);
//   B. times Gemma on the processor on a spare port (5003): load, video memory used, six chat-screen calls and one
//      scribe-sized notes call, then stops it;
//   C. with the card filled by a second copy of Gemma on port 5004, switches the bridge's scribe off and on and
//      checks the bridge's own model comes up on the processor;
//   D. with the card free, switches it off and on again (the card), then fills the card and checks the bridge
//      moves its model to the processor by itself within a few minutes.
// Run from the clone's top folder, after `node tools/game-on.mjs` printed off and after the bridge was restarted
// on the new code (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`), with Foundry open:
//   node dm-kit/build-test/local-model-cpu/test-where.mjs
//   node dm-kit/build-test/local-model-cpu/test-where.mjs --bench-only     A and B only (touches no running thing)
// It writes no repo file (its own files go to a temp folder) and changes nothing in the Foundry world. Foundry may
// stutter for a minute or two while the card is filled in C and D. It leaves the bridge's model running on the
// processor; the bridge stops it after 30 minutes with no game, as always. Prints PASS / FAIL / INFO lines and
// exits 1 if a check failed. Windows only.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY = "C:\\Users\\daldr\\AppData\\Local\\Programs\\Python\\Python310\\python.exe";   // the bridge's Python
const r = spawnSync(fs.existsSync(PY) ? PY : "python", ["-u", path.join(HERE, "test-where.py"), ...process.argv.slice(2)],
  { stdio: "inherit", windowsHide: true });
process.exit(r.status ?? 1);
