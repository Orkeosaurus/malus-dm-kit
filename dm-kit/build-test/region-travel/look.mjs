// Region travel, first PC step: fetch the world sheet and make the pictures the build looks at
// (2026-11-20, thread "Build region-map travel"). Brief: project-files/briefs/region-travel.md,
// "1. The world sheet" and "2. Tying the official maps".
// Run from the clone's top folder:
//   node dm-kit/build-test/region-travel/look.mjs              fetch (once), read the world, make the pictures
//   node dm-kit/build-test/region-travel/look.mjs --no-fetch   the same without the download
//   node dm-kit/build-test/region-travel/look.mjs --build2     Build 2's maps (Sea of Claws, Nordland, Saponatheim, the
//                                                              Zoo expeditions, Karaz Ankor) and the fan distance table
// It changes nothing in the Foundry world (reads only, through the hidden Claude login) and writes only under
//   %LOCALAPPDATA%\FoundryVTT\Data\assets\malus-maps\old-world\       the sheet (a fan map: never in the repo)
//   %LOCALAPPDATA%\FoundryVTT\Data\assets\malus-maps\old-world\look\  report.json and the pictures (look.py)
// Prints PASS / FAIL / INFO lines and exits 1 if a step failed. The build thread reads look\report.json and
// the pictures afterwards.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
// the clone's top folder: the PC step runs from there. Not from HERE: dm-kit is a link to the DM's folder, and node
// gives this file's real path (J:\...\Malus DM\build-test\...), which has no tools\ above it.
const REPO = fs.existsSync(path.join(process.cwd(), "tools", "claude-login.mjs")) ? process.cwd() : path.resolve(HERE, "..", "..", "..");
const DATA = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data");
const OUT = path.join(DATA, "assets", "malus-maps", "old-world");
const LOOK = path.join(OUT, "look");
const PAGE = "http://www.gitzmansgallery.com/shdmotwow.html";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
let fails = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const report = { when: new Date().toISOString(), page: PAGE };
const B2 = process.argv.includes("--build2");

if (!process.env.LOCALAPPDATA || !fs.existsSync(DATA)) { fail("Foundry's Data folder", DATA); process.exit(1); }
fs.mkdirSync(LOOK, { recursive: true });

// ---------- 1. the sheet ----------
const sheetFile = () => fs.readdirSync(OUT).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
  .map((f) => ({ f, size: fs.statSync(path.join(OUT, f)).size })).sort((p, q) => q.size - p.size)[0]?.f ?? null;
