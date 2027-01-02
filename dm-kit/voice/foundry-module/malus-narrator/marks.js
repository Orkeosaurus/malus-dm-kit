// Malus Narrator: battlefields that remember (issue #189; brief project-files/briefs/places-that-age.md, Build 2).
// What a fight leaves on its map, and how it ages. marks-engine.js has the rules and the words; this is the Foundry half.
// - While a fight runs, the table's window notes where blood fell (a Critical Wound) and where fire or a Blast landed.
//   When the fight ends (deleteCombat of a real fight, never the round counter's), it lays them as Tiles under the tokens,
//   and records each NPC that lies dead. A dead NPC's token stays while the place is fresh (Monk's Bloodsplats draws it;
//   it can be looted and raised as before).
// - Time works only when the place is looked at again: the Scene Maker's `open`, the DM Helper's `pass` on the map that is
//   up, or `marks {op: "list"}`. Then a body that has aged a step is put away (NPC().putAway: hidden, never deleted), a
//   mark lies where it fell, and it is written in the scene's `bodies` list that Reanimate reads (summon.js), as flesh,
//   later as bones. The DM gets one line: what lies there, how old it looks.
// - The record is the scene's flag `malus-narrator.marks` {list, setting, said, keep}; each Tile has the flag
//   `malus-narrator.mark`. A rebuild takes both away with everything else; the sandbox's reset takes the flag off.
// - A player character's body is never touched, noted or put away by this file.
// The DM's word: Scene Maker `marks {op: list | keep | age | clear | clean | door | place}`. Tiles are made by the Scene
// Maker (`marks {op: "lay"}`: it knows the map's level and where a Tile's x and y sit). Campaign-neutral.
// On a mock: tools/test/marks.test.mjs. PC step: dm-kit/build-test/marks/test-marks.mjs.
import * as E from "./marks-engine.js";
import { bodyKind, rowOf, FLAG as SUMMONED } from "./summon-engine.js";
import { isCounter } from "./rounds-engine.js";

export const BUILD = E.BUILD;
const MOD = "malus-narrator", KEY = "marks", TILE = "mark";
const SPLATS = "monks-bloodsplats", SPLAT = "splat";   // the module that draws the fresh dead; our note of the splat a token had
const G = () => globalThis.game;
const NPC = () => globalThis.MalusNPC ?? {};
const isTable = () => !!globalThis.MalusFight?.tableGM?.();
const warn = (e, what) => console.warn(`Malus marks | ${what}`, e);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const rid = () => Math.random().toString(36).slice(2, 10);
const has = (a, id) => { try { return !!(a?.hasCondition?.(id) || a?.statuses?.has?.(id)); } catch { return false; } };

// notes: scene id -> what the running fight has left so far; lay, exists: set by a test
export const S = { build: BUILD, notes: new Map(), chain: Promise.resolve(), lay: null, exists: null, seen: new Map() };
export const inTurn = (fn) => { const p = S.chain.then(fn); S.chain = p.catch((e) => warn(e, "a step")); return p; };

// ---------------------------------------------------------------- the map's facts
const grid = (scene) => num(scene?.grid?.size, 100);
const perYard = (scene) => grid(scene) / (num(scene?.grid?.distance, 2) || 2);
const centreOf = (td) => { const s = grid(td?.parent), at = (k) => num(td?._source?.[k] ?? td?.[k]); return { x: at("x") + (num(td?.width, 1) * s) / 2, y: at("y") + (num(td?.height, 1) * s) / 2 }; };
const now = () => num(G()?.time?.worldTime);
function daySeconds() {
  let d = null;
  try { d = globalThis.CALENDARIA?.api?.getActiveCalendar?.()?.days ?? null; } catch { d = null; }
  d ??= G()?.time?.calendar?.days ?? {};
  return (num(d.hoursPerDay) || 24) * (num(d.minutesPerHour) || 60) * (num(d.secondsPerMinute) || 60);
}
const isPC = (a) => !!a && a.type === "character" && !a.getFlag?.("world", "fallen");
const isDead = (td) => { const a = td?.actor; if (!a) return false; if (has(a, "dead")) return true;
  return !has(a, "unconscious") && num(a.system?.status?.wounds?.value, 1) <= 0; };
