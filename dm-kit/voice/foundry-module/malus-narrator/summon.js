// Malus Narrator: summoned creatures, how they come and how they go (issue #176, brief project-files/briefs/summoning.md).
// A cast, a prayer or a ritual that calls a creature up ends here, after any dispel: magic.js (an NPC's line) and
// magic-pc.js (a player's gold button) call land(). summon-engine.js's table says how many of what, where, whose they are and
// until when; the Scene Maker places them (its action "summon": the one import path, the nearest free squares, unlinked
// tokens with their own Wounds); this file rolls the control test, brings them into a running fight, and ends them.
// One record for each cast, in the world setting "summons" (JSON), written by the table's Gamemaster window alone; each
// creature's token has our flag, so any window knows "summoned, not a PC" (party.js summonOf).
// - A player's creatures are lent to that player: Owner on that token's own sheet, taken back at the end by an explicit 0.
// - Raised dead that end fall and stay as remains; the rest go off the map with a short look. Nothing is deleted.
// - A new map: they come along beside their caster; one told to wait stays, and still ends on time.
// Their turns in a fight are summon-fight.js; steeds are the mounts code's (mount-spell.js). The DM's lines: "> Do: summon ...".
// Campaign-neutral: no scene, actor or player named here. On a mock: tools/test/summon-foundry.test.mjs. PC step:
// dm-kit/build-test/magic/test-summoning.mjs.
import * as E from "./summon-engine.js";
import * as A from "./area-engine.js";
import * as O from "./area-ops.js";
import { bare, placeAt } from "./area.js";
import { pick } from "./map-point.js";
import { mapKind } from "./mount-engine.js";
import { tokenNamed } from "./fight.js";
import { sceneSpace, modeOfSpace } from "./space.js";
import { playersOf } from "./party.js";
import { onStart } from "./table.js";          // when this window becomes the table (#135)
import { setTimeout } from "./clock.js";       // timers that keep time in a covered window (#52)
import * as Fight from "./summon-fight.js";

export const BUILD = "summoning 2026-12-31 #176 B2 r6";   // change it with every push: the PC test reloads a login that runs another
const { MOD, G, F, lc, isTable, byId, centreOf, perYard } = O;
const FLAG = E.FLAG, KEY = "summons", BRIDGE = "http://127.0.0.1:30777";
const OWNER = 3;
const FALL_MS = 400, ARRIVE_MS = 900;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const rid = () => Math.random().toString(36).slice(2, 10);
const wait = (e, what) => console.warn(`Malus summoning | ${what}`, e);
const NPC = () => globalThis.MalusNPC ?? {};
const has = (a, id) => { try { return !!(a?.hasCondition?.(id) || a?.statuses?.has?.(id)); } catch { return false; } };

export const S = { build: BUILD, lines: [], recs: null, chain: Promise.resolve() };

// ---------------------------------------------------------------- the records
export function registerSummonSettings() {
  G().settings.register(MOD, KEY, { name: "Summoned creatures", scope: "world", config: false, type: String, default: "[]",
    onChange: () => { if (!isTable()) S.recs = null; redraw(); } });
}
const stored = () => { try { const l = JSON.parse(G().settings.get(MOD, KEY) || "[]"); return Array.isArray(l) ? l : []; } catch { return []; } };
// the table's window keeps the live list and writes it; every other reads what was written
export const records = () => (isTable() ? (S.recs ??= stored()) : stored());
export const recOf = (id) => records().find((r) => r.id === id) ?? null;
export async function save() {
  if (!isTable()) return;
  try { await G().settings.set(MOD, KEY, JSON.stringify(records())); } catch (e) { wait(e, "the records"); }
  redraw();
}
const redraw = () => { for (const h of ["malusMagicOffers", "malusSummons"]) { try { globalThis.Hooks?.callAll?.(h); } catch { /* no panel here */ } } };
// one thing at a time in the table's window: a cast, a Round's end, a line, a click
export const inTurn = (fn) => { const p = S.chain.then(fn); S.chain = p.catch((e) => wait(e, "a step")); return p; };

const sceneOf = (id) => G().scenes?.get?.(id) ?? null;
export const tokenOf = (x) => byId(sceneOf(x?.sceneId), x?.id);
export const tokensOf = (rec) => (rec.tokens ?? []).map(tokenOf).filter(Boolean);
export const flagOf = (tok) => tok?.flags?.[MOD]?.[FLAG] ?? null;
export const isLive = (tok) => !!tok?.actor && !flagOf(tok)?.remains && !NPC().isGone?.(tok) && !has(tok.actor, "dead") && num(tok.actor.system?.status?.wounds?.value, 1) > 0;
export const liveOf = (rec) => tokensOf(rec).filter(isLive);
const fightOf = (scene) => NPC().fightOn?.(scene) ?? null;                 // a fight on the tracker, not the round counter
const combatOf = (scene) => fightOf(scene) ?? O.api.fightOf?.(scene) ?? null;
const clock = () => NPC().clockNow?.() ?? { now: num(G().time?.worldTime), into: null, day: 86400 };
const nowOn = (rec) => ({ combat: combatOf(sceneOf(rec.sceneId)), worldTime: clock().now });
const spaceRecs = (scene) => { const s = sceneSpace(scene); return records().filter((r) => r.space === s); };
// the caster: their token on this map, or on the map the spell was cast on, or their sheet
const casterToken = (rec, scene = sceneOf(rec.sceneId)) => byId(scene, rec.casterId) ?? [...(scene?.tokens ?? [])].find((t) => rec.actorId && t.actorLink !== false && t.actorId === rec.actorId) ?? null;
const casterActor = (rec) => (rec.linked ? G().actors?.get?.(rec.actorId) : null) ?? casterToken(rec)?.actor ?? null;

// ---------------------------------------------------------------- telling the DM, and the pictures
// quiet: on their next prompt; now: a turn of its own
export async function tell(mode, text, now = false) {
  const line = `${E.TAG} ${text}`.replace(/\s+/g, " ").trim();
  S.lines = [...S.lines, { at: Date.now(), mode, now, text: line }].slice(-40);
  if (F().quiet) return;                // the PC step's scripted runs
  try { await fetch(`${BRIDGE}/round-end`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: line, mode, now }) }); }
  catch (e) { wait(e, "couldn't reach the DM"); }
}
// a look where they come and go, from the effects we have; no hidden one gives itself away
function look(tok, name) {
  if (!tok || tok.hidden || F().quiet) return;
  try { Promise.resolve(globalThis.MalusEffects?.named?.({ name, at: tok.id })).catch(() => {}); } catch { /* no effects here */ }
}

// ---------------------------------------------------------------- the Scene Maker
export async function sceneMaker(scene, args) {
  const m = G().macros?.getName?.("Scene Maker");
  if (!m) return { error: "there is no Scene Maker macro to place them with" };
  const a = { action: "summon", space: sceneSpace(scene), sceneId: scene.id, ...args };
  try { return JSON.parse(String((await m.execute({ args: a, ...a })) ?? "{}")); }
  catch (e) { return { error: `the Scene Maker could not place them (${String(e?.message ?? e).slice(0, 100)})` }; }
}
const ownedOf = async (scene, names) => (await sceneMaker(scene, { op: "owned", names }))?.names ?? [];
// the Lores a caster has: their Arcane Magic, or a creature's Spellcaster trait; and the Wind they work with
const loresOf = (a) => [...(O.api.loresOf?.(a, null) ?? []), ...(a?.itemTypes?.trait ?? []).filter((i) => /^spellcaster\b/i.test(i.name)).map((i) => String(i.system?.specification?.value ?? i.name.match(/\(([^)]+)\)/)?.[1] ?? ""))].filter(Boolean);
const windOf = (a) => O.api.windsOf?.(loresOf(a))?.[0] ?? null;

