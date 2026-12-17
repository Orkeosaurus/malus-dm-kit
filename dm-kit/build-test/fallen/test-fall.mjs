// Fallen to Chaos (issue #82) Builds 1 and 2: the real test in Foundry, for the PC step.
// Brief: project-files/briefs/fallen-to-chaos.md ("How to check it worked", "The PC step": checks 1 to 11; 9 is
// Build 2's: the fallen's clock and its held last step, a sandbox hireling taken over by the copy's player, the
// fallen's own mutation by a Do line, and the takeover put back).
//
//   node dm-kit/build-test/fallen/test-fall.mjs             every check, then the clean-up (check 10)
//   node dm-kit/build-test/fallen/test-fall.mjs --cleanup   only the clean-up: after a run that stopped part-way
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push deployed (tools/deploy.ps1: dm-helper.js, sandbox.js; the module's fallen.js and fallen-engine.js are live
// through its link), the DM bridge running with the new watch.py and bridge.py (restart-bridge.mjs), the sandbox built.
// Run it from the clone's top folder: before it changes anything it backs the world up (tools/world-cli/pc.mjs).
// The Do lines run on the table GM's window: if Dustin's Gamemaster window is open it must run the new module (the PC
// step's reload-gm.mjs --if-stale sees to it); else the Claude login is the table GM.
// Everything happens in the sandbox, on a "(Tutorial)" copy: it resets the sandbox first (fresh copies from the real
// sheets), puts mutations on a copy (a test order may change a copy's sheet), presses the copy's mutation card through
// the test switch (MalusFallen.testSwitch: this window only, a sandbox-flagged copy only; proved useless on a real PC
// first), hands the copy over, undoes it, lets it fall again inside a fight and resets the sandbox. The real PCs and
// the campaign's helper journal are compared with the start. No music is played.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import os from "node:os";

// from the clone's top folder, not from this file: dm-kit is a link on the PC and a relative import leaves the clone
const { findGamePage, evaluate } = await import(pathToFileURL(path.join(process.cwd(), "tools", "claude-login.mjs")).href);
const BEFORE = path.join(os.tmpdir(), "malus-fall-test-before.json");

const BRIDGE = "http://127.0.0.1:30777";
const CLEANUP_ONLY = process.argv.includes("--cleanup");
// --scene "<name>": the scene to leave active at the end (when an earlier run that stopped part-way left another one up)
const SCENE = process.argv.includes("--scene") ? (process.argv[process.argv.indexOf("--scene") + 1] ?? null) : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let page, failed = 0;
const inPage = (fn, arg = null, ms = 180000) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const short = (d) => (typeof d === "string" ? d : JSON.stringify(d)).replace(/\n/g, " | ").slice(0, 900);
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail !== "" && detail != null ? `  (${short(detail)})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${short(detail)}`);
const post = async (route, body, ms = 120000) => (await fetch(`${BRIDGE}${route}`, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body), signal: AbortSignal.timeout(ms) })).json();
// one Do line through the bridge, run by the table GM's window: its answer in words
const doLine = async (line) => {
  try { const r = await post("/do", { mode: "tutorial", lines: [line] }); return String(r?.results?.[0]?.result ?? r?.why ?? JSON.stringify(r)); }
  catch (e) { return `(the bridge did not answer: ${e.message})`; }
};
const digest = async () => { try { return await post("/digest", { mode: "tutorial", clear: false }, 8000); } catch (e) { return { error: String(e) }; } };