const traitsOf = (a) => [...(a?.itemTypes?.trait ?? a?.items?.filter?.((i) => i.type === "trait") ?? [])].filter((i) => !i.system?.disabled).map((i) => String(i.name ?? ""));
// what a creature a spell called up leaves: most leave nothing (summon-engine's table says which stay)
const vanishes = (td) => { const f = td?.flags?.[MOD]?.[SUMMONED]; return !!f && rowOf(f.key)?.leaves !== "remains"; };
const fights = () => [...(G()?.combats ?? [])].filter((c) => !isCounter(c) && (c.started || num(c.round) > 0));
const sceneOfFight = (c) => c?.scene ?? [...(c?.combatants ?? [])].map((cb) => cb.token?.parent).find(Boolean) ?? G()?.scenes?.active ?? null;
const fightOn = (scene) => !!scene && fights().some((c) => sceneOfFight(c)?.id === scene.id);

// ---------------------------------------------------------------- the record
export const dataOf = (scene) => { const f = scene?.flags?.[MOD]?.[KEY]; return { list: [...(f?.list ?? [])], setting: f?.setting ?? null, said: !!f?.said, keep: f?.keep ?? null }; };
const bodiesOf = (scene) => [...(scene?.flags?.[MOD]?.bodies ?? [])];
// is the mark still there as it was left? Not a body raised, healed or taken off the map since, nor remains a Reanimate
// raised from the `bodies` list (summon.js takes its entry off). Asked before every write, so none of them comes back.
const lying = (scene, m) => { if (m.kind !== "body") return true;
  if (m.token) { const td = scene.tokens?.get?.(m.token); return !!td && !td.hidden && !NPC().isGone?.(td) && isDead(td); }
  return !E.raisedAs(m) || bodiesOf(scene).some((b) => b.id === m.id); };
// the record with those taken out -> {d, lost}
const sound = (scene) => { const d = dataOf(scene), lost = d.list.filter((m) => !lying(scene, m)); return { d: { ...d, list: d.list.filter((m) => lying(scene, m)) }, lost }; };
// one write for the marks and the bodies Reanimate may raise of them (summon.js's own entries, with no `mark`, are left alone)
async function write(scene, d) {
  const ours = d.list.filter((m) => E.raisedAs(m)).map((m) => ({ id: m.id, n: 1, kind: E.raisedAs(m), x: m.x, y: m.y, where: m.name ?? null, mark: true }));
  const bodies = [...bodiesOf(scene).filter((b) => !b.mark), ...ours];
  const empty = !d.list.length && !d.said && !d.keep;
  await scene.update({ [`flags.${MOD}.bodies`]: bodies, ...(empty ? { [`flags.${MOD}.-=${KEY}`]: null } : { [`flags.${MOD}.${KEY}`]: { list: d.list, setting: d.setting, said: d.said, keep: d.keep } }) }, { malusMarks: true });
}

