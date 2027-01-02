// Malus Narrator: disease, injuries and healing, in Foundry (issue #94 Build 1, 2026-12-16).
// Brief: project-files/briefs/disease-and-healing.md in the repo. The rules are the engine (sick-engine.js, pure,
// tested); this file is its hands in Foundry:
//   - the days: the DM Helper's pass walks the dawns before it moves the clock (plan(), days()), its tick after a hand
//     on the calendar. Each disease and injury on a counted sheet gets the system's own decrement() once a dawn (a span
//     in hours, minutes or weeks by the game clock). Counted: each PC in the game, each employed hireling, each
//     recurring NPC (a living NPC card that names a sheet of their own; the bridge lists them, GET /recurring).
//   - a disease's last day with the Lingering symptom, and a symptom's daily step (symptoms.json): a test through the
//     test engine (tests.js). A PC's is owed and pass stops at that dawn; a hireling's is rolled in the open, a
//     recurring NPC's to the hidden Claude login alone.
//   - the night's rest: pass's rest word (easy, sleep, rough; easy: names). One dawn: each wounded PC gets an offer (an
//     owed Endurance test, "Rest", that heals when rolled); several dawns: code rolls each night in the open.
//   - the Heal skill: a "> Test for <PC>: Heal, ..., on <patient>[, staunch | dressed | tend]" roll is applied in the
//     table GM's window and its roll turn says what it did; an NPC healer is the DM Helper's roll {on}.
//   - "> Heal: <token>, N[, reason]": Wounds given back by a line (fight.js reads it).
//   - globalThis.MalusSick for the DM Helper, panel.js and fight.js.
// State: flags.world.malusSick on each sheet ({day, offer, heal, tend, clock}); flags.world.dmHelperSick on the space's
// DM Helper journal ({last, testHere, told}). Two spaces (space.js). Campaign-neutral: no scene, actor or plot name.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import * as E from "./sick-engine.js";
import { dawnsIn, DAWN_HOUR } from "./food-engine.js";
import { modeOfSpace, helperJournalName, isSandboxActor, sceneSpace } from "./space.js";
import { isFight } from "./rounds-engine.js";
import { parseCoin, coinText } from "./shop-engine.js";
import { playersOf, gmPC, gmUser, isTutorialCopy, claimUserOf, isPC } from "./party.js";
import { sideAsk } from "./injury-side.js";   // a lost eye that came while its player was out (#207)

export const BUILD = "sick 2027-01-02, an injury whose side is still to be said #207; a Fumble is Astounding #159, a blow How Did That Miss? undid is off the fight's record #171; sea";
const BRIDGE = "http://127.0.0.1:30777";
const CHANNEL = "module.malus-narrator";
const MACHINE = { "malus-narrator": { machine: true } };   // a post no person typed (chat-kind.js)
const ASK = "sick", ASK_REST = "sick-rest";                // the test engine's askers
const lc = (s) => String(s ?? "").trim().toLowerCase();
const noCopy = (s) => String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim();
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const esc = (s) => String(s ?? "").replace(/[<>&]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[ch]);
const TS = () => globalThis.MalusTests;
const spaceOfActor = (a) => (isSandboxActor(a) ? "sandbox" : "campaign");
const say = (line, space) => { try { globalThis.DMHelperWatch?.say?.(line, modeOfSpace(space)); } catch (e) { console.warn("Malus DM | sick: digest", e); } };
const LOG = { lines: [], rolls: [], quiet: false };          // the PC step reads these; quiet: nothing to the DM
const TEST = { recurring: undefined, d10: [] };              // the PC step's and the node tests' stand-ins

// ---------- the symptoms table (dm-kit/foundry/symptoms.json, deployed to the world's dm-helper folder) ----------
let TABLE = null;
export async function loadTable() {
  if (TABLE) return TABLE;
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/symptoms.json?t=${Date.now()}`, { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    TABLE = Array.isArray(j?.symptoms) && j.symptoms.length ? j.symptoms : E.DEFAULT_SYMPTOMS;
  } catch { TABLE = E.DEFAULT_SYMPTOMS; }
  return TABLE;
}
const table = () => TABLE ?? E.DEFAULT_SYMPTOMS;
// the injuries table (dm-kit/foundry/injuries.json, Build 2): what each injury and Critical Wound is and bears on
let INJ = null;
export async function loadInjuries() {
  if (INJ) return INJ;
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/injuries.json?t=${Date.now()}`, { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    INJ = Array.isArray(j?.injuries) ? j.injuries : [];
  } catch { INJ = []; }
  return INJ;
}
const injRows = () => INJ ?? [];

// ---------- the states ----------
const journalOf = (space) => game.journal.getName(helperJournalName(space));
export function spaceState(space) {
  const s = journalOf(space)?.getFlag?.("world", E.SPACE_FLAG) ?? {};
  return { last: Number.isFinite(Number(s.last)) && s.last !== null ? Number(s.last) : null, testHere: [...(s.testHere ?? [])].map(String), told: [...(s.told ?? [])].map(String),
    jobs: [...(s.jobs ?? [])] };   // jobs: healers' visits billed and not yet paid (Build 2)
}
async function saveSpace(space, sp) {
  const j = journalOf(space);
  if (!j) throw new Error(`no "${helperJournalName(space)}" journal`);
  await j.setFlag("world", E.SPACE_FLAG, clone(sp));
}
const stateOf = (a) => E.norm(a?.getFlag?.("world", E.FLAG));
async function save(a, st) { await a.setFlag("world", E.FLAG, clone(st)); }

// ---------- a sheet's numbers ----------
const woundsOf = (a) => ({ value: Number(a?.system?.status?.wounds?.value ?? 0), max: Number(a?.system?.status?.wounds?.max ?? 0) });
const tbOf = (a) => Number(a?.system?.characteristics?.t?.bonus ?? 0);
const ibOf = (a) => Number(a?.system?.characteristics?.int?.bonus ?? 0);
const itemsOf = (a, type) => [...(a?.items ?? [])].filter((i) => i.type === type);
const diseasesOf = (a) => itemsOf(a, "disease").map((i) => ({ id: i.id, name: i.name, active: !!i.system?.duration?.active, symptoms: i.system?.symptoms?.value ?? "" }));
const soresOf = (a) => E.woundedSores(diseasesOf(a), table());
// an injury as code reads it: {id, name, kind, grade, t, set, helped, treated, permanent, left}
const injFlag = (i) => i?.getFlag?.("world", E.ITEM_FLAG) ?? i?.flags?.world?.[E.ITEM_FLAG] ?? {};
function injuryOf(i) {
  const k = E.injuryKind(i.name, injRows()), f = injFlag(i), n = Number(i.system?.duration?.value);
  const row = injRows().find((r) => lc(r.name) === lc(i.name)) ?? injRows().find((r) => !r.name && r.kind === k.kind && (r.grade ?? null) === (k.grade ?? null)) ?? null;
  return { id: i.id, name: i.name, ...k, t: Number.isFinite(Number(f.t)) ? Number(f.t) : null, set: !!f.set, helped: !!f.helped, treated: !!f.treated,
    permanent: !!f.permanent || k.kind === "amputation" || !!row?.permanent, left: Number.isFinite(n) && String(i.system?.duration?.value ?? "") !== "" ? n : null, penalty: row?.penalty ?? "", effect: row?.effect ?? "" };
}
const injuriesOf = (a) => itemsOf(a, "injury").map(injuryOf);
const stumpsOf = (a) => injuriesOf(a).filter((i) => i.kind === "amputation" && !i.treated).length;
const heldOf = (a) => E.heldBack({ wounded: soresOf(a).length, amputations: stumpsOf(a) });
const heldWords = (a) => E.heldText(soresOf(a), stumpsOf(a));
const hasFestering = (a) => itemsOf(a, "disease").some((i) => /^festering wound/i.test(i.name));
// going without food or water (food and water #80's own state on the sheet)
const fasting = (a) => { const f = a?.getFlag?.("world", "malusFood"); return !!f && (Number(f.noFood) > 0 || Number(f.noWater) > 0); };
const label = (p) => (p.kind === "pc" ? E.first(p.actor.name) : noCopy(p.actor.name));
const viewOf = (i) => ({ type: i.type, symptoms: i.system?.symptoms?.value ?? "", permanent: !!(i.system?.duration?.permanent) || (i.type === "injury" && injuryOf(i).permanent),
  bone: i.type === "injury" && injuryOf(i).kind === "broken" ? { grade: injuryOf(i).grade, set: injuryOf(i).set } : null,
  incubation: { value: i.system?.incubation?.value, unit: i.system?.incubation?.unit },
  duration: { value: i.system?.duration?.value, unit: i.type === "injury" ? (i.system?.duration?.unit || "days") : i.system?.duration?.unit, active: i.type === "injury" ? true : !!i.system?.duration?.active } });

