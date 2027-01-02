// Battlefields that remember (#189, brief project-files/briefs/places-that-age.md, Build 2): the real test, for the PC
// step. Silent: the two sound switches are off first (docs/agents/pc-step.md). Run from the clone's top folder with no
// player in the game, after the deploy and a restart of the hidden login (node dm-kit/panel/claude-login.mjs):
//   node dm-kit/build-test/marks/test-marks.mjs --art       looks only: is every picture the marks use on this PC
//   node dm-kit/build-test/marks/test-marks.mjs             a world backup, then two places in the sandbox ("zz Marks test
//                                                           wild", "zz Marks test town", flag world.marksTest): a short
//                                                           fight of three nameless Humans in each with a death, a Critical
//                                                           Wound, a fire, a Blast and a broken door, then a return after 2
//                                                           days, 4 weeks and a year. Pictures of the wild place at each
//                                                           age go in shots/ beside this file: LOOK AT THEM
//   node dm-kit/build-test/marks/test-marks.mjs --cleanup   bins the two places
// The game's clock is NOT moved: each return makes the marks that much older instead (their own dates), so no clock, wage or
// light in the world runs. No scene is activated; only the hidden login looks at the wild place, for its pictures, and
// goes back. Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { cdp } from "../effects/fx-lib.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const load = (f) => import(pathToFileURL(f).href);
const { findGamePage, evaluate } = await load(path.resolve("tools/claude-login.mjs"))
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.resolve("dm-kit/voice/foundry-module/malus-narrator/marks-engine.js"), "utf8"))?.[1] ?? null;

