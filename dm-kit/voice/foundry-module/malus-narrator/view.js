// Malus Narrator: what a PC can see, read from the map (issue #25, Build 3, 2026-11-21; brief
// project-files/briefs/dm-in-chat.md, "Build 3: the DM says what the players see").
// inview.js makes the words (pure, tested); this file reads Foundry:
//   - sightOf(actor): on the sender's own window, which tokens its screen shows right now (token.isVisible), while
//     it looks at the map its PC's token is on. A Gamemaster window sees everything, so it sends none.
//   - viewOf(sight, cards): in any window, the view inview.js turns into words: every other token on that map with
//     its distance and direction, what the party believes of it (the token looks, looks-engine.js), why it is out
//     of view, the doors and the Scene Maker's named ways in. With no screen list, the walls-only test (watch.js's
//     clearSight) stands in: darkness and carried light stay the DM's to judge.
//   - attachView(body): panel.js calls it in the window that reaches the bridge (the sender's own on the bridge's PC,
//     else the table GM window relaying a player's line), so the DM gets the "In view" block with the line.
//   - tableViews(): every PC's block on the active scene, walls only, for watch.js's state post (a fight starting).
//   - tableTalkers(): whoever a PC can see there, by shown name, actor, species and career, for the same post (#206).
// Left out on the travel maps (and a book town's tied map) and the GM screen scenes. Campaign-neutral.
import * as V from "./inview.js";
import * as E from "./looks-engine.js";
import { isPC } from "./party.js";

const BRIDGE = "http://127.0.0.1:30777";
const DOWN = ["dead", "unconscious", "prone"];
const DOOR = ["closed", "open", "locked"];            // wall.ds
const SECRET = () => globalThis.CONST?.WALL_DOOR_TYPES?.SECRET ?? 2;   // a secret door, never shown to players
const SHOWN = [30, 50];                               // TOKEN_DISPLAY_MODES HOVER, ALWAYS: a name players can read
const DOOR_YD = 30;
const NO_PICTURES = { pictures: [] };                 // the looks engine only has to say known or stranger here
let looksIndex = null;
const noCopy = (s) => String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim();
const modeOf = (s) => (s?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign");
export const viewless = (s) => !s || !!s.flags?.world?.travel || /^\s*GM Screen\b/i.test(s.name ?? "");
const perPx = (s) => (Number(s?.grid?.distance) || 2) / (Number(s?.grid?.size) || 100);
const centre = (t, s) => {                            // the stored place: a covered window draws no walk to its end (#133)
  const g = Number(s?.grid?.size) || 100, on = { ...t._source };
  return { x: (on.x ?? t.x) + (on.width ?? t.width ?? 1) * g / 2, y: (on.y ?? t.y) + (on.height ?? t.height ?? 1) * g / 2 };
};
// in reach, or how many yards, by the fights' own measure (npc.js apart)
function howFar(a, b) {
  try { const d = globalThis.MalusNPC?.apart?.(a, b); return d ? { reach: d.reach, yd: d.yards } : {}; } catch { return {}; }
}
const helper = () => globalThis.DMHelperWatch ?? {};
function clear(scene, a, b) {
  try { return helper().clearSight ? helper().clearSight(scene, a, b) : true; } catch { return true; }
}
function placeLabel(scene, p, elevation) {
  try { const l = helper().placeOf?.(scene, p, elevation ?? 0) ?? ""; return /^(in|near) "/.test(l) ? l : null; } catch { return null; }
}

// ---------- the sender's own screen ----------
export function sightOf(actor, user = game.user) {
  if (!actor) return null;
  const viewed = canvas?.scene ?? null;
  const own = viewed?.tokens?.find((t) => t.actorId === actor.id) ?? null;
  const seen = own && !user.isGM && canvas?.tokens?.placeables
    ? canvas.tokens.placeables.filter((p) => p.document?.id !== own.id && (p.isVisible ?? p.visible)).map((p) => p.document.id)
    : null;
  return { pc: noCopy(actor.name), player: user.isGM ? null : user.name, actor: actor.id, scene: viewed?.id ?? null, seen };
}

// ---------- what the party believes of a token (token looks) ----------
function lookOf(t, cards) {
  const f = t.getFlag?.("world", E.FLAG) ?? null;
  if (!f || f.untied) return {};
  const card = f.card && cards?.get ? cards.get(String(f.card)) ?? null : null;
  looksIndex ??= E.index(NO_PICTURES);
  const look = E.tokenLook({ id: t.id, name: t.name, isPC: false, flag: f, protoImg: null }, card, looksIndex, {});
  return { state: look?.state ?? null, real: card?.name ?? null };
}

// ---------- doors and the named ways in ----------
let catalogue = null, catalogueAt = 0;
export async function loadCatalogue() {
  if (catalogue && Date.now() - catalogueAt < 300e3) return catalogue;
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/map-catalogue.json?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) { catalogue = (await r.json()).maps ?? []; catalogueAt = Date.now(); }
  } catch { /* keep the last one */ }
  return catalogue;
}
function waysIn(scene) {
  const f = scene.getFlag?.("world", "sceneMaker") ?? null;
  if (!f) return [];
  const rec = (f.map && catalogue?.find((m) => m.id === f.map)) || f.rec || null;
  const d = scene.dimensions ?? { sceneX: 0, sceneY: 0 };
  return (rec?.ways_in ?? []).filter((w) => Array.isArray(w.at)).map((w) => ({ name: w.name, p: { x: d.sceneX + Number(w.at[0]), y: d.sceneY + Number(w.at[1]) } }));
}
function exitsOf(scene, a, k, forPlayer) {
  const out = [];
  for (const w of scene.walls ?? []) {
    if (!w.door || (forPlayer && w.door === SECRET())) continue;
    const m = { x: (w.c[0] + w.c[2]) / 2, y: (w.c[1] + w.c[3]) / 2 };
    const dx = (m.x - a.x) * k, dy = (m.y - a.y) * k;
    if (Math.hypot(dx, dy) > DOOR_YD) continue;
    const named = forPlayer ? null : w.getFlag?.("world", "dmHelperName");   // the DM's own label for the door
    out.push({ name: named || (w.door === SECRET() ? "secret door" : "door"), dx, dy,
      door: DOOR[w.ds] ?? "closed", seen: clear(scene, a, m), ...(w.door === SECRET() ? { secret: true } : {}) });
  }
  for (const w of waysIn(scene)) out.push({ name: w.name, dx: (w.p.x - a.x) * k, dy: (w.p.y - a.y) * k, seen: clear(scene, a, w.p) });
  return out;
}