// ---------- in the Claude login's page ----------
function setup() {
  const run = async (name, a) => {
    const m = game.macros.getName(name);
    if (!m) return `(no macro "${name}")`;
    try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(${name} threw: ${e.message})`; }
  };
  const isCopy = (x) => x.getFlag("world", "tutorialCopy") && x.getFlag("world", "tutorialOf") && x.getFlag("world", "tutorialOf") !== x.id;
  const copies = () => game.actors.filter((x) => isCopy(x) && x.type === "character" && !x.getFlag("world", "buildBin") && !x.getFlag("world", "fallen"))
    .sort((a, b) => a.name.localeCompare(b.name));
  const h = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const sheetHash = (x) => h(JSON.stringify([x.name, x.folder?.id ?? null, x.ownership, x.toObject().system, x.items.map((i) => [i.name, i.type]), x.flags?.world ?? {}]));
  window.__fc = {
    run, copies, isCopy, h, sheetHash, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    DH: (a) => run("DM Helper", { space: "sandbox", ...a }),
    SS: (a) => run("Sandbox setup", a),
    hub: () => game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub"),
    journal: () => game.journal.getName("DM Helper (Sandbox)"),
    look: (id) => {
      const x = game.actors.get(id);
      if (!x) return null;
      const c = globalThis.MalusFallen.counts(x), st = x.system?.status ?? {};
      return { id, name: x.name, type: x.type, species: x.system?.details?.species?.value ?? "", body: c.body, mind: c.mind, tb: c.tb, wpb: c.wpb,
        corruption: Number(st.corruption?.value ?? 0), resilience: Number(st.resilience?.value ?? 0), wounds: Number(st.wounds?.value ?? 0),
        mutations: x.items.filter((i) => i.type === "mutation" || i.getFlag("world", "mutation")).map((i) => i.name),
        card: x.getFlag("world", "mutationCard") ?? null, falling: x.getFlag("world", "falling") ?? null, fallen: x.getFlag("world", "fallen") ?? null,
        folder: x.folder?.name ?? null, owners: game.users.filter((u) => !u.isGM && x.testUserPermission(u, "OWNER")).map((u) => u.name),
        assigned: game.users.filter((u) => u.character?.id === x.id).map((u) => u.name), hash: sheetHash(x) };
    },
    // the mutations of one table, as item data with the creation scripts taken out (a window nobody watches)
    tableItems: async (key) => {
      const t = game.wfrp4e.tables.findTable(key), out = [];
      for (const r of t?.results ?? []) {
        let uuid = null;      // only documentUuid: on a text row v14's old documentCollection read throws
        try { uuid = r.documentUuid ?? r.toObject?.().documentUuid ?? null; } catch { uuid = null; }
        let it = null;
        try { it = uuid ? await fromUuid(uuid) : null; } catch { it = null; }
        if (it?.type === "mutation") out.push(it);
      }
      return out;
    },
  };
  const tg = game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM;
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    tableGM: tg?.name ?? null, build: globalThis.MalusFallen?.build ?? null, tell: !!globalThis.DMHelperWatch?.tell,
    active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null,
    copies: copies().map((x) => x.name), sandbox: !!game.journal.getName("DM Helper (Sandbox)") };
}
async function deployed() {
  const get = async (u) => { try { const r = await fetch(`${u}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; } };
  const w = `worlds/${game.world.id}/dm-helper`;
  const [dh, sb, ck] = await Promise.all([get(`${w}/dm-helper.js`), get(`${w}/sandbox.js`), get(`${w}/sandbox/check.json`)]);
  return { dmHelper: dh.includes('case "fallen"') && dh.includes("MalusFallen") && dh.includes("lastWaitsFor"), sandbox: sb.includes("MalusFallen") && sb.includes("untake"), check: ck.includes("dh-fallen-test") && ck.includes("dh-fallen-clock") };
}
// the campaign as it stands: what nothing in this test may change
function snapCampaign() {
  const L = window.__fc, sb = (x) => ["sandbox", "tutorialNPC", "tutorialCopy"].some((k) => x.getFlag?.("world", k));
  const pcs = game.actors.filter((x) => x.type === "character" && !sb(x) && !x.getFlag("world", "buildBin")).map((x) => ({ name: x.name, hash: L.sheetHash(x) }));
  const j = game.journal.getName("DM Helper");
  const f = foundry.utils.deepClone(j?.flags?.world ?? {}); delete f.dmHelperParked;
  return { pcs, actors: game.actors.filter((x) => !sb(x)).map((x) => x.id).sort().join(","), helper: L.h(JSON.stringify(f)),
    folders: game.folders.filter((x) => x.type === "Actor" && x.name === "Fallen").length,
    users: game.users.map((u) => `${u.name}:${u.character?.id ?? ""}`).join(","), gmPlays: (() => { try { return game.settings.get("malus-narrator", "gmPlays"); } catch { return null; } })() };
}
async function toHub() {
  const L = window.__fc, hub = L.hub();
  if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
  if (game.scenes.active?.id !== hub.id) { await hub.activate(); await L.sleep(1500); }
  for (let i = 0; i < 150 && (globalThis.MalusSpace?.jumping || game.scenes.active?.id !== hub.id); i++) await L.sleep(500);
  return { hub: hub.name, space: globalThis.MalusSpace?.activeSpace?.() ?? null };
}
async function cleanup(a) {
  const L = window.__fc, out = [];
  globalThis.MalusFallen.testSwitch = false;
  for (const c of game.combats.filter((c) => c.scene?.getFlag("world", "tutorial"))) { try { await c.delete(); out.push("a sandbox fight removed"); } catch (e) { out.push(`fight: ${e.message}`); } }
  const reset = await L.SS({ action: "reset" });
  out.push(`sandbox reset: ${reset.split("\n")[0]}`);
  const left = game.actors.filter((x) => x.getFlag("world", "sandbox") && x.getFlag("world", "fallenFrom") && !x.getFlag("world", "buildBin")).map((x) => x.name);
  const kept = game.actors.filter((x) => L.isCopy(x) && x.getFlag("world", "fallen")).map((x) => x.name);
  const marks = L.copies().filter((x) => x.getFlag("world", "falling") || x.getFlag("world", "mutationCard") || x.getFlag("world", "fallenRehearsal")).map((x) => x.name);
  // Build 2: no taken-over sheet, no hireling of the test left in the bin, no clock of a fallen
  for (const x of game.actors.filter((y) => y.type === "character" && y.getFlag("world", "takenOver") && y.getFlag("world", "sandbox"))) left.push(`${x.name} (a taken-over sheet)`);
  for (const x of game.actors.filter((y) => y.getFlag("world", "buildBin")?.by === "hireling takeover" && y.getFlag("world", "buildBin")?.world?.sandbox)) left.push(`${x.name} (a sandbox hireling still in the bin)`);
  for (const c of L.journal()?.getFlag("world", "dmHelperClocks") ?? []) if (c.fallen) left.push(`clock ${c.id} of the fallen ${c.fallen}`);
  const back = a?.sceneName ? game.scenes.find((x) => x.name === a.sceneName) : game.scenes.get(a?.active);
  if (a?.sceneName && !back) out.push(`scene: no scene named "${a.sceneName}"`);
  if (back && game.scenes.active?.id !== back.id) { try { await back.activate(); await L.sleep(1500); out.push(`the active scene put back ("${back.name}")`); } catch (e) { out.push(`scene: ${e.message}`); } }
  return { lines: out, reset, ok: /Sandbox reset to the stocked start/.test(reset), left, kept, marks };
}

