// Fights by code (fight.js), a part: What follows a blow for those near it (#178 Build 2): Corrosive Blood, a Bone Smasher's kill, a Grudgebuster's second blast, a carcass, a loud shot.
// fight.js holds the map of the parts and passes on what other files import.
import { circle } from "./area-engine.js";
import * as O from "./area-ops.js";
import { blastRating } from "./blast-engine.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { harmWords } from "./magic-engine.js";
import { traitKind } from "./fight-area-engine.js";
import { areaBlow, xOf } from "./fight-area.js";
import { blastAt, centreOf, gridSize, scatterShot } from "./fight-blast.js";
import { spellHarm } from "./fight-harm.js";
import { G, engagedTokens, engineOn, fightOn, isDown, isOut, isPCActor, isTableGM, modeOf, recs, roundAndNext, tellDM, tokenOf, until, withSheets, wounds } from "./fight-table.js";
import { blastText, bloodLine, bounceText } from "./fight-words.js";

const done = new Set();          // "<attack message id>|<what>": what an attack does once, whatever it was aimed at
const once = (test, what) => { const k = `${test?.context?.messageId ?? test?.message?.id}|${what}`; if (done.has(k)) return false; done.add(k); return true; };
const named = (item, re) => re.test(String(item?.name ?? "").trim());
const ammoOf = (test) => { const id = test?.preData?.ammoId ?? test?.item?.system?.currentAmmo?.value; return (id ? test?.actor?.items?.get?.(id) : null) ?? test?.item?.system?.ammo ?? test?.item?.ammo ?? null; };
// everyone living within some yards of a point does the ops of a row -> the words, one each, and the hidden for the DM alone
async function around(scene, at, yards, x, { skip = [], z = 0, who = "living", head }) {
  if (!O.measured(scene)) return [`${head} (this map has no yards: say who that is, and call their Tests by the book).`];
  const { tokens, hidden } = O.takenIn(scene, circle(at, yards, z), x.from, { who }), out = [];
  for (const t of tokens.filter((t) => !skip.includes(t.id))) out.push(`${t.name}: ${(await O.runOps(x.row.cast, "cast", t, x)).join(", ")}`);
  if (!out.length && !hidden.length) return [];
  return [`${head}: ${out.length ? `${out.join("; ")}.` : "nobody anyone sees."}${hidden.length ? ` Hidden there, left to you: ${hidden.join(", ")}.` : ""}`];
}

// After an attack landed or was beaten (settle), or a shot failed (onFailedShot; failed: true, landed: where a missed throw
// came down). -> what the line says of it, one a sentence
export async function afterHit({ A, f, scene, def = null, won = false, struck = null, failed = false, landed = null, mode = null }) {
  const out = [], item = A?.item, by = scene?.tokens?.get?.(A?.context?.speaker?.token) ?? null;
  if (!item || !scene) return out;
  mode ??= modeOf(scene);
  try {
    const point = landed ?? (struck ? centreOf(struck) : null), hit = A.result?.outcome === "success";
    if (named(item, /^bone smasher\b/i) && won && struck && slain(f, def)) {
      out.push(...await around(scene, centreOf(struck), 10, xOf(by, item, { key: "bone smasher", mode }), { skip: [struck.id, by?.id], z: O.heightOf(struck), head: "The hammer rings as it kills, and everyone living within 10 yards tests against it" }));
    }
    if (named(item, /^grudgebuster\b/i) && point && once(A, "bounce")) out.push(...await bounce({ A, scene, item, point, struck }));
    const ammo = ammoOf(A);
    if (by && named(ammo, /^large bullet and powder\b/i) && once(A, "loud")) {
      out.push(...await around(scene, centreOf(by), 2, xOf(by, ammo, { key: "large bullet and powder", mode }), { z: O.heightOf(by), head: "So big a charge deafens those within 2 yards of it" }));
    }
    if (named(ammo, /^animal carcass\b/i) && once(A, "carcass")) {
      if (hit && !failed && struck) out.push(...await around(scene, centreOf(struck), 20, xOf(by, ammo, { key: "animal carcass", mode, at: centreOf(struck) }), { head: "The carcass bursts, and everyone living within 20 yards tests against its filth" }));
      else out.push("The carcass comes down somewhere else, where you say: everyone within 20 yards of it takes a Very Easy (+60) Endurance Test, or has a Festering Wound.");
    }
  } catch (e) { console.warn("Malus fight | what follows a blow", e); out.push(`What ${item.name} does besides could not be worked out (${String(e?.message ?? e).slice(0, 80)}): do it by its text.`); }
  return out;
}
// killed by this blow: a Critical Wound that is Death, or a foe at 0 Wounds (this table counts it out of the fight)
const slain = (f, def) => (f?.crits ?? []).some((c) => c.death && c.on === f.defender) || !!def?.hasCondition?.("dead") || (!isPCActor(def) && Number(f?.hit?.before) > 0 && wounds(def) <= 0);
// The Grudgebuster goes off, bounds on as a missed throw would, and goes off again: its Damage with Blast 3 (the Dwarfs
// book). A 9 or a 10 on the scatter die, somebody's feet: no second one
async function bounce({ A, scene, item, point, struck }) {
  const s = gridSize(scene), set = A.preData?.options?.malusScatter;
  const from = { id: struck?.id ?? null, name: struck?.name ?? "where it landed", parent: scene, x: point.x - s / 2, y: point.y - s / 2, width: 1, height: 1 };
  const roll = Array.isArray(set) && set.length >= 4 ? Object.create(A, { preData: { value: { ...A.preData, options: { ...A.preData.options, malusScatter: set.slice(2) } } } }) : A;
  const sc = await scatterShot(roll, from, A.context?.speaker?.token ?? null, { scene, bounce: true });
  if (sc.error || sc.feet) return [bounceText(sc)];
  const blast = await blastAt(scene, sc.at, { test: A, item, rating: Math.min(3, blastRating(item) || 3), scattered: true, where: "where it bounded to" });
  return [bounceText(sc), blastText(blast)];
}

