// The big ships' pictures and their decks, from Dustin's ChatGPT to B: (sailing, "The big ships' pictures" and "A deck for every ship",
// 2026-12-27/28; his "Yes, save the ship pictures and move them to B"). They were saved in his Chrome as malus-ship-<ship>.png and
// malus-deck-<ship>.png (malus-deck-_sea.png and _sky.png: the water and the sky the decks lie on). On the PC, from the clone's top folder:
//   node dm-kit/build-test/sailing/ship-pictures.mjs --find          looks for them by these names on the PC's drives (two minutes at most) and
//                                             says where they lie and what is missing: a list, nothing moved
//   ... --find --move                         moves them into raw\ of Data\assets\ship-maps\malus-man-o-war and ...\malus-decks: copied, compared
//                                             byte for byte, then taken out of the folder they lay in. One there already stays (--again: written over)
//   ... --cut                                 each raw ship is cut to her outline beside raw\ as <ship>.webp, what ship-token.js SHIPS names, and
//                                             measured against SHIPS' wide; all lie on raw\_sheet.jpg to look at: is every bow up?
//   ... --decks [<ship>,<ship>]               each raw deck becomes the map <ship>.webp by the numbers of tools/marks/ship_decks.py, and
//                                             proofs\<ship>.jpg, the same with its marks over it: red walls, green doors, blue ground closed off
// The drawing is done in a hidden Edge of its own: no Foundry, nobody's window. A ship's name is her picture's in SHIPS (greatship, nautilus).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateSync } from "node:zlib";