// ---------- start ----------
const found = await findGamePage();
if (!found.page) { console.log(`FAIL  ${found.why}`); process.exit(1); }
page = found.page;
let env0 = await inPage(setup);
// just after a reload the login answers "ready" a few seconds before the module's late imports are in (the PC step of
// 2026-12-17 failed check 0 twice on that alone): wait for them
for (let i = 0; i < 20 && !(env0.build && env0.tell); i++) { await sleep(1500); env0 = await inPage(setup); }
check("0. the Claude login is a GM in the world and runs the fall (fallen.js, Build 2), with the urgent line to the DM (watch.js)", env0.ready && env0.gm && /Build 2/.test(env0.build ?? "") && env0.tell, env0);
if (!env0.build) { console.log("      reload the Claude login after the deploy (the PC step's reload) and run again"); process.exit(1); }
if (env0.players?.length) { console.log(`FAIL  players are logged in (${env0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
info("0. table GM (the Do lines, the whispers and the DM's lines run in its window)", env0.tableGM === "Claude" ? "the Claude login" : `${env0.tableGM}'s window (it must run the new module: reload-gm.mjs --if-stale)`);
const dep = await inPage(deployed);
check("0. deployed: dm-helper.js has the fallen action, sandbox.js undoes a fall on reset, check.json has the new lines", dep.dmHelper && dep.sandbox && dep.check, dep);
try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("0. world backed up before the test changes anything", !!bk?.path, `${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }

if (CLEANUP_ONLY) {
  let was = null;
  try { was = JSON.parse(fs.readFileSync(BEFORE, "utf8")).active ?? null; } catch { was = null; }
  const r = await inPage(cleanup, { active: was, sceneName: SCENE }, 600000);
  info("clean-up", r.lines.join("\n"));
  check("the sandbox reset ran and nothing of a fall is left", r.ok && !r.left.length && !r.kept.length && !r.marks.length, r);
  process.exit(failed ? 1 : 0);
}
if (!env0.sandbox || env0.copies.length < 2) { console.log("FAIL  no sandbox or under two (Tutorial) copies: build the sandbox first (Sandbox setup, build)"); process.exit(1); }

const snap0 = await inPage(snapCampaign);
fs.writeFileSync(BEFORE, JSON.stringify({ at: new Date().toISOString(), active: env0.active?.id ?? null }));   // for --cleanup after a crash
const d0 = await digest();
check("0. the bridge answers and its digest look lists the waiting alerts (the new bridge.py: restart-bridge.mjs)", Array.isArray(d0.alerts), d0);
let said = await inPage(async () => window.__fc.SS({ action: "reset" }), null, 600000);
check("0. the sandbox reset to its stocked start before the checks", /Sandbox reset to the stocked start/.test(said), said.split("\n").slice(0, 2).join(" | "));
const hubAt = await inPage(toHub, null, 120000);
check("0. the sandbox hub is the active scene", !hubAt.error && hubAt.space === "sandbox", hubAt);

// the copy the test works on: a player's copy with Toughness Bonus of 1 or more; and its real PC
const who = await inPage(async () => {
  const L = window.__fc, P = globalThis.MalusFallen;
  const c = L.copies().find((x) => x.hasPlayerOwner && P.counts(x).tb >= 1 && P.counts(x).body === 0) ?? L.copies().find((x) => P.counts(x).tb >= 1);
  if (!c) return null;
  const real = game.actors.get(c.getFlag("world", "tutorialOf"));
  const tok = L.hub()?.tokens.find((t) => t.actorId === c.id) ?? null;
  // a run that stopped after the walk-out may have left the copy's token put away: it stands again before the checks
  let stood = false;
  if (tok?.getFlag("world", "malusState")?.gone && globalThis.MalusNPC?.bringBack) { await globalThis.MalusNPC.bringBack(tok, { by: "fall test" }); stood = true; }
  // and an earlier run (before the fall kept the token's look) may have left it a "Stranger": its sheet's own token look again
  if (tok && tok.name === "Stranger") {
    await tok.update({ name: c.prototypeToken?.name || c.name.replace(/\s*\(Tutorial\)\s*$/i, ""), "texture.src": c.prototypeToken?.texture?.src ?? tok.texture?.src });
    try { await tok.unsetFlag("world", "malusLook"); } catch {}
    stood = true;
  }
  return { copy: L.look(c.id), real: real ? L.look(real.id) : null, token: tok ? { id: tok.id, x: tok.x, y: tok.y, name: tok.name, img: tok.texture?.src ?? null } : null, stood };
});
if (!who?.copy || !who.real) { console.log("FAIL  no (Tutorial) copy with its real PC to test on"); process.exit(1); }
const COPY = who.copy.name, ID = who.copy.id;
info("the copy", `${COPY} (${who.copy.species || "no species"}; Toughness Bonus ${who.copy.tb}, Willpower Bonus ${who.copy.wpb}; owners ${who.copy.owners.join(", ") || "none"}; ${who.token ? "token on the hub" : "NO token on the hub"}${who.stood ? "; its token was left put away by an earlier run and stands again" : ""})`);

// 1. nothing hands over a real PC or a copy that is not over a limit; the test switch is useless on a real PC
const r1 = await inPage(async ({ realId }) => {
  const P = globalThis.MalusFallen, real = game.actors.get(realId);
  P.testSwitch = true;
  const out = { may: P.mayPress(real), press: await P.press(real, "roll"), fall: await P.fall(real, { space: "campaign" }), refusal: P.refusal(real, "campaign") };
  return { ...out, after: window.__fc.look(realId) };
}, { realId: who.real.id });
check("1. a real PC: `fall` is refused with its reason and the sheet is unchanged", /^refused: /.test(r1.fall) && r1.after.hash === who.real.hash && !r1.after.card && !r1.after.falling, r1.fall);
check("1. the test switch does not let the hidden login press a real PC's card", r1.may === false && /^refused|^failed/.test(r1.press), `${r1.may} / ${r1.press}`);
said = await doLine(`> Do: fall ${COPY}`);
let now = await inPage((id) => window.__fc.look(id), ID);
check("1. a copy not over a limit: `> Do: fall` is refused with its reason and the sheet is unchanged", /^refused: /i.test(said) && now.hash === who.copy.hash, said);

// 2. mutations of the body up to the limit; due shows the count; the warning whisper names one more
const r2 = await inPage(async ({ id }) => {
  const L = window.__fc, P = globalThis.MalusFallen, x = game.actors.get(id), t0 = Date.now(), added = [];
  await x.update({ "system.status.resilience.value": Math.max(2, Number(x.system.status.resilience?.value ?? 0)) });
  const pool = await L.tableItems("mutatephys");
  for (let i = 0; i < pool.length && P.counts(x).body < P.counts(x).tb; i++) {
    const o = pool[i].toObject(); delete o._id;
    for (const e of o.effects ?? []) if (Array.isArray(e?.system?.scriptData)) e.system.scriptData = e.system.scriptData.filter((s) => !["immediate", "onCreate", "addItems"].includes(s.trigger));
    o.flags = { ...(o.flags ?? {}), world: { ...(o.flags?.world ?? {}), mutation: "physical" } };
    await x.createEmbeddedDocuments("Item", [o], { skipSpecialisationChoice: true });
    added.push(o.name);
    await L.sleep(400);
  }
  let whisper = null;
  for (let i = 0; i < 30 && !whisper; i++) {
    await L.sleep(500);
    whisper = game.messages.contents.slice(-40).findLast((m) => m.timestamp >= t0 && (m.whisper?.length ?? 0) > 0 && /one mutation from a limit/.test(m.content ?? ""))?.content ?? null;
  }
  return { pool: pool.length, added, look: L.look(id), due: await L.DH({ action: "due" }), list: await L.DH({ action: "mutations" }),
    whisper: whisper ? whisper.replace(/<[^>]+>/g, "") : null };
}, { id: ID });
now = r2.look;
check("2. the copy has mutations of the body up to its limit (from the world's own table)", r2.pool > 0 && now.body === now.tb && now.body > 0, `${r2.added.join(", ")}; body ${now.body} of ${now.tb} (table: ${r2.pool} mutations)`);
check(`2. \`due\` shows "body ${now.body} of ${now.tb}"`, new RegExp(`Mutations: body ${now.body} of ${now.tb}`).test(r2.due), r2.due.split("\n").find((l) => /Mutations:/.test(l)) ?? r2.due);
check("2. `mutations` lists every copy against its limits", /^Mutations against the limits/.test(r2.list) && r2.list.includes(COPY), r2.list);
check("2. the warning whisper says it is one mutation from a limit", !!r2.whisper && /one mutation from a limit/.test(r2.whisper), r2.whisper ?? "no whisper in 15 s (the table GM's window sends it)");

// the card to "choice": Roll through the test switch; a species the book does not list, or the GM's choice, is named by a Do line
async function toChoice(first) {
  const steps = [first];
  for (let k = 0; k < 4; k++) {
    const s = await inPage(async ({ id }) => {
      const P = globalThis.MalusFallen, x = game.actors.get(id);
      P.testSwitch = true;
      let c = P.card(x), press = null;
      if (c?.stage === "roll") { press = await P.press(x, "roll"); await window.__fc.sleep(500); c = P.card(x); }
      const pick = c?.stage === "name" ? (await window.__fc.tableItems(c.split?.kind === "mental" ? "mutatemental" : "mutatephys"))[0]?.name ?? null : null;
      return { press, card: c, pick };
    }, { id: ID });
    steps.push(s.press ?? `(${s.card?.stage})`);
    if (s.card?.stage === "choice") return { card: s.card, steps };
    if (s.card?.stage === "kind") steps.push(await doLine(`> Do: mutate ${COPY}, body`));
    else if (s.card?.stage === "name" && s.pick) steps.push(await doLine(`> Do: mutate ${COPY}, choice ${s.pick}`));
    else return { card: s.card, steps };
    await sleep(800);
  }
  return { card: null, steps };
}

// 3. Corruption over the limit, then the card by a Do line; the roll
const c0 = now.wpb + now.tb + 1;
await inPage(async ({ id, c0 }) => { await game.actors.get(id).update({ "system.status.corruption.value": c0 }, { skipCorruption: true }); }, { id: ID, c0 });
said = await doLine(`> Do: mutate ${COPY}`);
await sleep(1200);
const r3a = await inPage((id) => {
  const x = game.actors.get(id), c = x.getFlag("world", "mutationCard");
  const msg = game.messages.contents.slice(-30).find((m) => m.flags?.["malus-narrator"]?.mutationCard?.actor === id && m.flags["malus-narrator"].mutationCard.card === c?.id);
  return { card: c, msg: msg?.id ?? null };
}, ID);
check("3. `> Do: mutate <copy>` posts the mutation card, waiting for the roll", /^ok/i.test(said) && r3a.card?.stage === "roll" && !!r3a.msg, said);
let ch = await toChoice(said);
const SPLIT = { human: 50, dwarf: 5, halfling: 10 };
const sp = Object.keys(SPLIT).find((k) => new RegExp(k, "i").test(now.species)) ?? (/elf/i.test(now.species) ? "elf" : null);
const kindOk = !!ch.card && (sp === "elf" ? ch.card.split?.kind === "mental" : sp ? (ch.card.split?.roll == null || (Number(ch.card.split.roll) <= SPLIT[sp]) === (ch.card.split.kind === "physical")) : true);
check("3. Roll: body or mind by the copy's species, then a mutation from the table", ch.card?.stage === "choice" && !!ch.card.result?.name && kindOk, ch.card ? `${ch.card.split?.words}; rolled ${ch.card.result?.name}; ${ch.steps.join(" > ")}` : ch.steps.join(" > "));
check("3. the card says whether taking it breaks the limit", !!ch.card && ch.card.falls === (ch.card.split?.kind === "physical"), `kind ${ch.card?.split?.kind}, falls ${ch.card?.falls}`);

// 4. "I Deny You!", then a second card (of the body, so it breaks the limit) and "Take it"
const r4a = await inPage(async ({ id }) => {
  const P = globalThis.MalusFallen, x = game.actors.get(id);
  const press = await P.press(x, "deny"); await window.__fc.sleep(600);
  return { press, look: window.__fc.look(id) };
}, { id: ID });
check("4. \"I Deny You!\": Resilience one lower, no mutation, Corruption unchanged", /^ok/.test(r4a.press) && r4a.look.resilience === now.resilience - 1 && r4a.look.mutations.length === now.mutations.length
  && r4a.look.corruption === c0 && r4a.look.card?.stage === "denied" && !r4a.look.falling, `${r4a.press}; Resilience ${now.resilience} -> ${r4a.look.resilience}; Corruption ${r4a.look.corruption}`);
const al0 = (await digest()).alerts?.length ?? 0;
said = await doLine(`> Do: mutate ${COPY}, body`);
await sleep(1000);
ch = await toChoice(said);
check("4. a second card, of the body: it names the fall before the choice", ch.card?.stage === "choice" && ch.card.split?.kind === "physical" && ch.card.falls === true, ch.card ? `${ch.card.result?.name}; ${ch.steps.join(" > ")}` : ch.steps.join(" > "));
const r4b = await inPage(async ({ id }) => {
  const P = globalThis.MalusFallen, x = game.actors.get(id);
  const press = await P.press(x, "take"); await window.__fc.sleep(1500);
  return { press, look: window.__fc.look(id), due: await window.__fc.DH({ action: "due" }) };
}, { id: ID });
const after = r4b.look;
check("4. \"Take it\": the mutation is on the sheet, Corruption lower by Willpower Bonus, the copy flagged falling", /^ok/.test(r4b.press) && after.mutations.length === now.mutations.length + 1
  && after.corruption === Math.max(0, c0 - now.wpb) && !!after.falling && after.body > after.tb, `${r4b.press}; body ${after.body} of ${after.tb}; Corruption ${c0} -> ${after.corruption}`);
check("4. `due` says FALLING", /FALLING/.test(r4b.due), r4b.due.split("\n").find((l) => /FALLING/.test(l)) ?? r4b.due);
let al = null;
for (let i = 0; i < 20 && !al; i++) { await sleep(1000); const d = await digest(); al = (d.alerts ?? []).slice(al0).find((l) => /FALLING to Chaos/.test(l)) ?? (d.alerts ?? []).find((l) => /FALLING to Chaos/.test(l) && l.includes(COPY.split(/\s+/)[0])) ?? null; }
check("4. the DM is told at once: the falling line waits as an alert of its own", !!al, al ?? "no alert line in 20 s (the table GM's window sends it; the bridge needs the new watch.py)");

// 5. the handover
await inPage(async ({ name }) => {
  const j = window.__fc.journal();
  await j.setFlag("world", "dmHelperLedger", [...(j.getFlag("world", "dmHelperLedger") ?? []), { id: "hzz", name: "zz Fall Test Hand", status: "employed", employer: name, agreed: "1 SS a day" }]);
  const acc = foundry.utils.deepClone(j.getFlag("world", "dmHelperAccounts") ?? { list: [] });
  acc.list = [...(acc.list ?? []), { id: "azz", kind: "debt", text: "zz fall test debt", pc: name, state: "open" }];
  await j.setFlag("world", "dmHelperAccounts", acc);
  const has = () => (j.getFlag("world", "dmHelperAccounts")?.list ?? []).some((e) => e.id === "azz");
  let way = "setFlag";
  if (!has()) { way = "update, diff off"; await j.update({ "flags.world.dmHelperAccounts": acc }, { diff: false }); }
  return { way, there: has(), entries: (j.getFlag("world", "dmHelperAccounts")?.list ?? []).length };
}, { name: COPY }).then((p) => info("5. the planted account", JSON.stringify(p)));
const before5 = await inPage((id) => { const x = game.actors.get(id); return { chars: Object.fromEntries(Object.entries(x.system.characteristics).map(([k, v]) => [k, v.value])),
  wounds: x.system.status.wounds.value, skills: Object.fromEntries(x.items.filter((i) => i.type === "skill").map((i) => [i.name, i.system?.total?.value ?? null])), items: x.items.size,
  list: (window.__fc.copies().length) }; }, ID);
said = await doLine(`> Do: fall ${COPY}`);
await sleep(1500);
const look5 = (a) => inPage(({ id, tok }) => {
  const L = window.__fc, old = game.actors.get(id), rec = old?.getFlag("world", "fallen") ?? null, npc = rec ? game.actors.get(rec.npc) : null;
  const t = tok ? L.hub()?.tokens.get(tok) : null;
  return { old: L.look(id), rec, npc: npc ? { id: npc.id, name: npc.name, type: npc.type, folder: npc.folder?.name ?? null, sandbox: !!npc.getFlag("world", "sandbox"),
    chars: Object.fromEntries(Object.entries(npc.system.characteristics).map(([k, v]) => [k, v.value])), wounds: npc.system.status.wounds.value,
    skills: Object.fromEntries(npc.items.filter((i) => i.type === "skill").map((i) => [i.name, i.system?.total?.value ?? null])), items: npc.items.size,
    linked: !!npc.prototypeToken?.actorLink, owners: game.users.filter((u) => !u.isGM && npc.testUserPermission(u, "OWNER")).map((u) => u.name) } : null,
    token: t ? { actorId: t.actorId, x: t.x, y: t.y, link: t.actorLink, name: t.name, img: t.texture?.src ?? null, hidden: !!t.hidden, gone: !!t.getFlag("world", "malusState")?.gone } : null };
}, a);
let f5 = await look5({ id: ID, tok: who.token?.id ?? null });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check("5. `> Do: fall <copy>`: done, with no differences reported", /^ok: /i.test(said) && !/DIFFERENCES|WARNING/.test(said), said);
check("5. the NPC sheet is in the sandbox's \"Fallen\" folder, flagged the sandbox's, nobody's", f5.npc?.type === "npc" && f5.npc.folder === "Fallen (Sandbox)" && f5.npc.sandbox && !f5.npc.owners.length, f5.npc);
check("5. its characteristics, Wounds and skill totals match the copy's", !!f5.npc && same(f5.npc.chars, before5.chars) && f5.npc.wounds === before5.wounds && same(f5.npc.skills, before5.skills),
  f5.npc ? `items ${before5.items} -> ${f5.npc.items}` : "no NPC sheet");
check("5. the copy is renamed, in the folder, with no player owner and nobody's assigned character", /\(before the fall\)$/.test(f5.old?.name ?? "") && f5.old.folder === "Fallen (Sandbox)" && !f5.old.owners.length && !f5.old.assigned.length, f5.old);
if (who.token) check("5. the token on the hub points at the NPC sheet in the same spot", f5.token?.actorId === f5.npc?.id && f5.token.x === who.token.x && f5.token.y === who.token.y, f5.token);
if (who.token) {
  await sleep(4000);   // the looks sync has had its turn
  const t5 = (await look5({ id: ID, tok: who.token.id })).token;
  check("5. the fallen's token keeps its name and picture (no \"Stranger\")", t5?.name === who.token.name && t5?.img === who.token.img, { before: who.token, after: t5 });
}
else info("5. token", "the copy had no token on the hub: not checked");
check("5. the answer lists the planted wage line and open account", /zz Fall Test Hand/.test(said) && /zz fall test debt/.test(said), said.match(/Hanging on the character[^.]*\./)?.[0] ?? said);

// 7. the old sheet is nobody's PC
const r7 = await inPage(async ({ id }) => {
  const L = window.__fc, P = await import("/modules/malus-narrator/party.js"), H = await import("/modules/malus-narrator/health.js"), old = game.actors.get(id);
  const hb = await H.healthBlock();
  return { isPC: P.isPC(old), inGame: P.inGame(old), list: await L.DH({ action: "mutations" }), sheet: await L.DH({ action: "sheet-check" }), status: await L.DH({ action: "status" }),
    noPlayer: hb.pcsNoPlayer, fallen: await L.DH({ action: "fallen" }), copies: L.copies().length };
}, { id: ID });
check("7. the old sheet is nobody's PC: one PC fewer, not in the sheet check, no \"PC has no player\" line", r7.isPC === false && r7.inGame === false && r7.copies === before5.list - 1
  && !/before the fall/.test(r7.sheet) && !(r7.noPlayer ?? []).some((n) => /before the fall/.test(n)), `copies ${before5.list} -> ${r7.copies}; ${r7.list.split("\n").slice(1).join(" | ")}`);
check("7. `fallen` lists it, and `status` says it has no card", /^Fallen to Chaos in the sandbox \(1\)/.test(r7.fallen) && /Fallen: .+ has no card/.test(r7.status), `${r7.fallen.split("\n")[1] ?? r7.fallen} | ${r7.status.split("\n").find((l) => /Fallen:/.test(l)) ?? "no Fallen line in status"}`);

// 8. a card naming the NPC sheet clears the reminder; it walks out and is remembered
const NPC = f5.npc?.name ?? COPY;
try {
  const slug = `zz-fall-test-${Date.now() % 100000}`;
  const card = `[card ${slug}]\n---\nname: ${NPC}\naliases: []\nrole: a fallen PC (the fall's PC test)\nplace: the sandbox\nstatus: alive\nmet: true\nsource: "fallen PC, test, Core p. 183"\nactor: ${NPC}\n---\n## At the table\n- Tell: a test\n[/card]`;
  const cr = await post("/do", { mode: "tutorial", text: card });
  await sleep(5000);
  const st = await inPage(async () => window.__fc.DH({ action: "status" }));
  info("8. the test's card", `npcs card "${slug}" was written in the sandbox's records: if the sandbox reset leaves it, remove it in the cloud`);
  check("8. a [card] block naming the NPC sheet clears \"has no card\"", cr?.ok && !/Fallen: .+ has no card/.test(st), `${JSON.stringify(cr?.results ?? cr).slice(0, 200)} | ${st.split("\n").find((l) => /Fallen:/.test(l)) ?? "no Fallen line"}`);
} catch (e) { check("8. a [card] block naming the NPC sheet clears \"has no card\"", false, e.message); }
if (who.token) {
  const r8 = await inPage(async ({ npc }) => {
    const L = window.__fc, N = globalThis.MalusNPC;
    if (!N?.runLine) return { error: "MalusNPC.runLine is not there" };
    const out = [];
    const t0 = L.hub().tokens.find((x) => x.name === npc || x.actor?.name === npc);
    out.push(t0 ? `(token "${t0.name}" at ${t0.x},${t0.y}, hidden ${!!t0.hidden}, gone ${!!N.isGone?.(t0)})` : `(no token named ${npc} on the hub)`);
    for (let k = 0; k < 6; k++) { const t = L.hub().tokens.find((x) => x.name === npc || x.actor?.name === npc); if (!t || N.isGone?.(t)) break; out.push(String(await N.runLine("move", { text: `> Move: ${npc} out` }, { scene: L.hub(), verbose: true }))); }
    return { out, people: await L.DH({ action: "people", op: "list" }) };
  }, { npc: NPC }, 300000);
  check("8. the fallen walks out by a way out and `people` has it with its last known place", !r8.error && new RegExp(NPC.split(/\s+/)[0]).test(r8.people) && /^Away/.test(r8.people), r8.error ?? `${(r8.out ?? []).join(" > ")} | ${r8.people}`);
}

// 9. Build 2, the hook: the clock and its held last step, a hireling taken over, the fallen's own mutation
const LOGIN = who.copy.owners[0] ?? null;
{
  const DH = (a) => inPage(async (a) => window.__fc.DH(a), a);
  const steps = [{ text: "zz hides", trace: "zz a first trace" }, { text: "zz gathers", trace: "zz a second trace" }, { text: "zz comes for the party", trace: "zz a third trace" }];
  let st = await DH({ action: "status" });
  check("9. `status` says the fallen has no clock", new RegExp(`Fallen: ${NPC} has no clock`).test(st), st.split("\n").filter((l) => /Fallen:/.test(l)).join(" | ") || "no Fallen line");
  said = await DH({ action: "offstage", op: "add", fallen: NPC, goal: "zz the fall's PC test", pace: "manual", steps: steps.slice(0, 2) });
  check("9. a fallen's clock with two steps is refused (three to five, each with a trace)", /^Refused: a fallen's clock has three to five steps/.test(said), said);
  said = await DH({ action: "offstage", op: "add", fallen: NPC, goal: "zz the fall's PC test", pace: "manual", steps });
  const CL = said.match(/^added (c\d+)/)?.[1] ?? null;
  check(`9. \`offstage add\` with fallen: tied, sourced "fallen PC (Core p. 183)"${LOGIN ? `, its last step waiting for ${LOGIN}` : " (the copy has no player login: nothing waits)"}`,
    !!CL && /Source: fallen PC \(Core p\. 183\)/.test(said) && (!LOGIN || said.includes(`waits until ${LOGIN} has a new character`)), said);
  st = await DH({ action: "status" });
  check("9. the clock clears \"has no clock\"", !/has no clock/.test(st), st.split("\n").filter((l) => /Fallen:/.test(l)).join(" | ") || "no Fallen line");
  if (CL && LOGIN) {
    said = await DH({ action: "offstage", op: "advance", id: CL, by: 5 });
    const lst = await DH({ action: "offstage", op: "list" });
    check("9. the clock walks to the step before the last and waits there; the list says who for", /step 2 of 3/.test(said) && !/step 3 of 3/.test(said) && /its last step is held/.test(said)
      && lst.includes(`waiting for ${LOGIN}'s new character`), `${said} | ${lst.split("\n")[0]}`);
    // days pass: still held (the hidden die is not asked on a manual clock; the hold is checked on a dated run by the cloud tests)
    // a sandbox hireling, hired by another copy, taken over by the fallen copy's player
    const hired = await inPage(async ({ id }) => {
      const L = window.__fc, tag = `zzfall${Date.now() % 100000}`;
      const emp = L.copies().find((x) => x.id !== id);
      const place = await L.DH({ action: "place", name: `${tag} town`, size: "town", reroll: true });
      const name = place.match(/\n1\. (.+?) \([mf]\), /)?.[1] ?? null;
      const built = await L.DH({ action: "hire", place: `${tag} town`, who: "1" });
      const hid = built.match(/Actor\.(\w+)/)?.[1] ?? null, h = hid ? game.actors.get(hid) : null;
      const wage = emp && name ? await L.DH({ action: "wages", op: "employ", who: name, place: `${tag} town`, employer: emp.name, job: "the fall's PC test", wage: "1 SS", per: "day" }) : "(no employer or no name)";
      return { tag, name, hid, built: built.split("\n")[0], wage: wage.split("\n")[0], employer: emp?.name ?? null,
        facts: h ? { species: h.system?.details?.species?.value ?? "", chars: Object.fromEntries(Object.entries(h.system.characteristics).map(([k, v]) => [k, v.value])), wounds: h.system.status.wounds.value,
          skills: Object.fromEntries(h.items.filter((i) => i.type === "skill").map((i) => [i.name, i.system?.total?.value ?? null])), items: h.items.size, folder: h.folder?.name ?? null } : null };
    }, { id: ID }, 300000);
    const okHire = !!hired.hid && /^Employed /.test(hired.wage);
    check("9. a sandbox hireling is built and on another copy's wages", okHire, hired);
    if (okHire) {
      const H = hired.name;
      said = await doLine(`> Do: mutate ${H}, body`);
      check("9. `> Do: mutate` on an NPC who is no fallen PC is refused", /^refused: /i.test(said), said);
      said = await DH({ action: "fallen", op: "takeover", hireling: H, player: LOGIN });
      const ask = said.match(/place the (\d+) Extra Points: a new (\w+) starts with Fate (\d+), Resilience (\d+)/);
      const still = await inPage((hid) => game.actors.get(hid)?.type === "npc" && !game.actors.get(hid).getFlag("world", "buildBin"), hired.hid);
      if (!ask) {
        check("9. takeover: asks how the player places the Extra Points (Core p. 33) and changes nothing", false, `${said} (species "${hired.facts?.species}": a species no owned Attributes table lists cannot be tested here)`);
      } else {
        check("9. takeover: first it asks how the player places the Extra Points (Core p. 33) and changes nothing", /^Not done yet\. Ask the player/.test(said) && still, said);
        const extra = Number(ask[1]), f0 = Number(ask[3]), r0 = Number(ask[4]);
        said = await DH({ action: "fallen", op: "takeover", hireling: H, player: LOGIN, extraFate: extra, extraResilience: 1 });
        check("9. takeover: Extra Points that do not add up are refused", /^Refused: extraFate/.test(said), said);
        said = await DH({ action: "fallen", op: "takeover", hireling: H, player: LOGIN, extraFate: 1, extraResilience: extra - 1 });
        await sleep(1500);
        const t9 = await inPage(({ hid, login }) => {
          const L = window.__fc, old = game.actors.get(hid), u = game.users.getName(login);
          const pc = game.actors.find((x) => x.type === "character" && x.getFlag("world", "takenOver")?.from === hid && !x.getFlag("world", "buildBin"));
          const st = pc?.system?.status ?? {}, line = (L.journal().getFlag("world", "dmHelperLedger") ?? []).find((h) => h.actorId === hid);
          return { old: old ? { name: old.name, folder: old.folder?.name ?? null, bin: old.getFlag("world", "buildBin")?.by ?? null } : null,
            pc: pc ? { id: pc.id, name: pc.name, type: pc.type, sandbox: !!pc.getFlag("world", "sandbox"), owner: !!u && pc.testUserPermission(u, "OWNER"),
              owners: game.users.filter((x) => !x.isGM && pc.testUserPermission(x, "OWNER")).map((x) => x.name), fate: st.fate?.value, fortune: st.fortune?.value, resilience: st.resilience?.value, resolve: st.resolve?.value,
              chars: Object.fromEntries(Object.entries(pc.system.characteristics).map(([k, v]) => [k, v.value])), wounds: st.wounds?.value,
              skills: Object.fromEntries(pc.items.filter((i) => i.type === "skill").map((i) => [i.name, i.system?.total?.value ?? null])), items: pc.items.size,
              isPC: globalThis.MalusFallen.hasPC(login, "sandbox") } : null,
            line: line ? { status: line.status, note: line.note ?? null } : null, assigned: u?.character?.id ?? null };
        }, { hid: hired.hid, login: LOGIN });
        check("9. takeover done: no differences reported, the wage line closed in the answer", /^Taken over: /.test(said) && !/DIFFERENCES|WARNING/.test(said) && /Wage line h\d+ closed/.test(said), said);
        check(`9. the new sheet is a character, ${LOGIN}'s alone, flagged the sandbox's, with Fate ${f0 + 1} and Resilience ${r0 + extra - 1} (Fortune and Resolve the same)`,
          t9.pc?.type === "character" && t9.pc.owner && same(t9.pc.owners, [LOGIN]) && t9.pc.sandbox && t9.pc.fate === f0 + 1 && t9.pc.fortune === f0 + 1 && t9.pc.resilience === r0 + extra - 1 && t9.pc.resolve === r0 + extra - 1, t9.pc);
        check("9. its characteristics, Wounds and skill totals match the hireling's", !!t9.pc && same(t9.pc.chars, hired.facts.chars) && t9.pc.wounds === hired.facts.wounds && same(t9.pc.skills, hired.facts.skills),
          t9.pc ? `items ${hired.facts.items} -> ${t9.pc.items}` : "no character sheet");
        check("9. the hireling's NPC sheet is in the Build bin (not deleted), its wage line closed, and no login's assigned character changed in the sandbox",
          t9.old?.bin === "hireling takeover" && t9.old.folder === "Build bin" && t9.line?.status === "left" && t9.assigned !== t9.pc?.id, { old: t9.old, line: t9.line });
        check(`9. ${LOGIN} has a character in the sandbox again`, t9.pc?.isPC === true, t9.pc?.isPC);
        said = await DH({ action: "offstage", op: "advance", id: CL });
        check("9. now the fallen's last step comes", /step 3 of 3/.test(said) && /clock is finished/.test(said), said);
        // the takeover put back
        said = await DH({ action: "fallen", op: "untake", who: H });
        await sleep(800);
        const u9 = await inPage(({ hid, pcid }) => { const old = game.actors.get(hid); return { old: old ? { name: old.name, type: old.type, folder: old.folder?.name ?? null, bin: !!old.getFlag("world", "buildBin"), sandbox: !!old.getFlag("world", "sandbox") } : null, pc: !!game.actors.get(pcid) }; },
          { hid: hired.hid, pcid: t9.pc?.id ?? "" });
        check("9. untake: the hireling is an NPC again under its own name and folder, the sandbox character sheet gone", /^Undone: /.test(said) && u9.old?.name === H && u9.old.type === "npc" && !u9.old.bin && u9.old.sandbox
          && u9.old.folder === hired.facts.folder && !u9.pc, `${said} | ${JSON.stringify(u9)}`);
      }
    }
  } else info("9. the held last step and the takeover", CL ? "NOT TESTED: the copy has no player login as its owner, so nothing waits and nobody can take a hireling over" : "not run: the clock was not added");
  // the fallen's own mutation: no card, no public roll, on the NPC sheet
  const m0 = await inPage(({ npc }) => { const x = game.actors.get(npc), c = globalThis.MalusFallen.counts(x); return { t: Date.now(), body: c.body, mind: c.mind, msgs: game.messages.size }; }, { npc: f5.npc?.id });
  said = await doLine(`> Do: mutate ${NPC}`);
  check("9. `> Do: mutate <the fallen>` without body or mind is refused", /^refused: name the table/i.test(said), said);
  said = await doLine(`> Do: mutate ${NPC}, body`);
  let viaChoice = false;
  if (/GM's choice|Nothing is on the sheet yet/.test(said)) {
    viaChoice = true;
    const pick = await inPage(async () => (await window.__fc.tableItems("mutatephys")).at(-1)?.name ?? null);
    info("9. the table gave the GM's choice", said);
    said = await doLine(`> Do: mutate ${NPC}, body, choice ${pick}`);
  }
  await sleep(1200);
  const m1 = await inPage(({ npc, t }) => { const x = game.actors.get(npc), c = globalThis.MalusFallen.counts(x);
    const seen = game.messages.contents.filter((m) => m.timestamp >= t && (!(m.whisper?.length) || /Mutation/.test(m.speaker?.alias ?? ""))).map((m) => `${m.speaker?.alias ?? "?"}: ${(m.content ?? "").replace(/<[^>]+>/g, " ").slice(0, 80)}`);
    return { body: c.body, mind: c.mind, seen, later: x.items.filter((i) => i.getFlag("world", "fallenLater")).map((i) => i.name), card: x.getFlag("world", "mutationCard") ?? null }; }, { npc: f5.npc?.id, t: m0.t });
  check(`9. \`> Do: mutate <the fallen>, body\`${viaChoice ? " (then the named choice)" : ""}: one more mutation of the body on the NPC sheet, no card`, /^ok: /i.test(said) && m1.body === m0.body + 1 && m1.later.length === 1 && !m1.card, `${said} | ${JSON.stringify(m1.later)}`);
  check("9. nothing of it reached the table's chat (no public roll, no card, no whisper to a player)", !m1.seen.length, m1.seen);
  said = await DH({ action: "fallen", op: "caught", who: NPC });
  check("9. `fallen caught` marks it, and `fallen list` shows its clock", /is marked caught/.test(said) && /clock c\d+|caught/.test(await DH({ action: "fallen", op: "list" })), said);
}

// 10. undo puts the copy back as it was
said = await inPage(async ({ name }) => window.__fc.DH({ action: "fallen", op: "undo", who: name }), { name: COPY });
await sleep(1200);
f5 = await look5({ id: ID, tok: who.token?.id ?? null });
const npcLeft = await inPage(() => game.actors.filter((x) => x.getFlag("world", "sandbox") && x.getFlag("world", "fallenFrom")).map((x) => x.name));
check("10. undo: the copy has its name, folder, owners and token again, and the sandbox NPC sheet is gone", /^Undone: /.test(said) && f5.old?.name === COPY && !f5.old.fallen && same(f5.old.owners, who.copy.owners)
  && f5.old.folder === who.copy.folder && (!who.token || (f5.token?.actorId === ID && !f5.token.gone && !f5.token.hidden && f5.token.name === who.token.name && f5.token.img === who.token.img)) && !npcLeft.length, `${said} | token ${JSON.stringify(f5.token)}`);

// 6. the same during a sandbox fight (the copy is still over its limit and still marked falling by the test press)
if (who.token) {
  const r6 = await inPage(async ({ id, tok }) => {
    const L = window.__fc, C = await import("/modules/malus-narrator/combat.js"), out = {};
    const t = L.hub().tokens.get(tok);
    if (t?.hidden) await t.update({ hidden: false });
    out.start = String(await C.combatLine("start"));
    await L.sleep(1500);
    const c = game.combats.find((x) => x.scene?.id === L.hub().id);
    if (!c) return { ...out, error: "no fight on the hub after `> Combat: start`" };
    let cb = c.combatants.find((x) => x.tokenId === tok);
    if (!cb) { await c.createEmbeddedDocuments("Combatant", [{ tokenId: tok, sceneId: L.hub().id, actorId: id }]); cb = c.combatants.find((x) => x.tokenId === tok); out.added = true; }
    out.before = { cid: cb?.id, order: c.turns.map((x) => x.id), actorId: cb?.actorId, falling: !!game.actors.get(id).getFlag("world", "falling") };
    return out;
  }, { id: ID, tok: who.token.id });
  if (r6.error || !r6.before?.falling) check("6. a fight on the hub with the copy in it, still falling", false, r6);
  else {
    said = await doLine(`> Do: fall ${COPY}`);
    await sleep(1500);
    const a6 = await inPage(async ({ id, tok, cid }) => {
      const L = window.__fc, c = game.combats.find((x) => x.scene?.id === L.hub().id), cb = c?.combatants.get(cid), rec = game.actors.get(id).getFlag("world", "fallen");
      let sheets = null;
      try { sheets = (globalThis.MalusNPC?.sheetsFor?.(c) ?? []).join(" | ").slice(0, 300); } catch (e) { sheets = `(sheetsFor threw: ${e.message})`; }
      return { order: c?.turns.map((x) => x.id) ?? null, actorId: cb?.actorId ?? null, npc: rec?.npc ?? null, type: cb?.actor?.type ?? null, player: !!cb?.actor?.hasPlayerOwner, sheets };
    }, { id: ID, tok: who.token.id, cid: r6.before.cid });
    check("6. in a fight: the combatant keeps its place in the order and is now the NPC sheet, nobody's (its turn is an NPC's)", /^ok: /i.test(said) && same(a6.order, r6.before.order)
      && !!a6.npc && a6.actorId === a6.npc && a6.type === "npc" && !a6.player, `${said.slice(0, 160)} | ${JSON.stringify(a6)}`);
    info("6. the turn sheets the DM would get now", a6.sheets || "none (its turn has not come)");
  }
} else info("6. a fall during a fight", "not tested: the copy has no token on the hub");

// 10. a sandbox reset after the second fall leaves nothing behind; the campaign is as it was
const cl = await inPage(cleanup, { active: env0.active?.id ?? null, sceneName: SCENE }, 600000);
info("10. clean-up", cl.lines.join("\n"));
check("10. a sandbox reset after a second fall: the copy is back, no NPC sheet, no kept sheet, no mark", cl.ok && !cl.left.length && !cl.kept.length && !cl.marks.length, cl);
const back = await inPage((n) => { const x = window.__fc.copies().find((c) => c.name === n); return x ? window.__fc.look(x.id) : null; }, COPY);
check("10. the copy matches its real sheet again (no test mutation, its player's)", !!back && back.body === who.copy.body && same(back.owners, who.copy.owners) && !back.falling, back);
const snap1 = await inPage(snapCampaign);
check("10. the campaign is the same before and after (PC sheets, actors, helper journal, assigned characters, no campaign \"Fallen\" folder made)", same(snap0, snap1),
  same(snap0, snap1) ? "" : `before ${JSON.stringify(snap0).slice(0, 400)} | after ${JSON.stringify(snap1).slice(0, 400)}`);
try { const d = await digest(); await post("/digest", { mode: "tutorial", clear: true }, 8000); info("10. the sandbox digest", `cleared after the test; it held ${d.events ?? "?"} event(s)`); } catch (e) { info("10. digest", String(e)); }

// 11. needs a real player login
info("11. a player's new character (Character Creation on a player login)", "NOT TESTED by this script: it needs a real player login. Say so in the report.");

console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
