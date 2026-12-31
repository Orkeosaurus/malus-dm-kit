// Malus Narrator: food and water, in Foundry (issue #80, 2026-12-04).
// Brief: project-files/briefs/food-and-water.md in the repo. The rules are the engine (food-engine.js, pure, tested);
// this file is its hands in Foundry:
//   - the state of each counted person on their actor (flags.world.malusFood), the space's switches on its DM Helper
//     journal (flags.world.dmHelperFood)
//   - the sheet: a day's food comes off it (the item's quantity goes down; nothing is deleted); water is counted in
//     the person's own containers (waterskins, barrels on the sheet), then the party's water
//   - the dawns: the DM Helper's pass walks them before it moves the clock (days()), its tick after a hand on the
//     calendar (folded tests); a long pass stops at the first dawn a PC's test falls due (plan())
//   - a PC's test: written on the actor as waiting; the window that plays that PC opens the Endurance test by itself
//     (the player rolls it, or closes it and /food opens it again) and writes the result on the actor
//     (flags.world.malusFoodRolled); the table GM's window applies it: the system's own effects (thirst1, thirst2,
//     starvation1, starvation2), the damage, one line to the DM's digest. A hireling's or an animal's test is rolled by
//     code in the open.
//   - each player: a quiet strip on their own screen while it counts, a private line each dawn, /food
//   - globalThis.MalusFood: the DM Helper's food action (act), pass and tick (plan, days), status, due and travel lines
// Two spaces (space.js): the campaign and the sandbox each have their own switches; a sandbox copy is counted only in
// the sandbox. Campaign-neutral: no scene, actor or plot name.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, onStart } from "./table.js";   // which window acts as the table (#135)
import * as E from "./food-engine.js";
import { FLAG as MOUNT_FLAG } from "./mount-engine.js";
import { activeSpace, modeOfSpace, helperJournalName, isSandboxActor } from "./space.js";
import { playersOf, gmPC, gmUser, gmPCPlayerOnline, isTutorialCopy, claimUserOf } from "./party.js";

export const BUILD = "food 2026-12-31, a spell's steed eats nothing (#176)";
const ROLLED = "malusFoodRolled";
const MACHINE = { "malus-narrator": { machine: true } };   // a post no person typed (chat-kind.js)
const lc = (s) => String(s ?? "").trim().toLowerCase();
const noCopy = (s) => String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim();
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const esc = (s) => String(s ?? "").replace(/[<>&]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[ch]);
const nameOf = (a) => noCopy(a?.name ?? "Someone");
const say = (line, space) => { try { globalThis.DMHelperWatch?.say?.(line, modeOfSpace(space)); } catch (e) { console.warn("Malus DM | food: digest", e); } };

