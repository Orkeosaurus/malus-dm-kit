// Fights by code (fight.js), a part: An attack at more than one (#178 Build 2): Breath, Vomit, Howl and Spread: what they cost, who they take in, one line for the lot.
// fight.js holds the map of the parts and passes on what other files import.
import * as A from "./area-engine.js";
import * as E from "./fight-area-engine.js";
import * as O from "./area-ops.js";
import { rowAt } from "./area-rules.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { absent, gridSize, perYard, centreOf, standsAt, reachable, wallAt } from "./fight-blast.js";
import { itemFacts } from "./fight-settle.js";
import { smokeStands } from "./fight-smoke.js";
import { limitWords } from "./limits-engine.js";   // what the book's -30 and +60 took off the roll (#156)
import { defencesAgainst } from "./fight-rules.js";
import { G, RUN, advOf, combatantOf, config, engineRunning, fightOn, isPCActor, isTableGM, localized, modeOf, nameOf, roundAndNext, setFlag, spentAction, takeTurn,
  targetFor, tellDM, tokenOf, withSheets, MOD } from "./fight-table.js";
import { areaLine, areaPart, howlLine, refusedLine } from "./fight-words.js";

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const charOf = (a, k) => a?.system?.characteristics?.[k] ?? {};
const facts = (a) => ({ sb: num(charOf(a, "s").bonus), tb: num(charOf(a, "t").bonus), i: num(charOf(a, "i").value) });
// a token as the finder reads one (area-engine.js), where it stands by its saved place (#196)
const plain = (td) => ({ id: td.id, name: td.name, ...standsAt(td), size: gridSize(td.parent), elevation: O.heightOf(td), hidden: !!td.hidden });
const traits = (a) => (a?.itemTypes?.trait ?? []).filter((t) => !t.system?.disabled);

// ---------------------------------------------------------------- the mark on the attack's own test
// {kind: "breath" | "vomit" | "spread" | "whirlwind", name, type, own, word, first: the id of the one it is aimed at,
//  ids: everyone it takes in, spent, r, band, rating}: it goes with the roll, so every window and every reroll reads the same
export const areaOf = (test) => test?.preData?.options?.malusArea ?? null;
// only a Dodge avoids it, and it is no blow in melee
export const isSpewed = (test) => E.isSpew(areaOf(test)?.kind);
// the system keeps the setup's context on the test; where it did not, the mark goes on here
export const markArea = (test, mark) => { if (mark && test?.preData && !areaOf(test)) (test.preData.options ??= {}).malusArea = mark; };
const together = (mark) => !!mark && (E.isSpew(mark.kind) || (mark.kind === "spread" && mark.ids.length > 1));
// the defences that may meet this attack, of those an actor has
export const defencesTo = (test, options, how) => (isSpewed(test) ? options.filter((o) => o.kind === "dodge") : defencesAgainst(options, how));

// Was it made beside the attacker's own Action: paid for in Advantage or the Move, or one a spell gave it (npcAttack)? An Oops! that
// costs the Action, or -10 on it, is not for this one (#199)
export const besideAction = (test) => !!(test?.options?.malusBeside ?? test?.preData?.options?.malusBeside);

