// Shared by magic's PC tests of a player's caster (issue #93 Build 2): test-pc-casting.mjs (step 2a) and
// test-pc-praying.mjs (step 2b). The table's window asked through the hidden Claude login, the "player's window" (the
// sandbox copy's own login in a brand-new headless Edge), a cast or a prayer made in it as the sheet's button does, the
// gold buttons, and the copies put back as they were. Run the scripts from the clone's top folder.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude, install, freeBlock } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODDIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
export const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODDIR, "magic.js"), "utf8"))?.[1] ?? null;
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9345;
export const TARGET = "Test Target";
export const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
export const rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const tens = (n) => Math.floor(Number(n) / 10);

// ---------- the table's window and the bridge ----------
async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
export async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
export const dmState = async () => { const s = await bridge("/state?mode=tutorial&since=999999"); return { busy: !!s.busy, count: s.count }; };
export const doLine = async (line) => String((await bridge("/do", { mode: "tutorial", lines: [line] }))?.results?.[0]?.result);
export const ask = (run, args) => ev(`MalusMagic.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 120000);
export const askF = (run, args) => ev(`MalusFight.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 30000);
export const askT = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
// The table's lines for the DM since a mark, and the player's casts and prayers code has a record of since t0. The mark is
// the last line's time, not a count: the window keeps its last 30 lines, so a count finds nothing new once it is full.
export const lineMark = async () => Number((await ask("state")).lines.at(-1)?.at ?? 0);
export const linesSince = async (mark) => (await ask("state")).lines.filter((l) => l.at > mark).map((l) => l.text);
export const castsSince = async (t0) => (await ask("pcState")).casts.filter((c) => Number(c.at) >= t0);
export const statusLine = async () => String(await ev("MalusMagic.statusLine()"));
export const postedSince = (t0) => inPage((t0) => game.messages.contents.filter((m) => m.timestamp >= t0).map((m) => String(m.content).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()), t0);
// check 0: this login and the table's window run the build on disk (after ready()). beside: {MalusSummon: <its build>}, other
// parts a test needs new in this login too. -> whose the table's window is
export async function sameBuild(beside = {}) {
  const old = async () => { for (const [k, v] of Object.entries(beside)) if ((await ev(`globalThis.${k}?.build ?? null`)) !== v) return k; return null; };
  let here = await ev("globalThis.MalusMagic?.build ?? null");
  const stale = await old();
  if (here !== BUILD || stale) {
    info(`this login runs ${stale ? `an old ${stale}` : `magic ${here ?? "none"}`}: reloading it`);
    if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
    await inPage(install);
    here = await ev("globalThis.MalusMagic?.build ?? null");
  }
  check(here === BUILD, `0. this login runs ${BUILD}`, here);
  let st0;
  try { st0 = await ask("state"); } catch (e) { st0 = { error: e.message }; }
  if (st0?.build !== BUILD) { fail(`0. the table's window runs ${BUILD} (reload-gm.mjs after the push)`, st0); finish(); }
  info(`0. the table's window is ${st0.user}`);
  return st0.user;
}

