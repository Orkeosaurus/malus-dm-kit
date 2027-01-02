// Fights by code (fight.js), a part: What every part shares: the game, the table GM's window, a token's and a sheet's facts, the engine's records, one line to the bridge (tellDM).
// fight.js holds the map of the parts and passes on what other files import.
import { stopNote, withNote, wakeLine, stillDM, stillTable } from "./blows-engine.js";   // routine blows told by code (#88), the sheet-rolled attack kept (#88 Build 2)
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, tableDue } from "./table.js";   // which window acts as the table (#135)
import { playersOf, claimUserOf, isLent, summonOf } from "./party.js";
import { dueOf, isDue, nextRoundFirst } from "./oops-engine.js";               // an Action lost to an Oops! (#199)
import { skips, isUp, goesOn, turnName, groupOf, groupLines } from "./group-turn.js";               // a spell's creatures act on one turn (#176)
import { isFight } from "./rounds-engine.js";                 // the round counter (#75 Build 2) is no fight: the engine stays off
import { sceneSpace, modeOfSpace } from "./space.js";
import { lc, normName, firstName } from "./fight-lines.js";
import { nextIndex } from "./fight-rules.js";

export const MOD = "malus-narrator";
export const MACHINE = { [MOD]: { machine: true } };   // a post no person typed: never forwarded to the DM as table chat
export const BRIDGE = "http://127.0.0.1:30777";
export const WANT_MS = 10 * 60 * 1000;    // a "defend:" or "free" word in the DM's line holds this long
export const YOUNG_MS = 60000;            // the guard holds a fresh result this long while the engine works on it

// ====================================================================== Foundry glue
export const G = () => globalThis.game;
// the system's own words for a key, or ours when it has none
export const localized = (key, fallback) => { const v = G()?.i18n?.localize?.(key); return v && v !== key ? v : fallback; };
export const isTableGM = () => tableGM();
export function engineOn() { try { return G().settings.get(MOD, "fightEngine") !== false; } catch { return true; } }
// the engine runs on the table GM's client: is one open, or on its way in?
export const engineRunning = () => engineOn() && tableDue();
// Is this chat card one of an attack the engine resolves (its start card, its Opposed Result)? panel.js then keeps it out
// of the DM's digest: the engine's own line carries every fact, and the card's "Apply Damage" is not the DM's to act on
// (#103). Engine off, an Opposed Test that is no attack, or a card that cannot be read (its actor gone): not ours.
export function ownsCard(msg) {
  try {
    if (!msg || !engineRunning()) return false;
    if (msg.type === "opposed") return isAttack(msg.system?.opposedTest?.attackerTest);
    if (msg.type === "handler") return isAttack(msg.system?.opposedHandler?.attackerTest);
  } catch {}
  return false;
}

export function registerFightSettings() {
  G().settings.register(MOD, "fightEngine", {
    name: "Code resolves attacks in a fight",
    hint: "The DM Helper rolls NPC attacks and defences, applies each attack's damage once, and tells the DM what happened. Off: the DM and the chat cards do it, as before.",
    scope: "world", config: true, type: Boolean, default: true,
  });
}

