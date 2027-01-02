// Malus Narrator: magic and prayers, the Foundry part (issue #93 Build 1, brief project-files/briefs/magic-and-prayers.md).
// An NPC casts, channels or prays by the DM's line ("> Cast:", "> Channel:", "> Pray:"), read by fight.js in the table
// GM's window and handed to line() here. The WFRP4e system's own test is rolled there with no dialog, in the open, with
// the line's modifier, the armour penalty (Winds of Magic) and Malignant Influence where "> Do: influence on" stands.
// Then, in this order: a miscast or Wrath the card names is rolled in the open at once (fight.js openTable); an
// overcast the line names is spent by the system's own overcast (an NPC's spare SL, column by column); a successful
// cast or granted prayer is "Used" (the system's own magic card, its scripts); its damage is applied to each target by
// the system's applyDamage with the test and the spell, then the fight engine's after-damage steps (fight.js
// spellHarm); a touch on an unwilling target in a fight first goes through the fight engine's Opposed Melee (Brawling)
// Test (fight.js touchAttack: a PC target defends by their own choice); a scripted effect goes on each target, its own
// test through the test engine (a PC's owed in their player's window, an NPC's rolled in the open). The DM gets ONE
// answer (magic-engine.js answerLine), through fight.js's tellDM.
// Rule Zero: a PC never casts or prays by this line (their player does, from the sheet: Build 2), a PC's test against a
// spell is theirs to roll, and their defence against a touch is theirs to pick.
// Build 2a (a player's caster) is magic-pc.js, started from initMagic with this file's helpers; a line counts its
// standing modifiers ("> Do: casting|praying") here too. Build 2b: a cast may be dispelled before it is used, by an NPC it
// is on or a PC who is asked (magic-dispel.js); it waits for them, and goes on after a reload of this window (goOn).
// Pure parts: magic-engine.js (tools/test/magic-engine.test.mjs). This file on a mock: tools/test/magic-foundry.test.mjs.
// PC step: dm-kit/build-test/magic/. Campaign-neutral: no scene, actor, spell or god named here.
import * as E from "./magic-engine.js";
import { tokenNamed, openTable, locationName, isOut, outWhy, takeTurn, noteActed } from "./fight.js";
import { askType, breathOfSpell, breathSpell } from "./fight-area-engine.js";   // the spells that are a Breath attack (#178)
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { RUN_WAIT_MS } from "./blows-engine.js";
import { limitWords } from "./limits-engine.js";   // what the book's -30 and +60 took off a roll (#156)
import * as PC from "./magic-pc.js";
import { cardTest } from "./card-test.js";
import * as D from "./magic-dispel.js";
import * as A from "./area.js";   // everyone inside a spell's area (#178)
import * as Summon from "./summon.js";   // creatures a spell calls up (#176)
import { rowOf as summonRow } from "./summon-engine.js";
import * as Hop from "./hop.js";         // spells that move somebody in one jump (#214)
import { rowOf as hopRow } from "./hop-engine.js";

export const BUILD = "magic 2027-01-02 a hops (#214 B2) after 2027-01-01 d whose turn it still is (#210), the -30 and +60 limit held at the roll, Advantage on top (#156), after #178 B2 r2 (Breath and Stream of Corruption are attacks) after #176 B2 r3 (summoning) after #178 B1 r5 (areas; a touch names itself to the second-attack stop #200), a card that cannot be read #194, after #173 (a player's spell is their Action) after #138 (nobody out by Die Another Day is a target) after #93 B2b r1 (a player's prayers, the Wrath and Sin; dispelling; the same Lore's Advantage) after B2a r4";   // change it with every push: the PC test reloads a login that runs another
const MOD = "malus-narrator";
const CHANNEL = "module.malus-narrator";
const G = () => globalThis.game;
const F = () => globalThis.MalusFight ?? {};
const lc = (s) => String(s ?? "").trim().toLowerCase();
const rid = () => Math.random().toString(36).slice(2, 10);
const APPLY_MS = 8000;       // an effect's own script may open a dialog (Twitch's Dexterity Test): the answer does not wait on it
const TOUCH_MS = 20000;      // an NPC's defence against a touch is rolled at once: a PC's may take longer (a line follows)
const RESIST = "spell-resist";   // the test engine's handler name for a PC's owed test against a spell

const M = { build: BUILD, lines: [], log: [], forced: [] };
const note = (x) => { M.log = [...M.log, { at: Date.now(), ...x }].slice(-60); };

// ---------------------------------------------------------------- the answer
async function say(mode, text) {
  M.lines = [...M.lines, { at: Date.now(), mode, text }].slice(-30);
  const tell = F().say;
  if (typeof tell === "function") return tell(mode, text);
  console.warn("Malus magic | fights by code is not loaded: the DM was not told", text);
}
const refuse = (mode, what, why) => say(mode, E.refusedLine(what, why));

