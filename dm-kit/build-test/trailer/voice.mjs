// The trailer's voice (brief project-files/briefs/trailer.md): one mp3 for each line of voice-lines.json, in the DM's
// narrator voice, made with edge-tts off the game. Never voice.py --say: that plays at the table. Run it on the PC
// from the clone's top folder:
//   node dm-kit/build-test/trailer/voice.mjs             every line (a clip that is there already is made again)
//   node dm-kit/build-test/trailer/voice.mjs --out <dir> another folder (default: the trailer's own, rec-lib.mjs HOME)
// Needs the PC's Python 3.10 with edge-tts (the one voice.py uses) and the internet. Prints one PASS or FAIL line a
// clip and exits 1 if any failed.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { HOME } from "./rec-lib.mjs";

const PYTHON = "C:\\Users\\daldr\\AppData\\Local\\Programs\\Python\\Python310\\python.exe";   // as ../game-programs.mjs
const HERE = path.dirname(fileURLToPath(import.meta.url));
const V = JSON.parse(fs.readFileSync(path.join(HERE, "voice-lines.json"), "utf8"));
const i = process.argv.indexOf("--out");
const out = i < 0 ? path.win32.join(HOME, "voice-cut2") : process.argv[i + 1];
if (!out) { console.log("FAIL --out needs a folder"); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const python = fs.existsSync(PYTHON) ? PYTHON : "python";

let fails = 0;
for (const line of V.lines) {
  const file = path.join(out, `${line.id}.mp3`);
  const r = spawnSync(python, ["-m", "edge_tts", "--voice", V.voice, `--rate=${V.rate}`, `--pitch=${V.pitch}`, "--text", line.text, "--write-media", file],
    { encoding: "utf8", windowsHide: true, timeout: 60000 });
  const bytes = fs.existsSync(file) ? fs.statSync(file).size : 0;
  if (r.status === 0 && bytes > 2000) console.log(`PASS ${line.id}: ${file} (${bytes} bytes)`);
  else { fails++; console.log(`FAIL ${line.id}: ${String(r.error?.message ?? r.stderr ?? "").trim().split("\n").pop() || `exit ${r.status}, ${bytes} bytes`}`); }
}
console.log(fails ? `${fails} clip(s) FAILED` : "all clips made");
process.exit(fails ? 1 : 0);
