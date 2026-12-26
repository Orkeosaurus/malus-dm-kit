// Malus Narrator: magic, dispelling and the Round's record (issue #93 Build 2, step 2b; brief
// project-files/briefs/magic-and-prayers.md). By Winds of Magic a cast that reached its Casting Number may be dispelled:
// an Opposed Language (Magick) Test, one a Round, by its target or by someone who sees a target within Willpower yards.
// - An NPC target dispels by itself, in the open, before the spell is used, unless the DM switched it off
//   ("> Do: dispel <name>, off"). A PC's cast and an NPC's go through it alike (dispels(), called by magic-pc.js and
//   magic.js).
// - A PC is offered it against an NPC's cast: two gold buttons in their player's window, "Dispel" and "let it come". The
//   spell waits, never timing out; the DM's digest and the table state say on whom. The roll is their own dialog.
// - The table GM's window judges the roll (magic-engine.js dispelResult) and sets the cast's card by it (rework). The
//   system's own way is not used: it rolls the cast's card again, where a double or a +1 SL survives any dispel, the
//   targets are lost and a second ingredient is spent (wfrp4e.js 10.1.2, read on the PC 2026-12-23). Its Dispel button
//   on a card with an offer open counts as the offer's; on any other card it stays the system's.
// - The Round's record, a flag on the fight: who has tried a dispel (with two spells waiting on one PC, the second has no
//   Dispel button till the next Round), and which Lores were cast on whom, for the +1 Advantage of a second spell of the
//   same Lore.
// Rule Zero: code never dispels for a PC and never lets a spell come for them. An offer goes on without them only when
// their player has left the game (AWAY_MS).
// Pure parts: magic-engine.js. This file on a mock: tools/test/magic-dispel.test.mjs. magic.js loads it (initDispel) and
// hands it its own helpers. PC step: dm-kit/build-test/magic/test-pc-praying.mjs.
import * as E from "./magic-engine.js";
import { clearStaleOppose } from "./fight.js";
import { toTable, isPCActor, isTable, tableDue, tokensOf, tokenOfActor, fightOf, isPlayerCast, slOf, rolledSl, redraw, post, warn } from "./magic-pc.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { busy, onStart } from "./table.js";   // the table's window: its start, and what it hands on (#135)