export const wounds = (a) => Number(a?.system?.status?.wounds?.value ?? 0);
export const fateLeft = (a) => Number(a?.system?.status?.fate?.value ?? 0) || 0;
export const advOf = (a) => Number(a?.system?.status?.advantage?.value ?? 0);
export const fortuneOf = (a) => Number(a?.system?.status?.fortune?.value ?? 0);
export const tbOf = (a) => Number(a?.system?.characteristics?.t?.bonus ?? 0);
export const nameOf = (a) => a?.token?.name ?? a?.prototypeToken?.name ?? a?.name ?? "someone";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(fn, ms, step = 100) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (fn()) return true; } catch {} await sleep(step); }
  try { return !!fn(); } catch { return false; }
}
// Harm is about to land on these: a Round's end still being told does not take it for its own (round-end.js, #211). -> call when it has
export const harmStarts = (...actors) => { try { return globalThis.MalusRoundEnd?.harmed?.(actors) ?? (() => {}); } catch { return () => {}; } };
// A window nobody sees (the table's, covered) draws no walk to its end: td.x and token.center stay one move behind the
// stored place (psychology #91, vehicles #131), and the system measures a shot's range between the two centers.
const PLACE = ["x", "y", "width", "height"];
export const drawnLate = (scene) => [...(scene?.tokens ?? [])].filter((td) => td?.object && td._source && PLACE.some((k) => td[k] !== td._source[k]));
// before a blow is worked out here: a walk still being drawn gets a moment to end, then its token is set down where it stands
export async function catchUp(scene, ms = 1000) {
  if (!drawnLate(scene).length) return;
  await until(() => !drawnLate(scene).length, ms);
  for (const td of drawnLate(scene)) { try { td.object.stopAnimation(); } catch (e) { console.warn("Malus fight | a token drawn elsewhere", td.name, e); } }
}
// A Critical Wound's own Wounds land a moment after its item does (the system's _onCreate does not wait for its
// update): wait for them, so 0 Wounds and the line both see the sheet as it ends up. now: the Wounds before them.
export async function afterCrits(actor, crits, now, ms = 2000) {
  const due = (crits ?? []).some((c) => !c?.error && !c?.deflected && !c?.waits && (c?.death || Number(c?.wounds) > 0));
  if (due && now > 0) await until(() => wounds(actor) !== now, ms);
  return wounds(actor);
}
// Rule Zero covers every player character, one whose player has no login yet included: code never rolls its
// defence, attacks with it, or marks it dead. NPCs and hirelings are "npc" or "creature" actors.
export const isPCActor = (a) => !!a && a.type === "character" && !a.getFlag?.("world", "fallen");   // a fallen PC's kept sheet is nobody's (#82)
export const isAttack = (t) => !!t?.item && (t.item.type === "weapon" || (t.item.type === "trait" && !!t.item.system?.rollable?.damage));
export const isRanged = (item) => !!item && (item.system?.isRanged === true || item.isRanged === true || item.system?.attackType === "ranged");
// the Pistol Quality, where the system's own Engaged script reads it (weapon.properties.qualities.pistol), else in the
// item's own list of qualities
export const hasPistol = (item) => {
  if (item?.system?.properties?.qualities?.pistol ?? item?.properties?.qualities?.pistol) return true;
  const raw = item?.system?.qualities?.value;
  return Array.isArray(raw) && raw.some((q) => lc(q?.name ?? q?.key ?? q) === "pistol");
};
export const sceneOf = (speaker) => G().scenes.get(speaker?.scene) ?? null;
export const modeOf = (scene) => modeOfSpace(sceneSpace(scene ?? G().scenes.active));
export const playersScene = () => G().scenes.active ?? globalThis.canvas?.scene ?? null;
export const targetFor = (td) => td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name };
export const config = () => G().wfrp4e?.config ?? {};
// the system's automatic success and failure (01-05 and 96-00 by the book; its settings may move them)
export const autoRoll = () => { const g = (k, d) => { try { const v = Number(G().settings.get("wfrp4e", k)); return Number.isFinite(v) ? v : d; } catch { return d; } };
  return { autoWin: g("automaticSuccess", 5), autoFail: g("automaticFailure", 96) }; };

// the PC step's scripted fight sets the dice of the engine's next rolls (F.forced: [{roll, hitloc, scatter?, blastLoc?}]); empty in play
export const FORCED_MS = 2 * 60e3;
export function forced(test) {
  if (F.forced?.length && Date.now() > (F.forcedUntil ?? 0)) F.forced = [];   // a test that stopped part way
  const f = F.forced?.length ? F.forced.shift() : null;
  if (!f || !test?.preData) return;
  if (f.roll != null) test.preData.roll = Number(f.roll);
  if (f.hitloc != null) test.preData.hitloc = Number(f.hitloc);
  // a missed throw's scatter dice [1d10, 2d10] and a Blast's hit location die (#120, #121): kept on the test, read there
  if (Array.isArray(f.scatter) || f.blastLoc != null) {
    test.preData.options ??= {};
    if (Array.isArray(f.scatter)) test.preData.options.malusScatter = f.scatter.map(Number);
    if (f.blastLoc != null) test.preData.options.malusBlastLoc = Number(f.blastLoc);
  }
}