// ---------- who is counted ----------
// ctx from the DM Helper (its foodCtx): {pcs, here: (actor) => bool, hirelings: [{actor}], S, off, sph, spm, dateOf}
async function recurringCards(space) {
  if (TEST.recurring !== undefined) { if (TEST.recurring === "down") throw new Error("the bridge did not answer"); return TEST.recurring ?? []; }
  const r = await fetch(`${BRIDGE}/recurring?mode=${modeOfSpace(space)}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`the bridge answered ${r.status}`);
  return (await r.json())?.cards ?? [];
}
// {list: [{actor, kind: "pc" | "hireling" | "npc", here}], notes: [text]}
export async function people(space, ctx = {}, { npcs = true } = {}) {
  const sp = spaceState(space), out = [], seen = new Set(), notes = [];
  const test = new Set(space === "sandbox" ? sp.testHere : []);   // the PC step's copies, at the table with nobody playing
  const here = (a) => (test.size ? test.has(a.id) : !!ctx.here?.(a));
  const add = (p) => { if (p.actor && !seen.has(p.actor.id)) { seen.add(p.actor.id); out.push(p); } };
  for (const a of ctx.pcs ?? []) add({ actor: a, kind: "pc", here: here(a) });
  for (const h of ctx.hirelings ?? []) add({ actor: h.actor, kind: "hireling", here: true });
  if (!npcs) return { list: out, notes };
  let cards = [];
  try { cards = await recurringCards(space); }
  catch (e) { notes.push("Recurring NPCs were not counted this time (the bridge did not answer): each catches up at the next run, counted once"); return { list: out, notes }; }
  const told = new Set(sp.told);
  for (const c of cards) {
    const want = lc(c.actor);
    const a = game.actors.find((x) => (space === "sandbox") === !!isSandboxActor(x) && lc(x.name) === want) ?? game.actors.get(c.actor);
    if (!a || seen.has(a.id) || isPC(a)) continue;
    if (a.prototypeToken?.actorLink !== true) {   // a shared book sheet behind unlinked tokens is nobody's own
      if (!told.has(a.id)) { told.add(a.id); notes.push(`${c.name}'s card names the sheet "${a.name}", which is shared (its token is not linked): not counted until they have a sheet of their own`); }
      continue;
    }
    add({ actor: a, kind: "npc", here: true, card: c.name });
  }
  if (told.size !== sp.told.length) { try { sp.told = [...told]; await saveSpace(space, sp); } catch {} }
  return { list: out, notes };
}

// ---------- private lines ----------
function readersOf(a) {
  const base = isTutorialCopy(a) ? game.actors.get(a.getFlag("world", "tutorialOf")) ?? a : a;
  const ids = new Set([...playersOf(a), ...playersOf(base)].map((u) => u.id));
  const claim = claimUserOf(a);
  if (claim) ids.add(claim.id);
  if (base.id === gmPC()?.id) { const g = gmUser(); if (g) ids.add(g.id); }
  return [...ids];
}
async function whisper(a, text) {
  const to = readersOf(a);
  if (!to.length || !text) return;
  try { await ChatMessage.create({ content: `<p>${esc(text)}</p>`, speaker: { alias: "Rest and healing" }, whisper: to, flags: MACHINE }); }
  catch (e) { console.warn("Malus DM | sick: private line", e); }
}

// ---------- Wounds ----------
// give Wounds back, never past what the book holds back: {before, after, healed, max, held: text}
async function heal(a, amount) {
  const w = woundsOf(a), sores = soresOf(a);
  const g = E.giveWounds({ value: w.value, max: w.max, held: heldOf(a), amount });
  if (g.after !== w.value) await a.update({ "system.status.wounds.value": g.after });
  return { before: w.value, after: g.after, healed: g.healed, max: w.max, held: g.short ? heldWords(a) : "" };
}
async function lose(a, amount) {
  const w = woundsOf(a), after = Math.max(0, w.value - Math.max(0, amount));
  if (after !== w.value) await a.update({ "system.status.wounds.value": after });
  if (w.value > 0 && after === 0 && !a.hasCondition?.("prone")) { try { await a.addCondition("prone"); } catch {} }   // Core p. 172
  return { before: w.value, after, max: w.max };
}

// ---------- the dice ----------
const resultText = (r) => `${r.roll} against ${r.target}, ${r.sl >= 0 ? "+" : ""}${r.sl} SL, ${r.ok ? "passed" : "failed"}`;
// a test for someone code rolls for (a hireling in the open, a recurring NPC hidden; a PC's night in a long pass)
async function rollFor(p, spec) {
  const T = TS();
  if (!T?.rollNPC) return { state: "refused", why: "the test engine is not loaded in this window (press F5 there)" };
  return T.rollNPC(p.actor, { ...spec, hidden: p.kind === "npc" });
}
async function d10(why, a, hidden) {
  const f = TEST.d10.length ? TEST.d10.shift() : null;
  const roll = await new Roll(f != null ? String(Number(f)) : "1d10").evaluate();
  const claude = game.users.find((u) => u.name === "Claude");
  try {
    await roll.toMessage({ speaker: { alias: noCopy(a.name) }, flavor: why, ...(hidden && claude ? { whisper: [claude.id], flags: { "malus-narrator": { hiddenRoll: true } } } : {}) },
      { rollMode: hidden ? "gmroll" : "publicroll" });
  } catch (e) { console.warn("Malus DM | sick: d10 card", e); }
  return Number(roll.total);
}
// a disease item by name, from the world or the owned compendia (Minor Infection, Festering Wound, Blood Rot)
async function findDisease(name) {
  const n = lc(name);
  const w = game.items?.find?.((i) => i.type === "disease" && lc(i.name) === n);
  if (w) return w;
  for (const p of game.packs ?? []) {
    if (p.documentName !== "Item") continue;
    try {
      const idx = await p.getIndex({ fields: ["type"] });
      const hit = [...idx].find((e) => e.type === "disease" && lc(e.name) === n);
      if (hit) return await p.getDocument(hit._id);
    } catch {}
  }
  return null;
}
async function addDisease(a, name, { active = false } = {}) {
  const src = await findDisease(name);
  if (!src) return false;
  const d = src.toObject(); delete d._id;
  if (active) {   // as the system makes a Lingering test's Festering Wound or Blood Rot: no incubation, already on
    d.system = d.system ?? {};
    d.system.incubation = { ...(d.system.incubation ?? {}), value: "0" };
    d.system.duration = { ...(d.system.duration ?? {}), active: true };
  }
  await a.createEmbeddedDocuments("Item", [d]);
  return true;
}

// ---------- one count of one item ----------
// the system's own counter (its sheet's left click); where the item has none, the number itself
async function click(item, step) {
  if (typeof item.system?.decrement === "function") { await item.system.decrement(); return; }
  const path = step.phase === "incubation" ? "system.incubation.value" : "system.duration.value";
  const n = Number(step.phase === "incubation" ? item.system?.incubation?.value : item.system?.duration?.value);
  if (!Number.isFinite(n)) return;
  if (step.do === "last" && item.type === "disease") { await item.delete(); return; }
  await item.update({ [path]: String(Math.max(0, n - 1)), ...(step.phase === "incubation" && n - 1 <= 0 ? { "system.duration.active": true } : {}) });
}
// The Lingering test's result, by the book (Core p. 189). Returns the words for the DM.
async function applyLingering(a, itemId, diseaseName, result, { hidden = false } = {}) {
  const item = a.items.get(itemId), r = E.lingering(result);
  const head = `${diseaseName}, Lingering test (${resultText(result)})`;
  if (!item) return `${head}: the illness is no longer on the sheet`;
  if (r.extend) {
    const more = await d10(`${diseaseName} lingers: 1d10 more days (Core p. 189)`, a, hidden);
    await item.update({ "system.duration.value": String(more) });
    return `${head}: it lingers ${more} more day${more === 1 ? "" : "s"}`;
  }
  let added = "";
  if (r.add) {
    let ok = false;
    try { ok = await addDisease(a, r.add, { active: true }); } catch (e) { console.warn("Malus DM | sick: add", r.add, e); }
    added = ok ? `, and it turns into ${r.add} (added to the sheet, already active)` : `, and it turns into ${r.add}: code could not find that illness, so add it to the sheet`;
  }
  await item.delete();   // as the system does when an illness has run its days
  return `${head}: ${diseaseName} is over${added}`;
}
// A broken bone's end test (Core p. 179): passed, it is healed; failed, the loss is for good
async function applyBone(a, itemId, name, grade, result) {
  const item = a.items.get(itemId);
  const head = `${name}, Endurance Test at its end (${resultText(result)})`;
  if (!item) return `${head}: the injury is no longer on the sheet`;
  if (result.ok) { await item.delete(); return `${head}: it has set well and is healed, off the sheet`; }
  await item.update({ name: `${name}, badly healed`, "system.duration.value": "", [`flags.world.${E.ITEM_FLAG}`]: { ...injFlag(item), permanent: true, grade } });
  await whisper(a, `${E.first(a.name)}'s ${name} has healed badly: ${E.boneLoss(grade)}. It stays on your sheet for good.`);
  return `${head}: it has healed badly: ${E.boneLoss(grade)}. It stays on the sheet for good ("${name}, badly healed"); which loss applies is yours to say, once, to the player`;
}
// What someone carries: each Critical Wound and injury on the sheet, in words
function carrying(a) {
  const out = itemsOf(a, "injury").map((i) => `${E.carryText(injuryOf(i))}${sideAsk(i)}`);
  for (const c of itemsOf(a, "critical")) { const row = injRows().find((r) => lc(r.name) === lc(c.name)) ?? injRows().find((r) => !r.name && r.kind === "critical"); out.push(E.carryText({ name: `${c.name} (Critical Wound)`, kind: "critical", penalty: row?.penalty ?? "" }) + sideAsk(c)); }
  return out;
}
const dailyText = (t, result) => `${t.symptom} (${t.disease}), ${t.test} ${E.DIFF_TEXT[t.difficulty] ?? t.difficulty} (${resultText(result)})${result.ok ? ": holds" : `: ${t.fail}`}`;