// ---------------------------------------------------------------- the sheet
const tokensOf = (scene) => (scene ? (scene.tokens.contents ?? [...scene.tokens]) : []);
const isPCActor = (a) => !!a && a.type === "character" && !a.getFlag?.("world", "fallen");
const config = () => G().wfrp4e?.config ?? {};
const nameOf = (t) => t?.name ?? t?.actor?.name ?? "someone";
const sideOf = (t) => Number(t?.disposition ?? t?.document?.disposition ?? 0);
function loresOf(actor, item) {
  const out = [];
  for (const l of [item?.system?.lore?.value].flat()) if (l) out.push(l);   // a list since 10.x ([""] for an Arcane spell)
  for (const t of actor?.itemTypes?.talent ?? []) {
    const m = String(t.name ?? "").match(/^(?:Arcane Magic|Chaos Magic|Dark Magic)\s*\(([^)]+)\)/i);
    if (m) out.push(m[1]);
  }
  return out;
}
const windsOf = (lores) => lores.map((l) => config().magicWind?.[l] ?? config().magicWind?.[lc(l)]).filter(Boolean);
// the worn armour on each location, as the system counts it for damage (actor.status.armour[loc].layers)
// what a standing modifier tied to one Lore ("+1 SL Ghyran") is matched with: the spell's own Lore; a Petty or Arcane
// spell (no Lore of its own) is cast with its caster's Lore, so their Arcane Magic talents' Lores
function spellLoresOf(actor, item) {
  const own = loresOf(null, item).filter((l) => !["petty", "arcane", "none"].includes(lc(l)));
  return own.length ? own : loresOf(actor, null);
}
// the Lore a cast counts as for the Round's record: Petty Magic is of none
const castLores = (actor, item) => (loresOf(null, item).some((l) => lc(l) === "petty") ? [] : spellLoresOf(actor, item).map((l) => config().magicLores?.[l] ?? l));
// +1 Advantage in the roll it is gained for (a caster whose target had a spell of the same Lore cast on it this Round)
const advantageTens = () => { try { return Number(G().settings.get("wfrp4e", "homebrew")?.advantageBonus ?? 10) || 0; } catch { return 10; } };
function sameLore(scene, targets, actor, item) {
  const note = D.sameLore(scene, targets, castLores(actor, item));
  return note ? { note, tens: advantageTens() } : null;
}
function armourOf(actor) {
  const out = [], st = actor?.status?.armour ?? actor?.system?.status?.armour ?? {};
  for (const [loc, v] of Object.entries(st)) {
    if (!v || !Array.isArray(v.layers) || loc === "shield") continue;
    const layers = v.layers.filter((y) => !y.source || y.source.type === "armour" || y.source.system?.tags?.has?.("armour"))
      .map((y) => ({ value: Number(y.value) || 0, type: y.armourType ?? y.source?.system?.armorType?.value ?? (y.metal ? "mail" : "softLeather") }));
    out.push({ loc: locationName(loc), layers });
  }
  return out;
}
const spellsOf = (actor, kind) => [...(kind === "pray" ? actor?.itemTypes?.prayer ?? [] : actor?.itemTypes?.spell ?? [])];
const rangeOf = (item) => item?.system?.Range ?? item?.system?.range?.value ?? "";
const targetOf = (item) => item?.system?.Target ?? item?.system?.target?.value ?? "";
const damaging = (item) => !!(item?.system?.damage?.value || item?.system?.damage?.dice || item?.system?.magicMissile?.value);
const effectsOf = (item) => { try { return [...(item?.targetEffects ?? [])]; } catch { return []; } };
const areaOf = (item) => { try { return [...(item?.areaEffects ?? [])]; } catch { return []; } };
const scripted = (item) => effectsOf(item).length > 0 || areaOf(item).length > 0 || (item?.effects?.size ?? 0) > 0;
function inFight(tok) {
  try { return !!G().combats?.some?.((c) => c.started !== false && c.combatants?.some?.((cb) => cb.tokenId === tok.id)); } catch { return false; }
}

// ---------------------------------------------------------------- Malignant Influence
export const influenceOf = (scene) => scene?.getFlag?.("world", "malusInfluence") ?? null;
// "> Do: influence on, <why>" / "> Do: influence off" (do.js): the flag on the players' map
export async function influence(on, why = "", { scene = G().scenes?.active } = {}) {
  if (!scene) return "failed: there is no active scene";
  if (on) await scene.setFlag("world", "malusInfluence", { on: true, why: String(why ?? "").trim(), at: Date.now() });
  else await scene.unsetFlag("world", "malusInfluence");
  return on ? `ok: Malignant Influence is on ${scene.name}${why ? ` (${why})` : ""}: code ticks the system's box on every cast and channel there (a Dark Lore caster's own excepted).`
    : `ok: no Malignant Influence on ${scene.name} now.`;
}
// the table state's line (the DM Helper's status): Malignant Influence, standing modifiers, held power, a player's cast
// still waiting
// (and, last, a mine train off its rails: sky.js, #214 Build 2)
export const statusLine = (scene = G().scenes?.active) => {
  let more = [];
  try { more = [...PC.statusParts(scene), ...D.statusParts(scene), ...A.statusParts(scene), ...Summon.statusParts(scene), ...Hop.statusParts(scene), globalThis.MalusSky?.railsStatus?.(scene) ?? ""]; } catch (e) { console.warn("Malus magic | status", e); }
  return [E.influenceWords(influenceOf(scene)), ...more].filter(Boolean).join(". ");
};