// A run (#88): the lines of one DM reply played in the order written, each waiting for the one before (playOrders).
// While it plays, any line that gives the holder a turn (a result that is not routine, a refusal, a failure) stops it
// and carries the lines not played. n counts the lines sent since it began, so an attack's result can be waited for.
// playing: the runs asked for so far, one behind the other (fight-run.js, fight-test.js).
export const RUN = { on: false, mode: null, orders: [], i: 0, n: 0, stopped: false, told: 0, last: null, began: 0, t: 0, playing: Promise.resolve() };
// When a player last asked to stop, or the DM called a break, in each mode (the bridge's stopAt): what a reply begun before it
// still has to play is dropped, for the DM's word that the fight waits must hold.
export const stopAt = { campaign: 0, tutorial: 0 };
// Up to which reply (its time, s) the fight lines are played in each mode: the bridge tells a turn that begins before that which
// lines are still under way, so that it does not write them again (#234; hand.js sends it). A window just loaded plays no old one.
export const playedUpTo = { campaign: Date.now() / 1000, tutorial: Date.now() / 1000 };
export async function playedRun(run) {
  if (!(run.t > playedUpTo[run.mode])) return;
  playedUpTo[run.mode] = run.t;
  await globalThis.MalusHand?.state?.();
}
export const halted = () => RUN.on && RUN.began < (stopAt[RUN.mode] ?? 0);

// One line to the bridge. blow: an attack result's facts as data (blows-engine.js blowData); the bridge tells a routine
// one itself where its switch says so and answers {blow: "told"}, else the holder gets its turn as ever ({blow: "dm"}).
export async function tellDM(mode, text, blow = null) {
  // a group's blows are told in one line of their own (summon-fight.js, #176): each result waits there
  if (F.gather?.takes(mode, text, blow)) { F.gather.lines.push({ text, blow }); return { blow: "gathered" }; }
  const run = RUN.on && RUN.mode === mode ? RUN : null;
  if (run && !blow?.routine && !run.stopped) {
    run.stopped = true;
    text = withNote(text, stopNote(run.orders, run.i, halted()));
    await playedRun(run);
  }
  F.lines = [...F.lines, { at: Date.now(), mode, text, ...(blow ? { blow } : {}) }].slice(-30);
  let ans = null;
  if (!F.quiet) {   // (quiet: the PC step's scripted fight, kept here for its checks, no DM turn)
    await globalThis.MalusHand?.flush?.();   // the bridge knows whose turn it is before the holder's prompt is made (#141)
    try {
      const r = await fetch(BRIDGE + "/say", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, kind: "roll", mode, ...(blow ? { blow } : {}), ...(run && blow?.routine && !run.stopped ? { stop: stopNote(run.orders, run.i, halted()) } : {}) }) });
      ans = await r.json().catch(() => null);
    } catch (e) { console.warn("Malus fight | couldn't reach the DM", e); }
  }
  if (run) {   // a routine blow the bridge gave to the holder after all (its switch, a failure) stops the run too: the
    // bridge put the "stop" note on that prompt
    if (ans?.blow === "told") run.told++; else if (blow?.routine) run.stopped = true;
    run.last = { blow, ans }; run.n++;
  }
  return ans;
}

