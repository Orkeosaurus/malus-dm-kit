// Background sounds, Build 3 (spec #174, brief project-files/briefs/background-sounds.md, "Build 3 as built"): sounds at a
// spot on the map, the real test, for the PC step. Nothing is heard: "Background sounds" is off (test-beds.mjs --switch
// off comes first, and the main run turns it off itself), and only the hidden login plays, its own Environment slider at
// 0. Each run that changes the world backs it up first. Run from the clone's top folder with no player in the game, after
// the deploy, a restart of the hidden login (node dm-kit/panel/claude-login.mjs) and node tools/fetch-sounds.mjs files:
//   node dm-kit/build-test/background-sounds/test-spots.mjs             a world backup, then checks 0 to 5, on four maps of
//                                                                       its own in the sandbox ("zz Spots test ...", flag
//                                                                       world.spotsTest)
//   node dm-kit/build-test/background-sounds/test-spots.mjs --reset     check 6: a world backup, then two sandbox resets
//   node dm-kit/build-test/background-sounds/test-spots.mjs --cleanup   bins the four maps
// It activates no scene and moves nobody: the hidden login alone looks at its maps, by a test token that is taken off.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NARRATOR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const load = (f) => import(pathToFileURL(f).href);
const E = await load(path.join(NARRATOR, "spots-engine.js"));
const { findGamePage, evaluate } = await load(path.resolve("tools/claude-login.mjs"))
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