let fails = 0;
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok || got === undefined ? "" : `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}`}`); };
const done = () => { console.log(fails ? `FAILED: ${fails}` : "ALL PASS"); process.exit(fails ? 1 : 0); };

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const inPage = (fn, arg = null, ms = 60000) => evaluate(found.page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);

const facts = await inPage(() => ({ foundry: game.version, self: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  build: globalThis.MalusMarks?.BUILD ?? null, table: !!globalThis.MalusFight?.tableGM?.(), fight: game.combats.filter((c) => c.started).length }));
info(`Foundry ${facts.foundry}, login ${facts.self}, marks build ${facts.build}`);
if (facts.players.length) { check(false, "0. no player is in the game", facts.players); process.exit(1); }

if (process.argv.includes("--cleanup")) {
  const out = await inPage(async () => {
    const f = game.folders.find((x) => x.type === "Scene" && x.name === "Build bin") ?? await Folder.create({ name: "Build bin", type: "Scene" }), names = [];
    for (const c of game.combats.filter((x) => x.getFlag("world", "marksTest"))) await c.delete();
    for (const s of game.scenes.filter((x) => x.getFlag("world", "marksTest") && !x.getFlag("world", "buildBin") && !x.active)) {
      names.push(s.name);
      await s.update({ name: `(bin) ${s.name}`, folder: f.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "marks/test-marks.mjs", at: new Date().toISOString().slice(0, 10) } });
    }
    return names;
  });
  info(`binned: ${out.join(", ") || "nothing"}`); process.exit(0);
}
check(facts.build === BUILD, `0. this login runs the pushed marks code, ${BUILD} (else: node dm-kit/panel/claude-login.mjs)`, facts.build);
check(facts.table, "0. this login is the table's window (the marks are laid there)");
check(!facts.fight, "0. no fight is running", facts.fight);
if (fails) done();

// ---------- 1. the art ----------
const art = await inPage(async () => {
  const E = globalThis.MalusMarks.engine, out = {};
  for (const [kind, rows] of Object.entries(E.LOOKS)) for (const [stage, row] of Object.entries(rows)) {
    const r = out[`${kind}, ${stage}`] = { have: [], missing: [] };
    for (const src of row.src.filter((s) => s !== "token")) { const img = new Image(); img.src = foundry.utils.getRoute(src);
      await img.decode().then(() => r.have.push(src.split("/").pop()), () => r.missing.push(src)); }
  }
  return out;
});
for (const [k, v] of Object.entries(art)) {
  check(v.have.length > 0, `1. a picture for ${k} is on this PC (${v.have.join(", ") || "none"})`, v.missing);
  if (v.have.length && v.missing.length) info(`   not here, so its next one is used: ${v.missing.join(", ")}`);
}
if (process.argv.includes("--art")) done();

// ---------- 2. two places, a fight in each ----------
const saved = (await load(path.resolve("tools/world-cli/pc.mjs"))).backupWorld();
info(`world backup: ${typeof saved === "string" ? saved : JSON.stringify(saved).slice(0, 200)}`);
const PLACES = [["wild", { kind: "clearing", land: "reikland", season: "summer", seed: 7 }], ["town", { kind: "village", land: "reikland", season: "summer", seed: 7 }]];
const active = await inPage(() => game.scenes.active?.id ?? null);

const fought = (what, args) => inPage(async ({ place, args }) => {
  const SM = (a) => game.macros.getName("Scene Maker").execute({ args: { space: "sandbox", ...a } }), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), MOD = "malus-narrator";
  if (game.scenes.find((s) => s.name === place)) return { error: "already there: run --cleanup first" };
  let said = "";
  try { said = String(await SM({ action: "make", place, go: false, ...args })); } catch (e) { said = `it threw: ${e.message}`; }
  const s = game.scenes.find((x) => x.name === place); if (!s) return { error: said };
  await s.setFlag("world", "marksTest", true);   // before anything else can fail, so --cleanup finds it
  const cast = String(await SM({ action: "cast", place, who: [{ name: "Human", label: "zz Fallen", count: 3, at: "centre", hidden: false, side: "hostile", appears: true }] }));
  const foes = [1, 2, 3].map((i) => s.tokens.find((t) => t.name === `zz Fallen ${i}`));
  if (foes.some((t) => !t)) return { error: `the three Humans were not cast: ${cast}` };
  const c = await Combat.create({ scene: s.id, active: false, flags: { world: { marksTest: true, fightTest: true } } });
  await c.createEmbeddedDocuments("Combatant", foes.map((t) => ({ tokenId: t.id, sceneId: s.id, actorId: t.actorId })));
  await c.startCombat();
  await sleep(800);
  const mid = (t) => ({ x: t.x + s.grid.size / 2, y: t.y + s.grid.size / 2 }), out = { said, cast };
  try {
    await foes[0].actor.createEmbeddedDocuments("Item", [{ name: "zz test wound", type: "critical" }]);       // blood where foe 1 stands
    await foes[2].actor.addCondition("ablaze");                                                              // a scorch where foe 3 stands
    Hooks.callAll("malusBlast", { sceneId: s.id, x: mid(foes[1]).x + s.grid.size * 8, y: mid(foes[1]).y, rating: 3 });   // and one eight squares off
    await sleep(600);
    out.noted = (globalThis.MalusMarks.S.notes.get(s.id) ?? []).map((n) => n.kind).sort();
    await foes[2].actor.removeCondition("ablaze");
    for (const t of foes.slice(0, 2)) { await t.actor.update({ "system.status.wounds.value": 0 }); await t.actor.addCondition("dead"); }
  } finally { await c.delete(); }
  await sleep(2500);
  try { await foes[2].update({ x: foes[2].x + 3 * s.grid.size, y: foes[2].y + 2 * s.grid.size }, { animate: false }); } catch { /* the picture then shows it on its scorch */ }   // the living one steps off the scorch it stood on, so the picture shows it
  out.door = String(await SM({ action: "marks", op: "door", place, at: "centre" }));
  const d = globalThis.MalusMarks.dataOf(s), ours = s.tiles.filter((t) => t.flags?.[MOD]?.mark);
  Object.assign(out, { sceneId: s.id, marks: d.list.map((m) => `${m.kind}:${m.stage}`).sort(), tiles: ours.length,
    off: d.list.filter((m) => m.tile).map((m) => { const t = s.tiles.get(m.tile); return t && Math.abs(t.x - m.x) < 2 && Math.abs(t.y - m.y) < 2 && t.flags?.[MOD]?.mark?.id === m.id ? null : `${m.kind} ${m.id} at ${Math.round(m.x)},${Math.round(m.y)}: ${t ? `its Tile at ${t.x},${t.y} for ${t.flags?.[MOD]?.mark?.kind} ${t.flags?.[MOD]?.mark?.id}` : "no Tile"}`; }).filter(Boolean),
    under: ours.every((t) => !t.hidden && t.locked), standing: foes.map((t) => !t.hidden), bodies: (s.flags?.[MOD]?.bodies ?? []).length, setting: globalThis.MalusMarks.engine.settingOf({ make: s.flags.world.sceneMaker?.make }) });
  return out;
}, { place: `zz Marks test ${what}`, args }, 240000).catch((e) => ({ error: `the check broke off: ${e.message}` }));

// the place seen again after this many days: its marks made that much older, then what the DM is told
const back = (what, days) => inPage(async ({ place, days }) => {
  const MOD = "malus-narrator", s = game.scenes.find((x) => x.name === place), d = globalThis.MalusMarks.dataOf(s), S = 86400;
  const t = game.time.worldTime - days * S;
  await s.update({ [`flags.${MOD}.marks.list`]: d.list.map((m) => ({ ...m, t })) });
  const said = String(await game.macros.getName("Scene Maker").execute({ args: { space: "sandbox", action: "marks", op: "list", place } }));
  const n = globalThis.MalusMarks.dataOf(s), ours = s.tiles.filter((x) => x.flags?.[MOD]?.mark);
  return { said, marks: n.list.map((m) => `${m.kind}:${m.stage}`).sort(), tiles: ours.map((x) => String(x.texture.src).split("/").pop()), bodies: (s.flags?.[MOD]?.bodies ?? []).map((b) => b.kind),
    foes: [1, 2, 3].map((i) => s.tokens.find((x) => x.name === `zz Fallen ${i}`)).map((x) => (x ? (x.hidden ? "put away" : "standing") : "DELETED")), clock: game.time.worldTime };
}, { place: `zz Marks test ${what}`, days }, 120000).catch((e) => ({ error: `the check broke off: ${e.message}` }));

// a picture of the place as the hidden login's own screen shows it (nobody else is shown it): the place is put up in that
// window only, the view moved onto the marks, Foundry's panels hidden for the moment, and the browser photographs itself.
// (r2 read the picture out of the canvas instead: only the part of the map then on screen was painted, four times the same.)
const seen = [];
const shot = async (what, name) => {
  const place = `zz Marks test ${what}`;
  const up = await inPage(async ({ place }) => {
    const s = game.scenes.find((x) => x.name === place), was = canvas.scene?.id ?? null, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      if (canvas.scene?.id !== s.id) { await s.view(); for (let i = 0; i < 80 && (canvas.scene?.id !== s.id || !canvas.ready); i++) await sleep(250); }
      await sleep(1500);
      const ms = globalThis.MalusMarks.dataOf(s).list, cx = ms.reduce((a, m) => a + m.x, 0) / (ms.length || 1), cy = ms.reduce((a, m) => a + m.y, 0) / (ms.length || 1);
      await canvas.animatePan({ x: cx || s.dimensions.width / 2, y: cy || s.dimensions.height / 2, scale: 1, duration: 0 });
      // everything but the map itself: panels, and every window that happens to be open in that login (they covered the marks once)
      if (!document.getElementById("marks-shot-style")) { const st = document.createElement("style"); st.id = "marks-shot-style"; st.textContent = "body > :not(#board) { visibility: hidden !important; }"; document.head.append(st); }
      await sleep(1200);
      // who wears a bloodsplat on this Gamemaster login's own screen: nothing is hidden by hand here (#212)
      const splat = (t) => !!t.object?.bloodsplat && t.object.bloodsplat !== "loading" && !t.object.bloodsplat.destroyed && t.object.bloodsplat.visible;
      const dead = s.tokens.filter((t) => t.actor?.hasCondition?.("dead"));
      return { was, at: [Math.round(canvas.stage.pivot.x), Math.round(canvas.stage.pivot.y)], scene: canvas.scene?.name, splats: !!game.modules.get("monks-bloodsplats")?.active,
        lying: dead.filter((t) => !t.hidden).map(splat), away: dead.filter((t) => t.hidden).map(splat) };
    } catch (e) { return { error: e.message, was }; }
  }, { place }, 120000).catch((e) => ({ error: e.message }));
  let b64 = "";
  if (!up.error) { try { b64 = (await cdp(found.page, "Page.captureScreenshot", { format: "jpeg", quality: 90 })).data ?? ""; } catch (e) { up.error = e.message; } }
  await inPage(async ({ place, was }) => {
    document.getElementById("marks-shot-style")?.remove();
    const s = game.scenes.find((x) => x.name === place); if (was && s && was !== s.id) await game.scenes.get(was)?.view();
  }, { place, was: up.was ?? null }, 60000).catch(() => null);
  if (up.error || b64.length < 2000) { info(`no picture of ${name} (${String(up.error ?? "empty").slice(0, 120)}): open "${place}" in Foundry and look there`); return; }
  fs.mkdirSync(path.join(HERE, "shots"), { recursive: true });
  fs.writeFileSync(path.join(HERE, "shots", `${name}.jpg`), Buffer.from(b64, "base64"));
  info(`picture: ${path.join(HERE, "shots", `${name}.jpg`)} (${up.scene}, the view on ${up.at})`);
  const sum = crypto.createHash("sha256").update(b64).digest("hex");
  check(up.scene === place && !seen.includes(sum), `3. ${name}: the picture is of this place and is not the same as one before it`);
  seen.push(sum);
  if (!up.splats) info(`${name}: Monk's Bloodsplats is off in this world: no splat to look for`);
  else if (name.endsWith("fresh")) check(up.lying.length === 2 && up.lying.every(Boolean), `3. ${name}: the two fresh dead lie as bloodsplats`, up.lying);
  else check(up.away.length === 2 && !up.away.some(Boolean), `3. ${name}: no fresh bloodsplat over the two put away, in a Gamemaster's window (#212)`, up.away);
};

