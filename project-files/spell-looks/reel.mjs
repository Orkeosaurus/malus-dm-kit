// The video of every spell's look, last step (issue #180): the full reel, or the short trailer, from render.py's films.
//   node project-files/spell-looks/reel.mjs <plan.json> <folder of films> <out.mp4> [--trailer | --areas]
// The reel: a card for each Wind, its hand-picked spells one by one with their names, then its kinds of spell four to a page with
// the spells that wear them; the gods, the miscasts, and what the pack has no picture for (gaps.json). Every section is a
// chapter. The trailer: the best of each Wind, about 70 seconds. --areas: the areas at their true size (#178 Build 3), four to a
// page, from plan.mjs --areas. Silent: spells have no sound. The letters are the trailer's
// (/mnt/project-files/trailer/source/fonts). Needs ffmpeg and Playwright's Chromium.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { promisify } from "node:util";

const run = promisify(execFile);
const args = process.argv.slice(2).filter((a) => !a.startsWith("--")), short = process.argv.includes("--trailer"), wide = process.argv.includes("--areas");
const [planFile, films, out] = args;
if (!planFile || !films || !out) { console.log("usage: node reel.mjs <plan.json> <folder of films> <out.mp4> [--trailer | --areas]"); process.exit(2); }
const FONTS = "/mnt/project-files/trailer/source/fonts", FPS = 30, W = 1920, H = 1080;
const plan = JSON.parse(fs.readFileSync(planFile, "utf8")), secs = JSON.parse(fs.readFileSync(path.join(films, "secs.json"), "utf8"));
const gaps = JSON.parse(fs.readFileSync(new URL("./gaps.json", import.meta.url), "utf8"));
const lost = plan.filter((s) => !secs[s.id]);
if (lost.length) { console.log(`no film of ${lost.map((s) => s.id).join(", ")}`); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "reel-"));

// ---------- where to look: as close as the look allows ----------
function view(s, most = 1.6) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const add = (x, y, r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
  for (const [x, y] of s.tokens ?? []) add(x, y, 125);
  for (const f of s.field ?? []) add(...f.at, f.size * 0.75);     // an area: its people and its ring
  if (s.ring?.r) add(...s.ring.at, s.ring.r + 25);
  if (!s.field) for (const p of s.pieces) if (p.size) add(p.from.x, p.from.y, p.size[0] * 0.44);
  const zoom = Math.max(1, Math.min(most, W / (x1 - x0), H / ((y1 - y0) * 1.12))), w = W / zoom, h = H / zoom;
  const x = Math.max(0, Math.min(W - w, (x0 + x1) / 2 - w / 2)), y = Math.max(0, Math.min(H - h, (y0 + y1) / 2 - h * 0.46));
  return `crop=${Math.round(w / 2) * 2}:${Math.round(h / 2) * 2}:${Math.round(x)}:${Math.round(y)}`;
}