let fails = 0;
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok || got === undefined ? "" : `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}`}`); };
const done = () => { console.log(fails ? `FAILED: ${fails}` : "ALL PASS"); process.exit(fails ? 1 : 0); };

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const inPage = (fn, arg = null, ms = 60000) => evaluate(found.page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const sm = (args) => inPage(async (a) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "sandbox", ...a } })), args, 180000);

// ---------- 0. what the build relies on ----------
const facts = await inPage(async () => {
  const data = await (await fetch(`worlds/${game.world.id}/dm-helper/sound-beds.json?t=${Date.now()}`, { cache: "no-store" })).json().catch(() => null), SP = globalThis.MalusSpots;
  return { foundry: game.version, self: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), build: SP?.build ?? null, on: game.settings.get("malus-narrator", "bedsOn"),
    bad: data?.spots && SP ? SP.engine.check(data) : ["sound-beds.json has no spots, or the module's new code is not in this login"], locked: !!game.audio?.locked, volume: game.settings.get("core", "globalAmbientVolume") };
});
info(`Foundry ${facts.foundry}, login ${facts.self}`);
if (facts.players.length) { check(false, "0. no player is in the game", facts.players); process.exit(1); }
if (process.argv.includes("--cleanup")) {
  const out = await inPage(async () => {
    const f = game.folders.find((x) => x.type === "Scene" && x.name === "Build bin") ?? await Folder.create({ name: "Build bin", type: "Scene" }), names = [];
    for (const s of game.scenes.filter((x) => x.getFlag("world", "spotsTest") && !x.getFlag("world", "buildBin") && !x.active)) {
      names.push(s.name);
      await s.update({ name: `(bin) ${s.name}`, folder: f.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "background-sounds/test-spots.mjs", at: new Date().toISOString().slice(0, 10) } });
    }
    return names;
  });
  info(`binned: ${out.join(", ") || "nothing"}`); process.exit(0);
}
check(facts.build === E.BUILD, `0. this login runs ${E.BUILD} (else: node dm-kit/panel/claude-login.mjs)`, facts.build);
check(!facts.bad.length, "0. the spots in the world folder's sound-beds.json are whole", facts.bad);
if (fails) process.exit(1);
const DATA = JSON.parse(readFileSync(path.join(HERE, "..", "..", "foundry", "sound-beds.json"), "utf8"));

// what stands on a scene: our sounds, and for each fire whether a light burns on it
const look = (name) => inPage((n) => {
  const s = game.scenes.find((x) => x.name === n && !x.getFlag("world", "buildBin"));
  if (!s) return null;
  const mine = s.sounds.filter((d) => d.flags.world?.sceneMaker?.spot);
  return { id: s.id, count: mine.reduce((o, d) => { const k = d.flags.world.sceneMaker.spot; o[k] = (o[k] ?? 0) + 1; return o; }, {}),
    odd: mine.filter((d) => d.walls || !d.easing || d.effects?.muffled?.type !== "lowpass" || !d.path || !(d.radius > 0) || (d.flags.world.sceneMaker.fire && !MalusSpots.engine.burning(d, s.lights, s.grid.size))).map((d) => d.toObject()) };
}, name);

const pc = await load(path.resolve("tools/world-cli/pc.mjs"));
const saved = pc.backupWorld();
info(`world backup: ${typeof saved === "string" ? saved : JSON.stringify(saved).slice(0, 200)}`);

// ---------- 6. the sandbox reset ----------
// Each map's spots are taken off first, so a reset that puts nothing back shows. The first reset gives a start from
// before this build its sounds; the second puts back what the first one kept.
if (process.argv.includes("--reset")) {
  if (facts.on) { check(false, '6. "Background sounds" is off (test-beds.mjs --switch off)'); process.exit(1); }
  const strip = () => inPage(async () => {
    for (const s of game.scenes.filter((x) => x.getFlag("world", "sandboxStart") && !x.getFlag("world", "buildBin"))) {
      const ids = s.sounds.filter((d) => MalusSpots.engine.isSpot(d)).map((d) => d.id);
      if (ids.length) await s.deleteEmbeddedDocuments("AmbientSound", ids);
    }
  });
  const reset = async () => {
    await strip();
    const said = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 300000);
    check(!/spot sounds are not back/.test(said), "6. the reset says nothing of a map left without its sounds", said.split("\n").filter((l) => /not back/.test(l)).join("\n"));
    return await inPage(async () => {
      const out = [];
      for (const s of game.scenes.filter((x) => x.getFlag("world", "sandboxStart") && !x.getFlag("world", "buildBin"))) {
        const mine = s.sounds.filter((d) => MalusSpots.engine.isSpot(d)).map((d) => `${d.flags.world.sceneMaker.spot} ${d.id}`).sort();
        const missing = Number(/: (\d+) made/.exec(String(await game.macros.getName("Scene Maker").execute({ args: { space: "sandbox", action: "spot-sounds", place: s.id } })))?.[1] ?? NaN);
        out.push({ name: s.name, mine, missing, kept: s.getFlag("world", "sandboxStart").sounds?.length ?? null });
      }
      return out;
    }, null, 120000);
  };
  const first = await reset(), second = await reset();
  for (const m of first) check(m.missing === 0 && m.kept !== null, `6. ${m.name}: ${m.mine.length} spots after a reset, none missing, kept in its start`, m);
  check(first.some((m) => m.mine.length), "6. at least one fixed map sounds", first.map((m) => m.name));
  check(JSON.stringify(first.map((m) => m.mine)) === JSON.stringify(second.map((m) => m.mine)), "6. a second reset puts the very same ones back", { first, second });
  done();
}

const env = await inPage(async () => { await game.settings.set("malus-narrator", "bedsOn", false); await game.settings.set("core", "globalAmbientVolume", 0); return game.settings.get("core", "globalAmbientVolume"); });
if (env !== 0) { check(false, "0. this login's Environment slider is at 0", env); process.exit(1); }
if (facts.locked) {   // a window's sound is locked until a key or a click: one key nobody has
  await new Promise((ok, no) => {
    const ws = new WebSocket(found.page.webSocketDebuggerUrl);
    ws.onopen = () => { for (const [id, type] of [[1, "keyDown"], [2, "keyUp"]]) ws.send(JSON.stringify({ id, method: "Input.dispatchKeyEvent", params: { type, key: "F24", code: "F24", windowsVirtualKeyCode: 135 } })); };
    ws.onmessage = (e) => { if (JSON.parse(e.data).id === 2) { ws.close(); ok(); } };
    ws.onerror = no;
  }).catch(() => null);
  await new Promise((r) => setTimeout(r, 1500));
}
const viewed = await inPage(() => ({ back: canvas.scene?.id ?? null, active: game.scenes.active?.id ?? null }));
try {
  // ---------- 1. the files ----------
  const files = await inPage(async (list) => {
    const out = [];
    for (const f of list) { const s = new foundry.audio.Sound(f, { context: game.audio.environment }); try { await s.load(); } catch { /* told below */ } out.push({ f, ok: !!s.loaded && !s.failed, seconds: Math.round(s.duration ?? 0) }); }
    return out;
  }, [...new Set(Object.values(DATA.spots).map((s) => `${DATA.base}${s.file}`))], 120000);
  check(files.every((f) => f.ok), "1. each file of a spot loads and decodes", files.filter((f) => !f.ok));

  // ---------- 2. made maps hold their sounds ----------
  const MAPS = [["zz Spots test camp", { action: "make", kind: "camp", seed: 7, land: "reikland" }, ["campfire"]], ["zz Spots test smithy", { action: "make", kind: "village", seed: 7, land: "reikland" }, ["forge", "well"]],
    ["zz Spots test bank", { action: "make", kind: "riverbank", seed: 11, land: "reikland" }, ["river", "mill wheel"]], ["zz Spots test inn", { action: "build", kind: "room", rooms: ["taproom", "bedroom"] }, ["hearth"]]];
  const had = {};
  for (const [place, args, want] of MAPS) {
    if (!(await look(place))) { const said = await sm({ ...args, place, go: false }); if (!(await look(place))) { check(false, `2. ${place} is made`, said.slice(0, 300)); continue; } }
    await inPage(async (n) => { await game.scenes.getName(n).setFlag("world", "spotsTest", true); }, place);
    const got = await look(place);
    had[place] = got;
    check(want.every((k) => got.count[k] > 0) && !got.odd.length, `2. ${place}: ${JSON.stringify(got.count)}, muffled by walls, every fire on a light that burns`, got);
  }

  // ---------- 3. rebuild ----------
  const sorted = (count) => JSON.stringify(Object.entries(count ?? {}).sort());     // a sound made again may come in another order
  const same = async (n, what) => { const now = await look(n); check(sorted(now?.count) === sorted(had[n]?.count) && now?.id === had[n]?.id, what, { before: had[n]?.count, after: now?.count }); };
  const strip = (n) => inPage(async (x) => { const s = game.scenes.getName(x); await s.deleteEmbeddedDocuments("AmbientSound", s.sounds.map((d) => d.id)); return s.sounds.size; }, n);
  for (const n of ["zz Spots test bank", "zz Spots test inn"].filter((x) => had[x])) {
    await strip(n); await sm({ action: "rebuild", scene: n });
    await same(n, `3. ${n}: a rebuild puts its sounds back from its start`);
    await strip(n); await sm({ action: "rebuild", scene: n, keep: true }); await sm({ action: "rebuild", scene: n });   // now its start is one from before this build
    await same(n, `3. ${n}: a start with no sounds, as an old map's, gets them on a rebuild`);
  }

  // ---------- 4. by ear, in this window alone: near the hearth, behind the wall, the fire out and lit ----------
  const ear = had["zz Spots test inn"] ? await inPage(async (id) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), s = game.scenes.get(id), size = s.grid.size, out = {};
    await s.view();
    for (let i = 0; i < 80 && (canvas.scene?.id !== id || !canvas.ready); i++) await wait(250);
    if (canvas.scene?.id !== id || !canvas.ready) return { error: "this login did not draw the map" };
    const p = canvas.sounds.placeables.find((x) => x.document.flags.world?.sceneMaker?.spot === "hearth"), h = p.document, l = s.lights.find((x) => Math.hypot(x.x - h.x, x.y - h.y) < size / 2);
    const muffled = [], was = p.applyEffects;
    p.applyEffects = function (o) { muffled.push(!!o?.muffled); return was.call(this, o); };
    MalusSpots.trial(true);
    const [t] = await s.createEmbeddedDocuments("Token", [{ name: "zz spots test ear", width: 1, height: 1, x: h.x + size, y: h.y, sight: { enabled: true, range: 30 }, hidden: true, flags: { world: { spotsTest: true } } }]);
    try {
      const hear = async (ms = 2500) => { await wait(ms); return { playing: !!p.sound?.playing, volume: Math.round((p.sound?.volume ?? 0) * 100) / 100, muffled: muffled.at(-1) ?? null }; };
      // a plain update({x, y}) stops at the first wall (Foundry 14 runs it as a walk), so the ear is put there through walls
      const go = async (dx, dy) => {
        const x = Math.round(h.x + dx * size - size / 2), y = Math.round(h.y + dy * size - size / 2);
        await t.move([{ x, y }], { method: "api", autoRotate: false, showRuler: false, animate: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } });
        return { ...(await hear()), there: Math.hypot(t.x - x, t.y - y) <= 2, yards: Math.round(Math.hypot(dx, dy) * s.grid.distance * 10) / 10 };
      };
      // a place with a wall between it and the hearth: which side that is depends on where the room has its hearth
      const walled = ([dx, dy]) => CONFIG.Canvas.polygonBackends.sound.testCollision({ x: h.x + dx * size, y: h.y + dy * size }, { x: h.x, y: h.y }, { type: "sound", mode: "any" });
      const behind = [[-2.5, 0.5], [0.5, -2.5], [2.5, 0.5], [0.5, 2.5]].find(walled);
      t.object.control({ releaseOthers: true });
      out.near = await go(1.5, 0.5); out.far = await go(4, 1.5); out.wall = behind ? await go(...behind) : { error: "no wall within 2.5 squares of the hearth" };
      out.covered = MalusBeds.engine.plan({ bed: "camp", hour: 12, covered: MalusSpots.engine.covered([{ kind: "hearth", x: h.x, y: h.y }], s.lights, { spots: { hearth: { bed: "campfire" } } }, { listening: MalusSpots.state().listening, size }) }, { layers: { campfire: { file: "x", level: 1 } }, beds: { camp: { layers: ["campfire"] } } }).covered;
      await go(1.5, 0.5);
      await l.update({ hidden: true }); out.doused = await hear();
      await l.update({ hidden: false }); out.lit = await hear();
      MalusSpots.trial(false); out.off = await hear();
    } finally {
      MalusSpots.trial(false); p.applyEffects = was;
      await s.deleteEmbeddedDocuments("Token", [t.id]);
      if (l.hidden) await l.update({ hidden: false });
    }
    return out;
  }, had["zz Spots test inn"] ? (await look("zz Spots test inn")).id : null, 120000) : { error: "no inn was made" };
  info(`4. ${JSON.stringify(ear)}`);
  if (ear.error) check(false, "4. the inn is heard by a token", ear.error);
  else {
    check(ear.near.playing && ear.near.volume > ear.far.volume && ear.far.volume > 0, "4. the hearth plays, louder near it than across the room", [ear.near, ear.far]);
    check(ear.near.there && ear.far.there && ear.wall.there, "4. the token stood where each of these was heard", [ear.near, ear.far, ear.wall]);
    check(ear.near.muffled === false && ear.wall.playing && ear.wall.volume > 0 && ear.wall.muffled === true, "4. a wall between the token and the hearth muffles it, and does not silence it", [ear.near, ear.wall]);
    check(ear.covered.join() === "campfire", "4. with a token to hear by, a bed leaves its own fire out", ear.covered);
    check(!ear.doused.playing && ear.lit.playing, "4. put out, the fire falls silent; lit again, it is heard", [ear.doused, ear.lit]);
    check(!ear.off.playing, '4. with "Background sounds" off nothing of ours plays', ear.off);
  }

  // ---------- 5. dress ----------
  if (had["zz Spots test inn"]) {
    const n = "zz Spots test inn", before = (await look(n)).count;
    await sm({ action: "dress", place: n, props: [{ kind: "campfire", at: "centre", lit: false }] });
    const after = await look(n);
    check(after.count.campfire === (before.campfire ?? 0) + 1 && after.odd.length === 1, "5. a campfire put down unlit has its sound, and it is silent", after);
    await sm({ action: "rebuild", scene: n });
    await same(n, "5. a rebuild takes the campfire's sound away with it");
  }
} catch (e) { check(false, "the run", String(e?.message ?? e)); } finally {
  await inPage(async ({ on, volume, back }) => {
    globalThis.MalusSpots?.trial(false);
    if (back && canvas.scene?.id !== back) await game.scenes.get(back)?.view();
    await game.settings.set("core", "globalAmbientVolume", volume);
    await game.settings.set("malus-narrator", "bedsOn", on);
  }, { on: facts.on, volume: facts.volume, back: viewed.back }).catch((e) => check(false, "putting the settings back", String(e)));
  info(`"Background sounds" is ${facts.on ? "on" : "off"} again, this login's Environment slider at ${facts.volume}`);
}
check((await inPage(() => game.scenes.active?.id ?? null)) === viewed.active, "the active scene did not change");
done();
