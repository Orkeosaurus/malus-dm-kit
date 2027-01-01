// Ruins that show their age (#190, brief project-files/briefs/places-that-age.md, Build 1): the real test, for the PC
// step. Silent: the two sound switches are off first (docs/agents/pc-step.md), and no scene is activated. Run from the
// clone's top folder with no player in the game, after the deploy and a restart of the hidden login
// (node dm-kit/panel/claude-login.mjs), which drops the old ages-less code from that window:
//   node dm-kit/build-test/places-that-age/test-ages.mjs --art       looks only: what the free packs on this PC hold for roots,
//                                                                    vines, moss, broken doors and shallow water, and whether
//                                                                    every picture the ages use is there
//   node dm-kit/build-test/places-that-age/test-ages.mjs             a world backup, then nine places in the sandbox ("zz Age
//                                                                    test ...", flag world.agesTest), each checked; their pictures
//                                                                    go on one sheet, shots/ages.jpg beside this file: LOOK AT IT
//   node dm-kit/build-test/places-that-age/test-ages.mjs --cleanup   bins the nine places
// It activates no scene and moves nobody. Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import path from "node:path";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const load = (f) => import(pathToFileURL(f).href);
const { findGamePage, evaluate } = await load(path.resolve("tools/claude-login.mjs"))
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

