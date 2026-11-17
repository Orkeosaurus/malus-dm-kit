// Malus DM Helper: upkeep (2026-11-17).
// Offstage clocks and the hireling wage ledger (the DM Helper macro's pass / offstage / wages
// actions) move with game days. The DM moves time with the helper's own `pass`, which answers
// with what happened. When world time moves some other way (a GM's hand on the calendar), this
// file, on the table GM's client only, runs the helper's day engine ({action: "tick"}) and hands
// its lines to watch.js, so they reach the DM in the next digest. Each game day is processed once:
// the helper keeps the last day done on the "DM Helper" journal (flag world.dmHelperTime).
// It also notices when a player pays one of the helper's wage pay-request cards: the WFRP4e
// system then posts its own "Paid by" chat card, and the payment is recorded in the ledger.
// Players never see any of this. Campaign-neutral: no scene, actor or plot name in this file.
const JOURNAL = "DM Helper";
const MACRO = "DM Helper";
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
let pending = null, running = false, again = false, paidRe = null;

async function helper(args) {
  const m = game.macros.getName(MACRO);
  if (!m) return "";
  return String((await m.execute({ args, ...args })) ?? "");
}
function say(lines) {
  const W = globalThis.DMHelperWatch;
  for (const line of lines) {
    if (W?.say) W.say(line);
    else if (W?.inject) W.inject({ kind: "upkeep", line, by: "DM Helper" });   // a watch.js loaded before say() existed
  }
}
const timeFlag = () => game.journal.getName(JOURNAL)?.getFlag("world", "dmHelperTime") ?? null;
function due() {
  const t = timeFlag();
  if (!Number.isFinite(t?.lastDay)) return false;          // no clocks or wages were ever set up
  return Math.floor((game.time.worldTime - (Number(t.off) || 0)) / (Number(t.S) || 86400)) !== t.lastDay;
}
async function tick() {
  pending = null;
  if (!tableGM() || !due()) return;
  if (running) { again = true; return; }
  running = true;
  try {
    const lines = (await helper({ action: "tick" })).split("\n").map((s) => s.trim()).filter(Boolean);
    if (lines.length) { say(lines); console.log(`Malus DM | upkeep: ${lines.length} line(s) for the DM's digest`); }
  } catch (e) { console.warn("Malus DM | upkeep tick failed", e); }
  running = false;
  if (again) { again = false; soon(); }
}
// at most one engine run every 1.5 s, even while a calendar clock runs in real time
function soon() { if (!pending) pending = setTimeout(tick, 1500); }

// ---------- wage payments: the system's "Paid by" card answering one of the helper's requests ----------
function paidPattern() {
  if (paidRe) return paidRe;
  const f = game.i18n.format("MARKET.Paid", { number1: "§1§", number2: "§2§", number3: "§3§" });
  const order = [1, 2, 3].sort((x, y) => f.indexOf(`§${x}§`) - f.indexOf(`§${y}§`));
  const src = f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/§[123]§/g, "(\\d+)");
  paidRe = { re: new RegExp(src), order };
  return paidRe;
}
function paidAmount(content) {
  const { re, order } = paidPattern();
  const m = String(content ?? "").match(re);
  if (!m) return null;
  const v = { 1: 0, 2: 0, 3: 0 };
  order.forEach((n, i) => { v[n] = Number(m[i + 1]) || 0; });
  return v[1] * 240 + v[2] * 12 + v[3];        // number1 GC, number2 SS, number3 BP
}
const openRequests = () => (game.journal.getName(JOURNAL)?.getFlag("world", "dmHelperLedger") ?? []).some((h) => h.requests?.length);
async function onChat(msg) {
  if (!tableGM() || !openRequests()) return;
  if (msg.flavor !== game.i18n.localize("MARKET.PayCommand")) return;
  const bp = paidAmount(msg.content);
  if (bp === null) return;
  const line = await helper({ action: "wages", op: "settle", user: msg.author?.id ?? msg.user?.id, amount: bp, by: msg.speaker?.alias ?? "", msg: msg.id });
  if (line) { say([line]); console.log("Malus DM | upkeep: wage payment recorded"); }
}

export function initUpkeep() {
  if (globalThis.DMHelperUpkeep) return;                 // loaded once per client
  globalThis.DMHelperUpkeep = { tick: () => tick(), get due() { return due(); }, paidAmount };
  if (!game.user.isGM) return;
  Hooks.on("updateWorldTime", () => { if (tableGM()) soon(); });
  Hooks.on("createChatMessage", (m) => { onChat(m).catch((e) => console.warn("Malus DM | upkeep payment check failed", e)); });
  setTimeout(() => { if (tableGM() && due()) soon(); }, 5000);   // time moved while no table GM was here
  console.log("Malus DM | upkeep ready");
}