// ---------- the walk ----------
const easyWord = (p, rest, hand) => !hand && (p.kind === "npc" ? E.namedIn(rest.easy, p.actor.name) : (rest.word === "easy" || (E.namedIn(rest.easy, p.actor.name) && !!rest.word && rest.word !== "rough")));
// Count a stretch for real. Returns {lines: [{t, line}]}.
async function walk(space, start, to, ctx, rest, { hand = false } = {}) {
  await loadTable(); await loadInjuries();
  const S = ctx.S ?? 86400, sph = ctx.sph ?? 3600, spm = ctx.spm ?? 60, off = ctx.off ?? 0;
  const dawns = (a, b) => dawnsIn(a, b, S, off, DAWN_HOUR, sph);
  const ks = dawns(start, to);
  const { list, notes } = await people(space, ctx, { npcs: true });
  const sick = [], rested = [], T = TS();
  let woundedLeft = false;
  for (const p of list) {
    const a = p.actor;
    let st = stateOf(a);
    const st0 = JSON.stringify(st);
    if (p.kind === "pc" && !p.here) continue;                 // an away player's character is never counted
    const myKs = p.kind === "npc" ? dawns(st.day ?? start, to).slice(-400) : ks;
    const bits = [], counts = new Map(), rec = { nights: 0, healed: 0, rolls: [], easy: 0, notes: [], offered: false };
    const easy = easyWord(p, rest, hand);
    const tend = st.tend !== null;
    const tested = async (spec, data, onRolled, owedText) => {   // a test: a PC's owed, anyone else's rolled now
      if (p.kind === "pc") {
        const r = await T?.giveTest?.(a, { ...spec, asker: ASK, data }) ?? { state: "refused", why: "the test engine is not loaded" };
        if (r.state === "owed") return `${owedText}: owed, open in their player's window; time does not pass the next dawn until it is rolled`;
        if (r.state === "away") return `${owedText}: their player is away, so it is not asked`;
        if (r.state === "rolled") return onRolled(r.result);
        return `${owedText}: not asked (${r.why})`;
      }
      const r = await rollFor(p, spec);
      return r.state === "rolled" ? onRolled(r.result) : `${owedText}: not rolled (${r.why})`;
    };
    for (const k of myKs) {
      // a symptom's step each day, for the illnesses that were active before this dawn
      for (const t of E.dailyTests(diseasesOf(a), { tended: tend && k === myKs[0], hasFestering: hasFestering(a), table: table() })) {
        bits.push(await tested({ skill: t.test, difficulty: t.difficulty, why: `${t.symptom} (${t.disease})` }, { kind: "daily", ...t },
          (res) => dailyText(t, res), `${t.symptom} (${t.disease}), ${t.test} ${E.DIFF_TEXT[t.difficulty] ?? t.difficulty}`));
      }
      // each illness and injury counts a day
      for (const item of [...itemsOf(a, "disease"), ...itemsOf(a, "injury")]) {
        const step = E.itemStep(viewOf(item));
        if (step.do === "skip" || E.unitOf(step.unit, { S, sph, spm }) !== "dawn") continue;
        const name = item.name;
        if (step.do === "last" && step.bone) {              // a broken bone has run its days (Core p. 179)
          counts.delete(item.id);
          if (step.bone.set) { await item.delete(); bits.push(`${name}: set in time and healed well, off the sheet`); continue; }
          const b = E.BONE[step.bone.grade] ?? E.BONE.minor;
          bits.push(await tested({ skill: "Endurance", difficulty: b.difficulty, why: `${name}: has it set well?` }, { kind: "bone", item: item.id, name, grade: step.bone.grade },
            (res) => applyBone(a, item.id, name, step.bone.grade, res), `${name} has run its days: the Endurance Test, ${E.DIFF_TEXT[b.difficulty]}`));
          continue;
        }
        if (step.do === "last" && step.lingering) {
          counts.delete(item.id);
          bits.push(await tested({ skill: "Endurance", difficulty: step.lingering, why: `Lingering (${name})` }, { kind: "lingering", item: item.id, disease: name },
            (res) => applyLingering(a, item.id, name, res, { hidden: p.kind === "npc" }), `${name} is on its last day: the Lingering test, Endurance ${E.DIFF_TEXT[step.lingering]}`));
          continue;
        }
        await click(item, step);
        let s = step, more = "";
        if (tend && easy && item.type === "disease" && step.phase === "duration" && step.left >= 2) {   // a day's care: one more day off, never below one (Core p. 123)
          const again = E.itemStep(viewOf(a.items.get(item.id) ?? item));
          if (again.do === "click" && again.phase === "duration") { await click(a.items.get(item.id) ?? item, again); s = again; more = " (tended: a day more off)"; }
        }
        const text = E.itemLine(name, s) + more + (item.type === "injury" && s.left === 0 ? E.injuryEndNote(E.injuryKind(name, injRows())) : "");
        if (text) counts.set(item.id, text);                  // only where it stands now
      }
      // the night's rest
      const w = woundsOf(a);
      const n = E.night({ kind: p.kind, here: p.here, value: w.value, max: w.max, tb: tbOf(a), held: heldOf(a), fasting: fasting(a), offer: st.offer,
        easyNamed: E.namedIn(rest.easy, a.name) }, { word: rest.word, dawns: ks.length, hand });
      if (n.why) {
        if (n.why !== "full" && n.why !== "away" && E.isWounded({ ...w, held: heldOf(a) })) { woundedLeft = true; if (n.why === "fasting") rec.notes.push("going without food or water: no healing (Core p. 181)"); }
        continue;
      }
      const rollNight = async (why) => {
        const r = await (T?.rollNPC ? T.rollNPC(a, { skill: "Endurance", difficulty: E.REST_DIFFICULTY, why, hidden: p.kind === "npc" }) : { state: "refused", why: "the test engine is not loaded" });
        if (r.state !== "rolled") { rec.notes.push(`a night's roll was not made (${r.why})`); return; }
        const h = await heal(a, E.restHeal({ sl: r.result.sl, tb: tbOf(a) }));
        rec.nights++; rec.healed += h.healed; rec.rolls.push(r.result);
      };
      if (n.first) {                                          // yesterday's offer, never rolled: code rolls it first, in the open
        try { await T?.dropOwed?.({ actor: a, asker: ASK_REST }); } catch {}
        st.offer = null;
        await rollNight("Rest (the night before)");
      }
      if (n.easy) { const h = await heal(a, n.easy); rec.easy += h.healed; rec.healed += h.healed; }
      if (!E.isWounded({ ...woundsOf(a), held: heldOf(a) })) { if (n.easy && !rec.nights) rec.nights = 1; continue; }
      if (n.roll === "offer") {
        const r = await T?.giveTest?.(a, { skill: "Endurance", difficulty: E.REST_DIFFICULTY, why: "Rest: roll to heal", asker: ASK_REST, turn: false, data: { k } })
          ?? { state: "refused", why: "the test engine is not loaded" };
        if (r.state === "owed") { st.offer = { k, easy: false }; rec.offered = true; }
        else if (r.state === "rolled") { const h = await heal(a, E.restHeal({ sl: r.result.sl, tb: tbOf(a) })); rec.nights++; rec.healed += h.healed; rec.rolls.push(r.result); }
        else if (r.state !== "away") rec.notes.push(`the rest roll was not offered (${r.why})`);
      } else await rollNight("Rest");
    }
    // spans in hours, minutes or weeks, by the game clock
    const ids = new Set();
    for (const item of [...itemsOf(a, "disease"), ...itemsOf(a, "injury")]) {
      const first = E.itemStep(viewOf(item));
      const secs = first.do === "skip" ? null : E.unitOf(first.unit, { S, sph, spm });
      if (!Number.isFinite(secs)) continue;
      ids.add(item.id);
      const c = E.clockClicks(st.clock[item.id] ?? start, to, secs);
      st.clock[item.id] = c.at;
      let text = "";
      for (let i = 0; i < Math.min(c.clicks, 500); i++) {
        const cur = a.items.get(item.id);
        if (!cur) break;
        const step = E.itemStep(viewOf(cur));
        if (step.do === "skip" || !Number.isFinite(E.unitOf(step.unit, { S, sph, spm }))) break;
        if (step.do === "last" && step.lingering) {
          text = await tested({ skill: "Endurance", difficulty: step.lingering, why: `Lingering (${cur.name})` }, { kind: "lingering", item: cur.id, disease: cur.name },
            (res) => applyLingering(a, cur.id, cur.name, res, { hidden: p.kind === "npc" }), `${cur.name} has run its time: the Lingering test, Endurance ${E.DIFF_TEXT[step.lingering]}`);
          break;
        }
        await click(cur, step);
        text = E.itemLine(cur.name, step, String(step.unit ?? "hour").replace(/s$/i, "").toLowerCase());
      }
      if (text) bits.push(text);
    }
    for (const id of Object.keys(st.clock)) if (!ids.has(id)) delete st.clock[id];
    bits.push(...counts.values());
    if (myKs.length) { st.day = myKs.at(-1); if (tend) st.tend = null; }
    if (p.kind === "pc" && myKs.length) {                     // the morning line: what they carry, to their player alone
      const live = injuriesOf(a).filter((i) => !i.permanent).map((i) => E.carryText(i));
      for (const c of itemsOf(a, "critical")) live.push(`${c.name} (Critical Wound)`);
      if (live.length) await whisper(a, `${E.first(a.name)} this morning: ${live.join("; ")}.`);
    }
    if (JSON.stringify(st) !== st0) await save(a, st);
    const tag = p.kind === "hireling" ? " (hireling)" : p.kind === "npc" ? " (recurring NPC, yours alone)" : "";
    if (bits.length) sick.push(`${label(p)}${tag}: ${bits.join(", ")}`);
    if (rec.nights || rec.healed || rec.offered || rec.notes.length) {
      const w = woundsOf(a);
      const held = heldOf(a) && w.value >= w.max - heldOf(a) ? heldWords(a) : "";
      const parts = [];
      if (rec.nights || rec.healed) parts.push(E.restLine(label(p) + tag, { nights: Math.max(1, rec.nights), healed: rec.healed, after: w.value, max: w.max, held, rolls: rec.rolls, easy: rec.easy }).replace(/\.$/, ""));
      if (rec.offered) parts.push(`${parts.length ? "" : `${label(p)}: `}a rest roll is offered in their player's window (an offer, never a demand: an owed "Rest" test that heals SL plus Toughness Bonus by code when rolled; unrolled, code rolls it at the next sleep)`);
      if (rec.notes.length) parts.push(`${parts.length ? "" : `${label(p)}: `}${rec.notes.join("; ")}`);
      rested.push(parts.join("; "));
      if (p.kind === "pc" && rec.healed) await whisper(a, `${label(p)} rests: healed ${rec.healed}, now ${w.value} of ${w.max}.${held ? ` ${held}.` : ""}`);
    }
  }
  const out = [], t = ks.at(-1) ?? to, date = ctx.dateOf ? ctx.dateOf(t) : "06:00";
  if (sick.length) out.push({ t, line: `Sickness and injuries${ks.length ? ` at dawn (${date}${ks.length > 1 ? `, ${ks.length} dawns counted` : ""})` : ""}: ${sick.join("; ")}. Counted by code: a consequence a line names is yours to apply.` });
  if (rested.length) out.push({ t, line: `Rest${rest.word ? ` (${rest.word})` : ""}: ${rested.join(". ")}. Wounds already changed by code.` });
  if (hand && ks.length && woundedLeft) out.push({ t, line: "The calendar was moved by hand, with no rest word: nobody healed for those nights. Give back what the story earned with `> Heal: <token>, N`." });
  else if (ks.length && rest.word === "rough" && woundedLeft) out.push({ t, line: "Rest (rough): no good sleep, so nobody in the party healed." });
  for (const n of notes) out.push({ t, line: `${n}.` });
  return { lines: out };
}

