// Fights by code (fight.js), a part: Every client: the guard on Apply Damage, and a player's Defend and Hit choices.
// fight.js holds the map of the parts and passes on what other files import.
import { fireWords } from "./blast-engine.js";   // scatter #120, Blast #121
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { pcOf, claimUserOf, isPlayCopy } from "./party.js";
import { defencesTo, isSpewed } from "./fight-area.js";   // a Breath is dodged, never parried (#178)
import { defenceOptions, rollDefence } from "./fight-attack.js";
import { holdSay } from "./fight-luck.js";
import { closeShot } from "./fight-odds.js";
import { longerWait, defencesAgainst } from "./fight-rules.js";
import { settle } from "./fight-settle.js";
import { driverDefence } from "./fight-vehicle.js";
import { G, MOD, YOUNG_MS, engineRunning, isAttack, applying, isPCActor, CHANNEL, isTableGM, recs, nameOf, isRanged, ensureOppose } from "./fight-table.js";

// ---------------------------------------------------------------- the guard (every client)
// Find the result message an applyDamage call is for (each one embeds both tests' data).
function resultFor(ot) {
  const aid = ot?.data?.attackerTestData?.context?.messageId ?? ot?.attackerTest?.context?.messageId;
  const did = ot?.data?.defenderTestData?.context?.messageId ?? ot?.defenderTest?.context?.messageId;
  const dtok = ot?.defenderTest?.context?.speaker?.token;
  const list = G().messages.contents ?? [...G().messages];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (m.type !== "opposed") continue;
    const d = m.system?.opposedTestData;
    if (d?.attackerTestData?.context?.messageId !== aid) continue;
    if (did ? d?.defenderTestData?.context?.messageId === did : d?.defenderTestData?.context?.speaker?.token === dtok) return m;
  }
  return null;
}
export function guard(args) {
  try {
    const ot = args?.opposedTest;
    if (!ot || !engineRunning() || !isAttack(ot.attackerTest)) return;
    const m = resultFor(ot);
    const hid = m?.system?.handlerId;
    if (!hid || applying.has(hid)) return;
    const flag = G().messages.get(hid)?.getFlag?.(MOD, "fight");
    const young = Date.now() - Number(m.timestamp ?? 0) < YOUNG_MS;
    // the card shows what the abort says in place of its damage line: keep what was applied on it
    if (flag?.state || young) args.abort = `${flag?.html ? `${flag.html}<br>` : ""}Applied once, by the DM Helper (fights by code): nothing more to apply.`;
  } catch (e) { console.warn("Malus fight | guard", e); }
}

