// Malus DM Helper: eyes on the table (2026-11-17).
// On the table GM's client only (the active GM login that isn't "Claude"), this turns the changes
// that matter into small JSON events and posts them to the DM bridge (POST /observe), about once
// a second while there is something to send and every 15 s as a heartbeat. The bridge gives the
// DM a digest of them at the top of its next prompt, and an alert turn when a watch trips.
// Watches are the DM's own tripwires, set with the DM Helper macro's `watch` action and stored on
// the GM-only "DM Helper" journal (flag world.dmHelperWatches), or for the test sandbox on
// "DM Helper (Sandbox)" (2026-11-19). Both are read here; each watch is marked fired on its own
// journal. They are evaluated here, because the browser has the geometry. Players never see them.
// Campaign-neutral: no scene, actor or plot name in this file.
//
// Everything the "Claude" login does is ignored (other threads build scenes through it), unless
// the test switch is on: DMHelperWatch.test = true here, or the journal flag
// world.dmHelperWatchTest = <time in ms until which it is on>, set from any GM client.
// Leave log.js alone: it is the record; this is the DM's live view.
// upkeep.js hands its ready-made lines (offstage clocks, wages) to DMHelperWatch.say().
// NPC state (issue #24, npc.js): a vital or condition watch with a tokenId is that one token's (unlinked tokens share
// an actor, so a name would match every Bandit); a token move or door change made with the option malusNpc: "dm" is the
// DM's own "> Move:" line run on the table GM's window, so it counts as the DM's own doing, like a tool call. One made
// with malusNpc: "routine" is an NPC's routine walking (routines.js, Build 2): posted only when it trips a watch.
// Each post also carries the table's state (tableState: active scene, its mode, when it became active, a fight on
// it, world time, every PC's "In view" block there): the bridge uses it for alerts and nudges per mode, for when to
// refresh the DM's conversation, and for when the table must be told what the characters see (scene.py).
import { setTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import { playsNameOf } from "./party.js";
import { isFight } from "./rounds-engine.js";   // the round counter (#75 Build 2) is no fight
const BRIDGE = "http://127.0.0.1:30777";
// yards a pixel by the scene's own scale on a map in yards (square grid build 2026-11-30: ready maps run 50 to 256 px a
// square); 2 yd per 100 px otherwise, as before (a travel map's scale is in miles)
const ypp = (scene) => { const d = Number(scene?.grid?.distance), z = Number(scene?.grid?.size); return d > 0 && z > 0 && /^(yd|yds|yard|yards)$/i.test(String(scene?.grid?.units ?? "").trim()) ? d / z : 2 / 100; };
const NOTE_RANGE_YD = 10;
const JOURNALS = ["DM Helper", "DM Helper (Sandbox)"];   // the campaign's and the sandbox's (space.js)
const FLUSH_MS = 1000, HEARTBEAT_MS = 15000, PENDING_MS = 60000;
const VITALS = ["wounds", "fortune", "fate", "resolve", "resilience", "corruption"];
const SKIP_ITEMS = new Set(["skill", "talent", "career", "extendedTest", "vehicleMod", "vehicleRole"]);
const DOOR = ["closed", "open", "locked"];
const VERB = { open: "opened", closed: "closed", locked: "locked" };

let queue = [], sending = false, lastSent = 0, localTest = false, testUntil = 0;
let sceneAt = null;                        // when the active scene last changed (seconds), for the bridge
let watches = [];
const doorState = new Map();          // wall uuid -> ds
const vitalState = new Map();         // actor uuid -> {field: value}
const lastPos = new Map();            // token uuid -> {x, y}
const nearIn = new Map();             // watch id -> Set of token ids within range
const pending = new Map();            // watch id -> when it was tagged (until the bridge answers)

const isTest = () => localTest || testUntil > Date.now();
const yd = (px, scene) => Math.round(px * ypp(scene) * 10) / 10;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const named = (have, want) => { const h = lc(have), w = lc(want); return !!w && (h === w || h.startsWith(w)); };

// ---------- who did it, which conversation ----------
function ignored(userId) {
  const u = game.users.get(userId);
  return u?.name === "Claude" && !isTest();
}
function stamp(kind, userId, extra, opts = null) {
  const u = game.users.get(userId);
  const claude = u?.name === "Claude";
  if (dmOwn(opts)) return { kind, t: Date.now() / 1000, by: "Claude", gm: false, ...extra };   // the bridge leaves it out
  // an NPC's routine walking (routines.js, #24 Build 2): no news, but a watch it trips still reaches the DM
  if (routineOwn(opts)) return { kind, t: Date.now() / 1000, by: "DM Helper", gm: false, routine: true, ...extra };
  return { kind, t: Date.now() / 1000, by: claude ? "Claude (test)" : (u?.name ?? "system"),
    gm: claude ? false : !!u?.isGM, ...extra };
}
// an unlinked token's own actor goes by its token's name ("Bandit 2", not the stat block's "Human")
const actorName = (actor) => (actor?.isToken && actor.token?.name) || actor?.name;
// a change made by the DM's own "> Move:" line (npc.js, scene-maker.js move)
export const dmOwn = (opts) => opts?.malusNpc === "dm";
// a move or door change made by an NPC's routine (routines.js: the Scene Maker's move with by: "routine")
export const routineOwn = (opts) => opts?.malusNpc === "routine";
const sceneMode = (scene) => (scene?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign");
function actorMode(actor) {
  if (actor?.getFlag?.("world", "tutorialCopy")) return "tutorial";
  const scene = actor?.token?.parent;
  return scene ? sceneMode(scene) : "campaign";
}
// "PC" = a character owned by at least one player (non-GM) login.
function isPC(actor) {
  if (!actor || actor.type !== "character" || actor.getFlag?.("world", "fallen")) return false;
  return game.users.some((u) => !u.isGM && actor.testUserPermission(u, "OWNER"));
}

// ---------- geometry and labels ----------
function centre(td, pos = td._source ?? td) {
  const size = td.parent?.grid?.size ?? 100;
  return { x: pos.x + (td.width ?? 1) * size / 2, y: pos.y + (td.height ?? 1) * size / 2 };
}
const defaultRegionName = (n) => !n || /^region( \(\d+\)| \d+)?$/i.test(n.trim());
function regionsAt(scene, pt, elevation = 0) {
  const out = [];
  for (const r of scene?.regions ?? []) {
    try { if (r.testPoint({ x: pt.x, y: pt.y, elevation })) out.push(r); } catch {}
  }
  return out;
}
function noteLabel(n) {
  const entry = game.journal.get(n.entryId);
  return n.text || entry?.pages?.get(n.pageId)?.name || entry?.name || "";
}
// Where a point is, in words: the Regions it is inside; else the nearest map Note within 10 yd;
// else coordinates in yards.
function placeOf(scene, pt, elevation = 0) {
  const regs = regionsAt(scene, pt, elevation).map((r) => r.name).filter((n) => !defaultRegionName(n));
  if (regs.length) return "in " + regs.map((n) => `"${n}"`).join(", ");
  let best = null;
  for (const n of scene?.notes ?? []) {
    const label = noteLabel(n);
    if (!label) continue;
    const d = Math.hypot(n.x - pt.x, n.y - pt.y) * ypp(scene);
    if (d <= NOTE_RANGE_YD && (!best || d < best.d)) best = { d, label };
  }
  if (best) return `near "${best.label}"`;
  return `at (${yd(pt.x, scene)}, ${yd(pt.y, scene)}) yd`;
}
const where = (td, pos) => placeOf(td.parent, centre(td, pos ?? td._source ?? td), td.elevation ?? 0);
function doorLabel(wall) {
  const n = wall?.getFlag?.("world", "dmHelperName");
  if (n) return n;
  const c = wall?.c ?? [0, 0, 0, 0];
  return `door at (${yd((c[0] + c[2]) / 2, wall?.parent)}, ${yd((c[1] + c[3]) / 2, wall?.parent)})`;
}
// True if nothing that blocks sight stands between a and b (open doors don't block).
function clearSight(scene, a, b) {
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  for (const w of scene?.walls ?? []) {
    if (!w.sight) continue;
    if (w.door && w.ds === 1) continue;
    const c = { x: w.c[0], y: w.c[1] }, d = { x: w.c[2], y: w.c[3] };
    const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return false;
  }
  return true;
}
const distYd = (a, b, scene) => Math.hypot(a.x - b.x, a.y - b.y) * ypp(scene);

// ---------- watches ----------
function readWatches() {
  watches = [];
  testUntil = 0;
  for (const name of JOURNALS) {
    const j = game.journal.getName(name);
    for (const w of foundry.utils.deepClone(j?.getFlag("world", "dmHelperWatches") ?? [])) watches.push({ ...w, _journal: name });
    testUntil = Math.max(testUntil, Number(j?.getFlag("world", "dmHelperWatchTest") ?? 0) || 0);
  }
  for (const w of watches) if (w.kind === "near" && !nearIn.has(w.id)) nearIn.set(w.id, nearNow(w));
  for (const id of [...nearIn.keys()]) if (!watches.some((w) => w.id === id)) nearIn.delete(id);
}
function armed(w) {
  const p = pending.get(w.id);
  if (p && Date.now() - p < PENDING_MS) return false;
  if (w.once !== false) return !w.spent;
  return !(w.lastFired && Date.now() - w.lastFired < (Number(w.cooldown ?? 5) || 0) * 60000);
}
const onScene = (w, scene) => !w.scene || w.scene === scene?.id;
function whoMatches(w, td, actor) {
  const who = lc(w.who ?? "pcs");
  if (who === "anyone") return true;
  if (who === "pcs") return isPC(actor);
  return named(td?.name, who) || named(actor?.name, who);
}
// tokens: the watch's scene's tokens (for a watch owned by one token, w.tokenId)
export function actorMatches(w, actor, tokens = null) {
  if (w.tokenId) {
    const td = [...(tokens ?? game.scenes?.get?.(w.scene)?.tokens ?? [])].find((t) => t.id === w.tokenId);
    if (!td || !actor) return false;
    return td.actorLink ? td.actorId === actor.id : (actor.token?.id ?? actor.parent?.id) === w.tokenId;
  }
  const a = lc(w.actor ?? "pcs");
  return a === "pcs" ? isPC(actor) : a === "anyone" || named(actor?.name, a);
}
const targetsOf = (w, scene) => scene?.tokens?.filter((t) => named(t.name, w.token)) ?? [];
const whoTokens = (w, scene) => scene?.tokens?.filter((t) => whoMatches(w, t, t.actor) && !named(t.name, w.token)) ?? [];
function within(w, scene, a, b, posA, posB) {
  const pa = centre(a, posA ?? a._source), pb = centre(b, posB ?? b._source);
  return distYd(pa, pb, scene) <= Number(w.within ?? 5) && (!w.los || clearSight(scene, pa, pb));
}
function nearNow(w) {
  const scene = game.scenes.get(w.scene);
  const s = new Set();
  for (const t of targetsOf(w, scene)) for (const o of whoTokens(w, scene)) if (within(w, scene, o, t)) s.add(o.id);
  return s;
}
export function trip(ev, w, what) {
  pending.set(w.id, Date.now());
  // mine: the DM's own to tell, never the roll desk's (issue #54 Build 2, dm-kit/panel/roll_desk.py)
  (ev.alerts ??= []).push({ id: w.id, name: w.label || w.id, note: w.note ?? "", what, ...(w.mine ? { mine: true } : {}) });
}

function checkMove(ev, td, actor, from, to) {
  const scene = td.parent;
  for (const w of watches) {
    if (!onScene(w, scene) || !armed(w)) continue;
    if (w.kind === "area" && whoMatches(w, td, actor)) {
      const r = scene.regions.get(w.region) ?? scene.regions.find((x) => lc(x.name) === lc(w.regionName));
      if (!r) continue;
      const inside = (p) => { try { return r.testPoint({ ...centre(td, p), elevation: td.elevation ?? 0 }); } catch { return false; } };
      if (!inside(from) && inside(to)) trip(ev, w, `${td.name} entered "${r.name}"`);
    } else if (w.kind === "near") {
      const set = nearIn.get(w.id) ?? new Set();
      nearIn.set(w.id, set);
      const pairs = [];
      if (named(td.name, w.token)) for (const o of whoTokens(w, scene)) pairs.push([o, td, null, to]);
      else if (whoMatches(w, td, actor)) for (const t of targetsOf(w, scene)) pairs.push([td, t, to, null]);
      for (const [o, t, po, pt] of pairs) {
        const now = within(w, scene, o, t, po, pt);
        if (now && !set.has(o.id) && armed(w)) {
          const d = Math.round(distYd(centre(o, po ?? o._source), centre(t, pt ?? t._source), scene));
          trip(ev, w, `${o.name} came within ${d} yd of ${t.name}${t.hidden ? " (hidden)" : ""}` + (w.los ? " with a clear line of sight" : ""));
        }
        if (now) set.add(o.id); else set.delete(o.id);
      }
    }
  }
}
function checkDoor(ev, wall) {
  for (const w of watches) {
    if (w.kind !== "door" || !onScene(w, wall.parent) || !armed(w)) continue;
    if (w.wallId !== wall.id) continue;
    if ((w.on ?? "open") === "open" && ev.state !== "open") continue;
    trip(ev, w, `Door "${ev.door}" ${VERB[ev.state] ?? ev.state} by ${ev.by}`);
  }
}
function checkVital(ev, actor) {
  for (const w of watches) {
    if (w.kind !== "vital" || !armed(w) || !actorMatches(w, actor) || lc(w.field ?? "wounds") !== ev.field) continue;
    const lo = w.atOrBelow, hi = w.atOrAbove;
    const hit = (lo !== undefined && lo !== null && ev.old > lo && ev.new <= lo) ||
      (hi !== undefined && hi !== null && ev.old < hi && ev.new >= hi);
    if (hit) trip(ev, w, `${actorName(actor)}'s ${ev.field} went ${ev.old} -> ${ev.new}`);
  }
}
function checkGain(ev, actor, kind, gained) {
  for (const w of watches) {
    if (w.kind !== kind || !armed(w) || !actorMatches(w, actor)) continue;
    if (!w.match || !lc(ev.name).includes(lc(w.match))) continue;
    const wantLost = kind === "item" && !!w.lost;
    if (gained === wantLost) continue;
    trip(ev, w, `${actorName(actor)} ${gained ? "gained" : "lost"} ${ev.name}`);
  }
}

// ---------- sending ----------
// Sending is started from the hook itself, not only from the interval: a GM window that is hidden
// or minimised gets its repeating timers throttled to once a minute by the browser, but a one-off
// timeout set from a socket event still runs within about a second.
let flushTimer = null, stateDirty = false;
function soon() {
  if (!flushTimer) flushTimer = setTimeout(() => { flushTimer = null; flush(); }, 300);
}
// A fight starting or ending, or game time moving, is news for the bridge's refresh check (bridge.py,
// refresh.py) even with no event to carry: post the state at once instead of at the next heartbeat.
function stateChanged() { stateDirty = true; soon(); }
// The table's state for the bridge (2026-11-20, brief dm-fresh-conversations.md): the active scene, its mode
// ("tutorial" = the sandbox), whether a started fight is on it, and the world time in seconds.
function tableState() {
  const active = game.scenes.active;
  const combat = !!game.combats?.find?.((c) => isFight(c) && (!c.scene || c.scene.id === active?.id));
  // each PC's "In view" block there, walls only (view.js): the turn a fight starts on carries everyone's
  let views = {};
  try { views = globalThis.MalusView?.tableViews?.() ?? {}; } catch (e) { console.warn("DM Helper watch | in view", e); }
  // whoever a PC can see there, for the speech entries the bridge hands the DM (view.js, #206)
  let talkers = [];
  try { talkers = globalThis.MalusView?.tableTalkers?.() ?? []; } catch (e) { console.warn("DM Helper watch | talkers", e); }
  return { paused: game.paused, test: isTest(), scene: active?.name ?? null, sceneAt, mode: sceneMode(active),
    space: sceneMode(active) === "tutorial" ? "sandbox" : "campaign", combat, worldTime: game.time?.worldTime ?? null, views,
    date: gameDate(), sea: seaLines(), talkers };
}
// a voyage under way in one line for each table's DM (sail.js, #132), "" with nobody at sea; the bridge puts it on her prompt
function seaLines() {
  try { return { campaign: globalThis.MalusSail?.line?.("campaign") ?? "", tutorial: globalThis.MalusSail?.line?.("sandbox") ?? "" }; } catch { return { campaign: "", tutorial: "" }; }
}
// The game date as the calendar writes it ("13 Brauzeit 2512 IC"), for the DM's notes (notes.py); null without Calendaria
function gameDate() {
  try { const C = globalThis.CALENDARIA?.api; return C ? `${C.formatDate(C.getCurrentDateTime())} IC` : null; } catch { return null; }
}
function push(ev) {
  queue.push(ev);
  if (queue.length > 300) queue.splice(0, queue.length - 300);
  soon();
}
async function flush(force = false) {
  if (sending || !tableGM()) return;
  if (!queue.length && !force && !stateDirty) return;
  sending = true;
  stateDirty = false;
  const batch = queue;
  queue = [];
  try {
    const r = await fetch(BRIDGE + "/observe", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events: batch, state: tableState() }),
    });
    const res = await r.json();
    lastSent = Date.now();
    const accepted = new Set(res?.accepted ?? []);
    const tagged = batch.flatMap((e) => (e.alerts ?? []).map((a) => a.id));
    for (const id of tagged) if (!accepted.has(id)) pending.delete(id);   // the DM's own doing: still armed
    if (accepted.size) await markFired(accepted);
  } catch {
    queue = batch.concat(queue).slice(-300);    // bridge down: try again next time
    sending = false;
    return;
  }
  sending = false;
  if (queue.length) soon();                      // more arrived while this batch was on its way
}
async function markFired(ids) {
  const now = Date.now();
  for (const name of JOURNALS) {
    const j = game.journal.getName(name);
    if (!j) continue;
    const list = foundry.utils.deepClone(j.getFlag("world", "dmHelperWatches") ?? []);
    if (!list.some((w) => ids.has(w.id))) continue;
    for (const w of list) {
      if (!ids.has(w.id)) continue;
      if (w.once !== false) { w.spent = true; w.spentAt = now; } else w.lastFired = now;
      w.fired = (w.fired ?? 0) + 1;
    }
    try { await j.setFlag("world", "dmHelperWatches", list); } catch (e) { console.warn("DM Helper watch | couldn't mark a watch fired", e); }
  }
  for (const id of ids) pending.delete(id);
  readWatches();
}

