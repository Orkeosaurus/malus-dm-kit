// Cuts the video of every map effect (Dustin, 2026-12-30) from the clips film.mjs made on the PC. In the cloud:
//   node project-files/effects-video/cut.mjs <folder with clips.json and the .webm files> <out.mp4> [folder of better takes]
// Each clip is trimmed to its effect and wears its name (captions drawn by the page below, in the trailer's letters:
// /mnt/project-files/trailer/source/fonts), with a short card before each part and the parts as chapters in the file. No
// sound: the effects have none. A folder of better takes, when given, wins shot by shot. Needs ffmpeg and Playwright's Chromium.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { promisify } from "node:util";

const run = promisify(execFile);
const [dir, out, better] = process.argv.slice(2);
if (!dir || !out) { console.log("usage: node cut.mjs <folder of clips> <out.mp4> [folder of better takes]"); process.exit(2); }
const FONTS = "/mnt/project-files/trailer/source/fonts", FPS = 30, CARD = 1.3, TITLE = 2.6;
const read = (d) => JSON.parse(fs.readFileSync(path.join(d, "clips.json"), "utf8")).shots.map((s) => ({ ...s, from: s.file && path.join(d, s.file) }));
const byId = new Map(read(dir).map((s) => [s.id, s]));
if (better) for (const s of read(better)) if (s.file) byId.set(s.id, s);
const list = [...byId.values()].filter((s) => s.file).sort((a, b) => a.n - b.n);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fxcut-"));

// ---------- the captions and cards ----------
const font = (f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(FONTS, f)).toString("base64")})`;
const CSS = `@font-face{font-family:Disp;font-weight:700;src:${font("cinzel-latin-700-normal.woff2")}}
@font-face{font-family:Body;font-style:italic;src:${font("eb-garamond-latin-500-italic.woff2")}}
*{margin:0;box-sizing:border-box}html,body{width:1920px;height:1080px;overflow:hidden;background:transparent;color:#f3e7c6}
.shade{position:absolute;left:0;right:0;bottom:0;height:330px;background:linear-gradient(transparent,rgba(6,4,2,.86))}
.cap{position:absolute;left:96px;right:96px;bottom:64px}.cap small{display:block;font:700 27px Disp;letter-spacing:.16em;color:#e0a04a;text-transform:uppercase;text-shadow:0 2px 10px #000}
.cap h2{font:700 72px/1.1 Disp;letter-spacing:.02em;margin-top:6px;text-shadow:0 3px 18px #000,0 0 3px #000}
.cap p{font:italic 42px/1.15 Body;margin-top:4px;min-height:48px;text-shadow:0 2px 12px #000,0 0 3px #000}
.card{position:absolute;inset:0;background:#0b0906;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.card h1{font:700 118px/1.1 Disp;letter-spacing:.04em}.card h1.part{font-size:92px}.card i{display:block;width:220px;height:5px;background:#a3211a;margin:34px 0}
.card p{font:italic 50px Body}`;
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const require = createRequire(import.meta.url);
const root = process.env.NODE_PATH?.split(":")[0] ?? (await run("npm", ["root", "-g"])).stdout.trim();
const { chromium } = require(path.join(root, "playwright"));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const draw = async (body, file) => {
  await page.setContent(`<style>${CSS}</style>${body}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: true });
  return file;
};
const jobs = [];
const card = async (html, secs, name) => { const png = await draw(`<div class="card">${html}</div>`, path.join(tmp, `${name}.png`)); jobs.push({ name, secs, png }); };
const parts = [...new Set(list.map((s) => s.section))];
await card(`<h1>Every effect on the map</h1><i></i><p>${list.length} shots, filmed in Foundry</p>`, TITLE, "000-title");
let i = 0;
for (const s of list) {
  if (s.section !== list[i - 1]?.section) await card(`<h1 class="part">${esc(s.section)}</h1><i></i>`, CARD, `${String(s.n).padStart(3, "0")}-a-part`);
  const png = await draw(`<div class="shade"></div><div class="cap"><small>${esc(s.section)}</small><h2>${esc(s.title)}</h2><p>${esc(s.line)}</p></div>`, path.join(tmp, `${s.id}.png`));
  // from a little before the first animation shows to a little after the last has gone
  const first = Math.min(...s.made.map((m) => m.at), s.played + 1000), a = Math.max(0, first - 350) / 1000, b = Math.min(s.length, s.over + 250) / 1000;
  jobs.push({ name: `${String(s.n).padStart(3, "0")}-b-${s.id}`, clip: s.from, a, secs: Math.max(1.4, b - a), png, part: s.section });
  i++;
}
await browser.close();

// ---------- the pieces, four at a time, then one film ----------
const X264 = ["-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), "-video_track_timescale", "15360", "-an"];
async function piece(j) {
  j.out = path.join(tmp, `${j.name}.mp4`);
  const n = Math.round(j.secs * FPS);
  const args = j.clip
    ? ["-i", j.clip, "-i", j.png, "-filter_complex", `[0:v]fps=${FPS},trim=start=${j.a.toFixed(3)},setpts=PTS-STARTPTS,scale=1920:1080:flags=lanczos:out_range=tv,format=yuv420p,tpad=stop_mode=clone:stop_duration=3[v];[v][1:v]overlay=0:0[o]`, "-map", "[o]"]
    : ["-loop", "1", "-framerate", String(FPS), "-i", j.png, "-vf", `fade=t=in:d=0.2,fade=t=out:st=${(j.secs - 0.2).toFixed(2)}:d=0.2,scale=out_range=tv,format=yuv420p`];
  await run("ffmpeg", ["-v", "error", "-y", ...args, "-frames:v", String(n), ...X264, j.out]);
  j.secs = n / FPS;
}
const queue = [...jobs];
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = queue.shift());) await piece(j); }));
let t = 0;
const marks = [];
for (const j of jobs) { const p = j.part; if (p && marks.at(-1)?.p !== p) marks.push({ p, at: Math.round(1000 * (marks.length ? t - CARD : 0)) }); t += j.secs; }
fs.writeFileSync(path.join(tmp, "list.txt"), jobs.map((j) => `file '${j.out}'`).join("\n"));
fs.writeFileSync(path.join(tmp, "meta.txt"), `;FFMETADATA1\ntitle=Every effect on the map\n${marks.map((m, k) => `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${m.at}\nEND=${marks[k + 1]?.at ?? Math.round(1000 * t)}\ntitle=${m.p}\n`).join("")}`);
await run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "list.txt"), "-i", path.join(tmp, "meta.txt"), "-map_metadata", "1", "-map", "0:v", "-c", "copy", "-movflags", "+faststart", out]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${out}: ${t.toFixed(1)} s, ${list.length} shots in ${parts.length} parts, ${(fs.statSync(out).size / 1048576).toFixed(1)} MB`);
