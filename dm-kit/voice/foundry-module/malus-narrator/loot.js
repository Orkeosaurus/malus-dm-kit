// Malus Narrator: the condition of looted gear and a foe's purse, the Foundry part (2026-12-16, issue #102, brief
// project-files/briefs/loot-condition.md). The DM Helper's `loot` action hands over here (dm-helper.js, answered in the
// same turn, nothing to chat):
//   loot {from: "<token>" | ["<token>", ...], owner?, god?, carried?, damage?, tainted?, coin?, asis?, pile?, check?}
// A fallen foe's weapons and armour each get one d100 on the owner's row, read with the Flaw table (loot-engine.js,
// dm-kit/foundry/loot-rows.json in the world's dm-helper folder); the Flaws go into the item's own Flaws, where the system
// applies them; the item carries flags.world.malusLoot so it is rolled once. The body's purse is settled once
// (flags.world.malusLoot on the body's actor): money on the sheet stays, a person with a Status gets that Status's coin as
// the world's own money items, the DM's coin: is put on as given. The token then becomes an Item Piles pile, so each
// player opens it and takes what their PC takes. Rolled by code, unseen (Foundry's dice, no card), like quirks.
// Never rolled: a book adventure's or a named book NPC's sheet, and a piece with an Item Quality or Flaw on the sheet.
// Refused: a living token, a PC, a hireling. Code marks nothing tainted by itself: only tainted: (the DM's word).
// Campaign-neutral: no scene, actor or plot name here. Pure part and its tests: loot-engine.js,
// tools/test/loot-engine.test.mjs; this file on a mock: tools/test/loot.test.mjs. PC step: dm-kit/build-test/loot/.
import * as E from "./loot-engine.js";
import { lookUp, purse } from "./shop.js";
import { GC, SS } from "./shop-engine.js";
import { index as lookIndex, namedOf, FLAG as LOOK } from "./looks-engine.js";