// ---------------------------------------------------------------- lent and taken back
// Owner on that one creature's sheet for its player; back to an explicit 0, never "inherit": -1 here would read as no level at all
async function setOwner(tok, users, level) {
  if (!users?.length || !tok) return;
  const change = Object.fromEntries(users.map((id) => [id, level]));
  try { await tok.actor.update({ ownership: { default: 0, ...change } }); }
  catch (e) { wait(e, "a creature's owner, by its sheet"); try { await tok.update({ delta: { ownership: { default: 0, ...change } } }); } catch (e2) { wait(e2, "a creature's owner"); } }
}
const setFlag = (tok, more) => tok.update({ flags: { [MOD]: { [FLAG]: more } } });

// ---------------------------------------------------------------- where: the DM's line, before anything is rolled
const rangeOf = (item, test = null) => num(test?.result?.overcast?.usage?.range?.current) || A.yardsIn(O.api.rangeOf?.(item) ?? "") || null;
const CHOICE = { move: /^(?:a\s+)?(?:free\s+)?moves?$/i, action: /^(?:an?\s+)?(?:free\s+)?actions?$/i };
// targets: the tokens the line named; places: its words that name a spot; notes: its other parts
// -> {error} | {summon: plain data for land(), targets, notes}
export async function aim({ item, ct, scene, targets = [], places = [], notes = [], far = false }) {
  const spell = item.name, eg = `> ${item.type === "prayer" ? "Pray" : "Cast"}: ${ct.name}, ${spell}`, out = { kind: null, creature: null, choice: null, point: null, where: null };
  const rest = [];
  let said = null;
  for (const n of notes) {
    const m = String(n).trim().match(/^(?:bring|calls?|calling|summons?|summoning)\s+(.+)$/i), base = E.rowOf(spell);
    if (m) said = m[1].trim();
    else if (base.choices && base.choices.some((c) => CHOICE[c.key]?.test(String(n).trim()))) out.choice = base.choices.find((c) => CHOICE[c.key]?.test(String(n).trim())).key;
    else rest.push(n);
  }
  const kinds = E.rowOf(spell).kinds ?? {};
  if (said && kinds[lc(said).replace(/^(?:an?|the)\s+/, "")]) { out.kind = lc(said).replace(/^(?:an?|the)\s+/, ""); said = null; }
  const row = E.rowOf(spell, out.kind);
  if (row.choices && !out.choice) return { error: `${spell} gives each of them one thing: write "${eg}, move" or "${eg}, action".` };
  if (row.stirs) return { summon: out, targets: [], notes: rest };
  if (row.at !== "bodies") {
    const owned = E.allowedOf(row, await ownedOf(scene, said ? [...row.from, bareName(said)] : row.from), loresOf(ct.actor)), c = E.creatureOf(row, { named: said, owned });
    if (c.error || (c.unknown && !owned.includes(c.name))) return { error: `${spell}: ${c.error ?? `no owned sheet "${c.name}"`}. There are: ${E.listNames(owned) || "none"}. Nothing was rolled.` };
    if (c.pick && row.picks === "caster") return { error: `${spell} can call ${E.listNames(c.pick)}: write "${eg}, bring <one of them>". Nothing was rolled.` };
    out.creature = c.name ?? null;                                     // none: an animal the DM names after the cast
  }
  if (row.at === "target") return targets.length ? { summon: out, targets, notes: rest } : { error: `${spell} goes at somebody: write "${eg} on <target>".` };
  if (row.at === "bodies") return { summon: out, targets: [], notes: rest };
  let at = null;
  if (targets.length) Object.assign(out, { point: centreOf(targets[0]), where: `by ${targets[0].name}` });
  else if (places.length) {
    at = await placeAt(scene, bare(places[0]));
    if (at.error) return { error: `${at.error}: name a token, or a place of the map the Scene Maker knows ("${eg} at <place>"), or leave it out for beside the caster.` };
    Object.assign(out, { point: { x: at.x, y: at.y }, where: `at ${at.name}` });
  }
  const range = rangeOf(item), off = out.point ? A.yardsApart(centreOf(ct), out.point, perYard(scene)) : 0;
  if (range && off > range + A.SLACK && !far) return { error: `${spell} reaches ${range} yards, and that is ${Math.round(off)} yards away. Nothing was rolled: name another place, or have them overcast range.` };
  return { summon: out, targets: [], notes: rest };
}
const bareName = (s) => String(s ?? "").trim().replace(/^(?:an?|the)\s+/i, "");

// ---------------------------------------------------------------- where: a player's gold button
// kept on their card (magic-pc.js p.summon): what it waits for from them, or null: not a spell of the table
export async function forCard({ item, scene, actor = null }) {
  const row = E.rowOf(item?.name);
  if (!row || !scene) return null;
  const owned = row.picks === "caster" ? E.allowedOf(row, await ownedOf(scene, row.from), loresOf(actor)) : [];
  return { need: row.at === "area" ? "point" : row.at === "target" ? "target" : "none", options: E.optionsFor(row, owned) };
}
export const waitsOn = (s) => !!s && (s.need === "point" || s.options.length > 0);
// what the counts and the times are reckoned from; "ib" in this table is the Intelligence Bonus (an area's is Initiative)
const factsOf = (x) => ({ ...O.castFacts(x), ib: num(x.actor?.system?.characteristics?.int?.bonus) });
const boughtOther = (test) => num(test?.result?.overcast?.usage?.other?.count);
export function countFor({ item, test, actor, sl, targets = 0 }) {
  const row = E.rowOf(item?.name);
  return row && row.at !== "caster" ? E.countOf(row, { ...factsOf({ test, item, actor }), sl, targets }, boughtOther(test)).all : null;
}
// their window: the buttons -> [{label, title, pick, point: true when a click on the map comes next}]
export function buttons({ item, test, actor, sl, targets = [], summon }) {
  const row = E.rowOf(item?.name);
  if (!row) return [];
  const count = countFor({ item, test, actor, sl, targets: targets.length }), buy = "Overcast on the chat card first if you want to (its own buttons).";
  return (summon.options.length ? summon.options : [null]).map((o) => ({ pick: o?.key ?? null, point: summon.need === "point",
    label: E.buttonLabel({ spell: item.name, row, kind: row.stirs ? o?.key : o?.label ?? null, count, targets }),
    title: `${buy} ${summon.need === "point" ? "Then click on the map: they rise there, on the nearest free squares. Right click goes back." : row.at === "target" ? "Its targets: the tokens you target now (hover and press T)." : row.stirs ? "One choice for all of them." : row.picks === "dm" ? "The DM says which animal comes." : "It comes beside you."}` }));
}
export async function click({ item, test, ct, scene, sl }) {
  const range = rangeOf(item, test), from = centreOf(ct), per = perYard(scene), n = countFor({ item, test, actor: ct.actor, sl }), noun = E.groupWord(n, E.rowOf(item.name).one);
  const got = await pick({ colour: 0x7b3fa0, look: (at) => { const off = A.yardsApart(from, at, per), far = !!range && off > range + 0.05;
    return { shape: A.circle(at, Math.max(1, Math.sqrt(n)), 0), ok: !far, words: far ? `Out of range: ${Math.round(off)} of ${range} yards` : `${noun} rise here` }; } });
  return got ? { x: got.x, y: got.y } : null;
}
// the table's window: what they sent, judged again -> {error} | {summon}
export function resolve({ item, test, ct, scene, summon, point = null, pick: key = null }) {
  const row = E.rowOf(item?.name), out = { kind: null, creature: null, choice: null, point: null, where: null };
  if (summon.options.length) {
    const o = summon.options.find((x) => x.key === key);
    if (!o) return { error: `pick one first (${summon.options.map((x) => x.label).join(", ")})` };
    if (row.choices) out.choice = o.key; else if (row.kinds) out.kind = o.key; else out.creature = o.key;
  }
  if (summon.need === "point") {
    const at = { x: num(point?.x, NaN), y: num(point?.y, NaN) }, range = rangeOf(item, test);
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) return { error: "that is no spot on the map" };
    if (range && A.yardsApart(centreOf(ct), at, perYard(scene)) > range + A.SLACK) return { error: `out of range: it reaches ${range} yards` };
    Object.assign(out, { point: at, where: "where they clicked" });
  }
  return { summon: out };
}