// ---------------------------------------------------------------- what it costs
const ordinary = (a) => (a?.itemTypes?.weapon ?? []).some((w) => w.system?.isEquipped) || traits(a).some(E.isWeaponTrait);
// the attack a creature makes when the DM names none: a weapon in hand, its Weapon trait, then a trait that costs nothing
export function firstChoice(items) {
  const free = (i) => i.type === "trait" && !E.isPaidBlow(i) && !E.traitKind(i);
  return E.mainHand(items) ?? items.find((i) => i.type === "weapon" && i.system?.isEquipped)
    ?? items.find(E.isWeaponTrait) ?? items.find(free) ?? items.find((i) => i.type === "trait" && !E.traitKind(i)) ?? items.find((i) => i.type === "trait") ?? items[0] ?? null;
}
// -> {need, spend, what} in Advantage: a Free Attack beside its Action | null: an ordinary attack. A Bite, Tail or Tongue
// is paid for in a fight only, and never the first blow of a Round by a creature that has no other: that is its Action
export function costOf({ at, item, scene, free = false, extra = false }) {
  const kind = E.traitKind(item), have = advOf(at.actor);
  if (E.isSpew(kind)) return { ...E.priceOf(kind, have), what: kind === "breath" ? "its Breath" : "its Vomit" };
  if (!E.isPaidBlow(item) || free || extra) return null;
  const c = fightOn(scene);
  if (!c || !combatantOf(at) || (!ordinary(at.actor) && !spentAction(c, at.id))) return null;
  return { ...E.priceOf("blow", have), what: `its ${item.name}` };
}
export const tooShort = (at, cost) => (cost && advOf(at.actor) < cost.need ? E.shortWords({ who: at.name, what: cost.what, need: cost.need, have: advOf(at.actor) }) : null);
// does the line name an attack that is paid for, one this creature has? (it is no second Action: fight-chain.js)
export function paysItsWay(a, actor) {
  const words = String(a?.weapon ?? "").trim(), kind = E.askedKind(words);
  if (!words) return false;
  if (["breath", "vomit", "howl"].includes(kind)) return traits(actor).some((t) => E.traitKind(t) === kind);
  const w = words.toLowerCase();
  return traits(actor).some((t) => E.isPaidBlow(t) && String(t.name).toLowerCase().startsWith(w));
}
// the trait the DM's words mean: "breathes fire" is its Breath
export const traitAsked = (a, actor) => { const k = E.askedKind(a?.weapon); return k ? traits(actor).find((t) => E.traitKind(t) === k) ?? null : null; };

// ---------------------------------------------------------------- who it takes in
// a wall between two points that stops sight, when this window has that map drawn
export function sightBlocked(scene, a, b) {
  try {
    const backend = globalThis.CONFIG?.Canvas?.polygonBackends?.sight;
    if (!backend?.testCollision || globalThis.canvas?.scene?.id !== scene?.id) return false;
    return !!backend.testCollision(a, b, { type: "sight", mode: "any" });
  } catch { return false; }
}
const breathOf = (a, said = "") => { const t = traits(a).find((x) => E.traitKind(x) === "breath"); return t ? E.breathType({ flag: t.flags?.wfrp4e?.breath, name: t.name, said }) : null; };
// A Breath or a Vomit at one: may it, and who is in it. said: the DM's words, for a type its sheet leaves open; c: the
// Bonuses, when they are not the creature's own (a spell's). -> {why} | {mark, tokens, aside}
export function planSpew({ item, at, tt, scene, said = "", spent = 0, kind = E.traitKind(item), type = null, c = facts(at.actor), line = "" }) {
  const scaled = O.measured(scene), per = perYard(scene), reach = E.reachOf(kind, c), from = plain(at), target = plain(tt);
  const flag = item?.flags?.wfrp4e?.breath, brim = E.isBrimstone(item);
  const t = kind !== "breath" ? { type: null } : type ? { type } : E.breathType({ flag, name: item.name, said });
  if (t.ask) return { why: E.askType(at.name, line) };
  const same = (a) => { const b = breathOf(a); return !!b?.type && b.type === t.type; };   // no creature is hurt by a Breath of its own kind
  if (kind === "breath" && t.type && same(tt.actor)) return { why: `${tt.name} breathes ${t.type} too, and a Breath of its own kind does it no harm.` };
  if (scaled) {
    const off = E.nearestYards(from, target, per);
    if (off > reach.range + A.SLACK) return { why: `${tt.name} is ${Math.round(off)} yards away, and its ${kind === "breath" ? "Breath" : "Vomit"} reaches ${reach.range}. Nothing was rolled: bring it closer first, or name somebody nearer.` };
    if (sightBlocked(scene, centreOf(at), centreOf(tt))) return { why: `${at.name} does not see ${tt.name} from there (a wall is in the way). Nothing was rolled.` };
  }
  const found = scaled ? E.spewed({ from, target, r: reach.r, between: kind === "breath" && !brim, tokens: reachable(scene), pxPerYard: per, square: num(scene.grid?.distance, 2), blocked: (a, b) => !!wallAt(scene, a, b) })
    : { hit: [tt.id], sheltered: [], hidden: [] };
  const all = found.hit.map((id) => scene.tokens.get(id)).filter((x) => x?.actor && (x.id === tt.id || x.actor.type !== "vehicle"));
  const spared = kind === "breath" && t.type ? all.filter((x) => same(x.actor)) : [];
  const out = all.filter((x) => x.id !== tt.id && !spared.includes(x) && absent(x));   // a PC whose player is away takes no part, and nobody would dodge for them (#203)
  const tokens = all.filter((x) => !spared.includes(x) && !out.includes(x));
  const mark = { kind, name: item.name, type: t.type ?? null, own: !!t.own, word: t.type ?? (t.own && flag ? String(flag) : null), first: tt.id, ids: tokens.map((x) => x.id), away: out.map((x) => x.name), spent, r: reach.r };
  return { mark, tokens, aside: { spared: spared.map((x) => x.name), sheltered: found.sheltered, hidden: found.hidden, type: t.type } };
}
// A spell that is a Breath attack (magic.js), at one: the same. b: breathOfSpell's
export function planBreath(at, tt, b) {
  const p = planSpew({ item: { name: b.name }, at, tt, scene: at.parent, kind: "breath", type: b.type });
  if (p.mark) Object.assign(p.mark, { spell: b.spell, acid: b.acid, wound: !!b.wound });
  return p;
}
// the trait it is rolled as: made for this one roll, on nobody's sheet
export const breathItem = (actor, b) => new globalThis.Item.implementation({ name: b.name, type: "trait", img: "icons/svg/fire.svg", flags: { wfrp4e: { breath: b.type } },
  system: { rollable: { value: true, damage: true, skill: "", rollCharacteristic: "bs", bonusCharacteristic: "", dice: "", defaultDifficulty: "challenging", SL: true, attackType: "melee" },
    specification: { value: String(b.damage) }, qualities: { value: [{ name: "magical", value: null }] }, flaws: { value: [] } } }, { parent: actor });
