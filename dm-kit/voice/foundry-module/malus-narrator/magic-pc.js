// Malus Narrator: magic, a player's caster (issue #93 Build 2; brief project-files/briefs/magic-and-prayers.md).
// A player casts, channels and prays from their own sheet, with their own dialog and their own choices; code does the rest:
// - Before the roll, in the player's window: the armour penalty, a grimoire's doubled Casting Number, the standing
//   modifiers ("> Do: casting|praying") and Malignant Influence are shown in the dialog and added when the roll is
//   made, so they cannot be taken out and the player's own entries stay. A spell still in effect, or a standing
//   "none", opens no dialog and says why. In a fight "Channel until success" is off.
// - After the roll, in the table GM's window (its chat card, read from createChatMessage): a miscast after a failed
//   roll waits for a reroll (the fight engine's times), then is rolled in the open; a successful cast with nothing to
//   choose is used and applied at once (magic.js use and land, as an NPC's); one with something to choose (a Critical
//   Casting's boon, spare SL to overcast, a target) waits for the player's gold button, owed, never timing out. A touch
//   in a fight goes through the fight engine's Opposed Melee (Brawling) Test, the PC's side rolled by their player.
//   The DM gets one turn with the whole result (magic-engine.js answerLine, its PC_TAG). A Fortune +1 SL or an edit
//   rolls the same card again (updateChatMessage): the new result stands in place of the old, unless code applied it.
// - Held power: a caster hurt or Surprised while holding it, or the DM's "> Do: interrupt", takes a Hard Cool Test
//   (the test engine: a PC's owed); a fail empties it and rolls a Minor Miscast. "> Do: vent" lets it go.
// - A prayer (step 2b) goes the same way: its extras for SL are the player's clicks, the Wrath of the Gods waits as a
//   miscast does, and code takes the 1 Sin it costs, once a prayer (the system would at every roll of the card).
// - An NPC a cast is on may dispel it before it is used (step 2b, magic-dispel.js), and a second spell of one Lore on one
//   target in a Round gives its caster +1 Advantage.
// - An area (area.js, #178): its spot is the player's click on the map, one centred on them waits for their button, which
//   names who they can see inside; everyone in it then takes it, and may dispel it. Where a Chain Attack leaps is theirs too.
// - A spell that calls creatures up (summon.js, #176) asks for no target: its button is the click where they rise, the pick
//   of its creature, or only "call it".
// Rule Zero: code never picks a PC's target, spot, overcast, boon or vent; it never answers a roll for them.
// Pure parts: magic-engine.js (tools/test/magic-pc-engine.test.mjs). This file on a mock: tools/test/magic-pc.test.mjs, magic-pray.test.mjs.
// magic.js loads it (initPCMagic) and hands it its own helpers. PC step: dm-kit/build-test/magic/test-pc-casting.mjs, test-pc-praying.mjs.
import * as E from "./magic-engine.js";
import * as A from "./area-engine.js";
import { openTable, sayModifier, noteOwn, tokenNamed } from "./fight.js";
import { breathSpell, typeNamed, TYPE_NAMES } from "./fight-area-engine.js";   // the spells that are a Breath attack (#178)
import { limitWords } from "./limits-engine.js";   // what the book's -30 and +60 took off a roll (#156)
import { sceneSpace, modeOfSpace } from "./space.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { cardTest } from "./card-test.js";
import { tableDue, onStart, busy } from "./table.js";   // which window acts as the table (#135)

const MOD = "malus-narrator";
const CHANNEL = "module.malus-narrator";
const FLAG = "pcMagic";            // on a player's cast card: what code did with it, for every window
const HELD = "magic-held";         // the test engine's handler name for the Cool Test to keep held power
const STANDING_IMG = "icons/svg/aura.svg";
const MACHINE = { [MOD]: { machine: true } };   // a post no person typed: never forwarded to the DM as table chat
const ASK_MS = 15000;
const G = () => globalThis.game;
const F = () => globalThis.MalusFight ?? {};
const lc = (s) => String(s ?? "").trim().toLowerCase();
const rid = () => Math.random().toString(36).slice(2, 10);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const signed = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n)}`;
export const slOf = (v) => Number(String(v ?? 0).replace(/^\+/, "")) || 0;
const config = () => G().wfrp4e?.config ?? {};
const fortuneOf = (a) => Number(a?.system?.status?.fortune?.value ?? 0);
export const isPCActor = (a) => !!a && a.type === "character" && !a.getFlag?.("world", "fallen");
export { tableDue };
export const isTable = () => !!F().tableGM?.();
export const tokensOf = (scene) => (scene ? (scene.tokens?.contents ?? [...(scene.tokens ?? [])]) : []);
const modeOf = (scene) => modeOfSpace(sceneSpace(scene ?? G().scenes?.active));
const worldTime = () => Number(G().time?.worldTime ?? 0) || 0;
const combatsNow = () => [...(G().combats ?? [])];
export const warn = (text) => { try { globalThis.ui?.notifications?.warn?.(text, { permanent: true }); } catch {} };

let api = {};   // magic.js's own helpers (initPCMagic)
const P = { recs: new Map(), waits: new Map(), heldRerolls: new Map(), heldBusy: new Map(), wounds: new Map(), asked: new Map(),
  pending: null, busy: new Set(), log: [], sls: new Map(), touchCtx: new Map() };   // touchCtx: card id -> what a touch's landing needs (a reload loses one still open)
const note = (x) => { P.log = [...P.log, { at: Date.now(), ...x }].slice(-60); };

// ---------------------------------------------------------------- which test is a player's cast
export function kindOf(test) {
  const c = String(test?.preData?.rollClass ?? test?.data?.preData?.rollClass ?? test?.constructor?.name ?? "");
  return /channel/i.test(c) ? "channel" : /pray/i.test(c) ? "pray" : /cast/i.test(c) ? "cast" : null;
}
// a cast, a channel or a prayer a player rolled: never an NPC's line
export const isPlayerCast = (test) => !!kindOf(test) && isPCActor(test?.actor) && !test?.preData?.options?.malusLine;
// panel.js: this roll's turn is ours (one turn with the whole result), not a roll turn of its own
export function takes(test) { try { return isPlayerCast(test) && tableDue(); } catch { return false; } }

function sceneOfActor(actor) {
  try { const t = actor?.getActiveTokens?.(true, true)?.[0]; if (t?.parent) return t.parent; } catch {}
  return globalThis.canvas?.scene ?? G().scenes?.active ?? null;
}
export function tokenOfActor(actor, scene, tokenId = null) {
  const toks = tokensOf(scene);
  return (tokenId && toks.find((t) => t.id === tokenId)) || toks.find((t) => t.actorId === actor?.id || t.actor?.id === actor?.id) || null;
}
const inFightActor = (actor) => { try { return !!G().combats?.some?.((c) => c.started !== false && c.combatants?.some?.((cb) => cb.actorId === actor?.id || cb.actor?.id === actor?.id)); } catch { return false; } };
function playerOf(actor) {
  const us = [...(G().users ?? [])].filter((u) => !u.isGM);
  return us.find((u) => u.character?.id === actor?.id)?.name ?? us.find((u) => actor?.testUserPermission?.(u, "OWNER"))?.name ?? null;
}
export const fightOf = (scene) => combatsNow().find((c) => c.started !== false && (c.scene?.id ?? c.sceneId) === scene?.id) ?? null;

// ---------------------------------------------------------------- standing modifiers
const standingOf = (e) => e?.getFlag?.("world", "malusStanding") ?? e?.flags?.world?.malusStanding ?? null;
const standingEffects = (actor) => [...(actor?.effects ?? [])].filter((e) => standingOf(e));
const over = (ends) => E.standingOver(ends, { combats: combatsNow(), worldTime: worldTime() });
const left = (ends) => E.standingLeft(ends, { combats: combatsNow(), worldTime: worldTime() });
// every standing modifier on this caster and their place, still running: [{kind, tens, sl, lore, none, why, ends, on}]
export function standingList(actor, scene) {
  const out = [];
  for (const e of standingEffects(actor)) { const s = standingOf(e); if (s && !over(s.ends)) out.push({ ...s, on: actor.name }); }
  for (const s of scene?.getFlag?.("world", "malusStanding") ?? []) if (!over(s.ends)) out.push({ ...s, on: "here" });
  return out;
}
export const standingFor = (actor, scene, kind, lores = [], winds = []) => E.standingSum(standingList(actor, scene), { kind, lores, winds });

// "> Do: casting|praying <who|here>, ..." (do.js, the table GM's window). token: the line's token, or null for here.
export async function standing(args, { scene = G().scenes?.active, token = null } = {}) {
  const s = E.standingCheck(args);
  if (s.error) return `refused: ${s.error}`;
  const what = s.kind === "praying" ? "Pray Test" : "Casting and Channelling Test";
  if (s.here) {
    if (!scene) return "failed: no map is up for the players";
    const list = scene.getFlag("world", "malusStanding") ?? [];
    if (s.off) {
      const kept = list.filter((x) => x.kind !== s.kind);
      if (kept.length) await scene.setFlag("world", "malusStanding", kept); else await scene.unsetFlag("world", "malusStanding");
      return `ok: ${kept.length < list.length ? `no standing ${s.kind} modifier on ${scene.name} now` : `there was no standing ${s.kind} modifier on ${scene.name}`}.`;
    }
    const t = E.standingTime(s.for, { combat: fightOf(scene), worldTime: worldTime() });
    await scene.setFlag("world", "malusStanding", [...list, { id: rid(), kind: s.kind, tens: s.tens, sl: s.sl, lore: s.lore, none: s.none, why: s.why, ends: t.ends }]);
    return `ok: ${s.kind} on ${scene.name}: ${E.standingWords(s)}, ${t.words}. Code adds it to every ${what} there, a player's and a line's.`;
  }
  const actor = token?.actor;
  if (!actor) return `failed: no token "${s.who}" on the players' map`;
  if (s.off) {
    const ids = standingEffects(actor).filter((e) => standingOf(e)?.kind === s.kind).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
    return `ok: ${ids.length ? `no standing ${s.kind} modifier on ${token.name} now` : `${token.name} had no standing ${s.kind} modifier`}.`;
  }
  const t = E.standingTime(s.for, { combat: fightOf(token.parent ?? scene), worldTime: worldTime() });
  const rec = { kind: s.kind, tens: s.tens, sl: s.sl, lore: s.lore, none: s.none, why: s.why, ends: t.ends };
  const data = { name: `${s.kind === "praying" ? "Praying" : "Casting"}: ${E.standingWords(s)}`, img: STANDING_IMG, flags: { world: { malusStanding: rec } } };
  try { await actor.createEmbeddedDocuments("ActiveEffect", [{ ...data, duration: t.duration }]); }
  catch (e) {   // the core's duration fields changed between versions: the table GM's sweep keeps the time instead
    console.warn("Malus magic | a standing modifier's duration", e);
    await actor.createEmbeddedDocuments("ActiveEffect", [data]);
  }
  return `ok: ${s.kind} on ${token.name}: ${E.standingWords(s)}, ${t.words}. On the sheet as an effect; code adds it to every ${what} ${token.name} makes.`;
}
// the table GM's window: what has run out comes off (the fight's rounds, the game clock)
async function sweep() {
  if (!isTable()) return;
  const actors = new Map();
  for (const sc of [G().scenes?.active, ...combatsNow().map((c) => c.scene)].filter(Boolean)) {
    for (const t of tokensOf(sc)) if (t.actor) actors.set(t.actor.uuid ?? t.id, t.actor);
    const list = sc.getFlag?.("world", "malusStanding") ?? [];
    const kept = list.filter((s) => !over(s.ends));
    if (kept.length < list.length) { if (kept.length) await sc.setFlag("world", "malusStanding", kept); else await sc.unsetFlag("world", "malusStanding"); }
  }
  for (const a of G().actors ?? []) if (isPCActor(a)) actors.set(a.uuid, a);
  for (const a of actors.values()) {
    const gone = standingEffects(a).filter((e) => over(standingOf(e)?.ends)).map((e) => e.id);
    if (gone.length) { try { await a.deleteEmbeddedDocuments("ActiveEffect", gone); } catch (e) { console.warn("Malus magic | a standing modifier's end", e); } }
  }
}