// ---------- what counts as food (dm-kit/foundry/food-items.json, deployed to the world's dm-helper folder) ----------
let ITEMS = null;
export async function loadItems() {
  if (ITEMS) return ITEMS;
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/food-items.json?t=${Date.now()}`, { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    ITEMS = Array.isArray(j?.items) && j.items.length ? j.items : E.DEFAULT_ITEMS;
  } catch { ITEMS = E.DEFAULT_ITEMS; }
  return ITEMS;
}
const items = () => ITEMS ?? E.DEFAULT_ITEMS;
export function sheetOf(actor) {
  return E.sheetFood((actor?.items ?? []).map((i) => ({ id: i.id, name: i.name, qty: Number(i.system?.quantity?.value ?? 1) })), items());
}
const talent = (actor, name) => (actor?.items ?? []).some((i) => i.type === "talent" && lc(i.name).startsWith(lc(name)));
const stoneSoup = (a) => talent(a, "Stone Soup");

// ---------- the states ----------
const journalOf = (space) => game.journal.getName(helperJournalName(space));
export function spaceState(space) { return E.normSpace(journalOf(space)?.getFlag?.("world", E.SPACE_FLAG)); }
async function saveSpace(space, sp) {
  const j = journalOf(space);
  if (!j) throw new Error(`no "${helperJournalName(space)}" journal`);
  await j.setFlag("world", E.SPACE_FLAG, clone(sp));
}
const stateOf = (a) => E.norm(a?.getFlag?.("world", E.FLAG));
async function save(a, st) { await a.setFlag("world", E.FLAG, clone(st)); }

// ---------- who is counted ----------
// ctx from the DM Helper: {pcs: [actor] (this space's PCs), here: (actor) => bool, hirelings: [{actor, employer}],
// S, off, sph} (the calendar's day). Returns [{actor, kind, feeder, here}] in feeding order: each PC, then the
// hirelings and animals they feed. An animal: each PC's own mount (the system's mount link) and the ones added by
// food {op: "animal"}.
export function people(space, ctx, sp = spaceState(space)) {
  const out = [], seen = new Set();
  const test = new Set(space === "sandbox" ? sp.testHere : []);   // the PC step's copies, at the table with nobody playing
  const here = (a) => (test.size ? test.has(a.id) : !!ctx.here?.(a));   // in the PC step only its own copies are at the table
  const add = (p) => { if (p.actor && !seen.has(p.actor.id)) { seen.add(p.actor.id); out.push(p); } };
  for (const a of ctx.pcs ?? []) add({ actor: a, kind: "pc", feeder: a, here: here(a) });
  for (const h of ctx.hirelings ?? []) add({ actor: h.actor, kind: "hireling", feeder: h.employer ?? h.actor, here: true });
  for (const a of ctx.pcs ?? []) {
    const m = mountOf(a);
    if (m && !bySpell(m)) add({ actor: m, kind: "animal", feeder: a, here: here(a) });
    // the animals it owns besides (mounts #111: a pack mule bought at the market), wherever they wait
    for (const o of game.actors.filter((x) => x.getFlag?.("world", MOUNT_FLAG)?.owner === a.id && !x.getFlag("world", MOUNT_FLAG)?.dead && !bySpell(x) && !x.getFlag?.("world", "buildBin")))
      add({ actor: o, kind: "animal", feeder: a, here: here(a) });
  }
  for (const x of sp.animals) {
    const a = game.actors.get(x.id);
    const by = x.fedBy ? game.actors.get(x.fedBy) : null;
    if (a) add({ actor: a, kind: "animal", feeder: by ?? a, here: by && (ctx.pcs ?? []).some((p) => p.id === by.id) ? here(by) : true });
  }
  return out;
}
const bySpell = (m) => !!m?.getFlag?.("world", MOUNT_FLAG)?.spell;   // a steed a spell called up needs no food and no care (#176)
function mountOf(a) {
  const m = a?.system?.status?.mount ?? a?.system?.mount ?? null;
  const id = m?.id ?? (typeof m === "string" ? m : null);
  return id ? game.actors.get(id) ?? null : null;
}
const isAnimal = (p) => p.kind === "animal";
// the person a name means, among those counted (or any actor of the space by name)
function findPerson(list, name) {
  const n = lc(noCopy(name));
  if (!n) return null;
  return list.find((p) => p.actor.id === name) ?? list.find((p) => lc(nameOf(p.actor)) === n) ?? list.find((p) => lc(nameOf(p.actor)).startsWith(n))
    ?? list.find((p) => lc(nameOf(p.actor)).split(/\s+/)[0] === n.split(/\s+/)[0]) ?? null;
}
function whoList(list, who) {
  if (who === undefined || who === null || lc(who) === "all" || lc(who) === "everyone") return { list: list.filter((p) => p.here), missing: [] };
  const names = Array.isArray(who) ? who : String(who).split(/\s*,\s*|\s+and\s+/);
  const got = [], missing = [];
  for (const n of names.filter(Boolean)) { const p = findPerson(list, n); if (p) got.push(p); else missing.push(n); }
  return { list: got, missing };
}

// ---------- the players' windows ----------
// the user ids that see a PC's private lines: its players, else the GM window when that PC is played from it
function readersOf(a) {
  const base = isTutorialCopy(a) ? game.actors.get(a.getFlag("world", "tutorialOf")) ?? a : a;
  const ids = new Set([...playersOf(a), ...playersOf(base)].map((u) => u.id));
  const claim = claimUserOf(a);                 // the tutorial (#101): the login that claimed it, the GM window too
  if (claim) ids.add(claim.id);
  if (base.id === gmPC()?.id) { const g = gmUser(); if (g) ids.add(g.id); }
  return [...ids];
}
async function whisper(a, text) {
  const to = readersOf(a);
  if (!to.length || !text) return;
  try { await ChatMessage.create({ content: `<p>${esc(text)}</p>`, speaker: { alias: "Food and water" }, whisper: to, flags: MACHINE }); }
  catch (e) { console.warn("Malus DM | food: private line", e); }
}
async function chat(text, alias = "Food and water") {
  try { await ChatMessage.create({ content: `<p>${esc(text)}</p>`, speaker: { alias }, flags: MACHINE }); }
  catch (e) { console.warn("Malus DM | food: chat line", e); }
}

// ---------- the dawns ----------
const spaceOfActor = (a) => (isSandboxActor(a) ? "sandbox" : "campaign");
function infoFor(p, sp) {
  const fs = sheetOf(p.feeder), own = sheetOf(p.actor);
  return { on: sp.on, food: fs.food, stoneSoup: stoneSoup(p.actor), water: sp.water, need: E.waterNeed(sp), cap: own.water, from: p.feeder.id !== p.actor.id ? nameOf(p.feeder) : null };
}
async function eatOne(feeder) {
  const r = E.pickRation(sheetOf(feeder));
  const it = r ? feeder.items.get(r.id) : null;
  if (!it) return false;
  await it.update({ "system.quantity.value": Math.max(0, Number(it.system?.quantity?.value ?? 1) - 1) });
  return true;
}

// Walk the dawns in (from, to] of a space: what each counted person eats and drinks, the tests that fall due.
// dry: only find the first dawn at which a PC's test falls due (nothing is written). Returns
// {lines: [{t, line}], stop: dawn | null, waits: [names]}.
async function walk(space, from, to, ctx, { dry = false } = {}) {
  await loadItems();
  const sp = spaceState(space);
  const ks = E.dawnsIn(from, to, ctx.S ?? 86400, ctx.off ?? 0, E.DAWN_HOUR, ctx.sph ?? 3600);
  const out = { lines: [], stop: null, waits: [] };
  if (!ks.length) return out;
  const list = people(space, ctx, sp);
  const sim = new Map();                         // dry: the states and sheets as they would be
  const st0 = (a) => (sim.has(a.id) ? sim.get(a.id).st : stateOf(a));
  const have = (a) => (sim.has(`food:${a.id}`) ? sim.get(`food:${a.id}`) : sheetOf(a).food);
  let stock = sp.stock;
  for (const k of ks) {
    const counting = E.counts(sp, k);
    const bits = [];
    for (const p of list) {
      const a = p.actor;
      let st = st0(a);
      if (sp.on && !counting) continue;         // the first dawn after switching on, under 12 hours in: nothing yet
      if (!counting) {                          // not counted: fed where food is sold; a spell ends after a full day (decision 11)
        if (!E.inSpell(st) && !st.wait.length) continue;
        if (sp.since !== null && k - sp.since < E.FIRST_AFTER) continue;
        const r = E.dawn(st, { k, S: ctx.S, town: true });
        if (dry) { sim.set(a.id, { st: r.st }); continue; }
        await save(a, r.st);
        if (r.ended) { await clearEffects(a); bits.push(`${nameOf(a)}: a full day fed, the hunger and thirst penalties lift`); await whisper(a, `${nameOf(a)} has eaten and drunk a full day: the hunger and thirst penalties are gone.`); }
        continue;
      }
      if (p.kind === "pc" && !p.here) {         // an away player's PC is never counted; a test waiting for them is dropped
        if (st.wait.length && !dry) { st.wait = []; await save(a, st); bits.push(`${nameOf(a)}: away, not counted (a waiting test dropped)`); }
        continue;
      }
      const info = infoFor(p, sp);
      const r = E.dawn(st, { k, S: ctx.S, stoneSoup: info.stoneSoup, have: have(p.feeder), grazing: isAnimal(p) && sp.grazing, animal: isAnimal(p),
        water: sp.water, need: info.need, cap: info.cap, stock });
      stock = Math.max(0, stock - r.take.stock);
      if (dry) {
        sim.set(a.id, { st: r.st });
        if (r.take.food) sim.set(`food:${p.feeder.id}`, have(p.feeder) - 1);
        if (p.kind === "pc" && r.due.length && out.stop === null) out.stop = k;
        continue;
      }
      if (r.take.food) await eatOne(p.feeder);
      st = r.st;
      if (r.ended) await clearEffects(a);
      const waits = [];
      if (p.kind === "pc") {
        for (const t of r.due) { st = E.addWait(st, t, k); waits.push(E.waitOf(st, t.need)); }
        await save(a, st);
      } else {
        await save(a, st);
        for (const t of r.due) {               // a hireling's or an animal's test, rolled by code in the open
          st = E.addWait(st, t, k);
          await save(a, st);
          const line = await applyResult(a, t.need, await rollNPC(a, E.waitOf(st, t.need)), space, { quiet: true });
          if (line) bits.push(line.replace(/^\[Food and water, from the DM Helper: /, "").replace(/ Already done by code[^\]]*\]$/, "").replace(/\]$/, ""));
          st = stateOf(a);
        }
      }
      const left = E.daysLeft(st, infoFor(p, sp));
      const words = E.dawnBits(r, { left: { food: left.food, water: left.water ?? undefined }, from: info.from }).filter(Boolean);
      bits.push(`${nameOf(a)}${p.kind === "hireling" ? " (hireling)" : isAnimal(p) ? " (animal)" : ""}: ${words.join(", ")}`);
      for (const w of waits) {
        bits.push(`${nameOf(a)}'s Endurance test is waiting for their player: ${E.testText(w)}. It opens on their screen; pass waits until it is rolled`);
        out.waits.push(nameOf(a));
      }
      if (p.kind === "pc") await whisper(a, E.playerLine(nameOf(a), r, left, waits));
    }
    // a day's care for each owned animal (mounts #111, Up in Arms): with the food count, at the same dawn (mount.js)
    if (counting && !dry && globalThis.MalusMount?.careDawn) {
      try { bits.push(...(await globalThis.MalusMount.careDawn({ people: list, hard: sp.care }))); } catch (e) { console.warn("Malus DM | food: animal care", e); }
    }
    if (bits.length && !dry) out.lines.push({ t: k, line: `Food and water at dawn (${ctx.dateOf ? ctx.dateOf(k) : "06:00"}): ${bits.join("; ")}.` });
    if (dry && out.stop !== null) break;
  }
  if (!dry && stock !== sp.stock) { sp.stock = stock; await saveSpace(space, sp); }
  return out;
}