// ---------------------------------------------------------------- it lands
// f: the DM's answer (magic-engine.js answerLine): f.summon says what came. sl: the cast's own, less what a dispel took
export async function land({ mode, scene, ct, actor, item, test, f, sl, targets = [], summon = null }) {
  f.scripted = true;
  f.summon = await inTurn(async () => {
    try { return await start({ mode, scene, ct, actor, item, test, sl, targets, summon: summon ?? {} }); }
    catch (e) { console.error("Malus summoning | a cast", e); return `Code could not bring them (${String(e?.message ?? e).slice(0, 120)}): place them by the spell's text.`; }
  });
}
async function start({ mode, scene, ct, actor, item, test, sl, targets, summon }) {
  const row = E.rowOf(item.name, summon.kind), usage = test?.result?.overcast?.usage ?? {}, pc = O.isPCActor(actor);
  const c = { ...factsOf({ test, item, actor }), sl: num(sl), targets: targets.length }, count = E.countOf(row, c, boughtOther(test));
  const bought = num(usage.duration?.count) > 0 ? num(usage.duration.current) || null : null;
  if (row.stirs) return Fight.stir({ scene, ct, pc, choice: summon.choice, count, range: rangeOf(item, test) });
  if (!ct?.actor) return `${actor.name} has no token on this map: place them by the spell's text.`;
  const fight = fightOf(scene), combat = combatOf(scene);
  const rec = { id: rid(), spell: item.name, key: E.keyOf(item.name), kind: summon.kind ?? null, mode, space: sceneSpace(scene), sceneId: scene.id, caster: ct.name, casterId: ct.id,
    actorId: ct.actorId ?? actor.id, linked: ct.actorLink !== false, pc, players: pc ? playersOf(actor).map((u) => u.id) : [], side: row.hold === "still" ? 0 : O.sideOf(ct),
    one: row.one, many: row.many ?? null, n: count.all, capped: count.capped, creatures: [], tokens: [], raised: 0, state: "here", hold: row.hold, first: row.control?.first ?? null, order: null,
    undead: !!row.undead, leaves: row.leaves ?? null, falls: !!row.falls, dismiss: !!row.dismiss, creature: summon.creature ?? null,
    range: rangeOf(item, test), at: summon.point ?? centreOf(ct), where: summon.where ?? `around ${ct.name}`, targets: targets.map((t) => t.id),
    ends: E.endsOf(row, c, { clock: clock(), combat, bought }) };
  if (rec.ends?.combat) rec.ends.seen = num(combat?.round, 1);
  if (!rec.n) return "Its number comes to none: nobody comes.";
  if (row.picks === "dm" && !rec.creature) {
    const owned = await ownedOf(scene, row.from);
    rec.state = "animal";
    records().push(rec); await save();
    if (row.hold === "still") return `Bring the one it was that they called by name: "> Do: summon daemon ${rec.caster}, <daemon>". Owned sheets: ${E.listNames(owned) || "none of the lesser ones"}; any other owned daemon will do. Nothing came yet.`;
    return `Which one is yours to say: "> Do: summon animal ${rec.caster}, <creature>" brings it. Owned sheets that may fit: ${E.listNames(owned) || "none of the usual ones"}; any other owned animal of this land will do, never a monster.`;
  }
  if (row.when === "roundEnd" && fight) {
    rec.state = "rising"; rec.fight = fight.id;
    records().push(rec); await save();
    return E.cameText({ rising: true, n: rec.n, one: rec.one, many: rec.many, where: rec.where, until: E.endWords(rec.ends, nowOn(rec)), capped: rec.capped, who: E.whoText({ hold: rec.hold, pc, players: anyIn(rec), caster: rec.caster, n: rec.n }) });
  }
  records().push(rec);
  return bring(rec);
}
export const anyIn = (rec) => rec.players.some((id) => G().users?.get?.(id)?.active);
const drop = (rec) => { const l = records(), i = l.indexOf(rec); if (i >= 0) l.splice(i, 1); };