// ---------------------------------------------------------------- the player's dialog
function grimoireOf(item) {
  const src = Number(item?._source?.system?.cn?.value), now = Number(item?.system?.cn?.value);
  const mem = item?.system?.memorized?.value;
  const cn = Number.isFinite(src) ? src : now;
  return E.grimoireFill({ memorised: mem === undefined ? true : !!mem, cn, doubled: Number.isFinite(src) && src > 0 && now >= 2 * src });
}
export function fillOf(actor, item, kind) {
  const scene = sceneOfActor(actor);
  const lores = api.loresOf?.(actor, item) ?? [], winds = api.windsOf?.(lores) ?? [];
  const armour = kind === "pray" ? null : E.armourPenalty({ locations: api.armourOf?.(actor) ?? [], lores });
  const flag = api.influenceOf?.(scene) ?? null;
  const influence = kind !== "pray" && E.ticksInfluence({ flag, lores, winds }) ? flag : null;
  const own = api.spellLoresOf?.(actor, item) ?? lores;   // a modifier tied to one Lore: the spell's own Lore only
  const standing = standingFor(actor, scene, kind === "pray" ? "praying" : "casting", own, api.windsOf?.(own) ?? []);
  const grimoire = kind === "cast" ? grimoireOf(item) : null;
  return E.fillFor({ kind, who: actor.name, armour, influence, standing, grimoire, inFight: inFightActor(actor) });
}
// the caster's earlier casting of the same spell, its scripted effect still on a token here -> the tokens' names
export function inEffectOn(actor, item, scene = sceneOfActor(actor)) {
  const names = new Set((api.effectsOf?.(item) ?? []).map((e) => lc(e.name)).filter(Boolean));
  if (!names.size) return [];
  const mine = [item?.uuid, actor?.uuid, actor?.id ? `Actor.${actor.id}` : null].filter(Boolean);
  const on = [];
  for (const t of tokensOf(scene)) {
    for (const e of t.actor?.effects ?? []) {
      if (e.disabled || !names.has(lc(e.name))) continue;
      const from = [e.origin, e.flags?.wfrp4e?.sourceItem, e.system?.sourceData?.item, e.system?.sourceData?.actor].map((x) => String(x ?? "")).join("|");
      if (mine.some((m) => from.includes(m))) { on.push(t.name); break; }
    }
  }
  return on;
}
// the lines code adds to the card's list of modifiers (as fight.js sayModifier)
function sayNotes(test, notes, tens = 0) {
  try {
    const b = test?.context?.breakdown;
    if (!b) return;
    if (tens && typeof b.modifier === "number") b.modifier += tens;
    if (typeof b.modifiersBreakdown !== "string" || !notes.length) return;
    const had = b.modifiersBreakdown, br = !had || /<br/i.test(had) ? "<br>" : "\n";
    b.modifiersBreakdown = `${had}${had && !/(?:<br\s*\/?>|\n)\s*$/.test(had) ? br : ""}${notes.map((n) => `${esc(n)} (added by the rules)`).join(br)}${br}`;
  } catch (e) { console.warn("Malus magic | the card's list of modifiers", e); }
}
function addTens(pd, tens) {
  if (!tens) return;
  pd.testModifier = (Number(pd.testModifier) || 0) + tens;
  if (Number(pd.target)) pd.target = Number(pd.target) + tens;
}
// the Advantage a cast gains as it is made (sameLore), in its own roll: a line of its own, on top of the book's limit (limits.js)
export function addAdvantage(test, tens) {
  if (!test?.preData || !tens) return;
  addTens(test.preData, tens);
  sayModifier(test, tens, "Advantage");
}
// after the dialog, before the roll: what code adds, set again whatever the player did with the fields. The system has
// worked a cast's or a prayer's target number out by then, its modifiers in it (preData.target, 10.1.2): the tens go on
// that too. A channel has no number of its own yet and adds testModifier when it is rolled.
export function addFill(test, f) {
  const pd = test?.preData;
  if (!pd || !f) return null;
  const tens = Number(f.tens) || 0, notes = [...f.notes];   // limits.js holds everything together to -30 and +60 at the roll (#156)
  addTens(pd, tens);
  if (f.sl) pd.slBonus = (Number(pd.slBonus) || 0) + f.sl;
  if (f.influence) pd.malignantInfluence = true;
  if (f.noUntil) for (const k of Object.keys(pd)) if (/until/i.test(k) && pd[k]) pd[k] = false;
  pd.options = pd.options ?? {};
  if (f.minus) pd.options.malusMinus = (Number(pd.options.malusMinus) || 0) + f.minus;   // the penalties in the tens
  pd.options.malusFill = { notes, sl: f.sl, tens, influence: !!f.influence };
  sayNotes(test, notes, tens);
  return pd.options.malusFill;
}
async function fillAndSetup(actor, orig, kind, item, context, options) {
  let die = null;   // the PC step's forced d100 (as panel.js's malusForce): on the test before it is rolled
  if (context?.malusForce != null) { die = Number(context.malusForce); context = { ...context }; delete context.malusForce; }
  const f = fillOf(actor, item, kind);
  if (f.refuse) { warn(f.refuse); return null; }
  if (kind !== "channel") {
    const on = inEffectOn(actor, item);
    if (!on.length && api.areas?.standingFrom?.(actor, item, sceneOfActor(actor))) on.push("the map");   // its ring (#178)
    if (on.length) { warn(E.inEffectText(item.name, on, kind)); return null; }
  }
  // a second spell of one Lore at the same target this Round: +1 Advantage as they cast (its +10 in this roll; the
  // Advantage itself is given once the dialog is submitted, so a closed one leaves nothing to take back)
  const scene = sceneOfActor(actor), more = kind === "cast" ? api.sameLore?.(scene, myTargets().map((t) => scene?.tokens?.get?.(t.id)).filter(Boolean), actor, item) : null;
  if (more) f.notes.push(more.note);
  const ctx = f.influence ? { ...context, fields: { ...(context.fields ?? {}), malignantInfluence: true } } : context;
  const mine = { actorId: actor.id, notes: f.notes, influence: f.influence, noUntil: f.noUntil, at: Date.now() };
  P.pending = mine;
  let test;
  try { test = await orig.call(actor, item, ctx, options); } finally { if (P.pending === mine) P.pending = null; }
  if (test) { addFill(test, f); addAdvantage(test, more?.tens); }
  if (test && more) { try { await actor.modifyAdvantage(1); } catch (e) { console.warn("Malus magic | Advantage for the same Lore", e); } }
  if (test?.preData && die != null) test.preData.roll = die;
  return test;
}
// every window: a PC's setupCast, setupChannell and setupPrayer pass through here (an NPC's line passes untouched)
function patchCasting() {
  const proto = globalThis.CONFIG?.Actor?.documentClass?.prototype;
  if (!proto || proto._malusMagicFill) return;
  proto._malusMagicFill = true;
  for (const [fn, kind] of [["setupCast", "cast"], ["setupChannell", "channel"], ["setupPrayer", "pray"]]) {
    const orig = proto[fn];
    if (typeof orig !== "function") continue;
    proto[fn] = function (item, context = {}, options) {
      if (context?.malusLine || !isPCActor(this)) return orig.call(this, item, context, options);
      return fillAndSetup(this, orig, kind, item, context ?? {}, options);
    };
  }
}
// the dialog drawn: our notes at its top, Malignant Influence ticked for good, "Channel until success" off in a fight
export function showNotes(app, el) {
  const p = P.pending;
  if (!p || !el?.querySelector) return false;
  const aid = app?.actor?.id ?? app?.options?.actor?.id ?? null;
  if (aid && aid !== p.actorId) return false;
  if (!el.querySelector('[name="slBonus"], [name="modifier"]')) return false;
  if (p.notes.length && !el.querySelector(".malus-fill")) {
    const d = globalThis.document.createElement("div");
    d.className = "malus-fill";
    d.innerHTML = `<p><b>Added by the rules when you roll</b> (you cannot take these out; what you add yourself stays):</p><ul>${p.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
    const form = el.matches?.("form") ? el : el.querySelector("form") ?? el;
    form.prepend(d);
  }
  const mi = el.querySelector('[name="malignantInfluence"]');
  if (p.influence && mi) { mi.checked = true; mi.addEventListener?.("click", (e) => e.preventDefault()); }
  if (p.noUntil) {
    for (const c of el.querySelectorAll('input[type="checkbox"]')) {
      if (!/until/i.test(c.name ?? "")) continue;
      c.checked = false; c.disabled = true; c.title = "In a fight: one Channelling Test an Action (Winds of Magic)";
    }
  }
  return true;
}

// ---------------------------------------------------------------- Sin (Build 2b)
const sinOf = (a) => { const s = a?.system?.status?.sin; const n = Number(typeof s === "object" ? s?.value : s); return Number.isFinite(n) ? n : 0; };
// every window: the system takes a Sin off on every roll of a prayer's card that shows the Wrath, a reroll, a +1 SL and an
// edit too (its postTest, 10.1.2; the brief's "bug 12"), and checks the next one against the lowered number. A player's
// prayer passes it with the Wrath out of sight, so the point stays; code takes one off itself once the table is rolled.
// (wfrp4e:rollPrayerTest runs on every roll, just before postTest.)
function keepSin(test) {
  if (!test || !takes(test) || typeof test.postTest !== "function" || Object.hasOwn(test, "postTest")) return;
  const orig = test.postTest;
  test.postTest = function (...args) {
    const r = this.result, wrath = r?.wrath;
    if (!wrath) return orig.apply(this, args);
    r.wrath = null;
    try { return orig.apply(this, args); } finally { r.wrath = wrath; }   // it reads the Wrath before it waits on anything
  };
}
async function takeSin(actor) {
  const now = E.sinAfterWrath(sinOf(actor));
  if (now !== sinOf(actor)) await actor.update({ "system.status.sin.value": now });
  return now;
}
// "> Do: sheet <PC>, sin +N, <why>" (do.js): given in the open, with the reason
export const sinChanged = (actor, was, now, why = "") => post(E.sinLine({ who: nameIn(actor), was, now, why }));

// ---------------------------------------------------------------- the card, in the table GM's window
// SL as rolled: by Winds of Magic an overcast lowers the card's SL by what it costs, and keeps the roll's own beside it
export const rolledSl = (test) => { const o = test?.result?.overcast?.originalSL; return o === null || o === undefined || o === "" ? slOf(test?.result?.SL) : Number(o) || 0; };
// Draw a card again from the Gamemaster's window. The system then hides its roll and target number from players
// (it draws for whoever holds the pen, 10.1.2): on a player's own card they are put back.
export async function redraw(test, msg = test?.message) {
  await test.renderRollCard();
  if (!isPlayerCast(test) || !/data-hide="true"/.test(msg?.content ?? "")) return;
  await msg.update({ content: msg.content.replace(/data-hide="true"/g, 'data-hide="false"') });
}
const flagOf = (m) => m?.getFlag?.(MOD, FLAG) ?? m?.flags?.[MOD]?.[FLAG] ?? null;
// the cards code still has work on, however far back in the chat (an owed cast never times out): [[message, its flag]]
const OPEN = ["waiting", "applying", "owed", "touch", "leap", "breath"];   // leap: where a Chain Attack goes next; breath: the attack a cast is, theirs to roll (#178)
function openCards() {
  const out = [];
  for (const m of G().messages?.contents ?? [...(G().messages ?? [])]) {
    if (!m?.flags?.[MOD]?.[FLAG]) continue;
    const p = flagOf(m);
    if (OPEN.includes(p?.state)) out.push([m, p]);
  }
  return out;
}
async function setState(msg, p) {
  P.recs.set(msg.id, p);
  try { await msg.setFlag(MOD, FLAG, p); } catch (e) { console.warn("Malus magic | the cast's flag", e); }
  try { globalThis.Hooks?.callAll?.("malusMagicOffers"); } catch {}
}
async function rollTable(t) {
  try {
    const got = await openTable(G().wfrp4e?.tables, t.key, t.modifier);
    return got ? { label: t.label, roll: got.roll, modifier: t.modifier, name: got.name ?? got.title ?? "", text: api.strip?.(got.result ?? got.text ?? "") ?? "" }
      : { label: t.label, error: `there is no ${t.key} table` };
  } catch (e) { return { label: t.label, error: String(e?.message ?? e) }; }
}
const tableText = (t) => (t.error ? `${t.label}: not rolled (${t.error}): roll it from the table.`
  : `${t.label}, rolled in the open: rolled ${t.roll}: ${t.name ? `${t.name}. ` : ""}${t.text ?? ""} Apply what it says with your lines.`.replace(/\s+/g, " "));
const say = (mode, text) => api.say?.(mode, text);
export async function post(text) {
  try { await globalThis.ChatMessage.create({ content: `<p>${esc(text)}</p>`, speaker: { alias: "Magic" }, flags: MACHINE }); }
  catch (e) { console.warn("Malus magic | the table's line", e); }
}
const holdId = (id) => `magic:${id}`;
// a miscast after a player's failed roll: the table's line, the DM's digest, then the wait. -> "landed" | "now" | "rerolled"
async function holdMiscast(msg, base, labels, ms) {
  const until = Date.now() + ms, seconds = ms / 1000;
  await setState(msg, { ...base, state: "waiting", labels, until });
  await post(E.comingLine({ caster: base.caster, labels, seconds }));
  const actor = G().actors?.get(base.actorId);
  try { globalThis.DMHelperWatch?.hold?.({ id: holdId(msg.id), line: E.holdLine({ kind: base.kind, caster: base.caster, player: playerOf(actor), spell: base.spell, labels, seconds }), until, mode: base.mode }); }
  catch (e) { console.warn("Malus magic | hold", e); }
  return waitOn(msg, ms, base.mode);
}
// the wait itself: its end is kept by the card's id ("now" from the gold button, "rerolled" from a reroll's card)
async function waitOn(msg, ms, mode) {
  let timer = null;
  const how = await new Promise((resolve) => {
    const end = (v) => { clearTimeout(timer); P.waits.delete(msg.id); resolve(v); };
    timer = setTimeout(() => end("landed"), Math.max(0, ms));
    P.waits.set(msg.id, end);
  });
  try { globalThis.DMHelperWatch?.hold?.({ id: holdId(msg.id), done: true, mode }); } catch {}
  return how;
}
// the table's window (re)started: a cast it was in the middle of when it reloaded. A miscast's wait goes on for the time
// left and then the cast is told; a cast cut while being applied, or a touch whose Brawling was still to come, goes to
// the DM to finish by the spell's text (what code had applied is on the chat).
export async function resumeCards() {
  if (!isTable()) return 0;
  let n = 0;
  for (const [msg, p] of openCards()) {
    if (P.recs.has(msg.id) || ["owed", "leap", "breath"].includes(p.state)) continue;
    P.recs.set(msg.id, { state: "resumed" });
    n++;
    if (p.state === "waiting") {
      (async () => {
        const how = await waitOn(msg, Number(p.until ?? 0) - Date.now(), p.mode);
        if (how === "rerolled") return setState(msg, { ...p, state: "rerolled" });
        const test = cardTest(msg);
        if (!test) { await setState(msg, { ...p, state: "told" }); return say(p.mode, `${E.pcTag(p.kind)} ${p.caster}'s ${p.spell}: its ${E.listWords(p.labels ?? ["miscast"])} was waiting when the Gamemaster window reloaded and the card cannot be read now: roll it by hand.`); }
        return playerCast(msg, test, test.context?.previousMessage ?? null, { resumed: true });
      })().catch((e) => console.error("Malus magic | a cast resumed", e));
      continue;
    }
    await setState(msg, { ...p, state: "told", closed: true, touches: [] });   // closed: a +1 SL later must not apply it again
    const left = p.state === "touch" ? `the touch on ${E.listWords((p.touches ?? []).map((x) => x.name))} was still to be rolled (their Opposed Melee (Brawling) Test): if they win it, apply the spell by its text`
      : "it was being applied: what code put on is on the chat; apply the rest by the spell's text";
    await say(p.mode, `${E.pcTag(p.kind)} ${p.caster}'s ${p.spell}: the Gamemaster window reloaded part-way, so ${left}.`);
  }
  return n;
}
function boonsOf(kind, item, res) {
  if (kind !== "cast" || !res?.critical) return [];
  if (res.totalPower) return [];   // the system's own Total Power made the cast: that is its boon
  return api.damaging?.(item) ? ["wound", "power", "unstoppable"] : ["power", "unstoppable"];
}
// the tokens the player cast at. The system's own cast test sets them aside in context._targets and leaves
// context.targets an empty list, so that no opposed test starts (10.1.2, PC run 1): both lists are read.
function targetsOfTest(test, scene) {
  const out = [], c = test?.context ?? {};
  for (const t of [...(c.targets ?? []), ...(c._targets ?? [])]) {
    const id = t?.token ?? t?.id ?? t?.document?.id;
    const td = id ? scene?.tokens?.get?.(id) : null;
    if (td && !out.some((x) => x.id === td.id)) out.push({ id: td.id, name: td.name });
  }
  return out;
}
// the same, for a card the system rolled again: a reroll or a +1 SL sets the already empty list aside a second time, so
// the targets are lost. The first card has them: in our flag, else (not seen by this window) in its own test.
function castAt(msg, test, prev, scene) {
  const now = targetsOfTest(test, scene);
  if (now.length) return now;
  const pm = prev ? G().messages?.get?.(prev) : null;
  return flagOf(msg)?.targets ?? flagOf(pm)?.targets ?? targetsOfTest(cardTest(pm), scene);
}
const isCool = (test) => /^cool$/i.test(String(test?.item?.name ?? test?.skill?.name ?? "").trim());
// createChatMessage, table GM: a player's cast, channel or prayer card
export async function onCard(msg) {
  if (!isTable() || msg?.type !== "test") return;
  let test = null;
  try { test = msg.system?.test; } catch { return; }
  if (!test) return;
  const prev = test.context?.previousMessage ?? null;
  // a reroll of the Cool Test to keep held power, while its fail waits
  const hr = P.heldRerolls.get(test.actor?.id);
  if (hr && prev && isCool(test)) { hr({ roll: test.result?.roll, target: test.result?.target, sl: slOf(test.result?.SL), ok: test.result?.outcome === "success" }); return; }
  if (!isPlayerCast(test) || P.recs.has(msg.id) || flagOf(msg)) return;
  P.recs.set(msg.id, { state: "new" });
  try { await playerCast(msg, test, prev); } catch (e) { console.error("Malus magic | a player's cast", e); }
  await onCardChanged(msg);   // a +1 SL while code was still telling it
}
// updateChatMessage, table GM: a +1 SL (Fortune) or an edit rolls the same card again, with no new card and no turn from
// the player's window (takes). An overcast lowers the card's SL but not the SL as rolled, so that says which it was; a
// dispel lowers both, set down in P.sls before its card is.
export async function onCardChanged(msg) {
  if (!isTable() || msg?.type !== "test") return;
  const p = flagOf(msg);
  if (p?.sl === undefined || p.closed) return;
  let test = null;
  try { test = msg.system?.test; } catch { return; }
  if (!test || !isPlayerCast(test)) return;
  const sl = rolledSl(test), was = P.sls.get(msg.id) ?? p.sl;
  if (sl === was) return;
  P.sls.set(msg.id, sl);
  try {
    if (["told", "owed"].includes(p.state)) return await playerCast(msg, test, test.context?.previousMessage ?? null, { before: { ...p, sl: was } });
    const c = p.state === "touch" ? P.touchCtx.get(msg.id) : null;
    if (c) { c.test = test; c.f.test = { ...c.f.test, sl }; return; }   // the touch is still to be rolled: it lands with the card as it is now
    if (["applying", "applied", "leap", "breath"].includes(p.state)) await say(p.mode, E.lateChangeText({ kind: p.kind, caster: p.caster, spell: p.spell, was, now: sl }));
  } catch (e) { console.error("Malus magic | a player's cast changed", e); }   // still waiting: its end reads the card again
}
// resumed: its reroll's wait is behind it. before: this same card's flag from before its SL changed: its miscast is
// rolled already, and known to the DM ("told") or still to be told with the cast ("owed", which keeps the boon picked too)
async function playerCast(msg, test, prev, { resumed = false, before = null } = {}) {
  const actor = test.actor, item = test.item ?? test.spell, kind = kindOf(test);
  const ctx = test.context ?? {}, res = test.result ?? {};
  const scene = (ctx.speaker?.scene && G().scenes?.get?.(ctx.speaker.scene)) || G().scenes?.active;
  const tok = tokenOfActor(actor, scene, ctx.speaker?.token);
  const mode = modeOf(scene);
  const caster = tok?.name ?? actor.name, spell = item?.name ?? "the spell";
  const base = { actorId: actor.id, tokenId: tok?.id ?? null, sceneId: scene?.id ?? null, caster, spell, mode, kind, at: Date.now(),
    sl: rolledSl(test), targets: kind === "channel" ? [] : castAt(msg, test, prev, scene), recorded: before?.recorded ?? [],
    wrath: !!(before ?? flagOf(prev ? G().messages?.get?.(prev) : null))?.wrath };   // wrath: its table is rolled and its Sin taken, for this prayer and any reroll of it
  const first = !resumed && !before, owed = before?.state === "owed" ? before : null;
  if (prev && first) {   // a reroll: it stands in the first roll's place
    const end = P.waits.get(prev);
    const pm = G().messages?.get?.(prev), old = flagOf(pm);
    if (end) end("rerolled");
    else if (old && ["applying", "applied", "touch", "leap", "breath"].includes(old.state)) {
      await setState(msg, { ...base, state: "told", closed: true });
      return say(mode, `${E.pcTag(kind)} ${caster}'s ${spell} was rerolled after code had applied it: the first roll stands and nothing more is applied.`);
    } else if (old?.state === "owed" && pm) await setState(pm, { ...old, state: "rerolled" });
  }
  let ok = kind === "cast" ? res.castOutcome === "success" : res.outcome === "success";
  const tabs = E.tablesToRoll(base.wrath ? { ...res, wrath: null } : res);
  const fill = test.preData?.options?.malusFill ?? null;
  const passed = res.outcome === "success";
  const f = { pc: true, kind, caster, spell, mods: [...(fill?.notes ?? []), limitWords(test)],
    notes: [prev ? "A reroll: it stands in place of the first roll." : "", first && base.wrath && res.wrath ? E.wrathDoneText : "", before?.state === "told" ? E.changedText({ was: before.sl, now: base.sl }) : ""].filter(Boolean),
    test: { roll: res.roll, target: res.target, sl: base.sl }, cn: Number(item?.system?.cn?.value ?? 0),
    outcome: kind === "channel" ? "channelled" : kind === "pray" ? (ok ? "granted" : "refused") : ok ? "cast" : "failed", nulled: owed?.f?.nulled ?? (before ? [] : tabs.nulled), tables: owed?.f?.tables ?? [], targets: [] };
  // the same cast with a new SL (+1 SL) after dispels: weighed against them again, by our own rule (magic-dispel.js)
  if (kind === "cast" && passed && before?.dispels?.length) {
    const again = await api.weighAgain({ msg, test, dispels: before.dispels, odds: { ...oddsOf(actor, test, item), sl: base.sl, power: before.boon === "power" }, set: (sl) => P.sls.set(msg.id, sl) });
    Object.assign(base, { sl: again.left, dispels: before.dispels, tried: before.tried });
    f.test.sl = again.from; f.dispels = again.texts;
    ok = again.stands;
    f.outcome = ok ? "cast" : "dispelled";
  } else if (kind === "cast" && passed && !ok) f.short = { fortune: fortuneOf(actor) > 0 && !ctx.fortuneUsedAddSL };
  if (first) note({ id: msg.id, caster, spell, kind, roll: res.roll, ok });
  if (first && !prev) noteOwn(scene, tok?.id);   // their Action this Round (#173)
  // 1. a miscast after a failed roll waits for a reroll; after a Test that passed (Fortune rerolls only a failed one) at once
  const ms = E.miscastHold({ pc: true, ok: ok || passed, rerolled: !!(ctx.fortuneUsedReroll || prev), fortune: fortuneOf(actor), tables: tabs.roll });
  if (ms && first) {
    const how = await holdMiscast(msg, base, tabs.roll.map((t) => t.label), ms);
    if (how === "rerolled") return setState(msg, { ...base, state: "rerolled" });
    return playerCast(msg, msg.system?.test ?? test, prev, { resumed: true });   // read again: a +1 SL may have come meanwhile
  }
  if (!before) for (const t of tabs.roll) f.tables.push(await rollTable(t));
  if (kind === "pray") {
    if (!before && res.wrath && !base.wrath) { base.wrath = true; f.sinWas = sinOf(actor); f.sin = await takeSin(actor); }
    else if (sinOf(actor)) f.sin = sinOf(actor);
    if (owed?.f?.sinWas != null) Object.assign(f, { sinWas: owed.f.sinWas, sin: owed.f.sin });   // its Wrath is still to be told
  }
  Object.assign(f, api.roundOf?.(tok) ?? {});
  if (kind === "channel") {
    // the owner's window writes the held SL by an update of its own, heard here before the card or a moment after; the
    // card says what it will be (channelledDisplay)
    const heldNow = () => Number((actor.items?.get?.(item.id) ?? item)?.system?.cn?.SL ?? 0);
    const had = heldNow(), will = Number(res.channelledDisplay ?? NaN);
    const known = Number.isFinite(will);
    for (let i = 0; (known ? heldNow() !== will : ok && heldNow() === had) && i < 20; i++) await new Promise((r) => setTimeout(r, 100));
    f.held = { sl: heldNow(), cn: f.cn };
    primeHeld(actor);
    await setState(msg, { ...base, state: "told" });
    return say(mode, E.answerLine(f));
  }
  if (!ok) { await setState(msg, { ...base, state: "told" }); return say(mode, E.answerLine(f)); }
  f.critical = kind === "cast" && !!res.critical;
  const summon = (await api.summons?.forCard?.({ item, scene, actor })) ?? null;       // what a spell that calls creatures up waits for (#176)
  const hop = summon ? null : api.hops?.forCard?.({ item, scene }) ?? null;           // a spell that moves somebody in one jump: their click on the map (#214)
  const area = summon || hop ? null : api.areas?.forCard?.({ item, test, ct: tok, scene }) ?? null;   // what an area waits for from them (#178)
  const self = !summon && !hop && (api.areas?.auraOnSelf?.(item) || (area ? area.need === "self" : E.isSelf(api.targetOf?.(item))));
  const p = { ...base, state: "cast", f, self, area, summon, hop, need: summon ? summon.need === "target" : hop ? false : area ? area.need === "target" : !self && E.needsTarget(api.targetOf?.(item)), boon: f.critical && res.totalPower ? "power" : null,
    boons: boonsOf(kind, item, res), touches: [] };
  if (before?.boon && p.boons.includes(before.boon)) p.boon = before.boon;   // their pick stands
  return settle(msg, p);
}
// what the cast is weighed by against a dispel: the caster's own Language (Magick), and the SL it needs
const oddsOf = (actor, test, item) => ({ skill: api.magickTotal?.(actor) ?? 0,
  need: api.neededFor?.(test, { cn: item?.system?.cn?.value, channelled: test.preData?.itemData?.system?.cn?.SL }) ?? 0 });