// Before a pass: {refuse: text} | {stop: dawn | null}. Refused: a wrong rest word; a PC's test from an illness still
// owed and a dawn ahead; someone of the party wounded, a dawn ahead and no rest word. Stop: the first dawn at which a
// PC's Lingering test or a symptom's daily test falls due.
export async function plan(space, from, to, ctx = {}, args = {}) {
  if (!(to > from) || !journalOf(space)) return { stop: null };
  await loadTable();
  const rest = E.restOf(args);
  if (rest.error) return { refuse: `Refused: ${rest.error} Time has not moved.` };
  const S = ctx.S ?? 86400, sph = ctx.sph ?? 3600, spm = ctx.spm ?? 60;
  const ks = dawnsIn(from, to, S, ctx.off ?? 0, DAWN_HOUR, sph);
  if (!ks.length) return { stop: null };
  const { list } = await people(space, ctx, { npcs: false });
  const T = TS();
  const owing = list.filter((p) => p.kind === "pc" && p.here).map((p) => ({ p, owed: T?.owed?.({ actor: p.actor, asker: ASK }) ?? [] })).filter((x) => x.owed.length);
  if (owing.length) {
    return { refuse: `Refused: ${owing.map((x) => `${label(x.p)}'s Endurance test (${x.owed.map((e) => e.why).join("; ")})`).join("; ")} is still owed (open in their player's window; its gold button opens it again). ` +
      "Time does not pass the next dawn until it is rolled; a pass that stays before dawn is fine." };
  }
  const wounded = list.filter((p) => (p.kind === "hireling" || p.here) && E.isWounded({ ...woundsOf(p.actor), held: heldOf(p.actor) })).map(label);
  const no = E.refusal({ dawns: ks.length, word: rest.word, wounded });
  if (no) return { refuse: no };
  // the first dawn a PC's test falls due: the illnesses as they would stand, dawn by dawn
  let stop = null;
  for (const p of list.filter((x) => x.kind === "pc" && x.here)) {
    const tend = stateOf(p.actor).tend !== null, easy = easyWord(p, rest, false);
    const sim = [...itemsOf(p.actor, "disease"), ...itemsOf(p.actor, "injury")].map((i) => ({ name: i.name, ...viewOf(i) }));
    for (const k of ks) {
      if (stop !== null && k >= stop) break;
      const act = sim.filter((d) => d.type === "disease" && !d.gone).map((d) => ({ name: d.name, active: !!d.duration.active, symptoms: d.symptoms }));
      let due = E.dailyTests(act, { tended: tend && k === ks[0], hasFestering: hasFestering(p.actor), table: table() }).length > 0;
      for (const d of sim) {
        if (d.gone) continue;
        const step = E.itemStep(d);
        if (step.do === "skip" || E.unitOf(step.unit, { S, sph, spm }) !== "dawn") continue;
        if (step.do === "last") { if (step.lingering || (step.bone && !step.bone.set)) due = true; d.gone = true; continue; }
        if (step.phase === "start") continue;               // dice not yet rolled: nothing to foresee
        if (step.phase === "incubation") { d.incubation = { ...d.incubation, value: String(step.left) }; if (step.left === 0) d.duration = { ...d.duration, active: true }; }
        else d.duration = { ...d.duration, value: String(tend && easy && d.type === "disease" && step.left >= 2 ? step.left - 1 : step.left) };   // a tended easy day takes one more
      }
      if (due) { stop = k; break; }
    }
  }
  return { stop };
}
// The dawns of a stretch, for real (pass before it moves the clock, with its rest word; tick after a hand moved it:
// args.hand). Returns [{t, line}].
export async function days(space, from, to, ctx = {}, args = {}) {
  if (!journalOf(space)) return [];
  const sp = spaceState(space);
  const last = sp.last ?? from ?? to;
  if (to <= last) {                                          // time went back, or the first look: nothing is undone
    if (to < last || sp.last === null) { sp.last = to; await saveSpace(space, sp); }
    return [];
  }
  const start = from === null || from === undefined ? last : Math.max(from, last);
  const rest = args.hand ? { word: null, easy: [] } : E.restOf(args);
  const r = await walk(space, start, to, ctx, rest, { hand: !!args.hand });
  const sp2 = spaceState(space);
  sp2.last = to;
  await saveSpace(space, sp2);
  LOG.lines = [...LOG.lines, ...r.lines.map((x) => ({ at: Date.now(), space, text: x.line }))].slice(-40);
  return r.lines;
}

// ---------- a PC's owed tests land (the table GM's window; tests.js calls these) ----------
async function onSickRolled({ entry, actor, result }) {
  if (!actor) return "";
  const d = entry.data ?? {};
  if (d.kind === "lingering") return `${await applyLingering(actor, d.item, d.disease, result)}. Time can pass again.`;
  if (d.kind === "bone") return `${await applyBone(actor, d.item, d.name, d.grade, result)}. Time can pass again.`;
  if (d.kind === "daily") return `${dailyText(d, result)}.${result.ok ? "" : " That consequence is yours to apply."} Time can pass again.`;
  return "";
}
async function onRestRolled({ actor, result }) {
  if (!actor) return "";
  const st = stateOf(actor);
  if (st.offer) { st.offer = null; await save(actor, st); }
  const h = await heal(actor, E.restHeal({ sl: result.sl, tb: tbOf(actor) }));
  const name = E.first(actor.name);
  await whisper(actor, `${name} rests: healed ${h.healed}, now ${h.after} of ${h.max}.${h.held ? ` ${h.held}.` : ""}`);
  return `Rest: ${E.restLine(name, { nights: 1, healed: h.healed, after: h.after, max: h.max, held: h.held })}`;
}
// an offer goes when Wounds are full
const dropping = new Set();
async function dropFullOffer(a) {
  if (!tableGM() || dropping.has(a.id)) return;
  const st = stateOf(a);
  if (!st.offer || E.isWounded({ ...woundsOf(a), held: heldOf(a) })) return;
  dropping.add(a.id);
  try { st.offer = null; await save(a, st); await TS()?.dropOwed?.({ actor: a, asker: ASK_REST }); }
  catch (e) { console.warn("Malus DM | sick: offer", e); }
  finally { dropping.delete(a.id); }
}

// ---------- the Heal skill ----------
const pickOne = (things, name) => {
  const n = lc(noCopy(name)).replace(/^the\s+/, "");
  if (!n) return null;
  const nm = (t) => lc(noCopy(t.name)).replace(/^the\s+/, "");
  const all = [...(things ?? [])].filter((t) => t?.name);
  const exact = all.filter((t) => nm(t) === n);
  if (exact.length) return exact.length === 1 ? exact[0] : null;
  const starts = all.filter((t) => nm(t).startsWith(n + " ") || nm(t).split(/\s+/)[0] === n.split(/\s+/)[0]);
  return starts.length === 1 ? starts[0] : null;
};
const playersScene = () => game.scenes?.active ?? null;
// someone by the name a line gives: a token on the players' map first, then a sheet of that space
function someone(name, space) {
  const scene = playersScene();
  const tok = pickOne([...(scene?.tokens ?? [])].filter((t) => t.actor), name);
  if (tok?.actor) return { actor: tok.actor, name: tok.name };
  const pool = [...game.actors].filter((x) => (space === "sandbox") === !!isSandboxActor(x));
  const a = pickOne(pool.filter((x) => isPC(x)), name) ?? pickOne(pool, name);
  return a ? { actor: a, name: noCopy(a.name) } : null;
}
const bleedingOf = (a) => { const c = a?.hasCondition?.("bleeding"); return c ? Number(c.conditionValue ?? c.system?.condition?.value ?? 1) || 1 : 0; };
const undo = new Map();              // healer id -> {patient id, wounds, st, at}: what a Fortune reroll takes back
// Apply one Heal roll (the table GM's window). m: {healer: actor | null, healerName, on, mode, used, result, space,
// ib?, reroll}. Returns the words for the DM.
async function applyHeal(m) {
  await loadTable();
  const space = m.space ?? "campaign";
  const pt = someone(m.on, space);
  const healer = m.healerName ?? (m.healer ? E.first(m.healer.name) : "The healer");
  if (!pt) return `Heal by ${healer} on ${m.on}: no token on the players' map and no sheet answers to "${m.on}", so nothing was applied. Apply it yourself (\`> Heal: <token>, N\`).`;
  const a = pt.actor, patient = isPC(a) ? E.first(a.name) : pt.name;
  const key = m.healer?.id ?? healer;
  if (m.reroll) {                                            // a Fortune reroll: the first result is taken back first
    const u = undo.get(key);
    if (u && u.patient === a.id && Date.now() - u.at < 30 * 60000) {
      await a.update({ "system.status.wounds.value": u.wounds });
      await save(a, E.norm(u.st));
    }
  }
  const st = stateOf(a), w0 = woundsOf(a);
  undo.set(key, { patient: a.id, wounds: w0.value, st: clone(st), at: Date.now() });
  const t = { ok: !!m.result.ok, sl: Number(m.result.sl ?? 0), roll: m.result.roll };
  const ib = Number.isFinite(Number(m.ib)) ? Number(m.ib) : ibOf(m.healer);
  const had = st.heal !== null && w0.value >= st.heal;
  const o = E.healOutcome(t, { ib, mode: m.mode, bleeding: bleedingOf(a), had });
  const more = { ib };
  if (!o.refused) {
    if (o.mode === "staunch") {
      if (o.bleedOff) { try { await a.removeCondition("bleeding", o.bleedOff); } catch (e) { console.warn("Malus DM | sick: staunch", e); } }
      more.bleeding = bleedingOf(a);
    } else if (o.mode === "tend") {
      if (o.tend) { st.tend = game.time.worldTime; await save(a, st); }
    } else if (o.mode === "injury" || o.mode === "surgery") {
      const text = await specialHeal(a, patient, m, t, space);
      const line2 = `Heal by ${healer} on ${patient}, ${o.mode} (${m.what ?? "?"}): ${text}.${m.reroll ? " (A Fortune reroll: what the first roll changed on the injury was not taken back; say so if it matters.)" : ""}`;
      LOG.lines = [...LOG.lines, { at: Date.now(), space, text: line2 }].slice(-40);
      return line2;
    } else {
      if (o.heal) { const h = await heal(a, o.heal); Object.assign(more, { healed: h.healed, held: h.held }); }
      if (o.cost) await lose(a, o.cost);
      const w = woundsOf(a);
      Object.assign(more, { after: w.value, max: w.max });
      const st2 = stateOf(a); st2.heal = w.value; await save(a, st2);   // their one Heal roll, until they lose Wounds again
      if (o.infection) { try { more.infected = await addDisease(a, "Minor Infection"); } catch (e) { more.infected = false; } }
      if (o.dressed) {   // clean dressings: the owed test against a Minor Infection goes (not one for an Infected creature's wound)
        try {
          more.dropped = 0;
          for (const e of TS()?.owed?.({ actor: a, asker: ASK_INF }) ?? []) if (e.data?.cause === "crit") more.dropped += (await TS().dropOwed({ id: e.id })).length;
        } catch (e) { console.warn("Malus DM | sick: dressed", e); }
      }
      if (o.dressed && m.healer) {
        more.used = [];
        for (const u of m.used ?? []) {
          const want = /poultice/i.test(u) ? /poultice/i : /bandage/i;
          const it = [...m.healer.items].find((i) => want.test(i.name) && Number(i.system?.quantity?.value ?? 0) > 0);
          if (it) { await it.update({ "system.quantity.value": Number(it.system.quantity.value) - 1 }); more.used.push(`${it.name} (1 off ${E.first(m.healer.name)}'s sheet)`); }
          else more.used.push(`${u} (none on ${E.first(m.healer.name)}'s sheet: nothing taken)`);
        }
      }
    }
  }
  const line = E.healLine(healer, patient, t, o, more) + (m.reroll ? " (A Fortune reroll: the first result was taken back.)" : "") + (o.refused ? "" : " Already done by code: don't apply it again.");
  LOG.lines = [...LOG.lines, { at: Date.now(), space, text: line }].slice(-40);
  return line;
}
const hasTalent = (actor, name) => [...(actor?.items ?? [])].some((i) => i.type === "talent" && lc(i.name) === lc(name));
// The "injury <name>" and "surgery <name>" endings (Core pp. 179-180, 146). Returns the words for the DM.
async function specialHeal(a, patient, m, t, space) {
  await loadInjuries();
  const things = [...itemsOf(a, "injury"), ...(m.mode === "surgery" ? itemsOf(a, "critical") : [])];
  const want = lc(m.what);
  const it = pickOne(things, m.what) ?? (want ? things.filter((i) => lc(i.name).includes(want)) : []).find((x, k, all) => all.length === 1) ?? null;
  if (!it) return `${patient} has no single "${m.what ?? ""}" on the sheet (${things.map((i) => i.name).join(", ") || "nothing of the kind"}): nothing was changed`;
  const flag = async (f) => it.update({ [`flags.world.${E.ITEM_FLAG}`]: { ...injFlag(it), ...f } });
  if (m.mode === "injury") {
    const inj = injuryOf(it);
    const age = inj.t === null ? null : Math.max(0, Math.floor((game.time.worldTime - inj.t) / 86400));
    const r = E.injuryHelp(inj, t, { age });
    if (r.set) { await flag({ set: true }); return `${it.name} is set (${resultText2(t)}): no Endurance Test at its end, as long as it stays bound (Core p. 179). By the book this Heal test is ${E.DIFF_TEXT[(E.BONE[inj.grade] ?? E.BONE.minor).difficulty]}`; }
    if (r.daysOff) {
      const left = inj.left === null ? null : Math.max(1, inj.left - r.daysOff);
      await it.update({ ...(left === null ? {} : { "system.duration.value": String(left) }), [`flags.world.${E.ITEM_FLAG}`]: { ...injFlag(it), helped: true } });
      return `${it.name}: ${r.daysOff} day${r.daysOff === 1 ? "" : "s"} off (1 and one for each SL, once: Core p. 180)${left === null ? "; its days are not a number on the sheet, so take them off there" : `, ${left} left`}`;
    }
    return `${it.name}: ${r.told}`;
  }
  const surgeon = m.surgeon === true || hasTalent(m.healer, "Surgery");
  const target = it.type === "injury" ? injuryOf(it) : { kind: "critical" };
  const r = E.surgeryHelp(target, t, { surgeon });
  if (r.refused) return `refused: ${r.refused}. Nothing was changed`;
  if (r.treated) await flag({ treated: true });
  // afterwards the patient's Endurance Test, or a Minor Infection (Core p. 146)
  const spec = { skill: "Endurance", difficulty: E.SURGERY_AFTER.difficulty, why: "After surgery: infection" };
  const tt = { name: patient, cause: "surgery", by: [], difficulty: spec.difficulty, adds: E.SURGERY_AFTER.adds };
  const kind = (await kinds(space))(a) ?? "other";
  let after;
  if (kind === "pc") {
    const g = await TS()?.giveTest?.(a, { ...spec, asker: ASK_INF, data: tt }) ?? { state: "refused", why: "the test engine is not loaded" };
    after = g.state === "rolled" ? E.infectionLine(tt, { state: "rolled", result: g.result, added: g.result.ok ? null : await infect(a, tt.adds) }) : E.infectionLine(tt, { state: g.state, why: g.why });
  } else {
    const g = await TS()?.rollNPC?.(a, { ...spec, hidden: kind === "npc" }) ?? { state: "refused", why: "the test engine is not loaded" };
    after = g.state === "rolled" ? E.infectionLine(tt, { state: "rolled", result: g.result, added: g.result.ok ? null : await infect(a, tt.adds), hidden: kind === "npc" }) : E.infectionLine(tt, { state: "refused", why: g.why });
  }
  return `${it.name}: ${r.told}. ${after}`;
}
const resultText2 = (t) => `${t.ok ? "passed" : "failed"}, ${t.sl >= 0 ? "+" : ""}${t.sl} SL`;
async function sendRoll(text, fields, userId, space) {
  LOG.rolls = [...LOG.rolls, { at: Date.now(), space, text }].slice(-30);
  if (LOG.quiet) return;
  try {
    await fetch(BRIDGE + "/say", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(fields ?? {}), text, kind: "roll", ...(userId ? { user_id: userId } : {}), mode: modeOfSpace(space) }) });
  } catch (e) { console.warn("Malus DM | sick: couldn't reach the DM", e); }
}
async function takeHeal(m) {
  const healer = (m.healerUuid ? globalThis.fromUuidSync?.(m.healerUuid) : null) ?? game.actors.get(m.healerId) ?? null;
  let line;
  try { line = await applyHeal({ ...m, healer }); }
  catch (e) { console.error("Malus DM | sick: Heal", e); line = `Heal on ${m.on}: code failed on it (${String(e?.message ?? e).slice(0, 100)}): apply it yourself.`; }
  await sendRoll(`${m.text}\n${line}`, m.fields, m.by, m.space);
  if (m.by !== game.user.id) game.socket.emit(CHANNEL, { sick: { kind: "healTaken", id: m.id, to: m.by } });
}
// The roller's window (panel.js, its roll hook): a Heal test whose line named a patient. Resolves "taken" once the
// table GM's window has it, "none" when no window answered in 8 s (the panel then sends the plain roll).
const acks = new Map(), lastOffer = new Map();
export function healOffer(test, offer, fields = {}) {     // the line's Heal ending, or the one a Fortune reroll goes back to
  if (offer?.heal) { lastOffer.set(test.actor.id, { offer, at: Date.now() }); return { offer, reroll: !!fields.reroll }; }
  const l = lastOffer.get(test?.actor?.id);
  const skill = String(test?.context?.title ?? test?.item?.name ?? "");
  if (l && fields.reroll && Date.now() - l.at < 30 * 60000 && /\bheal\b/i.test(skill)) return { offer: l.offer, reroll: true };
  return null;
}
export async function healRolled(test, offer, { text, fields = {}, reroll = false } = {}) {
  const a = test?.actor, r = test?.result ?? {};
  if (!a || !offer?.heal?.on) return "none";
  const sl = Number(String(r.SL ?? 0).replace(/^\+/, ""));
  const m = { kind: "heal", id: Math.random().toString(36).slice(2, 10), by: game.user.id, healerId: a.id, healerUuid: a.uuid, on: offer.heal.on, mode: offer.heal.mode, what: offer.heal.what,
    used: offer.heal.used ?? [], result: { ok: !!test.succeeded, sl: Number.isFinite(sl) ? sl : 0, roll: Number(r.roll), target: Number(r.target) }, text, fields, reroll: !!reroll,
    space: spaceOfActor(a) };
  if (tableGM()) { await takeHeal(m); return "taken"; }
  return new Promise((resolve) => {
    const t = setTimeout(() => { acks.delete(m.id); resolve("none"); }, 8000);
    acks.set(m.id, () => { clearTimeout(t); acks.delete(m.id); resolve("taken"); });
    game.socket.emit(CHANNEL, { sick: m });
  });
}
// An NPC healer: the DM Helper's roll {who, test: "Heal", on, ending?, difficulty?, mod?, hidden?, used?} (or, for a
// healer with no sheet, target and ib). Returns the answer's text.
export async function npcHeal(a = {}, { space = "campaign" } = {}) {
  const T = TS();
  if (!T?.rollNPC) return "failed: the test engine is not loaded (Malus Narrator tests.js): press F5 in the table's window";
  const ends = E.healEnds([`on ${a.on}`, ...(a.ending ? [String(a.ending)] : []), ...(a.used ? [`with ${a.used}`] : [])]);
  if (!ends) return "refused: a Heal roll with on needs the patient's name";
  const who = String(a.who ?? "").trim();
  if (!who) return "refused: roll needs who (the healer: a token on the map, or an actor's name)";
  const h = someone(who, space);
  if (h?.actor && isPC(h.actor)) return `refused: ${h.name} is a player's character: their Heal is the player's own roll (a \`> Test for ${E.first(h.name)}: Heal, <difficulty>, on ${a.on}\` line)`;
  if (!h && a.target == null) return `refused: no token or actor "${who}": for a healer with no sheet give target (their Heal chance) and ib (their Intelligence Bonus)`;
  if (!h && !Number.isFinite(Number(a.ib))) return "refused: a healer with no sheet needs ib (their Intelligence Bonus) beside target";
  if (ends.mode === "surgery" && !(a.surgeon === true || hasTalent(h?.actor, "Surgery"))) return `refused: ${h ? h.name : who} has no Surgery Talent (Core p. 146): find a doktor or a barber-surgeon`;
  const spec = { ...(h ? { skill: "Heal" } : { target: a.target }), difficulty: a.difficulty ?? "challenging", modifier: a.mod ?? a.modifier, why: `Heal on ${a.on}`, hidden: !!a.hidden, who };
  const r = await T.rollNPC(h?.actor ?? null, spec);
  if (r.state !== "rolled") return `failed: ${r.why}`;
  const line = await applyHeal({ healer: h?.actor ?? null, healerName: h ? h.name : who, on: ends.on, mode: ends.mode, what: ends.what, surgeon: a.surgeon === true ? true : undefined, used: ends.used, result: r.result, space, ib: h ? undefined : Number(a.ib) });
  return `${h ? h.name : who} rolled Heal${a.hidden ? " (hidden)" : ""}: ${resultText(r.result)}.\n${line}`;
}