// A Breath or a Vomit set up in this window: it is no blow in melee, so nothing the system adds to one (against the
// Prone, the Surprised, for a horse) may come into its roll. The trait says "melee" on every sheet: not while it is set up
export async function setupSpew(actor, item, ctx) {
  const roll = item.system.rollable, was = roll.attackType;
  roll.attackType = "";
  try { return await actor.setupTrait(item, globalThis.MalusPsych?.withFear?.(actor, ctx) ?? ctx); }
  finally { roll.attackType = was; }
}
// A Critical Casting's Critical Wound goes with it: on each one it wounds
export const woundsBesides = (test) => !!areaOf(test)?.wound;
// the yards between shooter and target as the system measures them for its range bands
function shotYards(scene, a, b) {
  const p = centreOf(a), q = centreOf(b);
  try { if (globalThis.canvas?.scene?.id === scene?.id) { const d = globalThis.canvas.grid.measurePath([p, q]).distance; if (Number.isFinite(d)) return d; } } catch {}
  return A.yardsApart(p, q, perYard(scene));
}
// A Spread weapon's shot at one: who else its shot takes in. by: the shooter's token. -> {mark, tokens} | null (no Spread)
export function planSpread(item, by, tt) {
  const rating = E.spreadRating(item), scene = tt?.parent;
  if (!rating || !by || !tt?.actor || !O.measured(scene)) return null;
  const band = E.bandOf(item.range?.bands ?? item.system?.range?.bands, shotYards(scene, by, tt)), from = centreOf(by);
  const player = isPCActor(by.actor) && !G().user?.isGM;           // in a player's window: only who they can see
  const sees = (t) => !t.hidden && t.actor.type !== "vehicle" && !sightBlocked(scene, from, centreOf(t)) && !(player && t.object && t.object.isVisible === false);
  const others = reachable(scene).filter((x) => x.id !== by.id && x.id !== tt.id && sees(scene.tokens.get(x.id)) && !absent(scene.tokens.get(x.id)));
  const ids = [tt.id, ...E.nextTargets({ first: plain(tt), tokens: others, rating, band, pxPerYard: perYard(scene) })];
  return { mark: { kind: "spread", name: item.name, first: tt.id, ids, band, rating }, tokens: ids.map((id) => scene.tokens.get(id)) };
}
// One roll at several is set up at the one it is aimed at alone: what lies on the others (Prone, Blinded) would shift that
// one roll against everybody. They come in here, before it is made. In every window (fight-odds.js afterSetup)
export function aimAtAll(test) {
  try {
    const list = test?.context?.targets, first = list?.[0];
    let mark = areaOf(test);
    if (!first || !mark) return;
    const scene = G().scenes?.get?.(first.scene) ?? G().scenes?.active;
    if (mark.kind === "spread" && first.token !== mark.first) {    // the player aimed at another while the roll's window was open
      const plan = planSpread(test.item, scene?.tokens?.get?.(test.context.speaker?.token) ?? null, scene?.tokens?.get?.(first.token));
      mark = plan?.mark ?? null;
      test.preData.options.malusArea = mark;
    }
    if (!together(mark)) return;
    test.context.targets = mark.ids.map((id) => list.find((x) => x.token === id) ?? speaker(scene?.tokens?.get?.(id))).filter(Boolean);
  } catch (e) { console.warn("Malus fight | the others it takes in", e); }
}
const speaker = (td) => td?.actor?.speakerData?.(td) ?? null;
// panel.js, around every weapon roll set up in a window: a Spread weapon's shot goes at everyone its shot takes in, and
// their names are on the roll's window before the player rolls. -> the context, changed or not
export function spreadContext(actor, item, context = {}) {
  try {
    if (!engineRunning() || context.malusArea || context.skipTargets || context.whirlwind || !E.spreadRating(item) || actor?.isOpposing) return context;
    const first = (context.targets ?? [...(G().user?.targets ?? [])])[0], tt = first?.document ?? first;
    const plan = tt?.actor ? planSpread(item, tokenOf(actor, tt.parent), tt) : null;
    if (!plan) return context;
    const also = plan.tokens.slice(1).map((t) => t.name);
    if (also.length && !G().user?.isGM) { try { globalThis.ui?.notifications?.info(`${item.name}: the shot spreads to ${A.listNames(also)} too.`); } catch {} }
    return { ...context, targets: [targetFor(tt)], malusArea: plan.mark, ...(also.length ? { appendTitle: `${context.appendTitle ?? ""} (also at ${A.listNames(also)})` } : {}) };
  } catch (e) { console.warn("Malus fight | Spread", e); return context; }
}
// Spread's Damage by range (Up in Arms p. 89): WFRP4e 10.1.2 has it, but compares the band's key ("pb") with its words
// ("Point Blank"), so it never comes: the words go in before the roll. Once a test; every window (afterSetup).
export function spreadWords(test) {
  try {
    const o = test?.preData?.options;
    if (!o || !E.spreadRating(test.item)) return;
    const band = areaOf(test)?.band ?? o.rangeBand;
    if (band === "pb") o.rangeBand = localized("Point Blank", "Point Blank");
    else if (band === "extreme") o.rangeBand = localized("Extreme", "Extreme");
  } catch (e) { console.warn("Malus fight | Spread's Damage", e); }
}