// an area whose spot (or whose button, centred on them) is still the player's to give; a summoning's spot or its pick
const spotDue = (p) => (p.summon ? !!api.summons?.waitsOn?.(p.summon) : p.hop ? !!api.hops?.waitsOn?.(p.hop) : !!p.area && !["self", "target"].includes(p.area.need));
// what it still waits for; nothing left: applied now. clicked: the player's apply button (their spare SL stays spare).
// spot: where they clicked for an area {point, tokenId, turn, choice}; for a summoning {point, pick}
async function settle(msg, p, { clicked = false, targetIds = null, spot = null } = {}) {
  const test = cardTest(msg);
  if (!test) return { error: "the card's test cannot be read" };
  const scene = G().scenes?.get?.(p.sceneId) ?? G().scenes?.active;
  const tok = scene?.tokens?.get?.(p.tokenId) ?? null;
  if (targetIds?.length) p.targets = targetIds.map((id) => scene?.tokens?.get?.(id)).filter(Boolean).map((t) => ({ id: t.id, name: t.name }));
  let targets = (p.targets ?? []).map((t) => scene?.tokens?.get?.(t.id)).filter(Boolean);
  if (p.self && tok) targets = [tok];
  let area = null, summon = null, hop = null;
  if (p.hop && (spot || !spotDue(p))) {   // who it moves and where: judged again in this window
    const got = api.hops.resolve({ item: test.item ?? test.spell, test, ct: tok, scene, hop: p.hop, targets, ...(spot ?? {}) });
    if (got.error) return { text: `${p.spell}: ${got.error}.` };
    ({ hop, targets } = got);
  } else if (p.hop) targets = [];
  if (p.summon) {
    if (p.summon.need !== "target") targets = [];   // whoever they had targeted: it is on nobody
    if (spot || !spotDue(p)) {
      const got = api.summons.resolve({ item: test.item ?? test.spell, test, ct: tok, scene, summon: p.summon, ...(spot ?? {}) });
      if (got.error) return { text: `${p.spell}: ${got.error}.` };
      summon = got.summon;
    }
  }
  if (p.area) {   // who stands in it now is who it is on
    const chain = p.area.need === "target";
    const got = chain ? { area: { tokenId: targets[0]?.id ?? null, leaps: [] }, tokens: targets.slice(0, 1) }
      : p.self || spot ? api.areas.resolve({ item: test.item ?? test.spell, test, ct: tok, scene, ...(spot ?? {}) }) : { tokens: [] };
    if (got.error) return { text: `${p.spell}: ${got.error}` };
    ({ area = null, tokens: targets } = got);
  }
  // an NPC it is on may dispel it (magic-dispel.js): once the boon is picked (Unstoppable Force stops that) and before
  // anything is overcast; Total Power's tens die comes on top of what is left
  const boonDue = !!p.f.critical && p.boons.length > 0 && !p.boon;
  let back = false;   // a dispel rolled at the click itself gave back what they had bought: they buy again before it is applied
  if (p.kind === "cast" && !boonDue && p.boon !== "unstoppable" && targets.length && api.dispels) {
    const item = test.item ?? test.spell, had = p.dispels?.length ?? 0;
    const d = await api.dispels({ msg, test, spell: p.spell, caster: tok, scene, targets, willing: null, odds: { ...oddsOf(test.actor, test, item), sl: p.sl + E.dispelledBy(p.dispels), power: p.boon === "power" },
      mode: p.mode, tried: p.tried, dispels: p.dispels, set: (sl) => P.sls.set(msg.id, sl) });
    p.tried = d.tried;
    back = d.gaveBack;
    if (d.dispels.length > had) {
      Object.assign(p, { sl: d.left, dispels: d.dispels, powered: false, f: { ...p.f, dispels: d.texts } });
      if (!d.stands) {
        await setState(msg, { ...p, state: "told", waits: [] });
        return { dispelled: true, text: clicked ? `${p.spell} was dispelled.` : null, said: await say(p.mode, E.answerLine({ ...p.f, outcome: "dispelled" })) };
      }
    }
  }
  if (p.boon === "power" && !test.result.totalPower && !p.powered) { await totalPower(msg, p); p.powered = true; }
  const oc = test.result?.overcast ?? {};   // a Miracle's own text says what its SL buys: with no column on the card there is nothing to wait for
  const spare = p.kind === "pray" && !Object.keys(oc.usage ?? {}).length ? 0 : Number(oc.available ?? 0);
  if (p.kind === "cast" && !boonDue) {   // the Round's record: from when it is cast, once a target, whatever it still waits for
    const on = targets.filter((t) => !(p.recorded ?? []).includes(t.id));
    if (on.length) { await api.castOn?.(scene, on, test.actor, test.item ?? test.spell); p.recorded = [...(p.recorded ?? []), ...on.map((t) => t.id)]; }
  }
  const waits = E.waitsFor({ critical: !!p.f.critical && p.boons.length > 0, boon: p.boon, spare: clicked && !back ? 0 : spare, targets: targets.length, needsTarget: p.need, point: spotDue(p) && (!spot || back) });
  if (waits.length) {
    await setState(msg, { ...p, state: "owed", waits });
    return { owed: waits, text: clicked && waits.includes("target") ? `${p.spell}: target who it is on first (hover over the token and press T), then press the button again.`
      : back && waits.includes("overcast") ? E.boughtBackText({ spell: p.spell, left: spare }) : null };
  }
  return applyCast(msg, test, p, targets, scene, tok, area, summon, hop);
}
async function applyCast(msg, test, p, targets, scene, tok, area = null, summon = null, hop = null) {
  await setState(msg, { ...p, state: "applying", waits: [] });
  const item = test.item ?? test.spell;
  const f = { ...p.f, targets: [], notes: [...(p.f.notes ?? [])] };
  if (p.f.critical) f.boon = p.boon;
  if (p.boon === "unstoppable") { try { await msg.setFlag(MOD, "unstoppable", true); } catch {} }
  f.overcast = E.playerOvercastText(test.result?.overcast ?? {}, p.kind);
  const u = await api.use(test, targets);
  if (u?.error) f.notes.push(`(The system's magic card was not made: ${u.error}.)`);
  f.scripted = !!api.scripted?.(item); f.damaging = !!api.damaging?.(item);
  if (breathSpell(item) && api.breathOf) return breathDue(msg, p, f, api.breathOf(item, test, { boon: p.boon }), targets[0] ?? null);
  if (summon) {
    await api.summons.land({ mode: p.mode, scene, ct: tok, actor: test.actor, item, test, f, sl: rolledSl(test), targets, summon });
    await setState(msg, { ...p, state: "applied", waits: [], cardId: u?.msg?.id ?? null });
    return { applied: true, said: await say(p.mode, E.answerLine(f)) };
  }
  if (hop) {
    await api.hops.land({ mode: p.mode, scene, ct: tok, actor: test.actor, item, test, f, hop });
    await setState(msg, { ...p, state: "applied", waits: [], cardId: u?.msg?.id ?? null });
    return { applied: true, said: await say(p.mode, E.answerLine(f)) };
  }
  if (area) {
    const { leap = null } = await api.areas.land({ mode: p.mode, scene, ct: tok, actor: test.actor, item, test, f, boon: p.boon, msg: u?.msg, area, cardId: msg.id });
    await setState(msg, { ...p, state: leap ? "leap" : "applied", waits: [], leap, cardId: u?.msg?.id ?? null });
    return { applied: true, said: await say(p.mode, E.answerLine(f)) };
  }
  const unplaced = api.areaOf?.(item) ?? [];
  if (unplaced.length) f.notes.push(E.unplacedText(unplaced.map((e) => e.name)));
  const touch = E.isTouch(api.rangeOf?.(item));
  const touches = [], harmed = [];
  for (const t of targets) {
    const needs = E.touchNeedsTest({ touch, inFight: !!api.inFight?.(tok), willing: null, same: t === tok, casterSide: side(tok), targetSide: side(t) });
    if (!needs) {
      const one = await api.land(t, { test, item, mode: p.mode, msg: u?.msg, boon: p.boon, spell: item.name });
      if (Number(one.damage?.lost) > 0) harmed.push(t);
      f.targets.push(one);
      continue;
    }
    if (!F().running?.()) {
      f.targets.push({ name: t.name, touch: { won: false, text: `not rolled: fights by code are off; ${p.caster}'s player rolls Brawling at ${t.name}, and the spell lands by its text if it wins` } });
      continue;
    }
    const id = rid();
    touches.push({ id, tokenId: t.id, name: t.name });
    api.later(id, (late) => touchLanded(msg.id, id, late));
    f.targets.push({ name: t.name, touch: { rolls: p.caster } });
  }
  await api.areas?.arcsFrom?.({ scene, ct: tok, item, test, harmed, f });   // a damaging Heavens spell (Core p. 248)
  P.touchCtx.set(msg.id, { test, item, mode: p.mode, msg: u?.msg, boon: p.boon, f });
  await setState(msg, { ...p, state: touches.length ? "touch" : "applied", waits: [], touches });
  return { applied: true, said: await say(p.mode, E.answerLine(f)) };
}
// A Breath attack comes of the cast (#178): the roll is the player's, from a gold button; what sort of Breath it is, the DM's
// to say ("> Do: breath <PC>, fire") unless the spell says it. The button waits for that word
async function breathDue(msg, p, f, b, tt) {
  const at = tt ? ` at ${tt.name}` : "";
  const ask = b.type ? "" : ` Which sort suits their magic is yours to say: "> Do: breath ${p.caster}, fire" (${TYPE_NAMES.join(", ")}).`;
  f.area = !F().running?.() ? `It is a Breath attack${at} (Damage ${b.damage}), and fights by code are off: ${p.caster}'s player rolls it by the book.`
    : `It is a Breath attack${at} (${b.type ? `${b.type}, ` : ""}Damage ${b.damage}), Ballistic Skill against each one's Dodge.${ask} Their player rolls it from a gold button${b.type ? "" : " once you have"}; what it does comes in a line of its own.`;
  await setState(msg, { ...p, state: F().running?.() ? "breath" : "applied", waits: [], breath: { ...b, tokenId: tt?.id ?? null, target: tt?.name ?? null } });   // (b.name: the spell's own)
  return { applied: true, said: await say(p.mode, E.answerLine(f)) };
}
// "> Do: breath <PC>, <type>" (do.js) -> the DM's answer
export async function breathType(who, what) {
  const type = typeNamed(what), mine = openCards().filter(([, p]) => p.state === "breath" && tokenNamed([{ name: p.caster }], who));
  if (!mine.length) return `refused: no Breath of ${who}'s waits to be rolled (a creature's or an NPC's type goes on its own line)`;
  if (!type) return `failed: "${what}" is no sort of Breath: ${TYPE_NAMES.join(", ")}`;
  const [m, p] = mine.at(-1);
  if (p.breath.spell !== "breath") return `refused: ${p.spell} is what its text says`;
  await setState(m, { ...p, breath: { ...p.breath, type } });
  return `ok: ${p.caster}'s ${p.spell} is ${type}; their player rolls it from a gold button now`;
}
// the player's window: their Breath attack, at the one they target now, else the one they cast it at
async function breathRoll(actor, cardId, p) {
  const mine = myTargets(), to = mine.length === 1 ? mine[0].id : p.breath.tokenId;
  if (!to) return warn(`${p.spell}: target who it is at first (hover over the token and press T), then press the button again.`);
  const r = await toTable({ op: "breath", id: cardId, to });
  if (!r?.mark) return warn(r?.text ?? `${p.spell} could not be set up: tell the DM.`);
  const test = await F().breathRoll?.(actor, p.breath, r.mark, G().scenes?.get?.(p.sceneId) ?? G().scenes?.active);
  if (!test) return null;                    // the dialog closed: the button stays
  const gone = await toTable({ op: "breathed", id: cardId });
  return gone?.text ? warn(gone.text) : test.roll();
}
// the same cast going on after the DM had its turn (a touch won, a leap): only what is new
const goingOn = (f) => ({ ...f, mods: [], tables: [], nulled: [], dispels: [], overcast: "", critical: false, notes: [], area: null, summon: null, hop: null, targets: [] });
// a Chain Attack's next one, the player's pick (to: a token id, or null: it leaps no further)
async function leapTo(msg, p, to) {
  if (!to) { await setState(msg, { ...p, state: "applied", leap: null }); return {}; }
  const test = cardTest(msg), scene = G().scenes?.get?.(p.sceneId) ?? G().scenes?.active, tok = scene?.tokens?.get?.(p.tokenId) ?? null;
  if (!test || !tok) return { text: `${p.spell}: its card or its caster's token is gone: tell the DM.` };
  const f = goingOn(p.f), item = test.item ?? test.spell;
  await setState(msg, { ...p, state: "applying" });
  const r = await api.areas.leapOn({ mode: p.mode, scene, ct: tok, item, test, f, boon: p.boon, msg: G().messages?.get?.(p.cardId) ?? null, leap: p.leap, to });
  if (r.error) { await setState(msg, p); return { text: `${p.spell}: ${r.error}` }; }
  await setState(msg, { ...p, state: r.leap ? "leap" : "applied", leap: r.leap ?? null });
  return { applied: true, said: await say(p.mode, E.answerLine(f)) };
}
const side = (t) => Number(t?.disposition ?? t?.document?.disposition ?? 0);
async function touchLanded(cardId, touchId, late) {
  const msg = G().messages?.get?.(cardId), p = flagOf(msg), c = P.touchCtx.get(cardId);
  if (!msg || !p || !c) return;
  const tt = (p.touches ?? []).find((x) => x.id === touchId);
  const scene = G().scenes?.get?.(p.sceneId) ?? G().scenes?.active;
  const tok = tt ? scene?.tokens?.get?.(tt.tokenId) : null;
  const t = late?.won && tok ? await api.land(tok, { test: c.test, item: c.item, mode: c.mode, msg: c.msg, boon: c.boon, spell: c.item.name }) : { name: tt?.name ?? "the target" };
  t.touch = { won: !!late?.won, text: late?.text ?? "" };
  const rest = (p.touches ?? []).filter((x) => x.id !== touchId), f = { ...goingOn(c.f), targets: [t] };
  if (Number(t.damage?.lost) > 0) await api.areas?.arcsFrom?.({ scene, ct: scene?.tokens?.get?.(p.tokenId) ?? null, item: c.item, test: c.test, harmed: [tok], f });
  await setState(msg, { ...p, touches: rest, state: rest.length ? "touch" : "applied" });
  await say(c.mode, E.answerLine(f));
}
// Total Power picked: the roll's tens die joins the SL the player may overcast with, on the card itself
async function totalPower(msg, p) {
  const test = cardTest(msg), oc = test?.result?.overcast;
  if (!oc) return;
  const add = Math.floor(Number(test.result.roll) / 10);
  oc.total = Number(oc.total ?? 0) + add; oc.available = Number(oc.available ?? 0) + add;
  try { await redraw(test, msg); }
  catch {
    try { await msg.update({ "system.testData.result.overcast": oc }); }
    catch (e) { p.f.notes.push(`(Total Power's +${add} SL could not be put on the card: ${String(e?.message ?? e).slice(0, 80)}; the player overcasts it by hand.)`); return; }
  }
  p.f.notes.push(`Total Power: +${add} SL to overcast with (the roll's tens die).`);
}