const MODULE = "dm-kit/voice/foundry-module/malus-narrator/ship-token.js";
export const DIR = "assets/ship-maps/malus-man-o-war";
export const DECKS = "assets/ship-maps/malus-decks";
const NAME = /^malus-(ship|deck)-([a-z_][a-z-]*)(?: \(\d+\))?\.png$/;
const SKIP = /^(?:windows|\$.*|program files.*|programdata|system volume information|node_modules|\.git|appdata|recovery|perflogs|msocache)$/i;
// roots: folders looked through, the shallow ones first, for ms at most; done(found): enough of them -> [{kind, ship, file, at}], names alone read
export async function find(roots, { ms = 120000, done = () => false } = {}) {
  const found = [], stop = Date.now() + ms;
  let level = roots, folders = 0;
  while (level.length && Date.now() < stop && !done(found)) {
    const next = [];
    for (let i = 0; i < level.length && Date.now() < stop && !done(found); i += 64) {
      const some = level.slice(i, i + 64), lists = await Promise.all(some.map((d) => fs.promises.readdir(d, { withFileTypes: true }).catch(() => [])));
      folders += some.length;
      lists.forEach((l, k) => { for (const e of l) {
        const file = path.join(some[k], e.name);
        if (e.isDirectory() && !SKIP.test(e.name)) next.push(file);        // a link is no directory here: nothing is walked twice
        const m = e.isFile() && NAME.exec(e.name);
        if (m) found.push({ kind: m[1], ship: m[2], file, at: fs.statSync(file).mtimeMs });
      } });
    }
    level = next;
  }
  return { found, folders, whole: !level.length };
}
// a PNG that is all there: a power cut leaves a file its full size but part or all zero bytes (seen 2026-12-27)
export function whole(file) {
  const b = fs.readFileSync(file), data = [];
  if (b.length < 8 || b.readUInt32BE(0) !== 0x89504e47) return false;
  for (let i = 8, n; i + 12 <= b.length; i += 12 + n) {
    n = b.readUInt32BE(i);
    const kind = b.toString("latin1", i + 4, i + 8);
    if (kind === "IDAT") data.push(b.subarray(i + 8, i + 8 + n));
    if (kind === "IEND") try { return inflateSync(Buffer.concat(data)).length > 0; } catch { return false; }        // its own checksum is in there
  }
  return false;
}
// found, against the names there should be -> {take: the newest of each, missing: ["ship-cog"], odd: files under no known name}
export function sort(found, ships, decks) {
  const want = [...ships.map((s) => `ship-${s}`), ...decks.map((d) => `deck-${d}`)], by = new Map();
  for (const f of [...found].sort((a, b) => a.at - b.at)) by.set(`${f.kind}-${f.ship}`, f);
  return { take: want.filter((w) => by.has(w)).map((w) => by.get(w)), missing: want.filter((w) => !by.has(w)), odd: [...by.keys()].filter((k) => !want.includes(k)) };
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
// a deck's map: her two plans out of the drawing, the open one on water or sky with her shadow, the other in the dark; and the proof with marks
async function deck({ ship, src, back, d, marks, solid = 48 }) {
  const load = async (s) => { const im = new Image(); im.src = s; await im.decode(); return im; }, canvas = (w, h) => { const c = document.createElement("canvas"); [c.width, c.height] = [w, h]; return c; };
  const im = await load(src), W = im.naturalWidth, H = im.naturalHeight, look = canvas(W, H), lg = look.getContext("2d", { willReadFrequently: true });
  if (back) (window.backs ??= {})[d.back] = await load(back);
  lg.drawImage(im, 0, 0);
  const px = lg.getImageData(0, 0, W, H).data, box = (a, b) => { let x0 = W, x1 = -1, y0 = H, y1 = -1; for (let y = a; y < b; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] >= solid) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1 + 1, y1 + 1]; };
  const seen = d.pieces.map((_, i) => (i ? box(d.split, H) : box(0, d.split ?? H))), off = Math.max(...seen.flatMap((s, i) => s.map((v, k) => Math.abs(v - d.pieces[i].cut[k]))));
  // a plan is what hangs together, not what lies above or below a line: a spike of the one below can reach over the line into the one above
  const own = new Uint8Array(W * H);                                                // 1 the open deck, 2 the one below
  const at = (x) => { const s = d.seam ?? [], i = s.findIndex((p) => p[0] >= x); return i > 0 ? s[i - 1][1] + (s[i][1] - s[i - 1][1]) * (x - s[i - 1][0]) / (s[i][0] - s[i - 1][0]) : d.split; }, parted = Array.from({ length: W }, (_, x) => at(x));
  const upper = (p) => (p - p % W) / W < parted[p % W];                             // the line between them: straight, or as the drawing has it where the two touch (seam)
  if (d.split) {
    const todo = new Int32Array(W * H), near = (p) => [p % W ? p - 1 : -1, p % W < W - 1 ? p + 1 : -1, p - W, p + W < W * H ? p + W : -1];
    for (let s = 0; s < W * H; s++) {
      if (own[s] || px[s * 4 + 3] < solid) continue;
      let n = 0, up = 0;
      for (todo[n++] = s, own[s] = 3; up < n; up++) for (const q of near(todo[up])) if (q >= 0 && !own[q] && px[q * 4 + 3] >= solid) { own[q] = 3; todo[n++] = q; }
      let above = 0;
      for (let i = 0; i < n; i++) if (upper(todo[i])) above++;
      const mixed = Math.min(above, n - above) > 0.1 * n;                            // the two plans touch: the line parts them after all
      for (let i = 0; i < n; i++) own[todo[i]] = (mixed ? upper(todo[i]) : above * 2 > n) ? 1 : 2;
    }
    let n = 0;                                                                     // the soft edge goes with what it is the edge of
    for (let p = 0; p < W * H; p++) if (own[p]) todo[n++] = p;
    for (let i = 0; i < n; i++) for (const q of near(todo[i])) if (q >= 0 && !own[q] && px[q * 4 + 3]) { own[q] = own[todo[i]]; todo[n++] = q; }
  }
  const plans = d.pieces.map((_, i) => {
    const part = canvas(W, H), only = lg.getImageData(0, 0, W, H);
    if (d.split) for (let p = 0; p < W * H; p++) if (own[p] !== i + 1) only.data[p * 4 + 3] = 0;
    part.getContext("2d").putImageData(only, 0, 0);
    return part;
  });
  const c = canvas(d.w, d.h), g = c.getContext("2d"), b = window.backs[d.back], bw = b.naturalWidth, bh = b.naturalHeight;
  g.imageSmoothingQuality = "high";
  g.fillStyle = "rgb(17,14,11)"; g.fillRect(0, 0, d.w, d.h);
  g.save(); g.beginPath(); g.rect(0, 0, d.w, d.sea); g.clip();                    // laid mirrored, so no seam shows
  for (let r = 0; r * bh < d.sea; r++) for (let q = 0; q * bw < d.w; q++) { g.save(); g.translate(q * bw + (q % 2 ? bw : 0), r * bh + (r % 2 ? bh : 0)); g.scale(q % 2 ? -1 : 1, r % 2 ? -1 : 1); g.drawImage(b, 0, 0); g.restore(); }
  g.restore();
  d.pieces.forEach(({ cut: [x0, y0, x1, y1], at: [x, y], size: [w, h] }, i) => { const kx = w / (x1 - x0), ky = h / (y1 - y0); g.save(); if (!i) { g.shadowColor = "rgba(4,14,22,0.6)"; g.shadowBlur = 36; g.shadowOffsetX = 14; g.shadowOffsetY = 18; } g.drawImage(plans[i], x - x0 * kx, y - y0 * ky, W * kx, H * ky); g.restore(); });
  const webp = c.toDataURL("image/webp", 0.88);
  const lines = (ps, close) => { g.beginPath(); ps.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  g.lineWidth = 1; g.strokeStyle = "rgba(255,255,255,.3)";
  for (let x = 0; x <= d.w; x += 100) { lines([[x, 0], [x, d.h]]); g.stroke(); }
  for (let y = 0; y <= d.h; y += 100) { lines([[0, y], [d.w, y]]); g.stroke(); }
  g.fillStyle = "rgba(40,90,255,.4)";
  for (const q of marks.solid) { lines(q.poly, true); g.fill("evenodd"); }                // the sea is a ring round her
  g.lineWidth = 9;
  for (const w of marks.walls) { g.strokeStyle = w.door ? "#00ff3c" : w.low ? "#ffbe00" : "#f00"; lines(w.line); g.stroke(); }
  g.font = "bold 30px sans-serif"; g.lineWidth = 5; g.strokeStyle = "#000";
  for (const [l, colour] of [[marks.spots, "#ffeb00"], [marks.ways, "#f0f"], [marks.rooms, "#fff"]]) for (const { name, at: [x, y] } of l) { g.fillStyle = colour; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); g.strokeText(name, x + 18, y + 10); g.fillText(name, x + 18, y + 10); }
  const k = Math.min(1, 2200 / d.w), s = canvas(Math.round(d.w * k), Math.round(d.h * k)), sg = s.getContext("2d");
  sg.imageSmoothingQuality = "high"; sg.drawImage(c, 0, 0, s.width, s.height);
  return { ship, W, H, off, webp, proof: s.toDataURL("image/jpeg", 0.85) };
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
  const child = spawn(exe, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check", ...more, "about:blank"], { stdio: "ignore" });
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
    const all = await inPage(sheet), file = all && path.join(home, "raw", "_sheet.jpg");
    if (file) fs.writeFileSync(file, Buffer.from(all.split(",")[1], "base64"));
    return { out, sheet: file };
  }, o);
}