// ---------- hooks ----------
function onToken(td, changes, opts, userId) {
  if (!("x" in changes || "y" in changes)) return;
  const to = { x: td._source?.x ?? td.x, y: td._source?.y ?? td.y };
  const origin = opts?.movement?.[td.id]?.origin;
  const from = origin ? { x: origin.x, y: origin.y } : (lastPos.get(td.uuid) ?? to);
  lastPos.set(td.uuid, to);
  if (!tableGM() || ignored(userId)) return;
  const scene = td.parent, actor = td.actor;
  if (Array.isArray(scene?.flags?.world?.travel?.m) || scene?.flags?.world?.travel?.kind === "town") return;   // a travel or tied town map: travel.js words those moves
  const a = centre(td, from), b = centre(td, to);
  const ev = stamp("move", userId, {
    mode: sceneMode(scene), scene: scene?.name, token: td.name, tokenId: td.id, actor: actor?.name,
    actorId: actor?.id, pc: isPC(actor), hidden: !!td.hidden, from: [yd(a.x, scene), yd(a.y, scene)], to: [yd(b.x, scene), yd(b.y, scene)],
    dist: Math.round(distYd(a, b, scene) * 10) / 10, fromLabel: placeOf(scene, a, td.elevation ?? 0), toLabel: placeOf(scene, b, td.elevation ?? 0),
  }, opts);
  checkMove(ev, td, actor, from, to);
  if (ev.routine && !ev.alerts?.length) return;   // a routine's walk is not news (Build 2)
  if (opts?.malusStack && !ev.alerts?.length) return;   // a step off a taken square (stack.js, #106) has its own digest line; a watch it trips still fires
  push(ev);
}
function onWall(wall, changes, opts, userId) {
  if (!("ds" in changes)) return;
  const prev = doorState.get(wall.uuid) ?? (changes.ds === 1 ? 0 : 1);
  doorState.set(wall.uuid, changes.ds);
  if (!tableGM() || ignored(userId) || prev === changes.ds) return;
  const ev = stamp("door", userId, { mode: sceneMode(wall.parent), scene: wall.parent?.name, door: doorLabel(wall),
    wallId: wall.id, state: DOOR[changes.ds] ?? String(changes.ds), prev: DOOR[prev] ?? String(prev) }, opts);
  checkDoor(ev, wall);
  if (ev.routine && !ev.alerts?.length) return;
  push(ev);
}
const watchedActor = (actor, kind) => watches.some((w) => w.kind === kind && lc(w.actor) !== "pcs" && (w.tokenId ? actorMatches(w, actor) : named(actor?.name, w.actor)));
function snapVitals(actor) {
  const s = {};
  for (const f of VITALS) s[f] = actor.system?.status?.[f]?.value;
  vitalState.set(actor.uuid, s);
  return s;
}
function onActor(actor, changes, opts, userId) {
  if (actor.type !== "character" && !watchedActor(actor, "vital")) return;
  const old = vitalState.get(actor.uuid) ?? {};
  const now = snapVitals(actor);
  if (!tableGM() || ignored(userId)) return;
  for (const f of VITALS) {
    if (!foundry.utils.hasProperty(changes, `system.status.${f}`)) continue;
    if (old[f] === undefined || old[f] === now[f]) continue;
    const ev = stamp("vital", userId, { mode: actorMode(actor), actor: actorName(actor), actorId: actor.id, pc: isPC(actor),
      field: f, old: old[f], new: now[f] });
    checkVital(ev, actor);
    push(ev);
  }
}
function onEffect(effect, userId, added) {
  const actor = effect.parent;
  if (actor?.documentName !== "Actor") return;
  if (actor.type !== "character" && !watchedActor(actor, "condition")) return;
  // the system's Engaged status is code's own marker of the fight's record, not a Condition (#85): never a digest fact
  if (effect.statuses?.has?.("engaged")) return;
  if (!tableGM() || ignored(userId)) return;
  const ev = stamp("condition", userId, { mode: actorMode(actor), actor: actorName(actor), actorId: actor.id, pc: isPC(actor),
    name: effect.name, added });
  if (added) checkGain(ev, actor, "condition", true);
  push(ev);
}
function onItem(item, userId, gained) {
  const actor = item.parent;
  if (actor?.documentName !== "Actor" || SKIP_ITEMS.has(item.type)) return;
  if (actor.type !== "character" && !watchedActor(actor, "item")) return;
  if (!tableGM() || ignored(userId)) return;
  const ev = stamp("item", userId, { mode: actorMode(actor), actor: actor.name, actorId: actor.id, pc: isPC(actor),
    name: item.name, gained });
  checkGain(ev, actor, "item", gained);
  push(ev);
}