const MOD = "malus-narrator";
const FLAG = "magicDispel";        // on an NPC's cast card while PCs may dispel it, for every window
const RECORD = "magicRound";       // on the fight: the Round's record
const OFF = "malusNoDispel";       // on an NPC the DM told not to dispel by itself
const AWAY_MS = 60000;             // a player who left the game: F5 brings them back sooner
const G = () => globalThis.game;
const M = () => globalThis.MalusMagic ?? {};
const signed = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n)}`;
const has = (a, id) => { try { return !!(a?.statuses?.has?.(id) || a?.hasCondition?.(id)); } catch { return false; } };
const down = (a) => ["surprised", "stunned", "unconscious", "dead"].some((c) => has(a, c));
const side = (t) => Number(t?.disposition ?? 0);

let api = {};               // magic.js's own helpers (initDispel)
let taken = new Set();      // the cards whose cast this window took over after a reload (resume), once each
let open = new Map();       // the cast card's id -> what this window is waiting for on it (the table GM's; resume() after F5)

// ---------------------------------------------------------------- the sheet and the map
// {item, total} of a character's Language (Magick), or null. A PC must be trained in it: it is an Advanced Skill.
export function magickOf(actor) {
  const item = [...(actor?.itemTypes?.skill ?? [])].find((s) => /^language\s*\((?:magick|magic)\)$/i.test(String(s.name ?? "").trim()));
  if (!item || (isPCActor(actor) && !(Number(item.system?.advances?.value) > 0))) return null;
  const total = Number(item.system?.total?.value ?? item.total) || 0;
  return total > 0 ? { item, total } : null;
}
const centre = (t, size) => ({ x: Number(t.x) + (Number(t.width) || 1) * size / 2, y: Number(t.y) + (Number(t.height) || 1) * size / 2 });
// how a target stands to someone: yards from middle to middle, and whether a wall or its being hidden keeps it from sight
function standsTo(scene, from, to) {
  const size = Number(scene?.grid?.size) || 100, a = centre(from, size), b = centre(to, size);
  const yards = Math.hypot(a.x - b.x, a.y - b.y) * (Number(scene?.grid?.distance) || 2) / size;
  let seen = !to.hidden;
  try { seen = seen && (globalThis.DMHelperWatch?.clearSight?.(scene, a, b) ?? true); } catch { /* no walls to read: in sight */ }
  return { yards, seen };
}

// ---------------------------------------------------------------- the Round's record
const recordIn = (c) => E.roundRecord(c.getFlag?.(MOD, RECORD) ?? null, { combat: c.id, round: Number(c.round) || 0 });
const spent = (scene, tokenId) => { const c = fightOf(scene); return !!c && recordIn(c).dispelled.includes(tokenId); };
async function writeRecord(scene, change) {   // the table GM's window alone; outside a fight there are no Rounds
  const c = fightOf(scene);
  if (!c) return;
  try { await c.setFlag(MOD, RECORD, change(recordIn(c))); } catch (e) { console.warn("Malus magic | the Round's record", e); }
}
// a spell cast on these tokens, its Lores put down for the Round (magic.js as an NPC's is used, magic-pc.js as a player's is cast)
export const castOn = (scene, tokens, lores) => (lores.length && tokens.length ? writeRecord(scene, (rec) => E.withLore(rec, tokens.map((t) => t.id), lores)) : null);
// the +1 Advantage a caster gains whose target had a spell of the same Lore cast on it this Round: the line that says
// so, or "" (any window: the record is on the fight)
export function sameLore(scene, tokens, lores) {
  const c = fightOf(scene);
  if (!c || !lores.length) return "";
  const rec = recordIn(c), id = E.sameLore(rec, tokens.map((t) => t.id), lores);
  return id ? E.sameLoreText(tokens.find((t) => t.id === id)?.name ?? "the target", lores.find((l) => E.sameLore(rec, [id], [l]))) : "";
}

// ---------------------------------------------------------------- the cast's card
// the SL the cast needs: what the system worked out (its Casting Number less the power it let count), else our own sum
export function neededFor(test, { cn = 0, channelled = 0 } = {}) {
  const over = test?.result?.slOver;
  return over === null || over === undefined || !Number.isFinite(Number(over)) ? E.needOf({ cn, channelled }) : Math.max(0, rolledSl(test) - Number(over));
}
// The cast after its dispels: its SL, and what is left to overcast with. What the player had bought already is given
// back (they buy again from the lower SL). The card is set, not rolled again: see the head of this file. set: told the
// new SL before the card shows it (magic-pc.js takes a changed SL for a new roll). -> were bought steps given back?
export async function rework(test, { left, won, stands, need }, { msg = test?.message, set = null } = {}) {
  const r = test?.result;
  if (!r) return false;
  set?.(left);
  const off = rolledSl(test) - left, oc = r.overcast, cols = Object.entries(oc?.usage ?? {}).filter(([, u]) => u && typeof u === "object");
  const bought = cols.some(([, u]) => Number(u.count) > 0);
  const wom = (() => { try { return !!G().settings.get("wfrp4e", "useWoMOvercast"); } catch { return false; } })() || oc?.originalSL !== undefined;
  r.SL = signed(left); r.slOver = left - need;
  if (oc) {
    for (const [, u] of cols) if (Number(u.count) > 0) { u.count = 0; if (u.initial !== undefined) u.current = u.initial; }
    oc.total = oc.available = stands ? E.spareAfter({ left, need, tens: r.totalPower ? Math.floor(Number(r.roll) / 10) : 0, wom }) : 0;
    if (oc.originalSL !== undefined) oc.originalSL = left;
    for (const [k, u] of cols) if ("available" in u) u.available = oc.available >= (api.stepCost?.(test, k) ?? 1);
    if (bought) { try { await test.calculateDamage?.(); } catch (e) { console.warn("Malus magic | the damage after a dispel", e); } }
  }
  if (!wom && Number(r.damage) > 0) r.damage = Math.max(0, Number(r.damage) - off);   // by Core the SL is in the damage
  if (!stands) { r.castOutcome = "failure"; r.critical = null; r.description = won ? "Dispelled" : "Dispelled: short of its Casting Number"; }
  try { await redraw(test, msg); } catch (e) { console.warn("Malus magic | the cast's card after a dispel", e); }
  return bought;
}

// ---------------------------------------------------------------- an NPC's dispel
export async function dispelSwitch(token, on) {
  const actor = token?.actor;
  if (!actor) return "failed: no such token";
  if (isPCActor(actor)) return `refused: ${token.name} is a PC: whether they dispel is their player's choice (Rule Zero)`;
  if (!magickOf(actor)) return `refused: ${token.name} has no Language (Magick), so it dispels nothing`;
  if (on) await actor.unsetFlag("world", OFF); else await actor.setFlag("world", OFF, true);
  return on ? `ok: ${token.name} dispels a spell on it by itself again, its first chance each Round.` : `ok: ${token.name} dispels nothing by itself now ("> Do: dispel ${token.name}, on" for its default).`;
}
// (Challenging, as an Opposed Test is: a world may have another default outside a fight)
async function npcRoll(tok, skill, spell) {
  const test = await tok.actor.setupSkill(skill.item, { skipDialog: true, skipTargets: true, malusOwed: true, appendTitle: ` - Dispel ${spell}`, fields: { difficulty: "challenging", rollMode: "publicroll" } });
  if (!test) return null;
  api.forcedDie?.(test);
  await test.roll();
  return rollOf(test);
}
const rollOf = (test) => ({ roll: test?.result?.roll, target: test?.result?.target, sl: slOf(test?.result?.SL) });