// They stand on the map now. -> the words of what came
async function bring(rec) {
  const scene = sceneOf(rec.sceneId), row = E.rowOf(rec.spell, rec.kind), ct = casterToken(rec), said = [];
  if (!scene) { drop(rec); await save(); return "Its map is gone: nobody comes."; }
  if (row.hold === "mount") return bringSteed(rec, row, ct);
  let made = [], short = 0;
  if (row.at === "bodies") {
    const got = await raise(rec, scene, ct);
    made = got.made; said.push(...got.said);
    if (!made.length) { if (!rec.pcs?.length) drop(rec); await save(); return got.said.join(" ") || "No body lies in its range: nobody rises."; }
  } else {
    const points = row.at === "target" ? rec.targets.map((id) => byId(scene, id)).filter(Boolean).map((t) => ({ ...centreOf(t), key: t.id })) : null;
    const name = rec.creature ?? E.creatureOf(row, { owned: await ownedOf(scene, row.from) }).name ?? null;
    const r = name ? await place(rec, scene, { creature: name, ...(points ? { points } : { at: rec.at ?? centreOf(ct), n: rec.n }) }) : { error: `no owned sheet for it (${E.listNames(row.from)})` };
    if (r.error) { drop(rec); await save(); return `Nobody could be placed: ${r.error}. Place them by the spell's text.`; }
    made = r.made; short = r.short;
    if (r.missing?.length) said.push(`No owned trait or Talent ${E.listNames(r.missing)}: play that part by the spell's text.`);
  }
  rec.state = "here";
  if (row.prone) await Promise.all(made.map(async (t) => { try { await t.actor.addCondition("prone"); } catch (e) { wait(e, "Prone"); } }));
  const fight = fightOf(scene);
  // they act from the next Round: raised at a Round's end that is the one the tracker is in by now
  if (row.joins === "next" && fight) rec.from = { fight: fight.id, round: num(fight.round, 1) + (rec.risen ? 0 : 1) };
  const noun = E.nounOf(rec), one = row.at === "bodies" ? noun.one : row.at === "area" ? row.one : noun.one;
  const text = [E.cameText({ n: made.length, one, many: row.at === "bodies" ? noun.many : row.many ?? null, short, where: row.at === "target" ? `beside ${E.listNames(rec.targets.map((id) => byId(scene, id)?.name).filter(Boolean))}` : row.at === "bodies" ? "" : rec.where,
    prone: row.prone, until: E.endWords(rec.ends, nowOn(rec)), capped: rec.capped }), ...said];
  if (row.control) text.push(await control(rec, row, made[0]));
  else if (rec.hold !== "order") text.push(E.whoText({ hold: rec.hold, pc: rec.pc, players: anyIn(rec), caster: rec.caster, n: made.length }));
  if (row.inside) text.push(`It stands inside ${row.inside} and cannot leave it.`);
  if (row.longer) text.push(`In ${row.longer} its days count double: "> Do: summon longer ${rec.caster}, ${rec.spell}".`);
  if (row.note) text.push(row.note);
  await save();
  if (fight && rec.hold !== "still") text.push(await Fight.join(rec, scene, fight, made));
  if (rec.hold === "swarm") text.push(await Fight.setOn(rec, scene, made));
  return text.filter(Boolean).join(" ");
}
// one Scene Maker call: the tokens it made are the record's. -> {made, short, missing} | {error}
async function place(rec, scene, { creature, points = null, at = null, n = 1, ignore = [], label = null }) {
  const row = E.rowOf(rec.spell, rec.kind), lent = rec.hold === "full" && !row.control ? rec.players : [];
  const r = await sceneMaker(scene, { creature, sheet: E.sheetFor(row, creature, { wind: windOf(casterActor(rec)) }), ...(points ? { points } : { at, n }), ignore, side: rec.side, lend: lent, ...(label ? { label } : {}),
    flags: { [MOD]: { [FLAG]: { id: rec.id, key: rec.key, hold: rec.hold, caster: rec.caster, lent: lent.length > 0 } } } });
  if (r.error || !r.tokens?.length) return { error: r.error ?? "no free square there", made: [], short: n };
  const made = r.tokens.map((t) => byId(scene, t.id)).filter(Boolean);
  for (const t of r.tokens) rec.tokens.push({ sceneId: scene.id, id: t.id, name: t.name, ...(points && rec.hold === "swarm" ? { target: t.key } : {}) });
  if (!rec.creatures.includes(r.name)) rec.creatures.push(r.name);
  for (const t of made) look(t, "smoke");
  return { made, short: num(r.short), missing: r.missing ?? [] };
}

// ---------------------------------------------------------------- the control test (Core p. 256; Winds of Magic's elementals)
async function control(rec, row, tok) {
  const T = globalThis.MalusTests, spec = row.control.skill ? { skill: row.control.skill } : { characteristic: row.control.characteristic }, actor = casterActor(rec);
  const vs = await T?.giveTest?.(tok.actor, { characteristic: row.control.vs, difficulty: "challenging", why: `against ${rec.caster}'s control` });
  if (vs?.state !== "rolled") return `Its control test could not be rolled (${vs?.why ?? "the test engine is not loaded"}): roll it by the spell's text.`;
  rec.vs = { roll: vs.result.roll, target: vs.result.target, sl: vs.result.sl };
  const r = actor ? await T.giveTest(actor, { ...spec, difficulty: "challenging", why: `to control the ${lc(E.nounOf(rec).one)}`, asker: E.ASKER, turn: true, data: { kind: "control", id: rec.id } }) : null;
  if (r?.state === "rolled") return settleControl(rec, r.result);
  rec.state = "control"; rec.hold = "still";
  const what = spec.skill ?? "Willpower";
  return `Its ${row.control.vs === "s" ? "Strength" : "Willpower"} is rolled (${E.rolledWords(rec.vs)}); ${r?.state === "owed" ? `the caster's Opposed ${what} Test is owed on their player's gold button: until it is rolled it does nothing` : `the caster's Opposed ${what} Test could not be rolled (${r?.state === "away" ? "their player is away" : r?.why ?? "the caster is gone"}): it does nothing yet`}.`;
}
async function settleControl(rec, mine) {
  const row = E.rowOf(rec.spell, rec.kind), won = E.controlWon(mine, rec.vs), toks = liveOf(rec), what = row.control.skill ?? "Willpower";
  const head = `Opposed ${what} (${E.rolledWords(mine)}) against its ${row.control.vs === "s" ? "Strength" : "Willpower"} (${E.rolledWords(rec.vs)}): `;
  rec.state = "here"; rec.hold = won ? row.hold : row.control.lost;
  for (const t of toks) {
    const lent = won && row.hold === "full" && rec.players.length > 0;
    await setFlag(t, { hold: rec.hold, lent });
    if (lent) await setOwner(t, rec.players, OWNER);
    // out of control it is hostile to everyone, a hostile caster's side too (npc.js foes goes by its flag)
    if (!won) { try { await t.update({ disposition: -1 }); } catch (e) { wait(e, "its side"); } }
  }
  await save();
  if (!won) return `${head}control is lost. ${E.looseText(row.control.first, rec.caster)}`;
  if (row.hold === "order") return `${head}it obeys. ${rec.pc ? `The next words ${rec.caster}'s player says to it are its one command` : "Give it one command"}: play it to the letter ("> Do: summon order ${toks[0]?.name ?? "<it>"}, <the command>" writes it down), and "> Do: summon done ${toks[0]?.name ?? "<it>"}" sends it back when it is carried out.`;
  return `${head}it obeys. ${E.whoText({ hold: rec.hold, pc: rec.pc, players: anyIn(rec), caster: rec.caster, n: 1 })}`;
}
// a player's Test, rolled in their window (the test engine's handler): the words for the DM's line
export async function onTest({ entry, result }) {
  const d = entry?.data ?? {}, rec = recOf(d.id);
  if (!rec) return "The spell is over: nothing comes of it.";
  if (d.kind === "control") return inTurn(() => (rec.state === "control" ? settleControl(rec, result) : "It is settled already."));
  if (d.kind === "swarm") return inTurn(() => Fight.turned(rec, d, result));
  return "";
}

// ---------------------------------------------------------------- the bodies (Reanimate)
const bodiesSaid = (scene) => scene?.flags?.[MOD]?.bodies ?? [];
const traitsOf = (a) => [...(a?.itemTypes?.trait ?? a?.items?.filter?.((i) => i.type === "trait") ?? [])].filter((i) => !i.system?.disabled).map((i) => i.name);
const isDead = (t) => { const a = t.actor; if (has(a, "dead")) return true;
  return !O.isPCActor(a) && a.type !== "vehicle" && !has(a, "unconscious") && num(a.system?.status?.wounds?.value, 1) <= 0; };
