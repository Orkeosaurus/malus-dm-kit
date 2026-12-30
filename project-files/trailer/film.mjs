// Films the trailer's page (trailer.html) by stepping its clock: brief project-files/briefs/trailer.md. Runs in a
// cloud thread (Playwright and Chromium are there), never on the PC. The page needs its fonts/ and img/ folders
// beside it: they are in the project's shared files, /mnt/project-files/trailer/source/.
//   node film.mjs <trailer.html> info <cues.json>           the length and the sound cues, written as JSON
//   node film.mjs <trailer.html> stills <dir> 3.4,12,40     one JPEG at each of those seconds, to look at
//   node film.mjs <trailer.html> frames <dir> <from> <to>   every frame from..to (30 a second), as <dir>/00000.jpg
// Four `frames` runs side by side, a quarter of the frames each, film 72 seconds in about a minute. Then:
//   ffmpeg -framerate 30 -i <dir>/%05d.jpg -i <sound> -c:v libx264 -crf 23 -pix_fmt yuv420p -c:a aac -shortest out.mp4
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");   // the cloud container's own, found as require finds it

const [page_, mode, a, b, c] = process.argv.slice(2);
if (!page_ || !["info", "stills", "frames"].includes(mode)) { console.log("usage: node film.mjs <trailer.html> info|stills|frames ..."); process.exit(1); }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.error("PAGE ERROR", e.message));
await page.goto(pathToFileURL(path.resolve(page_)).href);
await page.evaluate(() => window.ready);
const info = await page.evaluate(() => ({ total: window.TOTAL, cues: window.CUES, fps: window.FPS, songFrom: window.SONG_FROM }));
const shot = async (t, file, quality) => { await page.evaluate((s) => window.setTime(s), t); await page.screenshot({ path: file, type: "jpeg", quality }); };
if (mode === "info") { fs.writeFileSync(a, JSON.stringify(info)); console.log(`${info.total} s, ${info.cues.length} cues, ${Math.round(info.total * info.fps)} frames`); }
if (mode === "stills") { fs.mkdirSync(a, { recursive: true }); for (const t of b.split(",").map(Number)) await shot(t, path.join(a, `t${t.toFixed(2).padStart(6, "0")}.jpg`), 80); }
if (mode === "frames") { fs.mkdirSync(a, { recursive: true }); for (let f = Number(b); f < Number(c); f++) await shot(f / info.fps, path.join(a, `${String(f).padStart(5, "0")}.jpg`), 93); }
await browser.close();