// ---------------------------------------------------------------- the player's buttons
// the player's window: their casts still waiting on them, as the panel's gold buttons [{label, title, run}]
const myTargets = () => [...(G().user?.targets ?? [])].map((t) => ({ id: t.document?.id ?? t.id, name: t.document?.name ?? t.name }));
export function offers() {
  const out = [];
  if (!G()?.messages || G().user?.isGM) return out;
  for (const [m, p] of openCards()) {
    const actor = G().actors?.get?.(p.actorId);
    if (!actor?.isOwner) continue;
    if (p.state === "waiting") {
      out.push({ label: `${p.spell}: take the ${E.listWords(p.labels ?? [])} now`, title: `Code waits for a reroll (Fortune or a Dark Deal) from the chat card before it rolls the ${p.kind === "pray" ? "Wrath" : "miscast"}. Not rerolling? Take it now.`,
        run: () => ask({ op: "now", id: m.id }) });
    }
    if (p.state === "owed") {
      if ((p.waits ?? []).includes("boon")) {
        for (const b of p.boons ?? []) out.push({ label: `${p.spell}: ${E.BOON_SHORT[b]}`, title: `${E.BOON_NAME[b]}. A Critical Casting: the boon is your pick.`, run: () => ask({ op: "boon", id: m.id, boon: b }) });
      } else if (p.summon) out.push(...summonOffers(m, p, actor));
      else if (p.hop) out.push(...hopOffers(m, p, actor));
      else if (spotDue(p)) out.push(...spotOffers(m, p, actor));
      else {
        const mine = myTargets();
        const names = (mine.length ? mine : p.targets ?? []).map((t) => t.name);
        out.push({ label: E.applyLabel({ spell: p.spell, targets: names, self: p.self }),
          title: `${p.kind === "pray" ? "Buy its extras" : "Overcast"} on the chat card first if you want to (its own buttons). Targets: the tokens you target now (hover and press T), else the ones you ${p.kind === "pray" ? "prayed for" : "cast at"}. Code then applies it.`,
          run: () => ask({ op: "apply", id: m.id, targets: mine.map((t) => t.id) }) });
      }
    }
    if (p.state === "leap") {
      const scene = G().scenes?.get?.(p.sceneId) ?? null;   // only those they can see: the rest is the DM's to say
      for (const n of (p.leap?.can ?? []).filter((n) => api.areas?.seesToken?.(scene, n.id))) out.push({ label: `${p.spell}: it leaps to ${n.name}`, title: "The last one is at 0 Wounds, so it leaps on: who to is your pick.", run: () => ask({ op: "leap", id: m.id, to: n.id }) });
      out.push({ label: `${p.spell}: it leaps no further`, title: "Let it end here.", run: () => ask({ op: "leap", id: m.id, to: null }) });
    }
    if (p.state === "breath" && p.breath?.type) {
      out.push({ label: `${p.spell}: breathe ${p.breath.type}${p.breath.target ? ` at ${p.breath.target}` : ""}`, title: "Your Ballistic Skill once, against the Dodge of everyone in it: whoever stands near your target, and on the way there. Target somebody else first to breathe at them instead.",
        run: () => breathRoll(actor, m.id, p) });
    }
    for (const t of p.touches ?? []) {
      out.push({ label: `${p.spell}: touch ${t.name} (Brawling)`, title: `A touch in a fight: your Opposed Melee (Brawling) Test at ${t.name} first (Core p. 236). The spell lands only if you win.`,
        run: () => touchRoll(actor, m.id, t) });
    }
  }
  return out;
}
// an area's button: click its spot on the map, or, centred on them, apply it (it names who they can see inside). One for
// each of its effects when the book has them pick.
function spotOffers(m, p, actor) {
  const scene = G().scenes?.get?.(p.sceneId) ?? null, ct = scene?.tokens?.get?.(p.tokenId) ?? null, test = cardTest(m), item = test?.item ?? test?.spell;
  if (!ct || !item) return [];
  const around = p.area.need === "none", buy = `${p.kind === "pray" ? "Buy its extras" : "Overcast"} on the chat card first if you want to (its own buttons): the area is as big as the card says.`;
  return (p.area.choices?.length ? p.area.choices : [{ key: null, label: "" }]).map((c) => {
    const spell = c.key ? `${p.spell} (${c.label})` : p.spell, at = { item, test, ct, scene, choice: c.key };
    return { label: around ? A.caughtLabel({ spell, names: api.areas.namesFor(at) }) : A.spotLabel({ spell, wall: p.area.wall, way: p.area.need === "way" }),
      title: around ? `Centred on you. ${buy} Everyone in it is on it, seen or not.` : `${buy} Then click on the map: the area follows your mouse and names who you can see in it. Right click goes back.`,
      run: async () => {
        if (around) return ask({ op: "apply", id: m.id, choice: c.key });
        if (globalThis.canvas?.scene?.id !== scene.id) return warn(`Open ${scene.navName || scene.name} first: ${p.spell} was cast there.`);
        const got = await api.areas.click(at);
        return got ? ask({ op: "apply", id: m.id, ...got }) : null;
      } };
  });
}
// a summoning's: the click where they rise, one button for each creature it may be, or the one that calls them up (summon.js)
function summonOffers(m, p, actor) {
  const scene = G().scenes?.get?.(p.sceneId) ?? null, ct = scene?.tokens?.get?.(p.tokenId) ?? null, test = m.system?.test, item = test?.item ?? test?.spell;
  if (!ct || !item) return [];
  const mine = myTargets(), at = { item, test, actor: test.actor ?? actor, sl: rolledSl(test) };
  return api.summons.buttons({ ...at, summon: p.summon, targets: (mine.length ? mine : p.targets ?? []).map((t) => t.name) }).map((b) => ({ label: b.label, title: b.title,
    run: async () => {
      if (!b.point) return ask({ op: "apply", id: m.id, pick: b.pick, targets: mine.map((t) => t.id) });
      if (globalThis.canvas?.scene?.id !== scene.id) return warn(`Open ${scene.navName || scene.name} first: ${p.spell} was cast there.`);
      const point = await api.summons.click({ ...at, ct, scene });
      return point ? ask({ op: "apply", id: m.id, pick: b.pick, point }) : null;
    } }));
}
// a jump's: the click where they appear (an area first, for a spell that takes those in one), hop.js
function hopOffers(m, p, actor) {
  const scene = G().scenes?.get?.(p.sceneId) ?? null, ct = scene?.tokens?.get?.(p.tokenId) ?? null, test = m.system?.test, item = test?.item ?? test?.spell;
  if (!ct || !item) return [];
  const mine = myTargets();
  return api.hops.buttons({ item, test, actor: test.actor ?? actor, targets: mine }).map((b) => ({ label: b.label, title: b.title,
    run: async () => {
      if (globalThis.canvas?.scene?.id !== scene.id) return warn(`Open ${scene.navName || scene.name} first: ${p.spell} was cast there.`);
      const got = await api.hops.click({ item, test, ct, scene, targets: mine, warn });
      return got ? ask({ op: "apply", id: m.id, targets: mine.map((t) => t.id), point: got.point, area: got.area }) : null;
    } }));
}
// a character's casts still to be applied: the spells' names
export const owedCasts = (actor) => openCards().filter(([, p]) => p.actorId === actor?.id && ["owed", "touch", "leap", "breath"].includes(p.state)).map(([, p]) => p.spell);
// "> Do: owed drop <PC>, <spell>" (do.js): a cast that will not be applied any more (its target gone, the scene over)
// comes off their buttons and the table state. No spell: all of them (the PC step's clean-up). -> the spells' names,
// with the miscast already rolled for one that the DM has not been told of
export async function dropCasts(actor, spell = null) {
  const out = [], want = lc(spell);
  for (const [m, p] of openCards()) {
    if (p.actorId !== actor?.id || !["owed", "touch", "leap", "breath"].includes(p.state) || (want && !lc(p.spell).includes(want))) continue;
    for (const t of p.touches ?? []) F().wantTouch?.(p.caster, t.name, null);
    await setState(m, { ...p, state: "dropped", waits: [], touches: [] });
    const tables = p.state === "owed" ? p.f?.tables ?? [] : [];
    out.push(`${p.spell}${tables.length ? ` (${tables.map(tableText).join(" ")})` : ""}`);
  }
  return out;
}
// a click: to the table GM's window, its answer back (a warning shown here)
async function ask(q) {
  const r = await toTable(q);
  if (r?.text) warn(r.text);
  try { globalThis.Hooks?.callAll?.("malusMagicOffers"); } catch {}
  return r;
}
export function toTable(q) {
  const msg = { ...q, from: G().user.id, rid: rid() };
  if (isTable()) return onOp(msg);
  return new Promise((resolve) => {
    const t = setTimeout(() => { P.asked.delete(msg.rid); resolve({ text: "The table's window did not answer: ask the DM to look at the Gamemaster window." }); }, ASK_MS);
    P.asked.set(msg.rid, (r) => { clearTimeout(t); P.asked.delete(msg.rid); resolve(r); });
    G().socket.emit(CHANNEL, { magicPC: msg });
  });
}
async function touchRoll(actor, cardId, t) {
  const r = await toTable({ op: "touch", id: cardId, touch: t.id });
  if (r?.text) return warn(r.text);
  const scene = globalThis.canvas?.scene ?? G().scenes?.active;
  const td = scene?.tokens?.get?.(t.tokenId);
  if (!td) return warn(`${t.name} is not on this map.`);
  const isUnarmed = (i) => i.type === "weapon" && (lc(i.system?.weaponGroup?.value) === "brawling" || /^unarmed$/i.test(i.name));
  let item = [...(actor.itemTypes?.weapon ?? [])].find(isUnarmed) ?? null;
  if (!item) {
    const src = config().systemItems?.unarmed;
    if (!src) return warn("The system has no Unarmed item to roll the touch with: tell the DM.");
    item = new globalThis.Item.implementation(globalThis.foundry.utils.deepClone(src), { parent: actor });
  }
  let test = null;
  try { test = await actor.setupWeapon(item, { malusTouch: true, targets: [td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name }] }); }
  catch { test = null; }
  if (!test) return toTable({ op: "untouch", id: cardId, touch: t.id });   // the dialog closed: no later attack is taken as the touch
  await test.roll?.();
}
// the table GM's window: a player's click
export async function onOp(q) {
  if (q.op === "let") return (await api.onLet?.(q)) ?? {};   // "let it come": an NPC's cast (magic-dispel.js)
  if (q.op === "area") return (await api.areas?.onClick?.(q, G().users?.get?.(q.from))) ?? {};   // a standing area moved by its caster (#178)
  if (q.op === "summon") return (await api.summons?.onClick?.(q, G().users?.get?.(q.from))) ?? {};
  if (q.op === "hop") return (await api.hops?.onClick?.(q, G().users?.get?.(q.from))) ?? {};   // "Go along", "You are carried off" (#214)   // their creatures: attack, stand up, wait here (#176)
  const msg = G().messages?.get?.(q.id), p = flagOf(msg);
  if (!msg || !p) return { text: "That cast is no longer on the chat." };
  const actor = G().actors?.get?.(p.actorId), user = G().users?.get?.(q.from);
  if (!actor || (user && !user.isGM && !actor.testUserPermission?.(user, "OWNER"))) return { text: "That cast is not your character's." };
  if (q.op === "now") { P.waits.get(q.id)?.("now"); return {}; }
  if (P.busy.has(q.id)) return { text: "Code is on it already." };
  P.busy.add(q.id);
  try {
    if (q.op === "touch") {
      const t = (p.touches ?? []).find((x) => x.id === q.touch);
      if (!t) return { text: "That touch is settled already." };
      if (!F().wantTouch) return { text: "Fights by code are not loaded in the table's window: tell the DM." };
      F().wantTouch(p.caster, t.name, t.id);
      return {};
    }
    if (q.op === "untouch") {
      const t = (p.touches ?? []).find((x) => x.id === q.touch);
      if (t) F().wantTouch?.(p.caster, t.name, null);
      return {};
    }
    if (q.op === "breath" || q.op === "breathed") {
      if (p.state !== "breath") return { text: `${p.spell} is rolled already.` };
      if (q.op === "breathed") { await setState(msg, { ...p, state: "applied" }); return {}; }
      const scene = G().scenes?.get?.(p.sceneId) ?? G().scenes?.active, plan = F().breathPlan?.(scene?.tokens?.get?.(p.tokenId), scene?.tokens?.get?.(q.to), p.breath);
      return plan?.mark ? { mark: plan.mark } : { text: `${p.spell}: ${plan?.why ?? "fights by code are not loaded in the table's window: tell the DM."}` };
    }
    if (q.op === "leap") return p.state === "leap" ? await leapTo(msg, p, q.to) : { text: `${p.spell} is done already.` };
    if (p.state !== "owed") return { text: `${p.spell} is not waiting on you now.` };
    if (q.op === "boon") {
      if (!(p.boons ?? []).includes(q.boon)) return { text: "That boon is not one this cast can take." };
      return (await settle(msg, { ...p, boon: q.boon, f: { ...p.f, notes: [...(p.f.notes ?? [])] } })) ?? {};
    }
    if (q.op === "apply") return (await settle(msg, p, { clicked: true, targetIds: q.targets ?? null, spot: spotDue(p) ? { point: q.point ?? null, tokenId: q.tokenId ?? null, turn: q.turn ?? 0, choice: q.choice ?? null, pick: q.pick ?? null, area: q.area ?? null } : null })) ?? {};
    return { text: `"${q.op}" is no button of a cast.` };
  } finally { P.busy.delete(q.id); }
}