// ---------- "> Heal: <token>, N[, reason]" (fight.js, the table GM's window) ----------
// {ok: true, text} (told in the DM's digest) | {ok: false, why}
export async function healLine(line, mode = "campaign") {
  const d = E.parseHealLine(line);
  if (!d) return { ok: false, why: "it needs a token and a number of Wounds: `> Heal: <token>, N[, reason]`" };
  await loadTable();
  const space = mode === "tutorial" ? "sandbox" : "campaign";
  const pt = someone(d.who, space);
  if (!pt) return { ok: false, why: `no single token on the players' map and no sheet answers to "${d.who}"` };
  const h = await heal(pt.actor, d.amount);
  const name = isPC(pt.actor) ? E.first(pt.actor.name) : pt.name;
  const text = `Heal line: ${name} healed ${h.healed}${d.reason ? ` (${d.reason})` : ""}, ${E.woundsText(h.after, h.max)}.${h.held ? ` ${h.held}.` : ""}${h.healed < d.amount && !h.held ? " Already at full Wounds for the rest." : ""}`;
  LOG.lines = [...LOG.lines, { at: Date.now(), space, text }].slice(-40);
  if (!LOG.quiet) say(text, space);
  return { ok: true, text };
}

// ---------- the DM Helper's due line ----------
export function dueText(actor) {
  const out = [];
  if (heldOf(actor)) out.push(heldWords(actor));
  const carried = carrying(actor);
  if (carried.length) out.push(`carrying ${carried.join("; ")}`);
  const own = E.dueText(stateOf(actor));
  if (own) out.push(own);
  return out.join("; ");
}