// every body on the map, the DM's described ones after the tokens
function bodiesOn(scene, ct) {
  const from = centreOf(ct), per = perYard(scene), out = [];
  for (const t of scene.tokens ?? []) {
    if (!t.actor || t.hidden || NPC().isGone?.(t)) continue;
    const f = flagOf(t), vanishes = f && E.rowOf(f.key)?.leaves !== "remains";
    out.push({ id: t.id, name: t.name, yards: A.yardsApart(from, centreOf(t), per), dead: isDead(t), pc: O.isPCActor(t.actor), rites: !!t.flags?.[MOD]?.rites, at: centreOf(t),
      kind: vanishes ? null : E.bodyKind({ name: `${t.name} ${t.actor.name ?? ""}`, species: O.speciesOf(t.actor), traits: traitsOf(t.actor) }) });
  }
  for (const b of bodiesSaid(scene)) for (let i = 0; i < b.n; i++) out.push({ id: `${b.id}:${i}`, name: null, yards: A.yardsApart(from, b, per), dead: true, pc: false, rites: false, kind: b.kind, at: { x: b.x, y: b.y }, said: b.id });
  return out;
}
const RISEN = /^(?:Zombie|Skeleton)\s+/i;
// the nearest first, up to its number; a dead PC is named, never taken without the DM's word (only: that one's token id)
async function raise(rec, scene, ct, { only = null } = {}) {
  const all = bodiesOn(scene, ct ?? { x: rec.at.x, y: rec.at.y, width: 0, height: 0, parent: scene }), room = rec.n - rec.raised, said = [];
  const got = E.bodiesFor(only ? all.filter((b) => b.id === only).map((b) => ({ ...b, allowed: true })) : all, room, rec.range), made = [];
  for (const [kind, creature] of [["flesh", "Zombie"], ["bones", "Skeleton"]]) {
    const some = got.take.filter((b) => b.kind === kind);
    if (!some.length) continue;
    const points = some.map((b) => ({ x: b.at.x, y: b.at.y, key: b.id, exact: !b.said, ...(b.name ? { name: `${creature} ${b.name.replace(RISEN, "")}` } : {}) }));
    const r = await place(rec, scene, { creature, points, ignore: some.filter((b) => !b.said).map((b) => b.id) });
    if (r.error) { said.push(`The ${creature.toLowerCase()}s could not be placed: ${r.error}.`); continue; }
    made.push(...r.made);
    for (const b of some) if (!b.said) await layAway(byId(scene, b.id));
    const used = new Map();
    for (const b of some) if (b.said) used.set(b.said, (used.get(b.said) ?? 0) + 1);
    if (used.size) await scene.setFlag(MOD, "bodies", bodiesSaid(scene).map((b) => ({ ...b, n: b.n - (used.get(b.id) ?? 0) })).filter((b) => b.n > 0));
  }
  rec.raised += made.length;
  if (!only) {
    rec.pcs = all.filter((b) => b.pc && got.pcs.includes(b.name)).map((b) => ({ id: b.id, name: b.name }));
    if (rec.pcs.length) said.push(`${E.listNames(rec.pcs.map((p) => p.name))} lie${rec.pcs.length === 1 ? "s" : ""} dead in its range too, a player's character: not raised. Warn the table first; "> Do: summon raise ${rec.pcs[0].name}" does it (Morr's rites would stop it).`);
    if (got.left > rec.pcs.length) said.push(`It could raise ${rec.n}; there were ${got.take.length} bodies in range.`);
  }
  return { made, said };
}
// a body goes off the map the way the module's people do: kept, not deleted; on the tracker no more
async function layAway(tok) {
  if (!tok) return;
  const rec = recOf(flagOf(tok)?.id);
  if (rec) { rec.tokens = rec.tokens.filter((x) => x.id !== tok.id); await setOwner(tok, rec.players, 0); }   // raised again: it is the new spell's now
  try { if (NPC().putAway) await NPC().putAway(tok, { by: "summon", way: "raised from the dead" }); else await tok.update({ hidden: true }); } catch (e) { wait(e, "a body put away"); }
}

// ---------------------------------------------------------------- steeds (the mounts code's: mount-spell.js)
async function bringSteed(rec, row, ct) {
  const M = globalThis.MalusMount, scene = sceneOf(rec.sceneId), name = rec.creature ?? row.from[0];
  const back = async (text) => { drop(rec); await save(); return text; };
  if (!M?.spellSteed || !ct?.actor) return back("The mounts code is not loaded in the table's window, or the caster has no token there: place the steed by the spell's text.");
  const sheet = await sceneMaker(scene, { op: "sheet", creature: name, sheet: E.sheetFor(row, name) });
  if (sheet.error) return back(`No steed: ${sheet.error}`);
  const got = await M.spellSteed({ scene, ct, sheet: G().actors?.get?.(sheet.actorId), name: row.names ?? name, ride: row.ride, flag: { id: rec.id, key: rec.key, hold: "mount", caster: rec.caster } });
  if (got.error) return back(`No steed: ${got.error}.`);
  rec.steed = got.actorId ?? null; rec.creatures = [row.names ?? name]; rec.state = "here";
  if (got.tokenId) { rec.tokens.push({ sceneId: scene.id, id: got.tokenId, name: got.name }); look(byId(scene, got.tokenId), "smoke"); }
  await save();
  await sunlight();
  return `${got.name} is here now${got.beside ? `, beside ${rec.caster}` : got.outside ? ", outside: no mount goes on this map, so it comes along on the next one outdoors" : " (no free square beside them: it waits off the map until there is room)"}, ${E.endWords(rec.ends, nowOn(rec))}. ${E.whoText({ hold: "mount", caster: rec.caster })}${rec.steed ? "" : ` "> Do: mount ${rec.caster} on ${got.name}" seats them.`} ${rideWords(row, got)}`;
}
const rideWords = (row, got) => (row.ride?.skill ? `They ride it on ${row.ride.skill}.` : `Their Ride Tests on it are at ${got.rideMod > 0 ? "+" : ""}${got.rideMod}${got.rideMod > 0 ? "" : ` (no ${row.ride.talent})`}.`);
// out of sunlight the Shadowsteed has its eight traits: 06:00 to 18:00 outdoors is sunlight, a roof or a cellar is not
export const inSun = (scene, c = clock()) => { const h = (c.into ?? 0) / (c.day / 24); return h >= E.DAWN_HOUR && h < 24 - E.DAWN_HOUR && mapKind(scene?.flags?.world ?? {}, scene?.name) !== "indoor"; };
async function sunlight() {
  for (const rec of records()) {
    const a = rec.steed ? G().actors?.get?.(rec.steed) : rec.hold === "mount" ? tokenOf(rec.tokens[0])?.actor : null;
    if (!a || !E.rowOf(rec.spell, rec.kind)?.dark) continue;
    const scene = casterToken(rec, G().scenes?.active)?.parent ?? sceneOf(rec.sceneId), sun = inSun(scene);
    const ups = [...(a.items ?? [])].filter((i) => i.type === "trait" && i.flags?.world?.sceneMaker?.dark && !!i.system?.disabled !== sun).map((i) => ({ _id: i.id, "system.disabled": sun }));
    if (!ups.length) continue;
    try { await a.updateEmbeddedDocuments("Item", ups); await tell(rec.mode, `${a.name} is ${sun ? "in sunlight: a plain horse now" : "out of sunlight: its eight dark traits are on (Dark Vision, Ethereal, Fear 1 and the rest)"}.`); } catch (e) { wait(e, "its traits by daylight"); }
  }
}