// ---------- the player's window (as ../corruption) ----------
let child = null, dir = null, P = null;
export const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
export const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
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
// the copy's player in the game; their warnings are kept for warns()
export async function openPlayer(name) {
  if (!name) throw new Error("the sandbox copy has no player login");
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-pc-magic-test-"));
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
  info(`${name} is in the game from a headless Edge`);
  check((await pv("globalThis.MalusMagic?.build ?? null")) === BUILD, `0. the player's window runs ${BUILD}`);
  await inPlayer(() => { window.__mc = { done: true }; window.__warns = []; const w = ui.notifications.warn.bind(ui.notifications); ui.notifications.warn = (m, o) => { window.__warns.push(String(m)); return w(m, o); }; return true; });
}
export async function closePlayer() {
  if (!child) return;
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null; P = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
  info("the headless player browser is closed");
}
export const warns = () => inPlayer(() => window.__warns.splice(0));
export const gold = () => inPlayer(() => [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].filter((b) => !b.closest("[hidden]")).map((b) => b.textContent.trim()));
export const pressGold = (words) => inPlayer(async ({ words }) => {
  const b = [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].find((x) => !x.closest("[hidden]") && x.textContent.includes(words));
  if (b) { b.click(); return "clicked"; }
  const o = (MalusMagic.offers?.() ?? []).find((x) => x.label.includes(words));
  if (!o) return "no such button";
  await Promise.race([o.run(), new Promise((r) => setTimeout(r, 3000))]);   // one that opens a dialog waits for it
  return "run by the same call (the button is not drawn in this window)";
}, { words });
// An NPC's "> Cast:" line in the table's window, its d100 set. A PC who may dispel it holds it up: pick is called once
// their buttons are there (without one they let it come). -> {asked, lines: the DM's, t0}
export async function npcCast(text, spell, { die = null, pick = () => pressGold(`${spell}: let it come`), wait = 40000 } = {}) {
  const n0 = await lineMark(), t0 = Date.now() - 500;
  if (die != null) await ask("force", [{ roll: die }]);
  await ev(`(() => { MalusMagic.ask("line", ${JSON.stringify({ text, mode: "tutorial" })}).catch(() => {}); return true; })()`);   // its answer comes as the DM's line
  let asked = false;
  for (const end = Date.now() + wait; Date.now() < end && !(await linesSince(n0)).length; await sleep(500)) {
    if (asked || !child || !(await inPlayer(() => MalusMagic.offers().map((o) => o.label))).includes(`${spell}: let it come`)) continue;
    asked = true;
    await pick();
  }
  await sleep(1000);
  return { asked, lines: await linesSince(n0), t0 };
}

