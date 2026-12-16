// Looted gear condition and a foe's purse (issue #102, brief project-files/briefs/loot-condition.md, "How to check it
// worked", the PC step's checks 1 to 12): the real test in Foundry. Check 12's "Sandbox check" macro is
// ../sandbox/test-check.mjs, run beside it.
// Run from the clone's top folder with no player in the game, after a world backup, after the push is in, the deploy
// (the DM Helper macro and dm-helper/loot-rows.json), every GM window reloaded (reload-gm.mjs --if-stale) and the bridge
// restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: adventures.py serves an adventure's module now):
//   node dm-kit/build-test/loot/test-loot.mjs           all checks, then the sandbox reset
//   node dm-kit/build-test/loot/test-loot.mjs --keep    the same, without the reset at the end
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge,
// and the sandbox copy's player login without a password (it logs that player in from a brand-new headless Edge, as
// ../shopping/ does; the "player's window", for check 9).
// What it does, in the sandbox only, with no DM turn: the set-up of ../fight-engine without a fight (the hub, one
// player's sandbox copy, a "Test Bandit" beside it), then bodies cast hidden on the hub ("Zz Loot ..."; Core stat
// blocks, unlinked tokens, so no world actor changes), each brought to 0 Wounds, and the DM Helper's loot action on
// them with set dice (MalusLoot.S.forced, in this login, where the macro runs). The player's window takes a piece and
// the coin from the Bandit's pile. The world's actors outside the sandbox are compared at the end.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. GENERIC: it knows no adventure and no campaign.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, install, FOE } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.join(HERE, "..", "..");
const E = await import(pathToFileURL(path.join(KIT, "voice", "foundry-module", "malus-narrator", "loot-engine.js")).href);
const ROWS = JSON.parse(fs.readFileSync(path.join(KIT, "foundry", "loot-rows.json"), "utf8"));
const BUILD = E.BUILD;
const KEEP = process.argv.includes("--keep");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9342;
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const ORC = "Zz Loot Orc", BARE = "Zz Loot Bare", CHAOS = "Zz Loot Chaos", BOOK = "Zz Loot Book", BRASS = "Zz Loot Brass",
  SILVER = "Zz Loot Silver", RICH = "Zz Loot Moneyed", NOCOIN = "Zz Loot Nocoin", LIVING = "Zz Loot Living", HIRED = "Zz Loot Hireling";
const reEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------- in the Claude login ----------
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, 120000)
  .catch((e) => `failed: ${e?.message ?? e}`);