// ---------------------------------------------------------------- one line
function forcedDie(test) {
  const f = M.forced?.length ? M.forced.shift() : null;
  if (f?.roll != null && test?.preData) test.preData.roll = Number(f.roll);
}
function modelOfMagic() {
  return globalThis.CONFIG?.ChatMessage?.dataModels?.magic ?? null;
}
// the system's "Use": its magic card and castSpellPrayer scripts, aimed at our targets alone (not at whatever this
// window's user has targeted on the map, which the system reads first)
async function use(test, targets) {
  const Model = modelOfMagic();
  if (!Model?.create) return { error: "the system's magic card is not reachable" };
  const u = G().user, own = Object.getOwnPropertyDescriptor(u, "targets");
  try {
    Object.defineProperty(u, "targets", { value: new Set(), configurable: true, writable: true });
    if (test.context) test.context._targets = targets.map((t) => ({ token: t.id, actor: t.actor?.id, scene: t.parent?.id, alias: t.name }));
    const msg = await Model.create({ test });
    return { msg };
  } catch (e) {
    console.warn("Malus magic | use", e);
    return { error: String(e?.message ?? e) };
  } finally {
    if (own) Object.defineProperty(u, "targets", own); else delete u.targets;
  }
}
// what each step of an overcast costs, by the spell's Lore (Winds of Magic), or 1 each
function overcastTable(test) {
  let table;
  try { table = G().settings.get("wfrp4e", "useWoMOvercast") ? config().overCastTable?.(test.spell?.system?.lore?.value ?? test.item?.system?.lore?.value) : null; } catch { table = null; }
  return table ?? Object.fromEntries(["range", "target", "AoE", "duration", "damage", "other"].map((k) => [k, Array.from({ length: 12 }, () => ({ cost: 1 }))]));
}
const stepCost = (test, column) => Number(overcastTable(test)?.[column]?.[0]?.cost ?? 1) || 1;
// spend the spare SL on the line's columns, one step each, by the system's own overcast
async function overcast(test, columns, channelled, power) {
  const oc = test.result?.overcast;
  if (!oc) return { text: "" };
  if (power && !test.result.totalPower) {   // the boon Total Power: the roll's tens die for overcasting (Winds of Magic)
    const add = Math.floor(Number(test.result.roll) / 10);
    oc.total = Number(oc.total ?? 0) + add; oc.available = Number(oc.available ?? 0) + add;
  }
  const spare = Number(oc.available) || 0;
  const plan = E.overcastPlan({ available: spare, usage: oc.usage ?? {}, table: overcastTable(test), columns, channelled });
  for (const s of [...plan.spend]) {
    const before = Number(test.result.overcast.available);
    try { await test._overcast(s.column); } catch (e) { console.warn("Malus magic | overcast", e); }
    const took = before - Number(test.result.overcast.available);
    if (took > 0) s.cost = took;   // what the system charged, whatever table it used
    else {   // the system would not: say so, and give the SL back
      plan.spend = plan.spend.filter((x) => x !== s);
      plan.skipped.push({ column: s.word, why: "the system would not raise it" });
    }
  }
  plan.left = Number(test.result.overcast.available) || 0;
  return { text: E.overcastText(plan, spare), plan };
}
// the system's applyEffect, or "held" when it has not finished in APPLY_MS (its script waits on a dialog in the GM window)
async function apply(actor, effectData, messageId) {
  let timer;
  const held = new Promise((r) => { timer = setTimeout(() => r("held"), M.applyMs ?? APPLY_MS); });
  try { return await Promise.race([Promise.resolve(actor.applyEffect({ effectData, messageId })).then(() => "done"), held]); }
  finally { clearTimeout(timer); }
}
// a scripted effect on one target: put on, or its own test first
async function putEffect(effect, tok, { test, mode, msg, casterSl, spell }) {
  let data = null;
  try { data = effect.convertToApplied?.(test) ?? effect.toObject?.(); }
  catch (e) { console.warn("Malus magic | effect", e); return { name: effect.name ?? spell, state: "other", why: String(e?.message ?? e).slice(0, 120) }; }
  return putData(data, tok, { mode, msgId: msg?.id ?? null, c: { sl: casterSl, spell } }, { name: effect.name ?? spell, avoidTest: effect.system?.transferData?.avoidTest });
}
// the same as plain data, for an area that keeps it (area.js, #178): without the cast's test, which putData puts back
function dataOf(effect, test) {
  const d = effect.convertToApplied?.(test) ?? effect.toObject?.() ?? {}, src = typeof d.toObject === "function" ? d.toObject() : d;
  const out = { ...src, name: src.name ?? effect.name };
  return JSON.parse(JSON.stringify(noTest(out)));
}
const noTest = (d) => { if (!d?.system?.sourceData?.test) return d; const { test: _test, ...rest } = d.system.sourceData; return { ...d, system: { ...d.system, sourceData: rest } }; };
// x: {mode, msgId (the magic card), test, c: {sl, spell}}
async function putData(data, tok, x, { name = data?.name ?? x.c.spell, avoidTest = null } = {}) {
  const out = { name }, spell = x.c.spell, msg = x.msgId ? { id: x.msgId } : null, mode = x.mode, casterSl = x.c.sl;
  try {
    if (x.test && data?.system?.sourceData && !data.system.sourceData.test) data = { ...data, system: { ...data.system, sourceData: { ...data.system.sourceData, test: x.test } } };
    const avoid = E.avoidSpec(data?.system?.transferData?.avoidTest ?? avoidTest);
    const dur = data?.duration?.rounds ? `${data.duration.rounds} Rounds` : "";
    if (avoid?.system) {   // only the system can run a script's test: its own route, in the owner's window
      if (await apply(tok.actor, [data], msg?.id) === "held") return { ...out, state: "held" };
      return { ...out, state: "system" };
    }
    if (!avoid) {
      if (await apply(tok.actor, [data], msg?.id) === "held") return { ...out, state: "held" };
      return { ...out, state: "on", duration: dur };
    }
    const T = globalThis.MalusTests;
    if (!T?.giveTest) return { ...out, state: "other", why: "the test engine is not loaded" };
    const plain = globalThis.foundry?.utils?.deepClone ? globalThis.foundry.utils.deepClone(data) : JSON.parse(JSON.stringify(data));
    if (plain?.system?.transferData?.avoidTest) plain.system.transferData.avoidTest.value = "none";   // its test is ours now
    const label = `${avoid.difficulty[0].toUpperCase()}${avoid.difficulty.slice(1)} ${avoid.skill ?? avoid.characteristic} Test`;
    const r = await T.giveTest(tok.actor, { ...(avoid.skill ? { skill: avoid.skill } : { characteristic: avoid.characteristic }), difficulty: avoid.difficulty,
      why: `against ${spell}`, asker: RESIST, turn: true,
      data: { effect: plain, tokenUuid: tok.uuid ?? tok.document?.uuid, name: out.name, spell, casterSl, reversed: avoid.reversed, opposed: avoid.opposed, mode, messageId: msg?.id ?? null } });
    if (r.state === "owed") return { ...out, state: "owed", test: label };
    if (r.state === "away") return { ...out, state: "away", test: label };
    if (r.state !== "rolled") return { ...out, state: "other", why: r.why ?? r.state };
    const res = r.result;
    const test1 = `${res.roll} against ${res.target}, ${res.sl >= 0 ? "+" : ""}${res.sl} SL`;
    if (E.avoided({ succeeded: res.ok, sl: res.sl, casterSl, reversed: avoid.reversed, opposed: avoid.opposed })) return { ...out, state: "resisted", test: test1 };
    if (await apply(tok.actor, [plain], msg?.id) === "held") return { ...out, state: "held", test: test1 };
    return { ...out, state: "failed", test: test1, duration: dur };
  } catch (e) {
    console.warn("Malus magic | effect", e);
    // warhammer-lib throws this when an effect aimed at items finds none of the target's items to work on
    const why = String(e?.message ?? e) === "Failed to apply Effect" ? "the system found none of their items for it to work on" : String(e?.message ?? e).slice(0, 120);
    return { ...out, state: "other", why };
  }
}
// what lands on one target: damage, then each scripted effect. An area says which (area.js, #178): amount (0: its rule
// does the harm), effects (data, in place of the item's own), wounded (data that goes on whoever lost a Wound)
async function land(tok, { test, item, mode, msg, boon, spell, amount = null, effects = null, wounded = [], x = null }) {
  const t = { name: tok.name, effects: [] };
  const dmg = amount ?? Number(test?.result?.damage);
  if (Number.isFinite(dmg) && dmg > 0 && F().harm) {
    const raw = test?.result?.hitloc?.result ?? "body";
    const loc = tok.actor?.convertHitLoc?.(raw) ?? raw;
    const d = await F().harm(tok, dmg, { test, item, loc, extraCrit: boon === "wound" });
    t.damage = d.error ? { amount: dmg, loc: d.loc, error: d.error } : d;
  }
  if (!effects) for (const e of effectsOf(item)) t.effects.push(await putEffect(e, tok, { test, mode, msg, casterSl: Number(test.result?.SL ?? 0), spell }));
  else for (const d of [...effects, ...(Number(t.damage?.lost) > 0 ? wounded : [])]) t.effects.push(await putData(d, tok, x));
  return t;
}