// ---------------------------------------------------------------- it ends
// -> the words. only: these tokens of it (one daemon sent back), else all of it
export async function finish(rec, why, { quiet = false, now = false } = {}) {
  const row = E.rowOf(rec.spell, rec.kind) ?? {}, live = liveOf(rec), here = tokensOf(rec);
  drop(rec);                                                                 // first: whatever its end sets off finds it gone
  if (rec.state === "rising" || rec.state === "animal") {
    await save();
    const text = `${rec.spell} (${rec.caster}) is over before anything came: ${why}.`;
    if (!quiet) await tell(rec.mode, text, now);
    return text;
  }
  const said = [];
  if (rec.hold === "mount") {
    try { const r = await globalThis.MalusMount?.spellSteedEnds?.({ actorId: rec.steed, tokens: here, why: rec.spell, look: (t) => look(t, "smoke") }); if (r) said.push(r); } catch (e) { wait(e, "a steed's end"); said.push(`its steed could not be sent off by code: take it off the map`); }
  }
  const ends = async (t) => {
    try {
      if (row.leaves === "remains") {
        if (isLive(t)) { await t.actor.addCondition("prone"); await t.actor.addCondition("dead"); }
        await setFlag(t, { remains: true, lent: false });
        const cb = fightOf(t.parent)?.combatants?.find?.((x) => x.tokenId === t.id);
        if (cb && !cb.defeated) await cb.update({ defeated: true });
      } else {
        if (isLive(t)) look(t, "smoke");
        if (NPC().putAway) await NPC().putAway(t, { by: "summon", way: "the spell's end" }); else await t.update({ hidden: true });
      }
      await setOwner(t, rec.players, 0);
    } catch (e) { wait(e, "a creature's end"); }
  };
  if (rec.hold !== "mount") {
    if (row.leaves === "remains") await Promise.all(here.map(ends));       // all collapse at once
    else for (const t of here) await ends(t);
  }
  try { const T = globalThis.MalusTests; for (const e of T?.owed?.({ asker: E.ASKER }) ?? []) if (e.data?.id === rec.id) await T.dropOwed({ id: e.id }); } catch (e) { wait(e, "a Test still owed for it"); }
  await save();
  const text = rec.steed ? `${rec.spell} (${rec.caster}) is over: ${why}. ${said.join(" ") || `${rec.creatures[0]} is gone.`}` : [E.endedText(rec, live.length, why), ...said].join(" ");
  if (!quiet) await tell(rec.mode, text, now || said.length > 0);
  return text;
}
// what is destroyed or off the map is not the spell's any more; the last one gone ends the record. (One that fell stays its
// player's till then: the turn may be its own, and the player ends it.)
async function prune(rec) {
  let changed = false;
  const kept = rec.tokens.filter((x) => { const t = tokenOf(x); return t && !NPC().isGone?.(t); });
  if (kept.length !== rec.tokens.length) { rec.tokens = kept; changed = true; }
  if (rec.state !== "rising" && rec.state !== "animal" && !rec.steed && !rec.tokens.some((x) => isLive(tokenOf(x)))) {
    if (rec.pcs?.length && rec.raised < rec.n && !rec.tokens.length) return changed;     // it still may raise a dead PC on the DM's word
    drop(rec);                                                              // all destroyed: the DM saw each fall
    for (const t of tokensOf(rec)) {
      try {
        if (E.rowOf(rec.spell, rec.kind)?.leaves === "remains") await setFlag(t, { remains: true, lent: false });
        else if (NPC().putAway) await NPC().putAway(t, { by: "summon", way: "destroyed" });
        await setOwner(t, rec.players, 0);
      } catch (e) { wait(e, "a destroyed one"); }
    }
    changed = true;
  }
  return changed;
}
// the ends looked at again: a fight began or stopped, the clock moved, somebody fell. done: the Round just settled on that map
export async function sweep({ done = null, sceneId = null } = {}) {
  let changed = false;
  for (const rec of [...records()]) {
    const scene = sceneOf(rec.sceneId), now = nowOn(rec);
    if (rec.falls && fallen(rec)) { await finish(rec, `${rec.caster} is down`, { now: true }); continue; }
    if (rec.steed && slain(rec.steed)) { await finish(rec, `${rec.creatures[0]} was slain`); continue; }
    if (rec.state === "rising" && !fightOf(scene)) { rec.risen = true; await tell(rec.mode, await bring(rec), true); continue; }   // the fight ended first
    const was = JSON.stringify(rec.ends), settled = sceneId === rec.sceneId ? done : null;
    const e = A.endsNow(rec.ends, { ...now, done: settled ?? (now.combat ? num(now.combat.round) - 2 : null) });   // between Rounds the tracker is one ahead of what is settled
    if (e.over) { await finish(rec, rec.ends?.sunrise ? "the sun is up" : "it has run its time"); continue; }
    rec.ends = e.ends;
    if (rec.ends?.combat && now.combat?.id === rec.ends.combat) rec.ends.seen = num(now.combat.round, 1);
    if (await prune(rec) || JSON.stringify(rec.ends) !== was) changed = true;
  }
  if (changed) await save();
}
const slain = (id) => { const a = G().actors?.get?.(id); return !a || has(a, "dead") || !!a.flags?.world?.malusMount?.dead; };
const fallen = (rec) => { const a = casterActor(rec), t = casterToken(rec);
  return has(a, "dead") || has(a, "unconscious") || (!O.isPCActor(a) && !!a && num(a.system?.status?.wounds?.value, 1) <= 0) || !!(t && fightOf(t.parent)?.combatants?.find?.((c) => c.tokenId === t.id)?.defeated && !O.isPCActor(a)); };

// the end of a Round (round-end.js's hook): the dead rise, what has run its Rounds goes
export async function roundEnd({ combatId, round }) {
  if (!isTable()) return;
  const combat = [...(G().combats ?? [])].find((c) => c.id === combatId), scene = combat?.scene ?? null;
  for (const rec of records().filter((r) => r.state === "rising" && r.sceneId === scene?.id)) {
    if (rec.falls && fallen(rec)) continue;                                  // the sweep below ends it
    rec.risen = true;
    await tell(rec.mode, `End of Round ${round}, ${rec.spell} (${rec.caster}): ${await bring(rec)}`, true);
  }
  await sweep({ done: num(round), sceneId: scene?.id });
}

