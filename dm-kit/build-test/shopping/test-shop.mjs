// Shopping by code (issue #95, brief project-files/briefs/shopping.md, "How to check it worked", PC steps 1 to 9 and the
// campaign half of 10): the real test in Foundry, for the PC step. Check 10's macro is ../sandbox/test-check.mjs, run
// beside it.
// Run from the clone's top folder with no player in the game, after a world backup, after the push is in, every GM window
// reloaded (reload-gm.mjs --if-stale) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs:
// do_lines.py learned "> Do: coin"):
//   node dm-kit/build-test/shopping/test-shop.mjs           all checks, then the sandbox reset
//   node dm-kit/build-test/shopping/test-shop.mjs --keep    the same, without the reset at the end
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge,
// and the sandbox copy's player login without a password (it logs that player in from a brand-new headless Edge, as
// ../tests-by-code/ does; the "player's window").
// What it does, in the sandbox only, with no DM turn: the set-up of ../fight-engine without a fight (the hub, one
// player's sandbox copy, a "Test Bandit" beside it); a probe of the system's market as it is in the world; the DM
// Helper's shop ops with forced market dice (MalusShop.S.forced, in this login, where the macro runs); coin by the
// bridge's Do line; then in the player's window the offered card (no Haggle or Roll Availability buttons), its Pay
// (the copy's own token is selected by the guard first), a card too dear for the purse, a bill and its Pay, a Sell card
// and its Sell; the DM's sandbox digest for each. The campaign PCs' purses and items are compared at the end.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, install } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const E = await import(pathToFileURL(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "shop-engine.js")).href);
const BUILD = E.BUILD;
const KEEP = process.argv.includes("--keep");
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9341;
const TAG = `pc-step-${Date.now().toString(36)}`;
const PLACE = `Market of the ${TAG}`;
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 20000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, 60000);
const shop = (args) => helper({ action: "shop", ...args });
const force = (...d100) => inPage((d) => { MalusShop.S.forced = d; return MalusShop.S.forced.length; }, d100);
const doLine = async (line) => { const r = await post("/do", { mode: "tutorial", lines: [line] }); return r?.results?.[0]?.result ?? `no result: ${j(r).slice(0, 200)}`; };
const digest = async () => { try { return (await post("/digest", { mode: "tutorial", clear: false })).digest ?? ""; } catch (e) { return `error: ${e}`; } };
const newDigest = async (before, re, ms = 20000) => waitFor(async () => (await digest()).split("\n").find((l) => re.test(l) && !before.has(l)) ?? null, ms, 1000);
const digestNow = async () => new Set((await digest()).split("\n"));
// a sheet's coin (brass pennies) and how many of a thing it holds, in the Claude login
const sheet = (id, name = "") => inPage(({ id, name }) => {
  const a = game.actors.get(id);
  const bp = a.items.filter((i) => i.type === "money").reduce((s, i) => s + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0);
  const n = a.items.filter((i) => name && i.name === name).reduce((s, i) => s + Number(i.system?.quantity?.value ?? 1), 0);
  return { bp, n, items: a.items.size };
}, { id, name });
const purses = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy"))
  .map((a) => ({ name: a.name, items: a.items.size, coin: a.items.filter((i) => i.type === "money").map((i) => `${i.name} ${i.system?.quantity?.value}`).join(", ") })));

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
let here = await ev("globalThis.MalusShop?.BUILD ?? null");
if (here !== BUILD) {
  info(`this login runs shopping build ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  here = await ev("globalThis.MalusShop?.BUILD ?? null");
}
await inPage(install);
check(here === BUILD, `0. this login runs shopping ${BUILD}`, here);
if (here !== BUILD) finish();
const table = await ev(`game.users.find((u) => u.active && u.isGM && u.name !== "Claude")?.name ?? "this login (no Gamemaster window is in)"`);
info(`the table's window (paid and sold notices): ${table}`);
const before = await purses();
const oldCards = await inPage(() => game.messages.contents.map((m) => m.id)); // a card left from an earlier run is not this run's

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, FO = setup.foe;
const FIRST = C.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
info(`the copy: ${C.name}, played by ${C.player ?? "nobody"}; the NPC: ${FO.name} on ${setup.hub}`);
if (!C.player) { fail("set-up: the copy has a player to log in", C); await backToStart(prevScene, { keep: KEEP }); finish(); }

// ---------- the player's window ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-shop-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`the headless Edge has no page at ${prefix}`);
  };
  const join = await pageAt(`${FOUNDRY}/join`);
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
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv(`!!globalThis.game?.ready && globalThis.MalusShop?.BUILD === ${JSON.stringify(BUILD)} && !!globalThis.canvas?.ready`, 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`the player did not reach the game with shopping ${BUILD} loaded within 90 s`);
  await sleep(5000);
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
// the newest card in the player's window that carries this flag path: its id and its buttons as drawn
const cardIn = (where, flag) => where((flag) => {
  const has = (m) => flag.split(".").reduce((o, k) => o?.[k], m.flags) !== undefined;
  const m = [...game.messages.contents].reverse().find(has);
  if (!m) return null;
  const el = document.querySelector(`#chat [data-message-id="${m.id}"], .chat-log [data-message-id="${m.id}"], [data-message-id="${m.id}"]`);
  const buttons = el ? [...el.querySelectorAll("button, a[data-action], [data-action]")].map((b) => `${b.dataset?.action ?? ""}|${b.textContent.trim()}`.slice(0, 60)) : null;
  return { id: m.id, whisper: m.whisper ?? [], buttons, flags: m.flags?.world ?? null };
}, flag);
const press = (id, re) => inPlayer(({ id, re }) => {
  const el = document.querySelector(`[data-message-id="${id}"]`);
  const b = el && [...el.querySelectorAll("button, a[data-action], [data-action]")].find((x) => new RegExp(re, "i").test(`${x.dataset?.action ?? ""} ${x.textContent}`) && !/haggle|avail/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`));
  if (!b) return `no button /${re}/ on the card (${el ? "drawn" : "not drawn"})`;
  b.click();
  return "clicked";
}, { id, re });

try {
  // ---------- 1. the probe ----------
  const probe = await inPage(async () => {
    const m = game.wfrp4e?.market ?? {};   // a class: its functions are statics (PC step 12-15)
    const names = new Set(Object.getOwnPropertyNames(m).filter((k) => { try { return typeof m[k] === "function" && k !== "constructor"; } catch { return false; } }));
    const dm = CONFIG.ChatMessage?.dataModels ?? {};
    const idx = await MalusShop.itemIndex();
    const packs = {};
    for (const i of idx) packs[i.from] = (packs[i.from] ?? 0) + 1;
    return { market: [...names], dataModels: Object.keys(dm), pay: typeof dm.pay?.createPayMessage, postItem: typeof Item.implementation.prototype.postItem,
      availability: JSON.stringify(game.wfrp4e?.config?.availabilityTable ?? null).slice(0, 500), items: idx.length, packs };
  });
  info(`1. the market's functions: ${probe.market.join(", ")}`);
  info(`1. chat data models: ${probe.dataModels.join(", ")}; the availability table: ${probe.availability}`);
  info(`1. item packs that count as owned: ${j(probe.packs)}`);
  check(probe.market.includes("creditCommand"), "1. the market has creditCommand (coin added to one actor)", probe.market);
  check(probe.pay === "function", "1. the system's pay request card (CONFIG.ChatMessage.dataModels.pay.createPayMessage)", probe.pay);
  check(probe.postItem === "function", "1. an item posts its own card (Item#postItem)", probe.postItem);
  check(probe.items > 200, "1. the owned item compendia are indexed", probe.items);
  const pick = await inPage(async () => {
    const idx = await MalusShop.itemIndex();
    const core = idx.filter((i) => /core/i.test(i.from));
    const scarce = core.find((i) => i.rarity === "scarce" && i.bp >= 240 && i.bp <= 2400 && i.qty === 1 && !/\(/.test(i.name)) ?? null;
    const arms = idx.find((i) => /arms/i.test(i.from) && i.bp > 0) ?? null;
    const dear = [...core].filter((i) => i.bp > 0).sort((a, b) => b.bp - a.bp)[0] ?? null;
    const bundle = core.find((i) => i.qty > 1 && i.bp > 0 && i.bp <= 240 && !/\(/.test(i.name)) ?? null;   // sold by the dozen or so
    return { scarce, arms, dear, bundle };
  });
  if (!pick.scarce) { fail("1. a Scarce Core item between 1 and 10 GC to shop for", pick); throw new Error("nothing to buy"); }
  const ITEM = pick.scarce.name;
  info(`the item: ${ITEM} (${E.coinText(pick.scarce.bp)}, Scarce); the dear one: ${pick.dear?.name} (${E.coinText(pick.dear?.bp)})`);

  // ---------- 2. find ----------
  const f1 = await shop({ op: "find", item: ITEM });
  check(new RegExp(`${ITEM.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}: .*Scarce`).test(f1), `2. find ${ITEM}: price, Scarce, Enc, the book`, f1);
  if (pick.arms) { const f2 = await shop({ op: "find", item: pick.arms.name }); check(f2.includes(pick.arms.name), `2. find an Up in Arms item (${pick.arms.name})`, f2); }
  else info("2. no Up in Arms item in the index");
  const f3 = await shop({ op: "find", item: "sword" });
  check(/items answer to "sword"|^Sword/i.test(f3), "2. find a name with several matches lists them", f3.slice(0, 300));
  const f4 = await shop({ op: "find", item: `xyzzy ${TAG}` });
  check(/^No "xyzzy/.test(f4), "2. find a name with none says so", f4);

  // ---------- 3. stock with forced dice ----------
  const marketCards = () => inPage(() => game.messages.contents.filter((m) => m.speaker?.alias === "The market" && !(m.whisper ?? []).length).length);
  const mc0 = await marketCards();
  await force(20);
  const s1 = await shop({ op: "stock", item: ITEM, size: "village", place: `${PLACE} (village)` });
  check(/in a village: 30%, rolled 20\. In stock: 1\b/.test(s1), "3. Scarce in a village: 30%, the forced 20, one in stock", s1);
  await force(95);
  const s2 = await shop({ op: "stock", item: ITEM, size: "town", place: `${PLACE} (town)` });
  check(/in a town: 60%, rolled 95\. Not in stock\. They may try again next week/.test(s2), "3. Scarce in a town: 60%, the forced 95, not in stock, next week", s2);
  await force(50);
  const s3 = await shop({ op: "stock", item: ITEM, size: "city", place: `${PLACE} (city)` });
  check(/in a city: 90%, rolled 50\. In stock/.test(s3), "3. Scarce in a city: 90%, the forced 50, in stock", s3);
  const s4 = await shop({ op: "stock", item: ITEM, size: "town", place: `${PLACE} (town)` });
  check(/rolled 95\. Not in stock.*that roll stands/.test(s4), "3. a second call the same day gives the first answer", s4);
  const mc1 = await marketCards();
  check(mc1 - mc0 >= 3, "3. each roll is a public dice card from \"The market\"", { before: mc0, after: mc1 });
  await force();

  // ---------- the player's window ----------
  await openPlayer(C.player);
  info(`the player's window: ${C.player} logged in`);

  // ---------- 6. coin by the Do line ----------
  const c0 = await sheet(C.id, ITEM);
  const d0 = await digestNow();
  const r6 = await doLine(`> Do: coin ${C.name}, +2gc 10ss, the PC step`);
  const c1 = await waitFor(async () => { const s = await sheet(C.id, ITEM); return s.bp !== c0.bp ? s : null; }, 15000) ?? await sheet(C.id, ITEM);
  check(/^ok/.test(r6) && c1.bp - c0.bp === 600, "6. > Do: coin +2gc 10ss: the copy's purse is up by 600 brass pennies", { r6, before: c0.bp, after: c1.bp });
  const told = await waitFor(() => inPlayer(() => [...game.messages.contents].reverse().slice(0, 15).map((m) => m.content ?? "").find((t) => /2 GC 10\/-/.test(t)) ?? null), 15000);
  check(!!told, "6. the player has the line in their chat", told);
  const r6b = await doLine(`> Do: coin ${C.name}, -1ss, the PC step`);
  check(/^refused.*Pay/.test(r6b), "6. a minus is refused", r6b);
  const r6c = await doLine(`> Do: coin ${FO.name}, +1ss, the PC step`);
  check(/^refused/.test(r6c), "6. a coin line for an NPC (the Test Bandit) is refused (in the sandbox the space guard answers first)", r6c);
  const c2 = await sheet(C.id, ITEM);
  check(c2.bp === c1.bp, "6. and neither changed the purse", { c1: c1.bp, c2: c2.bp });

  // ---------- 4. offer, the card in the player's window, Pay ----------
  // The copy starts with a few pennies (run 3: 648 bp after check 6, too little for a 9 GC Zweihander): give it enough
  // for two of the item, two of the bundle and the bill first, by the coin line, so the system's Pay can go through.
  const want = pick.scarce.bp * 2 + (pick.bundle?.bp ?? 0) * 2 + 36 + 240;
  const have = (await sheet(C.id)).bp;
  if (want > have) {
    const gc = Math.ceil((want - have) / 240);
    const r4c = await doLine(`> Do: coin ${C.name}, +${gc}gc, the PC step's shopping money`);
    const got = await waitFor(async () => { const s = await sheet(C.id); return s.bp >= have + gc * 240 ? s : null; }, 15000);
    check(/^ok/.test(r4c) && !!got, `4. > Do: coin +${gc}gc for the buys: the purse can pay`, { r4c, have, want, got });
  }
  const o4 = await shop({ op: "offer", to: C.name, items: [{ item: ITEM }], off: 10 });
  const price = E.parseCoin(/card: .*? for (.+?) \(/.exec(o4)?.[1] ?? "");
  check(/card: .* less 10%\)/.test(o4) && price > 0, "4. offer with off: 10: the card is up, the price less 10%", o4);
  const k4 = await waitFor(() => cardIn(inPlayer, "world.malusOfferCard"), 15000);
  const open4 = await inPage((old) => game.messages.contents.filter((m) => !old.includes(m.id) && m.type === "item" && !(m.whisper ?? []).length && m.system?.itemData?.flags?.world?.malusOffer).map((m) => m.id), oldCards);
  check(!open4.length, "4. no offered card went out to everyone", open4);
  check(!!k4?.buttons, "4. the card reached the player's window", k4);
  check(!!k4?.buttons && !k4.buttons.some((b) => /haggle|avail/i.test(b)), "4. without Haggle or Roll Availability buttons", k4?.buttons);
  check(!!k4?.buttons?.some((b) => /pay/i.test(b)), "4. with the system's Pay button", k4?.buttons);
  const g4 = await cardIn(inPage, "world.malusOfferCard");
  check(!!g4 && !(g4.buttons ?? []).some((b) => /haggle|avail/i.test(b)), "4. nor in this GM login's window (an offered card)", g4?.buttons);
  if (!k4?.id) throw new Error("no offered card in the player's window, so nothing to press");
  const before4 = await sheet(C.id, ITEM);
  const dd4 = await digestNow();
  info(`4. Pay: ${await press(k4.id, "pay")}`);
  const after4 = await waitFor(async () => { const s = await sheet(C.id, ITEM); return s.n > before4.n ? s : null; }, 20000) ?? await sheet(C.id, ITEM);
  check(after4.n === before4.n + 1 && before4.bp - after4.bp === price, `4. Pay took ${E.coinText(price)} and added the ${ITEM} to the copy`, { before: before4, after: after4, price });
  const sel = await inPlayer(() => canvas.tokens.controlled.map((t) => t.actor?.name));
  info(`4. the player's selected token at Pay: ${j(sel)}`);
  const l4 = await newDigest(dd4, new RegExp(`${FIRST} paid .* \\(their own Pay`));
  check(!!l4, "4. the DM's digest says so", l4);
  const seen = new Set([k4.id]);
  const nextCard = () => waitFor(async () => { const k = await cardIn(inPlayer, "world.malusOfferCard"); return k && !seen.has(k.id) ? k : null; }, 15000);
  // the same item again, now that the sheet holds one: does the system's Pay make a new item (the paid line watches for one)?
  const o4r = await shop({ op: "offer", to: C.name, items: [{ item: ITEM }] });
  const k4r = await nextCard();
  if (k4r) seen.add(k4r.id);
  const b4r = await sheet(C.id, ITEM);
  const dd4r = await digestNow();
  info(`4. again (the sheet holds one): ${o4r.split("\n")[0]}; Pay: ${k4r ? await press(k4r.id, "pay") : "no card"}`);
  const a4r = await waitFor(async () => { const s = await sheet(C.id, ITEM); return s.n > b4r.n ? s : null; }, 20000) ?? await sheet(C.id, ITEM);
  const rows = await inPage(({ id, name }) => game.actors.get(id).items.filter((i) => i.name === name).map((i) => i.system?.quantity?.value ?? 1), { id: C.id, name: ITEM });
  info(`4. again: the sheet's ${ITEM} rows after Pay: ${j(rows)} (one row a buy = a new item; one row of 2 = a stack)`);
  check(a4r.n === b4r.n + 1 && b4r.bp - a4r.bp === pick.scarce.bp, `4. again: Pay took ${E.coinText(pick.scarce.bp)} and added a second ${ITEM}`, { before: b4r, after: a4r });
  const l4r = await newDigest(dd4r, new RegExp(`${FIRST} paid .*${ITEM.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}.* \\(their own Pay`));
  check(!!l4r, "4. again: the DM's digest says so (the paid line sees a buy of a thing the sheet holds)", l4r);
  // a bundle of more than one on one card (two of the listed bundle)
  if (pick.bundle) {
    const B = pick.bundle;
    const o4q = await shop({ op: "offer", to: C.name, items: [{ item: B.name, qty: 2 }] });
    const k4q = await nextCard();
    if (k4q) seen.add(k4q.id);
    const b4q = await sheet(C.id, B.name);
    const dd4q = await digestNow();
    info(`4. a bundle: ${o4q.split("\n")[0]}; Pay: ${k4q ? await press(k4q.id, "pay") : "no card"}`);
    const a4q = await waitFor(async () => { const s = await sheet(C.id, B.name); return s.n > b4q.n ? s : null; }, 20000) ?? await sheet(C.id, B.name);
    info(`4. a bundle: ${B.name} on the sheet went from ${b4q.n} to ${a4q.n}; coin from ${b4q.bp} to ${a4q.bp} bp`);
    check(a4q.n - b4q.n === B.qty * 2 && b4q.bp - a4q.bp === B.bp * 2, `4. a bundle: Pay took ${E.coinText(B.bp * 2)} for ${B.qty * 2} ${B.name}`, { before: b4q, after: a4q, listed: B });
    const l4q = await newDigest(dd4q, new RegExp(`${FIRST} paid .* \\(their own Pay`));
    check(!!l4q, "4. a bundle: the DM's digest says so", l4q);
  } else info("4. no Core bundle (quantity above 1) between 1 penny and 1 GC to buy");
  if (pick.dear && pick.dear.bp > after4.bp) {
    const o4b = await shop({ op: "offer", to: C.name, items: [{ item: pick.dear.name }] });
    const k4b = await nextCard();
    const b4b = await sheet(C.id, pick.dear.name);
    info(`4. too dear (${pick.dear.name}): ${o4b.split("\n")[0]}; Pay: ${k4b ? await press(k4b.id, "pay") : "no card"}`);
    await sleep(5000);
    const a4b = await sheet(C.id, pick.dear.name);
    check(a4b.bp === b4b.bp && a4b.n === b4b.n, "4. a copy too poor to pay keeps its coin and gets no item", { before: b4b, after: a4b });
    info(`4. the system's answer: ${(await inPlayer(() => [...game.messages.contents].slice(-2).map((m) => (m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160)).join(" | ")))}`);
  }

  // ---------- 5. bill ----------
  const b5 = await sheet(C.id);
  const dd5 = await digestNow();
  const r5 = await shop({ op: "bill", to: C.name, amount: "3ss", for: `a room for the ${TAG}` });
  check(/^Pay card for 3\/-/.test(r5), "5. bill: the system's pay card", r5);
  const k5 = await waitFor(() => inPlayer(() => {
    const m = [...game.messages.contents].reverse().find((x) => x.type === "pay" || x.flags?.world?.malusBill);
    return m ? { id: m.id, ours: !!m.flags?.world?.malusBill, type: m.type } : null;
  }), 15000);
  check(!!k5, "5. the pay card reached the player's window", k5);
  if (k5 && !k5.ours) info("5. the pay card carries no malusBill flag (createPayMessage drops it): the Pay guard can't see a bill; the Paid by card still settles it");
  info(`5. Pay: ${k5 ? await press(k5.id, "pay") : "no card"}`);
  const a5 = await waitFor(async () => { const s = await sheet(C.id); return s.bp !== b5.bp ? s : null; }, 20000) ?? await sheet(C.id);
  check(b5.bp - a5.bp === 36, "5. paid: 3/- left the copy's purse", { before: b5.bp, after: a5.bp });
  const l5 = await newDigest(dd5, new RegExp(`Bill: ${FIRST} paid 3/-`));
  check(!!l5, "5. the DM's digest says the bill was paid", l5);

  // ---------- 7. buyer and sale ----------
  await force(10);
  const r7 = await shop({ op: "buyer", item: ITEM, size: "town", asking: "half", place: PLACE });
  check(/A buyer is found|A buyer for .*found/.test(r7), "7. buyer: the roll (forced 10), a buyer found", r7);
  await force();
  const b7 = await sheet(C.id, ITEM);
  const s7 = await shop({ op: "sale", from: C.name, item: ITEM, price: "12/-" });
  check(/Sell card: .* for 12\/-/.test(s7), "7. sale: the Sell card to the seller's window", s7);
  const sale = await waitFor(() => inPlayer(() => {
    const m = [...game.messages.contents].reverse().find((x) => x.flags?.["malus-narrator"]?.saleCard);
    const b = m && document.querySelector(`[data-message-id="${m.id}"] button[data-malus-sale]`);
    return m ? { id: m.id, button: !!b, disabled: !!b?.disabled, f: m.flags["malus-narrator"].saleCard } : null;
  }), 15000);
  check(!!sale?.button && !sale.disabled, "7. the Sell button is there in the player's window", sale);
  const gm7 = sale ? await inPage(async (f) => String(await MalusShop.pressSell(game.actors.get(f.actor), f.id)), sale.f) : "no card";
  check(/^refused/.test(gm7), "7. this GM login cannot press it for the player", gm7);
  const dd7 = await digestNow();
  info(`7. Sell: ${sale ? await inPlayer((id) => { const b = document.querySelector(`[data-message-id="${id}"] button[data-malus-sale]`); if (!b) return "no button"; b.click(); return "clicked"; }, sale.id) : "no card"}`);
  const a7 = await waitFor(async () => { const s = await sheet(C.id, ITEM); return s.n < b7.n ? s : null; }, 20000) ?? await sheet(C.id, ITEM);
  check(a7.n === b7.n - 1 && a7.bp - b7.bp === 144, "7. pressed: the item is gone and 12/- is in", { before: b7, after: a7 });
  const l7 = await newDigest(dd7, new RegExp(`${FIRST} sold .* for 12/- \\(their own Sell`));
  check(!!l7, "7. the DM's digest says so", l7);

  // ---------- 8. a haggle's outcome ----------
  const r8 = await shop({ op: "haggle", pc: C.name, sl: 3, vs: 1 });
  check(/wins by 2.*(10%|20%)/.test(r8), "8. a haggle won by 2 SL names 10% (20% with Dealmaker)", r8);
  info("8. the Opposed Test line itself (\"> Test for ...: Haggle, against ...\") is read by tests by code Build 2 (#90); until then the DM gives both SLs");

  // ---------- 9. downtime Income names the coin line ----------
  const r9 = await helper({ action: "downtime", op: "income", pc: C.name });
  check(/> Do: coin /.test(r9), "9. downtime income names the \"> Do: coin\" line", r9.slice(-300));
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 600));
} finally {
  await inPage(() => { if (globalThis.MalusShop) MalusShop.S.forced = []; return true; }).catch(() => null);
  await closePlayer();
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 10. nothing reached the campaign's PCs ----------
const after = await purses();
check(j(after) === j(before), "10. the campaign PCs' purses and items are as they were", { before, after });
info("10. the Sandbox check macro: node dm-kit/build-test/sandbox/test-check.mjs (its shop and coin lines)");
finish();
