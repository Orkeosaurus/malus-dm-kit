// The big ships' pictures, from Dustin's ChatGPT to their tokens (sailing, "The big ships' pictures", 2026-12-27). On the PC, from the
// clone's top folder:
//   node dm-kit/build-test/sailing/ship-pictures.mjs --take greatship,wolfship,...   which download is which ship, the newest so many of
//                                             his downloads "ChatGPT Image ....png" in the order they were saved: a list, nothing moved
//                                             his downloads "-" for one that is none of them (saved twice): it stays
//   ... --take greatship,wolfship,... --move  moves them to B:, Data\assets\ship-maps\malus-man-o-war\raw\<ship>.png (his "Yes, save the
//                                             ship pictures and move them to B"): copied, compared byte for byte, then taken out of Downloads
//   ... --cut                                 each raw picture is cut to its ship's outline beside raw\ as <ship>.webp, what ship-token.js SHIPS
//                                             names, its width by its height is printed (SHIPS' wide), and all lie on one sheet in the temp
//                                             folder to look at: is every bow up? In a hidden Edge of its own: no Foundry, nobody's window
// A ship's name is her picture's in SHIPS (greatship, bretonnian-galleon, nautilus). One there already is written over only with --again.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const MODULE = "dm-kit/voice/foundry-module/malus-narrator/ship-token.js";
export const DIR = "assets/ship-maps/malus-man-o-war";
// downloads: [{name, at: when it was saved}] ; ships: the names asked for, in the order they were saved -> [{ship, name}] | {error}
export function pair(downloads, ships, known) {
  const odd = ships.filter((s) => s !== "-" && !known.includes(s)), named = ships.filter((s) => s !== "-");
  if (odd.length) return { error: `no such ship: ${odd.join(", ")} (${known.join(", ")})` };
  if (new Set(named).size !== named.length) return { error: "a ship is named twice" };
  const mine = downloads.filter((d) => /^ChatGPT Image .*\.png$/i.test(d.name)).sort((a, b) => a.at - b.at).slice(-ships.length);
  if (mine.length < ships.length) return { error: `${ships.length} ships named, ${mine.length} pictures by ChatGPT in Downloads` };
  return ships.map((ship, i) => ({ ship, name: mine[i].name })).filter((x) => x.ship !== "-");
}
const sum = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
export function carry(from, to, again = false) {
  if (fs.existsSync(to) && !again) return { error: `${path.basename(to)} is there already (--again writes over it)` };
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  if (sum(from) !== sum(to)) return { error: `${path.basename(to)}: the copy differs, the download stays` };
  fs.unlinkSync(from);
  return { ok: true };
}