// ---------------------------------------------------------------- one cast
// A cast that reached its number, before it is used. c: {msg, test, spell, caster: its token, scene, targets: [tokens],
// willing (the line's word, or null), odds: {sl (as rolled), skill (the caster's own), need, power (Total Power)}, mode,
// tried: [token ids that had their go at this cast], dispels: [those already rolled], offer: true for an NPC's cast (the
// PCs are asked), keep: what a reload needs to go on, asked(names()): told when it waits, set: rework's}. The card is set by
// what came of it. before: its card's flag, when a reload found it waiting: no NPC has a second go, and the offers go on.
// -> {left, won, stands, dispels, tried, texts, gaveBack: the player's overcasts were (rework)}
export async function dispels(c, before = null) {
  const tried = [...(before?.tried ?? c.tried ?? [])], list = [...(before?.dispels ?? c.dispels ?? [])], had = before ? 0 : list.length;
  let notes = [], gaveBack = false;
  let now = E.afterDispels({ ...c.odds, dispels: list });
  for (const t of before ? [] : c.targets) {
    if (!now.stands) break;
    const a = t.actor;
    if (!a || t.id === c.caster?.id || isPCActor(a) || tried.includes(t.id)) continue;
    const skill = magickOf(a);
    if (!E.npcDispels({ skill: skill?.total ?? 0, down: down(a), spent: spent(c.scene, t.id), target: true, off: !!a.getFlag?.("world", OFF), willing: c.willing ?? null,
      casterSide: side(c.caster), targetSide: side(t) })) continue;
    tried.push(t.id);
    try {
      const roll = await npcRoll(t, skill, c.spell);
      if (!roll) continue;
      await writeRecord(c.scene, (rec) => E.withDispel(rec, t.id));
      list.push({ who: t.name, roll, skill: skill.total });
      now = E.afterDispels({ ...c.odds, dispels: list });
    } catch (e) { console.warn("Malus magic | an NPC's dispel", e); }
  }
  if (now.stands && c.offer) {
    notes = await ask({ ...c, list, tried }, before?.offers);
    now = E.afterDispels({ ...c.odds, dispels: list });
  }
  if (list.length > had) gaveBack = await rework(c.test, { ...now, need: c.odds.need }, c);
  return { ...now, dispels: list, tried, texts: [...now.texts, ...notes], gaveBack };
}