// The tracker one turn on, and the order as an Oops! of last Round leaves it (fight-oops.js), before anyone is told whose turn it is
async function stepOn(c) { await c.nextTurn(); await F.orderSet?.(c); }
// Does a blow that code tells itself end the turn the tracker stands on? A PC's own, in no reply's run, and never a free attack
export const endsTurn = (blow, c) => !!(blow?.routine && !RUN.on && blow.attacker.pc && !blow.free && blow.attacker.tokenId && c?.combatant?.tokenId === blow.attacker.tokenId);
// A blow outside a run that code told (a PC's attack from the gold button, as a rule): code moves the tracker on when it
// was that PC's turn (never after a free attack), and the holder gets its turn only when a foe is to act next.
export async function afterBlow(mode, blow, ans, scene) {
  if (ans?.blow !== "told" || RUN.on) return;
  try {
    let c = fightOn(scene);
    if (!c) return;
    let moved = false;
    if (endsTurn(blow, c)) {
      await stepOn(c);
      for (let i = 1; i < c.turns.length && idle(c, c.combatant, "laidOut"); i++) await stepOn(c);   // (else the fight stood still on one who lies Unconscious)
      moved = true;
    }
    await wake(mode, scene, moved);
  } catch (e) { console.warn("Malus fight | after a told blow", e); }
}
// the holder's turn when a foe is to act (nothing when it is a PC's turn: their player acts). told: after blows code told,
// not after a run that only moved the tracker (#138): that one asks for a turn only while somebody of the party stands, or
// foes alone on the tracker would be played round and round. A fight no player character stands in waits for nobody (#226, alone.js): it
// goes on after any turn till one side is left or nobody does a thing. note: what the run's lines came to, told with it
export async function wake(mode, scene, moved = false, lastBlow = null, told = true, note = "") {
  const c = fightOn(scene);
  if (c) await F.orderSet?.(c);
  const cb = c?.combatant;
  // (nor when a creature lent to a player is up, or a swarm, whose turn code plays: #176)
  if (!cb || isPCActor(cb.actor) || isLent(cb) || summonOf(cb)?.hold === "swarm") return false;
  const alone = globalThis.MalusNPC?.alone?.(c) ?? null;
  if (!told && !alone && !(c.turns ?? []).some((t) => isPCActor(t.actor) && !isDown(scene?.tokens?.get?.(t.tokenId)))) return false;
  if (await stoodStill(mode, c, note)) return true;
  let sheets = [];
  try { sheets = globalThis.MalusNPC?.sheetsFor?.(c, { from: c.turn }) ?? []; } catch (e) { console.warn("Malus fight | turn sheets", e); }
  // an "> Attack:" with no "> Combat: next" after it, or one played before the tracker came to that foe
  const acted = !!cb.tokenId && (lastBlow?.attacker?.tokenId === cb.tokenId || hasActed(c, cb.tokenId));
  await tellDM(mode, withSheets(wakeLine({ told, moved, round: c.round || 1, turn: cb.name, acted, note, alone }), { sheets }));
  return true;
}
// Has the count of alone.js run out? Then no turn for the DM: one line for the table, and the DM reads why, and the note, with the next
// thing somebody says. Asked before the DM is given a turn of such a fight: here, and after a swarm's own (summon-fight.js)
export async function stoodStill(mode, c, note = "") {
  const N = globalThis.MalusNPC, alone = N?.alone?.(c) ?? null;
  if (!alone) return false;
  N.deeds.turned(c);
  const why = N.deeds.ranOut(c, alone.fighters);
  if (!why) return false;
  try { await globalThis.ChatMessage.create({ content: `<p>${stillTable(why)}</p>`, speaker: { alias: "DM Helper" }, flags: MACHINE }); } catch (e) { console.warn("Malus fight | the fight stands still", e); }
  try { globalThis.DMHelperWatch?.say?.(stillDM(why, note), mode); } catch (e) { console.warn("Malus fight | the fight stands still", e); }
  return true;
}

// the actor's oppose flag points at this attack (a stale one from another test would make the wrong roll the defence)
export async function ensureOppose(actor, handlerId) {
  if (actor?.flags?.oppose?.opposeMessageId !== handlerId) await actor.update({ "flags.oppose": { opposeMessageId: handlerId } });
}
export const isDropped = (m) => m?.flags?.[MOD]?.fight?.state === "dropped";   // called off, or let go: it waits for nobody
export const openHandler = (id) => {
  const m = id ? G().messages.get(id) : null;
  return m?.type === "handler" && !m.system?.opposedData?.resultMessageId && !isDropped(m) ? m : null;
};

// ---------------------------------------------------------------- the engine's records (table GM)
export const recs = new Map();       // handler message id -> what the engine knows of that attack
const wanted = new Map();     // "<attacker>|<target>" -> the DM's words for the next attack between them
export const applying = new Set();   // handler ids the engine is applying right now (the guard lets these through)
export const gained = new Set();     // actor uuids that gained Advantage this round
export const advSeen = new Map();    // actor uuid -> last Advantage value seen
export const lastRound = new Map();  // combat id -> round
export const told = new Set();       // failed shots already reported (attacker message ids)
export const blasted = new Map();    // attacks whose Blast went off, once a throw whatever its targets (#121): attacker message id -> the ids of the tokens it reached
export const rec = (id) => { if (!recs.has(id)) recs.set(id, { id, at: Date.now(), adv: [], applied: false }); return recs.get(id); };
// does this window hold an attack that it alone can finish: a hit being told, or one that waits for a Fortune spend? The
// table does not change hands then (#135)
export const holdsHit = (at = Date.now()) => [...recs.values()].some((r) => r.settling
  || (!r.applied && !r.dropped && r.settled !== r.result && at < Math.max(r.until ?? 0, r.luck?.until ?? 0) + 25000));