// in the hidden Edge's empty page. src: the raw picture as a data address; solid: the alpha from which a pixel is the ship and not a haze round her
async function cut({ ship, src, solid = 48 }) {
  const im = new Image();
  im.src = src;
  try { await im.decode(); } catch (e) { return { ship, error: `cannot be read (${e.message})` }; }
  const c = document.createElement("canvas"), W = c.width = im.naturalWidth, H = c.height = im.naturalHeight, g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const px = g.getImageData(0, 0, W, H).data;
  let x0 = W, x1 = -1, y0 = H, y1 = -1, clear = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (px[(y * W + x) * 4 + 3] < solid) { clear++; continue; }
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < 0) return { ship, error: "is empty" };
  const w = x1 - x0 + 1, h = y1 - y0 + 1, d = document.createElement("canvas");
  [d.width, d.height] = [w, h];
  d.getContext("2d").drawImage(im, x0, y0, w, h, 0, 0, w, h);
  (window.ships ??= []).push({ ship, d });
  return { ship, W, H, w, h, wide: Math.round((w / h) * 1000) / 1000, clear: Math.round((100 * clear) / (W * H)), webp: d.toDataURL("image/webp", 0.92) };
}
// all of them on one sheet, each with her name
function sheet() {
  const each = 260, across = 6, tall = each * 1.5 + 22, c = document.createElement("canvas"), g = c.getContext("2d"), ships = window.ships ?? [];
  [c.width, c.height] = [each * across, Math.ceil(ships.length / across) * tall];
  g.fillStyle = "#3f6f86"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff"; g.font = "15px sans-serif";
  ships.forEach(({ ship, d }, i) => {
    const s = Math.min((each - 12) / d.width, (each * 1.5 - 12) / d.height), x = (i % across) * each, y = Math.floor(i / across) * tall;
    g.drawImage(d, x + (each - d.width * s) / 2, y + 6, d.width * s, d.height * s);
    g.fillText(ship, x + 8, y + each * 1.5 + 14);
  });
  return ships.length ? c.toDataURL("image/jpeg", 0.88) : null;
}
// a hidden Edge of its own with one empty page, for as long as use runs -> what use gave back
export async function withPage(use, { exe = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", port = 9361, more = [] } = {}) {
  const { evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href), dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-ships-")), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const child = spawn(exe, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check", ...more, "about:blank"], { stdio: "ignore" });
  try {
    let page = null;
    for (let i = 0; i < 60 && !page; i++) { page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === "page" && x.url === "about:blank")).catch(() => null); if (!page) await wait(500); }
    if (!page) throw new Error("the hidden Edge did not start");
    return await use((fn, arg = null) => evaluate(page, `(${fn})(${JSON.stringify(arg)})`, 60000));
  } finally {
    child.kill();
    await wait(1500);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch { /* Edge still holds it: a temp folder */ }
  }
}
// every raw picture of home cut to its ship -> {out: [{ship, wide, ...} | {ship, error}], sheet: where the sheet lies}
export async function cutAll(home, ships, o = {}) {
  return withPage(async (inPage) => {
    const out = [];
    for (const ship of ships) {
      const { webp, ...p } = await inPage(cut, { ship, src: `data:image/png;base64,${fs.readFileSync(path.join(home, "raw", `${ship}.png`)).toString("base64")}` });
      if (webp) fs.writeFileSync(path.join(home, `${ship}.webp`), Buffer.from(webp.split(",")[1], "base64"));
      out.push(p);
    }
    const all = await inPage(sheet), file = all && path.join(os.tmpdir(), "malus-big-ships.jpg");
    if (file) fs.writeFileSync(file, Buffer.from(all.split(",")[1], "base64"));
    return { out, sheet: file };
  }, o);
}

async function run(argv) {
  const DATA = "B:\\Malus\\FoundryVTT\\Data", home = path.join(DATA, ...DIR.split("/")), raw = path.join(home, "raw");
  const { SHIPS } = await import(pathToFileURL(path.resolve(MODULE)).href), known = SHIPS.map((s) => path.basename(s.pic.img, ".webp"));
  const after = (flag) => (argv.includes(flag) ? String(argv[argv.indexOf(flag) + 1] ?? "") : null);
  let bad = 0;
  const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"} ${text}`); };
  if (after("--take")) {
    const from = path.join(os.homedir(), "Downloads"), list = fs.readdirSync(from).map((name) => ({ name, at: fs.statSync(path.join(from, name)).mtimeMs }));
    const pairs = pair(list, after("--take").split(",").map((s) => s.trim()).filter(Boolean), known);
    if (pairs.error) say(false, pairs.error);
    else for (const { ship, name } of pairs) {
      if (!argv.includes("--move")) { console.log(`     ${name} is ${ship}`); continue; }
      const r = carry(path.join(from, name), path.join(raw, `${ship}.png`), argv.includes("--again"));
      say(!r.error, r.error ?? `${name} is raw\\${ship}.png on B:`);
    }
  }
  if (argv.includes("--cut")) {
    const ships = known.filter((k) => fs.existsSync(path.join(raw, `${k}.png`))), none = known.filter((k) => !ships.includes(k)), got = await cutAll(home, ships);
    for (const p of got.out) say(!p.error && p.clear > 5, p.error ? `${p.ship} ${p.error}` : `${p.ship}: ${p.W}x${p.H} cut to ${p.w}x${p.h}, wide ${p.wide}, ${p.clear}% of the picture clear`);
    if (none.length) console.log(`INFO no picture yet of ${none.join(", ")}`);
    if (got.sheet) console.log(`INFO all of them on one sheet: ${got.sheet}`);
  }
  process.exit(bad ? 1 : 0);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) await run(process.argv.slice(2));