// a player's cast whose own SL changed after its dispels (Fortune's +1 SL): the system rolled its card again from the SL
// the dispels had left, so the roll's own is that and theirs. -> dispels()'s answer, from: the cast's SL without them
export async function weighAgain(c) {
  const from = c.odds.sl + E.dispelledBy(c.dispels);
  const now = E.afterDispels({ ...c.odds, sl: from, dispels: c.dispels });
  await rework(c.test, { ...now, need: c.odds.need }, c);
  return { ...now, from };
}

// ---------------------------------------------------------------- the PCs who may
function whoMay(c) {
  const out = [];
  for (const t of tokensOf(c.scene)) {
    const a = t.actor;
    if (!isPCActor(a) || t.id === c.caster?.id || out.some((x) => x.actorId === a.id)) continue;
    const skill = magickOf(a), target = c.targets.some((x) => x.id === t.id);
    const near = c.targets.filter((x) => x.id !== t.id).map((x) => standsTo(c.scene, t, x));
    if (!E.mayDispel({ skill: skill?.total ?? 0, down: down(a), spent: spent(c.scene, t.id), target, near, wp: Number(a.system?.characteristics?.wp?.value) || 0 })) continue;
    out.push({ actorId: a.id, tokenId: t.id, name: t.name, state: windowOf(a) ? "asked" : "away" });
  }
  return out;
}
const windowOf = (actor) => { const T = globalThis.MalusTests; return T?.windowOf ? T.windowOf(actor) : null; };
const flagOf = (m) => m?.getFlag?.(MOD, FLAG) ?? m?.flags?.[MOD]?.[FLAG] ?? null;
// an offer's state: "asked", "held" (rolled, and waiting for their Fortune), then "let", "rolled", "away" or "withdrawn"
const gone = (o) => o.state === "asked" && !windowOf(G().actors?.get?.(o.actorId));
const askedNames = (offers) => offers.filter((o) => o.state === "asked").map((o) => o.name);
const waitedNames = (offers) => offers.filter((o) => ["asked", "held"].includes(o.state)).map((o) => o.name);
function openCards() {
  const out = [];
  for (const m of G().messages?.contents ?? [...(G().messages ?? [])]) {
    if (!m?.flags?.[MOD]?.[FLAG]) continue;
    const d = flagOf(m);
    if (d?.state === "open") out.push([m, d]);
  }
  return out;
}
const drawn = () => { try { globalThis.Hooks?.callAll?.("malusMagicOffers"); } catch { /* no panel here */ } };
async function save(w) {
  try { await w.msg.setFlag(MOD, FLAG, { state: w.done ? "done" : "open", caster: w.c.caster?.name ?? "", spell: w.c.spell, sl: w.sl, sceneId: w.c.scene?.id ?? null, mode: w.c.mode, offers: w.offers, keep: w.c.keep ?? null,
    dispels: w.c.list, tried: w.c.tried }); }
  catch (e) { console.warn("Malus magic | the dispel's flag", e); }
  drawn();
}
const holdId = (id) => `dispel:${id}`;
// the words for those who did not roll
const notRolled = (offers) => offers.map((o) => (o.state === "let" ? E.letText(o.name) : o.state === "away" ? E.awayText(o.name) : "")).filter(Boolean);
// Asks the PCs who may; ends when each has picked, when one has won or the spell is short of its number, or when nobody
// is left to pick. Rolls that counted go onto c.list. again: the offers as they stood, after a reload (one that waited for
// Fortune stands as it was rolled: it is on the list). -> notRolled's words
async function ask(c, again = null) {
  const offers = again?.map((o) => (o.state === "held" ? { ...o, state: "rolled" } : o)) ?? whoMay(c);
  if (!askedNames(offers).length) { if (again) await c.msg.setFlag(MOD, FLAG, { ...flagOf(c.msg), state: "done", offers }); return notRolled(offers); }
  const w = { msg: c.msg, c, offers, sl: E.afterDispels({ ...c.odds, dispels: c.list }).left, chain: Promise.resolve(), hold: null, done: false };
  open.set(c.msg.id, w);
  const ended = new Promise((r) => { w.end = r; });
  await save(w);
  const names = askedNames(offers), who = { caster: c.caster?.name ?? "", spell: c.spell, names };
  if (!again) await post(E.offerPost(who));
  try { globalThis.DMHelperWatch?.hold?.({ id: holdId(c.msg.id), line: E.offerLine(who), mode: c.mode }); } catch (e) { console.warn("Malus magic | hold", e); }
  c.asked?.(() => waitedNames(w.offers));
  if (offers.some(gone)) leftWatch();   // one who went while the window reloaded: nobody heard them go
  await ended;
  return notRolled(offers);
}
// one PC's answer taken in: state "let" | "rolled" | "away"
async function answer(w, offer, state) {
  offer.state = state;
  const now = E.afterDispels({ ...w.c.odds, dispels: w.c.list });
  w.sl = now.left;
  if (now.stands && askedNames(w.offers).length) return save(w);
  w.done = true;
  for (const o of w.offers) if (o.state === "asked") o.state = "withdrawn";
  open.delete(w.msg.id);
  await save(w);
  try { globalThis.DMHelperWatch?.hold?.({ id: holdId(w.msg.id), done: true, mode: w.c.mode }); } catch { /* the digest's line goes with its card */ }
  w.end();
}
// what waits on this card: this window's, or taken over from the login that was the table's and has left
async function waitingOn(id) {
  if (!open.has(id) && flagOf(G().messages?.get?.(id))?.state === "open") await resume();
  return open.get(id) ?? null;
}
const inTurn = (w, fn) => (w.chain = w.chain.then(fn).catch((e) => console.error("Malus magic | a dispel", e)));