// ---------------------------------------------------------------- its harm
// the options a Breath's hit is applied with: the type's rules are done here, so the item's own scripts for it stay out
// (one of them opens a question box in this window); a kind this file does not know keeps them
export function spewHarm(test) {
  const mark = areaOf(test);
  if (mark?.kind !== "breath" || mark.own) return {};
  const T = config().DAMAGE_TYPE ?? {};
  return { sourceItem: O.quiet(test.item, ["applyDamage", "preApplyDamage"]), ...(E.pastArmour(mark.type) && T.IGNORE_AP !== undefined ? { damageType: T.IGNORE_AP } : {}) };
}
// Acid on what they wear and carry: 1 damage each to the weapons in hand and the armour worn (Core pp. 338, 343)
export async function corrode(actor) {
  const on = (i) => i.isEquipped ?? i.system?.isEquipped ?? i.system?.equipped?.value, out = [];
  for (const i of [...(actor?.itemTypes?.weapon ?? []), ...(actor?.itemTypes?.armour ?? actor?.itemTags?.armour ?? [])].filter(on)) {
    if (!i.system?.damageItem) continue;
    try { await i.system.damageItem(1, ...(i.type === "weapon" && i.system.properties?.qualities?.shield ? ["shield"] : [])); out.push(i.name); }
    catch (e) { console.warn("Malus fight | acid on", i.name, e); }
  }
  return out.length ? `The acid does 1 damage to ${A.listNames(out)}.` : "";
}
// What a hit by one does besides its Damage -> the line's words. hit: {wounds, ward}
export async function hitBesides(test, actor, hit) {
  const mark = areaOf(test);
  if (mark?.kind === "spread" && !together(mark)) return spreadSaid(mark);      // (at several, the line of the lot says it once)
  if (!E.isSpew(mark?.kind) || !hit || hit.ward || hit.unknown || hit.none || actor?.type === "vehicle") return "";
  try {
    if (mark.kind === "vomit") return ["Stunned by it.", await corrode(actor)].filter(Boolean).join(" ");   // (the Condition is its own script's)
    const does = mark.own ? null : E.typeEffect(mark.type, hit.wounds), out = [];
    if (does?.cond) { await actor.addCondition(does.cond, does.n); out.push(`${O.condName(does.cond)}${does.n > 1 ? ` x${does.n}` : ""} from it.`); }
    if (does?.gear || mark.acid) out.push(await corrode(actor));
    if (mark.spell === "stream of corruption") out.push(...await rot(test, actor, hit));
    return out.filter(Boolean).join(" ");
  } catch (e) { console.warn("Malus fight | what it does besides", e); return `What ${mark.name} does besides its Damage could not be applied (${String(e?.message ?? e).slice(0, 80)}): apply it by the book.`; }
}
// Stream of Corruption: whoever loses more Wounds than their Toughness Bonus tests against Blood Rot
async function rot(test, actor, hit) {
  if (!(num(hit.wounds) > num(charOf(actor, "t").bonus))) return [];
  const tok = tokenOf(actor), by = G().scenes.get(test.context?.speaker?.scene)?.tokens?.get(test.context?.speaker?.token);
  if (!tok) return [];
  const words = await O.runOps(rowAt("blood rot").cast, "cast", tok, xOf(by, test.item, { key: "blood rot", spell: "Stream of Corruption", mode: O.api.modeOf?.(tok.parent) }));
  return words.length ? [`${words.join(", ")}.`] : [];
}
// what an op needs to know of where it comes from (area-ops.js)
export function xOf(by, item, { key, spell = item?.name, test = null, at = null, mode = null, loc = "body", c = {} } = {}) {
  const f = facts(by?.actor);
  return { row: rowAt(key), key, c: { spell, caster: by?.name ?? nameOf(by?.actor), sl: 0, damage: 0, ...f, ...c }, from: { id: by?.id ?? null, side: O.sideOf(by) }, at: at ?? (by ? centreOf(by) : null), test, item: item ?? null, loc, mode };
}