export const BUILD = E.BUILD;
const FLAG = "malusLoot";
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const cap = (s) => String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1);
const norm = (s) => lc(s).replace(/[’']/g, "'").replace(/\s+/g, " ");
const GEAR = new Set(["weapon", "armour"]);
// read and set by the PC step (globalThis.MalusLoot.S): forced sets the totals of the next rolls (a d100 or a purse's
// dice), in order; empty in play
export const S = { build: BUILD, forced: [], log: [], rows: null, pictures: null };
const note = (what) => { S.log = [...S.log, { at: Date.now(), what }].slice(-60); };

// ---------------------------------------------------------------- data from the world's dm-helper folder
async function worldJSON(name, ctx) {
  if (ctx?.fetchJSON) return await ctx.fetchJSON(name);
  try {
    const r = await fetch(`worlds/${G().world.id}/dm-helper/${name}?t=${Date.now()}`, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}
async function rowsOf(ctx) {
  if (ctx?.rows) return ctx.rows;
  return (S.rows = (await worldJSON("loot-rows.json", ctx)) ?? S.rows);
}
async function picturesOf(ctx) {
  if (ctx?.pictures) return ctx.pictures;
  return (S.pictures = (await worldJSON("token-pictures.json", ctx)) ?? S.pictures);
}

// ---------------------------------------------------------------- dice: Foundry's, unseen; or the PC step's forced
async function total(formula, ctx) {
  if (S.forced.length) return Number(S.forced.shift());
  if (ctx?.roll) return Number(await ctx.roll(formula));
  return (await new globalThis.Roll(formula).evaluate()).total;
}

// ---------------------------------------------------------------- the body
const actorOf = (tok) => tok?.actor ?? null;                          // an unlinked token's own (synthetic) actor
const baseOf = (tok) => (tok?.actorId ? G().actors?.get?.(tok.actorId) : null) ?? tok?.actor ?? null;
function tokensNamed(scene, name) {
  const all = [...(scene?.tokens ?? [])];
  const n = norm(name);
  const exact = all.filter((t) => norm(t.name) === n);
  return exact.length ? exact : all.filter((t) => t.id === String(name));
}
export function isDown(tok) {
  const a = actorOf(tok);
  const w = Number(a?.system?.status?.wounds?.value);
  if (Number.isFinite(w) && w <= 0) return true;
  if (a?.statuses?.has?.("dead") || tok?.hasStatusEffect?.("dead")) return true;
  if (tok?.combatant?.isDefeated || tok?.combatant?.defeated) return true;
  return false;
}
// why this body's gear is a book's own, never rolled; "" when it is not
async function bookOf(tok, ctx) {
  const base = baseOf(tok), a = actorOf(tok);
  const adv = base?.getFlag?.("world", "adventure") ?? a?.getFlag?.("world", "adventure");
  if (adv) return `a book adventure's sheet (${adv})`;
  const src = String(base?._stats?.compendiumSource ?? base?.flags?.core?.sourceId ?? "");
  const pkg = /^Compendium\.([^.]+)\./.exec(src)?.[1] ?? null;
  if (pkg && ctx?.bridgeJSON) {
    const got = await ctx.bridgeJSON("/adventures?mode=campaign");   // the packs are the same files in either space
    const mod = (got?.packs ?? []).find((p) => p?.kind === "module" && p.module === pkg);
    if (mod) return `a book adventure's sheet (${mod.title ?? pkg})`;
  }
  const pics = await picturesOf(ctx);
  if (pics?.named?.length && base) {
    const e = namedOf(lookIndex(pics), { isPC: false, actorName: base.name, protoImg: base.prototypeToken?.texture?.src ?? base.img ?? "" });
    if (e) return `a named book NPC (${e.module ?? "an owned module"})`;
  }
  const slug = tok?.getFlag?.("world", LOOK)?.card;
  if (slug && ctx?.bridgeJSON) {
    const c = await ctx.bridgeJSON(`/quirks?mode=${ctx.sandbox ? "tutorial" : "campaign"}&card=${encodeURIComponent(slug)}`);
    const src2 = String(c?.source ?? "").trim();
    if (c?.exists && src2 && !c.improvised && !src2.startsWith("<")) return `a book NPC's card (${slug}: ${src2})`;
  }
  return "";
}

// ---------------------------------------------------------------- the pieces
const flagOf = (doc) => doc?.getFlag?.("world", FLAG) ?? doc?.flags?.world?.[FLAG] ?? null;
const gearOf = (actor) => [...(actor?.items ?? [])].filter((i) => GEAR.has(i.type));
// a piece as the engine reads it. 10.1.2's paths (the PC step's probe checks them): a weapon's damage points
// system.damageToItem.value (.shield for its Shield), armour's AP and lost AP per location system.AP / system.APdamage.
export function pieceOf(i) {
  const s = i.system ?? {};
  return {
    id: i.id, name: i.name, type: i.type,
    qualities: E.keysOf(s.qualities), flaws: E.keysOf(s.flaws),
    dmg: i.type === "weapon" ? E.damageNumber(s.damage?.value ?? s.damage) : null,
    damage: Number(s.damageToItem?.value ?? 0) || 0, shieldDamage: Number(s.damageToItem?.shield ?? 0) || 0,
    ap: s.AP ?? s.ap ?? null, apDamage: s.APdamage ?? s.apDamage ?? null,
  };
}
function findPiece(actor, name, types = null) {
  const items = [...(actor?.items ?? [])].filter((i) => !types || types.has(i.type));
  const n = norm(name);
  const exact = items.filter((i) => norm(i.name) === n);
  return exact.length ? exact : items.filter((i) => norm(i.name).startsWith(n));
}
const weaponTrait = (actor) => [...(actor?.items ?? [])].some((i) => i.type === "trait" && /^weapon\b/i.test(String(i.name)));
// a beast (the Bestial trait, Core p. 338): a bear, a wolf. Its claws and teeth are the creature, not gear (the brief)
const bestial = (actor) => [...(actor?.items ?? [])].some((i) => i.type === "trait" && /^bestial\b/i.test(String(i.name)));
// the answer's words for a body with no weapon or armour: a beast carried nothing; a Weapon trait waits for carried:
function bare(actor) {
  if (bestial(actor)) return { none: "carried nothing: claws and teeth are the creature", note: "" };
  if (weaponTrait(actor)) return { none: "", note: "the Weapon trait and no weapon item: name what it carried with carried:, and it is rolled then" };
  return { none: "carried nothing", note: "" };
}
const traitNames = (actor) => [...(actor?.items ?? [])].filter((i) => i.type === "trait").map((i) => i.name);

// carried: one owned item, weapon or armour, a name means; {hit} or {error}
async function carriedItem(name) {
  const hits = (await lookUp(name)).filter((h) => GEAR.has(h.type));
  if (!hits.length) return { error: `"${name}" is no weapon or armour in the owned books' item lists: name it as a book names it (code never chooses a creature's weapon)` };
  const same = hits.every((h) => norm(h.name) === norm(hits[0].name));
  if (hits.length > 1 && !same) return { error: `${hits.length} items answer to "${name}": ${hits.slice(0, 8).map((h) => `${h.name} (${h.from})`).join("; ")}. Name one exactly` };
  return { hit: hits.find((h) => /core/i.test(h.from)) ?? hits[0] };
}

// ---------------------------------------------------------------- the purse onto the body: the world's own coin items
const coinValue = (i) => Number(i?.system?.coinValue?.value ?? i?.system?.coinValue ?? 0) || 0;
const qtyOf = (i) => Number(i?.system?.quantity?.value ?? 0) || 0;
const VALUES = { gc: GC, ss: SS, bp: 1 };
async function moneyItem(v) {
  const w = [...(G().items ?? [])].find((i) => i.type === "money" && coinValue(i) === v);
  for (const p of G().packs ?? []) {
    if (p.documentName !== "Item" || !/^wfrp4e/.test(String(p.metadata?.packageName ?? p.metadata?.package ?? ""))) continue;
    let idx;
    try { idx = await p.getIndex({ fields: ["system.coinValue"] }); } catch (e) { continue; }
    const e = [...idx].find((x) => x.type === "money" && coinValue(x) === v);
    if (e) return (await p.getDocument(e._id)).toObject();
  }
  return w ? w.toObject() : null;
}
export async function putCoin(actor, parts) {
  const coins = [...(actor.items ?? [])].filter((i) => i.type === "money");
  const ups = [], make = [];
  for (const [k, v] of Object.entries(VALUES)) {
    const n = Number(parts[k]) || 0;
    if (!n) continue;
    const have = coins.find((i) => coinValue(i) === v);
    if (have) { ups.push({ _id: have.id, "system.quantity.value": qtyOf(have) + n }); continue; }
    const o = await moneyItem(v);
    if (!o) return { ok: false, why: `no money item worth ${v}d in the world or the system's compendia` };
    delete o._id;
    o.system = { ...(o.system ?? {}), quantity: { ...(o.system?.quantity ?? {}), value: n } };
    make.push(o);
  }
  if (ups.length) await actor.updateEmbeddedDocuments("Item", ups);
  if (make.length) await actor.createEmbeddedDocuments("Item", make);
  return { ok: true };
}

// ---------------------------------------------------------------- one body
async function oneBody(tok, a, ctx, data) {
  const actor = actorOf(tok), base = baseOf(tok);
  const name = tok.name;
  if (!actor) return `${name}: refused, the token has no sheet.`;
  if (actor.type === "character" || base?.type === "character") return `${name}: refused, a player's character: their gear is what their sheet says.`;
  if (ctx?.isHireling?.(base ?? actor) || ctx?.isHireling?.(actor)) return `${name}: refused, a hireling: their gear is what their sheet says.`;
  if (!isDown(tok)) return `${name}: refused, still standing (Wounds above 0 and not dead): search a body once it has fallen.`;
  const body = flagOf(actor) ?? {};

  // the DM's words for this body, checked before anything changes
  const carried = E.carriedList(a.carried);
  const adds = [];
  for (const c of carried) { const r = await carriedItem(c); if (r.error) return `${name}: refused, ${r.error}. Nothing changed.`; adds.push(r.hit); }
  const dmg = E.damageList(a.damage);
  if (dmg.error) return `${name}: refused, ${dmg.error}. Nothing changed.`;
  const dmgOn = [];
  for (const d of dmg) {
    const it = findPiece(actor, d.name, GEAR)[0] ?? null;
    // a piece carried: names is on the body only once it is made, below: its damage goes on then
    const add = it ? null : adds.find((h) => norm(h.name) === norm(d.name)) ?? adds.find((h) => norm(h.name).startsWith(norm(d.name))) ?? null;
    if (!it && !add) return `${name}: refused, no weapon or armour "${d.name}" on the body for damage:. Nothing changed.`;
    if (it && flagOf(it)) return `${name}: refused, ${it.name} was searched already: damage: goes on before the search. Nothing changed.`;
    const type = it?.type ?? add.type, label = it?.name ?? add.name;
    if (d.loc && type !== "armour") return `${name}: refused, ${label} is no armour: its damage is a number. Nothing changed.`;
    if (d.n && type === "armour") return `${name}: refused, ${label} is armour: say where, {"${label}": {"body": ${d.n}}}. Nothing changed.`;
    dmgOn.push({ it, add, d });
  }
  const taint = [];
  for (const t of [].concat(a.tainted ?? []).map((s) => String(s ?? "").trim()).filter(Boolean)) {
    const hits = findPiece(actor, t);
    if (!hits.length && !carried.some((c) => norm(c) === norm(t))) return `${name}: refused, nothing called "${t}" on the body for tainted:. Nothing changed.`;
    taint.push(t);
  }
  const coinCheck = body.purse ? null : E.pursePlan(data, { coin: a.coin });
  if (coinCheck?.error) return `${name}: refused, ${coinCheck.error}. Nothing changed.`;

  const book = await bookOf(tok, ctx);
  const species = String(actor.system?.details?.species?.value ?? "");
  const status = E.statusFrom(actor.system?.details?.status);
  // a body searched before keeps the row it was rolled on (an owner: on that call), unless this call names one
  const kept = body.row && data.rows?.[body.row] && !String(a.owner ?? "").trim()
    ? { key: body.row, row: data.rows[body.row], why: body.why ?? "as searched before" } : null;
  const row = kept ?? E.pickRow(data, { owner: a.owner, species, names: [base?.name, tok.name, actor.name].filter(Boolean), traits: traitNames(actor), status });
  if (row.error) return `${name}: refused, ${row.error}. Nothing changed.`;
  const words = E.wordsOf(row.row, a.god);
  const asis = a.asis === true;
  const asWritten = !!book || asis;                  // nothing rolled for any piece: a book's sheet, or the DM's asis
  const purseOf = () => E.pursePlan(data, { coin: a.coin, money: purse(actor), book, row: row.row, status });

  if (a.check === true) {
    const roll = [], written = [], done = [];
    for (const i of gearOf(actor)) {
      const p = pieceOf(i), w = E.writtenWhy(p);
      if (flagOf(i)) done.push(i.name); else if (asWritten) written.push(i.name); else if (w) written.push(`${i.name} (${w})`); else roll.push(i.name);
    }
    for (const h of adds) roll.push(`${h.name} (carried:)`);
    const plan = body.purse ? { text: `Purse settled before: ${body.purse}` } : purseOf();
    const empty = !gearOf(actor).length && !adds.length ? bare(actor) : null;
    const trait = empty ? ` ${empty.note ? `${cap(empty.note)}.` : `It ${empty.none}.`}` : "";
    return `${name}, a check (nothing rolled, nothing changed): ${book ? `${book}, so nothing is rolled` : `row ${row.row.label} (${row.why})`}. ` +
      `Would roll: ${roll.join(", ") || "nothing"}. As written: ${written.join(", ") || "nothing"}.${done.length ? ` Searched before: ${done.join(", ")}.` : ""}` +
      `${trait} ${plan.text ?? (plan.kind === "roll" ? `Purse: would roll ${plan.formula ?? plan.fixed} ${plan.coin} (${plan.tier} ${plan.standing}).` : "")}`.trimEnd();
  }

  // the changes: carried pieces onto the body, the DM's damage onto its pieces
  const made = new Map();
  for (const h of adds) {
    const doc = await G().packs.get(h.pack)?.getDocument?.(h.id);
    if (!doc) return `${name}: ${h.name} could not be read from ${h.from}. Nothing rolled.`;
    const o = doc.toObject();
    delete o._id;
    const got = await actor.createEmbeddedDocuments("Item", [o]);
    const it = Array.isArray(got) ? got[0] : null;
    if (it && !made.has(h)) made.set(h, it);
  }
  for (const { it: had, add, d } of dmgOn) {
    const it = had ?? made.get(add) ?? findPiece(actor, add.name, GEAR)[0];
    if (!it) continue;
    if (d.n) await it.update({ "system.damageToItem.value": (Number(it.system?.damageToItem?.value) || 0) + d.n });
    else {
      const was = it.system?.APdamage ?? {};
      const upd = {};
      for (const [k, n] of Object.entries(d.loc)) upd[`system.APdamage.${k}`] = (Number(was[k]) || 0) + n;
      await it.update(upd);
    }
  }

  // each weapon and armour piece: once
  const pieces = [];
  let rolled = 0, again = 0;
  for (const i of gearOf(actor)) {
    const p = pieceOf(i);
    const had = flagOf(i);
    if (had && (had.rolls || had.asis || had.written)) { again++; pieces.push(E.pieceText(p, had, had.words ?? words)); continue; }
    let r;
    if (asWritten) r = { asis: true };
    else {
      const w = E.writtenWhy(p);
      if (w) r = { written: w };
      else {
        r = await E.rollPiece(data, row.row, () => total("1d100", ctx), p.flaws);
        rolled++;
        if (r.flaws.length) {
          const list = Array.isArray(i.system?.flaws?.value) ? [...i.system.flaws.value] : [];
          await i.update({ "system.flaws.value": [...list, ...r.flaws.map((k) => ({ name: k, value: null }))] });
        }
      }
    }
    const rec = { row: asWritten ? null : row.key, words, at: Date.now(), ...r, tainted: had?.tainted ?? false };
    await i.update({ [`flags.world.${FLAG}`]: rec });
    pieces.push(E.pieceText(p, rec, words));
  }
  const empty = gearOf(actor).length ? null : bare(actor);

  // tainted: the DM's word, a flag no player sees
  const tainted = [];
  for (const t of taint) {
    for (const i of findPiece(actor, t).slice(0, 1)) {
      await i.update({ [`flags.world.${FLAG}`]: { ...(flagOf(i) ?? {}), tainted: true, taintedAt: Date.now() } });
      tainted.push(i.name);
    }
  }

  // the purse: once
  let purseText = body.purse ?? "";
  if (!body.purse) {
    const plan = purseOf();
    let parts = null;
    if (plan.kind === "given") { parts = plan.parts; purseText = plan.text; }
    else if (plan.kind === "roll") {
      const n = plan.formula ? await total(plan.formula, ctx) : plan.fixed;
      const got = E.purseRolled(plan, n);
      parts = got.parts; purseText = got.text;
    } else purseText = plan.text;
    if (parts) {
      const put = await putCoin(actor, parts);
      if (!put.ok) purseText = `${purseText.replace(/\.$/, "")}, NOT put on the body (${put.why}): add it by hand.`;
    }
  }

  // the pile: each player opens it and takes what their PC takes
  let pileText = "";
  if (a.pile !== false) {
    const IP = G().itempiles?.API;
    if (!IP?.turnTokensIntoItemPiles) pileText = "No pile: Item Piles is not running; hand things over with give as the players take them.";
    else if (IP.isValidItemPile?.(tok)) pileText = "The body is a pile already.";
    else {
      try { await IP.turnTokensIntoItemPiles([tok], { pileSettings: { deleteWhenEmpty: false } }); pileText = "The body is a pile now: each player opens it and takes what their PC takes."; }
      catch (e) { console.warn("Malus loot | Item Piles", e); pileText = `No pile: Item Piles refused (${e?.message ?? e}); hand things over with give as the players take them.`; }
    }
  }

  const line = E.bodyLine({ name, row: asWritten ? null : row.row, why: row.why, book: book || (asis ? "asis: as written" : ""),
    pieces, none: empty?.none ?? "", notRolled: empty?.note ? [empty.note] : [], tainted, purse: purseText, pile: pileText,
    again: again > 0 && !rolled && !adds.length });
  await actor.update({ [`flags.world.${FLAG}`]: { at: body.at ?? Date.now(), row: asWritten ? null : row.key, why: asWritten ? null : row.why, book, purse: purseText, line } });
  note(line);
  return line;
}

// ---------------------------------------------------------------- the action
export async function action(a = {}, ctx = {}) {
  const data = await rowsOf(ctx);
  if (!data) return "loot: the rows file (dm-helper/loot-rows.json) is missing in the world: run tools\\deploy.ps1.";
  const bad = E.checkRows(data);
  if (bad.length) return `loot: the rows file is not right (${bad.slice(0, 3).join("; ")}): nothing rolled.`;
  const from = [].concat(a.from ?? []).map((s) => String(s ?? "").trim()).filter(Boolean);
  if (!from.length) return 'loot needs from: "<token>" (or a list): a fallen foe on the players\' map. ' +
    "Also: owner?, god?, carried?, damage?, tainted?, coin?, asis?, pile?, check?";
  if (from.length > 1 && (a.carried || a.damage || a.tainted || (a.coin !== undefined && a.coin !== false)))
    return "loot: carried:, damage:, tainted: and coin: go with one body at a time (from: one token).";
  const scene = ctx.scene ?? null;
  if (!scene) return "loot: no map of this space is up: a body is searched on the players' map.";
  const out = [];
  for (const f of from) {
    const toks = tokensNamed(scene, f);
    if (!toks.length) { out.push(`${f}: no token of that name on "${scene.name}".`); continue; }
    if (toks.length > 1) { out.push(`${f}: ${toks.length} tokens are called that on "${scene.name}": name one by its id (${toks.map((t) => t.id).join(", ")}).`); continue; }
    try { out.push(await oneBody(toks[0], a, ctx, data)); }
    catch (e) { console.warn("Malus loot |", f, e); out.push(`${f}: the search broke part way (${e?.message ?? e}); call it again: what was rolled stays rolled.`); }
  }
  return out.join("\n");
}

export function initLoot() {
  globalThis.MalusLoot = { BUILD, S, action, isDown, pieceOf, putCoin, engine: E };
  return globalThis.MalusLoot;
}