function snapshot() {
  for (const s of game.scenes) {
    for (const w of s.walls) if (w.door) doorState.set(w.uuid, w.ds);
    for (const t of s.tokens) lastPos.set(t.uuid, { x: t._source?.x ?? t.x, y: t._source?.y ?? t.y });
  }
  for (const a of game.actors) snapVitals(a);
}

export function initWatch() {
  globalThis.DMHelperWatch = {
    where, doorLabel, placeOf, regionsAt, isPC, clearSight,
    inject(ev) { push({ t: Date.now() / 1000, by: "test", gm: false, mode: "campaign", ...ev }); return "queued"; },
    // A ready-made line for the DM's next digest (upkeep.js: offstage clock steps, wages due), for the
    // conversation of the space whose helper made it (mode "campaign" or "tutorial" = the sandbox).
    // The bridge prints it as given.
    say(line, mode = "campaign") {
      const text = String(line ?? "").trim();
      if (!text) return "empty";
      push({ kind: "upkeep", t: Date.now() / 1000, by: "DM Helper", gm: false, mode: mode === "tutorial" ? "tutorial" : "campaign", line: text });
      return "queued";
    },
    // A line the DM must have at once (fallen.js, #82: a PC is falling to Chaos): the same upkeep line, marked urgent,
    // so the bridge makes it an alert turn of the DM's own (watch.py alert_items) instead of waiting for a prompt.
    tell(line, mode = "campaign", why = "urgent") {
      const text = String(line ?? "").trim();
      if (!text) return "empty";
      push({ kind: "upkeep", t: Date.now() / 1000, by: "DM Helper", gm: false, mode: mode === "tutorial" ? "tutorial" : "campaign", line: text, urgent: String(why || "urgent") });
      return "queued";
    },
    // A hit held for its player (fight.js, #103): {id, line, until (ms), mode}, then {id, done: true} when it lands or is
    // dropped. watch.py prints the line only while the newest event of that id is not done and its time is not up.
    hold(ev) {
      if (!ev?.id) return "empty";
      const until = Number(ev.until);
      push({ kind: "hold", t: Date.now() / 1000, by: "DM Helper", gm: false, mode: ev.mode === "tutorial" ? "tutorial" : "campaign",
        id: String(ev.id), done: !!ev.done, ...(ev.line ? { line: String(ev.line) } : {}), ...(Number.isFinite(until) ? { until: until / 1000 } : {}) });
      return "queued";
    },
    // A PC's token dropped on a travel map (travel.js, 2026-11-20): worded by the bridge's watch.py, one line per PC.
    travel(ev) {
      if (!ev || typeof ev !== "object") return "empty";
      push({ t: Date.now() / 1000, ...ev, kind: "travel" });
      return "queued";
    },
    get test() { return isTest(); },
    set test(v) { localTest = !!v; },
    get watches() { return foundry.utils.deepClone(watches); },
    state: () => tableState(),
    flush: () => flush(true),
  };
  if (!game.user.isGM) return;
  snapshot();
  readWatches();
  Hooks.on("updateToken", onToken);
  Hooks.on("createToken", (td) => lastPos.set(td.uuid, { x: td._source?.x ?? td.x, y: td._source?.y ?? td.y }));
  Hooks.on("updateWall", onWall);
  Hooks.on("createWall", (w) => { if (w.door) doorState.set(w.uuid, w.ds); });
  Hooks.on("updateActor", onActor);
  Hooks.on("createActiveEffect", (e, o, userId) => onEffect(e, userId, true));
  Hooks.on("deleteActiveEffect", (e, o, userId) => onEffect(e, userId, false));
  Hooks.on("createItem", (i, o, userId) => onItem(i, userId, true));
  Hooks.on("deleteItem", (i, o, userId) => onItem(i, userId, false));
  Hooks.on("updateUser", (u, changes, o, userId) => {
    if (!("viewedScene" in changes) || u.isGM || !tableGM() || (u.name === "Claude" && !isTest())) return;
    const s = game.scenes.get(changes.viewedScene);
    if (s) push(stamp("view", u.id, { mode: sceneMode(s), who: u.name, scene: s.name }));
  });
  Hooks.on("updateScene", (s, changes, o, userId) => {
    if (changes.active !== true || !tableGM()) return;
    sceneAt = Date.now() / 1000;                 // the bridge's scene mark needs it at once, whoever switched
    stateChanged();
    if (ignored(userId)) return;
    push(stamp("activeScene", userId, { mode: sceneMode(s), scene: s.name }));
  });
  Hooks.on("userConnected", (u, on) => {
    if (!tableGM() || u.isGM) return;            // players coming and going; a GM window reloading is noise
    push({ kind: "presence", t: Date.now() / 1000, by: u.name, gm: false, mode: "all", who: u.name, pc: playsNameOf(u), on: !!on });
  });
  Hooks.on("pauseGame", (paused) => {
    if (!tableGM()) return;
    push({ kind: "pause", t: Date.now() / 1000, by: "the GM", gm: false, mode: "all", paused: !!paused });
  });
  for (const h of ["createJournalEntry", "updateJournalEntry", "deleteJournalEntry"])
    Hooks.on(h, (j) => { if (JOURNALS.includes(j.name)) readWatches(); });
  for (const h of ["createCombat", "updateCombat", "deleteCombat"])
    Hooks.on(h, () => { if (tableGM()) stateChanged(); });
  let postedTime = game.time?.worldTime ?? 0;     // a running calendar clock ticks often: post only real jumps
  Hooks.on("updateWorldTime", (t) => {
    if (!tableGM() || Math.abs((Number(t) || 0) - postedTime) < 600) return;
    postedTime = Number(t) || 0;
    stateChanged();
  });
  setInterval(() => {
    if (queue.length) flush();
    else if (Date.now() - lastSent > HEARTBEAT_MS) flush(true);
  }, FLUSH_MS);
  console.log("Malus DM | watch ready");
}
