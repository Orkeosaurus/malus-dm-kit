// Malus Narrator: the condition of looted gear and a foe's purse, the pure part (2026-12-16, issue #102, brief
// project-files/briefs/loot-condition.md; Dustin's "recc" 2026-12-04 to the gear, 2026-12-06 to the money).
// When the party searches a fallen foe, each weapon and armour piece it carried gets one d100 on its owner's row (how well
// it was kept): sound, one or two of the book's own Item Flaws (Core p. 292). The damage the fight did stays on it. A
// person whose sheet lists no coin carries their Status's coin (Core p. 51-52). The rows, the odds, the words and the coin
// are data: dm-kit/foundry/loot-rows.json. This file reads them and words the DM's answer; loot.js does the Foundry part.
// Nothing here invents: every result is a Core Item Flaw or the book's coin; the odds are Dustin's own table rule.
// Campaign-neutral: no scene, actor or plot name here. Tests: tools/test/loot-engine.test.mjs.
import { coinText, parseCoin, splitCoin, GC, SS, ITEM_QUALITIES, ITEM_FLAWS } from "./shop-engine.js";
export { ITEM_QUALITIES, ITEM_FLAWS };

export const BUILD = "loot 2026-12-16c";
// Core p. 292: the Item Qualities and Item Flaws (the system's keys). A piece that already has one of them was kept or
// made so on purpose: it is listed as written, never rolled. A weapon's own Qualities and Flaws (Impale, Reload, ...)
// are what the weapon is, not how it was kept: they do not stop the roll.
export const FLAW_WORDS = { shoddy: "Shoddy", unreliable: "Unreliable", ugly: "Ugly", bulky: "Bulky" };
export const QUALITY_WORDS = { durable: "Durable", fine: "Fine", lightweight: "Lightweight", practical: "Practical" };
const LOCS = { head: "the head", body: "the body", lArm: "the left arm", rArm: "the right arm", lLeg: "the left leg", rLeg: "the right leg" };
export const LOC_KEYS = Object.keys(LOCS);

const lc = (s) => String(s ?? "").trim().toLowerCase();
const fold = (s) => lc(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'");
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cap = (s) => String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1);
const and = (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);

// ---------------------------------------------------------------- the rows file
// Problems with the rows file, for the tests and for loot.js to refuse a broken file rather than roll on it.
export function checkRows(data) {
  const bad = [];
  const rows = data?.rows ?? {};
  if (!Object.keys(rows).length) bad.push("no rows");
  for (const [k, r] of Object.entries(rows)) {
    const s = Number(r?.sound), o = Number(r?.one);
    if (!(Number.isInteger(s) && Number.isInteger(o) && s >= 0 && s <= o && o <= 100)) bad.push(`row ${k}: sound and one must be whole numbers with sound <= one <= 100`);
    if (!r?.label || !r?.words) bad.push(`row ${k}: needs label and words`);
  }
  for (const t of ["most", "rusty"]) {
    const list = data?.flaws?.[t];
    if (!Array.isArray(list) || !list.length) { bad.push(`flaw table ${t} missing`); continue; }
    let last = 0;
    for (const [key, top] of list) {
      if (!ITEM_FLAWS.includes(key)) bad.push(`flaw table ${t}: ${key} is no Item Flaw (Core p. 292)`);
      if (!(Number(top) > last)) bad.push(`flaw table ${t}: ${key}'s top ${top} must climb`);
      last = Number(top);
    }
    if (last !== 100) bad.push(`flaw table ${t} must end at 100`);
  }
  for (const m of data?.match ?? []) if (!rows[m.row]) bad.push(`match names an unknown row ${m.row}`);
  for (const v of Object.values(data?.status ?? {})) if (!rows[v]) bad.push(`status names an unknown row ${v}`);
  if (!rows[data?.fallback]) bad.push("fallback names no row");
  for (const [tier, p] of Object.entries(data?.purse ?? {})) {
    if (!["bp", "ss", "gc"].includes(p?.coin)) bad.push(`purse ${tier}: coin is bp, ss or gc`);
    if (!p?.dice === !p?.fixed) bad.push(`purse ${tier}: dice or fixed, one of them`);
    if (p?.dice && !/^\d+d\d+$/.test(p.dice)) bad.push(`purse ${tier}: dice like "2d10"`);
  }
  return bad;
}