const bytes = (url) => Buffer.from(url.split(",")[1], "base64"), png = (file) => `data:image/png;base64,${fs.readFileSync(file).toString("base64")}`;
// lay: what "ship_decks.py lay" prints; maps: the catalogue's -> [{ship, W, H, off: how many pixels the drawing's outline is off its numbers} | {ship, error}]
export async function drawDecks(home, lay, maps, o = {}) {
  return withPage(async (inPage) => {
    const out = [], had = new Set();
    fs.mkdirSync(path.join(home, "proofs"), { recursive: true });
    for (const [ship, d] of Object.entries(lay)) {
      const raw = path.join(home, "raw", `${d.file}.png`), e = maps.find((m) => m.id === `deck-${ship}`);
      if (!fs.existsSync(raw) || !e) { out.push({ ship, error: e ? "has no drawing in raw" : "is not in the catalogue" }); continue; }
      const done = await inPage(deck, { ship, src: png(raw), back: had.has(d.back) ? null : png(path.join(home, "raw", `_${d.back}.png`)), d, marks: { ...e.marks, ways: e.ways_in } }).catch((err) => ({ error: `was not drawn: ${err.message}` }));
      if (done.error) { out.push({ ship, error: done.error }); had.delete(d.back); continue; }
      const { webp, proof, ...p } = done;
      had.add(d.back);
      if (e.source.width !== d.w || e.source.height !== d.h) p.error = `is ${d.w}x${d.h}, the catalogue says ${e.source.width}x${e.source.height}`;
      fs.writeFileSync(path.join(home, `${ship}.webp`), bytes(webp));
      fs.writeFileSync(path.join(home, "proofs", `${ship}.jpg`), bytes(proof));
      out.push(p);
    }
    return out;
  }, o);
}

