// Region travel Build 2: the sandbox's own place on the travel maps, as its build and reset now set it (2026-11-20,
// thread "Build region-map travel"). The sandbox was built before Build 2: its copies have no place on the travel maps and
// its test card shows the old Journey line. This does what Sandbox setup's build and reset now do (sandbox.js,
// travelStart: start.json's journey entry, at and pin) and redraws the test card from the deployed test-card.json.
// A script on the hidden login, not a world change file: it runs the Scene Maker's journey ops and the Sandbox setup
// macro, which World CLI cannot.
// Run from the clone's top folder, after the deploy and test-travel.mjs:
//   node dm-kit/build-test/region-travel/sandbox-start.mjs
// It backs up the world, then in the sandbox only: sets the copies at the hub inn on the Reikland ("Places you've been
// (Sandbox)", its own state), pins the inn visited, and clears the journey-map line's mark (so the card is redrawn).
// The campaign's travel state, scenes and tokens are checked to be untouched. It activates no scene. Last it clears the
// bridge's sandbox digest, so these moves (and test-travel.mjs's sandbox drop) never ride on a sandbox DM prompt.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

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

async function start() {
  const T = globalThis.MalusTravel, G = T?.geo;
  if (!T) return { error: "MalusTravel is not loaded in the hidden login (reload it)" };
  if (T.testing) T.testRun(null);
  const SMs = async (args) => String(await game.macros.getName("Scene Maker").execute({ args: { space: "sandbox", ...args } }));
  const out = {};
  const res = await fetch(`worlds/${game.world.id}/dm-helper/sandbox/start.json?t=${Date.now()}`);
  if (!res.ok) return { error: `start.json: HTTP ${res.status} (deployed?)` };
  const S = await res.json(), jd = (S.maps ?? []).find((m) => m.how === "journey");
  if (!jd || !Array.isArray(jd.at)) return { error: "start.json has no journey entry with at (deploy the push)" };
  out.jd = { map: jd.map, at: jd.at, pin: jd.pin ?? null };
  const copies = T.party("sandbox"), real = T.party("campaign");
  out.copies = copies.map((a) => a.name);
  if (!copies.length) return { ...out, error: "no sandbox copies (is the sandbox built?)" };
  const camp0 = JSON.stringify(T.readState("campaign").pcs);
  const campTokens = () => T.mapScenes("campaign").reduce((n, s) => n + s.tokens.filter((k) => copies.some((a) => a.id === k.actorId)).length, 0);
  out.set = await SMs({ action: "journey", op: "set", who: "party", at: jd.at, map: jd.map, why: "the sandbox's stocked start" });
  out.pin = jd.pin ? await SMs({ action: "journey", op: "pin", name: jd.pin, at: jd.at, map: jd.map, visited: true }) : null;
  out.show = await SMs({ action: "journey", op: "show", map: jd.map, go: false });
  const ss = T.readState("sandbox"), js = T.placesJournal("sandbox"), jc = T.placesJournal("campaign");
  out.journal = { name: js?.name ?? null, same: !!(js && jc && js.id === jc.id) };
  out.placed = copies.map((a) => ({ name: a.name, w: ss.pcs?.[a.id]?.w ?? null }));
  out.pins = ss.places.map((p) => `${p.name}${p.visited ? "" : " (heard of)"}`);
  const s = T.travelScenes("sandbox").find((x) => x.flags.world.travel.map === jd.map);
  out.scene = s ? { name: s.name, fixed: s.flags.world.sandboxFixed ?? null,
    copies: copies.map((a) => { const t = s.tokens.find((k) => k.actorId === a.id); return { name: a.name, n: s.tokens.filter((k) => k.actorId === a.id).length, hidden: t?.hidden ?? null }; }),
    real: s.tokens.filter((k) => real.some((a) => a.id === k.actorId)).length } : null;
  out.campaignSame = JSON.stringify(T.readState("campaign").pcs) === camp0;
  out.campaignCopyTokens = campTokens();
  out.where = await SMs({ action: "journey", op: "where" });
  out.mark = String(await game.macros.getName("Sandbox setup").execute({ args: { action: "mark", test: "journey-map", as: "clear" } })).split("\n")[0];
  const card = game.journal.find((x) => x.getFlag("world", "sandboxCard"));
  out.card = card ? card.pages.contents.some((p) => /The travel maps/.test(p.text?.content ?? "")) : null;
  return out;
}

const BRIDGE = "http://127.0.0.1:30777";
const r = await evaluate(page, `(${start.toString()})()`, 240000);
if (r.error) stop(r.error);
info(`start.json journey: ${JSON.stringify(r.jd)}; copies: ${r.copies.join(", ")}`);
check(/^Set /.test(r.set), "the copies set at the sandbox's start", r.set);
if (r.pin != null) check(/Pinned|Moved pin/.test(r.pin) && /visited/.test(r.pin), "the hub inn pinned, visited", r.pin);
check(/Prepared|Already prepared/.test(r.show), "the sandbox's travel map prepared, not shown", r.show.split("\n")[0]);
check(r.journal.name === "Places you've been (Sandbox)" && !r.journal.same, "the sandbox keeps its own state journal", r.journal);
check(r.placed.every((p) => p.w), "every copy has a place", r.placed);
if (r.scene) {
  for (const c of r.scene.copies) check(c.n === 1 && c.hidden === false, `${c.name} has one token on "${r.scene.name}", shown`, c);
  check(r.scene.real === 0, "no real PC's token on the sandbox's map", r.scene);
} else fail("the sandbox's travel scene", `none for ${r.jd.map}`);
check(r.campaignSame && r.campaignCopyTokens === 0, "the campaign's travel state and maps are untouched", { same: r.campaignSame, copyTokens: r.campaignCopyTokens });
info(`pins: ${r.pins.join(", ")}`);
info(`mark: ${r.mark}`);
check(r.card === true, "the test card shows the new travel maps line", r.card);
info(`where:\n${r.where}`);
try {
  const post = async (body) => (await fetch(`${BRIDGE}/digest`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000) })).json();
  const j = await post({ mode: "tutorial", clear: true });
  const k = await post({ mode: "tutorial" });
  check(k.events === 0, "the bridge's sandbox digest cleared (no travel move rides on a sandbox DM prompt)", `${j.events} event(s) dropped; ${k.events} left`);
} catch (e) { fail("the bridge's sandbox digest cleared", `bridge not reachable: ${e.message}`); }
console.log(fails ? `${fails} step(s) FAILED` : "all steps passed");
process.exit(fails ? 1 : 0);