// ---------------------------------------------------------------- held power
const heldOfActor = (actor) => E.heldOf([...(actor?.itemTypes?.spell ?? [])].map((s) => {
  const lore = [s.system?.lore?.value].flat().find(Boolean) ?? "";   // a list since 10.x
  return { name: s.name, sl: Number(s.system?.cn?.SL ?? 0), lore, wind: config().magicWind?.[lore] ?? config().magicWind?.[lc(lore)] ?? "" };
}));
export const heldOf = heldOfActor;
// the Wounds a caster holding power has now: a drop is "hurt" (updateActor hears only the new value)
function primeHeld(actor) {
  if (!actor) return;
  const w = Number(actor.system?.status?.wounds?.value);
  if (heldOfActor(actor).length && Number.isFinite(w)) P.wounds.set(actor.uuid, w); else P.wounds.delete(actor.uuid);
}
async function emptyPower(actor) {
  const ups = [...(actor?.itemTypes?.spell ?? [])].filter((s) => Number(s.system?.cn?.SL ?? 0) > 0).map((s) => ({ _id: s.id, "system.cn.SL": 0 }));
  if (ups.length) await actor.updateEmbeddedDocuments("Item", ups);
  P.wounds.delete(actor.uuid);
}
const nameIn = (actor, scene = G().scenes?.active) => tokenOfActor(actor, scene)?.name ?? actor?.name ?? "someone";
// the Cool Test to keep hold: an NPC's rolled now, a PC's owed in their player's window. -> the line's answer
export async function heldTest(actor, why, { mode = modeOf(G().scenes?.active) } = {}) {
  const held = heldOfActor(actor), who = nameIn(actor);
  if (!held.length) return `${who} holds no power`;
  const T = globalThis.MalusTests;
  const busy = P.heldBusy.get(actor.uuid);
  if (busy === "rolling" || (busy === "owed" && (T?.owed?.({ actor, asker: HELD }) ?? []).length)) return `${who}'s test to keep hold of the power is already given`;
  if (!T?.giveTest) return "failed: the test engine is not loaded in the table's window (press F5 there)";
  P.heldBusy.set(actor.uuid, "rolling");
  let r;
  try { r = await T.giveTest(actor, { ...E.HELD_TEST, why: `holding the power (${why})`, asker: HELD, turn: true, data: { actorUuid: actor.uuid, why, mode } }); }
  catch (e) { P.heldBusy.delete(actor.uuid); return `failed: ${String(e?.message ?? e).slice(0, 100)}`; }
  if (r.state === "rolled") {
    const { text } = await heldResult(actor, r.result, { pc: false });
    P.heldBusy.delete(actor.uuid);
    await say(mode, `${E.HOLD_TAG} ${text}`);
    return text;
  }
  if (r.state === "owed") {
    P.heldBusy.set(actor.uuid, "owed");   // until it is rolled, or the DM drops it
    return `${E.heldWords(who, held)}: a Hard Cool Test to keep it (${why}) is owed in their player's window; you get its result when they roll.`;
  }
  P.heldBusy.delete(actor.uuid);
  if (r.state === "away") return `${E.heldWords(who, held)}, and their player is away: the Cool Test cannot be rolled; rule it when they are back.`;
  return `failed: ${r.why ?? r.state}`;
}
// a fail: a PC holding Fortune may reroll first (the miscast's wait); then the power is gone and a Minor Miscast rolled.
// -> {text, left: the miscast's text is the DM's to apply}, as the test engine takes a handler's answer
async function heldResult(actor, res, { pc }) {
  const who = nameIn(actor);
  const test = `${res.roll} against ${res.target}, ${signed(res.sl)} SL`;
  if (res.ok) return { text: E.heldKeptText({ who, test }) };
  const ms = E.miscastHold({ pc, ok: false, rerolled: false, fortune: fortuneOf(actor), tables: [{ label: "Minor Miscast" }] });
  if (ms) {
    await post(E.comingLine({ caster: who, labels: ["Minor Miscast"], seconds: ms / 1000 }));
    let timer = null;
    const again = await new Promise((resolve) => {
      timer = setTimeout(() => { P.heldRerolls.delete(actor.id); resolve(null); }, ms);
      P.heldRerolls.set(actor.id, (r) => { clearTimeout(timer); P.heldRerolls.delete(actor.id); resolve(r); });
    });
    if (again?.ok) return { text: E.heldKeptText({ who, test: `rerolled: ${again.roll} against ${again.target}, ${signed(again.sl)} SL` }) };
  }
  const held = heldOfActor(actor);
  await emptyPower(actor);
  const t = await rollTable({ key: "minormis", label: "Minor Miscast", modifier: 0 });
  return { text: E.heldLostText({ who, held, test, table: tableText(t) }), left: true };
}
// the test engine's handler: a PC's owed Cool Test rolled in their window
async function onHeldResult({ entry, result }) {
  const actor = entry?.data?.actorUuid ? await globalThis.fromUuid?.(entry.data.actorUuid) : null;
  if (!actor) return "The caster is gone: nothing to keep or lose.";
  P.heldBusy.set(actor.uuid, "rolling");
  try { return await heldResult(actor, result, { pc: isPCActor(actor) }); } finally { P.heldBusy.delete(actor.uuid); }
}
// "> Do: interrupt <who>, <why>" and "> Do: vent <who>" (do.js, the table GM's window)
export async function interrupt(token, why = "") {
  const actor = token?.actor;
  if (!actor) return "failed: no such token";
  const r = await heldTest(actor, String(why ?? "").trim() || "the DM's interrupt", { mode: modeOf(token.parent) });
  return /^failed/.test(r) ? r : /holds no power$/.test(r) ? `refused: ${r}` : `ok: ${r}`;
}
export async function vent(token) {
  const actor = token?.actor;
  if (!actor) return "failed: no such token";
  const held = heldOfActor(actor);
  if (!held.length) return `refused: ${token.name} holds no power`;
  await emptyPower(actor);
  return `ok: ${token.name} let the power go (${E.listWords(held.map((h) => `${h.sl} SL of ${h.what}`))}): no test, no miscast; it takes their Action.`;
}
// updateActor (table GM): Wounds lost while holding power
function onActorUpdate(actor, changes) {
  if (!isTable() || !actor) return;
  const before = P.wounds.get(actor.uuid);
  const now = Number(actor.system?.status?.wounds?.value);
  if (changes?.system?.status?.wounds?.value === undefined || before === undefined) return;
  if (Number.isFinite(now)) P.wounds.set(actor.uuid, now);
  if (!(now < before) || !heldOfActor(actor).length) return;
  heldTest(actor, "hurt while holding it").catch((e) => console.warn("Malus magic | held power", e));
}
// createActiveEffect (table GM): Surprised while holding power
function onEffect(effect) {
  if (!isTable()) return;
  const actor = effect?.parent;
  const surprised = effect?.statuses?.has?.("surprised") || [...(effect?.statuses ?? [])].includes?.("surprised");
  if (!surprised || !actor || actor.documentName === "Item" || !heldOfActor(actor).length) return;
  heldTest(actor, "Surprised while holding it").catch((e) => console.warn("Malus magic | held power", e));
}