// ---------- captions and cards ----------
const font = (f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(FONTS, f)).toString("base64")})`;
const COLOUR = { fire: "#e4502c", heavens: "#58a8f0", metal: "#e9b93c", beasts: "#d58a34", life: "#5cc05a", light: "#f6f0dc", death: "#a566e8", shadow: "#a9a9b2", petty: "#e9d58a", hedgecraft: "#9cb54a",
  witchcraft: "#e0507a", necromancy: "#a9cc3a", daemonology: "#d83434", tzeentch: "#d272ec", nurgle: "#a8a83c", slaanesh: "#f07cc8", undivided: "#8a62e0", "big waaagh": "#58d840", "little waaagh": "#40d89a", "great maw": "#dc4c3c", marsh: "#5cc0a8", dark: "#8fc03c" };
const CSS = `@font-face{font-family:Disp;font-weight:700;src:${font("cinzel-latin-700-normal.woff2")}}
@font-face{font-family:Body;font-style:italic;src:${font("eb-garamond-latin-500-italic.woff2")}}
*{margin:0;box-sizing:border-box}html,body{width:1920px;height:1080px;overflow:hidden;background:transparent;color:#f3e7c6}
.shade{position:absolute;left:0;right:0;bottom:0;height:290px;background:linear-gradient(transparent,rgba(6,4,2,.86))}
.cap{position:absolute;left:96px;right:96px;bottom:54px}.cap small{display:block;font:700 36px Disp;letter-spacing:.12em;color:var(--c);text-transform:uppercase;text-shadow:0 2px 10px #000}
.cap h2{font:700 76px/1.1 Disp;letter-spacing:.02em;margin-top:4px;text-shadow:0 3px 18px #000,0 0 3px #000}
.cell{position:absolute;width:960px;height:540px;border:2px solid #0b0906;background:linear-gradient(transparent 62%,rgba(6,4,2,.88));padding:0 34px 20px;display:flex;flex-direction:column;justify-content:flex-end}
.cell h3{font:700 40px/1.15 Disp;color:var(--c);text-shadow:0 2px 10px #000,0 0 3px #000}.cell p{font:italic 31px/1.15 Body;text-shadow:0 2px 10px #000,0 0 3px #000}
.cell.words{background:#0b0906;justify-content:center;align-items:center;text-align:center}.cell.words p{font-size:38px}
.card{position:absolute;inset:0;background:#0b0906;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.card h1{font:700 112px/1.1 Disp;letter-spacing:.04em;color:var(--c)}.card i{display:block;width:220px;height:5px;background:#a3211a;margin:32px 0}.card p{font:italic 48px/1.3 Body;max-width:1500px}
.list{position:absolute;inset:0;background:#0b0906;padding:84px 120px}.list h1{font:700 60px Disp;margin-bottom:12px}.list>p{font:italic 38px/1.25 Body;margin-bottom:34px;color:#cdbf98}
.list div{display:grid;grid-template-columns:560px 1fr;gap:34px;align-items:baseline;border-top:1px solid #4a3d28;padding:15px 0}.list b{font:700 36px Disp;color:#e0a04a}.list span{font:italic 37px/1.2 Body}`;
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const require = createRequire(import.meta.url);
const root = process.env.NODE_PATH?.split(":")[0] ?? (await run("npm", ["root", "-g"])).stdout.trim();
const { chromium } = require(path.join(root, "playwright"));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: W, height: H } });
const jobs = [];
async function draw(body, colour = "#f3e7c6") {
  const file = path.join(tmp, `${String(jobs.length).padStart(3, "0")}.png`);
  await page.setContent(`<style>${CSS}</style><div style="--c:${colour}">${body}</div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: true });
  return file;
}
const colourOf = (s) => COLOUR[s.lore] ?? "#e0a04a";
const whole = async (html, long, part, colour) => jobs.push({ png: await draw(html, colour), secs: long, part });
const card = (html, ...rest) => whole(`<div class="card">${html}</div>`, ...rest);
const KINDS = { missile: "A spell that flies", ward: "A ward", self: "On oneself", touch: "A touch", curse: "A curse", bless: "A blessing", area: "Over an area" };
// one look, the whole screen: from: seconds into it; long: at most this
async function shot(s, { from = 0.2, long = 9, small = s.section, name = s.spell ?? (s.look === "kind" ? KINDS[s.kind] : s.title) } = {}) {
  const png = await draw(`<div class="shade"></div><div class="cap"><small>${esc(small)}</small><h2>${esc(name)}</h2></div>`, colourOf(s));
  jobs.push({ png, cells: [s], from, secs: Math.max(0.8, Math.min(long, secs[s.id] - from)), part: s.section });
}
const some = (l, n = 3) => (l?.length ? `${l.slice(0, n).join(", ")}${l.length > n ? `, ${l.length - n} more` : ""}` : "");
async function four(list, part, { words, from = 0.2 } = {}) {
  const at = (i) => `left:${(i % 2) * 960}px;top:${(i >> 1) * 540}px`;
  let html = list.map((s, i) => `<div class="cell" style="--c:${colourOf(s)};${at(i)}"><h3>${esc(s.look === "kind" ? KINDS[s.kind] : s.title)}</h3><p>${esc(wide ? s.line : some(s.like))}</p></div>`).join("");
  for (let i = list.length; i < 4; i++) html += `<div class="cell words" style="${at(i)}"><p>${i === list.length ? esc(words ?? "") : ""}</p></div>`;
  jobs.push({ png: await draw(html), cells: list, grid: true, from, secs: Math.max(...list.map((s) => secs[s.id])) - from, part });
}

const sections = [...new Set(plan.map((s) => s.section))], of = (x) => plan.filter((s) => s.section === x);
if (short) {
  const by = new Map(plan.map((s) => [s.id, s]));
  const pick = async (ids, long) => { for (const id of ids) { const s = by.get(id); if (!s) throw new Error(`no look ${id}`); const late = Math.min(...s.pieces.slice(1).map((p) => p.delay)) / 1000; await shot(s, { from: Math.max(0.2, late - 0.45), long }); } };
  await card(`<h1>Spell effects</h1><i></i><p>86 spells with a look of their own, and a set for every Wind and god</p>`, 2.6, "Spell effects");
  await pick(["spell-fire-crown-of-flame", "spell-fire-great-fires-of-u-zhul", "spell-fire-burning-head", "spell-heavens-comet-of-casandora", "spell-heavens-t-essla-s-arc", "spell-metal-gilded-cage", "spell-metal-golden-touch",
    "spell-beasts-flock-of-doom", "spell-beasts-amber-talons", "spell-life-forest-of-thorns", "spell-life-geyser", "spell-light-banishment", "spell-light-net-of-amyntok", "spell-death-soul-vortex", "spell-death-scythe-of-shyish",
    "spell-shadow-pit-of-tarnus", "spell-shadow-choking-shadows"], 2.35);
  await pick(["spell-necromancy-raise-dead", "spell-witchcraft-the-evil-eye", "spell-daemonology-octagram", "spell-tzeentch-tzeentch-s-firestorm", "spell-nurgle-area", "spell-slaanesh-area", "spell-big-waaagh-foot-of-gork", "spell-little-waaagh-curse-of-da-bad-moon", "spell-great-maw-area"], 2.1);
  await four(["prayer-sigmar", "prayer-ulric", "prayer-morr", "prayer-rhya"].map((id) => by.get(id)), "Prayers");
  await card(`<h1>${plan.length} looks</h1><i></i><p>The full reel shows every one</p>`, 2.4, "End");
} else if (wide) {
  await card(`<h1>Areas at their true size</h1><i></i><p>The thin ring is the book’s own width. In the game it stays on the map only while the area lasts.</p>`, 4, "Areas at their true size");
  for (const x of sections) {
    const all = of(x), line = all.every((s) => s.line === all[0].line) ? all[0].line : "";   // said once, on the card
    if (line) for (const s of all) s.line = "";
    await card(`<h1>${esc(x)}</h1><i></i><p>${esc(line[0]?.toUpperCase() ?? "")}${esc(line.slice(1))}</p>`, 1.8, x);
    for (let i = 0; i < all.length; i += 4) await four(all.slice(i, i + 4), x, { from: 0 });
  }
  await card(`<h1>That is all ${plan.length}</h1><i></i><p>Name any you want changed.</p>`, 3, "End");
} else {
  await card(`<h1>Every spell’s look</h1><i></i><p>${plan.length} looks. Hand-picked spells first in each Wind, then its kinds of spell.</p>`, 3.2, "Every spell's look");
  for (const x of sections) {
    const all = of(x), named = all.filter((s) => s.look === "name"), rest = all.filter((s) => s.look !== "name"), colour = colourOf(all[0]);
    const same = new RegExp(`^(the )?${x.replace(/^the /i, "")}$|^none`, "i");   // a second line that only says the title again, or that there is no Wind
    const line = { "Arcane spells": "Any wizard’s, in the caster’s own Wind", Miscasts: "A crackle in the Wind’s own colour", Prayers: "One small look for each god" }[x] ?? (same.test(all.find((s) => s.look === "kind")?.line) ? "" : all.find((s) => s.look === "kind")?.line ?? "");
    await card(`<h1>${esc(x)}</h1><i></i><p>${esc(line)}</p>`, 1.5, x, x === "Arcane spells" ? undefined : colour);
    for (const s of named) await shot(s, { small: x === "Arcane spells" ? `Arcane, cast here in the ${plan.find((o) => o.lore === s.lore && o.look === "kind")?.section ?? s.lore}` : x });
    const order = ["missile", "touch", "curse", "bless", "ward", "self", "area"];
    const kinds = rest.every((s) => s.look === "kind") ? order.map((k) => rest.find((s) => s.kind === k)).filter(Boolean) : rest;
    for (let i = 0; i < kinds.length; i += 4) await four(kinds.slice(i, i + 4), x, { words: rest[0].look === "kind" ? `Every other spell of ${/^Lore/.test(x) ? "this Lore" : "this kind of magic"} wears one of these` : "" });
  }
  for (const [title, list] of [["Spells", gaps.spells], ["Gods", gaps.gods]])
    await whole(`<div class="list"><h1>No picture for it in the pack: ${title.toLowerCase()}</h1><p>Each has the stand-in you just saw. A prompt for ChatGPT is ready for each, if you want the real thing.</p>${list.map((g) => `<div><b>${esc(g.name)}</b><span>${esc(g.want)}. Now: ${esc(g.now)}.</span></div>`).join("")}</div>`, 9, "Not in the pack");
  await card(`<h1>That is all ${plan.length}</h1><i></i><p>Name any you want changed.</p>`, 3, "Not in the pack");
}
await browser.close();

// ---------- the pieces, then one film ----------
const X264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", short ? "22" : "25", "-threads", "1", "-pix_fmt", "yuv420p", "-r", String(FPS), "-video_track_timescale", "15360", "-an"];
async function piece(j, i) {
  j.out = path.join(tmp, `${String(i).padStart(3, "0")}.mp4`);
  const n = Math.round(j.secs * FPS), inputs = [], end = "format=yuv420p";
  let graph;
  if (!j.cells) { inputs.push("-loop", "1", "-framerate", String(FPS), "-i", j.png); graph = `[0:v]fade=t=in:d=0.2,fade=t=out:st=${(j.secs - 0.2).toFixed(2)}:d=0.2,${end}[o]`; }
  else {
    for (const s of j.cells) inputs.push("-i", path.join(films, `${s.id}.mp4`));
    inputs.push("-i", j.png);
    const [w, h] = j.grid ? [960, 540] : [W, H];
    const cell = (s, k) => `[${k}:v]trim=start=${j.from},setpts=PTS-STARTPTS,${view(s, j.grid ? 1.9 : 1.6)},scale=${w}:${h}:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=5[c${k}]`;
    graph = j.cells.map(cell).join(";");
    if (j.grid) {
      graph += `;color=0x0b0906:s=${W}x${H}:r=${FPS}[g0]`;
      j.cells.forEach((_, k) => { graph += `;[g${k}][c${k}]overlay=${(k % 2) * 960}:${(k >> 1) * 540}[g${k + 1}]`; });
      graph += `;[g${j.cells.length}][${j.cells.length}:v]overlay=0:0,${end}[o]`;
    } else graph += `;[c0][1:v]overlay=0:0,${end}[o]`;
  }
  await run("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", graph, "-map", "[o]", "-frames:v", String(n), ...X264, j.out]);
  j.secs = n / FPS;
}
const queue = jobs.map((j, i) => [j, i]);
await Promise.all(Array.from({ length: 4 }, async () => { for (let q; (q = queue.shift());) await piece(...q); }));
let t = 0;
const marks = [];
for (const j of jobs) { if (marks.at(-1)?.p !== j.part) marks.push({ p: j.part, at: Math.round(1000 * t) }); t += j.secs; }
fs.writeFileSync(path.join(tmp, "list.txt"), jobs.map((j) => `file '${j.out}'`).join("\n"));
fs.writeFileSync(path.join(tmp, "meta.txt"), `;FFMETADATA1\ntitle=${short ? "Spell effects" : wide ? "Areas at their true size" : "Every spell's look"}\n${short ? "" : marks.map((m, k) => `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${m.at}\nEND=${marks[k + 1]?.at ?? Math.round(1000 * t)}\ntitle=${m.p}\n`).join("")}`);
await run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "list.txt"), "-i", path.join(tmp, "meta.txt"), "-map_metadata", "1", "-map", "0:v", "-c", "copy", "-movflags", "+faststart", out]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${out}: ${t.toFixed(1)} s, ${jobs.length} pieces, ${(fs.statSync(out).size / 1048576).toFixed(1)} MB`);
if (!short) for (const m of marks) console.log(`${Math.floor(m.at / 60000)}:${String(Math.floor(m.at / 1000) % 60).padStart(2, "0")} ${m.p}`);