// ---------------------------------------------------------------- the Tiles
async function exists(src) {
  if (S.exists) return S.exists(src);
  if (!S.seen.has(src)) S.seen.set(src, (async () => { try { return (await fetch(src, { method: "HEAD" })).ok; } catch { return false; } })());
  return S.seen.get(src);
}
// the first of a look's pictures that is there | null
async function pictureOf(look) { for (const src of look?.src ?? []) if (await exists(src)) return src; return null; }
async function tileFor(scene, m) {
  const look = E.lookOf(m), src = await pictureOf(look);
  if (!src) return null;
  const s = grid(scene);
  return { x: Math.round(m.x), y: Math.round(m.y), width: Math.round(look.w * s), height: Math.round(look.h * s), src, tint: look.tint, alpha: look.alpha, rotation: look.rotation, mark: { id: m.id, kind: m.kind } };
}
const tintOf = (tile) => { const c = tile?.texture?.tint; return String(c?.css ?? c ?? "#ffffff").toLowerCase(); };
async function sceneMaker(scene, args) {
  if (S.lay) return S.lay(scene, args);
  const m = G()?.macros?.getName?.("Scene Maker");
  if (!m) return { error: "there is no Scene Maker macro to lay them with" };
  try { return JSON.parse(String(await m.execute({ args: { action: "marks", op: "lay", sceneId: scene.id, ...args } }))); }
  catch (e) { return { error: String(e?.message ?? e).slice(0, 120) }; }
}
// lay, change or lift each mark's Tile so that it shows the mark's stage; sets m.tile. A picture the PC does not have is
// left out: the mark and its words stay.
async function draw(scene, marks, lifted = []) {
  const make = [], change = [], lift = lifted.map((m) => m.tile).filter((id) => id && scene.tiles?.get?.(id));
  for (const m of marks) {
    const t = await tileFor(scene, m), tile = m.tile ? scene.tiles?.get?.(m.tile) : null;
    if (!t) { if (tile) lift.push(tile.id); m.tile = null; continue; }
    if (!tile) { make.push({ m, t }); continue; }
    if (tile.texture?.src !== t.src || num(tile.alpha, 1) !== t.alpha || tile.width !== t.width || tile.height !== t.height || tintOf(tile) !== (t.tint ?? "#ffffff"))
      change.push({ _id: tile.id, width: t.width, height: t.height, alpha: t.alpha, "texture.src": t.src, "texture.tint": t.tint ?? "#ffffff" });
  }
  if (lift.length) { try { await scene.deleteEmbeddedDocuments("Tile", [...new Set(lift)]); } catch (e) { warn(e, "marks lifted"); } }
  if (change.length) { try { await scene.updateEmbeddedDocuments("Tile", change); } catch (e) { warn(e, "marks changed"); } }
  if (make.length) {
    const r = await sceneMaker(scene, { tiles: make.map((x) => x.t) });
    if (r?.error) warn(r.error, "marks not laid");
    // each new Tile carries its mark's id: pair them by that, never by the order the ids came back in (a PC run once had two swapped)
    const fresh = new Set(r?.ids ?? []), mine = (id) => scene.tiles?.find?.((t) => fresh.has(t.id) && t.flags?.[MOD]?.mark?.id === id)?.id;
    for (const [i, x] of make.entries()) x.m.tile = mine(x.m.id) ?? r?.ids?.[i] ?? null;
  }
}

// ---------------------------------------------------------------- while a fight runs
// a blood pool or a scorch at a point of a map where a fight is on; kept until the fight ends (a reload of the table's
// window in the middle of a fight forgets them: the bodies are still found)
export function note(scene, kind, p, { r = null } = {}) {
  if (!isTable() || !scene || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !fightOn(scene)) return false;
  const list = S.notes.get(scene.id) ?? [], reach = kind === "scorch" ? Math.max(1, num(r, 1)) * perYard(scene) : grid(scene) * 0.75;
  if (E.near(list, kind, p, reach)) return false;
  list.push({ kind, x: Math.round(p.x), y: Math.round(p.y), t: now(), ...(r ? { r: Math.min(8, num(r, 1)) } : {}) });
  S.notes.set(scene.id, list);
  return true;
}
const tokensOf = (actor) => fights().map(sceneOfFight).filter(Boolean).flatMap((sc) => [...(sc.tokens ?? [])].filter((t) => t.actor === actor || (t.actorLink && t.actorId === actor?.id)));
const FIERY = /\b(?:fire|flame|flaming|burn|blaz|scorch|inferno|conflagration|aqshy|pyre|cinder)/i;
const fiery = (x) => FIERY.test(`${typeof x?.item === "string" ? x.item : x?.item?.name ?? ""} ${x?.type ?? ""} ${x?.lore ?? x?.item?.system?.lore?.value ?? ""}`);
const pointOf = (s) => (s?.to && Number.isFinite(s.to.x) ? s.to : s?.at && Number.isFinite(s.at.x) ? s.at : Number.isFinite(s?.x) ? s : null);

