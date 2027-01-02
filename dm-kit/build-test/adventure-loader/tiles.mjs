// A ready map's tiles on the live canvas: does the art the map's pack lays as tiles (floors, a cellar, shadows) stand
// where the pack has it? Found in the adventure packs' PC run of 2027-01-02: the Isometric Perspective module sets every
// drawn tile's anchor to its middle, on flat maps too, so a tile whose anchor is its corner is drawn half its size off.
//
//   node dm-kit/build-test/adventure-loader/tiles.mjs --new <map id>   opens a fresh copy of that ready map (not shown to
//                                                    anyone), checks it and puts the copy in the Build bin
//   node dm-kit/build-test/adventure-loader/tiles.mjs "<scene name or id>"   checks a scene that is already in the world:
//                                                    a place the Scene Maker opened against its pack, any other one (a
//                                                    book's own) against what its own tiles say
//
// On the hidden Claude login, with nobody playing. Each tile's drawn corner (its mesh) is held against the corner its
// pack gives it, and a picture of the canvas goes into the run folder's pictures. GENERIC: it knows no adventure.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const say = (s) => console.log(s);
const stop = (m) => { say(`STOPPED    ${m}`); process.exit(1); };
if (!existsSync(path.join(ROOT, "tools", "world-change.mjs"))) stop("run this from the clone's top folder");
const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const pc = await imp("tools/world-cli/pc.mjs");
const { findGamePage, evaluate } = await imp("tools/claude-login.mjs");

const NEW = "zz Tiles ready", args = process.argv.slice(2), fresh = args[0] === "--new", want = fresh ? args[1] : args[0];
if (!want || (!fresh && want.startsWith("--"))) stop('node dm-kit/build-test/adventure-loader/tiles.mjs --new <map id> | "<scene name>"');
const g = pc.gameState();
if (g !== "off") stop(`game check says "${g}": this runs while nobody plays`);
const { page, why } = await findGamePage();
if (!page) stop(`the hidden Claude login is not up (${why})`);
const inPage = (fn, arg) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)}).then((r) => JSON.stringify(r ?? null))`, 120000).then(JSON.parse);

if (fresh) say(`opened     ${await inPage(async ({ place, map }) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "campaign", action: "open", place, map, party: [], go: false, card: false, mood: false } })), { place: NEW, map: want })}`.slice(0, 200));
const name = fresh ? NEW : want;
const r = await inPage(async ({ name }) => {
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), was = canvas.scene?.id ?? null;
  const all = game.scenes.filter((s) => s.name === name || s.id === name);
  if (all.length !== 1) return { error: `${all.length} scenes named "${name}"` };
  const s = all[0], from = s.getFlag("world", "sceneMaker")?.source, src = from ? await fromUuid(from) : s;
  if (!src) return { error: `the pack's map that "${name}" was opened from is gone` };
  await s.view();
  for (let i = 0; i < 80 && (canvas.scene?.id !== s.id || !canvas.ready); i++) await sleep(250);
  if (canvas.scene?.id !== s.id) return { error: "the canvas did not draw it" };
  await sleep(1500);
  const corner = (t) => [Math.round(t.x - t.width * (t.texture.anchorX ?? 0.5)), Math.round(t.y - t.height * (t.texture.anchorY ?? 0.5))];
  const rows = src.tiles.map((p) => {
    const t = (src === s ? p : s.tiles.find((x) => x.texture.src === p.texture.src)), m = t?.object?.mesh;
    return { file: String(p.texture.src).split("/").pop(), hidden: !!t?.hidden, pack: corner(p),
      drawn: m ? [Math.round(m.position.x - t.width * m.anchor.x), Math.round(m.position.y - t.height * m.anchor.y)] : null };
  });
  const d = s.dimensions;
  await canvas.animatePan({ x: d.sceneX + d.sceneWidth / 2, y: d.sceneY + d.sceneHeight / 2, scale: Math.min(window.innerWidth / d.sceneWidth, window.innerHeight / d.sceneHeight), duration: 0 });
  await sleep(1000);
  return { id: s.id, was, rows };
}, { name });
if (r.error) stop(r.error);
const shot = await new Promise((ok) => {
  const ws = new WebSocket(page.webSocketDebuggerUrl), done = (v) => { clearTimeout(t); ws.close(); ok(v); }, t = setTimeout(() => done(""), 30000);
  ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Page.captureScreenshot", params: { format: "jpeg", quality: 85 } }));
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id === 1) done(m.result?.data ?? ""); };
  ws.onerror = () => done("");
});
if (shot) {
  const dir = path.join(pc.RUNS, "pictures"), file = path.join(dir, `tiles-${r.id}.jpg`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, Buffer.from(shot, "base64"));
  say(`picture    ${file}`);
} else say("NOTE       no picture of the canvas");
let bad = r.rows.length ? 0 : 1;
if (bad) say("FAIL       this map has no tiles to check");
for (const t of r.rows) {
  const ok = t.drawn && Math.abs(t.drawn[0] - t.pack[0]) <= 1 && Math.abs(t.drawn[1] - t.pack[1]) <= 1;
  if (!ok) bad++;
  say(`${ok ? "ok  " : "FAIL"}       ${t.file}${t.hidden ? " (hidden)" : ""}: drawn from ${JSON.stringify(t.drawn)}, the pack's corner ${JSON.stringify(t.pack)}`);
}
await inPage(async ({ id, was, bin }) => {
  if (was && was !== id) await game.scenes.get(was)?.view();
  const s = game.scenes.get(id);
  if (!bin || s.active) return;
  const f = game.folders.find((x) => x.type === "Scene" && x.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Scene" }));
  await s.update({ name: `(bin) ${s.name}`, folder: f.id, navigation: false,
    "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "adventure-loader", at: new Date().toISOString().slice(0, 10) } });
}, { id: r.id, was: r.was, bin: fresh });
if (fresh) say(`binned     "${NEW}"`);
say(bad ? `NOT OK     ${bad} fault(s)` : "OK         every tile is drawn where its pack has it");
process.exit(bad ? 1 : 0);