// The copy's casting in the player's window. C: the copy ({id}); tgt: () => the Test Target ({id, uuid}), aimed at when
// no other target is given.
export function casterOf(C, tgt) {
  // as their sheet's button does it: the dialog opens; the d100 set for the PC step (malusForce). kind: "cast" | "channel" | "pray"
  const startCast = (item, die, { target = tgt()?.id, kind = "cast" } = {}) => inPlayer(async ({ id, item, die, target, kind }) => {
    const a = game.actors.get(id);
    for (const t of [...game.user.targets]) t.setTarget(false, { releaseOthers: false });
    if (target) canvas.tokens.get(target)?.setTarget(true, { releaseOthers: true });
    window.__mc = { done: false };
    const setup = kind === "channel" ? "setupChannell" : kind === "pray" ? "setupPrayer" : "setupCast";
    const p = a[setup](a.items.get(item), die != null ? { malusForce: die } : {});
    Promise.resolve(p).then(async (t) => { window.__mc.test = !!t; if (t) await t.roll(); window.__mc.done = true; })
      .catch((e) => { window.__mc.error = String(e?.message ?? e); window.__mc.done = true; });
    return "started";
  }, { id: C.id, item, die, target, kind });
  const dialog = () => inPlayer(({ id }) => {
    const app = [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function" && a.actor?.id === id).at(-1);
    if (!app) return null;
    const el = app.element;
    return { cls: app.constructor.name, title: app.title ?? null, notes: el?.querySelector?.(".malus-fill")?.textContent?.replace(/\s+/g, " ").trim() ?? null,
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
  // one cast or prayer from the player's window: the dialog read, submitted; -> {dl: the dialog, card: code's record, lines: the DM's}
  async function cast(item, die, o = {}) {
    await closeDialogs();
    if (tgt()?.uuid) await inPage(async ({ uuid }) => { const a = fromUuidSync(uuid), w = a.system.status.wounds; if (w.value < w.max) await a.update({ "system.status.wounds.value": w.max }); return true; }, tgt());   // no Critical Wound on the way
    const t0 = Date.now() - 500, n0 = await lineMark();
    await startCast(item, die, o);
    const dl = await waitFor(dialog, 15000);
    if (o.open) return { dl, t0, n0 };
    const how = dl ? await submit() : "no dialog";
    const settled = await waitFor(async () => { const c = (await castsSince(t0)).at(-1); return c && !["new", "applying"].includes(c.state) ? c : null; }, o.wait ?? 20000);
    await sleep(800);
    return { dl, how, t0, n0, card: settled, lines: await linesSince(n0) };
  }
  // the player's Fortune on a card: "reroll" (its d100 set) or "addSL"; the system does not wait for its own reroll
  const fortune = (msg, how, die = null) => inPlayer(({ msg, how, die }) => {
    const t = game.messages.get(msg)?.system?.test;
    if (!t) return "no test on the card";
    if (die != null) { const dice = t.rollDices.bind(t); t.rollDices = async function () { this.preData.roll = die; return dice(); }; }
    t.useFortune(how);
    return how === "reroll" ? "rerolled" : "added";
  }, { msg, how, die });
  return { startCast, dialog, submit, closeDialogs, cast, fortune };
}
// the d100 that gives this SL against the target with the card's own SL bonus (no doubles). units: its units die
export function rollFor(sl, T, bonus = 0, units = null) {
  const tn = tens(T) + bonus - sl;
  if (tn < 0 || tn > 9) return null;
  for (const u of units != null ? [units] : [7, 3, 8, 2, 6, 4, 1, 9, 5, 0]) {
    const r = tn * 10 + u;
    if (u === tn || r < 6 || r > 95) continue;
    if (sl >= 0 ? r <= T : r > T) return r;
  }
  return null;
}

// ---------- the sandbox: the Test Target, and the copies put back ----------
// a second Core Human two squares away from the copy, seen by the player. -> {id, uuid}
export async function putTarget() {
  const blk = await freeBlock(2, 1);
  const tgt = await inPage(async ({ TARGET, blk }) => {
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
  return tgt;
}
// a copy as it is before the checks, for putBack
export const keepOf = (id) => inPage(({ id }) => { const s = game.actors.get(id).system.status, a = game.actors.get(id);
  return { id, wounds: s.wounds.value, fortune: s.fortune?.value ?? 0, advantage: s.advantage?.value ?? 0, sin: s.sin?.value ?? 0,
    items: a.items.map((i) => i.id), effects: a.effects.map((e) => e.id), advances: Object.fromEntries(a.itemTypes.skill.map((i) => [i.id, i.system?.advances?.value ?? 0])) }; }, { id });
export const putBack = (keep) => inPage(async (keep) => {
  const a = game.actors.get(keep.id);
  await a.update({ "system.status.wounds.value": keep.wounds, "system.status.fortune.value": keep.fortune, "system.status.sin.value": keep.sin });
  if (Number(a.system.status.advantage?.value ?? 0) !== keep.advantage) await a.setAdvantage(keep.advantage);
  const items = a.items.filter((i) => !keep.items.includes(i.id)).map((i) => i.id);
  if (items.length) await a.deleteEmbeddedDocuments("Item", items);
  const fx = a.effects.filter((e) => !keep.effects.includes(e.id)).map((e) => e.id);
  if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
  const ups = a.itemTypes.skill.filter((i) => keep.advances[i.id] !== undefined && (i.system?.advances?.value ?? 0) !== keep.advances[i.id]).map((i) => ({ _id: i.id, "system.advances.value": keep.advances[i.id] }));
  if (ups.length) await a.updateEmbeddedDocuments("Item", ups);
  return { who: a.name, items: items.length, effects: fx.length, skills: ups.length };
}, keep).catch((e) => String(e?.message ?? e));
export const takeOffHub = (id) => inPage(async (id) => { const hub = window.__ft.hub(), there = !!hub.tokens.get(id); if (there) await hub.deleteEmbeddedDocuments("Token", [id]); return there; }, id).catch((e) => String(e?.message ?? e));
