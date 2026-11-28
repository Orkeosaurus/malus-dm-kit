// Sandbox build bins, never deletes, and refuses while another build's test pieces are in the sandbox (2026-11-28,
// thread "Stop sandbox rebuild deleting test pieces"). The real test in Foundry, for the PC step.
//
//   node dm-kit/build-test/sandbox-bin/test-bin.mjs
//
// 1. backs up the world; 2. plants one actor "zz Bin test piece" in the sandbox with flags {sandbox, binFixTest};
// 3. "Sandbox setup" build must refuse, naming it, and change nothing; 4. bins the piece (as a build's --cleanup
// does); 5. a dry run, then the build: every old sandbox scene, actor and journal must still exist, binned
// ("(bin) <name>", in a Build bin folder, buildBin flag by "Sandbox setup build", no sandbox flag left), the new hub
// made, and the campaign's actors, PCs and date unchanged. It rebuilds the sandbox (a fresh start, as any build).
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the deploy done (sandbox.js). Prints PASS / FAIL / INFO lines; exits 1 on any FAIL.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";
const PIECE = "zz Bin test piece";

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function evaluate(page, expression, timeoutMs = 300000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result?.result?.value);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
let page;
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);

let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);

// ---------- in the Claude login's page ----------
function setup() {
  const run = async (name, a) => {
    const m = game.macros.getName(name);
    if (!m) return `(no macro "${name}")`;
    try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(${name} threw: ${e.message})`; }
  };
  window.__sbb = { SB: (a) => run("Sandbox setup", a) };
  return { ready: game.ready, gm: game.user.isGM, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    macro: !!game.macros.getName("Sandbox setup") };
}
async function deployed() {
  try { const t = await (await fetch(`worlds/${game.world.id}/dm-helper/sandbox.js?t=${Date.now()}`, { cache: "no-store" })).text();
    return t.includes("function binPatch") && t.includes("another build's test pieces"); } catch (e) { return false; }
}
// every document of the three kinds, by id, and the campaign's side
function snap() {
  const h = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const sb = (d) => ["sandbox", "tutorialNPC", "tutorialCopy", "tutorial", "sandboxCard", "malusPeopleSandbox"].some((k) => d.getFlag?.("world", k));
  const camp = game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked");
  const rows = (coll) => coll.map((d) => [d.id, d.name]);
  return { scenes: rows(game.scenes), actors: rows(game.actors), journals: rows(game.journal),
    campaignActors: game.actors.filter((a) => !sb(a)).map((a) => a.id).sort(),
    pcs: game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin")).map((a) => [a.id, h(JSON.stringify(a.toObject().system))]),
    campaignTime: camp ? Number(camp.t) : game.time.worldTime, active: game.scenes.active?.name ?? null };
}
// Made from the Core "Human" stat block, never from nothing: WFRP4e asks "Add Basic Skills?" for an NPC made with no
// items and nobody answers on the hidden login (the first PC step of this test hung on it, 2026-11-28, as
// test-routines.mjs did that morning). A guard answers that dialog "No" should it come up all the same.
async function plant(name) {
  const old = game.actors.find((x) => x.name === name && x.getFlag("world", "binFixTest") && !x.getFlag("world", "buildBin"));
  if (old) return old.id;
  const guard = setInterval(() => {
    for (const el of document.querySelectorAll(".application.dialog, .dialog, dialog")) {
      if (/basic skills/i.test(el.textContent ?? "")) el.querySelector('button[data-action="no"], button[data-button="no"]')?.click();
    }
  }, 250);
  try {
    let doc = null;
    for (const pack of game.packs.filter((p) => p.documentName === "Actor" && /^wfrp4e-core\./.test(p.collection))) {
      const e = (await pack.getIndex()).find((x) => x.name === "Human");
      if (e) { doc = await pack.getDocument(e._id); break; }
    }
    if (!doc) return null;
    const f = game.folders.find((x) => x.type === "Actor" && x.name === "Sandbox");
    const data = game.actors.fromCompendium(doc);
    Object.assign(data, { name, folder: f?.id ?? null });
    data.prototypeToken = { ...(data.prototypeToken ?? {}), name };
    data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { sandbox: true, binFixTest: true } });
    const x = await Actor.create(data, { skipSpecialisationChoice: true });
    return x?.id ?? null;
  } finally { clearInterval(guard); }
}
async function binPiece({ id, by }) {
  const x = game.actors.get(id);
  if (!x) return "gone";
  const all = game.folders.filter((f) => f.type === "Actor" && f.name === "Build bin");
  const folder = all.find((f) => f.getFlag("world", "buildBin")) ?? all[0] ?? await Folder.create({ name: "Build bin", type: "Actor", flags: { world: { buildBin: true } } });
  await x.update({ name: `(bin) ${x.name}`, folder: folder.id, "flags.world.buildBin": { name: x.name, folder: x.folder?.id ?? null, by, at: new Date().toISOString().slice(0, 10) } });
  return `binned "${x.name}"`;
}
function binnedState(ids) {
  const out = [];
  const get = (k, id) => (k === "scenes" ? game.scenes : k === "actors" ? game.actors : game.journal).get(id);
  for (const k of ["scenes", "actors", "journals"]) for (const id of ids[k] ?? []) {
    const d = get(k, id);
    if (!d) { out.push(`${k} ${id}: GONE`); continue; }
    const f = d.getFlag("world", "buildBin");
    const left = Object.keys(d.flags?.world ?? {}).filter((x) => x !== "buildBin");
    const ok = !!f && f.by === "Sandbox setup build" && d.name.startsWith("(bin) ") && d.folder?.name === "Build bin" && !left.length;
    if (!ok) out.push(`${k} "${d.name}": bin flag ${!!f} by ${f?.by}, folder ${d.folder?.name}, flags left ${left.join(",")}`);
  }
  return out;
}
function newSandbox() {
  const hub = game.scenes.find((s) => s.getFlag("world", "tutorial") && s.getFlag("world", "sandboxFixed") === "hub");
  return { hub: hub?.name ?? null, scenes: game.scenes.filter((s) => s.getFlag("world", "tutorial")).length,
    copies: game.actors.filter((a) => a.getFlag("world", "tutorialCopy")).map((a) => a.name), helper: !!game.journal.getName("DM Helper (Sandbox)") };
}

// ---------- the run ----------
page = await findGamePage();
if (!page) { console.log("FAIL  no hidden Claude login page on the debug port (tools/claude-login.mjs)"); process.exit(1); }
const env = await inPage(setup);
check("the Claude login is a GM in the world", env.ready && env.gm && env.macro, JSON.stringify(env));
if (env.players.length) { console.log(`FAIL  players are logged in (${env.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
check("deployed: sandbox.js bins and refuses", await inPage(deployed));
try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("world backed up before the test changes anything", !!bk?.path, `${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }
if (failed) process.exit(1);

// 1. another build's piece in the sandbox: the build refuses and changes nothing
const pieceId = await inPage(plant, PIECE);
if (!pieceId) { console.log("FAIL  the test piece was not made (no Core \"Human\" stat block in the wfrp4e-core packs)"); process.exit(1); }
info("planted", `${PIECE} (${pieceId}), flags sandbox + binFixTest`);
const s0 = await inPage(snap);
const refused = await inPage(() => window.__sbb.SB({ action: "build" }));
info("build with the piece there", refused);
check("the build refuses, naming the piece and its flag", /^STOPPED before any change: another build's test pieces/.test(refused) && refused.includes(PIECE) && refused.includes("binFixTest"));
const dryRefused = await inPage(() => window.__sbb.SB({ action: "build", dry: true }));
check("a dry run refuses the same way", /another build's test pieces/.test(dryRefused), dryRefused.split("\n")[0]);
const s1 = await inPage(snap);
const same = (a, b) => ["scenes", "actors", "journals"].every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
check("nothing changed by the refusal (every scene, actor and journal, by id and name)", same(s0, s1));

// the pieces the build binned before the ownership fix (PC step 2, 2026-11-28) are still their players': made GM only,
// the old owners kept in the bin flag, as a build now bins
const tidy = await inPage(async () => {
  const out = [];
  for (const k of ["actors", "journal", "scenes"]) for (const d of game[k].filter((x) => x.getFlag("world", "buildBin")?.by === "Sandbox setup build" && !x.getFlag("world", "buildBin").ownership)) {
    const own = { ...(d.ownership ?? {}) };
    // one plain mapping, every user set to 0 (v14 refuses "ownership.-=<user>" and drops the update, run 3)
    const p = { ownership: Object.fromEntries(Object.keys({ default: 0, ...own }).map((u) => [u, 0])), "flags.world.buildBin.ownership": own };
    await d.update(p);
    const x = game[k].get(d.id);
    out.push(`${d.name}${x?.getFlag("world", "buildBin")?.ownership && !game.users.some((u) => !u.isGM && x.testUserPermission(u, "LIMITED")) ? "" : " (NOT CHANGED)"}`);
  }
  return out;
});
info("earlier binned pieces made GM only", tidy.join(", ") || "none");
check("the earlier binned pieces are GM only now", !tidy.some((n) => n.endsWith("(NOT CHANGED)")), tidy.filter((n) => n.endsWith("(NOT CHANGED)")).join(", "));

// 2. the piece binned (its build's clean-up): the build goes ahead, binning the old sandbox
info("the piece's clean-up", await inPage(binPiece, { id: pieceId, by: "sandbox bin test" }));
const dry = await inPage(() => window.__sbb.SB({ action: "build", dry: true }));
info("dry run", dry.split("\n").filter((l) => !l.startsWith("ids: ")).join(" | "));
const would = JSON.parse(dry.split("\n").find((l) => l.startsWith("ids: "))?.slice(5) ?? "null");
check("dry run lists what a build would bin, not the binned piece", !!would && !would.actors.includes(pieceId), dry.split("\n")[0]);
if (!would) process.exit(1);
const before = await inPage(snap);
const t0 = Date.now();
const out = await inPage(() => window.__sbb.SB({ action: "build" }));
info("Sandbox setup build", `${out}\n(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
check("build finished", !/STOPPED|threw|no macro/.test(out), out.split("\n").find((l) => /STOPPED|threw/.test(l)) ?? "");
check("it says it binned", /^Binned the old sandbox/m.test(out));
await new Promise((r) => setTimeout(r, 1500));
const after = await inPage(snap);
const ids = (rows) => new Set(rows.map(([id]) => id));
for (const k of ["scenes", "actors", "journals"]) {
  const now = ids(after[k]);
  const lost = before[k].filter(([id]) => !now.has(id)).map(([, n]) => n);
  check(`no ${k.slice(0, -1)} deleted (${before[k].length} before, ${after[k].length} after)`, !lost.length, lost.join(", "));
}
const bad = await inPage(binnedState, would);
check(`every old sandbox piece binned as World CLI bins (${would.scenes.length} scenes, ${would.actors.length} actors, ${would.journals.length} journals)`, !bad.length, bad.slice(0, 8).join(" | "));
const fresh = await inPage(newSandbox);
check("a fresh sandbox made: hub, copies, helper journal", !!fresh.hub && fresh.copies.length > 0 && fresh.helper, JSON.stringify(fresh));
check("the new copies are the real PCs' alone (no copy of a binned copy)", fresh.copies.every((n) => !/^\(bin\)/.test(n)), fresh.copies.join(", "));
const seen = await inPage((ids) => ids.map((id) => game.actors.get(id)).filter((a) => a && game.users.some((u) => !u.isGM && a.testUserPermission(u, "LIMITED"))).map((a) => a.name), would.actors);
check("no player can see an actor this build binned", !seen.length, seen.join(", "));
const lostCamp = before.campaignActors.filter((id) => !after.campaignActors.includes(id));
check("the campaign's actors all still there, not in the bin", !lostCamp.length, lostCamp.join(", "));
check("the real PCs' sheets unchanged", JSON.stringify(before.pcs) === JSON.stringify(after.pcs));
check("the campaign's date unchanged", before.campaignTime === after.campaignTime, `${before.campaignTime} -> ${after.campaignTime}`);
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
