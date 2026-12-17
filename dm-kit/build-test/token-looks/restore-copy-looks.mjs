// One-off fix (thread "Build mounts Build 1", 2026-12-17; Dustin: "why did you change gundrik's icon?", "gundriks token is
// still changed"): a sandbox copy's tokens that still wear a stranger's look. The Fall to Chaos (#82) PC runs of
// 2026-12-13, before a606a2a ("the fallen's token keeps its name and picture"), let looks.js give the fallen copy's
// tokens a stranger's picture (the Core "engineer") and, on some maps, the name "Stranger". The undo of that day gave
// one token its name back but not its picture, and a sandbox reset puts back the sheet, not tokens on maps. Since then
// the fall rehearsal records and restores the picture the token wears, so the wrong one stayed. The copy's own sheet
// (portrait and prototype token) was never changed, so it says what the tokens should wear.
//
// Why a script on the hidden login and not a world change file: World CLI finds a token only by its name, and three of
// these tokens are named "Stranger" on maps where NPC strangers stand too; this finds them by the copy's actor id.
// Only sandbox copies (flags world.tutorialCopy + tutorialOf) are touched, never a real PC, never a binned scene.
//
// Run from the clone's top folder, Foundry up, no player in the game:
//   node dm-kit/build-test/token-looks/restore-copy-looks.mjs         says what it would change; writes nothing
//   node dm-kit/build-test/token-looks/restore-copy-looks.mjs --run   backs the world up, then puts each token back
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// from the clone's top folder, not from this file: dm-kit is a link on the PC and a relative import leaves the clone
const { findGamePage, evaluate } = await import(pathToFileURL(path.join(process.cwd(), "tools", "claude-login.mjs")).href);
const RUN = process.argv.includes("--run");
const short = (d) => (typeof d === "string" ? d : JSON.stringify(d)).replace(/\n/g, " | ").slice(0, 1200);
let page, failed = 0;
const inPage = (fn, arg = null, ms = 120000) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail !== "" && detail != null ? `  (${short(detail)})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${short(detail)}`);

// in the page: every token of a sandbox copy whose name, picture or look mark is not the copy's own
function survey() {
  const isCopy = (x) => { const of = x?.getFlag?.("world", "tutorialOf"); return !!x?.getFlag?.("world", "tutorialCopy") && !!of && of !== x.id && !x.getFlag?.("world", "buildBin"); };
  const players = game.users.filter((u) => u.active && !u.isGM).map((u) => u.name);
  const out = [];
  for (const a of game.actors.filter(isCopy)) {
    const want = { name: a.prototypeToken?.name || a.name, img: a.prototypeToken?.texture?.src || null };
    for (const s of game.scenes) {
      if (s.getFlag?.("world", "buildBin")) continue;
      for (const t of s.tokens) {
        if (t.actorId !== a.id) continue;
        const look = t.getFlag?.("world", "malusLook") ?? null;
        const bad = { name: t.name !== want.name, img: !!want.img && t.texture?.src !== want.img, look: !!look };
        if (bad.name || bad.img || bad.look) out.push({ copy: a.name, copyId: a.id, scene: s.name, sceneId: s.id, token: t.id, name: t.name, img: t.texture?.src ?? null, look, want, bad });
      }
    }
  }
  return { players, user: game.user?.name, gm: !!game.user?.isGM, tokens: out };
}
// in the page: put each one back (name and picture from the copy's sheet; the look mark off, in its own update)
async function restore(list) {
  const done = [];
  for (const r of list) {
    const s = game.scenes.get(r.sceneId), t = s?.tokens.get(r.token), a = game.actors.get(r.copyId);
    if (!t || !a || t.actorId !== a.id) { done.push({ ...r, result: "not found" }); continue; }
    const up = {};
    if (r.bad.name) up.name = r.want.name;
    if (r.bad.img) up["texture.src"] = r.want.img;
    try {
      if (Object.keys(up).length) await t.update(up, { animate: false, malusLooks: true });
      if (r.bad.look) await t.unsetFlag("world", "malusLook");
      done.push({ scene: r.scene, token: r.token, result: "ok" });
    } catch (e) { done.push({ scene: r.scene, token: r.token, result: `error: ${e?.message ?? e}` }); }
  }
  return done;
}

const found = await findGamePage();
if (!found.page) { console.log(`FAIL  ${found.why}`); process.exit(1); }
page = found.page;
const s0 = await inPage(survey);
check("0. the Claude login is a GM in the world", s0.gm, s0.user);
if (s0.players.length) { console.log(`FAIL  players are logged in (${s0.players.join(", ")}): run it when they have left`); process.exit(1); }
for (const r of s0.tokens) info(`${r.copy} on "${r.scene}" (token ${r.token})`, { now: { name: r.name, img: r.img, look: r.look }, want: r.want, fix: r.bad });
info("tokens to put back", s0.tokens.length);
if (!RUN) { console.log(s0.tokens.length ? "Dry run: nothing written. Run again with --run to put them back." : "Nothing to put back."); process.exit(failed ? 1 : 0); }
if (!s0.tokens.length) { console.log("Nothing to put back."); process.exit(failed ? 1 : 0); }

try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("1. world backed up before any change", !!bk?.path, `${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }

const done = await inPage(restore, s0.tokens);
for (const d of done) check(`2. put back: "${d.scene}" token ${d.token}`, d.result === "ok", d.result);
await new Promise((r) => setTimeout(r, 3000));   // a look pass in the table window has had its chance to answer
const s1 = await inPage(survey);
check("3. every sandbox copy's token wears the copy's own name and picture, no look mark (3 s later)", s1.tokens.length === 0, s1.tokens);
console.log(failed ? `${failed} check(s) failed` : "All checks passed.");
process.exit(failed ? 1 : 0);