// ---------------------------------------------------------------- new maps
// their caster's token came onto another map: those not told to wait come along beside them; the old tokens are put away
export async function arrive(tdIn) {
  const scene = tdIn?.parent, td = byId(scene, tdIn?.id);
  if (!td?.actor || mapKind(scene.flags?.world ?? {}, scene.name) === "none") return;
  const space = sceneSpace(scene);
  for (const rec of records().filter((r) => r.space === space && r.linked && r.actorId === td.actorId && r.state === "here" && ["full", "order"].includes(r.hold))) {
    const come = rec.tokens.map((x) => ({ x, t: tokenOf(x) })).filter(({ x, t }) => x.sceneId !== scene.id && isLive(t) && !NPC().stateOf?.(t)?.stay);
    if (!come.length) continue;
    const spots = await sceneMaker(scene, { op: "spots", at: centreOf(td), n: come.length, size: num(come[0].t.width, 1) });
    let n = 0;
    for (const [i, { x, t }] of come.entries()) {
      const at = spots.points?.[i];
      if (!at) break;
      const d = t.toObject(), gs = O.gridSize(scene);
      delete d._id; delete d.level;
      const [copy] = await scene.createEmbeddedDocuments("Token", [{ ...d, x: Math.round(at.x - num(d.width, 1) * gs / 2), y: Math.round(at.y - num(d.height, 1) * gs / 2), hidden: false }]);
      if (!copy) break;
      Object.assign(x, { sceneId: scene.id, id: copy.id });
      await setOwner(t, rec.players, 0);
      await t.update({ hidden: true, flags: { world: { malusState: { gone: true } }, [MOD]: { [FLAG]: { lent: false } } } });
      n++;
    }
    rec.casterId = td.id;
    if (n) rec.sceneId = scene.id;
    await save();
    if (n < come.length) await tell(rec.mode, `${E.whoseWords(rec, come.length - n)} found no free square on "${scene.name}" and stay behind; they still end on time.`);
  }
}
// outside a fight they follow their caster by themselves (npc.js routineOf): the token they follow, or null
export function followsOf(td) {
  const f = flagOf(td), rec = f && !f.remains ? recOf(f.id) : null;
  const ct = rec?.hold === "full" && rec.state === "here" ? casterToken(rec, td.parent) : null;
  return ct && ct.id !== td.id && isLive(td) ? ct : null;
}