// ---------------------------------------------------------------- Corrosive Blood (Core p. 339)
// Whatever wounds such a creature, its blood sprays everyone Engaged with it: 1d10 each, less Toughness Bonus and armour.
// Once a blow, after the blow's own line: its Critical Wound costs it Wounds a moment later, and that is the same blow
const SETTLE_MS = 700;
const seen = new Map();          // actor uuid -> its Wounds as last seen, for a change that does not say how much
const due = new Map();           // actor uuid -> the timer of its splash
const spraying = new Set();      // actor uuids hurt by blood at this moment: that sets off no more
const corrosive = (a) => (a?.itemTypes?.trait ?? []).some((t) => !t.system?.disabled && traitKind(t) === "blood");
export function primeBlood(scene = G().scenes?.active) { for (const t of scene?.tokens ?? []) if (corrosive(t.actor)) seen.set(t.actor.uuid, wounds(t.actor)); }
export function onWounds(actor, changes, options = {}) {
  if (changes?.system?.status?.wounds?.value === undefined || !corrosive(actor)) return;
  const was = seen.get(actor.uuid) ?? Number(actor.system.status.wounds.max ?? 0), now = wounds(actor);
  seen.set(actor.uuid, now);
  if (!isTableGM() || !engineOn() || spraying.has(actor.uuid)) return;
  const lost = Number.isFinite(Number(options.deltaWounds)) ? -Number(options.deltaWounds) : was - now;
  if (!(lost > 0) || due.has(actor.uuid)) return;
  due.set(actor.uuid, setTimeout(() => splash(actor).catch((e) => console.error("Malus fight | Corrosive Blood", e)), SETTLE_MS));
}
// who was Engaged with it as it was struck: the record still knows when the blow brought it down
function besideIt(td) {
  if (!isDown(td)) return engagedTokens(td);
  const N = globalThis.MalusNPC, c = fightOn(td.parent);
  if (!c || !N?.rules?.engagedWith) return [];
  const by = [...(td.parent?.tokens ?? [])].filter((o) => o.id !== td.id && o.actor && !N.isGone(o) && !isDown(o) && N.inReach(td, o));
  const ids = N.rules.engagedWith(N.engagedRecord(c), td.id, c.round || 1, by.map((o) => o.id));
  return by.filter((o) => ids.includes(o.id));
}
async function splash(actor) {
  const td = tokenOf(actor);
  await until(() => ![...recs.values()].some((r) => r.settling), 20000);
  clearTimeout(due.get(actor.uuid));
  due.delete(actor.uuid);
  if (!td || isOut(td)) return;
  const hit = besideIt(td).filter((t) => !isOut(t));
  if (!hit.length) return;
  const scene = td.parent, parts = [], name = (actor.itemTypes.trait ?? []).find((t) => traitKind(t) === "blood")?.name ?? "Corrosive Blood";
  areaBlow({ kind: "blood", scene, from: td.id, targets: hit.map((t) => t.id), item: name });
  for (const t of hit) {
    const amount = await O.dice("1d10", `${td.name}'s ${name}: Damage`, t.name);
    spraying.add(t.actor.uuid);
    try { parts.push(`${t.name}: ${harmWords(t.name, await spellHarm(t, amount, { scene })).join(", ")}.`); }
    finally { seen.set(t.actor.uuid, wounds(t.actor)); spraying.delete(t.actor.uuid); }
  }
  const f = roundAndNext(scene, null);
  await tellDM(modeOf(scene), withSheets(bloodLine({ who: td.name, name, parts, round: f.round }), f));
}
// the trait's own chat card asks the table to roll what code has just done
export const isBloodCard = (content) => /^\s*<b>Corrosive Blood<\/b>/i.test(String(content ?? ""));
export const bloodByCode = (scene) => isTableGM() && engineOn() && !!fightOn(scene);