// ---------------------------------------------------------------- a player's Defend and Hit choices (every client)
const offers = new Map();     // handler id -> { kind: "defend" | "hit", ... } for a PC played on this client
function mine(actor) {
  const g = G();
  if (!actor || g.user.name === "Claude" || !isPCActor(actor)) return false;
  if (isPlayCopy(actor)) return claimUserOf(actor)?.id === g.user.id;   // the tutorial: the claim says whose (#101)
  if (!g.user.isGM) return actor.isOwner;
  const base = actor.getFlag?.("world", "tutorialCopy") ? g.actors.get(actor.getFlag("world", "tutorialOf")) : actor;
  if (pcOf(g.user) && base?.id === pcOf(g.user).id) return true;
  return !!base && !base.hasPlayerOwner;   // a PC whose player has no login yet: the GM window rolls it, on their word
}
function changed() { try { globalThis.Hooks.callAll("malusFightOffers"); } catch {} }
export function offer(o) {
  if (o.done) { if (offers.delete(o.done)) changed(); }
  try { G().socket.emit(CHANNEL, { fight: o }); } catch {}
  onOffer(o);   // the table GM's own window may play a PC too
}
export function onOffer(o) {
  if (o.done) { if (offers.delete(o.done)) changed(); return; }
  if (!o.hit) return;
  const a = globalThis.fromUuidSync?.(o.hit.actorUuid);
  if (!mine(a)) return;
  offers.set(o.hit.handlerId, { kind: "hit", ...o.hit, actor: a });
  changed();
  try { globalThis.Hooks.callAll("malusHitHeld", { ...o.hit, actor: a }); } catch {}   // the options note (options.js, #99)
  // a later offer of the same hit (a reroll, "Give me a moment") brings its own deadline: only this one's is cleared here
  setTimeout(() => { const x = offers.get(o.hit.handlerId); if (x?.kind === "hit" && x.until === o.hit.until) { offers.delete(o.hit.handlerId); changed(); } }, Math.max(0, o.hit.until - Date.now()) + 500);
}
export function choose(handlerId, choice) {
  if (choice !== "moment") { offers.delete(handlerId); changed(); }
  if (recs.get(handlerId)?.hitOffer) onChoice({ handlerId, choice });
  else G().socket.emit(CHANNEL, { fightChoice: { handlerId, choice } });
}
export function onChoice({ handlerId, choice }) {
  // the window that holds the hit answers, though another one has become the table since (#135)
  const r = recs.get(handlerId);
  if (!r || r.applied || !(r.hitOffer || isTableGM())) return;
  if (choice === "moment") {                 // "Give me a moment": 2 minutes from the click, once; the hit still lands by itself
    if (!r.hitOffer || r.settling || longerWait(r) === null) return;
    clearTimeout(r.timer);
    r.timer = setTimeout(() => settle(handlerId).catch((e) => console.error("Malus fight | settle", e)), r.until - Date.now());
    offer({ hit: { ...r.hitOffer, until: r.until, extended: true } });
    const def = globalThis.fromUuidSync?.(r.hitOffer.actorUuid);
    if (def) holdSay(r, def, true, r.hitOffer.vehicle);
    return;
  }
  if (choice === "deflect") r.deflect = true;
  r.take = true;
  settle(handlerId).catch((e) => console.error("Malus fight | settle", e));
}
export function seeHandler(m) {
  const h = m?.system?.opposedHandler;
  const d = m?.system?.opposedData ?? {};
  if (!h || d.resultMessageId || d.defenderMessageId || d.unopposed) { if (offers.delete(m.id)) changed(); return; }
  const A = h.attackerTest, t = h.target;
  if (!isAttack(A) || !t?.actor) return;
  const drive = driverDefence(A, t);   // a blow at a moving vehicle is its driver's to oppose (#129)
  const actor = drive?.token.actor ?? t.actor;
  if (!mine(actor)) return;
  const ranged = isRanged(A.item);
  const close = closeShot(A.item, A.context?.speaker?.token ?? null, t);
  if (!drive && !defencesTo(A, defenceOptions(t.actor), { ranged, close }).length || t.actor.hasCondition?.("surprised") || t.actor.hasCondition?.("unconscious")) return;   // the engine resolves it unopposed
  if (offers.has(m.id)) return;
  offers.set(m.id, { kind: "defend", handlerId: m.id, actor, ranged, close, ...(drive ? { opts: [drive.opt], vehicle: t.name } : isSpewed(A) ? { opts: defencesTo(A, defenceOptions(actor)) } : {}), from: A.context?.speaker?.alias ?? nameOf(A.actor), weapon: A.item?.name ?? "" });
  try { globalThis.ui?.notifications?.info(`${A.context?.speaker?.alias ?? nameOf(A.actor)} attacks ${t.name}: choose your defence in the Talk to the DM panel, or roll it from your sheet.`); } catch {}
  changed();
}

// The buttons for the PC played on this client: [{label, title, run}] (panel.js draws them with its own).
export function fightOffers() {
  const out = [];
  for (const o of offers.values()) {
    if (o.kind === "defend") {
      const opts = o.opts ?? defencesAgainst(defenceOptions(o.actor), { ranged: o.ranged, close: o.close });
      for (const x of opts) out.push({
        label: `Defend with ${x.name}${x.target ? ` (${x.target})` : ""}`,
        title: `${o.from} attacks ${o.vehicle ? `the ${o.vehicle} you steer` : "you"}${o.weapon ? ` with ${o.weapon}` : ""}. Your choice and your roll (from your sheet counts the same).`,
        run: () => { offers.delete(o.handlerId); changed(); return rollDefence(o.actor, x, o.handlerId); },
      });
      out.push({ label: "Don't defend", title: "Take the attack without an opposed roll.",
        run: async () => { offers.delete(o.handlerId); changed(); await ensureOppose(o.actor, o.handlerId); return G().messages.get(o.handlerId)?.system?.opposedHandler?.resolveUnopposed(); } });
    } else if (o.kind === "hit") {
      const s = Math.max(0, Math.round((o.until - Date.now()) / 1000));
      out.push({ label: `${o.vehicle ? `Hit on the ${o.vehicle}` : `Hit${o.crit ? " (a Critical)" : ""}, ${o.loc}`}: take it now`, title: `${fireWords(o) || `${o.damage} damage before armour and Toughness`}. It lands by itself in ${s} s. What you could spend first is in your private note in chat.`,
        run: () => choose(o.handlerId, "take") });
      if (!o.extended) out.push({ label: "Give me a moment", title: `The hit waits 2 minutes from now instead of ${s} s, once. It still lands by itself.`,
        run: () => choose(o.handlerId, "moment") });
      if (o.canDeflect) out.push({ label: "Deflect it: your armour there loses 1 AP", title: "Critical Deflection (Core p. 299): the armour on that location takes 1 damage and you take no Critical Wound from this hit.",
        run: () => choose(o.handlerId, "deflect") });
    }
  }
  return out;
}