export function want(attacker, target, w) {
  wanted.set(`${normName(attacker)}|${normName(target)}`, { ...w, at: Date.now() });
}
// a touch spell's want (#93 B2a) is kept for a Brawling attack only: any other weapon's attack leaves it standing
const brawling = (item) => item?.type === "weapon" && (String(item.system?.weaponGroup?.value ?? "").toLowerCase() === "brawling" || /^unarmed$/i.test(item.name ?? ""));
export function takeWanted(attackerActor, attackerToken, targetToken, item = null) {
  const t = normName(targetToken?.name);
  for (const k of [`${normName(attackerToken?.name ?? nameOf(attackerActor))}|${t}`, `${firstName(attackerActor?.name)}|${t}`]) {
    const w = wanted.get(k);
    if (w?.touch && !brawling(item)) continue;
    if (w) { wanted.delete(k); if (Date.now() - w.at < WANT_MS) return w; }
  }
  return null;
}
// a player's touch spell (magic-pc.js): kept as the touch on its target; touchId null takes it back (the dialog closed)
export function wantTouch(caster, target, touchId) {
  if (touchId) return want(caster, target, { touch: touchId });
  const k = `${normName(caster)}|${normName(target)}`;
  if (wanted.get(k)?.touch) wanted.delete(k);
}