// ---------------------------------------------------------------- the fight ends
export async function lay(combat) {
  const scene = sceneOfFight(combat);
  if (!scene) return null;
  const { d, lost } = sound(scene), t = now(), fresh = [];
  for (const cb of combat?.combatants ?? []) {
    const td = cb.token ?? scene.tokens?.get?.(cb.tokenId);
    if (!td?.actor || td.parent?.id !== scene.id || isPC(td.actor) || td.actor.type === "vehicle") continue;
    if (td.hidden || NPC().isGone?.(td) || !isDead(td) || vanishes(td) || d.list.some((m) => m.token === td.id)) continue;
    const traits = traitsOf(td.actor), kind = bodyKind({ name: `${td.name} ${td.actor.name ?? ""}`, species: String(td.actor.system?.details?.species?.value ?? ""), traits });
    if (!kind) continue;
    const c = centreOf(td);
    fresh.push({ id: rid(), kind: "body", x: Math.round(c.x), y: Math.round(c.y), t, stage: "fresh", tile: null, token: td.id, name: td.name, body: kind,
      beast: traits.some((n) => /^bestial\b/i.test(n)), size: Math.max(1, num(td.width, 1)), img: td.texture?.src ?? null });
  }
  for (const n of S.notes.get(scene.id) ?? []) {
    const reach = n.kind === "scorch" ? Math.max(1, num(n.r, 1)) * perYard(scene) : grid(scene) * 0.75;
    if (E.near([...d.list, ...fresh].filter((m) => m.stage === E.firstStage(n.kind)), n.kind, n, reach)) continue;
    fresh.push({ id: rid(), ...n, t, stage: E.firstStage(n.kind), tile: null });
  }
  S.notes.delete(scene.id);
  if (!fresh.length && !lost.length) return null;
  const { keep, drop } = E.trim([...d.list, ...fresh]);
  await draw(scene, keep.filter((m) => !m.tile && E.lookOf(m)), [...drop, ...lost]);
  await write(scene, { ...d, list: keep });
  return { scene, laid: fresh.filter((m) => keep.includes(m)), dropped: drop };
}

// ---------------------------------------------------------------- the place is looked at again
// what the scene says of the place: the Scene Maker's `open` writes `peopled` there, read off the catalogue's words for the map
const factsOf = (scene) => { const f = scene?.flags?.world?.sceneMaker ?? {}; return { indoor: !!f.indoor, underground: !!f.underground, make: f.make ?? null, town: !!f.town, ...(typeof f.peopled === "boolean" ? { peopled: f.peopled } : {}) }; };
const settingFor = (scene, d) => (d.said && d.setting ? d.setting : E.settingOf(factsOf(scene)));
async function away(td, way) {
  try { if (NPC().putAway) await NPC().putAway(td, { by: "marks", way }); else await td.update({ hidden: true }); }
  catch (e) { warn(e, "a body put away"); return false; }
  await noSplat(td);
  return true;
}
// A Gamemaster's window still draws a hidden token faintly, and Monk's Bloodsplats its fresh red splat with it, over bones a
// year old (#212). So a body put away is given that module's own kind "none", and gets its own kind back when it comes back.
async function noSplat(td) {
  if (!G()?.modules?.get?.(SPLATS)?.active || typeof td.flags?.[MOD]?.[SPLAT] === "string") return;
  const own = td.flags?.[SPLATS]?.["bloodsplat-type"] ?? "";
  try { await td.update({ [`flags.${MOD}.${SPLAT}`]: own, [`flags.${SPLATS}.bloodsplat-type`]: "none" }); } catch (e) { warn(e, "a splat taken off"); }
}
async function ownSplat(td) {
  const own = td.flags?.[MOD]?.[SPLAT];
  if (typeof own !== "string") return;
  await td.update({ [`flags.${MOD}.-=${SPLAT}`]: null, ...(own ? { [`flags.${SPLATS}.bloodsplat-type`]: own } : { [`flags.${SPLATS}.-=bloodsplat-type`]: null }) });
}
// Time's work on this map, and the DM's one line for it ("" when nothing of a fight is here).
export async function returned(scene, { quiet = false } = {}) {
  if (!scene) return "";
  const { d, lost } = sound(scene), setting = settingFor(scene, d), here = d.list;
  if (!here.length && !lost.length) return "";
  const day = daySeconds(), t = now();
  const aged = d.keep ? { marks: here, changed: [], gone: [] } : E.age(here, { now: t, day, setting });
  let put = 0;
  for (const m of [...aged.marks, ...aged.gone]) {
    if (m.kind !== "body" || !m.token || (aged.marks.includes(m) && m.stage === "fresh")) continue;
    const td = scene.tokens?.get?.(m.token);
    if (td) { const c = centreOf(td); m.x = Math.round(c.x); m.y = Math.round(c.y); if (await away(td, setting === "peopled" ? "taken away after the fight" : "left where it fell")) put++; }
    m.token = null;
  }
  const changed = aged.changed.length || aged.gone.length || lost.length || setting !== d.setting || aged.marks.some((m) => !m.tile && E.lookOf(m));
  if (changed) {
    await draw(scene, aged.marks.filter((m) => E.lookOf(m)), [...aged.gone, ...lost]);
    await write(scene, { ...d, setting, list: aged.marks });
  }
  return quiet ? "" : E.lineFor(aged.marks, { now: t, day, setting, gone: aged.gone, put, kept: d.keep?.why ?? null });
}