// ---------------------------------------------------------------- one line for the lot
const groups = new Map();       // the attack message's id -> {id, ids, parts: token id -> its words, ...}
const asides = new Map();       // the attacker's token id -> what only the DM may read of the attack being rolled (who is hidden in it)
const blown = new Set();        // the attacks told to the pictures already
export const setAside = (tokenId, aside) => asides.set(tokenId, aside);
const HANDLER_MS = 10000;       // an attack opens a card for each one it takes in: one with none after this is not waited for

// The attack goes out: once a blow, for whoever draws it (issue #178 Build 3). In the table's window.
export function areaBlow({ kind, scene, from = null, to = null, r = null, type = null, targets = [], item = "", weapon = null }) {
  try {
    globalThis.Hooks?.callAll?.("malusAreaBlow", { kind, sceneId: scene?.id ?? null, from, ...(to ? { to } : {}), ...(r ? { r } : {}), type, targets: [...targets], item: String(item ?? ""), ...(weapon ? { weapon: itemFacts(weapon) } : {}) });
  } catch (e) { console.warn("Malus fight | the area's hook", e); }
}
const keyOf = (test) => test?.context?.messageId ?? test?.message?.id ?? null;
// misfired: the gun's own shot is not heard, its misfire is (effects-sounds.js)
export function goesOut(test, scene, { misfired = false } = {}) {
  const mark = areaOf(test), id = keyOf(test);
  if (!mark || !id || blown.has(id) || mark.kind === "whirlwind") return;
  blown.add(id);
  const first = scene?.tokens?.get?.(mark.first);
  if (blown.has(test.context?.previousMessage)) return;     // rolled again: it went out the first time
  smokeRises(test, scene).catch((e) => console.warn("Malus fight | smoke", e));
  areaBlow({ kind: mark.kind, scene, from: test.context?.speaker?.token ?? null, to: first ? centreOf(first) : null, r: mark.kind === "spread" ? null : mark.r, type: mark.word ?? null, targets: mark.ids, item: mark.name, weapon: mark.kind === "spread" && !misfired ? test.item : null });
}
const handlersOf = (id) => [...(G().messages ?? [])].filter((m) => { try { const t = m.type === "handler" ? m.system?.opposedHandler?.attackerTest : null; return !!t && [keyOf(t), t.context?.previousMessage].includes(id); } catch { return false; } });
// A blow that is part of one (onHandler): its record says so, and the attack's own record is opened
export function joinArea(r, test, scene, tokenId) {
  const mark = areaOf(test), id = keyOf(test);
  if (!together(mark) || !id || !mark.ids.includes(tokenId)) return null;
  r.area = { id, tokenId, first: tokenId === mark.first };
  return openArea(id, test, scene, r.mode);
}
function openArea(id, test, scene, mode) {
  const had = groups.get(id);
  if (had) return had;
  const from = test.context?.speaker?.token ?? null, mark = areaOf(test);
  const g = { id, mark, mode, scene, from, attacker: test.context?.speaker?.alias ?? nameOf(test.actor), atk: rollOf(test), parts: new Map(), once: new Set(), done: false, held: false, aside: asides.get(from) ?? {} };
  asides.delete(from);
  groups.set(id, g);
  // another window was the table when the first of them settled: their words are on their own cards
  for (const m of handlersOf(id)) { const f = m.getFlag?.(MOD, "fight"); if (typeof f?.said === "string") g.parts.set(m.system.opposedHandler.target?.id, f.said); }
  g.timer = setTimeout(() => {
    const met = new Set(handlersOf(id).map((m) => m.system.opposedHandler.target?.id));
    for (const x of g.mark.ids) if (!met.has(x) && !g.parts.has(x)) g.parts.set(x, "");
    finish(g).catch((e) => console.error("Malus fight | an area's line", e));
  }, HANDLER_MS);
  return g;
}
const rollOf = (t) => ({ roll: t?.result?.roll, target: t?.result?.target, sl: num(t?.result?.SL), crit: !!t?.result?.critical, fumble: !!t?.result?.fumble, held: limitWords(t) });
const groupOf = (r) => (r?.area ? groups.get(r.area.id) ?? null : null);
// is this blow the one to do what an attack at several does only once (its Fumble, a second strike)?
export function onceForAll(r, what) {
  const g = groupOf(r);
  if (!g) return true;
  if (g.once.has(what)) return false;
  g.once.add(what);
  return true;
}
// The Advantage a blow at one of several moves: the attacker's goes by the one it was aimed at alone
export const areaMoves = (r, moves) => (r.area && !r.area.first ? moves.filter((m) => m.who !== "attacker") : moves);
// One of them settled. -> true when its words wait for the others' (the line of the lot tells them), false: tell it by itself
export async function toldTogether(r, f) {
  const g = groupOf(r);
  if (!g || g.done) return false;
  const said = areaPart(f);
  r.line = said;
  g.parts.set(r.area.tokenId, said);
  g.held ||= !!f.held && f.winner === "attacker" && !!f.hit;
  await setFlag(G().messages.get(r.id), { ...(G().messages.get(r.id)?.getFlag?.(MOD, "fight") ?? {}), said });
  await finish(g);
  return true;
}
// one of them came to nothing (it left the map, a Fate point, a failure told by itself)
export async function leftOut(r) {
  const g = groupOf(r);
  if (!g || g.done) return;
  g.parts.set(r.area.tokenId, g.parts.get(r.area.tokenId) ?? "");
  await finish(g);
}
async function finish(g) {
  if (g.done || g.mark.ids.some((id) => !g.parts.has(id))) return;
  g.done = true;
  clearTimeout(g.timer);
  const parts = g.mark.ids.map((id) => g.parts.get(id)).filter(Boolean);
  if (!parts.length) { if (RUN.on) RUN.n++; return; }     // (a run that waits for its line goes on)
  const me = g.scene?.tokens?.get?.(g.from) ?? null, first = g.scene?.tokens?.get?.(g.mark.first);
  const f = roundAndNext(g.scene, g.from);
  const line = areaLine({ head: E.spewHead({ kind: g.mark.kind, type: g.mark.type, attacker: g.attacker, target: first?.name ?? "its target", name: g.mark.name, spent: g.mark.spent }),
    count: g.mark.ids.length, atk: g.atk, parts, besides: [g.mark.kind === "spread" ? spreadSaid(g.mark) : "", E.besides({ ...g.aside, away: g.mark.away })].filter(Boolean).join(" "),
    advantage: Object.fromEntries([...(me?.actor ? [[g.attacker, advOf(me.actor)]] : []), ...struckWith(g)]), held: g.held, ...f });
  await tellDM(g.mode, withSheets(line, f));
}
// those it took in who have Advantage now (a Dodge won)
const struckWith = (g) => g.mark.ids.map((id) => g.scene?.tokens?.get?.(id)).filter((t) => t?.actor && advOf(t.actor) > 0).map((t) => [t.name, advOf(t.actor)]);
const spreadSaid = (m) => { const b = E.spreadBand(m.band, m.rating); return b ? `Its Spread ${b}.` : ""; };
// a token taken off the map is not waited for
export function tokenGone(td) {
  if (!isTableGM()) return;
  for (const g of groups.values()) if (!g.done && g.mark.ids.includes(td?.id) && !g.parts.has(td.id)) { g.parts.set(td.id, ""); finish(g).catch((e) => console.error("Malus fight | an area's line", e)); }
}
export const areasOpen = () => [...groups.values()].some((g) => !g.done);
// the lines still to come are not told any more: the table is cleared for another fight (fight-settle.js letAllGo, #204)
export function areasLetGo(mode) {
  for (const g of groups.values()) if (!g.done && g.mode === mode) { g.done = true; clearTimeout(g.timer); }
}

