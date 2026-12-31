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
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/effects.js";
import * as D from "../../dm-kit/voice/foundry-module/malus-narrator/effects-data.js";
import * as L from "../../dm-kit/voice/foundry-module/malus-narrator/spell-looks.js";
import { shots } from "../../dm-kit/build-test/effects-video/shots.mjs";

const run = promisify(execFile);
const [dir, out, better] = process.argv.slice(2);
if (!dir || !out) { console.log("usage: node cut.mjs <folder of clips> <out.mp4> [folder of better takes]"); process.exit(2); }
const FONTS = "/mnt/project-files/trailer/source/fonts", FPS = 30, CARD = 1.3, TITLE = 2.6;
const read = (d) => JSON.parse(fs.readFileSync(path.join(d, "clips.json"), "utf8")).shots.map((s) => ({ ...s, from: s.file && path.join(d, s.file) }));
const byId = new Map(read(dir).map((s) => [s.id, s]));
if (better) for (const s of read(better)) if (s.file) byId.set(s.id, s);
const list = [...byId.values()].filter((s) => s.file).sort((a, b) => a.n - b.n);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fxcut-"));

// ---------- how close, how long ----------
// The film is wide, so every effect fits; the cut moves in to where its kind of effect plays: [times closer, middle across, middle down].
const VIEW = { "How a blow lands": [1.7, 0.49, 0.55], Weapons: [1.7, 0.49, 0.55], "Teeth and claws": [1.7, 0.53, 0.55], "Shots and throws": [1.5, 0.52, 0.48],
  "On a token": [1.6, 0.5, 0.55], "The DM's own": [2, 0.5, 0.54] };
const MAGIC = [1.7, 0.46, 0.545];   // every lore's part, the prayers and the miscasts (a shot with a look)
const VIEW_OF = { ablaze: [2.4, 0.5, 0.55], "named-lightning-bolt": [1.5, 0.52, 0.55] };
// Gone in under about half a second: these play once as in the game, then once more at half speed, and the caption says so.
const TWICE = new Set(["named-sparks", "named-flash", "named-blood", "named-lightning", "wrath"]);
// These two begin while the long one before them is still fading off the map (ms into the clip): they start once it has gone.
const START_AT = { "named-smoke": 700, "named-explosion": 300 };
// The screen shake moves the player's window, not the map's picture, so the film can't hold it (measured: not one pixel). The cut
// adds it with the game's own numbers (SHAKE in effects-data.js), from the moment the piece beside it in the shot's plan showed.
const game = shots(E, D, L), plans = new Map(game.map((s) => [s.id, s.plan])), looks = new Set(game.filter((s) => s.look).map((s) => s.id));
function shakeOf(s, a) {
  const plan = plans.get(s.id) ?? [], k = plan.findIndex((p) => p.part === "shake");
  if (k < 0) return null;
  const beside = plan.slice(0, k).findLast((p) => p.file), m = s.made.find((x) => x.file.startsWith(beside.file));
  return m && { ...D.SHAKE[plan[k].kind], from: m.at / 1000 - a };
}
const LONG = 5, FADE = 0.7;   // one still playing when its film was cut (timedOut) shows this many seconds, then fades back to the bare map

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
  const caption = (line, name) => draw(`<div class="shade"></div><div class="cap"><small>${esc(s.section)}</small><h2>${esc(s.title)}</h2><p>${esc(line)}</p></div>`, path.join(tmp, `${name}.png`));
  const png = await caption(s.line.toLowerCase() === s.title.toLowerCase() ? "" : s.line, s.id);
  // from a little before the first animation shows to a little after the last has gone
  const first = Math.min(...s.made.map((m) => m.at), s.played + 1000), a = (START_AT[s.id] ?? Math.max(0, first - 350)) / 1000, b = Math.min(s.length, s.over + 250) / 1000;
  const [zoom, x, y] = VIEW_OF[s.id] ?? VIEW[s.section] ?? (looks.has(s.id) ? MAGIC : [1, 0.5, 0.5]), name = `${String(s.n).padStart(3, "0")}-b-${s.id}`;
  const shake = shakeOf(s, a), jolt = (seed) => (shake ? `+if(between(t,${shake.from.toFixed(3)},${(shake.from + shake.duration / 1000).toFixed(3)}),${(shake.strength / zoom).toFixed(2)}*sin(n*${seed})*(1-(t-${shake.from.toFixed(3)})/${shake.duration / 1000}),0)` : "");
  const near = `crop=iw/${zoom}:ih/${zoom}:'iw*${(x - 0.5 / zoom).toFixed(4)}${jolt(127.1)}':'ih*${(y - 0.5 / zoom).toFixed(4)}${jolt(311.7)}'`;
  const job = { name, clip: s.from, a, secs: Math.max(1.4, s.timedOut ? Math.min(LONG, b - a) : b - a), png, part: s.section, near, fade: s.timedOut };
  jobs.push(job);
  if (TWICE.has(s.id)) jobs.push({ ...job, name: `${name}-slow`, slow: 2, secs: 2 * job.secs, png: await caption([s.line, "again, at half speed"].filter(Boolean).join(", "), `${s.id}-slow`) });
  i++;
}
await browser.close();

// ---------- the pieces, four at a time, then one film ----------
const X264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", String(FPS), "-video_track_timescale", "15360", "-an"];
function film(j) {
  const look = `${j.near},scale=1920:1080:flags=lanczos:out_range=tv,setsar=1,format=yuv420p`, moving = `trim=start=${j.a.toFixed(3)},setpts=${j.slow ?? 1}*(PTS-STARTPTS),fps=${FPS},${look},tpad=stop_mode=clone:stop_duration=3`;
  if (!j.fade) return `[0:v]${moving}[v];[v][1:v]overlay=0:0[o]`;
  const bare = `trim=start=${j.a.toFixed(3)},setpts=PTS-STARTPTS,fps=${FPS},trim=end_frame=1,${look},tpad=stop_mode=clone:stop_duration=3`;   // its first frame: the map before the effect
  return `[0:v]split[m][s];[m]${moving},trim=duration=${j.secs.toFixed(3)},setpts=PTS-STARTPTS[v];[s]${bare}[b];[v][b]xfade=transition=fade:duration=${FADE}:offset=${(j.secs - FADE - 0.3).toFixed(3)}[f];[f][1:v]overlay=0:0[o]`;
}
async function piece(j) {
  j.out = path.join(tmp, `${j.name}.mp4`);
  const n = Math.round(j.secs * FPS);
  const args = j.clip
    ? ["-i", j.clip, "-i", j.png, "-filter_complex", film(j), "-map", "[o]"]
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