let fails = 0;
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok || got === undefined ? "" : `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}`}`); };
const done = () => { console.log(fails ? `FAILED: ${fails}` : "ALL PASS"); process.exit(fails ? 1 : 0); };

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const inPage = (fn, arg = null, ms = 60000) => evaluate(found.page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);

const facts = await inPage(async () => ({ foundry: game.version, self: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  ladder: await import("/modules/malus-narrator/ages.js").then((m) => m.LADDER.length, () => 0),
  themes: await fetch(`worlds/${game.world.id}/dm-helper/scene-maker-themes.json?t=${Date.now()}`, { cache: "no-store" }).then((r) => r.json()).then((t) => !!t.ages, () => false) }));
info(`Foundry ${facts.foundry}, login ${facts.self}`);
if (facts.players.length) { check(false, "0. no player is in the game", facts.players); process.exit(1); }

if (process.argv.includes("--cleanup")) {
  const out = await inPage(async () => {
    const f = game.folders.find((x) => x.type === "Scene" && x.name === "Build bin") ?? await Folder.create({ name: "Build bin", type: "Scene" }), names = [];
    for (const s of game.scenes.filter((x) => x.getFlag("world", "agesTest") && !x.getFlag("world", "buildBin") && !x.active)) {
      names.push(s.name);
      await s.update({ name: `(bin) ${s.name}`, folder: f.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "places-that-age/test-ages.mjs", at: new Date().toISOString().slice(0, 10) } });
    }
    return names;
  });
  info(`binned: ${out.join(", ") || "nothing"}`); process.exit(0);
}
check(facts.ladder === 7, "0. this login has the ladder of ages (else: node dm-kit/panel/claude-login.mjs)", facts.ladder);
check(facts.themes, "0. the world folder's scene-maker-themes.json has the ages (else: tools/deploy.ps1)");
if (fails) done();

// ---------- 1. the packs' art ----------
const art = await inPage(async () => {
  const t = await (await fetch(`worlds/${game.world.id}/dm-helper/scene-maker-themes.json?t=${Date.now()}`, { cache: "no-store" })).json();
  const want = { roots: t.ages.look.roots, "still water": t.ages.look.water, moss: t.art["bit:moss"], "broken doors": t.art.rottenDoor }, out = {};
  for (const [k, files] of Object.entries(want)) { out[k] = { have: [], missing: [] };
    for (const f of files) { const src = f.replace(/^(fa|file):/, ""), img = new Image(); img.src = foundry.utils.getRoute(src); await img.decode().then(() => out[k].have.push(`${src.split("/").pop()} ${img.naturalWidth}x${img.naturalHeight}`), () => out[k].missing.push(src)); } }
  return out;
});
for (const [k, v] of Object.entries(art)) { info(`${k}: ${v.have.join(", ") || "none"}`); check(v.have.length > 0 && !v.missing.length, `1. the art for ${k} is on this PC`, v.missing); }
if (process.argv.includes("--art")) {
  const { DATA } = await load(path.resolve("tools/world-cli/pc.mjs")), all = readdirSync(path.join(DATA, "Data", "assets", "fa-free"), { recursive: true }).map(String).filter((f) => /\.(webp|png|jpe?g)$/i.test(f));
  for (const [what, re] of [["roots", /root/i], ["vines", /vine|ivy|creeper/i], ["moss", /moss/i], ["rotten or broken doors", /door.*(broke|rot|ruin|damag|smash)|(broke|rot|ruin|damag|smash).*door/i], ["broken wood", /splinter|debris_pile_wood/i], ["shallow water", /water|puddle/i]]) {
    const hits = all.filter((f) => re.test(path.win32.basename(f)));
    info(`the packs hold for ${what}: ${hits.length}${hits.length ? `, e.g. ${hits.slice(0, 12).map((f) => path.win32.basename(f)).join(", ")}` : ""}`);
  }
  done();
}

// ---------- 2. nine old places ----------
const saved = (await load(path.resolve("tools/world-cli/pc.mjs"))).backupWorld();
info(`world backup: ${typeof saved === "string" ? saved : JSON.stringify(saved).slice(0, 200)}`);
const PLACES = [
  ["crypt, decades", { kind: "crypt", age: "decades", seed: 21 }], ["crypt, centuries", { kind: "crypt", age: "centuries", seed: 21 }], ["crypt, millennia", { kind: "crypt", age: "millennia", seed: 21 }],
  ["Dwarf hold, decades, in Karak Ungor", { kind: "dungeon", by: "dwarf", where: "Karak Ungor", age: 60, seed: 4 }], ["Dwarf hold, centuries, by Ubersreik", { kind: "dungeon", by: "dwarf", where: "Ubersreik", age: "300 years", seed: 4 }], ["Dwarf hold, millennia, orcs now", { kind: "dungeon", by: "dwarf", now: "orc", age: "millennia", seed: 4 }],
  ["ruin, decades", { kind: "ruin", age: "decades", seed: 9, land: "reikland", season: "summer" }], ["ruin, centuries", { kind: "ruin", age: "centuries", seed: 9, land: "reikland", season: "summer" }], ["ruin, millennia", { kind: "ruin", age: "millennia", seed: 9, land: "reikland", season: "summer" }],
];
const active = await inPage(() => game.scenes.active?.id ?? null), pics = [];
for (const [what, args] of PLACES) {
  const place = `zz Age test ${what}`;
  const r = await inPage(async ({ place, args }) => {
    const D = () => globalThis.SceneMakerDungeon, had = game.scenes.find((s) => s.name === place);
    if (had) return { error: "already there: run --cleanup first" };
    let said = "";
    try { said = String(await game.macros.getName("Scene Maker").execute({ args: { space: "sandbox", action: "make", place, go: false, ...args } })); } catch (e) { said = `it threw: ${e.message}`; }
    const s = game.scenes.find((x) => x.name === place); if (!s) return { error: said };
    await s.setFlag("world", "agesTest", true);   // before anything else can fail, so --cleanup finds it
    if (/^it threw/.test(said)) return { error: said };
    // the same place from its seed again, as `rebuild`'s helpers do: the walls Foundry has are the engine's
    const themes = await (await fetch(`worlds/${game.world.id}/dm-helper/scene-maker-themes.json?t=${Date.now()}`, { cache: "no-store" })).json(), f = s.flags.world.sceneMaker;
    const m = D().make(themes, { place, kind: f.make.kind, by: f.make.by, land: f.make.land, season: f.make.season, state: f.make.state, purpose: f.make.purpose, now: f.make.now, seed: f.make.seed, ...f.make.asked }, await import("/modules/malus-narrator/ages.js"));
    return { said, walls: s.walls.filter((w) => !w.door).length, doors: s.walls.filter((w) => w.door).length, want: { walls: m.walls.length, doors: m.doors.length, rotten: m.rotten?.length ?? 0 }, seed: f.make.seed === m.seed, pic: s.background?.src ?? s.levels?.contents?.[0]?.background?.src ?? null,
      blocked: (m.rotten ?? []).filter((d) => s.walls.some((w) => w.c.every((v, i) => Math.abs(v - (d.c[i] * m.k + (i % 2 ? s.dimensions.sceneY : s.dimensions.sceneX))) < 3))).length,
      sounds: s.sounds.size, lights: s.lights.size };
  }, { place, args }, 180000).catch((e) => ({ error: `the check broke off: ${e.message}` }));
  if (r.error) { check(false, `2. ${what} is made`, r.error.slice(0, 400)); continue; }
  console.log(r.said.split("\n").filter((l) => /^(Made|Who lives|A fallen|Rotten|Fallen stone|Filled|Looks|Notes|Picture)|flooded|mound/.test(l)).map((l) => `     ${l}`).join("\n"));
  const old = /orcs|centuries|millennia/.test(what) && !/hold, centuries/.test(what);
  check(/abandoned for (decades|centuries|millennia)/.test(r.said) && r.walls === r.want.walls && r.doors === r.want.doors && r.seed, `2. ${what}: the answer says the age, and its seed gives the same walls and doors again`, r);
  check(!r.blocked, `2. ${what}: nothing stands where its ${r.want.rotten} broken doors were`, r.blocked);
  if (old && !/ruin/.test(what)) check(/roots through the walls/.test(r.said), `2. ${what}: the packs' roots are in the picture, and the answer says so`);
  if (old) check(/moss on the stones/.test(r.said), `2. ${what}: moss is in the picture, and the answer says so`);
  if (/crypt, (centuries|millennia)/.test(what)) check(/flooded to the (ankle|waist)/.test(r.said) && /^A fallen roof blocks/m.test(r.said), `2. ${what}: a flooded room with its depth, and a fall`);
  if (/crypt, millennia/.test(what)) check(/^Filled in/m.test(r.said), `2. ${what}: rooms filled in are named`);
  if (/Dwarf hold, (decades|centuries)/.test(what)) check(!/flooded|^Filled in/m.test(r.said), `2. ${what}: no flooded and no filled room yet, its stone is a step behind`);
  if (/Karak Ungor/.test(what)) check(/^Who lives here now: Karak Ungor .*goblin/m.test(r.said) && /used by goblin/.test(r.said), `2. ${what}: a hold the books name has its Goblins`);
  if (/Ubersreik/.test(what)) check(/^Who lives here now: the table for the Grey Mountains, rolled \d+/m.test(r.said), `2. ${what}: the travel maps know the town, so the Grey Mountains' table was rolled`);
  if (/orcs now/.test(what)) check(!/^Who lives/m.test(r.said), `2. ${what}: the DM said who, so nothing was rolled`);
  if (/ruin, millennia/.test(what)) check(/only a mound/.test(r.said) && !/woodpile/.test(r.said), `2. ${what}: a mound, and no wood left`);
  if (r.pic) pics.push([what, r.pic]);
}
check((await inPage(() => game.scenes.active?.id ?? null)) === active, "2. the scene the table sees did not change");