// ---------- the view ----------
// sight: {pc, player, actor, scene, seen}; cards: the NPC cards of that space (a Map by slug), or null.
// forPlayer: the /look card on the player's own window: no secret doors, no place labels (a region's name can be
// the DM's own), and "Someone" for a token whose name players cannot read.
export function viewOf(sight, cards = null, { forPlayer = false } = {}) {
  if (!sight?.actor) return null;
  const find = (s) => s?.tokens?.find((t) => t.actorId === sight.actor) ?? null;
  let scene = game.scenes.get(sight.scene) ?? null, me = viewless(scene) ? null : find(scene), seen = sight.seen;
  if (!me) {                                   // looking elsewhere: the map the table is on, if the PC is there
    const act = game.scenes.active;
    if (!viewless(act) && find(act)) { scene = act; me = find(act); seen = null; }
  }
  const base = { pc: sight.pc, player: sight.player, source: Array.isArray(seen) ? "screen" : "walls" };
  if (!me) return viewless(scene) ? null : { ...base, noToken: true };
  const k = perPx(scene), a = centre(me, scene), others = [];
  for (const t of scene.tokens) {
    if (t.id === me.id) continue;
    const b = centre(t, scene), open = clear(scene, a, b);
    const isSeen = Array.isArray(seen) ? seen.includes(t.id) : (!t.hidden && open);
    const x = t.actorId ? game.actors.get(t.actorId) : null;
    const pc = !!x && isPC(x);
    const statuses = t.actor?.statuses;
    const name = pc ? noCopy(t.name) : !forPlayer || SHOWN.includes(t.displayName) || t.isOwner ? t.name : "Someone";
    others.push({ name, pc, dx: (b.x - a.x) * k, dy: (b.y - a.y) * k, ...howFar(me, t), seen: isSeen,
      why: isSeen ? undefined : t.hidden ? "hidden" : !open ? "wall" : undefined,
      at: forPlayer ? null : placeLabel(scene, b, t.elevation), down: DOWN.filter((s) => statuses?.has?.(s)),
      ...(pc ? {} : lookOf(t, cards)) });
  }
  let lights = [];
  if (!forPlayer) { try { lights = globalThis.MalusLights?.onScene?.(scene) ?? []; } catch { /* lights not loaded */ } }   // the DM's "Lights:" line
  return { ...base, others, exits: exitsOf(scene, a, k, forPlayer), lights };
}

