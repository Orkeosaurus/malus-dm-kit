// Magic and prayers, Build 2 step 2a (issue #93, brief project-files/briefs/magic-and-prayers.md, "How to check it
// worked", step 2a's checks): a player casts and channels from their own sheet, for real in Foundry, in their own
// window. Run from the clone's top folder with no player in the game, after the push is in, every GM window reloaded
// (reload-gm.mjs) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/magic/test-pc-casting.mjs           every check, then the clean-up and the sandbox reset
//   node dm-kit/build-test/magic/test-pc-casting.mjs --keep    the same, without the reset at the end
// Then, beside it: node dm-kit/build-test/magic/test-magic-lines.mjs (Build 1 still holds), node dm-kit/build-test/
// effects/test-magic.mjs (the effects still play) and the "Sandbox check" macro (../sandbox/test-check.mjs).
// Needs what ../corruption needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge,
// CDP 9333), the DM bridge, and the sandbox copy's player login without a password (logged in from a brand-new headless
// Edge: the "player's window"). In the sandbox only: the copy of ../fight-engine's set-up beside a Core "Human" cast as
// "Test Bandit" and a second as "Test Target"; the copy is given Core spells, Language (Magick) and Channelling for the
// checks, and everything added to it is taken off at the end (its Fortune and Wounds put back). No DM turn is spent: the
// table's window keeps its lines (MalusFight "quiet": magic answers through it). The player's d100 is set on each cast
// (malusForce, a PC step's only).
//   1. probe: the cast test's class and fields, the dialog's inputs, a grimoire's Casting Number, the card's buttons,
//      the core's ActiveEffect duration fields, an applied effect's origin
//   2. the dialog filled: armour (a Mail Shirt; with Arcane Magic (Metal) it does not count), Malignant Influence
//      ticked, a standing -10 shown and added at the roll (the skill less 10 is what is rolled against); the DM's one
//      turn names them
//   3. "> Do: casting <copy>, none": no dialog, the reason shown; "off" takes it off
//   4. an NPC's "> Cast:" counts "> Do: casting here, -1 SL"
//   5. a failed roll's miscast waits (Fortune 1): the table's line, the gold "take it now"; pressed: rolled at once;
//      a Fortune reroll inside the wait counts and the first miscast is never rolled; a Critical Casting: its miscast
//      rolled at once, the boon on a gold button
//   6. a damaging spell with no spare SL: applied at once; 1 SL short: told so, then the player's Fortune +1 SL casts
//      it and it lands; with spare SL: owed, the gold apply button, then applied
//   7. a lasting spell cast twice: the second opens no dialog and names who it is on
//   8. held power: the table state, "> Do: interrupt" gives the owed Hard Cool Test, a fail empties it with a Minor
//      Miscast; "> Do: vent" empties it; in a fight "Channel until success" is off
//   9. a touch in a fight: the player's gold Brawling button, then the spell lands or not
//  10. nothing reached the campaign's PCs; no DM turn was given
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, reloadClaude, install, freeBlock } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODDIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODDIR, "magic.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep");
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9345;
const TARGET = "Test Target";
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tens = (n) => Math.floor(Number(n) / 10);

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const dmState = async () => { const s = await bridge("/state?mode=tutorial&since=999999"); return { busy: !!s.busy, count: s.count }; };
const doLine = async (line) => String((await bridge("/do", { mode: "tutorial", lines: [line] }))?.results?.[0]?.result);
const ask = (run, args) => ev(`MalusMagic.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 120000);
const askF = (run, args) => ev(`MalusFight.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 30000);
const askT = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
// the table's lines for the DM since n0, and the player's casts code has a record of since t0
const nLines = async () => (await ask("state")).lines.length;
const linesSince = async (n0) => (await ask("state")).lines.slice(n0).map((l) => l.text);
const castsSince = async (t0) => (await ask("pcState")).casts.filter((c) => Number(c.at) >= t0);