// ====================================================================================================================
// Build 2 (2026-12-16): infection at a fight's end, and catching a disease by the DM's line.
//   - While a fight runs, the table GM's window keeps on the fight who took a Critical Wound (any critical item made on
//     a fighter's sheet, so one a player put on counts too) and who lost Wounds to a creature with the Infected or the
//     Disease trait (fight.js's settled blows).
//   - At the fight's end: the system's Infections and Diseases whispers are dropped before they are made; each PC,
//     employed hireling and recurring NPC on the record gets the book's Endurance Test (a PC's owed, the others'
//     rolled; a recurring NPC's to the DM alone); a fail adds the illness. The DM gets one line.
//   - "> Do: disease <who>, <disease>[, test ... | days +N | cured]" (do.js): diseaseLine().
// ====================================================================================================================
const FIGHT = "malusSickFight";      // on the fight: {crits: [token id], infected: [{d, by}], diseased: [{d, by, what}], log} (sick-engine.js critOn, hitOn)
const ASK_INF = "sick-infection", ASK_CATCH = "sick-catch";
const flagOf = (c) => c?.getFlag?.("world", FIGHT) ?? c?.flags?.world?.[FIGHT] ?? {};
const recOf = (c) => { const r = flagOf(c); return { crits: [...(r.crits ?? [])], infected: [...(r.infected ?? [])], diseased: [...(r.diseased ?? [])] }; };
const logged = (c) => ({ ...recOf(c), log: (flagOf(c).log ?? []).map((x) => ({ ...x })) });
const fights = () => [...(game.combats ?? [])].filter((c) => isFight(c));
const traitOf = (a, word) => [...(a?.items ?? [])].find((i) => E.isTraitNamed(i, word)) ?? null;
let recording = Promise.resolve();
function record(c, change) {
  recording = recording.then(async () => {
    const r = logged(c);
    if (change(r) !== false) await c.setFlag("world", FIGHT, r);
  }).catch((e) => console.warn("Malus DM | sick: the fight's record", e));
  return recording;
}
function onCritical(item) {
  try {
    if (item?.type === "injury" && tableGM() && item.parent && injFlag(item).t === undefined) {   // when it came: a bone is set within a week
      item.update({ [`flags.world.${E.ITEM_FLAG}`]: { ...injFlag(item), t: game.time.worldTime } }).catch((e) => console.warn("Malus DM | sick: an injury's day", e));
    }
    if (item?.type !== "critical" || !tableGM()) return;
    const a = item.parent;
    if (!a) return;
    for (const c of fights()) {
      const cb = [...(c.combatants ?? [])].find((x) => x.actor && (x.actor === a || (x.actor.uuid && x.actor.uuid === a.uuid)));
      const id = cb?.tokenId ?? cb?.token?.id;
      if (id) record(c, (r) => E.critOn(r, id, item.id ?? null));
    }
  } catch (e) { console.warn("Malus DM | sick: a Critical Wound", e); }
}
function onSettled(info) {
  try {
    const critsOn = (side) => (info?.crits ?? []).filter((x) => x.on === side).length;
    const hurt = Number(info?.wounds) > 0, crits = critsOn("defender"), back = critsOn("attacker");
    if (!tableGM() || !(hurt || crits || back)) return;
    const scene = game.scenes?.get?.(info.sceneId);
    const ta = scene?.tokens?.get?.(info.attacker?.tokenId), td = scene?.tokens?.get?.(info.defender?.tokenId);
    const c = scene && fights().find((x) => (x.scene?.id ?? x.sceneId) === scene.id);
    if (!c) return;
    if (ta && back) record(c, (r) => E.hitOn(r, { d: ta.id, crits: back }));   // a defender's Critical, on the one who struck
    if (!td || !(hurt || crits)) return;
    const inf = ta?.actor ? traitOf(ta.actor, "Infected") : null, dis = ta?.actor ? traitOf(ta.actor, "Disease") : null;
    record(c, (r) => E.hitOn(r, { d: td.id, crits, by: ta?.name ?? "", inf: hurt && !!inf, what: hurt && dis ? E.diseaseOfTrait(dis.name, dis.system?.specification?.value) : null }));
  } catch (e) { console.warn("Malus DM | sick: a blow", e); }
}
// fate.js: the last blow at this token never landed (How Did That Miss?, #171). items: the ids of the Critical Wounds that
// went off its sheet with it. -> what came off the fight's record, for its undo, or null
export async function missed(td, items = []) {
  const c = fights().find((x) => [...(x.combatants ?? [])].some((cb) => (cb.tokenId ?? cb.token?.id) === td?.id));
  if (!c) return null;
  let off = [];
  await record(c, (r) => { off = E.blowOff(r, td.id, items); return off.length > 0; });
  return off.length ? { combat: c.id, off } : null;
}
export async function missedBack(was) {
  const c = fights().find((x) => x.id === was?.combat);
  if (c) await record(c, (r) => E.blowBack(r, was.off));
}
// the system's whispers at a fight's end (system/combat.js): nobody presses their links, and ours replace them
function dropWhisper(doc) {
  try {
    if (!/^End Combat - (?:Infections?|Diseases?)$/i.test(String(doc?.speaker?.alias ?? ""))) return true;
    LOG.dropped = (LOG.dropped ?? 0) + 1;
    return false;
  } catch { return true; }
}
async function tell(text, space, now = false) {
  LOG.lines = [...LOG.lines, { at: Date.now(), space, text }].slice(-40);
  // quiet (a PC step): the DM is told nothing, and the line is shown to the other GM windows' logs, so a test in the
  // hidden login can read a line the table's window made
  if (LOG.quiet) { try { game.socket.emit(CHANNEL, { sick: { kind: "line", at: Date.now(), space, text } }); } catch {} return; }
  try { await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, mode: modeOfSpace(space), now: !!now }) }); }
  catch (e) { console.warn("Malus DM | sick: couldn't reach the DM", e); }
}
// who a sheet is to the kit: a PC, an employed hireling, a recurring NPC, or nobody counted (null)
function hirelingIds(space) {
  const led = journalOf(space)?.getFlag?.("world", "dmHelperLedger") ?? [];
  return led.filter((h) => h.status === "employed").map((h) => (h.actorId && game.actors.get(h.actorId)) || game.actors.find((x) => lc(x.name) === lc(h.name))).filter(Boolean).map((x) => x.id);
}
async function kinds(space) {
  const hired = new Set(hirelingIds(space));
  let cards = [];
  try { cards = await recurringCards(space); } catch { cards = []; }
  const names = new Set(cards.map((c) => lc(c.actor)));
  return (a) => {
    if (!a) return null;
    if (isPC(a)) return "pc";
    if (hired.has(a.id)) return "hireling";
    if (a.prototypeToken?.actorLink === true && (names.has(lc(a.name)) || names.has(a.id))) return "npc";
    return null;
  };
}
// one infection test's fail: the illness goes on the sheet and starts its own incubation
async function infect(a, adds) { try { return await addDisease(a, adds); } catch (e) { console.warn("Malus DM | sick: add", adds, e); return false; } }
export async function fightEnd(c) {
  const rec = recOf(c);
  if (!rec.crits.length && !rec.infected.length && !rec.diseased.length) return "";
  const scene = c.scene ?? game.scenes?.get?.(c.sceneId);
  const space = scene ? sceneSpace(scene) : "campaign";
  const kindOf = await kinds(space), T = TS();
  const people = [], by = new Map();
  for (const cb of c.combatants ?? []) {
    const a = cb.actor ?? cb.token?.actor, id = cb.tokenId ?? cb.token?.id;
    const kind = kindOf(a);
    if (!a || !id || !kind || by.has(id)) continue;
    by.set(id, { actor: a, kind });
    people.push({ id, name: kind === "pc" ? E.first(a.name) : noCopy(cb.token?.name ?? cb.name ?? a.name), kind });
  }
  const r = E.fightEnd({ people, ...rec });
  const lines = [];
  for (const t of r.tests) {
    const p = by.get(t.id), a = p.actor;
    const spec = { skill: "Endurance", difficulty: t.difficulty, why: `Infection (${E.infectionWhy(t)})` };
    if (p.kind === "pc") {
      const g = await T?.giveTest?.(a, { ...spec, asker: ASK_INF, data: { name: t.name, cause: t.cause, by: t.by, difficulty: t.difficulty, adds: t.adds } }) ?? { state: "refused", why: "the test engine is not loaded" };
      if (g.state === "rolled") lines.push(E.infectionLine(t, { state: "rolled", result: g.result, added: g.result.ok ? null : await infect(a, t.adds) }));
      else lines.push(E.infectionLine(t, { state: g.state, why: g.why }));
    } else {
      const g = await rollFor(p, spec);
      if (g.state === "rolled") lines.push(E.infectionLine(t, { state: "rolled", result: g.result, added: g.result.ok ? null : await infect(a, t.adds), hidden: p.kind === "npc" }));
      else lines.push(E.infectionLine(t, { state: "refused", why: g.why }));
    }
  }
  const text = E.fightEndText(lines, r.diseases);
  if (text) await tell(text, space, false);
  return text;
}
async function onInfectionRolled({ entry, actor, result }) {
  if (!actor) return "";
  const d = entry.data ?? {};
  const t = { name: d.name ?? E.first(actor.name), cause: d.cause, by: d.by ?? [], difficulty: d.difficulty, adds: d.adds };
  return `Infection: ${E.infectionLine(t, { state: "rolled", result, added: result.ok ? null : await infect(actor, d.adds) })}.`;
}

