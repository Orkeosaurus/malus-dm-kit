// What Forgotten Adventures' free pieces look like, in numbers and letters (driven vehicles #131): for whoever writes one into
// vehicle-drive.js PICTURES, whose at, wide, long, mid and points are read off here. On the PC, from the clone's top folder,
// with Foundry up and the hidden Claude login in the game:
//   node dm-kit/build-test/vehicles/pictures.mjs --fetch "small boats" --in Vehicles/Boats   fetches those free pieces first
//                                                (fa-fetch-dungeon.py --only; what is there already is left), then measures the folder
//   node dm-kit/build-test/vehicles/pictures.mjs --in Vehicles/Boats --draw "Rowboat.*A1"    and draws those it names in letters,
//                                                dark to light, so that bow and stern can be told apart
// Each run lays the pieces out in one sheet too (J:\Malus\Temp\malus-pictures.jpg) for a person to look at. It changes nothing.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const argv = process.argv.slice(2), after = (flag) => (argv.includes(flag) ? String(argv[argv.indexOf(flag) + 1] ?? "") : null);
const ROOT = "assets/fa-free/!Core_Settlements/", folder = after("--in") ?? "Vehicles/Boats", OUT = "J:\\Malus\\Temp";
let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"} ${text}`); };

const words = after("--fetch");
if (words) {
  const r = spawnSync("python", ["-I", path.resolve("dm-kit/foundry/fa-fetch-dungeon.py"), "--only", words], { encoding: "utf8", timeout: 540000 });
  console.log(`${r.stdout ?? ""}${r.stderr ?? ""}`);
  say(r.status === 0 && /^done: /m.test(r.stdout ?? "") && !/FAILED/.test(r.stdout), `the free ${words} are in Data\\assets\\fa-free${r.status === 0 ? "" : ` (${r.error?.message ?? `exit ${r.status}`})`}`);
}

// in the hidden login's page. solid: the alpha from which a pixel is the piece and not its shadow
async function measure({ dir, draw, solid = 160, cols = 46, slices = 10 }) {
  const FP = foundry.applications.apps.FilePicker.implementation, files = [];
  const walk = async (at) => { const r = await FP.browse("data", at); files.push(...r.files.filter((f) => /\.webp$/i.test(f))); for (const d of r.dirs) await walk(d); };
  await walk(dir);
  const re = draw ? new RegExp(draw, "i") : null, out = [], thumbs = [];
  for (const f of files.sort()) {
    const im = new Image();
    im.src = foundry.utils.getRoute(f);
    try { await im.decode(); } catch (e) { out.push({ f, error: String(e) }); continue; }
    const c = document.createElement("canvas"), W = c.width = im.naturalWidth, H = c.height = im.naturalHeight, g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const px = g.getImageData(0, 0, W, H).data, on = (x, y) => px[(y * W + x) * 4 + 3] >= solid, rows = [];
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) {
      let a = -1, b = -1;
      for (let x = 0; x < W; x++) if (on(x, y)) { if (a < 0) a = x; b = x; }
      rows.push(a < 0 ? 0 : b - a + 1);
      if (a >= 0) { x0 = Math.min(x0, a); x1 = Math.max(x1, b); y0 = Math.min(y0, y); y1 = y; }
    }
    const r2 = (n) => Math.round(n * 1000) / 1000, l = y1 - y0 + 1;
    const across = Array.from({ length: slices }, (_, i) => { const s = rows.slice(y0 + Math.floor((i * l) / slices), y0 + Math.floor(((i + 1) * l) / slices)); return r2(s.reduce((n, x) => n + x, 0) / Math.max(1, s.length) / W); });
    const one = { f: decodeURIComponent(f).slice(decodeURIComponent(dir).length + 1), W, H, wide: r2((x1 - x0 + 1) / W), long: r2(l / H), left: r2((x0 + x1 + 1) / 2 / W), mid: r2((y0 + y1 + 1) / 2 / H), across };
    if (re?.test(one.f)) {
      const h = Math.round(((cols * H) / W) * 0.5), t = document.createElement("canvas"), k = t.getContext("2d");
      [t.width, t.height] = [cols, h];
      k.imageSmoothingQuality = "high";
      k.drawImage(im, 0, 0, cols, h);
      const d = k.getImageData(0, 0, cols, h).data, inks = "@%#*+=-:.";
      one.drawn = Array.from({ length: h }, (_, y) => Array.from({ length: cols }, (_, x) => { const i = (y * cols + x) * 4; return d[i + 3] < 110 ? " " : inks[Math.min(inks.length - 1, Math.floor(((0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 256) * inks.length))]; }).join("").trimEnd());
    }
    out.push(one);
    thumbs.push({ im, name: one.f });
  }
  const each = 150, wide = 12, sheet = document.createElement("canvas"), g = sheet.getContext("2d");
  [sheet.width, sheet.height] = [each * wide, Math.max(1, Math.ceil(thumbs.length / wide)) * (each + 16)];
  g.fillStyle = "#4a6a78"; g.fillRect(0, 0, sheet.width, sheet.height);
  g.fillStyle = "#fff"; g.font = "9px sans-serif";
  thumbs.forEach(({ im, name }, i) => {
    const s = (each - 8) / Math.max(im.naturalWidth, im.naturalHeight), x = (i % wide) * each + 4, y = Math.floor(i / wide) * (each + 16) + 4;
    g.drawImage(im, x, y, im.naturalWidth * s, im.naturalHeight * s);
    g.fillText(name.replace(/\.webp$/i, "").slice(-30), x, y + each + 2);
  });
  return { out, sheet: thumbs.length ? sheet.toDataURL("image/jpeg", 0.85) : null };
}

const { page, why } = await findGamePage();
if (!page) { console.log(`FAIL ${why}`); process.exit(1); }
const got = await evaluate(page, `(${measure})(${JSON.stringify({ dir: `${ROOT}${folder}`, draw: after("--draw") })})`, 180000).catch((e) => { console.log(`INFO ${e.message}`); return null; });
say(!!got?.out.length, `the pieces in ${folder} are measured: ${got?.out.length ?? 0}`);
console.log("     piece, pixels | wide, long: the share its body fills | left, mid: its body's middle | how wide it is in ten slices, from the top down");
for (const p of got?.out ?? []) {
  console.log(p.error ? `     ${p.f}: ${p.error}` : `     ${p.f} ${p.W}x${p.H} | ${p.wide}, ${p.long} | ${p.left}, ${p.mid} | ${p.across.join(" ")}`);
  if (p.drawn) console.log(p.drawn.map((l) => `       |${l}`).join("\n"));
}
if (got?.sheet && fs.existsSync(OUT)) {
  const file = path.join(OUT, "malus-pictures.jpg");
  fs.writeFileSync(file, Buffer.from(got.sheet.split(",")[1], "base64"));
  console.log(`INFO all of them in one sheet: ${file}`);
}
process.exit(bad ? 1 : 0);