// ---------------------------------------------------------------- the table state (dm-helper.js, through magic.js)
export function statusParts(scene = G().scenes?.active) {
  const out = [];
  const here = (scene?.getFlag?.("world", "malusStanding") ?? []).filter((s) => !over(s.ends));
  for (const s of here) out.push(`Standing ${s.kind} modifier here: ${E.standingWords(s)} (${left(s.ends)})`);
  for (const t of tokensOf(scene)) {
    const a = t.actor;
    if (!a) continue;
    for (const e of standingEffects(a)) { const s = standingOf(e); if (!over(s.ends)) out.push(`Standing ${s.kind} modifier on ${t.name}: ${E.standingWords(s)} (${left(s.ends)})`); }
    const h = E.heldWords(t.name, heldOfActor(a));
    if (h) out.push(h);
    const s = isPCActor(a) ? E.sinWords(t.name, sinOf(a)) : "";
    if (s) out.push(s);
  }
  for (const [, p] of openCards()) {
    if (p.sceneId && scene?.id && p.sceneId !== scene.id) continue;
    if (p.state === "waiting") out.push(`${p.caster}'s ${p.spell}: ${E.listWords((p.labels ?? []).map(E.aOrThe))} waits on their reroll`);
    if (p.state === "owed") out.push(`${p.caster}'s ${p.spell} is ${p.kind === "pray" ? "granted" : "cast"}, not yet applied (waits for ${E.listWords((p.waits ?? []).map((w) => ({ boon: "the boon", overcast: p.kind === "pray" ? "its extras" : "their overcast", target: "a target", point: p.summon ? (p.summon.need === "point" ? "their click on the map" : "their pick") : p.area?.need === "none" ? "their button" : "their click on the map" }[w] ?? w)))})`);
    if (p.state === "leap") out.push(`${p.caster}'s ${p.spell}: where it leaps next is their player's pick`);
    if (p.state === "breath") out.push(`${p.caster}'s ${p.spell}: the Breath attack waits ${p.breath?.type ? "on their player's roll" : `for what sort it is ("> Do: breath ${p.caster}, fire")`}`);
    if (p.state === "touch") out.push(`${p.caster}'s ${p.spell}: the touch on ${E.listWords((p.touches ?? []).map((x) => x.name))} waits on their Brawling roll`);
  }
  return out;
}