// ---------------------------------------------------------------- the row (whose gear)
// A Status read off a sheet: {tier: "Brass" | "Silver" | "Gold", standing} or null. 10.1.2 keeps an NPC's as a word
// ("Silver 3") or as tier and standing.
export function statusFrom(s) {
  if (!s) return null;
  const tierKey = { b: "Brass", s: "Silver", g: "Gold" }[lc(s.tier)];
  const word = /(brass|silver|gold)/i.exec(String(s.value ?? s ?? ""))?.[1];
  const tier = tierKey ?? (word ? cap(lc(word)) : null);
  if (!tier) return null;
  // a standing of its own when the sheet has one; 10.1.2 keeps a hand-set Status as value "Brass 2" with standing ""
  const own = Number(s.standing);
  const standing = (own > 0 ? own : Number(/(\d+)/.exec(String(s.value ?? s ?? ""))?.[1] ?? 0)) || 0;
  return { tier, standing };
}
const wordIn = (text, w) => new RegExp(`(^|[^a-z])${reEsc(fold(w))}($|[^a-z])`).test(fold(text));
// The owner's row, in order: owner: on the call; the rows file's words found in the species, the actor's or token's name
// (or a trait's name for a row that lists traits); Status (Gold or Silver is kept, Brass ordinary); the fallback.
// -> {key, row, why} or {error}
export function pickRow(data, { owner = null, species = "", names = [], traits = [], status = null } = {}) {
  const rows = data?.rows ?? {};
  if (owner !== null && owner !== undefined && String(owner).trim()) {
    const k = lc(owner);
    if (!rows[k]) return { error: `owner "${owner}" is no row; the rows are ${Object.keys(rows).join(", ")}` };
    return { key: k, row: rows[k], why: "owner: on the call" };
  }
  for (const m of data?.match ?? []) {
    for (const w of m.words ?? []) {
      if (species && wordIn(species, w)) return { key: m.row, row: rows[m.row], why: `species ${species}` };
      const n = names.find((x) => x && wordIn(x, w));
      if (n) return { key: m.row, row: rows[m.row], why: `the name ${n}` };
    }
    for (const t of m.traits ?? []) {
      const hit = traits.find((x) => wordIn(x, t));
      if (hit) return { key: m.row, row: rows[m.row], why: `the ${hit} trait` };
    }
  }
  if (status?.tier) {
    const k = data?.status?.[lc(status.tier)];
    if (k && rows[k]) return { key: k, row: rows[k], why: `Status ${status.tier} ${status.standing}` };
  }
  const k = data?.fallback ?? "ordinary";
  return { key: k, row: rows[k], why: "nothing on the sheet names a row: the fallback" };
}
// the DM's words for a flawed piece: the row's, or the god's on the Chaos row
export function wordsOf(row, god = null) {
  const g = lc(god);
  return (g && row?.god?.[g]) || row?.words || "";
}

// ---------------------------------------------------------------- the rolls
// how many Flaws a d100 gives on a row: 0 (sound), 1 or 2. A 00 is read as 100.
export function bandOf(row, d) {
  const n = Number(d) === 0 ? 100 : Number(d);
  if (n <= Number(row.sound)) return 0;
  if (n <= Number(row.one)) return 1;
  return 2;
}
export function flawTable(data, row) { return row?.rusty ? data.flaws.rusty : data.flaws.most; }
export function flawOf(table, d) {
  const n = Number(d) === 0 ? 100 : Number(d);
  return (table.find(([, top]) => n <= Number(top)) ?? table.at(-1))[0];
}
// One piece's kept roll: a d100 on the row, then one d100 a Flaw; a repeat or a Flaw the piece has is rolled again.
// roll: async () => a d100 (1-100). -> {kept, n, flaws: [keys], rolls: [every d100 in order]}
export async function rollPiece(data, row, roll, have = []) {
  const rolls = [];
  const d = async () => { const v = Number(await roll()); rolls.push(v); return v; };
  const kept = await d();
  const n = bandOf(row, kept);
  const table = flawTable(data, row);
  const flaws = [];
  let tries = 0;
  while (flaws.length < n && tries < 20) {
    tries++;
    const f = flawOf(table, await d());
    if (flaws.includes(f) || have.includes(f)) continue;
    flaws.push(f);
  }
  return { kept, n, flaws, rolls };
}

// ---------------------------------------------------------------- a piece as the sheet holds it
// A piece (loot.js reads it off the item): {name, type: "weapon" | "armour", qualities: [keys], flaws: [keys], dmg: the
// weapon's Damage number (+X), damage: weapon damage points, shieldDamage, ap: {loc: n}, apDamage: {loc: n}}
export const keysOf = (list) => (Array.isArray(list?.value) ? list.value : Array.isArray(list) ? list : [])
  .map((q) => lc(typeof q === "string" ? q : q?.name)).filter(Boolean);