// ---------- "> Do: disease ..." (do.js, the table GM's window) ----------
async function diseaseNames() {
  const out = new Set();
  for (const i of game.items ?? []) if (i.type === "disease") out.add(i.name);
  for (const p of game.packs ?? []) {
    if (p.documentName !== "Item") continue;
    try { for (const e of await p.getIndex({ fields: ["type"] })) if (e.type === "disease") out.add(e.name); } catch {}
  }
  return [...out];
}
const onSheet = (a, name) => itemsOf(a, "disease").find((i) => lc(i.name) === lc(name) || lc(i.name).replace(/^the\s+/, "") === lc(name).replace(/^the\s+/, "")) ?? null;
// a = {actor: name, disease, op: "add" | "test" | "days" | "cured", skill?, difficulty?, by?}; env = {space}
export async function diseaseLine(a = {}, env = {}) {
  const space = env.space ?? "campaign";
  const pt = someone(a.actor, space);
  if (!pt) return `refused: no single token on the players' map and no sheet answers to "${a.actor}"`;
  const x = pt.actor, who = isPC(x) ? E.first(x.name) : pt.name;
  if (a.op === "days" || a.op === "cured") {
    const it = onSheet(x, a.disease);
    if (!it) { const has = itemsOf(x, "disease").map((i) => i.name); return `refused: ${who} has no "${a.disease}" on the sheet${has.length ? ` (they have: ${has.join(", ")})` : " (no illness at all)"}`; }
    if (a.op === "cured") { await it.delete(); return `ok: ${who}'s ${it.name} is cured and off the sheet, its symptoms with it`; }
    const ch = E.daysChange(viewOf(it), a.by);
    if (ch.refused) return `refused: ${it.name}: ${ch.refused}`;
    await it.update({ [ch.path]: ch.value });
    return `ok: ${who}'s ${it.name}: ${ch.phase === "incubation" ? "incubation " : ""}${ch.was} to ${ch.left} day${ch.left === 1 ? "" : "s"} left${a.by < 0 && ch.left > ch.was + a.by ? " (a treatment never takes the last day: `cured` ends it)" : ""}`;
  }
  const names = await diseaseNames();
  const want = lc(a.disease).replace(/^the\s+/, "");
  const real = names.find((n) => lc(n) === lc(a.disease)) ?? names.find((n) => lc(n).replace(/^the\s+/, "") === want);
  if (!real) { const near = E.nearNames(a.disease, names); return `refused: "${a.disease}" is no disease in the books Dustin owns${near.length ? `; near names: ${near.join(", ")}` : ""}`; }
  if (onSheet(x, real)) return `refused: ${who} already has ${real}`;
  if (a.op === "test") {
    const T = TS();
    if (!T?.giveTest) return "failed: the test engine is not loaded in the table's window (press F5 there)";
    const kindOf = await kinds(space), kind = kindOf(x) ?? "other";
    const skill = lc(a.skill) === "cool" ? "Cool" : "Endurance";
    const spec = { skill, difficulty: a.difficulty ?? "challenging", why: `${real}: resist it` };
    const head = `${who}, ${real}, ${skill} ${E.DIFF_TEXT[spec.difficulty] ?? spec.difficulty}`;
    const done = async (res, hidden) => `ok: ${head} (${resultText(res)}): ${res.ok ? "not caught" : (await infect(x, real)) ? `caught: ${real} added to the sheet, its incubation running` : `caught, but code could not add ${real}: add it to the sheet`}${hidden ? " (rolled to you alone)" : ""}`;
    if (kind === "pc") {
      const g = await T.giveTest(x, { ...spec, asker: ASK_CATCH, data: { who, disease: real, head } });
      if (g.state === "owed") return `ok: ${head}: owed, open in their player's window; a fail adds ${real}`;
      if (g.state === "away") return `refused: ${who}'s player is away, so the test is not asked; write the line again when they are back`;
      if (g.state === "rolled") return done(g.result, false);
      return `failed: ${g.why}`;
    }
    const g = await T.rollNPC(x, { ...spec, hidden: kind === "npc" });
    return g.state === "rolled" ? done(g.result, kind === "npc") : `failed: ${g.why}`;
  }
  return (await infect(x, real)) ? `ok: ${who} has ${real}: added to the sheet, its incubation running` : `failed: code could not add ${real} to ${who}'s sheet`;
}
async function onCatchRolled({ entry, actor, result }) {
  if (!actor) return "";
  const d = entry.data ?? {};
  return `${d.head} (${resultText(result)}): ${result.ok ? "not caught" : (await infect(actor, d.disease)) ? `caught: ${d.disease} added to the sheet, its incubation running` : `caught, but code could not add ${d.disease}: add it to the sheet`}.`;
}

// Sea Sickness (Sea of Claws), by sailing (sail.js, #132), which gives its Endurance Tests: on the sheet at once, no
// incubation, or off it again -> the words for the DM; "" when code could not
export async function seaSick(a, on) {
  const it = onSheet(a, "Sea Sickness");
  if (!on) { if (it) await it.delete(); return "off the sheet"; }
  if (it) return "on the sheet";
  try { return (await addDisease(a, "Sea Sickness", { active: true })) ? "on the sheet" : ""; } catch (e) { console.warn("Malus DM | sick: sea sickness", e); return ""; }
}

