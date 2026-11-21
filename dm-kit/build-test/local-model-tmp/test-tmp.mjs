// KoboldCpp unpacks on J: and leaves nothing behind (2026-11-20, thread "Get Gemma loading reliably during
// games"). KoboldCpp unpacks about 1 GB on every start; forced stops left ten such folders in C:'s temp folder and
// filled C:. Now local_model.py points its TMP and TEMP at Malus DM\local-model\koboldcpp-tmp and deletes unpack
// folders nothing uses after each stop. This runs test-tmp.py with the bridge's Python, which switches the
// scribe off and on through the bridge (as the panel's Scribe switch does) and checks: the unpack folder is on J:,
// nothing new lands in C:'s temp folder, a sweep never touches a running server's folder, and the folder is gone
// after a stop. It deletes nothing in C:'s temp folder. It needs the bridge restarted on the new code first
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and room on the graphics card for Gemma; it leaves the
// scribe switched on. It takes up to about seven minutes (it waits until the folder is old enough to sweep).
// Run from the clone's top folder after `node tools/game-on.mjs` printed off:
//   node dm-kit/build-test/local-model-tmp/test-tmp.mjs
// Prints PASS / FAIL / INFO lines and exits 1 if a check failed. Windows only.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY = "C:\\Users\\daldr\\AppData\\Local\\Programs\\Python\\Python310\\python.exe";   // the bridge's Python
const r = spawnSync(fs.existsSync(PY) ? PY : "python", ["-u", path.join(HERE, "test-tmp.py")], { stdio: "inherit", windowsHide: true });
process.exit(r.status ?? 1);