// Before a pass: refused while a PC's test waits and the stretch crosses a dawn; else the first dawn a PC's test falls
// due in it (pass stops there). Returns {refuse: text} | {stop: dawn | null}.
export async function plan(space, from, to, ctx) {
  const sp = spaceState(space);
  if (!sp.on || !(to > from)) return { stop: null };
  const ks = E.dawnsIn(from, to, ctx.S ?? 86400, ctx.off ?? 0, E.DAWN_HOUR, ctx.sph ?? 3600);
  if (!ks.length) return { stop: null };
  const waiting = people(space, ctx, sp).filter((p) => p.kind === "pc" && p.here && stateOf(p.actor).wait.length);
  if (waiting.length) {
    return { refuse: `Refused: ${waiting.map((p) => `${nameOf(p.actor)}'s Endurance test against ${stateOf(p.actor).wait.map((w) => (w.need === "water" ? "thirst" : "hunger")).join(" and ")}`).join("; ")} ` +
      `still waits for its player (it is open on their screen; /food opens it again). Time does not pass the next dawn until it is rolled; a pass that stays before dawn is fine.` };
  }
  const r = await walk(space, from, to, ctx, { dry: true });
  return { stop: r.stop };
}
// The dawns of a stretch, for real (pass before it moves the clock; tick after a hand moved it). Returns [{t, line}].
export async function days(space, from, to, ctx) {
  if (!journalOf(space)?.getFlag?.("world", E.SPACE_FLAG)) return [];   // never switched on in this space
  const sp = spaceState(space);
  const last = sp.last ?? from ?? to;
  if (to <= last) {                              // time went back: nothing is undone
    if (to < last) { sp.last = to; await saveSpace(space, sp); }
    return [];
  }
  const start = from === null || from === undefined ? last : Math.max(from, last);
  const r = await walk(space, start, to, ctx);
  const sp2 = spaceState(space);
  sp2.last = to;
  await saveSpace(space, sp2);
  return r.lines;
}

