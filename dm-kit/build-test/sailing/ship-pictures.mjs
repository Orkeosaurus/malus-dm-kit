// The big ships' pictures, from Dustin's ChatGPT to their tokens (sailing, "The big ships' pictures", 2026-12-27). On the PC, from the
// clone's top folder:
//   node dm-kit/build-test/sailing/ship-pictures.mjs --take greatship,wolfship,...   which download is which ship, the newest so many of
//                                             his downloads "ChatGPT Image ....png" in the order they were saved: a list, nothing moved
//   ... --take greatship,wolfship,... --move  moves them to B:, Data\assets\ship-maps\malus-man-o-war\raw\<ship>.png (his "Yes, save the
//                                             ship pictures and move them to B"): copied, compared byte for byte, then taken out of Downloads
//   ... --cut                                 with Foundry up and the hidden Claude login in the game: each raw picture is cut to its ship's
//                                             outline beside raw\ as <ship>.webp, what ship-token.js SHIPS names, its width by its height is
//                                             printed (SHIPS' wide), and all lie on one sheet to look at: is every bow up?
// A ship's name is her picture's in SHIPS (greatship, bretonnian-galleon, nautilus). One there already is written over only with --again.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const MODULE = "dm-kit/voice/foundry-module/malus-narrator/ship-token.js";
export const DIR = "assets/ship-maps/malus-man-o-war";
// downloads: [{name, at: when it was saved}] ; ships: the names asked for, in the order they were saved -> [{ship, name}] | {error}
export function pair(downloads, ships, known) {
  const odd = ships.filter((s) => !known.includes(s));
  if (odd.length) return { error: `no such ship: ${odd.join(", ")} (${known.join(", ")})` };
  if (new Set(ships).size !== ships.length) return { error: "a ship is named twice" };
  const mine = downloads.filter((d) => /^ChatGPT Image .*\.png$/i.test(d.name)).sort((a, b) => a.at - b.at).slice(-ships.length);
  if (mine.length < ships.length) return { error: `${ships.length} ships named, ${mine.length} pictures by ChatGPT in Downloads` };
  return ships.map((ship, i) => ({ ship, name: mine[i].name }));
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

// in the hidden login's page. solid: the alpha from which a pixel is the ship and not a haze round her
async function cut({ dir, ships, solid = 48 }) {
  const out = [], thumbs = [];
  for (const ship of ships) {
    const im = new Image();
    im.src = `${foundry.utils.getRoute(`${dir}/raw/${ship}.png`)}?t=${Date.now()}`;
    try { await im.decode(); } catch (e) { out.push({ ship, error: `cannot be read (${e.message})` }); continue; }
    const c = document.createElement("canvas"), W = c.width = im.naturalWidth, H = c.height = im.naturalHeight, g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const px = g.getImageData(0, 0, W, H).data;
    let x0 = W, x1 = -1, y0 = H, y1 = -1, clear = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (px[(y * W + x) * 4 + 3] < solid) { clear++; continue; }
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (x1 < 0) { out.push({ ship, error: "is empty" }); continue; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, d = document.createElement("canvas");
    [d.width, d.height] = [w, h];
    d.getContext("2d").drawImage(im, x0, y0, w, h, 0, 0, w, h);
    out.push({ ship, W, H, w, h, wide: Math.round((w / h) * 1000) / 1000, clear: Math.round((100 * clear) / (W * H)), webp: d.toDataURL("image/webp", 0.92) });
    thumbs.push({ ship, d });
  }
  const each = 260, across = 6, sheet = document.createElement("canvas"), g = sheet.getContext("2d");
  [sheet.width, sheet.height] = [each * across, Math.max(1, Math.ceil(thumbs.length / across)) * (each * 1.5 + 22)];
  g.fillStyle = "#3f6f86"; g.fillRect(0, 0, sheet.width, sheet.height);
  g.fillStyle = "#fff"; g.font = "15px sans-serif";
  thumbs.forEach(({ ship, d }, i) => {
    const s = Math.min((each - 12) / d.width, (each * 1.5 - 12) / d.height), x = (i % across) * each, y = Math.floor(i / across) * (each * 1.5 + 22);
    g.drawImage(d, x + (each - d.width * s) / 2, y + 6, d.width * s, d.height * s);
    g.fillText(ship, x + 8, y + each * 1.5 + 14);
  });
  return { out, sheet: thumbs.length ? sheet.toDataURL("image/jpeg", 0.88) : null };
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
    const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href), { page, why } = await findGamePage();
    const ships = known.filter((k) => fs.existsSync(path.join(raw, `${k}.png`)));
    if (!page) say(false, why);
    else {
      const got = await evaluate(page, `(${cut})(${JSON.stringify({ dir: DIR, ships })})`, 180000);
      for (const p of got.out) {
        if (p.error) { say(false, `${p.ship} ${p.error}`); continue; }
        fs.writeFileSync(path.join(home, `${p.ship}.webp`), Buffer.from(p.webp.split(",")[1], "base64"));
        say(p.clear > 5, `${p.ship}: ${p.W}x${p.H} cut to ${p.w}x${p.h}, wide ${p.wide}, ${p.clear}% of the picture clear`);
      }
      const none = known.filter((k) => !ships.includes(k));
      if (none.length) console.log(`INFO no picture yet of ${none.join(", ")}`);
      if (got.sheet) { const file = path.join(os.tmpdir(), "malus-big-ships.jpg"); fs.writeFileSync(file, Buffer.from(got.sheet.split(",")[1], "base64")); console.log(`INFO all of them on one sheet: ${file}`); }
    }
  }
  process.exit(bad ? 1 : 0);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) await run(process.argv.slice(2));