// ---------- 3. the sheet to look at ----------
const sheet = await inPage(async (pics) => {
  const W = 900, H = 700, c = new OffscreenCanvas(W * 3, H * Math.ceil(pics.length / 3)), g = c.getContext("2d"); g.fillStyle = "#222"; g.fillRect(0, 0, c.width, c.height);
  for (const [i, [what, src]] of pics.entries()) { const img = new Image(); img.src = foundry.utils.getRoute(src); await img.decode(); const k = Math.min((W - 10) / img.naturalWidth, (H - 44) / img.naturalHeight), x = (i % 3) * W, y = Math.floor(i / 3) * H;
    g.drawImage(img, x + 5, y + 40, img.naturalWidth * k, img.naturalHeight * k); g.fillStyle = "#fff"; g.font = "26px sans-serif"; g.fillText(what, x + 8, y + 29); }
  const buf = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.88 })).arrayBuffer()); let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); return btoa(s);
}, pics, 120000);
mkdirSync(path.join(HERE, "shots"), { recursive: true });
const out = path.join(HERE, "shots", "ages.jpg");
writeFileSync(out, Buffer.from(sheet, "base64"));
info(`the nine pictures are on one sheet: ${out}`);
info("Look at it. Each row gets older to the right. Roots and moss read as growth, not as stains; water reads as water; a fallen roof reads as a heap that shuts the way; a broken door reads as old planks, and a fallen stone one as flat slabs, in a doorway that is open; filled-in rooms read as earth in the rock, each joined to its heap; the squatters' things in the Dwarf hold stand on top of the decay; a mound reads as a grown-over hump.");
done();