// ---------------------------------------------------------------- the PC step's handle
export const RUNS = {
  pcState: () => ({ log: P.log, casts: (G().messages?.contents ?? []).slice(-40).map((m) => ({ id: m.id, ...(flagOf(m) ?? {}) })).filter((x) => x.state),
    status: statusParts(), waits: [...P.waits.keys()], held: (G().scenes?.active ? tokensOf(G().scenes.active) : []).map((t) => ({ name: t.name, held: heldOfActor(t.actor) })).filter((x) => x.held.length) }),
  standing: ({ args, token }) => {
    const sc = G().scenes?.active;
    return standing(args, { scene: sc, token: token ? tokensOf(sc).find((t) => lc(t.name) === lc(token)) ?? null : null });
  },
  interrupt: ({ token, why }) => interrupt(tokensOf(G().scenes?.active).find((t) => lc(t.name) === lc(token)), why),
  vent: ({ token }) => vent(tokensOf(G().scenes?.active).find((t) => lc(t.name) === lc(token))),
  sweep: () => sweep().then(() => "swept"),
  dropCasts: ({ actorId, spell }) => dropCasts(G().actors?.get?.(actorId), spell),
};

// ---------------------------------------------------------------- start
export function initPCMagic(helpers = {}) {
  api = helpers;
  P.recs = new Map(); P.waits = new Map(); P.heldRerolls = new Map(); P.heldBusy = new Map(); P.wounds = new Map(); P.asked = new Map(); P.sls = new Map();
  P.pending = null; P.busy = new Set(); P.log = []; P.touchCtx = new Map();
  patchCasting();
  const H = globalThis.Hooks;
  try { globalThis.MalusTests?.onResult?.(HELD, onHeldResult); } catch (e) { console.warn("Malus magic | held power handler", e); }
  if (!H?.on) return;
  H.on("renderApplicationV2", (app, el) => { try { showNotes(app, el); } catch (e) { console.warn("Malus magic | dialog", e); } });
  H.on("renderApplication", (app, html) => { try { showNotes(app, html?.[0] ?? html); } catch (e) { console.warn("Malus magic | dialog", e); } });
  H.on("createChatMessage", (m) => {
    onCard(m).catch((e) => console.error("Malus magic | a player's cast", e));
    if (flagOf(m)) H.callAll?.("malusMagicOffers");
  });
  H.on("updateChatMessage", (m, ch) => {
    if (ch?.flags?.[MOD]?.[FLAG] !== undefined || flagOf(m)?.area) H.callAll?.("malusMagicOffers");
    if (ch?.system) onCardChanged(m);
  });
  H.on("wfrp4e:rollPrayerTest", (t) => { try { keepSin(t); } catch (e) { console.warn("Malus magic | Sin", e); } });
  // who their button names, one centred on them: as the tokens stand now
  H.on("updateToken", (_t, ch) => { if (!G().user?.isGM && (ch?.x !== undefined || ch?.y !== undefined) && openCards().some(([, p]) => p.state === "owed" && p.area?.need === "none")) H.callAll?.("malusMagicOffers"); });
  H.on("targetToken", (u) => { if (u?.isSelf) H.callAll?.("malusMagicOffers"); });
  H.on("updateActor", (a, ch) => onActorUpdate(a, ch));
  H.on("updateItem", (it, ch) => { if (isTable() && ch?.system?.cn?.SL !== undefined && it?.parent) primeHeld(it.parent); });
  H.on("createActiveEffect", (e) => onEffect(e));
  for (const h of ["updateCombat", "deleteCombat", "updateWorldTime"]) H.on(h, () => { sweep().catch((e) => console.warn("Malus magic | standing sweep", e)); });
  G()?.socket?.on?.(CHANNEL, (m) => {
    const q = m?.magicPC;
    if (q && isTable()) onOp(q).then((r) => G().socket.emit(CHANNEL, { magicPCReply: { ...r, to: q.from, rid: q.rid } })).catch((e) => console.warn("Malus magic | a click", e));
    const a = m?.magicPCReply;
    if (a?.to === G().user?.id) P.asked.get(a.rid)?.(a);
  });
  // a reload: what holds power now is watched for a drop in Wounds; a cast it was in the middle of goes on or goes to the DM
  busy("a cast", () => P.waits.size > 0 || [...P.recs.values()].some((p) => ["waiting", "applying", "touch"].includes(p.state)));
  onStart(() => {
    try { if (isTable()) for (const a of G().actors ?? []) primeHeld(a); } catch {}
    resumeCards().catch((e) => console.warn("Malus magic | casts after a reload", e));
  });
}