// ---------- the player's window (as ../corruption) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function playerPage() {
  for (let i = 0; i < 60 && !P; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); P = ps.find((x) => x.type === "page" && x.url.startsWith(`${FOUNDRY}/game`)) ?? null; } catch {}
    if (!P) await sleep(1000);
  }
  if (!P) throw new Error("the headless Edge has no game page");
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusMagic?.offers && !!globalThis.canvas?.ready", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game (with magic loaded) within 90 s");
  await sleep(5000);
}
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-pc-casting-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  let join = null;
  for (let i = 0; i < 60 && !join; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); join = ps.find((x) => x.type === "page" && x.url.startsWith(`${FOUNDRY}/join`)) ?? null; } catch {}
    if (!join) await sleep(1000);
  }
  if (!join) throw new Error("the headless Edge has no join page");
  await sleep(2000);
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form at " + location.pathname;
    const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
    if (!o) return "no ${name} on the join form";
    if (o.disabled) return "${name} is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  await playerPage();
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null; P = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
const before = await campaign();
let here = await ev("globalThis.MalusMagic?.build ?? null");
if (here !== BUILD) {
  info(`this login runs magic ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await inPage(install);
  here = await ev("globalThis.MalusMagic?.build ?? null");
}
check(here === BUILD, `0. this login runs ${BUILD}`, here);
let st0;
try { st0 = await ask("state"); } catch (e) { st0 = { error: e.message }; }
if (st0?.build !== BUILD) { fail(`0. the table's window runs ${BUILD} (reload-gm.mjs after the push)`, st0); finish(); }
info(`0. the table's window is ${st0.user}`);
const dm0 = await dmState();
const owedBefore = (await askT("state")).owed;

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, PCT = setup.pc.token;
info(`the caster: ${C.name} (token ${PCT}), played by ${C.player ?? "nobody"}, beside ${FOE} on ${setup.hub}`);

let keepC = null, tgt = null, combatId = null;
try {
  await askF("quiet", true);
  await askT("quiet", true);
  keepC = await inPage(({ id }) => { const a = game.actors.get(id); return { wounds: a.system.status.wounds.value, fortune: a.system.status.fortune?.value ?? 0,
    items: a.items.map((i) => i.id), effects: a.effects.map((e) => e.id) }; }, C);
  // the Test Target: a second Core Human, two squares away, seen by the player
  const old = await ask("dropCasts", { actorId: C.id });
  if (old.length) info(`casts of the copy's still owed from an earlier run, let go: ${old.join(", ")}`);
  const blk = await freeBlock(2, 1);
  tgt = await inPage(async ({ TARGET, blk }) => {
    const hub = window.__ft.hub();
    let t = hub.tokens.find((x) => x.name === TARGET);
    if (!t) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: TARGET, at: "centre", hidden: true, side: "hostile" }] } }));
      for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === TARGET)); i++) await window.__ft.sleep(250);
      if (!t) return { error: said };
    }
    if (!blk.error) await window.__ft.place(t, blk.x, blk.y);
    await hub.tokens.get(t.id).update({ hidden: false });
    return { id: t.id, uuid: t.actor.uuid };
  }, { TARGET, blk });
  if (tgt.error) throw new Error(`no ${TARGET}: ${tgt.error}`);

  // ---------- 1. the probe, and the copy's spells ----------
  const kit = await inPage(async ({ id, foe }) => {
    const A = game.actors.get(id), B = fromUuidSync(foe.uuid);
    const packs = game.packs.filter((p) => p.documentName === "Item" && (p.metadata?.packageName ?? p.metadata?.package) === "wfrp4e-core");
    const all = [];
    for (const p of packs) for (const e of await p.getIndex({ fields: ["type", "system.lore.value", "system.cn.value", "system.range.value", "system.damage.value", "system.magicMissile.value", "system.target.aoe", "system.duration.value"] })) all.push({ pack: p.collection, ...e });
    const doc = async (e) => (await game.packs.get(e.pack).getDocument(e._id));
    const give = async (actor, e, patch = {}) => { const d = (await doc(e)).toObject(); delete d._id; foundry.utils.mergeObject(d, patch); const [m] = await actor.createEmbeddedDocuments("Item", [d]); return m; };
    const cfg = game.wfrp4e?.config ?? {};
    const spells = all.filter((x) => x.type === "spell" && !x.system?.target?.aoe);
    const byCn = (a, b) => Number(a.system?.cn?.value ?? 0) - Number(b.system?.cn?.value ?? 0) || a.name.localeCompare(b.name);
    const out = { missing: [] };
    const missile = spells.filter((x) => x.system?.magicMissile?.value).sort(byCn);
    const dart = missile[0], bolt = missile.find((x) => Number(x.system?.cn?.value) > 0);
    if (dart) out.dart = { id: (await give(A, dart)).id, name: dart.name, cn: Number(dart.system.cn.value) }; else out.missing.push("a magic missile");
    if (bolt) {
      // memorised (the pack's spells are not: PC run 1) and of a Lore, so that it is channelled with that Lore's Wind
      out.bolt = { id: (await give(A, bolt, { system: { memorized: { value: true }, lore: { value: ["fire"] } } })).id, name: bolt.name, cn: Number(bolt.system.cn.value), lore: "fire" };
      out.old = { id: (await give(A, bolt, { name: `${bolt.name} (grimoire)`, system: { memorized: { value: false } } })).id, name: `${bolt.name} (grimoire)` };
    } else out.missing.push("a magic missile with CN above 0");
    if (dart) out.npcDart = { id: (await give(B, dart)).id };
    // a lasting spell with a target effect and no test or script of its own
    for (const e of spells.filter((x) => !/^touch/i.test(String(x.system?.range?.value ?? "")) && !x.system?.magicMissile?.value).sort(byCn)) {
      const d = await doc(e);
      const fx = [...(d.targetEffects ?? [])].find((f) => f.system?.transferData?.documentType !== "Item" && !(f.system?.scriptData ?? []).length
        && (f.system?.transferData?.avoidTest?.value ?? "none") === "none");
      // its Casting Number set to 0 on the copy's own: the check is what lasts, not the casting
      if (fx && !/^you$/i.test(String(d.system?.target?.value ?? ""))) { out.lasting = { id: (await give(A, e, { system: { cn: { value: 0 }, memorized: { value: true } } })).id, name: e.name, cn: 0, effect: fx.name }; break; }
    }
    if (!out.lasting) out.missing.push("a lasting spell whose effect has no test or script");
    const touch = spells.filter((x) => /^touch/i.test(String(x.system?.range?.value ?? ""))).sort(byCn)[0];
    if (touch) out.touch = { id: (await give(A, touch)).id, name: touch.name, cn: Number(touch.system.cn.value) }; else out.missing.push("a touch spell");
    // the skills a cast and a channel are rolled with (Winds of Magic: Channelling (Wind))
    const skill = (n) => all.find((x) => x.type === "skill" && x.name === n);
    if (!A.itemTypes.skill.some((s) => s.name === "Language (Magick)")) {
      const lm = skill("Language (Magick)") ?? all.find((x) => x.type === "skill" && /^Language/.test(x.name));
      if (lm) out.magick = (await give(A, lm, { name: "Language (Magick)", system: { advances: { value: 25 } } })).id;
    }
    const wind = cfg.magicWind?.[out.bolt?.lore] ?? null;
    out.wind = wind;
    const ch = skill("Channelling") ?? all.find((x) => x.type === "skill" && /^Channelling/.test(x.name));
    if (ch && wind && !A.itemTypes.skill.some((s) => s.name === `Channelling (${wind})`)) out.channelling = (await give(A, ch, { name: `Channelling (${wind})`, system: { advances: { value: 25 } } })).id;
    // the probe proper
    const t = await A.setupCast(A.items.get(out.bolt?.id ?? out.dart?.id), { skipDialog: true });
    out.cast = t ? { cls: t.constructor?.name, rollClass: t.preData?.rollClass ?? null, pre: Object.keys(t.preData ?? {}), fill: t.preData?.options?.malusFill ?? null,
      breakdown: typeof t.context?.breakdown?.modifiersBreakdown } : null;
    const old = A.items.get(out.old?.id);
    out.grimoire = old ? { source: old._source?.system?.cn?.value, now: old.system?.cn?.value, memorized: old.system?.memorized?.value } : null;
    const dur = foundry.documents?.ActiveEffect?.schema?.fields?.duration ?? CONFIG.ActiveEffect?.documentClass?.schema?.fields?.duration;
    out.duration = dur?.fields ? Object.keys(dur.fields) : null;
    out.channelSetup = typeof A.setupChannell;
    out.fortune = typeof game.wfrp4e?.rolls?.TestWFRP?.prototype?.useFortune;
    out.wom = { overcast: game.settings.get("wfrp4e", "useWoMOvercast"), influence: game.settings.get("wfrp4e", "useWoMInfluences"), channelling: game.settings.get("wfrp4e", "useWoMChannelling") };
    return out;
  }, { id: C.id, foe: setup.foe }, 180000);
  info(`1. probe: ${j(kit)}`);
  check(!kit.missing.length, "1. the Core pack gave every spell the checks need", kit.missing);
  check(!!kit.cast?.fill, "1. a PC's cast set up in the table's window carries code's fill (preData.options.malusFill)", kit.cast);
  check(kit.cast?.breakdown === "string", "1. the test has a list of modifiers to show code's lines in", kit.cast);
  if (kit.grimoire) info(`1. a grimoire spell: Casting Number ${kit.grimoire.source} in its data, ${kit.grimoire.now} as the system reads it (${kit.grimoire.now >= 2 * kit.grimoire.source ? "the system doubles it: code adds nothing" : "code adds the doubling"})`);
  if (!C.player) throw new Error("the sandbox copy has no player login");

  await openPlayer(C.player);
  info(`${C.player} is in the game from a headless Edge`);
  check((await pv("globalThis.MalusMagic?.build ?? null")) === BUILD, `0. the player's window runs ${BUILD}`);
  await inPlayer(() => { window.__warns = []; const w = ui.notifications.warn.bind(ui.notifications); ui.notifications.warn = (m, o) => { window.__warns.push(String(m)); return w(m, o); }; return true; });

  // the player's casting, as their sheet's button does it: the dialog opens; the d100 set for the PC step
  const startCast = (item, die, { target = tgt.id, channel = false } = {}) => inPlayer(async ({ id, item, die, target, channel }) => {
    const a = game.actors.get(id);
    for (const t of [...game.user.targets]) t.setTarget(false, { releaseOthers: false });
    if (target) canvas.tokens.get(target)?.setTarget(true, { releaseOthers: true });
    window.__mc = { done: false };
    const it = a.items.get(item);
    const p = channel ? a.setupChannell(it, die != null ? { malusForce: die } : {}) : a.setupCast(it, die != null ? { malusForce: die } : {});
    Promise.resolve(p).then(async (t) => { window.__mc.test = !!t; if (t) await t.roll(); window.__mc.done = true; })
      .catch((e) => { window.__mc.error = String(e?.message ?? e); window.__mc.done = true; });
    return "started";
  }, { id: C.id, item, die, target, channel });
  const dialog = () => inPlayer(({ id }) => {
    const app = [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function" && a.actor?.id === id).at(-1);
    if (!app) return null;
    const el = app.element;
    return { cls: app.constructor.name, notes: el?.querySelector?.(".malus-fill")?.textContent?.replace(/\s+/g, " ").trim() ?? null,
      inputs: [...(el?.querySelectorAll?.("input, select") ?? [])].map((i) => `${i.name}:${i.type === "checkbox" ? i.checked : i.value}${i.disabled ? ":disabled" : ""}`) };
  }, C);
  const submit = () => inPlayer(async ({ id }) => {
    const app = [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function" && a.actor?.id === id).at(-1);
    if (!app) return "no window";
    let how = "submit";
    try { await app.constructor.submit.call(app, null); }
    catch (e) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} how = `button (submit threw: ${String(e?.message ?? e).slice(0, 80)})`; }
    for (let i = 0; i < 30 && !window.__mc?.done; i++) await new Promise((r) => setTimeout(r, 250));
    if (foundry.applications.instances?.get?.(app.id)) { try { await app.close(); how += ", window closed after"; } catch {} }
    return how;
  }, C);
  const closeDialogs = () => inPlayer(async ({ id }) => { let n = 0;
    for (const a of [...(foundry.applications.instances?.values?.() ?? [])]) if (typeof a?.bypass === "function" && a.actor?.id === id) { try { await a.close(); n++; } catch {} }
    return n; }, C);
  const gold = () => inPlayer(() => [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].filter((b) => !b.closest("[hidden]")).map((b) => b.textContent.trim()));
  const pressGold = (words) => inPlayer(async ({ words }) => {
    const b = [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].find((x) => !x.closest("[hidden]") && x.textContent.includes(words));
    if (b) { b.click(); return "clicked"; }
    const o = (MalusMagic.offers?.() ?? []).find((x) => x.label.includes(words));
    if (!o) return "no such button";
    await o.run();
    return "run by the same call (the button is not drawn in this window)";
  }, { words });
  const warns = () => inPlayer(() => window.__warns.splice(0));
  // one cast from the player's window: the dialog read, submitted; -> {dialog, casts (code's records), lines (the DM's)}
  async function cast(item, die, o = {}) {
    await closeDialogs();
    await inPage(async ({ uuid }) => { const a = fromUuidSync(uuid), w = a.system.status.wounds; if (w.value < w.max) await a.update({ "system.status.wounds.value": w.max }); return true; }, tgt);   // no Critical Wound on the way
    const t0 = Date.now() - 500, n0 = await nLines();
    await startCast(item, die, o);
    const dl = await waitFor(dialog, 15000);
    if (o.open) return { dl, t0, n0 };
    const how = dl ? await submit() : "no dialog";
    const settled = await waitFor(async () => { const c = (await castsSince(t0)).at(-1); return c && !["new", "applying"].includes(c.state) ? c : null; }, o.wait ?? 20000);
    await sleep(800);
    return { dl, how, t0, n0, card: settled, lines: await linesSince(n0) };
  }
  // the d100 that gives this SL against the target with the card's own SL bonus (no doubles)
  function rollFor(sl, T, bonus = 0) {
    const tn = tens(T) + bonus - sl;
    if (tn < 0 || tn > 9) return null;
    for (const u of [7, 3, 8, 2, 6, 4, 1, 9, 5, 0]) {
      const r = tn * 10 + u;
      if (u === tn || r < 6 || r > 95) continue;
      if (sl >= 0 ? r <= T : r > T) return r;
    }
    return null;
  }

  // ---------- 2. armour in the dialog ----------
  let r;
  const worn = await inPage(async ({ id }) => {
    const A = game.actors.get(id);
    const packs = game.packs.filter((p) => p.documentName === "Item" && (p.metadata?.packageName ?? p.metadata?.package) === "wfrp4e-core");
    let mail = null, arcane = null;
    for (const p of packs) for (const e of await p.getIndex({ fields: ["type"] })) {
      if (!mail && e.type === "armour" && /^Mail Shirt$/i.test(e.name)) mail = { pack: p.collection, id: e._id };
      if (!arcane && e.type === "talent" && /^Arcane Magic/i.test(e.name)) arcane = { pack: p.collection, id: e._id };
    }
    if (!mail) return { error: "no Mail Shirt in the Core pack" };
    const d = (await game.packs.get(mail.pack).getDocument(mail.id)).toObject(); delete d._id;
    const [m] = await A.createEmbeddedDocuments("Item", [d]);
    const w = m.system.worn;
    await m.update(typeof w === "object" && w !== null ? { "system.worn.value": true } : { "system.worn": true });
    return { mail: m.id, arcane, worn: m.system.worn, isEquipped: m.system.isEquipped ?? null };
  }, C);
  info(`2. the Mail Shirt: ${j(worn)}`);
  if (!worn.error) {
    r = await cast(kit.dart.id, 15, { open: true });
    check(/-\d+ SL for armour \(\d+ Armour Points? on the /.test(r.dl?.notes ?? ""), "2. in a Mail Shirt: the armour penalty shown in the dialog", r.dl);
    await closeDialogs();
    if (worn.arcane) {
      const ta = await inPage(async ({ id, arcane }) => {
        const d = (await game.packs.get(arcane.pack).getDocument(arcane.id)).toObject(); delete d._id; d.name = "Arcane Magic (Metal)";
        const [t] = await game.actors.get(id).createEmbeddedDocuments("Item", [d]);
        return t.id;
      }, { id: C.id, arcane: worn.arcane });
      r = await cast(kit.dart.id, 15, { open: true });
      check(!/SL for armour/.test(r.dl?.notes ?? "") && /metal armour does not count/.test(r.dl?.notes ?? ""), "2. with Arcane Magic (Metal) the mail does not count", r.dl);
      await closeDialogs();
      await inPage(async ({ id, ta }) => { await game.actors.get(id).deleteEmbeddedDocuments("Item", [ta]); return true; }, { id: C.id, ta });
    } else info("2. no Arcane Magic talent in the Core pack: the Metal check was skipped");
    await inPage(async ({ id, mail }) => { await game.actors.get(id).deleteEmbeddedDocuments("Item", [mail]); return true; }, { id: C.id, mail: worn.mail });
  } else fail("2. a Mail Shirt for the armour check", worn.error);

  // ---------- 2. the dialog filled ----------
  await ask("influence", { on: true, why: "a test shard" });
  check(/^ok: /.test(String(await doLine(`> Do: casting ${PCT}, -10, 6 rounds, PC step`))), "2. \"> Do: casting <copy>, -10, 6 rounds\" is taken");
  r = await cast(kit.dart.id, 15);
  if (r.card?.state === "owed") {   // spare SL: the DM hears of it once the player applies it
    info(`2. spare SL, so it waits on the player; pressed: ${await pressGold(`${kit.dart.name}: apply`)}`);
    await waitFor(async () => (await linesSince(r.n0)).length, 15000);
    await sleep(1000);
    r.lines = await linesSince(r.n0);
  }
  info(`2. the dialog: ${j(r.dl)}`);
  info(`2. the DM's line: ${r.lines.join(" || ")}`);
  check(/Added by the rules when you roll/.test(r.dl?.notes ?? "") && /-10 \(PC step\) \(a standing modifier\)/.test(r.dl?.notes ?? "") && /Malignant Influence here/.test(r.dl?.notes ?? ""),
    "2. the dialog shows the standing modifier and Malignant Influence before the roll", r.dl);
  check((r.dl?.inputs ?? []).some((x) => /^malignantInfluence:true/.test(x)), "2. the dialog's Malignant Influence box is ticked", r.dl?.inputs);
  const said2 = r.lines.find((l) => l.startsWith(`[Magic, from the DM Helper: a player's cast.`)) ?? "";
  check(/a standing modifier/.test(said2) && /Malignant Influence here \(a test shard\)/.test(said2), "2. the DM's one turn names what code added", said2);
  check(r.lines.filter((l) => l.startsWith("[Magic, from the DM Helper: a player's cast.")).length === 1, "2. one turn for the cast", r.lines);
  const C2 = await inPage(({ id }) => { const m = game.messages.get(id); const t = m?.system?.test; const k = t?.actor?.itemTypes?.skill?.find((x) => x.name === "Language (Magick)"); return t ? { skill: k?.system?.total?.value ?? null, target: t.result?.target, sl: t.result?.SL, roll: t.result?.roll, slBonus: t.preData?.slBonus, mod: t.preData?.testModifier, mi: t.preData?.malignantInfluence, fill: t.preData?.options?.malusFill } : null; }, { id: r.card?.id });
  info(`2. the card: ${j(C2)}`);
  check(C2?.fill?.tens === -10 && C2?.mi === true, "2. the -10 and Malignant Influence were on the roll itself", C2);
  check(C2?.skill != null && C2.target === C2.skill - 10, `2. the roll was made against the skill less 10 (${C2?.skill} - 10)`, C2);   // PC run 1: the number on the test is not enough
  const T = C2?.skill ?? 50;   // what the later casts are rolled against: no standing -10 on them
  const bonus = C2 ? Number(String(C2.sl).replace(/^\+/, "")) - (tens(C2.target) - tens(C2.roll)) : 0;
  await doLine(`> Do: casting ${PCT}, off`);
  await ask("influence", { on: false });

  // ---------- 3. none: no dialog ----------
  await doLine(`> Do: casting ${PCT}, none, 2 rounds, PC step gag`);
  r = await cast(kit.dart.id, 15, { open: true });
  await sleep(1500);
  const w3 = await warns();
  check(!r.dl && w3.some((x) => /cannot cast or channel now: no casting or channelling at all \(PC step gag\)/.test(x)), "3. a standing none: no dialog, the reason shown to the player", { dl: r.dl, w3 });
  check(/^ok: no standing casting modifier/.test(await doLine(`> Do: casting ${PCT}, off`)), "3. \"off\" takes it off");

  // ---------- 4. an NPC's line counts a standing modifier on here ----------
  await doLine("> Do: casting here, -1 SL, PC step thin winds");
  const n4 = await nLines();
  await ask("force", [{ roll: 15 }]);
  await ask("line", { text: `> Cast: ${FOE}, ${kit.dart.name} on ${TARGET}`, mode: "tutorial" });
  const said4 = (await waitFor(async () => { const l = await linesSince(n4); return l.length ? l : null; }, 30000))?.join(" ") ?? "";
  info(`4. ${said4}`);
  check(/-1 SL \(PC step thin winds\), here \(a standing modifier\)/.test(said4), "4. an NPC's > Cast: counts the standing modifier on here, and names it", said4);
  await doLine("> Do: casting here, off");

  // ---------- 5. a failed roll's miscast waits ----------
  await inPage(async ({ id }) => { await game.actors.get(id).update({ "system.status.fortune.value": 1 }); return true; }, C);
  await ask("influence", { on: true, why: "a test shard" });
  r = await cast(kit.dart.id, 96, { wait: 6000 });
  const st5 = (await castsSince(r.t0)).at(-1);
  const postedSince = (t0) => inPage((t0) => game.messages.contents.filter((m) => m.timestamp >= t0).map((m) => String(m.content).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()), t0);
  const posted = await postedSince(r.t0);
  check(st5?.state === "waiting" && posted.some((x) => /A Minor Miscast is coming for .*: they may reroll \(Fortune or a Dark Deal\) within 15 seconds/.test(x)), "5. a failed roll with a miscast waits; the table sees one line", { st5, posted });
  const g5 = await waitFor(async () => { const g = await gold(); return g.some((x) => /take the Minor Miscast now/.test(x)) ? g : null; }, 8000);
  check(!!g5, "5. the player's gold \"take it now\" button", g5);
  info(`5. pressed: ${await pressGold("take the Minor Miscast now")}`);
  const said5 = await waitFor(async () => (await linesSince(r.n0)).find((l) => /Minor Miscast, rolled in the open/.test(l)), 8000);
  check(!!said5, "5. taken now: the miscast rolled at once and told in the cast's one turn", await linesSince(r.n0));
  if (kit.fortune === "function") {
    await inPage(async ({ id }) => { await game.actors.get(id).update({ "system.status.fortune.value": 1 }); return true; }, C);
    r = await cast(kit.dart.id, 96, { wait: 6000 });
    const first = (await castsSince(r.t0)).at(-1);
    const good = rollFor(kit.dart.cn, T, bonus) ?? 40;
    const n5 = await nLines();
    const how = await inPlayer(({ msg, die }) => {   // as the options note's Reroll and the card's menu spend it, its die set
      const t = game.messages.get(msg)?.system?.test;
      if (!t) return "no test on the card";
      const dice = t.rollDices.bind(t);
      t.rollDices = async function () { this.preData.roll = die; return dice(); };
      t.useFortune("reroll");   // the system does not wait for its own reroll
      return "rerolled";
    }, { msg: first?.id, die: good });
    info(`5. the player's Fortune reroll inside the wait, on ${good}: ${how}`);
    const recs = await waitFor(async () => { const c = await castsSince(r.t0); return c.length >= 2 && !["new", "applying", "cast"].includes(c.at(-1).state) && c.find((x) => x.id === first?.id)?.state !== "waiting" ? c : null; }, 15000) ?? await castsSince(r.t0);
    await sleep(1000);
    check(first?.state === "waiting" && recs.find((c) => c.id === first.id)?.state === "rerolled" && recs.length === 2, "5. a reroll inside the wait counts: the first cast is marked rerolled, the reroll is its own cast", recs);
    const said5b = (await linesSince(n5)).filter((l) => l.startsWith("[Magic, from the DM Helper: a player's cast.]") || l.startsWith("[Magic, from the DM Helper: a player's cast. "));
    info(`5. ${said5b.join(" || ")}`);
    check(said5b.length === 1 && /A reroll: it stands in place of the first roll/.test(said5b[0]) && !/Minor Miscast/.test(said5b[0].replace(/Malignant Influence here \([^)]*\): a failed cast or channel is a Minor Miscast/g, "")),
      "5. one turn, for the reroll alone: the first roll's miscast is never rolled", said5b);
    check(new RegExp(`${rx(TARGET)}: \\d+ damage`).test(said5b[0] ?? "") && recs.at(-1)?.state === "applied", "5. the reroll keeps the target and lands on it", { said5b, last: recs.at(-1) });
    const fills = await inPage((ids) => ids.map((id) => { const p = game.messages.get(id)?.system?.test?.preData; return p ? { slBonus: p.slBonus, mod: p.testModifier, fill: p.options?.malusFill } : null; }), recs.map((c) => c.id));
    info(`5. what code added, on the first roll and on the reroll: ${j(fills)}`);
    check(fills.length === 2 && fills[0]?.slBonus === fills[1]?.slBonus && fills[0]?.mod === fills[1]?.mod, "5. the reroll carries the same numbers: nothing added twice", fills);
  } else fail("5. the system's test has useFortune: the reroll inside the wait can be checked", kit.fortune);
  await ask("influence", { on: false });
  const crit = [11, 22, 33, 44, 55].filter((x) => x <= T).at(-1);
  if (crit) {
    r = await cast(kit.dart.id, crit);
    const posted5 = await postedSince(r.t0);
    check(r.card?.state === "owed" && (r.card?.waits ?? []).includes("boon"), "5. a Critical Casting: owed until the player picks the boon", r.card);
    check((r.card?.f?.tables ?? []).some((t) => /Minor Miscast/.test(t.label) && t.roll) && !posted5.some((x) => /Minor Miscast is coming/.test(x)), "5. its Minor Miscast rolled at once (no wait after a success)", { tables: r.card?.f?.tables, posted5 });
    const g5c = await waitFor(async () => { const g = await gold(); return g.find((x) => /Critical Wound|Total Power|Unstoppable Force/.test(x)) ?? null; }, 8000);
    check(!!g5c, "5. the boon on the player's gold button", await gold());
    if (g5c) info(`5. pressed: ${await pressGold(g5c)}`);
    const said5c = await waitFor(async () => (await linesSince(r.n0)).find((l) => l.startsWith("[Magic, from the DM Helper: a player's cast.")), 15000);
    check(/the player's pick/.test(said5c ?? ""), "5. one turn after the pick, naming the boon as the player's pick", said5c);
  } else info(`5. no double at or under ${T}: the Critical Casting check was skipped`);

  // ---------- 6. applied at once; owed with spare SL ----------
  const exact = rollFor(kit.bolt.cn, T, bonus);
  if (exact != null) {
    r = await cast(kit.bolt.id, exact);
    info(`6. ${r.lines.join(" || ")}`);
    check(r.card?.state === "applied" && r.lines.some((l) => /It is cast\./.test(l) && new RegExp(`${rx(TARGET)}: \\d+ damage`).test(l)), "6. no spare SL, a target: used and applied at once, one turn", r);
  } else info(`6. no d100 gives exactly ${kit.bolt.cn} SL against ${T}: the apply-at-once check was skipped`);
  const near = rollFor(kit.bolt.cn - 1, T, bonus);
  if (near != null) {
    await inPage(async ({ id }) => { await game.actors.get(id).update({ "system.status.fortune.value": 1 }); return true; }, C);
    r = await cast(kit.bolt.id, near);
    check(r.card?.state === "told" && r.lines.length === 1 && /The Test passed, but its SL is short of the Casting Number: nothing happens\. They hold Fortune: \+1 SL is theirs to add\./.test(r.lines[0]), "6. 1 SL short: told so at once, with their Fortune named", r);
    const n6 = await nLines();
    info(`6. the player's Fortune, +1 SL on that card: ${await inPlayer(({ msg }) => { const t = game.messages.get(msg)?.system?.test; if (!t) return "no test on the card"; t.useFortune("addSL"); return "added"; }, { msg: r.card?.id })}`);
    const said6b = await waitFor(async () => (await linesSince(n6)).find((l) => l.startsWith("[Magic, from the DM Helper: a player's cast.")), 15000);
    await sleep(1500);
    const all6b = await linesSince(n6);
    info(`6. ${all6b.join(" || ")}`);
    check(all6b.length === 1 && /It is cast\./.test(said6b ?? "") && /The roll changed after you had its result/.test(said6b ?? "") && new RegExp(`${rx(TARGET)}: \\d+ damage`).test(said6b ?? ""),
      "6. the +1 SL casts it: one more turn, and it lands on the target it was cast at", all6b);
  } else info(`6. no d100 gives exactly ${kit.bolt.cn - 1} SL against ${T}: the +1 SL check was skipped`);
  const spare = rollFor(Math.max(kit.dart.cn + 2, 2), T, bonus) ?? 12;
  r = await cast(kit.dart.id, spare);
  check(r.card?.state === "owed" && (r.card?.waits ?? []).includes("overcast"), "6. spare SL: owed, waiting for the player", r.card);
  const g6 = await waitFor(async () => { const g = await gold(); return g.find((x) => x.includes(`${kit.dart.name}: apply to ${TARGET}`)) ?? null; }, 8000);
  check(!!g6, `6. the gold button "${kit.dart.name}: apply to ${TARGET}"`, await gold());
  const st6 = await ask("state");
  check(String(await ev("MalusMagic.statusLine()")).includes(`${kit.dart.name} is cast, not yet applied`), "6. the table state: cast, not yet applied", st6.influence);
  info(`6. pressed: ${await pressGold(`${kit.dart.name}: apply`)}`);
  const said6 = await waitFor(async () => (await linesSince(r.n0)).find((l) => l.startsWith("[Magic, from the DM Helper: a player's cast.")), 15000);
  check((await castsSince(r.t0)).find((c) => c.id === r.card?.id)?.state === "applied", "6. it is this cast that was applied", await castsSince(r.t0));
  check(/SL spare, not overcast \(the player's choice\)|Overcast by the player/.test(said6 ?? "") && new RegExp(`${rx(TARGET)}: \\d+ damage`).test(said6 ?? ""), "6. pressed: applied, one turn with the player's overcast", said6);

  // ---------- 7. a lasting spell twice ----------
  r = await cast(kit.lasting.id, rollFor(kit.lasting.cn, T, bonus) ?? 5);
  if (r.card?.state === "owed") { await pressGold(`${kit.lasting.name}:`); await sleep(3000); }
  const on7 = await inPage(({ uuid, name }) => fromUuidSync(uuid)?.effects?.filter((e) => e.name === name).map((e) => ({ origin: e.origin, src: e.flags?.wfrp4e?.sourceItem ?? null, data: e.system?.sourceData ?? null })), { uuid: tgt.uuid, name: kit.lasting.effect });
  info(`7. the effect on ${TARGET}: ${j(on7)}`);
  check(on7?.length >= 1, `7. ${kit.lasting.name}'s effect is on ${TARGET}`, on7);
  r = await cast(kit.lasting.id, 5, { open: true });
  await sleep(1500);
  const w7 = await warns();
  check(!r.dl && w7.some((x) => new RegExp(`^${rx(kit.lasting.name)} is still in effect on ${rx(TARGET)}`).test(x)), "7. cast again: no dialog, the player told who it is on", { dl: r.dl, w7 });

  // ---------- 8. held power ----------
  if (kit.channelling && kit.channelSetup === "function") {
    r = await cast(kit.bolt.id, 15, { channel: true, target: null });
    const held = await waitFor(async () => (await ask("pcState")).held.find((h) => h.name === PCT), 8000);
    check(!!held && String(await ev("MalusMagic.statusLine()")).includes(`${PCT} holds`), `8. held power in the table state: ${j(held)}`, held);
    await inPage(async ({ id }) => { await game.actors.get(id).update({ "system.status.fortune.value": 0 }); return true; }, C);
    const t8 = Date.now();
    const said8 = await doLine(`> Do: interrupt ${PCT}, PC step roof`);
    check(/^ok: .* holds .*: a Hard Cool Test to keep it \(PC step roof\) is owed in their player's window/.test(said8), "8. interrupt: the Hard Cool Test owed in the player's window", said8);
    await inPlayer(() => { MalusTests.forced = [{ roll: 96 }]; return true; });
    const g8 = await waitFor(async () => { const g = await gold(); return g.find((x) => /^Roll Cool/.test(x)) ?? null; }, 8000);
    info(`8. the owed test: ${g8}; ${await pressGold("Roll Cool")}`);
    await sleep(1500);
    await submit();
    // the player's owed test: the test engine tells the DM, so the line is among its lines
    const lost = await waitFor(async () => (await askT("state")).lines.filter((l) => l.at >= t8).map((l) => l.text).join(" "), 15000);
    info(`8. ${String(lost ?? "").replace(/(rolled \d+: [^.]*\.).*?(Apply what it says)/, "$1 [table text cut] $2")}`);
    check(/lost hold of the power \(Hard Cool Test/.test(lost ?? "") && /Minor Miscast, rolled in the open/.test(lost ?? ""), "8. a fail: the power gone and a Minor Miscast rolled", lost);
    check(/for holding the power \(PC step roof\)/.test(lost ?? "") && !/Already done by code/.test(lost ?? ""), "8. the line leaves the miscast's text to the DM, in plain words", lost);
    check(!(await ask("pcState")).held.some((h) => h.name === PCT), "8. nothing held after it");
    await cast(kit.bolt.id, 15, { channel: true, target: null });
    check(/^ok: .* let the power go/.test(await doLine(`> Do: vent ${PCT}`)) && !(await ask("pcState")).held.some((h) => h.name === PCT), "8. vent: the power gone, no test");
  } else info(`8. no Channelling skill for ${kit.wind ?? "?"} or no setupChannell: held power was not checked`);

  // ---------- 9. a fight: Channel until success off; a touch ----------
  combatId = await inPage(async ({ ids }) => {
    const hub = window.__ft.hub();
    const c = await Combat.create({ scene: hub.id, active: true });
    await c.createEmbeddedDocuments("Combatant", ids.map((tokenId) => ({ tokenId, sceneId: hub.id, actorId: hub.tokens.get(tokenId).actorId })));
    await c.startCombat();
    return c.id;
  }, { ids: [setup.pc.tokenId ?? (await inPage(({ id }) => window.__ft.hub().tokens.find((t) => t.actorId === id)?.id, C)), tgt.id] });
  if (kit.channelling) {
    r = await cast(kit.bolt.id, 15, { channel: true, target: null, open: true });
    const until = (r.dl?.inputs ?? []).filter((x) => /until/i.test(x));
    info(`9. the channel dialog in a fight: ${j(r.dl)}`);
    check(!until.length || until.every((x) => /:false:disabled$/.test(x)), "9. in a fight \"Channel until success\" is off and cannot be ticked", until);
    check(/no "Channel until success"/.test(r.dl?.notes ?? ""), "9. and the dialog says why", r.dl?.notes);
    await closeDialogs();
  }
  r = await cast(kit.touch.id, rollFor(kit.touch.cn, T, bonus) ?? 5);
  if (r.card?.state === "owed") { await pressGold(`${kit.touch.name}:`); await sleep(3000); }
  const card9 = (await castsSince(r.t0)).at(-1);
  check(card9?.state === "touch", "9. a touch in a fight waits for the player's Brawling", card9);
  const n9 = await nLines();
  info(`9. the gold button: ${await pressGold(`${kit.touch.name}: touch ${TARGET}`)}`);
  await sleep(1500);
  await submit();
  const said9 = await waitFor(async () => (await linesSince(n9)).find((l) => /the touch (landed|missed)/.test(l)), 30000);
  check(!!said9, "9. the Opposed Test settled by the fight engine: the touch landed or missed, told in a line", await linesSince(n9));

  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "10. none of this gave the sandbox DM a turn (its lines stayed in the table's window)", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (child) { await closePlayer(); info("the headless player browser is closed"); }
  if (combatId) await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, combatId).catch(() => {});
  await ask("influence", { on: false }).catch(() => {});
  for (const l of [`> Do: casting ${PCT}, off`, "> Do: casting here, off"]) await doLine(l).catch(() => {});
  const casts = await ask("dropCasts", { actorId: C.id }).catch(() => []);
  if (casts.length) info(`the copy's casts still owed at the end, let go: ${casts.join(", ")}`);
  const mine = await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => "?");
  info(`this test's owed entries dropped at the end: ${mine}`);
  if (keepC) {
    const back = await inPage(async ({ id, keep, tgt }) => {
      const a = game.actors.get(id);
      await a.update({ "system.status.wounds.value": keep.wounds, "system.status.fortune.value": keep.fortune });
      const items = a.items.filter((i) => !keep.items.includes(i.id)).map((i) => i.id);
      if (items.length) await a.deleteEmbeddedDocuments("Item", items);
      const fx = a.effects.filter((e) => !keep.effects.includes(e.id)).map((e) => e.id);
      if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
      const hub = window.__ft.hub(), gone = tgt?.id ? [tgt.id].filter((x) => hub.tokens.get(x)) : [];
      if (gone.length) await hub.deleteEmbeddedDocuments("Token", gone);
      return { items: items.length, effects: fx.length, tokens: gone.length };
    }, { id: C.id, keep: keepC, tgt }).catch((e) => String(e?.message ?? e));
    info(`the copy put back and ${TARGET}'s token taken off the hub: ${j(back)}`);
  }
  await askF("quiet", false).catch(() => {});
  await askT("quiet", false).catch(() => {});
  await ask("force", []).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 10. nothing reached the campaign ----------
const after = await campaign();
check(j(after) === j(before), "10. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
const owedAfter = (await askT("state").catch(() => ({ owed: null }))).owed;
check(j(owedAfter?.map((e) => e.id)) === j(owedBefore.map((e) => e.id)), "10. the owed list is as it was before the test", owedAfter);
finish();