for (const [what, args] of PLACES) {
  const r = await fought(what, args);
  if (r.error) { check(false, `2. ${what}: the place is made and fought in`, r.error.slice(0, 400)); continue; }
  check(JSON.stringify(r.noted) === JSON.stringify(["blood", "scorch", "scorch"]), `2. ${what}: while the fight ran, a Critical Wound, a fire and a Blast were noted`, r.noted);
  check(JSON.stringify(r.marks) === JSON.stringify(["blood:wet", "body:fresh", "body:fresh", "door:splinters", "scorch:black", "scorch:black"]), `2. ${what}: the fight's end laid its marks: two dead, blood, two scorches, and the door the DM broke`, r.marks);
  check(r.tiles === 4 && !r.off.length && r.under, `2. ${what}: four Tiles, each on its mark, locked, none for a body while its token lies there`, r);
  check(r.standing.every(Boolean) && r.bodies === 0, `2. ${what}: the dead tokens still lie there while it is fresh`, r);
  check(/^Marked: a door broken/.test(r.door), `2. ${what}: the DM's broken door is marked`, r.door);
  check(r.setting === (what === "town" ? "peopled" : "wild"), `2. ${what}: the place is read as ${what === "town" ? "one with people" : "wild"}`, r.setting);
  const clock = await inPage(() => game.time.worldTime);
  if (what === "wild") await shot(what, "wild-0-fresh");

  const two = await back(what, 2);
  if (what === "wild" && !two.error) await shot(what, "wild-1-two-days");
  const four = await back(what, 28);
  if (what === "wild" && !four.error) await shot(what, "wild-2-four-weeks");
  const year = await back(what, 400);
  for (const [n, x] of [["2 days", two], ["4 weeks", four], ["a year", year]]) { if (x.error) check(false, `3. ${what}, ${n}: the return`, x.error); else console.log(`     ${n}: ${x.said.split("\n")[0]}`); }
  if (two.error || four.error || year.error) continue;
  check(two.foes.join() === "put away,put away,standing", `3. ${what}, 2 days: the two dead are put away, not deleted; the living one stands`, two.foes);
  if (what === "wild") {
    check(/two bodies, torn by animals/.test(two.said) && /dried blood/.test(two.said) && two.bodies.join() === "flesh,flesh", "3. wild, 2 days: two torn bodies a Reanimate can raise as Zombies, dried blood", two);
    check(/the bones of two/.test(four.said) && four.bodies.join() === "bones,bones" && !four.marks.some((m) => /^blood/.test(m)), "3. wild, 4 weeks: bones a Reanimate can raise as Skeletons, the blood gone", four);
    check(four.tiles.filter((t) => /Skeleton|bones/i.test(t)).length === 2, "3. wild, 4 weeks: two Tiles of bones", four.tiles);
    check(/a few scattered bones/.test(year.said) && !year.bodies.length && !year.marks.some((m) => /^scorch/.test(m)), "3. wild, a year: a few scattered bones nobody can raise, the scorch grown over", year);
    await shot(what, "wild-3-a-year");
  } else {
    check(/Somebody has cleaned up/.test(two.said) && !two.bodies.length && two.marks.join() === "blood:stain,scorch:faded,scorch:faded", "3. town, 2 days: cleaned up, the dead and the door's splinters gone, stains left", two);
    check(/^Nothing is left|Nothing of a fight/.test(four.said) && !four.marks.length && !four.tiles.length, "3. town, 4 weeks: nothing is left, no Tile either", four);
  }
  check(year.clock === clock, `3. ${what}: the game's clock did not move`, [clock, year.clock]);
}
check((await inPage(() => game.scenes.active?.id ?? null)) === active, "4. the scene the table sees did not change");
info("Look at the four pictures in shots/. Fresh: the dead lie as the table's bloodsplats, blood reads as blood, a scorch as a burn on the ground, the door's splinters as broken wood. Two days: the dead lie darkened where they fell, the blood is brown. Four weeks: bones. A year: a few small bones and the splinters, nothing else. The put-away tokens themselves show faintly: a Gamemaster's window draws hidden ones, a player's does not.");
done();