// the table GM's window: "let it come", from the player's
export async function onLet(q) {
  const w = await waitingOn(q.id), actor = G().actors?.get?.(q.actorId), user = G().users?.get?.(q.from);
  if (!w || !actor) return { text: "That spell is settled already." };
  if (user && !user.isGM && !actor.testUserPermission?.(user, "OWNER")) return { text: "That is not your character's choice." };
  await inTurn(w, async () => {
    const o = w.offers.find((x) => x.actorId === q.actorId && x.state === "asked");
    if (o && !w.done) await answer(w, o, "let");
  });
  return {};
}
// which cast this roll is a dispel of: our own mark (the buttons, an NPC's), or the system's (its Dispel button)
const dispelOf = (test) => test?.options?.malusDispel ?? test?.preData?.options?.malusDispel ?? test?.context?.dispel ?? test?.preData?.options?.dispel ?? null;
const isOurs = (test) => !!(test?.options?.malusDispel ?? test?.preData?.options?.malusDispel);
// panel.js: a PC's dispel is told with the cast, never as a roll turn of its own
export const takes = (test) => {
  const id = dispelOf(test);
  return !!id && isPCActor(test.actor) && tableDue() && (isOurs(test) || flagOf(G().messages?.get?.(id))?.state === "open");
};
// createChatMessage, table GM: a PC's dispel is rolled
export async function onRoll(msg) {
  if (!isTable() || msg?.type !== "test") return;
  let test = null;
  try { test = msg.system?.test; } catch { return; }
  const id = dispelOf(test);
  if (!id || !isPCActor(test.actor)) return;
  const w = await waitingOn(id), prev = test.context?.previousMessage ?? null, actor = test.actor;
  if (w?.hold && w.hold.actorId === actor.id && prev === w.hold.id) return w.hold.end(test);   // Fortune's reroll of the one that waits
  const cast = G().messages?.get?.(id), name = w?.offers.find((o) => o.actorId === actor.id)?.name ?? tokenOfActor(actor, w?.c.scene ?? G().scenes?.active)?.name ?? actor.name;
  if (!w) { if (isOurs(test)) await post(E.dispelLatePost({ who: name, spell: flagOf(cast)?.spell ?? "The spell" })); return; }
  return inTurn(w, () => rolled(w, msg, test, name));
}
async function rolled(w, msg, test, name) {
  const actor = test.actor, tokenId = tokenOfActor(actor, w.c.scene)?.id ?? null;
  let o = w.offers.find((x) => x.actorId === actor.id);
  if (w.done || (o && o.state !== "asked")) return post(E.dispelLatePost({ who: name, spell: w.c.spell }));
  if (spent(w.c.scene, o?.tokenId ?? tokenId)) return post(E.dispelSpentPost({ who: name, spell: w.c.spell }));   // two spells at once, one dispel a Round
  // the system's button pressed by a PC the offer passed over (our measure said too far): their roll counts
  if (!o) w.offers.push(o = { actorId: actor.id, tokenId, name, state: "asked" });
  if (o.tokenId) await writeRecord(w.c.scene, (rec) => E.withDispel(rec, o.tokenId));
  const skill = magickOf(actor)?.total ?? 0, ctx = test.context ?? {}, d = { who: name, roll: rollOf(test), skill }, { odds } = w.c;
  const ms = E.dispelHold({ cast: { sl: w.sl, skill: odds.skill }, dispel: { sl: d.roll.sl, skill }, need: odds.need, power: odds.power, fortune: actor.system?.status?.fortune?.value, failed: test.result?.outcome === "failure",
    spent: !!(ctx.fortuneUsedReroll || ctx.fortuneUsedAddSL || ctx.previousMessage) });
  w.c.list.push(d);
  if (ms) {
    let timer = null;
    const again = new Promise((end) => {
      timer = setTimeout(() => end(null), M().dispelMs ?? ms);
      w.hold = { id: msg.id, actorId: actor.id, sl: d.roll.sl, end };
    });
    o.state = "held";
    await save(w);   // on the card already: a reload counts the roll as it stands
    await post(E.dispelShortPost({ who: name, spell: w.c.spell, seconds: ms / 1000 }));
    d.roll = rollOf(await again ?? msg.system?.test ?? test);
    clearTimeout(timer); w.hold = null;
  }
  await answer(w, o, "rolled");
}
// updateChatMessage, table GM: Fortune's +1 SL on the dispel that waits (the same card, a new SL)
function onRollChanged(msg) {
  for (const w of open.values()) {
    if (w.hold?.id !== msg?.id) continue;
    let test = null;
    try { test = msg.system?.test; } catch { return; }
    if (test && slOf(test.result?.SL) !== w.hold.sl) w.hold.end(test);
  }
}
// a player gone for good answers nothing, so the spell goes on without them: whoever is still out when this ends
function leftWatch() {
  setTimeout(() => {
    for (const w of open.values()) inTurn(w, async () => {
      for (const o of [...w.offers]) {
        if (!w.done && gone(o)) await answer(w, o, "away");
      }
    });
  }, M().dispelAwayMs ?? AWAY_MS);
}
// the table's window (re)started with offers open: they stand, and the cast goes on from them (magic.js goOn)
export async function resume() {
  if (!isTable()) return 0;
  let n = 0;
  for (const [msg, d] of openCards()) {
    if (open.has(msg.id) || taken.has(msg.id) || !d.keep) continue;
    taken.add(msg.id); n++;
    Promise.resolve(api.goOn?.(msg, d)).catch((e) => console.error("Malus magic | a cast resumed", e));   // it asks at once: open has it when this returns
  }
  return n;
}
// a cast whose table's window reloaded and that cannot go on (magic.js goOn): its offers end
export const closeOffers = (msg, d) => msg.setFlag(MOD, FLAG, { ...d, state: "done" });

