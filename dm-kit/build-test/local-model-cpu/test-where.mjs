// Gemma on the processor when the graphics card is full (2026-11-20, thread "Get Gemma loading reliably during
// games"): the PC step's live test of the "auto" setting. NOT IN USE: Dustin, 2026-11-20, "no dont put it on the
// cpu", so the setting is "always" and C is skipped; kept for the numbers and a later choice of his. It runs test-where.py with the bridge's own Python, which:
//   A. says what holds the graphics card now (nvidia-smi and Windows' per-process GPU memory counters);
//   B. times Gemma on the processor on a spare port (5003): load, video memory used, six chat-screen calls and one
//      scribe-sized notes call, then stops it;
//   C. with the card filled by a second copy of Gemma on port 5004, switches the bridge's scribe off and on and
//      checks the bridge's own model comes up on the processor;
//   D. starts a test copy on the card (port 5003), fills the card with the second copy, and checks the test copy
//      moves to the processor by itself (it looks every 10 s here, every 60 s in the bridge) below the real floor.
// Run from the clone's top folder, after `node tools/game-on.mjs` printed off and after the bridge was restarted
// on the new code (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`), with Foundry open:
//   node dm-kit/build-test/local-model-cpu/test-where.mjs
//   node dm-kit/build-test/local-model-cpu/test-where.mjs --bench-only     A and B only (touches no running thing)
// 2026-11-20 first run: all passed but the move (D), because the bridge's floor was 300 MB and Windows kept 324 MB
// free with the card overfull; the floor is 500 MB now and D runs on a test copy instead of the bridge's model.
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