async function run(argv) {
  const DATA = "B:\\Malus\\FoundryVTT\\Data", home = path.join(DATA, ...DIR.split("/")), decks = path.join(DATA, ...DECKS.split("/")), raw = path.join(home, "raw");
  const { SHIPS } = await import(pathToFileURL(path.resolve(MODULE)).href), known = SHIPS.map((s) => path.basename(s.pic.img, ".webp"));
  const lay = JSON.parse(execFileSync("python", ["tools/marks/ship_decks.py", "lay"], { encoding: "utf8", maxBuffer: 1 << 24 }));
  let bad = 0;
  const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"} ${text}`); };
  if (argv.includes("--find")) {
    const plans = [...new Set(Object.values(lay).map((d) => d.file)), "_sea", "_sky"], all = (f) => !sort(f, known, plans).missing.length;
    const drives = [..."CDEFGHIJ"].map((d) => `${d}:\\`).filter((d) => fs.existsSync(d)), me = os.homedir();
    const near = await find([path.join(me, "Downloads"), me], { ms: 30000, done: all }), far = all(near.found) ? null : await find(drives, { ms: 90000, done: all });
    const got = [...near.found, ...(far?.found ?? [])].filter((f) => !f.file.startsWith(DATA)), broken = got.filter((f) => !whole(f.file));
    const { take, missing, odd } = sort(got.filter((f) => !broken.includes(f)), known, plans);
    if (broken.length) console.log(`INFO ${broken.length} not whole (cut off while they were saved), left where they lie: ${broken.map((f) => f.file).join(", ")}`);
    for (const dir of new Set(take.map((f) => path.dirname(f.file)))) console.log(`INFO ${dir}: ${take.filter((f) => path.dirname(f.file) === dir).length} of them, and ${fs.readdirSync(dir).filter((n) => /^ChatGPT Image .*\.png$/i.test(n)).length} named "ChatGPT Image"`);
    say(!missing.length, missing.length ? `${missing.length} not found${far && !far.whole ? " (the drives were not looked through to the end)" : ""}: ${missing.join(", ")}` : `all ${take.length} found`);
    if (odd.length) console.log(`INFO under no ship's name: ${odd.join(", ")}`);
    if (argv.includes("--move")) for (const f of take) {
      const to = path.join(f.kind === "ship" ? raw : path.join(decks, "raw"), `${f.ship}.png`), r = carry(f.file, to, argv.includes("--again"));
      say(!r.error, r.error ?? `${path.basename(f.file)} is ${path.relative(DATA, to)}`);
    }
  }
  if (argv.includes("--cut")) {
    const ships = known.filter((k) => fs.existsSync(path.join(raw, `${k}.png`))), none = known.filter((k) => !ships.includes(k)), got = await cutAll(home, ships);
    for (const p of got.out) {
      const at = SHIPS.find((s) => path.basename(s.pic.img, ".webp") === p.ship)?.pic.at, wide = at && at[0] / at[1];
      say(!p.error && p.clear > 5 && Math.abs(p.wide - wide) < 0.01, p.error ? `${p.ship} ${p.error}` : `${p.ship}: ${p.W}x${p.H} cut to ${p.w}x${p.h}, wide ${p.wide} (SHIPS ${wide?.toFixed(3)}), ${p.clear}% of the picture clear`);
    }
    say(!none.length, none.length ? `no picture of ${none.join(", ")}` : `every ship of SHIPS has her picture`);
    if (got.sheet) console.log(`INFO all of them on one sheet: ${got.sheet}`);
  }
  if (argv.includes("--decks")) {
    const only = argv[argv.indexOf("--decks") + 1], some = only && !only.startsWith("--") ? only.split(",") : null, maps = JSON.parse(fs.readFileSync("dm-kit/foundry/map-catalogue.json", "utf8")).maps;
    for (const p of await drawDecks(decks, Object.fromEntries(Object.entries(lay).filter(([k]) => !some || some.includes(k))), maps)) say(!p.error && p.off <= 2, p.error ? `deck ${p.ship} ${p.error}` : `deck ${p.ship}: drawn, her outline ${p.off} px off her numbers`);
    console.log(`INFO each with its marks over it: ${path.join(decks, "proofs")}`);
  }
  process.exit(bad ? 1 : 0);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) await run(process.argv.slice(2));