// ---------- the NPC cards (for real names and who is known) ----------
const fetched = { campaign: null, tutorial: null }, fetchedAt = {};
async function cardsFor(mode) {
  const live = globalThis.MalusLooks?.cards?.(mode);
  if (live) return live;
  if (fetched[mode] && Date.now() - (fetchedAt[mode] ?? 0) < 5000) return fetched[mode];
  try {
    const r = await fetch(`${BRIDGE}/looks?mode=${mode}`, { cache: "no-store" });
    if (r.ok) { fetched[mode] = new Map(((await r.json()).cards ?? []).map((c) => [c.slug, c])); fetchedAt[mode] = Date.now(); }
  } catch { /* no bridge in this window */ }
  return fetched[mode];
}

// The window that reaches the bridge turns the sender's sight into the DM's block. Never throws: a line is never
// lost to this.
export async function attachView(body) {
  if (!body?.sight) return body;
  const { sight, view, ...rest } = body;              // made here from the sight, never taken ready-made
  try {
    const scene = game.scenes.get(sight.scene) ?? game.scenes.active;
    const [cards] = await Promise.all([cardsFor(rest.mode ?? modeOf(scene)), loadCatalogue()]);
    const v = viewOf(sight, cards);
    if (v) rest.view = V.inViewBlock(v);
  } catch (e) { console.warn("Malus DM | in view", e); }
  return rest;
}

// Every PC's block on the active scene, walls only (the table GM window, for its state post). Sync: the cards the
// token looks already hold, the catalogue already loaded.
export function tableViews() {
  const scene = game.scenes.active;
  if (viewless(scene)) return {};
  const cards = globalThis.MalusLooks?.cards?.(modeOf(scene)) ?? null, out = {};
  for (const t of scene.tokens) {
    const x = t.actorId ? game.actors.get(t.actorId) : null;
    if (!x || !isPC(x)) continue;
    const pc = noCopy(x.name);
    const v = viewOf({ pc, player: null, actor: x.id, scene: scene.id, seen: null }, cards);
    if (v) out[pc] = V.inViewBlock(v);
  }
  return out;
}

// Whoever a PC on the active scene can see (walls only), for the bridge's speech entries (#206): the table GM
// window's state post carries it. Species and career as the WFRP4e sheet has them.
export function tableTalkers() {
  const scene = game.scenes.active;
  if (viewless(scene)) return [];
  const pcs = [], rows = [];
  for (const t of scene.tokens) {
    const x = t.actorId ? game.actors.get(t.actorId) : null;
    if (x && isPC(x)) pcs.push(centre(t, scene));
  }
  for (const t of scene.tokens) {
    const x = t.actor ?? (t.actorId ? game.actors.get(t.actorId) : null);
    if (!x) continue;
    const b = centre(t, scene), d = x.system?.details ?? {};
    rows.push({ name: t.name, actor: x.name, pc: isPC(x), hidden: !!t.hidden, down: [...(x.statuses ?? [])],
      seen: pcs.some((a) => clear(scene, a, b)),
      species: [d.species?.value, d.species?.subspecies].filter(Boolean).join(" "),
      career: x.currentCareer?.name ?? (typeof d.career?.value === "string" ? d.career.value : "") });
  }
  return V.talkers(rows);
}

export function initView() {
  loadCatalogue();
  globalThis.MalusView = { build: "in-view 2027-01-02 talkers (#206)", sightOf, viewOf, attachView, tableViews, tableTalkers, block: V.inViewBlock, card: V.lookCard };
}