// the touch's result, from fight.js settle(): the spell lands on that target or not
const touches = new Map();   // touchId -> {resolve, late}
export async function touched(id, res) {
  const t = touches.get(id);
  if (!t) return;
  if (t.resolve) { touches.delete(id); return t.resolve(res); }
  if (t.late) { touches.delete(id); return t.late(res); }
  t.early = res;   // came between the wait's end and its follow-up being set
}
function later(id, fn) {
  const t = touches.get(id);
  if (t?.early) { touches.delete(id); return fn(t.early); }
  touches.set(id, { late: fn });
}

export async function line(text, mode = "campaign") {
  const what = String(text ?? "").trim().replace(/\*+/g, "");
  const p = E.parseMagicLine(what);
  if (!p) return refuse(mode, what, `it is not a "> Cast:", "> Channel:" or "> Pray:" line.`);
  if (p.error) return refuse(mode, what, `${p.error}.`);
  const scene = G().scenes?.active;
  if (!scene) return refuse(mode, what, "there is no active scene.");
  const toks = tokensOf(scene);
  const ct = tokenNamed(toks, p.caster);
  if (!ct?.actor) return refuse(mode, what, `no single token "${p.caster}" on ${scene.name}.`);
  const actor = ct.actor;
  if (isPCActor(actor)) return refuse(mode, what, `${ct.name} is a PC: their player casts or prays from the sheet (Rule Zero).`);
  const items = spellsOf(actor, p.kind);
  const word = p.kind === "pray" ? "prayer" : "spell";
  const head = E.splitPlace(p.head, items.map((i) => i.name));
  if (!head.name) return refuse(mode, what, `${ct.name} has no ${word} "${head.asked}" on the sheet (has: ${items.map((i) => i.name).join(", ") || "none"}).`);
  const item = items.find((i) => i.name === head.name);
  if (p.kind === "cast" && hopRow(item.name)) {   // it moves somebody in one jump (hop.js, #214): the line names the place
    const h = String(p.head), cut = [item.name, item.name.replace(/\s*\([^)]*\)\s*$/, "")].find((n) => lc(h).startsWith(lc(n)));
    const rest = [cut ? h.slice(cut.length) : [head.targets.length ? `on ${head.targets.join(", ")}` : "", ...head.places].join(" "), ...p.more].filter((x) => String(x).trim()).join(", ");
    const a = await Hop.aim({ item, ct, scene, rest, toks, far: (p.overcast ?? []).includes("range") });
    if (a.error) return refuse(mode, what, a.error);
    const out = a.targets.find(isOut);
    if (out) return refuse(mode, what, outWhy(out.name));
    return cast({ p, what, mode, scene, ct, actor, item, targets: a.targets, notes: [...p.notes], hop: a.hop });
  }
  const calls = p.kind === "channel" ? null : summonRow(item.name);   // it calls a creature up (summon.js, #176)
  const plan = calls ? null : A.planOf({ item, ct, scene });   // an area (area.js, #178): somebody named or a place says where it goes
  // the targets: the head's, then the parts after it that name a token (the rest are notes)
  const names = [...head.targets], notes = [...p.notes], places = [], aimed = calls ? calls.at !== "target" : !!plan && !["none", "target"].includes(plan.need);
  // "towards Otto" names Otto, "at the well" the well
  const where = (x) => (tokenNamed(toks, A.bare(x)) ? names.push(A.bare(x)) : places.push(x));
  head.places.forEach(where);
  for (const x of p.more) {   // "Gundrik and Otto": each name a token, or the part is a note
    const parts = E.targetsIn(x), hits = parts.filter((n) => tokenNamed(toks, n));
    if (!hits.length) { if (aimed && !places.length && E.saysWhere(x)) where(x); else notes.push(x); continue; }
    if (hits.length < parts.length) return refuse(mode, what, `no single token "${parts.find((n) => !tokenNamed(toks, n))}" on ${scene.name}.`);
    names.push(...parts);
  }
  const targets = [];
  for (const n of names) {
    const tt = tokenNamed(toks, n);
    if (!tt?.actor && aimed && names.length === 1 && !places.length) { places.push(n); continue; }   // "on the well": a place
    if (!tt?.actor) return refuse(mode, what, `no single token "${n}" on ${scene.name}.`);
    if (isOut(tt)) return refuse(mode, what, outWhy(tt.name));
    if (!targets.includes(tt)) targets.push(tt);
  }
  if (A.auraOnSelf(item)) targets.splice(0, targets.length, ct);   // an aura is its caster's, whoever was named
  if (!plan && !calls && !targets.length && E.isSelf(targetOf(item))) targets.push(ct);
  let area = null, summon = null;
  if (calls) {
    const a = await Summon.aim({ item, ct, scene, targets, places, notes, far: (p.overcast ?? []).includes("range") });
    if (a.error) return refuse(mode, what, a.error);
    summon = a.summon;
    notes.splice(0, notes.length, ...a.notes); targets.splice(0, targets.length, ...a.targets);
  }
  if (plan) {
    const a = await A.aim(plan, { ct, scene, item, targets, places, said: notes, far: (p.overcast ?? []).includes("range") });
    if (a.error) return refuse(mode, what, a.error);
    area = a.area; notes.push(...a.notes);
    targets.splice(0, targets.length, ...a.tokens);   // who stands in it now: they may dispel it
  }
  const breath = p.kind === "cast" ? breathSpell(item) : null;   // a Breath attack comes of it (#178): known before the die falls
  if (breath) {
    if (targets.length !== 1) return refuse(mode, what, `it is a Breath attack at one target, and whoever stands near them or on the way is in it: "> Cast: ${ct.name}, ${item.name} on <target>".`);
    const b = breathOfSpell({ spell: breath, name: item.name, said: [...notes, ...p.notes].join(" ") });
    if (!b.type) return refuse(mode, what, askType(ct.name, `> Cast: ${ct.name}, ${item.name} on ${targets[0].name}`).replace("its sheet", "it: you say which suits their magic"));
    const why = F().breathPlan?.(ct, targets[0], { ...b, look: true })?.why;
    if (why) return refuse(mode, what, why);
  }
  return cast({ p, what, mode, scene, ct, actor, item, targets, notes, area, summon });
}