// ---------------------------------------------------------------- the DM's word (the Scene Maker's `marks`)
// a: {op, sceneId, why?, people?, point?: {x, y}, name?, opened?}
export async function action(a = {}) {
  const scene = G()?.scenes?.get?.(a.sceneId) ?? G()?.scenes?.active ?? null, op = String(a.op ?? "list").trim().toLowerCase();
  if (!scene) return "marks: no such map";
  return inTurn(async () => {
    const { d, lost } = sound(scene), why = String(a.why ?? "").trim() || "the DM's word";
    if (lost.length) await draw(scene, [], lost);
    switch (op) {
      case "list": {
        const line = await returned(scene), n = dataOf(scene);
        return line ? `${line}\n${E.settingWords(n.setting ?? settingFor(scene, n), n.said)}` : `Nothing of a fight lies on "${scene.name}".`;
      }
      case "keep":
        await write(scene, { ...d, keep: { why } });
        return `Kept: what lies on "${scene.name}" stays as it is, whatever time passes (${why}). marks {op: "age"} lets time at it again.`;
      case "age": {
        await write(scene, { ...d, keep: null });
        return (await returned(scene)) || `Nothing of a fight lies on "${scene.name}".`;
      }
      case "place": {
        if (typeof a.people !== "boolean") return 'marks {op: "place"} needs people: true (somebody lives here and cleans up) or false.';
        const f = factsOf(scene), setting = a.people ? "peopled" : f.indoor || f.underground ? "roof" : "wild";
        await write(scene, { ...d, setting, said: true });
        return `${E.settingWords(setting, true)} ${(await returned(scene)) || ""}`.trim();
      }
      case "clear":
      case "clean": {
        // clear: everything is gone. clean: as people would leave it: the dead and the wreckage out, the stains left.
        const stays = op === "clean" ? d.list.filter((m) => E.SMALL.includes(m.kind)).map((m) => ({ ...m, stage: m.kind === "blood" ? "stain" : "faded" })) : [];
        const goes = d.list.filter((m) => op === "clear" || !E.SMALL.includes(m.kind));
        let put = 0;
        for (const m of goes) { const td = m.token ? scene.tokens?.get?.(m.token) : null; if (td && !isPC(td.actor) && !td.hidden && isDead(td) && await away(td, op === "clean" ? "taken away after the fight" : "cleared away")) put++; }
        await draw(scene, stays, goes);
        await write(scene, { ...d, keep: null, list: stays });
        const what = op === "clear" ? `Cleared: nothing of a fight lies on "${scene.name}" now` : `Cleaned up on "${scene.name}": the dead and the wreckage are gone${stays.length ? ", the stains are left" : ""}`;
        return `${what} (${why}).${put ? ` ${put} dead token${put === 1 ? "" : "s"} put away, not deleted.` : ""}`;
      }
      case "door": {
        const p = a.point;
        if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return 'marks {op: "door"} needs at: the door, a spot or a token it is by.';
        if (E.near(d.list, "door", p, grid(scene))) return "A broken door is marked there already.";
        const m = { id: rid(), kind: "door", x: Math.round(p.x), y: Math.round(p.y), t: now(), stage: E.firstStage("door"), tile: null, name: a.name ?? null };
        const { keep, drop } = E.trim([...d.list, m]);
        await draw(scene, keep.filter((x) => !x.tile && E.lookOf(x)), drop);
        await write(scene, { ...d, list: keep });
        return `Marked: a door broken${a.name ? ` at ${a.name}` : ""}${a.opened ? "; it stands open" : ""}. Its splinters lie there until somebody clears them${m.tile ? "" : " (the packs' picture for them is not on this PC: nothing is drawn)"}.`;
      }
      default:
        return 'marks: op is list | keep {why} | age | clear {why} | clean {why} | door {at} | place {people: true | false}.';
    }
  });
}