export function fightOn(scene) {
  return G().combats?.find((c) => isFight(c) && c.scene?.id === scene?.id) ?? null;
}
// who comes after this one on the tracker, as a place in its turns. When the order starts again with them, the next Round's order
// counts: one an Oops! makes act last there is not its first (#210)
function placeAfter(c, turns, tokenId) {
  const i = Math.min(Math.max(Number(c.turn) || 0, 0), turns.length - 1), k = nextIndex(turns, c.turn, tokenId);
  if (k === null || k > i || (turns[i].tokenId !== tokenId && !turns[i].defeated)) return k;
  return nextRoundFirst({ round: c.round || 1, turns: (c.turns ?? []).map((t, n) => ({ id: t.id, initiative: t.initiative, out: turns[n].defeated, due: dueOf(t) })) }) ?? k;
}
// Does the tracker stand on a player's turn that only the player ends (Rule Zero, hands.js)? -> whose, in words | null
function waitsFor(c) {
  const cb = c.combatant;
  if (!cb?.actor || !(isPCActor(cb.actor) || isLent(cb)) || (cb.isDefeated ?? cb.defeated)) return null;
  return idle(c, cb) ? null : turnName(c);
}
// a player's turn with nobody in to play it, or nothing they can do with it: the DM goes on. how "laidOut": only the second (hands.js)
function idle(c, cb, how = "noTurn") {
  if (!cb?.actor || !(isPCActor(cb.actor) || isLent(cb))) return false;
  try { return !!globalThis.MalusHands?.[how]?.(cb, c); } catch { return false; }
}
// next: who acts next; stays: the player's turn the tracker still stands on, then: who comes after it (rounds-engine.js turnWords)
// (one of a spell's group struck: the turn is all of theirs, and goes on till each has, or the caller says they are done, #176)
export function roundAndNext(scene, attackerTokenId, { done = [] } = {}) {
  const c = fightOn(scene);
  if (!c) return {};
  const still = goesOn(c, attackerTokenId, { done, acted: (id) => hasActed(c, id) }), from = isUp(c, attackerTokenId) ? c.combatant.tokenId : attackerTokenId;
  const past = skips(c), turns = (c.turns ?? []).map((t, i) => ({ tokenId: t.tokenId, name: t.name, defeated: (t.isDefeated ?? t.defeated) || past[i] }));
  const k = still ? Number(c.turn) || 0 : placeAfter(c, turns, from), stays = still ? null : waitsFor(c), then = stays ? placeAfter(c, turns, c.combatant.tokenId) : null;
  // the foes' turn sheets up to the next PC's turn (npc.js, issue #24): last, under a head private.js cuts for every login
  let sheets = [];
  try { if (k !== null) sheets = globalThis.MalusNPC?.sheetsFor?.(c, { from: k }) ?? []; } catch (e) { console.warn("Malus fight | turn sheets", e); }
  return { round: c.round || 1, next: still ? `still ${still}` : k === null ? null : turns[k].name, nextPC: k === null ? false : isPCActor(c.turns?.[k]?.actor) || isLent(c.turns?.[k]), idle: !still && k !== null && idle(c, c.turns?.[k]), stays, then: then === null ? null : turns[then].name,
    thenIdle: then !== null && idle(c, c.turns?.[then]), sheets };
}
// the one the tracker goes to next, the defeated passed over
const upNext = (c) => {
  const past = skips(c), turns = (c.turns ?? []).map((t, i) => ({ tokenId: t.tokenId, defeated: (t.isDefeated ?? t.defeated) || past[i] }));
  return turns[nextIndex(turns, c.turn, c.combatant?.tokenId)]?.tokenId ?? null;
};
// is that one's turn, or its group's, the next?
const nextIs = (c, tokenId) => { const up = upNext(c), g = groupOf(lineOf(c, tokenId)); return up === tokenId || (!!g && groupOf(lineOf(c, up)) === g); };
// Where on the tracker its turn stands: its own line, or the one line that its group acts on (group-turn.js); -1: none to come
export function turnAt(c, tokenId) {
  const turns = c?.turns ?? [], g = groupOf(lineOf(c, tokenId));
  if (!g) return turns.findIndex((t) => t.tokenId === tokenId);
  const past = skips(c);
  return turns.findIndex((t, i) => !past[i] && groupOf(t) === g && !(t.isDefeated ?? t.defeated));
}
const byCode = (cb) => summonOf(cb)?.hold === "swarm";   // code plays a swarm's turn (summon-fight.js)
// Who has had their Action, by the Round it was for (#138; a PC too, since #173): a foe that struck or cast while the tracker had not come
// to it yet is not told to play its turn when it does. "<combat>:<round>" -> token ids; the running fight's only.
const acted = new Map();
// the Round an Action it makes now is for: this one's (late, too, once its turn has gone by), or the next one's once the order
// starts again with it
function roundFor(c, tokenId) {
  const i = (c?.turns ?? []).findIndex((t) => t.tokenId === tokenId), round = c?.round || 1;
  if (i < 0) return null;
  return i < (Number(c.turn) || 0) && upNext(c) === tokenId ? round + 1 : round;
}
export function noteActed(scene, tokenId) {
  const c = fightOn(scene), round = roundFor(c, tokenId);
  if (!round) return;
  for (const k of acted.keys()) if (!k.startsWith(`${c.id}:`)) acted.delete(k);
  globalThis.MalusNPC?.deeds?.did(c, { blow: true });   // (#226)
  const key = `${c.id}:${round}`;
  acted.set(key, (acted.get(key) ?? new Set()).add(tokenId));
  markOwn(c, tokenId, "acted", round);
  try { globalThis.MalusHand?.soon?.(); } catch {}   // the tracker line on the DM's prompt says so (#141)
}
// A player character's stands on their line of the tracker too: their own window reads it there before it rolls a second attack
// (fight-chain.js ownSecond, #200). key: "acted", or "deathblow" while one is still open to them; value: the Round
export const lineOf = (c, tokenId) => [...(c?.combatants ?? [])].find((cb) => cb.tokenId === tokenId) ?? null;
export const ownMark = (c, tokenId, key) => lineOf(c, tokenId)?.flags?.[MOD]?.[key] ?? null;
export function markOwn(c, tokenId, key, value) {
  const cb = lineOf(c, tokenId);
  if (!isPCActor(cb?.actor) || (ownMark(c, tokenId, key) ?? null) === value) return;
  Promise.resolve(cb.setFlag?.(MOD, key, value)).catch((e) => console.warn("Malus fight | the tracker's mark", key, e));
}
// A player character's own attack or spell, on their own turn: the DM is not to ask them for another (#173)
export function noteOwn(scene, tokenId) { if (tokenId && isUp(fightOn(scene), tokenId)) noteActed(scene, tokenId); }
export const hasActed = (c, tokenId, round = c?.round || 1) => !!acted.get(`${c?.id}:${round}`)?.has(tokenId) || ownMark(c, tokenId, "acted") === round || lostAction(c, tokenId, round);
// ... or lost to an Oops! (Core p. 160, #199): kept on its line of the tracker (fight-oops.js)
export const lostAction = (c, tokenId, round = c?.round || 1) => isDue(dueOf(lineOf(c, tokenId)), "action", round);
// Is its Action made for the Round an Action now would be for? (#141)
export const spentAction = (c, tokenId) => { const round = roundFor(c, tokenId); return !!round && hasActed(c, tokenId, round); };
// ... and handed on with the table, when another window becomes it (#135)
export const actedOver = () => [...acted].map(([k, ids]) => [k, [...ids]]);
export const takeActed = (list) => { for (const [k, ids] of list ?? []) acted.set(k, new Set([...(acted.get(k) ?? []), ...ids])); };
// Is this fighter done with the turn the tracker is on or comes to? A foe that struck, moved or can do nothing; a PC as hands.js says
// (one awake at 0 Wounds still has their turn, Core p. 172), and one with nobody to play them or nothing they can do
// (hands.js reckons for a player's creatures as for a PC). A spell's group is done when one of it has struck or moved, or none can: the
// DM's one line plays them all (#176); a swarm is code's to play, and code moves the tracker on after it
function turnDone(c, cb) {
  const H = globalThis.MalusHands, N = globalThis.MalusNPC, tokOf = (x) => x.token ?? c.scene?.tokens?.get?.(x.tokenId) ?? null, pc = isPCActor(cb.actor);
  if (cb.isDefeated ?? cb.defeated) return true;
  if (pc || isLent(cb)) return !!((pc && N?.isDown?.(tokOf(cb))) || (cb === c.combatant ? H?.turnOver?.(c) : H?.noTurn?.(cb, c)));
  if (byCode(cb)) return false;
  const played = (x) => { try { return (hasActed(c, x.tokenId) && !lostAction(c, x.tokenId)) || Number(N?.moveLeft?.(tokOf(x))?.moved) > 0; } catch { return false; } };
  const unable = (x) => (x.isDefeated ?? x.defeated) || isDown(tokOf(x)) || lostAction(c, x.tokenId) || ["unconscious", "surprised"].some((k) => x.actor?.hasCondition?.(k));
  const all = groupLines(c, cb);
  return all.some(played) || all.every(unable);
}
// The tracker on to this fighter, past those who are done. An Oops! can put the order of a new Round another way on the way there (#199), so
// it is looked at again at each step. -> null, or the one it stopped at
async function walkTo(c, tokenId) {
  for (let i = 0; i < c.turns.length && c.combatant && !isUp(c, tokenId); i++) {
    if (!turnDone(c, c.combatant)) return c.combatant;
    await stepOn(c);
  }
  return null;
}
// A foe's attack written while the tracker still stands on the PC before it, whose turn is done (hands.js turnOver): the
// tracker goes on to the foe, as the "> Combat: next" the DM left out would have taken it (#138). Nobody is passed over.
export async function takeTurn(scene, tokenId) {
  const c = fightOn(scene), cb = c?.combatant;
  if (!cb || isUp(c, tokenId) || !(isPCActor(cb.actor) || isLent(cb))) return;
  if (nextIs(c, tokenId) && globalThis.MalusHands?.turnOver?.(c)) await walkTo(c, tokenId);
}
// The DM's "> Attack:" for a foe whose turn is still to come: the tracker goes on to it when everybody before it is done with theirs,
// else it waits (#203: a blow played on another foe's turn, and its own turn's blow refused later). One whose turn has gone by
// strikes late, as ever. A spell's creatures wait for their one turn together (#176). -> null, or whom it waits for: {name, pc, code}
export async function beforeIt(scene, tokenId) {
  const c = fightOn(scene), turns = c?.turns ?? [], at = Number(c?.turn) || 0;
  if (!c?.combatant || !globalThis.MalusHands?.turnOver || isUp(c, tokenId)) return null;
  const i = turnAt(c, tokenId);
  if (i < 0 || (i < at && !nextIs(c, tokenId))) return null;
  // (from the end of a Round only those who are down stand between: upNext)
  const past = skips(c), between = i > at ? turns.slice(at, i).filter((_t, k) => !past[at + k]) : [c.combatant];
  const wait = between.find((cb) => !turnDone(c, cb)) ?? (await walkTo(c, tokenId));
  return wait ? { name: wait.name, pc: isPCActor(wait.actor) || isLent(wait), code: byCode(wait) } : null;
}
export const withSheets = (line, f) => (f?.sheets?.length
  ? `${line}\n[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]\n${f.sheets.join("\n")}` : line);