async function cast({ p, what, mode, scene, ct, actor, item, targets, notes, area = null, summon = null, hop = null }) {
  const lores = loresOf(actor, item), winds = windsOf(lores);
  const mods = [], f = { kind: p.kind, caster: ct.name, spell: item.name, mods, notes: notes.map((n) => `(${n})`), targets: [] };
  let slBonus = p.sl;
  if (p.kind !== "pray") {
    const ap = E.armourPenalty({ locations: armourOf(actor), lores });
    if (ap.note) mods.push(ap.note);
    slBonus += ap.sl;
  }
  if (p.modifier) mods.push(`${p.modifier > 0 ? "+" : ""}${p.modifier} by the line`);
  if (p.sl) mods.push(`${p.sl > 0 ? "+" : ""}${p.sl} SL by the line`);
  // the standing modifiers on this caster and their place (Build 2a): added as a player's are, inside the book's limits
  let modifier = p.modifier, minus = p.minus ?? 0;   // minus: the penalties in it (limits.js holds each side to the book, #156)
  const own = spellLoresOf(actor, item);
  const st = PC.standingFor(actor, scene, p.kind === "pray" ? "praying" : "casting", own, windsOf(own));
  if (st.none) return refuse(mode, what, `${ct.name} cannot ${p.kind === "pray" ? "pray" : "cast or channel"} now: ${E.standingWords(st.none)} (a standing modifier; "> Do: ${st.none.kind} ${st.none.on === "here" ? "here" : ct.name}, off" takes it off).`);
  if (st.count) {
    modifier += st.tens; minus += st.minus; slBonus += st.sl;
    for (const w of st.words) mods.push(`${w} (a standing modifier)`);
  }
  const same = p.kind === "cast" ? sameLore(scene, targets, actor, item) : null;
  if (same) mods.push(same.note);
  const flag = influenceOf(scene);
  const influenced = p.kind !== "pray" && E.ticksInfluence({ flag, lores, winds });
  if (influenced) mods.push(E.influenceWords(flag));
  const channelledBefore = p.kind === "cast" ? Number(item.system?.cn?.SL ?? 0) : 0;
  const heldBefore = Number(item.system?.cn?.SL ?? 0);
  const ctx = { skipDialog: true, targets: targets.filter((t) => t !== ct).map((t) => t.object ?? t),
    malusLine: true,   // magic-pc.js leaves a line's roll alone (it fills a player's dialog)
    ...(minus ? { malusMinus: minus } : {}),
    fields: { modifier, slBonus, rollMode: "publicroll", ...(influenced ? { malignantInfluence: true } : {}) } };
  const setup = p.kind === "pray" ? "setupPrayer" : p.kind === "channel" ? "setupChannell" : "setupCast";
  if (typeof actor[setup] !== "function") return refuse(mode, what, `the system has no ${setup} for ${ct.name}.`);
  await takeTurn(scene, ct.id);   // written straight after a PC's done turn: the tracker goes on to the caster (#138)
  const test = await actor[setup](item, ctx);
  if (!test) return refuse(mode, what, `the system made no roll for ${ct.name}'s ${item.name}.`);
  noteActed(scene, ct.id);
  if (same) { try { await actor.modifyAdvantage(1); } catch (e) { console.warn("Malus magic | Advantage for the same Lore", e); } }
  const sinOf = () => { const s = actor.system?.status?.sin; const n = Number(typeof s === "object" ? s?.value : s); return Number.isFinite(n) ? n : null; };
  const sinBefore = p.kind === "pray" ? sinOf() : null;
  forcedDie(test);
  PC.addAdvantage(test, same?.tens);
  await test.roll();
  mods.push(limitWords(test));
  const r = test.result ?? {};
  note({ what, roll: r.roll, sl: r.SL, outcome: r.castOutcome ?? r.outcome, critical: !!r.critical });
  f.test = { roll: r.roll, target: r.target, sl: Number(String(r.SL ?? 0).replace(/^\+/, "")) || 0 };
  f.cn = Number(item.system?.cn?.value ?? 0);
  if (channelledBefore) f.channelled = channelledBefore;
  const ok = p.kind === "pray" ? r.outcome === "success" : p.kind === "channel" ? r.outcome === "success" : r.castOutcome === "success";
  f.outcome = p.kind === "pray" ? (ok ? "granted" : "refused") : p.kind === "cast" ? (ok ? "cast" : "failed") : "channelled";
  // 1. a miscast or Wrath, in the open, at once
  const tabs = E.tablesToRoll(r);
  f.nulled = tabs.nulled;
  f.tables = [];
  const T = G().wfrp4e?.tables;
  for (const t of tabs.roll) {
    try {
      const got = await openTable(T, t.key, t.modifier);
      f.tables.push(got ? { label: t.label, roll: got.roll, modifier: t.modifier, name: got.name ?? got.title ?? "", text: strip(got.result ?? got.text ?? "") }
        : { label: t.label, error: `there is no ${t.key} table` });
    } catch (e) { f.tables.push({ label: t.label, error: String(e?.message ?? e) }); }
  }
  if (p.kind === "pray") {
    // the system takes 1 Sin after a Wrath without waiting for its update (prayer-test.js), so it is worked out here
    if (sinBefore != null) f.sin = r.wrath ? E.sinAfterWrath(sinBefore) : sinBefore;
  }
  Object.assign(f, roundOf(ct));
  if (p.kind === "channel") {
    // the system writes the held SL by an update it does not wait for: up to 2 s for it to show (PC step 12-15 read 0 once)
    const heldNow = () => Number((actor.items.get(item.id) ?? item).system?.cn?.SL ?? 0);
    for (let i = 0; ok && heldNow() === heldBefore && i < 20; i++) await new Promise((res) => setTimeout(res, 100));
    f.held = { sl: heldNow(), cn: f.cn };
    return say(mode, E.answerLine(f));
  }
  // 2. a Critical Casting's boon, an overcast
  let boon = null;
  if (p.kind === "cast" && ok && r.critical) {
    boon = E.boonFor({ damaging: damaging(item), named: p.boon, totalPower: !!r.totalPower });
    f.critical = true; f.boon = boon;
    if (boon === "unstoppable") { try { await test.message?.setFlag?.(MOD, "unstoppable", true); } catch {} }
  }
  if (!ok) return say(mode, E.answerLine(f));
  return inRun({ what, mode, scene, ct, actor, item, targets, area, summon, hop, f, test, msg: test.message, boon, columns: p.overcast, willing: p.willing, channelled: channelledBefore,
    odds: { sl: PC.rolledSl(test), skill: D.magickOf(actor)?.total ?? 0, need: D.neededFor(test, { cn: f.cn, channelled: channelledBefore }), power: boon === "power" } });
}
// The rest of a cast, in the run it is a line of: the run waits while PCs may dispel it, as long as it does for an
// attack's result (blows-engine.js); then the DM is told, and the cast goes on by itself when they have picked.
async function inRun(c) {
  let timer = null;
  const waited = new Promise((done) => {
    const ms = M.runWaitMs ?? RUN_WAIT_MS;
    c.asked = (names) => {
      timer = setTimeout(() => { if (names().length) done(say(c.mode, E.offerWaitedLine({ what: c.what, names: names(), minutes: Math.max(1, Math.round(ms / 60000)) }))); }, ms);
    };
  });
  const landing = dispelled(c);
  landing.catch((e) => console.error("Malus magic | a cast's landing", e));
  try { return await Promise.race([landing, waited]); } finally { clearTimeout(timer); }
}
// may it be dispelled (magic-dispel.js)? then it lands. before: the offers a reload found open on its card
async function dispelled(c, before = null) {
  const { f, test, mode } = c;
  if (f.kind === "cast" && c.boon !== "unstoppable") {
    const d = await D.dispels({ msg: c.msg, test, spell: f.spell, caster: c.ct, scene: c.scene, targets: c.targets, willing: c.willing, mode, offer: true, asked: c.asked, odds: c.odds,
      keep: { what: c.what, casterId: c.ct.id, itemId: c.item.id, targetIds: c.targets.map((t) => t.id), area: c.area ?? null, summon: c.summon ?? null, hop: c.hop ?? null, f, boon: c.boon, columns: c.columns, willing: c.willing, channelled: c.channelled, odds: c.odds } }, before);
    f.dispels = d.texts;
    Object.assign(f, roundOf(c.ct));
    if (!d.stands) { f.outcome = "dispelled"; return say(mode, E.answerLine(f)); }
  }
  if (f.kind === "cast") f.overcast = (await overcast(test, c.columns, c.channelled > 0, c.boon === "power")).text;
  return landOn(c);
}
// this window reloaded while PCs were asked: the cast as its card's flag keeps it
async function goOn(msg, d) {
  const k = d.keep, scene = G().scenes?.get?.(d.sceneId) ?? G().scenes?.active, by = (id) => tokensOf(scene).find((t) => t.id === id) ?? null;
  const ct = by(k.casterId), test = cardTest(msg), item = test?.item ?? ct?.actor?.items?.get?.(k.itemId);
  if (!ct || !test || !item) {
    await D.closeOffers(msg, d);
    return say(d.mode, `${E.refusedLine(k.what, "the Gamemaster window reloaded while it waited, and its card or its caster is gone now: apply it by the spell's text, or let it go.")}`);
  }
  return dispelled({ what: k.what, mode: d.mode, scene, ct, actor: ct.actor, item, targets: k.targetIds.map(by).filter(Boolean), area: k.area ?? null, summon: k.summon ?? null, hop: k.hop ?? null, f: k.f, test, msg, boon: k.boon, columns: k.columns, willing: k.willing, channelled: k.channelled, odds: k.odds }, d);
}
// 3. "Use", then what lands on each target
async function landOn({ mode, scene, ct, actor, item, targets, area = null, summon = null, hop = null, f, test, boon, willing }) {
  if (f.kind === "cast") await D.castOn(scene, targets, castLores(actor, item));   // the Round's record of the Lore on them
  const u = await use(test, targets);
  if (u.error) f.notes.push(`(The system's magic card was not made: ${u.error}.)`);
  f.scripted = scripted(item); f.damaging = damaging(item);
  if (breathSpell(item)) return breathes({ mode, ct, item, tt: targets[0], f, test, boon });
  if (summon) {
    await Summon.land({ mode, scene, ct, actor, item, test, f, sl: PC.rolledSl(test), targets, summon });
    return say(mode, E.answerLine(f));
  }
  if (hop) {
    await Hop.land({ mode, scene, ct, actor, item, test, f, hop, willing });
    return say(mode, E.answerLine(f));
  }
  if (area) {
    await A.land({ mode, scene, ct, actor, item, test, f, boon, msg: u.msg, area });
    return say(mode, E.answerLine(f));
  }
  if (areaOf(item).length) f.notes.push(E.unplacedText(areaOf(item).map((e) => e.name)));
  const touch = E.isTouch(rangeOf(item));
  const waits = [], harmed = [], hits = async (tok) => { const t = await land(tok, { test, item, mode, msg: u.msg, boon, spell: item.name }); if (Number(t.damage?.lost) > 0) harmed.push(tok); return t; };
  for (const tok of targets) {
    const needs = E.touchNeedsTest({ touch, inFight: inFight(ct), willing, same: tok === ct, casterSide: sideOf(ct), targetSide: sideOf(tok) });
    if (!needs) { f.targets.push(await hits(tok)); continue; }
    if (!F().running?.()) {   // the touch's Opposed Test is settled by the fight engine: off, it is the DM's to roll
      f.targets.push({ name: tok.name, touch: { won: false, text: `not rolled: fights by code are off; roll it with "> Attack: ${ct.name}, Unarmed on ${tok.name}" and apply the spell by its text` } });
      continue;
    }
    const id = rid();
    const res = await new Promise((resolve) => {
      touches.set(id, { resolve });
      setTimeout(() => { const t = touches.get(id); if (t?.resolve === resolve) { touches.set(id, {}); resolve(null); } }, TOUCH_MS);
      Promise.resolve(F().touch?.(ct, tok, id)).then((x) => { if (!x || x.error) { touches.delete(id); resolve({ error: x?.error ?? "the fight engine is not loaded" }); } })
        .catch((e) => { touches.delete(id); resolve({ error: String(e?.message ?? e) }); });
    });
    if (res?.error) { f.targets.push({ name: tok.name, touch: { won: false, text: `not rolled: ${res.error}; roll it with "> Attack: ${ct.name}, Unarmed on ${tok.name}" and apply the spell by its text` } }); continue; }
    if (!res) {   // a PC's defence still open: the spell lands when it is rolled, in a line of its own
      waits.push(tok.name);
      later(id, async (late) => {
        const t = late.won ? await land(tok, { test, item, mode, msg: u.msg, boon, spell: item.name }) : { name: tok.name };
        t.touch = { won: late.won, text: late.text };
        await say(mode, E.answerLine({ ...f, mods: [], tables: [], nulled: [], overcast: "", critical: false, notes: [], targets: [t] }));
      });
      f.targets.push({ name: tok.name, touch: { waiting: true, pc: isPCActor(tok.actor) } });
      continue;
    }
    const t = res.won ? await hits(tok) : { name: tok.name };
    t.touch = { won: res.won, text: res.text };
    f.targets.push(t);
  }
  await A.arcsFrom({ scene, ct, item, test, harmed, f });   // a damaging Heavens spell (Core p. 248)
  return say(mode, E.answerLine(f));
}
// the attack a cast is: what the cast has to say first, then the attack's own line from the fight engine
export const breathOf = (item, test, { said = "", boon = null } = {}) => ({ ...breathOfSpell({ spell: breathSpell(item), name: item.name, said, damage: Number(test.result?.damage) || Number(item.system?.Damage) || 0,
  spare: Number(test.result?.overcast?.available ?? 0) }), wound: boon === "wound" });