// ---------------------------------------------------------------- start
export function initMarks() {
  if (globalThis.MalusMarks) return globalThis.MalusMarks;
  globalThis.MalusMarks = { BUILD, S, engine: E, action, returned: (scene, o) => inTurn(() => returned(scene, o)), lay: (c) => inTurn(() => lay(c)), note, dataOf };
  const H = globalThis.Hooks;
  if (!H?.on) return globalThis.MalusMarks;
  const safe = (what, fn) => (...xs) => { try { if (isTable()) fn(...xs); } catch (e) { warn(e, what); } };
  // blood where a Critical Wound was dealt: the system puts it on the sheet as an item
  H.on("createItem", safe("a Critical Wound", (item) => { if (item?.type !== "critical" || item.parent?.documentName !== "Actor") return;
    for (const td of tokensOf(item.parent)) note(td.parent, "blood", centreOf(td)); }));
  // a scorch where somebody caught fire, where a fiery Breath or spell landed, and where a Blast went off
  H.on("createActiveEffect", safe("Ablaze", (fx) => { if (!fx?.statuses?.has?.("ablaze") || fx.parent?.documentName !== "Actor") return;
    for (const td of tokensOf(fx.parent)) note(td.parent, "scorch", centreOf(td), { r: 1 }); }));
  H.on("malusAreaBlow", safe("a Breath", (x) => { if (x?.kind !== "breath" || !fiery(x)) return;
    const sc = G()?.scenes?.get?.(x.sceneId), td = sc?.tokens?.get?.(x.from); note(sc, "scorch", pointOf(x) ?? (td ? centreOf(td) : null), { r: x.r ?? 2 }); }));
  H.on("malusAreaLands", safe("a spell's area", (x) => { if (x?.what !== "area" || !fiery(x)) return;
    note(G()?.scenes?.get?.(x.sceneId), "scorch", pointOf(x.shape), { r: x.shape?.r ?? 2 }); }));
  H.on("malusBlast", safe("a Blast", (x) => note(G()?.scenes?.get?.(x?.sceneId), "scorch", pointOf(x), { r: x?.rating ?? 2 })));
  // a body that was put away stands on the map again (raised, or the DM brought it back): it bleeds as any other
  H.on("updateToken", safe("a body back", (td, change) => { if (change?.hidden === false) ownSplat(td).catch((e) => warn(e, "a splat given back")); }));
  H.on("deleteCombat", (c) => { if (isTable() && !isCounter(c)) inTurn(() => lay(c)).catch((e) => warn(e, "a fight's end")); });
  console.log("Malus DM | battlefields that remember ready");
  return globalThis.MalusMarks;
}