// ---------- the system's effects and the damage ----------
const effectsOf = (a, key) => (a?.effects ?? []).filter((e) => e.statuses?.has?.(key) || e.getFlag?.("wfrp4e", "key") === key ||
  lc(e.name) === lc(E.effectName(key)));
const hasEffect = (a, key) => effectsOf(a, key).length > 0;
async function addEffect(a, key) {
  if (hasEffect(a, key)) return;
  if (typeof a.addSystemEffect === "function") { await a.addSystemEffect(key); return; }
  const data = clone(game.wfrp4e?.config?.systemEffects?.[key]);
  if (!data) throw new Error(`the system has no effect "${key}"`);
  data.statuses = [key];
  await a.createEmbeddedDocuments("ActiveEffect", [data]);
}
async function removeEffect(a, key) {
  if (!hasEffect(a, key)) return;
  if (typeof a.removeSystemEffect === "function") { try { await a.removeSystemEffect(key); } catch {} }
  const left = effectsOf(a, key).map((e) => e.id);
  if (left.length) await a.deleteEmbeddedDocuments("ActiveEffect", left);
}
async function clearEffects(a) { for (const key of [...E.EFFECTS.food, ...E.EFFECTS.water]) await removeEffect(a, key); }
const woundsOf = (a) => Number(a?.system?.status?.wounds?.value ?? 0);
// 1d10 less Toughness Bonus, armour ignored, at least 1 (Core p. 181), rolled in the open; 0 Wounds is Prone (p. 172)
async function damage(a, need) {
  const roll = await new Roll("1d10").roll({ allowInteractive: false });
  try { await roll.toMessage({ speaker: { alias: nameOf(a) }, flavor: `${need === "water" ? "Thirst" : "Starvation"}: 1d10 Wounds, less Toughness Bonus, armour ignored, at least 1 (Core p. 181)` }, { rollMode: "publicroll" }); }
  catch (e) { console.warn("Malus DM | food: damage card", e); }
  const tb = Number(a.system?.characteristics?.t?.bonus ?? 0), die = Number(roll.total);
  const lost = E.woundsLost(die, tb), before = woundsOf(a), after = Math.max(0, before - lost);
  await a.update({ "system.status.wounds.value": after });
  if (after < before && Number(a.system?.status?.advantage?.value ?? 0) > 0) { try { await a.setAdvantage?.(0); } catch {} }
  if (before > 0 && after === 0 && !a.hasCondition?.("prone")) { try { await a.addCondition("prone"); } catch {} }
  return { die, tb, lost, before, after, over: Math.max(0, lost - before) };
}
// a hireling's or an animal's test, in the open: Endurance if they have it, else Toughness
async function rollNPC(a, w) {
  const name = game.i18n.localize("NAME.Endurance");
  const opts = { skipDialog: true, skipTargets: true, fields: { difficulty: w.diff, rollMode: "publicroll" }, appendTitle: ` - ${w.need === "water" ? "Thirst" : "Hunger"}` };
  const has = (a.itemTypes?.skill ?? []).some((s) => s.name === name);
  const t = has ? await a.setupSkill(name, opts) : await a.setupCharacteristic("t", opts);
  const f = FORCED.length ? FORCED.shift() : null;            // the PC step's forced die
  if (f?.roll != null && t?.preData) t.preData.roll = Number(f.roll);
  await t?.roll?.();
  return { ok: !!t?.succeeded, sl: Number(t?.result?.SL ?? 0), what: E.testText(w) };
}
// a rolled test: the effect, the damage, the lines. Returns the DM's line.
async function applyResult(a, need, t, space, { quiet = false } = {}) {
  const st = stateOf(a), w = E.waitOf(st, need);
  if (!w) return null;
  const r = E.result(st, need, t);
  await save(a, r.st);
  for (const k of r.remove) await removeEffect(a, k);
  if (r.add) await addEffect(a, r.add);
  const dmg = r.damage ? await damage(a, need) : null;
  let line = E.resultLine(nameOf(a), need, { ...t, what: t.what ?? E.testText(w) }, r, dmg);
  if (dmg?.over) line = line.replace(/\. Core p\. 181\./, `. ${dmg.over} more than the Wounds left: by Core p. 172 that is a Critical Wound, yours to roll. Core p. 181.`);
  const pub = t.ok ? `${nameOf(a)} holds out against the ${need === "water" ? "thirst" : "hunger"}.`
    : `${nameOf(a)} weakens from ${need === "water" ? "thirst" : "hunger"}: ${E.effectName(r.add)}${dmg ? `, ${dmg.lost} Wound${dmg.lost === 1 ? "" : "s"} lost` : ""}.`;
  await chat(pub);
  if (!quiet) say(line, space);
  return line;
}