async function breathes({ mode, ct, item, tt, f, test, boon }) {
  const b = breathOf(item, test, { said: f.notes.join(" "), boon });
  if (!F().running?.() || !F().breathe) { f.area = `It is a Breath attack at ${tt.name} (${b.type}, Damage ${b.damage}), and fights by code are off: roll it by the book.`; return say(mode, E.answerLine(f)); }
  f.area = `It is a Breath attack at ${tt.name} (${b.type}, Damage ${b.damage}), rolled now: who is in it and what it does comes in a line of its own. Tell no harm before it.`;
  const said = await say(mode, E.answerLine(f));
  const r = await F().breathe(ct, tt, b);
  if (r?.error) await say(mode, E.refusedLine(`${ct.name}'s ${item.name}`, `the Breath attack was not made: ${r.error}`));
  return said;
}
// in a fight, the round and whose turn is next, as an attack's answer gives them
function roundOf(ct) {
  try { const x = F().roundAndNext?.(ct.parent ?? ct.scene, ct.id) ?? {}; return x.round ? { round: x.round, next: x.next ?? null, stays: x.stays ?? null, then: x.then ?? null } : {}; } catch { return {}; }
}
const strip = (html) => String(html ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// a PC's owed test against a spell, rolled in their window: the effect lands or not, and the DM's line says which
async function onResist({ entry, result }) {
  const d = entry?.data ?? {};
  const test = `${result.roll} against ${result.target}, ${result.sl >= 0 ? "+" : ""}${result.sl} SL`;
  if (E.avoided({ succeeded: result.ok, sl: result.sl, casterSl: d.casterSl, reversed: d.reversed, opposed: d.opposed })) return `${entry.name ?? "They"} resisted ${d.name} (${test}).`;
  const tok = d.tokenUuid ? await globalThis.fromUuid?.(d.tokenUuid) : null;
  const actor = tok?.actor;
  if (!actor || !d.effect) return `${d.name} could not be put on (no token now): apply it by the spell's text.`;
  try {
    if (await apply(actor, [d.effect], d.messageId ?? undefined) === "held") return `${tok.name} did not resist ${d.name} (${test}); its script now waits on a dialog in the Gamemaster window (a test it asks for): answer it there.`;
  }
  catch (e) { return `${d.name} could not be put on (${String(e?.message ?? e).slice(0, 80)}): apply it by the spell's text.`; }
  return `${tok.name} did not resist ${d.name} (${test}): it is on them.`;
}

// ---------------------------------------------------------------- the PC step's handle
const RUNS = {
  line: ({ text, mode = "tutorial" }) => line(text, mode),
  state: () => ({ build: BUILD, user: G().user.name, lines: M.lines, log: M.log, quiet: !!F().quiet, influence: influenceOf(G().scenes?.active) }),
  force: (list) => { M.forced = [...(list ?? [])]; return M.forced.length; },
  influence: ({ on, why }) => influence(!!on, why),
  ...PC.RUNS,   // Build 2a: pcState, standing, interrupt, vent, sweep
  areas: () => A.handle.state(), area: (a) => A.doArea(a),   // #178
  hops: () => ({ build: Hop.BUILD, lines: Hop.S.lines, status: Hop.statusParts() }),   // #214
  summons: () => ({ build: Summon.BUILD, records: Summon.records(), lines: Summon.S.lines, status: Summon.statusParts() }), summon: (a) => Summon.doSummon(a),   // #176
};
const asked = new Map();
const isTable = () => !!F().tableGM?.();
export async function ask(run, args) {
  if (isTable()) return RUNS[run](args);
  const id = rid();
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { asked.delete(id); reject(new Error("the table's window did not answer (is it reloaded since the push?)")); }, 60000);
    asked.set(id, (r) => { clearTimeout(t); asked.delete(id); r.error ? reject(new Error(r.error)) : resolve(r.value); });
    G().socket.emit(CHANNEL, { magicAsk: { id, run, args, from: G().user.id } });
  });
}
async function onSocket(msg) {
  const q = msg?.magicAsk;
  if (q && isTable() && G().users.get(q.from)?.isGM && RUNS[q.run]) {
    let reply;
    try { reply = { value: await RUNS[q.run](q.args) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
    G().socket.emit(CHANNEL, { magicReply: { id: q.id, to: q.from, ...reply } });
  }
  const a = msg?.magicReply;
  if (a?.to === G().user.id) asked.get(a.id)?.(a);
}

let started = false;
export function initMagic() {
  if (started) return;
  started = true;
  try { globalThis.MalusTests?.onResult?.(RESIST, onResist); } catch (e) { console.warn("Malus magic | resist handler", e); }
  G().socket.on(CHANNEL, (m) => { onSocket(m).catch((e) => console.warn("Malus magic | socket", e)); });
  try {
    A.initAreas({ effectsOf, areaOf, targetOf, rangeOf, dataOf, putData, land, loresOf, spellLoresOf, windsOf, fightOf: PC.fightOf, toTable: PC.toTable, warn: PC.warn });   // #178
    Summon.initSummoning({ toTable: PC.toTable });   // #176
    Hop.initHops({ toTable: PC.toTable });   // #214
    PC.initPCMagic({ use, land, breathOf, say, later, areas: A, summons: Summon, hops: Hop, roundOf, armourOf, loresOf, spellLoresOf, windsOf, influenceOf, targetOf, rangeOf, areaOf, effectsOf,
      scripted, damaging, inFight, strip,
      sameLore, castOn: (scene, targets, actor, item) => D.castOn(scene, targets, castLores(actor, item)),   // Build 2b (magic-dispel.js)
      dispels: D.dispels, weighAgain: D.weighAgain, neededFor: D.neededFor, magickTotal: (a) => D.magickOf(a)?.total ?? 0, onLet: D.onLet });
    D.initDispel({ forcedDie, stepCost, goOn });
  } catch (e) { console.error("Malus magic | a player's caster (Build 2)", e); }
  globalThis.MalusMagic = Object.assign(M, { line, touched, influence, statusLine, ask, onResist,
    areas: A.handle, area: A.doArea, offers: () => [...PC.offers(), ...D.offers(), ...A.offers(), ...Summon.offers(), ...Hop.offers()], takes: (test) => PC.takes(test) || D.takes(test), dispelSwitch: D.dispelSwitch, standing: PC.standing, interrupt: PC.interrupt, vent: PC.vent, heldOf: PC.heldOf, sinChanged: PC.sinChanged, breathType: PC.breathType, dropCasts: PC.dropCasts, owedCasts: PC.owedCasts });
  console.log("Malus magic | ready");
}