// the loot action with set dice; what it said, the dice it left unused and the chat cards made meanwhile
const loot = (args, forced = []) => inPage(async ({ args, forced }) => {
  MalusLoot.S.forced = [...forced];
  const n0 = game.messages.size;
  try {
    const said = String(await game.macros.getName("DM Helper").execute({ args: { ...args, action: "loot", space: "sandbox" } }));
    return { said, left: MalusLoot.S.forced.length, chat: game.messages.size - n0 };
  } finally { MalusLoot.S.forced = []; }
}, { args, forced }, 120000).catch((e) => ({ said: `failed: ${e?.message ?? e}`, left: -1, chat: 0 }));
// a token on the hub by name: its gear as loot reads it, its flags, its coin
const body = (name) => inPage((name) => {
  const hub = window.__ft.hub(), t = hub.tokens.find((x) => x.name === name);
  if (!t) return null;
  const a = t.actor;
  const gear = [...a.items].filter((i) => ["weapon", "armour"].includes(i.type)).map((i) => {
    const p = MalusLoot.pieceOf(i);
    return { id: i.id, name: i.name, type: i.type, written: MalusLoot.engine.writtenWhy(p), dmg: p.dmg, damage: p.damage, ap: p.ap, apDamage: p.apDamage,
      flaws: (i.system?.flaws?.value ?? []).map((f) => String(f?.name ?? f)), loot: i.flags?.world?.malusLoot ?? null,
      shows: Object.keys(i.system?.properties?.flaws ?? i.properties?.flaws ?? {}) };
  });
  const bp = [...a.items].filter((i) => i.type === "money").reduce((s, i) => s + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0);
  return { id: t.id, actorId: t.actorId, link: !!t.actorLink, wounds: a.system?.status?.wounds?.value, gear, bp, flag: a.flags?.world?.malusLoot ?? null,
    pile: !!game.itempiles?.API?.isValidItemPile?.(t), status: a.system?.details?.status ?? null, species: a.system?.details?.species?.value ?? null,
    traits: [...a.items].filter((i) => i.type === "trait").map((i) => i.name) };
}, name);
// a body cast hidden on the hub from an owned stat block (unlinked), given Core pieces, a Status, coin; at 0 Wounds
const castBody = (o) => inPage(async (o) => {
  const ft = window.__ft, hub = ft.hub();
  let t = hub.tokens.find((x) => x.name === o.as);
  const said = t ? "" : String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", space: "sandbox", place: hub.name,
    who: [{ name: o.from, as: o.as, at: "centre", hidden: true, side: "hostile" }] } }));
  for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === o.as)); i++) await ft.sleep(250);
  if (!t) return { error: `the Scene Maker put no "${o.as}" on ${hub.name}: ${said}` };
  if (t.actorLink) return { error: `${o.as} is a linked token: its sheet is a world actor's, so the test stops here` };
  const a = t.actor;
  const core = game.packs.filter((p) => p.documentName === "Item" && p.metadata?.packageName === "wfrp4e-core");
  const made = [];
  for (const want of o.pieces ?? []) {
    const names = [].concat(want.name);
    let doc = null;
    for (const p of core) {
      const idx = await p.getIndex();
      const e = names.map((n) => [...idx].find((x) => x.name === n && ["weapon", "armour"].includes(x.type))).find(Boolean);
      if (e) { doc = await p.getDocument(e._id); break; }
    }
    if (!doc) return { error: `no Core weapon or armour called ${names.join(" or ")}` };
    const obj = doc.toObject();
    delete obj._id;
    if (want.fine) obj.system.qualities = { ...(obj.system.qualities ?? {}), value: [...(obj.system.qualities?.value ?? []), { name: "fine", value: 1 }] };
    if (want.hurt) obj.system.damageToItem = { ...(obj.system.damageToItem ?? {}), value: want.hurt };
    const [it] = await a.createEmbeddedDocuments("Item", [obj]);
    made.push({ id: it.id, name: it.name, type: it.type });
  }
  const upd = { "system.status.wounds.value": o.alive ? Math.max(1, Number(a.system?.status?.wounds?.max ?? 5)) : 0 };
  if (o.status) upd["system.details.status.value"] = o.status;
  await a.update(upd);
  if (o.flag) await a.setFlag("world", "adventure", o.flag);
  // the Core Human carries 1 GC 1/1 of its own (run 3): a body starts with none, so a purse is what the test puts or rolls
  const coins = a.items.filter((i) => i.type === "money").map((i) => ({ _id: i.id, "system.quantity.value": 0 }));
  if (coins.length) await a.updateEmbeddedDocuments("Item", coins);
  if (o.coinBp) await MalusLoot.putCoin(a, { gc: 0, ss: 0, bp: o.coinBp });
  return { id: t.id, made, status: a.system?.details?.status ?? null, read: MalusLoot.engine.statusFrom(a.system?.details?.status) };
}, o, 120000).catch((e) => ({ error: String(e?.message ?? e) }));
// the dice for a body's pieces in the order loot meets them: a piece named in `by` gets its own, any other rolled one `rest`
const diceFor = (b, by = {}, rest = [20]) => b.gear.filter((g) => !g.written && !g.loot).flatMap((g) => by[g.id] ?? by[g.name] ?? rest);
// the row an answer names: "(<label>: <why>)" after a search, "row <label> (<why>)" after a check
const rowOf = (said) => Object.entries(ROWS.rows).find(([, r]) => new RegExp(`\\(${reEsc(r.label)}: |\\brow ${reEsc(r.label)} \\(`).test(said))?.[0] ?? null;
// the world's actors outside the sandbox, as they are: compared at the end (check 12)
const campaignActors = () => inPage(() => game.actors.filter((a) => !a.getFlag("world", "sandbox") && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "tutorialNPC"))
  .map((a) => ({ id: a.id, name: a.name, items: a.items.size, flag: !!a.flags?.world?.malusLoot, looted: a.items.filter((i) => i.flags?.world?.malusLoot).length,
    coin: a.items.filter((i) => i.type === "money").map((i) => `${i.system?.coinValue?.value}x${i.system?.quantity?.value}`).join(",") })));

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
await helper({ action: "loot" });             // the DM Helper loads loot.js on its first call
let here = await ev("globalThis.MalusLoot?.BUILD ?? null");
if (here !== BUILD) {
  info(`this login runs loot build ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await helper({ action: "loot" });
  here = await ev("globalThis.MalusLoot?.BUILD ?? null");
}
await inPage(install);
check(here === BUILD, `0. this login runs loot ${BUILD}`, here);
if (here !== BUILD) finish();
const before = await campaignActors();

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc;
info(`the copy: ${C.name}, played by ${C.player ?? "nobody"}; the NPC: ${setup.foe.name} on ${setup.hub}`);

// ---------- the player's window (check 9) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-loot-test-"));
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
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv(`!!globalThis.game?.ready && !!globalThis.canvas?.ready && !!globalThis.game?.itempiles?.API`, 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game with Item Piles running within 90 s");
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

try {
  // ---------- 1. the probe ----------
  const probe = await inPage(async () => {
    const core = game.packs.filter((p) => p.metadata?.packageName === "wfrp4e-core");
    const itemPack = core.filter((p) => p.documentName === "Item");
    const find = async (name, type) => { for (const p of itemPack) { const e = [...(await p.getIndex())].find((x) => x.name === name && x.type === type); if (e) return (await p.getDocument(e._id)).toObject(); } return null; };
    const hw = await find("Hand Weapon", "weapon"), jack = await find("Leather Jack", "armour");
    const model = hw ? new Item.implementation(hw) : null;
    const dmgFns = model ? [...new Set([...Object.getOwnPropertyNames(Object.getPrototypeOf(model.system)), ...Object.getOwnPropertyNames(Object.getPrototypeOf(model))])].filter((k) => /damage|hack|break/i.test(k)) : [];
    const bestiary = [];
    for (const p of core.filter((p) => p.documentName === "Actor")) {
      for (const a of await p.getDocuments()) {
        const items = a.items.contents;
        bestiary.push({ name: a.name, type: a.type, species: a.system?.details?.species?.value ?? "", status: JSON.stringify(a.system?.details?.status ?? null),
          gear: items.filter((i) => ["weapon", "armour"].includes(i.type)).map((i) => i.name), weaponTrait: items.some((i) => i.type === "trait" && /^weapon\b/i.test(i.name)),
          bestial: items.some((i) => i.type === "trait" && /^bestial\b/i.test(i.name)),
          money: items.filter((i) => i.type === "money").length });
      }
    }
    const adv = game.actors.filter((a) => a.getFlag("world", "adventure")).map((a) => ({ id: a.id, name: a.name, adventure: a.getFlag("world", "adventure"), linked: !!a.prototypeToken?.actorLink }));
    const fromModules = game.actors.map((a) => String(a._stats?.compendiumSource ?? a.flags?.core?.sourceId ?? "")).map((s) => /^Compendium\.([^.]+)\./.exec(s)?.[1]).filter(Boolean)
      .reduce((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {});
    const worldMoney = game.items.filter((i) => i.type === "money").map((i) => `${i.name} (${i.system?.coinValue?.value})`);
    const packMoney = [];
    for (const p of itemPack) for (const e of await p.getIndex({ fields: ["system.coinValue"] })) if (e.type === "money") packMoney.push(`${e.name} (${e.system?.coinValue?.value ?? e.system?.coinValue})`);
    const IP = game.itempiles?.API;
    return { hw: hw ? { damageToItem: hw.system?.damageToItem ?? "MISSING", damage: hw.system?.damage, qualities: hw.system?.qualities, flaws: hw.system?.flaws } : null,
      jack: jack ? { AP: jack.system?.AP ?? "MISSING", APdamage: jack.system?.APdamage ?? "MISSING" } : null,
      itemFlaws: Object.keys(game.wfrp4e?.config?.itemFlaws ?? {}), itemQualities: Object.keys(game.wfrp4e?.config?.itemQualities ?? {}),
      dmgFns, bestiary, adv, fromModules, worldMoney, packMoney,
      piles: { turn: typeof IP?.turnTokensIntoItemPiles, valid: typeof IP?.isValidItemPile, transfer: typeof IP?.transferItems, coin: typeof IP?.transferAllCurrencies, render: typeof IP?.renderItemPileInterface } };
  }, null, 240000);
  info(`1. a Core Hand Weapon: ${j(probe.hw)}`);
  info(`1. a Core Leather Jack: ${j(probe.jack)}`);
  info(`1. the item model's damage functions (what the system writes for Hack and a deflected Critical is a real fight's; the watch list): ${probe.dmgFns.join(", ") || "none found"}`);
  check(probe.hw && typeof probe.hw.damageToItem === "object" && "value" in probe.hw.damageToItem, "1. a weapon keeps its damage points at system.damageToItem.value", probe.hw?.damageToItem);
  check(probe.jack && typeof probe.jack.AP === "object" && "body" in probe.jack.AP && typeof probe.jack.APdamage === "object" && "body" in probe.jack.APdamage,
    "1. armour keeps AP and lost AP by location at system.AP and system.APdamage", probe.jack);
  check(Array.isArray(probe.hw?.flaws?.value) && Array.isArray(probe.hw?.qualities?.value), "1. an item's Qualities and Flaws are lists at system.qualities.value and system.flaws.value", probe.hw);
  check(["shoddy", "unreliable", "ugly", "bulky"].every((k) => probe.itemFlaws.includes(k)), "1. the system knows the four Item Flaws by our keys", probe.itemFlaws);
  check(["durable", "fine", "lightweight", "practical"].every((k) => probe.itemQualities.includes(k)), "1. the system knows the four Item Qualities by our keys", probe.itemQualities);
  const pick = (re) => probe.bestiary.filter((b) => re.test(b.name)).slice(0, 4);
  info(`1. Core bestiary: ${probe.bestiary.length} actors; e.g. ${j([...pick(/^(orc|goblin|human|bandit|zombie|skeleton)$/i)])}`);
  const statusLike = probe.bestiary.filter((b) => /brass|silver|gold/i.test(b.status)).slice(0, 3).map((b) => `${b.name}: ${b.status}`);
  info(`1. Status on Core sheets: ${statusLike.join("; ") || "no Core actor has one"}`);
  info(`1. actors with the loader's mark: ${j(probe.adv.slice(0, 5))} (${probe.adv.length}); actors by compendium module: ${j(probe.fromModules)}`);
  info(`1. money items, world: ${probe.worldMoney.join(", ") || "none"}; the system's: ${probe.packMoney.join(", ") || "none"}`);
  check([240, 12, 1].every((v) => probe.packMoney.some((m) => m.endsWith(`(${v})`)) || probe.worldMoney.some((m) => m.endsWith(`(${v})`))),
    "1. a money item for each of 240, 12 and 1 pennies is there to put coin on a body", [probe.worldMoney, probe.packMoney]);
  check(Object.values(probe.piles).every((t) => t === "function"), "1. Item Piles answers: turnTokensIntoItemPiles, isValidItemPile, transferItems, transferAllCurrencies, renderItemPileInterface", probe.piles);
  const armed = (b) => !b.gear.length && b.weaponTrait && !b.bestial;
  const bareFrom = (probe.bestiary.find((b) => /^orc$/i.test(b.name) && armed(b))
    ?? probe.bestiary.find((b) => armed(b) && /goblin|orc|gor|skaven|clanrat|zombie|skeleton/i.test(b.name))
    ?? probe.bestiary.find(armed))?.name ?? null;
  const beastFrom = (probe.bestiary.find((b) => /^(bear|wolf)$/i.test(b.name) && b.bestial && !b.gear.length) ?? probe.bestiary.find((b) => b.bestial && !b.gear.length))?.name ?? null;
  info(`1. a Core sheet with a Weapon trait and no weapon item: ${bareFrom ?? "none"}; a beast (Bestial): ${beastFrom ?? "none"}`);

  // ---------- 2. a fallen greenskin: three pieces, sound, one Flaw, two Flaws; unseen ----------
  const o1 = await castBody({ from: "Orc", as: ORC, pieces: [{ name: "Hand Weapon" }, { name: "Dagger" }, { name: "Leather Jack" }] });
  if (o1.error) throw new Error(`2. ${o1.error}`);
  const [HW, DG, LJ] = o1.made;
  const chk1 = await loot({ from: ORC, check: true });
  info(`2. check: ${chk1.said}`);
  const r1 = rowOf(chk1.said), R1 = ROWS.rows[r1 ?? "greenskin"];
  check(r1 === "greenskin", "2. an Orc's gear is on the greenskins row, from its sheet", chk1.said);
  const t1 = ROWS.flaws[R1.rusty ? "rusty" : "most"];
  const onFlaw = (k) => { const i = t1.findIndex(([n]) => n === k); return i < 0 ? null : t1[i][1]; };   // the top of a Flaw's band
  const b1 = await body(ORC);
  const purse1 = /would roll/.test(chk1.said) ? [5] : [];
  const f1 = [...diceFor(b1, { [HW.id]: [R1.sound], [DG.id]: [R1.one, onFlaw("shoddy")], [LJ.id]: [100, onFlaw("unreliable"), onFlaw("unreliable"), onFlaw("ugly")] }, [1]), ...purse1];
  const l1 = await loot({ from: ORC }, f1);
  info(`2. ${l1.said}`);
  const a1 = await body(ORC);
  const g = (b, id) => b.gear.find((x) => x.id === id) ?? {};
  check(l1.left === 0, "2. every set die was used (one d100 a piece, one a Flaw, the repeat rolled again)", { left: l1.left, dice: f1 });
  check(new RegExp(`^${reEsc(ORC)} \\(${reEsc(R1.label)}: `).test(l1.said), "2. the answer names the row and why", l1.said);
  check(!g(a1, HW.id).flaws.length && new RegExp(`${HW.name}, sound \\(rolled ${R1.sound}\\)`).test(l1.said), `2. ${HW.name} at ${R1.sound}: sound`, g(a1, HW.id));
  check(j(g(a1, DG.id).flaws) === j(["shoddy"]) && g(a1, DG.id).loot?.flaws?.[0] === "shoddy", `2. ${DG.name} at ${R1.one}: one Flaw, Shoddy, on the item`, g(a1, DG.id));
  check(j(g(a1, LJ.id).flaws) === j(["unreliable", "ugly"]), `2. ${LJ.name} at 00: two Flaws, never the same one twice (Unreliable, Ugly)`, g(a1, LJ.id));
  check(["shoddy"].every((k) => g(a1, DG.id).shows.includes(k)) && ["unreliable", "ugly"].every((k) => g(a1, LJ.id).shows.includes(k)),
    "2. the sheet shows them: the system's own properties list the Flaws", [g(a1, DG.id).shows, g(a1, LJ.id).shows]);
  check(l1.chat === 0, "2. unseen: no chat card for any of it", l1.chat);
  check(a1.pile, "2. the body is an Item Piles pile now", a1);
  check(/No purse: greenskins carry none|on the sheet, as written/.test(l1.said) && !purse1.length, "2. a greenskin carries no purse, Status or not (money answer 1)", [l1.said, a1.status]);

  // ---------- 3. a second loot: the same answer, no dice ----------
  const l1b = await loot({ from: ORC });
  const a1b = await body(ORC);
  info(`3. ${l1b.said}`);
  check(/searched before: as found then/.test(l1b.said), "3. the second call says the body was searched before", l1b.said);
  check(j(a1b.gear.map((x) => [x.id, x.loot?.at, x.loot?.rolls])) === j(a1.gear.map((x) => [x.id, x.loot?.at, x.loot?.rolls])) && a1b.bp === a1.bp,
    "3. nothing rolled again: each piece's record and the coin are as they were", [a1.gear.map((x) => x.loot?.rolls), a1b.gear.map((x) => x.loot?.rolls)]);
  check(a1b.gear.every((x, i) => j(x.flaws) === j(a1.gear[i]?.flaws)), "3. the Flaws are as the first search left them", a1b.gear.map((x) => x.flaws));

  // ---------- 4. a body with only a Weapon trait; carried: ----------
  if (!bareFrom) fail("4. a Core sheet with a Weapon trait and no weapon item to test with", probe.bestiary.slice(0, 10).map((b) => b.name));
  else {
    const o4 = await castBody({ from: bareFrom, as: BARE, pieces: [] });
    if (o4.error) fail(`4. ${o4.error}`);
    else {
      const bad = await loot({ from: BARE, carried: ["Zz Made Up Blade"] });
      const s4a = await body(BARE);
      check(/refused, .*Nothing changed/.test(bad.said) && !s4a.flag && !s4a.gear.length, "4. carried: a made-up name is refused, nothing changed", bad.said);
      const l4 = await loot({ from: BARE, pile: false, coin: false });
      info(`4. ${l4.said}`);
      check(/Not rolled: the Weapon trait and no weapon item/.test(l4.said) && l4.left === 0, "4. the Weapon trait alone: nothing rolled, the answer says to name what it carried", l4.said);
      const s4b = await body(BARE);
      const R4 = ROWS.rows[rowOf(l4.said) ?? "ordinary"];
      const l4b = await loot({ from: BARE, pile: false, carried: ["Spear"], damage: { Spear: 1 } }, [R4.sound]);
      info(`4. ${l4b.said}`);
      const s4c = await body(BARE);
      const spear = s4c.gear.find((x) => x.name === "Spear");
      check(!!spear && spear.loot?.rolls?.[0] === R4.sound && !spear.flaws.length && l4b.left === 0, "4. carried: [\"Spear\"] puts a real Spear on the body and rolls it (sound)", spear ?? s4c.gear);
      check(spear?.damage === 1 && /1 Damage lost in the fight/.test(l4b.said), "5. damage: on a piece carried: names, in the same call", [spear, l4b.said]);
      check(s4b.flag?.purse && s4c.flag?.purse === s4b.flag.purse, "4. the purse was settled once (coin: false) and not again", [s4b.flag?.purse, s4c.flag?.purse]);
    }
  }

  // ---------- 4b. a beast (the Bestial trait): carried nothing ----------
  if (!beastFrom) info("4. no Core beast with the Bestial trait and no gear to test with");
  else {
    const o4b = await castBody({ from: beastFrom, as: "Zz Loot Beast", pieces: [] });
    if (o4b.error) fail(`4. ${o4b.error}`);
    else {
      const lb = await loot({ from: "Zz Loot Beast", pile: false });
      info(`4. ${lb.said}`);
      check(/carried nothing: claws and teeth are the creature/.test(lb.said) && !/Not rolled/.test(lb.said) && lb.left === 0, `4. a ${beastFrom} (Bestial) carried nothing, no carried: asked for`, lb.said);
      check(/No purse/.test(lb.said), `4. a ${beastFrom} carries no purse`, lb.said);
    }
  }

  // ---------- 5, 6, 7b. damage before and by damage:; owner chaos, god nurgle; a piece with a Quality ----------
  const o5 = await castBody({ from: "Orc", as: CHAOS, pieces: [{ name: "Hand Weapon", hurt: 1 }, { name: "Dagger", hurt: 1 }, { name: "Leather Jack" },
    { name: ["Shield", "Buckler", "Mail Coif", "Leather Skullcap"], fine: true }] });
  if (o5.error) fail(`5. ${o5.error}`);
  else {
    const [hw, dg, lj, fine] = o5.made;
    const b5 = await body(CHAOS);
    info(`5. before: ${j(b5.gear.map((x) => [x.name, x.damage, x.dmg, x.apDamage, x.written]))}`);
    check(g(b5, hw.id).damage === 1 && g(b5, dg.id).damage === 1, "5. the damage a fight gave before the fall is on the weapons (system.damageToItem.value 1)", b5.gear);
    check(/Fine/.test(g(b5, fine.id).written), `7. ${fine.name} with Fine on the sheet is listed as written`, g(b5, fine.id));
    const RC = ROWS.rows.chaos, TR = ROWS.flaws.rusty;
    const top = (k) => TR.find(([n]) => n === k)[1];
    const dice5 = diceFor(b5, { [hw.id]: [RC.sound], [dg.id]: [RC.one, 95], [lj.id]: [RC.one + 1, top("unreliable"), top("shoddy")] }, [1]);
    const l5 = await loot({ from: CHAOS, owner: "chaos", god: "nurgle", coin: false, pile: false,
      damage: { "Hand Weapon": 1, "Dagger": 1, "Leather Jack": { body: 1 } } }, dice5);
    info(`5. ${l5.said}`);
    const a5 = await body(CHAOS);
    const DG5 = g(a5, dg.id);
    check(l5.left === 0, "6. every set die was used", { left: l5.left, dice: dice5 });
    check(/\(Chaos followers: owner: on the call\)/.test(l5.said), "6. owner: chaos picks the Chaos followers' row", l5.said);
    check(j(DG5.flaws) === j(["ugly"]) && /rusted, rotten/.test(l5.said), "6. a 95 on the Chaos row's Flaw table is Ugly (no Bulky there), in Nurgle's words", [DG5.flaws, l5.said]);
    check(!/Bulky/.test(l5.said) && !a5.gear.some((x) => x.flaws.includes("bulky")), "6. no Bulky on a rusty row", a5.gear.map((x) => x.flaws));
    check(j(g(a5, lj.id).flaws) === j(["unreliable", "shoddy"]), "6. two Flaws on the Leather Jack from the rusty table", g(a5, lj.id));
    check(g(a5, hw.id).damage === 2 && new RegExp(`${reEsc(hw.name)}, sound \\(rolled ${RC.sound}\\); 2 Damage lost in the fight`).test(l5.said),
      "5. damage: adds to what the fight gave (Hand Weapon 1 + 1 = 2) and the answer says so", [g(a5, hw.id), l5.said]);
    const x = DG5.dmg;
    check(DG5.damage === 2 && (x === 2 ? /it counts as an Improvised Weapon/.test(l5.said) : x < 2 ? /useless/.test(l5.said) : /2 Damage lost/.test(l5.said)),
      `5. the Dagger (Damage +${x}) at 2 damage is named by Core p. 296 (+0 left: an Improvised Weapon)`, [DG5, l5.said]);
    check(Number(g(a5, lj.id).apDamage?.body) === 1 && /1 AP lost at the body/.test(l5.said), "5. damage: on armour by location: 1 AP lost at the body", g(a5, lj.id));
    check(!g(a5, fine.id).loot?.rolls && /as written \(Fine on the sheet\)/.test(l5.said), `7. ${fine.name} with a Quality: as written, no dice`, [g(a5, fine.id), l5.said]);

    // ---------- 8. tainted: ----------
    const l8 = await loot({ from: CHAOS, tainted: ["Dagger"] });
    info(`8. ${l8.said}`);
    const a8 = await body(CHAOS);
    check(/Tainted by your word: Dagger/.test(l8.said) && g(a8, dg.id).loot?.tainted === true, "8. tainted: flags the Dagger and the answer reminds of the Minor exposure", [g(a8, dg.id).loot, l8.said]);
    check(l8.chat === 0 && g(a8, dg.id).name === DG5.name, "8. nothing a player can see: no chat card, the name as it was", l8.chat);
  }

  // ---------- 7a. a book adventure's sheet: as written, no dice, no purse ----------
  {
    const real = probe.adv.find((a) => !a.linked) ?? probe.adv[0] ?? null;
    let o7;
    if (real) {
      o7 = await inPage(async ({ id, as }) => {
        const hub = window.__ft.hub(), A = game.actors.get(id);
        let t = hub.tokens.find((x) => x.name === as);
        if (!t) {
          const td = await A.getTokenDocument({ x: Math.round(hub.width / 2), y: Math.round(hub.height / 2) + 300, hidden: true, actorLink: false, name: as }, { parent: hub });
          [t] = await hub.createEmbeddedDocuments("Token", [td.toObject()]);
        }
        if (t.actorLink) return { error: "the token came out linked" };
        await t.actor.update({ "system.status.wounds.value": 0 });
        return { id: t.id };
      }, { id: real.id, as: BOOK });
      info(`7. the book's sheet: ${real.name} (${real.adventure}), an unlinked token`);
    } else {
      info("7. no actor in the world carries the loader's mark: the mark is put on a test body's own sheet instead");
      o7 = await castBody({ from: "Human", as: BOOK, pieces: [{ name: "Hand Weapon" }], flag: "pc-step-test", status: "Silver 2" });
    }
    if (o7.error) fail(`7. ${o7.error}`);
    else {
      const b7 = await body(BOOK);
      const l7 = await loot({ from: BOOK, pile: false });
      info(`7. ${l7.said}`);
      const a7 = await body(BOOK);
      check(/a book adventure's sheet/.test(l7.said) && l7.left === 0, "7. a book adventure's sheet: nothing rolled", l7.said);
      check(a7.gear.every((x) => !x.loot?.rolls && j(x.flaws) === j(b7.gear.find((y) => y.id === x.id)?.flaws)), "7. its pieces are as written, Flaws untouched", a7.gear);
      check(b7.bp > 0 ? a7.bp === b7.bp : /No purse: a book adventure's sheet/.test(l7.said), "7. no purse for a book's sheet (or its own coin kept)", [b7.bp, a7.bp, l7.said]);
    }
  }

  // ---------- 10. the purse ----------
  {
    const ob = await castBody({ from: "Human", as: BRASS, status: "Brass 2" });
    if (ob.error || !ob.read) fail("10. a Brass 2 body (the Status as 10.1.2 keeps it)", ob);
    else {
      const bb = await body(BRASS);
      info(`10. Brass 2 as kept: ${j(ob.status)}, read ${j(ob.read)}`);
      const lb = await loot({ from: BRASS, pile: false }, [...diceFor(bb), 13]);
      info(`10. ${lb.said}`);
      const ab = await body(BRASS);
      check(/\(Brass 2\)\./.test(lb.said) && ab.bp === bb.bp + 13 && lb.left === 0, "10. Brass 2 with no money: 2 x 2d10 pennies (set to 13) as money items", [bb.bp, ab.bp, lb.said]);
      const lb2 = await loot({ from: BRASS, pile: false });
      check((await body(BRASS)).bp === ab.bp && lb2.said.includes("13 brass pennies (Brass 2)"), "10. a second call rolls no purse again", lb2.said);
    }
    const os2 = await castBody({ from: "Human", as: SILVER, status: "Silver 3" });
    if (os2.error || !os2.read) fail("10. a Silver 3 body", os2);
    else {
      const bs = await body(SILVER);
      const ls = await loot({ from: SILVER, pile: false }, [...diceFor(bs), 17]);
      info(`10. ${ls.said}`);
      const as = await body(SILVER);
      check(/\(Silver 3\)\./.test(ls.said) && as.bp === bs.bp + 17 * 12 && ls.left === 0, "10. Silver 3: 3 x 1d10 shillings (set to 17)", [bs.bp, as.bp, ls.said]);
      check(/\(well kept: Status Silver 3\)/.test(ls.said), "10. a Silver person's gear is on the well kept row", ls.said);
    }
    const om = await castBody({ from: "Human", as: RICH, status: "Silver 1", coinBp: 5 });
    if (om.error) fail("10. a body with money on the sheet", om);
    else {
      const bm = await body(RICH);
      const lm = await loot({ from: RICH, pile: false }, diceFor(bm));
      info(`10. ${lm.said}`);
      check(/on the sheet, as written/.test(lm.said) && (await body(RICH)).bp === bm.bp && lm.left === 0, "10. money on the sheet is kept as it is, no dice", lm.said);
    }
    const on = await castBody({ from: "Human", as: NOCOIN, status: "Silver 2" });
    if (on.error) fail("10. a body for coin: false", on);
    else {
      const bn = await body(NOCOIN);
      const ln = await loot({ from: NOCOIN, pile: false, coin: false }, diceFor(bn));
      check(/No purse rolled \(coin: false\)/.test(ln.said) && (await body(NOCOIN)).bp === bn.bp && ln.left === 0, "10. coin: false: no purse", ln.said);
    }
  }

  // ---------- 12. refusals: a living foe, a PC, a hireling ----------
  {
    const ol = await castBody({ from: "Human", as: LIVING, alive: true });
    if (ol.error) fail("12. a living body", ol);
    else {
      const ll = await loot({ from: LIVING });
      check(/refused, still standing/.test(ll.said) && !(await body(LIVING)).flag, "12. a living token is refused, nothing changed", ll.said);
    }
    const lp = await loot({ from: C.token });
    check(/refused, a player's character/.test(lp.said), "12. a PC (the sandbox copy) is refused", lp.said);
    const hire = await inPage(async (as) => {
      const hub = window.__ft.hub();
      const j = game.journal.getName("DM Helper (Sandbox)");   // the sandbox's own records: the campaign's are not this space's
      const ids = new Set([...(j?.getFlag("world", "dmHelperLedger") ?? []).map((h) => h.actorId), ...[...(j?.pages ?? [])].flatMap((p) => (p.getFlag("world", "dmHelper")?.hirelings ?? []).map((h) => h.actorId))].filter(Boolean));
      const A = game.actors.find((a) => ids.has(a.id)) ?? game.actors.find((a) => String(a.folder?.name ?? "").toLowerCase() === "hirelings");
      if (!A) return { none: true };
      let t = hub.tokens.find((x) => x.name === as);
      if (!t) {
        const td = await A.getTokenDocument({ x: Math.round(hub.width / 2) + 300, y: Math.round(hub.height / 2), hidden: true, actorLink: false, name: as }, { parent: hub });
        [t] = await hub.createEmbeddedDocuments("Token", [td.toObject()]);
      }
      await t.actor.update({ "system.status.wounds.value": 0 });
      return { name: A.name, folder: A.folder?.name ?? null };
    }, HIRED).catch((e) => ({ error: String(e?.message ?? e) }));
    if (hire.none) info("12. no hireling in the world to test with (the mock test covers it: tools/test/loot.test.mjs)");
    else if (hire.error) fail("12. a hireling's token", hire.error);
    else {
      const lh = await loot({ from: HIRED });
      check(/refused, a hireling/.test(lh.said), `12. a hireling (${hire.name}) is refused`, lh.said);
    }
  }

  // ---------- 9. the Bandit's pile, opened from the player's window: a Shoddy Spear and the coin ----------
  {
    await inPage(async (name) => { const t = window.__ft.hub().tokens.find((x) => x.name === name); await t.actor.update({ "system.status.wounds.value": 0 }); }, FOE);
    const chk9 = await loot({ from: FOE, check: true, carried: ["Spear"] });
    const R9 = ROWS.rows[rowOf(chk9.said) ?? "ordinary"], T9 = ROWS.flaws[R9.rusty ? "rusty" : "most"];
    const b9 = await body(FOE);
    const shoddy = T9.find(([n]) => n === "shoddy")[1];
    const l9 = await loot({ from: FOE, carried: ["Spear"], coin: "8ss 4bp" }, [...diceFor(b9), R9.sound + 1, shoddy]);
    info(`9. ${l9.said}`);
    const a9 = await body(FOE);
    const sp = a9.gear.find((x) => x.name === "Spear");
    check(sp && j(sp.flaws) === j(["shoddy"]) && l9.left === 0, "9. the Bandit's carried Spear is Shoddy", sp ?? a9.gear);
    check(a9.bp === b9.bp + 100 && /Purse by your word: 8 silver shillings and 4 brass pennies/.test(l9.said), "10. coin: \"8ss 4bp\" puts exactly that on the body", [b9.bp, a9.bp, l9.said]);
    check(a9.pile, "9. the Bandit is a pile", a9);
    const coinShown = await inPage(async (name) => { const t = window.__ft.hub().tokens.find((x) => x.name === name); return (game.itempiles.API.getActorCurrencies?.(t.actor) ?? []).map((c) => `${c.name} ${c.quantity}`); }, FOE).catch((e) => [`error ${e}`]);
    info(`9. the pile's currencies as Item Piles sees them: ${coinShown.join(", ")}`);
    if (!C.player) fail("9. the copy has a player to log in (try at the table)", C);
    else {
      const copy0 = await inPage(({ id }) => { const a = game.actors.get(id); return { spears: a.items.filter((i) => i.name === "Spear").length,
        bp: a.items.filter((i) => i.type === "money").reduce((s, i) => s + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0) }; }, { id: C.id });
      try {
        await openPlayer(C.player);
        const opened = await inPlayer(async ({ token, copy }) => {
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const t = canvas.scene.tokens.find((x) => x.name === token);
          if (!t) return { error: `the player's map has no ${token}` };
          // the interface's promise ends only when the window closes (run 3: a CDP timeout): open it, do not wait on it
          let err = null;
          Promise.resolve().then(() => game.itempiles.API.renderItemPileInterface(t, { inspectingTarget: game.actors.get(copy) ?? game.user.character ?? null }))
            .catch((e) => { err = e; });
          await sleep(2500);
          if (err) return { error: `open: ${err?.message ?? err}` };
          const el = [...document.querySelectorAll(".item-piles, [id*='item-pile'], .item-piles-app, .app")].find((x) => /item.?pile/i.test(`${x.id} ${x.className}`));
          return { open: !!el, title: el?.querySelector(".window-title, header h1, header h4")?.textContent?.trim() ?? null };
        }, { token: FOE, copy: C.id });
        check(opened.open, "9. the pile opens in the player's window", opened);
        const took = await inPlayer(async ({ token, spear, copy }) => {
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const t = canvas.scene.tokens.find((x) => x.name === token), me = game.actors.get(copy);
          const out = {};
          try { await game.itempiles.API.transferItems(t, me, [{ _id: spear, quantity: 1 }]); out.item = "ok"; } catch (e) { out.item = `error: ${e?.message ?? e}`; }
          await sleep(2000);
          try { await game.itempiles.API.transferAllCurrencies(t, me); out.coin = "ok"; } catch (e) { out.coin = `error: ${e?.message ?? e}`; }
          await sleep(2000);
          return out;
        }, { token: FOE, spear: sp?.id, copy: C.id });
        info(`9. the player took: ${j(took)}`);
        await sleep(2000);
        const copy1 = await inPage(({ id }) => { const a = game.actors.get(id); const s = a.items.filter((i) => i.name === "Spear");
          return { spears: s.length, flaws: s.map((i) => (i.system?.flaws?.value ?? []).map((f) => f.name)), bp: a.items.filter((i) => i.type === "money").reduce((t, i) => t + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0) }; }, { id: C.id });
        check(copy1.spears === copy0.spears + 1 && copy1.flaws.some((f) => f.includes("shoddy")), "9. taking it puts a Shoddy Spear on the copy's sheet", [copy0, copy1, took]);
        check(a9.pile && copy1.bp >= copy0.bp + 100, "10. the player takes the coin from the pile", [a9.pile, copy0.bp, copy1.bp, took]);   // a pile first: Item Piles moves coin off any actor
      } catch (e) { fail("9. the player's window (try at the table)", String(e?.message ?? e)); }
      finally { await closePlayer(); }
    }
  }

  // ---------- 11. the pay table ----------
  {
    const parts = JSON.parse(fs.readFileSync(path.join(KIT, "guide", "parts.json"), "utf8"));
    const list = Array.isArray(parts) ? parts : parts.parts ?? Object.values(parts).flat();
    const has = JSON.stringify(list).includes("records/pay.md") || JSON.stringify(parts).includes("pay.md");
    const size = fs.statSync(path.join(KIT, "guide", "records", "pay.md")).size;
    check(has && size <= 3000, "11. guide/records/pay.md is listed in parts.json and under 3 KB", { has, size });
  }
} catch (e) {
  fail("the run broke part way", String(e?.stack ?? e));
}

// ---------- 12. nothing outside the sandbox changed; the clean-up ----------
const after = await campaignActors();
const changed = before.filter((b) => { const a = after.find((x) => x.id === b.id); return !a || j({ ...a, name: 0 }) !== j({ ...b, name: 0 }); });
check(!changed.length, "12. no actor outside the sandbox changed (items, coin, loot marks)", changed.map((c) => c.name));
await backToStart(prevScene, { keep: KEEP });
if (!KEEP) {
  const left = await inPage(() => game.scenes.filter((s) => s.getFlag("world", "sandbox") || s.getFlag("world", "sandboxFixed"))
    .flatMap((s) => s.tokens.filter((t) => t.name.startsWith("Zz Loot")).map((t) => `${t.name} on ${s.name}`)));
  check(!left.length, "12. the reset took every test body away", left);
}
finish();