function links(html, base) {
  const out = [];
  // a quoted href may hold spaces ("docs/Travel Distances in the Empire.pdf"); an unquoted one ends at a space
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]+)"|'([^']+)'|([^"' >]+))[^>]*>([\s\S]*?)<\/a>/gi)) {
    const text = m[4].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    let url; try { url = new URL((m[1] ?? m[2] ?? m[3]).trim(), base).href; } catch { continue; }
    out.push({ url, text });
  }
  return out;
}
async function download(url, file) {
  const r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow", signal: AbortSignal.timeout(30 * 60000) });
  const type = r.headers.get("content-type") ?? "";
  if (!r.ok) return { ok: false, why: `HTTP ${r.status}`, type };
  if (/text\/html/i.test(type)) return { ok: false, why: "the link gives a web page, not a picture (a file host?)", type, final: r.url };
  const tmp = file + ".part";
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tmp));
  fs.renameSync(tmp, file);
  return { ok: true, type, bytes: fs.statSync(file).size, final: r.url };
}
if (!process.argv.includes("--no-fetch") && !sheetFile()) {
  try {
    const r = await fetch(PAGE, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
    const html = await r.text();
    const all = links(html, PAGE);
    report.links = all;
    const pics = all.filter((l) => /\.(jpe?g|png|webp)(\?|$)/i.test(l.url) || /download|mirror|jpg/i.test(l.text));
    info(`page ${r.status}: ${all.length} links; download candidates:\n  ${pics.map((l) => `${l.text || "(no text)"} -> ${l.url}`).join("\n  ") || "none"}`);
    const order = [...pics.filter((l) => /download/i.test(l.text) && /jpe?g/i.test(l.text + l.url)),
      ...pics.filter((l) => /mirror/i.test(l.text)), ...pics.filter((l) => /\.(jpe?g)(\?|$)/i.test(l.url))];
    const tried = [];
    for (const l of [...new Map(order.map((x) => [x.url, x])).values()]) {
      const name = decodeURIComponent(new URL(l.url).pathname.split("/").pop() || "old-world.jpg").replace(/[^\w.\-]+/g, "_");
      const file = path.join(OUT, /\.(jpe?g|png|webp)$/i.test(name) ? name : `${name}.jpg`);
      info(`downloading ${l.url} (this can take minutes)`);
      const d = await download(l.url, file).catch((e) => ({ ok: false, why: String(e?.message ?? e) }));
      tried.push({ url: l.url, ...d });
      if (d.ok && d.bytes > 5e6) { pass("sheet downloaded", `${file}, ${(d.bytes / 1e6).toFixed(1)} MB, ${d.type}`); break; }
      if (d.ok) { info(`only ${d.bytes} bytes: not the full map, trying the next link`); fs.renameSync(file, file + ".small"); }
    }
    report.downloads = tried;
    // the fan distance table on the same page (Build 2 reads it; kept beside the sheet, never in the repo)
    const dist = all.find((l) => /distance/i.test(l.text) && /\.(pdf|jpe?g|png|xlsx?|docx?|txt)(\?|$)/i.test(l.url));
    if (dist) {
      const name = decodeURIComponent(new URL(dist.url).pathname.split("/").pop()).replace(/[^\w.\-]+/g, "_");
      const d = await download(dist.url, path.join(OUT, name)).catch((e) => ({ ok: false, why: String(e?.message ?? e) }));
      report.distanceGuide = { url: dist.url, text: dist.text, ...d };
      info(`distance guide: ${d.ok ? `saved ${name}, ${d.bytes} bytes` : `not saved (${d.why})`}`);
    } else info("distance guide: no direct file link on the page");
  } catch (e) { fail("reach Gitzman's page", String(e?.message ?? e)); }
}
// ---------- 1b. the fan distance table (Build 2, R2-5): beside the sheet, never in the repo ----------
const guideFile = () => fs.readdirSync(OUT).find((f) => /distance|travel/i.test(f) && !/\.part$/i.test(f)) ?? null;
if (B2 && !guideFile() && !process.argv.includes("--no-fetch")) {
  try {
    const r = await fetch(PAGE, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
    const all = links(await r.text(), PAGE);
    const cands = all.filter((l) => /distance|travel/i.test(l.text + " " + l.url));
    report.guideLinks = cands;
    info(`distance guide links on the page: ${cands.map((l) => `${l.text || "(no text)"} -> ${l.url}`).join("; ") || "none"}`);
    for (const l of cands) {
      const name = decodeURIComponent(new URL(l.url).pathname.split("/").pop() || "distance-guide").replace(/[^\w.\-]+/g, "_");
      const d = await download(l.url, path.join(OUT, /\.\w{2,4}$/.test(name) ? name : `${name}.pdf`)).catch((e) => ({ ok: false, why: String(e?.message ?? e) }));
      report.distanceGuide = { url: l.url, text: l.text, ...d };
      info(`distance guide from ${l.url}: ${d.ok ? `saved, ${d.bytes} bytes, ${d.type}` : `not saved (${d.why}${d.final ? `, ends at ${d.final}` : ""})`}`);
      if (d.ok) break;
    }
  } catch (e) { info(`distance guide: the page could not be read (${String(e?.message ?? e)})`); }
}
if (B2) { const g = guideFile(); (g ? pass : fail)("fan distance table on the PC", g ? path.join(OUT, g) : `not found in ${OUT}: save it from ${PAGE} into that folder by hand, then run this again`); }

const sheet = sheetFile();
if (sheet) pass("sheet on the PC", path.join(OUT, sheet));
else fail("sheet on the PC", `nothing in ${OUT}. Save the JPG from ${PAGE} ("Download the map as a JPG") into that folder by hand, then run this with --no-fetch`);

// ---------- 2. the world (read only, the hidden Claude login) ----------
// Runs inside the hidden Claude login's Foundry page. Reads the catalogue's travel maps, the scene packs that may
// hold more, the world's travel scenes, the places journal and the party. Changes nothing.
async function inPage(sources) {
  const levelBg = (s) => { try { return (s.initialLevel ?? s.levels?.contents?.[0] ?? null)?.background?.src ?? s.background?.src ?? s.img ?? null; } catch (e) { return s.background?.src ?? null; } };
  async function names(doc) {
    const out = [];
    const pkg = doc.pack ? game.packs.get(doc.pack)?.metadata?.packageName : null;
    const jp = pkg ? game.packs.filter((p) => p.documentName === "JournalEntry" && p.metadata?.packageName === pkg) : [];
    for (const n of doc.notes ?? []) {
      let name = String(n.text ?? "").trim();
      if (!name && n.entryId) {
        let e = game.journal.get(n.entryId) ?? null;
        for (const p of jp) { if (e) break; const idx = await p.getIndex(); if (idx.get?.(n.entryId)) e = await p.getDocument(n.entryId); }
        name = (n.pageId ? e?.pages?.get(n.pageId)?.name : null) ?? e?.name ?? "";
      }
      if (name) out.push({ name, x: Math.round(n.x), y: Math.round(n.y) });
    }
    for (const d of doc.drawings ?? []) {
      const name = String(d.text ?? "").trim();
      if (name) out.push({ name, x: Math.round(d.x + (d.shape?.width ?? 0) / 2), y: Math.round(d.y + (d.shape?.height ?? 0) / 2), area: true, hidden: !!d.hidden });
    }
    return out;
  }
  async function describe(doc) {
    const dm = doc.dimensions ?? doc.getDimensions?.() ?? {};
    return { name: doc.name, uuid: doc.uuid, src: levelBg(doc), width: doc.width, height: doc.height, padding: doc.padding,
      sceneRect: dm.sceneRect ? { x: dm.sceneX, y: dm.sceneY, w: dm.sceneWidth, h: dm.sceneHeight } : null,
      grid: { type: doc.grid?.type, size: doc.grid?.size, distance: doc.grid?.distance, units: doc.grid?.units },
      notes: doc.notes?.size ?? 0, drawings: doc.drawings?.size ?? 0, names: await names(doc) };
  }
  const out = { world: game.world.id, foundry: game.version, system: `${game.system.id} ${game.system.version}`, catalogue: [], packs: {}, scenes: [] };
  for (const s of sources) {
    try {
      const pack = game.packs.get(s.pack);
      const doc = pack ? await pack.getDocument(s.sid) : null;
      out.catalogue.push(doc ? { id: s.id, ...(await describe(doc)) } : { id: s.id, error: pack ? "scene not in pack" : `pack ${s.pack} not found` });
    } catch (e) { out.catalogue.push({ id: s.id, error: String(e?.message ?? e) }); }
  }
  const MAPPY = /map|empire|reikland|old world|karaz|sea of claws|claws|nordland|norsca|expedition|middenheim|middenland|altdorf|bogenhafen|bögenhafen|saponatheim|weissbruck|duchy|region|province|kislev|border princes|chart/i;
  for (const id of ["wfrp4e-zoo.scenes", "wfrp4e-soc.scenes", "wfrp4e-dwarfs.scenes", "wfrp4e-tribes.scenes", "wfrp4e-core.scenes", "wfrp4e-eis.scenes", "wfrp4e-middenheim.scenes", "wfrp4e-up-in-arms.scenes", "wfrp4e-wom.scenes"]) {
    const pack = game.packs.get(id);
    if (!pack) { out.packs[id] = null; continue; }
    const idx = await pack.getIndex();
    const list = [];
    for (const e of idx) {
      if (!MAPPY.test(e.name)) { list.push({ name: e.name, id: e._id }); continue; }
      try { list.push({ id: e._id, ...(await describe(await pack.getDocument(e._id))) }); } catch (err) { list.push({ name: e.name, id: e._id, error: String(err?.message ?? err) }); }
    }
    out.packs[id] = list;
  }
  for (const s of game.scenes) {
    const f = s.getFlag("world", "sceneMaker") ?? {};
    if (!(f.journey || f.town) && !/journey|travel|reikland|empire|old world/i.test(s.name)) continue;
    out.scenes.push({ name: s.name, id: s.id, active: s.active, sandbox: !!s.getFlag("world", "tutorial"), folder: s.folder?.name ?? null,
      map: f.map ?? null, journey: !!f.journey, town: !!f.town, at: f.at ?? null, marker: f.marker ?? null, pins: f.pins ?? [],
      src: levelBg(s), width: s.width, height: s.height, grid: { size: s.grid?.size, distance: s.grid?.distance, units: s.grid?.units },
      tokens: s.tokens.map((t) => ({ name: t.name, actor: t.actor?.name ?? null, x: t.x, y: t.y })), tiles: s.tiles.size, notes: s.notes.size, drawings: s.drawings.size });
  }
  const pj = game.journal.filter((j) => /places you've been|places you know/i.test(j.name));
  out.journals = pj.map((j) => ({ name: j.name, id: j.id, flags: j.flags?.world ?? null, pages: j.pages.map((p) => p.name) }));
  let gmPlays = ""; try { gmPlays = game.settings.get("malus-narrator", "gmPlays"); } catch (e) { /* none */ }
  out.users = game.users.map((u) => ({ name: u.name, gm: u.isGM, active: u.active, character: u.character?.name ?? null, color: u.color?.css ?? String(u.color ?? "") }));
  out.gmPlays = gmPlays;
  out.characters = game.actors.filter((a) => a.type === "character").map((a) => ({ name: a.name, id: a.id,
    owners: game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name),
    tutorialCopy: !!a.getFlag("world", "tutorialCopy"), token: a.prototypeToken?.texture?.src ?? null, img: a.img }));
  out.activeScene = game.scenes.active?.name ?? null;
  out.playersIn = game.users.filter((u) => u.active && !u.isGM).map((u) => u.name);
  return out;
}

const cat = JSON.parse(fs.readFileSync(path.join(REPO, "dm-kit", "foundry", "map-catalogue.json"), "utf8")).maps;
const sources = cat.filter((e) => ["region", "town"].includes(e.kind) && e.source?.pack).map((e) => ({ id: e.id, pack: e.source.pack, sid: e.source.id }));
try {
  const { findGamePage, evaluate } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
  const found = await findGamePage();
  if (!found.page) throw new Error(found.why);
  report.world = await evaluate(found.page, `(${inPage.toString()})(${JSON.stringify(sources)})`, 180000);
  const w = report.world;
  pass("world read", `${w.world}, Foundry ${w.foundry}, ${w.system}; active scene ${w.activeScene ?? "none"}; players in: ${w.playersIn.join(", ") || "none"}`);
  for (const c of w.catalogue) info(`catalogue ${c.id}: ${c.error ?? `${c.src} ${c.width}x${c.height}, grid ${c.grid.size}px = ${c.grid.distance} ${c.grid.units}, ${c.names.length} names`}`);
  for (const [id, list] of Object.entries(w.packs)) info(`pack ${id}: ${list == null ? "not installed" : list.filter((x) => x.src).map((x) => `${x.name} (${x.src}, ${x.width}x${x.height}, ${x.names.length} names)`).join("; ") || `${list.length} scenes, no travel maps`}`);
  info(`travel scenes in the world: ${w.scenes.map((s) => `${s.name}${s.active ? " (ACTIVE)" : ""} [${s.tokens.length} tokens, ${s.pins.length} pins, marker ${s.marker ? "yes" : "no"}]`).join("; ") || "none"}`);
  info(`PCs: ${w.characters.filter((c) => !c.tutorialCopy && c.owners.length).map((c) => `${c.name} (${c.owners.join(", ")})`).join("; ") || "none owned by a player"}; GM plays: ${w.gmPlays || "nobody"}`);
  info(`users: ${w.users.map((u) => `${u.name}${u.gm ? " (GM)" : ""}${u.character ? ` plays ${u.character}` : ""}`).join("; ")}`);
  // each map's own printed names in per cent of its picture (the ties are read from these where they exist)
  const pct = (x, rect) => rect ? [Math.round((x.x - rect.x) / rect.w * 1000) / 10, Math.round((x.y - rect.y) / rect.h * 1000) / 10] : [x.x, x.y];
  const zooScene = (w.packs?.["wfrp4e-zoo.scenes"] ?? []).find((x) => x.src && /empire/i.test(x.name + x.src) && !/expedition/i.test(x.name + x.src));
  const named = B2 ? [...w.catalogue.filter((x) => ["saponatheim", "altdorf-bogenhafen", "reikland"].includes(x.id)), ...(zooScene ? [{ ...zooScene, id: "empire" }] : []), ...build2Scenes(w)]
    : [...w.catalogue.filter((x) => ["reikland", "altdorf-bogenhafen", "middenland"].includes(x.id)), ...(zooScene ? [{ ...zooScene, id: "empire" }] : [])];
  for (const c of named) {
    if (c.error) continue;
    info(`names on ${c.id} (${c.sceneRect ? "per cent across, down" : "scene px"}; ${c.names.length}): ${c.names.map((n) => `${n.name}${n.area ? " [label]" : ""} ${pct(n, c.sceneRect).join(" ")}`).join("; ") || "none"}`);
  }
} catch (e) { fail("world read through the hidden Claude login", String(e?.message ?? e)); }

// Build 2's maps: the pack scene where the module has one, else the picture (brief, "Maps Dustin has")
function build2Scenes(w) {
  const P = w?.packs ?? {}, out = [];
  const pick = (pack, rx, not = null) => (P[pack] ?? []).filter((x) => x.src && !/\/assets\/images\//i.test(x.src) && rx.test(`${x.name} ${x.src}`) && !(not && not.test(`${x.name} ${x.src}`)));
  const one = (id, pack, rx, not) => { const x = pick(pack, rx, not)[0]; if (x) out.push({ ...x, pack: x.id, id }); };
  one("sea-of-claws", "wfrp4e-soc.scenes", /sea.?of.?claws/i, /nordland/i);
  one("nordland", "wfrp4e-soc.scenes", /nordland/i);
  one("karaz-ankor", "wfrp4e-dwarfs.scenes", /karaz/i);
  const nth = (x, i) => String(x.src).match(/expedition-(\d)/i)?.[1] ?? { first: 1, second: 2, third: 3 }[String(x.name).match(/(first|second|third)/i)?.[1]?.toLowerCase()] ?? i + 1;
  pick("wfrp4e-zoo.scenes", /expedition/i).forEach((x, i) => out.push({ ...x, pack: x.id, id: `zoo-expedition-${nth(x, i)}` }));
  return out;
}
const B2_FILES = [["sea-of-claws", "modules/wfrp4e-soc/assets/maps/sea-of-claws.webp"], ["nordland", "modules/wfrp4e-soc/assets/maps/nordland.webp"],
  ["karaz-ankor", "modules/wfrp4e-dwarfs/assets/maps/karaz-ankor.webp"], ["zoo-expedition-1", "modules/wfrp4e-zoo/assets/maps/expedition-1.webp"],
  ["zoo-expedition-2", "modules/wfrp4e-zoo/assets/maps/expedition-2.webp"], ["zoo-expedition-3", "modules/wfrp4e-zoo/assets/maps/expedition-3.webp"]];
if (B2) {   // what each module ships in its maps folder (the unlabelled art among them), for the catalogue's art
  report.mapDirs = {};
  for (const mod of ["wfrp4e-soc", "wfrp4e-dwarfs", "wfrp4e-zoo", "wfrp4e-eis", "wfrp4e-core", "wfrp4e-middenheim"]) {
    for (const sub of ["assets/maps", "maps"]) {
      const dir = path.join(DATA, "modules", mod, ...sub.split("/"));
      try { report.mapDirs[`${mod}/${sub}`] = fs.readdirSync(dir).filter((f) => /\.(webp|jpe?g|png)$/i.test(f)); } catch (e) { /* not there */ }
    }
  }
  info(`map folders: ${Object.entries(report.mapDirs).map(([d, l]) => `${d}: ${l.join(", ")}`).join(" | ") || "none found"}`);
}

// ---------- 3. the pictures (look.py) ----------
const fileOf = (src) => (src ? path.join(DATA, ...decodeURIComponent(src).split("/")) : null);
const maps = [];
const add = (id, src) => { const p = fileOf(src); if (p && !maps.some((m) => m.path === p)) maps.push({ id, path: p }); };
if (B2) {
  for (const c of report.world?.catalogue ?? []) if (!c.error && c.id === "saponatheim") add(c.id, c.src);
  for (const x of build2Scenes(report.world)) add(x.id, x.src);
  for (const [id, src] of B2_FILES) if (!maps.some((m) => m.id === id)) add(id, src);
} else {
  for (const c of report.world?.catalogue ?? []) if (!c.error && ["reikland", "altdorf-bogenhafen", "middenland"].includes(c.id)) add(c.id, c.src);
  // the Empire map (Imperial Zoo): its pack scene where there is one, else the picture itself
  const zoo = (report.world?.packs?.["wfrp4e-zoo.scenes"] ?? []).find((x) => x.src && /empire/i.test(x.name + x.src) && !/expedition/i.test(x.name + x.src));
  add("empire", zoo?.src ?? "modules/wfrp4e-zoo/assets/maps/empire-map.webp");
  for (const [id, src] of [["reikland", "modules/wfrp4e-core/maps/reikland.webp"]]) if (!maps.some((m) => m.id === id)) add(id, src);
}
report.mapFiles = maps;
const job = path.join(LOOK, "job.json");
fs.writeFileSync(job, JSON.stringify({ out: LOOK, sheet: sheet ? path.join(OUT, sheet) : null, maps, force: process.argv.includes("--force") }, null, 1));
info("making the pictures (python look.py; a minute or two for the sheet)");
let py = null;
for (const exe of ["python", "py"]) {
  const r = spawnSync(exe, [path.join(HERE, "look.py"), job], { encoding: "utf8", maxBuffer: 64 << 20, timeout: 20 * 60000 });
  if (r.error?.code === "ENOENT") continue;
  py = r; break;
}
if (!py) fail("python found (python or py)");
else if (py.status !== 0) fail("look.py ran", (py.stderr || py.stdout || "").slice(-1500));
else {
  try {
    const r = JSON.parse(py.stdout.trim().split("\n").pop());
    report.pictures = r;
    if (r.sheet && !r.sheet.error) pass("sheet looked at", `${r.sheet.width} x ${r.sheet.height} ${r.sheet.format} ${r.sheet.mode}, ${(r.sheet.bytes / 1e6).toFixed(1)} MB; edge colours ${JSON.stringify(r.sheet.edgeMeanRGB)}`);
    else if (r.sheet) fail("sheet looked at", r.sheet.error);
    for (const m of r.maps) (m.error ? fail : pass)(`map ${m.id}`, m.error ?? `${m.width} x ${m.height}, ${m.tiles.rows * m.tiles.cols} tiles`);
    pass("pictures written", `${r.wrote} files in ${LOOK}`);
  } catch (e) { fail("look.py answer read", py.stdout.slice(-800)); }
}
fs.writeFileSync(path.join(LOOK, B2 ? "report-build2.json" : "report.json"), JSON.stringify(report, null, 1));
info(`report: ${path.join(LOOK, B2 ? "report-build2.json" : "report.json")}`);
console.log(fails ? `${fails} step(s) FAILED` : "all steps passed");
process.exit(fails ? 1 : 0);