// why a piece is listed as written (an Item Quality or Item Flaw already on the sheet), or ""
export function writtenWhy(p) {
  const q = (p.qualities ?? []).filter((k) => ITEM_QUALITIES.includes(k)).map((k) => QUALITY_WORDS[k]);
  const f = (p.flaws ?? []).filter((k) => ITEM_FLAWS.includes(k)).map((k) => FLAW_WORDS[k]);
  const all = [...q, ...f];
  return all.length ? `${and(all)} on the sheet` : "";
}
// a weapon's Damage number: "+SB+4" -> 4, "+8" -> 8, "SB+1" -> 1; null when none reads
export function damageNumber(v) {
  const m = /([+-]?\s*\d+)\s*$/.exec(String(v ?? "").replace(/\s+/g, ""));
  return m ? Number(m[1].replace(/\s/g, "")) : null;
}
// what the fight did to it, in the book's words (Core p. 296, 299): "" when nothing
export function damageText(p) {
  const out = [];
  if (p.type === "weapon") {
    const d = Number(p.damage) || 0;
    if (d > 0) {
      const x = Number.isFinite(p.dmg) ? p.dmg : null;
      let what = `${d} Damage lost in the fight (Core p. 296)`;
      if (x !== null && d > x) what += ": useless (a damaged Improvised Weapon)";
      else if (x !== null && d === x) what += ": it counts as an Improvised Weapon";
      out.push(what);
    }
    const s = Number(p.shieldDamage) || 0;
    if (s > 0) out.push(`${s} damage on its Shield`);
  }
  if (p.type === "armour") {
    for (const k of LOC_KEYS) {
      const d = Number(p.apDamage?.[k]) || 0;
      if (d <= 0) continue;
      const ap = Number(p.ap?.[k]);
      out.push(Number.isFinite(ap) && ap > 0 && d >= ap ? `${d} AP lost at ${LOCS[k]} in the fight: useless there (Core p. 299)`
        : `${d} AP lost at ${LOCS[k]} in the fight`);
    }
  }
  return out.join("; ");
}
// one piece in the answer line
export function pieceText(p, r, words) {
  const dmg = damageText(p);
  const tail = dmg ? `; ${dmg}` : "";
  if (r.written) return `${p.name}, as written (${r.written})${tail}`;
  if (r.asis) return `${p.name}, as written${tail}`;
  if (!r.flaws?.length) return `${p.name}, sound (rolled ${r.rolls.join(", ")})${tail}`;
  return `${p.name}, ${and(r.flaws.map((k) => FLAW_WORDS[k] ?? cap(k)))} (${words}; rolled ${r.rolls.join(", ")})${tail}`;
}

// ---------------------------------------------------------------- the call's own words
// carried: ["Spear", "Shield"] or "Spear, Shield" -> names
export function carriedList(v) {
  if (v === undefined || v === null || v === false) return [];
  return (Array.isArray(v) ? v : String(v).split(",")).map((s) => String(s ?? "").trim()).filter(Boolean);
}
// damage: {"Hand Weapon": 1, "Leather Jerkin": {"body": 1}} -> [{name, n} | {name, loc: {key: n}}] or {error}
const LOC_WORDS = { head: "head", body: "body", chest: "body", "left arm": "lArm", "right arm": "rArm", "left leg": "lLeg", "right leg": "rLeg",
  larm: "lArm", rarm: "rArm", lleg: "lLeg", rleg: "rLeg" };
export function damageList(v) {
  if (v === undefined || v === null) return [];
  if (typeof v !== "object" || Array.isArray(v)) return { error: 'damage is {"<piece>": N} for a weapon or shield, {"<piece>": {"body": N}} for armour' };
  const out = [];
  for (const [name, x] of Object.entries(v)) {
    if (typeof x === "number" || /^\d+$/.test(String(x))) {
      const n = Number(x);
      if (!(Number.isInteger(n) && n > 0 && n <= 20)) return { error: `damage for "${name}": a whole number of points, 1 to 20` };
      out.push({ name, n });
      continue;
    }
    if (!x || typeof x !== "object") return { error: `damage for "${name}": a number, or {"<location>": N} for armour` };
    const loc = {};
    for (const [w, y] of Object.entries(x)) {
      const k = LOC_WORDS[lc(w)] ?? (LOC_KEYS.includes(w) ? w : null);
      const n = Number(y);
      if (!k) return { error: `damage for "${name}": "${w}" is no location (head, body, left arm, right arm, left leg, right leg)` };
      if (!(Number.isInteger(n) && n > 0 && n <= 20)) return { error: `damage for "${name}" at ${w}: a whole number of points, 1 to 20` };
      loc[k] = n;
    }
    out.push({ name, loc });
  }
  return out;
}