// The table state's "Carrying" line (the DM Helper's status): each one on that map who carries a Critical Wound or an
// injury, so the penalty is in front of the DM before a test line is written. "" when nobody does.
// The roll's turn says what the roll's own window counted of what the roller carries (panel.js describe): "" when
// nothing of theirs is on the roll's list of modifiers.
export function counted(test) {
  try {
    const a = test?.actor;
    const html = test?.context?.breakdown?.modifiersBreakdown ?? test?.data?.context?.breakdown?.modifiersBreakdown;
    if (!a || !html) return "";
    const names = [];
    for (const i of [...itemsOf(a, "injury"), ...itemsOf(a, "critical")]) {
      names.push(i.name);
      for (const e of i.effects ?? []) { names.push(e.name); for (const sc of e.system?.scriptData ?? e.flags?.wfrp4e?.scriptData ?? []) if (sc?.label) names.push(sc.label); }
    }
    return E.countedText(html, names);
  } catch (e) { console.warn("Malus DM | sick: counted", e); return ""; }
}
export function carryLine(scene) {
  const seen = new Set(), out = [];
  for (const t of scene?.tokens ?? []) {
    const a = t.actor;
    if (!a || seen.has(a.uuid ?? a.id)) continue;
    seen.add(a.uuid ?? a.id);
    const c = carrying(a);
    if (c.length) out.push(`${isPC(a) ? E.first(a.name) : t.name}: ${c.join("; ")}`);
  }
  return out.length ? `Carrying (count it in a test it bears on; say "counted: <injury> <penalty>" in the roll's turn): ${out.join(". ")}.` : "";
}

// ---------- a healer for hire (the DM Helper's healer action; Core p. 309) ----------
let HEALERS = null;
async function loadHealers() {
  if (HEALERS) return HEALERS;
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/healers.json?t=${Date.now()}`, { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    HEALERS = Array.isArray(j?.healers) && j.healers.length ? j.healers : E.DEFAULT_HEALERS;
  } catch { HEALERS = E.DEFAULT_HEALERS; }
  return HEALERS;
}
const JOB_KEEP_MS = 14 * 86400000;
// the visit itself: the healer's Heal test in the open, applied as a PC healer's would be
async function runJob(job, space) {
  return npcHeal({ who: job.name, target: job.heal, ib: job.ib, on: job.patient, ...(job.mode === "heal" ? {} : { ending: job.what ? `${job.mode} ${job.what}` : job.mode }),
    surgeon: job.surgery ? true : undefined }, { space });
}
// a = {kind, patient, for, name?, fee?, donation?, payer?, free?, target?, ib?, source?, surgery?}. Returns the answer.
export async function healer(space, a = {}) {
  const table = await loadHealers();
  const coinOf = (v) => (v == null || v === "" ? undefined : parseCoin(v) ?? -1);
  const fee = coinOf(a.fee), donation = coinOf(a.donation);
  if (fee === -1 || donation === -1) return 'refused: a fee or a donation is coin, like "5ss" or "2/-"';
  const plan = E.healerPlan({ ...a, fee, donation }, table);
  if (plan.refused) return `refused: ${plan.refused}`;
  const pt = someone(a.patient, space);
  if (!pt) return `refused: no single token on the players' map and no sheet answers to "${a.patient}"`;
  const patient = isPC(pt.actor) ? E.first(pt.actor.name) : pt.name;
  const what = E.healerJob(plan, patient);
  const job = { id: Math.random().toString(36).slice(2, 10), for: what, name: plan.name, patient: a.patient, mode: plan.mode, what: plan.what, heal: plan.heal, ib: plan.ib,
    surgery: plan.surgery, bp: plan.bp, t: Date.now() };
  if (!(plan.bp > 0) || a.free === true) {
    const why = plan.bp > 0 ? `The fee is ${coinText(plan.bp)} (${plan.page}); you said it is settled in the story, so no card was posted.` : `No fee (${plan.page}): ${plan.note}.`;
    return `${why}\n${await runJob(job, space)}`;
  }
  const payerName = String(a.payer ?? "").trim() || (isPC(pt.actor) ? pt.actor.name : "");
  if (!payerName) return `The fee is ${coinText(plan.bp)} (${plan.page}). ${patient} is no player's character, so code tracks no coin for them: say who pays. A PC who pays gets the card (add payer: "<PC>"); if the fee is settled in the story, add free: true. Nothing was rolled.`;
  const shop = globalThis.MalusShop;
  if (!shop?.act) return "failed: shopping is not loaded in the table's window (press F5 there), so no pay card could be posted";
  const ans = String(await shop.act(space, { op: "bill", to: payerName, amount: `${plan.bp}bp`, for: what }, {}) ?? "");
  if (!/^Pay card for /.test(ans)) return `No pay card was posted, so nothing was rolled: ${ans}`;
  const sp = spaceState(space);
  sp.jobs = [...sp.jobs.filter((j) => Date.now() - Number(j.t ?? 0) < JOB_KEEP_MS), job];
  await saveSpace(space, sp);
  return `${plan.name} asks ${coinText(plan.bp)} (${plan.page})${plan.note ? `: ${plan.note}` : ""}. ${ans} Nothing is rolled until it is paid: then code rolls the healer's Heal test in the open, applies it and tells you. Never roll or heal for this visit yourself.`;
}
// upkeep.js: a bill of the shop's was paid ({for, space}); one of ours is the visit it pays for
export async function billPaid(paid = {}) {
  if (!tableGM() || !paid.for) return null;
  const space = paid.space ?? "campaign";
  const sp = spaceState(space);
  const job = sp.jobs.filter((j) => j.for === paid.for).sort((x, y) => x.t - y.t)[0];
  if (!job) return null;
  sp.jobs = sp.jobs.filter((j) => j !== job);
  await saveSpace(space, sp);
  let text;
  try { text = await runJob(job, space); } catch (e) { console.error("Malus DM | sick: a healer's visit", e); text = `code failed on it (${String(e?.message ?? e).slice(0, 100)}): roll the healer with roll {who, target, ib, on}`; }
  const line = `[Healer, from the DM Helper: ${job.for} is paid. ${text.replace(/\n/g, " ")}]`;
  await tell(line, space, true);
  return line;
}

// ---------- wiring ----------
export function initSick() {
  if (globalThis.MalusSick) return;
  globalThis.MalusSick = { build: BUILD, plan, days, dueText, healLine, healOffer, healRolled, npcHeal, people, spaceState, diseaseLine, fightEnd, fightRecord: recOf, missed, missedBack, healer, billPaid, carrying, carryLine, counted, seaSick, engine: E, log: LOG,
    // the PC step (dm-kit/build-test/disease-and-healing): sandbox copies counted as at the table, a stand-in for the
    // bridge's list, forced d10s, nothing to the DM
    test: { here: async (ids) => { const sp = spaceState("sandbox"); sp.testHere = (ids ?? []).map(String); await saveSpace("sandbox", sp); return sp.testHere; },
      recurring: (v) => { TEST.recurring = v; return v; }, d10: (list) => { TEST.d10.length = 0; TEST.d10.push(...(list ?? [])); return TEST.d10.length; },
      quiet: (on) => { LOG.quiet = !!on; try { game.socket.emit(CHANNEL, { sick: { kind: "quiet", on: !!on } }); } catch {} return LOG.quiet; }, state: (a) => stateOf(a), table: () => table() } };
  const T = TS();
  T?.onResult?.(ASK, onSickRolled);
  T?.onResult?.(ASK_REST, onRestRolled);
  T?.onResult?.(ASK_INF, onInfectionRolled);
  T?.onResult?.(ASK_CATCH, onCatchRolled);
  Hooks.on("createItem", onCritical);
  Hooks.on("malusFightSettled", onSettled);
  Hooks.on("preCreateChatMessage", dropWhisper);
  Hooks.on("deleteCombat", (c) => { if (tableGM() && isFight(c)) fightEnd(c).catch((e) => console.warn("Malus DM | sick: a fight's end", e)); });
  // losing Wounds frees the one Heal roll (Core p. 123): written in the same change, in whichever window makes it
  Hooks.on("preUpdateActor", (a, ch) => {
    try {
      const nv = ch?.system?.status?.wounds?.value ?? ch?.["system.status.wounds.value"];
      if (nv === undefined || nv === null) return;
      const st = a.getFlag?.("world", E.FLAG);
      if (st && st.heal !== null && st.heal !== undefined && Number(nv) < Number(a.system?.status?.wounds?.value ?? 0)) {
        ch.flags = ch.flags ?? {}; ch.flags.world = ch.flags.world ?? {};
        ch.flags.world[E.FLAG] = { ...(ch.flags.world[E.FLAG] ?? {}), heal: null };
      }
    } catch (e) { console.warn("Malus DM | sick: wounds", e); }
  });
  Hooks.on("updateActor", (a, ch) => { if (ch?.system?.status?.wounds?.value !== undefined) dropFullOffer(a); });
  game.socket?.on?.(CHANNEL, (msg) => {
    const m = msg?.sick;
    if (!m) return;
    if (m.kind === "quiet") { LOG.quiet = !!m.on; return; }
    if (m.kind === "line") { if (LOG.quiet && game.user?.isGM) LOG.lines = [...LOG.lines, { at: m.at, space: m.space, text: String(m.text ?? "") }].slice(-40); return; }
    if (m.kind === "heal") { if (tableGM()) takeHeal(m).catch((e) => console.warn("Malus DM | sick: Heal", e)); }
    else if (m.kind === "healTaken" && m.to === game.user.id) acks.get(m.id)?.();
  });
  loadTable(); loadInjuries();
  console.log("Malus DM | disease and healing ready");
}