// who rolls a PC's own test held in the Gamemaster window: their player (a PC played from there is still its player's)
export function rollerOf(actor) {
  const base = actor?.getFlag?.("world", "tutorialOf") ? G()?.actors?.get?.(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  const u = claimUserOf(actor) ?? [...playersOf(actor), ...playersOf(base)][0];
  return u?.name ?? `${nameOf(actor)}'s player`;
}
export const sizeNum = (a) => {
  const n = Number(a?.sizeNum);
  if (Number.isFinite(n)) return n;
  const k = a?.system?.details?.size?.value;
  return Number(config().actorSizeNums?.[k] ?? NaN);
};
export const hasTrait = (a, re) => (a?.itemTypes?.trait ?? []).some((t) => !t.system?.disabled && re.test(String(t.name ?? "")));

// -------- Shooting into Melee and into a Group (the pure parts: fight-rules.js)
export const tokenDoc = (sp) => (sp?.token ? G().scenes.get(sp.scene)?.tokens?.get(sp.token) ?? null : null);
export const combatantOf = (td) => fightOn(td?.parent)?.combatants?.find?.((cb) => cb.tokenId === td?.id) ?? null;
// out of the melee: at 0 Wounds, dead, or down on the tracker
export const isVehicle = (actor) => actor?.type === "vehicle";
// out of the encounter by Die Another Day (#138, npc.js)
export const isOut = (td) => { try { return !!globalThis.MalusNPC?.isOut?.(td); } catch { return false; } };
export const isDown = (td) => { const a = td?.actor; return !a || isOut(td) || wounds(a) <= 0 || !!a.hasCondition?.("dead") || !!(combatantOf(td)?.isDefeated); };
// Sets an attack up with a weapon or an attack trait. A trait's does not pass panel.js's wrapper of setupWeapon: Fear's -1 SL
// is put in here (psych.js, #91). options: the system's, for its dialog
export const setupAttack = (actor, item, ctx, options) => (item.type === "trait"
  ? actor.setupTrait(item, globalThis.MalusPsych?.withFear?.(actor, ctx) ?? ctx, options) : actor.setupWeapon(item, ctx, options));
// -------- the Engaged status (#85 Build 1, engaged.js): the rules of this build stand back when it is switched off
export const engagedOn = () => { try { return !!globalThis.MalusNPC?.engagedStatusOn?.(); } catch { return false; } };
export const engagedTokens = (td) => { try { return globalThis.MalusNPC?.engagedWith?.(td) ?? []; } catch { return []; } };
export const tokenOf = (actor, scene = playersScene()) => actor?.token ?? [...(scene?.tokens ?? [])].find((t) => t.actorId === actor?.id) ?? null;
// The token a roll is by. A sheet roll's card may name the token and no scene (seen in the Claude login, 2026-12-30, #170)
export const rollerToken = (test) => tokenDoc(test?.context?.speaker) ?? tokenOf(test?.actor);
export const playerName = (a) => String(rollerOf(a)).replace(/\s*\(player\)\s*$/i, "");
export async function setFlag(m, v) { try { if (m) await m.setFlag(MOD, "fight", v); } catch (e) { console.warn("Malus fight | flag", e); } }
export const tokenFacts = (scene, id) => { const t = id ? scene?.tokens?.get?.(id) : null; return { tokenId: t ? id : null, hidden: !!t?.hidden }; };
export const targetTokenId = (hid) => { try { return G().messages.get(hid)?.system?.opposedHandler?.target?.id ?? null; } catch { return null; } };
export const CHANNEL = "module.malus-narrator";

// ---------------------------------------------------------------- wiring
export const F = { lines: [], forced: [], gather: null };
