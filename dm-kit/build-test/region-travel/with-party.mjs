// Region travel Build 2: a PC with no place on the travel maps joins the party (2026-11-20, thread "Build region-map travel").
// Build 1 set the party at the campaign's present place before Riki had a player login, so Lambert, in the party now that
// his player's login owns him, had no place. The campaign log ("Current situation") says "Lambert: on the cart if played
// tonight (Gundrik is taking him to Frohnbach)", so each PC with no place is set at Gundrik's, with that why.
// A script on the hidden login, not a world change file: it runs the Scene Maker's journey ops (the Malus Narrator
// module's travel state, scenes and tokens), which World CLI cannot.
// Run from the clone's top folder, after test-travel.mjs has passed:
//   node dm-kit/build-test/region-travel/with-party.mjs
// It backs up the world, then in the campaign only: sets each PC with no place at Gundrik's (journey set: the DM's hand,
// no digest line), brings every campaign travel scene up to date (a scene made before Build 2 switches to its map's
// unlabelled picture), and reports in words: campaign scenes are not pictured (World CLI decision 9). It changes no PC
// sheet, moves no PC who already has a place and activates no scene.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const WITH = "Gundrik";
const WHY = "on the cart with Gundrik (campaign log, Current situation)";

const REPO = process.cwd();
if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { console.log("FAIL run this from the clone's top folder"); process.exit(1); }
const { findGamePage, evaluate } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
let fails = 0;
const pass = (what, detail = "") => console.log(`PASS ${what}${detail ? `: ${detail}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const check = (ok, what, got) => (ok ? pass(what, typeof got === "string" ? got : "") : fail(what, got));
const info = (what) => console.log(`INFO ${String(what).replace(/\n/g, "\n     ")}`);
const stop = (why) => { fail(why); console.log(`${fails} step(s) FAILED`); process.exit(1); };

const on = spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8" }).stdout.trim();
if (on !== "off") stop(`players out of the game (tools/game-on.mjs says "${on}")`);
const page = (await findGamePage()).page;
if (!page) stop("the hidden Claude login in the Malus world");
try {
  const pc = await import(pathToFileURL(path.join(REPO, "tools", "world-cli", "pc.mjs")).href);
  const b = pc.backupWorld();
  pass("world backed up", `${b.path} (${b.files} files)`);
} catch (e) { stop(`world backup: ${e.message}`); }

async function join({ withName, why }) {
  const T = globalThis.MalusTravel, G = T?.geo;
  if (!T) return { error: "MalusTravel is not loaded in the hidden login (reload it)" };
  if (T.testing) T.testRun(null);
  const SM = async (args) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "campaign", ...args } }));
  const out = { sets: [] };
  const ch = await T.loadChain(true);
  const pcs = T.party("campaign"), st = T.readState("campaign");
  const owner = (a) => game.users.find((u) => !u.isGM && u.character?.id === a.id) ?? null;
  out.party = pcs.map((a) => ({ name: a.name, player: owner(a)?.name ?? null, placed: !!st.pcs?.[a.id]?.w }));
  const host = pcs.find((a) => G.fold(a.name).startsWith(G.fold(withName)));
  if (!host) return { ...out, error: `no PC named ${withName} in the party` };
  const hw = st.pcs?.[host.id]?.w;
  if (!hw) return { ...out, error: `${host.name} has no place on the travel maps (place-party.mjs sets the party)` };
  const missing = pcs.filter((a) => !st.pcs?.[a.id]?.w);
  out.missing = missing.map((a) => a.name);
  for (const a of missing) out.sets.push(await SM({ action: "journey", op: "set", who: a.name, at: { world: hw }, why }));
  // every campaign travel scene up to date: a scene from before Build 2 takes its map's unlabelled picture (adopt)
  for (const s of T.mapScenes("campaign")) await T.sync(s);
  const st2 = T.readState("campaign");
  out.after = pcs.map((a) => ({ name: a.name, d: st2.pcs?.[a.id]?.w ? Math.round(G.dist(st2.pcs[a.id].w, hw)) : null,
    by: st2.pcs?.[a.id]?.by ?? null, owns: owner(a) ? a.testUserPermission(owner(a), "OWNER") : null }));
  const pts = pcs.map((a) => st2.pcs?.[a.id]?.w).filter(Boolean);
  const rest = G.restingMap(ch.maps, pts);
  out.rest = rest?.id ?? null;
  // the tokens on each campaign travel scene whose map holds the whole party (the resting map's own scene is made by the
  // first journey show at the table, so it may not exist yet; this script makes no scene)
  const tok = (scene) => ({ scene: scene.name, map: scene.flags.world.travel.map, pcs: pcs.map((a) => { const t = scene.tokens.find((k) => k.actorId === a.id); return { name: a.name, n: scene.tokens.filter((k) => k.actorId === a.id).length, hidden: t?.hidden ?? null }; }) });
  const holding = (scene) => { const m = ch.maps.find((x) => x.id === scene.flags.world.travel.map); return !!m && pts.every((w) => G.holds(m, w)); };
  out.restScene = T.mapScenes("campaign").some((s) => s.flags.world.travel.map === rest?.id);
  out.tokens = T.mapScenes("campaign").filter(holding).map(tok);
  out.art = [];
  for (const s of T.travelScenes("campaign")) {
    const e = ch.cat.find((x) => x.id === s.flags.world.travel.map);
    if (!e?.art) continue;
    let lv = null;
    try { lv = s.initialLevel ?? s.levels?.contents?.[0] ?? null; } catch (err) { lv = null; }
    const src = lv?.background?.src ?? s.background?.src ?? null;
    out.art.push({ scene: s.name, src, art: e.art, ok: src === e.art, artSet: s.flags.world.sceneMaker?.artSet ?? null });
  }
  out.where = await SM({ action: "journey", op: "where" });
  out.status = String(await game.macros.getName("DM Helper").execute({ args: { action: "status" } })).split("\n").find((l) => /Travel maps:/.test(l)) ?? null;
  return out;
}

const r = await evaluate(page, `(${join.toString()})(${JSON.stringify({ withName: WITH, why: WHY })})`, 240000);
info(`party: ${(r.party ?? []).map((p) => `${p.name} (${p.player ?? "no player login"}${p.placed ? "" : ", no place yet"})`).join("; ")}`);
if (r.error) stop(r.error);
if (!r.missing.length) pass("every PC already has a place on the travel maps", "nobody set");
for (const s of r.sets) check(/^Set /.test(s), "set with the party", s);
for (const a of r.after) check(a.d != null && a.d <= 2, `${a.name} stands with ${WITH}`, a);
for (const a of r.after) if (a.owns === false) fail(`${a.name}'s player owns their PC (so can drag the token)`, a);
info(`the resting map: ${r.rest}${r.restScene ? "" : " (no campaign scene for it yet: the first journey show at the table makes it)"}`);
if (!r.tokens.length) fail("a campaign travel scene whose map holds the whole party", "none");
for (const s of r.tokens) for (const p of s.pcs) check(p.n === 1 && p.hidden === false, `${p.name} has one token on "${s.scene}", shown`, p);
for (const a of r.art) check(a.ok, `"${a.scene}" shows its map's unlabelled picture`, a);
info(`where:\n${r.where}`);
check(!!r.status, "the DM Helper's status has the travel line", r.status);   // of the active scene's space (the sandbox's when a sandbox scene is up)
console.log(fails ? `${fails} step(s) FAILED` : "all steps passed");
process.exit(fails ? 1 : 0);