// ---------------------------------------------------------------- the DM's lines (do.js: "> Do: summon ...")
const mine = (scene, who, spell = null) => { const w = lc(who), s = lc(spell); return spaceRecs(scene).filter((r) => { const c = lc(r.caster); return (c === w || c.startsWith(`${w} `) || lc(casterToken(r)?.name) === w) && (!s || lc(r.spell).includes(s)); }); };
const others = (scene) => { const l = spaceRecs(scene); return l.length ? ` (there: ${l.map((r) => `${r.caster}'s ${r.spell}`).join(", ")})` : ""; };
function one(scene, a, test = () => true) {
  const l = mine(scene, a.who, a.spell).filter(test);
  if (!l.length) return { text: `failed: ${a.who} has no ${a.spell ? `${a.spell} standing` : "such spell standing"}${others(scene)}` };
  return l.length > 1 && !a.spell ? { text: `refused: ${a.who} has ${l.length}: name one (${l.map((r) => r.spell).join(", ")})` } : { rec: l.at(-1) };
}
export async function doSummon(a, { scene = G().scenes?.active } = {}) {
  if (!isTable()) return "failed: this is not the table's window";
  return inTurn(async () => {
    const tok = () => tokenNamed([...(scene?.tokens ?? [])], a.who);
    switch (a.op) {
      case "end": { const g = one(scene, a); return g.text ?? `ok: ${await finish(g.rec, a.dispelled ? "it was dispelled" : "ended by the DM", { quiet: true })}`; }
      case "animal": {
        const g = one(scene, a, (r) => r.state === "animal");
        if (g.text) return g.text;
        const { rec } = g, on = sceneOf(rec.sceneId), row = E.rowOf(rec.spell, rec.kind), owned = await ownedOf(on, [bareName(a.creature)]);
        if (!owned.length) return `refused: no owned sheet "${a.creature}" (the usual ones: ${E.listNames(await ownedOf(on, row.from)) || "none"})`;
        rec.creature = owned[0];
        return `ok: ${await bring(rec)}`;
      }
      case "done": case "order": {
        const t = tok(), rec = recOf(flagOf(t)?.id);
        if (!rec) return `failed: no summoned creature "${a.who}" on this map`;
        if (rec.hold !== "order") return `refused: ${t.name} is under no one command (${rec.hold === "feral" ? "it is out of control until the spell ends" : rec.state === "control" ? "nobody controls it yet" : rec.hold === "still" ? "it obeys nobody" : "it stays until the spell ends"}): "> Do: summon end ${rec.caster}, ${rec.spell}" ends the spell`;
        if (a.op === "order") { rec.order = String(a.order ?? "").trim(); await save(); return `ok: ${t.name}'s one command: "${rec.order}". Play it to the letter; "> Do: summon done ${t.name}" when it is carried out`; }
        return `ok: ${await finish(rec, "its command is carried out", { quiet: true })}`;
      }
      case "bodies": {
        const n = Math.max(1, Math.min(60, Math.trunc(num(a.n, 1)))), p = await placeAt(scene, bare(a.at));
        if (p.error) return `failed: ${p.error}`;
        const at = [...bodiesSaid(scene), { id: rid(), n, kind: a.bones ? "bones" : "flesh", x: p.x, y: p.y, where: p.name }].slice(-20);
        await scene.setFlag(MOD, "bodies", at);
        return `ok: ${E.plural(n, a.bones ? "skeleton" : "body", a.bones ? "skeletons" : "bodies")} noted ${p.name ? `at ${p.name}` : "there"}: a Reanimate in range raises them (${at.reduce((s, b) => s + b.n, 0)} noted on this map)`;
      }
      case "rites": {
        const t = tok();
        if (!t) return `failed: no single token "${a.who}" on this map`;
        await t.update({ flags: { [MOD]: { rites: true } } });
        return `ok: ${t.name} is laid to rest by Morr's rites: no Reanimate raises them`;
      }
      case "raise": {
        const w = lc(a.who), rec = spaceRecs(scene).filter((r) => r.pcs?.some((p) => lc(p.name) === w || lc(p.name).startsWith(`${w} `))).at(-1);
        if (!rec) return `failed: no Reanimate that stands now named ${a.who} among the dead in its range`;
        const who = rec.pcs.find((p) => lc(p.name) === w || lc(p.name).startsWith(`${w} `)), on = sceneOf(rec.sceneId), t = byId(on, who.id);
        if (t?.flags?.[MOD]?.rites) return `refused: ${who.name} was given Morr's rites: they cannot be raised (Core p. 327)`;
        if (rec.raised >= rec.n) return `refused: ${rec.spell} has raised its full number already (${rec.n})`;
        const r = await raise(rec, on, casterToken(rec), { only: who.id });
        if (!r.made.length) return `failed: ${r.said.join(" ") || `${who.name} is not dead on that map any more, or out of its range`}`;
        rec.pcs = rec.pcs.filter((p) => p !== who);
        for (const m of r.made) { try { await m.actor.addCondition("prone"); } catch (e) { wait(e, "Prone"); } }
        await save();
        const fight = fightOf(on), joined = fight ? await Fight.join(rec, on, fight, r.made) : "";
        return `ok: ${r.made[0].name} rises, Prone, ${E.endWords(rec.ends, nowOn(rec))}. Their own sheet is not touched. ${E.whoText({ hold: rec.hold, pc: rec.pc, players: anyIn(rec), caster: rec.caster, n: 1 })} ${joined}`.trim();
      }
      case "longer": {
        const g = one(scene, a, (r) => !!r.ends?.time && !!E.rowOf(r.spell, r.kind)?.longer);
        if (g.text) return g.text;
        if (g.rec.ends.doubled) return `refused: ${g.rec.spell} is doubled already`;
        g.rec.ends = E.doubled(g.rec.ends, clock().now);
        await save();
        return `ok: ${g.rec.spell} (${g.rec.caster}) lasts twice as long: ${E.endWords(g.rec.ends, nowOn(g.rec))}`;
      }
      case "send": {
        const g = one(scene, a, (r) => r.hold === "swarm");
        if (g.text) return g.text;
        if (g.rec.players.length) return `refused: ${g.rec.caster} is a player's: they send it by their own button (their Action and a Charm Animal Test)`;
        const at = tokenNamed([...(scene?.tokens ?? [])], a.at);
        return at ? `ok: ${await Fight.send(g.rec, scene, at)}` : `failed: no single token "${a.at}" on this map`;
      }
      default: return `failed: write it as ${E.FORMS.join(", ")}`;
    }
  });
}

// ---------------------------------------------------------------- the table state, and what a player sees
export function statusParts(scene = G().scenes?.active) {
  return spaceRecs(scene).map((rec) => {
    if (rec.steed) return `${rec.caster}'s ${rec.creatures[0]} (${rec.spell}), ${E.endWords(rec.ends, nowOn(rec))}`;
    const n = ["rising", "animal"].includes(rec.state) ? rec.n : liveOf(rec).length, where = sceneOf(rec.sceneId);
    return n ? `${E.statusLine(rec, n, nowOn(rec))}${where && where.id !== scene?.id ? `, on ${where.name}` : ""}` : "";
  }).filter(Boolean);
}
// the DM's roster: one line for all that one cast called up
export function rosterLine(id) {
  const rec = recOf(id), n = rec ? liveOf(rec).length : 0;
  return !n ? "" : rec.steed ? `${rec.creatures[0]}: ${rec.caster}'s, ${E.endWords(rec.ends, nowOn(rec))}.` : `${E.statusLine(rec, n, nowOn(rec))}.`;
}
// the player's window: buttons that belong to no card (a swarm sent on, a creature let go, wait here, their group's turn)
export function offers() {
  if (G().user?.isGM) return [];
  const scene = globalThis.canvas?.scene ?? G().scenes?.active, out = [], fight = fightOf(scene);
  for (const rec of records()) {
    if (!rec.players?.includes(G().user.id) || rec.sceneId !== scene?.id || rec.state !== "here") continue;
    out.push(...Fight.offersFor(rec, scene, fight));
    const live = liveOf(rec);
    if (rec.dismiss && live.length && rec.hold === "full") out.push({ label: `${E.nounOf(rec).one}: let it go`, title: "Your character sends it back: the spell ends.", run: () => ask({ do: "end", rec: rec.id }) });
    if (!fight && rec.hold === "full" && live.length) {
      const some = live.filter((t) => t.object?.controlled), these = some.length ? some : live, stay = these.every((t) => NPC().stateOf?.(t)?.stay ?? t.flags?.world?.malusState?.stay);
      const w = E.nounOf(rec), who = E.groupWord(these.length, w.one, w.many);
      out.push({ label: `${who[0].toUpperCase()}${who.slice(1)}: ${stay ? "come along" : "wait here"}`, title: `${stay ? "They follow you again." : "They stand where they are until you call them."} Select some of them on the map to tell only those.`,
        run: () => ask({ do: stay ? "come" : "stay", rec: rec.id, tokens: these.map((t) => t.id) }) });
    }
  }
  return out;
}
let toTable = null;                       // magic-pc.js: a click to the table's window, its answer back
export async function ask(q) {
  const r = await toTable?.({ op: "summon", ...q });
  if (r?.text) { try { globalThis.ui?.notifications?.warn?.(r.text); } catch { /* no notices here */ } }
  redraw();
  return r;
}
// the table's window: that click
export async function onClick(q, user) {
  const rec = recOf(q.rec);
  if (!rec) return { text: "That spell is over." };
  if (user && !user.isGM && !rec.players.includes(user.id)) return { text: "That is not your spell." };
  if (q.do === "end") { await inTurn(() => (rec.dismiss && records().includes(rec) ? finish(rec, "its caster let it go", { now: true }) : null)); return {}; }
  if (q.do === "stay" || q.do === "come") {
    for (const t of liveOf(rec).filter((x) => q.tokens?.includes(x.id))) {
      const { stay: _stay, ...st } = NPC().stateOf?.(t) ?? t.flags?.world?.malusState ?? {};
      try { if (NPC().writeState) await NPC().writeState(t, q.do === "stay" ? { ...st, stay: true } : st); else await t.update({ "flags.world.malusState.stay": q.do === "stay" }); } catch (e) { wait(e, "wait here"); }
    }
    try { globalThis.MalusRoutines?.changed?.(liveOf(rec)); } catch { /* no routines here */ }
    redraw();
    return {};
  }
  return (await Fight.onClick(q, rec)) ?? { text: `"${q.do}" is no button of a summoning.` };
}

// ---------------------------------------------------------------- start
let falling = null;
const soonFell = () => { falling ??= setTimeout(() => { falling = null; if (isTable()) inTurn(() => sweep()); }, S.fallMs ?? FALL_MS); };
export function initSummoning(helpers = {}) {
  toTable = helpers.toTable ?? toTable;
  Object.assign(S, { recs: null, chain: Promise.resolve(), lines: [] });
  try { globalThis.MalusTests?.onResult?.(E.ASKER, onTest); } catch (e) { wait(e, "the test handler"); }
  Fight.initSummonFight();
  globalThis.MalusSummon = Object.assign(S, { engine: E, records, recOf, land, aim, forCard, buttons, click, resolve, countFor, waitsOn, statusParts, rosterLine, offers, onClick, doSummon, followsOf, arrive, sweep, inSun, fight: Fight,
    register: registerSummonSettings });
  onStart(() => { S.recs = null; });      // the table changed hands: read again what was written
  const H = globalThis.Hooks;
  if (!H?.on) return;
  H.on("malusRoundEnd", (x) => { if (isTable()) inTurn(() => roundEnd(x)); });
  for (const h of ["updateCombat", "deleteCombat", "updateWorldTime"]) H.on(h, () => { if (isTable() && records().length) inTurn(async () => { await sweep(); if (h === "updateWorldTime") await sunlight(); }); });
  // somebody fell, or was put down on the tracker: the caster, or one of theirs
  for (const h of ["createActiveEffect", "updateActor", "updateCombatant", "deleteToken", "updateToken"]) H.on(h, () => { if (records().length && isTable()) soonFell(); });
  H.on("createToken", (td) => { if (isTable() && !flagOf(td) && records().some((r) => r.linked && r.actorId === td.actorId)) setTimeout(() => inTurn(() => arrive(td)), S.arriveMs ?? ARRIVE_MS); });
  H.on("updateScene", (_s, ch) => { if (ch?.active && isTable() && records().some((r) => r.hold === "mount")) inTurn(sunlight); });
}