// ---------------------------------------------------------------- the player's buttons
// the window that plays the PC: [{label, title, run}], with magic-pc.js's own
export function offers() {
  const out = [];
  if (!G()?.messages) return out;
  for (const [m, d] of openCards()) {
    for (const o of d.offers ?? []) {
      const actor = G().actors?.get?.(o.actorId);
      if (o.state !== "asked" || !actor || windowOf(actor)?.id !== G().user?.id) continue;
      if (!spent(G().scenes?.get?.(d.sceneId), o.tokenId)) out.push({ label: E.dispelLabel({ spell: d.spell, sl: d.sl }), title: `Your Opposed Language (Magick) Test against ${d.caster}'s roll. Win, and nothing of the spell lands; lose, and it goes on with your SL taken off. One dispel a Round.`,
        run: () => rollDispel(actor, m.id, d.spell) });
      out.push({ label: E.letLabel({ spell: d.spell }), title: "You do not dispel it: the spell goes on.", run: () => letIt(actor, m.id) });
    }
  }
  return out;
}
async function letIt(actor, id) {
  const r = await toTable({ op: "let", id, actorId: actor.id });
  if (r?.text) warn(r.text);
}
async function rollDispel(actor, id, spell) {
  // the system takes any roll of someone with an attack waiting on them as their defence
  try { await clearStaleOppose(actor); } catch (e) { console.warn("Malus magic | an old attack's flag", e); }
  if (actor.flags?.oppose) return warn("Defend against the attack on you first: this roll would be taken as your defence.");
  const skill = magickOf(actor);
  if (!skill) return warn("There is no trained Language (Magick) on your sheet now.");
  let test = null;
  try { test = await actor.setupSkill(skill.item, { skipTargets: true, malusOwed: true, malusDispel: id, appendTitle: ` - Dispel ${spell}`, fields: { difficulty: "challenging" } }); }
  catch (e) { if (e) console.warn("Malus magic | the dispel's dialog", e); }
  if (!test) return;   // closed: the offer stays
  api.forcedDie?.(test);
  await test.roll();
}
export function statusParts(scene = G().scenes?.active) {
  return openCards().filter(([, d]) => !d.sceneId || !scene?.id || d.sceneId === scene.id)
    .map(([, d]) => E.offerWords({ caster: d.caster, spell: d.spell, names: waitedNames(d.offers ?? []) }));
}