// ---------- a PC's test: opened in the window that plays them, applied on the table GM's ----------
const opening = new Set();
const FORCED = [];
// the PCs this window plays: a player's own PC and its sandbox copy; on the GM window the PC played from it while its
// own player login is off
function minePCs() {
  const out = [];
  if (game.user.name === "Claude") return out;
  if (!game.user.isGM) {
    for (const a of game.actors) if (a.type === "character" && a.testUserPermission(game.user, "OWNER")) out.push(a);
    return out;
  }
  const g = gmPC();
  if (g && !gmPCPlayerOnline() && tableGM()) {
    out.push(g);
    for (const a of game.actors) if (isTutorialCopy(a) && a.getFlag("world", "tutorialOf") === g.id) out.push(a);
  }
  return out;
}
async function openTest(a, w) {
  const key = `${a.id}:${w.need}`;
  if (opening.has(key)) return;
  opening.add(key);
  try {
    const name = game.i18n.localize("NAME.Endurance");
    const t = await a.setupSkill(name, { fields: { difficulty: w.diff }, skipTargets: true, appendTitle: ` - ${w.need === "water" ? "Thirst" : "Hunger"}` });
    if (!t) return;                               // closed: it waits; /food opens it again
    await t.roll();
    await a.setFlag("world", ROLLED, { need: w.need, ok: !!t.succeeded, sl: Number(t.result?.SL ?? 0), roll: t.result?.roll ?? null,
      target: t.result?.target ?? null, at: Date.now(), by: game.user.id });
  } catch (e) { console.warn("Malus DM | food: test", e); }
  finally { opening.delete(key); }
}
function offerMine() {
  for (const a of minePCs()) {
    const st = stateOf(a);
    if (spaceState(spaceOfActor(a)).testHere.includes(a.id)) continue;   // the PC step rolls for it
    if (a.getFlag("world", ROLLED)) continue;      // rolled, not yet applied
    for (const w of st.wait) openTest(a, w);
  }
}
const applying = new Set();
async function applyRolled(a) {
  if (!tableGM() || applying.has(a.id)) return;
  const got = a.getFlag("world", ROLLED);
  if (!got) return;
  applying.add(a.id);
  try {
    await a.unsetFlag("world", ROLLED);
    const space = spaceOfActor(a);
    await applyResult(a, got.need, { ok: !!got.ok, sl: Number(got.sl ?? 0) }, space);
  } catch (e) { console.warn("Malus DM | food: apply", e); }
  finally { applying.delete(a.id); }
}

// ---------- the strip and /food ----------
const DOC = () => globalThis.document ?? null;
function stripEl() {
  const d = DOC();
  if (!d) return null;
  let el = d.getElementById("malus-food");
  if (!el) { el = d.createElement("div"); el.id = "malus-food"; d.body.appendChild(el); }
  return el;
}
export function stripFor(a) {
  if (!a) return null;
  const sp = spaceState(spaceOfActor(a));
  return E.strip(stateOf(a), { ...infoFor({ actor: a, feeder: a }, sp) });
}
let stripTimer = null;
function drawStrip() {
  stripTimer = null;
  const el = stripEl();
  if (!el) return;
  const pcs = minePCs();
  const active = activeSpace();
  const a = pcs.find((x) => spaceOfActor(x) === active) ?? null;
  const s = a ? stripFor(a) : null;
  if (!s) { el.hidden = true; el.textContent = ""; return; }
  el.hidden = false;
  el.dataset.tone = s.tone;
  el.textContent = s.text;
}
const redraw = () => { if (!stripTimer) stripTimer = setTimeout(drawStrip, 300); };
const CSS = `
  #malus-food{position:fixed;top:34px;left:50%;transform:translateX(-50%);z-index:63;padding:2px 10px;background:#1b1410d0;color:#e8dcc4;
    border:1px solid #6a4a3a;border-radius:8px;font-family:Signika,sans-serif;font-size:12px;white-space:nowrap;pointer-events:none;box-shadow:0 2px 6px #0007}
  #malus-food[hidden]{display:none}
  #malus-food[data-tone="amber"]{border-color:#c8902a;color:#f3cf86}
  #malus-food[data-tone="red"]{border-color:#b03a2e;color:#ff9c8f}`;

export async function foodCommand() {
  await loadItems();
  const pcs = minePCs();
  const a = pcs.find((x) => spaceOfActor(x) === activeSpace()) ?? pcs[0] ?? null;
  if (!a) { ui.notifications?.info?.("This login plays no character."); return null; }
  const sp = spaceState(spaceOfActor(a)), st = stateOf(a), s = stripFor(a);
  const info = infoFor({ actor: a, feeder: a }, sp), left = E.daysLeft(st, info);
  const lines = s ? [s.text,
    `Food on your sheet: ${left.food} day${left.food === 1 ? "" : "s"}${info.stoneSoup ? " (Stone Soup: half a ration a day)" : ""}.`,
    sp.water === "scarce" ? `Water is scarce: ${E.gal(info.need)} a day; your containers hold ${E.gal(st.skins === null ? info.cap : Math.min(st.skins, info.cap))}.` : "Water: free from streams and wells.",
    ...st.wait.map((w) => `Your Endurance test waits: ${E.testText(w)}. It opens now.`)]
    : ["Food and water are not being counted here: somewhere food is sold, or the DM has not switched it on."];
  await ChatMessage.create({ speaker: { alias: `Food and water: ${nameOf(a)}` }, whisper: [game.user.id],
    content: `<div class="malus-food"><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`, flags: { world: { malusDM: true }, ...MACHINE } });
  for (const w of st.wait) openTest(a, w);
  return lines;
}