// ---------------------------------------------------------------- the purse (money answers 1 and 4)
// "8ss 4bp", "2gc", "12/6" -> {gc, ss, bp} as given (a purse keeps its coins as written), or null
export function coinParts(v) {
  const s = lc(v);
  if (!s) return null;
  const parts = { gc: 0, ss: 0, bp: 0 };
  let any = false;
  const rest = s.replace(/(\d+)\s*\/\s*(\d+|-|–|—)/g, (m, sh, d) => { any = true; parts.ss += Number(sh); if (/^\d+$/.test(d)) parts.bp += Number(d); return " "; })
    .replace(/shillings?|silver/g, "ss").replace(/crowns?|gold/g, "gc").replace(/pennies|penny|pence|brass/g, "bp");
  for (const m of rest.matchAll(/(\d+)\s*(gc|ss|bp|g|s|d|p)(?![a-z])/g)) {
    any = true;
    const n = Number(m[1]);
    if (m[2].startsWith("g")) parts.gc += n; else if (m[2].startsWith("s")) parts.ss += n; else parts.bp += n;
  }
  if (!any) {
    const bp = parseCoin(v);
    return bp > 0 ? splitCoin(bp) : null;
  }
  return parts.gc + parts.ss + parts.bp > 0 ? parts : null;
}
export const partsBp = (c) => (Number(c?.gc) || 0) * GC + (Number(c?.ss) || 0) * SS + (Number(c?.bp) || 0);
export function partsText(c) {
  const bits = [];
  if (c.gc) bits.push(`${c.gc} gold crown${c.gc === 1 ? "" : "s"}`);
  if (c.ss) bits.push(`${c.ss} silver shilling${c.ss === 1 ? "" : "s"}`);
  if (c.bp) bits.push(`${c.bp} brass penn${c.bp === 1 ? "y" : "ies"}`);
  return and(bits) || "nothing";
}
// What the search does about coin. coin: the call's word (a purse string, false, or undefined); money: brass pennies the
// sheet holds now; book: why it is a book's own sheet ("" if not); row: the owner's row (coin: false on it means that
// kind carries none, money answer 1); status: statusFrom(). asis touches the gear only: the purse goes as ever.
// -> {kind: "off" | "given" | "kept" | "none" | "roll", ...} or {error}
export function pursePlan(data, { coin, money = 0, book = "", row = null, status = null } = {}) {
  if (coin === false || lc(coin) === "false" || lc(coin) === "none") return { kind: "off", text: "No purse rolled (coin: false)." };
  if (coin !== undefined && coin !== null && coin !== true && String(coin).trim()) {
    const c = coinParts(coin);
    if (!c) return { error: `coin "${coin}" reads as no money: write it like "8ss 4bp", "2gc" or "12/6"` };
    return { kind: "given", parts: c, text: `Purse by your word: ${partsText(c)}.` };
  }
  if (money > 0) return { kind: "kept", text: `Purse: ${coinText(money)} on the sheet, as written.` };
  if (book) return { kind: "none", text: `No purse: ${book}, and its sheet lists none.` };
  if (row?.coin === false) return { kind: "none", text: `No purse: ${row.label} carry none (the table's rule), and the sheet lists none.` };
  if (!status?.tier) return { kind: "none", text: "No purse: no Status on the sheet." };
  const p = data?.purse?.[lc(status.tier)];
  const n = Number(status.standing) || 0;
  if (!p || n <= 0) return { kind: "none", text: `No purse: ${status.tier} ${n} gives no coin.` };
  if (p.fixed) return { kind: "roll", tier: status.tier, standing: n, coin: p.coin, formula: null, fixed: p.fixed * n };
  const [k, f] = p.dice.split("d").map(Number);
  return { kind: "roll", tier: status.tier, standing: n, coin: p.coin, formula: `${k * n}d${f}` };
}
// the purse line once rolled: total of that coin
export function purseRolled(plan, total) {
  const parts = { gc: 0, ss: 0, bp: 0 };
  parts[plan.coin] = Number(total) || 0;
  return { parts, text: `Purse: ${partsText(parts)} (${plan.tier} ${plan.standing}).` };
}

// ---------------------------------------------------------------- the answer
// one hidden line a body: who, the row and why, each piece, what was not rolled, the purse, the pile
// none: the words when it carried no weapon or armour ("carried nothing: claws and teeth are the creature" for a beast)
export function bodyLine({ name, row = null, why = "", book = "", pieces = [], none = "", notRolled = [], tainted = [], purse = "", pile = "", again = false }) {
  const head = `${name}${row ? ` (${row.label}: ${why})` : book ? ` (${book})` : ""}${again ? ", searched before: as found then" : ""}:`;
  const bits = [];
  if (pieces.length) bits.push(pieces.join(". "));
  else bits.push(none || "carried no weapon or armour");
  if (notRolled.length) bits.push(`Not rolled: ${notRolled.join("; ")}`);
  if (tainted.length) bits.push(`Tainted by your word: ${and(tainted)}; touching it is a Minor exposure (Core p. 182): ` +
    "`> Do: corruption minor, ...` when a PC does");
  if (purse) bits.push(purse.replace(/\.$/, ""));
  if (pile) bits.push(pile.replace(/\.$/, ""));
  return `${head} ${bits.join(". ")}.`;
}