// ---------------------------------------------------------------- the system's own functions
// every window: its Dispel button on a card with our offer open is that offer's (it would roll the cast's card again);
// and Fortune's +1 SL on a player's cast starts from the SL as rolled, not from what their overcasts left of it
export function patchSystem() {
  const rolls = G().wfrp4e?.rolls ?? {};
  const wrap = (proto, fn, make) => {
    if (typeof proto?.[fn] !== "function" || proto[fn].malus) return;
    proto[fn] = Object.assign(make(proto[fn]), { malus: true });
  };
  wrap(rolls.SkillTest?.prototype, "handleDispel", (orig) => function (...args) {
    if (flagOf(G().messages?.get?.(this.context?.dispel))?.state === "open") return;
    return orig.apply(this, args);
  });
  wrap(rolls.CastTest?.prototype, "addSL", (orig) => function (...args) {
    if (isPlayerCast(this) && this.result) this.result.SL = signed(rolledSl(this));
    return orig.apply(this, args);
  });
}
// every window: the same card rolled again (+1 SL) is the same casting, so its ingredient is not spent a second time
// (the system spares it only on a reroll and an edit; wfrp4e:rollCastTest runs on every roll, just before its postTest)
function keepIngredient(test) {
  const ctx = test?.context;
  if (!ctx?.previousResult || ctx.reroll || ctx.edited || !isPlayerCast(test) || typeof test.postTest !== "function" || Object.hasOwn(test, "postTest")) return;
  const orig = test.postTest;
  test.postTest = function (...args) {
    const was = this.context.edited;
    this.context.edited = true;
    try { return orig.apply(this, args); } finally { this.context.edited = was; }   // it reads this before it waits on anything
  };
}

// ---------------------------------------------------------------- start
export const reset = () => { open = new Map(); taken = new Set(); };
export function initDispel(helpers = {}) {
  api = helpers;
  reset();
  patchSystem();
  const H = globalThis.Hooks;
  if (!H?.on) return;
  H.on("createChatMessage", (m) => { onRoll(m).catch((e) => console.error("Malus magic | a dispel", e)); });
  H.on("updateChatMessage", (m, ch) => {
    if (ch?.flags?.[MOD]?.[FLAG] !== undefined) drawn();
    if (ch?.system && isTable()) onRollChanged(m);
  });
  H.on("userConnected", (user, on) => { if (!on && isTable() && open.size) leftWatch(); });
  H.on("updateCombat", (c, ch) => { if (ch?.round !== undefined || ch?.flags?.[MOD]?.[RECORD]) drawn(); });   // a dispel spent, or a new one
  H.on("wfrp4e:rollCastTest", (t) => { try { keepIngredient(t); } catch (e) { console.warn("Malus magic | the ingredient", e); } });
  busy("a dispel", () => open.size > 0);
  onStart(() => resume().catch((e) => console.warn("Malus magic | offers after a reload", e)));
}