// ---------- the DM's verb: DM Helper food ----------
const nf = (n) => `${n} day${n === 1 ? "" : "s"}`;
function personLine(p, sp) {
  const a = p.actor, st = stateOf(a), info = infoFor(p, sp), left = E.daysLeft(st, info);
  const bits = [];
  if (p.kind === "pc" && !p.here) bits.push("away: not counted");
  if (isAnimal(p) && sp.grazing) bits.push("grazing");
  else bits.push(st.noFood ? `no food, day ${st.noFood}` : `food ${nf(left.food)}${info.from ? ` (from ${info.from}'s sheet)` : ""}`);
  if (!isAnimal(p)) bits.push(sp.water !== "scarce" ? "water fine" : st.noWater ? `no water, day ${st.noWater}` : `water ${nf(left.water)}`);
  for (const k of [...E.EFFECTS.food, ...E.EFFECTS.water]) if (hasEffect(a, k)) bits.push(E.effectName(k));
  for (const w of st.wait) bits.push(`test waiting: ${E.testText(w)}`);
  if (st.half) bits.push("half a ration left (Stone Soup)");
  const tal = ["Stone Soup", "Fisherman", "Hunter's Eye"].filter((t) => talent(a, t));
  if (tal.length) bits.push(`has ${tal.join(", ")}`);
  return `- ${nameOf(a)}${p.kind === "hireling" ? " (hireling)" : isAnimal(p) ? " (animal)" : ""}: ${bits.join("; ")}.`;
}
const TALENTS = "Fisherman (Core p. 138) feeds its owner and as many others as its level, with a large enough body of water and an hour or so, no test; " +
  "Hunter's Eye (p. 139) the same in well-stocked lands with time and the right gear. Only when you say there is water or game: then food {op: \"fed\"}. Stone Soup (p. 145) is applied by code.";
export function statusText(space, ctx) {
  const sp = spaceState(space), list = people(space, ctx, sp);
  return [E.spaceText(sp), ...(sp.on ? list.map((p) => personLine(p, sp)) : [])].join("\n");
}
export function statusLine(space, ctx) {
  const sp = spaceState(space);
  if (!sp.on) return "";
  const list = people(space, ctx, sp).filter((p) => p.kind === "pc" && p.here);
  const bit = (p) => {
    const st = stateOf(p.actor), left = E.daysLeft(st, infoFor(p, sp));
    const w = st.wait.length ? ", test waiting" : "";
    return `${nameOf(p.actor)} ${st.noFood ? `no food day ${st.noFood}` : `food ${nf(left.food)}`}${sp.water === "scarce" ? `, ${st.noWater ? `no water day ${st.noWater}` : `water ${nf(left.water)}`}` : ""}${w}`;
  };
  return `Food and water: counted${sp.water === "scarce" ? ", water scarce" : ""}: ${list.map(bit).join("; ") || "nobody here"} (food {op: "status"}).`;
}
export function dueText(a) { return E.dueText(stateOf(a)); }
// the travel answers: whether it counts, and who is short for the days ahead (decision 13)
export function travelLines(space, ctx, days = 0, { arrival = false } = {}) {
  const sp = spaceState(space), out = [];
  if (!sp.on) out.push(`Food and water are not counted now. Away from anywhere that sells food (the road, the wilds, underground, at sea): > Do: DM Helper food {"op": "on", "why": "..."}.`);
  else out.push(`${E.spaceText(sp)} Where food is sold again: food {op: "off", why}.`);
  if (arrival && sp.on) out.push("Arriving where food is sold: switch food and water off (food {op: \"off\", why}).");
  if (days > 0) {
    const list = people(space, ctx, sp).filter((p) => p.here);
    const eaters = new Map();
    for (const p of list) eaters.set(p.feeder.id, (eaters.get(p.feeder.id) ?? 0) + (isAnimal(p) && sp.grazing ? 0 : 1));
    const rows = [];
    for (const p of list) {
      if (p.feeder.id !== p.actor.id) continue;   // a hireling or an animal fed from someone's sheet counts among that one's eaters
      const own = sheetOf(p.actor);
      rows.push({ who: nameOf(p.actor), food: own.food, eaters: Math.max(1, eaters.get(p.actor.id) ?? 1), stoneSoup: stoneSoup(p.actor), cap: own.water,
        skins: stateOf(p.actor).skins, animal: isAnimal(p) });
    }
    const short = E.shortfall(rows, days, sp);
    if (short.length) out.push(`For ${nf(days)} on the road (food 1 a day each; ${sp.water === "scarce" ? `water ${E.gal(E.waterNeed(sp))} a day` : "water free"}):`, ...short, "Let the world say it before they set out (an innkeeper names the road's length, a stable hand asks about feed). Whether to buy more is the players'.");
    else out.push(`For ${nf(days)} on the road: everyone carries enough food${sp.water === "scarce" ? " and water" : ""}.`);
    const tal = list.flatMap((p) => ["Fisherman", "Hunter's Eye", "Stone Soup"].filter((t) => talent(p.actor, t)).map((t) => `${nameOf(p.actor)} has ${t}`));
    if (tal.length) out.push(`${tal.join("; ")}. ${TALENTS}`);
  }
  return out;
}

const OPS = "food ops: status | on {why} | off {why} | water {scarce, why, heat?, crew?} | fill {who?, days?} | stock {water: gallons (adds), set?: gallons} | " +
  "fed {who: \"all\" | [names], why, water?} | forage {kind: forage | hunt | camp, sl} | skip {who} | share {from, to, days} | animal {who, fed_by, stop?} | grazing {on} | care {hard: average | challenging | off, why}";
// act(space, args, ctx): ctx as people() takes, plus now (game seconds)
export async function act(space, a = {}, ctx = {}) {
  await loadItems();
  const op = lc(a.op ?? "status");
  const now = Number.isFinite(ctx.now) ? ctx.now : game.time.worldTime;
  const sp = spaceState(space);
  const list = people(space, ctx, sp);
  const refuseAway = (p) => (p.kind === "pc" && !p.here ? `${nameOf(p.actor)}'s player is away: an away player's character is never counted.` : null);
  switch (op) {
    case "status": return statusText(space, ctx);
    case "on": {
      if (sp.on) return `Already counted${sp.why ? ` (${sp.why})` : ""}. ${E.spaceText(sp)}`;
      Object.assign(sp, { on: true, why: String(a.why ?? ""), since: now, last: now });
      await saveSpace(space, sp);
      return [`Food and water are counted from now${sp.why ? ` (${sp.why})` : ""}: at each dawn one day's food comes off each sheet by itself, and a day without food or water counts toward the book's Endurance tests (Core p. 181). The first dawn counts once 12 hours have passed (a reading).`,
        E.spaceText(sp), ...list.map((p) => personLine(p, sp))].join("\n");
    }
    case "off": {
      if (!sp.on) return "Food and water are not being counted.";
      Object.assign(sp, { on: false, why: String(a.why ?? ""), since: now });
      await saveSpace(space, sp);
      const hungry = list.filter((p) => E.inSpell(stateOf(p.actor)));
      return `Food and water are no longer counted${sp.why ? ` (${sp.why})` : ""}: where food is sold the party is fed. ` +
        (hungry.length ? `Still under hunger or thirst: ${hungry.map((p) => nameOf(p.actor)).join(", ")}: no more tests, and their penalties lift after one full day fed (a table rule).` : "Nobody is going without.");
    }
    case "water": {
      if (a.scarce === undefined && a.heat === undefined && a.crew === undefined) return `water: say scarce: true or false (and why); heat, crew too. ${E.spaceText(sp)}`;
      if (a.scarce !== undefined) { sp.water = a.scarce ? "scarce" : "free"; sp.waterWhy = String(a.why ?? ""); }
      if (a.heat !== undefined) sp.heat = !!a.heat;
      if (a.crew !== undefined) sp.crew = !!a.crew;
      await saveSpace(space, sp);
      return `${E.spaceText(sp)}${sp.water === "scarce" ? " Water now comes from each one's own skins, then the party's water (food {op: \"stock\"}); fill {} when they reach water." : ""}`;
    }
    case "fill": {
      const { list: got, missing } = whoList(list, a.who);
      const d = Number(a.days);
      for (const p of got) {
        const st = stateOf(p.actor);
        if (d > 0) st.waterFor = { at: now, until: now + Math.round(d) * (ctx.S ?? 86400) };
        else st.skins = null;
        await save(p.actor, st);
      }
      return `${d > 0 ? `Water found for ${nf(Math.round(d))}` : "Every skin filled"}: ${got.map((p) => nameOf(p.actor)).join(", ") || "nobody"}.${missing.length ? ` Not counted, so not filled: ${missing.join(", ")}.` : ""}`;
    }
    case "stock": {
      if (a.set !== undefined) sp.stock = Math.max(0, Number(a.set) || 0);
      else if (a.water !== undefined) sp.stock = Math.max(0, sp.stock + (Number(a.water) || 0));
      else return `stock: water: <gallons> adds to the party's water (a Barrel of Fresh Water holds 32, Sea of Claws); set: <gallons> sets it. Now: ${E.gal(sp.stock)}.`;
      await saveSpace(space, sp);
      return `The party's water: ${E.gal(sp.stock)}. It is drunk after each one's own skins run dry.`;
    }
    case "fed": {
      const { list: got, missing } = whoList(list, a.who ?? "all");
      if (!got.length) return `fed: nobody counted by those names (${missing.join(", ")}).`;
      for (const p of got) {
        const away = refuseAway(p);
        if (away) continue;
        const st = stateOf(p.actor);
        st.fed = { at: now, water: !!a.water, food: true, why: String(a.why ?? "") };
        await save(p.actor, st);
      }
      return `Fed today${a.water ? ", with water" : ""}${a.why ? ` (${a.why})` : ""}: ${got.filter((p) => !refuseAway(p)).map((p) => nameOf(p.actor)).join(", ")}. Nothing comes off their sheets at the next dawn.` +
        `${missing.length ? ` Not counted: ${missing.join(", ")}.` : ""}`;
    }
    case "forage": return E.forageFeeds(a.kind, a.sl).text;
    case "skip": {
      const p = findPerson(list, a.who);
      if (!p) return `skip: nobody counted called "${a.who ?? ""}".`;
      const away = refuseAway(p); if (away) return away;
      const st = stateOf(p.actor);
      st.skip = { at: now };
      await save(p.actor, st);
      return `${nameOf(p.actor)} goes without food today, as their player said: nothing comes off their sheet at the next dawn, and it counts as a day without food.`;
    }
    case "share": {
      const from = findPerson(list, a.from) ?? null, to = findPerson(list, a.to) ?? null;
      if (!from || !to) return `share needs from and to: two of the people counted (${list.map((p) => nameOf(p.actor)).join(", ")}).`;
      const n = Math.max(1, Math.round(Number(a.days ?? 1)));
      let moved = 0;
      for (let i = 0; i < n; i++) {
        const r = E.pickRation(sheetOf(from.actor));
        const it = r ? from.actor.items.get(r.id) : null;
        if (!it) break;
        const same = to.actor.items.find((x) => x.name === it.name);
        await it.update({ "system.quantity.value": Number(it.system?.quantity?.value ?? 1) - 1 });
        if (same) await same.update({ "system.quantity.value": Number(same.system?.quantity?.value ?? 0) + 1 });
        else { const d = it.toObject(); delete d._id; d.system.quantity.value = 1; await to.actor.createEmbeddedDocuments("Item", [d]); }
        moved++;
      }
      if (!moved) return `${nameOf(from.actor)}'s sheet holds no food to share.`;
      return `${nameOf(from.actor)} gave ${nf(moved)} of food to ${nameOf(to.actor)}, as the player said (sheets changed).`;
    }
    case "animal": {
      const want = String(a.who ?? "");
      const actor = game.actors.get(want) ?? game.actors.find((x) => lc(x.name) === lc(want)) ?? game.actors.find((x) => lc(x.name).startsWith(lc(want)) && isSandboxActor(x) === (space === "sandbox"));
      if (!actor) return `animal: no actor "${want}" (the animal's own sheet, a horse or a mule from the bestiary).`;
      sp.animals = sp.animals.filter((x) => x.id !== actor.id);
      if (a.stop === true) { await saveSpace(space, sp); return `${actor.name} is no longer counted.`; }
      const by = a.fed_by ?? a.fedBy;
      const feeder = by ? findPerson(list.filter((p) => p.kind === "pc"), by) : null;
      if (by && !feeder) return `animal: fed_by must be a PC of this space ("${by}" is none).`;
      sp.animals.push({ id: actor.id, name: actor.name, fedBy: feeder?.actor.id ?? null });
      await saveSpace(space, sp);
      return `${actor.name} is counted${feeder ? `, fed from ${nameOf(feeder.actor)}'s sheet` : ""} when grazing is off (Enemy in Shadows: characters and their mounts eat 1 Encumbrance of food a day). Grazing is ${sp.grazing ? "on" : "off"}.`;
    }
    case "care": {                          // onerous going for the animals (mounts #111, Up in Arms "Mounted Combat")
      const h = lc(a.hard ?? "");
      if (!["average", "challenging", "off", "none", ""].includes(h)) return 'care: hard is "average" or "challenging" (a long campaign, poor grazing: each owned animal\'s carer owes one Animal Care test a day), or "off".';
      sp.care = h === "average" || h === "challenging" ? h : null;
      sp.careWhy = String(a.why ?? "");
      await saveSpace(space, sp);
      return sp.care ? `The going is onerous for the animals${sp.careWhy ? ` (${sp.careWhy})` : ""}: at each dawn each owned animal's carer owes an ${sp.care === "average" ? "Average (+20)" : "Challenging (+0)"} Animal Care test (Up in Arms); a failure, or no carer with Animal Care, is the animal's Challenging (+0) Endurance test.`
        : "The going is easy again: an Animal Care advance covers each owned animal's needs, with no test.";
    }
    case "grazing": {
      if (a.on === undefined) return `grazing: on: true where there is grass, false where nothing grows (underground, snow, at sea, a siege). Now ${sp.grazing ? "on" : "off"}.`;
      sp.grazing = !!a.on;
      await saveSpace(space, sp);
      return `Grazing ${sp.grazing ? "on: the animals feed themselves" : "off: the animals eat from their feeders' sheets"}.`;
    }
    default: return OPS;
  }
}

// ---------- wiring ----------
export function initFood() {
  if (globalThis.MalusFood) return;
  globalThis.MalusFood = { build: BUILD, act, plan, days, statusText, statusLine, dueText, travelLines, strip: stripFor, command: foodCommand,
    people, sheetOf, spaceState, engine: E,
    // the PC step (dm-kit/build-test/food): sandbox copies counted as at the table, and this window's forced dice
    test: { here: async (ids) => { const sp = spaceState("sandbox"); sp.testHere = (ids ?? []).map(String); await saveSpace("sandbox", sp); return sp.testHere; },
      force: (list) => { FORCED.length = 0; FORCED.push(...(list ?? [])); return FORCED.length; } } };
  const d = DOC();
  if (d) { const style = d.createElement("style"); style.textContent = CSS; d.head.appendChild(style); }
  Hooks.on("updateActor", (a, ch) => {
    redraw();
    const w = ch?.flags?.world ?? {};
    if (ROLLED in w || `-=${ROLLED}` in w) { if (a.getFlag("world", ROLLED)) applyRolled(a); }
    if (E.FLAG in w) setTimeout(offerMine, 500);
  });
  for (const h of ["updateItem", "createItem", "deleteItem", "updateJournalEntry", "canvasReady", "updateScene", "createActiveEffect", "deleteActiveEffect"]) Hooks.on(h, redraw);
  Hooks.on("chatMessage", (log, message) => {
    if (!/^\/food\b/i.test(String(message ?? "").trim())) return;
    foodCommand().catch((e) => console.error("Malus DM | /food", e));
    return false;
  });
  const register = (cc) => {
    try {
      cc?.register?.({ name: "/food", module: "malus-narrator", description: "Your character's food and water (only you)",
        icon: "<i class='fas fa-bread-slice'></i>", requiredRole: "NONE", callback: () => { foodCommand().catch(() => {}); return {}; } });
    } catch (e) { console.warn("Malus DM | /food not registered with Chat Commander", e); }
  };
  if (game.chatCommands) register(game.chatCommands);
  Hooks.on("chatCommandsReady", register);
  loadItems().then(() => { drawStrip(); setTimeout(() => onStart(offerMine), 4000); });
  onStart(() => setTimeout(() => { if (tableGM()) for (const a of game.actors) if (a.getFlag("world", ROLLED)) applyRolled(a); }, 5000));
  console.log("Malus DM | food and water ready");
}