// ---------------------------------------------------------------- a Ghostly Howl: no roll to hit, no defence (Core p. 340)
export async function howl({ at, item, scene, mode, what }) {
  const refuse = (why) => tellDM(mode, refusedLine(what, why));
  const cost = { ...E.priceOf("howl", advOf(at.actor)), what: `its ${item.name}` };
  if (tooShort(at, cost)) return refuse(tooShort(at, cost));
  if (!O.measured(scene)) return refuse(`this map has no yards, so code cannot tell who hears it: name each one's harm by the book.`);
  await takeTurn(scene, at.id);
  const short = tooShort(at, cost);                                // (a Round that ended on the way took a point)
  if (short) return refuse(short);
  const spent = advOf(at.actor), r = E.reachOf("howl", facts(at.actor)).r, from = { id: at.id, side: O.sideOf(at) };
  await at.actor.setAdvantage(0);
  const { tokens, hidden, sheltered } = O.takenIn(scene, A.circle(centreOf(at), r, O.heightOf(at)), from, { who: ["others", "living"] });
  areaBlow({ kind: "howl", scene, from: at.id, r, targets: tokens.map((t) => t.id), item: item.name });
  const x = xOf(at, item, { key: "ghostly howl", mode }), parts = [];
  for (const t of tokens) parts.push(`${t.name}: ${(await O.runOps(x.row.cast, "cast", t, x)).join(", ")}.`);
  const f = roundAndNext(scene, at.id);
  await tellDM(mode, withSheets(howlLine({ who: at.name, name: item.name, spent, r, parts, besides: E.besides({ hidden, sheltered }), ...f }), f));
  return { howled: tokens.map((t) => t.id) };
}

// ---------------------------------------------------------------- smoke
export async function smokeRises(test, scene) {
  const mark = areaOf(test), first = scene?.tokens?.get?.(mark?.first), at = scene?.tokens?.get?.(test.context?.speaker?.token) ?? tokenOf(test.actor, scene), mode = modeOf(scene);
  if (mark?.type !== "smoke" || !first || !at) return;
  await smokeStands({ scene, by: at, at: centreOf(first), z: O.heightOf(first), r: mark.r, rounds: Math.max(1, facts(at.actor).tb), x: xOf(at, test.item, { key: "breath of smoke", mode, at: centreOf(first) }) });
}
